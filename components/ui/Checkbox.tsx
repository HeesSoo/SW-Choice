import type { InputHTMLAttributes, ReactNode } from "react";

/** Figma Checkbox(20:416). 파란색, 상자와 글자 모두 누를 수 있다. */
export function Checkbox({ label, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode }) {
  return <label className={["check", className].filter(Boolean).join(" ")}><input {...rest} type="checkbox" />{label}</label>;
}
