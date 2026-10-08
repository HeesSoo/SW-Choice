import "server-only";
import type { Document } from "mongodb";
import { getDb } from "@/lib/mongodb/client";
import { currentSeoulMonthRange } from "@/lib/utils/date";
import { escapeSearch, feedPage, FEED_SIZE, validOffset, type FeedKind, type FeedQuery } from "@/lib/utils/feed";
import type { ProductDTO, TransactionDTO } from "@/types/domain";
import { registeredTransactionMatch, manualTransactionMatch, transactionInputType } from "@/lib/inventory/transaction-type";

export async function feedBrands(kind: FeedKind): Promise<string[]> {
  const db = await getDb();
  const catalog = kind === "products" || kind === "inventory";
  const values = await db.collection(catalog ? "products" : kind).distinct(catalog ? "brand" : "productSnapshot.brand");
  return values.filter((v): v is string => typeof v === "string" && !!v).sort((a, b) => a.localeCompare(b, "ko"));
}

export async function catalogFeed(kind: "products" | "inventory", query: FeedQuery, offset = 0) {
  validOffset(offset);
  const db = await getDb();
  const match: Document = {};
  if (query.brand) match.brand = query.brand;
  if (kind === "products") {
    if (query.search) match.name = { $regex: escapeSearch(query.search), $options: "i" };
    if (query.active === "true" || query.active === "false") match.isActive = query.active === "true";
  }
  const pagedEarly = kind === "products" && query.sort !== "stock";
  const pipeline: Document[] = [{ $match: match }];
  if (pagedEarly) pipeline.push({ $sort: { name: 1, _id: 1 } }, { $skip: offset }, { $limit: FEED_SIZE + 1 });
  pipeline.push(
    { $lookup: { from: "productVariants", localField: "_id", foreignField: "productId", as: "variants" } },
    ...["purchases", "sales"].map(from => ({ $lookup: {
      from, localField: "_id", foreignField: "productId", as: from,
      pipeline: [{ $match: { status: "ACTIVE", ...registeredTransactionMatch() } }, { $group: { _id: "$productVariantId", quantity: { $sum: "$quantity" } } }],
    } })),
    { $set: { variants: { $map: { input: "$variants", as: "v", in: { $mergeObjects: ["$$v", { stock: { $subtract: [
      { $add: ["$$v.openingStock", { $sum: { $map: { input: { $filter: { input: "$purchases", as: "t", cond: { $eq: ["$$t._id", "$$v._id"] } } }, as: "t", in: "$$t.quantity" } } }] },
      { $sum: { $map: { input: { $filter: { input: "$sales", as: "t", cond: { $eq: ["$$t._id", "$$v._id"] } } }, as: "t", in: "$$t.quantity" } } },
    ] } }] } } } } },
    { $set: { totalStock: { $sum: "$variants.stock" } } },
  );
  if (kind === "inventory") {
    const conditions: Document[] = [];
    if (query.search) conditions.push({ $regexMatch: { input: { $concat: ["$name", " ", "$$v.colorName"] }, regex: escapeSearch(query.search), options: "i" } });
    if (query.active === "true" || query.active === "false") conditions.push({ $eq: [{ $and: ["$isActive", "$$v.isActive"] }, query.active === "true"] });
    if (query.stock === "out") conditions.push({ $eq: ["$$v.stock", 0] });
    if (query.stock === "low") conditions.push({ $and: [{ $gt: ["$$v.stock", 0] }, { $lte: ["$$v.stock", "$$v.lowStockThreshold"] }] });
    if (conditions.length) pipeline.push({ $set: { variants: { $filter: { input: "$variants", as: "v", cond: { $and: conditions } } } } });
    pipeline.push({ $match: { "variants.0": { $exists: true } } }, { $set: { maxStock: { $max: "$variants.stock" } } });
  }
  if (!pagedEarly) {
    const sort = query.sort === "stock" || query.sort === "total" ? { totalStock: -1, _id: 1 } : query.sort === "variant" ? { maxStock: -1, _id: 1 } : { name: 1, _id: 1 };
    pipeline.push({ $sort: sort }, { $skip: offset }, { $limit: FEED_SIZE + 1 });
  }
  pipeline.push({ $project: { name: 1, specification: 1, brand: 1, headOfficeCost: 1, purchaseCost: 1, defaultSalePrice: 1, isActive: 1, totalStock: 1,
    "variants._id": 1, "variants.colorName": 1, "variants.colorCode": 1, "variants.openingStock": 1, "variants.lowStockThreshold": 1, "variants.isActive": 1, "variants.stock": 1 } });
  const docs = await db.collection("products").aggregate(pipeline, { collation: { locale: "ko" } }).toArray();
  const items: ProductDTO[] = docs.map(p => ({ id: p._id.toHexString(), productCode: null, name: p.name, specification: p.specification, brand: p.brand,
    headOfficeCost: p.headOfficeCost, purchaseCost: p.purchaseCost, defaultSalePrice: p.defaultSalePrice, isActive: p.isActive, totalStock: p.totalStock,
    variants: (p.variants as Document[]).map(v => ({ id: v._id.toHexString(), productId: p._id.toHexString(), colorName: v.colorName, colorCode: v.colorCode ?? null, sku: null, openingStock: v.openingStock, lowStockThreshold: v.lowStockThreshold, isActive: v.isActive, stock: v.stock })).sort((a, b) => a.colorName.localeCompare(b.colorName, "ko")),
  }));
  return feedPage(items, offset);
}

