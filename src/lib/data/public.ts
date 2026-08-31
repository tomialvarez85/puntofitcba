import { createClient } from "@/lib/supabase/server";
import { calculateDiscountedPrice, getPromotionStatus } from "@/lib/utils/promotion-status";
import type { Brand, ComboWithItems, Product, PromotionWithLinks } from "@/types/database";

export { getCategories } from "@/lib/data/categories";

function logSupabaseError(functionName: string, table: string, error: unknown, context?: Record<string, unknown>) {
  const err = error as { message?: string; code?: string; details?: string; hint?: string } | null;
  console.error(`[public.ts] ${functionName} failed querying "${table}"`, {
    message: err?.message ?? String(error),
    code: err?.code ?? null,
    details: err?.details ?? null,
    hint: err?.hint ?? null,
    ...context,
  });
}

export async function getBrandsWithProducts(categorySlug?: string): Promise<Brand[]> {
  const supabase = await createClient();

  try {
    let categoryId: string | null = null;

    if (categorySlug) {
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", categorySlug)
        .maybeSingle();

      if (categoryError) {
        throw categoryError;
      }

      if (!category) {
        return [];
      }

      categoryId = category.id;
    }

    let query = supabase
      .from("brands")
      .select("id, name, slug, logo_url, created_at, products:products!inner(id)")
      .eq("products.active", true);

    if (categoryId) {
      query = query.eq("products.category_id", categoryId);
    }

    const { data, error } = await query.order("name", { ascending: true });

    if (error) {
      throw error;
    }

    const rows = (data as unknown as (Brand & { products: { id: string }[] })[]) ?? [];

    return rows.map(({ products: _products, ...brand }) => brand);
  } catch (error) {
    logSupabaseError("getBrandsWithProducts", "brands", error, { categorySlug });
    return [];
  }
}

export type CatalogSortBy = "display_order" | "newest" | "price_asc" | "price_desc";

function sanitizeSearchTerm(term: string) {
  return term.replace(/[%,()]/g, " ").trim();
}

const ACCENT_CLASSES: Record<string, string> = {
  a: "[aàáâãä]",
  e: "[eèéêë]",
  i: "[iìíîï]",
  o: "[oòóôõö]",
  u: "[uùúûü]",
  n: "[nñ]",
  c: "[cç]",
};

const REGEX_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/;
const DIACRITICS_REGEX = new RegExp(`[${String.fromCharCode(0x0300)}-${String.fromCharCode(0x036f)}]`, "g");

// Arma un patrón regex (para usar con el operador PostgREST "imatch", ~* case
// insensitive) donde cada vocal / ñ / ç del término buscado matchea también
// sus variantes acentuadas, para que tanto "proteina" como "proteína"
// encuentren "Proteína" (o "Proteina") en la base.
function buildAccentInsensitivePattern(term: string): string {
  const normalized = term.toLowerCase().normalize("NFD").replace(DIACRITICS_REGEX, "");

  return normalized
    .split("")
    .map((char) => ACCENT_CLASSES[char] ?? (REGEX_SPECIAL_CHARS.test(char) ? `\\${char}` : char))
    .join("");
}

function comboRequiresFlavorSelection(items: ComboWithItems["items"] = []): boolean {
  return items.some(
    (item) => item.allow_flavor_selection && (item.product?.flavors ?? []).some((flavor) => flavor.active),
  );
}

type PromotionDiscount = {
  discount_type: "percentage" | "fixed_amount" | "2x1";
  discount_value: number | null;
};

async function getActivePromotionDiscountMaps(): Promise<{
  productMap: Map<string, PromotionDiscount>;
  comboMap: Map<string, PromotionDiscount>;
}> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from("promotions")
      .select(
        `
          discount_type,
          discount_value,
          start_date,
          end_date,
          active,
          links:promotion_products(product_id, combo_id)
        `,
      )
      .eq("active", true)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const productMap = new Map<string, PromotionDiscount>();
    const comboMap = new Map<string, PromotionDiscount>();

    for (const promotion of data ?? []) {
      if (getPromotionStatus(promotion.start_date, promotion.end_date, promotion.active) !== "Activa") {
        continue;
      }

      for (const link of promotion.links ?? []) {
        if (link.product_id && !productMap.has(link.product_id)) {
          productMap.set(link.product_id, {
            discount_type: promotion.discount_type,
            discount_value: promotion.discount_value,
          });
        }

        if (link.combo_id && !comboMap.has(link.combo_id)) {
          comboMap.set(link.combo_id, {
            discount_type: promotion.discount_type,
            discount_value: promotion.discount_value,
          });
        }
      }
    }

    return { productMap, comboMap };
  } catch (error) {
    logSupabaseError("getActivePromotionDiscountMaps", "promotions", error);
    return { productMap: new Map(), comboMap: new Map() };
  }
}

