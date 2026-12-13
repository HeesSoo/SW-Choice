import type { ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/Button";
import { TableSkeleton } from "@/components/ui/ListState";
import { PlusIcon } from "@/components/products/ProductsState";
import { PARTNER_HEADERS, PARTNER_TEXT as TEXT } from "@/lib/partners/form";
import type { FeedQuery } from "@/lib/utils/feed";
import { withDirectionParticle } from "@/lib/utils/format";

/** #67 S-11 머리: 제목 + 설명 + "거래처 등록". */
export function PartnersHead() {
  return <div className="page-head">
    <div><h1>{TEXT.listTitle}</h1><p className="desc">{TEXT.listDesc}</p></div>
    <div className="actions"><ButtonLink href="/partners/new" icon={<PlusIcon />}>거래처 등록</ButtonLink></div>
  </div>;
}

/** 완료 안내(저장 후 돌아옴 348:5441, 삭제 348:5324)와 삭제 거부. */
export function PartnersNotice({ query }: { query: FeedQuery }) {
  if (query.error) return <Alert tone="error" title={TEXT.rejectedTitle}>{query.error} 목록은 바뀌지 않았습니다.</Alert>;
  if (query.deleted) return <Alert tone="success" title={TEXT.deletedTitle}>{TEXT.deletedBody}</Alert>;
  if (query.saved) return <Alert tone="success" title={TEXT.savedTitle}>{TEXT.savedBody}</Alert>;
  return null;
}

/** 빈 목록(348:4695)·검색 결과 없음(348:4820). */
export function partnersEmpty(query: FeedQuery): { title: string; description: string; action: ReactNode } {
  const search = query.search?.trim();
  const add = <ButtonLink href="/partners/new" icon={<PlusIcon />}>거래처 등록</ButtonLink>;
  if (!search) return { title: TEXT.emptyTitle, description: TEXT.emptyBody, action: add };
  return {
    title: TEXT.noResultTitle,
    description: `"${search}"${withDirectionParticle(search).slice(search.length)} 찾은 거래처가 없어요. 검색어를 바꾸거나 조건을 초기화해 보세요.`,
    action: <><ButtonLink variant="secondary" href="/partners">조건 초기화</ButtonLink>{add}</>,
  };
}

/** 로딩(348:4953). */
export function PartnersSkeleton() {
  return <><PartnersHead /><TableSkeleton headers={PARTNER_HEADERS} /></>;
}

/** 오류(348:5106). */
export function PartnersError({ retry }: { retry: ReactNode }) {
  return <>
    <PartnersHead />
    <Alert tone="error" title={TEXT.loadErrorTitle}>{TEXT.loadErrorBody}</Alert>
    <div>{retry}</div>
  </>;
}
