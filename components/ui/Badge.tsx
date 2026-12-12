import type { ReactNode } from "react";

export type BadgeTone = "success" | "warning" | "danger" | "neutral" | "info";

/** Figma Badge(20:379). 정상=success, 부족=warning, 품절=danger, 취소됨·비활성·직접 입력=neutral, 등록 제품=info. 상태는 항상 글자로 함께 보인다. */
export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <span className={`badge b-${tone}`}>{children}</span>;
}
