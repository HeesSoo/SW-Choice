"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { deactivateProduct, saveProduct } from "@/lib/dal/catalog";
import { rejectedHref } from "@/lib/utils/feed";
import { productSchema } from "@/lib/validation/schemas";
import { invalidState, type FormActionState as ActionState } from "@/lib/validation/errors";

export async function saveProductAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  let raw: unknown; try { raw = JSON.parse(String(formData.get("payload"))); } catch { return { error: "입력 데이터를 확인해 주세요." }; }
  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return invalidState(parsed.error);
  try { await saveProduct(parsed.data, String(formData.get("id") || "") || undefined); }
  catch (error) { return { error: error instanceof Error ? error.message : "제품 저장에 실패했습니다." }; }
  revalidatePath("/products"); revalidatePath("/inventory"); revalidatePath("/dashboard"); redirect("/products?saved=1");
}

export async function deactivateProductAction(formData: FormData) {
  await requireSession();
  try { await deactivateProduct(String(formData.get("id") ?? "")); }
  catch (error) { const message = error instanceof Error ? error.message : "제품 비활성화에 실패했습니다."; redirect(rejectedHref("/products", String(formData.get("from") ?? ""), message)); }
  revalidatePath("/products"); revalidatePath("/inventory"); revalidatePath("/dashboard");
}
