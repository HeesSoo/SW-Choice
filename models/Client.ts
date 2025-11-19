import mongoose, { Schema, model, models } from "mongoose";

export interface IClient {
  name: string;
  contact?: string;
  address?: string;
  memo?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const ClientSchema = new Schema<IClient>(
  {
    name: { type: String, required: true, unique: true },
    contact: { type: String, default: "" },
    address: { type: String, default: "" },
    memo: { type: String, default: "" },
  },
  {
    timestamps: true,
  }
);

export const Client = models.Client || model<IClient>("Client", ClientSchema);