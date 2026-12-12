// 이슈 #59: '조건 초기화'처럼 같은 화면에서 조회 조건만 바뀌면 검색 카드가 새로 그려져야 한다.
// 달력·콤보박스·입력칸은 처음 값만 쓰므로, 조건이 다르면 form key가 달라야 한다. — REQ-09, S-05·S-06·S-07·S-09
import { describe, expect, it } from "vitest";
import type { ReactElement } from "react";
import { TransactionFilters } from "@/components/transactions/TransactionFilters";
import { ProductFilters } from "@/components/products/ProductFilters";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";

const keyOf = (element: unknown) => (element as ReactElement).key;

describe("검색 카드는 조회 조건마다 다시 그려진다 (#59)", () => {
  it("매입·매출: 조건이 다르면 key가 다르고, 같으면 같다", () => {
    const filtered = { start: "2026-12-01", end: "2026-12-12", status: "CANCELED", search: "린넨" };
    const reset = { start: "", end: "" };
    for (const kind of ["sale", "purchase"] as const) {
      const a = keyOf(TransactionFilters({ kind, query: filtered, brands: [] }));
      const b = keyOf(TransactionFilters({ kind, query: reset, brands: [] }));
      expect(a).toBeTruthy();
      expect(a).not.toBe(b);
      expect(keyOf(TransactionFilters({ kind, query: { ...filtered }, brands: [] }))).toBe(a);
    }
  });
  it("제품·재고: 조건이 다르면 key가 다르다", () => {
    expect(keyOf(ProductFilters({ query: { search: "티", active: "false" }, brands: [] }))).not.toBe(keyOf(ProductFilters({ query: {}, brands: [] })));
    expect(keyOf(InventoryFilters({ query: { stock: "low" }, brands: [] }))).not.toBe(keyOf(InventoryFilters({ query: {}, brands: [] })));
  });
});
