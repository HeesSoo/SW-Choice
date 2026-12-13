"use client";
import { startTransition, useActionState, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { saveTransactionAction } from "@/app/actions/transactions";
import { CalendarInput } from "@/components/common/CalendarInput";
import { Combobox } from "@/components/common/Combobox";
import { PartnerCombobox } from "@/components/common/PartnerCombobox";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Field, TextareaField, TextField, useFieldIds } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import {
  STOCK_NOTICE, TRANSACTION_FORM_TEXT as TEXT, checkTransactionForm, kindText, pickProduct, previewTotal, productOptions, statusFromAction, stockBox,
  toTransactionFormValues, unitHelp, variantOptions, type FieldErrors, type InputMode, type Kind, type TransactionFormStatus, type TransactionFormValues,
} from "@/lib/transactions/form";
import { formatKRW } from "@/lib/utils/format";
import type { PartnerDTO, ProductDTO, TransactionDTO } from "@/types/domain";

export const INPUT_MODE_OPTIONS = [{ value: "PRODUCT", label: "등록 제품" }, { value: "MANUAL", label: "직접 입력" }];

type TextKey = "name" | "specification" | "brand" | "colorName" | "quantity" | "unitAmount" | "partyName" | "frontPrintContent" | "backPrintContent" | "note";
type ViewProps = {
  kind: Kind;
  values: TransactionFormValues;
  products: ProductDTO[];
  /** #67: 매출 거래처 칸에서 고를 등록 거래처(이름 가나다순). */
  partners?: PartnerDTO[];
  transaction?: TransactionDTO;
  status: TransactionFormStatus;
  pending?: boolean;
  filledFrom?: ProductDTO;
  onField?: (key: TextKey | "date", value: string) => void;
  onMode?: (mode: InputMode) => void;
  onProduct?: (id: string) => void;
  onVariant?: (id: string) => void;
  onLeave?: () => void;
};

/** 콤보·달력처럼 버튼으로 여는 칸에 라벨·도움말·오류를 붙인다. */
function PickField({ id, label, required, help, error, children }: { id: string; label: string; required?: boolean; help?: ReactNode; error?: string; children: (control: { id: string; invalid: boolean; describedBy?: string }) => ReactNode }) {
  const ids = useFieldIds(id, help, error);
  return <Field label={label} required={required} help={help} error={error} htmlFor={ids.controlId} helpId={ids.helpId} errorId={ids.errorId}>
    {children({ id: ids.controlId, invalid: Boolean(error), describedBy: ids.control["aria-describedby"] })}
  </Field>;
}

