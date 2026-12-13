import { stockStatus } from "@/lib/inventory/stock-status";
import { isDateValue, seoulDateValue } from "@/lib/utils/date";
import { formatCount, formatKRW } from "@/lib/utils/format";
import { transactionSchemaFor } from "@/lib/validation/schemas";
import type { ProductDTO, VariantDTO, TransactionDTO } from "@/types/domain";

export type Kind = "purchase" | "sale";
export type InputMode = "PRODUCT" | "MANUAL";
export type FieldErrors = Record<string, string>;

/** 폼 칸 값. 숫자도 입력한 글자 그대로 들고 있어 오류 뒤에도 남는다. */
export type TransactionFormValues = {
  inputType: InputMode;
  date: string;
  productId: string;
  productVariantId: string;
  name: string;
  specification: string;
  brand: string;
  colorName: string;
  quantity: string;
  unitAmount: string;
  partyName: string;
  frontPrintContent: string;
  backPrintContent: string;
  note: string;
};

/** #15: 등록 제품·직접 입력, 매입·매출 어디서나 같은 문장. */
export const STOCK_NOTICE = "등록 제품 매입은 재고가 늘고, 매출은 줄어요. 직접 입력한 거래는 재고에서 빠져요.";

export const TRANSACTION_FORM_TEXT = {
  desc: "거래 내용을 차례로 입력하고 저장해 주세요.",
  stockNoticeTitle: "재고 반영 안내",
  manualTitle: "이 거래는 재고에 반영하지 않아요",
  manualBody: "이름이 같은 등록 제품이 있어도 재고와 연결하지 않습니다.",
  productNote: "비활성 제품은 목록에 나오지 않습니다.",
  variantHelp: "활성 색상만 고를 수 있어요.",
  stockEmpty: "색상을 고르면 현재 재고가 여기에 보여요.",
  totalNote: "수량 × 단가로 저장할 때 다시 계산해요.",
  dateHelp: "서울 기준 오늘이 처음 값이에요.",
  printNote: "세 칸은 같은 폭입니다. 모두 선택 입력이에요.",
  required: "* 표시는 꼭 입력해야 해요.",
  saving: "저장하고 있어요. 잠시만 기다려 주세요.",
  invalidTitle: "저장하지 못했어요",
  invalidBody: "표시된 칸을 고친 뒤 다시 저장해 주세요. 입력한 내용은 그대로 있어요.",
  overStockBody: "선택한 색상의 재고보다 많이 팔 수 없어요. 다른 색상의 재고는 끌어 쓰지 않습니다.",
  failedBody: "입력한 내용은 그대로 있어요.",
  manualUnitHelp: "직접 입력은 처음 값이 없어요.",
  partyPlaceholder: "거래처를 고르거나 이름을 입력하세요 (선택)",
  partyEmpty: "등록된 거래처가 없어요. 이름을 직접 입력해 주세요.",
  partyNoMatch: "목록에 없는 이름은 그대로 저장돼요.",
  leaveTitle: "저장하지 않고 목록으로 갈까요?",
  leaveBody: "지금까지 입력한 내용은 저장되지 않아요.",
};

export const FORM_MESSAGES = {
  date: "거래일을 골라 주세요.",
  productId: "제품을 골라 주세요.",
  productVariantId: "색상을 골라 주세요.",
  name: "제품명을 입력해 주세요.",
  colorName: "색상을 입력해 주세요.",
  quantity: "수량은 1 이상의 정수로 입력해 주세요.",
  unitRequired: "단가를 입력해 주세요.",
  unitInteger: "단가는 0 이상의 정수로 입력해 주세요.",
  overStock: (color: string, available: number) => `${color} 재고는 ${formatCount(available)}예요. ${formatCount(available)} 이하로 입력해 주세요.`,
};

export const kindText = (kind: Kind) => (kind === "sale"
  ? { label: "매출", root: "sales", party: "거래처", unitSource: "판매가" }
  : { label: "매입", root: "purchases", party: "거래처", unitSource: "내 원가" });

/** 쉼표를 빼고 숫자 글자만. 빈 칸은 undefined. */
export function numberText(value: string): string | undefined {
  const text = value.replace(/,/g, "").trim();
  return text === "" ? undefined : text;
}
const toInt = (value: string) => { const text = numberText(value); if (text === undefined || !/^\d+$/.test(text)) return null; return Number(text); };

/** 합계 미리 보기(저장할 때 서버가 다시 계산). 읽을 수 없는 값이면 0. */
export function previewTotal(values: Pick<TransactionFormValues, "quantity" | "unitAmount">) {
  const quantity = toInt(values.quantity); const unit = toInt(values.unitAmount);
  return quantity === null || unit === null ? 0 : quantity * unit;
}

