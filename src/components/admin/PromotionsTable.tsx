"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import SortableTable, { type SortableColumn } from "@/components/admin/SortableTable";
import { deletePromotion, reorderPromotions } from "@/lib/actions/promotions";
import { formatPrice } from "@/lib/utils/format";
import { getPromotionStatus } from "@/lib/utils/promotion-status";
import type { PromotionWithLinks } from "@/types/database";

type PromotionsTableProps = {
  promotions: PromotionWithLinks[];
};

export default function PromotionsTable({ promotions }: PromotionsTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedPromotion, setSelectedPromotion] = useState<PromotionWithLinks | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!selectedPromotion) {
      return;
    }

    setError(null);

    try {
      await deletePromotion(selectedPromotion.id);
      setSelectedPromotion(null);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la promoción.");
    }
  };

  const handleReorder = async (newOrder: { id: string; display_order: number }[]) => {
    setError(null);

    try {
      await reorderPromotions(newOrder);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el orden de las promociones.");
      startTransition(() => router.refresh());
    }
  };

  const columns: SortableColumn<PromotionWithLinks>[] = [
    {
      header: "Promoción",
      cell: (promotion) => (
        <div>
          <p className="font-medium text-white">{promotion.name}</p>
          <p className="mt-1 text-xs text-zinc-400">{promotion.description ?? "Sin descripción"}</p>
        </div>
      ),
    },
    {
      header: "Descuento",
      cell: (promotion) => (
        <span className="text-zinc-300">
          {promotion.discount_type === "percentage"
            ? `${promotion.discount_value ?? 0}% OFF`
            : promotion.discount_type === "fixed_amount"
              ? `${formatPrice(Number(promotion.discount_value ?? 0))} OFF`
              : "2x1"}
        </span>
      ),
    },
    {
      header: "Afecta a",
      cell: (promotion) => {
        const labels = (promotion.links ?? [])
          .map((link) => link.product?.name ?? link.combo?.name)
          .filter(Boolean)
          .slice(0, 3);

        return labels.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {labels.map((label) => (
              <span key={label} className="rounded-full border border-zinc-600 bg-zinc-700 px-2.5 py-1 text-xs text-zinc-200">
                {label}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-zinc-400">Sin vínculos</span>
        );
      },
    },
    {
      header: "Vigencia",
      cell: (promotion) => (
        <div className="text-xs text-zinc-400">
          <div>{new Date(promotion.start_date).toLocaleString()}</div>
          <div>{new Date(promotion.end_date).toLocaleString()}</div>
        </div>
      ),
    },
    {
      header: "Estado",
      cell: (promotion) => {
        const status = getPromotionStatus(promotion.start_date, promotion.end_date, promotion.active);

        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
              status === "Activa"
                ? "bg-emerald-500/15 text-emerald-400"
                : status === "Programada"
                  ? "bg-sky-500/15 text-sky-400"
                  : status === "Pausada"
                    ? "bg-amber-500/15 text-amber-400"
                    : "bg-zinc-600/70 text-zinc-300"
            }`}
          >
            {status}
          </span>
        );
      },
    },
    {
      header: "Acciones",
      cell: (promotion) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/promotions/${promotion.id}/edit`}
            className="rounded-md border border-zinc-600 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            Editar
          </Link>
          <button
            type="button"
            onClick={() => setSelectedPromotion(promotion)}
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

      <SortableTable items={promotions} columns={columns} onReorder={handleReorder} />

      <ConfirmDialog
        isOpen={Boolean(selectedPromotion)}
        title="Eliminar promoción"
        description={`¿Estás seguro que querés eliminar ${selectedPromotion?.name ?? "esta promoción"}?`}
        confirmLabel="Eliminar"
        isPending={isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setSelectedPromotion(null)}
      />
    </div>
  );
}
