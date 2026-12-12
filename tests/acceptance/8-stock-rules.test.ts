// 이슈 #8 인수 테스트: 재고 음수 검사와 트랜잭션. 기준: docs/specs/8.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyStockChange, calculateProductStock, calculateVariantStock, findNegativeStock, stockChangeError, stockDeltas, type StockChange, type StockTransaction } from "@/lib/inventory/rules";
import { rejectedHref } from "@/lib/utils/feed";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const tx = (variant: string | null, quantity: number, extra: Partial<StockTransaction> = {}): StockTransaction => ({ inputType: variant ? "PRODUCT" : "MANUAL", productId: variant ? "p1" : null, productVariantId: variant, quantity, status: "ACTIVE", ...extra });
const total = (stocks: Record<string, number>) => calculateProductStock(Object.values(stocks));

describe("#8 재고 시나리오 — REQ-06", () => {
  it("1·2. 초기 10 → 매입 5 → 매출 4 → 6 → 2 → 취소, 다른 색상은 그대로", () => {
    let stocks: Record<string, number> = { black: 10, white: 7 };
    const steps: [StockChange, number][] = [
      [{ kind: "purchase", before: null, after: tx("black", 5) }, 15],
      [{ kind: "sale", before: null, after: tx("black", 4) }, 11],
      [{ kind: "sale", before: tx("black", 4), after: tx("black", 6) }, 9],
      [{ kind: "sale", before: tx("black", 6), after: tx("black", 2) }, 13],
      [{ kind: "sale", before: tx("black", 2), after: null }, 15],
    ];
    for (const [change, expected] of steps) {
      expect(stockChangeError(change, stocks)).toBeNull();
      stocks = applyStockChange(stocks, change);
      expect(stocks.black).toBe(expected);
      expect(stocks.white).toBe(7);
      expect(total(stocks)).toBe(expected + 7);
    }
    // 목록 계산(calculateVariantStock)과 같은 결과
    const purchases = [tx("black", 5)]; const sales = [tx("black", 2, { status: "CANCELED" })];
    expect(calculateVariantStock(10, "black", purchases, sales)).toBe(15);
    expect(calculateVariantStock(7, "white", purchases, sales)).toBe(7);
  });

  it("3. 가용 재고를 넘는 매출 생성 거부, 수정은 자기 수량을 빼고 판단", () => {
    expect(stockChangeError({ kind: "sale", before: null, after: tx("black", 4) }, { black: 3 })).toBe("선택한 색상의 재고가 부족합니다. 현재 재고: 3개");
    expect(stockChangeError({ kind: "sale", before: null, after: tx("black", 3) }, { black: 3 })).toBeNull();
    // 재고 0, 자기 매출 5 → 5 이하로 수정 허용, 6은 거부
    expect(stockChangeError({ kind: "sale", before: tx("black", 5), after: tx("black", 5) }, { black: 0 })).toBeNull();
    expect(stockChangeError({ kind: "sale", before: tx("black", 5), after: tx("black", 3) }, { black: 0 })).toBeNull();
    expect(stockChangeError({ kind: "sale", before: tx("black", 5), after: tx("black", 6) }, { black: 0 })).toBe("선택한 색상의 재고가 부족합니다. 현재 수정 가능 재고: 5개");
    // 다른 색상으로 옮기면 새 색상만 본다(이전 색상은 늘어남)
    expect(stockChangeError({ kind: "sale", before: tx("black", 5), after: tx("white", 2) }, { black: 0, white: 1 })).toBe("선택한 색상의 재고가 부족합니다. 현재 수정 가능 재고: 1개");
    expect(stockDeltas({ kind: "sale", before: tx("black", 5), after: tx("white", 2) })).toEqual(new Map([["black", 5], ["white", -2]]));
  });

  it("4. 재고 3인 색상의 매입을 1로·다른 색상으로·직접 입력으로 바꾸기 거부", () => {
    const purchase = tx("black", 5); const stocks = { black: 3, white: 0 }; // 초기 0 + 매입 5 − 매출 2
    expect(calculateVariantStock(0, "black", [purchase], [tx("black", 2)])).toBe(3);
    expect(stockChangeError({ kind: "purchase", before: purchase, after: tx("black", 1) }, stocks)).toBe("매입 수량을 줄이면 이 색상의 재고가 -1개가 되어 저장할 수 없습니다. 현재 재고: 3개");
    const moved = "이 매입을 다른 색상이나 직접 입력으로 바꾸면 이전 색상의 재고가 -2개가 되어 저장할 수 없습니다. 현재 재고: 3개";
    expect(stockChangeError({ kind: "purchase", before: purchase, after: tx("white", 5) }, stocks)).toBe(moved);
    expect(stockChangeError({ kind: "purchase", before: purchase, after: tx(null, 5) }, stocks)).toBe(moved);
    expect(findNegativeStock({ kind: "purchase", before: purchase, after: tx("white", 5) }, stocks)).toEqual({ variantId: "black", stock: 3, next: -2 });
    // 음수가 안 되는 감소는 허용
    expect(stockChangeError({ kind: "purchase", before: purchase, after: tx("black", 2) }, stocks)).toBeNull();
  });

  it("5. 재고를 음수로 만드는 매입 취소 거부", () => {
    expect(stockChangeError({ kind: "purchase", before: tx("black", 5), after: null }, { black: 3 })).toBe("매입 취소 시 재고가 음수가 되어 취소할 수 없습니다.");
    expect(stockChangeError({ kind: "purchase", before: tx("black", 5), after: null }, { black: 5 })).toBeNull();
  });

  it("6. 직접 입력·취소는 빠지고, 유형 없는 과거 연결 거래는 등록 제품으로 센다", () => {
    expect(stockDeltas({ kind: "sale", before: null, after: tx(null, 9) }).size).toBe(0);
    expect(stockDeltas({ kind: "purchase", before: tx("black", 3, { status: "CANCELED" }), after: null }).size).toBe(0);
    expect(stockDeltas({ kind: "purchase", before: null, after: tx("black", 3, { inputType: "MANUAL" }) }).size).toBe(0);
    const legacy = tx("black", 3, { inputType: undefined });
    expect(stockDeltas({ kind: "purchase", before: null, after: legacy })).toEqual(new Map([["black", 3]]));
    expect(calculateVariantStock(1, "black", [tx("black", 3, { inputType: null })], [])).toBe(4);
    expect(calculateVariantStock(1, "black", [tx("black", 3, { inputType: null, productId: null })], [])).toBe(1);
  });
});

