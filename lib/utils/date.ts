const seoulFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });

export function seoulDateValue(date = new Date()) {
  const parts = Object.fromEntries(seoulFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function currentSeoulMonthRange(date = new Date()) {
  const end = seoulDateValue(date);
  return { start: `${end.slice(0, 7)}-01`, end };
}
