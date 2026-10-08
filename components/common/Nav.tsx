"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
const links = [["/dashboard", "대시보드"], ["/inventory", "재고"], ["/products", "제품"], ["/purchases", "매입"], ["/sales", "매출"]];
export function Nav() { const path = usePathname(); return <header className="topbar"><Link href="/dashboard" className="brand">SW Choice <small>v0.33</small></Link><nav>{links.map(([href, label]) => <Link key={href} className={path.startsWith(href) ? "active" : ""} href={href}>{label}</Link>)}</nav><form action={logoutAction}><button className="link-button">로그아웃</button></form></header>; }
