import { z } from "zod";
import { isDateValue } from "@/lib/utils/date";

const TEXT_LIMIT = "200자 이하로 입력해 주세요.";
const optionalText = z.string({ error: "글자로 입력해 주세요." }).trim().max(200, TEXT_LIMIT).nullish().transform((value) => value || null);
/** 비었거나 없으면(`null`·`undefined`·공백뿐인 글자) 기본값으로 바꾼다. 명시한 0은 그대로 둔다. */
const blankTo = (fallback: unknown) => (value: unknown) => (value === undefined || value === null || (typeof value === "string" && value.trim() === "") ? fallback : value);
const money = z.coerce.number({ error: "숫자를 입력해 주세요." }).int("정수로 입력해 주세요.").min(0, "0 이상이어야 합니다.");
const required = (message: string) => z.string({ error: message }).trim().min(1, message);
const plainText = (message: string) => z.preprocess(blankTo(""), z.string({ error: message }).trim().max(200, TEXT_LIMIT));
// 거래일: 실제 존재하는 `YYYY-MM-DD`만 받고, 저장 방식은 현행대로 그날 UTC 00:00 Date로 바꾼다.
const transactionDate = z.unknown().transform((value, ctx) => {
  if (value === undefined || value === null || value === "") {
    ctx.addIssue({ code: "custom", message: "거래일은 필수입니다." });
    return z.NEVER;
  }
  if (!isDateValue(value)) {
    ctx.addIssue({ code: "custom", message: "거래일을 확인해 주세요." });
    return z.NEVER;
  }
  return new Date(`${value}T00:00:00.000Z`);
});
const objectId = z.string({ error: "올바른 ID가 아닙니다." }).regex(/^[a-f\d]{24}$/i, "올바른 ID가 아닙니다.");
const VARIANTS = "색상 옵션이 하나 이상 필요합니다.";

export const variantSchema = z.object({
  id: z.string({ error: "올바른 ID가 아닙니다." }).optional(),
  colorName: required("색상명은 필수입니다."),
  colorCode: z.preprocess((value) => value ?? "", z.string({ error: "올바른 HEX 색상값이 아닙니다." }).trim().refine((value) => value === "" || /^#[0-9a-f]{6}$/i.test(value), "올바른 HEX 색상값이 아닙니다.")).transform((value) => value || null),
  sku: optionalText,
  // 이슈 #7: 초기 재고 빈 값 → 0, 부족 기준 빈 값 → 5(이슈 #2 결정 12). 명시한 0은 0.
  openingStock: z.preprocess(blankTo(0), money),
  lowStockThreshold: z.preprocess(blankTo(5), money),
  isActive: z.boolean({ error: "사용 여부를 확인해 주세요." }).default(true),
}, { error: "색상 옵션을 확인해 주세요." });
export const productSchema = z.object({
  productCode: optionalText,
  name: required("제품명은 필수입니다."),
  specification: plainText("규격을 확인해 주세요."),
  brand: plainText("브랜드를 확인해 주세요."), // #65: 선택 입력(빈 값 → "")
  headOfficeCost: money, purchaseCost: money, defaultSalePrice: money,
  isActive: z.boolean({ error: "판매 여부를 확인해 주세요." }).default(true),
  variants: z.array(variantSchema, { error: VARIANTS }).min(1, VARIANTS),
}, { error: "입력 데이터를 확인해 주세요." }).superRefine((value, ctx) => {
  const colors = value.variants.map((v) => v.colorName.trim().toLocaleLowerCase("ko-KR"));
  if (new Set(colors).size !== colors.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "같은 색상명을 중복 등록할 수 없습니다." });
  const skus = value.variants.map((v) => v.sku).filter(Boolean);
  if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "SKU를 중복 등록할 수 없습니다." });
});

const QUANTITY = "수량은 1 이상의 정수로 입력해 주세요.";
/** 거래 스키마. 색상 칸 규칙만 매입·매출이 다르다(#67: 직접 입력 매출은 색상 선택 입력). */
const transactionObject = (colorName: z.ZodType<string>) => z.object({
  date: transactionDate,
  inputType: z.enum(["PRODUCT", "MANUAL"], { error: "입력 방식을 확인해 주세요." }),
  productId: objectId.nullable(), productVariantId: objectId.nullable(),
  name: required("제품명을 입력해 주세요."),
  specification: plainText("규격을 확인해 주세요."),
  brand: plainText("브랜드를 확인해 주세요."),
  colorName,
  quantity: z.coerce.number({ error: QUANTITY }).int(QUANTITY).min(1, QUANTITY),
  unitAmount: money,
  partyName: optionalText, frontPrintContent: optionalText, backPrintContent: optionalText, note: optionalText,
}, { error: "입력 데이터를 확인해 주세요." }).superRefine((value, ctx) => {
  if (value.inputType === "PRODUCT" && (!value.productId || !value.productVariantId)) ctx.addIssue({ code: "custom", path: ["productId"], message: "제품과 색상을 선택해 주세요." });
  if (value.inputType === "MANUAL" && (value.productId || value.productVariantId)) ctx.addIssue({ code: "custom", path: ["productId"], message: "직접 입력 거래에는 제품 ID를 사용할 수 없습니다." });
});
/** 매입(그리고 이전부터 쓰던 기본) 거래 스키마: 색상 필수. */
export const transactionSchema = transactionObject(required("색상을 입력해 주세요."));
/** #67 REQ-19: 매출 거래 스키마. 색상이 비었거나 공백뿐·`null`이면 빈 글자("")로 둔다. 등록 제품 매출의 색상은 고른 색상(`productVariantId`)이 정한다. */
export const saleTransactionSchema = transactionObject(plainText("색상을 확인해 주세요."));
export const transactionSchemaFor = (kind: "purchase" | "sale") => (kind === "sale" ? saleTransactionSchema : transactionSchema);

const PARTNER_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** #67 REQ-17: 거래처. 이름만 필수, 번호·이메일·주소는 선택(빈 값 → null). 번호는 형식을 보지 않는다. */
export const partnerSchema = z.object({
  name: required("거래처 이름은 필수입니다.").max(200, TEXT_LIMIT),
  phone: optionalText,
  email: optionalText.refine((value) => value === null || PARTNER_EMAIL.test(value), "이메일 형식을 확인해 주세요."),
  address: optionalText,
}, { error: "입력 데이터를 확인해 주세요." });

export const loginSchema = z.object({ loginId: z.string().trim().min(1), password: z.string().min(1) });
