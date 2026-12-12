import { z } from "zod";
import { isDateValue } from "@/lib/utils/date";

const optionalText = z.string().trim().max(200).nullish().transform((value) => value || null);
const money = z.coerce.number().int("정수로 입력해 주세요.").min(0, "0 이상이어야 합니다.");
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
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "올바른 ID가 아닙니다.");

export const variantSchema = z.object({ id: z.string().optional(), colorName: z.string().trim().min(1, "색상명은 필수입니다."), colorCode: z.union([z.string().trim().regex(/^#[0-9a-f]{6}$/i, "올바른 HEX 색상값이 아닙니다."), z.literal(""), z.null(), z.undefined()]).transform((value) => value || null), sku: optionalText, openingStock: money, lowStockThreshold: money.default(5), isActive: z.boolean().default(true) });
export const productSchema = z.object({ productCode: optionalText, name: z.string().trim().min(1, "제품명은 필수입니다."), specification: z.string().trim(), brand: z.string().trim().min(1, "브랜드는 필수입니다."), headOfficeCost: money, purchaseCost: money, defaultSalePrice: money, isActive: z.boolean().default(true), variants: z.array(variantSchema).min(1, "색상 옵션이 하나 이상 필요합니다.") }).superRefine((value, ctx) => {
  const colors = value.variants.map((v) => v.colorName.trim().toLocaleLowerCase("ko-KR"));
  if (new Set(colors).size !== colors.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "같은 색상명을 중복 등록할 수 없습니다." });
  const skus = value.variants.map((v) => v.sku).filter(Boolean);
  if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "SKU를 중복 등록할 수 없습니다." });
});

export const transactionSchema = z.object({ date: transactionDate, inputType: z.enum(["PRODUCT", "MANUAL"]), productId: objectId.nullable(), productVariantId: objectId.nullable(), name: z.string().trim().min(1), specification: z.string().trim(), brand: z.string().trim(), colorName: z.string().trim().min(1), quantity: z.coerce.number().int().min(1), unitAmount: money, partyName: optionalText, frontPrintContent: optionalText, backPrintContent: optionalText, note: optionalText }).superRefine((value, ctx) => {
  if (value.inputType === "PRODUCT" && (!value.productId || !value.productVariantId)) ctx.addIssue({ code: "custom", path: ["productId"], message: "제품과 색상을 선택해 주세요." });
  if (value.inputType === "MANUAL" && (value.productId || value.productVariantId)) ctx.addIssue({ code: "custom", path: ["productId"], message: "직접 입력 거래에는 제품 ID를 사용할 수 없습니다." });
});

export const loginSchema = z.object({ loginId: z.string().trim().min(1), password: z.string().min(1) });
