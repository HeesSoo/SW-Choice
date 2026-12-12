// 이슈 #56: 한 트랜잭션 세션 안에서 DB 명령을 동시에 보내면 레플리카셋 MongoDB가
// "Only servers in a sharded cluster can start a new transaction ..."으로 거부한다.
// 로컬 DB 없이도 CI에서 막도록, 같은 세션에 명령이 겹치면 실패하는 가짜 DB로 확인한다.
import { describe, expect, it, vi } from "vitest";
import { ObjectId, type Document } from "mongodb";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => db }));

import { saveTransaction, cancelTransaction, type TransactionInput } from "@/lib/dal/transactions";

const productId = new ObjectId();
const variantId = new ObjectId();
const docs: Record<string, Document[]> = {
  products: [{ _id: productId, name: "세션검증", specification: "", brand: "검증", isActive: true }],
  productVariants: [{ _id: variantId, productId, colorName: "기본", openingStock: 10, lowStockThreshold: 5, isActive: true }],
  purchases: [], sales: [],
};
const inFlight = new Map<unknown, number>();
const overlaps: string[] = [];
/** 세션이 있는 명령이 같은 세션의 다른 명령과 겹치면 기록한다. */
async function op<T>(name: string, options: { session?: unknown } | undefined, work: () => T): Promise<T> {
  const session = options?.session;
  if (session) {
    if ((inFlight.get(session) ?? 0) > 0) overlaps.push(name);
    inFlight.set(session, (inFlight.get(session) ?? 0) + 1);
  }
  await new Promise((resolve) => setTimeout(resolve, 1));
  try { return work(); } finally { if (session) inFlight.set(session, inFlight.get(session)! - 1); }
}
const matches = (doc: Document, filter: Document) => Object.entries(filter).every(([key, value]) => String(doc[key]) === String(value));
const db = {
  client: { startSession: () => ({ withTransaction: async (fn: () => Promise<unknown>) => { await fn(); }, endSession: async () => undefined }) },
  collection: (name: string) => ({
    findOne: (filter: Document, options?: { session?: unknown }) => op(`${name}.findOne`, options, () => docs[name].find((d) => matches(d, filter)) ?? null),
    aggregate: (_: Document[], options?: { session?: unknown }) => ({ next: () => op(`${name}.aggregate`, options, () => null) }),
    updateOne: (filter: Document, update: Document, options?: { session?: unknown }) => op(`${name}.updateOne`, options, () => {
      const doc = docs[name].find((d) => matches(d, { _id: filter._id }));
      if (doc) Object.assign(doc, update.$set ?? {});
      return { matchedCount: doc ? 1 : 0 };
    }),
    insertOne: (doc: Document, options?: { session?: unknown }) => op(`${name}.insertOne`, options, () => {
      const insertedId = new ObjectId(); docs[name].push({ _id: insertedId, ...doc }); return { insertedId };
    }),
  }),
};
const input: TransactionInput = { date: new Date("2026-12-01T00:00:00Z"), inputType: "PRODUCT", productId: productId.toHexString(), productVariantId: variantId.toHexString(), name: "세션검증", specification: "", brand: "검증", colorName: "기본", quantity: 3, unitAmount: 100, partyName: null, note: null };

describe("트랜잭션 세션 안의 DB 명령은 차례로 보낸다 (#56)", () => {
  it("매입·매출 저장·수정·취소에서 같은 세션 명령이 겹치지 않는다", async () => {
    await saveTransaction("purchase", input);
    const saleId = await saveTransaction("sale", input);
    await saveTransaction("sale", { ...input, quantity: 4 }, saleId);
    await cancelTransaction("sale", saleId);
    expect(overlaps).toEqual([]);
    expect(docs.sales[0].status).toBe("CANCELED");
  });
});
