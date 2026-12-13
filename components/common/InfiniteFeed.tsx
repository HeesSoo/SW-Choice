"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { loadFeed } from "@/app/actions/feed";
import { TransactionRows } from "@/components/common/FeedRows";
import { InventoryRows } from "@/components/inventory/InventoryRows";
import { PartnerRows } from "@/components/partners/PartnerRows";
import { ProductRows } from "@/components/products/ProductRows";
import { EmptyState, ListFooter } from "@/components/ui/ListState";
import type { FeedKind, FeedPage, FeedQuery } from "@/lib/utils/feed";
import type { PartnerDTO, ProductDTO, TransactionDTO } from "@/types/domain";

type Item = ProductDTO | TransactionDTO | PartnerDTO;
type Empty = { title: string; description?: string; action?: ReactNode };
type Props = { kind: FeedKind; query: FeedQuery; initial: FeedPage<Item>; empty?: Empty };
const DEFAULT_EMPTY: Empty = { title: "조건에 맞는 내역이 없어요", description: "검색어나 필터를 바꿔 보세요." };

// Server refreshes and changed filters start a fresh list, including after mutations.
export function InfiniteFeed(props: Props) {
  const [snapshot, setSnapshot] = useState({ initial: props.initial, revision: 0 });
  if (snapshot.initial !== props.initial) {
    setSnapshot({ initial: props.initial, revision: snapshot.revision + 1 });
  }
  return <Feed key={JSON.stringify([props.kind, props.query, snapshot.revision])} {...props}/>;
}

function Feed({ kind, query, initial, empty = DEFAULT_EMPTY }: Props) {
  const [items, setItems] = useState(initial.items);
  const [offset, setOffset] = useState(initial.nextOffset);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef(false);
  const alive = useRef(true);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const more = useCallback(async () => {
    if (pending.current || offset === null) return;
    pending.current = true;
    setLoading(true);
    setError(false);
    try {
      const page = await loadFeed(kind, query, offset);
      if (!alive.current) return;
      setItems(current => {
        const ids = new Set(current.map(item => item.id));
        return [...current, ...page.items.filter(item => !ids.has(item.id))];
      });
      setOffset(page.nextOffset);
    } catch {
      if (alive.current) setError(true);
    } finally {
      pending.current = false;
      if (alive.current) setLoading(false);
    }
  }, [kind, query, offset]);
  useEffect(() => {
    if (offset === null || error || loading || !sentinel.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void more(); }, { rootMargin: "300px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [offset, error, loading, more]);
  if (!items.length) return <EmptyState title={empty.title} description={empty.description} action={empty.action}/>;
  const state = loading ? "loading" : error ? "error" : offset === null ? "end" : "more";
  return <>
    {kind === "partners" ? <PartnerRows items={items as PartnerDTO[]}/> : kind === "products" ? <ProductRows items={items as ProductDTO[]}/> : kind === "inventory" ? <InventoryRows items={items as ProductDTO[]}/> : <TransactionRows items={items as TransactionDTO[]} kind={kind === "sales" ? "sale" : "purchase"}/>}
    <div ref={sentinel} aria-busy={loading}>
      <ListFooter state={state} count={items.length} onMore={() => void more()}/>
    </div>
  </>;
}
