// #67 S-12 거래처 폼 값 → 서버로 보낼 값, 검증 오류 → 칸별 한국어 메시지(순수 함수, 화면도 쓴다).
import { partnerSchema } from "@/lib/validation/schemas";
import type { PartnerDTO } from "@/types/domain";

export type PartnerFormValues = { name: string; phone: string; email: string; address: string };
export type PartnerFieldErrors = Record<string, string>;
export type PartnerFormStatus = { kind: "idle" } | { kind: "invalid"; fieldErrors: PartnerFieldErrors } | { kind: "failed"; message: string };

export const PARTNER_FIELDS = ["name", "phone", "email", "address"] as const;

export const PARTNER_TEXT = {
  listTitle: "거래처",
  listDesc: "매출 등록 때 고를 거래처를 모아 둬요. 이름만 적어도 저장돼요.",
  newDesc: "거래처 이름만 적어도 저장할 수 있어요. 나머지 칸은 비워 둬도 돼요.",
  editDesc: "바꾼 내용은 앞으로 고를 때부터 쓰여요. 지난 거래에 적힌 이름은 바뀌지 않아요.",
  searchPlaceholder: "이름이나 번호로 검색",
  required: "* 표시는 꼭 입력해야 해요.",
  saving: "저장하고 있어요. 잠시만 기다려 주세요.",
  invalidTitle: "저장하지 못했어요",
  invalidBody: "표시된 칸을 고친 뒤 다시 저장해 주세요. 입력한 내용은 그대로 있어요.",
  failedBody: "입력한 내용은 그대로 있어요.",
  leaveTitle: "저장하지 않고 목록으로 갈까요?",
  leaveBody: "지금까지 입력한 내용은 저장되지 않아요.",
  deleteTitle: "이 거래처를 삭제할까요?",
  deleteBody: "지난 거래에 적힌 거래처 이름은 그대로 남아요. 삭제한 거래처는 되살릴 수 없어요.",
  deleteConfirm: "거래처 삭제",
  savedTitle: "거래처를 저장했어요",
  savedBody: "매출 등록의 거래처 칸에서 바로 고를 수 있어요.",
  deletedTitle: "거래처를 삭제했어요",
  deletedBody: "지난 거래에 적힌 거래처 이름은 그대로 남아 있어요.",
  rejectedTitle: "거래처를 삭제하지 못했어요",
  loadErrorTitle: "거래처 목록을 불러오지 못했어요",
  loadErrorBody: "검색 조건은 그대로 있어요. 잠시 후 다시 시도해 주세요.",
  emptyTitle: "아직 등록한 거래처가 없어요",
  emptyBody: "거래처를 등록해 두면 매출 등록 때 이름을 골라 넣을 수 있어요.",
  noResultTitle: "조건에 맞는 거래처가 없어요",
};

export const PARTNER_HEADERS = ["이름", "거래처 번호", "이메일", "주소", "관리"];

export function toPartnerFormValues(partner?: PartnerDTO | null): PartnerFormValues {
  return { name: partner?.name ?? "", phone: partner?.phone ?? "", email: partner?.email ?? "", address: partner?.address ?? "" };
}

export const serializePartnerForm = (values: PartnerFormValues) => ({ name: values.name, phone: values.phone, email: values.email, address: values.address });

export type PartnerCheck = { ok: true; payload: ReturnType<typeof serializePartnerForm> } | { ok: false; fieldErrors: PartnerFieldErrors };

/** 저장 전 확인: 서버와 같은 스키마로 칸마다 첫 메시지. */
export function checkPartnerForm(values: PartnerFormValues): PartnerCheck {
  const payload = serializePartnerForm(values);
  const parsed = partnerSchema.safeParse(payload);
  if (parsed.success) return { ok: true, payload };
  const fieldErrors: PartnerFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "_form");
    fieldErrors[(PARTNER_FIELDS as readonly string[]).includes(key) ? key : "_form"] ??= issue.message;
  }
  return { ok: false, fieldErrors };
}

/** 서버 결과: 검증 오류(`fieldErrors`)는 칸 아래, 그 밖의 실패(중복 이름 등 `error`만)는 폼 위 Alert. */
export function partnerStatusFromAction(state: { error?: string; fieldErrors?: Record<string, string> } | undefined): PartnerFormStatus {
  if (state?.fieldErrors && Object.keys(state.fieldErrors).length) return { kind: "invalid", fieldErrors: { ...state.fieldErrors } };
  return state?.error ? { kind: "failed", message: state.error } : { kind: "idle" };
}

/** 빈 칸은 "-". */
export const dash = (value: string | null | undefined) => (value && value.trim() ? value : "-");
