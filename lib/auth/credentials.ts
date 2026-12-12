// 이슈 #11: 공유 계정 로그인 비교. ID가 틀려도 비밀번호가 틀려도 같은 문구를 쓴다.
import { timingSafeEqual } from "node:crypto";

export const LOGIN_FAILED = "아이디 또는 비밀번호를 확인해 주세요.";

const same = (input: string, expected: string) => {
  const left = Buffer.from(input); const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
};

export function matchLogin(input: { loginId: string; password: string }, expected: { loginId: string; password: string }) {
  const idOk = same(input.loginId, expected.loginId);
  const passwordOk = same(input.password, expected.password);
  return idOk && passwordOk;
}
