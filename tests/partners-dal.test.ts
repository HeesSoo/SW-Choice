// #67 REQ-17 거래처 DAL·동작: 로컬 DB 없이도 CI에서 확인하도록 작은 가짜 DB로 돌린다(실제 DB 확인은 tests/partners-totals.integration.test.ts).
// 기준: docs/specs/67.md 완료 조건 6~12.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId, type Document } from "mongodb";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => { calls.push("getDb"); return db; } }));
class Redirect extends Error { constructor(public url: string) { super(`NEXT_REDIRECT ${url}`); } }
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Redirect(url); } }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, delete: () => undefined }) }));

import { deletePartnerAction, savePartnerAction } from "@/app/actions/partners";
import { deletePartner, getPartner, listPartners, partnerFeed, savePartner } from "@/lib/dal/partners";

let calls: string[] = [];
let docs: Record<string, Document[]> = {};
const touched = new Set<string>();

const value = (doc: Document, key: string) => doc[key];
function matches(doc: Document, filter: Document): boolean {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === "$or") return (condition as Document[]).some((part) => matches(doc, part));
    const field = value(doc, key);
    if (condition && typeof condition === "object" && !(condition instanceof ObjectId)) {
      if ("$ne" in condition) return String(field) !== String(condition.$ne);
      if ("$regex" in condition) return typeof field === "string" && new RegExp(condition.$regex, condition.$options).test(field);
    }
    return String(field) === String(condition);
  });
}
function cursor(rows: Document[]) {
  let list = [...rows]; let skip = 0; let limit = Infinity; const steps: Document = {};
  const api = {
    collation: (c: Document) => { steps.collation = c; return api; },
    sort: (s: Document) => { steps.sort = s; list.sort((a, b) => a.name.localeCompare(b.name, "ko") || String(a._id).localeCompare(String(b._id))); return api; },
    skip: (n: number) => { skip = n; steps.skip = n; return api; },
    limit: (n: number) => { limit = n; steps.limit = n; return api; },
    toArray: async () => { lastCursor = steps; return list.slice(skip, skip + limit); },
  };
  return api;
}
let lastCursor: Document = {};
const db = {
  collection: (name: string) => {
    touched.add(name);
    docs[name] ??= [];
    return {
      find: (filter: Document) => cursor(docs[name].filter((d) => matches(d, filter))),
      findOne: async (filter: Document) => docs[name].find((d) => matches(d, filter)) ?? null,
      insertOne: async (doc: Document) => { const insertedId = new ObjectId(); docs[name].push({ _id: insertedId, ...doc }); return { insertedId }; },
      updateOne: async (filter: Document, update: Document) => {
        const doc = docs[name].find((d) => matches(d, filter));
        if (doc) Object.assign(doc, update.$set);
        return { matchedCount: doc ? 1 : 0 };
      },
      deleteOne: async (filter: Document) => {
        const index = docs[name].findIndex((d) => matches(d, filter));
        if (index >= 0) docs[name].splice(index, 1);
        return { deletedCount: index >= 0 ? 1 : 0 };
      },
    };
  },
};
const input = (name: string, extra: Partial<{ phone: string | null; email: string | null; address: string | null }> = {}) => ({ name, phone: null, email: null, address: null, ...extra });
const form = (fields: Record<string, unknown>) => { const data = new FormData(); for (const [k, v] of Object.entries(fields)) data.set(k, typeof v === "string" ? v : JSON.stringify(v)); return data; };

beforeEach(() => {
  calls = []; touched.clear();
  docs = { partners: [], sales: [{ _id: new ObjectId(), customerName: "한빛상사", status: "ACTIVE" }] };
});

