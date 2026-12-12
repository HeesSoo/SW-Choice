import { InfiniteFeed } from "@/components/common/InfiniteFeed";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { InventoryHead, StockFilterNotice, inventoryEmpty } from "@/components/inventory/InventoryState";
import { catalogFeed, feedBrands } from "@/lib/dal/feed";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  const [page, brands] = await Promise.all([catalogFeed("inventory", query), feedBrands("inventory")]);
  return <>
    <InventoryHead />
    <InventoryFilters query={query} brands={brands} />
    <StockFilterNotice stock={query.stock} />
    <InfiniteFeed kind="inventory" query={query} initial={page} empty={inventoryEmpty(query)} />
  </>;
}
