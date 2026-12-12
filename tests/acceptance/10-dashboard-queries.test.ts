// 이슈 #10 인수 테스트: 대시보드 집계와 단건 조회. 기준: docs/specs/10.md 완료 조건
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getDb = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: () => getDb() }));

import { LOW_STOCK_HREF, OUT_OF_STOCK_HREF } from "@/components/dashboard/DashboardView";
import { RECENT_LIMIT, monthTotalPipeline, recentQuery, stockCounts } from "@/lib/dashboard/queries";
import { stockStatus } from "@/lib/inventory/stock-status";
import { getProduct } from "@/lib/dal/catalog";
import { getTransaction } from "@/lib/dal/transactions";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const files = (dir: string): string[] => readdirSync(join(process.cwd(), dir)).flatMap(name => { const path = `${dir}/${name}`; return statSync(join(process.cwd(), path)).isDirectory() ? files(path) : [path]; });

describe("#10 이번 달 합계·최근 거래 — REQ-08, REQ-07", () => {
  it("1. 서울 12월 1일 00:00~09:00은 12월에 포함, 서울 11월 30일 23:59는 제외", () => {
    for (const [kind, field] of [["sale", "soldAt"], ["purchase", "purchasedAt"]] as const) {
      const [match, group] = monthTotalPipeline(kind, new Date("2026-12-15T03:00:00Z"));
      const range = match.$match[field] as { $gte: Date; $lt: Date };
      const inMonth = (iso: string) => new Date(iso) >= range.$gte && new Date(iso) < range.$lt;
      expect(inMonth("2026-11-30T15:00:00Z")).toBe(true);
      expect(inMonth("2026-11-30T23:59:59Z")).toBe(true);
      expect(inMonth("2026-12-01T00:00:00Z")).toBe(true); // 저장 방식: 거래일 UTC 00:00
      expect(inMonth("2026-12-31T00:00:00Z")).toBe(true);
      expect(inMonth("2026-11-30T14:59:00Z")).toBe(false);
      expect(inMonth("2026-11-30T00:00:00Z")).toBe(false);
      expect(inMonth("2026-12-31T15:00:00Z")).toBe(false);
      expect(group).toEqual({ $group: { _id: null, total: { $sum: "$totalAmount" } } });
    }
    // 서울로는 이미 12월인 UTC 11월 30일 20:00에 계산해도 12월
    const [early] = monthTotalPipeline("sale", new Date("2026-11-30T20:00:00Z"));
    expect((early.$match.soldAt as { $gte: Date }).$gte.toISOString()).toBe("2026-11-30T15:00:00.000Z");
  });
  it("2. 합계·최근 5건은 ACTIVE만, 최근은 최신순 5건", () => {
    expect(monthTotalPipeline("sale", new Date()).at(0)?.$match.status).toBe("ACTIVE");
    expect(RECENT_LIMIT).toBe(5);
    expect(recentQuery("sale")).toEqual({ filter: { status: "ACTIVE" }, sort: { soldAt: -1, _id: -1 } });
    expect(recentQuery("purchase")).toEqual({ filter: { status: "ACTIVE" }, sort: { purchasedAt: -1, _id: -1 } });
    const dal = read("lib/dal/dashboard.ts");
    expect(dal).toMatch(/limit\(RECENT_LIMIT\)/);
    expect(dal).toMatch(/monthTotalPipeline\(/);
    const page = read("app/(dashboard)/dashboard/page.tsx");
    expect(page).toMatch(/getDashboardData\(/);
    expect(page).not.toMatch(/listTransactions|getUTCMonth/);
  });
});

describe("#10 재고 상태 수 — REQ-08", () => {
  const variant = (stock: number, isActive = true, lowStockThreshold = 5) => ({ stock, isActive, lowStockThreshold });
  it("3. 0 품절, 1~기준 부족, 그 외 정상. 비활성 제품·색상은 빠짐", () => {
    expect(stockStatus(0, 5).key).toBe("out");
    expect(stockStatus(1, 5).key).toBe("low");
    expect(stockStatus(5, 5).key).toBe("low");
    expect(stockStatus(6, 5).key).toBe("ok");
    const counts = stockCounts([
      { isActive: true, totalStock: 9, variants: [variant(0), variant(3), variant(6), variant(0, false), variant(2, false)] },
      { isActive: false, totalStock: 2, variants: [variant(0), variant(2)] },
      { isActive: true, totalStock: 0, variants: [] },
    ]);
    expect(counts).toEqual({ activeProducts: 2, activeVariants: 3, totalStock: 11, lowStock: 1, outOfStock: 1 });
  });
  it("4. 링크가 active=true를 포함하고, 재고 목록 품절 조건이 0 이하", () => {
    expect(LOW_STOCK_HREF).toBe("/inventory?stock=low&active=true");
    expect(OUT_OF_STOCK_HREF).toBe("/inventory?stock=out&active=true");
    expect(read("lib/dal/feed.ts")).toMatch(/query\.stock === "out"\) conditions\.push\(\{ \$lte: \["\$\$v\.stock", 0\] \}\)/);
  });
});

describe("#10 단건 조회와 캐시 — REQ-09", () => {
  beforeEach(() => getDb.mockReset());
  it("5. 잘못된 ID는 DB 호출 없이 null, 맞는 ID는 하나만 조회", async () => {
    getDb.mockRejectedValue(new Error("DB를 부르면 안 됨"));
    for (const id of ["", "bad", "123", "z".repeat(24), "a".repeat(25)]) {
      expect(await getProduct(id)).toBeNull();
      expect(await getTransaction("sale", id)).toBeNull();
      expect(await getTransaction("purchase", id)).toBeNull();
    }
    expect(getDb).not.toHaveBeenCalled();
    const findOne = vi.fn(async () => null);
    const find = vi.fn(() => ({ sort: () => ({ toArray: async () => [] }) }));
    getDb.mockResolvedValue({ collection: () => ({ findOne, find, aggregate: () => ({ toArray: async () => [] }) }) });
    const id = "a".repeat(24);
    expect(await getTransaction("sale", id)).toBeNull();
    expect(findOne).toHaveBeenCalledTimes(1);
    expect((findOne.mock.calls[0] as unknown[])[0]).toMatchObject({ _id: expect.anything() });
    expect(await getProduct(id)).toBeNull();
    expect((find.mock.calls[0] as unknown[])[0]).toMatchObject({ _id: expect.anything() });
  });
  it("6. 집계가 장기 캐시·정적 생성되지 않는다", () => {
    expect(read("app/(dashboard)/layout.tsx")).toMatch(/export const dynamic = "force-dynamic"/);
    for (const file of [...files("app"), ...files("lib")].filter(f => /\.(ts|tsx)$/.test(f))) {
      const src = read(file);
      expect(src, file).not.toMatch(/unstable_cache|["']use cache["']|export const revalidate = [1-9]|force-static/);
    }
  });
});
