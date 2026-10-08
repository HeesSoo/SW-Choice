import { notFound } from "next/navigation";
import { ProductForm } from "@/components/products/ProductForm";
import { getProduct } from "@/lib/dal/catalog";
export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) { const product = await getProduct((await params).id); if (!product) notFound(); return <><div className="page-title"><div><h1>제품 수정</h1><p>거래에 사용된 옵션은 비활성화로 관리됩니다.</p></div></div><ProductForm product={product}/></>; }
