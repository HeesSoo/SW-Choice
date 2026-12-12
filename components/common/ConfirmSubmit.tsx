"use client";
import { useRef, useState, type ReactNode } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";

type Props = {
  children: ReactNode;
  title: ReactNode;
  message: ReactNode;
  confirmLabel?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
};

/** 폼 안의 위험 동작 버튼. 누르면 확인 창을 열고, 확인하면 그 폼을 그대로 보낸다(서버 액션 유지). */
export function ConfirmSubmit({ children, title, message, confirmLabel, variant = "danger", size = "M" }: Props) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={button} variant={variant} size={size} onClick={() => setOpen(true)} disabled={sending}>{children}</Button>
    <ConfirmDialog
      open={open}
      title={title}
      description={message}
      confirmLabel={confirmLabel ?? children}
      busy={sending}
      onCancel={() => setOpen(false)}
      onConfirm={() => { setSending(true); button.current?.form?.requestSubmit(); }}
    />
  </>;
}
