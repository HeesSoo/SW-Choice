// 이슈 #22 인수 테스트: 공통 ① 디자인 토큰·글꼴·포커스 (Figma v2)
// 기준: docs/specs/22.md 완료 조건. 소스 읽기 검사(app/globals.css, TSX)와 git 비교만 한다.
// "npm run lint / npm test / npm run build 통과"와 "화면 확인"은 QA가 실행 출력으로 판정한다.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const CSS_PATH = "app/globals.css";
const read = (file: string) => readFileSync(join(root, file), "utf8");

// ---------- 기준 값 (docs/specs/22.md "토큰 목록") ----------
const COLOR_TOKENS: Record<string, string> = {
  bg: "#F4F5F2",
  surface: "#FFFFFF",
  surfaceAlt: "#F8F9F6",
  ink: "#24344A",
  muted: "#58677A",
  primary: "#285DA8",
  primaryStrong: "#1F4C8C",
  soft: "#EAF1FB",
  line: "#8291A5",
  divider: "#E2E6EA",
  success: "#25634D",
  successBg: "#EAF4EE",
  warning: "#825613",
  warningBg: "#FFF2D9",
  danger: "#AA4B50",
  dangerBg: "#FBECEE",
  disabledBg: "#E3E7EB",
};
const SIZE_TOKENS: Record<string, string> = {
  control: "52px",
  controlSm: "44px",
  radius: "16px",
  radiusSm: "12px",
  space: "16px",
  sidebar: "240px",
  gapSm: "8px",
  gapMd: "12px",
  gapLg: "24px",
  gapXl: "32px",
  pagePad: "40px",
};
// 스펙 표는 "12개"라고 적혀 있으나 표에 있는 이름은 11개다. 표에 있는 이름을 기준으로 검사한다.
const ALL_TOKEN_NAMES = [...Object.keys(COLOR_TOKENS), ...Object.keys(SIZE_TOKENS)];
const FONT_STACK = ['"Noto Sans KR"', '"Malgun Gothic"', '"Apple SD Gothic Neo"', "sans-serif"];
type TextStyle = { size: string; weight: string; lineHeight: string };
const TEXT_STYLES: Record<string, TextStyle> = {
  title: { size: "30px", weight: "700", lineHeight: "1.3" },
  heading: { size: "20px", weight: "700", lineHeight: "1.6" },
  metric: { size: "32px", weight: "700", lineHeight: "1.3" },
  display: { size: "40px", weight: "700", lineHeight: "1.3" },
  body: { size: "18px", weight: "400", lineHeight: "1.6" },
  "body-strong": { size: "18px", weight: "700", lineHeight: "1.6" },
  button: { size: "18px", weight: "700", lineHeight: "1.6" },
  label: { size: "16px", weight: "400", lineHeight: "1.6" },
  "label-strong": { size: "16px", weight: "700", lineHeight: "1.5" },
};

// ---------- 작은 CSS 파서 ----------
type Decl = { prop: string; value: string };
type Node = { prelude: string; decls: Decl[]; children: Node[] };

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}
function splitTopLevel(text: string, sepChar: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = "";
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth -= 1;
    else if (ch === sepChar && depth === 0) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}
function parseDecls(body: string): Decl[] {
  return splitTopLevel(body, ";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const i = part.indexOf(":");
      const rawProp = part.slice(0, i).trim();
      const prop = rawProp.startsWith("--") ? rawProp : rawProp.toLowerCase();
      return { prop, value: part.slice(i + 1).trim() };
    })
    .filter((d) => d.prop.length > 0);
}
function parseBlocks(css: string): Node[] {
  const nodes: Node[] = [];
  let i = 0;
  let prelude = "";
  let quote: string | null = null;
  while (i < css.length) {
    const ch = css[i];
    if (quote) {
      if (ch === quote) quote = null;
      prelude += ch;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      prelude += ch;
      i += 1;
      continue;
    }
    if (ch === ";") {
      // @import "tailwindcss"; 같은 문장
      if (prelude.trim()) nodes.push({ prelude: prelude.trim(), decls: [], children: [] });
      prelude = "";
      i += 1;
      continue;
    }
    if (ch === "{") {
      let depth = 1;
      let j = i + 1;
      let q: string | null = null;
      while (j < css.length && depth > 0) {
        const c = css[j];
        if (q) {
          if (c === q) q = null;
        } else if (c === '"' || c === "'") q = c;
        else if (c === "{") depth += 1;
        else if (c === "}") depth -= 1;
        j += 1;
      }
      const body = css.slice(i + 1, j - 1);
      const p = prelude.trim();
      const nested = /^@(media|supports|layer|container)\b/i.test(p) || (!p.startsWith("@") && body.includes("{"));
      nodes.push(nested ? { prelude: p, decls: [], children: parseBlocks(body) } : { prelude: p, decls: parseDecls(body), children: [] });
      prelude = "";
      i = j;
      continue;
    }
    prelude += ch;
    i += 1;
  }
  return nodes;
}
function walk(nodes: Node[], visit: (node: Node, inMedia: boolean) => void, inMedia = false): void {
  for (const n of nodes) {
    visit(n, inMedia);
    walk(n.children, visit, inMedia || /^@media\b/i.test(n.prelude));
  }
}
const norm = (v: string) => v.replace(/!important/gi, "").replace(/\s+/g, " ").replace(/\s*,\s*/g, ",").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").trim();
const selectorItems = (prelude: string) => splitTopLevel(prelude, ",").map((s) => s.trim().replace(/\s+/g, " "));

