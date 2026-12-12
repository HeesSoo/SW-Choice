// 제품 폼(S-06) 값 → 서버로 보낼 값, 검증 오류 → 칸별 한국어 메시지. 클라이언트도 쓰므로 순수 함수로 둔다.
import { productSchema } from "@/lib/validation/schemas";

/** 칸 이름(`name`, `variants.1.colorName` 처럼 색상 행 번호 포함) → 보여 줄 메시지 하나. `_form`은 칸이 없는 오류. */
export type FieldErrors = Record<string, string>;
export type IssueLike = { path: readonly PropertyKey[]; message: string };

export type VariantFormValue = { id: string; colorName: string; openingStock: string; lowStockThreshold: string; isActive: boolean; colorCode: string | null; sku: string | null };
export type ProductFormValues = { productCode: string | null; name: string; brand: string; specification: string; headOfficeCost: string; purchaseCost: string; defaultSalePrice: string; isActive: boolean; variants: VariantFormValue[] };

export const DEFAULT_COLOR = "기본";
export const MONEY_FIELDS = ["headOfficeCost", "purchaseCost", "defaultSalePrice"] as const;
const COUNT_FIELDS = ["openingStock", "lowStockThreshold"] as const;

export const FORM_MESSAGES = {
  name: "제품명을 입력해 주세요.",
  brand: "브랜드를 입력해 주세요.",
  colorName: "색상명을 입력해 주세요.",
  required: "숫자를 입력해 주세요.",
  integer: "0 이상의 정수로 입력해 주세요.",
  variants: "색상을 하나 이상 넣어 주세요.",
  duplicate: (color: string) => `이미 같은 색상(${color})이 있어요.`,
};

export const normalizeColor = (value: string) => value.trim().toLocaleLowerCase("ko-KR").replace(/\s+/g, "");

/** 빈 숫자 칸은 0이 아니라 빈 값(보내지 않음)으로 둔다. 쉼표는 지운다. 서버가 부족 기준 빈 값을 5로 채운다. */
export function numberField(value: string): string | undefined {
  const text = value.replace(/,/g, "").trim();
  return text === "" ? undefined : text;
}

export function blankVariant(colorName = ""): VariantFormValue {
  return { id: "", colorName, openingStock: "0", lowStockThreshold: "5", isActive: true, colorCode: null, sku: null };
}

/** 서버로 보낼 값. 색상이 하나도 없거나 하나뿐인 행의 이름이 비었으면 "기본" 색상으로 저장한다. */
export function serializeProductForm(values: ProductFormValues) {
  const rows = values.variants.length ? values.variants : [blankVariant()];
  const single = rows.length === 1;
  return {
    productCode: values.productCode,
    name: values.name, specification: values.specification, brand: values.brand,
    headOfficeCost: numberField(values.headOfficeCost), purchaseCost: numberField(values.purchaseCost), defaultSalePrice: numberField(values.defaultSalePrice),
    isActive: values.isActive,
    variants: rows.map(row => ({
      ...(row.id ? { id: row.id } : {}),
      colorName: single && !row.colorName.trim() ? DEFAULT_COLOR : row.colorName,
      colorCode: row.colorCode, sku: row.sku,
      openingStock: numberField(row.openingStock), lowStockThreshold: numberField(row.lowStockThreshold), isActive: row.isActive,
    })),
  };
}

function rawValue(path: readonly PropertyKey[], values?: ProductFormValues): unknown {
  let current: unknown = values;
  for (const part of path) current = current && typeof current === "object" ? (current as Record<PropertyKey, unknown>)[part] : undefined;
  return current;
}

function messageFor(path: readonly PropertyKey[], issue: IssueLike, values?: ProductFormValues): string {
  const last = String(path[path.length - 1] ?? "");
  if (last === "name") return FORM_MESSAGES.name;
  if (last === "brand") return FORM_MESSAGES.brand;
  if (last === "colorName") return FORM_MESSAGES.colorName;
  if ((MONEY_FIELDS as readonly string[]).includes(last) || (COUNT_FIELDS as readonly string[]).includes(last)) {
    const raw = rawValue(path, values);
    return typeof raw === "string" && numberField(raw) === undefined ? FORM_MESSAGES.required : FORM_MESSAGES.integer;
  }
  if (last === "variants" && /하나 이상/.test(issue.message)) return FORM_MESSAGES.variants;
  return issue.message;
}

