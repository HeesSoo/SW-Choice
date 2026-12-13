import type { ReactNode } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { formatCount, formatKRW, formatSeoulLongDate, formatSeoulMonthToDate, formatShortDate } from "@/lib/utils/format";
import type { TransactionDTO } from "@/types/domain";

export const LOW_STOCK_HREF = "/inventory?stock=low&active=true";
export const OUT_OF_STOCK_HREF = "/inventory?stock=out&active=true";

export type DashboardData = {
  activeProducts: number;
  activeVariants: number;
  totalStock: number;
  lowStock: number;
  outOfStock: number;
  monthPurchase: number;
  monthSale: number;
  recentPurchases: TransactionDTO[];
  recentSales: TransactionDTO[];
};

/** S-03 머리: 제목, 서울 기준 오늘, 등록 버튼 둘. 로딩·오류 화면에서도 같은 머리를 쓴다. */
export function DashboardHead({ now = new Date() }: { now?: Date }) {
  return <div className="page-head">
    <div><h1>대시보드</h1><p className="desc">{formatSeoulLongDate(now)} · 서울 기준</p></div>
    <div className="actions">
      <ButtonLink variant="secondary" href="/purchases/new">매입 등록</ButtonLink>
      <ButtonLink href="/sales/new">매출 등록</ButtonLink>
    </div>
  </div>;
}

function Metric({ label, value, note, tone, href, more }: { label: string; value: string; note: string; tone?: "warn" | "bad"; href?: string; more?: string }) {
  const body = <><span>{label}</span><b>{value}</b><small>{note}</small>{href && more && <em>{more} →</em>}</>;
  const className = ["metric", tone].filter(Boolean).join(" ");
  return href ? <Link className={className} href={href}>{body}</Link> : <div className={className}>{body}</div>;
}

function Recent({ title, href, rows, kind }: { title: string; href: string; rows: TransactionDTO[]; kind: "purchase" | "sale" }) {
  const name = kind === "sale" ? "매출" : "매입";
  return <section className="card" aria-labelledby={`recent-${kind}`}>
    <div className="card-head"><h2 id={`recent-${kind}`}>{title}</h2><ButtonLink variant="ghost" size="M" href={href}>전체 보기</ButtonLink></div>
    <p className="note">취소된 거래는 빼고 최신순으로 보여 줍니다.</p>
    {rows.length ? <div className="table-wrap"><table>
      <thead><tr><th scope="col">거래일</th><th scope="col">제품 · 색상</th><th scope="col">수량</th><th scope="col">합계</th></tr></thead>
      <tbody>{rows.map((t) => <tr key={t.id}>
        <td className="num">{formatShortDate(t.date)}</td>
        <td className="text"><b>{t.productSnapshot.name}</b><small>{[t.variantSnapshot.colorName?.trim(), t.inputType === "MANUAL" && "직접 입력"].filter(Boolean).join(" · ")}</small></td>
        <td className="num">{formatCount(t.quantity)}</td>
        <td className="num"><b>{formatKRW(t.totalAmount)}</b></td>
      </tr>)}</tbody>
    </table></div> : <div className="state-block compact"><p><b>아직 정상 {name} 기록이 없어요</b></p><ButtonLink variant="secondary" size="M" href={`/${kind === "sale" ? "sales" : "purchases"}/new`}>{name} 등록</ButtonLink></div>}
  </section>;
}

/** S-03 대시보드 본문(기본·빈 화면). 부족·품절 카드는 1개 이상일 때 같은 조건의 재고 목록 링크가 된다. */
export function DashboardView({ data, now = new Date() }: { data: DashboardData; now?: Date }) {
  const empty = data.activeProducts === 0 && !data.recentPurchases.length && !data.recentSales.length;
  const period = `${formatSeoulMonthToDate(now)} · 정상 거래 합계`;
  return <>
    <DashboardHead now={now}/>
    {empty && <Alert tone="info" title="처음이라 아직 기록이 없어요">제품을 먼저 등록하면 재고와 매입·매출을 기록할 수 있어요.</Alert>}
    <div className="metrics">
      <Metric label="활성 제품" value={formatCount(data.activeProducts)} note={`활성 색상 ${formatCount(data.activeVariants)}`}/>
      <Metric label="전체 재고" value={formatCount(data.totalStock)} note="모든 색상 재고의 합"/>
      <Metric label="부족 색상" value={formatCount(data.lowStock)} note="부족 기준 이하" tone={data.lowStock ? "warn" : undefined} href={data.lowStock ? LOW_STOCK_HREF : undefined} more="부족 재고 보기"/>
      <Metric label="품절 색상" value={formatCount(data.outOfStock)} note="재고 0개" tone={data.outOfStock ? "bad" : undefined} href={data.outOfStock ? OUT_OF_STOCK_HREF : undefined} more="품절 재고 보기"/>
    </div>
    <div className="metrics two">
      <Metric label="이번 달 매입 금액" value={formatKRW(data.monthPurchase)} note={period}/>
      <Metric label="이번 달 매출 금액" value={formatKRW(data.monthSale)} note={period}/>
    </div>
    <div className="grid g2 gap-lg">
      <Recent title="최근 매입 5건" href="/purchases" rows={data.recentPurchases} kind="purchase"/>
      <Recent title="최근 매출 5건" href="/sales" rows={data.recentSales} kind="sale"/>
    </div>
  </>;
}

/** S-03 로딩(22:480): 카드 모양 스켈레톤 + 안내 한 줄. */
export function DashboardSkeleton({ now }: { now?: Date }) {
  const bar = (big?: boolean, key?: number): ReactNode => <span key={key} className={big ? "sk big" : "sk"}/>;
  return <>
    <DashboardHead now={now}/>
    <div className="metrics" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div className="metric" key={i}>{bar()}{bar(true)}{bar()}</div>)}</div>
    <div className="metrics two" aria-hidden="true">{[0, 1].map((i) => <div className="metric" key={i}>{bar()}{bar(true)}</div>)}</div>
    <Spinner label="최신 숫자를 불러오는 중이에요…"/>
  </>;
}

/** S-03 오류(22:546). retry는 클라이언트 경계에서 넘긴다. */
export function DashboardError({ retry, now }: { retry: ReactNode; now?: Date }) {
  return <>
    <DashboardHead now={now}/>
    <Alert tone="error" title="대시보드를 불러오지 못했어요">숫자와 최근 거래를 가져오는 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.</Alert>
    <div className="state-block"><h2>아직 보여 드릴 숫자가 없어요</h2><p>다시 시도를 누르면 최신 값을 불러옵니다.</p><div className="actions">{retry}</div></div>
  </>;
}
