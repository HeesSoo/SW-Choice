import { requireSession } from "@/lib/auth/session";
import { notFound } from "next/navigation";
import { ProductForm, ProductFormHead } from "@/components/products/ProductForm";
import { getProduct } from "@/lib/dal/catalog";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  // #56: 레이아웃 검사만으로는 페이지 데이터가 같이 렌더링되므로 페이지마다 세션을 먼저 확인한다.
  await requireSession();
  const product = await getProduct((await params).id);
  if (!product) notFound();
  return <><ProductFormHead editing /><ProductForm product={product} /></>;
}
