// 이슈 #26 인수 테스트: 공통 ⑤ 입력 도구 Combobox·Calendar. 기준: docs/specs/26.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ComboList, Combobox, filterOptions, moveActive } from "@/components/common/Combobox";
import { CalendarInput, CalendarPanel, calendarKey, monthGrid, shiftDate, shiftMonth, todayValue } from "@/components/common/CalendarInput";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const css = read("app/globals.css");
const noop = () => {};
const options = [
  { value: "a", label: "데일리 타월", description: "SW Choice · 40×80cm" },
  { value: "b", label: "호텔 타월", description: "SW Choice · 50×100cm" },
  { value: "c", label: "코튼 에코백", description: "바른섬유 · 35×40cm" },
];

describe("1 닫힌 Combobox (REQ-12)", () => {
  it("role·aria·모양·placeholder", () => {
    const html = renderToStaticMarkup(<Combobox name="productId" options={options} placeholder="제품을 검색하세요" />);
    expect(html).toMatch(/<button[^>]*class="control combo"/);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/aria-controls="[^"]+"/);
    expect(html).toMatch(/<span class="placeholder">제품을 검색하세요<\/span>/);
    expect(html).toMatch(/<svg[^>]*class="ic control-icon"/);
    expect(html).toContain('<input type="hidden" name="productId" value=""/>');
  });
  it("고른 값은 라벨로 보인다", () => {
    const html = renderToStaticMarkup(<Combobox name="p" options={options} defaultValue="b" />);
    expect(html).toContain("<span>호텔 타월</span>");
    expect(html).toContain('value="b"');
  });
  it("disabled·invalid·id·describedBy", () => {
    const html = renderToStaticMarkup(<Combobox name="v" options={[]} disabled invalid id="variant" describedBy="variant-error" />);
    expect(html).toMatch(/<button[^>]*disabled=""/);
    expect(html).toContain('class="control combo err"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('id="variant"');
    expect(html).toContain('aria-describedby="variant-error"');
  });
});

describe("2 ComboList (REQ-12)", () => {
  const html = renderToStaticMarkup(<ComboList id="L" options={options} selectedValue="a" active={1} note="비활성 제품은 목록에 나오지 않아요." onPick={noop} />);
  it("listbox·option·aria-selected", () => {
    expect(html).toMatch(/<ul[^>]*class="opts"[^>]*role="listbox"|<ul[^>]*role="listbox"/);
    expect((html.match(/role="option"/g) ?? []).length).toBe(3);
    expect(html).toMatch(/id="L-0" role="option" aria-selected="true"/);
    expect(html).toMatch(/id="L-1" role="option" aria-selected="false" class="opt active"/);
  });
  it("고른 항목 체크, 설명 줄, 안내", () => {
    expect((html.match(/<svg/g) ?? []).length).toBe(1);
    expect(html).toContain("<small>SW Choice · 40×80cm</small>");
    expect(html).toContain("비활성 제품은 목록에 나오지 않아요.");
  });
  it("결과 없음", () => {
    expect(renderToStaticMarkup(<ComboList id="L" options={[]} selectedValue="" active={0} onPick={noop} />)).toContain("검색 결과가 없어요");
  });
});

describe("3 filterOptions·moveActive (REQ-07)", () => {
  it("이름·설명 검색, 공백·대소문자 무시", () => {
    expect(filterOptions(options, " 타월 ").map((o) => o.value)).toEqual(["a", "b"]);
    expect(filterOptions(options, "바른").map((o) => o.value)).toEqual(["c"]);
    expect(filterOptions(options, "sw choice").map((o) => o.value)).toEqual(["a", "b"]);
    expect(filterOptions(options, "")).toHaveLength(3);
  });
  it("방향키·Home·End, 범위 안", () => {
    expect(moveActive(0, "ArrowDown", 3)).toBe(1);
    expect(moveActive(2, "ArrowDown", 3)).toBe(2);
    expect(moveActive(0, "ArrowUp", 3)).toBe(0);
    expect(moveActive(1, "Home", 3)).toBe(0);
    expect(moveActive(0, "End", 3)).toBe(2);
    expect(moveActive(0, "a", 3)).toBeNull();
    expect(moveActive(0, "ArrowDown", 0)).toBeNull();
  });
});

describe("4 Combobox 키보드 소스 (REQ-12)", () => {
  const src = read("components/common/Combobox.tsx");
  it("Escape·Enter·aria-activedescendant, 트리거 키 처리", () => {
    expect(src).toContain('"Escape"');
    expect(src).toContain('"Enter"');
    expect(src).toContain("aria-activedescendant");
    expect(src).toMatch(/<button[^]*?onKeyDown=\{keys\}/);
  });
});

