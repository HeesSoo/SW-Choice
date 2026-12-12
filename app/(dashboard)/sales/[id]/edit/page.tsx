import { notFound } from "next/navigation";
import { TransactionForm, TransactionFormHead } from "@/components/transactions/TransactionForm";
import { getProducts } from "@/lib/dal/catalog";
import { getTransaction } from "@/lib/dal/transactions";

export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  const transaction = await getTransaction("sale", (await params).id);
  if (!transaction) notFound();
  return <><TransactionFormHead kind="sale" editing /><TransactionForm kind="sale" products={await getProducts()} transaction={transaction} /></>;
}
