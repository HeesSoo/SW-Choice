// 이슈 #56: 위조 쿠키로 화면 데이터가 보이던 문제의 회귀 테스트.
// 1) proxy가 쿠키의 서명·만료를 확인한다. 2) 로그인 뒤 화면은 페이지마다 세션을 먼저 확인한다.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { signSessionToken } from "@/lib/auth/token";

const SECRET = "auth-guard-test-secret-0123456789abcdef";
const request = (path: string, cookie?: string) => new NextRequest(new URL(path, "http://localhost"), { headers: cookie ? { cookie: `sw_choice_session=${cookie}` } : {} });
const location = (response: Response) => response.headers.get("location");

describe("proxy 세션 확인 (#56)", () => {
  process.env.SESSION_SECRET = SECRET;
  it("쿠키가 없거나 위조·다른 키·만료 쿠키면 로그인으로 보내고, 쿠키가 있으면 지운다", async () => {
    expect(location(await proxy(request("/dashboard")))).toBe("http://localhost/login");
    const forged = await proxy(request("/sales", "bad.token.x"));
    expect(location(forged)).toBe("http://localhost/login");
    expect(forged.headers.get("set-cookie")).toContain("sw_choice_session=;");
    const otherKey = await signSessionToken("single-user", "another-secret-0123456789abcdefghij");
    expect(location(await proxy(request("/products", otherKey)))).toBe("http://localhost/login");
    const expired = await signSessionToken("single-user", SECRET, new Date(Date.now() - 9 * 60 * 60 * 1000));
    expect(location(await proxy(request("/inventory", expired)))).toBe("http://localhost/login");
  });
  it("올바른 쿠키와 로그인 화면은 통과시킨다", async () => {
    const valid = await signSessionToken("single-user", SECRET);
    expect(location(await proxy(request("/dashboard", valid)))).toBeNull();
    expect(location(await proxy(request("/login")))).toBeNull();
  });
});

describe("로그인 뒤 화면은 페이지에서도 세션을 확인한다 (#56)", () => {
  // 괄호가 든 경로를 glob으로 찾으면 Node 버전마다 결과가 달라서 폴더를 직접 훑는다.
  const pages = (readdirSync("app/(dashboard)", { recursive: true }) as string[]).filter((f) => f.endsWith("page.tsx")).map((f) => join("app/(dashboard)", f));
  it("모든 페이지가 함수 첫 줄에서 requireSession을 부른다", () => {
    expect(pages.length).toBeGreaterThanOrEqual(11);
    for (const page of pages) {
      const source = readFileSync(page, "utf8");
      const lines = source.split("\n");
      const header = lines.findIndex((l) => l.startsWith("export default async function"));
      expect(header, page).toBeGreaterThanOrEqual(0);
      const first = lines.slice(header + 1).map((l) => l.trim()).find((l) => l && !l.startsWith("//"));
      expect(first, page).toBe("await requireSession();");
    }
  });
});
