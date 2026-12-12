"use client";
import { useId, type ChangeEvent } from "react";

export type SegmentOption = { value: string; label: string };

type Props = { name: string; label: string; options: SegmentOption[]; defaultValue?: string; submitOnChange?: boolean; value?: string; onValueChange?: (value: string) => void; disabled?: boolean };

/** Figma 세그먼트(S-04 재고 조건, S-08·S-10 입력 방식). 라디오 묶음. `value`를 주면 화면 상태로 쓰고, 아니면 고르는 즉시 검색한다. */
export function Segmented({ name, label, options, defaultValue = "", submitOnChange = true, value, onValueChange, disabled }: Props) {
  const id = useId();
  const controlled = value !== undefined;
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    onValueChange?.(event.currentTarget.value);
    if (!controlled && submitOnChange) event.currentTarget.form?.requestSubmit();
  };
  return <fieldset className="field seg-field" disabled={disabled}>
    <legend className="label">{label}</legend>
    <div className="seg">
      {options.map(option => <label key={option.value} htmlFor={`${id}-${option.value || "all"}`}>
        <input type="radio" id={`${id}-${option.value || "all"}`} name={name} value={option.value} {...(controlled ? { checked: option.value === value } : { defaultChecked: option.value === defaultValue })} onChange={onChange} />
        <span>{option.label}</span>
      </label>)}
    </div>
  </fieldset>;
}
