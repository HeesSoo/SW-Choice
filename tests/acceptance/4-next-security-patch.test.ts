// 이슈 #4 인수 테스트: 빌드 검사 복구(Next.js 보안 패치)
// 기준: docs/specs/4.md 완료 조건 2·4·5·6(+ 범위). 네트워크 없이 package.json·package-lock.json만 읽는다(결정 4).
// 완료 조건 1(build)·3(audit)·7(lint·test 수)은 QA가 해당 커밋의 실행 출력으로 판정한다.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

type DepMap = Record<string, string>;
type PackageJson = { scripts?: DepMap; dependencies?: DepMap; devDependencies?: DepMap; [key: string]: unknown };
type LockEntry = { version?: string; dependencies?: DepMap; devDependencies?: DepMap; [key: string]: unknown };
type PackageLock = { lockfileVersion?: number; packages: Record<string, LockEntry> };

const readJson = <T>(file: string): T => JSON.parse(readFileSync(join(root, file), "utf8")) as T;
const pkg = readJson<PackageJson>("package.json");
const lock = readJson<PackageLock>("package-lock.json");

// 기준 커밋(main 분기 시점 5adc282, 스펙 결정 5)의 값.
// mongodb·zod·vitest는 #5(같은 메이저 보안 패치)가 올리므로 여기서 비교하지 않는다. #5 인수 테스트가 확인한다.
const PATCHED_BY_5 = ["mongodb", "zod", "vitest"];
const without5 = (deps: DepMap = {}): DepMap =>
  Object.fromEntries(Object.entries(deps).filter(([name]) => !PATCHED_BY_5.includes(name)));
const BASE_DEPENDENCIES_WITHOUT_NEXT: DepMap = {
  jose: "^6.2.10",
  react: "^19.2.8",
  "react-dom": "^19.2.8",
  "server-only": "^0.0.1",
};
const BASE_DEV_DEPENDENCIES: DepMap = {
  "@tailwindcss/postcss": "^4.1.17",
  "@types/node": "24.10.1",
  "@types/react": "^19.2.5",
  "@types/react-dom": "^19.2.3",
  postcss: "^8.5.6",
  tailwindcss: "^4.1.17",
  typescript: "~5.9.3",
};
const BASE_SCRIPTS: DepMap = {
  dev: "next dev",
  build: "next build",
  start: "next start",
  lint: "tsc --noEmit",
  test: "vitest run",
  "db:indexes": "node --env-file=.env.local scripts/create-indexes.mjs development",
  "db:indexes:production": "node --env-file=.env.local scripts/create-indexes.mjs production",
};
const BASE_LOCKED_VERSIONS: DepMap = {
  react: "19.3.0",
  "react-dom": "19.3.0",
  jose: "6.2.12",
  typescript: "5.9.3",
};

type Semver = [number, number, number];
// 정식 릴리스(x.y.z)만 허용한다. canary·rc 같은 prerelease는 null.
function parseRelease(version: string | undefined): Semver | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? "");
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}
function compare(a: Semver, b: Semver): number {
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}
// 완료 조건 2: 16.4.5 이상 17.0.0 미만, 범위: 16.5 이상 마이너 변경 금지 → 16.4.x(x ≥ 5) 정식 릴리스
function isPatchedNext164(version: string | undefined): boolean {
  const v = parseRelease(version);
  if (!v) return false;
  return compare(v, [16, 4, 5]) >= 0 && compare(v, [17, 0, 0]) < 0 && v[0] === 16 && v[1] === 4;
}

const lockedNext = lock.packages["node_modules/next"]?.version;

describe("#4 판정 도구 경계값(REQ-15)", () => {
  it.each([
    ["16.4.4", false], // 취약 범위(≤16.4.4) 마지막
    ["16.4.0", false], // 기준 커밋 설치 버전
    ["16.4.5", true], // 수정 최소 버전
    ["16.4.6", true], // 확정 목표
    ["16.5.0", false], // 마이너 변경 금지
    ["17.0.0", false], // 메이저 변경 금지
    ["16.4.6-canary.1", false], // prerelease 금지
    ["", false], // 빈 값
    [undefined, false], // 항목 없음
  ])("REQ-15 버전 %s 판정은 %s", (version, expected) => {
    expect(isPatchedNext164(version)).toBe(expected);
  });
});

