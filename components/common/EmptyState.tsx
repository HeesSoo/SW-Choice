import type { ReactNode } from "react";
import { EmptyState as StateBlock } from "@/components/ui/ListState";

/** 예전 이름 유지용. 새 화면은 `@/components/ui/ListState`의 EmptyState를 바로 쓴다. */
export function EmptyState({ message = "표시할 데이터가 없어요", description, action }: { message?: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return <StateBlock title={message} description={description} action={action} />;
}
