// 이슈 #24 인수 테스트: 공통 ③ 앱 레이아웃·메뉴. 기준: docs/specs/24.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NavMenu, isCurrentPath } from "@/components/common/NavMenu";
import { NavItem } from "@/components/ui/NavItem";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const css = read("app/globals.css");
const media = (min: number) => {
  const start = css.search(new RegExp(`@media\\s*\\(min-width:\\s*${min}px\\)\\s*\\{`));
  if (start < 0) return "";
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  return css.slice(start);
};
const outsideMedia = css.replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, "");

describe("1~2 NavMenu", () => {
  const links = [["/dashboard", "대시보드"], ["/inventory", "재고"], ["/products", "제품"], ["/purchases", "매입"], ["/sales", "매출"], ["/partners", "거래처"]];
  // #67 완료 조건 13: 매출 다음에 "거래처"(6개). 모바일 아래 메뉴 5칸은 거래처 링크를 숨겨 유지.
  it("6개 링크(#67 조건 13), 순서·경로, aria-label", () => {
    const markup = renderToStaticMarkup(<NavMenu path="/dashboard" />);
    expect(markup).toMatch(/<nav[^>]*class="menu"[^>]*aria-label="주 메뉴"|<nav[^>]*aria-label="주 메뉴"[^>]*class="menu"/);
    const found = [...markup.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
    expect(found).toEqual(links);
  });
  it.each([
    ["/dashboard", "/dashboard"], ["/inventory", "/inventory"], ["/products/new", "/products"], ["/products/abc/edit", "/products"],
    ["/purchases/abc/edit", "/purchases"], ["/purchases/new", "/purchases"], ["/sales/new", "/sales"], ["/sales", "/sales"],
  ])("%s → %s 하나만 aria-current", (path, href) => {
    const markup = renderToStaticMarkup(<NavMenu path={path} />);
    const current = [...markup.matchAll(/<a[^>]*aria-current="page"[^>]*>/g)];
    expect(current).toHaveLength(1);
    expect(current[0][0]).toContain(`href="${href}"`);
  });
  it("비슷한 경로는 선택하지 않는다", () => {
    expect(isCurrentPath("/dashboardx", "/dashboard")).toBe(false);
    expect(isCurrentPath("/salesman", "/sales")).toBe(false);
    expect(renderToStaticMarkup(<NavMenu path="/login" />)).not.toContain("aria-current");
  });
  it("NavItem", () => {
    expect(renderToStaticMarkup(<NavItem href="/sales" label="매출" current />)).toContain('aria-current="page"');
    expect(renderToStaticMarkup(<NavItem href="/sales" label="매출" current={false} />)).not.toContain("aria-current");
  });
});

describe("3~4 CSS", () => {
  it("선택 항목 모양", () => {
    const selected = [...css.matchAll(/\.menu a\[aria-current=page\]\s*\{([^}]*)\}/g)].map((m) => m[1]).join(";");
    expect(selected).toMatch(/background:\s*var\(--soft\)/);
    expect(selected).toMatch(/color:\s*var\(--primary\)/);
    expect(selected).toMatch(/font-weight:\s*700/);
    expect(selected).toMatch(/box-shadow:\s*inset/);
  });
  it("모바일 기본: 아래 고정 5칸", () => {
    const menu = [...outsideMedia.matchAll(/(?:^|[\s}])\.menu\s*\{([^}]*)\}/g)].map((m) => m[1]).join(";");
    expect(menu).toMatch(/bottom:\s*0/);
    expect(menu).toMatch(/position:\s*(sticky|fixed)/);
    expect(menu).toMatch(/grid-template-columns:\s*repeat\(5/);
  });
  it("760px 이상: 가로 메뉴", () => {
    expect(media(760)).toMatch(/\.menu\s*\{[^}]*display:\s*flex/);
  });
  it("1100px 이상: 사이드바 폭·높이, 본문 여백", () => {
    const pc = media(1100);
    expect(pc).toMatch(/grid-template-columns:\s*var\(--sidebar\)/);
    expect(pc).toMatch(/\.sidebar\s*\{[^}]*height:\s*100vh/);
    expect(pc).toMatch(/\.main\s*\{[^}]*var\(--pagePad\)/);
  });
  it("옛 .topbar 없음", () => {
    expect(css).not.toMatch(/\.topbar/);
  });
});

describe("5~7 소스", () => {
  it("Nav: logoutAction 폼, usePathname, 로그아웃", () => {
    const nav = read("components/common/Nav.tsx");
    expect(nav).toMatch(/action=\{logoutAction\}/);
    expect(nav).toContain("usePathname");
    expect(nav).toContain("로그아웃");
    expect(nav).toContain("NavMenu");
  });
  it("layout: requireSession, .app, main.main", () => {
    const layout = read("app/(dashboard)/layout.tsx");
    expect(layout).toContain("requireSession()");
    expect(layout).toMatch(/className="app"/);
    expect(layout).toMatch(/<main[^>]*className="main"/);
  });
  it("loading·error", () => {
    const loading = read("app/(dashboard)/loading.tsx");
    expect(loading).toMatch(/Spinner/);
    expect(loading).toMatch(/role="status"|label=/);
    const error = read("app/(dashboard)/error.tsx");
    expect(error).toMatch(/<Alert[^>]*tone="error"/);
    expect(error).toMatch(/onClick=\{\(\) => reset\(\)\}|onClick=\{reset\}/);
  });
});
