"use client";
import { startTransition, useActionState, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveProductAction } from "@/app/actions/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/Field";
import { blankVariant, checkProductForm, statusFromAction, toFormValues, type FieldErrors, type ProductFormStatus, type ProductFormValues, type VariantFormValue } from "@/lib/products/form";
import type { ProductDTO } from "@/types/domain";

export const PRODUCT_FORM_TEXT = {
  colorNote: "색상명은 띄어쓰기·대소문자를 무시하고 같은 이름을 막습니다. 색상을 하나도 넣지 않으면 \"기본\" 색상으로 저장됩니다. 부족 기준의 처음 값은 5입니다.",
  savedColor: "저장된 색상은 삭제 대신 비활성",
  invalidTitle: "저장하지 못했어요",
  invalidBody: "표시된 칸을 고친 뒤 다시 저장해 주세요. 입력한 내용은 그대로 있어요.",
  failedTitle: "제품을 저장하지 못했어요",
  failedBody: "입력한 내용은 그대로 있어요. 잠시 후 다시 저장해 주세요.",
  leaveTitle: "저장하지 않고 목록으로 갈까요?",
  leaveBody: "지금까지 입력한 내용은 저장되지 않아요.",
};

type Handlers = {
  onField?: (key: keyof Omit<ProductFormValues, "variants" | "productCode">, value: string | boolean) => void;
  onVariant?: (index: number, patch: Partial<VariantFormValue>) => void;
  onAddVariant?: () => void;
  onRemoveVariant?: (index: number) => void;
  onLeave?: () => void;
};

/** S-06 제품 폼 화면(상태 없이 그리기만). 칸 오류는 칸 아래, 서버 오류는 폼 위 Alert로 나눈다. */
export function ProductFormView({ values, status, pending = false, editing = false, onField, onVariant, onAddVariant, onRemoveVariant, onLeave }: { values: ProductFormValues; status: ProductFormStatus; pending?: boolean; editing?: boolean } & Handlers) {
  const errors: FieldErrors = status.kind === "invalid" ? status.fieldErrors : {};
  const text = (key: "name" | "brand" | "specification" | "headOfficeCost" | "purchaseCost" | "defaultSalePrice") => ({
    id: `product-${key}`, value: values[key], disabled: pending, error: errors[key],
    onChange: (event: { target: { value: string } }) => onField?.(key, event.target.value),
  });
  return <>
    {!pending && status.kind === "invalid" && <Alert tone="error" title={PRODUCT_FORM_TEXT.invalidTitle}>{errors._form ?? PRODUCT_FORM_TEXT.invalidBody}</Alert>}
    {!pending && status.kind === "failed" && <Alert tone="error" title={PRODUCT_FORM_TEXT.failedTitle}>{status.message} {PRODUCT_FORM_TEXT.failedBody}</Alert>}
    {editing && <Alert tone="info" title="이미 저장된 색상은 지울 수 없어요">거래 기록을 지키기 위해 저장된 색상은 &quot;활성&quot;을 해제해 비활성으로만 바꿀 수 있습니다.</Alert>}
    <section className="card">
      <h2>기본 정보</h2>
      <div className="grid g3">
        <TextField label="제품명" required placeholder="예: 데일리 타월" {...text("name")} />
        <TextField label="브랜드" required placeholder="예: SW Choice" {...text("brand")} />
        <TextField label="규격" placeholder="예: 40×80cm" {...text("specification")} />
        <TextField label="본사 원가 (원)" required inputMode="numeric" placeholder="0" {...text("headOfficeCost")} />
        <TextField label="내 원가 (원)" required inputMode="numeric" placeholder="0" help="매입 단가의 처음 값으로 쓰여요." {...text("purchaseCost")} />
        <TextField label="판매가 (원)" required inputMode="numeric" placeholder="0" help="매출 단가의 처음 값으로 쓰여요." {...text("defaultSalePrice")} />
      </div>
      <Checkbox id="product-isActive" label={<span>판매 중 (활성 제품)</span>} checked={values.isActive} disabled={pending} onChange={event => onField?.("isActive", event.target.checked)} />
    </section>
    <section className="card">
      <h2>색상과 재고</h2>
      <p className="note">{PRODUCT_FORM_TEXT.colorNote}</p>
      {values.variants.map((variant, index) => {
        const key = (field: string) => `variants.${index}.${field}`;
        return <div className={`color-row${variant.id ? " saved" : ""}`} key={variant.id || `new-${index}`}>
          <TextField id={`variant-${index}-colorName`} label="색상명" required placeholder="예: 아이보리" value={variant.colorName} disabled={pending} error={errors[key("colorName")]} onChange={event => onVariant?.(index, { colorName: event.target.value })} />
          <TextField id={`variant-${index}-openingStock`} label="초기 재고" required inputMode="numeric" value={variant.openingStock} disabled={pending} error={errors[key("openingStock")]} onChange={event => onVariant?.(index, { openingStock: event.target.value })} />
          <TextField id={`variant-${index}-lowStockThreshold`} label="부족 기준" inputMode="numeric" placeholder="5" value={variant.lowStockThreshold} disabled={pending} error={errors[key("lowStockThreshold")]} onChange={event => onVariant?.(index, { lowStockThreshold: event.target.value })} />
          <div className="cell-box"><span className="label">상태</span><div className="box"><Checkbox id={`variant-${index}-isActive`} label={<span>활성</span>} checked={variant.isActive} disabled={pending} onChange={event => onVariant?.(index, { isActive: event.target.checked })} /></div></div>
          <div className="cell-box"><span className="label">관리</span><div className="box">{variant.id
            ? <p className="note">{PRODUCT_FORM_TEXT.savedColor}</p>
            : <Button variant="secondary" size="M" disabled={pending} onClick={() => onRemoveVariant?.(index)} aria-label={`${index + 1}번째 색상 행 삭제`}>행 삭제</Button>}</div></div>
        </div>;
      })}
      <div><Button variant="secondary" size="M" disabled={pending} onClick={() => onAddVariant?.()}>+ 색상 추가</Button></div>
    </section>
    <div className="action-bar">
      <p className="note">* 표시는 꼭 입력해야 해요.</p>
      <div className="actions">
        <Button variant="secondary" disabled={pending} onClick={() => onLeave?.()}>목록으로</Button>
        <Button type="submit" loading={pending}>{pending ? "저장 중…" : "제품 저장"}</Button>
      </div>
    </div>
  </>;
}

