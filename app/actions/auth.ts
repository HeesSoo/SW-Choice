"use server";
import { redirect } from "next/navigation";
import { LOGIN_FAILED, matchLogin } from "@/lib/auth/credentials";
import { clearSession, createSession } from "@/lib/auth/session";
import { loginSchema } from "@/lib/validation/schemas";

export type ActionState = { error?: string; success?: string };

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "아이디와 비밀번호를 입력해 주세요." };
  const loginId = process.env.LOGIN_ID;
  const password = process.env.LOGIN_PASSWORD;
  if (!loginId || !password) return { error: "서버 로그인 환경 변수가 설정되지 않았습니다." };
  if (!matchLogin(parsed.data, { loginId, password })) return { error: LOGIN_FAILED };
  await createSession("single-user"); redirect("/dashboard");
}

export async function logoutAction() { await clearSession(); redirect("/login"); }
