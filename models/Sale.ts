import mongoose, { Schema, model, models } from "mongoose";
import { PrintType } from "@/types/enum";

export interface ISale {
  productId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  clientName: string;
  saleDate: string;
  name: string;
  quantity: number;
  unitPrice: number;
  memo: string;
  printType: string;
  setQuantity: number; // 세트 개수 (0: 재고 관리 안 함, 1: 직접 입력, 2-4: 세트)
  createdAt?: Date;
  updatedAt?: Date;
}

const SaleSchema = new Schema<ISale>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: false },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: false },
    clientName: { type: String, required: true },
    saleDate: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, default: 0 },
    unitPrice: { type: Number, required: true, default: 0 },
    memo: { type: String, default: "" },
    printType: { type: String, enum: Object.values(PrintType), required: true },
    setQuantity: { type: Number, required: true, default: 1 }, // 기본값 1 (직접 입력)
  },
  {
    timestamps: true,
  }
);

export const Sale = models.Sale || model<ISale>("Sale", SaleSchema);
