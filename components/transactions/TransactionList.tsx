import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { Alert } from "@/components/ui/Alert";
import { transactionFeed, feedBrands } from "@/lib/dal/feed";
import { CalendarInput } from "@/components/common/CalendarInput";
import { Combobox } from "@/components/common/Combobox";
import type { Kind } from "@/lib/dal/transactions";
import { currentSeoulMonthRange } from "@/lib/utils/date";
type Query = Record<string, string | undefined>;
export async function TransactionList({ kind, query }: { kind: Kind; query: Query }) {
  const range = currentSeoulMonthRange(); const filter: Query & { start: string; end: string } = { ...query, start: query.start ?? range.start, end: query.end ?? range.end };
  const feedKind = kind === "sale" ? "sales" : "purchases";
  const [page, brands] = await Promise.all([transactionFeed(feedKind, filter), feedBrands(feedKind)]);
  return <>{query.saved && <Alert tone="success" title={kind === "sale" ? "매출을 저장했어요." : "매입을 저장했어요."}/>}<form className="filters transaction-filters"><CalendarInput name="start" defaultValue={filter.start} placeholder="시작일"/><CalendarInput name="end" defaultValue={filter.end} placeholder="종료일"/><input name="search" placeholder="제품명 검색" defaultValue={filter.search}/><input name="party" placeholder={kind === "sale" ? "고객명 검색" : "거래처명 검색"} defaultValue={filter.party}/><Combobox name="brand" defaultValue={filter.brand} options={[{ value: "", label: "전체 브랜드" }, ...brands.map((brand) => ({ value: brand, label: brand }))]}/><input name="color" placeholder="색상 검색" defaultValue={filter.color}/><Combobox name="status" defaultValue={filter.status} searchable={false} options={[{ value: "", label: "전체 상태" }, { value: "ACTIVE", label: "정상" }, { value: "CANCELED", label: "취소" }]}/><Combobox name="type" defaultValue={filter.type} searchable={false} options={[{ value: "", label: "전체 유형" }, { value: "PRODUCT", label: "등록 제품" }, { value: "MANUAL", label: "직접 입력" }]}/><button className="button filter-submit">검색</button></form>
    <InfiniteFeed kind={feedKind} query={filter} initial={page}/></>;
}
