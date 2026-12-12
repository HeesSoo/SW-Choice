export const formatKRW = (value: number) => `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 }).format(value)}원`;
export const formatDate = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium" }).format(new Date(iso));
export function pageSlice<T>(items: T[], page: number, size = 10) { const totalPages = Math.max(1, Math.ceil(items.length / size)); const current = Math.min(Math.max(1, page), totalPages); return { items: items.slice((current - 1) * size, current * size), page: current, totalPages, total: items.length }; }
const seoulLong = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "long" });
const seoulParts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" });
/** 2026년 12월 12일 토요일 (서울 기준) */
export const formatSeoulLongDate = (date: Date = new Date()) => seoulLong.format(date);
/** 12.12 (서울 기준 월.일, 최근 거래 표) */
export function formatShortDate(iso: string | Date) {
  const parts = Object.fromEntries(seoulParts.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return `${parts.month}.${parts.day.padStart(2, "0")}`;
}
/** 서울 기준 이번 달 1일부터 오늘까지: 12월 1일 ~ 12월 12일 */
export function formatSeoulMonthToDate(date: Date = new Date()) {
  const parts = Object.fromEntries(seoulParts.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.month}월 1일 ~ ${parts.month}월 ${parts.day}일`;
}
export const formatCount = (value: number) => `${new Intl.NumberFormat("ko-KR").format(value)}개`;

/** 받침이 있으면 "을", 없으면 "를"을 붙인다. 한글로 끝나지 않으면 "을(를)". */
export function withObjectParticle(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (!last || code < 0 || code > 11171) return `${word}을(를)`;
  return `${word}${code % 28 ? "을" : "를"}`;
}
