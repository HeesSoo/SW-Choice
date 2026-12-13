"use client";
import { useRouter } from "next/navigation";
import { cancelTransactionAction } from "@/app/actions/transactions";
import { ConfirmSubmit } from "@/components/common/ConfirmSubmit";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { formatCount, formatKRW, formatMonthDay, withObjectParticle } from "@/lib/utils/format";
import type { TransactionDTO } from "@/types/domain";

type Kind = "sale" | "purchase";
const label = (kind: Kind) => (kind === "sale" ? "매출" : "매입");
export const CANCELED_NOTE = "취소됨 · 변경 불가";

/** 취소를 마친 뒤 돌아갈 주소: 검색 조건은 두고 완료 안내(`canceled`)만 바꾼다. */
export function canceledHref(pathname: string, search: string) {
  const params = new URLSearchParams(search);
  params.delete("saved");
  params.delete("error");
  params.set("canceled", "1");
  return `${pathname}?${params.toString()}`;
}

/** #67 REQ-19: 색상이 빈 직접 입력 매출은 색상 글자를 빼고 보인다. */
const colorOf = (transaction: TransactionDTO) => transaction.variantSnapshot.colorName?.trim() ?? "";
/** 모바일 카드 제목: "제품명 · 색상", 색상이 비면 제품명만. */
export const cardTitle = (transaction: TransactionDTO) => [transaction.productSnapshot.name, colorOf(transaction)].filter(Boolean).join(" · ");

/** 취소 확인 대화상자 글자(S-07 25:2983, S-09 25:5531). */
export function cancelSummary(kind: Kind, transaction: TransactionDTO) {
  const color = colorOf(transaction);
  const qty = formatCount(transaction.quantity);
  const stock = transaction.inputType === "PRODUCT"
    ? `취소하면 ${color} 재고가 ${qty} ${kind === "sale" ? "늘어납니다" : "줄어듭니다"}.`
    : "직접 입력 거래라 재고는 바뀌지 않습니다.";
  return {
    title: `이 ${withObjectParticle(label(kind))} 취소할까요?`,
    lines: [`${formatMonthDay(transaction.date)} · ${[transaction.productSnapshot.name, color, qty].filter(Boolean).join(" ")} (${formatKRW(transaction.totalAmount)})`, `${stock} 취소한 거래는 다시 살릴 수 없어요.`] as const,
    confirmLabel: `${label(kind)} 취소`,
  };
}

/** Danger 버튼 → 확인 대화상자(돌아가기면 아무것도 안 바뀜) → 기존 서버 동작 → 완료 안내. 거부되면 서버가 `?error=`로 돌려보낸다. */
export function CancelTransaction({ kind, transaction }: { kind: Kind; transaction: TransactionDTO }) {
  const router = useRouter();
  const summary = cancelSummary(kind, transaction);
  const action = async (formData: FormData) => {
    formData.set("from", window.location.search);
    await cancelTransactionAction(formData);
    router.replace(canceledHref(window.location.pathname, window.location.search), { scroll: false });
  };
  return <form action={action}>
    <input type="hidden" name="id" value={transaction.id} /><input type="hidden" name="kind" value={kind} />
    <ConfirmSubmit title={summary.title} message={<>{summary.lines[0]}<br />{summary.lines[1]}</>} confirmLabel={summary.confirmLabel}>취소</ConfirmSubmit>
  </form>;
}

function Actions({ kind, transaction }: { kind: Kind; transaction: TransactionDTO }) {
  if (transaction.status === "CANCELED") return <span className="note">{CANCELED_NOTE}</span>;
  return <span className="row-actions">
    <ButtonLink variant="secondary" size="M" href={`/${kind === "sale" ? "sales" : "purchases"}/${transaction.id}/edit`}>수정</ButtonLink>
    <CancelTransaction kind={kind} transaction={transaction} />
  </span>;
}

function TypeBadge({ transaction }: { transaction: TransactionDTO }) {
  return <Badge tone={transaction.inputType === "PRODUCT" ? "info" : "neutral"}>{transaction.inputType === "PRODUCT" ? "등록 제품" : "직접 입력"}</Badge>;
}
function StatusBadge({ transaction }: { transaction: TransactionDTO }) {
  return <Badge tone={transaction.status === "ACTIVE" ? "success" : "danger"}>{transaction.status === "ACTIVE" ? "정상" : "취소"}</Badge>;
}

const brandSpec = (transaction: TransactionDTO) => [transaction.productSnapshot.brand, transaction.productSnapshot.specification].filter(Boolean).join(" · ");
const party = (transaction: TransactionDTO) => transaction.partyName || "-";

/** S-07·S-09 거래 목록: PC 표 + 모바일·중간 폭 카드. */
export function TransactionRows({ items, kind }: { items: TransactionDTO[]; kind: Kind }) {
  return <>
    <div className="table-wrap pc-only"><table>
      <thead><tr><th scope="col">거래일</th><th scope="col">제품 · 브랜드 · 규격</th><th scope="col">색상</th><th scope="col">수량</th><th scope="col">단가</th><th scope="col">합계</th><th scope="col">거래처</th><th scope="col">유형</th><th scope="col">상태</th><th scope="col">관리</th></tr></thead>
      <tbody>{items.map(transaction => <tr key={transaction.id} className={transaction.status === "CANCELED" ? "off" : undefined}>
        <td className="num">{formatMonthDay(transaction.date)}</td>
        <td className="text"><b>{transaction.productSnapshot.name}</b><small>{brandSpec(transaction)}</small></td>
        <td className="text">{colorOf(transaction) || "-"}</td>
        <td className="num">{formatCount(transaction.quantity)}</td>
        <td className="num">{formatKRW(transaction.unitAmount)}</td>
        <td className="num"><b>{formatKRW(transaction.totalAmount)}</b></td>
        <td className="text">{party(transaction)}</td>
        <td className="center"><TypeBadge transaction={transaction} /></td>
        <td className="center"><StatusBadge transaction={transaction} /></td>
        <td className="center"><Actions kind={kind} transaction={transaction} /></td>
      </tr>)}</tbody>
    </table></div>
    <ul className="cards">{items.map(transaction => <li className={`mcard${transaction.status === "CANCELED" ? " off" : ""}`} key={transaction.id}>
      <div className="mcard-top"><span>{formatMonthDay(transaction.date)}</span><span><TypeBadge transaction={transaction} /> <StatusBadge transaction={transaction} /></span></div>
      <b>{cardTitle(transaction)}</b>
      <small className="note">{brandSpec(transaction)}</small>
      <dl>
        <dt>수량 × 단가</dt><dd>{formatCount(transaction.quantity)} × {formatKRW(transaction.unitAmount)}</dd>
        <dt>합계</dt><dd><b>{formatKRW(transaction.totalAmount)}</b></dd>
        <dt>거래처</dt><dd>{party(transaction)}</dd>
      </dl>
      {transaction.status === "CANCELED" ? <p className="note">{CANCELED_NOTE}</p> : <Actions kind={kind} transaction={transaction} />}
    </li>)}</ul>
  </>;
}
