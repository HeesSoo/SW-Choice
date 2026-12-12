"use client";
import { Combobox } from "@/components/common/Combobox";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { filterKey, type FeedQuery } from "@/lib/utils/feed";

export const STOCK_OPTIONS = [{ value: "", label: "전체" }, { value: "low", label: "부족만" }, { value: "out", label: "품절만" }];
export const ACTIVE_OPTIONS = [{ value: "", label: "전체 제품" }, { value: "true", label: "활성 제품" }, { value: "false", label: "비활성 제품" }];
export const SORT_OPTIONS = [{ value: "name", label: "제품명순" }, { value: "variant", label: "색상 재고 많은 순" }, { value: "total", label: "제품 재고 많은 순" }];

/** 재고 상태 글자 설명(S-04). 색만으로 구분하지 않는다. */
export function StockLegend() {
  return <p className="note legend"><Badge tone="success">정상</Badge><Badge tone="warning">부족</Badge> 부족 기준 이하 <Badge tone="danger">품절</Badge> 0개</p>;
}

/** S-04 검색·필터 카드. 검색 버튼은 글자 폭으로 줄 끝에 둔다. */
export function InventoryFilters({ query, brands }: { query: FeedQuery; brands: string[] }) {
  return <form key={filterKey(query)} className="card search-card" aria-label="검색과 필터">
    <div className="grid g5">
      <TextField id="inventory-search" name="search" label="검색어" placeholder="제품 이름·색상" defaultValue={query.search ?? ""} />
      <div className="field"><label htmlFor="inventory-brand">브랜드</label><Combobox id="inventory-brand" name="brand" defaultValue={query.brand ?? ""} options={[{ value: "", label: "전체 브랜드" }, ...brands.map(brand => ({ value: brand, label: brand }))]} /></div>
      <div className="field"><label htmlFor="inventory-active">제품 상태</label><Combobox id="inventory-active" name="active" defaultValue={query.active ?? ""} searchable={false} options={ACTIVE_OPTIONS} /></div>
      <div className="field"><label htmlFor="inventory-sort">정렬</label><Combobox id="inventory-sort" name="sort" defaultValue={query.sort ?? "name"} searchable={false} options={SORT_OPTIONS} /></div>
      <Button type="submit">검색</Button>
    </div>
    <div className="filter-row">
      <Segmented name="stock" label="재고 조건" options={STOCK_OPTIONS} defaultValue={query.stock ?? ""} />
      <StockLegend />
    </div>
  </form>;
}
