// 이슈 #27 인수 테스트: S-01 로그인 · S-02 루트 이동. 기준: docs/specs/27.md 완료 조건
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoginFields, LoginIntro, LoginView, loginFieldErrors } from "@/components/auth/LoginView";
import { RouteStatus } from "@/components/auth/RouteStatus";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const css = read("app/globals.css");
const noop = () => {};
const fields = (props: Partial<Parameters<typeof LoginFields>[0]> = {}) =>
  renderToStaticMarkup(<form><LoginFields pending={false} loginId="" onLoginId={noop} {...props} /></form>);

describe("1 기본 (S-01 21:116)", () => {
  const html = renderToStaticMarkup(<LoginView action={noop} />);
  it("소개 + 로그인 카드, 메뉴 없음", () => {
    expect(html).toMatch(/^<main class="login">/);
    expect(html).toMatch(/<section class="intro"/);
    expect(html).toContain("제품·색상별 재고와<br/>매입·매출을 한곳에서");
    expect((html.match(/<li>/g) ?? []).length).toBe(3);
    expect(html).toContain("운영자 2명이 공용 계정 하나를 함께 씁니다.");
    expect(html).toMatch(/<form[^>]*class="login-card"/);
    expect(html).toMatch(/<h1>로그인<\/h1>/);
    expect(html).toContain("운영자 공용 계정으로 로그인하세요.");
    expect(html).not.toContain("<nav");
  });
  it("필드·버튼", () => {
    expect(html).toMatch(/<label for="loginId">아이디<span aria-hidden="true"> \*<\/span><\/label>/);
    expect(html).toMatch(/<label for="password">비밀번호<span aria-hidden="true"> \*<\/span><\/label>/);
    expect(html).toMatch(/<input[^>]*name="password"[^>]*type="password"|<input[^>]*type="password"[^>]*name="password"/);
    expect(html).toMatch(/<button type="submit" class="btn btn-primary btn-block">로그인<\/button>/);
    expect(html).toContain('placeholder="아이디를 입력하세요"');
  });
  it("소개 단독 렌더", () => {
    expect(renderToStaticMarkup(<LoginIntro />)).toContain('class="logo"');
  });
});

describe("2 빈 화면 (S-01 21:151)", () => {
  it("loginFieldErrors", () => {
    expect(loginFieldErrors("", "")).toEqual({ loginId: "아이디를 입력해 주세요.", password: "비밀번호를 입력해 주세요." });
    expect(loginFieldErrors("   ", "pw")).toEqual({ loginId: "아이디를 입력해 주세요." });
    expect(loginFieldErrors("admin", "")).toEqual({ password: "비밀번호를 입력해 주세요." });
    expect(loginFieldErrors("admin", "pw")).toEqual({});
  });
  it("필드 오류 표시", () => {
    const html = fields({ errors: { loginId: "아이디를 입력해 주세요.", password: "비밀번호를 입력해 주세요." } });
    expect((html.match(/aria-invalid="true"/g) ?? []).length).toBe(2);
    expect(html).toMatch(/aria-describedby="loginId-error"/);
    expect(html).toMatch(/<p id="loginId-error" class="msg err">아이디를 입력해 주세요.<\/p>/);
    expect(html).toMatch(/<p id="password-error" class="msg err">비밀번호를 입력해 주세요.<\/p>/);
    expect(html).not.toContain('role="alert"');
  });
  it("noValidate", () => {
    expect(renderToStaticMarkup(<LoginView action={noop} />)).toMatch(/<form[^>]*noValidate=""|<form[^>]*novalidate=""/i);
  });
});

describe("3 로딩 (S-01 21:184)", () => {
  const html = fields({ pending: true, loginId: "swchoice" });
  it("입력·버튼 막기, 안내", () => {
    expect((html.match(/<input[^>]*disabled=""/g) ?? []).length).toBe(2);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>로그인 중…<\/button>/);
    expect(html).toMatch(/role="status"[^>]*>.*확인하고 있어요. 버튼은 한 번만 눌러 주세요./);
  });
});

