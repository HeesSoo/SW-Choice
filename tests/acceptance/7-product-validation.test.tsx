// 이슈 #7 인수 테스트: 제품 저장·비활성화 검증 보강. 기준: docs/specs/7.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/products" }));

import { ProductsNotice } from "@/components/products/ProductsState";
import { serializeProductForm, toFormValues } from "@/lib/products/form";
import { statusFromAction as transactionStatus } from "@/lib/transactions/form";
import { fieldErrorsOf, invalidState } from "@/lib/validation/errors";
import { productSchema, transactionSchema } from "@/lib/validation/schemas";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const variant = { colorName: "아이보리", colorCode: null, sku: null, openingStock: 3, lowStockThreshold: 2, isActive: true };
const product = { productCode: null, name: "데일리 타월", specification: "40×80cm", brand: "SW Choice", headOfficeCost: 2500, purchaseCost: 3000, defaultSalePrice: 5000, isActive: true, variants: [variant] };
const transaction = { date: "2026-12-12", inputType: "MANUAL", productId: null, productVariantId: null, name: "에코백", specification: "", brand: "", colorName: "블랙", quantity: 2, unitAmount: 1000, partyName: null, frontPrintContent: null, backPrintContent: null, note: null };
const ENGLISH = /Invalid|expected|received|Too (small|big)|Required|Unrecognized/i;

function fail(schema: typeof productSchema | typeof transactionSchema, input: unknown) {
  const result = schema.safeParse(input);
  expect(result.success).toBe(false);
  if (result.success) throw new Error("검증이 통과됨");
  return result.error;
}

describe("#7 제품 스키마 기본값 — REQ-04", () => {
  it("1. 규격·부족 기준·초기 재고 null → 빈 규격·5·0", () => {
    const parsed = productSchema.parse({ ...product, specification: null, variants: [{ ...variant, openingStock: null, lowStockThreshold: null }] });
    expect(parsed.specification).toBe("");
    expect(parsed.variants[0].lowStockThreshold).toBe(5);
    expect(parsed.variants[0].openingStock).toBe(0);
    const missing = productSchema.parse({ ...product, specification: undefined, variants: [{ colorName: "블랙" }] });
    expect(missing.specification).toBe("");
    expect(missing.variants[0]).toMatchObject({ openingStock: 0, lowStockThreshold: 5, isActive: true, colorCode: null, sku: null });
  });
  it("2. 부족 기준 빈 문자열 → 5, 명시한 0 → 0, 초기 재고 빈 문자열 → 0", () => {
    expect(productSchema.parse({ ...product, variants: [{ ...variant, lowStockThreshold: "" }] }).variants[0].lowStockThreshold).toBe(5);
    expect(productSchema.parse({ ...product, variants: [{ ...variant, lowStockThreshold: "  " }] }).variants[0].lowStockThreshold).toBe(5);
    expect(productSchema.parse({ ...product, variants: [{ ...variant, lowStockThreshold: 0 }] }).variants[0].lowStockThreshold).toBe(0);
    expect(productSchema.parse({ ...product, variants: [{ ...variant, lowStockThreshold: "0" }] }).variants[0].lowStockThreshold).toBe(0);
    expect(productSchema.parse({ ...product, variants: [{ ...variant, openingStock: "" }] }).variants[0].openingStock).toBe(0);
    expect(productSchema.parse({ ...product, variants: [{ ...variant, openingStock: 0 }] }).variants[0].openingStock).toBe(0);
  });
  it("3. 색상 행이 없으면 한국어 오류, 폼은 '기본' 한 행으로 보낸다", () => {
    for (const variants of [[], undefined]) {
      const error = fail(productSchema, { ...product, variants });
      expect(fieldErrorsOf(error).variants).toBe("색상 옵션이 하나 이상 필요합니다.");
    }
    const payload = serializeProductForm({ ...toFormValues(), name: "a", brand: "b", variants: [] });
    expect(payload.variants).toHaveLength(1);
    expect(payload.variants[0].colorName).toBe("기본");
  });
});

