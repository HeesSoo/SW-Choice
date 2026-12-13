"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronIcon } from "@/components/ui/Field";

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
  /** 위에 보이는 라벨(`<label htmlFor>`)과 잇는 id. */
  id?: string;
  /** 보이는 라벨이 없을 때 읽어 줄 이름. 없으면 placeholder를 쓴다. */
  label?: string;
  invalid?: boolean;
  describedBy?: string;
  /** 열린 목록 아래 회색 안내 한 줄(예: 비활성 제품은 나오지 않는다). */
  note?: string;
  emptyText?: string;
}

/** 이름·설명에 검색어가 들어간 항목만 남긴다(대소문자·앞뒤 공백 무시). */
export function filterOptions(options: ComboOption[], query: string) {
  const needle = query.trim().toLocaleLowerCase("ko-KR");
  if (!needle) return options;
  return options.filter((option) => `${option.label} ${option.description ?? ""}`.toLocaleLowerCase("ko-KR").includes(needle));
}

/** 방향키·Home·End로 강조 항목을 옮긴다. 처리하지 않는 키는 null. */
/** 한글 등 IME 조합 중에 눌린 키인가. 조합 확정 Enter를 목록 선택으로 받지 않으려고 쓴다(#69). */
export function isComposingKey(event: { nativeEvent?: { isComposing?: boolean; keyCode?: number }; keyCode?: number }) {
  return Boolean(event.nativeEvent?.isComposing) || event.nativeEvent?.keyCode === 229 || event.keyCode === 229;
}

export function moveActive(index: number, key: string, length: number): number | null {
  if (length <= 0) return null;
  if (key === "ArrowDown") return Math.min(index + 1, length - 1);
  if (key === "ArrowUp") return Math.max(index - 1, 0);
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}

/** 열린 목록(Figma Combobox / Open 20:422). 상태 없는 그림이라 테스트에서 바로 그릴 수 있다. */
export function ComboList({ id, options, selectedValue, active, emptyText = "검색 결과가 없어요", note, label, onPick, onHover }: {
  id: string; options: ComboOption[]; selectedValue: string; active: number; emptyText?: string; note?: string; label?: string;
  onPick: (value: string) => void; onHover?: (index: number) => void;
}) {
  return <>
    <ul className="opts" id={id} role="listbox" aria-label={label}>
      {options.map((option, index) => {
        const selected = option.value === selectedValue;
        return <li key={option.value} id={`${id}-${index}`} role="option" aria-selected={selected} className={`opt${index === active ? " active" : ""}`}
          onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => onHover?.(index)} onClick={() => onPick(option.value)}>
          <span>{option.label}{option.description && <small>{option.description}</small>}</span>
          {selected && <svg className="ic" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>}
        </li>;
      })}
    </ul>
    {!options.length && <p className="opt-empty" role="status">{emptyText}</p>}
    {note && <p className="opt-note">{note}</p>}
  </>;
}

/** 제품·브랜드·상태 고르기. 트리거는 Field Select 모양, 검색할 수 있으면 열릴 때 검색 칸으로 포커스. */
export function Combobox({ name, options, value, defaultValue = "", onChange, placeholder = "선택하세요", disabled = false, searchable = true, required = false, id, label, invalid = false, describedBy, note, emptyText }: ComboboxProps) {
  const [internal, setInternal] = useState(defaultValue);
  const selectedValue = value ?? internal;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const filtered = useMemo(() => filterOptions(options, query), [options, query]);
  const selected = options.find((option) => option.value === selectedValue);

  const show = () => {
    const current = filterOptions(options, "").findIndex((option) => option.value === selectedValue);
    setQuery(""); setActive(Math.max(current, 0)); setOpen(true);
  };
  const close = (focusTrigger = true) => { setOpen(false); setQuery(""); if (focusTrigger) trigger.current?.focus(); };
  const choose = (next: string) => { if (value === undefined) setInternal(next); onChange?.(next); close(); };

  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) close(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const keys = (event: KeyboardEvent) => {
    if (isComposingKey(event)) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) { event.preventDefault(); show(); }
      return;
    }
    const next = moveActive(active, event.key, filtered.length);
    if (next !== null) { event.preventDefault(); setActive(next); return; }
    if (event.key === "Enter") { event.preventDefault(); if (filtered[active]) choose(filtered[active].value); return; }
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.key === "Tab") close(false);
  };

  const activeId = open && filtered[active] ? `${listId}-${active}` : undefined;

  return <div className="combo-wrap" ref={root}>
    <input type="hidden" name={name} value={selectedValue} required={required}/>
    <button ref={trigger} type="button" id={id} className={`control combo${invalid ? " err" : ""}`} role="combobox" disabled={disabled}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={id ? undefined : label ?? placeholder}
      aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-activedescendant={searchable ? undefined : activeId}
      onClick={() => (open ? close() : show())} onKeyDown={keys}>
      <span className={selected ? undefined : "placeholder"}>{selected?.label ?? placeholder}</span>
      <ChevronIcon/>
    </button>
    {open && <div className="popover">
      {searchable && <div className="search">
        <svg className="ic" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M13.2 13.2L17 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
        <input autoFocus value={query} placeholder="검색어 입력" aria-label={`${label ?? placeholder} 검색`} role="searchbox"
          aria-controls={listId} aria-activedescendant={activeId}
          onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={keys}/>
      </div>}
      <ComboList id={listId} options={filtered} selectedValue={selectedValue} active={active} emptyText={emptyText} note={note} label={label ?? placeholder} onPick={choose} onHover={setActive}/>
    </div>}
  </div>;
}
