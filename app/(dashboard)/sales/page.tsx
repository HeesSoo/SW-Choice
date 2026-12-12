import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { TransactionList } from "@/components/transactions/TransactionList";
export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  return <><div className="page-title"><div><h1>매출</h1><p>색상별 재고를 검증하는 매출 내역입니다.</p></div><Link className="button primary" href="/sales/new">매출 등록</Link></div>{query.error && <Alert tone="error" title="요청을 처리하지 못했어요">{query.error}</Alert>}<TransactionList kind="sale" query={query}/></>;
}