describe("#7 한국어 오류와 fieldErrors — REQ-10", () => {
  it("4. 거래 수량 0·문자·소수, 빈 품목명·색상 → 한국어 + quantity·name·colorName 경로", () => {
    for (const quantity of [0, "a", 1.5, "1.5", -1]) {
      expect(fieldErrorsOf(fail(transactionSchema, { ...transaction, quantity })).quantity).toBe("수량은 1 이상의 정수로 입력해 주세요.");
    }
    const errors = fieldErrorsOf(fail(transactionSchema, { ...transaction, name: " ", colorName: "" }));
    expect(errors.name).toBe("제품명을 입력해 주세요.");
    expect(errors.colorName).toBe("색상을 입력해 주세요.");
    const missing = fieldErrorsOf(fail(transactionSchema, { ...transaction, name: undefined, colorName: null, quantity: undefined }));
    expect(missing).toMatchObject({ name: "제품명을 입력해 주세요.", colorName: "색상을 입력해 주세요.", quantity: "수량은 1 이상의 정수로 입력해 주세요." });
  });
  it("거래 규격·브랜드 null → 빈 문자열", () => {
    const parsed = transactionSchema.parse({ ...transaction, specification: null, brand: undefined });
    expect(parsed.specification).toBe("");
    expect(parsed.brand).toBe("");
  });
  it("5. Black과 ' black ' 중복 → fieldErrors.variants", () => {
    const error = fail(productSchema, { ...product, variants: [{ ...variant, colorName: "Black" }, { ...variant, colorName: " black " }] });
    expect(fieldErrorsOf(error).variants).toBe("같은 색상명을 중복 등록할 수 없습니다.");
  });
  it("6. 검증 실패 결과에 요약 error와 fieldErrors가 함께 있다", () => {
    const state = invalidState(fail(productSchema, { ...product, name: "", brand: "", variants: [{ ...variant, colorName: "" }] }));
    expect(state.error).toBe("제품명은 필수입니다.");
    expect(state.fieldErrors).toEqual({ name: "제품명은 필수입니다.", brand: "브랜드는 필수입니다.", "variants.0.colorName": "색상명은 필수입니다." });
    expect(invalidState(fail(productSchema, null)).fieldErrors).toHaveProperty("_form");
    for (const file of ["app/actions/products.ts", "app/actions/transactions.ts"]) expect(read(file)).toMatch(/invalidState\(parsed\.error\)/);
    // 로그인 Action(auth.ts)은 #27 인수 테스트가 그대로 두게 하므로, 저장 Action 결과 타입은 lib/validation/errors.ts에 둔다.
    expect(read("lib/validation/errors.ts")).toMatch(/FormActionState = \{ error\?: string; success\?: string; fieldErrors\?: FieldErrorMap \}/);
    for (const file of ["app/actions/products.ts", "app/actions/transactions.ts"]) expect(read(file)).toMatch(/FormActionState/);
  });
  it("매입·매출 폼이 서버 fieldErrors를 칸 오류로 받는다(error만 있으면 기존대로 failed)", () => {
    expect(transactionStatus({ error: "수량은 1 이상의 정수로 입력해 주세요.", fieldErrors: { quantity: "수량은 1 이상의 정수로 입력해 주세요." } }))
      .toEqual({ kind: "invalid", fieldErrors: { quantity: "수량은 1 이상의 정수로 입력해 주세요." }, overStock: false });
    expect(transactionStatus({ error: "DB 오류" })).toEqual({ kind: "failed", message: "DB 오류" });
  });
  it("7. 타입이 틀린 값도 영문 기본 메시지가 없다", () => {
    const productInputs: unknown[] = [null, "x", {}, { ...product, productCode: 3, name: 1, brand: null, specification: 5, headOfficeCost: "abc", purchaseCost: 1.5, defaultSalePrice: -1, isActive: "yes", variants: "x" },
      { ...product, variants: [{ id: 7, colorName: null, colorCode: 5, sku: 3, openingStock: "a", lowStockThreshold: -1, isActive: 1 }] }, { ...product, variants: [{ ...variant, colorCode: "red", sku: "x".repeat(201) }] }];
    const transactionInputs: unknown[] = [null, {}, { ...transaction, date: "2026-13-01", inputType: "X", productId: 5, productVariantId: "bad", name: null, specification: 3, brand: 4, colorName: "", quantity: "a", unitAmount: "x", partyName: 5, frontPrintContent: "a".repeat(201), backPrintContent: [], note: {} },
      { ...transaction, inputType: "PRODUCT" }, { ...transaction, productId: "a".repeat(24), productVariantId: "b".repeat(24) }];
    for (const input of productInputs) for (const issue of fail(productSchema, input).issues) expect(issue.message, JSON.stringify(issue.path)).not.toMatch(ENGLISH);
    for (const input of transactionInputs) for (const issue of fail(transactionSchema, input).issues) expect(issue.message, JSON.stringify(issue.path)).not.toMatch(ENGLISH);
    for (const issue of fail(transactionSchema, { ...transaction, unitAmount: -1 }).issues) expect(issue.message).toMatch(/[가-힣]/);
  });
});

