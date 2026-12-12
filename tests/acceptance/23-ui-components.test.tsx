// 이슈 #23 인수 테스트: 공통 ② 기본 컴포넌트 Button·Field·Badge·Alert·Checkbox
// 기준: docs/specs/23.md 완료 조건. renderToStaticMarkup으로 그린 HTML과 app/globals.css 소스를 검사한다.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, ButtonLink } from "@/components/ui/Button";
import { DateField, SelectField, TextareaField, TextField } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Checkbox } from "@/components/ui/Checkbox";

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), "utf8");
const css = read("app/globals.css");
const html = (node: React.ReactElement) => renderToStaticMarkup(node);
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const found = [...css.matchAll(new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]);
  return found.join(";");
};
const classOf = (markup: string) => /class="([^"]*)"/.exec(markup)?.[1].split(/\s+/) ?? [];

describe("1~3 Button", () => {
  it.each(["primary", "secondary", "danger", "ghost"] as const)("%s 변형 클래스", (variant) => {
    expect(classOf(html(<Button variant={variant}>저장</Button>))).toEqual(expect.arrayContaining(["btn", `btn-${variant}`]));
    expect(classOf(html(<Button variant={variant} size="M">저장</Button>))).toEqual(expect.arrayContaining(["btn", `btn-${variant}`, "btn-m"]));
  });
  it("기본은 primary·L·type=button", () => {
    const markup = html(<Button>저장</Button>);
    expect(markup).toMatch(/^<button[^>]*type="button"/);
    expect(classOf(markup)).toContain("btn-primary");
    expect(classOf(markup)).not.toContain("btn-m");
    expect(markup).toContain("저장");
  });
  it("disabled면 disabled 속성", () => {
    expect(html(<Button disabled>저장</Button>)).toMatch(/<button[^>]*disabled=""/);
  });
  it("loading이면 disabled + aria-busy + 스피너", () => {
    const markup = html(<Button loading>저장</Button>);
    expect(markup).toMatch(/<button[^>]*disabled=""/);
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toMatch(/class="spin"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*class="spin"/);
  });
  it("icon을 함께 그린다", () => {
    expect(html(<Button icon={<svg data-icon="plus" />}>추가</Button>)).toContain('data-icon="plus"');
  });
  it("ButtonLink는 a href + 같은 클래스", () => {
    const markup = html(<ButtonLink href="/products/new" variant="secondary" size="M">제품 등록</ButtonLink>);
    expect(markup).toMatch(/^<a[^>]*href="\/products\/new"/);
    expect(classOf(markup)).toEqual(expect.arrayContaining(["btn", "btn-secondary", "btn-m"]));
  });
});

describe("4 Button CSS", () => {
  it(".btn 높이 --control, .btn-m 높이 --controlSm", () => {
    expect(rule(".btn")).toMatch(/min-height:\s*var\(--control\)/);
    expect(rule(".btn-m")).toMatch(/min-height:\s*var\(--controlSm\)/);
  });
  it("Disabled는 회색(disabledBg + muted), opacity 없음, 빨강 아님", () => {
    const disabled = rule(".btn:disabled");
    expect(disabled).toMatch(/background:\s*var\(--disabledBg\)/);
    expect(disabled).toMatch(/color:\s*var\(--muted\)/);
    expect(disabled).not.toMatch(/opacity/);
    expect(disabled).not.toMatch(/--danger/);
  });
  it("Danger는 --danger 배경", () => {
    expect(rule(".btn-danger")).toMatch(/background:\s*var\(--danger\)/);
  });
});

