import "server-only";
import { ObjectId, type ClientSession, type Filter } from "mongodb";
import { getDb } from "@/lib/mongodb/client";
import { registeredTransactionMatch } from "@/lib/inventory/transaction-type";
import { openingStockChangeError, type OpeningStockChange } from "@/lib/inventory/rules";
import type { ProductDTO, VariantDTO } from "@/types/domain";

type ProductDoc = Omit<ProductDTO, "id" | "variants" | "totalStock"> & { _id: ObjectId; createdAt: Date; updatedAt: Date };
type VariantDoc = Omit<VariantDTO, "id" | "productId" | "stock"> & { _id: ObjectId; productId: ObjectId; normalizedColorName: string; createdAt: Date; updatedAt: Date };

export function validId(id: string) { return ObjectId.isValid(id) && new ObjectId(id).toHexString() === id.toLowerCase(); }
export function oid(id: string) { if (!validId(id)) throw new Error("올바르지 않은 ID입니다."); return new ObjectId(id); }

export async function stockForVariant(variantId: ObjectId, excludeSaleId?: ObjectId, session?: ClientSession) {
  const db = await getDb();
  const variant = await db.collection<VariantDoc>("productVariants").findOne({ _id: variantId }, { session });
  if (!variant) throw new Error("색상 옵션을 찾을 수 없습니다.");
  const base = { ...registeredTransactionMatch(), productVariantId: variantId, status: "ACTIVE" };
  // 트랜잭션 세션을 받을 수 있으므로 두 합계를 차례로 읽는다(한 세션에 동시 명령 금지, #56).
  const purchases = await db.collection("purchases").aggregate<{ total: number }>([{ $match: base }, { $group: { _id: null, total: { $sum: "$quantity" } } }], { session }).next();
  const sales = await db.collection("sales").aggregate<{ total: number }>([{ $match: { ...base, ...(excludeSaleId ? { _id: { $ne: excludeSaleId } } : {}) } }, { $group: { _id: null, total: { $sum: "$quantity" } } }], { session }).next();
  return variant.openingStock + (purchases?.total ?? 0) - (sales?.total ?? 0);
}

export async function getProducts(includeInactive = true): Promise<ProductDTO[]> {
  return loadProducts(includeInactive ? {} : { isActive: true });
}

/** 제품과 색상 재고를 한 번에 집계한다(색상마다 따로 조회하지 않음). */
async function loadProducts(filter: Filter<ProductDoc>): Promise<ProductDTO[]> {
  const db = await getDb();
  const products = await db.collection<ProductDoc>("products").find(filter).sort({ name: 1 }).toArray();
  const variants = await db.collection<VariantDoc>("productVariants").find({ productId: { $in: products.map((p) => p._id) } }).sort({ colorName: 1 }).toArray();
  const match = { ...registeredTransactionMatch(), status: "ACTIVE", productVariantId: { $in: variants.map(v => v._id) } };
  const totals = async (collection: string) => db.collection(collection).aggregate<{ _id: ObjectId; total: number }>([
    { $match: match }, { $group: { _id: "$productVariantId", total: { $sum: "$quantity" } } },
  ]).toArray();
  const [purchases, sales] = await Promise.all([totals("purchases"), totals("sales")]);
  const purchased = new Map(purchases.map(v => [v._id.toHexString(), v.total]));
  const sold = new Map(sales.map(v => [v._id.toHexString(), v.total]));
  const stocks = variants.map(v => v.openingStock + (purchased.get(v._id.toHexString()) ?? 0) - (sold.get(v._id.toHexString()) ?? 0));
  return products.map((p) => {
    const own = variants.map((v, index) => ({ v, stock: stocks[index] })).filter(({ v }) => v.productId.equals(p._id));
    return { id: p._id.toHexString(), productCode: p.productCode, name: p.name, specification: p.specification, brand: p.brand, headOfficeCost: p.headOfficeCost, purchaseCost: p.purchaseCost, defaultSalePrice: p.defaultSalePrice, isActive: p.isActive, totalStock: own.reduce((n, x) => n + x.stock, 0), variants: own.map(({ v, stock }) => ({ id: v._id.toHexString(), productId: v.productId.toHexString(), colorName: v.colorName, colorCode: v.colorCode, sku: v.sku, openingStock: v.openingStock, lowStockThreshold: v.lowStockThreshold, isActive: v.isActive, stock })) };
  });
}

