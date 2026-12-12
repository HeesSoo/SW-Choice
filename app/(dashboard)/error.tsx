"use client";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="stack-lg">
    <Alert tone="error" title="데이터를 불러오지 못했어요">연결 상태를 확인하고 잠시 후 다시 시도해 주세요.</Alert>
    <div className="state-block"><h2>화면을 보여 드리지 못했어요</h2><p className="desc">다시 시도를 누르면 최신 내용을 불러옵니다.</p><Button onClick={() => reset()}>다시 시도</Button></div>
  </div>;
}
