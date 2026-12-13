// 이슈 #33 인수 테스트: S-08 매입 / S-10 매출 등록·수정 폼. 기준: docs/specs/33.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), notFound: vi.fn() }));
vi.mock("@/app/actions/transactions", () => ({ saveTransactionAction: vi.fn(), cancelTransactionAction: vi.fn() }));

import { TransactionFormHead, TransactionFormView } from "@/components/transactions/TransactionForm";
import {
  FORM_MESSAGES, STOCK_NOTICE, TRANSACTION_FORM_TEXT, availableStock, checkTransactionForm, pickProduct, previewTotal, productOptions, serializeTransactionForm,
  statusFromAction, stockBox, toTransactionFormValues, unitHelp, variantOptions, type TransactionFormStatus, type TransactionFormValues,
} from "@/lib/transactions/form";
import { transactionSchema } from "@/lib/validation/schemas";
import type { ProductDTO, TransactionDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const P1 = "a".repeat(24); const P2 = "b".repeat(24); const V1 = "1".repeat(24); const V2 = "2".repeat(24); const V3 = "3".repeat(24);
const variant = (id: string, colorName: string, stock: number, isActive = true) => ({ id, productId: P1, colorName, colorCode: null, sku: null, openingStock: 0, lowStockThreshold: 5, isActive, stock });
const towel: ProductDTO = { id: P1, productCode: null, name: "데일리 타월", specification: "40×80cm", brand: "SW Choice", headOfficeCost: 2500, purchaseCost: 3000, defaultSalePrice: 5000, isActive: true,
  variants: [variant(V1, "아이보리", 12), variant(V2, "그레이", 3), variant(V3, "블랙", 0, false)] };
const old: ProductDTO = { ...towel, id: P2, name: "단종 타월", isActive: false, variants: [] };
const idle: TransactionFormStatus = { kind: "idle" };
const sale: TransactionDTO = { id: "c".repeat(24), date: "2026-12-11T15:30:00.000Z", inputType: "PRODUCT", productId: P1, productVariantId: V1, productSnapshot: { name: "데일리 타월", specification: "40×80cm", brand: "SW Choice" },
  variantSnapshot: { colorName: "아이보리", colorCode: null }, quantity: 2, unitAmount: 5000, totalAmount: 10000, partyName: "꽃집 소담", frontPrintContent: "로고", backPrintContent: null, note: null, status: "ACTIVE" };
const filled = (patch: Partial<TransactionFormValues> = {}): TransactionFormValues => ({ ...toTransactionFormValues(undefined, new Date("2026-12-12T01:00:00.000Z")), productId: P1, productVariantId: V1, quantity: "10", unitAmount: "3,000", ...patch });
const view = (props: Partial<Parameters<typeof TransactionFormView>[0]> = {}) => renderToStaticMarkup(<TransactionFormView kind="purchase" values={filled()} products={[towel, old]} status={idle} {...props} />);

describe("1 머리·배치 26:3319·26:4061 (REQ-12)", () => {
  it("머리", () => {
    expect(renderToStaticMarkup(<TransactionFormHead kind="purchase" />)).toBe('<div class="page-head"><div><p class="crumb">매입 › 매입 등록</p><h1>매입 등록</h1><p class="desc">거래 내용을 차례로 입력하고 저장해 주세요.</p></div></div>');
    expect(renderToStaticMarkup(<TransactionFormHead kind="sale" editing />)).toContain('<p class="crumb">매출 › 매출 수정</p><h1>매출 수정</h1>');
  });
  it("매입: 세그먼트·split·거래 정보·작업 막대, 인쇄 카드 없음", () => {
    const html = view();
    expect(html).toContain('<fieldset class="field seg-field"><legend class="label">입력 방식</legend>');
    expect(html).toMatch(/name="inputType" value="PRODUCT" checked=""|name="inputType" checked="" value="PRODUCT"/);
    expect(html).toContain('<span>직접 입력</span>');
    expect(html).toContain('<div class="split"><section class="card"><h2>제품과 수량</h2>');
    expect(html).toContain("<h2>거래 정보</h2>");
    expect(html).toContain(">거래처</label>");
    expect(html).toContain(">메모</label>");
    expect(html).not.toContain("인쇄 내용과 메모");
    expect(html).toMatch(/<div class="action-bar"><p class="note">\* 표시는 꼭 입력해야 해요.<\/p><div class="actions"><button type="button" class="btn btn-secondary">목록으로<\/button><button type="submit" class="btn btn-primary">매입 저장<\/button><\/div><\/div>$/);
  });
  it("매출: 인쇄 카드 textarea 3칸 같은 폭", () => {
    const html = view({ kind: "sale" });
    expect(html).toContain('<h2>인쇄 내용과 메모</h2><p class="note">세 칸은 같은 폭입니다. 모두 선택 입력이에요.</p><div class="grid g3 print-grid">');
    const print = html.slice(html.indexOf("print-grid"));
    expect((print.match(/<textarea /g) ?? []).length).toBe(3);
    for (const label of ["앞면 인쇄 내용", "뒷면 인쇄 내용", "메모"]) expect(print).toContain(`>${label}</label>`);
    // #67 완료 조건 20: 매출 폼 칸 라벨 "거래처"(* 없음)
    expect(html).toContain(">거래처</label>");
    expect(html).not.toContain(">고객</label>");
    expect(html).toContain("매출 저장</button>");
  });
});

describe("2 재고 안내 (REQ-12, #15)", () => {
  it("네 경우 모두 같은 문장", () => {
    expect(STOCK_NOTICE).toBe("등록 제품 매입은 재고가 늘고, 매출은 줄어요. 직접 입력한 거래는 재고에서 빠져요.");
    for (const kind of ["purchase", "sale"] as const) for (const inputType of ["PRODUCT", "MANUAL"] as const) {
      const html = view({ kind, values: filled({ inputType }) });
      expect(html).toContain(`<strong>재고 반영 안내</strong><span>${STOCK_NOTICE}</span>`);
      expect(html.includes("이 거래는 재고에 반영하지 않아요")).toBe(inputType === "MANUAL");
    }
    const src = read("components/transactions/TransactionForm.tsx");
    expect(src).toContain("{STOCK_NOTICE}");
    expect((src.match(/재고가 늘고|재고에서 차감/g) ?? []).length).toBe(0);
  });
});

describe("3 등록 제품 26:3437·26:3824·26:4624 (REQ-05, REQ-06)", () => {
  it("제품·색상 선택지: 활성만, 수정 중이면 남긴다", () => {
    expect(productOptions([towel, old]).map(option => option.label)).toEqual(["데일리 타월"]);
    expect(productOptions([towel, old], P2).map(option => option.label)).toEqual(["데일리 타월", "단종 타월"]);
    expect(productOptions([towel])[0].description).toBe("SW Choice · 40×80cm · 색상 2");
    expect(variantOptions(towel, "purchase").map(option => option.label)).toEqual(["아이보리", "그레이"]);
    expect(variantOptions(towel, "sale", { ...sale, productVariantId: V3 }).map(option => option.description)).toEqual(["판매 가능 재고 12개", "판매 가능 재고 3개", "판매 가능 재고 2개 · 비활성"]);
  });
  it("제품 전: 색상 막힘·재고 자리 안내 / 콤보 안내", () => {
    const html = view({ values: filled({ productId: "", productVariantId: "" }) });
    expect(html).toContain('<div class="stock none" role="status"><p>색상을 고르면 현재 재고가 여기에 보여요.</p></div>');
    expect(html).toMatch(/id="purchases-productVariantId" class="control combo" role="combobox" disabled=""/);
    expect(html).toContain("제품을 먼저 고르세요");
    expect(read("components/transactions/TransactionForm.tsx")).toContain("note={TEXT.productNote}");
    expect(TRANSACTION_FORM_TEXT.productNote).toBe("비활성 제품은 목록에 나오지 않습니다.");
  });
  it("제품을 고르면 단가 채움(매입 내 원가·매출 판매가)과 안내, 색상은 비움", () => {
    const base = filled({ productId: "", productVariantId: V2, unitAmount: "" });
    expect(pickProduct(base, "purchase", towel)).toMatchObject({ productId: P1, productVariantId: "", unitAmount: "3000" });
    expect(pickProduct(base, "sale", towel).unitAmount).toBe("5000");
    expect(unitHelp("purchase", "PRODUCT", towel)).toBe("내 원가 3,000원으로 채웠어요. 바꿀 수 있어요.");
    expect(unitHelp("sale", "PRODUCT", towel)).toBe("판매가 5,000원으로 채웠어요. 바꿀 수 있어요.");
    expect(unitHelp("sale", "PRODUCT")).toBeUndefined();
    expect(view({ filledFrom: towel })).toContain('<p id="purchases-unitAmount-help" class="msg">내 원가 3,000원으로 채웠어요. 바꿀 수 있어요.</p>');
  });
  it("재고 상자: 매입 현재 재고 / 매출 판매 가능 재고 + 배지", () => {
    expect(view()).toContain('<div class="stock" role="status"><div><span>아이보리 현재 재고</span><b>12개</b></div><span class="badge b-success">정상</span></div>');
    expect(stockBox("sale", towel.variants[1], "1")).toMatchObject({ label: "그레이 판매 가능 재고", value: "3개", tone: "warning", badge: "부족", over: false });
  });
  it("수정: 매출은 자기 거래를 뺀 판매 가능 재고, 매입은 이미 들어간 숫자", () => {
    expect(availableStock("sale", towel.variants[0], sale)).toMatchObject({ stock: 12, available: 14, own: 2, note: "현재 12개 + 이 거래 2개 (이 거래를 뺀 기준으로 확인)" });
    expect(availableStock("sale", towel.variants[1], sale)).toMatchObject({ available: 3, own: 0, note: undefined });
    expect(availableStock("sale", towel.variants[0], { ...sale, status: "CANCELED" }).available).toBe(12);
    expect(availableStock("purchase", towel.variants[0], { ...sale, quantity: 10 })).toMatchObject({ available: 12, note: "이 거래 10개가 이미 들어간 숫자예요." });
    const html = view({ kind: "sale", values: toTransactionFormValues(sale), transaction: sale });
    expect(html).toContain("<span>아이보리 판매 가능 재고</span><b>14개</b><small>현재 12개 + 이 거래 2개 (이 거래를 뺀 기준으로 확인)</small>");
  });
});

describe("4 직접 입력 26:3943·26:4758 (REQ-05)", () => {
  const manual = filled({ inputType: "MANUAL", productId: P1, productVariantId: V1, name: "행사용 손수건", specification: "30×30cm", brand: "바른섬유", colorName: "화이트", quantity: "50", unitAmount: "800", frontPrintContent: "앞" });
  it("칸·안내", () => {
    const html = view({ values: manual });
    expect(html).toContain("<h2>제품 정보 직접 입력</h2>");
    for (const label of ["제품명", "규격", "브랜드", "색상"]) expect(html).toContain(`>${label}`);
    expect(html).toContain('<strong>이 거래는 재고에 반영하지 않아요</strong><span>이름이 같은 등록 제품이 있어도 재고와 연결하지 않습니다.</span>');
    expect(html).toContain(">직접 입력은 처음 값이 없어요.</p>");
    expect(html).not.toContain('class="stock');
  });
  it("직렬화: 제품 ID는 null, 인쇄 칸은 매출만", () => {
    const payload = serializeTransactionForm("purchase", manual);
    expect(payload).toMatchObject({ inputType: "MANUAL", productId: null, productVariantId: null, name: "행사용 손수건", colorName: "화이트", quantity: 50, unitAmount: 800, frontPrintContent: null, backPrintContent: null });
    expect(serializeTransactionForm("sale", manual).frontPrintContent).toBe("앞");
    expect(transactionSchema.safeParse(payload).success).toBe(true);
  });
});

describe("5 저장 전 확인 26:3703·26:4488 (REQ-06, REQ-10, #13)", () => {
  it("칸별 오류", () => {
    const result = checkTransactionForm("purchase", filled({ date: "", productId: "", productVariantId: "", quantity: "0", unitAmount: "" }), [towel]);
    expect(result).toEqual({ ok: false, overStock: false, fieldErrors: { date: FORM_MESSAGES.date, productId: "제품을 골라 주세요.", quantity: "수량은 1 이상의 정수로 입력해 주세요.", unitAmount: "단가를 입력해 주세요." } });
    expect(checkTransactionForm("purchase", filled({ productVariantId: "", quantity: "1.5", unitAmount: "-3" }), [towel])).toMatchObject({ fieldErrors: { productVariantId: "색상을 골라 주세요.", quantity: FORM_MESSAGES.quantity, unitAmount: "단가는 0 이상의 정수로 입력해 주세요." } });
    // #67 완료 조건 29: 직접 입력 매출의 빈 색상은 오류가 아니다. 직접 입력 매입은 그대로 오류.
    const saleManual = checkTransactionForm("sale", filled({ inputType: "MANUAL", name: " ", colorName: "" }), [towel]);
    expect(saleManual).toMatchObject({ fieldErrors: { name: "제품명을 입력해 주세요." } });
    expect(saleManual.ok ? {} : saleManual.fieldErrors).not.toHaveProperty("colorName");
    expect(checkTransactionForm("purchase", filled({ inputType: "MANUAL", name: " ", colorName: "" }), [towel])).toMatchObject({ fieldErrors: { name: "제품명을 입력해 주세요.", colorName: "색상을 입력해 주세요." } });
  });
  it("통과하면 서버 스키마를 통과하는 payload(쉼표 제거, 제품 정보는 고른 제품에서)", () => {
    const result = checkTransactionForm("purchase", filled({ partyName: "한빛상사" }), [towel]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload).toMatchObject({ date: "2026-12-12", productId: P1, productVariantId: V1, name: "데일리 타월", brand: "SW Choice", specification: "40×80cm", colorName: "아이보리", quantity: 10, unitAmount: 3000, partyName: "한빛상사" });
    expect(transactionSchema.safeParse(result.payload).success).toBe(true);
  });
  it("매출 재고 초과: 칸 오류·초과 배지·Alert 본문", () => {
    const values = filled({ quantity: "15", unitAmount: "5000" });
    const result = checkTransactionForm("sale", values, [towel]);
    expect(result).toEqual({ ok: false, overStock: true, fieldErrors: { quantity: "아이보리 재고는 12개예요. 12개 이하로 입력해 주세요." } });
    expect(checkTransactionForm("sale", filled({ quantity: "14", unitAmount: "5000" }), [towel], sale).ok).toBe(true);
    expect(checkTransactionForm("purchase", values, [towel]).ok).toBe(true);
    if (result.ok) return;
    const html = view({ kind: "sale", values, status: { kind: "invalid", fieldErrors: result.fieldErrors, overStock: true } });
    expect(html).toMatch(/^<div class="alert a-error" role="alert"><strong>저장하지 못했어요<\/strong><span>선택한 색상의 재고보다 많이 팔 수 없어요. 다른 색상의 재고는 끌어 쓰지 않습니다.<\/span><\/div>/);
    expect(html).toContain('<div class="stock over" role="status"><div><span>아이보리 판매 가능 재고</span><b>12개</b></div><span class="badge b-danger">초과</span></div>');
    expect(html).toMatch(/id="sales-quantity" aria-invalid="true" aria-describedby="sales-quantity-error"/);
    expect(html).toContain('<p id="sales-quantity-error" class="msg err">아이보리 재고는 12개예요. 12개 이하로 입력해 주세요.</p>');
  });
  it("일반 칸 오류 Alert", () => {
    const html = view({ status: { kind: "invalid", fieldErrors: { quantity: FORM_MESSAGES.quantity }, overStock: false } });
    expect(html).toContain("<strong>저장하지 못했어요</strong><span>표시된 칸을 고친 뒤 다시 저장해 주세요. 입력한 내용은 그대로 있어요.</span>");
  });
});

describe("6 서버 오류·저장 중·합계·거래일 26:3582·26:4354 (REQ-10)", () => {
  it("서버 오류는 폼 위 Alert", () => {
    expect(statusFromAction({ error: "선택한 색상의 재고가 부족합니다. 현재 수정 가능 재고: 3개" })).toEqual({ kind: "failed", message: "선택한 색상의 재고가 부족합니다. 현재 수정 가능 재고: 3개" });
    expect(statusFromAction({})).toEqual({ kind: "idle" });
    const html = view({ status: { kind: "failed", message: "서버 문장." } });
    expect(html).toContain("<strong>저장하지 못했어요</strong><span>서버 문장. 입력한 내용은 그대로 있어요.</span>");
  });
  it("저장 중: 칸·버튼 막힘, 스피너, 문구, Alert 숨김", () => {
    const html = view({ pending: true, status: { kind: "failed", message: "x" } });
    expect(html).not.toContain('role="alert"');
    expect(html).toContain('<p class="note" role="status">저장하고 있어요. 잠시만 기다려 주세요.</p>');
    expect(html).toMatch(/<button type="submit" class="btn btn-primary" disabled="" aria-busy="true"><span class="spin"[^>]*><\/span>저장 중…<\/button>/);
    expect(html).toContain('<button type="button" class="btn btn-secondary" disabled="">목록으로</button>');
    expect(html).toContain('<fieldset class="field seg-field" disabled="">');
    for (const id of ["purchases-quantity", "purchases-unitAmount", "purchases-partyName", "purchases-note"]) expect(html).toMatch(new RegExp(`id="${id}"[^>]*disabled=""|disabled=""[^>]*id="${id}"`));
  });
  it("합계 미리 보기", () => {
    expect(previewTotal({ quantity: "10", unitAmount: "3,000" })).toBe(30000);
    expect(previewTotal({ quantity: "", unitAmount: "3000" })).toBe(0);
    expect(view()).toContain('<div class="total" role="status"><div><span>합계</span><small>수량 × 단가로 저장할 때 다시 계산해요.</small></div><b>30,000원</b></div>');
  });
  it("거래일 처음 값: 서울 오늘 / 수정이면 그 거래의 서울 날짜", () => {
    expect(toTransactionFormValues(undefined, new Date("2026-11-30T15:30:00.000Z")).date).toBe("2026-12-01");
    expect(toTransactionFormValues(sale)).toMatchObject({ date: "2026-12-12", quantity: "2", unitAmount: "5000", partyName: "꽃집 소담", frontPrintContent: "로고", backPrintContent: "", name: "" });
    expect(view()).toContain(">서울 기준 오늘이 처음 값이에요.</p>");
  });
});

describe("7 옛 폼 정리 (REQ-07, REQ-12)", () => {
  it("화면 상태 + useActionState, 폼 action 없음", () => {
    const src = read("components/transactions/TransactionForm.tsx");
    expect(src).toContain("useActionState(saveTransactionAction");
    expect(src).toContain("startTransition(() => dispatch(formData))");
    expect(src).toContain("if (pending) return;");
    expect(src).not.toMatch(/<form[^>]*action=/);
    expect(src).not.toContain("window.confirm");
  });
  it("옛 CSS가 없다", () => {
    const css = read("app/globals.css");
    for (const cls of [".page-title", ".form-grid", ".segmented", ".transaction-notes", ".transaction-textarea"]) expect(css).not.toContain(cls);
    for (const cls of [".split {", ".stock {", ".stock.over {", ".total {", ".mode-row {"]) expect(css).toContain(cls);
    expect(css).toMatch(/@media \(min-width:1100px\) \{ \.split \{ grid-template-columns:minmax\(0,1fr\) 400px; \} \}/);
  });
  it("페이지는 새 머리와 폼, 서버 동작은 그대로", () => {
    for (const route of ["purchases", "sales"]) {
      expect(read(`app/(dashboard)/${route}/new/page.tsx`)).toContain("TransactionFormHead");
      expect(read(`app/(dashboard)/${route}/[id]/edit/page.tsx`)).toMatch(/TransactionFormHead kind="(purchase|sale)" editing/);
    }
    expect(read("app/actions/transactions.ts")).toContain("redirect(`/${kind === \"sale\" ? \"sales\" : \"purchases\"}?saved=1`)");
  });
});
