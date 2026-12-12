"use client";
import { useRouter } from "next/navigation";
import { deactivateProductAction } from "@/app/actions/products";
import { ConfirmSubmit } from "@/components/common/ConfirmSubmit";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { formatCount, formatKRW, withObjectParticle } from "@/lib/utils/format";
import type { ProductDTO } from "@/types/domain";

export const DEACTIVATE_MESSAGE = "기존 거래와 재고 기록은 그대로 남고, 새 매입·매출에서 이 제품을 고를 수 없게 됩니다.";

/** 비활성화를 마친 뒤 돌아갈 주소: 검색 조건은 두고 완료 안내(`deactivated`)만 바꾼다. */
export function deactivatedHref(pathname: string, search: string, name: string) {
  const params = new URLSearchParams(search);
  params.delete("saved");
  params.set("deactivated", name);
  return `${pathname}?${params.toString()}`;
}

/** Danger 버튼 → 확인 대화상자(돌아가기면 아무것도 안 바뀜) → 서버 동작 → 완료 안내. */
export function DeactivateProduct({ product }: { product: ProductDTO }) {
  const router = useRouter();
  const action = async (formData: FormData) => {
    formData.set("from", window.location.search);
    await deactivateProductAction(formData);
    router.replace(deactivatedHref(window.location.pathname, window.location.search, product.name), { scroll: false });
  };
  return <form action={action}>
    <input name="id" type="hidden" value={product.id} />
    <ConfirmSubmit title={`${withObjectParticle(product.name)} 비활성화할까요?`} message={DEACTIVATE_MESSAGE} confirmLabel="비활성화">비활성화</ConfirmSubmit>
  </form>;
}

function Actions({ product }: { product: ProductDTO }) {
  return <div className="row-actions">
    <ButtonLink variant="secondary" size="M" href={`/products/${product.id}/edit`}>수정</ButtonLink>
    {product.isActive && <DeactivateProduct product={product} />}
  </div>;
}

function ActiveBadge({ product }: { product: ProductDTO }) {
  return <Badge tone={product.isActive ? "success" : "neutral"}>{product.isActive ? "활성" : "비활성"}</Badge>;
}

/** S-05 제품 목록: PC 표 + 모바일·중간 폭 카드. */
export function ProductRows({ items }: { items: ProductDTO[] }) {
  return <>
    <div className="table-wrap pc-only"><table>
      <thead><tr><th scope="col">제품 · 규격</th><th scope="col">브랜드</th><th scope="col">색상 수</th><th scope="col">전체 재고</th><th scope="col">본사 원가</th><th scope="col">내 원가</th><th scope="col">판매가</th><th scope="col">상태</th><th scope="col">관리</th></tr></thead>
      <tbody>{items.map(product => <tr key={product.id} className={product.isActive ? undefined : "off"}>
        <td className="text"><b>{product.name}</b><small>{product.specification}</small></td>
        <td className="text">{product.brand}</td>
        <td className="num">{formatCount(product.variants.length)}</td>
        <td className="num">{formatCount(product.totalStock ?? 0)}</td>
        <td className="num">{formatKRW(product.headOfficeCost)}</td>
        <td className="num">{formatKRW(product.purchaseCost)}</td>
        <td className="num">{formatKRW(product.defaultSalePrice)}</td>
        <td className="center"><ActiveBadge product={product} /></td>
        <td className="center"><Actions product={product} /></td>
      </tr>)}</tbody>
    </table></div>
    <ul className="cards">{items.map(product => <li key={product.id} className={`mcard${product.isActive ? "" : " off"}`}>
      <div className="mcard-top"><b>{product.name}</b><ActiveBadge product={product} /></div>
      <small className="note">{[product.brand, product.specification, `색상 ${product.variants.length}개`].filter(Boolean).join(" · ")}</small>
      <dl>
        <dt>전체 재고</dt><dd>{formatCount(product.totalStock ?? 0)}</dd>
        <dt>본사 원가</dt><dd>{formatKRW(product.headOfficeCost)}</dd>
        <dt>내 원가</dt><dd>{formatKRW(product.purchaseCost)}</dd>
        <dt>판매가</dt><dd>{formatKRW(product.defaultSalePrice)}</dd>
      </dl>
      <Actions product={product} />
    </li>)}</ul>
  </>;
}
