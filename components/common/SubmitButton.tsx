"use client";
import { useFormStatus } from "react-dom";
import { Button, type ButtonVariant } from "@/components/ui/Button";

/** 폼 제출 버튼. 저장 중에는 막고 스피너를 보여 중복 제출을 막는다. */
export function SubmitButton({ children = "저장", variant = "primary", block = false }: { children?: React.ReactNode; variant?: ButtonVariant; block?: boolean }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant={variant} block={block} loading={pending}>{pending ? "처리 중…" : children}</Button>;
}