export function isDirty(current: ProductFormValues, initial: ProductFormValues) {
  return JSON.stringify(current) !== JSON.stringify(initial);
}

/** 제품 등록·수정 폼. 저장 전에 화면에서 같은 규칙으로 확인하고, 저장 중에는 모든 칸과 버튼을 막는다. */
export function ProductForm({ product }: { product?: ProductDTO }) {
  const router = useRouter();
  const initial = useMemo(() => toFormValues(product), [product]);
  const [values, setValues] = useState(initial);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [state, dispatch, pending] = useActionState(saveProductAction, {});
  const status: ProductFormStatus = clientErrors ? { kind: "invalid", fieldErrors: clientErrors } : statusFromAction(state, values);
  const setVariants = (update: (rows: VariantFormValue[]) => VariantFormValue[]) => setValues(current => ({ ...current, variants: update(current.variants) }));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const checked = checkProductForm(values);
    if (!checked.ok) {
      setClientErrors(checked.fieldErrors);
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    setClientErrors(null);
    const formData = new FormData();
    formData.set("id", product?.id ?? "");
    formData.set("payload", JSON.stringify(checked.payload));
    startTransition(() => dispatch(formData));
  };
  const leave = () => (isDirty(values, initial) ? setLeaving(true) : router.push("/products"));
  return <form className="stack-lg" noValidate onSubmit={submit} aria-busy={pending}>
    <ProductFormView values={values} status={status} pending={pending} editing={Boolean(product)}
      onField={(key, value) => setValues(current => ({ ...current, [key]: value }))}
      onVariant={(index, patch) => setVariants(rows => rows.map((row, at) => (at === index ? { ...row, ...patch } : row)))}
      onAddVariant={() => setVariants(rows => [...rows, blankVariant()])}
      onRemoveVariant={index => { setClientErrors(null); setVariants(rows => rows.filter((row, at) => at !== index || Boolean(row.id))); }}
      onLeave={leave} />
    <ConfirmDialog open={leaving} title={PRODUCT_FORM_TEXT.leaveTitle} description={PRODUCT_FORM_TEXT.leaveBody} confirmLabel="목록으로" cancelLabel="계속 입력" tone="primary" onCancel={() => setLeaving(false)} onConfirm={() => router.push("/products")} />
  </form>;
}

/** 머리(빵부스러기 + 제목 + 설명). */
export function ProductFormHead({ editing = false }: { editing?: boolean }) {
  return <div className="page-head"><div>
    <p className="crumb">제품 › {editing ? "제품 수정" : "제품 등록"}</p>
    <h1>{editing ? "제품 수정" : "제품 등록"}</h1>
    <p className="desc">제품 정보와 색상을 한 화면에서 함께 저장합니다.</p>
  </div></div>;
}
