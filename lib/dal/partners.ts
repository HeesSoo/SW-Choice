import "server-only";
import { MongoServerError, ObjectId, type Document } from "mongodb";
import { getDb } from "@/lib/mongodb/client";
import { oid, validId } from "./catalog";
import { normalizePartnerName, PARTNER_MESSAGES } from "@/lib/partners/rules";
import { escapeSearch, feedPage, FEED_SIZE, validOffset, type FeedQuery } from "@/lib/utils/feed";
import type { PartnerDTO } from "@/types/domain";

// #67 REQ-17: 거래처(`partners`). 거래는 거래처를 ID로 가리키지 않고 이름 글자만 저장하므로, 고치거나 지워도 지난 거래는 그대로다.
const COLLECTION = "partners";
const KO = { locale: "ko" };
const SORT = { name: 1, _id: 1 } as const;

export type PartnerInput = { name: string; phone: string | null; email: string | null; address: string | null };

export function toPartnerDTO(doc: Document): PartnerDTO {
  return { id: doc._id.toHexString(), name: doc.name, phone: doc.phone ?? null, email: doc.email ?? null, address: doc.address ?? null };
}

/** 매출 폼 거래처 칸용: 전부, 이름 가나다순. */
export async function listPartners(): Promise<PartnerDTO[]> {
  const docs = await (await getDb()).collection(COLLECTION).find({}, { projection: { name: 1, phone: 1, email: 1, address: 1 } }).collation(KO).sort(SORT).toArray();
  return docs.map(toPartnerDTO);
}

/** S-11 목록: 이름 가나다순 20개 단위(+1개 더 읽어 다음 위치 판단). `search`는 이름·번호 부분 일치, 대소문자 무시. */
export async function partnerFeed(query: FeedQuery, offset = 0) {
  validOffset(offset);
  const search = query.search?.trim();
  const filter: Document = search ? { $or: ["name", "phone"].map((field) => ({ [field]: { $regex: escapeSearch(search), $options: "i" } })) } : {};
  const docs = await (await getDb()).collection(COLLECTION).find(filter).collation(KO).sort(SORT).skip(offset).limit(FEED_SIZE + 1).toArray();
  return feedPage(docs.map(toPartnerDTO), offset);
}

/** ID 하나만 조회. 잘못된 ID면 DB를 부르지 않고 null. */
export async function getPartner(id: string): Promise<PartnerDTO | null> {
  if (!validId(id)) return null;
  const doc = await (await getDb()).collection(COLLECTION).findOne({ _id: new ObjectId(id) });
  return doc ? toPartnerDTO(doc) : null;
}

const isDuplicateKey = (error: unknown) => error instanceof MongoServerError && error.code === 11000;

/**
 * 새로 저장(`id` 없음) 또는 수정. 정규화한 이름이 같은 다른 거래처가 있으면 거부한다(유니크 인덱스가 없는 DB에서도 앱이 먼저 확인).
 * 거래(`sales.customerName`)는 따라 고치지 않는다.
 */
export async function savePartner(input: PartnerInput, id?: string): Promise<string> {
  const db = await getDb();
  const collection = db.collection(COLLECTION);
  const partnerId = id === undefined ? undefined : validId(id) ? new ObjectId(id) : null;
  if (partnerId === null) throw new Error(PARTNER_MESSAGES.cannotEdit);
  const normalizedName = normalizePartnerName(input.name);
  const same = await collection.findOne({ normalizedName, ...(partnerId ? { _id: { $ne: partnerId } } : {}) }, { projection: { _id: 1 } });
  if (same) throw new Error(PARTNER_MESSAGES.duplicate);
  const now = new Date();
  const fields = { name: input.name, normalizedName, phone: input.phone, email: input.email, address: input.address, updatedAt: now };
  try {
    if (partnerId) {
      const result = await collection.updateOne({ _id: partnerId }, { $set: fields });
      if (!result.matchedCount) throw new Error(PARTNER_MESSAGES.cannotEdit);
      return partnerId.toHexString();
    }
    return (await collection.insertOne({ ...fields, createdAt: now })).insertedId.toHexString();
  } catch (error) {
    if (isDuplicateKey(error)) throw new Error(PARTNER_MESSAGES.duplicate);
    throw error;
  }
}

/** 실제 삭제. 없는 ID·이미 지운 거래처는 거부. */
export async function deletePartner(id: string): Promise<void> {
  if (!validId(id)) throw new Error(PARTNER_MESSAGES.cannotDelete);
  const result = await (await getDb()).collection(COLLECTION).deleteOne({ _id: oid(id) });
  if (!result.deletedCount) throw new Error(PARTNER_MESSAGES.cannotDelete);
}