export type CatalogProductFilters = {
  categorySlug?: string;
  brandSlug?: string;
  searchTerm?: string;
  sortBy?: CatalogSortBy;
};

export type CatalogProduct = Product & {
  originalPrice: number;
  discountedPrice: number;
  hasDiscount: boolean;
};

export async function getCatalogProducts(filters: CatalogProductFilters = {}): Promise<CatalogProduct[]> {
  const supabase = await createClient();
  const { categorySlug, brandSlug, searchTerm, sortBy = "display_order" } = filters;

  try {
    let categoryId: string | null = null;

    if (categorySlug) {
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", categorySlug)
        .maybeSingle();

      if (categoryError) {
        throw categoryError;
      }

      if (!category) {
        return [];
      }

      categoryId = category.id;
    }

    let brandId: string | null = null;

    if (brandSlug) {
      const { data: brand, error: brandError } = await supabase
        .from("brands")
        .select("id")
        .eq("slug", brandSlug)
        .maybeSingle();

      if (brandError) {
        throw brandError;
      }

      if (!brand) {
        return [];
      }

      brandId = brand.id;
    }

    let query = supabase
      .from("products")
      .select(
        `
          id,
          name,
          slug,
          description,
          price,
          stock,
          category_id,
          active,
          display_order,
          created_at,
          updated_at,
          category:categories(id, name, slug, created_at),
          images:product_images(id, product_id, url, is_primary, sort_order),
          flavors:product_flavors(id, product_id, name, stock, active, created_at)
        `,
      )
      .eq("active", true);

    if (categoryId) {
      query = query.eq("category_id", categoryId);
    }

    if (brandId) {
      query = query.eq("brand_id", brandId);
    }

    const cleanSearchTerm = searchTerm ? sanitizeSearchTerm(searchTerm) : "";

    if (cleanSearchTerm) {
      const pattern = buildAccentInsensitivePattern(cleanSearchTerm);
      query = query.or(`name.imatch.${pattern},description.imatch.${pattern}`);
    }

    if (sortBy === "price_asc") {
      query = query.order("price", { ascending: true });
    } else if (sortBy === "price_desc") {
      query = query.order("price", { ascending: false });
    } else if (sortBy === "newest") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query.order("display_order", { ascending: true }).order("created_at", { ascending: false });
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    const products = (data as unknown as Product[]) ?? [];
    const { productMap } = await getActivePromotionDiscountMaps();

    return products.map((product) => {
      const originalPrice = Number(product.price);
      const promo = productMap.get(product.id);
      const discountedPrice = promo
        ? calculateDiscountedPrice(originalPrice, promo.discount_type, promo.discount_value)
        : originalPrice;

      return {
        ...product,
        flavors: (product.flavors ?? []).filter((flavor) => flavor.active),
        originalPrice,
        discountedPrice,
        hasDiscount: discountedPrice < originalPrice,
      };
    });
  } catch (error) {
    logSupabaseError("getCatalogProducts", "products", error, { categorySlug, brandSlug, searchTerm, sortBy });
    return [];
  }
}

export type CatalogComboFilters = {
  searchTerm?: string;
  sortBy?: CatalogSortBy;
  tagFilter?: string;
};

export type CatalogCombo = ComboWithItems & {
  originalPrice: number;
  discountedPrice: number;
  hasDiscount: boolean;
};

