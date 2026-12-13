// 이슈 #67 인수 테스트(QA): 매출 거래처 칸·직접 입력 매출 색상 선택. 기준: docs/specs/67.md 완료 조건 20~31
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId, type Document } from "mongodb";
import { fakeDb } from "./67-fake-db";

const state = vi.hoisted(() => ({ redirects: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb/client", () => ({ getDb: async () => db }));
vi.mock("@/lib/auth/session", () => ({ requireSession: async () => ({ userId: "u" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/sales", notFound: vi.fn(),
  redirect: (href: string) => { state.redirects.push(href); throw new Error(`REDIRECT:${href}`); },
}));

import { saveTransactionAction } from "@/app/actions/transactions";
import { TransactionFormView } from "@/components/transactions/TransactionForm";
import { PartnerCombobox } from "@/components/common/PartnerCombobox";
import { TransactionRows, cancelSummary } from "@/components/common/FeedRows";
import { TransactionFilters } from "@/components/transactions/TransactionFilters";
import { DashboardView, type DashboardData } from "@/components/dashboard/DashboardView";
import { saveTransaction } from "@/lib/dal/transactions";
import { partnerOptions } from "@/lib/partners/rules";
import { FORM_MESSAGES, TRANSACTION_FORM_TEXT, checkTransactionForm, toTransactionFormValues, type TransactionFormValues } from "@/lib/transactions/form";
import { saleTransactionSchema, transactionSchema, transactionSchemaFor } from "@/lib/validation/schemas";
import type { PartnerDTO, ProductDTO, TransactionDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const P = new ObjectId(); const V = new ObjectId();
let store: Record<string, Document[]> = {};
let db = fakeDb(store);
beforeEach(() => {
  store = {
    products: [{ _id: P, name: "데일리 타월", specification: "40×80cm", brand: "SW", purchaseCost: 3000, isActive: true }],
    productVariants: [{ _id: V, productId: P, colorName: "아이보리", colorCode: "#eeeeee", openingStock: 50, lowStockThreshold: 5, isActive: true }],
    sales: [], purchases: [],
  };
  db = fakeDb(store); state.redirects = [];
});

const partners: PartnerDTO[] = [
  { id: "1".repeat(24), name: "ABC상사", phone: "02-111", email: null, address: null },
  { id: "2".repeat(24), name: "한빛상사", phone: null, email: null, address: null },
  { id: "3".repeat(24), name: "한빛물산", phone: "031-2", email: null, address: null },
];
const towel: ProductDTO = { id: P.toHexString(), productCode: null, name: "데일리 타월", specification: "40×80cm", brand: "SW", headOfficeCost: 2500, purchaseCost: 3000, defaultSalePrice: 5000, isActive: true,
  variants: [{ id: V.toHexString(), productId: P.toHexString(), colorName: "아이보리", colorCode: null, sku: null, openingStock: 50, lowStockThreshold: 5, isActive: true, stock: 50 }] };
const values = (patch: Partial<TransactionFormValues> = {}): TransactionFormValues => ({ ...toTransactionFormValues(undefined, new Date("2026-12-12T01:00:00Z")), productId: towel.id, productVariantId: towel.variants[0].id, quantity: "2", unitAmount: "5000", ...patch });
const manualValues = (patch: Partial<TransactionFormValues> = {}) => values({ inputType: "MANUAL", productId: "", productVariantId: "", name: "행사용 손수건", colorName: "", ...patch });
const view = (props: Partial<Parameters<typeof TransactionFormView>[0]>) => renderToStaticMarkup(<TransactionFormView kind="sale" values={values()} products={[towel]} status={{ kind: "idle" }} {...props} />);
const fd = (kind: string, payload: unknown, id = "") => { const f = new FormData(); f.set("kind", kind); f.set("payload", JSON.stringify(payload)); f.set("id", id); return f; };
const manualPayload = (patch: Record<string, unknown> = {}) => ({ date: "2026-12-12", inputType: "MANUAL", productId: null, productVariantId: null, name: "행사용 손수건", specification: "", brand: "", colorName: "", quantity: 3, unitAmount: 1000, partyName: null, note: null, ...patch });

describe("#67 20~25 매출 거래처 칸 (REQ-18, S-10·S-09)", () => {
  it("20. S-10 거래 정보 카드 칸 라벨 거래처, * 없음, 콤보박스·자리표시 글자", () => {
    const html = view({ partners });
    expect(html).toContain('<label for="sales-partyName">거래처</label>');
    expect(html).not.toContain(">고객<");
    expect(html).toMatch(/<input id="sales-partyName" type="text"[^>]*role="combobox"[^>]*aria-autocomplete="list"/);
    expect(html).toContain(`placeholder="${TRANSACTION_FORM_TEXT.partyPlaceholder}"`);
    expect(TRANSACTION_FORM_TEXT.partyPlaceholder).toBe("거래처를 고르거나 이름을 입력하세요 (선택)");
  });
  it("20. 매입 폼(S-08) 거래처 칸은 지금 그대로 글자 입력(콤보박스 아님)", () => {
    const html = renderToStaticMarkup(<TransactionFormView kind="purchase" values={values()} products={[towel]} partners={partners} status={{ kind: "idle" }} />);
    expect(html).toContain('<label for="purchases-partyName">거래처</label>');
    expect(html).toMatch(/<input placeholder="거래처 이름 \(선택\)" id="purchases-partyName"/);
    expect(html).not.toMatch(/id="purchases-partyName"[^>]*role="combobox"/);
  });
  it("21. 친 글자가 이름에 든 등록 거래처만(대소문자 무시), 설명 줄에 번호", () => {
    expect(partnerOptions(partners, "한빛").map((o) => o.value)).toEqual(["한빛상사", "한빛물산"]);
    expect(partnerOptions(partners, "abc")).toEqual([{ value: "ABC상사", label: "ABC상사", description: "02-111" }]);
    expect(partnerOptions(partners, " ").map((o) => o.value)).toEqual(["ABC상사", "한빛상사", "한빛물산"]);
    expect(partnerOptions(partners, "02")).toEqual([]); // 번호로는 거르지 않는다(이름만)
    expect(read("components/common/PartnerCombobox.tsx")).toMatch(/partnerOptions\(partners, value\)/);
  });
  it("21·22. 고른 이름·목록에 없는 이름 그대로 partyName → 저장 customerName, 비우면 null", async () => {
    for (const [name, expected] of [["한빛상사", "한빛상사"], ["처음 보는 거래처", "처음 보는 거래처"], ["", null], ["   ", null]] as const) {
      const checked = checkTransactionForm("sale", values({ partyName: name }), [towel]);
      expect(checked.ok).toBe(true);
      if (!checked.ok) return;
      await expect(saveTransactionAction({}, fd("sale", checked.payload))).rejects.toThrow("REDIRECT:/sales?saved=1");
      expect(store.sales.at(-1)!.customerName).toBe(expected);
    }
  });
  it("23. 등록 거래처 0개: 직접 입력 칸으로 쓰고 안내 글자", () => {
    const html = view({ partners: [] });
    expect(html).toMatch(/<input id="sales-partyName" type="text"[^>]*name="partyName" value=""/);
    expect(html).not.toMatch(/id="sales-partyName"[^>]*disabled/);
    expect(html).toContain(`<p id="sales-partyName-help" class="msg">${TRANSACTION_FORM_TEXT.partyEmpty}</p>`);
    expect(TRANSACTION_FORM_TEXT.partyEmpty).toBe("등록된 거래처가 없어요. 이름을 직접 입력해 주세요.");
    // 거래처가 있으면 안내 글자는 없다
    expect(view({ partners })).not.toContain(TRANSACTION_FORM_TEXT.partyEmpty);
  });
  it("24. 매출 수정 화면은 저장된 customerName을 칸에 보인다(등록 거래처에 없어도)", () => {
    const sale: TransactionDTO = { id: "c".repeat(24), date: "2026-12-11T00:00:00.000Z", inputType: "PRODUCT", productId: towel.id, productVariantId: towel.variants[0].id,
      productSnapshot: { name: "데일리 타월", specification: "", brand: "SW" }, variantSnapshot: { colorName: "아이보리", colorCode: null }, quantity: 1, unitAmount: 5000, totalAmount: 5000,
      partyName: "지운 거래처", frontPrintContent: null, backPrintContent: null, note: null, status: "ACTIVE" };
    const filled = toTransactionFormValues(sale);
    expect(filled.partyName).toBe("지운 거래처");
    expect(view({ partners, values: filled, transaction: sale })).toMatch(/id="sales-partyName"[^>]*value="지운 거래처"/);
    expect(renderToStaticMarkup(<PartnerCombobox id="x" value="지운 거래처" partners={partners} />)).toMatch(/value="지운 거래처"/);
    expect(read("app/(dashboard)/sales/[id]/edit/page.tsx")).toMatch(/listPartners\(\)/);
    expect(read("app/(dashboard)/sales/new/page.tsx")).toMatch(/listPartners\(\)/);
  });
  it("25. S-09 검색 칸 라벨·표 열 제목·모바일 카드 항목이 거래처, 주소 이름 party 그대로", () => {
    const filters = renderToStaticMarkup(<TransactionFilters kind="sale" query={{ start: "", end: "", party: "한빛" }} brands={[]} />);
    expect(filters).toContain(">거래처</label>");
    expect(filters).toMatch(/name="party"[^>]*value="한빛"/);
    const rows = renderToStaticMarkup(<TransactionRows kind="sale" items={[{ ...row(), partyName: "한빛상사" }]} />);
    expect(rows).toContain('<th scope="col">거래처</th>');
    expect(rows).toContain("<dt>거래처</dt><dd>한빛상사</dd>");
    expect(rows).not.toContain("고객");
  });
});

function row(patch: Partial<TransactionDTO> = {}): TransactionDTO {
  return { id: "d".repeat(24), date: "2026-12-12T00:00:00.000Z", inputType: "MANUAL", productId: null, productVariantId: null,
    productSnapshot: { name: "행사용 손수건", specification: "30×30", brand: "" }, variantSnapshot: { colorName: "", colorCode: null }, quantity: 3, unitAmount: 1000, totalAmount: 3000,
    partyName: null, frontPrintContent: null, backPrintContent: null, note: null, status: "ACTIVE", ...patch };
}

describe("#67 26~31 직접 입력 매출 색상 선택 (REQ-19)", () => {
  it("26. 서버: 매출 + 직접 입력 색상 빈 값·공백뿐·null·없음 → 통과, colorName \"\"", () => {
    for (const colorName of ["", "   ", null, undefined]) {
      const r = saleTransactionSchema.safeParse(manualPayload({ colorName }));
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.colorName).toBe("");
    }
    expect(saleTransactionSchema.safeParse(manualPayload({ colorName: " 화이트 " })).data?.colorName).toBe("화이트");
  });
  it("26. 서버: 201자 색상은 거부, 200자는 통과", () => {
    const r = saleTransactionSchema.safeParse(manualPayload({ colorName: "가".repeat(201) }));
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => `${String(i.path[0])}:${i.message}`)).toContain("colorName:200자 이하로 입력해 주세요.");
    expect(saleTransactionSchema.safeParse(manualPayload({ colorName: "가".repeat(200) })).success).toBe(true);
  });
  it("26. 저장: 빈 색상 직접 입력 매출 → variantSnapshot { colorName: \"\", colorCode: null }", async () => {
    await expect(saveTransactionAction({}, fd("sale", manualPayload({ colorName: "  " })))).rejects.toThrow("REDIRECT:/sales?saved=1");
    expect(store.sales).toHaveLength(1);
    expect(store.sales[0].variantSnapshot).toEqual({ colorName: "", colorCode: null });
    expect(store.sales[0]).toMatchObject({ inputType: "MANUAL", productId: null, productVariantId: null, totalAmount: 3000 });
  });
  it("27. 서버: 매입 + 직접 입력 빈 색상은 `색상을 입력해 주세요.`로 거부, 저장하지 않음", async () => {
    expect(transactionSchemaFor("purchase")).toBe(transactionSchema);
    for (const colorName of ["", "  ", null]) {
      const r = transactionSchema.safeParse(manualPayload({ colorName }));
      expect(r.success).toBe(false);
      expect(r.error?.issues.find((i) => i.path[0] === "colorName")?.message).toBe("색상을 입력해 주세요.");
    }
    const result = await saveTransactionAction({}, fd("purchase", manualPayload()));
    expect(result.fieldErrors?.colorName).toBe("색상을 입력해 주세요.");
    expect(store.purchases).toHaveLength(0);
    // 알 수 없는 kind 값은 매입으로 본다(필수 규칙 유지)
    expect((await saveTransactionAction({}, fd("whatever", manualPayload()))).fieldErrors?.colorName).toBe("색상을 입력해 주세요.");
  });
  it("28. 등록 제품 거래(매입·매출)는 제품·색상 선택 필수 `제품과 색상을 선택해 주세요.`", () => {
    for (const schema of [transactionSchema, saleTransactionSchema]) {
      for (const ids of [{ productId: null, productVariantId: null }, { productId: P.toHexString(), productVariantId: null }]) {
        const r = schema.safeParse(manualPayload({ inputType: "PRODUCT", colorName: "", ...ids }));
        expect(r.error?.issues.find((i) => i.path[0] === "productId")?.message).toBe("제품과 색상을 선택해 주세요.");
      }
    }
  });
  it("28. 등록 제품 매출 저장 색상은 고른 색상(스냅숏)에서 온다 — 화면이 보낸 빈 colorName을 쓰지 않는다", async () => {
    const payload = { ...manualPayload({ inputType: "PRODUCT", productId: P.toHexString(), productVariantId: V.toHexString(), colorName: "" }) };
    await expect(saveTransactionAction({}, fd("sale", payload))).rejects.toThrow("REDIRECT:/sales?saved=1");
    expect(store.sales[0].variantSnapshot).toEqual({ colorName: "아이보리", colorCode: "#eeeeee" });
  });
  it("29. 화면 확인: 매출 + 직접 입력 빈 색상은 오류 아님, 매입 + 직접 입력은 FORM_MESSAGES.colorName", () => {
    const sale = checkTransactionForm("sale", manualValues({ colorName: "  " }), [towel]);
    expect(sale.ok).toBe(true);
    if (sale.ok) expect(saleTransactionSchema.safeParse(sale.payload).success).toBe(true);
    const purchase = checkTransactionForm("purchase", manualValues(), [towel]);
    expect(purchase).toMatchObject({ ok: false, fieldErrors: { colorName: FORM_MESSAGES.colorName } });
    // 등록 제품 매출에서 색상을 안 고르면 그대로 오류
    expect(checkTransactionForm("sale", values({ productVariantId: "" }), [towel])).toMatchObject({ ok: false, fieldErrors: { productVariantId: FORM_MESSAGES.productVariantId } });
  });
  it("30. S-10 직접 입력 색상 라벨 * 없음, S-08 직접 입력 색상 라벨 * 있음", () => {
    const label = (html: string, root: string) => html.match(new RegExp(`<label for="${root}-colorName">([^<]*)(<span aria-hidden="true"> \\*</span>)?</label>`));
    const sale = label(view({ values: manualValues() }), "sales");
    expect(sale?.[1]).toBe("색상");
    expect(sale?.[2]).toBeUndefined();
    const purchase = label(renderToStaticMarkup(<TransactionFormView kind="purchase" values={manualValues()} products={[towel]} status={{ kind: "idle" }} />), "purchases");
    expect(purchase?.[2]).toBe('<span aria-hidden="true"> *</span>');
    // 등록 제품 매출의 색상 고르기는 그대로 *
    expect(view({})).toContain('<label for="sales-productVariantId">색상<span aria-hidden="true"> *</span></label>');
  });
  it("31. 빈 색상 매출: S-09 표 색상 -, 모바일 카드 제목 제품명만, 취소 문장에 색상 없음", () => {
    const html = renderToStaticMarkup(<TransactionRows kind="sale" items={[row()]} />);
    expect(html).toMatch(/<td class="text"><b>행사용 손수건<\/b><small>[^<]*<\/small><\/td><td class="text">-<\/td>/);
    expect(html).toContain("<b>행사용 손수건</b><small class=\"note\">");
    expect(html).not.toContain("행사용 손수건 · ");
    const summary = cancelSummary("sale", row());
    expect(summary.lines[0]).toBe("12월 12일 · 행사용 손수건 3개 (3,000원)");
    expect(summary.lines[0]).not.toMatch(/ {2}/);
    // 색상이 있으면 그대로
    expect(cancelSummary("sale", row({ variantSnapshot: { colorName: "화이트", colorCode: null } })).lines[0]).toBe("12월 12일 · 행사용 손수건 화이트 3개 (3,000원)");
    expect(renderToStaticMarkup(<TransactionRows kind="sale" items={[row({ variantSnapshot: { colorName: "화이트", colorCode: null } })]} />)).toContain("<b>행사용 손수건 · 화이트</b>");
  });
  it("31. S-03 최근 매출: 빈 색상 직접 입력은 작은 글자 \"직접 입력\"만", () => {
    const data: DashboardData = { activeProducts: 1, activeVariants: 1, totalStock: 1, lowStock: 0, outOfStock: 0, monthPurchase: 0, monthSale: 3000, recentPurchases: [], recentSales: [row(), row({ id: "e".repeat(24), variantSnapshot: { colorName: "화이트", colorCode: null } })] };
    const html = renderToStaticMarkup(<DashboardView data={data} now={new Date("2026-12-12T03:00:00Z")} />);
    expect(html).toContain("<b>행사용 손수건</b><small>직접 입력</small>");
    expect(html).toContain("<b>행사용 손수건</b><small>화이트 · 직접 입력</small>");
    expect(html).not.toContain("<small> · 직접 입력</small>");
  });
});
