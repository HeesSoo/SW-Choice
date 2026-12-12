import { redirect } from "next/navigation";
import { RouteStatus } from "@/components/auth/RouteStatus";
import { verifySession } from "@/lib/auth/session";
export const dynamic = "force-dynamic";

// S-02: 세션 있음 → /dashboard, 없음 → /login. 확인 중은 app/loading.tsx, 확인 실패는 오류 카드.
export default async function Home() {
  let signedIn: boolean;
  try { signedIn = Boolean(await verifySession()); } catch { return <RouteStatus state="error"/>; }
  redirect(signedIn ? "/dashboard" : "/login");
}