export async function transactionFeed(kind: "sales" | "purchases", query: FeedQuery, offset = 0) {
  validOffset(offset);
  const db = await getDb();
  const dateField = kind === "sales" ? "soldAt" : "purchasedAt";
  const partyField = kind === "sales" ? "customerName" : "supplierName";
  const defaults = currentSeoulMonthRange();
  const match: Document = {};
  for (const [param, field] of [["search", "productSnapshot.name"], ["party", partyField], ["color", "variantSnapshot.colorName"]]) {
    if (query[param]) match[field] = { $regex: escapeSearch(query[param]!), $options: "i" };
  }
  if (query.brand) match["productSnapshot.brand"] = query.brand;
  if (query.status) match.status = query.status;
  if (query.type === "PRODUCT") Object.assign(match, registeredTransactionMatch());
  else if (query.type === "MANUAL") Object.assign(match, manualTransactionMatch());
  const dates: Document = {};
  const start = query.start ?? defaults.start;
  const end = query.end ?? defaults.end;
  for (const value of [start, end]) if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)))) throw new Error("날짜를 확인해 주세요.");
  if (start) dates.$gte = new Date(`${start}T00:00:00.000Z`);
  if (end) dates.$lt = new Date(Date.parse(`${end}T00:00:00.000Z`) + 86400000);
  if (start && end && start > end) throw new Error("조회 시작일이 종료일보다 늦습니다.");
  if (Object.keys(dates).length) match[dateField] = dates;
  const docs = await db.collection(kind).find(match).sort({ [dateField]: -1, _id: -1 }).skip(offset).limit(FEED_SIZE + 1).toArray();
  const items: TransactionDTO[] = docs.map(d => ({ id: d._id.toHexString(), date: d[dateField].toISOString(), inputType: transactionInputType(d), productId: d.productId?.toHexString() ?? null,
    productVariantId: d.productVariantId?.toHexString() ?? null, productSnapshot: d.productSnapshot, variantSnapshot: d.variantSnapshot, quantity: d.quantity,
    unitAmount: d[kind === "sales" ? "unitPrice" : "unitCost"], totalAmount: d.totalAmount, partyName: d[partyField] ?? null, frontPrintContent: d.frontPrintContent ?? null, backPrintContent: d.backPrintContent ?? null, note: d.note ?? null, status: d.status }));
  return feedPage(items, offset);
}
