"use client";
import { DashboardError } from "@/components/dashboard/DashboardView";
import { Button } from "@/components/ui/Button";

export default function DashboardErrorBoundary({ reset }: { error: Error; reset: () => void }) {
  return <DashboardError retry={<Button onClick={() => reset()}>다시 시도</Button>}/>;
}
