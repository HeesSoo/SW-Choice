import { TransactionList } from "@/components/transactions/TransactionList";

export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <TransactionList kind="sale" query={await searchParams} />;
}
