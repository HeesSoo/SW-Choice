import { DashboardView } from "@/components/dashboard/DashboardView";
import { getDashboardData } from "@/lib/dal/dashboard";

// 이슈 #10: 서울 기준 이번 달·정상 거래만·DB 집계. 렌더링은 레이아웃의 force-dynamic을 따른다(캐시 없음).
export default async function DashboardPage() {
  const now = new Date();
  const data = await getDashboardData(now);
  return <DashboardView data={data} now={now}/>;
}
