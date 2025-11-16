import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SW Choice - 재고 관리 시스템',
  description: '재고, 매입, 매출 관리 시스템',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
