// 이슈 #67 인수 테스트(QA): 거래처 화면·메뉴. 기준: docs/specs/67.md 완료 조건 13~19, design/handoff/67.md, design/screens/S-11·S-12.html
// 렌더 도구가 없어 정적 렌더(renderToStaticMarkup)와 소스 검사로 확인한다. 실제 브라우저 확인은 팀장이 배포 뒤 한다.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const path = vi.hoisted(() => ({ value: "/partners/new" }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => path.value }));
vi.mock("@/app/actions/partners", () => ({ savePartnerAction: vi.fn(), deletePartnerAction: vi.fn() }));
vi.mock("@/app/actions/feed", () => ({ loadFeed: vi.fn() }));
vi.mock("@/app/actions/auth", () => ({ logoutAction: vi.fn() }));

import { NAV_LINKS, NavMenu, isCurrentPath } from "@/components/common/NavMenu";
import { Nav } from "@/components/common/Nav";
import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { PartnerRows } from "@/components/partners/PartnerRows";
import { PartnersHead, PartnersNotice, PartnersSkeleton, partnersEmpty } from "@/components/partners/PartnerState";
import { PartnerForm, PartnerFormHead, PartnerFormView } from "@/components/partners/PartnerForm";
import { PartnerFilters } from "@/components/partners/PartnerFilters";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { PARTNER_TEXT, partnerStatusFromAction, toPartnerFormValues } from "@/lib/partners/form";
import type { PartnerDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const html = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>);
const hanbit: PartnerDTO = { id: "a".repeat(24), name: "한빛상사", phone: "02-123-4567", email: "hanbit@example.com", address: "서울 중구" };
const bare: PartnerDTO = { id: "b".repeat(24), name: "바른섬유", phone: null, email: null, address: null };
const empty = { name: "", phone: "", email: "", address: "" };

