import type { ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { FeedQuery } from "@/lib/utils/feed";

export const INVENTORY_DESC = "제품별로 묶어 색상마다 재고를 보여 줍니다. 0개는 품절, 부족 기준 이하는 부족입니다.";

export function InventoryHead() {
  return <div className="page-head"><div><h1>재고</h1><p className="desc">{INVENTORY_DESC}</p></div></div>;
}

/** 부족만·품절만 보기 안내(S-04 마지막 23:871). 대시보드 카드에서 들어올 때도 같다. */
export function StockFilterNotice({ stock }: { stock?: string }) {
  if (stock === "low") return <Alert tone="info" title="부족한 색상만 보고 있어요">대시보드의 &quot;부족 재고 보기&quot;에서 들어오면 이 조건이 자동으로 선택됩니다.</Alert>;
  if (stock === "out") return <Alert tone="info" title="품절된 색상만 보고 있어요">대시보드의 &quot;품절 재고 보기&quot;에서 들어오면 이 조건이 자동으로 선택됩니다.</Alert>;
  return null;
}

const FILTER_KEYS = ["search", "brand", "active", "stock"] as const;

/** 빈 화면(S-04 23:513) 문구. 조건이 있으면 조건 초기화, 없으면 제품 등록으로 안내한다. */
export function inventoryEmpty(query: FeedQuery): { title: string; description: string; action: ReactNode } {
  const filtered = FILTER_KEYS.some(key => query[key]);
  if (!filtered) return { title: "아직 등록된 재고가 없어요", description: "제품을 등록하면 색상별 재고가 여기에 보여요.", action: <ButtonLink href="/products/new">제품 등록</ButtonLink> };
  const search = query.search?.trim();
  return {
    title: "조건에 맞는 재고가 없어요",
    description: search ? `"${search}"와 맞는 제품·색상이 없습니다. 검색어나 재고 조건을 바꿔 보세요.` : "검색어나 재고 조건을 바꿔 보세요.",
    action: <ButtonLink variant="secondary" href="/inventory">조건 초기화</ButtonLink>,
  };
}

/** 로딩(S-04 23:597): 표·카드 모양 스켈레톤 + 불러오는 중. */
export function InventorySkeleton() {
  return <>
    <InventoryHead />
    <div className="table-wrap pc-only" aria-hidden="true"><table>
      <thead><tr>{["제품", "브랜드", "규격", "색상", "색상 재고", "제품 재고", "상태"].map(head => <th scope="col" key={head}>{head}</th>)}</tr></thead>
      <tbody>{Array.from({ length: 5 }, (_, row) => <tr key={row}>{Array.from({ length: 7 }, (_, col) => <td key={col}><span className="sk" /></td>)}</tr>)}</tbody>
    </table></div>
    <ul className="cards" aria-hidden="true">{[0, 1].map(card => <li className="mcard" key={card}><span className="sk" /><span className="sk big" /><span className="sk" /></li>)}</ul>
    <div className="list-footer"><Spinner label="불러오는 중…" /></div>
  </>;
}

/** 오류(S-04 23:785): 검색 조건은 그대로, 다시 시도. */
export function InventoryError({ retry }: { retry: ReactNode }) {
  return <>
    <InventoryHead />
    <Alert tone="error" title="재고 목록을 불러오지 못했어요">검색 조건은 그대로 있어요. 잠시 후 다시 시도해 주세요.</Alert>
    <div>{retry}</div>
  </>;
}
