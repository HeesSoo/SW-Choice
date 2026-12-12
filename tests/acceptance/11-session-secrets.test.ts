// 이슈 #11 인수 테스트: 세션 토큰·비밀값·DB 대상·README. 기준: docs/specs/11.md 완료 조건
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { decodeJwt, decodeProtectedHeader, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { LOGIN_FAILED, matchLogin } from "@/lib/auth/credentials";
import { SESSION_MAX_AGE, sessionKey, signSessionToken, verifySessionToken } from "@/lib/auth/token";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const tracked = () => execSync("git ls-files", { encoding: "utf8" }).split("\n").filter(Boolean);
const SECRET = "s".repeat(32);
const OTHER = "o".repeat(40);

describe("#11 세션 토큰 — REQ-02", () => {
  it("1. 서명한 토큰이 같은 키로 검증되고 형식이 그대로다", async () => {
    const now = new Date("2026-12-12T00:00:00Z");
    const token = await signSessionToken("single-user", SECRET, now);
    expect(await verifySessionToken(token, SECRET, now)).toEqual({ userId: "single-user" });
    expect(decodeProtectedHeader(token)).toEqual({ alg: "HS256" });
    const payload = decodeJwt(token);
    expect(payload).toMatchObject({ role: "ADMIN", sub: "single-user", iat: now.getTime() / 1000, exp: now.getTime() / 1000 + 28800 });
    expect(SESSION_MAX_AGE).toBe(28800);
    expect(await verifySessionToken(token, SECRET, new Date(now.getTime() + 28799_000))).toEqual({ userId: "single-user" });
  });
  it("2. 변조·만료·다른 키·역할 없음 토큰 거부", async () => {
    const now = new Date("2026-12-12T00:00:00Z");
    const token = await signSessionToken("single-user", SECRET, now);
    const [head, body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...decodeJwt(token), sub: "someone" })).toString("base64url");
    expect(await verifySessionToken(`${head}.${forged}.${sig}`, SECRET, now)).toBeNull();
    expect(await verifySessionToken(`${head}.${body}.${sig.slice(0, -2)}xx`, SECRET, now)).toBeNull();
    expect(await verifySessionToken(token, SECRET, new Date(now.getTime() + 28801_000))).toBeNull();
    expect(await verifySessionToken(await signSessionToken("single-user", OTHER, now), SECRET, now)).toBeNull();
    const noRole = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("x").setIssuedAt().setExpirationTime("8h").sign(new TextEncoder().encode(SECRET));
    expect(await verifySessionToken(noRole, SECRET)).toBeNull();
    expect(await verifySessionToken("", SECRET)).toBeNull();
    expect(await verifySessionToken("not.a.token", SECRET)).toBeNull();
    expect(await verifySessionToken(token, "short", now)).toBeNull();
  });
  it("3. 31자 키 거부, 32자 허용", async () => {
    expect(() => sessionKey("a".repeat(31))).toThrow("SESSION_SECRET은 32자 이상이어야 합니다.");
    expect(() => sessionKey(undefined)).toThrow("SESSION_SECRET은 32자 이상이어야 합니다.");
    expect(sessionKey("a".repeat(32))).toBeInstanceOf(Uint8Array);
    await expect(signSessionToken("u", "a".repeat(31))).rejects.toThrow("32자 이상");
  });
  it("4. ID 오류·비밀번호 오류의 실패 문구가 같다", () => {
    const expected = { loginId: "admin", password: "pw-1234" };
    expect(matchLogin({ loginId: "admin", password: "pw-1234" }, expected)).toBe(true);
    expect(matchLogin({ loginId: "admin2", password: "pw-1234" }, expected)).toBe(false);
    expect(matchLogin({ loginId: "admin", password: "pw-12345" }, expected)).toBe(false);
    expect(matchLogin({ loginId: "", password: "" }, expected)).toBe(false);
    expect(LOGIN_FAILED).toBe("아이디 또는 비밀번호를 확인해 주세요.");
    const action = read("app/actions/auth.ts");
    expect(action).toMatch(/if \(!matchLogin\([^)]*\)\) return \{ error: LOGIN_FAILED \}/);
    expect(action.match(/LOGIN_FAILED/g)?.length).toBe(2); // import 1 + 사용 1 → 실패 문구가 하나뿐
    expect(read("lib/auth/session.ts")).toMatch(/signSessionToken\(/);
    expect(read("lib/auth/session.ts")).toMatch(/verifySessionToken\(/);
    expect(read("lib/auth/session.ts")).toMatch(/maxAge: SESSION_MAX_AGE/);
  });
});