describe("4 오류 (S-01 21:222)", () => {
  it("서버 오류 Alert, 아이디 유지", () => {
    const html = fields({ serverError: "아이디 또는 비밀번호를 확인해 주세요.", loginId: "swchoice" });
    expect(html).toMatch(/class="alert a-error" role="alert"><strong>로그인하지 못했어요<\/strong><span>아이디 또는 비밀번호를 확인해 주세요.<\/span>/);
    expect(html).toContain('value="swchoice"');
  });
  it("로딩 중에는 숨김", () => {
    expect(fields({ serverError: "x", pending: true })).not.toContain('role="alert"');
  });
});

describe("5 인증 로직 그대로 (REQ-02)", () => {
  it("로그인 페이지가 loginAction·useActionState를 쓴다", () => {
    const src = read("app/login/page.tsx");
    expect(src).toContain("useActionState(loginAction");
    expect(src).toContain("LoginView");
  });
  it("auth.ts·session.ts 변경 없음(#27 이슈 브랜치에서)", () => {
    // #27 범위의 보호다. #11처럼 인증 코드를 맡은 이슈 브랜치에서는 돌지 않는다.
    let branch = process.env.GITHUB_HEAD_REF ?? "";
    try { branch ||= execSync("git rev-parse --abbrev-ref HEAD", { encoding: "utf8" }).trim(); } catch { return; }
    if (!/(^|\/)27-/.test(branch)) return;
    let base = "";
    try { base = execSync("git merge-base HEAD origin/develop", { encoding: "utf8" }).trim(); } catch { return; }
    if (!base) return;
    const changed = execSync(`git diff --name-only ${base} -- app/actions/auth.ts lib/auth/session.ts`, { encoding: "utf8" }).trim();
    expect(changed).toBe("");
  });
});

describe("6 RouteStatus (S-02)", () => {
  it("대시보드 이동 21:258", () => {
    const html = renderToStaticMarkup(<RouteStatus state="dashboard" />);
    expect(html).toMatch(/class="status-card" role="status"/);
    expect(html).toContain('class="spin"');
    expect(html).toContain("대시보드로 이동하고 있어요");
    expect(html).not.toContain("<a ");
  });
  it("로그인 필요 21:279", () => {
    const html = renderToStaticMarkup(<RouteStatus state="login" />);
    expect(html).toContain("로그인이 필요해요");
    expect(html).toMatch(/<a class="btn btn-primary" href="\/login">로그인 화면으로<\/a>/);
    expect(html).not.toContain('class="spin"');
  });
  it("확인 중 21:300", () => {
    const html = renderToStaticMarkup(<RouteStatus state="loading" />);
    expect(html).toContain("접속 상태를 확인하고 있어요");
    expect(html).toContain('class="spin"');
  });
  it("확인 실패 21:321", () => {
    const html = renderToStaticMarkup(<RouteStatus state="error" />);
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/<h1 class="danger">접속 상태를 확인하지 못했어요<\/h1>/);
    expect(html).toMatch(/href="\/">다시 시도<\/a>/);
    expect(html).toMatch(/class="btn btn-secondary" href="\/login">로그인 화면으로<\/a>/);
    expect(html).not.toContain("<nav");
  });
});

describe("7 루트 이동 (REQ-02)", () => {
  it("app/page.tsx", () => {
    const src = read("app/page.tsx");
    expect(src).toContain("verifySession");
    expect(src).toMatch(/redirect\([^)]*"\/dashboard"[^)]*"\/login"/);
    expect(src).toContain('RouteStatus state="error"');
  });
  it("app/loading.tsx", () => {
    expect(read("app/loading.tsx")).toContain('RouteStatus state="loading"');
  });
});

describe("8 CSS (REQ-12)", () => {
  it("배치·카드", () => {
    expect(css).toMatch(/@media \(min-width:1100px\) \{[^@]*\.login \{ grid-template-columns:600px minmax\(0,1fr\); \}/);
    expect(css).toMatch(/\.login-card \{[^}]*width:min\(480px,100%\)/);
    expect(css).toMatch(/\.status-card \{/);
    expect(css).not.toContain(".login-shell");
    expect(css).not.toMatch(/\.logo \{[^}]*margin:auto/);
  });
});
