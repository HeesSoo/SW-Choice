// 이슈 #67 인수 테스트(QA): 매출 원가 스냅숏과 매입·매출 기간 합계. 기준: docs/specs/67.md 완료 조건 32~42
// [DB] 조건은 MongoDB가 없어 ./67-fake-db.ts(조건·$lookup·$set·$group을 실제로 계산)로 확인한다. 실제 MongoDB 실행은 건너뜀.
// 금액 표기: 팀장 결정으로 "304,000원" 형식(완료 조건 40·41의 "₩" 대신).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId, type Document } from "mongodb";
import { fakeDb, type Calls } from "./67-fake-db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => db }));
vi.mock("@/app/actions/feed", () => ({ loadFeed: vi.fn() }));
vi.mock("@/app/actions/transactions", () => ({ cancelTransactionAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/sales" }));

import { saveTransaction, type TransactionInput } from "@/lib/dal/transactions";
import { transactionFeed, transactionTotals } from "@/lib/dal/feed";
import { TransactionTotals, TOTALS_TEXT } from "@/components/transactions/TransactionTotals";
import { TransactionList } from "@/components/transactions/TransactionList";
import { seoulDayRange } from "@/lib/utils/date";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
let store: Record<string, Document[]> = {};
let calls: Calls = [];
let db = fakeDb(store, calls);
const PA = new ObjectId(); const PB = new ObjectId(); const PGONE = new ObjectId(); const VA = new ObjectId(); const VB = new ObjectId();
beforeEach(() => {
  store = {
    products: [{ _id: PA, name: "데일리 타월", specification: "", brand: "SW", purchaseCost: 3000, isActive: true }, { _id: PB, name: "호텔 타월", specification: "", brand: "SW", purchaseCost: 7000, isActive: true }],
    productVariants: [{ _id: VA, productId: PA, colorName: "아이보리", colorCode: null, openingStock: 100, lowStockThreshold: 5, isActive: true }, { _id: VB, productId: PB, colorName: "화이트", colorCode: null, openingStock: 100, lowStockThreshold: 5, isActive: true }],
    sales: [], purchases: [],
  };
  calls = []; db = fakeDb(store, calls);
});
const linked = (productId: ObjectId, variantId: ObjectId, extra: Partial<TransactionInput> = {}): TransactionInput => ({ date: new Date("2026-12-05T00:00:00Z"), inputType: "PRODUCT", productId: productId.toHexString(), productVariantId: variantId.toHexString(), name: "", specification: "", brand: "", colorName: "", quantity: 2, unitAmount: 5000, partyName: null, note: null, ...extra });
const manual = (extra: Partial<TransactionInput> = {}): TransactionInput => ({ date: new Date("2026-12-05T00:00:00Z"), inputType: "MANUAL", productId: null, productVariantId: null, name: "행사용 손수건", specification: "", brand: "", colorName: "", quantity: 1, unitAmount: 3000, partyName: null, note: null, ...extra });
const byId = (name: string, id: string) => store[name].find((d) => d._id.toHexString() === id)!;

describe("#67 32·33 원가 스냅숏 (REQ-20, REQ-05)", () => {
  it("32. 등록 제품 매출은 그때 purchaseCost, 직접 입력 매출은 null, 매입 문서에는 필드 없음", async () => {
    const saleId = await saveTransaction("sale", linked(PA, VA));
    const manualId = await saveTransaction("sale", manual());
    const purchaseId = await saveTransaction("purchase", linked(PA, VA, { colorName: "아이보리" }));
    const manualPurchaseId = await saveTransaction("purchase", manual({ colorName: "화이트" }));
    expect(byId("sales", saleId).purchaseCostSnapshot).toBe(3000);
    expect(byId("sales", manualId)).toHaveProperty("purchaseCostSnapshot", null);
    expect(byId("purchases", purchaseId)).not.toHaveProperty("purchaseCostSnapshot");
    expect(byId("purchases", manualPurchaseId)).not.toHaveProperty("purchaseCostSnapshot");
  });
  it("33. 원가를 바꾼 뒤 같은 제품 연결로 수정 → 처음 값 유지, 다른 제품으로 바꾸면 새 제품의 지금 원가", async () => {
    const id = await saveTransaction("sale", linked(PA, VA));
    store.products[0].purchaseCost = 9999;
    await saveTransaction("sale", linked(PA, VA, { quantity: 3, unitAmount: 6000 }), id);
    expect(byId("sales", id)).toMatchObject({ purchaseCostSnapshot: 3000, quantity: 3, totalAmount: 18000 });
    await saveTransaction("sale", linked(PB, VB), id);
    expect(byId("sales", id).purchaseCostSnapshot).toBe(7000);
    await saveTransaction("sale", manual(), id);
    expect(byId("sales", id).purchaseCostSnapshot).toBeNull();
    await saveTransaction("sale", linked(PA, VA), id);
    expect(byId("sales", id).purchaseCostSnapshot).toBe(9999);
  });
  it("33 경계. 스냅숏 없는 예전 매출을 같은 연결로 수정하면 지금 원가로 채운다", async () => {
    const old = { _id: new ObjectId(), soldAt: new Date("2026-11-01T00:00:00Z"), productId: PA, productVariantId: VA, productSnapshot: { name: "데일리 타월", specification: "", brand: "SW" }, variantSnapshot: { colorName: "아이보리", colorCode: null }, quantity: 1, unitPrice: 5000, totalAmount: 5000, status: "ACTIVE" };
    store.sales.push(old);
    await saveTransaction("sale", linked(PA, VA, { quantity: 1 }), old._id.toHexString());
    expect(byId("sales", old._id.toHexString()).purchaseCostSnapshot).toBe(3000);
  });
});

// ---- 합계 데이터 ----
const day = (value: string) => new Date(`${value}T00:00:00.000Z`); // 저장 방식: 그날 UTC 00:00
const sale = (extra: Document): Document => ({ _id: new ObjectId(), soldAt: day("2026-12-05"), status: "ACTIVE", productSnapshot: { name: "데일리 타월", specification: "", brand: "SW" }, variantSnapshot: { colorName: "아이보리", colorCode: null }, customerName: null, ...extra });
const purchase = (extra: Document): Document => ({ _id: new ObjectId(), purchasedAt: day("2026-12-05"), status: "ACTIVE", inputType: "PRODUCT", productId: PA, productVariantId: VA, productSnapshot: { name: "데일리 타월", specification: "", brand: "SW" }, variantSnapshot: { colorName: "아이보리", colorCode: null }, supplierName: "한빛상사", quantity: 1, unitCost: 1000, totalAmount: 1000, ...extra });
const DEC = { start: "2026-12-01", end: "2026-12-12" };
// 완료 조건 38의 예
const A = () => sale({ inputType: "PRODUCT", productId: PA, productVariantId: VA, quantity: 2, unitPrice: 10000, totalAmount: 20000, purchaseCostSnapshot: 6000 });
const B = () => sale({ inputType: "PRODUCT", productId: PB, productVariantId: VB, quantity: 1, unitPrice: 5000, totalAmount: 5000 });
const C = () => sale({ inputType: "MANUAL", productId: null, productVariantId: null, productSnapshot: { name: "행사용 손수건", specification: "", brand: "" }, variantSnapshot: { colorName: "", colorCode: null }, quantity: 1, unitPrice: 3000, totalAmount: 3000, purchaseCostSnapshot: null });

async function allFeed(kind: "sales" | "purchases", query: Record<string, string | undefined>) {
  const items = []; let offset: number | null = 0;
  while (offset !== null) { const page = await transactionFeed(kind, query, offset); items.push(...page.items); offset = page.nextOffset; }
  return items;
}

describe("#67 34~36 매입 합계 (REQ-20, REQ-07, S-07)", () => {
  it("34. 목록과 같은 조건(기간·검색어·거래처·브랜드·색상·유형)의 정상 매입 전체 { count, totalAmount }, 21건 넘어도 전체", async () => {
    for (let i = 0; i < 30; i++) store.purchases.push(purchase({ totalAmount: 1000 + i }));
    store.purchases.push(purchase({ supplierName: "다른상사", totalAmount: 50000 }));
    store.purchases.push(purchase({ productSnapshot: { name: "호텔 타월", specification: "", brand: "SW" }, totalAmount: 60000 }));
    store.purchases.push(purchase({ productSnapshot: { name: "데일리 타월", specification: "", brand: "바른섬유" }, totalAmount: 70000 }));
    store.purchases.push(purchase({ variantSnapshot: { colorName: "그레이", colorCode: null }, totalAmount: 80000 }));
    store.purchases.push(purchase({ inputType: "MANUAL", productId: null, productVariantId: null, totalAmount: 90000 }));
    const query = { ...DEC, search: "데일리", party: "한빛", brand: "SW", color: "아이", type: "PRODUCT" };
    const totals = await transactionTotals("purchases", query);
    const sum = Array.from({ length: 30 }, (_, i) => 1000 + i).reduce((a, b) => a + b, 0);
    expect(totals).toEqual({ count: 30, totalAmount: sum });
    // 목록 전체(무한 스크롤 끝까지)와 같은 집합
    const feed = await allFeed("purchases", query);
    expect(feed).toHaveLength(30);
    expect(feed.reduce((s, t) => s + t.totalAmount, 0)).toBe(totals.totalAmount);
    // 조건 없이(전체 기간): 모두 35건
    expect(await transactionTotals("purchases", { start: "", end: "" })).toEqual({ count: 35, totalAmount: sum + 50000 + 60000 + 70000 + 80000 + 90000 });
    // 유형 MANUAL만
    expect(await transactionTotals("purchases", { start: "", end: "", type: "MANUAL" })).toEqual({ count: 1, totalAmount: 90000 });
    // DB 한 번 집계, skip·limit 없음
    const aggregates = calls.filter((c) => c.op === "aggregate" && c.name === "purchases");
    const stages = (aggregates.at(-1)!.args[0] as Document[]).map((s) => Object.keys(s)[0]);
    expect(stages).not.toContain("$skip");
    expect(stages).not.toContain("$limit");
    expect(stages).toContain("$group");
  });
  it("35. 취소 거래는 넣지 않는다. 상태 필터 취소면 0원·0건, 정상이면 정상만", async () => {
    store.purchases.push(purchase({ totalAmount: 1000 }), purchase({ totalAmount: 2000, status: "CANCELED" }));
    expect(await transactionTotals("purchases", DEC)).toEqual({ count: 1, totalAmount: 1000 });
    expect(await transactionTotals("purchases", { ...DEC, status: "CANCELED" })).toEqual({ count: 0, totalAmount: 0 });
    expect(await transactionTotals("purchases", { ...DEC, status: "ACTIVE" })).toEqual({ count: 1, totalAmount: 1000 });
    expect(await transactionTotals("sales", { ...DEC, status: "CANCELED" })).toEqual({ count: 0, totalAmount: 0, profit: 0, profitCount: 0, unknownCostCount: 0, unknownCostAmount: 0 });
  });
  it("36. 기간 경계는 서울 기준(시작일 00:00 이상, 끝일 다음날 00:00 미만), 목록과 같다", async () => {
    const start = seoulDayRange("2026-12-01").start; const end = seoulDayRange("2026-12-12").end;
    expect(start.toISOString()).toBe("2026-11-30T15:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-12T15:00:00.000Z");
    store.purchases.push(
      purchase({ purchasedAt: new Date(start.getTime() - 1), totalAmount: 1 }), // 밖
      purchase({ purchasedAt: start, totalAmount: 10 }), // 안
      purchase({ purchasedAt: day("2026-12-12"), totalAmount: 100 }), // 안(끝일 저장값)
      purchase({ purchasedAt: new Date(end.getTime() - 1), totalAmount: 1000 }), // 안
      purchase({ purchasedAt: end, totalAmount: 10000 }), // 밖
    );
    expect(await transactionTotals("purchases", DEC)).toEqual({ count: 3, totalAmount: 1110 });
    expect((await allFeed("purchases", DEC)).map((t) => t.totalAmount).sort((a, b) => a - b)).toEqual([10, 100, 1000]);
    // 한쪽만 있으면 그쪽 경계만
    expect((await transactionTotals("purchases", { start: "2026-12-01", end: "" })).count).toBe(4);
    expect((await transactionTotals("purchases", { start: "", end: "2026-12-12" })).count).toBe(4);
  });
});

describe("#67 37~39 매출 합계·순이익 (REQ-20, S-09)", () => {
  it("38. 예시: A(스냅숏 6,000) + B(스냅숏 없음, 지금 원가 7,000) + 직접 입력 C → 28,000 / 순이익 6,000", async () => {
    store.sales.push(A(), B(), C());
    expect(await transactionTotals("sales", DEC)).toEqual({ count: 3, totalAmount: 28000, profit: 6000, profitCount: 2, unknownCostCount: 1, unknownCostAmount: 3000 });
  });
  it("37. count·totalAmount는 정상 매출 전체(등록 제품 + 직접 입력), 취소 제외", async () => {
    store.sales.push(A(), C(), { ...B(), status: "CANCELED" }, { ...C(), status: "CANCELED", totalAmount: 99999 });
    const totals = await transactionTotals("sales", DEC);
    expect(totals).toMatchObject({ count: 2, totalAmount: 23000, profit: 8000, profitCount: 1, unknownCostCount: 1, unknownCostAmount: 3000 });
    expect(await transactionTotals("sales", { ...DEC, type: "MANUAL" })).toEqual({ count: 1, totalAmount: 3000, profit: 0, profitCount: 0, unknownCostCount: 1, unknownCostAmount: 3000 });
    expect(await transactionTotals("sales", { ...DEC, type: "PRODUCT" })).toMatchObject({ count: 1, totalAmount: 20000, profit: 8000 });
  });
  it("38 경계. 순이익 음수, 스냅숏 있는 매출·없는 매출 섞임, 원가 0", async () => {
    store.sales.push(
      sale({ inputType: "PRODUCT", productId: PA, productVariantId: VA, quantity: 3, unitPrice: 1000, totalAmount: 3000, purchaseCostSnapshot: 2500 }), // 3000 - 7500 = -4500
      sale({ inputType: "PRODUCT", productId: PB, productVariantId: VB, quantity: 2, unitPrice: 6000, totalAmount: 12000, purchaseCostSnapshot: null }), // 지금 원가 7000: 12000 - 14000 = -2000
      sale({ inputType: "PRODUCT", productId: PA, productVariantId: VA, quantity: 1, unitPrice: 500, totalAmount: 500, purchaseCostSnapshot: 0 }), // 원가 0도 아는 원가: +500
    );
    expect(await transactionTotals("sales", DEC)).toEqual({ count: 3, totalAmount: 15500, profit: -6000, profitCount: 3, unknownCostCount: 0, unknownCostAmount: 0 });
  });
  it("38 경계. 연결 제품을 찾을 수 없는 등록 제품 매출(스냅숏 없음)은 원가 모름, 스냅숏 있으면 아는 원가", async () => {
    store.sales.push(
      sale({ inputType: "PRODUCT", productId: PGONE, productVariantId: new ObjectId(), quantity: 1, unitPrice: 4000, totalAmount: 4000 }),
      sale({ inputType: "PRODUCT", productId: PGONE, productVariantId: new ObjectId(), quantity: 1, unitPrice: 4000, totalAmount: 4000, purchaseCostSnapshot: 1000 }),
    );
    expect(await transactionTotals("sales", DEC)).toEqual({ count: 2, totalAmount: 8000, profit: 3000, profitCount: 1, unknownCostCount: 1, unknownCostAmount: 4000 });
  });
  it("38 경계. 유형 없는 예전 매출: 제품·색상 ID가 있으면 등록 제품(지금 원가), 없으면 직접 입력(원가 모름)", async () => {
    store.sales.push(
      sale({ productId: PB, productVariantId: VB, quantity: 1, unitPrice: 8000, totalAmount: 8000 }),
      sale({ productId: null, productVariantId: null, quantity: 1, unitPrice: 2000, totalAmount: 2000 }),
    );
    expect(await transactionTotals("sales", DEC)).toEqual({ count: 2, totalAmount: 10000, profit: 1000, profitCount: 1, unknownCostCount: 1, unknownCostAmount: 2000 });
  });
  it("38 경계. 직접 입력 매출은 잘못 남은 스냅숏·제품 ID가 있어도 원가 모름", async () => {
    store.sales.push(sale({ inputType: "MANUAL", productId: null, productVariantId: null, quantity: 1, totalAmount: 3000, purchaseCostSnapshot: 1000 }));
    expect(await transactionTotals("sales", DEC)).toMatchObject({ profit: 0, profitCount: 0, unknownCostCount: 1, unknownCostAmount: 3000 });
  });
  it("39. 조건에 맞는 거래가 없으면 모든 값 0", async () => {
    expect(await transactionTotals("sales", DEC)).toEqual({ count: 0, totalAmount: 0, profit: 0, profitCount: 0, unknownCostCount: 0, unknownCostAmount: 0 });
    expect(await transactionTotals("purchases", DEC)).toEqual({ count: 0, totalAmount: 0 });
    store.sales.push(A());
    expect(await transactionTotals("sales", { ...DEC, search: "없는제품" })).toEqual({ count: 0, totalAmount: 0, profit: 0, profitCount: 0, unknownCostCount: 0, unknownCostAmount: 0 });
  });
  it("38. 매출 저장(saveTransaction) → 합계까지 이어서: 저장 뒤 원가를 바꿔도 순이익은 스냅숏 기준", async () => {
    await saveTransaction("sale", linked(PA, VA, { quantity: 2, unitAmount: 5000 })); // 원가 3000 스냅숏
    await saveTransaction("sale", manual({ unitAmount: 3000 }));
    store.products[0].purchaseCost = 9000;
    expect(await transactionTotals("sales", DEC)).toEqual({ count: 2, totalAmount: 13000, profit: 4000, profitCount: 1, unknownCostCount: 1, unknownCostAmount: 3000 });
  });
});

describe("#67 40~42 합계 카드 화면 (REQ-20, S-07, S-09)", () => {
  const html = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>);
  it("40. S-07: 총 매입 금액(쉼표·원)·건수, 조회 기간", () => {
    const card = html(<TransactionTotals kind="purchase" totals={{ count: 1234, totalAmount: 304000 }} start="2026-12-01" end="2026-12-12" />);
    expect(card).toMatch(/<span>총 매입<\/span><b>304,000원<\/b><small>정상 거래 1,234건<\/small>/);
    expect(card).toContain("2026년 12월 1일 ~ 12월 12일");
    expect(card).not.toContain("순이익");
    expect(card).not.toContain("₩");
  });
  it("40. S-09: 총 매출 금액·건수, 순이익, 음수는 앞에 −", () => {
    const base = { count: 3, totalAmount: 28000, profit: 6000, profitCount: 2, unknownCostCount: 0, unknownCostAmount: 0 };
    const card = html(<TransactionTotals kind="sale" totals={base} start="2026-12-01" end="2026-12-12" />);
    expect(card).toMatch(/<span>총 매출<\/span><b>28,000원<\/b><small>정상 거래 3건<\/small>/);
    expect(card).toMatch(/<span>순이익<\/span><b>6,000원<\/b>/);
    const negative = html(<TransactionTotals kind="sale" totals={{ ...base, profit: -12000 }} start="2026-12-01" end="2026-12-12" />);
    expect(negative).toMatch(/<span>순이익<\/span><b class="neg">[−-]12,000원<\/b>/);
    expect(html(<TransactionTotals kind="sale" totals={{ ...base, profit: 0 }} />)).toMatch(/<span>순이익<\/span><b>0원<\/b>/);
  });
  it("40. 기간: 비면 전체 기간, 한쪽만, 연도가 다르면 둘 다 연도", () => {
    expect(html(<TransactionTotals kind="purchase" totals={{ count: 0, totalAmount: 0 }} start="" end="" />)).toContain("전체 기간");
    expect(html(<TransactionTotals kind="purchase" totals={{ count: 0, totalAmount: 0 }} start="2025-12-20" end="2026-01-05" />)).toContain("2025년 12월 20일 ~ 2026년 1월 5일");
    expect(html(<TransactionTotals kind="purchase" totals={{ count: 0, totalAmount: 0 }} start="2026-12-01" end="" />)).toContain("12월 1일부터");
    expect(html(<TransactionTotals kind="purchase" totals={{ count: 0, totalAmount: 0 }} start="" end="2026-12-12" />)).toContain("12월 12일까지");
  });
  it("41. 원가 모름 1건 이상이면 안내(건수·금액), 0이면 없음, 두 화면 모두 취소 제외 안내", () => {
    const base = { count: 3, totalAmount: 304000, profit: 6000, profitCount: 2, unknownCostCount: 1, unknownCostAmount: 3000 };
    const card = html(<TransactionTotals kind="sale" totals={base} />);
    expect(card).toContain("원가를 모르는 매출 1건(3,000원)은 순이익에서 뺐어요");
    expect(html(<TransactionTotals kind="sale" totals={{ ...base, unknownCostCount: 12, unknownCostAmount: 1234567 }} />)).toContain("원가를 모르는 매출 12건(1,234,567원)은 순이익에서 뺐어요");
    expect(html(<TransactionTotals kind="sale" totals={{ ...base, unknownCostCount: 0, unknownCostAmount: 0 }} />)).not.toContain("원가를 모르는");
    expect(card).toContain("취소 거래는 합계에서 빼요.");
    expect(html(<TransactionTotals kind="purchase" totals={{ count: 0, totalAmount: 0 }} />)).toContain("취소 거래는 합계에서 빼요.");
    expect(TOTALS_TEXT.canceled).toBe("취소 거래는 합계에서 빼요.");
  });
  it("42. 목록 화면은 목록과 같은 조건으로 합계를 서버에서 계산해 검색 카드와 목록 사이에 둔다", async () => {
    store.sales.push(A(), B(), C(), sale({ ...A(), _id: new ObjectId(), customerName: "한빛상사", totalAmount: 1000, quantity: 1, purchaseCostSnapshot: 400 }));
    const element = await TransactionList({ kind: "sale", query: { ...DEC, party: "한빛" } });
    const children = (element as { props: { children: { type: unknown; props: Record<string, unknown> }[] } }).props.children;
    const names = children.map((c) => (c.type as { name?: string }).name);
    expect(names).toEqual(["TransactionsHead", "TransactionsNotice", "TransactionFilters", "TransactionTotals", "InfiniteFeed"]);
    const totals = children[3].props;
    expect(totals.totals).toEqual({ count: 1, totalAmount: 1000, profit: 600, profitCount: 1, unknownCostCount: 0, unknownCostAmount: 0 });
    expect(totals).toMatchObject({ kind: "sale", start: DEC.start, end: DEC.end });
    // 같은 조건이 목록에도 간다
    expect(children[4].props.query).toEqual(children[2].props.query);
    // 조건 초기화(빈 조건) → 서울 이번 달 기본 기간으로 다시 계산
    const reset = await TransactionList({ kind: "purchase", query: {} });
    const resetChildren = (reset as { props: { children: { props: Record<string, unknown> }[] } }).props.children;
    expect(resetChildren[3].props.start).toMatch(/^\d{4}-\d{2}-01$/);
    expect(resetChildren[3].props.totals).toEqual({ count: 0, totalAmount: 0 });
  });
  it("42. 무한 스크롤로 더 불러와도 합계는 그대로(합계는 서버 렌더 값, 목록 컴포넌트는 합계를 모른다)", () => {
    const feed = read("components/common/InfiniteFeed.tsx");
    expect(feed).not.toMatch(/totals|transactionTotals/i);
    expect(read("app/actions/feed.ts")).not.toMatch(/transactionTotals/);
    // 검색·조건 초기화는 주소를 바꿔 서버 페이지를 다시 그린다(합계 다시 계산)
    expect(read("components/transactions/TransactionFilters.tsx")).toMatch(/<form key=\{filterKey\(query\)\}/);
  });
});
