import { TransactionForm } from "@/components/transactions/TransactionForm"; import { getProducts } from "@/lib/dal/catalog";
export default async function NewSalePage() { return <><div className="page-title"><h1>매출 등록</h1></div><TransactionForm kind="sale" products={await getProducts(false)}/></>; }
