import { describe, expect, it } from "vitest";
import { productSchema, transactionSchema } from "../lib/validation/schemas";

const product = { productCode: "", name: "티셔츠", specification: "", brand: "브랜드", headOfficeCost: 0, purchaseCost: 0, defaultSalePrice: 0, isActive: true };
describe("서버 입력 검증", () => {
  it("중복 색상명을 정규화해 차단한다", () => expect(productSchema.safeParse({ ...product, variants: [{ colorName: "Black", colorCode: null, sku: null, openingStock: 0, lowStockThreshold: 5, isActive: true }, { colorName: " black ", colorCode: null, sku: null, openingStock: 0, lowStockThreshold: 5, isActive: true }] }).success).toBe(false));
  it("v0.21 텍스트 색상 폼의 null 색상 코드와 SKU를 허용한다", () => { const result = productSchema.safeParse({ ...product, variants: [{ colorName: "아이보리", colorCode: null, sku: null, openingStock: 0, lowStockThreshold: 5, isActive: true }] }); expect(result.success).toBe(true); });
  it("잘못된 제품·색상 ID를 차단한다", () => expect(transactionSchema.safeParse({ date: new Date(), inputType: "PRODUCT", productId: "bad", productVariantId: "bad", name: "x", specification: "", brand: "x", colorName: "x", quantity: 1, unitAmount: 1, partyName: "", note: "" }).success).toBe(false));
});
