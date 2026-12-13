"use client";
import { deletePartnerAction } from "@/app/actions/partners";
import { ConfirmSubmit } from "@/components/common/ConfirmSubmit";
import { ButtonLink } from "@/components/ui/Button";
import { dash, PARTNER_HEADERS, PARTNER_TEXT as TEXT } from "@/lib/partners/form";
import type { PartnerDTO } from "@/types/domain";

/** Danger "삭제" → 확인 대화상자(돌아가기면 아무것도 안 바뀜) → 서버 동작(실제 삭제) → `/partners?deleted=1`. 거부되면 검색 조건을 두고 `?error=`. */
export function DeletePartner({ partner }: { partner: PartnerDTO }) {
  const action = async (formData: FormData) => {
    formData.set("from", window.location.search);
    await deletePartnerAction(formData);
  };
  return <form action={action}>
    <input type="hidden" name="id" value={partner.id} />
    <ConfirmSubmit title={TEXT.deleteTitle} message={TEXT.deleteBody} confirmLabel={TEXT.deleteConfirm}>삭제</ConfirmSubmit>
  </form>;
}

function Actions({ partner }: { partner: PartnerDTO }) {
  return <span className="row-actions">
    <ButtonLink variant="secondary" size="M" href={`/partners/${partner.id}/edit`}>수정</ButtonLink>
    <DeletePartner partner={partner} />
  </span>;
}

/** #67 S-11 거래처 목록: PC 표 + 모바일·중간 폭 카드. 빈 칸은 "-". */
export function PartnerRows({ items }: { items: PartnerDTO[] }) {
  return <>
    <div className="table-wrap pc-only"><table>
      <thead><tr>{PARTNER_HEADERS.map(head => <th scope="col" key={head}>{head}</th>)}</tr></thead>
      <tbody>{items.map(partner => <tr key={partner.id}>
        <td className="text"><b>{partner.name}</b></td>
        <td className="text">{dash(partner.phone)}</td>
        <td className="text">{dash(partner.email)}</td>
        <td className="text wrap">{dash(partner.address)}</td>
        <td className="center"><Actions partner={partner} /></td>
      </tr>)}</tbody>
    </table></div>
    <ul className="cards">{items.map(partner => <li className="mcard" key={partner.id}>
      <div className="mcard-top"><b>{partner.name}</b></div>
      <dl>
        <dt>거래처 번호</dt><dd>{dash(partner.phone)}</dd>
        <dt>이메일</dt><dd>{dash(partner.email)}</dd>
        <dt>주소</dt><dd>{dash(partner.address)}</dd>
      </dl>
      <Actions partner={partner} />
    </li>)}</ul>
  </>;
}
