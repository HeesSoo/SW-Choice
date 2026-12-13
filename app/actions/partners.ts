"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { deletePartner, savePartner } from "@/lib/dal/partners";
import { rejectedHref } from "@/lib/utils/feed";
import { partnerSchema } from "@/lib/validation/schemas";
import { invalidState, type FormActionState as ActionState } from "@/lib/validation/errors";

/** #67 S-12 거래처 저장. 세션 먼저, 검증 오류는 칸별 `fieldErrors`, 그 밖의 실패(중복 이름 등)는 `error`. 성공하면 목록으로. */
export async function savePartnerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  let raw: unknown; try { raw = JSON.parse(String(formData.get("payload"))); } catch { return { error: "입력 데이터를 확인해 주세요." }; }
  const parsed = partnerSchema.safeParse(raw);
  if (!parsed.success) return invalidState(parsed.error);
  try { await savePartner(parsed.data, String(formData.get("id") || "") || undefined); }
  catch (error) { return { error: error instanceof Error ? error.message : "거래처 저장에 실패했습니다." }; }
  revalidatePath("/partners"); revalidatePath("/sales/new"); redirect("/partners?saved=1");
}

/** #67 S-11·S-12 거래처 삭제(실제 삭제). 지난 거래의 거래처 이름 글자는 그대로 남는다. 거부되면 목록에 오류 안내. */
export async function deletePartnerAction(formData: FormData) {
  await requireSession();
  try { await deletePartner(String(formData.get("id") ?? "")); }
  catch (error) { const message = error instanceof Error ? error.message : "거래처 삭제에 실패했습니다."; redirect(rejectedHref("/partners", String(formData.get("from") ?? ""), message)); }
  revalidatePath("/partners"); revalidatePath("/sales/new"); redirect("/partners?deleted=1");
}
