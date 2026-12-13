import { requireSession } from "@/lib/auth/session";
import { TransactionForm, TransactionFormHead } from "@/components/transactions/TransactionForm";
import { getProducts } from "@/lib/dal/catalog";
import { listPartners } from "@/lib/dal/partners";

export default async function NewSalePage() {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const [products, partners] = await Promise.all([getProducts(false), listPartners()]);
  return <><TransactionFormHead kind="sale" /><TransactionForm kind="sale" products={products} partners={partners} /></>;
}