/** S-08·S-10 거래 폼 화면(상태 없이 그리기만). 칸 오류는 칸 아래, 서버 오류는 폼 위 Alert. */
export function TransactionFormView({ kind, values, products, partners = [], transaction, status, pending = false, filledFrom, onField, onMode, onProduct, onVariant, onLeave }: ViewProps) {
  const text = kindText(kind);
  const errors: FieldErrors = status.kind === "invalid" ? status.fieldErrors : {};
  const manual = values.inputType === "MANUAL";
  const product = manual ? undefined : products.find(item => item.id === values.productId);
  const variant = product?.variants.find(item => item.id === values.productVariantId);
  const field = (key: TextKey) => ({
    id: `${text.root}-${key}`, value: values[key], disabled: pending, error: errors[key],
    onChange: (event: { target: { value: string } }) => onField?.(key, event.target.value),
  });
  const box = variant ? stockBox(kind, variant, values.quantity, transaction) : undefined;
  const memo = <TextareaField label="메모" placeholder="메모 (선택)" {...field("note")} />;
  return <>
    {!pending && status.kind === "invalid" && <Alert tone="error" title={TEXT.invalidTitle}>{errors._form ?? (status.overStock ? TEXT.overStockBody : TEXT.invalidBody)}</Alert>}
    {!pending && status.kind === "failed" && <Alert tone="error" title={TEXT.invalidTitle}>{status.message} {TEXT.failedBody}</Alert>}
    <div className="mode-row">
      <Segmented name="inputType" label="입력 방식" options={INPUT_MODE_OPTIONS} value={values.inputType} disabled={pending} onValueChange={mode => onMode?.(mode as InputMode)} />
      <div className="mode-notice">
        <Alert tone="info" title={TEXT.stockNoticeTitle}>{STOCK_NOTICE}</Alert>
        {manual && <Alert tone="warning" title={TEXT.manualTitle}>{TEXT.manualBody}</Alert>}
      </div>
    </div>
    <div className="split">
      <section className="card">
        <h2>{manual ? "제품 정보 직접 입력" : "제품과 수량"}</h2>
        {manual ? <div className="grid g2">
          <TextField label="제품명" required placeholder="예: 행사용 손수건" {...field("name")} />
          <TextField label="규격" placeholder="예: 30×30cm" {...field("specification")} />
          <TextField label="브랜드" placeholder="예: 바른섬유" {...field("brand")} />
          {/* #67 REQ-19: 직접 입력 매출은 색상 선택 입력, 매입은 필수 */}
          <TextField label="색상" required={kind === "purchase"} placeholder={kind === "sale" ? "예: 화이트 (선택)" : "예: 화이트"} {...field("colorName")} />
        </div> : <>
          <PickField id={`${text.root}-productId`} label="제품" required error={errors.productId}>
            {control => <Combobox {...control} name="productId" value={values.productId} onChange={id => onProduct?.(id)} disabled={pending} placeholder="제품을 검색해 고르세요" note={TEXT.productNote} options={productOptions(products, transaction?.productId)} />}
          </PickField>
          <PickField id={`${text.root}-productVariantId`} label="색상" required help={product ? TEXT.variantHelp : undefined} error={errors.productVariantId}>
            {control => <Combobox {...control} name="productVariantId" value={values.productVariantId} onChange={id => onVariant?.(id)} disabled={pending || !product} searchable={false} placeholder={product ? "색상을 고르세요" : "제품을 먼저 고르세요"} options={variantOptions(product, kind, transaction)} />}
          </PickField>
          {box
            ? <div className={`stock${box.over ? " over" : ""}`} role="status"><div><span>{box.label}</span><b>{box.value}</b>{box.note && <small>{box.note}</small>}</div><Badge tone={box.tone}>{box.badge}</Badge></div>
            : <div className="stock none" role="status"><p>{TEXT.stockEmpty}</p></div>}
        </>}
        <div className="grid g2">
          <TextField label="수량" required inputMode="numeric" placeholder="1 이상" {...field("quantity")} />
          <TextField label="단가 (원)" required inputMode="numeric" placeholder="0" help={unitHelp(kind, values.inputType, filledFrom)} {...field("unitAmount")} />
        </div>
        <div className="total" role="status"><div><span>합계</span><small>{TEXT.totalNote}</small></div><b>{formatKRW(previewTotal(values))}</b></div>
      </section>
      <section className="card">
        <h2>거래 정보</h2>
        <PickField id={`${text.root}-date`} label="거래일" required help={TEXT.dateHelp} error={errors.date}>
          {control => <CalendarInput {...control} name="date" value={values.date} onChange={value => onField?.("date", value)} disabled={pending} required label="거래일" />}
        </PickField>
        {kind === "sale"
          ? <PickField id={`${text.root}-partyName`} label={text.party} help={partners.length ? undefined : TEXT.partyEmpty} error={errors.partyName}>
            {control => <PartnerCombobox {...control} name="partyName" value={values.partyName} partners={partners} disabled={pending} placeholder={TEXT.partyPlaceholder} noMatchText={TEXT.partyNoMatch} onChange={value => onField?.("partyName", value)} />}
          </PickField>
          : <TextField label={text.party} placeholder={`${text.party} 이름 (선택)`} {...field("partyName")} />}
        {kind === "purchase" && memo}
      </section>
    </div>
    {kind === "sale" && <section className="card">
      <h2>인쇄 내용과 메모</h2>
      <p className="note">{TEXT.printNote}</p>
      <div className="grid g3 print-grid">
        <TextareaField label="앞면 인쇄 내용" placeholder="앞면에 넣을 내용" {...field("frontPrintContent")} />
        <TextareaField label="뒷면 인쇄 내용" placeholder="뒷면에 넣을 내용" {...field("backPrintContent")} />
        {memo}
      </div>
    </section>}
    <div className="action-bar">
      {pending ? <p className="note" role="status">{TEXT.saving}</p> : <p className="note">{TEXT.required}</p>}
      <div className="actions">
        <Button variant="secondary" disabled={pending} onClick={() => onLeave?.()}>목록으로</Button>
        <Button type="submit" loading={pending}>{pending ? "저장 중…" : `${text.label} 저장`}</Button>
      </div>
    </div>
  </>;
}

