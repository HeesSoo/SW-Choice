import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

type FieldInfo = { label: ReactNode; required?: boolean; help?: ReactNode; error?: ReactNode; className?: string };

/** 라벨·도움말·오류 id 묶음. 컨트롤에 붙일 속성(id, aria-invalid, aria-describedby)을 돌려준다. */
export function useFieldIds(id: string | undefined, help: ReactNode, error: ReactNode) {
  const generated = useId();
  const controlId = id ?? generated;
  const helpId = help ? `${controlId}-help` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(" ") || undefined;
  return { controlId, helpId, errorId, control: { id: controlId, "aria-invalid": error ? (true as const) : undefined, "aria-describedby": describedBy } };
}

/** Figma Field(20:333)의 틀. 라벨은 항상 위, 필수는 *, 도움말은 회색, 오류는 빨간 글자. */
export function Field({ label, required, help, error, className, htmlFor, helpId, errorId, children }: FieldInfo & { htmlFor: string; helpId?: string; errorId?: string; children: ReactNode }) {
  return <div className={["field", className].filter(Boolean).join(" ")}>
    <label htmlFor={htmlFor}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {children}
    {error && <p id={errorId} className="msg err">{error}</p>}
    {help && <p id={helpId} className="msg">{help}</p>}
  </div>;
}

const controlClass = (error: ReactNode, extra?: string) => ["control", error ? "err" : "", extra].filter(Boolean).join(" ");

export function TextField({ label, required, help, error, className, id, ...rest }: FieldInfo & InputHTMLAttributes<HTMLInputElement>) {
  const ids = useFieldIds(id, help, error);
  return <Field label={label} required={required} help={help} error={error} className={className} htmlFor={ids.controlId} helpId={ids.helpId} errorId={ids.errorId}>
    <input {...rest} {...ids.control} required={required} className={controlClass(error)} />
  </Field>;
}

export function TextareaField({ label, required, help, error, className, id, ...rest }: FieldInfo & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ids = useFieldIds(id, help, error);
  return <Field label={label} required={required} help={help} error={error} className={className} htmlFor={ids.controlId} helpId={ids.helpId} errorId={ids.errorId}>
    <textarea {...rest} {...ids.control} required={required} className={controlClass(error)} />
  </Field>;
}

export type SelectOption = { value: string; label: string };

export function SelectField({ label, required, help, error, className, id, options, ...rest }: FieldInfo & SelectHTMLAttributes<HTMLSelectElement> & { options: SelectOption[] }) {
  const ids = useFieldIds(id, help, error);
  return <Field label={label} required={required} help={help} error={error} className={className} htmlFor={ids.controlId} helpId={ids.helpId} errorId={ids.errorId}>
    <span className="control-wrap">
      <select {...rest} {...ids.control} required={required} className={controlClass(error, "control-select")}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
      <ChevronIcon />
    </span>
  </Field>;
}

export function DateField({ label, required, help, error, className, id, ...rest }: FieldInfo & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const ids = useFieldIds(id, help, error);
  return <Field label={label} required={required} help={help} error={error} className={className} htmlFor={ids.controlId} helpId={ids.helpId} errorId={ids.errorId}>
    <span className="control-wrap">
      <input {...rest} {...ids.control} type="date" required={required} className={controlClass(error, "control-date")} />
      <CalendarIcon />
    </span>
  </Field>;
}

export function ChevronIcon() {
  return <svg className="ic control-icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function CalendarIcon() {
  return <svg className="ic control-icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="4.5" width="14" height="12.5" rx="2" /><path d="M6 2.5v4m8-4v4M3 8h14" /></g></svg>;
}
