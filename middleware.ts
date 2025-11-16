import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "admin_session";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1) 로그인 페이지, 로그인 API, 정적 파일 등은 예외 처리
  if (
    pathname.startsWith("/login") || // 로그인 페이지
    pathname.startsWith("/api/login") || // 로그인 API
    pathname.startsWith("/_next") || // Next static
    pathname.startsWith("/favicon") || // favicon
    pathname.startsWith("/public") // public
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  console.log("token >>>> ", token);
  const secret = process.env.ADMIN_SESSION_TOKEN;

  // 2) 토큰이 없거나 값이 다르면 로그인 페이지로 리다이렉트
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (token && pathname.startsWith("/login")) {
    const loginUrl = new URL("/", request.url);
    return NextResponse.redirect(loginUrl);
  }

  // 3) 인증 통과 → 그대로 진행
  return NextResponse.next();
}

// 4) 어떤 경로에 미들웨어를 적용할지 설정
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api routes
     * - _next (Next.js internals)
     * - static files
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.).*)",
  ],
};
