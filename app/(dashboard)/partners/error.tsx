"use client";
import { PartnersError } from "@/components/partners/PartnerState";
import { Button } from "@/components/ui/Button";

export default function PartnersErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PartnersError retry={<Button onClick={() => reset()}>다시 시도</Button>} />;
}