describe("5 닫힌 Calendar (REQ-12)", () => {
  it("dialog 팝업, 달력 아이콘, 한국어 날짜", () => {
    const html = renderToStaticMarkup(<CalendarInput name="date" defaultValue="2026-12-12" />);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('class="control combo"');
    expect(html).toContain("<span>2026년 12월 12일</span>");
    expect(html).toMatch(/<svg[^>]*class="ic control-icon"[^>]*>.*<rect/);
    expect(html).toContain('value="2026-12-12"');
  });
  it("빈 값은 placeholder", () => {
    expect(renderToStaticMarkup(<CalendarInput name="start" placeholder="시작일" />)).toContain('<span class="placeholder">시작일</span>');
  });
});

describe("6 CalendarPanel (REQ-12)", () => {
  const html = renderToStaticMarkup(<CalendarPanel focused="2026-12-15" selected="2026-12-12" today="2026-12-10" onPick={noop} onFocusDate={noop} onClear={noop} />);
  it("dialog·grid·머리글", () => {
    expect(html).toMatch(/class="cal" role="dialog"/);
    expect(html).toContain('role="grid"');
    expect(html).toContain("2026년 12월");
    expect(html).toMatch(/<th scope="col" class="sun">일<\/th>/);
    expect(html).toMatch(/<th scope="col" class="sat">토<\/th>/);
    expect(html).toContain('aria-label="이전 달"');
    expect(html).toContain('aria-label="다음 달"');
  });
  it("42칸, 다른 달·오늘·고른 날·포커스", () => {
    expect((html.match(/<td>/g) ?? []).length).toBe(42);
    expect(html).toMatch(/class="out"[^>]*aria-label="2026년 11월 29일"/);
    expect(html).toMatch(/tabindex="-1" class="today" aria-selected="false" aria-current="date" aria-label="2026년 12월 10일"/);
    expect(html).toMatch(/aria-selected="true"[^>]*aria-label="2026년 12월 12일"/);
    expect((html.match(/tabindex="0"/g) ?? []).length).toBe(1);
    expect(html).toMatch(/tabindex="0"[^>]*aria-label="2026년 12월 15일"/);
    expect(html).toContain(">초기화</button>");
    expect(html).toContain(">오늘</button>");
  });
});

describe("7 날짜 함수 (REQ-07)", () => {
  it("monthGrid: 일요일 시작 42칸", () => {
    const grid = monthGrid("2026-12");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-29");
    expect(grid[2]).toBe("2026-12-01");
    expect(grid[41]).toBe("2027-01-09");
    expect(monthGrid("2028-02")).toContain("2028-02-29");
  });
  it("shiftDate·shiftMonth(말일 보정)", () => {
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftMonth("2026-01-31", 1)).toBe("2026-02-28");
    expect(shiftMonth("2026-01-15", -1)).toBe("2025-12-15");
  });
  it("calendarKey", () => {
    expect(calendarKey("2026-12-12", "ArrowRight")).toBe("2026-12-13");
    expect(calendarKey("2026-12-12", "ArrowLeft")).toBe("2026-12-11");
    expect(calendarKey("2026-12-12", "ArrowDown")).toBe("2026-12-19");
    expect(calendarKey("2026-12-12", "ArrowUp")).toBe("2026-12-05");
    expect(calendarKey("2026-12-12", "PageDown")).toBe("2027-01-12");
    expect(calendarKey("2026-12-12", "PageUp")).toBe("2026-11-12");
    expect(calendarKey("2026-12-12", "Home")).toBe("2026-12-06");
    expect(calendarKey("2026-12-12", "End")).toBe("2026-12-12");
    expect(calendarKey("2026-12-12", "x")).toBeNull();
  });
  it("todayValue는 서울 기준", () => {
    expect(todayValue(new Date("2026-12-12T14:59:59Z"))).toBe("2026-12-12");
    expect(todayValue(new Date("2026-12-12T15:00:00Z"))).toBe("2026-12-13");
  });
  it("Calendar가 서울 날짜 함수를 쓴다", () => {
    expect(read("components/common/CalendarInput.tsx")).toContain("seoulDateValue");
  });
});

describe("8 CSS (REQ-12)", () => {
  it("새 규칙이 있다", () => {
    expect(css).toMatch(/\.control\.combo\s*\{[^}]*display:\s*flex/);
    expect(css).toMatch(/\.control\.combo\[aria-expanded=true\]\s*\{[^}]*var\(--primary\)/);
    expect(css).toMatch(/\.popover\s*\{[^}]*position:\s*absolute/);
    expect(css).toMatch(/\.opt\[aria-selected=true\]\s*\{[^}]*var\(--soft\)/);
    expect(css).toMatch(/\.cal td button\[aria-selected=true\]\s*\{[^}]*var\(--primary\)/);
    expect(css).toMatch(/\.opt\s*\{[^}]*font-size:\s*var\(--text-body\)/);
    expect(css).toMatch(/\.cal td button\s*\{[^}]*font-size:\s*var\(--text-body\)/);
  });
  it("옛 규칙이 없다", () => {
    expect(css).not.toContain(".combo-trigger");
    expect(css).not.toMatch(/\.calendar-(trigger|popover|header|days|week|footer)/);
    expect(css).not.toContain(".combo-options");
  });
});
