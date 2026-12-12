// 이슈 #29 인수 테스트: S-04 재고. 기준: docs/specs/29.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { InventoryCards, InventoryTable } from "@/components/inventory/InventoryRows";
import { InventoryError, InventoryHead, InventorySkeleton, StockFilterNotice, inventoryEmpty } from "@/components/inventory/InventoryState";
import { stockStatus, worstStockStatus } from "@/lib/inventory/stock-status";
import type { ProductDTO, VariantDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const css = read("app/globals.css");
const v = (id: string, colorName: string, stock: number, extra: Partial<VariantDTO> = {}): VariantDTO => ({ id, productId: "p", colorName, colorCode: null, sku: null, openingStock: 0, lowStockThreshold: 5, isActive: true, stock, ...extra });
const towel: ProductDTO = { id: "p1", productCode: null, name: "데일리 타월", specification: "40×80cm", brand: "SW Choice", headOfficeCost: 0, purchaseCost: 0, defaultSalePrice: 0, isActive: true, totalStock: 16,
  variants: [v("v1", "아이보리", 12, { colorCode: "#F3EBDD" }), v("v2", "네이비", 4), v("v3", "그레이", 0)] };
const mug: ProductDTO = { ...towel, id: "p2", name: "머그컵", brand: "하루공방", specification: "350ml", isActive: false, totalStock: 9, variants: [v("v4", "기본", 9, { isActive: false })] };

describe("1 재고 상태 분류 (REQ-11, #14)", () => {
  it("0 품절 · 기준 이하 부족 · 그 외 정상", () => {
    expect(stockStatus(0, 5)).toMatchObject({ key: "out", tone: "danger", label: "품절" });
    expect(stockStatus(5, 5)).toMatchObject({ key: "low", tone: "warning", label: "부족" });
    expect(stockStatus(1, 5).label).toBe("부족");
    expect(stockStatus(6, 5)).toMatchObject({ key: "ok", tone: "success", label: "정상" });
    expect(stockStatus(undefined, 5).label).toBe("품절");
  });
  it("가장 나쁜 상태", () => {
    expect(worstStockStatus(towel.variants).label).toBe("품절");
    expect(worstStockStatus([v("a", "a", 3), v("b", "b", 9)]).label).toBe("부족");
    expect(worstStockStatus([v("a", "a", 9)]).label).toBe("정상");
  });
});

describe("2 머리·검색 카드 23:303", () => {
  it("머리", () => {
    expect(renderToStaticMarkup(<InventoryHead />)).toContain("<h1>재고</h1><p class=\"desc\">제품별로 묶어 색상마다 재고를 보여 줍니다. 0개는 품절, 부족 기준 이하는 부족입니다.</p>");
  });
  const html = renderToStaticMarkup(<InventoryFilters query={{ search: "타월", stock: "low", active: "true" }} brands={["SW Choice"]} />);
  it("라벨과 기존 이름", () => {
    expect(html).toMatch(/^<form class="card search-card" aria-label="검색과 필터"><div class="grid g5">/);
    for (const label of ["검색어", "브랜드", "제품 상태", "정렬"]) expect(html).toContain(`>${label}</label>`);
    expect(html).toContain("<legend class=\"label\">재고 조건</legend>");
    expect(html).toMatch(/<input[^>]*name="search"[^>]*value="타월"/);
    for (const name of ["brand", "active", "sort"]) expect(html).toContain(`name="${name}"`);
    expect(html).toContain("활성 제품");
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*class="btn btn-primary"[^>]*>검색<\/button>/);
  });
  it("세그먼트 라디오", () => {
    expect((html.match(/type="radio" [^>]*name="stock"/g) ?? []).length).toBe(3);
    expect(html).toMatch(/name="stock" checked="" value="low"/);
    expect(html).toContain("<span>부족만</span>");
    expect(html).toContain("<span class=\"badge b-warning\">부족</span> 부족 기준 이하 <span class=\"badge b-danger\">품절</span> 0개");
  });
});

describe("3 PC 그룹 표 (REQ-11, REQ-12, #14)", () => {
  const html = renderToStaticMarkup(<InventoryTable items={[towel, mug]} />);
  it("머리글·그룹", () => {
    expect(html).toContain('<div class="table-wrap pc-only"><table><thead><tr><th scope="col">제품</th><th scope="col">브랜드</th><th scope="col">규격</th><th scope="col">색상</th><th scope="col">색상 재고</th><th scope="col">제품 재고</th><th scope="col">상태</th></tr></thead>');
    expect((html.match(/<tr/g) ?? []).length).toBe(5);
    expect((html.match(/<b>데일리 타월<\/b>/g) ?? []).length).toBe(1);
    expect((html.match(/<b>16개<\/b>/g) ?? []).length).toBe(1);
    expect(html).toMatch(/<tr class="group-end"><td class="text"><\/td>.*그레이.*<td class="num">0개<\/td><td class="num"><\/td><td class="center"><span class="badge b-danger">품절<\/span>/);
    expect(html).toContain('<td class="num">4개</td><td class="num"></td><td class="center"><span class="badge b-warning">부족</span>');
  });
  it("색상칩 + 색상명", () => {
    expect(html).toContain('<span class="color-chip" aria-hidden="true" style="background-color:#F3EBDD"></span>아이보리');
    expect(html).toContain('style="background-color:var(--disabledBg)"></span>네이비');
  });
  it("비활성", () => {
    expect(html).toMatch(/<tr class="group-end off">/);
    expect(html).toContain("<small>비활성 제품</small>");
    expect(html).toContain("<small>비활성 색상</small>");
  });
});

