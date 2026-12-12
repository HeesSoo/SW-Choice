import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode, Ref } from "react";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "L" | "M";
type Look = { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode; block?: boolean };

export function buttonClass({ variant = "primary", size = "L", block = false }: Look, extra?: string) {
  return ["btn", `btn-${variant}`, size === "M" && "btn-m", block && "btn-block", extra].filter(Boolean).join(" ");
}

type ButtonProps = Look & ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; ref?: Ref<HTMLButtonElement> };

/** Figma Button(20:179). Disabled는 회색, Danger는 비활성화·거래 취소에만. loading이면 막고 스피너. */
export function Button({ variant, size, icon, block, loading = false, disabled, className, type = "button", children, ...rest }: ButtonProps) {
  return <button {...rest} type={type} className={buttonClass({ variant, size, block }, className)} disabled={disabled || loading} aria-busy={loading || undefined}>
    {loading ? <Spinner /> : icon}{children}
  </button>;
}

type LinkProps = Look & ComponentProps<typeof Link>;

/** 버튼 모양의 링크(목록 → 등록 화면 이동 등). */
export function ButtonLink({ variant, size, icon, block, className, children, ...rest }: LinkProps) {
  return <Link {...rest} className={buttonClass({ variant, size, block }, className)}>{icon}{children}</Link>;
}