export async function getCatalogCombos(filters: CatalogComboFilters = {}): Promise<CatalogCombo[]> {
  const supabase = await createClient();
  const { searchTerm, sortBy = "display_order", tagFilter } = filters;

  try {
    let query = supabase
      .from("combos")
      .select(
        `
          id,
          name,
          slug,
          description,
          price,
          image_url,
          active,
          tag,
          display_order,
          created_at,
          updated_at,
          items:combo_items(
            id,
            combo_id,
            product_id,
            quantity,
            allow_flavor_selection,
            product:products(id, name, slug, price, active, flavors:product_flavors(id, product_id, name, stock, active, created_at))
          )
        `,
      )
      .eq("active", true);

    if (tagFilter) {
      query = query.eq("tag", tagFilter);
    }

    const cleanSearchTerm = searchTerm ? sanitizeSearchTerm(searchTerm) : "";

    if (cleanSearchTerm) {
      const pattern = buildAccentInsensitivePattern(cleanSearchTerm);
      query = query.or(`name.imatch.${pattern},description.imatch.${pattern}`);
    }

    if (sortBy === "price_asc") {
      query = query.order("price", { ascending: true });
    } else if (sortBy === "price_desc") {
      query = query.order("price", { ascending: false });
    } else if (sortBy === "newest") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query.order("display_order", { ascending: true }).order("created_at", { ascending: false });
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    const combos = (data as unknown as ComboWithItems[]) ?? [];
    const { comboMap } = await getActivePromotionDiscountMaps();

    return combos.map((combo) => {
      const originalPrice = Number(combo.price);
      const promo = comboMap.get(combo.id);
      const discountedPrice = promo
        ? calculateDiscountedPrice(originalPrice, promo.discount_type, promo.discount_value)
        : originalPrice;

      return {
        ...combo,
        requiresFlavorSelection: comboRequiresFlavorSelection(combo.items),
        originalPrice,
        discountedPrice,
        hasDiscount: discountedPrice < originalPrice,
      };
    });
  } catch (error) {
    logSupabaseError("getCatalogCombos", "combos", error, { searchTerm, sortBy, tagFilter });
    return [];
  }
}

export type PromotedSortBy = "display_order" | "discount_desc" | "newest";

export type PromotedItem =
  | { type: "product"; data: CatalogProduct }
  | { type: "combo"; data: CatalogCombo };

export type PromotedItemsFilters = {
  sortBy?: PromotedSortBy;
};

