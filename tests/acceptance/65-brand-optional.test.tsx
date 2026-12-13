// #65 제품 브랜드 선택 입력 (REQ-04, REQ-10, S-06)
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), notFound: vi.fn() }));
vi.mock("@/app/actions/products", () => ({ saveProductAction: vi.fn(), deactivateProductAction: vi.fn() }));
import { productSchema } from "@/lib/validation/schemas";
import { blankVariant, checkProductForm, toFormValues } from "@/lib/products/form";
import { ProductFormView } from "@/components/products/ProductForm";

const variant = { colorName: "블랙", openingStock: 0, lowStockThreshold: 5, isActive: true };
const product = { productCode: null, name: "데일리 타월", specification: "", headOfficeCost: 0, purchaseCost: 0, defaultSalePrice: 0, isActive: true, variants: [variant] };

describe("#65 브랜드 선택 입력", () => {
  it("1. 빈 값·null·공백·없음이면 통과하고 빈 글자로 저장 (REQ-04)", () => {
    for (const brand of ["", "   ", null, undefined]) {
      const parsed = productSchema.safeParse({ ...product, brand });
      expect(parsed.success).toBe(true);
      if (parsed.success) expect(parsed.data.brand).toBe("");
    }
    expect(productSchema.parse({ ...product, brand: " SW Choice " }).brand).toBe("SW Choice");
  });
  it("2. 201자는 거부 (REQ-04)", () => {
    const parsed = productSchema.safeParse({ ...product, brand: "가".repeat(201) });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues[0].message).toBe("200자 이하로 입력해 주세요.");
  });
  it("3. 화면 확인에서 빈 브랜드는 오류가 아니다 (REQ-10)", () => {
    const result = checkProductForm({ ...toFormValues(), name: "데일리 타월", brand: "", headOfficeCost: "0", purchaseCost: "0", defaultSalePrice: "0", variants: [blankVariant("블랙")] });
    expect(result.ok).toBe(true);
    const long = checkProductForm({ ...toFormValues(), name: "데일리 타월", brand: "가".repeat(201), headOfficeCost: "0", purchaseCost: "0", defaultSalePrice: "0", variants: [blankVariant("블랙")] });
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.fieldErrors.brand).toBe("200자 이하로 입력해 주세요.");
  });
  it("4. 브랜드 라벨에 * 가 없다 (S-06)", () => {
    const html = renderToStaticMarkup(<ProductFormView values={toFormValues()} status={{ kind: "idle" }} />);
    expect(html).toMatch(/<label for="product-brand">브랜드<\/label>/);
  });
  it("5. 브랜드 필터 목록은 빈 브랜드를 뺀다", () => {
    expect(readFileSync("lib/dal/feed.ts", "utf8")).toMatch(/filter\(\(v\): v is string => typeof v === "string" && !!v\)/);
  });
});
