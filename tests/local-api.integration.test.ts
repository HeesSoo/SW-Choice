// 이슈 #56: 테스트용 로컬 MongoDB(레플리카셋)에서 Server Action과 조회를 실제로 실행한다.
// 실행: SWCHOICE_LOCAL_API_CHECK=1 MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0 npx vitest run tests/local-api.integration.test.ts
// 안전장치: MONGODB_URI가 127.0.0.1·localhost가 아니면 돌지 않는다. 전용 DB(swchoiceDevLocalApi)만 쓰고,
// 이 테스트가 만든 표시(__localApiCheck)가 없는 DB는 지우지 않고 멈춘다.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MongoClient, ObjectId, type Db } from "mongodb";

vi.mock("server-only", () => ({}));
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => { jar.set(name, value); },
    delete: (name: string) => { jar.delete(name); },
  }),
}));
class Redirect extends Error { constructor(public url: string) { super(`NEXT_REDIRECT ${url}`); } }
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Redirect(url); } }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => db }));

import { loginAction, logoutAction } from "@/app/actions/auth";
import { deactivateProductAction, saveProductAction } from "@/app/actions/products";
import { cancelTransactionAction, saveTransactionAction } from "@/app/actions/transactions";
import { getProducts, stockForVariant } from "@/lib/dal/catalog";
import { getDashboardData } from "@/lib/dal/dashboard";
import { catalogFeed, transactionFeed } from "@/lib/dal/feed";
import { getTransaction } from "@/lib/dal/transactions";
import { LOGIN_FAILED } from "@/lib/auth/credentials";
import { seoulDateValue } from "@/lib/utils/date";

const uri = process.env.MONGODB_URI ?? "";
const local = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(uri);
const enabled = process.env.SWCHOICE_LOCAL_API_CHECK === "1" && local;
const DB_NAME = "swchoiceDevLocalApi";
const MARKER = "__localApiCheck";
let client: MongoClient;
let db: Db;
let owned = false; // 소유 확인을 통과해야만 정리 단계에서 DB를 지운다(#59).

const form = (fields: Record<string, unknown>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, typeof value === "string" ? value : JSON.stringify(value));
  return data;
};
/** Action을 실행해 redirect면 그 주소를, 아니면 결과를 돌려준다. */
const run = async <T>(action: () => Promise<T>): Promise<{ redirect?: string; result?: T }> => {
  try { return { result: await action() }; }
  catch (error) { if (error instanceof Redirect) return { redirect: error.url }; throw error; }
};
const today = seoulDateValue();
const product = (overrides: Record<string, unknown> = {}) => ({
  name: "로컬검증 티셔츠", specification: "M", brand: "검증브랜드", headOfficeCost: 5000, purchaseCost: 4000, defaultSalePrice: 9000,
  variants: [{ colorName: "검정", openingStock: "", lowStockThreshold: "" }, { colorName: "흰색", openingStock: 3, lowStockThreshold: 2 }],
  ...overrides,
});
const trade = (p: { id: string; variants: { id: string; colorName: string }[] }, quantity: number, overrides: Record<string, unknown> = {}) => ({
  date: today, inputType: "PRODUCT", productId: p.id, productVariantId: p.variants[0].id,
  name: "로컬검증 티셔츠", specification: "M", brand: "검증브랜드", colorName: p.variants[0].colorName,
  quantity, unitAmount: 1000, partyName: "로컬거래처", note: null, ...overrides,
});
const findProduct = async (name: string) => (await getProducts()).find((p) => p.name === name)!;
const stockOf = async (variantId: string) => stockForVariant(new ObjectId(variantId));

