export const formatKRW = (value: number) => `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 }).format(value)}원`;
export const formatDate = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium" }).format(new Date(iso));
export function pageSlice<T>(items: T[], page: number, size = 10) { const totalPages = Math.max(1, Math.ceil(items.length / size)); const current = Math.min(Math.max(1, page), totalPages); return { items: items.slice((current - 1) * size, current * size), page: current, totalPages, total: items.length }; }
