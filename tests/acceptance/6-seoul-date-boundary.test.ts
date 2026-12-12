// 이슈 #6 인수 테스트: 서울 기준 날짜 경계 통일
// 기준: docs/specs/6.md 완료 조건(`[CI]` 항목). `[DB]`·`[화면]` 항목은 PR "사람 확인 필요"로 남긴다.
// - lib/utils/date.ts·lib/validation/schemas.ts는 직접 가져다 쓴다(순수 함수).
// - lib/dal/feed.ts·components/transactions/TransactionForm.tsx는 server-only·DB·클라이언트 의존이 있어 소스 문자열로 확인한다.
// - 함수 이름은 스펙에 고정된 이름(isDateValue, seoulDayRange, seoulMonthRange, seoulDateValue, transactionPeriodRange)을 쓴다.
//   구현 전에도 `npm run lint`(tsc)가 깨지지 않도록 모듈을 기대 형태로 캐스팅해 쓴다. 함수가 없으면 실행 시 실패한다.
// - 시간대 의존을 없애기 위해 기준 시각은 항상 인자로 넘기고, 기본값(지금)은 가짜 시계로 고정한다.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as dateModule from "../../lib/utils/date";
import { transactionSchema } from "../../lib/validation/schemas";

type Range = { start: Date; end: Date };
type OptionalRange = { start?: Date; end?: Date };
type DateApi = {
  isDateValue(value: unknown): boolean;
  seoulDayRange(value: string): Range;
  seoulMonthRange(date?: Date): Range;
  seoulDateValue(value?: Date | string): string;
  transactionPeriodRange(query: { start?: string; end?: string }, now?: Date): OptionalRange;
  currentSeoulMonthRange(date?: Date): { start: string; end: string };
};
const api = dateModule as unknown as DateApi;

const root = process.cwd();
const source = (file: string) => readFileSync(join(root, file), "utf8");
const iso = (value: string) => new Date(value);
const contains = (range: Range, value: string) => {
  const time = iso(value).getTime();
  return time >= range.start.getTime() && time < range.end.getTime();
};
const expectRange = (range: OptionalRange, start: string, end: string) => {
  expect(range.start).toBeInstanceOf(Date);
  expect(range.end).toBeInstanceOf(Date);
  expect(range.start?.toISOString()).toBe(start);
  expect(range.end?.toISOString()).toBe(end);
};

afterEach(() => {
  vi.useRealTimers();
});

describe("REQ-07 서울 하루 범위 seoulDayRange", () => {
  it("REQ-07 2026-12-01 범위는 2026-11-30T15:00:00.000Z 이상 2026-12-01T15:00:00.000Z 미만이다", () => {
    expectRange(api.seoulDayRange("2026-12-01"), "2026-11-30T15:00:00.000Z", "2026-12-01T15:00:00.000Z");
  });

  it("REQ-07 기존 저장값 2026-12-01T00:00:00.000Z는 12월 1일 범위에만 들어가고 11월 30일·12월 2일 범위에는 들어가지 않는다", () => {
    const stored = "2026-12-01T00:00:00.000Z";
    expect(contains(api.seoulDayRange("2026-12-01"), stored)).toBe(true);
    expect(contains(api.seoulDayRange("2026-11-30"), stored)).toBe(false);
    expect(contains(api.seoulDayRange("2026-12-02"), stored)).toBe(false);
  });

  it("REQ-07 경계값: 시작(15:00Z)은 포함, 끝(다음 날 15:00Z)은 제외되고 다음 날 범위에 들어간다", () => {
    const dec1 = api.seoulDayRange("2026-12-01");
    expect(contains(dec1, "2026-11-30T15:00:00.000Z")).toBe(true);
    expect(contains(dec1, "2026-11-30T14:59:59.999Z")).toBe(false);
    expect(contains(dec1, "2026-12-01T14:59:59.999Z")).toBe(true);
    expect(contains(dec1, "2026-12-01T15:00:00.000Z")).toBe(false);
    expect(contains(api.seoulDayRange("2026-12-02"), "2026-12-01T15:00:00.000Z")).toBe(true);
  });

  it("REQ-07 월말·연말·윤년 날짜도 서울 하루 범위를 만든다", () => {
    expectRange(api.seoulDayRange("2026-12-31"), "2026-12-30T15:00:00.000Z", "2026-12-31T15:00:00.000Z");
    expectRange(api.seoulDayRange("2027-01-01"), "2026-12-31T15:00:00.000Z", "2027-01-01T15:00:00.000Z");
    expectRange(api.seoulDayRange("2028-02-29"), "2028-02-28T15:00:00.000Z", "2028-02-29T15:00:00.000Z");
  });

  it.each(["2026-02-30", "2026-13-01", "2026-12-1", "2026-12-01T10:00:00Z", "", "2026-02-29", "2026-04-31", "2026-00-10", "2026-12-00", " 2026-12-01"])(
    "REQ-07 없는 날짜·형식 오류 %j는 '날짜를 확인해 주세요.' 오류를 던진다",
    (value) => {
      expect(() => api.seoulDayRange(value)).toThrow("날짜를 확인해 주세요.");
    },
  );
});

