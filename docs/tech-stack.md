# 기술 스택

확정: 2026-12-11, 서비스 이슈 #2 확정안. 기존 스택을 유지한다(메이저 변경 없음). 세부 구조 규칙은 `docs/requirements.md` 2절을 따른다.

- 언어: TypeScript strict (`any` 금지)
- 프레임워크: Next.js App Router 16 + React 19 (`next` 16.x, 보안 패치는 16.x 안에서만)
- 스타일: Tailwind CSS 4 + `app/globals.css`
- DB: MongoDB Atlas + 공식 `mongodb` 드라이버 7.x. 개발 DB `swchoiceDev`, 운영 DB `swchoice`(같은 클러스터). 연결 풀 재사용(`lib/mongodb/client.ts`)
- 검증: Zod 4.x (서버에서 검증, 오류 메시지는 한국어)
- 세션: jose 6.x (HS256 서명, `SESSION_SECRET` 32자 이상)
- 테스트: Vitest 4.x. DB 통합 테스트는 opt-in(`SWCHOICE_DB_CHECK=1`, `SWCHOICE_STOCK_CHECK=1`)이며 CI에서는 건너뛴다
- 패키지 매니저: npm (`package-lock.json` 커밋, `npm ci`). 다른 패키지 매니저로 바꾸지 않는다
- 배포: Vercel (이번 범위에서 배포하지 않음)
- 명령: `npm run lint`(= `tsc --noEmit`), `npm test`(= `vitest run`), `npm run build`(= `next build`). 기준은 `.ai/checks.json`
- 인덱스: `npm run db:indexes`(개발), `npm run db:indexes:production`(운영). 여러 번 실행해도 안전

## 구조 규칙
- 흐름: 브라우저 → Next.js 서버 → MongoDB. DB 접근은 `server-only` + Node.js runtime에서만.
- 조회는 Server Component가 DAL(`lib/dal/`)을 직접 호출하고, 변경은 Server Action(`app/actions/`)을 쓴다. 같은 앱의 Route Handler를 HTTP로 다시 호출하지 않는다.
- Client Component는 폼·검색·달력 등 상호작용 영역에만 쓴다.
- 재고는 저장하지 않고 `lib/inventory/`의 규칙으로 집계한다. 판단 로직은 DB 없이 테스트할 수 있는 순수 함수로 둔다.
- 재고 검증과 저장(제품 저장·비활성화, 거래 생성·수정·취소)은 MongoDB 트랜잭션(`withTransaction`)으로 묶는다.
- 날짜는 UTC로 저장하고 표시·검색 경계는 `Asia/Seoul`로 계산한다(`lib/utils/date.ts`).

## 사용 금지
- Prisma, Mongoose, Supabase, Firebase, 별도 Express/NestJS 서버, 불필요한 전역 상태 라이브러리, 유료 외부 서비스.
- 일괄 `npm update`, `npm audit fix --force`, 의존성 메이저 업그레이드(승인 항목).

## 보안 원칙
- 비밀 값은 환경 변수로만. `.env.example`에 이름과 자리표시자만 적는다.
- 환경 변수: `MONGODB_URI`, `MONGODB_DB_NAME`, `MONGODB_DB_NAME_DEVELOPMENT`, `MONGODB_DB_NAME_PRODUCTION`, `SESSION_SECRET`, `LOGIN_ID`, `LOGIN_PASSWORD`.
- `"use client"` 파일에서 비밀 환경 변수를 참조하지 않는다. 비밀값을 응답·로그에 남기지 않는다.
- 모든 Server Action·Route Handler에서 세션을 검증한다(Proxy 리다이렉트에만 의존하지 않음).
