import type { ReactNode } from "react";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Spinner } from "./Spinner";

/** 빈 목록·첫 조회 결과 없음(Figma S-05 24:860). 제목 + 설명 + 다음 행동. */
export function EmptyState({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return <div className="state-block">
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {action && <div className="actions">{action}</div>}
  </div>;
}

/** 첫 로딩 스켈레톤(Figma S-05 24:942). 막대는 읽지 않고 글자 한 줄만 읽힌다. */
export function ListSkeleton({ columns = 6, rows = 5 }: { columns?: number; rows?: number }) {
  return <div className="skeleton">
    <div className="table-wrap" aria-hidden="true">
      {Array.from({ length: rows }, (_, row) => <div className="skeleton-row" key={row}>
        {Array.from({ length: columns }, (_, col) => <span className="sk" key={col} />)}
      </div>)}
    </div>
    <div className="list-footer"><Spinner label="목록을 불러오는 중…" /></div>
  </div>;
}

/** 표·카드 모양 첫 로딩(S-04 23:597, S-05 24:942). PC는 머리글이 있는 표, 모바일은 카드 2장. */
export function TableSkeleton({ headers, rows = 5, cards = 2 }: { headers: string[]; rows?: number; cards?: number }) {
  return <>
    <div className="table-wrap pc-only" aria-hidden="true"><table>
      <thead><tr>{headers.map(head => <th scope="col" key={head}>{head}</th>)}</tr></thead>
      <tbody>{Array.from({ length: rows }, (_, row) => <tr key={row}>{headers.map((_, col) => <td key={col}><span className="sk" /></td>)}</tr>)}</tbody>
    </table></div>
    <ul className="cards" aria-hidden="true">{Array.from({ length: cards }, (_, card) => <li className="mcard" key={card}><span className="sk" /><span className="sk big" /><span className="sk" /></li>)}</ul>
    <div className="list-footer"><Spinner label="불러오는 중…" /></div>
  </>;
}

export type ListFooterState = "more" | "loading" | "end" | "error";

/** 목록 아래쪽(Figma S-05 마지막 24:1234 · 추가 조회 오류 24:1453). 20개씩 이어 불러오기. */
export function ListFooter({ state, count, onMore }: { state: ListFooterState; count: number; onMore: () => void }) {
  return <div className="list-footer">
    {state === "loading" && <Spinner label="불러오는 중…" />}
    {state === "end" && <p className="end-note" role="status">{`마지막 항목까지 모두 보았어요. (총 ${count}개)`}</p>}
    {state === "error" && <>
      <Alert tone="error" title="다음 목록을 불러오지 못했어요">이미 불러온 목록은 그대로 있어요. 다시 시도를 눌러 주세요.</Alert>
      <Button variant="secondary" onClick={onMore}>다시 시도</Button>
    </>}
    {state === "more" && <>
      <Button variant="secondary" onClick={onMore}>더 보기</Button>
      <p className="note">20개씩 불러옵니다. 아래로 내려도 이어서 불러와요.</p>
    </>}
  </div>;
}
