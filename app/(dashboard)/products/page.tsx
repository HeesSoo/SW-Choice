import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { ProductFilters } from "@/components/products/ProductFilters";
import { ProductsHead, ProductsNotice, productsEmpty } from "@/components/products/ProductsState";
import { catalogFeed, feedBrands } from "@/lib/dal/feed";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  const [page, brands] = await Promise.all([catalogFeed("products", query), feedBrands("products")]);
  return <>
    <ProductsHead />
    <ProductsNotice query={query} />
    <ProductFilters query={query} brands={brands} />
    <InfiniteFeed kind="products" query={query} initial={page} empty={productsEmpty(query)} />
  </>;
}
