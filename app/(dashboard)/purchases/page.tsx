import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { TransactionList } from "@/components/transactions/TransactionList";
export default async function PurchasesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  return <><div className="page-title"><div><h1>매입</h1><p>매입 생성·수정·취소 내역입니다.</p></div><Link className="button primary" href="/purchases/new">매입 등록</Link></div>{query.error && <Alert tone="error" title="요청을 처리하지 못했어요">{query.error}</Alert>}<TransactionList kind="purchase" query={query}/></>;
}