describe("#67 13 메뉴 (REQ-17)", () => {
  it("NAV_LINKS: 매출 다음에 /partners 거래처, 6개", () => {
    expect(NAV_LINKS.map(([href, label]) => `${href} ${label}`)).toEqual(["/dashboard 대시보드", "/inventory 재고", "/products 제품", "/purchases 매입", "/sales 매출", "/partners 거래처"]);
  });
  it.each(["/partners", "/partners/new", `/partners/${"a".repeat(24)}/edit`])("%s 에서 거래처 메뉴 하나만 선택", (p) => {
    expect(isCurrentPath(p, "/partners")).toBe(true);
    const current = [...html(<NavMenu path={p} />).matchAll(/<a[^>]*aria-current="page"[^>]*>([^<]*)<\/a>/g)];
    expect(current.map((m) => m[1])).toEqual(["거래처"]);
  });
  it("비슷한 경로(/partnersx)는 선택하지 않고, 매출 화면에서는 거래처가 선택되지 않는다", () => {
    expect(isCurrentPath("/partnersx", "/partners")).toBe(false);
    expect(html(<NavMenu path="/sales/new" />)).not.toMatch(/aria-current="page"[^>]*href="\/partners"|href="\/partners"[^>]*aria-current/);
  });
  it("모바일: 아래 메뉴 5칸 유지(거래처 링크 숨김), 위쪽 브랜드 줄에 거래처 진입 버튼", () => {
    path.value = "/partners/new";
    const nav = html(<Nav />);
    expect(nav).toMatch(/<div class="account">.*<a[^>]*class="[^"]*top-link[^"]*"[^>]*href="\/partners"[^>]*>거래처<\/a>.*로그아웃/);
    expect(nav).toMatch(/<a[^>]*aria-current="page"[^>]*top-link[^>]*>거래처|top-link[^>]*aria-current="page"|aria-current="page" class="[^"]*top-link/);
    const css = read("app/globals.css");
    // 760px 미만: 메뉴의 거래처 숨김, 위쪽 버튼 보임 / 760px 이상: 반대
    expect(css).toMatch(/\.menu a\.m-hide\s*\{\s*display:\s*none;?\s*\}/);
    expect(css).toMatch(/@media \(min-width:760px\) \{\s*\.top-link \{ display:none; \}\s*\.menu a\.m-hide \{ display:flex/);
    expect(html(<NavMenu path="/sales" />)).toMatch(/<a class="m-hide"[^>]*href="\/partners">거래처<\/a>/);
  });
});

describe("#67 14~16 S-11 거래처 목록 (REQ-17, REQ-09)", () => {
  it("머리: 제목 거래처, 거래처 등록 → /partners/new / 검색 카드 한 칸", () => {
    expect(html(<PartnersHead />)).toMatch(/<h1>거래처<\/h1>.*href="\/partners\/new".*거래처 등록<\/a>/);
    const filters = html(<PartnerFilters query={{ search: "한빛" }} />);
    expect(filters).toContain('placeholder="이름이나 번호로 검색"');
    expect(filters).toMatch(/name="search"[^>]*value="한빛"|value="한빛"[^>]*name="search"/);
    expect(filters).toContain('href="/partners">조건 초기화</a>');
    expect(filters).toContain('<button type="submit" class="btn btn-primary">검색</button>');
  });
  it("14. 표 열: 이름·거래처 번호·이메일·주소·관리, 빈 칸은 -", () => {
    const rows = html(<PartnerRows items={[hanbit, bare]} />);
    expect([...rows.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => m[1])).toEqual(["이름", "거래처 번호", "이메일", "주소", "관리"]);
    expect(rows).toContain("<td class=\"text\"><b>한빛상사</b></td><td class=\"text\">02-123-4567</td><td class=\"text\">hanbit@example.com</td><td class=\"text wrap\">서울 중구</td>");
    expect(rows).toContain("<td class=\"text\"><b>바른섬유</b></td><td class=\"text\">-</td><td class=\"text\">-</td><td class=\"text wrap\">-</td>");
    expect(rows).toContain(`href="/partners/${bare.id}/edit">수정</a>`);
    // 모바일 카드에도 같은 칸
    expect(rows).toMatch(/<li class="mcard"><div class="mcard-top"><b>바른섬유<\/b><\/div><dl><dt>거래처 번호<\/dt><dd>-<\/dd><dt>이메일<\/dt><dd>-<\/dd><dt>주소<\/dt><dd>-<\/dd><\/dl>/);
  });
  it("15. 빈 목록: 등록 안내 + 거래처 등록 / 검색 결과 없음: 조건 초기화 안내", () => {
    const none = html(<InfiniteFeed kind="partners" query={{}} initial={{ items: [], nextOffset: null }} empty={partnersEmpty({})} />);
    expect(none).toContain(`<h2>${PARTNER_TEXT.emptyTitle}</h2>`);
    expect(none).toContain('href="/partners/new"');
    expect(none).not.toContain("조건 초기화");
    const noResult = html(<InfiniteFeed kind="partners" query={{ search: "없는" }} initial={{ items: [], nextOffset: null }} empty={partnersEmpty({ search: "없는" })} />);
    expect(noResult).toContain(`<h2>${PARTNER_TEXT.noResultTitle}</h2>`);
    expect(noResult).toContain("조건을 초기화해 보세요");
    expect(noResult).toContain('href="/partners">조건 초기화</a>');
    // 공백만 친 검색어는 빈 목록으로 본다
    expect(partnersEmpty({ search: "   " }).title).toBe(PARTNER_TEXT.emptyTitle);
  });
  it("15. 로딩·추가 로딩·마지막·오류 재시도는 공통 목록 상태", () => {
    expect(html(<PartnersSkeleton />)).toContain("불러오는 중…");
    const more = html(<InfiniteFeed kind="partners" query={{}} initial={{ items: [hanbit], nextOffset: 20 }} />);
    expect(more).toContain('<div class="list-footer"><button type="button" class="btn btn-secondary">더 보기</button>');
    const end = html(<InfiniteFeed kind="partners" query={{}} initial={{ items: [hanbit, bare], nextOffset: null }} />);
    expect(end).toContain("마지막 항목까지 모두 보았어요. (총 2개)");
    expect(read("app/(dashboard)/partners/loading.tsx")).toContain("PartnersSkeleton");
    expect(read("app/(dashboard)/partners/error.tsx")).toMatch(/PartnersError[\s\S]*다시 시도/);
    expect(read("app/actions/feed.ts")).toMatch(/kind === "partners"\) return partnerFeed\(query, offset\)/);
  });
  it("16. 삭제는 확인 대화상자, 문장에 지난 거래 이름 유지 안내, 확인 버튼 거래처 삭제", () => {
    expect(PARTNER_TEXT.deleteTitle).toBe("이 거래처를 삭제할까요?");
    expect(PARTNER_TEXT.deleteBody).toBe("지난 거래에 적힌 거래처 이름은 그대로 남아요. 삭제한 거래처는 되살릴 수 없어요.");
    const dialog = html(<ConfirmDialog open title={PARTNER_TEXT.deleteTitle} description={PARTNER_TEXT.deleteBody} confirmLabel={PARTNER_TEXT.deleteConfirm} onCancel={() => {}} onConfirm={() => {}} />);
    expect(dialog).toMatch(/role="(alert)?dialog"/);
    expect(dialog).toContain("지난 거래에 적힌 거래처 이름은 그대로 남아요.");
    expect(dialog).toContain(">거래처 삭제</button>");
    // 목록 행 삭제 버튼은 눌러야 대화상자가 열린다(처음엔 닫힘), 같은 문구를 넘긴다
    expect(html(<PartnerRows items={[hanbit]} />)).not.toMatch(/role="(alert)?dialog"/);
    expect(read("components/partners/PartnerRows.tsx")).toMatch(/ConfirmSubmit title=\{TEXT\.deleteTitle\} message=\{TEXT\.deleteBody\} confirmLabel=\{TEXT\.deleteConfirm\}/);
    expect(read("components/partners/PartnerForm.tsx")).toMatch(/ConfirmDialog open=\{confirmDelete\} title=\{TEXT\.deleteTitle\} description=\{TEXT\.deleteBody\} confirmLabel=\{TEXT\.deleteConfirm\}/);
  });
  it("16·18. 삭제·저장 뒤 목록 안내, 거부되면 오류 안내", () => {
    expect(html(<PartnersNotice query={{ deleted: "1" }} />)).toMatch(/role="status".*거래처를 삭제했어요|거래처를 삭제했어요/);
    expect(html(<PartnersNotice query={{ deleted: "1" }} />)).toContain("a-success");
    expect(html(<PartnersNotice query={{ saved: "1" }} />)).toContain("거래처를 저장했어요");
    expect(html(<PartnersNotice query={{ error: "삭제할 수 없는 거래처입니다." }} />)).toMatch(/a-error.*삭제할 수 없는 거래처입니다\./);
    expect(html(<PartnersNotice query={{}} />)).toBe("");
  });
});

