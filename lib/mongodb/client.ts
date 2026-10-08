import "server-only";
import { MongoClient, type Db } from "mongodb";
import { resolveDatabaseName } from "@/lib/mongodb/database-name";

declare global { var __swChoiceMongo: Promise<MongoClient> | undefined; }

function clientPromise() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI 환경 변수가 필요합니다.");
  global.__swChoiceMongo ??= new MongoClient(uri).connect().catch((error) => {
    global.__swChoiceMongo = undefined;
    throw error;
  });
  return global.__swChoiceMongo;
}

export async function getDb(): Promise<Db> {
  return (await clientPromise()).db(resolveDatabaseName());
}
