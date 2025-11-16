import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const SESSION_COOKIE_NAME = "admin_session";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const id = body.id?.trim();
    const password = body.password?.trim();

    if (!id || !password) {
      return NextResponse.json({ error: "아이디와 비밀번호를 입력해주세요." }, { status: 400 });
    }

    if (id !== process.env.ADMIN_ID || password !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "아이디 또는 비밀번호를 확인해주세요." }, { status: 401 });
    }

    const token = crypto.randomBytes(32).toString("hex");

    const res = NextResponse.json({ data: true }, { status: 200 });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 4, // 4시간
    });

    return res;
  } catch (error) {
    return NextResponse.json({ error: "서버 에러가 발생했습니다." }, { status: 500 });
  }
}
