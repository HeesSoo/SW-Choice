import mongoose, { Schema, model, models } from "mongoose";
import { Brand, PrintType } from "@/types/enum";

export interface ISale {
  saleDate: string;
  name: string;
  brand: string;
  quantity: number;
  unitPrice: number;
  memo: string;
  printType: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const SaleSchema = new Schema<ISale>(
  {
    saleDate: { type: String, required: true },
    name: { type: String, required: true },
    brand: { type: String, enum: Object.values(Brand), required: true },
    quantity: { type: Number, required: true, default: 0 },
    unitPrice: { type: Number, required: true, default: 0 },
    memo: { type: String, default: "" },
    printType: { type: String, enum: Object.values(PrintType), required: true },
  },
  {
    timestamps: true,
  }
);

export const Sale = models.Sale || model<ISale>("Sale", SaleSchema);