export function toTransactionFormValues(transaction?: TransactionDTO, now = new Date()): TransactionFormValues {
  if (!transaction) return { inputType: "PRODUCT", date: seoulDateValue(now), productId: "", productVariantId: "", name: "", specification: "", brand: "", colorName: "", quantity: "", unitAmount: "", partyName: "", frontPrintContent: "", backPrintContent: "", note: "" };
  const manual = transaction.inputType === "MANUAL";
  return {
    inputType: transaction.inputType,
    date: seoulDateValue(transaction.date),
    productId: transaction.productId ?? "",
    productVariantId: transaction.productVariantId ?? "",
    name: manual ? transaction.productSnapshot.name : "",
    specification: manual ? transaction.productSnapshot.specification : "",
    brand: manual ? transaction.productSnapshot.brand : "",
    colorName: manual ? transaction.variantSnapshot.colorName : "",
    quantity: String(transaction.quantity),
    unitAmount: String(transaction.unitAmount),
    partyName: transaction.partyName ?? "",
    frontPrintContent: transaction.frontPrintContent ?? "",
    backPrintContent: transaction.backPrintContent ?? "",
    note: transaction.note ?? "",
  };
}

/** 고를 수 있는 제품: 활성 제품만. 수정 중인 거래의 제품은 비활성이어도 남긴다. */
export function productOptions(products: ProductDTO[], keepId?: string | null) {
  return products.filter(product => product.isActive || product.id === keepId).map(product => ({
    value: product.id, label: product.name,
    description: [product.brand, product.specification, `색상 ${product.variants.filter(variant => variant.isActive).length}`].filter(Boolean).join(" · "),
  }));
}

/** 고를 수 있는 색상: 활성 색상만. 수정 중인 거래의 색상은 비활성이어도 남긴다. */
export function variantOptions(product: ProductDTO | undefined, kind: Kind, transaction?: TransactionDTO) {
  return (product?.variants ?? []).filter(variant => variant.isActive || variant.id === transaction?.productVariantId).map(variant => ({
    value: variant.id, label: variant.colorName,
    description: `${kind === "sale" ? "판매 가능" : "현재"} 재고 ${formatCount(availableStock(kind, variant, transaction).available)}${variant.isActive ? "" : " · 비활성"}`,
  }));
}

/**
 * 색상 재고 안내. 매출 수정이면 자기 거래를 뺀 판매 가능 재고(현재 + 이 거래 수량)를 보여 준다.
 * 매입 수정이면 현재 재고에 이 거래가 이미 들어 있다고 알린다.
 */
export function availableStock(kind: Kind, variant: VariantDTO, transaction?: TransactionDTO) {
  const stock = variant.stock ?? 0;
  const own = transaction && transaction.status === "ACTIVE" && transaction.inputType === "PRODUCT" && transaction.productVariantId === variant.id ? transaction.quantity : 0;
  if (kind === "sale") return { stock, available: stock + own, own, note: own ? `현재 ${formatCount(stock)} + 이 거래 ${formatCount(own)} (이 거래를 뺀 기준으로 확인)` : undefined };
  return { stock, available: stock, own, note: own ? `이 거래 ${formatCount(own)}가 이미 들어간 숫자예요.` : undefined };
}

export type StockBox = { label: string; value: string; note?: string; tone: "success" | "warning" | "danger"; badge: string; over: boolean };

/** 색상 아래 재고 상자. 매출이 판매 가능 재고를 넘으면 "초과". */
export function stockBox(kind: Kind, variant: VariantDTO, quantity: string, transaction?: TransactionDTO): StockBox {
  const { available, note } = availableStock(kind, variant, transaction);
  const label = `${variant.colorName} ${kind === "sale" ? "판매 가능" : "현재"} 재고`;
  const wanted = toInt(quantity);
  if (kind === "sale" && wanted !== null && wanted > available) return { label, value: formatCount(available), note, tone: "danger", badge: "초과", over: true };
  const status = stockStatus(available, variant.lowStockThreshold);
  return { label, value: formatCount(available), note, tone: status.tone as StockBox["tone"], badge: status.label, over: false };
}

/** 단가 처음 값 안내. 제품을 골라 채웠을 때만. */
export function unitHelp(kind: Kind, mode: InputMode, filledFrom?: ProductDTO) {
  if (mode === "MANUAL") return TRANSACTION_FORM_TEXT.manualUnitHelp;
  if (!filledFrom) return undefined;
  const amount = kind === "sale" ? filledFrom.defaultSalePrice : filledFrom.purchaseCost;
  return `${kindText(kind).unitSource} ${formatKRW(amount)}으로 채웠어요. 바꿀 수 있어요.`;
}

