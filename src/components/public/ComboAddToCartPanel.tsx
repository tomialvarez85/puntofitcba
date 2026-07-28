"use client";

import { useMemo, useState } from "react";
import { Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { useCart, type ComboFlavorSelection } from "@/context/CartContext";
import type { ProductFlavor } from "@/types/database";

export type ComboItemInfo = {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  flavors: ProductFlavor[];
};

// Un combo consume `item.quantity` unidades del sabor elegido para cada producto
// con sabor. El máximo de combos agregables está dado por el sabor más ajustado:
// floor(stock del sabor elegido / cantidad de ese producto por combo), tomando
// el mínimo entre todos los productos del combo que YA tienen sabor seleccionado.
function calculateMaxComboQuantity(flavorItems: ComboItemInfo[], selections: Record<string, string>): number {
  return flavorItems.reduce((max, item) => {
    const selectedFlavorId = selections[item.productId];
    const flavor = item.flavors.find((candidate) => candidate.id === selectedFlavorId);

    if (!flavor || flavor.stock <= 0) {
      return max;
    }

    const itemMax = Math.floor(flavor.stock / item.quantity);
    return Math.min(max, itemMax);
  }, 99);
}

type ComboAddToCartPanelProps = {
  comboId: string;
  comboName: string;
  comboSlug: string;
  unitPrice: number;
  imageUrl: string | null;
  items: ComboItemInfo[];
};

export default function ComboAddToCartPanel({
  comboId,
  comboName,
  comboSlug,
  unitPrice,
  imageUrl,
  items,
}: ComboAddToCartPanelProps) {
  const { addItem } = useCart();
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const flavorItems = useMemo(() => items.filter((item) => item.flavors.length > 0), [items]);

  const maxComboQuantity = useMemo(
    () => calculateMaxComboQuantity(flavorItems, selections),
    [flavorItems, selections],
  );

  const handleSelectFlavor = (productId: string, flavor: ProductFlavor) => {
    if (flavor.stock <= 0) {
      return;
    }

    const nextSelections = { ...selections, [productId]: flavor.id };
    const nextMax = calculateMaxComboQuantity(flavorItems, nextSelections);

    setSelections(nextSelections);
    setQuantity((current) => Math.min(current, Math.max(1, nextMax)));
  };

  const allSelected = flavorItems.every((item) => {
    const selectedFlavorId = selections[item.productId];
    const flavor = item.flavors.find((candidate) => candidate.id === selectedFlavorId);
    return Boolean(flavor) && flavor!.stock > 0;
  });

  const canAddToCart = allSelected && maxComboQuantity >= 1;

  const decrease = () => setQuantity((current) => Math.max(1, current - 1));
  const increase = () => setQuantity((current) => Math.min(maxComboQuantity, current + 1));

  const handleAddToCart = () => {
    if (!canAddToCart || quantity > maxComboQuantity) {
      return;
    }

    const comboFlavors: ComboFlavorSelection[] = flavorItems.map((item) => {
      const flavor = item.flavors.find((candidate) => candidate.id === selections[item.productId])!;
      return {
        productId: item.productId,
        productName: item.productName,
        flavorId: flavor.id,
        flavorName: flavor.name,
      };
    });

    addItem({
      id: comboId,
      type: "combo",
      name: comboName,
      slug: comboSlug,
      unitPrice,
      imageUrl,
      quantity: Math.min(quantity, maxComboQuantity),
      comboFlavors: comboFlavors.length > 0 ? comboFlavors : undefined,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2000);
  };

  return (
    <div className="space-y-4">
      {items.length > 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Incluye</h2>
          <ul className="mt-3 space-y-4 text-sm text-zinc-300">
            {items.map((item) => {
              const selectedFlavorId = selections[item.productId];
              const selectedFlavor = item.flavors.find((flavor) => flavor.id === selectedFlavorId) ?? null;

              return (
                <li key={item.id}>
                  <p>
                    {item.quantity}x {item.productName}
                  </p>

                  {item.flavors.length > 0 ? (
                    <div className="mt-2">
                      <div className="flex flex-wrap gap-2">
                        {item.flavors.map((flavor) => {
                          const flavorOutOfStock = flavor.stock <= 0;
                          const isSelected = selectedFlavorId === flavor.id;

                          return (
                            <button
                              key={flavor.id}
                              type="button"
                              onClick={() => handleSelectFlavor(item.productId, flavor)}
                              disabled={flavorOutOfStock}
                              aria-pressed={isSelected}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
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
                      <p className="mt-1 text-xs text-zinc-500">
                        {selectedFlavor
                          ? `${selectedFlavor.stock} unidades disponibles de ${selectedFlavor.name}.`
                          : "Elegí un sabor para este producto."}
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-zinc-300">Cantidad</span>
        <div className="flex items-center rounded-lg border border-zinc-700">
          <button
            type="button"
            onClick={decrease}
            disabled={quantity <= 1}
            aria-label="Restar cantidad"
            className="flex h-10 w-10 items-center justify-center text-zinc-300 transition disabled:opacity-30"
          >
            <Minus size={16} />
          </button>
          <span className="w-10 text-center text-sm font-semibold text-white">{quantity}</span>
          <button
            type="button"
            onClick={increase}
            disabled={quantity >= maxComboQuantity}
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
