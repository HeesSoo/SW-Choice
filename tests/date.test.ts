import { describe, expect, it } from "vitest";
import { currentSeoulMonthRange, isDateValue, seoulDateValue, seoulDayRange, seoulMonthRange, transactionPeriodRange } from "../lib/utils/date";

describe("서울 기준 기본 검색 기간", () => {
  it("월 1일부터 오늘까지를 반환한다", () => expect(currentSeoulMonthRange(new Date("2026-09-08T03:00:00Z"))).toEqual({ start: "2026-09-01", end: "2026-09-08" }));
  it("UTC와 날짜가 다른 자정 직후에도 서울 날짜를 사용한다", () => expect(currentSeoulMonthRange(new Date("2026-09-30T15:30:00Z"))).toEqual({ start: "2026-10-01", end: "2026-10-01" }));
});

describe("서울 날짜 순수 함수 단위 테스트", () => {
  it("100년 미만 연도도 1900년대로 바꾸지 않고 판정한다", () => {
    expect(isDateValue("0050-01-01")).toBe(true);
    expect(seoulDayRange("0050-01-01").start.getUTCFullYear()).toBe(49);
  });
  it("월말 다음 날 범위는 다음 달 1일 서울 자정에서 시작한다", () => {
    expect(seoulDayRange("2026-11-30").end.toISOString()).toBe(seoulDayRange("2026-12-01").start.toISOString());
  });
  it("12월 월 범위의 끝은 다음 해 1월 서울 1일 00:00이다", () => {
    expect(seoulMonthRange(new Date("2026-12-15T03:00:00.000Z")).end.toISOString()).toBe("2026-12-31T15:00:00.000Z");
  });
  it("문자열이 아닌 값은 seoulDayRange에서 형식 오류다", () => {
    expect(() => seoulDayRange(undefined as unknown as string)).toThrow("날짜를 확인해 주세요.");
  });
  it("빈 ISO 문자열은 seoulDateValue에서 오류다", () => expect(() => seoulDateValue("")).toThrow("날짜를 확인해 주세요."));
  it("기간 결과에는 빈 쪽 키를 두지 않는다", () => expect(Object.keys(transactionPeriodRange({ start: "", end: "" }))).toEqual([]));
});
