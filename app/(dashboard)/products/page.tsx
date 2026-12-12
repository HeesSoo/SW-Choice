import { requireSession } from "@/lib/auth/session";
import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { ProductFilters } from "@/components/products/ProductFilters";
import { ProductsHead, ProductsNotice, productsEmpty } from "@/components/products/ProductsState";
import { catalogFeed, feedBrands } from "@/lib/dal/feed";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const query = await searchParams;
  const [page, brands] = await Promise.all([catalogFeed("products", query), feedBrands("products")]);
  return <>
    <ProductsHead />
    <ProductsNotice query={query} />
    <ProductFilters query={query} brands={brands} />
    <InfiniteFeed kind="products" query={query} initial={page} empty={productsEmpty(query)} />
  </>;
}