/** 매입·매출 등록·수정 폼. 저장 전에 화면에서 확인하고, 저장 중에는 모든 칸과 버튼을 막는다. 거래일 기본값은 `toTransactionFormValues`(서울 기준). */
export function TransactionForm({ kind, products, partners = [], transaction }: { kind: Kind; products: ProductDTO[]; partners?: PartnerDTO[]; transaction?: TransactionDTO }) {
  const router = useRouter();
  const initial = useMemo(() => toTransactionFormValues(transaction), [transaction]);
  const [values, setValues] = useState(initial);
  const [filledFrom, setFilledFrom] = useState<ProductDTO | undefined>();
  const [clientStatus, setClientStatus] = useState<TransactionFormStatus | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [state, dispatch, pending] = useActionState(saveTransactionAction, {});
  const status = clientStatus ?? statusFromAction(state);
  const root = `/${kindText(kind).root}`;
  const update = (patch: Partial<TransactionFormValues>) => { setClientStatus(null); setValues(current => ({ ...current, ...patch })); };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const checked = checkTransactionForm(kind, values, products, transaction);
    if (!checked.ok) {
      setClientStatus({ kind: "invalid", fieldErrors: checked.fieldErrors, overStock: checked.overStock });
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    setClientStatus(null);
    const formData = new FormData();
    formData.set("id", transaction?.id ?? "");
    formData.set("kind", kind);
    formData.set("payload", JSON.stringify(checked.payload));
    startTransition(() => dispatch(formData));
  };
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  return <form className="stack-lg" noValidate onSubmit={submit} aria-busy={pending}>
    <TransactionFormView kind={kind} values={values} products={products} partners={partners} transaction={transaction} status={status} pending={pending} filledFrom={filledFrom}
      onField={(key, value) => update({ [key]: value })}
      onMode={mode => update({ inputType: mode })}
      onProduct={id => { const product = products.find(item => item.id === id); setFilledFrom(product); setClientStatus(null); setValues(current => pickProduct(current, kind, product)); }}
      onVariant={id => update({ productVariantId: id })}
      onLeave={() => (dirty ? setLeaving(true) : router.push(root))} />
    <ConfirmDialog open={leaving} title={TEXT.leaveTitle} description={TEXT.leaveBody} confirmLabel="목록으로" cancelLabel="계속 입력" tone="primary" onCancel={() => setLeaving(false)} onConfirm={() => router.push(root)} />
  </form>;
}

/** 머리(빵부스러기 + 제목 + 설명). */
export function TransactionFormHead({ kind, editing = false }: { kind: Kind; editing?: boolean }) {
  const { label } = kindText(kind);
  const title = `${label} ${editing ? "수정" : "등록"}`;
  return <div className="page-head"><div>
    <p className="crumb">{label} › {title}</p>
    <h1>{title}</h1>
    <p className="desc">{TEXT.desc}</p>
  </div></div>;
}
