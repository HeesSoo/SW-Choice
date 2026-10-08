"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface CalendarInputProps { name: string; value?: string; defaultValue?: string; onChange?: (value: string) => void; required?: boolean; placeholder?: string }
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const parse = (value: string) => { const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value); return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null; };

export function CalendarInput({ name, value, defaultValue = "", onChange, required = false, placeholder = "날짜 선택" }: CalendarInputProps) {
  const [internal, setInternal] = useState(defaultValue); const selectedValue = value ?? internal; const selected = parse(selectedValue);
  const [open, setOpen] = useState(false); const [month, setMonth] = useState(() => selected ?? new Date()); const root = useRef<HTMLDivElement>(null);
  const days = useMemo(() => { const year = month.getFullYear(); const index = month.getMonth(); const first = new Date(year, index, 1); const start = new Date(year, index, 1 - first.getDay()); return Array.from({ length: 42 }, (_, offset) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset)); }, [month]);
  const set = (next: string) => { if (value === undefined) setInternal(next); onChange?.(next); setOpen(false); };
  useEffect(() => { const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", close); return () => document.removeEventListener("pointerdown", close); }, []);
  return <div className="calendar" ref={root}><input type="hidden" name={name} value={selectedValue} required={required}/><button type="button" className="calendar-trigger" onClick={() => setOpen((state) => !state)} aria-expanded={open}><span className={selected ? "" : "placeholder"}>{selected ? `${selected.getFullYear()}년 ${selected.getMonth() + 1}월 ${selected.getDate()}일` : placeholder}</span><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2"/><path d="M6 2.5v4m8-4v4M3 8h14"/></svg></button>
    {open && <div className="calendar-popover"><div className="calendar-header"><button type="button" aria-label="이전 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button><strong>{month.getFullYear()}년 {month.getMonth() + 1}월</strong><button type="button" aria-label="다음 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></div><div className="calendar-week">{["일", "월", "화", "수", "목", "금", "토"].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-days">{days.map((day) => { const current = day.getMonth() === month.getMonth(); const chosen = selectedValue === dateValue(day); const today = dateValue(day) === dateValue(new Date()); return <button type="button" key={dateValue(day)} className={`${current ? "" : "outside"} ${today ? "today" : ""} ${chosen ? "selected" : ""}`} onClick={() => set(dateValue(day))}>{day.getDate()}</button>; })}</div><div className="calendar-footer"><button type="button" onClick={() => set("")}>초기화</button><button type="button" onClick={() => { const today = new Date(); setMonth(today); set(dateValue(today)); }}>오늘</button></div></div>}
  </div>;
}
