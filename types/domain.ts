export type InputType = "PRODUCT" | "MANUAL";
export type TransactionStatus = "ACTIVE" | "CANCELED";

export interface VariantDTO {
  id: string;
  productId: string;
  colorName: string;
  colorCode: string | null;
  sku: string | null;
  openingStock: number;
  lowStockThreshold: number;
  isActive: boolean;
  stock?: number;
}

export interface ProductDTO {
  id: string;
  productCode: string | null;
  name: string;
  specification: string;
  brand: string;
  headOfficeCost: number;
  purchaseCost: number;
  defaultSalePrice: number;
  isActive: boolean;
  variants: VariantDTO[];
  totalStock?: number;
}

export interface TransactionDTO {
  id: string;
  date: string;
  inputType: InputType;
  productId: string | null;
  productVariantId: string | null;
  productSnapshot: { name: string; specification: string; brand: string };
  variantSnapshot: { colorName: string; colorCode: string | null };
  quantity: number;
  unitAmount: number;
  totalAmount: number;
  partyName: string | null;
  frontPrintContent?: string | null;
  backPrintContent?: string | null;
  note: string | null;
  status: TransactionStatus;
}

/** #67 REQ-17: 거래처. 이름만 필수, 번호(`phone`)·이메일·주소는 없으면 null. */
export interface PartnerDTO {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
}

/** #67 REQ-20: 매입 목록 기간 합계(정상 거래만). */
export interface PurchaseTotals { count: number; totalAmount: number }
/** #67 REQ-20: 매출 목록 기간 합계. 순이익은 원가를 아는 정상 등록 제품 매출만, 원가 모름(직접 입력 등)은 건수·금액을 따로 낸다. */
export interface SaleTotals extends PurchaseTotals { profit: number; profitCount: number; unknownCostCount: number; unknownCostAmount: number }
