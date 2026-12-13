// 이슈 #67 인수 테스트(QA): 거래처 DAL·서버 동작. 기준: docs/specs/67.md 완료 조건 6~12, 19([DB]는 가짜 메모리 DB로 확인)
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId, type Document } from "mongodb";
import { fakeDb, type Calls } from "./67-fake-db";

const state = vi.hoisted(() => ({ session: true, redirects: [] as string[], revalidated: [] as string[], notFound: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => db }));
vi.mock("@/lib/auth/session", () => ({ requireSession: async () => { if (!state.session) throw new Error("REDIRECT:/login"); return { userId: "u" }; } }));
vi.mock("next/cache", () => ({ revalidatePath: (path: string) => { state.revalidated.push(path); } }));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => { state.redirects.push(href); throw new Error(`REDIRECT:${href}`); },
  notFound: () => { state.notFound++; throw new Error("NOT_FOUND"); },
}));

import { deletePartner, getPartner, listPartners, partnerFeed, savePartner } from "@/lib/dal/partners";
import { deletePartnerAction, savePartnerAction } from "@/app/actions/partners";
import EditPartnerPage from "@/app/(dashboard)/partners/[id]/edit/page";

let store: Record<string, Document[]> = {};
let calls: Calls = [];
let db = fakeDb(store, calls);
beforeEach(() => {
  store = { partners: [], sales: [] }; calls = []; db = fakeDb(store, calls);
  state.session = true; state.redirects = []; state.revalidated = []; state.notFound = 0;
});
const input = (name: string, extra: Partial<{ phone: string | null; email: string | null; address: string | null }> = {}) => ({ name, phone: null, email: null, address: null, ...extra });
const form = (payload: unknown, id = "") => { const f = new FormData(); f.set("payload", JSON.stringify(payload)); f.set("id", id); return f; };
const writes = () => calls.filter((c) => ["insertOne", "updateOne", "deleteOne"].includes(c.op));

