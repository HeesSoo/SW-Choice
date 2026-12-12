// 이슈 #12 인수 테스트: v0.1 인계 메모. 기준: docs/specs/12.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const handoff = read("docs/HANDOFF.md");
const HEADINGS = ["실행 방법", "폴더 구조와 주요 파일", "완성된 요구사항 (REQ ID)", "미완성·알려진 문제", "문서와 달라진 점과 이유", "다음에 하면 좋을 일"];

function section(title: string) {
  const start = handoff.indexOf(`## ${title}`);
  if (start < 0) return "";
  const rest = handoff.slice(start + title.length + 3);
  const end = rest.search(/\n## /);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

describe("#12 인계 메모 — REQ-01, REQ-03", () => {
  it("1. 6개 목차가 모두 있고 비어 있지 않다", () => {
    for (const title of HEADINGS) expect(section(title).length, title).toBeGreaterThan(20);
  });
  it("2. 완성된 요구사항이 REQ ID로 적혀 있고 prd.md에 있다", () => {
    const ids = [...new Set(section("완성된 요구사항 (REQ ID)").match(/REQ-\d{2}/g) ?? [])];
    expect(ids.length).toBeGreaterThanOrEqual(10);
    const prd = read("docs/prd.md");
    for (const id of ids) expect(prd, id).toContain(`| ${id} |`);
  });
  it("3. 미검증 목록에 [DB]·[화면] 항목과 확인 명령이 있다", () => {
    const open = section("미완성·알려진 문제");
    expect(open).toContain("[DB]");
    expect(open).toContain("[화면]");
    expect(handoff).toContain("SWCHOICE_DB_CHECK=1");
    expect(handoff).toContain("SWCHOICE_STOCK_CHECK=1");
    for (const word of ["offset", "레거시", "UTC 00:00"]) expect(handoff, word).toContain(word);
  });
  it("4. 비밀값이 없다", () => {
    expect(handoff).not.toMatch(/mongodb(\+srv)?:\/\/[^\s:@/]+:[^\s@]+@/);
    expect(handoff).not.toMatch(/(SESSION_SECRET|LOGIN_PASSWORD|LOGIN_ID|MONGODB_URI)\s*=\s*\S/);
    expect(handoff).not.toMatch(/\b[0-9a-f]{32,}\b/i);
  });
});
