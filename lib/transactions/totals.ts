// #67 REQ-20: 매입·매출 목록 조회 조건과 기간 합계 집계(순수 함수). 목록(`transactionFeed`)과 합계(`transactionTotals`)가 같은 조건을 쓴다.
import type { Document } from "mongodb";
import { manualTransactionMatch, registeredTransactionMatch } from "@/lib/inventory/transaction-type";
import { escapeSearch, type FeedQuery } from "@/lib/utils/feed";
import type { PurchaseTotals, SaleTotals } from "@/types/domain";

export type TransactionCollection = "sales" | "purchases";

export const dateFieldOf = (kind: TransactionCollection) => (kind === "sales" ? "soldAt" : "purchasedAt");
export const partyFieldOf = (kind: TransactionCollection) => (kind === "sales" ? "customerName" : "supplierName");

/** 기간 경계(`transactionPeriodRange` 결과: 서울 시작일 00:00 이상, 끝일 다음날 00:00 미만). */
export type Period = { start?: Date; end?: Date };

/** 목록 조회 조건: 기간(서울 기준)·검색어·거래처·브랜드·색상·상태·유형. */
export function transactionMatch(kind: TransactionCollection, query: FeedQuery, period: Period): Document {
  const match: Document = {};
  for (const [param, field] of [["search", "productSnapshot.name"], ["party", partyFieldOf(kind)], ["color", "variantSnapshot.colorName"]]) {
    if (query[param]) match[field] = { $regex: escapeSearch(query[param]!), $options: "i" };
  }
  if (query.brand) match["productSnapshot.brand"] = query.brand;
  if (query.status) match.status = query.status;
  if (query.type === "PRODUCT") Object.assign(match, registeredTransactionMatch());
  else if (query.type === "MANUAL") Object.assign(match, manualTransactionMatch());
  const dates: Document = {};
  if (period.start) dates.$gte = period.start;
  if (period.end) dates.$lt = period.end;
  if (Object.keys(dates).length) match[dateFieldOf(kind)] = dates;
  return match;
}

/** 합계 조건: 목록 조건과 같되 상태는 늘 정상(ACTIVE)만. 상태 필터가 정상이 아니면(예: 취소) 아무것도 세지 않는다. */
export function totalsMatch(kind: TransactionCollection, query: FeedQuery, period: Period): Document {
  const match = transactionMatch(kind, query, period);
  match.status = query.status && query.status !== "ACTIVE" ? { $in: [] } : "ACTIVE";
  return match;
}

/** 등록 제품 거래인가(유형이 없던 예전 거래는 제품·색상 ID가 둘 다 있으면 등록 제품). `transactionInputType`과 같은 규칙. */
const REGISTERED = { $or: [
  { $eq: ["$inputType", "PRODUCT"] },
  { $and: [{ $eq: [{ $ifNull: ["$inputType", null] }, null] }, { $eq: [{ $type: "$productId" }, "objectId"] }, { $eq: [{ $type: "$productVariantId" }, "objectId"] }] },
] };

/**
 * DB 한 번 집계(skip·limit 없음). 매출은 원가 = 스냅숏(`purchaseCostSnapshot`)이 숫자면 그 값, 아니면 연결 제품의 지금 내 원가(`$lookup`).
 * 순이익 = Σ(합계 − 원가 × 수량), 원가를 아는 등록 제품 매출만. 원가 모름(직접 입력, 제품을 찾을 수 없음)은 건수·금액을 따로 센다.
 */
export function totalsPipeline(kind: TransactionCollection, match: Document): Document[] {
  if (kind === "purchases") return [{ $match: match }, { $group: { _id: null, count: { $sum: 1 }, totalAmount: { $sum: "$totalAmount" } } }];
  const known = { $isNumber: "$cost" };
  return [
    { $match: match },
    { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "costProduct", pipeline: [{ $project: { purchaseCost: 1 } }] } },
    { $set: { cost: { $cond: [REGISTERED, { $cond: [{ $isNumber: "$purchaseCostSnapshot" }, "$purchaseCostSnapshot", { $first: "$costProduct.purchaseCost" }] }, null] } } },
    { $group: {
      _id: null,
      count: { $sum: 1 },
      totalAmount: { $sum: "$totalAmount" },
      profit: { $sum: { $cond: [known, { $subtract: ["$totalAmount", { $multiply: ["$cost", "$quantity"] }] }, 0] } },
      profitCount: { $sum: { $cond: [known, 1, 0] } },
      unknownCostCount: { $sum: { $cond: [known, 0, 1] } },
      unknownCostAmount: { $sum: { $cond: [known, 0, "$totalAmount"] } },
    } },
  ];
}

export const EMPTY_PURCHASE_TOTALS: PurchaseTotals = { count: 0, totalAmount: 0 };
export const EMPTY_SALE_TOTALS: SaleTotals = { count: 0, totalAmount: 0, profit: 0, profitCount: 0, unknownCostCount: 0, unknownCostAmount: 0 };

/** 집계 결과 한 줄(없으면 null) → 합계. 거래가 없으면 모두 0. */
export function toTotals(kind: "sales", row: Document | null): SaleTotals;
export function toTotals(kind: "purchases", row: Document | null): PurchaseTotals;
export function toTotals(kind: TransactionCollection, row: Document | null): PurchaseTotals | SaleTotals;
export function toTotals(kind: TransactionCollection, row: Document | null): PurchaseTotals | SaleTotals {
  const empty = kind === "sales" ? EMPTY_SALE_TOTALS : EMPTY_PURCHASE_TOTALS;
  return Object.fromEntries(Object.keys(empty).map((key) => [key, Number(row?.[key] ?? 0) || 0])) as unknown as PurchaseTotals | SaleTotals;
}
