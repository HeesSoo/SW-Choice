import { redirect } from "next/navigation";
import { verifySession } from "@/lib/auth/session";
export const dynamic = "force-dynamic";
export default async function Home() { redirect((await verifySession()) ? "/dashboard" : "/login"); }
