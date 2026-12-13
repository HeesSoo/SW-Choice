// #67 REQ-20 매출 원가 스냅숏(`purchaseCostSnapshot`). 기준: docs/specs/67.md 완료 조건 32·33.
// 실제 DB 확인은 tests/partners-totals.integration.test.ts. 여기서는 규칙(순수 함수)과 저장 문서 모양을 가짜 DB로 본다.
import { describe, expect, it, vi } from "vitest";
import { ObjectId, type Document } from "mongodb";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => db }));

import { saveTransaction, type TransactionInput } from "@/lib/dal/transactions";
import { decideCostSnapshot } from "@/lib/transactions/snapshot";

const P1 = new ObjectId(); const P2 = new ObjectId(); const V1 = new ObjectId(); const V2 = new ObjectId();
const docs: Record<string, Document[]> = {
  products: [
    { _id: P1, name: "데일리 타월", specification: "", brand: "SW", purchaseCost: 3000, isActive: true },
    { _id: P2, name: "호텔 타월", specification: "", brand: "SW", purchaseCost: 4500, isActive: true },
  ],
  productVariants: [
    { _id: V1, productId: P1, colorName: "아이보리", openingStock: 100, lowStockThreshold: 5, isActive: true },
    { _id: V2, productId: P2, colorName: "화이트", openingStock: 100, lowStockThreshold: 5, isActive: true },
  ],
  purchases: [], sales: [],
};
const matches = (doc: Document, filter: Document) => Object.entries(filter).every(([key, value]) => String(doc[key]) === String(value));
const db = {
  collection: (name: string) => ({
    findOne: async (filter: Document) => docs[name].find((d) => matches(d, filter)) ?? null,
    aggregate: () => ({ next: async () => null }),
    updateOne: async (filter: Document, update: Document) => {
      const doc = docs[name].find((d) => matches(d, { _id: filter._id }));
      if (doc) Object.assign(doc, update.$set ?? {});
      return { matchedCount: doc ? 1 : 0 };
    },
    insertOne: async (doc: Document) => { const insertedId = new ObjectId(); docs[name].push({ _id: insertedId, ...doc }); return { insertedId }; },
  }),
};
const linked = (productId: ObjectId, variantId: ObjectId, extra: Partial<TransactionInput> = {}): TransactionInput => ({ date: new Date("2026-12-01T00:00:00Z"), inputType: "PRODUCT", productId: productId.toHexString(), productVariantId: variantId.toHexString(), name: "", specification: "", brand: "", colorName: "", quantity: 2, unitAmount: 5000, partyName: null, note: null, ...extra });
const find = (name: string, id: string) => docs[name].find((d) => d._id.toHexString() === id)!;

describe("decideCostSnapshot (REQ-20)", () => {
  const P = "a".repeat(24); const Q = "b".repeat(24); const V = "1".repeat(24);
  it("직접 입력은 null, 새 등록 제품 매출은 지금 원가", () => {
    expect(decideCostSnapshot(null, { inputType: "MANUAL", productId: null }, 3000)).toBeNull();
    expect(decideCostSnapshot(null, { inputType: "PRODUCT", productId: P }, 3000)).toBe(3000);
    expect(decideCostSnapshot(null, { inputType: "PRODUCT", productId: P }, undefined)).toBeNull();
  });
  it("같은 제품이면 기존 값 유지, 기존 값이 없으면 지금 원가, 다른 제품이면 새 제품 원가", () => {
    const existing = { inputType: "PRODUCT" as const, productId: P, productVariantId: V, purchaseCostSnapshot: 2500 };
    expect(decideCostSnapshot(existing, { inputType: "PRODUCT", productId: P.toUpperCase() }, 9999)).toBe(2500);
    expect(decideCostSnapshot({ ...existing, purchaseCostSnapshot: undefined }, { inputType: "PRODUCT", productId: P }, 3100)).toBe(3100);
    expect(decideCostSnapshot({ ...existing, purchaseCostSnapshot: null }, { inputType: "PRODUCT", productId: P }, 3100)).toBe(3100);
    expect(decideCostSnapshot(existing, { inputType: "PRODUCT", productId: Q }, 4500)).toBe(4500);
    expect(decideCostSnapshot(existing, { inputType: "MANUAL", productId: null }, 4500)).toBeNull();
    expect(decideCostSnapshot({ inputType: "MANUAL", productId: null, productVariantId: null, purchaseCostSnapshot: null }, { inputType: "PRODUCT", productId: P }, 3000)).toBe(3000);
  });
});

describe("저장 문서 (REQ-20, REQ-05)", () => {
  it("32. 등록 제품 매출은 그때 원가, 직접 입력 매출은 null, 매입에는 필드 없음", async () => {
    const saleId = await saveTransaction("sale", linked(P1, V1));
    expect(find("sales", saleId).purchaseCostSnapshot).toBe(3000);
    const manualId = await saveTransaction("sale", { ...linked(P1, V1), inputType: "MANUAL", productId: null, productVariantId: null, name: "손수건", colorName: "" });
    expect(find("sales", manualId).purchaseCostSnapshot).toBeNull();
    expect(find("sales", manualId).variantSnapshot).toEqual({ colorName: "", colorCode: null });
    const purchaseId = await saveTransaction("purchase", linked(P1, V1));
    expect("purchaseCostSnapshot" in find("purchases", purchaseId)).toBe(false);
  });
  it("33. 원가를 바꿔도 같은 제품으로 수정하면 처음 값, 다른 제품으로 바꾸면 새 제품의 지금 원가", async () => {
    const saleId = await saveTransaction("sale", linked(P1, V1));
    docs.products[0].purchaseCost = 3500;
    await saveTransaction("sale", linked(P1, V1, { quantity: 3 }), saleId);
    expect(find("sales", saleId)).toMatchObject({ quantity: 3, purchaseCostSnapshot: 3000 });
    await saveTransaction("sale", linked(P2, V2), saleId);
    expect(find("sales", saleId).purchaseCostSnapshot).toBe(4500);
    // 예전 매출(스냅숏 없음)을 같은 제품으로 고치면 지금 원가로 채운다.
    const old = find("sales", saleId); delete old.purchaseCostSnapshot;
    docs.products[1].purchaseCost = 4700;
    await saveTransaction("sale", linked(P2, V2), saleId);
    expect(find("sales", saleId).purchaseCostSnapshot).toBe(4700);
    await saveTransaction("sale", { ...linked(P2, V2), inputType: "MANUAL", productId: null, productVariantId: null, name: "손수건", colorName: "" }, saleId);
    expect(find("sales", saleId).purchaseCostSnapshot).toBeNull();
  });
});
