import { Suspense } from "react";
import Link from "next/link";
import { getCategories, getProducts } from "@/lib/data/products";
import ProductsFilterBar from "@/components/admin/ProductsFilterBar";
import ProductsTable from "@/components/admin/ProductsTable";

type AdminProductsPageProps = {
  searchParams: Promise<{ categoria?: string; buscar?: string }>;
};

export default async function AdminProductsPage({ searchParams }: AdminProductsPageProps) {
  const params = await searchParams;
  const categorySlug = params.categoria || undefined;
  const searchTerm = params.buscar || undefined;
  const hasActiveFilters = Boolean(categorySlug || searchTerm);

  const [products, categories] = await Promise.all([
    getProducts({ categorySlug, searchTerm }),
    getCategories(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-xl sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Productos</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Gestioná tu catálogo de suplementos desde aquí.
          </p>
        </div>

        <Link
          href="/admin/products/new"
          className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-dark"
        >
          Nuevo producto
        </Link>
      </div>

      <Suspense fallback={null}>
        <ProductsFilterBar categories={categories} />
      </Suspense>

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/50 p-10 text-center text-zinc-400">
          {hasActiveFilters
            ? "No se encontraron productos con estos filtros."
            : "Aún no hay productos cargados. Creá el primero para comenzar."}
        </div>
      ) : (
        <ProductsTable products={products} />
      )}
    </div>
  );
}
