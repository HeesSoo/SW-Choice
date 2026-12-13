// #67 REQ-18 매출 거래처 칸, REQ-19 직접 입력 매출 색상 선택. 기준: docs/specs/67.md 완료 조건 20~31.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), notFound: vi.fn() }));
vi.mock("@/app/actions/transactions", () => ({ saveTransactionAction: vi.fn(), cancelTransactionAction: vi.fn() }));

import { PartnerCombobox } from "@/components/common/PartnerCombobox";
import { TransactionRows, cancelSummary, cardTitle } from "@/components/common/FeedRows";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { TransactionFilters } from "@/components/transactions/TransactionFilters";
import { TransactionFormView } from "@/components/transactions/TransactionForm";
import { TRANSACTION_HEADERS } from "@/components/transactions/TransactionState";
import { FORM_MESSAGES, checkTransactionForm, serializeTransactionForm, toTransactionFormValues, type TransactionFormValues } from "@/lib/transactions/form";
import { decideSnapshot } from "@/lib/transactions/snapshot";
import { saleTransactionSchema, transactionSchema, transactionSchemaFor } from "@/lib/validation/schemas";
import type { PartnerDTO, TransactionDTO } from "@/types/domain";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const partners: PartnerDTO[] = [
  { id: "a".repeat(24), name: "한빛상사", phone: "02-123-4567", email: null, address: null },
  { id: "b".repeat(24), name: "하루공방", phone: null, email: null, address: null },
];
const idle = { kind: "idle" } as const;
const base = (patch: Partial<TransactionFormValues> = {}): TransactionFormValues => ({ ...toTransactionFormValues(undefined, new Date("2026-12-12T01:00:00.000Z")), ...patch });
const manual = base({ inputType: "MANUAL", name: "행사용 손수건", colorName: "", quantity: "3", unitAmount: "1000" });
const serverInput = { date: "2026-12-12", inputType: "MANUAL", productId: null, productVariantId: null, name: "에코백", specification: "", brand: "", quantity: 1, unitAmount: 1000, partyName: null, note: null };
const tx = (patch: Partial<TransactionDTO> = {}): TransactionDTO => ({ id: "t1", date: "2026-12-12T01:00:00.000Z", inputType: "MANUAL", productId: null, productVariantId: null, productSnapshot: { name: "행사용 손수건", specification: "", brand: "" },
  variantSnapshot: { colorName: "", colorCode: null }, quantity: 3, unitAmount: 1000, totalAmount: 3000, partyName: null, note: null, status: "ACTIVE", ...patch });

describe("매출 거래처 칸 (REQ-18, S-10)", () => {
  it("20. S-10 라벨 \"거래처\"에 * 없음, S-08은 지금처럼 글자 입력", () => {
    const sale = renderToStaticMarkup(<TransactionFormView kind="sale" values={base()} products={[]} partners={partners} status={idle} />);
    expect(sale).toContain('<label for="sales-partyName">거래처</label>');
    expect(sale).toContain('role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sales-partyName-list"');
    expect(sale).toContain('placeholder="거래처를 고르거나 이름을 입력하세요 (선택)"');
    expect(sale).not.toContain(">고객<");
    const purchase = renderToStaticMarkup(<TransactionFormView kind="purchase" values={base()} products={[]} status={idle} />);
    expect(purchase).toContain('<label for="purchases-partyName">거래처</label><input placeholder="거래처 이름 (선택)" id="purchases-partyName" class="control" value=""/>');
  });
  it("21·22. 고른 이름·목록에 없는 이름은 그대로 partyName, 비우면 null", () => {
    expect(serializeTransactionForm("sale", base({ partyName: "한빛상사" })).partyName).toBe("한빛상사");
    const free = { ...serverInput, partyName: "목록에 없는 상회" };
    expect(saleTransactionSchema.parse(free).partyName).toBe("목록에 없는 상회");
    expect(saleTransactionSchema.parse({ ...serverInput, partyName: "  " }).partyName).toBeNull();
    expect(saleTransactionSchema.parse({ ...serverInput, partyName: "" }).partyName).toBeNull();
  });
  it("23. 등록 거래처 0개: 글자 칸 + 안내, 목록·화살표 없음", () => {
    const html = renderToStaticMarkup(<TransactionFormView kind="sale" values={base()} products={[]} partners={[]} status={idle} />);
    expect(html).toContain('<p id="sales-partyName-help" class="msg">등록된 거래처가 없어요. 이름을 직접 입력해 주세요.</p>');
    const field = html.slice(html.indexOf('<label for="sales-partyName">'), html.indexOf("sales-partyName-help"));
    expect(field).not.toContain("aria-controls");
    expect(field).not.toContain("control-icon");
    expect(renderToStaticMarkup(<TransactionFormView kind="sale" values={base()} products={[]} partners={partners} status={idle} />)).not.toContain("등록된 거래처가 없어요");
  });
  it("24. 수정 화면은 저장된 customerName을 보여 준다(목록에 없어도)", () => {
    const values = toTransactionFormValues(tx({ partyName: "지운 거래처" }));
    expect(values.partyName).toBe("지운 거래처");
    expect(renderToStaticMarkup(<PartnerCombobox id="p" value={values.partyName} partners={partners} />)).toContain('value="지운 거래처"');
  });
  it("25. S-09 검색 칸 라벨·표 열·모바일 카드 \"거래처\", 주소 이름 party 그대로", () => {
    const filters = renderToStaticMarkup(<TransactionFilters kind="sale" query={{ start: "", end: "", party: "한빛" }} brands={[]} />);
    expect(filters).toContain('<label for="sales-party">거래처</label>');
    expect(filters).toMatch(/name="party"[^>]*value="한빛"/);
    const rows = renderToStaticMarkup(<TransactionRows items={[tx({ partyName: "한빛상사" })]} kind="sale" />);
    expect(rows).toContain('<th scope="col">거래처</th>');
    expect(rows).toContain("<dt>거래처</dt><dd>한빛상사</dd>");
    expect(TRANSACTION_HEADERS("sale")).toContain("거래처");
    expect(rows).not.toContain("고객");
  });
});

