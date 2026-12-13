// 이슈 #32 인수 테스트: S-07 매입 목록 / S-09 매출 목록. 기준: docs/specs/32.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/purchases" }));
vi.mock("@/app/actions/transactions", () => ({ cancelTransactionAction: vi.fn() }));

import { CANCELED_NOTE, TransactionRows, cancelSummary, canceledHref } from "@/components/common/FeedRows";
import { TransactionFilters } from "@/components/transactions/TransactionFilters";
import { TRANSACTIONS_DESC, TransactionsError, TransactionsHead, TransactionsNotice, TransactionsSkeleton, transactionsEmpty } from "@/components/transactions/TransactionState";
import { formatMonthDay, formatPeriod, withDirectionParticle, withSubjectParticle, withTopicParticle } from "@/lib/utils/format";
import type { TransactionDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const towel: TransactionDTO = { id: "t1", date: "2026-12-12T03:00:00.000Z", inputType: "PRODUCT", productId: "p1", productVariantId: "v1",
  productSnapshot: { name: "데일리 타월", specification: "40×80cm", brand: "SW Choice" }, variantSnapshot: { colorName: "아이보리", colorCode: null },
  quantity: 10, unitAmount: 3000, totalAmount: 30000, partyName: "한빛상사", note: null, status: "ACTIVE" };
const hanky: TransactionDTO = { ...towel, id: "t2", date: "2026-12-09T15:30:00.000Z", inputType: "MANUAL", productId: null, productVariantId: null,
  productSnapshot: { name: "행사용 손수건", specification: "30×30cm", brand: "바른섬유" }, variantSnapshot: { colorName: "화이트", colorCode: null },
  quantity: 1200, unitAmount: 800, totalAmount: 960000, partyName: null, status: "CANCELED" };

describe("1 머리·검색 카드 25:1674·25:4138 (REQ-09)", () => {
  it("머리: 매입·매출", () => {
    const purchase = renderToStaticMarkup(<TransactionsHead kind="purchase" />);
    expect(purchase).toContain(`<h1>매입</h1><p class="desc">${TRANSACTIONS_DESC}</p>`);
    expect(TRANSACTIONS_DESC).toBe("기본 기간은 서울 기준 이번 달 1일부터 오늘까지예요. 최신 거래일 순으로 보여 줍니다.");
    expect(purchase).toMatch(/<a class="btn btn-primary" href="\/purchases\/new"><svg class="ic"[^>]*>.*<\/svg>매입 등록<\/a>/);
    expect(renderToStaticMarkup(<TransactionsHead kind="sale" />)).toMatch(/<h1>매출<\/h1>.*href="\/sales\/new".*매출 등록<\/a>/);
  });
  it("검색 카드: 라벨 8개, 기존 이름·값, 조건 초기화", () => {
    const html = renderToStaticMarkup(<TransactionFilters kind="purchase" query={{ start: "2026-12-01", end: "2026-12-12", search: "린넨", party: "한빛", color: "화이트", status: "CANCELED", type: "MANUAL" }} brands={["SW Choice"]} />);
    expect(html).toMatch(/^<form class="card search-card" aria-label="검색과 필터"><div class="grid g4">/);
    for (const label of ["기간 시작", "기간 끝", "검색어", "거래처", "브랜드", "색상", "상태", "유형"]) expect(html).toContain(`>${label}</label>`);
    for (const name of ["start", "end", "brand", "status", "type"]) expect(html).toContain(`name="${name}"`);
    expect(html).toMatch(/name="start" value="2026-12-01"/);
    expect(html).toMatch(/name="end" value="2026-12-12"/);
    expect(html).toMatch(/name="search"[^>]*value="린넨"/);
    expect(html).toMatch(/name="party"[^>]*value="한빛"/);
    expect(html).toMatch(/name="color"[^>]*value="화이트"/);
    expect(html).toMatch(/name="status" value="CANCELED"/);
    expect(html).toMatch(/name="type" value="MANUAL"/);
    expect(html).toContain('<div class="actions search-actions"><a class="btn btn-ghost" href="/purchases">조건 초기화</a><button type="submit" class="btn btn-primary">검색</button></div></form>');
    const sale = renderToStaticMarkup(<TransactionFilters kind="sale" query={{ start: "", end: "" }} brands={[]} />);
    // #67 완료 조건 25: 매출 검색 칸 라벨도 "거래처", 주소 이름은 party 그대로
    expect(sale).toContain(">거래처</label>");
    expect(sale).not.toContain(">고객</label>");
    expect(sale).toContain('name="party"');
    expect(sale).toContain('href="/sales">조건 초기화');
  });
});

describe("2·3 표와 카드 (REQ-05, REQ-06, REQ-12)", () => {
  const html = renderToStaticMarkup(<TransactionRows items={[towel, hanky]} kind="purchase" />);
  it("PC 표 머리글 10개", () => {
    const heads = [...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map(match => match[1]);
    expect(heads).toEqual(["거래일", "제품 · 브랜드 · 규격", "색상", "수량", "단가", "합계", "거래처", "유형", "상태", "관리"]);
    // #67 완료 조건 25: 매출 표 열 제목도 "거래처"
    const saleHtml = renderToStaticMarkup(<TransactionRows items={[towel]} kind="sale" />);
    expect(saleHtml).toContain('<th scope="col">거래처</th>');
    expect(saleHtml).not.toContain("고객");
  });
  it("정상 행: 칸 값·정렬·배지·버튼", () => {
    expect(html).toContain('<tr><td class="num">12월 12일</td><td class="text"><b>데일리 타월</b><small>SW Choice · 40×80cm</small></td><td class="text">아이보리</td><td class="num">10개</td><td class="num">3,000원</td><td class="num"><b>30,000원</b></td><td class="text">한빛상사</td><td class="center"><span class="badge b-info">등록 제품</span></td><td class="center"><span class="badge b-success">정상</span></td>');
    expect(html).toContain('href="/purchases/t1/edit">수정</a>');
    expect(html).toContain('<button type="button" class="btn btn-danger btn-m">취소</button>');
    expect(html).not.toContain('role="dialog"');
  });
  it("취소 행: off·서울 날짜·직접 입력·취소 danger·변경 불가", () => {
    expect(html).toContain('<tr class="off"><td class="num">12월 10일</td>');
    expect(html).toContain("1,200개");
    expect(html).toContain('<td class="text">-</td>');
    expect(html).toContain('<span class="badge b-neutral">직접 입력</span>');
    expect(html).toContain('<span class="badge b-danger">취소</span>');
    expect(html).toContain(`<td class="center"><span class="note">${CANCELED_NOTE}</span></td>`);
    expect(CANCELED_NOTE).toBe("취소됨 · 변경 불가");
    expect(html).not.toContain("/purchases/t2/edit");
  });
  it("모바일 카드", () => {
    expect(html).toContain('<ul class="cards"><li class="mcard"><div class="mcard-top"><span>12월 12일</span><span><span class="badge b-info">등록 제품</span> <span class="badge b-success">정상</span></span></div><b>데일리 타월 · 아이보리</b><small class="note">SW Choice · 40×80cm</small><dl><dt>수량 × 단가</dt><dd>10개 × 3,000원</dd><dt>합계</dt><dd><b>30,000원</b></dd><dt>거래처</dt><dd>한빛상사</dd></dl><span class="row-actions">');
    expect(html).toContain(`<li class="mcard off">`);
    expect(html).toContain(`<p class="note">${CANCELED_NOTE}</p></li>`);
  });
});

describe("4 거래 취소 25:2983·25:5531 (REQ-07)", () => {
  it("매입·등록 제품: 재고가 줄어듭니다", () => {
    expect(cancelSummary("purchase", towel)).toEqual({
      title: "이 매입을 취소할까요?",
      lines: ["12월 12일 · 데일리 타월 아이보리 10개 (30,000원)", "취소하면 아이보리 재고가 10개 줄어듭니다. 취소한 거래는 다시 살릴 수 없어요."],
      confirmLabel: "매입 취소",
    });
  });
  it("매출·등록 제품: 늘어납니다 / 직접 입력: 재고 그대로", () => {
    const sale = cancelSummary("sale", towel);
    expect(sale.title).toBe("이 매출을 취소할까요?");
    expect(sale.lines[1]).toBe("취소하면 아이보리 재고가 10개 늘어납니다. 취소한 거래는 다시 살릴 수 없어요.");
    expect(sale.confirmLabel).toBe("매출 취소");
    expect(cancelSummary("sale", hanky).lines[1]).toBe("직접 입력 거래라 재고는 바뀌지 않습니다. 취소한 거래는 다시 살릴 수 없어요.");
  });
  it("canceledHref: 검색 조건은 두고 saved·error를 지운다", () => {
    expect(canceledHref("/purchases", "?search=%EB%A6%B0%EB%84%A8&saved=1&error=x&start=2026-12-01")).toBe("/purchases?search=%EB%A6%B0%EB%84%A8&start=2026-12-01&canceled=1");
    expect(canceledHref("/sales", "")).toBe("/sales?canceled=1");
  });
  it("기존 서버 동작을 부르고 끝나면 주소를 바꾼다", () => {
    const src = read("components/common/FeedRows.tsx");
    expect(src).toContain("await cancelTransactionAction(formData)");
    expect(src).toContain("router.replace(canceledHref(");
    expect(src).not.toContain("window.confirm");
  });
});

describe("5 안내·빈 화면·로딩·오류 (REQ-09)", () => {
  it("취소 거부(S-07 25:3277)", () => {
    const html = renderToStaticMarkup(<TransactionsNotice kind="purchase" query={{ error: "취소하면 아이보리 재고가 음수가 됩니다." }} />);
    expect(html).toMatch(/role="alert"><strong>이 매입은 취소할 수 없어요<\/strong>/);
    expect(html).toContain("취소하면 아이보리 재고가 음수가 됩니다. 목록은 바뀌지 않았습니다.");
  });
  it("완료(취소)·완료(저장 후)", () => {
    const canceled = renderToStaticMarkup(<TransactionsNotice kind="sale" query={{ canceled: "1" }} />);
    expect(canceled).toContain("<strong>매출을 취소했어요</strong>");
    expect(canceled).toContain("재고와 대시보드에 바로 반영했고, 목록을 처음부터 다시 불러왔습니다.");
    expect(renderToStaticMarkup(<TransactionsNotice kind="purchase" query={{ saved: "1" }} />)).toContain("<strong>매입을 저장했어요</strong>");
    expect(renderToStaticMarkup(<TransactionsNotice kind="purchase" query={{}} />)).toBe("");
  });
  it("빈 화면", () => {
    const empty = transactionsEmpty("purchase", { search: "린넨", start: "2026-12-01", end: "2026-12-12" });
    expect(empty.title).toBe("조건에 맞는 매입이 없어요");
    expect(empty.description).toBe('"린넨"으로 12월 1일 ~ 12일 사이에 찾은 거래가 없습니다. 기간을 넓히거나 검색어를 바꿔 보세요.');
    const action = renderToStaticMarkup(<>{empty.action}</>);
    expect(action).toMatch(/^<a class="btn btn-secondary" href="\/purchases">조건 초기화<\/a><a class="btn btn-primary" href="\/purchases\/new">/);
    expect(transactionsEmpty("sale", { start: "2026-11-03", end: "2026-12-12" }).description).toBe("11월 3일 ~ 12월 12일 사이에 찾은 거래가 없습니다. 기간을 넓히거나 검색어를 바꿔 보세요.");
    expect(transactionsEmpty("sale", { start: "", end: "" }).description).toBe("전체 기간에서 찾은 거래가 없습니다. 기간을 넓히거나 검색어를 바꿔 보세요.");
  });
  it("formatPeriod·조사·서울 날짜", () => {
    expect(formatPeriod("2025-12-20", "2026-01-03")).toBe("2025년 12월 20일 ~ 2026년 1월 3일");
    expect(formatPeriod("2026-12-01", "")).toBe("12월 1일부터");
    expect(formatPeriod(undefined, "2026-12-12")).toBe("12월 12일까지");
    expect(withDirectionParticle("타월")).toBe("타월로");
    expect(withDirectionParticle("린넨")).toBe("린넨으로");
    expect(withDirectionParticle("머그")).toBe("머그로");
    expect(withDirectionParticle("ABC")).toBe("ABC(으)로");
    expect(withSubjectParticle("매출")).toBe("매출이");
    expect(withSubjectParticle("타월")).toBe("타월이");
    expect(withSubjectParticle("머그")).toBe("머그가");
    expect(withTopicParticle("매입")).toBe("매입은");
    expect(withTopicParticle("머그")).toBe("머그는");
    expect(formatMonthDay("2026-11-30T15:00:00.000Z")).toBe("12월 1일");
  });
  it("로딩 10칸·오류", () => {
    const loading = renderToStaticMarkup(<TransactionsSkeleton kind="sale" />);
    expect(loading).toContain("<h1>매출</h1>");
    expect((loading.match(/<th scope="col">/g) ?? []).length).toBe(10);
    expect((loading.match(/<td><span class="sk"><\/span><\/td>/g) ?? []).length).toBe(50);
    for (const route of ["purchases", "sales"]) {
      expect(read(`app/(dashboard)/${route}/loading.tsx`)).toContain("TransactionsSkeleton");
      expect(read(`app/(dashboard)/${route}/error.tsx`)).toContain("reset()");
    }
    const error = renderToStaticMarkup(<TransactionsError kind="purchase" retry={<button type="button">다시 시도</button>} />);
    expect(error).toMatch(/role="alert"><strong>매입 목록을 불러오지 못했어요<\/strong>/);
    expect(error).toContain("검색 조건은 그대로 있어요. 잠시 후 다시 시도해 주세요.");
  });
});

describe("6 옛 화면 정리 (REQ-12)", () => {
  it("옛 거래 필터 CSS·머리가 없다", () => {
    const css = read("app/globals.css");
    for (const cls of [".filters {", ".filter-submit", ".transaction-filters", ".filters input"]) expect(css).not.toContain(cls);
    expect(css).toContain(".search-actions");
    for (const route of ["purchases", "sales"]) {
      const page = read(`app/(dashboard)/${route}/page.tsx`);
      expect(page).not.toContain("page-title");
      expect(page).not.toContain("요청을 처리하지 못했어요");
      expect(page).toContain("TransactionList");
    }
    const list = read("components/transactions/TransactionList.tsx");
    for (const name of ["TransactionsHead", "TransactionsNotice", "TransactionFilters", "transactionsEmpty", "currentSeoulMonthRange"]) expect(list).toContain(name);
  });
  it("서버 동작·조회 로직은 그대로", () => {
    const actions = read("app/actions/transactions.ts");
    // #8부터 거부 주소는 rejectedHref(검색 조건 유지 + ?error=)로 만든다.
    expect(actions).toMatch(/rejectedHref\(`\/\$\{kind === "sale" \? "sales" : "purchases"\}`, String\(formData\.get\("from"\) \?\? ""\), message\)/);
    expect(read("components/common/InfiniteFeed.tsx")).toContain('from "@/components/common/FeedRows"');
  });
});
