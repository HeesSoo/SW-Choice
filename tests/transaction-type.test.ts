import { describe, expect, it } from "vitest";
import { transactionInputType } from "../lib/inventory/transaction-type";
describe("기존 거래 유형 호환", () => {
  it("유형이 누락된 연결 거래는 등록 제품으로 취급한다", () => {
    expect(transactionInputType({ productId: "product", productVariantId: "variant" })).toBe("PRODUCT");
  });
  it("명시된 직접 입력 유형은 덮어쓰지 않는다", () => {
    expect(transactionInputType({ inputType: "MANUAL", productId: "product", productVariantId: "variant" })).toBe("MANUAL");
  });
  it("제품 연결이 없는 과거 거래는 직접 입력으로 취급한다", () => {
    expect(transactionInputType({ productId: null, productVariantId: null })).toBe("MANUAL");
  });
});
