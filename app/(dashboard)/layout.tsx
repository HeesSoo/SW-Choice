import { requireSession } from "@/lib/auth/session";
import { Nav } from "@/components/common/Nav";
export const dynamic = "force-dynamic";
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return <div className="app"><Nav /><main className="main" id="main">{children}</main></div>;
}