const cssExists = existsSync(join(root, CSS_PATH));
const cssText = cssExists ? stripComments(read(CSS_PATH)) : "";
const ast = parseBlocks(cssText);
const topRules = ast.filter((n) => !n.prelude.startsWith("@"));
const rootDecls = topRules.filter((n) => selectorItems(n.prelude).includes(":root")).flatMap((n) => n.decls);
const themeDecls = ast.filter((n) => /^@theme\b/i.test(n.prelude)).flatMap((n) => n.decls);
const lastValue = (decls: Decl[], prop: string) => [...decls].reverse().find((d) => d.prop === prop)?.value;
const allDecls: { decl: Decl; prelude: string; inMedia: boolean }[] = [];
walk(ast, (n, inMedia) => n.decls.forEach((decl) => allDecls.push({ decl, prelude: n.prelude, inMedia })));
const bodyDecls = topRules.filter((n) => selectorItems(n.prelude).includes("body")).flatMap((n) => n.decls);

// ---------- 파일 목록 ----------
function listFiles(dir: string, filter: (rel: string) => boolean): string[] {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  const out: string[] = [];
  const visit = (p: string) => {
    for (const name of readdirSync(p)) {
      if (name === "node_modules" || name === ".next") continue;
      const full = join(p, name);
      if (statSync(full).isDirectory()) visit(full);
      else {
        const rel = relative(root, full).split(sep).join("/");
        if (filter(rel)) out.push(rel);
      }
    }
  };
  visit(abs);
  return out.sort();
}
const isTest = (rel: string) => /\.(test|spec)\./.test(rel);
// 검사 범위 TSX: app/**/*.tsx, components/{common,products,transactions}/**/*.tsx (레거시 components/*.tsx·테스트 제외)
const SCOPE_TSX = [
  ...listFiles("app", (rel) => rel.endsWith(".tsx") && !isTest(rel)),
  ...["common", "products", "transactions"].flatMap((d) => listFiles(`components/${d}`, (rel) => rel.endsWith(".tsx") && !isTest(rel))),
];
const SOURCE_FILES = [...listFiles("app", (rel) => /\.(css|tsx?|jsx?|mjs)$/.test(rel)), ...listFiles("components", (rel) => /\.(css|tsx?|jsx?|mjs)$/.test(rel))];

