import type { Document } from "mongodb";
import type { InputType } from "@/types/domain";

// v0.32 and earlier omitted inputType when saving transactions.
// Only infer it for missing/null types; explicit MANUAL must stay unlinked.
export function transactionInputType(doc: { [key: string]: unknown; inputType?: InputType | null; productId?: unknown; productVariantId?: unknown }): InputType {
  return doc.inputType ?? (doc.productId && doc.productVariantId ? "PRODUCT" : "MANUAL");
}

export function registeredTransactionMatch(): Document {
  return { $or: [
    { inputType: "PRODUCT" },
    { inputType: null, productId: { $type: "objectId" }, productVariantId: { $type: "objectId" } },
  ] };
}

export function manualTransactionMatch(): Document {
  return { $or: [
    { inputType: "MANUAL" },
    { inputType: null, productId: null, productVariantId: null },
  ] };
}