export async function getActivePromotedItems(filters: PromotedItemsFilters = {}): Promise<PromotedItem[]> {
  const supabase = await createClient();
  const { sortBy = "display_order" } = filters;

  const { productMap, comboMap } = await getActivePromotionDiscountMaps();

  const items: PromotedItem[] = [];

  if (productMap.size > 0) {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
          id,
          name,
          slug,
          description,
          price,
          stock,
          category_id,
          active,
          display_order,
          created_at,
          updated_at,
          category:categories(id, name, slug, created_at),
          images:product_images(id, product_id, url, is_primary, sort_order),
          flavors:product_flavors(id, product_id, name, stock, active, created_at)
        `,
      )
      .eq("active", true)
      .in("id", Array.from(productMap.keys()));

    if (error) {
      throw error;
    }

    for (const product of (data as unknown as Product[]) ?? []) {
      const promo = productMap.get(product.id);
      if (!promo) {
        continue;
      }

      const originalPrice = Number(product.price);
      const discountedPrice = calculateDiscountedPrice(originalPrice, promo.discount_type, promo.discount_value);

      items.push({
        type: "product",
        data: {
          ...product,
          flavors: (product.flavors ?? []).filter((flavor) => flavor.active),
          originalPrice,
          discountedPrice,
          hasDiscount: discountedPrice < originalPrice,
        },
      });
    }
  }

  if (comboMap.size > 0) {
    const { data, error } = await supabase
      .from("combos")
      .select(
        `
          id,
          name,
          slug,
          description,
          price,
          image_url,
          active,
          display_order,
          created_at,
          updated_at,
          items:combo_items(
            id,
            combo_id,
            product_id,
            quantity,
            allow_flavor_selection,
            product:products(id, name, slug, price, active, flavors:product_flavors(id, product_id, name, stock, active, created_at))
          )
        `,
      )
      .eq("active", true)
      .in("id", Array.from(comboMap.keys()));

    if (error) {
      throw error;
    }

    for (const combo of (data as unknown as ComboWithItems[]) ?? []) {
      const promo = comboMap.get(combo.id);
      if (!promo) {
        continue;
      }

      const originalPrice = Number(combo.price);
      const discountedPrice = calculateDiscountedPrice(originalPrice, promo.discount_type, promo.discount_value);

      items.push({
        type: "combo",
        data: {
          ...combo,
          requiresFlavorSelection: comboRequiresFlavorSelection(combo.items),
          originalPrice,
          discountedPrice,
          hasDiscount: discountedPrice < originalPrice,
        },
      });
    }
  }

  if (sortBy === "newest") {
    items.sort((a, b) => new Date(b.data.created_at).getTime() - new Date(a.data.created_at).getTime());
  } else if (sortBy === "discount_desc") {
    items.sort((a, b) => {
      const discountA = a.data.originalPrice > 0 ? (a.data.originalPrice - a.data.discountedPrice) / a.data.originalPrice : 0;
      const discountB = b.data.originalPrice > 0 ? (b.data.originalPrice - b.data.discountedPrice) / b.data.originalPrice : 0;
      return discountB - discountA;
    });
  } else {
    items.sort((a, b) => {
      if (a.data.display_order !== b.data.display_order) {
        return a.data.display_order - b.data.display_order;
      }
      return new Date(b.data.created_at).getTime() - new Date(a.data.created_at).getTime();
    });
  }

  return items;
}

export type ProductWithDiscount = Product & {
  originalPrice: number;
  discountedPrice: number;
  hasDiscount: boolean;
};

export async function getProductBySlug(slug: string): Promise<ProductWithDiscount | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("products")
    .select(
      `
        id,
        name,
        slug,
        description,
        price,
        stock,
        category_id,
        active,
        created_at,
        updated_at,
        category:categories(id, name, slug, created_at),
        images:product_images(id, product_id, url, is_primary, sort_order),
        flavors:product_flavors(id, product_id, name, stock, active, created_at)
      `,
    )
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  const product = data as unknown as Product;
  const sortedImages = [...(product.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const activeFlavors = (product.flavors ?? []).filter((flavor) => flavor.active);

  const { productMap } = await getActivePromotionDiscountMaps();
  const originalPrice = Number(product.price);
  const promo = productMap.get(product.id);
  const discountedPrice = promo
    ? calculateDiscountedPrice(originalPrice, promo.discount_type, promo.discount_value)
    : originalPrice;

  return {
    ...product,
    images: sortedImages,
    flavors: activeFlavors,
    originalPrice,
    discountedPrice,
    hasDiscount: discountedPrice < originalPrice,
  };
}

export type ComboWithDiscount = ComboWithItems & {
  originalPrice: number;
  discountedPrice: number;
  hasDiscount: boolean;
};

export async function getComboBySlug(slug: string): Promise<ComboWithDiscount | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("combos")
    .select(
      `
        id,
        name,
        slug,
        description,
        price,
        image_url,
        active,
        created_at,
        updated_at,
        items:combo_items(
          id,
          combo_id,
          product_id,
          quantity,
          allow_flavor_selection,
          product:products(id, name, slug, price, active, images:product_images(id, url, is_primary, sort_order), flavors:product_flavors(id, product_id, name, stock, active, created_at))
        )
      `,
    )
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  const rawCombo = data as unknown as ComboWithItems;
  const combo: ComboWithItems = {
    ...rawCombo,
    items: (rawCombo.items ?? []).map((item) => ({
      ...item,
      product: item.product
        ? { ...item.product, flavors: (item.product.flavors ?? []).filter((flavor) => flavor.active) }
        : item.product,
    })),
  };
  const { comboMap } = await getActivePromotionDiscountMaps();
  const originalPrice = Number(combo.price);
  const promo = comboMap.get(combo.id);
  const discountedPrice = promo
    ? calculateDiscountedPrice(originalPrice, promo.discount_type, promo.discount_value)
    : originalPrice;

  return {
    ...combo,
    originalPrice,
    discountedPrice,
    hasDiscount: discountedPrice < originalPrice,
  };
}

export async function getRelatedProducts(categoryId: string, excludeProductId: string, limit: number): Promise<Product[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("products")
    .select(
      `
        id,
        name,
        slug,
        description,
        price,
        stock,
        category_id,
        active,
        created_at,
        updated_at,
        images:product_images(id, product_id, url, is_primary, sort_order)
      `,
    )
    .eq("active", true)
    .eq("category_id", categoryId)
    .neq("id", excludeProductId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return (data as unknown as Product[]) ?? [];
}

export async function getFeaturedCombos(limit: number): Promise<ComboWithItems[]> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from("combos")
      .select(
        `
          id,
          name,
          slug,
          description,
          price,
          image_url,
          active,
          display_order,
          created_at,
          updated_at,
          items:combo_items(
            id,
            combo_id,
            product_id,
            quantity,
            allow_flavor_selection,
            product:products(id, name, slug, price, active, flavors:product_flavors(id, product_id, name, stock, active, created_at))
          )
        `,
      )
      .eq("active", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw error;
    }

    const combos = (data as unknown as ComboWithItems[]) ?? [];

    return combos.map((combo) => ({
      ...combo,
      requiresFlavorSelection: comboRequiresFlavorSelection(combo.items),
    }));
  } catch (error) {
    logSupabaseError("getFeaturedCombos", "combos", error, { limit });
    return [];
  }
}

export async function getComboTags(): Promise<string[]> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase.from("combos").select("tag").eq("active", true).not("tag", "is", null);

    if (error) {
      throw error;
    }

    const tags = new Set<string>();
    for (const row of (data as unknown as { tag: string | null }[]) ?? []) {
      if (row.tag) {
        tags.add(row.tag);
      }
    }

    return Array.from(tags).sort((a, b) => a.localeCompare(b, "es"));
  } catch (error) {
    logSupabaseError("getComboTags", "combos", error);
    return [];
  }
}

export async function getCombosByTag(tag: string, limit: number): Promise<ComboWithItems[]> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from("combos")
      .select(
        `
          id,
          name,
          slug,
          description,
          price,
          image_url,
          active,
          tag,
          created_at,
          updated_at,
          items:combo_items(
            id,
            combo_id,
            product_id,
            quantity,
            allow_flavor_selection,
            product:products(id, name, slug, price, active, flavors:product_flavors(id, product_id, name, stock, active, created_at))
          )
        `,
      )
      .eq("active", true)
      .eq("tag", tag)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw error;
    }

    const combos = (data as unknown as ComboWithItems[]) ?? [];

    return combos.map((combo) => ({
      ...combo,
      requiresFlavorSelection: comboRequiresFlavorSelection(combo.items),
    }));
  } catch (error) {
    logSupabaseError("getCombosByTag", "combos", error, { tag, limit });
    return [];
  }
}

export async function getFeaturedProducts(limit: number): Promise<Product[]> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
          id,
          name,
          slug,
          description,
          price,
          stock,
          category_id,
          active,
          display_order,
          created_at,
          updated_at,
          images:product_images(id, product_id, url, is_primary, sort_order),
          flavors:product_flavors(id, product_id, name, stock, active, created_at)
        `,
      )
      .eq("active", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw error;
    }

    const products = (data as unknown as Product[]) ?? [];
    return products.map((product) => ({
      ...product,
      flavors: (product.flavors ?? []).filter((flavor) => flavor.active),
    }));
  } catch (error) {
    logSupabaseError("getFeaturedProducts", "products", error, { limit });
    return [];
  }
}

