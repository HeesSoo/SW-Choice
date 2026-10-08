"use client";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { SubmitButton } from "@/components/common/SubmitButton";
export default function LoginPage() {
  const [state, action] = useActionState(loginAction, {});
  return (
    <main className="login-shell">
      <form action={action} className="login-card">
        <div className="logo">SW</div>
        <h1>관리자 로그인</h1>
        <p>SW Choice 재고 관리 v0.33</p>
        {state.error && <p className="alert error">{state.error}</p>}
        <label>
          아이디
          <input name="loginId" autoComplete="username" required autoFocus />
        </label>
        <label>
          비밀번호
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <SubmitButton children="로그인" />
      </form>
    </main>
  );
}
