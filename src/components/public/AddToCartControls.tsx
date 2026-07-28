"use client";

import { useState } from "react";
import { Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { useCart, type CartItemType } from "@/context/CartContext";
import type { ProductFlavor } from "@/types/database";

type AddToCartControlsProps = {
  id: string;
  type: CartItemType;
  name: string;
  slug: string;
  unitPrice: number;
  imageUrl: string | null;
  stock?: number | null;
  flavors?: ProductFlavor[];
};

export default function AddToCartControls({
  id,
  type,
  name,
  slug,
  unitPrice,
  imageUrl,
  stock = null,
  flavors = [],
}: AddToCartControlsProps) {
  const { addItem } = useCart();
  const hasFlavors = flavors.length > 0;
  const [selectedFlavorId, setSelectedFlavorId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const selectedFlavor = hasFlavors ? flavors.find((flavor) => flavor.id === selectedFlavorId) ?? null : null;
  const isOutOfStock = !hasFlavors && stock === 0;
  const effectiveStock = hasFlavors ? selectedFlavor?.stock ?? null : stock;
  const maxQuantity = effectiveStock && effectiveStock > 0 ? effectiveStock : 99;
  const canPickQuantity = hasFlavors ? selectedFlavor !== null : true;
  const canAddToCart = hasFlavors ? selectedFlavor !== null && selectedFlavor.stock > 0 : !isOutOfStock;

  const decrease = () => setQuantity((current) => Math.max(1, current - 1));
  const increase = () => setQuantity((current) => Math.min(maxQuantity, current + 1));

  const handleSelectFlavor = (flavor: ProductFlavor) => {
    if (flavor.stock <= 0) {
      return;
    }

    setSelectedFlavorId(flavor.id);
    setQuantity(1);
  };

  const handleAddToCart = () => {
    if (!canAddToCart) {
      return;
    }

    addItem({
      id,
      type,
      name,
      slug,
      unitPrice,
      imageUrl,
      stock: effectiveStock,
      quantity,
      flavorId: selectedFlavor?.id ?? undefined,
      flavorName: selectedFlavor?.name ?? undefined,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2000);
  };

  if (isOutOfStock) {
    return (
      <div className="space-y-3">
        <span className="inline-block rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold text-zinc-400">
          Sin stock
        </span>
        <button
          type="button"
          disabled
          className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-zinc-800 px-6 py-3 text-sm font-semibold text-zinc-500 sm:w-auto"
        >
          <ShoppingCart size={18} />
          Sin stock
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {hasFlavors ? (
        <div>
          <span className="mb-2 block text-sm font-medium text-zinc-300">Elegí un sabor</span>
          <div className="flex flex-wrap gap-2">
            {flavors.map((flavor) => {
              const flavorOutOfStock = flavor.stock <= 0;
              const isSelected = selectedFlavorId === flavor.id;

              return (
                <button
                  key={flavor.id}
                  type="button"
                  onClick={() => handleSelectFlavor(flavor)}
                  disabled={flavorOutOfStock}
                  aria-pressed={isSelected}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
                    flavorOutOfStock
                      ? "cursor-not-allowed border-zinc-800 text-zinc-600"
                      : isSelected
                        ? "border-brand bg-brand/15 text-brand-tint"
                        : "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                  }`}
                >
                  {flavor.name}
                  {flavorOutOfStock ? <span className="ml-1.5 text-xs text-zinc-600">(Sin stock)</span> : null}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            {selectedFlavor
              ? `${selectedFlavor.stock} unidades disponibles de ${selectedFlavor.name}.`
              : "Elegí un sabor para poder agregarlo al carrito."}
          </p>
        </div>
      ) : null}

      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-zinc-300">Cantidad</span>
        <div className="flex items-center rounded-lg border border-zinc-700">
          <button
            type="button"
            onClick={decrease}
            disabled={!canPickQuantity || quantity <= 1}
            aria-label="Restar cantidad"
            className="flex h-10 w-10 items-center justify-center text-zinc-300 transition disabled:opacity-30"
          >
            <Minus size={16} />
          </button>
          <span className="w-10 text-center text-sm font-semibold text-white">{quantity}</span>
          <button
            type="button"
            onClick={increase}
            disabled={!canPickQuantity || quantity >= maxQuantity}
            aria-label="Sumar cantidad"
            className="flex h-10 w-10 items-center justify-center text-zinc-300 transition disabled:opacity-30"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={handleAddToCart}
        disabled={!canAddToCart}
        className={`flex w-full items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold text-white transition sm:w-auto ${
          canAddToCart ? "bg-brand hover:bg-brand-dark" : "cursor-not-allowed bg-zinc-800 text-zinc-500"
        }`}
      >
        {justAdded ? <Check size={18} /> : <ShoppingCart size={18} />}
        {justAdded ? "Agregado" : "Agregar al carrito"}
      </button>
    </div>
  );
}
