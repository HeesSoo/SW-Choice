import "server-only";
import { getDb } from "@/lib/mongodb/client";
import type { DashboardData } from "@/components/dashboard/DashboardView";
import { RECENT_LIMIT, monthTotalPipeline, recentQuery, stockCounts, type DashboardKind } from "@/lib/dashboard/queries";
import { getProducts } from "./catalog";
import { toTransactionDTO } from "./transactions";

const collectionName = (kind: DashboardKind) => (kind === "sale" ? "sales" : "purchases");

/** 이슈 #10: 대시보드 숫자. 재고는 한 번에 집계, 이번 달 합계·최근 5건은 DB에서 바로 계산한다(정상 거래만, 서울 기준 달). */
export async function getDashboardData(now = new Date()): Promise<DashboardData> {
  const db = await getDb();
  const monthTotal = async (kind: DashboardKind) => (await db.collection(collectionName(kind)).aggregate<{ total: number }>(monthTotalPipeline(kind, now)).next())?.total ?? 0;
  const recent = async (kind: DashboardKind) => {
    const { filter, sort } = recentQuery(kind);
    const docs = await db.collection(collectionName(kind)).find(filter).sort(sort).limit(RECENT_LIMIT).toArray();
    return docs.map(doc => toTransactionDTO(kind, doc));
  };
  const [products, monthPurchase, monthSale, recentPurchases, recentSales] = await Promise.all([getProducts(), monthTotal("purchase"), monthTotal("sale"), recent("purchase"), recent("sale")]);
  return { ...stockCounts(products), monthPurchase, monthSale, recentPurchases, recentSales };
}
