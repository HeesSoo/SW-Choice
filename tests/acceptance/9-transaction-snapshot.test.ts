// 이슈 #9 인수 테스트: 거래 스냅숏과 연결 규칙. 기준: docs/specs/9.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { calculateTotal } from "@/lib/inventory/rules";
import { decideSnapshot, linkError, sameLink, type LinkTarget, type SnapshotInput, type SnapshotSource } from "@/lib/transactions/snapshot";

const P = "a".repeat(24), V = "b".repeat(24), P2 = "c".repeat(24), V2 = "d".repeat(24);
const existing: SnapshotSource = { inputType: "PRODUCT", productId: P, productVariantId: V, productSnapshot: { name: "옛 이름 타월", specification: "40×80", brand: "SW" }, variantSnapshot: { colorName: "아이보리", colorCode: "#eeeeee" } };
const input = (extra: Partial<SnapshotInput> = {}): SnapshotInput => ({ inputType: "PRODUCT", productId: P, productVariantId: V, name: "", specification: "", brand: "", colorName: "", ...extra });
const target = (active = true, extra: Partial<LinkTarget> = {}): LinkTarget => ({ product: { name: "새 이름 타월", specification: "50×90", brand: "SW2", isActive: active }, variant: { colorName: "크림", colorCode: null, isActive: active }, ...extra });

describe("#9 스냅숏 — REQ-05", () => {
  it("1. 같은 제품·색상 ID면 지금 이름이 달라도 기존 스냅숏", () => {
    expect(sameLink(existing, input())).toBe(true);
    expect(sameLink(existing, input({ productId: P.toUpperCase() }))).toBe(true);
    expect(decideSnapshot(existing, input(), target())).toEqual({ productSnapshot: existing.productSnapshot, variantSnapshot: existing.variantSnapshot });
    // 유형 없는 과거 연결 거래도 같은 연결로 본다
    expect(sameLink({ ...existing, inputType: undefined }, input())).toBe(true);
  });
  it("2. 제품이나 색상 ID를 바꾸면 새 연결의 지금 정보", () => {
    const fresh = { productSnapshot: { name: "새 이름 타월", specification: "50×90", brand: "SW2" }, variantSnapshot: { colorName: "크림", colorCode: null } };
    expect(sameLink(existing, input({ productVariantId: V2 }))).toBe(false);
    expect(decideSnapshot(existing, input({ productVariantId: V2 }), target())).toEqual(fresh);
    expect(decideSnapshot(existing, input({ productId: P2, productVariantId: V2 }), target())).toEqual(fresh);
    expect(decideSnapshot(null, input(), target())).toEqual(fresh);
    // 직접 입력 거래를 등록 제품으로 바꾸면 새 연결
    expect(sameLink({ ...existing, inputType: "MANUAL", productId: null, productVariantId: null }, input())).toBe(false);
    // 기존 스냅숏이 없는 과거 문서는 지금 정보
    expect(decideSnapshot({ inputType: "PRODUCT", productId: P, productVariantId: V }, input(), target())).toEqual(fresh);
  });
  it("3. 같은 비활성 연결 수정 허용, 비활성으로 새로 연결하면 한국어 오류", () => {
    expect(linkError(existing, input(), target(false))).toBeNull();
    expect(linkError(existing, input(), { product: { ...target().product!, isActive: false }, variant: target().variant })).toBeNull();
    expect(linkError(existing, input({ productVariantId: V2 }), target(false))).toBe("비활성 제품이나 색상으로는 새로 연결할 수 없습니다.");
    expect(linkError(null, input(), { product: target().product, variant: { ...target().variant!, isActive: false } })).toBe("비활성 제품이나 색상으로는 새로 연결할 수 없습니다.");
    expect(linkError(null, input(), target(true))).toBeNull();
    expect(linkError(existing, input(), { product: null, variant: null })).toBe("제품과 색상 조합이 올바르지 않습니다.");
    expect(linkError(null, input({ inputType: "MANUAL", productId: null, productVariantId: null }), { product: null, variant: null })).toBeNull();
  });
  it("4. 직접 입력은 입력값이 스냅숏", () => {
    const manual = input({ inputType: "MANUAL", productId: null, productVariantId: null, name: "에코백", specification: "M", brand: "기타", colorName: "블랙" });
    expect(decideSnapshot(existing, manual, { product: null, variant: null })).toEqual({ productSnapshot: { name: "에코백", specification: "M", brand: "기타" }, variantSnapshot: { colorName: "블랙", colorCode: null } });
  });
  it("5. 합계 = 수량 × 단가", () => {
    expect(calculateTotal(3, 2500)).toBe(7500);
    expect(() => calculateTotal(0, 100)).toThrow("수량과 금액을 확인해 주세요.");
    expect(() => calculateTotal(1.5, 100)).toThrow();
    const dal = readFileSync(join(process.cwd(), "lib/dal/transactions.ts"), "utf8");
    expect(dal).toMatch(/totalAmount = calculateTotal\(input\.quantity, input\.unitAmount\)/);
  });
  it("6. saveTransaction이 linkError·decideSnapshot을 쓴다", () => {
    const dal = readFileSync(join(process.cwd(), "lib/dal/transactions.ts"), "utf8");
    expect(dal).toMatch(/linkError\(/);
    expect(dal).toMatch(/decideSnapshot\(/);
    expect(dal).not.toMatch(/신규 거래를 등록할 수 없습니다/);
  });
});
