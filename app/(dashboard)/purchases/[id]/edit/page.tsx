import { notFound } from "next/navigation";
import { TransactionForm, TransactionFormHead } from "@/components/transactions/TransactionForm";
import { getProducts } from "@/lib/dal/catalog";
import { getTransaction } from "@/lib/dal/transactions";

export default async function EditPurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const transaction = await getTransaction("purchase", (await params).id);
  if (!transaction) notFound();
  return <><TransactionFormHead kind="purchase" editing /><TransactionForm kind="purchase" products={await getProducts()} transaction={transaction} /></>;
}
