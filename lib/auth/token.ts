// 이슈 #11: 세션 토큰 서명·검증(쿠키 없음). 형식·만료는 기존 그대로(HS256, role ADMIN, sub, iat, exp = iat + 8시간).
import { SignJWT, jwtVerify } from "jose";

/** 세션 유효 시간(초). 쿠키 maxAge와 토큰 exp가 같이 쓴다. */
export const SESSION_MAX_AGE = 8 * 60 * 60;

export function sessionKey(secret: string | undefined) {
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET은 32자 이상이어야 합니다.");
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(userId: string, secret: string | undefined, now = new Date()) {
  const issuedAt = Math.floor(now.getTime() / 1000);
  return new SignJWT({ role: "ADMIN" }).setProtectedHeader({ alg: "HS256" })
    .setSubject(userId).setIssuedAt(issuedAt).setExpirationTime(issuedAt + SESSION_MAX_AGE).sign(sessionKey(secret));
}

/** 같은 키로 서명했고 만료 전이며 `sub`·`role: "ADMIN"`이 있으면 사용자, 아니면(변조·만료·다른 키·키 오류) null. */
export async function verifySessionToken(token: string, secret: string | undefined, now?: Date): Promise<{ userId: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey(secret), { algorithms: ["HS256"], ...(now ? { currentDate: now } : {}) });
    return payload.sub && payload.role === "ADMIN" ? { userId: payload.sub } : null;
  } catch { return null; }
}
