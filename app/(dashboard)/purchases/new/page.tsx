import { TransactionForm } from "@/components/transactions/TransactionForm"; import { getProducts } from "@/lib/dal/catalog";
export default async function NewPurchasePage() { return <><div className="page-title"><h1>매입 등록</h1></div><TransactionForm kind="purchase" products={await getProducts(false)}/></>; }
