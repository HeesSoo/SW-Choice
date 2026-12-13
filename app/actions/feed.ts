"use server";
import { requireSession } from "@/lib/auth/session";
import { catalogFeed, transactionFeed } from "@/lib/dal/feed";
import { partnerFeed } from "@/lib/dal/partners";
import type { FeedKind, FeedQuery } from "@/lib/utils/feed";
import { z } from "zod";

const querySchema = z.object(Object.fromEntries(
  ["search", "brand", "active", "sort", "stock", "start", "end", "party", "color", "status", "type"].map(key => [key, z.string().max(200).optional()]),
));

export async function loadFeed(kind: FeedKind, query: FeedQuery, offset: number) {
  await requireSession();
  query = querySchema.parse(query);
  if (kind === "products" || kind === "inventory") return catalogFeed(kind, query, offset);
  if (kind === "sales" || kind === "purchases") return transactionFeed(kind, query, offset);
  if (kind === "partners") return partnerFeed(query, offset);
  throw new Error("올바르지 않은 목록입니다.");
}