/** 이슈 #10: ID 하나만 조회. 잘못된 ID면 DB를 부르지 않고 null. */
export async function getProduct(id: string) {
  if (!validId(id)) return null;
  return (await loadProducts({ _id: new ObjectId(id) }))[0] ?? null;
}

type ProductInput = Omit<ProductDTO, "id" | "variants" | "totalStock"> & { variants: Array<Omit<VariantDTO, "id" | "productId" | "stock"> & { id?: string }> };
export async function saveProduct(input: ProductInput, id?: string) {
  const db = await getDb();
  const now = new Date();
  const productId = id ? oid(id) : new ObjectId();
  const product = { ...(input.productCode ? { productCode: input.productCode } : {}), name: input.name, specification: input.specification, brand: input.brand, headOfficeCost: input.headOfficeCost, purchaseCost: input.purchaseCost, defaultSalePrice: input.defaultSalePrice, isActive: input.isActive, updatedAt: now };
  const write = async (session?: ClientSession) => {
    // 이슈 #63: 기존 색상의 초기 재고를 줄여 재고가 음수가 되면 아무것도 저장하지 않는다.
    if (id) {
      const changes: OpeningStockChange[] = [];
      for (const variant of input.variants) {
        if (!variant.id) continue;
        const saved = await db.collection<VariantDoc>("productVariants").findOne({ _id: oid(variant.id), productId }, { session });
        if (!saved || variant.openingStock >= saved.openingStock) continue;
        changes.push({ colorName: variant.colorName, currentStock: await stockForVariant(saved._id, undefined, session), previousOpeningStock: saved.openingStock, nextOpeningStock: variant.openingStock });
      }
      const message = openingStockChangeError(changes);
      if (message) throw new Error(message);
    }
    if (id) await db.collection("products").updateOne({ _id: productId }, { $set: product, ...(input.productCode ? {} : { $unset: { productCode: "" } }) }, { session });
    else await db.collection("products").insertOne({ _id: productId, ...product, createdAt: now }, { session });
    const retained: ObjectId[] = [];
    for (const variant of input.variants) {
      const variantId = variant.id ? oid(variant.id) : new ObjectId(); retained.push(variantId);
      const data = { productId, colorName: variant.colorName, normalizedColorName: variant.colorName.trim().toLocaleLowerCase("ko-KR"), ...(variant.colorCode ? { colorCode: variant.colorCode } : {}), ...(variant.sku ? { sku: variant.sku } : {}), openingStock: variant.openingStock, lowStockThreshold: variant.lowStockThreshold, isActive: variant.isActive, updatedAt: now };
      await db.collection("productVariants").updateOne({ _id: variantId, productId }, { $set: data, $setOnInsert: { createdAt: now }, ...(!variant.colorCode || !variant.sku ? { $unset: { ...(!variant.colorCode ? { colorCode: "" } : {}), ...(!variant.sku ? { sku: "" } : {}) } } : {}) }, { upsert: true, session });
    }
    if (id) await db.collection("productVariants").updateMany({ productId, _id: { $nin: retained } }, { $set: { isActive: false, updatedAt: now } }, { session });
  };
  const client = db.client; const session = client.startSession();
  try { await session.withTransaction(() => write(session)); } finally { await session.endSession(); }
  return productId.toHexString();
}

export async function deactivateProduct(id: string) {
  const db = await getDb(); const now = new Date(); const productId = oid(id);
  // 이슈 #7: 제품과 모든 색상을 한 트랜잭션으로 바꾼다(하나라도 실패하면 아무것도 바뀌지 않는다).
  const session = db.client.startSession();
  try {
    await session.withTransaction(async () => {
      const result = await db.collection("products").updateOne({ _id: productId }, { $set: { isActive: false, updatedAt: now } }, { session });
      if (!result.matchedCount) throw new Error("제품을 찾을 수 없습니다.");
      await db.collection("productVariants").updateMany({ productId }, { $set: { isActive: false, updatedAt: now } }, { session });
    });
  } finally { await session.endSession(); }
}
