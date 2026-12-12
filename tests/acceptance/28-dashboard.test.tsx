// 이슈 #28 인수 테스트: S-03 대시보드. 기준: docs/specs/28.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardError, DashboardSkeleton, DashboardView, type DashboardData } from "@/components/dashboard/DashboardView";
import { formatCount, formatSeoulLongDate, formatSeoulMonthToDate, formatShortDate } from "@/lib/utils/format";
import type { TransactionDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const css = read("app/globals.css");
const now = new Date("2026-12-12T03:00:00Z");
const tx = (id: string, date: string, extra: Partial<TransactionDTO> = {}): TransactionDTO => ({
  id, date, inputType: "PRODUCT", productId: "p", productVariantId: "v", productSnapshot: { name: "데일리 타월", specification: "40×80cm", brand: "SW Choice" },
  variantSnapshot: { colorName: "아이보리", colorCode: null }, quantity: 10, unitAmount: 3000, totalAmount: 30000, partyName: null, note: null, status: "ACTIVE", ...extra,
} as TransactionDTO);
const base: DashboardData = {
  activeProducts: 24, activeVariants: 68, totalStock: 1248, lowStock: 6, outOfStock: 2, monthPurchase: 2480000, monthSale: 3760000,
  recentPurchases: [tx("a", "2026-12-12T01:00:00Z"), tx("b", "2026-12-04T16:00:00Z", { inputType: "MANUAL", productSnapshot: { name: "행사용 손수건", specification: "", brand: "" }, variantSnapshot: { colorName: "화이트", colorCode: null } })],
  recentSales: [tx("c", "2026-12-11T01:00:00Z")],
};
const empty: DashboardData = { activeProducts: 0, activeVariants: 0, totalStock: 0, lowStock: 0, outOfStock: 0, monthPurchase: 0, monthSale: 0, recentPurchases: [], recentSales: [] };

describe("1 기본 22:177", () => {
  const html = renderToStaticMarkup(<DashboardView data={base} now={now} />);
  it("머리", () => {
    expect(html).toMatch(/<div class="page-head"><div><h1>대시보드<\/h1><p class="desc">2026년 12월 12일 토요일 · 서울 기준<\/p>/);
    expect(html).toMatch(/<a class="btn btn-secondary" href="\/purchases\/new">매입 등록<\/a>/);
    expect(html).toMatch(/<a class="btn btn-primary" href="\/sales\/new">매출 등록<\/a>/);
  });
  it("요약 카드 6개", () => {
    expect((html.match(/class="metric[ "]/g) ?? []).length).toBe(6);
    expect(html).toContain("<span>활성 제품</span><b>24개</b><small>활성 색상 68개</small>");
    expect(html).toContain("<span>전체 재고</span><b>1,248개</b><small>모든 색상 재고의 합</small>");
    expect(html).toContain("<span>이번 달 매입 금액</span><b>2,480,000원</b><small>12월 1일 ~ 12월 12일 · 정상 거래 합계</small>");
    expect(html).toContain("<span>이번 달 매출 금액</span><b>3,760,000원</b>");
    expect(html).toContain('class="metrics two"');
  });
  it("최근 표 2개", () => {
    expect((html.match(/<table>/g) ?? []).length).toBe(2);
    expect(html).toContain("최근 매입 5건");
    expect(html).toContain("최근 매출 5건");
  });
});

describe("2 부족·품절 카드 링크 (REQ-08, #15)", () => {
  it("1개 이상이면 링크", () => {
    const html = renderToStaticMarkup(<DashboardView data={base} now={now} />);
    expect(html).toMatch(/<a class="metric warn" href="\/inventory\?stock=low&amp;active=true"><span>부족 색상<\/span><b>6개<\/b><small>부족 기준 이하<\/small><em>부족 재고 보기 →<\/em><\/a>/);
    expect(html).toMatch(/<a class="metric bad" href="\/inventory\?stock=out&amp;active=true"><span>품절 색상<\/span><b>2개<\/b><small>재고 0개<\/small><em>품절 재고 보기 →<\/em><\/a>/);
  });
  it("0개면 링크 아님", () => {
    const html = renderToStaticMarkup(<DashboardView data={empty} now={now} />);
    expect(html).not.toContain("/inventory?stock=");
    expect(html).toContain('<div class="metric"><span>부족 색상</span><b>0개</b>');
  });
  it("옛 버튼 없음", () => {
    expect(read("app/(dashboard)/dashboard/page.tsx")).not.toMatch(/stock=low"|stock=out"/);
  });
});

