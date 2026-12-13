// #67 REQ-20 매입·매출 기간 합계. 기준: docs/specs/67.md 완료 조건 34~42.
// 조건(`$match`)은 순수 함수로 확인하고, 집계 파이프라인($lookup·$set·$group)은 아래 작은 계산기로 실제로 돌려 본다.
// 실제 MongoDB 확인은 tests/partners-totals.integration.test.ts(로컬 DB가 있을 때).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ObjectId, type Document } from "mongodb";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => db }));

import { TransactionTotals } from "@/components/transactions/TransactionTotals";
import { transactionTotals } from "@/lib/dal/feed";
import { EMPTY_SALE_TOTALS, toTotals, totalsMatch, totalsPipeline, transactionMatch } from "@/lib/transactions/totals";
import { transactionPeriodRange } from "@/lib/utils/date";
import { formatSignedKRW, formatTotalsPeriod } from "@/lib/utils/format";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

// ---- 작은 집계 계산기: 이 파이프라인이 쓰는 연산자만 ----
function field(doc: Document, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => Array.isArray(value) ? value.map((item) => (item as Document)?.[key]).filter((item) => item !== undefined) : (value as Document | undefined)?.[key], doc);
}
function typeOf(value: unknown) { return value === undefined ? "missing" : value === null ? "null" : value instanceof ObjectId ? "objectId" : typeof value === "number" ? "double" : typeof value; }
const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null) || String(a) === String(b) && typeOf(a) === typeOf(b);
function evaluate(expr: unknown, doc: Document): unknown {
  if (typeof expr === "string") return expr.startsWith("$") ? field(doc, expr.slice(1)) : expr;
  if (expr === null || typeof expr !== "object" || Array.isArray(expr)) return expr;
  const [op, raw] = Object.entries(expr as Document)[0];
  const args = (Array.isArray(raw) ? raw : [raw]).map((item) => evaluate(item, doc));
  switch (op) {
    case "$or": return args.some(Boolean);
    case "$and": return args.every(Boolean);
    case "$eq": return same(args[0], args[1]);
    case "$ifNull": return args[0] ?? args[1];
    case "$type": return typeOf(args[0]);
    case "$cond": return args[0] ? args[1] : args[2];
    case "$isNumber": return typeof args[0] === "number";
    case "$first": return Array.isArray(args[0]) ? args[0][0] : undefined;
    case "$subtract": return (args[0] as number) - (args[1] as number);
    case "$multiply": return (args[0] as number) * (args[1] as number);
    default: throw new Error(`계산기에 없는 연산자 ${op}`);
  }
}
/** $match는 건너뛴다(조건은 순수 함수 테스트로 확인). 넘겨준 문서가 이미 조건에 맞는 문서다. */
function run(pipeline: Document[], input: Document[], collections: Record<string, Document[]>): Document[] {
  let rows = input.map((doc) => ({ ...doc }));
  for (const stage of pipeline) {
    const [name, spec] = Object.entries(stage)[0] as [string, Document];
    if (name === "$match") continue;
    if (name === "$lookup") rows = rows.map((doc) => ({ ...doc, [spec.as]: (collections[spec.from] ?? []).filter((other) => doc[spec.localField] != null && String(other[spec.foreignField]) === String(doc[spec.localField])) }));
    else if (name === "$set") rows = rows.map((doc) => ({ ...doc, ...Object.fromEntries(Object.entries(spec).map(([key, value]) => [key, evaluate(value, doc)])) }));
    else if (name === "$group") {
      if (!rows.length) return [];
      const out: Document = { _id: null };
      for (const [key, acc] of Object.entries(spec)) if (key !== "_id") out[key] = rows.reduce((sum, doc) => sum + (Number(evaluate((acc as Document).$sum, doc)) || 0), 0);
      rows = [out];
    } else throw new Error(`계산기에 없는 단계 ${name}`);
  }
  return rows;
}

const PA = new ObjectId(); const PB = new ObjectId(); const VA = new ObjectId(); const VB = new ObjectId();
const products = [{ _id: PA, purchaseCost: 9999 }, { _id: PB, purchaseCost: 7000 }];
const sale = (extra: Document) => ({ _id: new ObjectId(), soldAt: new Date("2026-12-05T00:00:00Z"), status: "ACTIVE", ...extra });
// 완료 조건 38의 예: A(2 × 10,000, 스냅숏 6,000), B(1 × 5,000, 스냅숏 없음, 지금 원가 7,000), 직접 입력 C(3,000)
const A = sale({ inputType: "PRODUCT", productId: PA, productVariantId: VA, quantity: 2, unitPrice: 10000, totalAmount: 20000, purchaseCostSnapshot: 6000 });
const B = sale({ inputType: "PRODUCT", productId: PB, productVariantId: VB, quantity: 1, unitPrice: 5000, totalAmount: 5000 });
const C = sale({ inputType: "MANUAL", productId: null, productVariantId: null, quantity: 1, unitPrice: 3000, totalAmount: 3000, purchaseCostSnapshot: null });

