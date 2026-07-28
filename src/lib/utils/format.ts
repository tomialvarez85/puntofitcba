export function formatPrice(amount: number): string {
  return `$${amount.toLocaleString("es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatComboFlavors(
  selections?: { productName: string; flavorName: string }[] | null,
): string {
  if (!selections || selections.length === 0) {
    return "";
  }

  return selections.map((selection) => `${selection.productName} (${selection.flavorName})`).join(", ");
}
