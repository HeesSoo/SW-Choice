// 이슈 #30 인수 테스트: S-05 제품 목록. 기준: docs/specs/30.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/products" }));
vi.mock("@/app/actions/products", () => ({ deactivateProductAction: vi.fn() }));

import { ProductFilters } from "@/components/products/ProductFilters";
import { DEACTIVATE_MESSAGE, ProductRows, deactivatedHref } from "@/components/products/ProductRows";
import { ProductsError, ProductsHead, ProductsNotice, ProductsSkeleton, productsEmpty } from "@/components/products/ProductsState";
import { withObjectParticle } from "@/lib/utils/format";
import type { ProductDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const towel: ProductDTO = { id: "p1", productCode: null, name: "데일리 타월", specification: "40×80cm", brand: "SW Choice", headOfficeCost: 2500, purchaseCost: 3000, defaultSalePrice: 5000, isActive: true, totalStock: 16,
  variants: [1, 2, 3].map(n => ({ id: `v${n}`, productId: "p1", colorName: `c${n}`, colorCode: null, sku: null, openingStock: 0, lowStockThreshold: 5, isActive: true, stock: 0 })) };
const hanky: ProductDTO = { ...towel, id: "p2", name: "행사 손수건", specification: "30×30cm", brand: "바른섬유", isActive: false, totalStock: 12, headOfficeCost: 500, purchaseCost: 800, defaultSalePrice: 1500, variants: towel.variants.slice(0, 1) };

describe("1 머리·검색 카드 24:640", () => {
  it("머리", () => {
    const html = renderToStaticMarkup(<ProductsHead />);
    expect(html).toContain("<h1>제품</h1><p class=\"desc\">제품 정보와 색상을 관리합니다. 거래에 쓰인 제품은 지우지 않고 비활성화합니다.</p>");
    expect(html).toMatch(/<a class="btn btn-primary" href="\/products\/new"><svg class="ic"[^>]*>.*<\/svg>제품 등록<\/a>/);
  });
  it("검색 카드", () => {
    const html = renderToStaticMarkup(<ProductFilters query={{ search: "타월", active: "false", sort: "stock" }} brands={["SW Choice"]} />);
    expect(html).toMatch(/^<form class="card search-card" aria-label="검색과 필터"><div class="grid g5">/);
    for (const label of ["제품 이름", "브랜드", "상태", "정렬"]) expect(html).toContain(`>${label}</label>`);
    expect(html).toMatch(/name="search"[^>]*value="타월"/);
    for (const name of ["brand", "active", "sort"]) expect(html).toContain(`name="${name}"`);
    expect(html).toContain("재고 많은 순");
    expect(html).toMatch(/type="submit"[^>]*>검색<\/button><\/div><\/form>$/);
  });
});

describe("2·3 표와 카드 (REQ-04, REQ-12)", () => {
  const html = renderToStaticMarkup(<ProductRows items={[towel, hanky]} />);
  it("PC 표", () => {
    expect(html).toContain('<div class="table-wrap pc-only"><table><thead><tr><th scope="col">제품 · 규격</th><th scope="col">브랜드</th><th scope="col">색상 수</th><th scope="col">전체 재고</th><th scope="col">본사 원가</th><th scope="col">내 원가</th><th scope="col">판매가</th><th scope="col">상태</th><th scope="col">관리</th></tr></thead>');
    expect(html).toContain('<td class="text"><b>데일리 타월</b><small>40×80cm</small></td><td class="text">SW Choice</td><td class="num">3개</td><td class="num">16개</td><td class="num">2,500원</td><td class="num">3,000원</td><td class="num">5,000원</td><td class="center"><span class="badge b-success">활성</span></td>');
    expect(html).toContain('<tr class="off"><td class="text"><b>행사 손수건</b>');
    expect(html).toContain('<span class="badge b-neutral">비활성</span>');
    expect(html).toContain('href="/products/p1/edit">수정</a>');
  });
  it("비활성 제품에는 비활성화 버튼 없음", () => {
    expect((html.match(/>비활성화<\/button>/g) ?? []).length).toBe(2);
  });
  it("모바일 카드", () => {
    expect(html).toContain('<ul class="cards"><li class="mcard"><div class="mcard-top"><b>데일리 타월</b><span class="badge b-success">활성</span></div><small class="note">SW Choice · 40×80cm · 색상 3개</small><dl><dt>전체 재고</dt><dd>16개</dd><dt>본사 원가</dt><dd>2,500원</dd><dt>내 원가</dt><dd>3,000원</dd><dt>판매가</dt><dd>5,000원</dd></dl><div class="row-actions">');
    expect(html).toContain('<li class="mcard off">');
  });
});

describe("4 비활성화 확인 24:1675 (REQ-12, #15)", () => {
  const html = renderToStaticMarkup(<ProductRows items={[towel]} />);
  it("Danger 버튼, 누르기 전 대화상자 없음", () => {
    expect(html).toMatch(/<input type="hidden" name="id" value="p1"\/><button type="button" class="btn btn-danger btn-m">비활성화<\/button>/);
    expect(html).not.toContain('role="dialog"');
  });
  it("문구·을/를", () => {
    expect(withObjectParticle("데일리 타월")).toBe("데일리 타월을");
    expect(withObjectParticle("머그컵")).toBe("머그컵을");
    expect(withObjectParticle("행사 손수건")).toBe("행사 손수건을");
    expect(withObjectParticle("에코 가방 S")).toBe("에코 가방 S을(를)");
    expect(withObjectParticle("타올 세트 미니")).toBe("타올 세트 미니를");
    expect(DEACTIVATE_MESSAGE).toBe("기존 거래와 재고 기록은 그대로 남고, 새 매입·매출에서 이 제품을 고를 수 없게 됩니다.");
    const src = read("components/products/ProductRows.tsx");
    expect(src).toMatch(/title=\{`\$\{withObjectParticle\(product\.name\)\} 비활성화할까요\?`\}/);
    expect(src).toContain("deactivateProductAction(formData)");
    expect(src).toContain("<ConfirmSubmit");
  });
  it("돌아갈 주소", () => {
    expect(deactivatedHref("/products", "?search=%ED%83%80&saved=1", "데일리 타월")).toBe("/products?search=%ED%83%80&deactivated=%EB%8D%B0%EC%9D%BC%EB%A6%AC+%ED%83%80%EC%9B%94");
    expect(deactivatedHref("/products", "", "a")).toBe("/products?deactivated=a");
  });
  it("확인하면 폼을 보낸다", () => {
    expect(read("components/common/ConfirmSubmit.tsx")).toContain("requestSubmit()");
  });
});

describe("5 상태 화면 (REQ-09)", () => {
  it("완료 안내", () => {
    expect(renderToStaticMarkup(<ProductsNotice query={{ deactivated: "데일리 타월" }} />)).toBe('<div class="alert a-success" role="status"><strong>데일리 타월을 비활성화했어요</strong><span>기존 거래와 재고 기록은 그대로 있어요. 목록을 처음부터 다시 불러왔습니다.</span></div>');
    expect(renderToStaticMarkup(<ProductsNotice query={{ saved: "1" }} />)).toContain("<strong>제품을 저장했어요</strong><span>목록을 처음부터 다시 불러왔습니다.</span>");
    expect(renderToStaticMarkup(<ProductsNotice query={{}} />)).toBe("");
  });
  it("빈 화면", () => {
    const none = productsEmpty({ sort: "name" });
    expect(none.title).toBe("아직 등록한 제품이 없어요");
    expect(none.description).toBe("제품을 등록하면 색상별 재고와 매입·매출을 기록할 수 있어요.");
    expect(renderToStaticMarkup(<>{none.action}</>)).toContain('href="/products/new"');
    const filtered = productsEmpty({ active: "false" });
    expect(filtered.title).toBe("조건에 맞는 제품이 없어요");
    expect(renderToStaticMarkup(<>{filtered.action}</>)).toBe('<a class="btn btn-secondary" href="/products">조건 초기화</a>');
    expect(read("app/(dashboard)/products/page.tsx")).toMatch(/empty=\{productsEmpty\(query\)\}/);
  });
  it("로딩·오류", () => {
    const loading = renderToStaticMarkup(<ProductsSkeleton />);
    expect((loading.match(/<td><span class="sk"><\/span><\/td>/g) ?? []).length).toBe(45);
    expect(read("app/(dashboard)/products/loading.tsx")).toContain("ProductsSkeleton");
    const error = renderToStaticMarkup(<ProductsError retry={<button type="button">다시 시도</button>} />);
    expect(error).toMatch(/role="alert"><strong>제품 목록을 불러오지 못했어요<\/strong>/);
    expect(read("app/(dashboard)/products/error.tsx")).toContain("reset()");
  });
  it("페이지는 기존 서버 동작 그대로", () => {
    expect(read("components/common/FeedRows.tsx")).not.toContain("ProductRows");
    expect(read("components/common/InfiniteFeed.tsx")).toContain('from "@/components/products/ProductRows"');
  });
});
