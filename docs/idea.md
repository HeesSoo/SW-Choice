# 아이디어와 확정 사항

확정: 2026-12-11, 서비스 이슈 #2 "Claude 기획 검토" 확정안 + 희수 `/승인`. 기준 문서는 `docs/requirements.md`(v0.33 통합 요구사항)이다.

## 한 줄 소개
고정 계정 하나를 함께 쓰는 운영자 2명(60대 이상 포함)이 제품·색상별 재고와 매입·매출을 데스크톱과 모바일에서 기록·조회하는 사내 웹앱 SW Choice(Next.js 16 + MongoDB Atlas).

## 이번 범위의 성격
- 새로 만드는 프로젝트가 아니다. `package.json` 0.33.0 기준으로 대부분 구현되어 있다.
- 이번 범위는 `docs/requirements.md`의 미충족 항목을 고치고, 충족 항목은 회귀 검증하는 것이다.
- 전체 재작성, DB 초기화, 운영 데이터 변경, 배포, 의존성 일괄·메이저 업그레이드를 하지 않는다.

## 기존 코드 조사 결과 (기준 커밋 ad0b8e0)
- 라우트: `/login`, `/`, `app/(dashboard)/` 아래 `/dashboard`, `/inventory`, `/products`·`/purchases`·`/sales`(각 목록, `/new`, `/[id]/edit`).
- Server Action: `app/actions/{auth,products,transactions,feed}.ts`. DAL: `lib/dal/{catalog,transactions,feed}.ts`.
- 재고 규칙: `lib/inventory/{rules,transaction-type}.ts`. DB 이름 규칙: `lib/mongodb/database-name.ts`. 세션: `lib/auth/session.ts`(jose HS256, 8시간). 보조 차단: `proxy.ts`.
- 컬렉션: `products`, `productVariants`, `purchases`, `sales`(재고 전용 컬렉션 없음).
- 검사(2026-12-11, 이번 finalize 실행에서 직접 실행): `npm ci` 성공, `npm run lint` 통과, `npm test` 통과(파일 6개 통과·2개 건너뜀, 테스트 24개 통과·4개 DB opt-in 건너뜀), `npm run build` 실패(exit 1, Next.js 16.4.0 `SecurityFatalError`). `npm ci` 결과 취약점 5개(critical 2, high 1, moderate 2).

### 이미 충족 (회귀 검증 대상)
- 공유 계정 로그인(ID/비밀번호 구분 없는 실패 메시지), 쿠키 HttpOnly·Lax·운영 Secure, 모든 Server Action의 `requireSession`.
- 색상 재고 일괄 집계(`$lookup`/`$group`, N+1 없음), 21개 조회 무한 스크롤·더 보기·재시도.
- 유형 누락 과거 거래 호환(`transaction-type.ts`), 매출 수정 시 자기 자신 제외 재고 검증, 음수 재고를 만드는 매입 취소 거부.
- 제품+색상 동시 저장(`withTransaction`), 개발/운영 DB 이름 분리, 스크립트의 `swchoiceDev` 고정, 인덱스 스크립트 반복 실행 가능, 표 정렬 CSS.

### 미충족·결함 (근거 파일)
1. 거래 목록 기간 검색 경계가 UTC 자정(`lib/dal/feed.ts` `T00:00:00.000Z`). 수정 폼 거래일 기본값이 UTC 날짜(`TransactionForm.tsx` `date.slice(0, 10)`). 거래일 검증이 `z.coerce.date()`.
2. 대시보드 "이번 달"이 UTC 월(`getUTCMonth`)이고 매입·매출 전체를 메모리로 가져옴. 최근 5건에 취소 거래가 섞임. 부족·품절 수와 링크 목록의 대상이 다름. `getTransaction`·`getProduct`는 전체 목록을 읽은 뒤 하나를 찾음.
3. 규격 `null`이면 제품 등록 실패(`specification: z.string()`), 부족 기준 `null`이면 0. 폼이 빈 숫자를 0으로 보냄(`ProductForm.tsx` `Number(event.target.value)`).
4. 검증 오류를 첫 메시지 하나만 반환하고 필드 정보가 없음. 거래 스키마의 수량·제품명·색상 오류가 Zod 기본(영문) 메시지.
5. 거래 수정 시 제품·색상이 같아도 스냅샷을 현재 제품 정보로 덮어씀. 연결 제품·색상이 비활성이면 수정이 서버에서 거부됨.
6. 매입 수정(수량 감소·색상 변경·직접 입력 전환)으로 재고가 음수가 되는 경우를 막지 않음. 재고 검증과 저장 사이에 트랜잭션이 없음.
7. 제품 비활성화가 트랜잭션이 아니고(`Promise.all`) Action에 오류 처리가 없음. 버튼이 `danger-text`이고 확인 절차가 없음.
8. `[CI]` 테스트 누락: 세션 토큰 서명·검증·비밀키 길이, 비밀값 비노출, 10→15→11→9→13→15 시나리오, 스크립트의 운영 DB 비대상, README 항목. README에 "무료 플랜 이용 조건은 영구 보장이 아님" 문장이 없음.
9. 재고 화면이 데스크톱에서도 카드만 보여줌(제품별 그룹 표 없음), 모바일 카드 펼침 없음.
10. 폼의 재고 안내 문구가 매출·등록 제품 모드에만 있고 문구가 요구와 다름.
11. 사용하지 않는 레거시 컴포넌트 8개(`components/DatePicker.tsx`, `EditableTable.tsx`, `SearchFilter.tsx`, `Select.tsx`, `PageLayout.tsx`, `Navigation.tsx`, `Spinner.tsx`, `components/common/Pagination.tsx`) — 유지(결정 로그 참고).
12. `npm run build`가 Next.js 16.4.0 취약점으로 실패. `mongodb`(critical)·`zod`(high)·`vitest`(moderate)도 취약 버전.

## 확정된 것
- 요구사항 REQ-01~REQ-16은 `docs/prd.md`, 화면 S-01~S-10은 `docs/screens.md`, 기술은 `docs/tech-stack.md`, 결정은 `docs/decisions.md`에 있다.
- 기능은 12개이며 만드는 순서는 `docs/prd.md` "기능 목록"을 따른다. 1~9는 v0.1, 10~12는 v0.1 이후(화면 작업)다.
- `docs/requirements.md` 1절의 확정 결정(공유 계정, 무한 스크롤, 색상명 텍스트, 엑셀 UI 없음, ID 기반 재고 연결, 표 정렬)은 다시 묻지 않는다.
- `[DB]`·`[화면]` 완료 조건은 순수 로직을 `[CI]` 테스트로 떼어 검증하고, 나머지는 PR의 "사람 확인 필요" 목록에 남긴다. CI 통과만으로 이 항목들을 통과라고 보고하지 않는다.

## 아직 정하지 않은 것 (결정 필요)
- 없음. 결정 1~12는 추천안으로 확정했다(`docs/decisions.md`).
- 조건부 승인 항목: 의존성 패치가 같은 메이저 안에서 해결되지 않아 메이저 변경이 필요해지면, 그 기능은 멈추고 `[질문]`으로 희수 님께 묻는다.
