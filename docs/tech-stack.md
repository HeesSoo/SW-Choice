# 기술 스택

- 언어: TypeScript
- 프레임워크: (예) Next.js 또는 Vite + React
- 테스트: (예) Vitest + Testing Library, 화면 흐름은 Playwright
- 패키지 매니저: npm (`package-lock.json` 커밋)
- 배포: (예) Vercel
- 명령: `npm run lint`, `npm test`, `npm run build`는 반드시 있어야 한다(CI와 파이프라인이 쓴다)

## 보안 원칙
- 비밀 값은 환경 변수로만. `.env.example`에 이름만 적는다.
