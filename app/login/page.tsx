"use client";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { LoginView } from "@/components/auth/LoginView";

export default function LoginPage() {
  const [state, action] = useActionState(loginAction, {});
  return <LoginView action={action} serverError={state.error}/>;
}
