// #67 인수 테스트용 작은 메모리 MongoDB(QA). 클라우드에는 MongoDB가 없어 목록·합계·저장을 이 가짜 DB로 실제로 돌려 본다.
// 이 이슈가 쓰는 연산자만 지원한다. 모르는 연산자를 만나면 바로 실패해 "몰래 통과"를 막는다.
import { ObjectId, type Document } from "mongodb";

type Store = Record<string, Document[]>;

function get(doc: unknown, path: string): unknown {
  // MongoDB처럼 배열 안 문서의 필드 경로는 값 배열이 된다(예: "$costProduct.purchaseCost")
  return path.split(".").reduce<unknown>((value, key) => value == null ? undefined
    : Array.isArray(value) && !/^\d+$/.test(key) ? value.map((item) => (item as Document)?.[key]).filter((item) => item !== undefined)
    : (value as Document)[key], doc);
}
const bsonType = (value: unknown) => value === undefined ? "missing" : value === null ? "null" : value instanceof ObjectId ? "objectId"
  : value instanceof Date ? "date" : typeof value === "number" ? "double" : Array.isArray(value) ? "array" : typeof value === "string" ? "string" : typeof value;
function equal(a: unknown, b: unknown): boolean {
  if (a instanceof ObjectId || b instanceof ObjectId) return a instanceof ObjectId && b instanceof ObjectId && a.equals(b);
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  return a === b;
}
const cmp = (a: unknown, b: unknown) => (a instanceof Date ? a.getTime() : (a as number)) - (b instanceof Date ? b.getTime() : (b as number));
const comparable = (a: unknown, b: unknown) => a != null && b != null && bsonType(a) === bsonType(b);

function matchValue(value: unknown, cond: unknown): boolean {
  const isOps = cond && typeof cond === "object" && !(cond instanceof ObjectId) && !(cond instanceof Date) && !Array.isArray(cond) && Object.keys(cond).some((k) => k.startsWith("$"));
  if (!isOps) return cond === null ? value == null : equal(value, cond);
  const ops = cond as Document;
  return Object.entries(ops).every(([op, arg]) => {
    switch (op) {
      case "$regex": return typeof value === "string" && new RegExp(arg as string, ops.$options ?? "").test(value);
      case "$options": return true;
      case "$gte": return comparable(value, arg) && cmp(value, arg) >= 0;
      case "$lt": return comparable(value, arg) && cmp(value, arg) < 0;
      case "$ne": return !matchValue(value, arg);
      case "$in": return (arg as unknown[]).some((item) => matchValue(value, item));
      case "$type": return bsonType(value) === arg;
      default: throw new Error(`가짜 DB에 없는 조건 연산자 ${op}`);
    }
  });
}
export function matches(doc: Document, filter: Document): boolean {
  return Object.entries(filter).every(([key, cond]) => {
    if (key === "$or") return (cond as Document[]).some((part) => matches(doc, part));
    if (key === "$and") return (cond as Document[]).every((part) => matches(doc, part));
    if (key.startsWith("$")) throw new Error(`가짜 DB에 없는 조건 ${key}`);
    return matchValue(get(doc, key), cond);
  });
}

function expr(e: unknown, doc: Document): unknown {
  if (typeof e === "string") return e.startsWith("$") ? get(doc, e.slice(1)) : e;
  if (e === null || typeof e !== "object" || Array.isArray(e) || e instanceof ObjectId || e instanceof Date) return e;
  const [op, raw] = Object.entries(e as Document)[0];
  const args = (Array.isArray(raw) ? raw : op === "$cond" ? [raw.if, raw.then, raw.else] : [raw]).map((item) => expr(item, doc));
  switch (op) {
    case "$or": return args.some(Boolean);
    case "$and": return args.every(Boolean);
    case "$eq": return (args[0] ?? null) === (args[1] ?? null) || equal(args[0], args[1]);
    case "$ifNull": return args[0] ?? args[1];
    case "$type": return bsonType(args[0]);
    case "$cond": return args[0] ? args[1] : args[2];
    case "$isNumber": return typeof args[0] === "number";
    case "$first": return Array.isArray(args[0]) ? args[0][0] : undefined;
    case "$subtract": return (args[0] as number) - (args[1] as number);
    case "$multiply": return (args[0] as number) * (args[1] as number);
    case "$add": return args.reduce<number>((s, v) => s + (v as number), 0);
    default: throw new Error(`가짜 DB에 없는 식 연산자 ${op}`);
  }
}

function project(doc: Document, projection?: Document) {
  if (!projection) return { ...doc };
  const out: Document = { _id: doc._id };
  for (const [key, on] of Object.entries(projection)) if (on) out[key] = get(doc, key);
  return out;
}

