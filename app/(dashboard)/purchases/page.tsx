import Link from "next/link";
import { TransactionList } from "@/components/transactions/TransactionList";
export default async function PurchasesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  return <><div className="page-title"><div><h1>매입</h1><p>매입 생성·수정·취소 내역입니다.</p></div><Link className="button primary" href="/purchases/new">매입 등록</Link></div>{query.error && <p className="alert error">{query.error}</p>}<TransactionList kind="purchase" query={query}/></>;
}
