import type { ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/Button";
import { TableSkeleton } from "@/components/ui/ListState";
import { PlusIcon } from "@/components/products/ProductsState";
import type { Kind } from "@/lib/dal/transactions";
import type { FeedQuery } from "@/lib/utils/feed";
import { formatPeriod, withDirectionParticle, withObjectParticle, withSubjectParticle, withTopicParticle } from "@/lib/utils/format";

export const TRANSACTIONS_DESC = "기본 기간은 서울 기준 이번 달 1일부터 오늘까지예요. 최신 거래일 순으로 보여 줍니다.";
export const TRANSACTION_DONE = "재고와 대시보드에 바로 반영했고, 목록을 처음부터 다시 불러왔습니다.";

/** 매입/매출에 따라 바뀌는 글자와 주소. */
export function transactionText(kind: Kind) {
  const sale = kind === "sale";
  return { label: sale ? "매출" : "매입", root: sale ? "sales" : "purchases", party: "거래처" } as const; // #67: 매출도 "거래처"
}

export const TRANSACTION_HEADERS = (kind: Kind) => ["거래일", "제품 · 브랜드 · 규격", "색상", "수량", "단가", "합계", transactionText(kind).party, "유형", "상태", "관리"];

export function TransactionsHead({ kind }: { kind: Kind }) {
  const { label, root } = transactionText(kind);
  return <div className="page-head">
    <div><h1>{label}</h1><p className="desc">{TRANSACTIONS_DESC}</p></div>
    <div className="actions"><ButtonLink href={`/${root}/new`} icon={<PlusIcon />}>{label} 등록</ButtonLink></div>
  </div>;
}

/** 취소 거부(S-07 25:3277), 완료(취소 25:3565·25:5853), 완료(저장 후 25:3850·25:6166). */
export function TransactionsNotice({ kind, query }: { kind: Kind; query: FeedQuery }) {
  const { label } = transactionText(kind);
  if (query.error) return <Alert tone="error" title={`이 ${withTopicParticle(label)} 취소할 수 없어요`}>{query.error} 목록은 바뀌지 않았습니다.</Alert>;
  if (query.canceled) return <Alert tone="success" title={`${withObjectParticle(label)} 취소했어요`}>{TRANSACTION_DONE}</Alert>;
  if (query.saved) return <Alert tone="success" title={`${withObjectParticle(label)} 저장했어요`}>{TRANSACTION_DONE}</Alert>;
  return null;
}

/** 빈 화면(S-07 25:1959, S-09 25:4451). 기간 기본값이 늘 있으므로 조건 초기화 + 등록. */
export function transactionsEmpty(kind: Kind, query: FeedQuery): { title: string; description: string; action: ReactNode } {
  const { label, root } = transactionText(kind);
  const search = query.search?.trim();
  const period = formatPeriod(query.start, query.end);
  const where = period === "전체 기간" ? "전체 기간에서" : `${period} 사이에`;
  return {
    title: `조건에 맞는 ${withSubjectParticle(label)} 없어요`,
    description: `${search ? `"${search}"${withDirectionParticle(search).slice(search.length)} ` : ""}${where} 찾은 거래가 없습니다. 기간을 넓히거나 검색어를 바꿔 보세요.`,
    action: <><ButtonLink variant="secondary" href={`/${root}`}>조건 초기화</ButtonLink><ButtonLink href={`/${root}/new`} icon={<PlusIcon />}>{label} 등록</ButtonLink></>,
  };
}

/** 로딩(S-07 25:2064, S-09 25:4556). */
export function TransactionsSkeleton({ kind }: { kind: Kind }) {
  return <><TransactionsHead kind={kind} /><TableSkeleton headers={TRANSACTION_HEADERS(kind)} /></>;
}

/** 오류(S-07 25:2310, S-09 25:4802). */
export function TransactionsError({ kind, retry }: { kind: Kind; retry: ReactNode }) {
  return <>
    <TransactionsHead kind={kind} />
    <Alert tone="error" title={`${transactionText(kind).label} 목록을 불러오지 못했어요`}>검색 조건은 그대로 있어요. 잠시 후 다시 시도해 주세요.</Alert>
    <div>{retry}</div>
  </>;
}
