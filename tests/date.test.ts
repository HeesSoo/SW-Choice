import { describe, expect, it } from "vitest";
import { currentSeoulMonthRange } from "../lib/utils/date";

describe("서울 기준 기본 검색 기간", () => {
  it("월 1일부터 오늘까지를 반환한다", () => expect(currentSeoulMonthRange(new Date("2026-09-08T03:00:00Z"))).toEqual({ start: "2026-09-01", end: "2026-09-08" }));
  it("UTC와 날짜가 다른 자정 직후에도 서울 날짜를 사용한다", () => expect(currentSeoulMonthRange(new Date("2026-09-30T15:30:00Z"))).toEqual({ start: "2026-10-01", end: "2026-10-01" }));
});
