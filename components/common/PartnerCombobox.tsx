"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ComboList, isComposingKey, moveActive } from "@/components/common/Combobox";
import { ChevronIcon } from "@/components/ui/Field";
import { partnerOptions } from "@/lib/partners/rules";
import type { PartnerDTO } from "@/types/domain";

type Props = {
  id?: string;
  name?: string;
  value: string;
  onChange?: (value: string) => void;
  partners: PartnerDTO[];
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  /** 목록에 맞는 거래처가 없을 때 회색 한 줄. */
  noMatchText?: string;
};

/**
 * #67 S-10 매출 거래처 칸: 글자를 그대로 입력하거나(목록에 없는 이름도 저장), 등록 거래처를 이름으로 걸러 고른다.
 * 등록 거래처가 없으면 목록 없이 글자 칸으로만 쓴다. 키보드: ↓·Alt+↓ 열기, ↑↓·Home·End 이동, Enter 고르기, Escape 닫기(입력값 유지).
 */
export function PartnerCombobox({ id, name, value, onChange, partners, placeholder, disabled = false, invalid = false, describedBy, noMatchText = "목록에 없는 이름은 그대로 저장돼요." }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const hasList = partners.length > 0;
  const options = useMemo(() => partnerOptions(partners, value), [partners, value]);
  const expanded = hasList && open && !disabled;

  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const show = () => { if (!hasList) return; setActive(0); setOpen(true); };
  const choose = (next: string) => { onChange?.(next); setOpen(false); };
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!hasList || isComposingKey(event)) return;
    if (!expanded) {
      if (event.key === "ArrowDown") { event.preventDefault(); show(); }
      return;
    }
    const next = moveActive(active, event.key, options.length);
    if (next !== null && (event.key === "ArrowDown" || event.key === "ArrowUp" || !event.currentTarget.value)) { event.preventDefault(); setActive(next); return; }
    if (event.key === "Enter" && options[active]) { event.preventDefault(); choose(options[active].value); return; }
    if (event.key === "Escape") { event.preventDefault(); setOpen(false); return; }
    if (event.key === "Tab") setOpen(false);
  };
  const activeId = expanded && options[active] ? `${listId}-${active}` : undefined;

  return <div className="combo-wrap party-combo" ref={root}>
    <span className={hasList ? "control-wrap" : undefined}>
      <input id={id} name={name} type="text" autoComplete="off" className={`control${invalid ? " err" : ""}`} value={value} placeholder={placeholder} disabled={disabled}
        role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={hasList ? listId : undefined} aria-activedescendant={activeId}
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onChange={(event) => { onChange?.(event.target.value); if (hasList) { setActive(0); setOpen(true); } }}
        onKeyDown={keys} onClick={() => (expanded ? setOpen(false) : show())} />
      {hasList && <ChevronIcon />}
    </span>
    {expanded && <div className="popover">
      <ComboList id={listId} options={options} selectedValue={value} active={active} emptyText={noMatchText} label="등록된 거래처" onPick={choose} onHover={setActive} />
    </div>}
  </div>;
}
