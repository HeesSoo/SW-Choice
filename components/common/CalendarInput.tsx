"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CalendarIcon } from "@/components/ui/Field";
import { isDateValue, seoulDateValue } from "@/lib/utils/date";

interface CalendarInputProps {
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  id?: string;
  label?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
}

const DAY_MS = 86_400_000;
export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;
const pad = (n: number) => String(n).padStart(2, "0");
const fromUtc = (time: number) => { const d = new Date(time); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const toUtc = (value: string) => { const [y, m, d] = value.split("-").map(Number); return Date.UTC(y, m - 1, d); };

/** 달력 칸의 날짜는 시간대와 상관없는 `YYYY-MM-DD` 글자로만 다룬다. 오늘은 서울 기준. */
export const todayValue = (now = new Date()) => seoulDateValue(now);

/** 날짜 글자에 days만큼 더한다. */
export function shiftDate(value: string, days: number) { return fromUtc(toUtc(value) + days * DAY_MS); }

/** 같은 날짜의 months개월 뒤(그 달에 없는 날이면 말일). */
export function shiftMonth(value: string, months: number) {
  const [y, m, d] = value.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.getUTCFullYear()}-${pad(first.getUTCMonth() + 1)}-${pad(Math.min(d, last))}`;
}

/** 그 달을 일요일부터 6주(42칸)로 편다. month는 `YYYY-MM`. */
export function monthGrid(month: string) {
  const first = toUtc(`${month}-01`);
  const start = first - new Date(first).getUTCDay() * DAY_MS;
  return Array.from({ length: 42 }, (_, i) => fromUtc(start + i * DAY_MS));
}

/** 2026-12-12 → 2026년 12월 12일 */
export function formatDateLabel(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

/** 달력 키보드: 방향키 하루·한 주, PageUp/PageDown 한 달, Home/End 주의 처음·끝. */
export function calendarKey(value: string, key: string): string | null {
  const day = new Date(toUtc(value)).getUTCDay();
  switch (key) {
    case "ArrowLeft": return shiftDate(value, -1);
    case "ArrowRight": return shiftDate(value, 1);
    case "ArrowUp": return shiftDate(value, -7);
    case "ArrowDown": return shiftDate(value, 7);
    case "PageUp": return shiftMonth(value, -1);
    case "PageDown": return shiftMonth(value, 1);
    case "Home": return shiftDate(value, -day);
    case "End": return shiftDate(value, 6 - day);
    default: return null;
  }
}

/** 열린 달력(Figma Calendar / Open 20:452). 상태 없는 그림. focused는 키보드가 있는 칸. */
export function CalendarPanel({ focused, selected, today, label = "날짜 선택", onPick, onFocusDate, onClear, onKey, focusRef }: {
  focused: string; selected: string; today: string; label?: string;
  onPick: (value: string) => void; onFocusDate: (value: string) => void; onClear: () => void;
  onKey?: (event: KeyboardEvent<HTMLButtonElement>) => void; focusRef?: (element: HTMLButtonElement | null) => void;
}) {
  const month = focused.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const days = monthGrid(month);
  const weeks = Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return <div className="cal" role="dialog" aria-label={label}>
    <div className="cal-head">
      <button type="button" aria-label="이전 달" onClick={() => onFocusDate(shiftMonth(focused, -1))}><svg className="ic" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M12.5 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
      <b aria-live="polite">{y}년 {m}월</b>
      <button type="button" aria-label="다음 달" onClick={() => onFocusDate(shiftMonth(focused, 1))}><svg className="ic" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7.5 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
    </div>
    <table role="grid" aria-label={`${y}년 ${m}월`}>
      <thead><tr>{WEEKDAYS.map((day, i) => <th scope="col" key={day} className={i === 0 ? "sun" : i === 6 ? "sat" : undefined}>{day}</th>)}</tr></thead>
      <tbody>{weeks.map((week) => <tr key={week[0]}>{week.map((day) => {
        const isFocused = day === focused;
        return <td key={day}><button type="button" ref={isFocused ? focusRef : undefined} tabIndex={isFocused ? 0 : -1}
          className={[day.slice(0, 7) !== month && "out", day === today && "today"].filter(Boolean).join(" ") || undefined}
          aria-selected={day === selected} aria-current={day === today ? "date" : undefined} aria-label={formatDateLabel(day)}
          onClick={() => onPick(day)} onKeyDown={onKey}>{Number(day.slice(8))}</button></td>;
      })}</tr>)}</tbody>
    </table>
    <div className="cal-foot">
      <button type="button" className="btn btn-ghost btn-m" onClick={onClear}>초기화</button>
      <button type="button" className="btn btn-ghost btn-m" onClick={() => onPick(today)}>오늘</button>
    </div>
  </div>;
}

/** 거래일·기간 필터 달력. 값은 `YYYY-MM-DD`(서울 날짜)로 폼에 그대로 보낸다. */
export function CalendarInput({ name, value, defaultValue = "", onChange, required = false, placeholder = "날짜 선택", id, label, invalid = false, describedBy, disabled = false }: CalendarInputProps) {
  const [internal, setInternal] = useState(defaultValue);
  const selectedValue = value ?? internal;
  const selected = isDateValue(selectedValue) ? selectedValue : "";
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(() => selected || todayValue());
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cell = useRef<HTMLButtonElement | null>(null);
  const moved = useRef(false);
  const autoId = useId();
  const panelId = `${id ?? autoId}-cal`;

  const close = (focusTrigger = true) => { setOpen(false); if (focusTrigger) trigger.current?.focus(); };
  const set = (next: string) => { if (value === undefined) setInternal(next); onChange?.(next); close(); };
  const show = () => { setFocused(selected || todayValue()); moved.current = true; setOpen(true); };

  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  useEffect(() => { if (open && moved.current) { cell.current?.focus(); moved.current = false; } }, [open, focused]);

  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = calendarKey(focused, event.key);
    if (next) { event.preventDefault(); moved.current = true; setFocused(next); }
  };

  return <div className="combo-wrap" ref={root} onKeyDown={(event) => { if (open && event.key === "Escape") { event.preventDefault(); close(); } }}>
    <input type="hidden" name={name} value={selectedValue} required={required}/>
    <button ref={trigger} type="button" id={id} className={`control combo${invalid ? " err" : ""}`} disabled={disabled}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined} aria-label={id ? undefined : label ?? placeholder}
      aria-invalid={invalid || undefined} aria-describedby={describedBy} onClick={() => (open ? close() : show())}>
      <span className={selected ? undefined : "placeholder"}>{selected ? formatDateLabel(selected) : placeholder}</span>
      <CalendarIcon/>
    </button>
    {open && <div className="popover popover-cal" id={panelId}>
      <CalendarPanel focused={focused} selected={selected} today={todayValue()} label={label ?? placeholder}
        onPick={set} onFocusDate={(next) => { moved.current = true; setFocused(next); }} onClear={() => set("")} onKey={onKey}
        focusRef={(element) => { cell.current = element; }}/>
    </div>}
  </div>;
}
