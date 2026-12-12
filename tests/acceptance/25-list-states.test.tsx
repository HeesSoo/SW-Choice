// 이슈 #25 인수 테스트: 공통 ④ 목록 상태·표·확인 창. 기준: docs/specs/25.md 완료 조건
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState, ListFooter, ListSkeleton } from "@/components/ui/ListState";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const css = read("app/globals.css");
const media = (min: number) => {
  const blocks: string[] = [];
  const re = new RegExp(`@media\\s*\\(min-width:\\s*${min}px\\)\\s*\\{`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    let depth = 0;
    for (let i = css.indexOf("{", m.index); i < css.length; i++) {
      if (css[i] === "{") depth++;
      if (css[i] === "}" && --depth === 0) { blocks.push(css.slice(m.index, i + 1)); break; }
    }
  }
  return blocks.join("\n");
};
const outsideMedia = css.replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, "");
const noop = () => {};

describe("1~2 ConfirmDialog (REQ-12)", () => {
  const open = renderToStaticMarkup(
    <ConfirmDialog open title="이 거래를 취소할까요?" description="취소한 거래는 다시 되돌릴 수 없어요." confirmLabel="거래 취소" onConfirm={noop} onCancel={noop} />,
  );
  it("role=dialog, aria-modal, 제목·설명 연결", () => {
    expect(open).toContain('role="dialog"');
    expect(open).toContain('aria-modal="true"');
    const labelledby = open.match(/aria-labelledby="([^"]+)"/)?.[1];
    const describedby = open.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(labelledby).toBeTruthy();
    expect(describedby).toBeTruthy();
    expect(open).toMatch(new RegExp(`id="${labelledby}"[^>]*>이 거래를 취소할까요\\?`));
    expect(open).toMatch(new RegExp(`id="${describedby}"[^>]*>취소한 거래는 다시 되돌릴 수 없어요.`));
  });
  it("돌아가기 버튼과 위험 확인 버튼", () => {
    expect(open).toMatch(/<button[^>]*class="btn btn-secondary[^"]*"[^>]*>돌아가기<\/button>/);
    expect(open).toMatch(/<button[^>]*class="btn btn-danger[^"]*"[^>]*>거래 취소<\/button>/);
    expect(open).toContain('class="backdrop"');
  });
  it("닫힘이면 아무것도 그리지 않는다", () => {
    expect(renderToStaticMarkup(<ConfirmDialog open={false} title="t" description="d" confirmLabel="c" onConfirm={noop} onCancel={noop} />)).toBe("");
  });
  it("Escape로 닫고 포커스를 옮기고 복원한다(소스)", () => {
    const src = read("components/ui/Dialog.tsx");
    expect(src).toContain('"Escape"');
    expect(src).toContain('"Tab"');
    expect(src).toMatch(/\.focus\(\)/);
  });
});

describe("3 ConfirmSubmit (REQ-12)", () => {
  const src = read("components/common/ConfirmSubmit.tsx");
  it("window.confirm 대신 ConfirmDialog + requestSubmit", () => {
    expect(src).not.toContain("window.confirm");
    expect(src).toContain("ConfirmDialog");
    expect(src).toContain("requestSubmit");
  });
});

describe("4 ListFooter (REQ-09)", () => {
  it("more: 더 보기 버튼 + 안내", () => {
    const html = renderToStaticMarkup(<ListFooter state="more" count={20} onMore={noop} />);
    expect(html).toContain('class="list-footer"');
    expect(html).toMatch(/<button[^>]*class="btn btn-secondary[^"]*"[^>]*>더 보기<\/button>/);
    expect(html).toContain("20개씩 불러옵니다.");
  });
  it("loading: role=status 스피너", () => {
    const html = renderToStaticMarkup(<ListFooter state="loading" count={20} onMore={noop} />);
    expect(html).toMatch(/role="status"[^>]*>.*불러오는 중…/);
    expect(html).toContain('class="spin"');
    expect(html).not.toContain("더 보기");
  });
  it("end: role=status 마지막 + 총 개수", () => {
    const html = renderToStaticMarkup(<ListFooter state="end" count={47} onMore={noop} />);
    expect(html).toMatch(/<p[^>]*class="end-note"[^>]*role="status"|<p[^>]*role="status"[^>]*class="end-note"/);
    expect(html).toContain("마지막 항목까지 모두 보았어요.");
    expect(html).toContain("총 47개");
    expect(html).not.toContain("<button");
  });
  it("error: role=alert + 다시 시도", () => {
    const html = renderToStaticMarkup(<ListFooter state="error" count={20} onMore={noop} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("다음 목록을 불러오지 못했어요");
    expect(html).toContain("이미 불러온 목록은 그대로 있어요.");
    expect(html).toMatch(/<button[^>]*>다시 시도<\/button>/);
  });
});

describe("5 EmptyState·ListSkeleton (REQ-09)", () => {
  it("EmptyState: 제목·설명·행동", () => {
    const html = renderToStaticMarkup(<EmptyState title="조건에 맞는 내역이 없어요" description="검색어나 필터를 바꿔 보세요." action={<a href="/x">초기화</a>} />);
    expect(html).toMatch(/^<div class="state-block"/);
    expect(html).toMatch(/<h2[^>]*>조건에 맞는 내역이 없어요<\/h2>/);
    expect(html).toContain("<p>검색어나 필터를 바꿔 보세요.</p>");
    expect(html).toContain('<a href="/x">초기화</a>');
  });
  it("ListSkeleton: aria-hidden 막대 + role=status", () => {
    const html = renderToStaticMarkup(<ListSkeleton columns={4} rows={3} />);
    expect(html).toContain('aria-hidden="true"');
    expect((html.match(/class="sk[ "]/g) ?? []).length).toBeGreaterThanOrEqual(12);
    expect(html).toMatch(/role="status"[^>]*>.*목록을 불러오는 중…/);
  });
  it("common/EmptyState는 새 EmptyState를 쓴다", () => {
    expect(read("components/common/EmptyState.tsx")).toContain("@/components/ui/ListState");
  });
});

