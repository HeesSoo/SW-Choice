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

const seoulYmd = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric" });
/** 12월 12일 (서울 기준, 거래 목록) */
export function formatMonthDay(iso: string | Date) {
  const parts = Object.fromEntries(seoulYmd.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return `${parts.month}월 ${parts.day}일`;
}

/** 받침이 없거나 ㄹ 받침이면 "로", 그 밖의 받침이면 "으로". 한글로 끝나지 않으면 "(으)로". */
export function withDirectionParticle(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (!last || code < 0 || code > 11171) return `${word}(으)로`;
  const final = code % 28;
  return `${word}${final === 0 || final === 8 ? "로" : "으로"}`;
}

/** 받침이 있으면 "이", 없으면 "가". 한글로 끝나지 않으면 "이(가)". */
export function withSubjectParticle(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (!last || code < 0 || code > 11171) return `${word}이(가)`;
  return `${word}${code % 28 ? "이" : "가"}`;
}

/** 받침이 있으면 "은", 없으면 "는". 한글로 끝나지 않으면 "은(는)". */
export function withTopicParticle(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (!last || code < 0 || code > 11171) return `${word}은(는)`;
  return `${word}${code % 28 ? "은" : "는"}`;
}

/** 검색 기간 글자. 값은 `YYYY-MM-DD`(서울 기준 날짜 글자), 빈 값은 그쪽 경계 없음. */
export function formatPeriod(start?: string, end?: string): string {
  const split = (value: string) => value.split("-").map(Number);
  const day = (value: string, withYear = false) => { const [y, m, d] = split(value); return `${withYear ? `${y}년 ` : ""}${m}월 ${d}일`; };
  if (start && end) {
    const [sy, sm] = split(start); const [ey, em, ed] = split(end);
    if (sy !== ey) return `${day(start, true)} ~ ${day(end, true)}`;
    if (sm === em) return `${day(start)} ~ ${ed}일`;
    return `${day(start)} ~ ${day(end)}`;
  }
  if (start) return `${day(start)}부터`;
  if (end) return `${day(end)}까지`;
  return "전체 기간";
}

/** #67: 건수 "5건"(쉼표). */
export const formatCases = (value: number) => `${new Intl.NumberFormat("ko-KR").format(value)}건`;

/** #67: 음수 금액은 앞에 −(U+2212) — "−12,000원". 0과 양수는 `formatKRW`와 같다. */
export const formatSignedKRW = (value: number) => (value < 0 ? `−${formatKRW(-value)}` : formatKRW(value));

/** #67 합계 카드의 조회 기간: "2026년 12월 1일 ~ 12월 12일", 연도가 다르면 둘 다 연도, 한쪽만 있으면 "12월 1일부터"/"12월 12일까지", 둘 다 비면 "전체 기간". */
export function formatTotalsPeriod(start?: string, end?: string): string {
  const parts = (value: string) => value.split("-").map(Number);
  const day = (value: string, withYear: boolean) => { const [y, m, d] = parts(value); return `${withYear ? `${y}년 ` : ""}${m}월 ${d}일`; };
  if (start && end) return parts(start)[0] === parts(end)[0] ? `${day(start, true)} ~ ${day(end, false)}` : `${day(start, true)} ~ ${day(end, true)}`;
  if (start) return `${day(start, false)}부터`;
  if (end) return `${day(end, false)}까지`;
  return "전체 기간";
}
