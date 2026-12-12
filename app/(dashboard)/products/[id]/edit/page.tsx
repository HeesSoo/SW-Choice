import { notFound } from "next/navigation";
import { ProductForm, ProductFormHead } from "@/components/products/ProductForm";
import { getProduct } from "@/lib/dal/catalog";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = await getProduct((await params).id);
  if (!product) notFound();
  return <><ProductFormHead editing /><ProductForm product={product} /></>;
}
