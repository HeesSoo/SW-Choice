import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MongoClient, ObjectId, type ClientSession, type Db, type Document } from "mongodb";
import { saveTransaction, cancelTransaction, type TransactionInput } from "../lib/dal/transactions";
import { stockForVariant, getProducts } from "../lib/dal/catalog";
import { catalogFeed, transactionFeed } from "../lib/dal/feed";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => transactionalDb }));
let client: MongoClient;
let session: ClientSession;
let transactionalDb: Db;
const productId = new ObjectId();
const variantId = new ObjectId();
const name = `__stock_check_${productId}`;
const input: TransactionInput = { date: new Date(), inputType: "PRODUCT", productId: productId.toHexString(), productVariantId: variantId.toHexString(), name, specification: "", brand: "검증", colorName: "기본", quantity: 10, unitAmount: 100, partyName: null, note: null };
describe.skipIf(process.env.SWCHOICE_STOCK_CHECK !== "1")("개발 DB 매입 재고 회귀 검증 (모든 쓰기 rollback)", () => {
  beforeAll(async () => {
    client = new MongoClient(process.env.MONGODB_URI!, { serverSelectionTimeoutMS: 10000 });
    await client.connect();
    session = client.startSession();
    session.startTransaction();
    const db = client.db("swchoiceDev");
    // All DAL calls see only this transaction; no fixtures or trades are committed.
    transactionalDb = { collection: (collection: string) => {
      const target = db.collection(collection);
      return {
        find: (filter: Document, options = {}) => target.find(filter, { ...options, session }),
        findOne: (filter: Document, options = {}) => target.findOne(filter, { ...options, session }),
        insertOne: (doc: Document, options = {}) => target.insertOne(doc, { ...options, session }),
        updateOne: (filter: Document, update: Document, options = {}) => target.updateOne(filter, update, { ...options, session }),
        aggregate: (pipeline: Document[], options = {}) => target.aggregate(pipeline, { ...options, session }),
      };
    } } as unknown as Db;
    await db.collection("products").insertOne({ _id: productId, name, specification: "", brand: "검증", headOfficeCost: 100, purchaseCost: 85, defaultSalePrice: 150, isActive: true }, { session });
    await db.collection("productVariants").insertOne({ _id: variantId, productId, colorName: "기본", normalizedColorName: "기본", openingStock: 0, lowStockThreshold: 5, isActive: true }, { session });
  });
  afterAll(async () => {
    try { if (session?.inTransaction()) await session.abortTransaction(); }
    finally { await session?.endSession(); await client?.close(); }
  });
  it("매입 생성·수정·취소와 매출, 과거 유형 누락 거래가 모든 재고 화면에 반영된다", async () => {
    const check = async (expected: number) => {
      expect(await stockForVariant(variantId)).toBe(expected);
      expect((await getProducts()).find(p => p.id === productId.toHexString())?.totalStock).toBe(expected);
      for (const kind of ["products", "inventory"] as const) {
        const page = await catalogFeed(kind, { search: name });
        expect(page.items[0]?.variants[0].stock).toBe(expected);
        expect(page.items[0]?.totalStock).toBe(expected);
      }
    };
    await check(0);
    const purchaseId = await saveTransaction("purchase", input);
    expect((await transactionalDb.collection("purchases").findOne({ _id: new ObjectId(purchaseId) }))?.inputType).toBe("PRODUCT");
    await check(10);
    await saveTransaction("purchase", { ...input, quantity: 15 }, purchaseId);
    await check(15);
    const saleId = await saveTransaction("sale", { ...input, quantity: 4 });
    expect((await transactionalDb.collection("sales").findOne({ _id: new ObjectId(saleId) }))?.inputType).toBe("PRODUCT");
    await check(11);
    await saveTransaction("sale", { ...input, quantity: 6 }, saleId);
    await check(9);
    await saveTransaction("sale", { ...input, quantity: 2 }, saleId);
    await check(13);
    await expect(saveTransaction("sale", { ...input, quantity: 16 }, saleId)).rejects.toThrow("부족");
    await expect(saveTransaction("sale", { ...input, quantity: 14 })).rejects.toThrow("부족");
    await check(13);
    await cancelTransaction("sale", saleId);
    await check(15);
    const oldSale = await transactionalDb.collection("sales").insertOne({ soldAt: new Date(), productId, productVariantId: variantId, productSnapshot: { name, brand: "검증", specification: "" }, variantSnapshot: { colorName: "기본", colorCode: null }, quantity: 3, unitPrice: 100, totalAmount: 300, status: "ACTIVE" });
    await check(12);
    await cancelTransaction("sale", oldSale.insertedId.toHexString());
    await check(15);
    await cancelTransaction("purchase", purchaseId);
    await check(0);
    const legacy = await transactionalDb.collection("purchases").insertOne({ purchasedAt: new Date(), productId, productVariantId: variantId, productSnapshot: { name, brand: "검증", specification: "" }, variantSnapshot: { colorName: "기본", colorCode: null }, quantity: 7, unitCost: 100, totalAmount: 700, status: "ACTIVE" });
    await check(7);
    const list = await transactionFeed("purchases", { search: name, type: "PRODUCT", start: "", end: "" });
    expect(list.items.find(t => t.id === legacy.insertedId.toHexString())?.inputType).toBe("PRODUCT");
    const secondSale = await saveTransaction("sale", { ...input, quantity: 3 });
    await expect(cancelTransaction("purchase", legacy.insertedId.toHexString())).rejects.toThrow("음수");
    // #8: 재고 4(7 − 3)에서 그 매입을 1로 줄이거나 직접 입력으로 바꾸면 거부되고, 재고·거래는 그대로다
    await expect(saveTransaction("purchase", { ...input, quantity: 1 }, legacy.insertedId.toHexString())).rejects.toThrow("저장할 수 없습니다");
    await expect(saveTransaction("purchase", { ...input, inputType: "MANUAL", productId: null, productVariantId: null, quantity: 7 }, legacy.insertedId.toHexString())).rejects.toThrow("저장할 수 없습니다");
    expect((await transactionalDb.collection("purchases").findOne({ _id: legacy.insertedId }))?.quantity).toBe(7);
    await check(4);
    await cancelTransaction("sale", secondSale);
    await cancelTransaction("purchase", legacy.insertedId.toHexString());
    await check(0);
    const manualId = await saveTransaction("purchase", { ...input, inputType: "MANUAL", productId: null, productVariantId: null });
    expect((await transactionalDb.collection("purchases").findOne({ _id: new ObjectId(manualId) }))?.inputType).toBe("MANUAL");
    await check(0);
    await saveTransaction("sale", { ...input, inputType: "MANUAL", productId: null, productVariantId: null, quantity: 100 });
    await check(0);
  }, 60000);
});
