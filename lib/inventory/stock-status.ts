import type { BadgeTone } from "@/components/ui/Badge";

export type StockStatusKey = "out" | "low" | "ok";
export type StockStatus = { key: StockStatusKey; tone: BadgeTone; label: string };

const STATUS: Record<StockStatusKey, StockStatus> = {
  out: { key: "out", tone: "danger", label: "품절" },
  low: { key: "low", tone: "warning", label: "부족" },
  ok: { key: "ok", tone: "success", label: "정상" },
};
const RANK: StockStatusKey[] = ["ok", "low", "out"];

/** REQ-11: 0개 = 품절, 부족 기준 이하 = 부족, 그 외 = 정상. */
export function stockStatus(stock: number | null | undefined, threshold: number): StockStatus {
  const value = stock ?? 0;
  if (value <= 0) return STATUS.out;
  if (value <= threshold) return STATUS.low;
  return STATUS.ok;
}

/** 모바일 카드 위 배지: 색상 중 가장 나쁜 상태(품절 > 부족 > 정상). */
export function worstStockStatus(variants: { stock?: number | null; lowStockThreshold: number }[]): StockStatus {
  let worst: StockStatusKey = "ok";
  for (const variant of variants) {
    const key = stockStatus(variant.stock, variant.lowStockThreshold).key;
    if (RANK.indexOf(key) > RANK.indexOf(worst)) worst = key;
  }
  return STATUS[worst];
}