export function aggregate(store: Store, name: string, pipeline: Document[]): Document[] {
  let rows = (store[name] ?? []).map((doc) => ({ ...doc }));
  for (const stage of pipeline) {
    const [op, spec] = Object.entries(stage)[0] as [string, Document];
    if (op === "$match") rows = rows.filter((doc) => matches(doc, spec));
    else if (op === "$lookup") rows = rows.map((doc) => ({ ...doc, [spec.as]: (store[spec.from] ?? []).filter((other) => {
      const local = get(doc, spec.localField);
      return local != null && equal(get(other, spec.foreignField), local);
    }).map((other) => ({ ...other })) }));
    else if (op === "$set" || op === "$addFields") rows = rows.map((doc) => ({ ...doc, ...Object.fromEntries(Object.entries(spec).map(([k, v]) => [k, expr(v, doc)])) }));
    else if (op === "$group") {
      if (spec._id !== null) throw new Error("가짜 DB는 _id: null 그룹만 지원");
      if (!rows.length) { rows = []; continue; }
      const out: Document = { _id: null };
      for (const [key, acc] of Object.entries(spec)) {
        if (key === "_id") continue;
        const [accOp, arg] = Object.entries(acc as Document)[0];
        if (accOp !== "$sum") throw new Error(`가짜 DB에 없는 누산기 ${accOp}`);
        out[key] = rows.reduce((sum, doc) => { const v = expr(arg, doc); return sum + (typeof v === "number" ? v : 0); }, 0);
      }
      rows = [out];
    } else if (op === "$project") rows = rows.map((doc) => project(doc, spec));
    else throw new Error(`가짜 DB에 없는 단계 ${op}`);
  }
  return rows;
}

export type Calls = { name: string; op: string; args: unknown[] }[];

/** `getDb()`가 돌려줄 가짜 DB. `client`가 없어 saveTransaction은 세션 없이 실행된다. */
export function fakeDb(store: Store, calls: Calls = []) {
  return {
    collection: (name: string) => {
      store[name] ??= [];
      const list = () => store[name];
      const log = (op: string, ...args: unknown[]) => calls.push({ name, op, args });
      return {
        findOne: async (filter: Document, options?: Document) => { log("findOne", filter); const doc = list().find((d) => matches(d, filter)); return doc ? project(doc, options?.projection) : null; },
        find: (filter: Document = {}, options?: Document) => {
          log("find", filter);
          let collation: Document | undefined; let sort: Document = {}; let skip = 0; let limit = 0;
          const cursor = {
            collation: (c: Document) => { collation = c; log("collation", c); return cursor; },
            sort: (s: Document) => { sort = s; return cursor; },
            skip: (n: number) => { skip = n; log("skip", n); return cursor; },
            limit: (n: number) => { limit = n; log("limit", n); return cursor; },
            toArray: async () => {
              const rows = list().filter((d) => matches(d, filter)).map((d) => project(d, options?.projection));
              rows.sort((a, b) => {
                for (const [key, dir] of Object.entries(sort)) {
                  const x = get(a, key); const y = get(b, key);
                  let r = 0;
                  if (typeof x === "string" && typeof y === "string") r = collation ? x.localeCompare(y, collation.locale) : x < y ? -1 : x > y ? 1 : 0;
                  else if (x instanceof ObjectId && y instanceof ObjectId) r = x.toHexString().localeCompare(y.toHexString());
                  else r = cmp(x, y);
                  if (r) return r * (dir as number);
                }
                return 0;
              });
              return rows.slice(skip, limit ? skip + limit : undefined);
            },
          };
          return cursor;
        },
        aggregate: (pipeline: Document[]) => { log("aggregate", pipeline); const rows = aggregate(store, name, pipeline); return { next: async () => rows[0] ?? null, toArray: async () => rows }; },
        distinct: async (key: string) => [...new Set(list().map((d) => get(d, key)))],
        insertOne: async (doc: Document) => { log("insertOne", doc); const insertedId = doc._id ?? new ObjectId(); list().push({ ...doc, _id: insertedId }); return { insertedId }; },
        updateOne: async (filter: Document, update: Document) => {
          log("updateOne", filter, update);
          const doc = list().find((d) => matches(d, filter));
          if (doc) Object.assign(doc, update.$set ?? {});
          return { matchedCount: doc ? 1 : 0, modifiedCount: doc ? 1 : 0 };
        },
        deleteOne: async (filter: Document) => {
          log("deleteOne", filter);
          const index = list().findIndex((d) => matches(d, filter));
          if (index >= 0) list().splice(index, 1);
          return { deletedCount: index >= 0 ? 1 : 0 };
        },
      };
    },
  };
}
