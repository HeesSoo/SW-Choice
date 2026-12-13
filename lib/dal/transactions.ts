import "server-only";
import type { ClientSession, Db, Document, MongoClient } from "mongodb";
import { getDb } from "@/lib/mongodb/client";
import { oid, stockForVariant, validId } from "./catalog";
import { calculateTotal, stockChangeError, stockDeltas, type StockChange, type StockTransaction } from "@/lib/inventory/rules";
import { transactionInputType } from "@/lib/inventory/transaction-type";
import { decideCostSnapshot, decideSnapshot, linkError, type LinkTarget, type SnapshotSource } from "@/lib/transactions/snapshot";
import type { TransactionDTO } from "@/types/domain";

export type Kind = "purchase" | "sale";
const collectionName = (kind: Kind) => kind === "purchase" ? "purchases" : "sales";

export interface TransactionInput { date: Date; inputType: "PRODUCT" | "MANUAL"; productId: string | null; productVariantId: string | null; name: string; specification: string; brand: string; colorName: string; quantity: number; unitAmount: number; partyName: string | null; frontPrintContent?: string | null; backPrintContent?: string | null; note: string | null; }

/** 연결 확인과 스냅숏 결정(#9). 같은 연결이면 비활성이어도 허용하고 기존 스냅숏을 유지한다. */
async function checkedSnapshot(input: TransactionInput, existing: Document | null, session?: ClientSession) {
  const source: SnapshotSource | null = existing ? { inputType: transactionInputType(existing), productId: existing.productId?.toHexString?.() ?? null, productVariantId: existing.productVariantId?.toHexString?.() ?? null, productSnapshot: existing.productSnapshot ?? null, variantSnapshot: existing.variantSnapshot ?? null } : null;
  if (input.inputType === "MANUAL") return { productId: null, productVariantId: null, ...decideSnapshot(source, input, { product: null, variant: null }), purchaseCost: null };
  const db = await getDb(); const productId = oid(input.productId!); const variantId = oid(input.productVariantId!);
  // 한 세션(트랜잭션) 안의 명령은 동시에 보내지 않는다. 레플리카셋 MongoDB가 트랜잭션 시작을 거부한다(#56).
  const product = await db.collection("products").findOne({ _id: productId }, { session });
  const variant = await db.collection("productVariants").findOne({ _id: variantId, productId }, { session });
  const target: LinkTarget = {
    product: product ? { name: product.name, specification: product.specification, brand: product.brand, isActive: Boolean(product.isActive) } : null,
    variant: variant ? { colorName: variant.colorName, colorCode: variant.colorCode ?? null, isActive: Boolean(variant.isActive) } : null,
  };
  const message = linkError(source, input, target);
  if (message) throw new Error(message);
  return { productId, productVariantId: variantId, ...decideSnapshot(source, input, target), purchaseCost: product?.purchaseCost ?? null };
}

/** 거래 문서 → 화면용 DTO. 단건 조회와 대시보드 최근 거래가 같이 쓴다. */
export function toTransactionDTO(kind: Kind, d: Document): TransactionDTO {
  return { id: d._id.toHexString(), date: (d[kind === "purchase" ? "purchasedAt" : "soldAt"] as Date).toISOString(), inputType: transactionInputType(d), productId: d.productId?.toHexString() ?? null, productVariantId: d.productVariantId?.toHexString() ?? null, productSnapshot: d.productSnapshot, variantSnapshot: d.variantSnapshot, quantity: d.quantity, unitAmount: d[kind === "purchase" ? "unitCost" : "unitPrice"], totalAmount: d.totalAmount, partyName: d[kind === "purchase" ? "supplierName" : "customerName"] ?? null, frontPrintContent: d.frontPrintContent ?? null, backPrintContent: d.backPrintContent ?? null, note: d.note ?? null, status: d.status };
}

/** 이슈 #10: ID 하나만 조회. 잘못된 ID면 DB를 부르지 않고 null. */
export async function getTransaction(kind: Kind, id: string) {
  if (!validId(id)) return null;
  const doc = await (await getDb()).collection(collectionName(kind)).findOne({ _id: oid(id) });
  return doc ? toTransactionDTO(kind, doc) : null;
}

