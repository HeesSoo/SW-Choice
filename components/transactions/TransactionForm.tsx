"use client";

import { useActionState, useMemo, useState } from "react";
import { saveTransactionAction } from "@/app/actions/transactions";
import { CalendarInput } from "@/components/common/CalendarInput";
import { Combobox } from "@/components/common/Combobox";
import { SubmitButton } from "@/components/common/SubmitButton";
import { seoulDateValue } from "@/lib/utils/date";
import type { ProductDTO, TransactionDTO } from "@/types/domain";

export function TransactionForm({ kind, products, transaction }: { kind: "purchase" | "sale"; products: ProductDTO[]; transaction?: TransactionDTO }) {
  const [state, action] = useActionState(saveTransactionAction, {});
  const [type, setType] = useState<"PRODUCT" | "MANUAL">(transaction?.inputType ?? "PRODUCT");
  const [productId, setProductId] = useState(transaction?.productId ?? "");
  const [variantId, setVariantId] = useState(transaction?.productVariantId ?? "");
  const product = useMemo(() => products.find((item) => item.id === productId), [products, productId]);
  const [unitAmount, setUnitAmount] = useState(transaction?.unitAmount ?? (kind === "sale" ? product?.defaultSalePrice : product?.purchaseCost) ?? 0);
  const date = transaction ? seoulDateValue(transaction.date) : seoulDateValue();
  const selectProduct = (id: string) => {
    const selected = products.find((item) => item.id === id);
    setProductId(id);
    setVariantId("");
    setUnitAmount(kind === "sale" ? selected?.defaultSalePrice ?? 0 : selected?.purchaseCost ?? 0);
  };

  return <form action={(formData) => {
    const read = (key: string) => String(formData.get(key) ?? "");
    const chosen = products.find((item) => item.id === productId);
    const variant = chosen?.variants.find((item) => item.id === variantId);
    formData.set("kind", kind);
    formData.set("payload", JSON.stringify({ date: read("date"), inputType: type, productId: type === "PRODUCT" ? productId : null, productVariantId: type === "PRODUCT" ? variantId : null, name: type === "PRODUCT" ? chosen?.name : read("name"), specification: type === "PRODUCT" ? chosen?.specification : read("specification"), brand: type === "PRODUCT" ? chosen?.brand : read("brand"), colorName: type === "PRODUCT" ? variant?.colorName : read("colorName"), quantity: read("quantity"), unitAmount, partyName: read("partyName"), frontPrintContent: read("frontPrintContent"), backPrintContent: read("backPrintContent"), note: read("note") }));
    action(formData);
  }} className="stack panel">
    <input type="hidden" name="id" value={transaction?.id ?? ""}/>{state.error && <p className="alert error">{state.error}</p>}
    <div className="segmented"><button type="button" className={type === "PRODUCT" ? "selected" : ""} onClick={() => setType("PRODUCT")}>등록 제품</button><button type="button" className={type === "MANUAL" ? "selected" : ""} onClick={() => setType("MANUAL")}>직접 입력</button></div>
    {type === "MANUAL" && <p className="notice">직접 입력 거래는 제품별 재고 계산에 포함되지 않습니다.</p>}
    {type === "PRODUCT" && kind === "purchase" && <p className="notice">저장하면 선택한 제품·색상의 재고에 매입 수량이 반영됩니다.</p>}
    {type === "PRODUCT" && kind === "sale" && <p className="notice">저장하면 선택한 제품·색상의 재고에서 판매 수량만큼 차감됩니다. 매출 수정 시 변경된 수량을 반영하고, 취소 시 재고가 복구됩니다.</p>}
    <div className="form-grid">
      <label>거래일 *<CalendarInput name="date" defaultValue={date} required/></label>
      {type === "PRODUCT" ? <><label>제품 *<Combobox name="productIdControl" value={productId} onChange={selectProduct} options={products.map((item) => ({ value: item.id, label: item.name, description: `${item.brand} · ${item.specification || "규격 없음"}` }))} placeholder="제품을 검색하세요" required/></label><label>색상 *<Combobox name="productVariantId" value={variantId} onChange={setVariantId} disabled={!product} options={(product?.variants ?? []).filter((variant) => variant.isActive || variant.id === transaction?.productVariantId).map((variant) => ({ value: variant.id, label: variant.colorName, description: `현재 재고 ${variant.stock ?? 0}개${variant.isActive ? "" : " · 비활성"}` }))} placeholder={product ? "색상을 선택하세요" : "제품을 먼저 선택하세요"} required/></label></> : <><label>제품명 *<input name="name" required defaultValue={transaction?.productSnapshot.name}/></label><label>규격<input name="specification" defaultValue={transaction?.productSnapshot.specification}/></label><label>브랜드<input name="brand" defaultValue={transaction?.productSnapshot.brand}/></label><label>색상 *<input name="colorName" required defaultValue={transaction?.variantSnapshot.colorName}/></label></>}
      <label>수량 *<input name="quantity" type="number" min="1" step="1" required defaultValue={transaction?.quantity ?? 1}/></label><label>{kind === "sale" ? "판매 단가" : "매입 단가"} *<input name="unitAmount" type="number" min="0" step="1" required value={unitAmount} onChange={(event) => setUnitAmount(Number(event.target.value))}/></label><label>{kind === "sale" ? "고객명" : "매입처"}<input name="partyName" defaultValue={transaction?.partyName ?? ""}/></label>
    </div>
    <div className={`transaction-notes ${kind === "purchase" ? "single" : ""}`}>
      {kind === "sale" && <><label className="note-field">앞면 인쇄<textarea className="transaction-textarea" name="frontPrintContent" defaultValue={transaction?.frontPrintContent ?? ""} placeholder="앞면 인쇄 내용을 입력하세요"/></label><label className="note-field">뒷면 인쇄<textarea className="transaction-textarea" name="backPrintContent" defaultValue={transaction?.backPrintContent ?? ""} placeholder="뒷면 인쇄 내용을 입력하세요"/></label></>}
      <label className="note-field">메모<textarea className="transaction-textarea" name="note" defaultValue={transaction?.note ?? ""} placeholder="거래 관련 메모를 입력하세요"/></label>
    </div>
    <div className="actions"><SubmitButton/><a className="button" href={kind === "sale" ? "/sales" : "/purchases"}>취소</a></div>
  </form>;
}