describe("REQ-07 거래 목록 기간 경계 transactionPeriodRange", () => {
  it("REQ-07 2026-12-01~2026-12-03 검색 범위는 2026-11-30T15:00:00.000Z 이상 2026-12-03T15:00:00.000Z 미만이다", () => {
    expectRange(api.transactionPeriodRange({ start: "2026-12-01", end: "2026-12-03" }, iso("2026-12-12T03:00:00.000Z")), "2026-11-30T15:00:00.000Z", "2026-12-03T15:00:00.000Z");
  });

  it("REQ-07 시작일과 종료일이 같으면 서울 하루 범위다", () => {
    expectRange(api.transactionPeriodRange({ start: "2026-12-01", end: "2026-12-01" }, iso("2026-12-12T03:00:00.000Z")), "2026-11-30T15:00:00.000Z", "2026-12-01T15:00:00.000Z");
  });

  it("REQ-07 기간 값이 없으면 서울 월초~오늘: 서울 10월 1일 00:30(2026-09-30T15:30Z)은 서울 10월 1일 하루다", () => {
    expectRange(api.transactionPeriodRange({}, iso("2026-09-30T15:30:00.000Z")), "2026-09-30T15:00:00.000Z", "2026-10-01T15:00:00.000Z");
  });

  it("REQ-07 기간 값이 없으면 서울 월초~오늘: 서울 9월 8일 12:00은 9월 1일~9월 8일이다", () => {
    expectRange(api.transactionPeriodRange({}, iso("2026-09-08T03:00:00.000Z")), "2026-08-31T15:00:00.000Z", "2026-09-08T15:00:00.000Z");
  });

  it("REQ-07 한쪽만 없으면 없는 쪽은 서울 월초 또는 오늘을 쓴다", () => {
    const now = iso("2026-12-12T03:00:00.000Z");
    expectRange(api.transactionPeriodRange({ end: "2026-12-03" }, now), "2026-11-30T15:00:00.000Z", "2026-12-03T15:00:00.000Z");
    expectRange(api.transactionPeriodRange({ start: "2026-12-05" }, now), "2026-12-04T15:00:00.000Z", "2026-12-12T15:00:00.000Z");
  });

  it("REQ-07 빈 문자열 기간은 경계를 두지 않는다(현행 유지)", () => {
    const now = iso("2026-12-12T03:00:00.000Z");
    const both = api.transactionPeriodRange({ start: "", end: "" }, now);
    expect(both.start).toBeUndefined();
    expect(both.end).toBeUndefined();
    const onlyEnd = api.transactionPeriodRange({ start: "", end: "2026-12-03" }, now);
    expect(onlyEnd.start).toBeUndefined();
    expect(onlyEnd.end?.toISOString()).toBe("2026-12-03T15:00:00.000Z");
    const onlyStart = api.transactionPeriodRange({ start: "2026-12-01", end: "" }, now);
    expect(onlyStart.start?.toISOString()).toBe("2026-11-30T15:00:00.000Z");
    expect(onlyStart.end).toBeUndefined();
  });

  it("REQ-07 시작일이 종료일보다 늦으면 '조회 시작일이 종료일보다 늦습니다.' 오류를 던진다", () => {
    const now = iso("2026-12-12T03:00:00.000Z");
    expect(() => api.transactionPeriodRange({ start: "2026-12-03", end: "2026-12-01" }, now)).toThrow("조회 시작일이 종료일보다 늦습니다.");
    expect(() => api.transactionPeriodRange({ start: "2026-12-20" }, now)).toThrow("조회 시작일이 종료일보다 늦습니다.");
  });

  it("REQ-07 형식이 틀리면 '날짜를 확인해 주세요.' 오류를 던지고, 형식 검사가 순서 검사보다 먼저다", () => {
    const now = iso("2026-12-12T03:00:00.000Z");
    expect(() => api.transactionPeriodRange({ start: "2026-02-30" }, now)).toThrow("날짜를 확인해 주세요.");
    expect(() => api.transactionPeriodRange({ start: "2026-12-01", end: "2026-12-1" }, now)).toThrow("날짜를 확인해 주세요.");
    expect(() => api.transactionPeriodRange({ start: "2026-12-01T10:00:00Z", end: "2026-12-03" }, now)).toThrow("날짜를 확인해 주세요.");
    expect(() => api.transactionPeriodRange({ start: "2026-12-05", end: "2026-02-30" }, now)).toThrow("날짜를 확인해 주세요.");
  });

  it("REQ-07 lib/dal/feed.ts는 T00:00:00.000Z 문자열 조립과 자체 날짜 정규식 없이 transactionPeriodRange를 가져다 쓴다(소스 정적 확인)", () => {
    const feed = source("lib/dal/feed.ts");
    expect(feed).not.toContain("T00:00:00.000Z");
    expect(feed).not.toContain("\\d{4}-\\d{2}-\\d{2}");
    expect(feed).toMatch(/import\s*\{[^}]*\btransactionPeriodRange\b[^}]*\}\s*from\s*["'](@\/lib\/utils\/date|\.\.\/utils\/date)["']/);
    expect(feed).toMatch(/transactionPeriodRange\(\s*query\b/);
  });
});

describe("REQ-07 서울 월 범위 seoulMonthRange", () => {
  it("REQ-07 기준 시각 2026-11-30T15:30:00.000Z(서울 12월 1일 00:30)의 범위는 2026-11-30T15:00:00.000Z 이상 2026-12-31T15:00:00.000Z 미만이다", () => {
    expectRange(api.seoulMonthRange(iso("2026-11-30T15:30:00.000Z")), "2026-11-30T15:00:00.000Z", "2026-12-31T15:00:00.000Z");
  });

  it("REQ-07 기준 시각 2026-11-30T14:59:59.999Z(서울 11월 30일 23:59)는 11월 범위다", () => {
    expectRange(api.seoulMonthRange(iso("2026-11-30T14:59:59.999Z")), "2026-10-31T15:00:00.000Z", "2026-11-30T15:00:00.000Z");
  });

  it("REQ-07 서울 월초 정각(2026-11-30T15:00:00.000Z)은 12월 범위다", () => {
    expectRange(api.seoulMonthRange(iso("2026-11-30T15:00:00.000Z")), "2026-11-30T15:00:00.000Z", "2026-12-31T15:00:00.000Z");
  });

  it("REQ-07 연도 넘김: 2026-12-31T15:30:00.000Z(서울 2027년 1월 1일)는 2026-12-31T15:00:00.000Z ~ 2027-01-31T15:00:00.000Z다", () => {
    expectRange(api.seoulMonthRange(iso("2026-12-31T15:30:00.000Z")), "2026-12-31T15:00:00.000Z", "2027-01-31T15:00:00.000Z");
  });

  it("REQ-07 윤년 2월: 2028-02-15는 2028-01-31T15:00:00.000Z ~ 2028-02-29T15:00:00.000Z다", () => {
    expectRange(api.seoulMonthRange(iso("2028-02-15T03:00:00.000Z")), "2028-01-31T15:00:00.000Z", "2028-02-29T15:00:00.000Z");
  });

  it("REQ-07 기준 시각을 넘기지 않으면 지금이 속한 서울 달을 쓴다", () => {
    vi.useFakeTimers();
    vi.setSystemTime(iso("2026-11-30T15:30:00.000Z"));
    expectRange(api.seoulMonthRange(), "2026-11-30T15:00:00.000Z", "2026-12-31T15:00:00.000Z");
  });
});

describe("REQ-07 거래일 형식 isDateValue", () => {
  it.each(["2026-12-01", "2026-12-31", "2028-02-29", "2000-02-29"])("REQ-07 실제 존재하는 YYYY-MM-DD %j는 true다", (value) => {
    expect(api.isDateValue(value)).toBe(true);
  });

  it.each<unknown>(["2026-13-01", "2026-12-1", "2026-02-30", "2026-02-29", "1900-02-29", "2026-04-31", "2026-00-10", "2026-12-00", "2026-12-01T10:00:00Z", " 2026-12-01", "2026-12-01 ", "", undefined, null, 20261201, new Date("2026-12-01T00:00:00.000Z")])(
    "REQ-07 형식 오류·없는 날짜·문자열이 아닌 값 %j는 false다",
    (value) => {
      expect(api.isDateValue(value)).toBe(false);
    },
  );
});

describe("REQ-07 거래일 입력 검증 transactionSchema", () => {
  const manual = { inputType: "MANUAL", productId: null, productVariantId: null, name: "티셔츠", specification: "", brand: "", colorName: "검정", quantity: 1, unitAmount: 1000, partyName: "", frontPrintContent: "", backPrintContent: "", note: "" };
  const registered = { ...manual, inputType: "PRODUCT", productId: "64b7f0c2a1b2c3d4e5f60718", productVariantId: "64b7f0c2a1b2c3d4e5f60719" };
  const inputs = [["직접 입력(매출·매입 공통)", manual], ["등록 제품(매출·매입 공통)", registered]] as const;
  const firstIssue = (input: Record<string, unknown>) => {
    const result = transactionSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (result.success) return undefined;
    return { path: result.error.issues[0]?.path, message: result.error.issues[0]?.message };
  };

  it("REQ-07 다른 필드가 올바른 입력은 거래일 2026-12-01로 통과한다(기준 입력 확인)", () => {
    for (const [, base] of inputs) expect(transactionSchema.safeParse({ ...base, date: "2026-12-01" }).success).toBe(true);
  });

  describe.each(inputs)("%s", (_label, base) => {
    it.each<unknown>(["2026-13-01", "2026-12-1", "2026-02-30", "2026-12-01T10:00:00Z", " 2026-12-01", "2026-12-01 ", "2026-02-29", 20261201, new Date("2026-12-01T00:00:00.000Z")])(
      "REQ-07 거래일 %j는 실패하고 첫 오류가 date·'거래일을 확인해 주세요.'다",
      (date) => {
        expect(firstIssue({ ...base, date })).toEqual({ path: ["date"], message: "거래일을 확인해 주세요." });
      },
    );

    it.each<unknown>(["", null])("REQ-07 거래일 %j는 실패하고 첫 오류가 date·'거래일은 필수입니다.'다", (date) => {
      expect(firstIssue({ ...base, date })).toEqual({ path: ["date"], message: "거래일은 필수입니다." });
    });

    it("REQ-07 거래일 누락은 실패하고 첫 오류가 date·'거래일은 필수입니다.'다", () => {
      expect(firstIssue({ ...base })).toEqual({ path: ["date"], message: "거래일은 필수입니다." });
    });

    it("REQ-07 거래일 2026-12-01은 통과하고 결과 date가 2026-12-01T00:00:00.000Z Date다(저장 방식 현행 유지)", () => {
      const result = transactionSchema.safeParse({ ...base, date: "2026-12-01" });
      expect(result.success).toBe(true);
      if (!result.success) return;
      expect(result.data.date).toBeInstanceOf(Date);
      expect((result.data.date as Date).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    });

    it("REQ-07 윤년 2028-02-29는 통과(2028-02-29T00:00:00.000Z)하고 2026-02-29는 실패한다", () => {
      const leap = transactionSchema.safeParse({ ...base, date: "2028-02-29" });
      expect(leap.success).toBe(true);
      if (leap.success) expect((leap.data.date as Date).toISOString()).toBe("2028-02-29T00:00:00.000Z");
      expect(firstIssue({ ...base, date: "2026-02-29" })).toEqual({ path: ["date"], message: "거래일을 확인해 주세요." });
    });
  });
});

describe("REQ-07 수정 폼 거래일 기본값 seoulDateValue", () => {
  it.each([
    ["2026-11-30T16:00:00.000Z", "2026-12-01"],
    ["2026-12-01T00:00:00.000Z", "2026-12-01"],
    ["2026-11-30T14:59:59.999Z", "2026-11-30"],
    ["2026-11-30T15:00:00.000Z", "2026-12-01"],
    ["2026-12-31T15:00:00.000Z", "2027-01-01"],
  ])("REQ-07 저장값 %s의 서울 날짜는 %s다(ISO 문자열·Date 인자 모두)", (stored, expected) => {
    expect(api.seoulDateValue(stored)).toBe(expected);
    expect(api.seoulDateValue(iso(stored))).toBe(expected);
  });

  it("REQ-07 인자가 없으면 지금의 서울 날짜다(기존 기본값 유지)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(iso("2026-11-30T16:00:00.000Z"));
    expect(api.seoulDateValue()).toBe("2026-12-01");
  });

  it("REQ-07 날짜로 읽을 수 없는 값이면 오류를 던진다", () => {
    expect(() => api.seoulDateValue("not-a-date")).toThrow();
    expect(() => api.seoulDateValue(new Date("invalid"))).toThrow();
  });

  it("REQ-07 TransactionForm은 date.slice(0, 10) 없이 거래일 기본값에 seoulDateValue(transaction.date)를 쓴다(소스 정적 확인)", () => {
    // #33: 폼 값 변환이 lib/transactions/form.ts로 옮겨 가서 두 파일을 함께 본다.
    const form = source("components/transactions/TransactionForm.tsx") + source("lib/transactions/form.ts");
    expect(form).not.toContain("date.slice(0, 10)");
    expect(form).toMatch(/import\s*\{[^}]*\bseoulDateValue\b[^}]*\}\s*from\s*["']@\/lib\/utils\/date["']/);
    expect(form).toMatch(/seoulDateValue\(\s*transaction\s*(\?\.|\.)\s*date\s*\)/);
  });
});

describe("REQ-07 시간대 독립", () => {
  const original = process.env.TZ;
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  it.each(["UTC", "America/New_York", "Asia/Seoul", "Pacific/Kiritimati"])("REQ-07 실행 환경 TZ=%s여도 결과가 같다", (tz) => {
    process.env.TZ = tz;
    expectRange(api.seoulDayRange("2026-12-01"), "2026-11-30T15:00:00.000Z", "2026-12-01T15:00:00.000Z");
    expectRange(api.seoulMonthRange(iso("2026-11-30T15:30:00.000Z")), "2026-11-30T15:00:00.000Z", "2026-12-31T15:00:00.000Z");
    expect(api.seoulDateValue("2026-11-30T16:00:00.000Z")).toBe("2026-12-01");
    expectRange(api.transactionPeriodRange({}, iso("2026-09-30T15:30:00.000Z")), "2026-09-30T15:00:00.000Z", "2026-10-01T15:00:00.000Z");
    const parsed = transactionSchema.safeParse({ inputType: "MANUAL", productId: null, productVariantId: null, name: "티셔츠", specification: "", brand: "", colorName: "검정", quantity: 1, unitAmount: 1000, partyName: "", frontPrintContent: "", backPrintContent: "", note: "", date: "2026-12-01" });
    expect(parsed.success && (parsed.data.date as Date).toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("REQ-07 회귀: 기본 검색 기간(서울 월초~오늘) 문자열 형식 유지", () => {
  it("REQ-07 currentSeoulMonthRange는 월 1일부터 오늘까지 문자열을 반환한다", () => {
    expect(api.currentSeoulMonthRange(iso("2026-09-08T03:00:00Z"))).toEqual({ start: "2026-09-01", end: "2026-09-08" });
  });

  it("REQ-07 currentSeoulMonthRange는 UTC와 날짜가 다른 자정 직후에도 서울 날짜를 쓴다", () => {
    expect(api.currentSeoulMonthRange(iso("2026-09-30T15:30:00Z"))).toEqual({ start: "2026-10-01", end: "2026-10-01" });
  });
});
