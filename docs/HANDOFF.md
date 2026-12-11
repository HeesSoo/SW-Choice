# v0.1 인계 메모 (GPT → Claude)

## 실행 방법
- `npm ci` → `npm run lint` / `npm test` / `npm run build` (`.ai/checks.json` 기준)

## 폴더 구조와 주요 파일
## 완성된 요구사항 (REQ ID)
- #4 (REQ-15, REQ-01): `next` 16.4.0 → 16.4.6(`package.json` 범위 `^16.4.6`). `npm run build`의 SecurityFatalError 해소, `npm audit`에서 `next` 항목 제거. 코드 수정 없음.

## 미완성·알려진 문제
- `npm audit`에 `mongodb`(critical)·`zod`(high)·`vitest`·`@vitest/mocker`(moderate)가 남아 있다. 이슈 #2 결정 9에 따라 기능 2에서 처리한다.

## 문서와 달라진 점과 이유
## 다음에 하면 좋을 일
- 기능 2: `mongodb`·`zod`·`vitest` 보안 업데이트(대상 패키지만 지정해 설치, `npm audit fix` 일괄 적용 금지).
