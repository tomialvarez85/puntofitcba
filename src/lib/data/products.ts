import { createClient } from "@/lib/supabase/server";
import type { Product } from "@/types/database";

export { getCategories } from "@/lib/data/categories";
export { getBrands } from "@/lib/data/brands";

function sanitizeSearchTerm(term: string) {
  return term.replace(/[%,()]/g, " ").trim();
}

export type ProductsFilters = {
  categorySlug?: string;
  searchTerm?: string;
};

export async function getProducts(filters: ProductsFilters = {}): Promise<Product[]> {
  const supabase = await createClient();
  const { categorySlug, searchTerm } = filters;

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
        brand_id,
        active,
        display_order,
        created_at,
        updated_at,
        category:categories(id, name, slug, created_at),
        brand:brands(id, name, slug, logo_url, created_at),
        images:product_images(id, product_id, url, is_primary, sort_order),
        flavors:product_flavors(id, product_id, name, stock, active, created_at)
      `,
    )
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }

  const cleanSearchTerm = searchTerm ? sanitizeSearchTerm(searchTerm) : "";

  if (cleanSearchTerm) {
    query = query.or(`name.ilike.%${cleanSearchTerm}%,description.ilike.%${cleanSearchTerm}%`);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data as unknown as Product[]) ?? [];
}

export async function getProductById(id: string): Promise<Product | null> {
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
        brand_id,
        active,
        created_at,
        updated_at,
        category:categories(id, name, slug, created_at),
        brand:brands(id, name, slug, logo_url, created_at),
        images:product_images(id, product_id, url, is_primary, sort_order),
        flavors:product_flavors(id, product_id, name, stock, active, created_at)
      `,
    )
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    throw error;
  }

  return (data as unknown as Product | null) ?? null;
}

