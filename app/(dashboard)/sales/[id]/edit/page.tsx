import { requireSession } from "@/lib/auth/session";
import { notFound } from "next/navigation";
import { TransactionForm, TransactionFormHead } from "@/components/transactions/TransactionForm";
import { getProducts } from "@/lib/dal/catalog";
import { listPartners } from "@/lib/dal/partners";
import { getTransaction } from "@/lib/dal/transactions";

export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const transaction = await getTransaction("sale", (await params).id);
  if (!transaction) notFound();
  const [products, partners] = await Promise.all([getProducts(), listPartners()]);
  return <><TransactionFormHead kind="sale" editing /><TransactionForm kind="sale" products={products} partners={partners} transaction={transaction} /></>;
}