describe("3 최근 카드", () => {
  const html = renderToStaticMarkup(<DashboardView data={base} now={now} />);
  it("안내·날짜·직접 입력", () => {
    expect((html.match(/취소된 거래는 빼고 최신순으로 보여 줍니다./g) ?? []).length).toBe(2);
    expect(html).toContain('<td class="num">12.12</td>');
    expect(html).toContain('<td class="num">12.05</td>');
    expect(html).toContain("<small>화이트 · 직접 입력</small>");
    expect(html).toContain('<td class="num"><b>30,000원</b></td>');
    expect(html).toMatch(/<a class="btn btn-ghost btn-m" href="\/purchases">전체 보기<\/a>/);
  });
  it("없으면 등록 안내", () => {
    const html2 = renderToStaticMarkup(<DashboardView data={{ ...base, recentSales: [] }} now={now} />);
    expect(html2).toContain("아직 정상 매출 기록이 없어요");
    expect(html2).toMatch(/href="\/sales\/new">매출 등록<\/a><\/div><\/section>/);
  });
});

describe("4 빈 화면 22:390", () => {
  it("안내 알림", () => {
    const html = renderToStaticMarkup(<DashboardView data={empty} now={now} />);
    expect(html).toMatch(/class="alert a-info" role="status"><strong>처음이라 아직 기록이 없어요<\/strong>/);
    expect(html).toContain("아직 정상 매입 기록이 없어요");
  });
  it("기본에는 없음", () => {
    expect(renderToStaticMarkup(<DashboardView data={base} now={now} />)).not.toContain("처음이라");
  });
});

describe("5 로딩 22:480", () => {
  it("스켈레톤 + 안내", () => {
    const html = renderToStaticMarkup(<DashboardSkeleton now={now} />);
    expect((html.match(/<div class="metrics[^"]*" aria-hidden="true">/g) ?? []).length).toBe(2);
    expect((html.match(/<div class="metric">/g) ?? []).length).toBe(6);
    expect(html).toMatch(/role="status"[^>]*>.*최신 숫자를 불러오는 중이에요…/);
    expect(read("app/(dashboard)/dashboard/loading.tsx")).toContain("DashboardSkeleton");
  });
});

describe("6 오류 22:546", () => {
  it("알림·상태 블록·다시 시도", () => {
    const html = renderToStaticMarkup(<DashboardError now={now} retry={<button type="button">다시 시도</button>} />);
    expect(html).toMatch(/role="alert"><strong>대시보드를 불러오지 못했어요<\/strong>/);
    expect(html).toContain("<h2>아직 보여 드릴 숫자가 없어요</h2>");
    expect(html).toContain(">다시 시도</button>");
    const src = read("app/(dashboard)/dashboard/error.tsx");
    expect(src).toContain('"use client"');
    expect(src).toContain("reset()");
  });
});

describe("7 날짜 함수 (REQ-07)", () => {
  it("서울 기준", () => {
    expect(formatSeoulLongDate(new Date("2026-12-12T14:59:00Z"))).toBe("2026년 12월 12일 토요일");
    expect(formatSeoulLongDate(new Date("2026-12-12T15:00:00Z"))).toBe("2026년 12월 13일 일요일");
    expect(formatShortDate("2026-11-30T15:30:00Z")).toBe("12.01");
    expect(formatSeoulMonthToDate(new Date("2026-11-30T15:30:00Z"))).toBe("12월 1일 ~ 12월 1일");
    expect(formatCount(1248)).toBe("1,248개");
  });
});

describe("8 CSS (REQ-12)", () => {
  it("요약 카드 배치", () => {
    expect(css).toMatch(/@media \(min-width:1100px\) \{[^@]*\.metrics \{ grid-template-columns:repeat\(4, minmax\(0,1fr\)\)/);
    expect(css).toMatch(/\.metrics\.two \{ grid-template-columns:repeat\(2, minmax\(0,1fr\)\)/);
    expect(css).toMatch(/\.metric b \{[^}]*var\(--text-metric\)/);
    expect(css).not.toMatch(/\.stats \{/);
    expect(css).not.toContain(".two-columns");
  });
});
