import { requireSession } from "@/lib/auth/session";
import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { PartnerFilters } from "@/components/partners/PartnerFilters";
import { PartnersHead, PartnersNotice, partnersEmpty } from "@/components/partners/PartnerState";
import { partnerFeed } from "@/lib/dal/partners";

/** #67 S-11 거래처 목록. */
export default async function PartnersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const query = await searchParams;
  const feedQuery = { search: query.search };
  const page = await partnerFeed(feedQuery);
  return <>
    <PartnersHead />
    <PartnersNotice query={query} />
    <PartnerFilters query={feedQuery} />
    <InfiniteFeed kind="partners" query={feedQuery} initial={page} empty={partnersEmpty(feedQuery)} />
  </>;
}
