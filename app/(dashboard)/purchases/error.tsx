"use client";
import { TransactionsError } from "@/components/transactions/TransactionState";
import { Button } from "@/components/ui/Button";

export default function PurchasesErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <TransactionsError kind="purchase" retry={<Button onClick={() => reset()}>다시 시도</Button>} />;
}
