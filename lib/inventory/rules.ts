export interface StockTransaction {
  /** 없거나 null이면 과거 데이터: 제품·색상 ID가 둘 다 있으면 등록 제품으로 본다(`transaction-type.ts`와 같은 규칙). */
  inputType?: "PRODUCT" | "MANUAL" | null;
  productId: string | null;
  productVariantId: string | null;
  quantity: number;
  status: "ACTIVE" | "CANCELED";
}

const included = (t: StockTransaction) => t.status === "ACTIVE" && (t.inputType ?? "PRODUCT") === "PRODUCT" && !!t.productId && !!t.productVariantId;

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

export type StockKind = "purchase" | "sale";
/** 거래 하나를 바꾸기 전(`before`)·후(`after`). 생성은 before=null, 취소는 after=null. */
export type StockChange = { kind: StockKind; before: StockTransaction | null; after: StockTransaction | null };

function effect(kind: StockKind, t: StockTransaction | null): [string, number] | null {
  if (!t || !included(t)) return null;
  return [t.productVariantId!, kind === "purchase" ? t.quantity : -t.quantity];
}

/** 색상별 재고 변화(바뀐 뒤 − 바뀌기 전). 0인 색상은 뺀다. */
export function stockDeltas(change: StockChange): Map<string, number> {
  const deltas = new Map<string, number>();
  const before = effect(change.kind, change.before); const after = effect(change.kind, change.after);
  if (before) deltas.set(before[0], (deltas.get(before[0]) ?? 0) - before[1]);
  if (after) deltas.set(after[0], (deltas.get(after[0]) ?? 0) + after[1]);
  for (const [id, delta] of deltas) if (delta === 0) deltas.delete(id);
  return deltas;
}

export function applyStockChange(stocks: Record<string, number>, change: StockChange): Record<string, number> {
  const next = { ...stocks };
  for (const [id, delta] of stockDeltas(change)) next[id] = (next[id] ?? 0) + delta;
  return next;
}

/** 재고가 줄어드는 색상 중 바뀐 뒤 음수가 되는 첫 색상. `stocks`는 지금 재고(이 거래의 기존 영향 포함). */
export function findNegativeStock(change: StockChange, stocks: Record<string, number>): { variantId: string; stock: number; next: number } | null {
  for (const [variantId, delta] of stockDeltas(change)) {
    if (delta >= 0) continue;
    const stock = stocks[variantId] ?? 0; const next = stock + delta;
    if (next < 0) return { variantId, stock, next };
  }
  return null;
}

/** 재고가 음수가 되는 변경의 한국어 거부 이유. 괜찮으면 null. */
export function stockChangeError(change: StockChange, stocks: Record<string, number>): string | null {
  const negative = findNegativeStock(change, stocks);
  if (!negative) return null;
  if (change.kind === "sale") {
    const own = change.before && included(change.before) && change.before.productVariantId === negative.variantId ? change.before.quantity : 0;
    return change.before
      ? `선택한 색상의 재고가 부족합니다. 현재 수정 가능 재고: ${negative.stock + own}개`
      : `선택한 색상의 재고가 부족합니다. 현재 재고: ${negative.stock}개`;
  }
  if (!change.after) return "매입 취소 시 재고가 음수가 되어 취소할 수 없습니다.";
  const sameVariant = included(change.after) && change.after.productVariantId === negative.variantId;
  return sameVariant
    ? `매입 수량을 줄이면 이 색상의 재고가 ${negative.next}개가 되어 저장할 수 없습니다. 현재 재고: ${negative.stock}개`
    : `이 매입을 다른 색상이나 직접 입력으로 바꾸면 이전 색상의 재고가 ${negative.next}개가 되어 저장할 수 없습니다. 현재 재고: ${negative.stock}개`;
}

export type OpeningStockChange = { colorName: string; currentStock: number; previousOpeningStock: number; nextOpeningStock: number };

/** 이슈 #63: 기존 색상의 초기 재고를 줄여 재고가 음수가 되면 한국어 거부 이유. 줄지 않는 색상은 보지 않는다. */
export function openingStockChangeError(rows: OpeningStockChange[]): string | null {
  for (const row of rows) {
    if (row.nextOpeningStock >= row.previousOpeningStock) continue;
    const next = row.currentStock - row.previousOpeningStock + row.nextOpeningStock;
    if (next < 0) return `${row.colorName}의 초기 재고를 ${row.nextOpeningStock}개로 바꾸면 재고가 ${next}개가 되어 저장할 수 없습니다. 현재 재고: ${row.currentStock}개`;
  }
  return null;
}
