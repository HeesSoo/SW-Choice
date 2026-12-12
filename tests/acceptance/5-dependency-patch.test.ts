// 이슈 #5 인수 테스트: 런타임 의존성 보안 패치(같은 메이저). 기준: docs/specs/5.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type Pkg = { dependencies: Record<string, string>; devDependencies: Record<string, string>; scripts: Record<string, string> };
type Lock = { packages: Record<string, { version?: string }> };

const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as Pkg;
const lock = JSON.parse(readFileSync(join(process.cwd(), "package-lock.json"), "utf8")) as Lock;

const parse = (v: string) => v.replace(/^[\^~]/, "").split(".").map((n) => Number.parseInt(n, 10));
const atLeast = (v: string, min: string) => {
  const a = parse(v);
  const b = parse(min);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
};
const locked = (name: string) => lock.packages[`node_modules/${name}`]?.version ?? "";

const PATCHED = { mongodb: "7.9.0", zod: "4.6.6", vitest: "4.1.12", "@vitest/mocker": "4.1.12" } as const;
const MAJOR = { mongodb: 7, zod: 4, vitest: 4, "@vitest/mocker": 4 } as const;

describe("#5 잠금 버전 — REQ-16, REQ-01", () => {
  it.each(Object.keys(PATCHED) as (keyof typeof PATCHED)[])("1. %s 잠금 버전이 수정 버전 이상이고 같은 메이저다", (name) => {
    const version = locked(name);
    expect(version).not.toBe("");
    expect(atLeast(version, PATCHED[name])).toBe(true);
    expect(parse(version)[0]).toBe(MAJOR[name]);
  });
});

describe("#5 package.json 범위 — REQ-16, REQ-01", () => {
  it("2. mongodb·zod·vitest 범위가 같은 메이저의 caret 범위이고 하한이 수정 버전 이상이다", () => {
    const ranges = {
      mongodb: pkg.dependencies.mongodb,
      zod: pkg.dependencies.zod,
      vitest: pkg.devDependencies.vitest,
    };
    for (const [name, range] of Object.entries(ranges) as [keyof typeof ranges, string][]) {
      expect(range).toMatch(new RegExp(`^\\^${MAJOR[name]}\\.\\d+\\.\\d+$`));
      expect(atLeast(range, PATCHED[name])).toBe(true);
    }
  });

  it("3. 다른 직접 의존성과 scripts는 그대로다", () => {
    const { mongodb, zod, ...deps } = pkg.dependencies;
    const { vitest, ...devDeps } = pkg.devDependencies;
    expect([mongodb, zod, vitest].every(Boolean)).toBe(true);
    expect(deps).toEqual({
      jose: "^6.2.10",
      next: "^16.4.6",
      react: "^19.2.8",
      "react-dom": "^19.2.8",
      "server-only": "^0.0.1",
    });
    expect(devDeps).toEqual({
      "@tailwindcss/postcss": "^4.1.17",
      "@types/node": "24.10.1",
      "@types/react": "^19.2.5",
      "@types/react-dom": "^19.2.3",
      postcss: "^8.5.6",
      tailwindcss: "^4.1.17",
      typescript: "~5.9.3",
    });
    expect(pkg.scripts).toEqual({
      dev: "next dev",
      build: "next build",
      start: "next start",
      lint: "tsc --noEmit",
      test: "vitest run",
      "db:indexes": "node --env-file=.env.local scripts/create-indexes.mjs development",
      "db:indexes:production": "node --env-file=.env.local scripts/create-indexes.mjs production",
    });
  });
});