describe("거래처 DAL (REQ-17)", () => {
  it("6. 새로 저장하면 normalizedName·createdAt·updatedAt이 들어가고 ID를 돌려준다", async () => {
    const id = await savePartner(input("한빛상사", { phone: "02-123-4567" }));
    expect(id).toMatch(/^[a-f\d]{24}$/);
    const saved = docs.partners[0];
    expect(saved).toMatchObject({ name: "한빛상사", normalizedName: "한빛상사", phone: "02-123-4567", email: null, address: null });
    expect(saved.createdAt).toBeInstanceOf(Date);
    expect(saved.updatedAt).toBeInstanceOf(Date);
    expect(saved._id.toHexString()).toBe(id);
  });
  it("7. 공백·대소문자만 다른 같은 이름은 거부, 자기 자신 이름 그대로 수정은 통과", async () => {
    const id = await savePartner(input(" ABC상사 ".trim()));
    await expect(savePartner(input("abc상사"))).rejects.toThrow("같은 이름의 거래처가 이미 있어요.");
    expect(docs.partners).toHaveLength(1);
    await expect(savePartner(input("ABC상사", { address: "서울" }), id)).resolves.toBe(id);
    const other = await savePartner(input("하루공방"));
    await expect(savePartner(input("abc상사"), other)).rejects.toThrow("같은 이름의 거래처가 이미 있어요.");
  });
  it("8. 수정하면 칸이 바뀌고 기존 매출의 customerName은 그대로", async () => {
    const id = await savePartner(input("한빛상사"));
    await savePartner(input("한빛상사(주)", { email: "a@b.co" }), id);
    expect(docs.partners[0]).toMatchObject({ name: "한빛상사(주)", normalizedName: "한빛상사(주)", email: "a@b.co" });
    expect(docs.sales[0].customerName).toBe("한빛상사");
    expect([...touched]).toEqual(["partners"]);
    await expect(savePartner(input("새 이름"), new ObjectId().toHexString())).rejects.toThrow("수정할 수 없는 거래처입니다.");
    await expect(savePartner(input("새 이름"), "bad")).rejects.toThrow("수정할 수 없는 거래처입니다.");
  });
  it("9. 삭제 뒤 getPartner는 null, 매출은 그대로, 없는 ID 삭제는 거부", async () => {
    const id = await savePartner(input("한빛상사"));
    await deletePartner(id);
    expect(await getPartner(id)).toBeNull();
    expect(docs.sales[0].customerName).toBe("한빛상사");
    await expect(deletePartner(id)).rejects.toThrow("삭제할 수 없는 거래처입니다.");
    await expect(deletePartner("bad")).rejects.toThrow("삭제할 수 없는 거래처입니다.");
  });
  it("10. getPartner는 잘못된 ID에서 DB를 부르지 않고 null", async () => {
    for (const id of ["", "bad", "z".repeat(24)]) expect(await getPartner(id)).toBeNull();
    expect(calls).toEqual([]);
    const id = await savePartner(input("한빛상사", { phone: "02-1" }));
    expect(await getPartner(id)).toEqual({ id, name: "한빛상사", phone: "02-1", email: null, address: null });
  });
  it("11. partnerFeed: 가나다순, 21개 조회해 20개 + nextOffset, 이름·번호 부분 일치(대소문자 무시)", async () => {
    for (let i = 0; i < 25; i++) await savePartner(input(`거래처${String(i).padStart(2, "0")}`, { phone: `010-0000-${String(i).padStart(4, "0")}` }));
    await savePartner(input("ABC상사", { phone: "02-777" }));
    const first = await partnerFeed({});
    expect(lastCursor).toMatchObject({ collation: { locale: "ko" }, sort: { name: 1, _id: 1 }, skip: 0, limit: 21 });
    expect(first.items).toHaveLength(20);
    expect(first.nextOffset).toBe(20);
    expect(first.items[0].name).toBe("거래처00"); // ko 정렬: 한글이 로마자보다 앞
    const second = await partnerFeed({}, 20);
    expect(second.items).toHaveLength(6);
    expect(second.items.at(-1)?.name).toBe("ABC상사");
    expect(second.nextOffset).toBeNull();
    expect((await partnerFeed({ search: "abc" })).items.map((p) => p.name)).toEqual(["ABC상사"]);
    expect((await partnerFeed({ search: "0000-0003" })).items.map((p) => p.name)).toEqual(["거래처03"]);
    expect((await partnerFeed({ search: ".*" })).items).toEqual([]);
    expect((await listPartners()).map((p) => p.name).slice(0, 2)).toEqual(["거래처00", "거래처01"]);
  });
});

describe("거래처 동작 (REQ-17, REQ-02, REQ-10)", () => {
  it("12. 세션이 없으면 아무것도 저장·삭제하지 않는다", async () => {
    docs.partners.push({ _id: new ObjectId(), name: "한빛상사", normalizedName: "한빛상사" });
    await expect(savePartnerAction({}, form({ payload: { name: "새 거래처" } }))).rejects.toMatchObject({ url: "/login" });
    await expect(deletePartnerAction(form({ id: docs.partners[0]._id.toHexString() }))).rejects.toMatchObject({ url: "/login" });
    expect(calls).toEqual([]);
    expect(docs.partners).toHaveLength(1);
  });
  it("12. 검증 오류는 칸별 fieldErrors(세션 있음)", async () => {
    vi.resetModules();
    vi.doMock("@/lib/auth/session", () => ({ requireSession: async () => ({ userId: "u" }) }));
    const actions = await import("@/app/actions/partners");
    expect(await actions.savePartnerAction({}, form({ payload: { name: " ", email: "abc" } }))).toEqual({ error: "거래처 이름은 필수입니다.", fieldErrors: { name: "거래처 이름은 필수입니다.", email: "이메일 형식을 확인해 주세요." } });
    await expect(actions.savePartnerAction({}, form({ payload: { name: "한빛상사" } }))).rejects.toMatchObject({ url: "/partners?saved=1" });
    expect(await actions.savePartnerAction({}, form({ payload: { name: " 한빛상사 " } }))).toEqual({ error: "같은 이름의 거래처가 이미 있어요." });
    const id = docs.partners[0]._id.toHexString();
    await expect(actions.deletePartnerAction(form({ id, from: "?search=한빛" }))).rejects.toMatchObject({ url: "/partners?deleted=1" });
    await expect(actions.deletePartnerAction(form({ id, from: "?search=한빛&deleted=1" }))).rejects.toMatchObject({ url: `/partners?search=${encodeURIComponent("한빛")}&error=${encodeURIComponent("삭제할 수 없는 거래처입니다.")}` });
    vi.doUnmock("@/lib/auth/session");
  });
});
