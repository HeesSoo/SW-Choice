import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth/token";
const SESSION_COOKIE_NAME = "sw_choice_session";

// #56: 쿠키가 있기만 하면 통과시키지 않고 서명·만료까지 확인한다. 위조·만료 쿠키는 지우고 로그인으로 보낸다.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/login") || pathname.startsWith("/_next") || pathname.startsWith("/favicon")) return NextResponse.next();
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token && await verifySessionToken(token, process.env.SESSION_SECRET)) return NextResponse.next();
  const response = NextResponse.redirect(new URL("/login", request.url));
  if (token) response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.).*)"] };
