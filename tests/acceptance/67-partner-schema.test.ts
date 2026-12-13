// 이슈 #67 인수 테스트(QA): 거래처 서버 검증·인덱스. 기준: docs/specs/67.md 완료 조건 1~5, 43
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { partnerSchema } from "@/lib/validation/schemas";
import { checkPartnerForm } from "@/lib/partners/form";
import { normalizePartnerName } from "@/lib/partners/rules";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const parse = (input: unknown) => partnerSchema.safeParse(input);
const messages = (input: unknown) => { const r = parse(input); return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}:${i.message}`); };
const LONG = "가".repeat(201); const MAX = "가".repeat(200);

describe("#67 거래처 서버 검증 (REQ-17, S-12)", () => {
  it("1. 이름만 있고 번호·이메일·주소가 빈 값·null·없음이면 통과, 세 칸은 null", () => {
    for (const rest of [{ phone: "", email: "", address: "" }, { phone: null, email: null, address: null }, {}, { phone: "   ", email: "  ", address: " " }]) {
      const r = parse({ name: "한빛상사", ...rest });
      expect(r.success).toBe(true);
      if (r.success) expect(r.data).toEqual({ name: "한빛상사", phone: null, email: null, address: null });
    }
  });
  it("2. 이름이 빈 값·공백뿐·없음·null이면 거부, 문구 `거래처 이름은 필수입니다.`", () => {
    for (const input of [{ name: "" }, { name: "   " }, {}, { name: null }]) expect(messages(input)).toContain("name:거래처 이름은 필수입니다.");
  });
  it("2 경계. 이름 앞뒤 공백은 정리해 저장", () => {
    const r = parse({ name: "  한빛상사  " });
    expect(r.success && r.data.name).toBe("한빛상사");
  });
  it("3. 이름·번호·이메일·주소 중 201자가 있으면 `200자 이하로 입력해 주세요.`, 200자는 통과", () => {
    expect(messages({ name: LONG })).toContain("name:200자 이하로 입력해 주세요.");
    expect(messages({ name: "a", phone: LONG })).toContain("phone:200자 이하로 입력해 주세요.");
    expect(messages({ name: "a", address: LONG })).toContain("address:200자 이하로 입력해 주세요.");
    const longEmail = `${"a".repeat(195)}@b.com`; // 201자
    expect(longEmail).toHaveLength(201);
    expect(messages({ name: "a", email: longEmail })).toContain("email:200자 이하로 입력해 주세요.");
    expect(parse({ name: MAX, phone: MAX, address: MAX, email: `${"a".repeat(194)}@b.com` }).success).toBe(true);
    // 앞뒤 공백은 길이에 넣지 않는다(정리 후 200자)
    expect(parse({ name: ` ${MAX} ` }).success).toBe(true);
  });
  it("4. 이메일 `abc`·`a@b`·공백 섞임은 거부, `a@b.co`는 통과, 앞뒤 공백 정리", () => {
    for (const email of ["abc", "a@b", "a b@c.co", "@b.co", "a@.co"]) expect(messages({ name: "a", email })).toContain("email:이메일 형식을 확인해 주세요.");
    const r = parse({ name: "a", email: "  a@b.co  " });
    expect(r.success && r.data.email).toBe("a@b.co");
  });
  it("5. 번호는 형식과 상관없이 통과", () => {
    for (const phone of ["010-1234-5678", "(02) 123-4567", "+82 10 1234 5678", "내선 12"]) {
      const r = parse({ name: "a", phone });
      expect(r.success && r.data.phone).toBe(phone);
    }
  });
  it("1~4 화면 확인(checkPartnerForm)도 서버와 같은 규칙, 칸별 첫 메시지", () => {
    expect(checkPartnerForm({ name: " ", phone: "", email: "abc", address: LONG })).toEqual({ ok: false, fieldErrors: { name: "거래처 이름은 필수입니다.", email: "이메일 형식을 확인해 주세요.", address: "200자 이하로 입력해 주세요." } });
    expect(checkPartnerForm({ name: "한빛", phone: "", email: "", address: "" }).ok).toBe(true);
  });
  it("7 규칙. 중복 확인용 이름: 공백·대소문자 무시", () => {
    expect(normalizePartnerName(" ABC상사 ")).toBe(normalizePartnerName("abc상사"));
    expect(normalizePartnerName("ABC상사")).toBe("abc상사");
    expect(normalizePartnerName("한빛상사")).not.toBe(normalizePartnerName("한빛 상사2"));
  });
});

describe("#67 43 인덱스 스크립트 (REQ-13)", () => {
  const script = read("scripts/create-indexes.mjs");
  it("partners normalizedName 유니크, name+_id 한국어 collation", () => {
    expect(script).toMatch(/collection\("partners"\)\.createIndex\(\{ normalizedName: 1 \}, \{[^}]*unique: true/);
    expect(script).toMatch(/collection\("partners"\)\.createIndex\(\{ name: 1, _id: 1 \}, \{[^}]*collation: \{ locale: "ko" \}/);
  });
  it("반복 실행 안전: createIndex(이미 있으면 그대로)만 쓰고 dropIndex·삭제가 없다, 이름을 고정", () => {
    expect(script).not.toMatch(/dropIndex|drop\(|deleteMany|remove\(/);
    expect(script).toMatch(/partners"\)\.createIndex\([^)]*name: "partner_name_unique"/);
    expect(script).toMatch(/partners"\)\.createIndex\([^)]*name: "partner_feed_name_ko"/);
  });
});
