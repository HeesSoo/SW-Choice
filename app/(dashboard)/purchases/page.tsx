import { requireSession } from "@/lib/auth/session";
import { TransactionList } from "@/components/transactions/TransactionList";

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  return <TransactionList kind="purchase" query={await searchParams} />;
}
