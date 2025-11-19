'use client';

import { Navigation } from './Navigation';

export function PageLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-zinc-50">
      <Navigation />
      <main className="max-w-[1600px] mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
