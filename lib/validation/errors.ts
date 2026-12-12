import type { z } from "zod";

export type FieldErrorMap = Record<string, string>;

/** 제품·거래 저장 Action 결과. 로그인 Action(`app/actions/auth.ts`)의 `ActionState`에 칸별 `fieldErrors`를 더한 모양(#7). */
export type FormActionState = { error?: string; success?: string; fieldErrors?: FieldErrorMap };

/** 검증 오류 → 칸 경로(`quantity`, `variants`, `variants.0.colorName`) → 첫 한국어 메시지. 경로가 없으면 `_form`. */
export function fieldErrorsOf(error: z.ZodError): FieldErrorMap {
  const errors: FieldErrorMap = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.map(String).join(".") : "_form";
    errors[key] ??= issue.message;
  }
  return errors;
}

/** 저장 Action의 검증 실패 결과: 기존 요약 `error`(첫 메시지)와 칸별 `fieldErrors`를 함께 준다. */
export function invalidState(error: z.ZodError): { error: string; fieldErrors: FieldErrorMap } {
  return { error: error.issues[0]?.message ?? "입력값이 올바르지 않습니다.", fieldErrors: fieldErrorsOf(error) };
}
