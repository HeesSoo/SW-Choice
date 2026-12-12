import { Badge } from "@/components/ui/Badge";
import { formatCount } from "@/lib/utils/format";
import { stockStatus, worstStockStatus } from "@/lib/inventory/stock-status";
import type { ProductDTO, VariantDTO } from "@/types/domain";

const off = (product: ProductDTO, variant?: VariantDTO) => !product.isActive || (variant ? !variant.isActive : false);

/** 색상칩은 색상명과 함께만 쓴다(색만으로 구분하지 않음). 색 코드가 없으면 회색. */
function ColorName({ variant }: { variant: VariantDTO }) {
  return <span className="color-name"><span className="color-chip" aria-hidden="true" style={{ backgroundColor: variant.colorCode ?? "var(--disabledBg)" }} />{variant.colorName}</span>;
}

function StatusBadge({ variant }: { variant: VariantDTO }) {
  const status = stockStatus(variant.stock, variant.lowStockThreshold);
  return <Badge tone={status.tone}>{status.label}</Badge>;
}

/** PC(1100px 이상) 제품별 그룹 표: 제품 행(이름·브랜드·규격·제품 재고) + 색상 행(색상·색상 재고·상태). */
export function InventoryTable({ items }: { items: ProductDTO[] }) {
  return <div className="table-wrap pc-only"><table>
    <thead><tr><th scope="col">제품</th><th scope="col">브랜드</th><th scope="col">규격</th><th scope="col">색상</th><th scope="col">색상 재고</th><th scope="col">제품 재고</th><th scope="col">상태</th></tr></thead>
    <tbody>{items.flatMap(product => product.variants.map((variant, index) => {
      const first = index === 0;
      const className = [index === product.variants.length - 1 ? "group-end" : "", off(product, variant) ? "off" : ""].filter(Boolean).join(" ") || undefined;
      return <tr key={variant.id} className={className}>
        <td className="text">{first && <><b>{product.name}</b>{!product.isActive && <small>비활성 제품</small>}</>}</td>
        <td className="text">{first && product.brand}</td>
        <td className="text">{first && product.specification}</td>
        <td className="text"><ColorName variant={variant} />{!variant.isActive && <small>비활성 색상</small>}</td>
        <td className="num">{formatCount(variant.stock ?? 0)}</td>
        <td className="num">{first && <b>{formatCount(product.totalStock ?? 0)}</b>}</td>
        <td className="center"><StatusBadge variant={variant} /></td>
      </tr>;
    }))}</tbody>
  </table></div>;
}

/** 모바일·중간 폭 펼침 카드: 위에 제품 재고, 펼치면 색상별 재고. */
export function InventoryCards({ items }: { items: ProductDTO[] }) {
  return <ul className="cards">{items.map((product, index) => {
    const worst = worstStockStatus(product.variants);
    return <li key={product.id}><details className={`mcard${off(product) ? " off" : ""}`} open={index === 0}>
      <summary>
        <span className="mcard-top"><b>{product.name}</b><Badge tone={worst.tone}>{worst.label}</Badge></span>
        <small className="note">{[product.brand, product.specification, `색상 ${product.variants.length}개`, product.isActive ? "" : "비활성 제품"].filter(Boolean).join(" · ")}</small>
        <span className="note">제품 재고</span>
        <span className="stock-total">{formatCount(product.totalStock ?? 0)}</span>
        <span className="note">눌러서 색상별 재고 보기</span>
      </summary>
      <ul className="vlist">{product.variants.map(variant => <li key={variant.id} className={off(product, variant) ? "off" : undefined}>
        <span><ColorName variant={variant} />{!variant.isActive && <small className="note"> · 비활성</small>}</span>
        <span>{formatCount(variant.stock ?? 0)} <StatusBadge variant={variant} /></span>
      </li>)}</ul>
    </details></li>;
  })}</ul>;
}

export function InventoryRows({ items }: { items: ProductDTO[] }) {
  return <><InventoryTable items={items} /><InventoryCards items={items} /></>;
}
