import { Brand } from "@/types/enum";
import mongoose, { Schema, model, models } from "mongoose";

export interface IProduct {
  name: string;
  brand: string;
  stock: number;
  purchasePrice: number;
  salePrice: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true },
    brand: { type: String, enum: Object.values(Brand), required: true },
    stock: { type: Number, required: true, default: 0 },
    purchasePrice: { type: Number, required: true, default: 0 },
    salePrice: { type: Number, required: true, default: 0 },
    createdAt: { type: Date, required: true, default: new Date() },
    updatedAt: { type: Date, required: true, default: new Date() },
  },
  {
    timestamps: true,
  }
);

export const Product = models.Product || model<IProduct>("Product", ProductSchema);
