/** 저장 중·불러오는 중 표시. 움직임 줄이기 설정이면 돌지 않는다(app/globals.css `.spin`). */
export function Spinner({ label }: { label?: string }) {
  return label
    ? <span className="busy" role="status"><span className="spin" aria-hidden="true" />{label}</span>
    : <span className="spin" aria-hidden="true" />;
}
