"use client";
import { useFormStatus } from "react-dom";
export function SubmitButton({ children = "저장" }: { children?: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button className="button primary" disabled={pending}>{pending ? "처리 중…" : children}</button>;
}
