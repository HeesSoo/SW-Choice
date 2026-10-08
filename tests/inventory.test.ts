import { describe, expect, it } from "vitest";
import { calculateProductStock, calculateTotal, calculateVariantStock, canCancelPurchase, canSell, type StockTransaction } from "../lib/inventory/rules";
const tx = (variant: string, quantity: number, extra: Partial<StockTransaction> = {}): StockTransaction => ({ inputType: "PRODUCT", productId: "p1", productVariantId: variant, quantity, status: "ACTIVE", ...extra });
describe("재고 계산", () => {
  it("초기 재고와 매입·매출을 색상별로 계산한다", () => expect(calculateVariantStock(10, "black", [tx("black", 5)], [tx("black", 3)])).toBe(12));
  it("다른 색상의 재고를 섞지 않는다", () => expect(calculateVariantStock(10, "black", [tx("white", 50)], [tx("white", 10)])).toBe(10));
  it("직접 입력과 취소 거래를 제외하고 취소 매출은 복구한다", () => { const purchases = [tx("black", 5, { inputType: "MANUAL" }), tx("black", 5, { status: "CANCELED" })]; const sales = [tx("black", 4, { status: "CANCELED" })]; expect(calculateVariantStock(10, "black", purchases, sales)).toBe(10); });
  it("제품 전체 재고를 합산한다", () => expect(calculateProductStock([10, 8, 7])).toBe(25));
  it("현재 재고를 넘는 매출을 차단하고 수정 시 기존 거래 제외 재고를 사용한다", () => { expect(canSell(3, 4)).toBe(false); expect(canSell(6, 6)).toBe(true); });
  it("음수 재고를 만드는 매입 취소를 차단한다", () => expect(canCancelPurchase(2, 3)).toBe(false));
});
describe("금액 규칙", () => { it("합계를 서버 규칙으로 계산한다", () => expect(calculateTotal(3, 1500)).toBe(4500)); it("잘못된 수량과 금액을 차단한다", () => { expect(() => calculateTotal(0, 100)).toThrow(); expect(() => calculateTotal(1, -1)).toThrow(); expect(() => calculateTotal(1.5, 10)).toThrow(); }); });
