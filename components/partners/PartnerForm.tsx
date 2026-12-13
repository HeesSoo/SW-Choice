"use client";
import { startTransition, useActionState, useMemo, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deletePartnerAction, savePartnerAction } from "@/app/actions/partners";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/Field";
import { checkPartnerForm, partnerStatusFromAction, PARTNER_TEXT as TEXT, toPartnerFormValues, type PartnerFieldErrors, type PartnerFormStatus, type PartnerFormValues } from "@/lib/partners/form";
import type { PartnerDTO } from "@/types/domain";

type Key = keyof PartnerFormValues;
type ViewProps = {
  values: PartnerFormValues;
  status: PartnerFormStatus;
  pending?: boolean;
  editing?: boolean;
  deleting?: boolean;
  onField?: (key: Key, value: string) => void;
  onLeave?: () => void;
  onDelete?: () => void;
};

/** #67 S-12 거래처 폼 화면(상태 없이 그리기만). 칸 오류는 칸 아래, 서버 오류(중복 이름 등)는 폼 위 Alert. */
export function PartnerFormView({ values, status, pending = false, editing = false, deleting = false, onField, onLeave, onDelete }: ViewProps) {
  const errors: PartnerFieldErrors = status.kind === "invalid" ? status.fieldErrors : {};
  const busy = pending || deleting;
  const field = (key: Key) => ({
    id: `partner-${key}`, value: values[key], disabled: busy, error: errors[key],
    onChange: (event: { target: { value: string } }) => onField?.(key, event.target.value),
  });
  return <>
    {!pending && status.kind === "invalid" && <Alert tone="error" title={TEXT.invalidTitle}>{errors._form ?? TEXT.invalidBody}</Alert>}
    {!pending && status.kind === "failed" && <Alert tone="error" title={TEXT.invalidTitle}>{status.message} {TEXT.failedBody}</Alert>}
    <section className="card" aria-labelledby="partner-info">
      <div className="card-head"><h2 id="partner-info">거래처 정보</h2></div>
      <div className="grid g2">
        <TextField label="거래처 이름" required placeholder="예: 한빛상사" {...field("name")} />
        <TextField label="거래처 번호" type="tel" placeholder="예: 02-123-4567" {...field("phone")} />
        <TextField label="이메일" type="email" placeholder="예: hanbit@example.com" {...field("email")} />
        <TextField label="주소" placeholder="예: 서울 중구 을지로 100" {...field("address")} />
      </div>
    </section>
    <div className="action-bar">
      <div className="left">
        {editing && <Button variant="danger" disabled={busy} loading={deleting} onClick={() => onDelete?.()}>삭제</Button>}
        {pending ? <p className="note" role="status">{TEXT.saving}</p> : <p className="note">{TEXT.required}</p>}
      </div>
      <div className="actions">
        <Button variant="secondary" disabled={busy} onClick={() => onLeave?.()}>목록으로</Button>
        <Button type="submit" loading={pending} disabled={deleting}>{pending ? "저장 중…" : "거래처 저장"}</Button>
      </div>
    </div>
  </>;
}

/** 거래처 등록·수정 폼. 저장 전에 서버와 같은 규칙으로 확인하고, 저장 중에는 칸과 버튼을 막는다. 수정 화면에는 삭제(확인 대화상자). */
export function PartnerForm({ partner }: { partner?: PartnerDTO }) {
  const router = useRouter();
  const initial = useMemo(() => toPartnerFormValues(partner), [partner]);
  const [values, setValues] = useState(initial);
  const [clientErrors, setClientErrors] = useState<PartnerFieldErrors | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [state, dispatch, pending] = useActionState(savePartnerAction, {});
  const status: PartnerFormStatus = clientErrors ? { kind: "invalid", fieldErrors: clientErrors } : partnerStatusFromAction(state);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || deleting) return;
    const checked = checkPartnerForm(values);
    if (!checked.ok) {
      setClientErrors(checked.fieldErrors);
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    setClientErrors(null);
    const formData = new FormData();
    formData.set("id", partner?.id ?? "");
    formData.set("payload", JSON.stringify(checked.payload));
    startTransition(() => dispatch(formData));
  };
  const remove = () => {
    if (!partner) return;
    const formData = new FormData();
    formData.set("id", partner.id);
    startDelete(async () => { await deletePartnerAction(formData); });
  };
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  return <form className="stack-lg" noValidate onSubmit={submit} aria-busy={pending || deleting}>
    <PartnerFormView values={values} status={status} pending={pending} editing={Boolean(partner)} deleting={deleting}
      onField={(key, value) => { setClientErrors(null); setValues(current => ({ ...current, [key]: value })); }}
      onLeave={() => (dirty ? setLeaving(true) : router.push("/partners"))}
      onDelete={() => setConfirmDelete(true)} />
    <ConfirmDialog open={leaving} title={TEXT.leaveTitle} description={TEXT.leaveBody} confirmLabel="목록으로" cancelLabel="계속 입력" tone="primary" onCancel={() => setLeaving(false)} onConfirm={() => router.push("/partners")} />
    <ConfirmDialog open={confirmDelete} title={TEXT.deleteTitle} description={TEXT.deleteBody} confirmLabel={TEXT.deleteConfirm} busy={deleting} onCancel={() => setConfirmDelete(false)} onConfirm={remove} />
  </form>;
}

/** 머리(경로 글자 + 제목 + 설명). */
export function PartnerFormHead({ editing = false }: { editing?: boolean }) {
  const title = editing ? "거래처 수정" : "거래처 등록";
  return <div className="page-head"><div>
    <p className="crumb"><Link href="/partners">거래처</Link> › {title}</p>
    <h1>{title}</h1>
    <p className="desc">{editing ? TEXT.editDesc : TEXT.newDesc}</p>
  </div></div>;
}
