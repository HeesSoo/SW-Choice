import { formatCases, formatKRW, formatSignedKRW, formatTotalsPeriod } from "@/lib/utils/format";
import type { PurchaseTotals, SaleTotals } from "@/types/domain";

type Kind = "sale" | "purchase";

export const TOTALS_TEXT = {
  title: "조회 기간 합계",
  canceled: "취소 거래는 합계에서 빼요.",
  unknownCost: (count: number, amount: number) => `직접 입력 등 원가를 모르는 매출 ${formatCases(count)}(${formatKRW(amount)})은 순이익에서 뺐어요.`,
};

/**
 * #67 S-07·S-09 기간 합계 카드(REQ-20). 검색 카드와 목록 사이. 지금 조회 조건 전체를 서버에서 한 번 집계한 값이라
 * 무한 스크롤로 더 불러와도 그대로이고, 검색·조건 초기화로 주소가 바뀌면 새 조건으로 다시 계산된다.
 */
export function TransactionTotals({ kind, totals, start, end }: { kind: Kind; totals: PurchaseTotals | SaleTotals; start?: string; end?: string }) {
  const titleId = `${kind === "sale" ? "sales" : "purchases"}-totals`;
  const sale = kind === "sale" ? (totals as SaleTotals) : null;
  return <section className="card totals" aria-labelledby={titleId}>
    <div className="totals-head"><h2 id={titleId}>{TOTALS_TEXT.title}</h2><p className="note">{formatTotalsPeriod(start, end)}</p></div>
    <div className="totals-grid" aria-live="polite">
      <div className="total-item"><span>{sale ? "총 매출" : "총 매입"}</span><b>{formatKRW(totals.totalAmount)}</b><small>정상 거래 {formatCases(totals.count)}</small></div>
      {sale && <div className="total-item"><span>순이익</span><b className={sale.profit < 0 ? "neg" : undefined}>{formatSignedKRW(sale.profit)}</b><small>내 원가 기준 · {formatCases(sale.profitCount)}</small></div>}
    </div>
    {sale && sale.unknownCostCount > 0 && <p className="note">{TOTALS_TEXT.unknownCost(sale.unknownCostCount, sale.unknownCostAmount)}</p>}
    <p className="note">{TOTALS_TEXT.canceled}</p>
  </section>;
}
