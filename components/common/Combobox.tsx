"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface ComboOption { value: string; label: string; description?: string }
interface ComboboxProps {
  name: string;
  options: ComboOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  required?: boolean;
}

export function Combobox({ name, options, value, defaultValue = "", onChange, placeholder = "선택하세요", disabled = false, searchable = true, required = false }: ComboboxProps) {
  const [internal, setInternal] = useState(defaultValue); const selectedValue = value ?? internal;
  const [open, setOpen] = useState(false); const [query, setQuery] = useState(""); const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null); const listId = useId();
  const filtered = useMemo(() => options.filter((option) => `${option.label} ${option.description ?? ""}`.toLocaleLowerCase("ko-KR").includes(query.trim().toLocaleLowerCase("ko-KR"))), [options, query]);
  const selected = options.find((option) => option.value === selectedValue);
  const choose = (next: string) => { if (value === undefined) setInternal(next); onChange?.(next); setOpen(false); setQuery(""); };
  useEffect(() => { const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", close); return () => document.removeEventListener("pointerdown", close); }, []);
  useEffect(() => { setActive(0); }, [query, open]);
  return <div className={`combo ${disabled ? "disabled" : ""}`} ref={root}>
    <input type="hidden" name={name} value={selectedValue} required={required}/>
    <button type="button" className="combo-trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((state) => !state)} onKeyDown={(event) => { if (["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); setOpen(true); } }}>
      <span className={selected ? "" : "placeholder"}>{selected?.label ?? placeholder}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg>
    </button>
    {open && <div className="combo-popover">{searchable && <div className="combo-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg><input autoFocus value={query} placeholder="검색어 입력" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); setActive((index) => Math.min(index + 1, filtered.length - 1)); } if (event.key === "ArrowUp") { event.preventDefault(); setActive((index) => Math.max(index - 1, 0)); } if (event.key === "Enter" && filtered[active]) { event.preventDefault(); choose(filtered[active].value); } if (event.key === "Escape") setOpen(false); }}/></div>}
      <div className="combo-options" id={listId} role="listbox">{filtered.length ? filtered.map((option, index) => <button type="button" role="option" aria-selected={option.value === selectedValue} className={`${index === active ? "active" : ""} ${option.value === selectedValue ? "selected" : ""}`} key={option.value} onMouseEnter={() => setActive(index)} onClick={() => choose(option.value)}><span><strong>{option.label}</strong>{option.description && <small>{option.description}</small>}</span>{option.value === selectedValue && <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-9"/></svg>}</button>) : <p className="combo-empty">검색 결과가 없습니다.</p>}</div>
    </div>}
  </div>;
}
