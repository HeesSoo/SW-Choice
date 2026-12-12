import { requireSession } from "@/lib/auth/session";
import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { InventoryHead, StockFilterNotice, inventoryEmpty } from "@/components/inventory/InventoryState";
import { catalogFeed, feedBrands } from "@/lib/dal/feed";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const query = await searchParams;
  const [page, brands] = await Promise.all([catalogFeed("inventory", query), feedBrands("inventory")]);
  return <>
    <InventoryHead />
    <InventoryFilters query={query} brands={brands} />
    <StockFilterNotice stock={query.stock} />
    <InfiniteFeed kind="inventory" query={query} initial={page} empty={inventoryEmpty(query)} />
  </>;
}
