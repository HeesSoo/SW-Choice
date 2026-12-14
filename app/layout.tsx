import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "송월타올 초이스 재고", description: "제품·색상별 재고·매입·매출 관리" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ko"><body>{children}</body></html>; }
