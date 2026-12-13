// #67 REQ-17: 거래처 규칙(순수 함수). 서버(DAL)와 화면이 같이 쓴다.
import type { PartnerDTO } from "@/types/domain";

export const PARTNER_MESSAGES = {
  duplicate: "같은 이름의 거래처가 이미 있어요.",
  cannotEdit: "수정할 수 없는 거래처입니다.",
  cannotDelete: "삭제할 수 없는 거래처입니다.",
};

/** 중복 확인용 이름: 앞뒤 공백을 지우고, 안쪽 여러 칸 공백은 한 칸으로, 소문자로(`ko-KR`). */
export function normalizePartnerName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("ko-KR");
}

/** 매출 폼 거래처 칸 선택지: 이름에 친 글자가 든 거래처만(대소문자·앞뒤 공백 무시), 받은 순서(가나다순) 그대로. 설명 줄은 거래처 번호. */
export function partnerOptions(partners: PartnerDTO[], query = "") {
  const needle = query.trim().toLocaleLowerCase("ko-KR");
  return partners
    .filter((partner) => !needle || partner.name.toLocaleLowerCase("ko-KR").includes(needle))
    .map((partner) => ({ value: partner.name, label: partner.name, description: partner.phone ?? undefined }));
}
