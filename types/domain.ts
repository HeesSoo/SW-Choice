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
