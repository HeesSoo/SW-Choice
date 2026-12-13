"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { cancelTransaction, saveTransaction, type Kind } from "@/lib/dal/transactions";
import { rejectedHref } from "@/lib/utils/feed";
import { transactionSchemaFor } from "@/lib/validation/schemas";
import { invalidState, type FormActionState as ActionState } from "@/lib/validation/errors";

export async function saveTransactionAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession(); const kind = formData.get("kind") === "sale" ? "sale" : "purchase";
  let raw: unknown; try { raw = JSON.parse(String(formData.get("payload"))); } catch { return { error: "입력 데이터를 확인해 주세요." }; }
  const parsed = transactionSchemaFor(kind).safeParse(raw); if (!parsed.success) return invalidState(parsed.error);
  try { await saveTransaction(kind, parsed.data, String(formData.get("id") || "") || undefined); }
  catch (error) { return { error: error instanceof Error ? error.message : "거래 저장에 실패했습니다." }; }
  revalidatePath(`/${kind === "sale" ? "sales" : "purchases"}`); revalidatePath("/products"); revalidatePath("/inventory"); revalidatePath("/dashboard"); redirect(`/${kind === "sale" ? "sales" : "purchases"}?saved=1`);
}

export async function cancelTransactionAction(formData: FormData) {
  await requireSession(); const kind: Kind = formData.get("kind") === "sale" ? "sale" : "purchase";
  try { await cancelTransaction(kind, String(formData.get("id"))); }
  catch (error) { const message = error instanceof Error ? error.message : "거래 취소에 실패했습니다."; redirect(rejectedHref(`/${kind === "sale" ? "sales" : "purchases"}`, String(formData.get("from") ?? ""), message)); }
  revalidatePath(`/${kind === "sale" ? "sales" : "purchases"}`); revalidatePath("/products"); revalidatePath("/inventory"); revalidatePath("/dashboard");
}
