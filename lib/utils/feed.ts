export type FeedKind = "products" | "inventory" | "sales" | "purchases";
export type FeedQuery = Record<string, string | undefined>;
export const FEED_SIZE = 20;
export interface FeedPage<T> { items: T[]; nextOffset: number | null }
export function feedPage<T>(rows: T[], offset: number): FeedPage<T> {
  return { items: rows.slice(0, FEED_SIZE), nextOffset: rows.length > FEED_SIZE ? offset + FEED_SIZE : null };
}
export function escapeSearch(text: string) { return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
export function validOffset(offset: number) {
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("올바르지 않은 목록 위치입니다.");
  return offset;
}

/** 거부된 동작(취소·비활성화) 뒤 돌아갈 주소: 경로는 서버가 정하고, 화면이 보낸 검색 조건(`?…`)만 남긴다. 완료 안내·이전 오류는 지운다. */
export function rejectedHref(path: string, from: string, message: string) {
  const params = new URLSearchParams(from.startsWith("?") ? from : "");
  for (const key of ["saved", "canceled", "deactivated", "error"]) params.delete(key);
  params.set("error", message);
  return `${path}?${[...params].map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join("&")}`;
}
