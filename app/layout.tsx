import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "SW Choice v0.33", description: "제품·색상별 재고·매입·매출 관리" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ko"><body>{children}</body></html>; }
