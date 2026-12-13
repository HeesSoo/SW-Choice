import { NavItem } from "@/components/ui/NavItem";

export const NAV_LINKS = [["/dashboard", "대시보드"], ["/inventory", "재고"], ["/products", "제품"], ["/purchases", "매입"], ["/sales", "매출"], ["/partners", "거래처"]] as const;
/** #67: 모바일(760px 미만) 아래 고정 메뉴는 5칸 그대로. 이 메뉴는 그 폭에서 숨기고 위쪽 브랜드 줄 버튼(`.top-link`)으로 들어간다. */
export const MOBILE_TOP_LINK = "/partners";

/** 같은 경로이거나 그 아래 경로(등록·수정 화면)면 상위 메뉴를 선택한다. */
export function isCurrentPath(path: string | null | undefined, href: string) {
  return !!path && (path === href || path.startsWith(`${href}/`));
}

export function NavMenu({ path }: { path: string | null | undefined }) {
  return <nav className="menu" aria-label="주 메뉴">{NAV_LINKS.map(([href, label]) => <NavItem key={href} href={href} label={label} current={isCurrentPath(path, href)} className={href === MOBILE_TOP_LINK ? "m-hide" : undefined} />)}</nav>;
}