export type PromotionTargetWithPrice = {
  type: "product" | "combo";
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  originalPrice: number;
  discountedPrice: number;
};

export type ActivePromotion = PromotionWithLinks & {
  targets: PromotionTargetWithPrice[];
};

export async function getActivePromotions(limit: number): Promise<ActivePromotion[]> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from("promotions")
      .select(
        `
          id,
          name,
          description,
          discount_type,
          discount_value,
          image_url,
          start_date,
          end_date,
          active,
          created_at,
          links:promotion_products(
            id,
            promotion_id,
            product_id,
            combo_id,
            product:products(id, name, slug, price, active, images:product_images(id, url, is_primary, sort_order)),
            combo:combos(id, name, slug, price, active, image_url)
          )
        `,
      )
      .eq("active", true)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const promotions = (data as unknown as PromotionWithLinks[]) ?? [];

    return promotions
      .filter((promotion) => getPromotionStatus(promotion.start_date, promotion.end_date, promotion.active) === "Activa")
      .slice(0, limit)
      .map((promotion) => {
        const targets = (promotion.links ?? [])
          .map((link): PromotionTargetWithPrice | null => {
            if (link.product) {
              const images = link.product.images ?? [];
              const primaryImage = images.find((image) => image.is_primary) ?? images[0];
              const originalPrice = Number(link.product.price);

              return {
                type: "product",
                id: link.product.id,
                slug: link.product.slug,
                name: link.product.name,
                imageUrl: primaryImage?.url ?? null,
                originalPrice,
                discountedPrice: calculateDiscountedPrice(originalPrice, promotion.discount_type, promotion.discount_value),
              };
            }

            if (link.combo) {
              const originalPrice = Number(link.combo.price);

              return {
                type: "combo",
                id: link.combo.id,
                slug: link.combo.slug,
                name: link.combo.name,
                imageUrl: link.combo.image_url,
                originalPrice,
                discountedPrice: calculateDiscountedPrice(originalPrice, promotion.discount_type, promotion.discount_value),
              };
            }

            return null;
          })
          .filter((target): target is PromotionTargetWithPrice => target !== null);

        return { ...promotion, targets };
      });
  } catch (error) {
    logSupabaseError("getActivePromotions", "promotions", error, { limit });
    return [];
  }
}
