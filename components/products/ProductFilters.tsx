"use client";
import { Combobox } from "@/components/common/Combobox";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { filterKey, type FeedQuery } from "@/lib/utils/feed";

export const PRODUCT_ACTIVE_OPTIONS = [{ value: "", label: "전체" }, { value: "true", label: "활성" }, { value: "false", label: "비활성" }];
export const PRODUCT_SORT_OPTIONS = [{ value: "name", label: "제품명순" }, { value: "stock", label: "재고 많은 순" }];

/** S-05 검색 카드. 이름·값은 기존(search·brand·active·sort) 그대로. */
export function ProductFilters({ query, brands }: { query: FeedQuery; brands: string[] }) {
  return <form key={filterKey(query)} className="card search-card" aria-label="검색과 필터">
    <div className="grid g5">
      <TextField id="product-search" name="search" label="제품 이름" placeholder="제품 이름으로 검색" defaultValue={query.search ?? ""} />
      <div className="field"><label htmlFor="product-brand">브랜드</label><Combobox id="product-brand" name="brand" defaultValue={query.brand ?? ""} options={[{ value: "", label: "전체 브랜드" }, ...brands.map(brand => ({ value: brand, label: brand }))]} /></div>
      <div className="field"><label htmlFor="product-active">상태</label><Combobox id="product-active" name="active" defaultValue={query.active ?? ""} searchable={false} options={PRODUCT_ACTIVE_OPTIONS} /></div>
      <div className="field"><label htmlFor="product-sort">정렬</label><Combobox id="product-sort" name="sort" defaultValue={query.sort ?? "name"} searchable={false} options={PRODUCT_SORT_OPTIONS} /></div>
      <Button type="submit">검색</Button>
    </div>
  </form>;
}
