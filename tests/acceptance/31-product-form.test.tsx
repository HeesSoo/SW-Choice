// 이슈 #31 인수 테스트: S-06 제품 등록·수정. 기준: docs/specs/31.md 완료 조건
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), notFound: vi.fn() }));
vi.mock("@/app/actions/products", () => ({ saveProductAction: vi.fn(), deactivateProductAction: vi.fn() }));

import { PRODUCT_FORM_TEXT, ProductFormHead, ProductFormView, isDirty } from "@/components/products/ProductForm";
import { blankVariant, checkProductForm, fromServerFieldErrors, numberField, productFieldErrors, serializeProductForm, statusFromAction, toFormValues, type ProductFormValues } from "@/lib/products/form";
import { productSchema } from "@/lib/validation/schemas";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const css = read("app/globals.css");
const filled: ProductFormValues = { ...toFormValues(), name: "데일리 타월", brand: "SW Choice", specification: "40×80cm", headOfficeCost: "2,500", purchaseCost: "3000", defaultSalePrice: "5000", variants: [{ ...blankVariant("아이보리"), openingStock: "10" }] };
const saved = toFormValues({ productCode: null, name: "데일리 타월", brand: "SW Choice", specification: "40×80cm", headOfficeCost: 2500, purchaseCost: 3000, defaultSalePrice: 5000, isActive: true,
  variants: [{ id: "v1", colorName: "아이보리", openingStock: 10, lowStockThreshold: 5, isActive: true }] });

describe("1 오류 변환 (REQ-10, #13)", () => {
  it("칸별 메시지", () => {
    const result = checkProductForm({ ...filled, name: " ", brand: "", headOfficeCost: "-5000", purchaseCost: "", defaultSalePrice: "1.5", variants: [blankVariant("아이보리"), blankVariant("아이 보리"), blankVariant(""), { ...blankVariant("민트"), openingStock: "" }] });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toEqual({
      name: "제품명을 입력해 주세요.", brand: "브랜드를 입력해 주세요.",
      headOfficeCost: "0 이상의 정수로 입력해 주세요.", purchaseCost: "숫자를 입력해 주세요.", defaultSalePrice: "0 이상의 정수로 입력해 주세요.",
      "variants.2.colorName": "색상명을 입력해 주세요.", "variants.3.openingStock": "숫자를 입력해 주세요.",
      "variants.1.colorName": "이미 같은 색상(아이보리)이 있어요.",
    });
  });
  it("서버 fieldErrors 모양", () => {
    expect(fromServerFieldErrors({ name: ["제품명은 필수입니다."], "variants.1.lowStockThreshold": ["0 이상이어야 합니다."] }, { ...filled, variants: [blankVariant("a"), { ...blankVariant("b"), lowStockThreshold: "-1" }] }))
      .toEqual({ name: "제품명을 입력해 주세요.", "variants.1.lowStockThreshold": "0 이상의 정수로 입력해 주세요." });
    expect(productFieldErrors([{ path: [], message: "입력 데이터를 확인해 주세요." }])).toEqual({ _form: "입력 데이터를 확인해 주세요." });
  });
  it("통과하면 보낼 값", () => {
    const result = checkProductForm(filled);
    expect(result.ok).toBe(true);
  });
});

describe("2 빈 숫자 → 빈 값 → 서버 5 (REQ-10, REQ-04, #13)", () => {
  it("numberField", () => {
    expect(numberField("")).toBeUndefined();
    expect(numberField("  ")).toBeUndefined();
    expect(numberField("2,500")).toBe("2500");
    expect(numberField("0")).toBe("0");
  });
  it("부족 기준 빈칸", () => {
    const payload = serializeProductForm({ ...filled, variants: [{ ...blankVariant("아이보리"), lowStockThreshold: "" }] });
    expect("lowStockThreshold" in payload.variants[0] && payload.variants[0].lowStockThreshold !== undefined).toBe(false);
    expect(JSON.parse(JSON.stringify(payload)).variants[0]).not.toHaveProperty("lowStockThreshold");
    expect(productSchema.parse(JSON.parse(JSON.stringify(payload))).variants[0].lowStockThreshold).toBe(5);
    expect(productSchema.parse(JSON.parse(JSON.stringify(payload))).headOfficeCost).toBe(2500);
  });
  it("기본 색상", () => {
    expect(serializeProductForm({ ...filled, variants: [] }).variants.map(v => v.colorName)).toEqual(["기본"]);
    expect(serializeProductForm({ ...filled, variants: [blankVariant("")] }).variants[0].colorName).toBe("기본");
    expect(serializeProductForm({ ...filled, variants: [blankVariant(""), blankVariant("a")] }).variants[0].colorName).toBe("");
  });
  it("옛 Number(\"\") 없음", () => {
    expect(read("components/products/ProductForm.tsx")).not.toContain("Number(event.target.value)");
  });
});