describe("#11 비밀값 — REQ-03", () => {
  const PLACEHOLDER_USER = /^(USERNAME|USER|사용자|<[^>]+>|\.\.\.)$/i;
  const PLACEHOLDER_PASS = /^(PASSWORD|PASS|비밀번호|<[^>]+>|\.\.\.)$/i;
  it("5. 실제 값 파일과 자격 증명 문자열이 git에 없다", () => {
    const files = tracked();
    for (const file of files) expect(file, file).not.toMatch(/(^|\/)\.env(\.(local|development|production|test)(\.local)?)?$/);
    expect(files).toContain(".env.example");
    for (const file of files.filter(f => !/\.(png|jpe?g|gif|ico|woff2?|xlsx|pdf)$/i.test(f) && existsSync(join(process.cwd(), f)))) {
      const src = read(file);
      for (const match of src.matchAll(/mongodb(?:\+srv)?:\/\/([^:\s/@"'`]+):([^@\s"'`]+)@/g)) {
        expect(PLACEHOLDER_USER.test(match[1]) && PLACEHOLDER_PASS.test(match[2]), `${file}: ${match[0]}`).toBe(true);
      }
    }
  });
  it("6. use client 파일이 비밀 변수를 참조하지 않는다", () => {
    const clients = tracked().filter(f => /\.(ts|tsx)$/.test(f) && /^(app|components|lib)\//.test(f)).filter(f => /^\s*["']use client["']/.test(read(f)));
    expect(clients.length).toBeGreaterThan(0);
    for (const file of clients) expect(read(file), file).not.toMatch(/MONGODB_URI|SESSION_SECRET|LOGIN_ID|LOGIN_PASSWORD/);
  });
  it("7. .env.example 비밀 변수는 비었거나 자리표시자", () => {
    const values = Object.fromEntries(read(".env.example").split("\n").filter(line => /^[A-Z_]+=/.test(line)).map(line => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]));
    for (const name of ["MONGODB_URI", "SESSION_SECRET", "LOGIN_ID", "LOGIN_PASSWORD"]) {
      expect(name in values, name).toBe(true);
      expect(values[name] === "" || /replace-with|USERNAME:PASSWORD|YOUR_/i.test(values[name]), `${name}=${values[name]}`).toBe(true);
    }
  });
});

describe("#11 DB 대상·README — REQ-13, REQ-14", () => {
  it("8. 스크립트(인덱스 production 제외)와 통합 테스트가 운영 DB swchoice를 대상으로 하지 않는다", () => {
    const scripts = tracked().filter(f => /^scripts\/.*\.mjs$/.test(f));
    expect(scripts.length).toBeGreaterThan(0);
    for (const file of scripts) {
      const src = read(file);
      expect(src, file).not.toMatch(/db\(\s*["'`]swchoice["'`]\s*\)|["'`]swchoice["'`]/);
      if (file !== "scripts/create-indexes.mjs") expect(src, file).not.toMatch(/MONGODB_DB_NAME(_PRODUCTION)?\b/);
    }
    // 인덱스 생성은 production 모드에서만 운영 이름을 쓴다
    expect(read("scripts/create-indexes.mjs")).toMatch(/environment === "development" \? process\.env\.MONGODB_DB_NAME_DEVELOPMENT/);
    for (const file of tracked().filter(f => /^tests\/.*integration\.test\.ts$/.test(f))) {
      const src = read(file);
      expect(src, file).toMatch(/swchoiceDev/);
      expect(src, file).not.toMatch(/["'`]swchoice["'`]|MONGODB_DB_NAME/);
    }
  });
  it("9. DB 이름 선택 규칙 기존 테스트가 남아 있다", () => {
    expect(read("tests/database-name.test.ts")).toMatch(/resolveDatabaseName/);
  });
  it("10. README 필수 항목", () => {
    const readme = read("README.md");
    for (const heading of ["## 로컬 실행", "## 환경 변수", "## MongoDB 데이터베이스와 컬렉션", "## Vercel 배포", "## 검증", "## 제한사항"]) expect(readme).toContain(heading);
    expect(readme).toMatch(/제외 범위/);
    expect(readme).toMatch(/SESSION_SECRET/);
    expect(readme).toMatch(/npm run db:indexes/);
    expect(readme).toMatch(/offset/);
    expect(readme).toContain("무료 플랜 이용 조건은 영구 보장이 아닙니다");
    expect(readme).toMatch(/로그인 정보를 바꾼 뒤 애플리케이션을 다시 시작하거나 재배포/);
  });
});
