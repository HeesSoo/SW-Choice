import { DashboardView, type DashboardData } from "@/components/dashboard/DashboardView";
import { getProducts } from "@/lib/dal/catalog";
import { listTransactions } from "@/lib/dal/transactions";

// 숫자 계산은 기존 그대로 둔다(서울 월·정상 거래만·DB 집계 전환은 #10).
export default async function DashboardPage() {
  const [products, purchases, sales] = await Promise.all([getProducts(), listTransactions("purchase"), listTransactions("sale")]);
  const activeVariants = products.flatMap((p) => p.variants).filter((v) => v.isActive);
  const now = new Date();
  const month = (d: string) => { const x = new Date(d); return x.getUTCFullYear() === now.getUTCFullYear() && x.getUTCMonth() === now.getUTCMonth(); };
  const active = (t: { status: string }) => t.status === "ACTIVE";
  const data: DashboardData = {
    activeProducts: products.filter((p) => p.isActive).length,
    activeVariants: activeVariants.length,
    totalStock: products.reduce((n, p) => n + (p.totalStock ?? 0), 0),
    lowStock: activeVariants.filter((v) => (v.stock ?? 0) > 0 && (v.stock ?? 0) <= v.lowStockThreshold).length,
    outOfStock: activeVariants.filter((v) => (v.stock ?? 0) === 0).length,
    monthPurchase: purchases.filter((t) => month(t.date) && active(t)).reduce((n, t) => n + t.totalAmount, 0),
    monthSale: sales.filter((t) => month(t.date) && active(t)).reduce((n, t) => n + t.totalAmount, 0),
    recentPurchases: purchases.slice(0, 5),
    recentSales: sales.slice(0, 5),
  };
  return <DashboardView data={data} now={now}/>;
}
