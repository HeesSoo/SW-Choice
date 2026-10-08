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
