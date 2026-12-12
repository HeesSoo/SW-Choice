import Link from "next/link";

/** Figma NavItem(20:406). 선택 항목은 soft 배경 + 파란 굵은 글자 + 파란 막대, aria-current=page. */
export function NavItem({ href, label, current }: { href: string; label: string; current: boolean }) {
  return <Link href={href} aria-current={current ? "page" : undefined}>{label}</Link>;
}
