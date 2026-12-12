"use client";
import { useId, type ChangeEvent } from "react";

export type SegmentOption = { value: string; label: string };

/** Figma 세그먼트(S-04 재고 조건). 라디오 묶음이라 폼과 함께 제출되고, 고르면 바로 검색한다. */
export function Segmented({ name, label, options, defaultValue = "", submitOnChange = true }: { name: string; label: string; options: SegmentOption[]; defaultValue?: string; submitOnChange?: boolean }) {
  const id = useId();
  const onChange = (event: ChangeEvent<HTMLInputElement>) => { if (submitOnChange) event.currentTarget.form?.requestSubmit(); };
  return <fieldset className="field seg-field">
    <legend className="label">{label}</legend>
    <div className="seg">
      {options.map(option => <label key={option.value} htmlFor={`${id}-${option.value || "all"}`}>
        <input type="radio" id={`${id}-${option.value || "all"}`} name={name} value={option.value} defaultChecked={option.value === defaultValue} onChange={onChange} />
        <span>{option.label}</span>
      </label>)}
    </div>
  </fieldset>;
}
