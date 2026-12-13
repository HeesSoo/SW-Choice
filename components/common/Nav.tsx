"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { MOBILE_TOP_LINK, NavMenu, isCurrentPath } from "@/components/common/NavMenu";
import { Button, ButtonLink } from "@/components/ui/Button";

/** Figma Sidebar(20:578). 1100px 이상 왼쪽 사이드바, 760~1099px 위쪽 가로 메뉴, 760px 미만 위쪽 브랜드 줄 + 아래 고정 메뉴(5칸, 거래처는 위쪽 줄 버튼 #67). */
export function Nav() {
  const path = usePathname();
  return <aside className="sidebar">
    <div className="topline">
      <Link href="/dashboard" className="brand"><span className="logo" aria-hidden="true">SW</span><span><b>SW Choice</b><small>재고·거래 관리</small></span></Link>
      <div className="account"><small>운영자 공용 계정</small><ButtonLink variant="ghost" size="M" className="top-link" href={MOBILE_TOP_LINK} aria-current={isCurrentPath(path, MOBILE_TOP_LINK) ? "page" : undefined}>거래처</ButtonLink><form action={logoutAction}><Button type="submit" variant="secondary" size="M" block>로그아웃</Button></form></div>
    </div>
    <NavMenu path={path} />
  </aside>;
}