describe("#67 17~19 S-12 거래처 등록·수정 (REQ-17, REQ-10)", () => {
  it("17. * 는 거래처 이름 라벨에만", () => {
    const form = html(<PartnerFormView values={empty} status={{ kind: "idle" }} />);
    const labels = [...form.matchAll(/<label for="partner-(\w+)">([^<]*)(<span aria-hidden="true"> \*<\/span>)?<\/label>/g)].map((m) => `${m[2]}${m[3] ? "*" : ""}`);
    expect(labels).toEqual(["거래처 이름*", "거래처 번호", "이메일", "주소"]);
    expect(form).toContain(">목록으로</button>");
    expect(form).toContain(">거래처 저장</button>");
    expect(form).not.toContain(">삭제</button>");
  });
  it("17. 빈 이름 → 칸 아래 오류, 중복 → 폼 위 서버 오류 Alert, 입력값 유지", () => {
    const invalid = html(<PartnerFormView values={{ ...empty, phone: "010" }} status={{ kind: "invalid", fieldErrors: { name: "거래처 이름은 필수입니다." } }} />);
    expect(invalid).toMatch(/id="partner-name" aria-invalid="true" aria-describedby="partner-name-error"[^>]*\/><p id="partner-name-error" class="msg err">거래처 이름은 필수입니다\.<\/p>/);
    expect(invalid).toMatch(/id="partner-phone"[^>]*value="010"/);
    const dup = partnerStatusFromAction({ error: "같은 이름의 거래처가 이미 있어요." });
    expect(dup).toEqual({ kind: "failed", message: "같은 이름의 거래처가 이미 있어요." });
    const failed = html(<PartnerFormView values={{ ...empty, name: "한빛상사" }} status={dup} />);
    expect(failed.indexOf('role="alert"')).toBeLessThan(failed.indexOf("<section"));
    expect(failed).toMatch(/<div class="alert a-error" role="alert">.*같은 이름의 거래처가 이미 있어요\./);
    expect(failed).toMatch(/id="partner-name"[^>]*value="한빛상사"/);
  });
  it("18. 저장 중: 칸·버튼 막힘, 저장 중 안내", () => {
    const busy = html(<PartnerFormView values={{ ...empty, name: "한빛" }} status={{ kind: "idle" }} pending editing />);
    expect((busy.match(/<input [^>]*disabled=""/g) ?? []).length).toBe(4);
    expect(busy.match(/<button[^>]*>/g)!.every((b) => b.includes('disabled=""'))).toBe(true);
    expect(busy).toContain("저장하고 있어요.");
  });
  it("19. 수정 화면: 기존 값 채움, 삭제 버튼, 머리 거래처 수정", () => {
    expect(toPartnerFormValues(bare)).toEqual({ name: "바른섬유", phone: "", email: "", address: "" });
    const edit = html(<PartnerForm partner={hanbit} />);
    for (const value of ["한빛상사", "02-123-4567", "hanbit@example.com", "서울 중구"]) expect(edit).toContain(`value="${value}"`);
    expect(edit).toContain('<button type="button" class="btn btn-danger">삭제</button>');
    expect(html(<PartnerFormHead editing />)).toContain("<h1>거래처 수정</h1>");
    expect(html(<PartnerFormHead />)).toContain("<h1>거래처 등록</h1>");
  });
  it("다른 폼과 같은 규칙: 저장 전 확인, 저장하지 않고 나가기 확인", () => {
    const source = read("components/partners/PartnerForm.tsx");
    expect(source).toMatch(/checkPartnerForm\(values\)/);
    expect(source).toMatch(/dirty \? setLeaving\(true\)/);
    expect(source).toMatch(/if \(pending \|\| deleting\) return;/);
  });
});