describe("5~7 Field", () => {
  it.each([
    ["Text", <TextField key="t" id="name" name="name" label="제품명" required />],
    ["Textarea", <TextareaField key="a" id="name" name="name" label="제품명" required />],
    ["Select", <SelectField key="s" id="name" name="name" label="제품명" required options={[{ value: "a", label: "A" }]} />],
    ["Date", <DateField key="d" id="name" name="name" label="제품명" required />],
  ])("%s: label for ↔ id, 필수 *", (_, node) => {
    const markup = html(node);
    expect(markup).toMatch(/<label[^>]*for="name"/);
    expect(markup).toMatch(/<(input|textarea|select)[^>]*id="name"/);
    expect(markup).toMatch(/<label[^>]*>[^<]*제품명[\s\S]*\*[\s\S]*<\/label>/);
  });
  it("오류: aria-invalid + aria-describedby → 오류 문단", () => {
    const markup = html(<TextField id="qty" name="qty" label="수량" error="수량은 1 이상이어야 합니다." help="정수로 입력" />);
    expect(markup).toContain('aria-invalid="true"');
    const describedBy = /aria-describedby="([^"]+)"/.exec(markup)?.[1].split(" ") ?? [];
    expect(describedBy.length).toBeGreaterThanOrEqual(2);
    for (const id of describedBy) expect(markup).toContain(`id="${id}"`);
    expect(markup).toMatch(new RegExp(`<p[^>]*id="(${describedBy.join("|")})"[^>]*>수량은 1 이상이어야 합니다\\.</p>`));
    expect(markup).toMatch(/class="msg err"/);
  });
  it("오류가 없으면 aria-invalid 없음", () => {
    expect(html(<TextField id="qty" name="qty" label="수량" />)).not.toContain("aria-invalid");
  });
  it("Disabled는 disabled 속성", () => {
    expect(html(<TextField id="qty" name="qty" label="수량" disabled />)).toMatch(/<input[^>]*disabled=""/);
  });
  it("Select·Date는 aria-hidden 아이콘", () => {
    expect(html(<SelectField id="s" name="s" label="상태" options={[]} />)).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html(<DateField id="d" name="d" label="거래일" />)).toMatch(/<svg[^>]*aria-hidden="true"/);
  });
});

describe("8 Badge", () => {
  it.each(["success", "warning", "danger", "neutral", "info"] as const)("%s", (tone) => {
    const markup = html(<Badge tone={tone}>정상</Badge>);
    expect(classOf(markup)).toEqual(expect.arrayContaining(["badge", `b-${tone}`]));
    expect(markup).toContain("정상");
  });
});

describe("9 Alert", () => {
  it("error는 role=alert", () => {
    const markup = html(<Alert tone="error" title="저장하지 못했습니다">다시 시도해 주세요.</Alert>);
    expect(markup).toContain('role="alert"');
    expect(classOf(markup)).toEqual(expect.arrayContaining(["alert", "a-error"]));
    expect(markup).toContain("저장하지 못했습니다");
    expect(markup).toContain("다시 시도해 주세요.");
  });
  it.each(["info", "success", "warning"] as const)("%s는 role=status", (tone) => {
    const markup = html(<Alert tone={tone}>완료</Alert>);
    expect(markup).toContain('role="status"');
    expect(classOf(markup)).toContain(`a-${tone}`);
  });
});

describe("10 Checkbox", () => {
  it("label.check 안에 checkbox와 글자", () => {
    const markup = html(<Checkbox name="isActive" label="활성 제품" defaultChecked />);
    expect(markup).toMatch(/^<label[^>]*class="check"[^>]*>[\s\S]*<input[^>]*type="checkbox"[\s\S]*활성 제품[\s\S]*<\/label>$/);
  });
  it("체크 상태 배경 --primary", () => {
    expect(rule(".check input:checked")).toMatch(/background:\s*var\(--primary\)/);
  });
});

describe("11~12 소스", () => {
  it("SubmitButton이 ui/Button과 useFormStatus를 쓴다", () => {
    const source = read("components/common/SubmitButton.tsx");
    expect(source).toMatch(/from\s+["']@\/components\/ui\/Button["']/);
    expect(source).toContain("useFormStatus");
  });
  it("components/ui/에 색 값 직접 사용 없음", () => {
    const dir = join(root, "components/ui");
    for (const file of readdirSync(dir)) {
      const source = readFileSync(join(dir, file), "utf8");
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    }
  });
});
