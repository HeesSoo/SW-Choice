import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb/client";
import { oid, stockForVariant } from "./catalog";
import { calculateTotal, canCancelPurchase, canSell } from "@/lib/inventory/rules";
import { transactionInputType } from "@/lib/inventory/transaction-type";
import type { TransactionDTO } from "@/types/domain";

export type Kind = "purchase" | "sale";
const collectionName = (kind: Kind) => kind === "purchase" ? "purchases" : "sales";

export interface TransactionInput { date: Date; inputType: "PRODUCT" | "MANUAL"; productId: string | null; productVariantId: string | null; name: string; specification: string; brand: string; colorName: string; quantity: number; unitAmount: number; partyName: string | null; frontPrintContent?: string | null; backPrintContent?: string | null; note: string | null; }

async function checkedSnapshot(input: TransactionInput) {
  if (input.inputType === "MANUAL") return { productId: null, productVariantId: null, productSnapshot: { name: input.name, specification: input.specification, brand: input.brand }, variantSnapshot: { colorName: input.colorName, colorCode: null } };
  const db = await getDb(); const productId = oid(input.productId!); const variantId = oid(input.productVariantId!);
  const [product, variant] = await Promise.all([db.collection("products").findOne({ _id: productId }), db.collection("productVariants").findOne({ _id: variantId, productId })]);
  if (!product || !variant) throw new Error("제품과 색상 조합이 올바르지 않습니다.");
  if (!product.isActive || !variant.isActive) throw new Error("비활성 제품이나 색상으로 신규 거래를 등록할 수 없습니다.");
  return { productId, productVariantId: variantId, productSnapshot: { name: product.name, specification: product.specification, brand: product.brand }, variantSnapshot: { colorName: variant.colorName, colorCode: variant.colorCode ?? null } };
}

export async function listTransactions(kind: Kind): Promise<TransactionDTO[]> {
  const docs = await (await getDb()).collection(collectionName(kind)).find({}).sort(kind === "purchase" ? { purchasedAt: -1 } : { soldAt: -1 }).toArray();
  return docs.map((d) => ({ id: d._id.toHexString(), date: (d[kind === "purchase" ? "purchasedAt" : "soldAt"] as Date).toISOString(), inputType: transactionInputType(d), productId: d.productId?.toHexString() ?? null, productVariantId: d.productVariantId?.toHexString() ?? null, productSnapshot: d.productSnapshot, variantSnapshot: d.variantSnapshot, quantity: d.quantity, unitAmount: d[kind === "purchase" ? "unitCost" : "unitPrice"], totalAmount: d.totalAmount, partyName: d[kind === "purchase" ? "supplierName" : "customerName"] ?? null, frontPrintContent: d.frontPrintContent ?? null, backPrintContent: d.backPrintContent ?? null, note: d.note ?? null, status: d.status }));
}

export async function getTransaction(kind: Kind, id: string) { return (await listTransactions(kind)).find((t) => t.id === id) ?? null; }

export async function saveTransaction(kind: Kind, input: TransactionInput, id?: string) {
  const db = await getDb(); const existingId = id ? oid(id) : undefined; const snapshot = await checkedSnapshot(input);
  if (kind === "sale" && snapshot.productVariantId) {
    const available = await stockForVariant(snapshot.productVariantId, existingId);
    if (!canSell(available, input.quantity)) throw new Error(`선택한 색상의 재고가 부족합니다. 현재 수정 가능 재고: ${available}개`);
  }
  const now = new Date(); const totalAmount = calculateTotal(input.quantity, input.unitAmount);
  const doc = { [kind === "purchase" ? "purchasedAt" : "soldAt"]: input.date, inputType: input.inputType, ...snapshot, quantity: input.quantity, [kind === "purchase" ? "unitCost" : "unitPrice"]: input.unitAmount, totalAmount, [kind === "purchase" ? "supplierName" : "customerName"]: input.partyName, ...(kind === "sale" ? { frontPrintContent: input.frontPrintContent ?? null, backPrintContent: input.backPrintContent ?? null } : {}), note: input.note, status: "ACTIVE", updatedAt: now };
  if (existingId) {
    const existing = await db.collection(collectionName(kind)).findOne({ _id: existingId });
    if (!existing || existing.status !== "ACTIVE") throw new Error("수정할 수 없는 거래입니다.");
    await db.collection(collectionName(kind)).updateOne({ _id: existingId }, { $set: doc }); return existingId.toHexString();
  }
  return (await db.collection(collectionName(kind)).insertOne({ ...doc, createdAt: now })).insertedId.toHexString();
}

export async function cancelTransaction(kind: Kind, id: string) {
  const db = await getDb(); const transactionId = oid(id); const collection = db.collection(collectionName(kind)); const doc = await collection.findOne({ _id: transactionId });
  if (!doc || doc.status !== "ACTIVE") throw new Error("취소할 수 없는 거래입니다.");
  if (kind === "purchase" && transactionInputType(doc) === "PRODUCT" && doc.productVariantId) {
    const stock = await stockForVariant(doc.productVariantId as ObjectId);
    if (!canCancelPurchase(stock, doc.quantity)) throw new Error("매입 취소 시 재고가 음수가 되어 취소할 수 없습니다.");
  }
  await collection.updateOne({ _id: transactionId }, { $set: { status: "CANCELED", updatedAt: new Date() } });
}