/** 이슈 #8: 재고 확인과 저장을 MongoDB 트랜잭션 하나로. `client`가 없는 테스트용 DB 래퍼(이미 바깥 트랜잭션 안)에서는 세션 없이 실행한다. */
async function withStockTransaction<T>(db: Db, work: (session?: ClientSession) => Promise<T>): Promise<T> {
  const client = (db as Db & { client?: MongoClient }).client;
  if (!client) return work(undefined);
  const session = client.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => { result = await work(session); });
    return result as T;
  } finally { await session.endSession(); }
}

function stockTransaction(doc: Document): StockTransaction {
  return { inputType: transactionInputType(doc), productId: doc.productId?.toHexString?.() ?? null, productVariantId: doc.productVariantId?.toHexString?.() ?? null, quantity: doc.quantity, status: doc.status };
}

/** 바뀌는 색상의 지금 재고를 읽어 음수가 되면 한국어 이유로 거부한다. 재고가 줄어드는 색상 문서를 같은 트랜잭션에서 고쳐 동시 저장을 충돌시킨다(docs/decisions.md #8). */
async function checkStock(db: Db, change: StockChange, session?: ClientSession) {
  const deltas = stockDeltas(change);
  const stocks: Record<string, number> = {};
  for (const [variantId, delta] of deltas) if (delta < 0) stocks[variantId] = await stockForVariant(oid(variantId), undefined, session);
  const message = stockChangeError(change, stocks);
  if (message) throw new Error(message);
  const now = new Date();
  for (const variantId of Object.keys(stocks)) await db.collection("productVariants").updateOne({ _id: oid(variantId) }, { $set: { updatedAt: now } }, { session });
}

export async function saveTransaction(kind: Kind, input: TransactionInput, id?: string) {
  const db = await getDb(); const existingId = id ? oid(id) : undefined;
  return withStockTransaction(db, async (session) => {
    const collection = db.collection(collectionName(kind));
    const existing = existingId ? await collection.findOne({ _id: existingId }, { session }) : null;
    if (existingId && (!existing || existing.status !== "ACTIVE")) throw new Error("수정할 수 없는 거래입니다.");
    const { purchaseCost, ...snapshot } = await checkedSnapshot(input, existing, session);
    // #67 REQ-20: 매출만 내 원가 스냅숏을 남긴다(순이익 계산용). 매입 문서에는 넣지 않는다.
    const cost = kind === "sale" ? { purchaseCostSnapshot: decideCostSnapshot(existing ? { inputType: transactionInputType(existing), productId: existing.productId?.toHexString?.() ?? null, productVariantId: existing.productVariantId?.toHexString?.() ?? null, purchaseCostSnapshot: existing.purchaseCostSnapshot } : null, input, purchaseCost) } : {};
    const after: StockTransaction = { inputType: input.inputType, productId: snapshot.productId?.toHexString() ?? null, productVariantId: snapshot.productVariantId?.toHexString() ?? null, quantity: input.quantity, status: "ACTIVE" };
    await checkStock(db, { kind, before: existing ? stockTransaction(existing) : null, after }, session);
    const now = new Date(); const totalAmount = calculateTotal(input.quantity, input.unitAmount);
    const doc = { [kind === "purchase" ? "purchasedAt" : "soldAt"]: input.date, inputType: input.inputType, ...snapshot, quantity: input.quantity, [kind === "purchase" ? "unitCost" : "unitPrice"]: input.unitAmount, totalAmount, [kind === "purchase" ? "supplierName" : "customerName"]: input.partyName, ...(kind === "sale" ? { frontPrintContent: input.frontPrintContent ?? null, backPrintContent: input.backPrintContent ?? null } : {}), ...cost, note: input.note, status: "ACTIVE", updatedAt: now };
    if (existingId) { await collection.updateOne({ _id: existingId }, { $set: doc }, { session }); return existingId.toHexString(); }
    return (await collection.insertOne({ ...doc, createdAt: now }, { session })).insertedId.toHexString();
  });
}

export async function cancelTransaction(kind: Kind, id: string) {
  const db = await getDb(); const transactionId = oid(id);
  await withStockTransaction(db, async (session) => {
    const collection = db.collection(collectionName(kind));
    const doc = await collection.findOne({ _id: transactionId }, { session });
    if (!doc || doc.status !== "ACTIVE") throw new Error("취소할 수 없는 거래입니다.");
    await checkStock(db, { kind, before: stockTransaction(doc), after: null }, session);
    await collection.updateOne({ _id: transactionId }, { $set: { status: "CANCELED", updatedAt: new Date() } }, { session });
  });
}
