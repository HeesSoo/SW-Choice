import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { TransactionFilters } from "@/components/transactions/TransactionFilters";
import { TransactionsHead, TransactionsNotice, transactionsEmpty } from "@/components/transactions/TransactionState";
import { transactionFeed, feedBrands } from "@/lib/dal/feed";
import type { Kind } from "@/lib/dal/transactions";
import { currentSeoulMonthRange } from "@/lib/utils/date";

type Query = Record<string, string | undefined>;

/** S-07·S-09 목록. 기간 기본값은 서울 기준 월초~오늘(조회 로직 그대로). */
export async function TransactionList({ kind, query }: { kind: Kind; query: Query }) {
  const range = currentSeoulMonthRange();
  const filter: Query & { start: string; end: string } = { ...query, start: query.start ?? range.start, end: query.end ?? range.end };
  const feedKind = kind === "sale" ? "sales" : "purchases";
  const [page, brands] = await Promise.all([transactionFeed(feedKind, filter), feedBrands(feedKind)]);
  return <>
    <TransactionsHead kind={kind} />
    <TransactionsNotice kind={kind} query={query} />
    <TransactionFilters kind={kind} query={filter} brands={brands} />
    <InfiniteFeed kind={feedKind} query={filter} initial={page} empty={transactionsEmpty(kind, filter)} />
  </>;
}
