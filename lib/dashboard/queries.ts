// 이슈 #10: 대시보드 집계 조건(순수 함수). DB 호출은 lib/dal/dashboard.ts가 한다.
import { stockStatus } from "@/lib/inventory/stock-status";
import { seoulMonthRange } from "@/lib/utils/date";

export type DashboardKind = "purchase" | "sale";
const dateField = (kind: DashboardKind) => (kind === "sale" ? "soldAt" : "purchasedAt");

/** 최근 거래 표에 보여 줄 건수(이슈 #2 결정 4: 정상 거래만). */
export const RECENT_LIMIT = 5;

/** 서울 기준 이번 달 [1일 00:00, 다음 달 1일 00:00)의 정상 거래 합계 파이프라인. */
export function monthTotalPipeline(kind: DashboardKind, now = new Date()): [{ $match: Record<string, unknown> }, { $group: { _id: null; total: { $sum: string } } }] {
  const { start, end } = seoulMonthRange(now);
  return [{ $match: { status: "ACTIVE", [dateField(kind)]: { $gte: start, $lt: end } } }, { $group: { _id: null, total: { $sum: "$totalAmount" } } }];
}

/** 최근 거래: 정상 거래만 최신순(같은 날이면 나중에 만든 것 먼저). */
export function recentQuery(kind: DashboardKind) {
  return { filter: { status: "ACTIVE" }, sort: { [dateField(kind)]: -1, _id: -1 } as Record<string, 1 | -1> };
}

type CountProduct = { isActive: boolean; totalStock?: number | null; variants: { stock?: number | null; isActive: boolean; lowStockThreshold: number }[] };

/** 카드 숫자. 부족·품절은 활성 제품의 활성 색상만 센다(이슈 #2 결정 11, 링크도 `active=true`). 전체 재고는 모든 제품 합(기존 그대로). */
export function stockCounts(products: CountProduct[]) {
  const active = products.filter(product => product.isActive);
  const variants = active.flatMap(product => product.variants).filter(variant => variant.isActive);
  const status = variants.map(variant => stockStatus(variant.stock, variant.lowStockThreshold).key);
  return {
    activeProducts: active.length,
    activeVariants: variants.length,
    totalStock: products.reduce((sum, product) => sum + (product.totalStock ?? 0), 0),
    lowStock: status.filter(key => key === "low").length,
    outOfStock: status.filter(key => key === "out").length,
  };
}