/** 검증 오류(zod issue 또는 서버 `fieldErrors`) → 칸별 메시지. 같은 칸은 첫 메시지만 쓴다. 색상 중복은 해당 행 색상명 칸에 붙인다. */
export function productFieldErrors(issues: readonly IssueLike[], values?: ProductFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const put = (key: string, message: string) => { if (!errors[key]) errors[key] = message; };
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (key === "variants" && /중복/.test(issue.message) && values) {
      const seen = new Map<string, string>();
      values.variants.forEach((row, index) => {
        const normalized = normalizeColor(row.colorName);
        if (!normalized) return;
        const first = seen.get(normalized);
        if (first !== undefined) put(`variants.${index}.colorName`, FORM_MESSAGES.duplicate(first));
        else seen.set(normalized, row.colorName.trim());
      });
      continue;
    }
    put(issue.path.length ? key : "_form", messageFor(issue.path, issue, values));
  }
  return errors;
}

/** 서버 `fieldErrors`(칸 이름 → 메시지 목록) 모양도 같은 메시지로 바꾼다. 매입·매출 폼도 쓴다. */
export function fromServerFieldErrors(fieldErrors: Record<string, string[] | string | undefined>, values?: ProductFormValues): FieldErrors {
  const issues: IssueLike[] = Object.entries(fieldErrors).flatMap(([key, messages]) => (Array.isArray(messages) ? messages : messages ? [messages] : []).map(message => ({ path: key ? key.split(".").map(part => (/^\d+$/.test(part) ? Number(part) : part)) : [], message })));
  return productFieldErrors(issues, values);
}

/** 저장 전에 화면에서 같은 규칙(서버 스키마)으로 먼저 확인한다. 공백만 다른 색상명도 중복으로 본다. */
export function checkProductForm(values: ProductFormValues): { ok: true; payload: ReturnType<typeof serializeProductForm> } | { ok: false; fieldErrors: FieldErrors } {
  const payload = serializeProductForm(values);
  const parsed = productSchema.safeParse(payload);
  const issues: IssueLike[] = parsed.success ? [] : parsed.error.issues.map(issue => ({ path: issue.path, message: issue.message }));
  // 서버는 빈 초기 재고를 0으로 받지만(#7), 화면에서는 초기 재고를 꼭 입력하게 둔다(#31).
  values.variants.forEach((row, index) => { if (numberField(row.openingStock) === undefined) issues.push({ path: ["variants", index, "openingStock"], message: FORM_MESSAGES.required }); });
  const colors = payload.variants.map(row => normalizeColor(row.colorName)).filter(Boolean);
  if (new Set(colors).size !== colors.length && !issues.some(issue => issue.path.join(".") === "variants")) issues.push({ path: ["variants"], message: "같은 색상명을 중복 등록할 수 없습니다." });
  if (!issues.length) return { ok: true, payload };
  return { ok: false, fieldErrors: productFieldErrors(issues, values) };
}

/** 저장 결과 상태: 검증 오류(칸 아래)와 서버 오류(폼 위)를 나눈다. */
export type ProductFormStatus = { kind: "idle" } | { kind: "invalid"; fieldErrors: FieldErrors } | { kind: "failed"; message: string };

export function statusFromAction(state: { error?: string; fieldErrors?: Record<string, string[] | string | undefined> } | undefined, values?: ProductFormValues): ProductFormStatus {
  if (!state) return { kind: "idle" };
  if (state.fieldErrors && Object.keys(state.fieldErrors).length) return { kind: "invalid", fieldErrors: fromServerFieldErrors(state.fieldErrors, values) };
  if (state.error) return { kind: "failed", message: state.error };
  return { kind: "idle" };
}

export function toFormValues(product?: { productCode: string | null; name: string; brand: string; specification: string; headOfficeCost: number; purchaseCost: number; defaultSalePrice: number; isActive: boolean; variants: { id: string; colorName: string; colorCode?: string | null; sku?: string | null; openingStock: number; lowStockThreshold: number; isActive: boolean }[] }): ProductFormValues {
  if (!product) return { productCode: null, name: "", brand: "", specification: "", headOfficeCost: "", purchaseCost: "", defaultSalePrice: "", isActive: true, variants: [blankVariant()] };
  return {
    productCode: product.productCode, name: product.name, brand: product.brand, specification: product.specification,
    headOfficeCost: String(product.headOfficeCost), purchaseCost: String(product.purchaseCost), defaultSalePrice: String(product.defaultSalePrice), isActive: product.isActive,
    // 이슈 #7: 화면에 없는 기존 색상 코드·SKU는 그대로 들고 있다가 보낸다(저장 때 지워지지 않게).
    variants: product.variants.map(variant => ({ id: variant.id, colorName: variant.colorName, openingStock: String(variant.openingStock), lowStockThreshold: String(variant.lowStockThreshold), isActive: variant.isActive, colorCode: variant.colorCode ?? null, sku: variant.sku ?? null })),
  };
}
