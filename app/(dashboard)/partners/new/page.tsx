import { requireSession } from "@/lib/auth/session";
import { PartnerForm, PartnerFormHead } from "@/components/partners/PartnerForm";

/** #67 S-12 거래처 등록. */
export default async function NewPartnerPage() {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  return <><PartnerFormHead /><PartnerForm /></>;
}
