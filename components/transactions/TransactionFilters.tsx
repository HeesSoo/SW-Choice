"use client";
import { CalendarInput } from "@/components/common/CalendarInput";
import { Combobox } from "@/components/common/Combobox";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { filterKey, type FeedQuery } from "@/lib/utils/feed";

export const TRANSACTION_STATUS_OPTIONS = [{ value: "", label: "전체" }, { value: "ACTIVE", label: "정상" }, { value: "CANCELED", label: "취소" }];
export const TRANSACTION_TYPE_OPTIONS = [{ value: "", label: "전체" }, { value: "PRODUCT", label: "등록 제품" }, { value: "MANUAL", label: "직접 입력" }];

type Kind = "sale" | "purchase";

/** S-07·S-09 검색 카드. 이름·값은 기존(start·end·search·party·brand·color·status·type) 그대로. */
export function TransactionFilters({ kind, query, brands }: { kind: Kind; query: FeedQuery & { start: string; end: string }; brands: string[] }) {
  const sale = kind === "sale";
  const root = sale ? "sales" : "purchases";
  const party = "거래처"; // #67: 매출도 "거래처"(주소 이름 `party`는 그대로)
  const id = (name: string) => `${root}-${name}`;
  return <form key={filterKey(query)} className="card search-card" aria-label="검색과 필터">
    <div className="grid g4">
      <div className="field"><label htmlFor={id("start")}>기간 시작</label><CalendarInput id={id("start")} name="start" defaultValue={query.start} placeholder="시작일" /></div>
      <div className="field"><label htmlFor={id("end")}>기간 끝</label><CalendarInput id={id("end")} name="end" defaultValue={query.end} placeholder="종료일" /></div>
      <TextField id={id("search")} name="search" label="검색어" placeholder="제품 이름으로 검색" defaultValue={query.search ?? ""} />
      <TextField id={id("party")} name="party" label={party} placeholder={`${party} 이름`} defaultValue={query.party ?? ""} />
      <div className="field"><label htmlFor={id("brand")}>브랜드</label><Combobox id={id("brand")} name="brand" defaultValue={query.brand ?? ""} options={[{ value: "", label: "전체 브랜드" }, ...brands.map(brand => ({ value: brand, label: brand }))]} /></div>
      <TextField id={id("color")} name="color" label="색상" placeholder="색상 이름" defaultValue={query.color ?? ""} />
      <div className="field"><label htmlFor={id("status")}>상태</label><Combobox id={id("status")} name="status" defaultValue={query.status ?? ""} searchable={false} options={TRANSACTION_STATUS_OPTIONS} /></div>
      <div className="field"><label htmlFor={id("type")}>유형</label><Combobox id={id("type")} name="type" defaultValue={query.type ?? ""} searchable={false} options={TRANSACTION_TYPE_OPTIONS} /></div>
    </div>
    <div className="actions search-actions">
      <ButtonLink variant="ghost" href={`/${root}`}>조건 초기화</ButtonLink>
      <Button type="submit">검색</Button>
    </div>
  </form>;
}
