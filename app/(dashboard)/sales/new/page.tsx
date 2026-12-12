import { TransactionForm, TransactionFormHead } from "@/components/transactions/TransactionForm";
import { getProducts } from "@/lib/dal/catalog";

export default async function NewSalePage() {
  return <><TransactionFormHead kind="sale" /><TransactionForm kind="sale" products={await getProducts(false)} /></>;
}
