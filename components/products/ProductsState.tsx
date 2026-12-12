import type { ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/Button";
import { TableSkeleton } from "@/components/ui/ListState";
import type { FeedQuery } from "@/lib/utils/feed";
import { withObjectParticle } from "@/lib/utils/format";

export const PRODUCTS_DESC = "제품 정보와 색상을 관리합니다. 거래에 쓰인 제품은 지우지 않고 비활성화합니다.";

export function PlusIcon() {
  return <svg className="ic" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>;
}

export function ProductsHead() {
  return <div className="page-head">
    <div><h1>제품</h1><p className="desc">{PRODUCTS_DESC}</p></div>
    <div className="actions"><ButtonLink href="/products/new" icon={<PlusIcon />}>제품 등록</ButtonLink></div>
  </div>;
}

/** 완료 안내: 비활성화(S-05 24:1904), 저장 후 돌아옴(24:2125). */
export function ProductsNotice({ query }: { query: FeedQuery }) {
  if (query.error) return <Alert tone="error" title="제품을 비활성화하지 못했어요">{query.error} 목록은 바뀌지 않았습니다.</Alert>;
  if (query.deactivated) return <Alert tone="success" title={`${withObjectParticle(query.deactivated)} 비활성화했어요`}>기존 거래와 재고 기록은 그대로 있어요. 목록을 처음부터 다시 불러왔습니다.</Alert>;
  if (query.saved) return <Alert tone="success" title="제품을 저장했어요">목록을 처음부터 다시 불러왔습니다.</Alert>;
  return null;
}

const FILTER_KEYS = ["search", "brand", "active"] as const;

/** 빈 화면(S-05 24:860). 조건이 있으면 조건 초기화. */
export function productsEmpty(query: FeedQuery): { title: string; description: string; action: ReactNode } {
  if (!FILTER_KEYS.some(key => query[key])) return { title: "아직 등록한 제품이 없어요", description: "제품을 등록하면 색상별 재고와 매입·매출을 기록할 수 있어요.", action: <ButtonLink href="/products/new" icon={<PlusIcon />}>제품 등록</ButtonLink> };
  const search = query.search?.trim();
  return {
    title: "조건에 맞는 제품이 없어요",
    description: search ? `"${search}"와 맞는 제품이 없습니다. 검색어나 상태를 바꿔 보세요.` : "검색어나 상태를 바꿔 보세요.",
    action: <ButtonLink variant="secondary" href="/products">조건 초기화</ButtonLink>,
  };
}

/** 로딩(S-05 24:942). */
export function ProductsSkeleton() {
  return <><ProductsHead /><TableSkeleton headers={["제품 · 규격", "브랜드", "색상 수", "전체 재고", "본사 원가", "내 원가", "판매가", "상태", "관리"]} /></>;
}

/** 오류(S-05 24:1153). */
export function ProductsError({ retry }: { retry: ReactNode }) {
  return <>
    <ProductsHead />
    <Alert tone="error" title="제품 목록을 불러오지 못했어요">검색 조건은 그대로 있어요. 잠시 후 다시 시도해 주세요.</Alert>
    <div>{retry}</div>
  </>;
}
