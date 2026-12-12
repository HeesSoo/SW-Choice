import { TransactionForm, TransactionFormHead } from "@/components/transactions/TransactionForm";
import { getProducts } from "@/lib/dal/catalog";

export default async function NewPurchasePage() {
  return <><TransactionFormHead kind="purchase" /><TransactionForm kind="purchase" products={await getProducts(false)} /></>;
}
