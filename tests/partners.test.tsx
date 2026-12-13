// #67 REQ-17 거래처: 검증·규칙·화면(S-11·S-12). 기준: docs/specs/67.md 완료 조건 1~5, 13~19.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/partners/new", notFound: vi.fn() }));
vi.mock("@/app/actions/partners", () => ({ savePartnerAction: vi.fn(), deletePartnerAction: vi.fn() }));
vi.mock("@/app/actions/auth", () => ({ logoutAction: vi.fn() }));

import { NAV_LINKS, NavMenu, isCurrentPath } from "@/components/common/NavMenu";
import { Nav } from "@/components/common/Nav";
import { PartnerFormHead, PartnerFormView } from "@/components/partners/PartnerForm";
import { PartnerRows } from "@/components/partners/PartnerRows";
import { PartnersNotice, partnersEmpty } from "@/components/partners/PartnerState";
import { PartnerFilters } from "@/components/partners/PartnerFilters";
import { checkPartnerForm, dash, partnerStatusFromAction, toPartnerFormValues, PARTNER_TEXT } from "@/lib/partners/form";
import { normalizePartnerName, partnerOptions } from "@/lib/partners/rules";
import { partnerSchema } from "@/lib/validation/schemas";
import type { PartnerDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const issues = (input: unknown) => { const result = partnerSchema.safeParse(input); return result.success ? {} : Object.fromEntries(result.error.issues.map(issue => [issue.path.join("."), issue.message])); };
const hanbit: PartnerDTO = { id: "a".repeat(24), name: "한빛상사", phone: "02-123-4567", email: "hanbit@example.com", address: "서울 중구 을지로 100" };
const haru: PartnerDTO = { id: "b".repeat(24), name: "하루공방", phone: null, email: null, address: null };

describe("거래처 서버 검증 partnerSchema (REQ-17, S-12)", () => {
  it("1. 이름만 있으면 통과하고 번호·이메일·주소는 null", () => {
    for (const blank of ["", "   ", null, undefined]) expect(partnerSchema.parse({ name: "한빛상사", phone: blank, email: blank, address: blank })).toEqual({ name: "한빛상사", phone: null, email: null, address: null });
    expect(partnerSchema.parse({ name: " 한빛상사 " }).name).toBe("한빛상사");
  });
  it("2. 이름이 빈 값·공백뿐·없음이면 거부", () => {
    for (const name of ["", "   ", undefined, null]) expect(issues({ name })).toEqual({ name: "거래처 이름은 필수입니다." });
  });
  it("3. 201자 거부, 200자 통과", () => {
    for (const key of ["name", "phone", "email", "address"]) {
      const long = key === "email" ? `${"a".repeat(195)}@b.co` + "x" : "가".repeat(201);
      expect(long.length).toBe(201);
      expect(issues({ name: "한빛", [key]: long })[key]).toBe("200자 이하로 입력해 주세요.");
    }
    expect(partnerSchema.safeParse({ name: "가".repeat(200), phone: "1".repeat(200), email: `${"a".repeat(195)}@b.co`, address: "주".repeat(200) }).success).toBe(true);
  });
  it("4. 이메일 형식", () => {
    for (const email of ["abc", "a@b", "a b@c.d", "@b.co"]) expect(issues({ name: "한빛", email }).email).toBe("이메일 형식을 확인해 주세요.");
    expect(partnerSchema.parse({ name: "한빛", email: "  a@b.co  " }).email).toBe("a@b.co");
  });
  it("5. 번호는 형식 검사 없음", () => {
    for (const phone of ["010-1234-5678", "(02) 123-4567", "내선 12", "+82 10 1234 5678"]) expect(partnerSchema.parse({ name: "한빛", phone }).phone).toBe(phone);
  });
});

describe("거래처 규칙 (REQ-17, REQ-18)", () => {
  it("정규화 이름: 앞뒤 공백·대소문자 무시", () => {
    expect(normalizePartnerName(" ABC상사 ")).toBe(normalizePartnerName("abc상사"));
    expect(normalizePartnerName("ABC  상사")).toBe("abc 상사");
  });
  it("21. 매출 거래처 칸 선택지: 이름에 친 글자가 든 것만, 설명 줄은 번호", () => {
    expect(partnerOptions([hanbit, haru], "").map(option => option.label)).toEqual(["한빛상사", "하루공방"]);
    expect(partnerOptions([hanbit, haru], " 하루 ")).toEqual([{ value: "하루공방", label: "하루공방", description: undefined }]);
    expect(partnerOptions([hanbit, haru], "123")).toEqual([]); // 번호로는 거르지 않는다(이름만)
    expect(partnerOptions([{ ...hanbit, name: "ABC상사" }], "abc")[0]).toMatchObject({ value: "ABC상사", description: "02-123-4567" });
  });
});

describe("메뉴 (REQ-17, 완료 조건 13)", () => {
  it("13. 매출 다음 6번째 거래처, 등록·수정 화면에서도 선택", () => {
    expect(NAV_LINKS.map(([href, label]) => `${href} ${label}`)).toEqual(["/dashboard 대시보드", "/inventory 재고", "/products 제품", "/purchases 매입", "/sales 매출", "/partners 거래처"]);
    for (const path of ["/partners", "/partners/new", `/partners/${hanbit.id}/edit`]) {
      expect(isCurrentPath(path, "/partners")).toBe(true);
      const current = [...renderToStaticMarkup(<NavMenu path={path} />).matchAll(/<a[^>]*aria-current="page"[^>]*>([^<]*)<\/a>/g)];
      expect(current.map(match => match[1])).toEqual(["거래처"]);
    }
    expect(isCurrentPath("/partnersx", "/partners")).toBe(false);
  });
  it("모바일: 메뉴 6번째는 m-hide(아래 메뉴 5칸 유지), 위쪽 줄에 거래처 버튼", () => {
    expect(renderToStaticMarkup(<NavMenu path="/sales" />)).toContain('<a class="m-hide" href="/partners">거래처</a>');
    const nav = renderToStaticMarkup(<Nav />);
    expect(nav).toContain('<a aria-current="page" class="btn btn-ghost btn-m top-link" href="/partners">거래처</a>');
    expect(nav.indexOf("top-link")).toBeLessThan(nav.indexOf("로그아웃"));
    const css = read("app/globals.css");
    expect(css).toMatch(/\.menu a\.m-hide \{ display:none; \}/);
    expect(css).toMatch(/grid-template-columns:repeat\(5,1fr\)/);
  });
});

describe("S-11 거래처 목록 (REQ-17, REQ-09)", () => {
  it("14. 표 열·빈 칸 -", () => {
    const html = renderToStaticMarkup(<PartnerRows items={[hanbit, haru]} />);
    expect([...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map(match => match[1])).toEqual(["이름", "거래처 번호", "이메일", "주소", "관리"]);
    expect(html).toContain('<td class="text"><b>하루공방</b></td><td class="text">-</td><td class="text">-</td><td class="text wrap">-</td>');
    expect(html).toContain(`href="/partners/${hanbit.id}/edit">수정</a>`);
    expect(html).toContain("<dt>거래처 번호</dt><dd>02-123-4567</dd>");
    expect(dash("  ")).toBe("-");
  });
  it("15. 빈 목록·검색 결과 없음", () => {
    const empty = partnersEmpty({});
    expect(empty.title).toBe("아직 등록한 거래처가 없어요");
    expect(renderToStaticMarkup(<>{empty.action}</>)).toContain('href="/partners/new"');
    const none = partnersEmpty({ search: "한빛" });
    expect(none.title).toBe("조건에 맞는 거래처가 없어요");
    expect(none.description).toBe('"한빛"으로 찾은 거래처가 없어요. 검색어를 바꾸거나 조건을 초기화해 보세요.');
    expect(renderToStaticMarkup(<>{none.action}</>)).toContain('href="/partners">조건 초기화</a>');
    expect(read("app/(dashboard)/partners/page.tsx")).toContain('<InfiniteFeed kind="partners"');
    expect(read("app/(dashboard)/partners/loading.tsx")).toContain("PartnersSkeleton");
    expect(read("app/(dashboard)/partners/error.tsx")).toContain("다시 시도");
  });
  it("검색 카드: 검색어 한 칸 + 조건 초기화 + 검색", () => {
    const html = renderToStaticMarkup(<PartnerFilters query={{ search: "한빛" }} />);
    expect(html).toMatch(/name="search"[^>]*value="한빛"/);
    expect(html).toContain("이름이나 번호로 검색");
    expect(html).toContain('href="/partners">조건 초기화</a><button type="submit" class="btn btn-primary">검색</button>');
  });
  it("16. 삭제는 확인 대화상자를 거치고, 삭제 뒤 안내", () => {
    expect(PARTNER_TEXT.deleteTitle).toBe("이 거래처를 삭제할까요?");
    expect(PARTNER_TEXT.deleteBody).toContain("지난 거래에 적힌 거래처 이름은 그대로 남아요.");
    const rows = read("components/partners/PartnerRows.tsx");
    expect(rows).toContain("<ConfirmSubmit title={TEXT.deleteTitle} message={TEXT.deleteBody} confirmLabel={TEXT.deleteConfirm}>삭제</ConfirmSubmit>");
    expect(renderToStaticMarkup(<PartnerRows items={[hanbit]} />)).toContain('<button type="button" class="btn btn-danger btn-m">삭제</button>');
    expect(renderToStaticMarkup(<PartnersNotice query={{ deleted: "1" }} />)).toContain("거래처를 삭제했어요");
    expect(renderToStaticMarkup(<PartnersNotice query={{ saved: "1" }} />)).toContain("거래처를 저장했어요");
    expect(renderToStaticMarkup(<PartnersNotice query={{ error: "삭제할 수 없는 거래처입니다." }} />)).toContain('role="alert"');
  });
});

describe("S-12 거래처 등록·수정 (REQ-17, REQ-10)", () => {
  const idle = { kind: "idle" } as const;
  it("17. 이름에만 *, 빈 이름 칸 오류, 중복은 폼 위 Alert, 입력값 그대로", () => {
    const html = renderToStaticMarkup(<PartnerFormView values={toPartnerFormValues()} status={idle} />);
    expect((html.match(/<span aria-hidden="true"> \*<\/span>/g) ?? []).length).toBe(1);
    expect(html).toContain('<label for="partner-name">거래처 이름<span aria-hidden="true"> *</span></label>');
    for (const label of ["거래처 번호", "이메일", "주소"]) expect(html).toContain(`>${label}</label>`);
    expect(html).toMatch(/type="tel"/);
    expect(html).toMatch(/type="email"/);
    const blank = checkPartnerForm({ name: " ", phone: "", email: "abc", address: "" });
    expect(blank).toEqual({ ok: false, fieldErrors: { name: "거래처 이름은 필수입니다.", email: "이메일 형식을 확인해 주세요." } });
    if (blank.ok) return;
    const invalid = renderToStaticMarkup(<PartnerFormView values={{ name: " ", phone: "", email: "abc", address: "" }} status={{ kind: "invalid", fieldErrors: blank.fieldErrors }} />);
    expect(invalid).toContain('aria-invalid="true" aria-describedby="partner-name-error"');
    expect(invalid).toContain('<p id="partner-name-error" class="msg err">거래처 이름은 필수입니다.</p>');
    const duplicate = partnerStatusFromAction({ error: "같은 이름의 거래처가 이미 있어요." });
    const failed = renderToStaticMarkup(<PartnerFormView values={{ name: "한빛상사", phone: "1", email: "", address: "" }} status={duplicate} />);
    expect(failed).toContain('role="alert"');
    expect(failed).toContain("같은 이름의 거래처가 이미 있어요.");
    expect(failed).toContain('value="한빛상사"');
    expect(checkPartnerForm({ name: "한빛", phone: "", email: "", address: "" })).toEqual({ ok: true, payload: { name: "한빛", phone: "", email: "", address: "" } });
  });
  it("18. 저장 중 칸·버튼 막힘, 성공 뒤 /partners?saved=1", () => {
    const html = renderToStaticMarkup(<PartnerFormView values={toPartnerFormValues(hanbit)} status={idle} pending />);
    expect((html.match(/<input[^>]*disabled=""/g) ?? []).length).toBe(4);
    expect(html).toContain('<button type="button" class="btn btn-secondary" disabled="">목록으로</button>');
    expect(html).toContain("저장 중…");
    const actions = read("app/actions/partners.ts");
    expect(actions).toContain('redirect("/partners?saved=1")');
    expect(actions).toContain('redirect("/partners?deleted=1")');
  });
  it("19. 수정 화면: 기존 값, 삭제 버튼, 없는 ID는 찾을 수 없음", () => {
    const html = renderToStaticMarkup(<PartnerFormView values={toPartnerFormValues(hanbit)} status={idle} editing />);
    for (const value of ["한빛상사", "02-123-4567", "hanbit@example.com", "서울 중구 을지로 100"]) expect(html).toContain(`value="${value}"`);
    expect(html).toContain('<button type="button" class="btn btn-danger">삭제</button>');
    expect(renderToStaticMarkup(<PartnerFormView values={toPartnerFormValues()} status={idle} />)).not.toContain(">삭제</button>");
    expect(renderToStaticMarkup(<PartnerFormHead editing />)).toContain("<h1>거래처 수정</h1>");
    const edit = read("app/(dashboard)/partners/[id]/edit/page.tsx");
    expect(edit).toContain("requireSession()");
    expect(edit).toContain("if (!partner) notFound();");
  });
});
