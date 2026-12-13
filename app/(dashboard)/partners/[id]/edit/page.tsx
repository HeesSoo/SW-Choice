import { requireSession } from "@/lib/auth/session";
import { notFound } from "next/navigation";
import { PartnerForm, PartnerFormHead } from "@/components/partners/PartnerForm";
import { getPartner } from "@/lib/dal/partners";

/** #67 S-12 거래처 수정. 없는 ID면 찾을 수 없음 화면. */
export default async function EditPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const partner = await getPartner((await params).id);
  if (!partner) notFound();
  return <><PartnerFormHead editing /><PartnerForm partner={partner} /></>;
}
