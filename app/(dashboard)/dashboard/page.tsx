import { requireSession } from "@/lib/auth/session";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { getDashboardData } from "@/lib/dal/dashboard";

// 이슈 #10: 서울 기준 이번 달·정상 거래만·DB 집계. 렌더링은 레이아웃의 force-dynamic을 따른다(캐시 없음).
export default async function DashboardPage() {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const now = new Date();
  const data = await getDashboardData(now);
  return <DashboardView data={data} now={now}/>;
}