describe("#8 저장 흐름 — REQ-06, REQ-05", () => {
  it("7. 저장·취소가 트랜잭션 안에서 확인하고 쓴다", () => {
    const dal = read("lib/dal/transactions.ts");
    expect(dal).toMatch(/withTransaction/);
    expect(dal).toMatch(/stockChangeError/);
    for (const name of ["saveTransaction", "cancelTransaction"]) {
      const body = dal.slice(dal.indexOf(`export async function ${name}`));
      const fn = body.slice(0, body.indexOf("\n}\n") + 2);
      expect(fn, name).toMatch(/withStockTransaction\(/);
      expect(fn, name).toMatch(/session/);
    }
    expect(read("lib/dal/catalog.ts")).toMatch(/export async function stockForVariant\(variantId: ObjectId, excludeSaleId\?: ObjectId, session\?: ClientSession\)/);
  });
  it("8. 거부 주소가 검색 조건을 남긴다", () => {
    expect(rejectedHref("/sales", "?search=%ED%83%80%EC%9B%94&canceled=1&saved=1&error=old", "취소할 수 없는 거래입니다.")).toBe(`/sales?search=${encodeURIComponent("타월")}&error=${encodeURIComponent("취소할 수 없는 거래입니다.")}`);
    expect(rejectedHref("/products", "", "x")).toBe("/products?error=x");
    expect(rejectedHref("/products", "https://evil.example/?a=1", "x")).toBe("/products?error=x");
    expect(rejectedHref("/products", "?deactivated=a&brand=b", "x")).toBe("/products?brand=b&error=x");
    expect(read("app/actions/transactions.ts")).toMatch(/rejectedHref\(/);
    expect(read("app/actions/products.ts")).toMatch(/rejectedHref\(/);
    expect(read("components/common/FeedRows.tsx")).toMatch(/formData\.set\("from", window\.location\.search\)/);
    expect(read("components/products/ProductRows.tsx")).toMatch(/formData\.set\("from", window\.location\.search\)/);
  });
});