let rows: Document[] = [];
let lastPipeline: Document[] = [];
const db = { collection: () => ({ aggregate: (pipeline: Document[]) => { lastPipeline = pipeline; return { next: async () => run(pipeline, rows, { products })[0] ?? null }; } }) };
const period = (query: { start?: string; end?: string }) => transactionPeriodRange(query, new Date("2026-12-12T03:00:00Z"));

describe("조건: 목록과 같은 조건, 정상만 (REQ-20, REQ-07)", () => {
  const query = { start: "2026-12-01", end: "2026-12-12", search: "타월", party: "한빛", brand: "SW", color: "아이", type: "PRODUCT" };
  it("34. 기간·검색어·거래처·브랜드·색상·유형이 목록 조건과 같다", () => {
    for (const kind of ["sales", "purchases"] as const) {
      const list = transactionMatch(kind, query, period(query));
      const totals = totalsMatch(kind, query, period(query));
      expect({ ...totals, status: undefined }).toEqual({ ...list, status: undefined });
      expect(list[kind === "sales" ? "customerName" : "supplierName"]).toEqual({ $regex: "한빛", $options: "i" });
      expect(list["productSnapshot.brand"]).toBe("SW");
      expect(list.$or).toBeDefined();
    }
    const feed = read("lib/dal/feed.ts");
    expect(feed).toContain("transactionMatch(kind, query, transactionPeriodRange(query))");
    expect(feed).toContain("totalsMatch(kind, query, transactionPeriodRange(query))");
  });
  it("35. 취소는 넣지 않는다, 상태 필터가 취소면 아무것도 세지 않는다", () => {
    expect(totalsMatch("sales", {}, {}).status).toBe("ACTIVE");
    expect(totalsMatch("sales", { status: "ACTIVE" }, {}).status).toBe("ACTIVE");
    expect(totalsMatch("purchases", { status: "CANCELED" }, {}).status).toEqual({ $in: [] });
    expect(transactionMatch("purchases", { status: "CANCELED" }, {}).status).toBe("CANCELED");
  });
  it("36. 기간 경계는 서울 기준(시작일 00:00 이상, 끝일 다음날 00:00 미만)", () => {
    const match = totalsMatch("sales", { start: "2026-12-01", end: "2026-12-12" }, period({ start: "2026-12-01", end: "2026-12-12" }));
    expect(match.soldAt).toEqual({ $gte: new Date("2026-11-30T15:00:00.000Z"), $lt: new Date("2026-12-12T15:00:00.000Z") });
    expect(totalsMatch("purchases", { start: "", end: "" }, period({ start: "", end: "" })).purchasedAt).toBeUndefined();
  });
  it("34. DB 한 번 집계, skip·limit 없음", () => {
    for (const kind of ["sales", "purchases"] as const) {
      const stages = totalsPipeline(kind, { status: "ACTIVE" }).map((stage) => Object.keys(stage)[0]);
      expect(stages.filter((name) => name === "$group")).toHaveLength(1);
      expect(stages).not.toContain("$skip");
      expect(stages).not.toContain("$limit");
      expect(stages[0]).toBe("$match");
    }
  });
});

describe("합계 계산 (REQ-20)", () => {
  it("34. 매입: 21건이 넘어도 전체 { count, totalAmount }", async () => {
    rows = Array.from({ length: 25 }, (_, i) => ({ _id: new ObjectId(), totalAmount: 1000 + i, status: "ACTIVE" }));
    expect(await transactionTotals("purchases", { start: "", end: "" })).toEqual({ count: 25, totalAmount: 25 * 1000 + 300 });
    expect(lastPipeline[0].$match.status).toBe("ACTIVE");
  });
  it("37·38. 매출: 전체 건수·금액, 순이익 = Σ(합계 − 원가 × 수량), 원가 모름은 따로", async () => {
    rows = [A, B, C];
    expect(await transactionTotals("sales", { start: "", end: "" })).toEqual({ count: 3, totalAmount: 28000, profit: 6000, profitCount: 2, unknownCostCount: 1, unknownCostAmount: 3000 });
  });
  it("38. 제품을 찾을 수 없는 등록 제품 매출·예전 유형 없는 매출", async () => {
    const gone = sale({ inputType: "PRODUCT", productId: new ObjectId(), productVariantId: new ObjectId(), quantity: 1, totalAmount: 4000 });
    const legacy = sale({ productId: PB, productVariantId: VB, quantity: 2, totalAmount: 10000 }); // inputType 없음 → 등록 제품, 원가 7,000
    const legacyManual = sale({ productId: null, productVariantId: null, quantity: 1, totalAmount: 2000 });
    rows = [gone, legacy, legacyManual];
    expect(await transactionTotals("sales", { start: "", end: "" })).toEqual({ count: 3, totalAmount: 16000, profit: -4000, profitCount: 1, unknownCostCount: 2, unknownCostAmount: 6000 });
  });
  it("39. 거래가 없으면 모두 0", async () => {
    rows = [];
    expect(await transactionTotals("sales", {})).toEqual(EMPTY_SALE_TOTALS);
    expect(await transactionTotals("purchases", {})).toEqual({ count: 0, totalAmount: 0 });
    expect(toTotals("sales", null)).toEqual({ count: 0, totalAmount: 0, profit: 0, profitCount: 0, unknownCostCount: 0, unknownCostAmount: 0 });
  });
});