/** 제품을 고르면 매입은 내 원가, 매출은 판매가로 단가를 채우고 색상은 비운다. */
export function pickProduct(values: TransactionFormValues, kind: Kind, product: ProductDTO | undefined): TransactionFormValues {
  return { ...values, productId: product?.id ?? "", productVariantId: "", unitAmount: product ? String(kind === "sale" ? product.defaultSalePrice : product.purchaseCost) : values.unitAmount };
}

export function serializeTransactionForm(kind: Kind, values: TransactionFormValues, product?: ProductDTO, variant?: VariantDTO) {
  const manual = values.inputType === "MANUAL";
  const quantity = numberText(values.quantity); const unitAmount = numberText(values.unitAmount);
  return {
    date: values.date,
    inputType: values.inputType,
    productId: manual ? null : values.productId || null,
    productVariantId: manual ? null : values.productVariantId || null,
    name: manual ? values.name : product?.name ?? "",
    specification: manual ? values.specification : product?.specification ?? "",
    brand: manual ? values.brand : product?.brand ?? "",
    colorName: manual ? values.colorName : variant?.colorName ?? "",
    quantity: quantity === undefined ? undefined : Number(quantity),
    unitAmount: unitAmount === undefined ? undefined : Number(unitAmount),
    partyName: values.partyName,
    frontPrintContent: kind === "sale" ? values.frontPrintContent : null,
    backPrintContent: kind === "sale" ? values.backPrintContent : null,
    note: values.note,
  };
}

export type CheckResult = { ok: true; payload: ReturnType<typeof serializeTransactionForm> } | { ok: false; fieldErrors: FieldErrors; overStock: boolean };

/** 저장 전 확인: 칸마다 쉬운 말로, 서버 스키마로 한 번 더. 매출은 판매 가능 재고를 넘지 않게. */
export function checkTransactionForm(kind: Kind, values: TransactionFormValues, products: ProductDTO[], transaction?: TransactionDTO): CheckResult {
  const errors: FieldErrors = {};
  const manual = values.inputType === "MANUAL";
  const product = manual ? undefined : products.find(item => item.id === values.productId);
  const variant = product?.variants.find(item => item.id === values.productVariantId);
  if (!isDateValue(values.date)) errors.date = FORM_MESSAGES.date;
  if (manual) {
    if (!values.name.trim()) errors.name = FORM_MESSAGES.name;
    // #67 REQ-19: 직접 입력 매출은 색상 선택 입력, 직접 입력 매입은 지금처럼 필수.
    if (kind === "purchase" && !values.colorName.trim()) errors.colorName = FORM_MESSAGES.colorName;
  } else {
    if (!product) errors.productId = FORM_MESSAGES.productId;
    else if (!variant) errors.productVariantId = FORM_MESSAGES.productVariantId;
  }
  const quantity = toInt(values.quantity);
  if (quantity === null || quantity < 1) errors.quantity = FORM_MESSAGES.quantity;
  if (numberText(values.unitAmount) === undefined) errors.unitAmount = FORM_MESSAGES.unitRequired;
  else if (toInt(values.unitAmount) === null) errors.unitAmount = FORM_MESSAGES.unitInteger;
  let overStock = false;
  if (kind === "sale" && variant && quantity !== null && !errors.quantity) {
    const { available } = availableStock(kind, variant, transaction);
    if (quantity > available) { errors.quantity = FORM_MESSAGES.overStock(variant.colorName, available); overStock = true; }
  }
  const payload = serializeTransactionForm(kind, values, product, variant);
  if (!Object.keys(errors).length) {
    const parsed = transactionSchemaFor(kind).safeParse(payload);
    if (parsed.success) return { ok: true, payload };
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "_form");
      errors[key in values ? key : "_form"] ??= issue.message;
    }
  }
  return { ok: false, fieldErrors: errors, overStock };
}

export type TransactionFormStatus = { kind: "idle" } | { kind: "invalid"; fieldErrors: FieldErrors; overStock: boolean } | { kind: "failed"; message: string };

/** 서버 결과: 검증 오류(`fieldErrors`)는 칸 아래, 그 밖의 실패(`error`만)는 폼 위 Alert. */
export function statusFromAction(state: { error?: string; fieldErrors?: Record<string, string> } | undefined): TransactionFormStatus {
  if (state?.fieldErrors && Object.keys(state.fieldErrors).length) return { kind: "invalid", fieldErrors: { ...state.fieldErrors }, overStock: false };
  return state?.error ? { kind: "failed", message: state.error } : { kind: "idle" };
}
