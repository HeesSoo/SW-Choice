"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadFeed } from "@/app/actions/feed";
import { InventoryRows, ProductRows, TransactionRows } from "@/components/common/FeedRows";
import type { FeedKind, FeedPage, FeedQuery } from "@/lib/utils/feed";
import type { ProductDTO, TransactionDTO } from "@/types/domain";

type Item = ProductDTO | TransactionDTO;
type Props = { kind: FeedKind; query: FeedQuery; initial: FeedPage<Item> };

// Server refreshes and changed filters start a fresh list, including after mutations.
export function InfiniteFeed(props: Props) {
  const [snapshot, setSnapshot] = useState({ initial: props.initial, revision: 0 });
  if (snapshot.initial !== props.initial) {
    setSnapshot({ initial: props.initial, revision: snapshot.revision + 1 });
  }
  return <Feed key={JSON.stringify([props.kind, props.query, snapshot.revision])} {...props}/>;
}

function Feed({ kind, query, initial }: Props) {
  const [items, setItems] = useState(initial.items);
  const [offset, setOffset] = useState(initial.nextOffset);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const alive = useRef(true);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const more = useCallback(async () => {
    if (pending.current || offset === null) return;
    pending.current = true;
    setLoading(true);
    setError("");
    try {
      const page = await loadFeed(kind, query, offset);
      if (!alive.current) return;
      setItems(current => {
        const ids = new Set(current.map(item => item.id));
        return [...current, ...page.items.filter(item => !ids.has(item.id))];
      });
      setOffset(page.nextOffset);
    } catch {
      if (alive.current) setError("목록을 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.");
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
  if (!items.length) return <div className="empty">조건에 맞는 내역이 없습니다.</div>;
  return <>
    {kind === "products" ? <ProductRows items={items as ProductDTO[]}/> : kind === "inventory" ? <InventoryRows items={items as ProductDTO[]}/> : <TransactionRows items={items as TransactionDTO[]} kind={kind === "sales" ? "sale" : "purchase"}/>}
    <div ref={sentinel} className="infinite-footer" aria-busy={loading}>
      <p role="status" aria-live="polite">{loading ? "다음 내역을 불러오는 중…" : offset === null ? `총 ${items.length}개를 모두 표시했습니다.` : `${items.length}개 표시 중 · 아래로 스크롤하면 더 불러옵니다.`}</p>
      {error && <p role="alert" className="alert error">{error}</p>}
      {offset !== null && <button type="button" className="button" disabled={loading} onClick={() => void more()}>{error ? "다시 시도" : loading ? "불러오는 중…" : "더 보기"}</button>}
    </div>
  </>;
}