describe("#67 거래처 DAL (REQ-17)", () => {
  it("6. 새 거래처 저장: normalizedName·createdAt·updatedAt, ID를 돌려준다", async () => {
    const id = await savePartner(input("ABC상사", { phone: "02-1", email: "a@b.co", address: "서울" }));
    expect(id).toMatch(/^[a-f\d]{24}$/);
    const doc = store.partners[0];
    expect(doc._id.toHexString()).toBe(id);
    expect(doc).toMatchObject({ name: "ABC상사", normalizedName: "abc상사", phone: "02-1", email: "a@b.co", address: "서울" });
    expect(doc.createdAt).toBeInstanceOf(Date);
    expect(doc.updatedAt).toBeInstanceOf(Date);
  });
  it("7. 공백·대소문자만 다른 같은 이름은 거부, 자기 자신 이름 그대로 수정은 통과", async () => {
    const id = await savePartner(input("abc상사"));
    await expect(savePartner(input("ABC상사"))).rejects.toThrow("같은 이름의 거래처가 이미 있어요.");
    // 서버 동작이 이름을 trim한 뒤 부르므로 " ABC상사 "는 스키마 → DAL 경로로 본다
    await savePartnerAction({}, form({ name: " ABC상사 " }));
    expect(store.partners).toHaveLength(1);
    await expect(savePartner(input("abc상사", { phone: "010" }), id)).resolves.toBe(id);
    expect(store.partners[0].phone).toBe("010");
    // 다른 거래처를 같은 이름으로 고치면 거부
    const other = await savePartner(input("한빛상사"));
    await expect(savePartner(input("ABC상사"), other)).rejects.toThrow("같은 이름의 거래처가 이미 있어요.");
  });
  it("8. 수정하면 칸이 바뀌고, 그 이름이 적힌 기존 매출 customerName은 그대로", async () => {
    const id = await savePartner(input("한빛상사"));
    store.sales.push({ _id: new ObjectId(), customerName: "한빛상사", status: "ACTIVE" });
    await savePartner(input("한빛물산", { address: "부산" }), id);
    expect(store.partners[0]).toMatchObject({ name: "한빛물산", normalizedName: "한빛물산", address: "부산" });
    expect(store.sales[0].customerName).toBe("한빛상사");
    expect(writes().every((c) => c.name === "partners")).toBe(true);
  });
  it("8 경계. 없는 ID 수정은 `수정할 수 없는 거래처입니다.`", async () => {
    await expect(savePartner(input("가"), new ObjectId().toHexString())).rejects.toThrow("수정할 수 없는 거래처입니다.");
    await expect(savePartner(input("가"), "bad-id")).rejects.toThrow("수정할 수 없는 거래처입니다.");
  });
  it("9. 삭제 뒤 getPartner는 null, 기존 매출 customerName 그대로, 없는 ID·이미 지운 ID 삭제는 거부", async () => {
    const id = await savePartner(input("한빛상사"));
    store.sales.push({ _id: new ObjectId(), customerName: "한빛상사", status: "ACTIVE" });
    await deletePartner(id);
    expect(await getPartner(id)).toBeNull();
    expect(store.sales[0].customerName).toBe("한빛상사");
    await expect(deletePartner(id)).rejects.toThrow("삭제할 수 없는 거래처입니다.");
    await expect(deletePartner("zzz")).rejects.toThrow("삭제할 수 없는 거래처입니다.");
  });
  it("10. getPartner: 잘못된 ID면 DB를 부르지 않고 null, 맞는 ID면 DTO", async () => {
    for (const bad of ["", "abc", "z".repeat(24), "123456789012"]) expect(await getPartner(bad)).toBeNull();
    expect(calls).toHaveLength(0);
    const id = await savePartner(input("한빛상사"));
    expect(await getPartner(id)).toEqual({ id, name: "한빛상사", phone: null, email: null, address: null });
  });
  it("11. partnerFeed: 가나다순, 21개 조회 → 20개 + nextOffset, 다음 쪽", async () => {
    const names = Array.from({ length: 25 }, (_, i) => `거래처${String.fromCharCode(0xac00 + (24 - i) * 600)}`);
    for (const name of names) await savePartner(input(name));
    calls.length = 0;
    const first = await partnerFeed({});
    expect(calls.find((c) => c.op === "limit")?.args[0]).toBe(21);
    expect(calls.find((c) => c.op === "collation")?.args[0]).toEqual({ locale: "ko" });
    expect(first.items).toHaveLength(20);
    expect(first.nextOffset).toBe(20);
    const sorted = [...names].sort((a, b) => a.localeCompare(b, "ko"));
    expect(first.items.map((p) => p.name)).toEqual(sorted.slice(0, 20));
    const second = await partnerFeed({}, 20);
    expect(second.items.map((p) => p.name)).toEqual(sorted.slice(20));
    expect(second.nextOffset).toBeNull();
  });
  it("11. search: 이름이나 번호 일부, 대소문자 무시, 특수문자는 글자 그대로", async () => {
    await savePartner(input("abc상사", { phone: "02-555-1234" }));
    await savePartner(input("한빛상사", { phone: "010-9999-0000" }));
    await savePartner(input("(주)바른", { phone: null }));
    expect((await partnerFeed({ search: "ABC" })).items.map((p) => p.name)).toEqual(["abc상사"]);
    expect((await partnerFeed({ search: "555-12" })).items.map((p) => p.name)).toEqual(["abc상사"]);
    expect((await partnerFeed({ search: " 상사 " })).items.map((p) => p.name)).toEqual(["abc상사", "한빛상사"].sort((a, b) => a.localeCompare(b, "ko")));
    expect((await partnerFeed({ search: "(주)" })).items.map((p) => p.name)).toEqual(["(주)바른"]);
    expect((await partnerFeed({ search: "없음" })).items).toEqual([]);
  });
  it("매출 폼용 listPartners: 전부, 가나다순", async () => {
    for (const name of ["하나", "가나", "Beta", "alpha"]) await savePartner(input(name));
    expect((await listPartners()).map((p) => p.name)).toEqual(["alpha", "Beta", "가나", "하나"].sort((a, b) => a.localeCompare(b, "ko")));
  });
});