describe.skipIf(!enabled)("로컬 DB Server Action 통합 확인 (#56)", () => {
  beforeAll(async () => {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
    await client.connect();
    db = client.db(DB_NAME);
    const existing = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
    if (existing.length && !existing.includes(MARKER)) throw new Error(`${DB_NAME}에 이 테스트가 만들지 않은 데이터가 있어 멈춥니다.`);
    owned = true;
    await db.dropDatabase();
    await db.collection(MARKER).insertOne({ createdAt: new Date() });
    // scripts/create-indexes.mjs와 같은 고유 인덱스(색상 중복 방지)를 이 DB에만 만든다.
    await db.collection("productVariants").createIndex({ productId: 1, normalizedColorName: 1 }, { unique: true });
    await db.collection("productVariants").createIndex({ sku: 1 }, { unique: true, sparse: true });
    await db.collection("products").createIndex({ productCode: 1 }, { unique: true, sparse: true });
    process.env.SESSION_SECRET = "local-api-check-secret-0123456789abcdef";
    process.env.LOGIN_ID = "local-tester";
    process.env.LOGIN_PASSWORD = "local-password";
  });
  afterAll(async () => { if (owned) await db.dropDatabase(); await client?.close(); });

  it("1. 로그인: 빈 값·틀린 값은 거부, 맞으면 세션 쿠키를 만들고 대시보드로 보낸다 — REQ-02", async () => {
    expect((await run(() => loginAction({}, form({ loginId: "", password: "" })))).result).toEqual({ error: "아이디와 비밀번호를 입력해 주세요." });
    expect((await run(() => loginAction({}, form({ loginId: "local-tester", password: "wrong" })))).result).toEqual({ error: LOGIN_FAILED });
    expect(jar.size).toBe(0);
    expect((await run(() => loginAction({}, form({ loginId: "local-tester", password: "local-password" })))).redirect).toBe("/dashboard");
    expect(jar.size).toBe(1);
  });

  it("2. 세션이 없으면 저장 Action이 로그인으로 보낸다 — REQ-03", async () => {
    const saved = new Map(jar); jar.clear();
    expect((await run(() => saveProductAction({}, form({ payload: product() })))).redirect).toBe("/login");
    expect(await db.collection("products").countDocuments()).toBe(0);
    for (const [k, v] of saved) jar.set(k, v);
  });

  it("3. 제품 저장: 검증 오류는 칸별로, 빈 초기 재고·부족 기준은 0·5로 저장한다 — REQ-04, REQ-10", async () => {
    const invalid = (await run(() => saveProductAction({}, form({ payload: product({ name: "" }) })))).result;
    expect(invalid?.fieldErrors?.name).toBe("제품명은 필수입니다.");
    const dup = (await run(() => saveProductAction({}, form({ payload: product({ variants: [{ colorName: "검정" }, { colorName: " 검정 " }] }) })))).result;
    expect(dup?.fieldErrors?.variants).toBe("같은 색상명을 중복 등록할 수 없습니다.");
    expect((await run(() => saveProductAction({}, form({ payload: product() })))).redirect).toBe("/products?saved=1");
    const p = await findProduct("로컬검증 티셔츠");
    const black = p.variants.find((v) => v.colorName === "검정")!;
    expect([black.openingStock, black.lowStockThreshold, black.stock]).toEqual([0, 5, 0]);
    expect(p.totalStock).toBe(3);
  });

  it("4. 매입·매출 저장·수정과 재고 부족 거부 — REQ-05, REQ-06", async () => {
    const p = await findProduct("로컬검증 티셔츠");
    const black = p.variants.find((v) => v.colorName === "검정")!;
    const ordered = { ...p, variants: [black] };
    const first = await run(() => saveTransactionAction({}, form({ kind: "purchase", payload: trade(ordered, 10) })));
    expect(first.redirect).toBe("/purchases?saved=1");
    expect(await stockOf(black.id)).toBe(10);
    expect((await run(() => saveTransactionAction({}, form({ kind: "sale", payload: trade(ordered, 4) })))).redirect).toBe("/sales?saved=1");
    expect(await stockOf(black.id)).toBe(6);
    expect((await run(() => saveTransactionAction({}, form({ kind: "sale", payload: trade(ordered, 7) })))).result)
      .toEqual({ error: "선택한 색상의 재고가 부족합니다. 현재 재고: 6개" });
    const sale = (await transactionFeed("sales", {})).items[0];
    expect((await run(() => saveTransactionAction({}, form({ kind: "sale", id: sale.id, payload: trade(ordered, 11) })))).result)
      .toEqual({ error: "선택한 색상의 재고가 부족합니다. 현재 수정 가능 재고: 10개" });
    expect((await run(() => saveTransactionAction({}, form({ kind: "sale", id: sale.id, payload: trade(ordered, 10) })))).redirect).toBe("/sales?saved=1");
    expect(await stockOf(black.id)).toBe(0);
    const purchase = (await transactionFeed("purchases", {})).items[0];
    expect((await run(() => saveTransactionAction({}, form({ kind: "purchase", id: purchase.id, payload: trade(ordered, 5) })))).result)
      .toEqual({ error: "매입 수량을 줄이면 이 색상의 재고가 -5개가 되어 저장할 수 없습니다. 현재 재고: 0개" });
    expect(await stockOf(black.id)).toBe(0);
  });

  it("5. 취소: 매입 취소로 음수가 되면 거부하고 검색 조건을 유지, 매출 취소는 재고를 돌린다 — REQ-05, REQ-06", async () => {
    const p = await findProduct("로컬검증 티셔츠");
    const black = p.variants.find((v) => v.colorName === "검정")!;
    const purchase = (await transactionFeed("purchases", {})).items[0];
    const rejected = await run(() => cancelTransactionAction(form({ kind: "purchase", id: purchase.id, from: "?q=%EB%A1%9C%EC%BB%AC" })));
    expect(rejected.redirect).toBe(`/purchases?q=${encodeURIComponent("로컬")}&error=${encodeURIComponent("매입 취소 시 재고가 음수가 되어 취소할 수 없습니다.")}`);
    expect((await getTransaction("purchase", purchase.id))?.status).toBe("ACTIVE");
    const sale = (await transactionFeed("sales", {})).items[0];
    await run(() => cancelTransactionAction(form({ kind: "sale", id: sale.id })));
    expect((await getTransaction("sale", sale.id))?.status).toBe("CANCELED");
    expect(await stockOf(black.id)).toBe(10);
    expect((await run(() => cancelTransactionAction(form({ kind: "sale", id: sale.id })))).redirect).toContain(encodeURIComponent("취소할 수 없는 거래입니다."));
  });

  it("6. 같은 색상에 매출 두 건을 동시에 저장하면 하나만 통과한다 — REQ-06", async () => {
    const p = await findProduct("로컬검증 티셔츠");
    const black = p.variants.find((v) => v.colorName === "검정")!;
    const ordered = { ...p, variants: [black] };
    const results = await Promise.all([7, 7].map((q) => run(() => saveTransactionAction({}, form({ kind: "sale", payload: trade(ordered, q) })))));
    expect(results.filter((r) => r.redirect === "/sales?saved=1")).toHaveLength(1);
    expect(results.filter((r) => r.result?.error?.startsWith("선택한 색상의 재고가 부족합니다."))).toHaveLength(1);
    expect(await stockOf(black.id)).toBe(3);
  });

  it("7. 직접 입력 거래는 재고에 영향이 없고, 제품명 변경 뒤에도 과거 거래 이름이 그대로다 — REQ-05", async () => {
    const manual = trade({ id: "", variants: [{ id: "", colorName: "빨강" }] }, 2, { inputType: "MANUAL", productId: null, productVariantId: null, name: "직접입력 상품", colorName: "빨강" });
    expect((await run(() => saveTransactionAction({}, form({ kind: "sale", payload: manual })))).redirect).toBe("/sales?saved=1");
    const p = await findProduct("로컬검증 티셔츠");
    const payload = { ...product({ name: "로컬검증 티셔츠(새 이름)" }), variants: p.variants.map((v) => ({ id: v.id, colorName: v.colorName, openingStock: v.openingStock, lowStockThreshold: v.lowStockThreshold })) };
    expect((await run(() => saveProductAction({}, form({ id: p.id, payload })))).redirect).toBe("/products?saved=1");
    const sales = (await transactionFeed("sales", {})).items;
    expect(sales.some((s) => s.productSnapshot.name === "직접입력 상품")).toBe(true);
    expect(sales.filter((s) => s.inputType === "PRODUCT").every((s) => s.productSnapshot.name === "로컬검증 티셔츠")).toBe(true);
    const black = (await findProduct("로컬검증 티셔츠(새 이름)")).variants.find((v) => v.colorName === "검정")!;
    expect(await stockOf(black.id)).toBe(3);
  });

  it("8. 대시보드·목록 조회: 이번 달 합계, 부족·품절, 필터 — REQ-07, REQ-08, REQ-09", async () => {
    const data = await getDashboardData();
    // 매입 10개×1000(정상), 매출 정상: 7개×1000 + 직접입력 2개×1000 (취소된 10개는 제외)
    expect(data.monthPurchase).toBe(10000);
    expect(data.monthSale).toBe(9000);
    expect([data.activeProducts, data.activeVariants]).toEqual([1, 2]);
    // 검정 3개(부족 기준 5 → 부족), 흰색 3개(기준 2 → 정상)
    expect([data.lowStock, data.outOfStock]).toEqual([1, 0]);
    expect(data.recentSales.length).toBeLessThanOrEqual(5);
    const low = await catalogFeed("inventory", { stock: "low" });
    expect(low.items.flatMap((p) => p.variants.map((v) => v.colorName))).toEqual(["검정"]);
    expect((await catalogFeed("products", { search: "새 이름" })).items).toHaveLength(1);
    expect((await transactionFeed("sales", { party: "로컬거래처" })).items.length).toBeGreaterThan(0);
  });

  it("9. 비활성화: 제품·색상 모두 비활성, 새 거래 연결은 거부, 기존 거래 메모 수정은 된다 — REQ-04, REQ-05", async () => {
    const p = await findProduct("로컬검증 티셔츠(새 이름)");
    expect((await run(() => deactivateProductAction(form({ id: p.id })))).redirect).toBeUndefined();
    const after = await findProduct("로컬검증 티셔츠(새 이름)");
    expect([after.isActive, ...after.variants.map((v) => v.isActive)]).toEqual([false, false, false]);
    const black = after.variants.find((v) => v.colorName === "검정")!;
    const ordered = { ...after, variants: [black] };
    expect((await run(() => saveTransactionAction({}, form({ kind: "purchase", payload: trade(ordered, 1) })))).result)
      .toEqual({ error: "비활성 제품이나 색상으로는 새로 연결할 수 없습니다." });
    const sale = (await transactionFeed("sales", {})).items.find((s) => s.inputType === "PRODUCT" && s.status === "ACTIVE")!;
    expect((await run(() => saveTransactionAction({}, form({ kind: "sale", id: sale.id, payload: trade(ordered, sale.quantity, { note: "메모 수정" }) })))).redirect).toBe("/sales?saved=1");
    expect((await getTransaction("sale", sale.id))?.note).toBe("메모 수정");
    const missing = await run(() => deactivateProductAction(form({ id: new ObjectId().toHexString(), from: "" })));
    expect(missing.redirect).toBe(`/products?error=${encodeURIComponent("제품을 찾을 수 없습니다.")}`);
    expect((await getDashboardData()).activeProducts).toBe(0);
  });

  it("10. 로그아웃하면 세션 쿠키가 지워진다 — REQ-02", async () => {
    expect((await run(() => logoutAction())).redirect).toBe("/login");
    expect(jar.size).toBe(0);
  });
});
