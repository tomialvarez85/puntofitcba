"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import SortableTable, { type SortableColumn } from "@/components/admin/SortableTable";
import { deleteCombo, reorderCombos, toggleComboActive } from "@/lib/actions/combos";
import { formatPrice } from "@/lib/utils/format";
import type { ComboWithItems } from "@/types/database";

type CombosTableProps = {
  combos: ComboWithItems[];
};

export default function CombosTable({ combos }: CombosTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedCombo, setSelectedCombo] = useState<ComboWithItems | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!selectedCombo) {
      return;
    }

    setError(null);

    try {
      await deleteCombo(selectedCombo.id);
      setSelectedCombo(null);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el combo.");
    }
  };

  const handleToggle = async (combo: ComboWithItems) => {
    setError(null);

    try {
      await toggleComboActive(combo.id, !combo.active);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el estado del combo.");
    }
  };

  const handleReorder = async (newOrder: { id: string; display_order: number }[]) => {
    setError(null);

    try {
      await reorderCombos(newOrder);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el orden de los combos.");
      startTransition(() => router.refresh());
    }
  };

  const columns: SortableColumn<ComboWithItems>[] = [
    {
      header: "Combo",
      cell: (combo) => (
        <div className="flex items-center gap-3">
          {combo.image_url ? (
            <Image
              src={combo.image_url}
              alt={combo.name}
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
            <p className="font-medium text-white">{combo.name}</p>
            <p className="text-xs text-zinc-400">{combo.slug}</p>
          </div>
        </div>
      ),
    },
    {
      header: "Precio",
      cell: (combo) => <span className="text-zinc-300">{formatPrice(Number(combo.price))}</span>,
    },
    {
      header: "Productos",
      cell: (combo) => <span className="text-zinc-300">{(Array.isArray(combo.items) ? combo.items : []).length}</span>,
    },
    {
      header: "Estado",
      cell: (combo) => (
        <button
          type="button"
          onClick={() => void handleToggle(combo)}
          disabled={isPending}
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium transition ${
            combo.active
              ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
              : "bg-zinc-600/70 text-zinc-300 hover:bg-zinc-500"
          } ${isPending ? "cursor-not-allowed opacity-70" : ""}`}
        >
          {combo.active ? "Activo" : "Inactivo"}
        </button>
      ),
    },
    {
      header: "Acciones",
      cell: (combo) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/combos/${combo.id}/edit`}
            className="rounded-md border border-zinc-600 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            Editar
          </Link>
          <button
            type="button"
            onClick={() => setSelectedCombo(combo)}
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

      <SortableTable items={combos} columns={columns} onReorder={handleReorder} />

      {selectedCombo ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-800 p-6 shadow-2xl">
            <h2 className="text-lg font-semibold text-white">Eliminar combo</h2>
            <p className="mt-2 text-sm text-zinc-400">
              ¿Estás seguro que querés eliminar <span className="font-medium text-white">{selectedCombo.name}</span>?
            </p>
            <p className="mt-3 text-sm text-red-300">Esta acción eliminará también su imagen y no se puede deshacer.</p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedCombo(null)}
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
