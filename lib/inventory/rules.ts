export interface StockTransaction {
  inputType: "PRODUCT" | "MANUAL";
  productId: string | null;
  productVariantId: string | null;
  quantity: number;
  status: "ACTIVE" | "CANCELED";
}

const included = (t: StockTransaction) => t.status === "ACTIVE" && t.inputType === "PRODUCT" && !!t.productId && !!t.productVariantId;

export function calculateVariantStock(openingStock: number, variantId: string, purchases: StockTransaction[], sales: StockTransaction[]) {
  const purchased = purchases.filter((t) => included(t) && t.productVariantId === variantId).reduce((n, t) => n + t.quantity, 0);
  const sold = sales.filter((t) => included(t) && t.productVariantId === variantId).reduce((n, t) => n + t.quantity, 0);
  return openingStock + purchased - sold;
}

export function calculateProductStock(stocks: number[]) { return stocks.reduce((sum, stock) => sum + stock, 0); }
export function calculateTotal(quantity: number, unitAmount: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || !Number.isInteger(unitAmount) || unitAmount < 0) throw new Error("수량과 금액을 확인해 주세요.");
  return quantity * unitAmount;
}
export function canSell(currentStock: number, quantity: number, previousQuantity = 0) { return currentStock + previousQuantity >= quantity; }
export function canCancelPurchase(currentStock: number, quantity: number) { return currentStock - quantity >= 0; }
