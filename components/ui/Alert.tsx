import type { ReactNode } from "react";

export type AlertTone = "info" | "success" | "warning" | "error";

/** Figma Alert(20:396). 서버 오류·저장 완료·재고 반영 안내. 필드 오류와 섞지 않는다. 오류는 role=alert, 그 밖은 role=status. */
export function Alert({ tone, title, children, className }: { tone: AlertTone; title?: ReactNode; children?: ReactNode; className?: string }) {
  return <div className={["alert", `a-${tone}`, className].filter(Boolean).join(" ")} role={tone === "error" ? "alert" : "status"}>
    {title && <strong>{title}</strong>}{children && <span>{children}</span>}
  </div>;
}
