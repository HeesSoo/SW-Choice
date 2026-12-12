"use client";
import { ProductsError } from "@/components/products/ProductsState";
import { Button } from "@/components/ui/Button";

export default function ProductsErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ProductsError retry={<Button onClick={() => reset()}>다시 시도</Button>} />;
}