describe("3 검증 오류와 저장 실패 구분 (REQ-10, #13)", () => {
  it("statusFromAction", () => {
    expect(statusFromAction({})).toEqual({ kind: "idle" });
    expect(statusFromAction({ error: "DB 오류" })).toEqual({ kind: "failed", message: "DB 오류" });
    expect(statusFromAction({ error: "x", fieldErrors: { brand: ["브랜드는 필수입니다."] } })).toEqual({ kind: "invalid", fieldErrors: { brand: "브랜드를 입력해 주세요." } });
  });
  it("invalid: 칸 아래 + 요약", () => {
    const html = renderToStaticMarkup(<ProductFormView values={{ ...filled, name: "" }} status={{ kind: "invalid", fieldErrors: { name: "제품명을 입력해 주세요.", "variants.0.colorName": "이미 같은 색상(아이보리)이 있어요." } }} />);
    expect(html).toContain(`<div class="alert a-error" role="alert"><strong>저장하지 못했어요</strong><span>${PRODUCT_FORM_TEXT.invalidBody}</span></div>`);
    expect(html).toMatch(/<input[^>]*id="product-name"[^>]*aria-invalid="true"[^>]*aria-describedby="product-name-error"/);
    expect(html).toContain('<p id="product-name-error" class="msg err">제품명을 입력해 주세요.</p>');
    expect(html).toContain('<p id="variant-0-colorName-error" class="msg err">이미 같은 색상(아이보리)이 있어요.</p>');
    expect(html).not.toContain("제품을 저장하지 못했어요");
  });
  it("failed: 폼 위 Alert만", () => {
    const html = renderToStaticMarkup(<ProductFormView values={filled} status={{ kind: "failed", message: "저장 중 문제가 생겼어요." }} />);
    expect(html).toMatch(/^<div class="alert a-error" role="alert"><strong>제품을 저장하지 못했어요<\/strong><span>저장 중 문제가 생겼어요\. /);
    expect(html).not.toContain('aria-invalid="true"');
    expect(html).not.toContain("<strong>저장하지 못했어요</strong>");
  });
  it("전역 오류 처리기 없음", () => {
    for (const file of ["components/products/ProductForm.tsx", "lib/products/form.ts"]) {
      expect(read(file)).not.toMatch(/window\.onerror|addEventListener\(["']error|unhandledrejection/);
    }
  });
});

describe("4 화면 구조 24:2348·24:2498·24:2924 (REQ-04, REQ-12)", () => {
  it("머리", () => {
    expect(renderToStaticMarkup(<ProductFormHead />)).toBe('<div class="page-head"><div><p class="crumb">제품 › 제품 등록</p><h1>제품 등록</h1><p class="desc">제품 정보와 색상을 한 화면에서 함께 저장합니다.</p></div></div>');
    expect(renderToStaticMarkup(<ProductFormHead editing />)).toContain('<p class="crumb">제품 › 제품 수정</p><h1>제품 수정</h1>');
    expect(read("app/(dashboard)/products/new/page.tsx")).toContain("<ProductFormHead />");
    expect(read("app/(dashboard)/products/[id]/edit/page.tsx")).toContain("<ProductFormHead editing />");
  });
  const html = renderToStaticMarkup(<ProductFormView values={toFormValues()} status={{ kind: "idle" }} />);
  it("새 등록: 기본 정보", () => {
    expect(html).toContain('<section class="card"><h2>기본 정보</h2><div class="grid g3">');
    expect(html).toMatch(/<label for="product-name">제품명<span aria-hidden="true"> \*<\/span><\/label>/);
    expect(html).toMatch(/<label for="product-brand">브랜드<span aria-hidden="true"> \*<\/span><\/label>/);
    expect(html).toMatch(/<label for="product-specification">규격<\/label>/);
    expect(html).toContain("본사 원가 (원)");
    expect(html).toContain('<p id="product-purchaseCost-help" class="msg">매입 단가의 처음 값으로 쓰여요.</p>');
    expect(html).toContain('<p id="product-defaultSalePrice-help" class="msg">매출 단가의 처음 값으로 쓰여요.</p>');
    expect(html).toContain("<span>판매 중 (활성 제품)</span>");
    expect(html).not.toContain("이미 저장된 색상은 지울 수 없어요");
  });
  it("새 등록: 색상 행·작업 영역", () => {
    expect(html).toContain(`<section class="card"><h2>색상과 재고</h2><p class="note">${PRODUCT_FORM_TEXT.colorNote.replace(/"/g, "&quot;")}</p><div class="color-row">`);
    expect(html).toMatch(/id="variant-0-lowStockThreshold"[^>]*placeholder="5"[^>]*value="5"|id="variant-0-lowStockThreshold"[^>]*value="5"/);
    expect(html).toContain('<button aria-label="1번째 색상 행 삭제" type="button" class="btn btn-secondary btn-m">행 삭제</button>');
    expect(html).toContain(">+ 색상 추가</button>");
    expect(html).toContain('<div class="action-bar"><p class="note">* 표시는 꼭 입력해야 해요.</p><div class="actions"><button type="button" class="btn btn-secondary">목록으로</button><button type="submit" class="btn btn-primary">제품 저장</button></div></div>');
  });
  it("수정: 저장된 색상은 삭제 대신 비활성", () => {
    const edit = renderToStaticMarkup(<ProductFormView values={{ ...saved, variants: [...saved.variants, blankVariant("민트")] }} status={{ kind: "idle" }} editing />);
    expect(edit).toMatch(/role="status"><strong>이미 저장된 색상은 지울 수 없어요<\/strong>/);
    expect(edit).toContain('<div class="color-row saved">');
    expect(edit).toContain(`<p class="note">${PRODUCT_FORM_TEXT.savedColor}</p>`);
    expect((edit.match(/>행 삭제<\/button>/g) ?? []).length).toBe(1);
  });
});

describe("5 저장 중 24:2618 (REQ-10, #13)", () => {
  const html = renderToStaticMarkup(<ProductFormView values={filled} status={{ kind: "failed", message: "x" }} pending />);
  it("모두 막고 스피너", () => {
    expect((html.match(/<input[^>]* disabled=""/g) ?? []).length).toBe(11);
    expect(html).toMatch(/<button type="submit" class="btn btn-primary" disabled="" aria-busy="true"><span class="spin" aria-hidden="true"><\/span>저장 중…<\/button>/);
    expect(html).toContain('<button type="button" class="btn btn-secondary" disabled="">목록으로</button>');
    expect(html).not.toContain('role="alert"');
  });
  it("한 번만 보내기·목록으로 확인", () => {
    const src = read("components/products/ProductForm.tsx");
    expect(src).toContain("if (pending) return;");
    expect(src).toContain("noValidate");
    expect(src).toContain("startTransition(() => dispatch(formData))");
    expect(src).toContain("isDirty(values, initial) ? setLeaving(true)");
    expect(PRODUCT_FORM_TEXT.leaveTitle).toBe("저장하지 않고 목록으로 갈까요?");
    expect(isDirty(filled, filled)).toBe(false);
    expect(isDirty({ ...filled, name: "x" }, filled)).toBe(true);
  });
});

describe("6 CSS (REQ-12)", () => {
  it("새 규칙·옛 규칙", () => {
    expect(css).toMatch(/\.color-row \{[^}]*grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
    expect(css).toMatch(/@media \(min-width:1100px\) \{\s*\.color-row \{ grid-template-columns:minmax\(0,1fr\) 150px 150px 120px 170px/);
    expect(css).toMatch(/\.action-bar \{[^}]*justify-content:space-between/);
    expect(css).toMatch(/\.crumb \{/);
    for (const old of [".variant-row", ".variant-list", ".product-info-grid", ".danger-soft"]) expect(css).not.toContain(old);
  });
});
