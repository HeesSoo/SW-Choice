import { NextRequest, NextResponse } from "next/server";
const SESSION_COOKIE_NAME = "sw_choice_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/login") || pathname.startsWith("/_next") || pathname.startsWith("/favicon")) return NextResponse.next();
  if (!request.cookies.get(SESSION_COOKIE_NAME)?.value) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.).*)"] };
