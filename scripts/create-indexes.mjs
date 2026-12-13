import { MongoClient } from "mongodb";
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI 환경 변수가 필요합니다.");
const environment = process.argv[2] ?? process.env.NODE_ENV ?? "development";
const baseName = process.env.MONGODB_DB_NAME?.trim();
const configuredName = environment === "development" ? process.env.MONGODB_DB_NAME_DEVELOPMENT?.trim() : process.env.MONGODB_DB_NAME_PRODUCTION?.trim();
const databaseName = configuredName || (environment === "development" && baseName ? `${baseName}Dev` : baseName);
if (!databaseName) throw new Error("MongoDB 데이터베이스 이름 환경 변수가 필요합니다.");
const client = new MongoClient(process.env.MONGODB_URI); const db = client.db(databaseName);
try {
  await Promise.all([
    db.collection("products").createIndex({ productCode: 1 }, { unique: true, sparse: true }),
    db.collection("products").createIndex({ name: 1, _id: 1 }, { name: "feed_name_ko", collation: { locale: "ko" } }),
    db.collection("products").createIndexes([{ key: { name: 1 } }, { key: { brand: 1 } }, { key: { isActive: 1 } }]),
    db.collection("productVariants").createIndexes([{ key: { productId: 1 } }, { key: { sku: 1 }, unique: true, sparse: true }, { key: { isActive: 1 } }, { key: { productId: 1, normalizedColorName: 1 }, unique: true }]),
    // #67: 거래처 이름 중복 방지(정규화한 이름 유니크)와 목록 정렬(가나다순). 앱도 저장 전에 같은 이름을 먼저 확인한다.
    db.collection("partners").createIndex({ normalizedName: 1 }, { name: "partner_name_unique", unique: true }),
    db.collection("partners").createIndex({ name: 1, _id: 1 }, { name: "partner_feed_name_ko", collation: { locale: "ko" } }),
    ...["purchases", "sales"].map((name) => db.collection(name).createIndexes([{ key: { [name === "purchases" ? "purchasedAt" : "soldAt"]: -1 } }, { key: { [name === "purchases" ? "purchasedAt" : "soldAt"]: -1, _id: -1 }, name: "feed_date" }, { key: { productId: 1, status: 1, inputType: 1, productVariantId: 1 }, name: "feed_stock" }, { key: { productId: 1 } }, { key: { productVariantId: 1 } }, { key: { status: 1 } }, { key: { createdAt: -1 } }]))
  ]);
  console.log(`${environment === "development" ? "개발" : "운영"} DB(${databaseName}) 인덱스를 생성했습니다.`);
} finally { await client.close(); }
