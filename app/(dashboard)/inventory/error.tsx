"use client";
import { InventoryError } from "@/components/inventory/InventoryState";
import { Button } from "@/components/ui/Button";

export default function InventoryErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <InventoryError retry={<Button onClick={() => reset()}>다시 시도</Button>} />;
}
