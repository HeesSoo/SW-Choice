// 서울(Asia/Seoul) 기준 날짜 계산. 서울은 서머타임이 없어 UTC+9 고정이다.
// 클라이언트 컴포넌트도 가져다 쓰므로 server-only·DB 의존 없이 순수 함수로 둔다.
const seoulFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const INVALID_DATE = "날짜를 확인해 주세요.";

export type DateRange = { start: Date; end: Date };

/** UTC 기준 y-m-d 00:00의 밀리초. 0~99년도 그대로 다룬다(Date.UTC의 1900년 보정 회피). */
function utcMidnight(year: number, monthIndex: number, day: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, day);
  return date.getTime();
}

function dateParts(value: string) {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(utcMidnight(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return { year, month, day };
}

/** 정확히 `YYYY-MM-DD`이고 실제 존재하는 날짜면 true(윤년 반영, 앞뒤 공백·시각 포함 값은 false). */
export function isDateValue(value: unknown): value is string {
  return typeof value === "string" && dateParts(value) !== null;
}

/** 서울 하루 `YYYY-MM-DD`의 UTC 범위 [시작, 끝). */
export function seoulDayRange(value: string): DateRange {
  const parts = typeof value === "string" ? dateParts(value) : null;
  if (!parts) throw new Error(INVALID_DATE);
  const start = utcMidnight(parts.year, parts.month - 1, parts.day) - SEOUL_OFFSET_MS;
  return { start: new Date(start), end: new Date(start + DAY_MS) };
}

/** 저장값(Date 또는 ISO 문자열)을 서울 날짜 `YYYY-MM-DD`로 바꾼다. 기본값은 지금. */
export function seoulDateValue(value: Date | string = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error(INVALID_DATE);
  const parts = Object.fromEntries(seoulFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** 기준 시각(기본 지금)이 속한 서울 달의 UTC 범위 [서울 1일 00:00, 다음 달 서울 1일 00:00). */
export function seoulMonthRange(date = new Date()): DateRange {
  const parts = dateParts(seoulDateValue(date));
  if (!parts) throw new Error(INVALID_DATE);
  return {
    start: new Date(utcMidnight(parts.year, parts.month - 1, 1) - SEOUL_OFFSET_MS),
    end: new Date(utcMidnight(parts.year, parts.month, 1) - SEOUL_OFFSET_MS),
  };
}

/** 목록 필터 기본값: 서울 기준 이번 달 1일 ~ 오늘(문자열). */
export function currentSeoulMonthRange(date = new Date()) {
  const end = seoulDateValue(date);
  return { start: `${end.slice(0, 7)}-01`, end };
}

/**
 * 거래 목록 기간 검색 경계. 값이 없으면(undefined) 서울 월초~오늘, 빈 문자열이면 그쪽 경계를 두지 않는다.
 * 형식 검사가 순서 검사보다 먼저다.
 */
export function transactionPeriodRange(query: { start?: string; end?: string }, now = new Date()): { start?: Date; end?: Date } {
  const defaults = currentSeoulMonthRange(now);
  const start = query.start ?? defaults.start;
  const end = query.end ?? defaults.end;
  for (const value of [start, end]) if (value && !isDateValue(value)) throw new Error(INVALID_DATE);
  if (start && end && start > end) throw new Error("조회 시작일이 종료일보다 늦습니다.");
  const range: { start?: Date; end?: Date } = {};
  if (start) range.start = seoulDayRange(start).start;
  if (end) range.end = seoulDayRange(end).end;
  return range;
}
