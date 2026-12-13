import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { TransactionFilters } from "@/components/transactions/TransactionFilters";
import { TransactionTotals } from "@/components/transactions/TransactionTotals";
import { TransactionsHead, TransactionsNotice, transactionsEmpty } from "@/components/transactions/TransactionState";
import { transactionFeed, transactionTotals, feedBrands } from "@/lib/dal/feed";
import type { Kind } from "@/lib/dal/transactions";
import { currentSeoulMonthRange } from "@/lib/utils/date";

type Query = Record<string, string | undefined>;

/** S-07·S-09 목록. 기간 기본값은 서울 기준 월초~오늘(조회 로직 그대로). 검색 카드 아래 기간 합계 카드(#67). */
export async function TransactionList({ kind, query }: { kind: Kind; query: Query }) {
  const range = currentSeoulMonthRange();
  const filter: Query & { start: string; end: string } = { ...query, start: query.start ?? range.start, end: query.end ?? range.end };
  const feedKind = kind === "sale" ? "sales" : "purchases";
  // #67 REQ-20: 합계는 목록과 같은 조건 전체를 서버에서 한 번 집계(정상 거래만).
  const [page, brands, totals] = await Promise.all([transactionFeed(feedKind, filter), feedBrands(feedKind), transactionTotals(feedKind, filter)]);
  return <>
    <TransactionsHead kind={kind} />
    <TransactionsNotice kind={kind} query={query} />
    <TransactionFilters kind={kind} query={filter} brands={brands} />
    <TransactionTotals kind={kind} totals={totals} start={filter.start} end={filter.end} />
    <InfiniteFeed kind={feedKind} query={filter} initial={page} empty={transactionsEmpty(kind, filter)} />
  </>;
}
