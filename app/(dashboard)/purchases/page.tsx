import { TransactionList } from "@/components/transactions/TransactionList";

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <TransactionList kind="purchase" query={await searchParams} />;
}