// ---------- git 기준(origin/develop과의 merge-base) ----------
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
function tryGit(...args: string[]): string | null {
  try {
    return git(...args);
  } catch {
    return null;
  }
}
const baseRef = ["origin/develop", "develop"].find((ref) => tryGit("rev-parse", "--verify", "--quiet", `${ref}^{commit}`) !== null);
const mergeBase = baseRef ? tryGit("merge-base", "HEAD", baseRef) : null;
const branch = process.env.GITHUB_HEAD_REF || tryGit("rev-parse", "--abbrev-ref", "HEAD") || "";
// 변경 범위 검사는 이 이슈 브랜치에서만 의미가 있다(merge 뒤 다른 이슈 브랜치에서는 건너뜀).
const onIssueBranch = /(^|\/)(feat|fix)\/22-/.test(branch);

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])/i;
const COLOR_FN = /\b(?:rgba?|hsla?)\s*\(/i;

describe("#22 토큰 정의(REQ-12, S-01~S-10)", () => {
  it("REQ-12 app/globals.css가 있고 :root 블록이 있다", () => {
    expect(cssExists).toBe(true);
    expect(rootDecls.length).toBeGreaterThan(0);
  });

  it.each(Object.entries(COLOR_TOKENS))("REQ-12 :root 색 토큰 --%s 값이 %s다", (name, hex) => {
    const value = lastValue(rootDecls, `--${name}`);
    expect(value, `--${name} 정의 없음`).toBeDefined();
    expect(norm(value ?? "").toLowerCase()).toBe(hex.toLowerCase());
  });

  it.each(Object.entries(SIZE_TOKENS))("REQ-12 :root 크기·간격 토큰 --%s 값이 %s다", (name, px) => {
    const value = lastValue(rootDecls, `--${name}`);
    expect(value, `--${name} 정의 없음`).toBeDefined();
    expect(norm(value ?? "").toLowerCase()).toBe(px);
  });

  it("REQ-12 옛 토큰 --brand를 정의·사용하지 않는다(var(--brand) 0건)", () => {
    expect(cssText.match(/--brand(?![\w-])/g) ?? []).toEqual([]);
  });

  it("REQ-12 @theme 블록이 있다", () => {
    expect(ast.some((n) => /^@theme\b/i.test(n.prelude))).toBe(true);
  });

  it.each(Object.keys(COLOR_TOKENS))("REQ-12 @theme에 --color-%s: var(--…)가 있다", (name) => {
    const value = lastValue(themeDecls, `--color-${name}`);
    expect(value, `--color-${name} 없음`).toBeDefined();
    expect(norm(value ?? "")).toBe(`var(--${name})`);
  });

  it("REQ-12 토큰 정의가 app/globals.css 한 곳에만 있다(다른 app/·components/ 파일에 정의 없음)", () => {
    const pattern = new RegExp(`["'\`]?--(${ALL_TOKEN_NAMES.join("|")})["'\`]?\\s*:`);
    const offenders = SOURCE_FILES.filter((f) => f !== CSS_PATH && /\.(css|tsx|ts)$/.test(f) && pattern.test(read(f)));
    expect(offenders).toEqual([]);
  });
});

describe("#22 글꼴·본문(REQ-12, S-01~S-10)", () => {
  const stackNorm = FONT_STACK.join(",");
  const normFont = (v: string) => norm(v).replace(/'/g, '"');

  it("REQ-12 @theme --font-sans가 Noto Sans KR → Malgun Gothic → Apple SD Gothic Neo → sans-serif 순서다", () => {
    const value = lastValue(themeDecls, "--font-sans");
    expect(value, "--font-sans 없음").toBeDefined();
    expect(normFont(value ?? "")).toBe(stackNorm);
  });

  it("REQ-12 body의 font-family가 같은 스택이거나 var(--font-sans)다", () => {
    const value = lastValue(bodyDecls, "font-family");
    expect(value, "body font-family 없음").toBeDefined();
    expect([stackNorm, "var(--font-sans)"]).toContain(normFont(value ?? ""));
  });

  it("REQ-12 app/globals.css에 Arial이 없다", () => {
    expect(/arial/i.test(cssText)).toBe(false);
  });

  it("REQ-12 외부 폰트를 내려받지 않는다(next/font, fonts.googleapis.com, @font-face, @import url( 없음)", () => {
    const pattern = /next\/font|fonts\.googleapis\.com|@font-face|@import\s+url\(/i;
    expect(SOURCE_FILES.filter((f) => pattern.test(read(f)))).toEqual([]);
  });

  it("REQ-12 @import는 \"tailwindcss\"만 쓴다", () => {
    const imports = ast.filter((n) => /^@import\b/i.test(n.prelude)).map((n) => norm(n.prelude).replace(/'/g, '"'));
    expect(imports.filter((p) => p !== '@import "tailwindcss"')).toEqual([]);
  });

  it("REQ-12 body 글자 크기가 18px(또는 var(--text-body))다", () => {
    expect(["18px", "var(--text-body)"]).toContain(norm(lastValue(bodyDecls, "font-size") ?? ""));
  });

  it("REQ-12 body 줄 높이가 160%(1.6, 160%, var(--text-body--line-height))다", () => {
    expect(["1.6", "160%", "var(--text-body--line-height)"]).toContain(norm(lastValue(bodyDecls, "line-height") ?? ""));
  });

  it("REQ-12 어떤 @media 블록에서도 html·body font-size를 18px 밑으로 바꾸지 않는다", () => {
    const offenders = allDecls
      .filter(({ decl, prelude, inMedia }) => inMedia && decl.prop === "font-size" && selectorItems(prelude).some((s) => s === "html" || s === "body"))
      .filter(({ decl }) => {
        const v = norm(decl.value);
        const px = /^(\d+(?:\.\d+)?)px$/.exec(v);
        if (px) return Number(px[1]) < 18;
        return !["var(--text-body)", "inherit", "1rem", "1em", "100%"].includes(v);
      })
      .map(({ decl, prelude }) => `${prelude} { font-size:${decl.value} }`);
    expect(offenders).toEqual([]);
  });

  it("REQ-12 모든 font-size가 16px 이상이다(px ≥ 16, var(--text-*), inherit, em·rem ≥ 1)", () => {
    const ok = (raw: string) => {
      const v = norm(raw);
      if (v === "inherit") return true;
      if (/^var\(--text-[\w-]+\)$/.test(v)) return true;
      const m = /^(\d*\.?\d+)(px|rem|em)$/.exec(v);
      if (!m) return false;
      return m[2] === "px" ? Number(m[1]) >= 16 : Number(m[1]) >= 1;
    };
    const offenders = allDecls.filter(({ decl }) => decl.prop === "font-size" && !ok(decl.value)).map(({ decl, prelude }) => `${prelude} { font-size:${decl.value} }`);
    expect(offenders).toEqual([]);
  });
});

describe("#22 글자 스타일 9개(REQ-12, S-01~S-10)", () => {
  it.each(Object.entries(TEXT_STYLES))("REQ-12 @theme --text-%s 크기가 표 값이다", (name, style) => {
    expect(norm(lastValue(themeDecls, `--text-${name}`) ?? "(없음)")).toBe(style.size);
  });

  it.each(Object.entries(TEXT_STYLES))("REQ-12 @theme --text-%s--font-weight가 표 값이다", (name, style) => {
    expect(norm(lastValue(themeDecls, `--text-${name}--font-weight`) ?? "(없음)")).toBe(style.weight);
  });

  it.each(Object.entries(TEXT_STYLES))("REQ-12 @theme --text-%s--line-height가 표 값이다", (name, style) => {
    expect(norm(lastValue(themeDecls, `--text-${name}--line-height`) ?? "(없음)")).toBe(style.lineHeight);
  });
});

describe("#22 포커스(REQ-12, S-01~S-10)", () => {
  it("REQ-12 전역 :focus-visible 규칙이 outline 3px solid var(--primary)와 outline-offset 2px를 가진다", () => {
    const rules = topRules.filter((n) => selectorItems(n.prelude).some((s) => /^(\*|html \*)?:focus-visible$/.test(s)));
    expect(rules.length, "전역 :focus-visible 규칙 없음").toBeGreaterThan(0);
    const decls = rules.flatMap((n) => n.decls);
    const shorthand = lastValue(decls, "outline");
    const parts = shorthand ? norm(shorthand).split(" ").sort() : [];
    const width = parts.find((p) => /^\d/.test(p)) ?? norm(lastValue(decls, "outline-width") ?? "");
    const style = parts.find((p) => p === "solid") ?? norm(lastValue(decls, "outline-style") ?? "");
    const color = parts.find((p) => p.startsWith("var(")) ?? norm(lastValue(decls, "outline-color") ?? "");
    expect({ width, style, color }).toEqual({ width: "3px", style: "solid", color: "var(--primary)" });
    expect(norm(lastValue(decls, "outline-offset") ?? "")).toBe("2px");
  });

  it("REQ-12 app/globals.css에 outline:0·outline:none·outline-width:0(·outline-style:none)이 없다", () => {
    const offenders = allDecls
      .filter(({ decl }) => {
        const v = norm(decl.value).toLowerCase();
        if (decl.prop === "outline") return /^(0(px)?|none)( |$)/.test(v) || / (none|0(px)?)( |$)/.test(v);
        if (decl.prop === "outline-width") return /^0(px)?$/.test(v);
        if (decl.prop === "outline-style") return v === "none";
        return false;
      })
      .map(({ decl, prelude }) => `${prelude} { ${decl.prop}:${decl.value} }`);
    expect(offenders).toEqual([]);
  });

  it("REQ-12 검사 범위 TSX에 outline-none(focus:·focus-visible: 포함) 클래스가 없다", () => {
    expect(SCOPE_TSX.length).toBeGreaterThan(0);
    expect(SCOPE_TSX.filter((f) => /(^|[\s"'`:])outline-none(?![\w-])/.test(read(f)))).toEqual([]);
  });
});

describe("#22 색 값 직접 사용 금지(REQ-12, S-01~S-10)", () => {
  it("REQ-12 globals.css의 :root 색 토큰 17줄 밖에 hex·rgb(a)·hsl(a) 값이 없다", () => {
    const colorNames = new Set(Object.keys(COLOR_TOKENS).map((n) => `--${n}`));
    const rootSet = new Set(rootDecls);
    const offenders = allDecls
      .filter(({ decl }) => !(rootSet.has(decl) && colorNames.has(decl.prop)))
      .filter(({ decl }) => HEX.test(decl.value) || COLOR_FN.test(decl.value))
      .map(({ decl, prelude }) => `${prelude} { ${decl.prop}:${decl.value} }`);
    // 선언 밖(선택자·at-rule 머리)에 색 함수가 숨어 있지 않은지도 본다
    const preludeOffenders: string[] = [];
    walk(ast, (n) => {
      if (COLOR_FN.test(n.prelude)) preludeOffenders.push(n.prelude);
    });
    expect([...offenders, ...preludeOffenders]).toEqual([]);
  });

  it("REQ-12 검사 범위 TSX에 hex 색 문자열과 rgb(a)·hsl(a)가 없다", () => {
    const hexInTsx = /(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])/i;
    const offenders = SCOPE_TSX.filter((f) => {
      const src = read(f);
      return hexInTsx.test(src) || COLOR_FN.test(src);
    });
    expect(offenders).toEqual([]);
  });

  it("REQ-12 S-04 재고 색상 칩 대체값이 var(--disabledBg)이고 variant.colorCode 우선 동작을 유지한다", () => {
    // #29에서 재고 행이 components/inventory/InventoryRows.tsx로 옮겨졌다.
    const src = read("components/inventory/InventoryRows.tsx");
    expect(src).toMatch(/backgroundColor:\s*variant\.colorCode\s*\?\?\s*["'`]var\(--disabledBg\)["'`]/);
    expect(src).not.toContain("#d1d5db");
  });

  it("REQ-12 검사 범위 TSX에 Tailwind 기본 팔레트 색 클래스가 없다", () => {
    const palette = /(?<![\w-])(?:(?:bg|text|border|ring|outline)-(?:gray|slate|zinc|neutral|stone|red|blue|indigo|green|emerald|amber|yellow)-\d+|bg-white|text-white|bg-black|text-black)(?![\w-])/;
    expect(SCOPE_TSX.filter((f) => palette.test(read(f)))).toEqual([]);
  });
});

describe("#22 기존 동작 유지(REQ-12, S-01~S-10)", () => {
  const scoped = onIssueBranch && mergeBase ? it : it.skip;

  it("REQ-12 기준 브랜치(origin/develop)와의 merge-base를 찾을 수 있다(이슈 브랜치에서)", () => {
    if (!onIssueBranch) return;
    expect(mergeBase, `기준 ref: ${baseRef ?? "없음"}`).toBeTruthy();
  });

  scoped("REQ-12 app/ 아래 page.tsx·layout.tsx·route.ts 목록이 origin/develop과 같다", () => {
    const isRoute = (p: string) => /(^|\/)(page\.tsx|layout\.tsx|route\.ts)$/.test(p);
    const base = git("ls-tree", "-r", "--name-only", mergeBase as string, "--", "app").split("\n").filter(isRoute).sort();
    const now = listFiles("app", isRoute);
    expect(now).toEqual(base);
  });

  scoped("REQ-12 변경 파일이 globals.css·FeedRows.tsx·docs/·design/handoff/·tests/acceptance/22-*.test.ts뿐이다", () => {
    const changed = git("diff", "--name-only", mergeBase as string).split("\n").filter(Boolean);
    const allowed = (p: string) =>
      p === CSS_PATH || p === "components/common/FeedRows.tsx" || p.startsWith("docs/") || p.startsWith("design/handoff/") || /^tests\/acceptance\/22-[^/]+\.test\.ts$/.test(p);
    expect(changed.filter((p) => !allowed(p))).toEqual([]);
  });

  scoped("REQ-12 app/actions/·lib/·types/가 바뀌지 않았다", () => {
    const changed = git("diff", "--name-only", mergeBase as string, "--", "app/actions", "lib", "types").split("\n").filter(Boolean);
    expect(changed).toEqual([]);
  });

  scoped("REQ-12 globals.css의 클래스 선택자가 origin/develop보다 줄지 않았다", () => {
    const classesOf = (css: string) => {
      const set = new Set<string>();
      walk(parseBlocks(stripComments(css)), (n) => {
        if (n.prelude.startsWith("@")) return;
        for (const m of n.prelude.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) set.add(m[1]);
      });
      return set;
    };
    const base = classesOf(git("show", `${mergeBase}:${CSS_PATH}`));
    const now = classesOf(read(CSS_PATH));
    expect([...base].filter((c) => !now.has(c)).sort()).toEqual([]);
  });
});
