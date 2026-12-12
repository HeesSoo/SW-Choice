import { buttonClass } from "@/components/ui/Button";

export type RouteState = "dashboard" | "login" | "loading" | "error";

const COPY: Record<RouteState, { title: string; desc: string }> = {
  dashboard: { title: "대시보드로 이동하고 있어요", desc: "로그인 상태를 확인했어요. 잠시만 기다려 주세요." },
  login: { title: "로그인이 필요해요", desc: "로그인 화면으로 이동합니다." },
  loading: { title: "접속 상태를 확인하고 있어요", desc: "확인이 끝나면 자동으로 이동합니다." },
  error: { title: "접속 상태를 확인하지 못했어요", desc: "인터넷 연결을 확인한 뒤 다시 시도해 주세요." },
};

/** S-02 루트 이동 화면. 운영 메뉴 없이 가운데 카드 하나. 이동 버튼은 새로 불러오도록 a 태그를 쓴다. */
export function RouteStatus({ state }: { state: RouteState }) {
  const copy = COPY[state];
  const busy = state === "dashboard" || state === "loading";
  return <main className="center-screen">
    <div className="status-card" role={state === "error" ? "alert" : "status"}>
      <span className="logo" aria-hidden="true">SW</span>
      {busy && <span className="spin" aria-hidden="true"/>}
      <h1 className={state === "error" ? "danger" : undefined}>{copy.title}</h1>
      <p className="desc">{copy.desc}</p>
      {state === "login" && <div className="actions"><a className={buttonClass({})} href="/login">로그인 화면으로</a></div>}
      {state === "error" && <div className="actions">
        <a className={buttonClass({})} href="/">다시 시도</a>
        <a className={buttonClass({ variant: "secondary" })} href="/login">로그인 화면으로</a>
      </div>}
    </div>
  </main>;
}