describe("합계 카드 S-07·S-09 (REQ-20)", () => {
  it("40. 총 매입 금액·건수와 조회 기간", () => {
    const html = renderToStaticMarkup(<TransactionTotals kind="purchase" totals={{ count: 5, totalAmount: 304000 }} start="2026-12-01" end="2026-12-12" />);
    expect(html).toContain('<section class="card totals" aria-labelledby="purchases-totals"><div class="totals-head"><h2 id="purchases-totals">조회 기간 합계</h2><p class="note">2026년 12월 1일 ~ 12월 12일</p></div>');
    expect(html).toContain('<div class="total-item"><span>총 매입</span><b>304,000원</b><small>정상 거래 5건</small></div>');
    expect(html).not.toContain("순이익");
    expect(html).toContain("<p class=\"note\">취소 거래는 합계에서 빼요.</p>");
  });
  it("40. 총 매출·순이익, 음수는 −와 danger 색", () => {
    const html = renderToStaticMarkup(<TransactionTotals kind="sale" totals={{ count: 1234, totalAmount: 1234567, profit: -12000, profitCount: 3, unknownCostCount: 0, unknownCostAmount: 0 }} start="" end="" />);
    expect(html).toContain("<span>총 매출</span><b>1,234,567원</b><small>정상 거래 1,234건</small>");
    expect(html).toContain('<span>순이익</span><b class="neg">−12,000원</b><small>내 원가 기준 · 3건</small>');
    expect(html).toContain("전체 기간");
    expect(formatSignedKRW(6000)).toBe("6,000원");
    expect(formatSignedKRW(0)).toBe("0원");
  });
  it("41. 원가 모름 안내는 1건 이상일 때만, 취소 안내는 늘", () => {
    const totals = { count: 3, totalAmount: 28000, profit: 6000, profitCount: 2, unknownCostCount: 1, unknownCostAmount: 3000 };
    const html = renderToStaticMarkup(<TransactionTotals kind="sale" totals={totals} start="2026-12-01" end="2026-12-12" />);
    expect(html).toContain("<p class=\"note\">직접 입력 등 원가를 모르는 매출 1건(3,000원)은 순이익에서 뺐어요.</p><p class=\"note\">취소 거래는 합계에서 빼요.</p>");
    expect(renderToStaticMarkup(<TransactionTotals kind="sale" totals={{ ...totals, unknownCostCount: 0, unknownCostAmount: 0 }} />)).not.toContain("원가를 모르는");
  });
  it("조회 기간 글자", () => {
    expect(formatTotalsPeriod("2025-12-20", "2026-01-05")).toBe("2025년 12월 20일 ~ 2026년 1월 5일");
    expect(formatTotalsPeriod("2026-12-01", "")).toBe("12월 1일부터");
    expect(formatTotalsPeriod(undefined, "2026-12-12")).toBe("12월 12일까지");
    expect(formatTotalsPeriod()).toBe("전체 기간");
  });
  it("42. 목록과 같은 조건으로 서버에서 다시 계산(검색·조건 초기화 = 주소 변경), 무한 스크롤은 합계를 건드리지 않는다", () => {
    const list = read("components/transactions/TransactionList.tsx");
    expect(list).toContain("transactionTotals(feedKind, filter)");
    expect(list).toContain("transactionFeed(feedKind, filter)");
    expect(list.indexOf("<TransactionFilters")).toBeLessThan(list.indexOf("<TransactionTotals"));
    expect(list.indexOf("<TransactionTotals")).toBeLessThan(list.indexOf("<InfiniteFeed"));
    expect(read("components/common/InfiniteFeed.tsx")).not.toContain("Totals");
  });
});
