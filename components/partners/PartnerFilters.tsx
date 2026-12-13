import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { PARTNER_TEXT } from "@/lib/partners/form";
import { filterKey, type FeedQuery } from "@/lib/utils/feed";

/** #67 S-11 검색 카드: 검색어 한 칸 + 조건 초기화 + 검색(버튼을 눌러 검색). 주소 이름은 `search`. */
export function PartnerFilters({ query }: { query: FeedQuery }) {
  return <form key={filterKey({ search: query.search })} className="card search-card" aria-label="검색">
    <div className="partner-search">
      <TextField id="partners-search" name="search" label="검색어" placeholder={PARTNER_TEXT.searchPlaceholder} defaultValue={query.search ?? ""} />
      <div className="actions">
        <ButtonLink variant="ghost" href="/partners">조건 초기화</ButtonLink>
        <Button type="submit">검색</Button>
      </div>
    </div>
  </form>;
}
