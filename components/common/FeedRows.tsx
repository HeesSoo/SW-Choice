"use client";
import { cancelTransactionAction } from "@/app/actions/transactions";
import { ConfirmSubmit } from "@/components/common/ConfirmSubmit";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { formatDate, formatKRW } from "@/lib/utils/format";
import type { ProductDTO, TransactionDTO } from "@/types/domain";

function Actions({ root, kind, id }: { root: string; kind: "sale" | "purchase"; id: string }) {
  return <div className="row-actions">
    <ButtonLink variant="secondary" size="M" href={`/${root}/${id}/edit`}>수정</ButtonLink>
    <form action={cancelTransactionAction}>
      <input type="hidden" name="id" value={id}/><input type="hidden" name="kind" value={kind}/>
      <ConfirmSubmit title="이 거래를 취소할까요?" message="취소한 거래는 다시 정상으로 되돌릴 수 없어요. 등록 제품 거래라면 재고가 다시 계산돼요." confirmLabel="거래 취소">취소</ConfirmSubmit>
    </form>
  </div>;
}

function TypeBadge({ transaction }: { transaction: TransactionDTO }) {
  return <Badge tone={transaction.inputType === "PRODUCT" ? "info" : "neutral"}>{transaction.inputType === "PRODUCT" ? "등록" : "직접"}</Badge>;
}
function StatusBadge({ transaction }: { transaction: TransactionDTO }) {
  return <Badge tone={transaction.status === "ACTIVE" ? "success" : "neutral"}>{transaction.status === "ACTIVE" ? "정상" : "취소"}</Badge>;
}

export function TransactionRows({ items, kind }: { items: TransactionDTO[]; kind: "sale" | "purchase" }) {
  const root = kind === "sale" ? "sales" : "purchases";
  return <>
    <div className="table-wrap pc-only"><table>
      <thead><tr><th scope="col">거래일</th><th scope="col">제품</th><th scope="col">브랜드 / 규격</th><th scope="col">색상</th><th scope="col">수량</th><th scope="col">단가</th><th scope="col">합계</th><th scope="col">{kind === "sale" ? "고객" : "매입처"}</th><th scope="col">유형 / 상태</th><th scope="col">관리</th></tr></thead>
      <tbody>{items.map((transaction) => <tr key={transaction.id} className={transaction.status === "CANCELED" ? "off" : undefined}>
        <td className="num">{formatDate(transaction.date)}</td>
        <td className="text">{transaction.productSnapshot.name}</td>
        <td className="text">{transaction.productSnapshot.brand}<small>{transaction.productSnapshot.specification}</small></td>
        <td className="text">{transaction.variantSnapshot.colorName}</td>
        <td className="num">{transaction.quantity}개</td>
        <td className="num">{formatKRW(transaction.unitAmount)}</td>
        <td className="num">{formatKRW(transaction.totalAmount)}</td>
        <td className="text">{transaction.partyName}</td>
        <td className="center"><TypeBadge transaction={transaction}/> <StatusBadge transaction={transaction}/></td>
        <td className="center">{transaction.status === "ACTIVE" && <Actions root={root} kind={kind} id={transaction.id}/>}</td>
      </tr>)}</tbody>
    </table></div>
    <ul className="cards">{items.map((transaction) => <li className={`mcard${transaction.status === "CANCELED" ? " off" : ""}`} key={transaction.id}>
      <div className="mcard-top"><b>{transaction.productSnapshot.name} · {transaction.variantSnapshot.colorName}</b><StatusBadge transaction={transaction}/></div>
      <small className="note">{formatDate(transaction.date)} · {transaction.productSnapshot.brand} · {transaction.inputType === "PRODUCT" ? "등록 제품" : "직접 입력"}</small>
      <dl>
        <dt>수량</dt><dd>{transaction.quantity}개</dd>
        <dt>단가</dt><dd>{formatKRW(transaction.unitAmount)}</dd>
        <dt>합계</dt><dd><strong>{formatKRW(transaction.totalAmount)}</strong></dd>
        {transaction.partyName && <><dt>{kind === "sale" ? "고객" : "매입처"}</dt><dd>{transaction.partyName}</dd></>}
      </dl>
      {transaction.status === "ACTIVE" && <Actions root={root} kind={kind} id={transaction.id}/>}
    </li>)}</ul>
  </>;
}
