import { describe, expect, it } from "vitest";
import { escapeSearch, feedPage, FEED_SIZE, validOffset } from "../lib/utils/feed";
describe("무한 목록 경계와 검색", () => {
  it("다음 항목이 실제로 있을 때만 다음 위치를 반환한다", () => {
    expect(feedPage([], 0)).toEqual({ items: [], nextOffset: null });
    expect(feedPage(Array(FEED_SIZE).fill(0), 20).nextOffset).toBeNull();
    const page = feedPage(Array(FEED_SIZE + 1).fill(0), 20);
    expect(page.items).toHaveLength(FEED_SIZE);
    expect(page.nextOffset).toBe(40);
  });
  it("제품명에 포함된 정규식 기호는 문자 그대로 검색한다", () => {
    const input = "송월(170g)[기획]+.*\\";
    expect(new RegExp(escapeSearch(input)).test(input)).toBe(true);
    expect(new RegExp(escapeSearch(".*")).test("아무 제품")).toBe(false);
  });
  it("잘못된 위치로 DB 조회하지 않는다", () => {
    for (const value of [-1, 0.1, NaN, Infinity]) expect(() => validOffset(value)).toThrow();
    expect(validOffset(20)).toBe(20);
  });
});
