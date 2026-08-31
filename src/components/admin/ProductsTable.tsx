"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import SortableTable, { type SortableColumn } from "@/components/admin/SortableTable";
import { deleteProduct, reorderProducts, toggleProductActive } from "@/lib/actions/products";
import { formatPrice } from "@/lib/utils/format";
import type { Product } from "@/types/database";

type ProductsTableProps = {
  products: Product[];
};

export default function ProductsTable({ products }: ProductsTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!selectedProduct) {
      return;
    }

    setError(null);

    try {
      await deleteProduct(selectedProduct.id);
      setSelectedProduct(null);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el producto.");
    }
  };

  const handleToggle = async (product: Product) => {
    setError(null);

    try {
      await toggleProductActive(product.id, !product.active);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el estado del producto.");
    }
  };

  const handleReorder = async (newOrder: { id: string; display_order: number }[]) => {
    setError(null);

    try {
      await reorderProducts(newOrder);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el orden de los productos.");
      startTransition(() => router.refresh());
    }
  };

  const columns: SortableColumn<Product>[] = [
    {
      header: "Producto",
      cell: (product) => {
        const primaryImage = product.images?.find((image) => image.is_primary) ?? product.images?.[0];

        return (
          <div className="flex items-center gap-3">
            {primaryImage ? (
              <Image
                src={primaryImage.url}
                alt={product.name}
                width={48}
                height={48}
                className="h-12 w-12 rounded-lg object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-700 text-xs text-zinc-400">
                Sin foto
              </div>
            )}
            <div>
              <p className="font-medium text-white">{product.name}</p>
              <p className="text-xs text-zinc-400">{product.slug}</p>
            </div>
          </div>
        );
      },
    },
    {
      header: "Categoría",
      cell: (product) => <span className="text-zinc-300">{product.category?.name ?? "Sin categoría"}</span>,
    },
    {
      header: "Marca",
      cell: (product) => <span className="text-zinc-300">{product.brand?.name ?? "Sin marca"}</span>,
    },
    {
      header: "Precio",
      cell: (product) => <span className="text-zinc-300">{formatPrice(Number(product.price))}</span>,
    },
    {
      header: "Stock",
      cell: (product) => {
        const flavors = product.flavors ?? [];
        const hasFlavors = flavors.length > 0;
        const flavorsStock = flavors.reduce((sum, flavor) => sum + flavor.stock, 0);

        return hasFlavors ? (
          <div className="flex flex-col items-start gap-1 text-zinc-300">
            <span className="inline-flex rounded-full bg-brand/15 px-2 py-0.5 text-xs font-medium text-brand-tint">
              {flavors.length} {flavors.length === 1 ? "sabor" : "sabores"}
            </span>
            <span className="text-xs text-zinc-400">Stock total: {flavorsStock}</span>
          </div>
        ) : (
          <span className="text-zinc-300">{product.stock}</span>
        );
      },
    },
    {
      header: "Estado",
      cell: (product) => (
        <button
          type="button"
          onClick={() => void handleToggle(product)}
          disabled={isPending}
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium transition ${
            product.active
              ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
              : "bg-zinc-600/70 text-zinc-300 hover:bg-zinc-500"
          } ${isPending ? "cursor-not-allowed opacity-70" : ""}`}
        >
          {product.active ? "Activo" : "Inactivo"}
        </button>
      ),
    },
    {
      header: "Acciones",
      cell: (product) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/products/${product.id}/edit`}
            className="rounded-md border border-zinc-600 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            Editar
          </Link>
          <button
            type="button"
            onClick={() => setSelectedProduct(product)}
            disabled={isPending}
            className="rounded-md border border-zinc-600 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            Eliminar
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-red-700/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      <SortableTable items={products} columns={columns} onReorder={handleReorder} />

      {selectedProduct ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-800 p-6 shadow-2xl">
            <h2 className="text-lg font-semibold text-white">Eliminar producto</h2>
            <p className="mt-2 text-sm text-zinc-400">
              ¿Estás seguro que querés eliminar <span className="font-medium text-white">{selectedProduct.name}</span>?
            </p>
            <p className="mt-3 text-sm text-red-300">
              Esta acción eliminará también sus imágenes y no se puede deshacer.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="rounded-lg border border-zinc-600 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isPending ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