describe("직접 입력 매출 색상 선택 (REQ-19)", () => {
  it("26. 매출 + 직접 입력: 빈 색상 저장 → colorName \"\", colorCode null, 201자 거부", () => {
    for (const colorName of ["", "   ", null, undefined]) expect(saleTransactionSchema.parse({ ...serverInput, colorName }).colorName).toBe("");
    const parsed = transactionSchemaFor("sale").parse({ ...serverInput, colorName: " " });
    expect(decideSnapshot(null, parsed, { product: null, variant: null }).variantSnapshot).toEqual({ colorName: "", colorCode: null });
    const long = saleTransactionSchema.safeParse({ ...serverInput, colorName: "가".repeat(201) });
    expect(long.success ? "" : long.error.issues[0]).toMatchObject({ path: ["colorName"], message: "200자 이하로 입력해 주세요." });
  });
  it("27. 매입 + 직접 입력의 빈 색상은 거부", () => {
    for (const colorName of ["", " ", null]) {
      const result = transactionSchemaFor("purchase").safeParse({ ...serverInput, colorName });
      expect(result.success ? "" : result.error.issues[0].message).toBe("색상을 입력해 주세요.");
    }
    expect(transactionSchemaFor("purchase")).toBe(transactionSchema);
    expect(read("app/actions/transactions.ts")).toContain("transactionSchemaFor(kind).safeParse(raw)");
  });
  it("28. 등록 제품 거래는 제품·색상 선택이 필수", () => {
    for (const schema of [transactionSchema, saleTransactionSchema]) {
      const result = schema.safeParse({ ...serverInput, inputType: "PRODUCT", colorName: "" });
      expect(result.success ? [] : result.error.issues.map(issue => issue.message)).toContain("제품과 색상을 선택해 주세요.");
    }
  });
  it("29. 화면 확인: 매출 직접 입력 빈 색상은 통과, 매입은 오류", () => {
    const sale = checkTransactionForm("sale", manual, []);
    expect(sale.ok).toBe(true);
    if (sale.ok) expect(sale.payload.colorName).toBe("");
    expect(checkTransactionForm("purchase", manual, [])).toMatchObject({ ok: false, fieldErrors: { colorName: FORM_MESSAGES.colorName } });
  });
  it("30. S-10 직접 입력 색상 라벨 * 없음, S-08은 *", () => {
    const sale = renderToStaticMarkup(<TransactionFormView kind="sale" values={manual} products={[]} status={idle} />);
    expect(sale).toContain('<label for="sales-colorName">색상</label>');
    expect(sale).toContain('placeholder="예: 화이트 (선택)"');
    const purchase = renderToStaticMarkup(<TransactionFormView kind="purchase" values={manual} products={[]} status={idle} />);
    expect(purchase).toContain('<label for="purchases-colorName">색상<span aria-hidden="true"> *</span></label>');
  });
  it("31. 빈 색상 표시: 표 -, 카드 제목 제품명만, S-03 \"직접 입력\"만, 취소 문장에 색상 없음", () => {
    const empty = tx();
    const rows = renderToStaticMarkup(<TransactionRows items={[empty]} kind="sale" />);
    expect(rows).toContain('<td class="text"><b>행사용 손수건</b><small></small></td><td class="text">-</td>');
    expect(rows).toContain("<b>행사용 손수건</b><small class=\"note\">");
    expect(cardTitle(empty)).toBe("행사용 손수건");
    expect(cardTitle(tx({ variantSnapshot: { colorName: "화이트", colorCode: null } }))).toBe("행사용 손수건 · 화이트");
    expect(cancelSummary("sale", empty).lines[0]).toBe("12월 12일 · 행사용 손수건 3개 (3,000원)");
    expect(cancelSummary("sale", tx({ variantSnapshot: { colorName: "화이트", colorCode: null } })).lines[0]).toBe("12월 12일 · 행사용 손수건 화이트 3개 (3,000원)");
    const dashboard = renderToStaticMarkup(<DashboardView now={new Date("2026-12-12T01:00:00Z")} data={{ activeProducts: 1, lowStock: 0, outOfStock: 0, monthPurchase: 0, monthSale: 3000, recentPurchases: [], recentSales: [empty, tx({ id: "t2", variantSnapshot: { colorName: "화이트", colorCode: null } })] } as never} />);
    expect(dashboard).toContain("<small>직접 입력</small>");
    expect(dashboard).toContain("<small>화이트 · 직접 입력</small>");
  });
});
