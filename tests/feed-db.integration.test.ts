import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MongoClient } from "mongodb";
import { catalogFeed, transactionFeed } from "../lib/dal/feed";
import { getProducts } from "../lib/dal/catalog";
import type { ProductDTO } from "../types/domain";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => client.db("swchoiceDev") }));
const enabled = process.env.SWCHOICE_DB_CHECK === "1";
let client: MongoClient;
describe.skipIf(!enabled)("swchoiceDev 읽기 전용 목록 검증", () => {
  beforeAll(async () => {
    client = new MongoClient(process.env.MONGODB_URI!, { serverSelectionTimeoutMS: 10000 });
    await client.connect();
  });
  afterAll(async () => { await client?.close(); });
  it("모든 제품이 중복/누락 없이 이어지고 일괄 계산한 재고와 일치한다", async () => {
    const expected = await getProducts();
    const loaded: ProductDTO[] = [];
    let offset: number | null = 0;
    const start = performance.now();
    while (offset !== null) {
      const page = await catalogFeed("products", {}, offset);
      expect(page.items.length).toBeLessThanOrEqual(20);
      loaded.push(...page.items);
      offset = page.nextOffset;
      if (loaded.length > expected.length + 20) throw new Error("목록이 종료되지 않습니다.");
    }
    expect(new Set(loaded.map(p => p.id)).size).toBe(expected.length);
    expect(loaded.map(p => p.id).sort()).toEqual(expected.map(p => p.id).sort());
    for (const item of loaded) {
      const original = expected.find(p => p.id === item.id)!;
      expect(item.totalStock).toBe(original.totalStock);
      expect(item.variants.map(v => [v.id, v.stock]).sort()).toEqual(original.variants.map(v => [v.id, v.stock]).sort());
    }
    console.log(`DB 검증: ${loaded.length}개, 전체 배치 조회 ${Math.round(performance.now() - start)}ms`);
  }, 30000);
  it("재고 필터와 수량 정렬이 일관된다", async () => {
    const out = await catalogFeed("inventory", { stock: "out" });
    expect(out.items.every(p => p.variants.every(v => v.stock === 0))).toBe(true);
    const low = await catalogFeed("inventory", { stock: "low" });
    expect(low.items.every(p => p.variants.every(v => v.stock! > 0 && v.stock! <= v.lowStockThreshold))).toBe(true);
    const sorted = await catalogFeed("products", { sort: "stock" });
    expect(sorted.items.every((p, i) => i === 0 || sorted.items[i - 1].totalStock! >= p.totalStock!)).toBe(true);
    const literal = await catalogFeed("products", { search: ".*" });
    expect(literal.items.every(p => p.name.includes(".*"))).toBe(true);
  }, 30000);
  it("두 거래 목록은 최대 20개를 반환하며 날짜와 고객 검색을 처리한다", async () => {
    for (const kind of ["sales", "purchases"] as const) {
      const page = await transactionFeed(kind, { start: "", end: "" });
      expect(page.items.length).toBeLessThanOrEqual(20);
      for (const row of page.items) expect(row.date).toMatch(/^\d{4}-\d{2}-\d{2}/);
      const none = await transactionFeed(kind, { party: "__nonexistent_party_v032__" });
      expect(none).toEqual({ items: [], nextOffset: null });
    }
  });
});