describe("6 InfiniteFeed 동작 유지 (REQ-09)", () => {
  const src = read("components/common/InfiniteFeed.tsx");
  it("loadFeed·IntersectionObserver·offset 유지", () => {
    expect(src).toContain("loadFeed(kind, query, offset)");
    expect(src).toContain("IntersectionObserver");
    expect(src).toContain("nextOffset");
  });
  it("ListFooter·EmptyState 사용, 옛 클래스 없음", () => {
    expect(src).toContain("ListFooter");
    expect(src).toContain("EmptyState");
    expect(src).not.toContain("infinite-footer");
    expect(src).not.toContain('className="empty"');
  });
  it("추가 조회 오류 때 목록을 지우지 않는다", () => {
    const catchBlock = src.slice(src.indexOf("catch"), src.indexOf("finally"));
    expect(catchBlock).not.toContain("setItems");
  });
});

describe("7 표·카드 CSS (REQ-12)", () => {
  it("th 가운데, td 오른쪽, td.num 왼쪽 숫자 폭 고정", () => {
    expect(outsideMedia).toMatch(/\.table-wrap th\s*\{[^}]*text-align:\s*center/);
    expect(outsideMedia).toMatch(/\.table-wrap td\s*\{[^}]*text-align:\s*right/);
    expect(outsideMedia).toMatch(/\.table-wrap td\.num\s*\{[^}]*text-align:\s*left[^}]*tabular-nums|\.table-wrap td\.num\s*\{[^}]*tabular-nums[^}]*text-align:\s*left/);
    expect(outsideMedia).toMatch(/\.table-wrap td\.center\s*\{[^}]*text-align:\s*center/);
  });
  it(".pc-only는 1100px 미만 숨김, .cards는 760px 2열·1100px 숨김", () => {
    expect(outsideMedia).toMatch(/\.pc-only\s*\{[^}]*display:\s*none/);
    expect(media(1100)).toMatch(/\.pc-only\s*\{[^}]*display:\s*block/);
    expect(outsideMedia).toMatch(/\.cards\s*\{[^}]*display:\s*grid/);
    expect(media(760)).toMatch(/\.cards\s*\{[^}]*grid-template-columns:\s*repeat\(2,/);
    expect(media(1100)).toMatch(/\.cards\s*\{[^}]*display:\s*none/);
  });
  it("목록 상태·확인 창 클래스가 있다", () => {
    for (const cls of [".mcard", ".sk", ".list-footer", ".end-note", ".backdrop", ".dialog"]) expect(css).toContain(`${cls} {`);
  });
  it("옛 규칙이 없다", () => {
    for (const cls of ["td.numeric", ".infinite-footer", ".transaction-cards", ".desktop-only"]) expect(css).not.toContain(cls);
  });
});

describe("8 FeedRows (REQ-12)", () => {
  const src = read("components/common/FeedRows.tsx");
  it("Badge 사용, numeric·window.confirm·옛 배지 없음", () => {
    expect(src).toContain("@/components/ui/Badge");
    expect(src).not.toContain('"numeric"');
    expect(src).not.toContain("window.confirm");
    expect(src).not.toMatch(/badge (ok|off|warn|bad)/);
  });
  it("거래 목록: PC 표 + 카드", () => {
    expect(src).toContain("table-wrap pc-only");
    expect(src).toContain('className="cards"');
    expect(src).toContain("mcard");
  });
});

describe("9 목록 loading.tsx (REQ-09)", () => {
  for (const route of ["inventory", "products", "purchases", "sales"]) {
    it(route, () => {
      const file = `app/(dashboard)/${route}/loading.tsx`;
      expect(existsSync(join(process.cwd(), file))).toBe(true);
      // #29: 재고는 그룹 표·카드 모양 InventorySkeleton(S-04 23:597)으로 바뀌었다.
      expect(read(file)).toContain(route === "inventory" ? "InventorySkeleton" : "ListSkeleton");
    });
  }
});

describe("10 금액 형식 (REQ-12, docs/design.md 표 규칙)", () => {
  it("천 단위 쉼표 + 원", async () => {
    const { formatKRW } = await import("@/lib/utils/format");
    expect(formatKRW(3000)).toBe("3,000원");
    expect(formatKRW(1250000)).toBe("1,250,000원");
    expect(formatKRW(0)).toBe("0원");
  });
});