describe("4 모바일 펼침 카드 (REQ-11, #14)", () => {
  const html = renderToStaticMarkup(<InventoryCards items={[towel, mug]} />);
  it("요약·펼침", () => {
    expect(html).toMatch(/^<ul class="cards"><li><details class="mcard" open=""><summary><span class="mcard-top"><b>데일리 타월<\/b><span class="badge b-danger">품절<\/span><\/span><small class="note">SW Choice · 40×80cm · 색상 3개<\/small><span class="note">제품 재고<\/span><span class="stock-total">16개<\/span><span class="note">눌러서 색상별 재고 보기<\/span><\/summary><ul class="vlist">/);
    expect((html.match(/<details/g) ?? []).length).toBe(2);
    expect((html.match(/open=""/g) ?? []).length).toBe(1);
    expect(html).toContain('<details class="mcard off">');
    expect(html).toContain("<span>4개 <span class=\"badge b-warning\">부족</span></span>");
  });
});

describe("5 상태 화면 23:513·23:597·23:785·23:871 (REQ-09)", () => {
  it("부족만·품절만 안내", () => {
    expect(renderToStaticMarkup(<StockFilterNotice stock="low" />)).toMatch(/role="status"><strong>부족한 색상만 보고 있어요<\/strong>/);
    expect(renderToStaticMarkup(<StockFilterNotice stock="out" />)).toContain("품절된 색상만 보고 있어요");
    expect(renderToStaticMarkup(<StockFilterNotice />)).toBe("");
  });
  it("빈 화면 2종", () => {
    const filtered = inventoryEmpty({ search: "실크" });
    expect(filtered.title).toBe("조건에 맞는 재고가 없어요");
    expect(filtered.description).toContain('"실크"와 맞는 제품·색상이 없습니다.');
    expect(renderToStaticMarkup(<>{filtered.action}</>)).toBe('<a class="btn btn-secondary" href="/inventory">조건 초기화</a>');
    const none = inventoryEmpty({ sort: "name" });
    expect(none.title).toBe("아직 등록된 재고가 없어요");
    expect(renderToStaticMarkup(<>{none.action}</>)).toContain('href="/products/new">제품 등록</a>');
    const feed = read("components/common/InfiniteFeed.tsx");
    expect(feed).toContain("action={empty.action}");
    expect(read("app/(dashboard)/inventory/page.tsx")).toMatch(/empty=\{inventoryEmpty\(query\)\}/);
  });
  it("로딩", () => {
    const html = renderToStaticMarkup(<InventorySkeleton />);
    expect(html).toContain("<h1>재고</h1>");
    expect(html).toMatch(/<div class="table-wrap pc-only" aria-hidden="true">/);
    expect((html.match(/<td><span class="sk"><\/span><\/td>/g) ?? []).length).toBe(35);
    expect(html).toContain('<ul class="cards" aria-hidden="true">');
    expect(html).toMatch(/role="status">.*불러오는 중…/);
    expect(read("app/(dashboard)/inventory/loading.tsx")).toContain("InventorySkeleton");
  });
  it("오류", () => {
    const html = renderToStaticMarkup(<InventoryError retry={<button type="button">다시 시도</button>} />);
    expect(html).toMatch(/role="alert"><strong>재고 목록을 불러오지 못했어요<\/strong><span>검색 조건은 그대로 있어요. 잠시 후 다시 시도해 주세요.<\/span>/);
    const src = read("app/(dashboard)/inventory/error.tsx");
    expect(src).toContain('"use client"');
    expect(src).toContain("reset()");
  });
});

describe("6 CSS (REQ-12)", () => {
  it("세그먼트·카드·표", () => {
    expect(css).toMatch(/\.seg input:checked\+span \{[^}]*background:var\(--primary\)/);
    expect(css).toMatch(/\.seg input:focus-visible\+span \{[^}]*outline:3px solid/);
    expect(css).toMatch(/\.stock-total \{[^}]*var\(--text-metric\)/);
    expect(css).toMatch(/tr\.group-end td \{/);
    expect(css).not.toContain(".inventory-grid");
    expect(css).not.toContain(".variant-stock");
  });
});