describe("#7 비활성화와 기존 데이터 — REQ-04", () => {
  it("8. 비활성화는 트랜잭션 안에서 제품·색상을 함께 바꾸고, 실패하면 목록으로 돌아가 오류를 보여 준다", () => {
    const dal = read("lib/dal/catalog.ts");
    const body = dal.slice(dal.indexOf("export async function deactivateProduct"));
    const fn = body.slice(0, body.indexOf("\n}\n") + 2);
    expect(fn).toMatch(/withTransaction/);
    expect(fn).toMatch(/collection\("products"\)\.updateOne\([\s\S]*session/);
    expect(fn).toMatch(/collection\("productVariants"\)\.updateMany\([\s\S]*session/);
    expect(fn).not.toMatch(/Promise\.all/);
    expect(fn).toMatch(/제품을 찾을 수 없습니다\./);
    const action = read("app/actions/products.ts");
    // #8부터 거부 주소는 rejectedHref("/products", 검색 조건, 메시지) → /products?…&error=
    expect(action).toMatch(/redirect\(rejectedHref\("\/products", /);
    const html = renderToStaticMarkup(<ProductsNotice query={{ error: "제품을 찾을 수 없습니다." }} />);
    expect(html).toContain("제품을 비활성화하지 못했어요");
    expect(html).toContain("제품을 찾을 수 없습니다. 목록은 바뀌지 않았습니다.");
    expect(html).toMatch(/role="alert"|alert/);
  });
  it("9. 수정 폼 값이 기존 색상 코드·SKU를 보존한다", () => {
    const values = toFormValues({ ...product, productCode: null, variants: [{ id: "v1", colorName: "블랙", colorCode: "#111111", sku: "SKU-1", openingStock: 1, lowStockThreshold: 5, isActive: true }] });
    expect(values.variants[0]).toMatchObject({ colorCode: "#111111", sku: "SKU-1" });
    const payload = serializeProductForm(values);
    expect(payload.variants[0]).toMatchObject({ colorCode: "#111111", sku: "SKU-1" });
    expect(productSchema.parse(JSON.parse(JSON.stringify(payload))).variants[0]).toMatchObject({ colorCode: "#111111", sku: "SKU-1" });
    expect(toFormValues({ ...product, productCode: null, variants: [{ id: "v2", colorName: "흰색", openingStock: 1, lowStockThreshold: 5, isActive: true }] }).variants[0]).toMatchObject({ colorCode: null, sku: null });
  });
});
