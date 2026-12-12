// 이슈 #9: 거래 스냅숏과 연결 규칙(순수 함수). 이슈 #2 결정 2(같은 연결이면 기존 스냅숏 유지)·3(연결을 바꾸지 않는 수정은 비활성이어도 허용).
type InputType = "PRODUCT" | "MANUAL";

export type ProductSnapshot = { name: string; specification: string; brand: string };
export type VariantSnapshot = { colorName: string; colorCode: string | null };
export type Snapshot = { productSnapshot: ProductSnapshot; variantSnapshot: VariantSnapshot };

/** 기존 거래(수정 전). 유형이 없으면 과거 데이터: 제품·색상 ID가 둘 다 있으면 등록 제품. */
export type SnapshotSource = { inputType?: InputType | null; productId: string | null; productVariantId: string | null; productSnapshot?: ProductSnapshot | null; variantSnapshot?: VariantSnapshot | null };
export type SnapshotInput = { inputType: InputType; productId: string | null; productVariantId: string | null; name: string; specification: string; brand: string; colorName: string };
/** 입력이 가리키는 제품·색상의 지금 정보(없으면 null). */
export type LinkTarget = {
  product: { name: string; specification: string; brand: string; isActive: boolean } | null;
  variant: { colorName: string; colorCode?: string | null; isActive: boolean } | null;
};

const sameId = (a: string | null, b: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const linked = (source: SnapshotSource) => (source.inputType ?? (source.productId && source.productVariantId ? "PRODUCT" : "MANUAL")) === "PRODUCT";

/** 수정이 기존 연결(같은 제품·색상)을 그대로 쓰는가. */
export function sameLink(existing: SnapshotSource | null, input: SnapshotInput): boolean {
  if (!existing || input.inputType !== "PRODUCT" || !linked(existing)) return false;
  return sameId(existing.productId, input.productId) && sameId(existing.productVariantId, input.productVariantId);
}

/** 연결 허용 판단. 괜찮으면 null, 아니면 한국어 이유. */
export function linkError(existing: SnapshotSource | null, input: SnapshotInput, target: LinkTarget): string | null {
  if (input.inputType === "MANUAL") return null;
  if (!target.product || !target.variant) return "제품과 색상 조합이 올바르지 않습니다.";
  if (sameLink(existing, input)) return null;
  if (!target.product.isActive || !target.variant.isActive) return "비활성 제품이나 색상으로는 새로 연결할 수 없습니다.";
  return null;
}

/** 저장할 스냅숏. 직접 입력은 입력값, 같은 연결이면 기존 스냅숏, 그 밖에는 새 연결의 지금 정보. */
export function decideSnapshot(existing: SnapshotSource | null, input: SnapshotInput, target: LinkTarget): Snapshot {
  if (input.inputType === "MANUAL") return { productSnapshot: { name: input.name, specification: input.specification, brand: input.brand }, variantSnapshot: { colorName: input.colorName, colorCode: null } };
  if (sameLink(existing, input) && existing?.productSnapshot && existing.variantSnapshot) return { productSnapshot: existing.productSnapshot, variantSnapshot: existing.variantSnapshot };
  if (!target.product || !target.variant) throw new Error("제품과 색상 조합이 올바르지 않습니다.");
  return {
    productSnapshot: { name: target.product.name, specification: target.product.specification, brand: target.product.brand },
    variantSnapshot: { colorName: target.variant.colorName, colorCode: target.variant.colorCode ?? null },
  };
}
