export function EmptyState({ message = "표시할 데이터가 없습니다." }: { message?: string }) { return <div className="empty">{message}</div>; }
