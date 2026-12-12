import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { catalogFeed, feedBrands } from "@/lib/dal/feed";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Combobox } from "@/components/common/Combobox";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  const [page, brands] = await Promise.all([catalogFeed("products", query), feedBrands("products")]);
  return <>
    <div className="page-title"><div><h1>제품</h1><p>제품과 색상 옵션을 함께 관리합니다.</p></div><Link className="button primary" href="/products/new">제품 등록</Link></div>{query.saved && <Alert tone="success" title="제품을 저장했어요."/>}
    <form className="filters"><input name="search" placeholder="제품명 검색" defaultValue={query.search}/><Combobox name="brand" defaultValue={query.brand} options={[{ value: "", label: "전체 브랜드" }, ...brands.map((brand) => ({ value: brand, label: brand }))]} placeholder="전체 브랜드"/><Combobox name="active" defaultValue={query.active} searchable={false} options={[{ value: "", label: "전체 상태" }, { value: "true", label: "활성" }, { value: "false", label: "비활성" }]}/><Combobox name="sort" defaultValue={query.sort ?? "name"} searchable={false} options={[{ value: "name", label: "제품명순" }, { value: "stock", label: "재고순" }]}/><button className="button filter-submit">검색</button></form>
    <InfiniteFeed kind="products" query={query} initial={page}/>
  </>;
}
