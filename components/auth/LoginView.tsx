"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { TextField } from "@/components/ui/Field";

export type LoginErrors = { loginId?: string; password?: string };
export const LOGIN_MESSAGES = {
  loginIdRequired: "아이디를 입력해 주세요.",
  passwordRequired: "비밀번호를 입력해 주세요.",
  failedTitle: "로그인하지 못했어요",
  pending: "확인하고 있어요. 버튼은 한 번만 눌러 주세요.",
} as const;

/** 빈 칸을 필드 오류로 바꾼다(서버 오류와 구분). 둘 다 채워졌으면 빈 객체. */
export function loginFieldErrors(loginId: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  if (!loginId.trim()) errors.loginId = LOGIN_MESSAGES.loginIdRequired;
  if (!password) errors.password = LOGIN_MESSAGES.passwordRequired;
  return errors;
}

/** S-01 왼쪽 소개(PC 600px, 모바일 위). */
export function LoginIntro() {
  return <section className="intro" aria-label="서비스 소개">
    <div className="brand"><span className="logo" aria-hidden="true">SW</span><b>SW Choice</b></div>
    <div className="stack-lg">
      <h2>제품·색상별 재고와<br/>매입·매출을 한곳에서</h2>
      <ul>
        <li>제품과 색상별 재고를 바로 확인해요</li>
        <li>매입·매출을 기록하면 재고가 함께 바뀌어요</li>
        <li>부족·품절 재고를 대시보드에서 먼저 보여 줘요</li>
      </ul>
    </div>
    <p className="note">운영자 2명이 공용 계정 하나를 함께 씁니다.</p>
  </section>;
}

/** 로그인 카드 안쪽. pending이면 입력·버튼을 막고 안내를 읽어 준다. 상태 없는 그림. */
export function LoginFields({ pending, errors = {}, serverError, loginId, onLoginId }: {
  pending: boolean; errors?: LoginErrors; serverError?: ReactNode; loginId: string; onLoginId: (value: string) => void;
}) {
  return <>
    <div className="head"><h1>로그인</h1><p className="desc">운영자 공용 계정으로 로그인하세요.</p></div>
    {serverError && !pending && <Alert tone="error" title={LOGIN_MESSAGES.failedTitle}>{serverError}</Alert>}
    <TextField id="loginId" name="loginId" label="아이디" required aria-required="true" autoComplete="username" placeholder="아이디를 입력하세요"
      value={loginId} onChange={(event) => onLoginId(event.target.value)} error={errors.loginId} disabled={pending}/>
    <TextField id="password" name="password" type="password" label="비밀번호" required aria-required="true" autoComplete="current-password" placeholder="비밀번호를 입력하세요"
      error={errors.password} disabled={pending}/>
    <Button type="submit" block disabled={pending}>{pending ? "로그인 중…" : "로그인"}</Button>
    {pending && <Spinner label={LOGIN_MESSAGES.pending}/>}
  </>;
}

function PendingFields(props: Omit<Parameters<typeof LoginFields>[0], "pending">) {
  const { pending } = useFormStatus();
  return <LoginFields {...props} pending={pending}/>;
}

/** S-01 로그인 화면. 인증은 서버 액션(loginAction) 그대로, 빈 칸은 보내기 전에 필드 오류로 알린다. */
export function LoginView({ action, serverError }: { action: (formData: FormData) => void; serverError?: string }) {
  const [loginId, setLoginId] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [showServer, setShowServer] = useState(true);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget);
    const next = loginFieldErrors(String(data.get("loginId") ?? ""), String(data.get("password") ?? ""));
    setErrors(next);
    if (next.loginId || next.password) {
      event.preventDefault();
      setShowServer(false);
      event.currentTarget.querySelector<HTMLInputElement>(next.loginId ? "#loginId" : "#password")?.focus();
      return;
    }
    setShowServer(true);
  };
  return <main className="login">
    <LoginIntro/>
    <div className="area">
      <form className="login-card" action={action} onSubmit={onSubmit} noValidate>
        <PendingFields errors={errors} serverError={showServer ? serverError : undefined} loginId={loginId} onLoginId={setLoginId}/>
      </form>
    </div>
  </main>;
}
