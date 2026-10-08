import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { catalogFeed, feedBrands } from "@/lib/dal/feed";
import { Combobox } from "@/components/common/Combobox";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  const [page, brands] = await Promise.all([catalogFeed("inventory", query), feedBrands("inventory")]);
  return <>
    <div className="page-title"><div><h1>재고</h1><p>제품 전체와 색상별 현재 재고입니다.</p></div></div>
    <form className="filters"><input name="search" placeholder="제품명 또는 색상 검색" defaultValue={query.search}/><Combobox name="brand" defaultValue={query.brand} options={[{ value: "", label: "전체 브랜드" }, ...brands.map((brand) => ({ value: brand, label: brand }))]}/><Combobox name="active" defaultValue={query.active} searchable={false} options={[{ value: "", label: "전체 상태" }, { value: "true", label: "활성" }, { value: "false", label: "비활성" }]}/><Combobox name="stock" defaultValue={query.stock} searchable={false} options={[{ value: "", label: "전체 재고" }, { value: "low", label: "부족만" }, { value: "out", label: "품절만" }]}/><Combobox name="sort" defaultValue={query.sort ?? "name"} searchable={false} options={[{ value: "name", label: "제품명순" }, { value: "variant", label: "색상 재고순" }, { value: "total", label: "전체 재고순" }]}/><button className="button filter-submit">검색</button></form>
    <InfiniteFeed kind="inventory" query={query} initial={page}/>
  </>;
}