describe("#4 완료 조건 2: lock의 next가 취약점 수정 패치 버전(REQ-15, REQ-01)", () => {
  it("REQ-15 package-lock.json에 node_modules/next 항목이 있다", () => {
    expect(lock.packages["node_modules/next"]).toBeDefined();
  });

  it("REQ-15 REQ-01 lock의 next 버전이 16.4.5 이상 17.0.0 미만의 16.4.x 정식 릴리스다", () => {
    expect(lockedNext, `lock의 next 버전: ${lockedNext}`).toBeDefined();
    expect(isPatchedNext164(lockedNext), `lock의 next 버전: ${lockedNext}`).toBe(true);
  });

  it("REQ-15 lock의 next가 확정 목표 16.4.6이다", () => {
    expect(lockedNext).toBe("16.4.6");
  });

  it("REQ-01 lock 루트(packages[\"\"])의 직접 의존성이 package.json과 같다(lock 갱신 확인)", () => {
    const lockRoot = lock.packages[""];
    expect(lockRoot).toBeDefined();
    expect(lockRoot.dependencies ?? {}).toEqual(pkg.dependencies ?? {});
    expect(lockRoot.devDependencies ?? {}).toEqual(pkg.devDependencies ?? {});
  });

  it("REQ-01 lock이 다른 next 사본(중첩 node_modules/**/next)을 두지 않는다", () => {
    const nested = Object.keys(lock.packages).filter((key) => key !== "node_modules/next" && /(^|\/)node_modules\/next$/.test(key));
    expect(nested).toEqual([]);
  });

  it("REQ-01 설치된 next(node_modules/next)의 메이저가 16이고 lock 버전과 같다", () => {
    const installedPath = join(root, "node_modules", "next", "package.json");
    expect(existsSync(installedPath), "npm ci 후 실행해야 한다").toBe(true);
    const installed = JSON.parse(readFileSync(installedPath, "utf8")) as { version?: string };
    expect(parseRelease(installed.version)?.[0]).toBe(16);
    expect(installed.version).toBe(lockedNext);
  });
});

describe("#4 완료 조건 4: @next/* 버전이 next와 같다(REQ-15)", () => {
  const nextScoped = Object.entries(lock.packages).filter(([key]) => key.startsWith("node_modules/@next/"));

  it("REQ-15 lock에 node_modules/@next/env와 @next/swc-* 항목이 있다", () => {
    expect(lock.packages["node_modules/@next/env"]).toBeDefined();
    expect(nextScoped.some(([key]) => key.startsWith("node_modules/@next/swc-"))).toBe(true);
  });

  it("REQ-15 node_modules/@next/env 버전이 next 버전과 같다", () => {
    expect(lock.packages["node_modules/@next/env"]?.version).toBe(lockedNext);
  });

  it("REQ-15 lock의 모든 node_modules/@next/swc-* 버전이 next 버전과 같다", () => {
    const swc = nextScoped.filter(([key]) => key.startsWith("node_modules/@next/swc-"));
    const mismatched = swc.filter(([, entry]) => entry.version !== lockedNext).map(([key, entry]) => `${key}@${entry.version}`);
    expect(mismatched).toEqual([]);
  });

  it("REQ-15 next 항목의 @next/env·optional @next/swc-* 요구 버전이 설치 버전과 같다", () => {
    const entry = lock.packages["node_modules/next"] as LockEntry & { optionalDependencies?: DepMap };
    expect(entry.dependencies?.["@next/env"]).toBe(lockedNext);
    const optional = Object.entries(entry.optionalDependencies ?? {}).filter(([name]) => name.startsWith("@next/swc-"));
    expect(optional.length).toBeGreaterThan(0);
    expect(optional.filter(([, range]) => range !== lockedNext)).toEqual([]);
  });
});

describe("#4 완료 조건 5: package.json에서 next 외 직접 의존성이 바뀌지 않았다(REQ-01)", () => {
  it("REQ-01 dependencies.next가 ^16.4.6이다", () => {
    expect(pkg.dependencies?.next).toBe("^16.4.6");
  });

  it("REQ-01 next를 뺀 dependencies가 기준 커밋과 같다(추가·삭제·범위 변경 없음)", () => {
    const { next: _next, ...rest } = pkg.dependencies ?? {};
    expect(without5(rest)).toEqual(BASE_DEPENDENCIES_WITHOUT_NEXT);
  });

  it("REQ-01 devDependencies가 기준 커밋과 같다(추가·삭제·범위 변경 없음)", () => {
    expect(without5(pkg.devDependencies)).toEqual(BASE_DEV_DEPENDENCIES);
  });

  it("REQ-01 package.json에 overrides·resolutions 키가 없다", () => {
    expect(pkg).not.toHaveProperty("overrides");
    expect(pkg).not.toHaveProperty("resolutions");
  });

  it("REQ-01 scripts가 기준 커밋과 같다", () => {
    expect(pkg.scripts).toEqual(BASE_SCRIPTS);
  });

  it("REQ-01 lockfileVersion이 3으로 유지되고 .npmrc가 추가되지 않았다(패키지 매니저 설정 변경 없음)", () => {
    expect(lock.lockfileVersion).toBe(3);
    expect(existsSync(join(root, ".npmrc"))).toBe(false);
  });
});

describe("#4 완료 조건 6: 다른 패키지의 lock 버전이 기준 커밋과 같다(REQ-01)", () => {
  it.each(Object.entries(BASE_LOCKED_VERSIONS))("REQ-01 lock의 %s 버전이 %s로 그대로다", (name, version) => {
    expect(lock.packages[`node_modules/${name}`]?.version).toBe(version);
  });
});