describe("#67 12 서버 동작 (REQ-17, REQ-02, REQ-10)", () => {
  it("세션이 없으면 저장·삭제하지 않는다", async () => {
    store.partners.push({ _id: new ObjectId(), name: "한빛", normalizedName: "한빛" });
    state.session = false;
    await expect(savePartnerAction({}, form({ name: "새 거래처" }))).rejects.toThrow("REDIRECT:/login");
    const f = new FormData(); f.set("id", store.partners[0]._id.toHexString());
    await expect(deletePartnerAction(f)).rejects.toThrow("REDIRECT:/login");
    expect(calls).toHaveLength(0);
    expect(store.partners).toHaveLength(1);
  });
  it("검증 오류는 칸별 fieldErrors, 저장하지 않는다", async () => {
    const result = await savePartnerAction({}, form({ name: " ", email: "abc", phone: "가".repeat(201) }));
    expect(result.fieldErrors).toEqual({ name: "거래처 이름은 필수입니다.", email: "이메일 형식을 확인해 주세요.", phone: "200자 이하로 입력해 주세요." });
    expect(writes()).toHaveLength(0);
  });
  it("중복 이름은 fieldErrors 없이 error(폼 위 Alert)", async () => {
    await savePartner(input("한빛상사"));
    const result = await savePartnerAction({}, form({ name: "한빛상사 " }));
    expect(result).toEqual({ error: "같은 이름의 거래처가 이미 있어요." });
  });
  it("저장 성공 → /partners 무효화, /partners?saved=1로 이동 / 삭제 성공 → ?deleted=1", async () => {
    await expect(savePartnerAction({}, form({ name: "한빛상사", phone: "", email: "", address: "" }))).rejects.toThrow("REDIRECT:/partners?saved=1");
    expect(state.revalidated).toContain("/partners");
    expect(store.partners[0]).toMatchObject({ name: "한빛상사", phone: null, email: null, address: null });
    const f = new FormData(); f.set("id", store.partners[0]._id.toHexString());
    await expect(deletePartnerAction(f)).rejects.toThrow("REDIRECT:/partners?deleted=1");
    expect(store.partners).toHaveLength(0);
  });
  it("없는 거래처 삭제는 목록에 오류 안내(검색 조건 유지)", async () => {
    const f = new FormData(); f.set("id", new ObjectId().toHexString()); f.set("from", "?search=한빛&deleted=1");
    await expect(deletePartnerAction(f)).rejects.toThrow(/REDIRECT:\/partners\?/);
    const href = state.redirects.at(-1)!;
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("error")).toBe("삭제할 수 없는 거래처입니다.");
    expect(params.get("search")).toBe("한빛");
    expect(params.get("deleted")).toBeNull();
  });
});

describe("#67 19 수정 화면 없는 ID (S-12)", () => {
  it("없는 ID·잘못된 ID면 찾을 수 없음(notFound)", async () => {
    await expect(EditPartnerPage({ params: Promise.resolve({ id: new ObjectId().toHexString() }) })).rejects.toThrow("NOT_FOUND");
    await expect(EditPartnerPage({ params: Promise.resolve({ id: "bad" }) })).rejects.toThrow("NOT_FOUND");
    expect(state.notFound).toBe(2);
  });
  it("있는 ID면 기존 거래처를 폼에 넘긴다", async () => {
    const id = await savePartner(input("한빛상사", { phone: "02-1" }));
    const element = await EditPartnerPage({ params: Promise.resolve({ id }) });
    const children = (element as { props: { children: { props: Record<string, unknown> }[] } }).props.children;
    expect(children[0].props).toEqual({ editing: true });
    expect(children[1].props.partner).toEqual({ id, name: "한빛상사", phone: "02-1", email: null, address: null });
  });
});
