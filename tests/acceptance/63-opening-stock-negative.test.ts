// 이슈 #63 인수 테스트: 제품 수정에서 초기 재고를 낮춰 재고가 음수가 되면 거부. 기준: docs/specs/63.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openingStockChangeError } from "@/lib/inventory/rules";

const row = (colorName: string, currentStock: number, previousOpeningStock: number, nextOpeningStock: number) => ({ colorName, currentStock, previousOpeningStock, nextOpeningStock });

describe("#63 초기 재고 변경 음수 거부 — REQ-06", () => {
  it("1. 현재 2, 초기 10 → 0이면 -8로 거부", () => {
    expect(openingStockChangeError([row("화이트", 2, 10, 0)])).toBe("화이트의 초기 재고를 0개로 바꾸면 재고가 -8개가 되어 저장할 수 없습니다. 현재 재고: 2개");
  });

  it("2. 바뀐 뒤 0이면 허용", () => {
    expect(openingStockChangeError([row("화이트", 2, 10, 8)])).toBeNull();
  });

  it("3. 초기 재고를 올리거나 그대로면 허용(이미 음수여도)", () => {
    expect(openingStockChangeError([row("화이트", -3, 0, 0)])).toBeNull();
    expect(openingStockChangeError([row("화이트", -3, 0, 1)])).toBeNull();
    expect(openingStockChangeError([row("화이트", 5, 5, 20)])).toBeNull();
    expect(openingStockChangeError([])).toBeNull();
  });

  it("4. 여러 색상 중 음수가 되는 색상만 이유로", () => {
    const message = openingStockChangeError([row("블루", 3, 3, 0), row("화이트", 2, 10, 1)]);
    expect(message).toContain("화이트");
    expect(message).toContain("-7개");
    expect(message).not.toContain("블루");
  });
});

describe("#63 saveProduct 연결 — REQ-04", () => {
  it("5. 수정일 때 트랜잭션 안에서 지금 재고를 읽어 검사", () => {
    const source = readFileSync(join(process.cwd(), "lib/dal/catalog.ts"), "utf8");
    const save = source.slice(source.indexOf("export async function saveProduct"), source.indexOf("export async function deactivateProduct"));
    expect(save).toContain("openingStockChangeError");
    expect(save).toMatch(/stockForVariant\([^)]*session/);
    expect(save.indexOf("openingStockChangeError")).toBeLessThan(save.indexOf("productVariants\").updateOne"));
  });
});
