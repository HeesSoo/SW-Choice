import { Brand } from "@/types/enum";
import mongoose, { Schema, model, models } from "mongoose";

export interface IPurchase {
  purchaseDate: string;
  name: string;
  brand: string;
  quantity: number;
  unitPrice: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const PurchaseSchema = new Schema<IPurchase>(
  {
    purchaseDate: { type: String, required: true },
    name: { type: String, required: true },
    brand: { type: String, enum: Object.values(Brand), required: true },
    quantity: { type: Number, required: true, default: 0 },
    unitPrice: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
  }
);

export const Purchase = models.Purchase || model<IPurchase>("Purchase", PurchaseSchema);
