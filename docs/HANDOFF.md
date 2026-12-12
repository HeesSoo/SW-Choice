# v0.1 인계 메모

v0.1(이슈 #2의 기능 1~8 = #4~#11)과 퍼블리싱 v2(#21 묶음, #22~#33)를 마친 상태의 인계 메모다. 기준 브랜치는 `develop`, 운영 배포(`main` merge)는 희수가 한다.

## 실행 방법
- 설치·검사: `npm ci` → `npm run lint`(tsc) / `npm test`(vitest) / `npm run build`(`.ai/checks.json` 기준, npm 유지)
- 로컬 실행: `.env.example`을 복사해 `.env.local`에 값을 채운 뒤 `npm run db:indexes` → `npm run dev` → `/login`. 자세한 내용은 `README.md`
- DB 확인(개발 DB `swchoiceDev`만, 운영 DB에 쓰지 않음)
  - 목록 읽기: `SWCHOICE_DB_CHECK=1` 설정 후 `node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/feed-db.integration.test.ts`
  - 거래·재고(쓰기는 모두 롤백): `SWCHOICE_STOCK_CHECK=1` 설정 후 같은 방식으로 `tests/purchase-stock.integration.test.ts`
- 마지막 확인(2026-12-12, `develop`): lint 통과 / test 505 통과·8 건너뜀(DB 확인 테스트) / build 통과

## 폴더 구조와 주요 파일
- `app/`: 라우트. `(dashboard)/`(로그인 뒤 화면, `layout.tsx`가 `force-dynamic`), `login/`, `actions/`(Server Action: `auth.ts`·`products.ts`·`transactions.ts`)
- `components/`: `ui/`(Button·Field·Badge·Alert·Checkbox·Segmented·Combobox·Calendar), `common/`(목록·확인 창·`FeedRows`), 화면별 `auth/`·`dashboard/`·`inventory/`·`products/`·`transactions/`
- `lib/`
  - `validation/schemas.ts`(서버 검증, 한국어 메시지·빈 값 기본값), `validation/errors.ts`(`fieldErrors`·저장 Action 결과 타입)
  - `inventory/rules.ts`(재고 계산·음수 검사), `inventory/stock-status.ts`(품절·부족·정상), `inventory/transaction-type.ts`(유형 없는 과거 거래)
  - `transactions/form.ts`·`products/form.ts`(폼 값 변환·저장 전 확인), `transactions/snapshot.ts`(스냅숏·연결 규칙), `dashboard/queries.ts`(대시보드 조건)
  - `dal/`(DB 접근: `catalog.ts` 제품·재고, `transactions.ts` 거래 저장·취소 트랜잭션, `feed.ts` 목록, `dashboard.ts`)
  - `auth/token.ts`(세션 토큰), `auth/credentials.ts`(로그인 비교), `auth/session.ts`(쿠키), `utils/date.ts`(서울 날짜), `utils/format.ts`, `utils/feed.ts`
- `tests/`: 단위 테스트, `acceptance/<이슈>-*.test.ts(x)`(인수 테스트, QA만 수정), `*.integration.test.ts`(DB 확인, 기본 건너뜀)
- `docs/`: `requirements.md`(기준), `prd.md`, `screens.md`, `design.md`, `decisions.md`, `specs/<이슈>.md`, `meetings/<이슈>.md`. `design/`: 시안·인계

## 완성된 요구사항 (REQ ID)
- #4 (REQ-15, REQ-01): `next` 16.4.0 → 16.4.6. build의 SecurityFatalError 해소. PR #16
- #6 (REQ-07): 서울 기준 날짜 경계(`lib/utils/date.ts`). PR #35(옛 파이프라인이 `main`에 merge, PR #37로 `develop`에 반영)
- #7 (REQ-04, REQ-10): 빈 규격·부족 기준·초기 재고 기본값, 한국어 검증 메시지와 칸별 `fieldErrors`, 비활성화 트랜잭션, 수정 때 색상 코드·SKU 보존. PR #49
- #8 (REQ-06, REQ-05): 재고 음수 검사 순수 함수, 저장·취소 트랜잭션, 거부 뒤 검색 조건 유지. PR #50
- #9 (REQ-05): 같은 연결이면 기존 스냅숏 유지·비활성이어도 수정 허용. PR #51
- #10 (REQ-08, REQ-09): 대시보드 서울 달·정상 거래만 DB 집계, 부족·품절은 활성 제품의 활성 색상, ID 단건 조회. PR #52
- #11 (REQ-02, REQ-03, REQ-13, REQ-14): 세션 토큰 함수 분리, 비밀값·운영 DB 비대상·README 검사, README 제한사항. PR #53
- 퍼블리싱 v2 #22~#33 (REQ-11, REQ-12, REQ-10 화면 부분): 디자인 토큰, 기본 컴포넌트, 레이아웃, 목록 상태, 입력 도구, S-01~S-10. PR #36, #38~#48

## 미완성·알려진 문제
- #5(REQ-16, 런타임 의존성 보안 패치)는 스펙(`docs/specs/5.md`)만 merge되고 옛 파이프라인이 이슈를 닫았다. 잠금 버전이 `mongodb` 7.7.0·`zod` 4.6.5 그대로라 `npm audit --omit=dev`에 critical 1(mongodb)·high 1(zod)이 남아 있다. 같은 메이저 안 업데이트로 고칠 수 있다(`docs/specs/5.md` 범위).
- 사람이 확인해야 하는 항목(이 환경에 DB·브라우저가 없어 확인 못 함)
  - [DB] `SWCHOICE_STOCK_CHECK=1`: 저장·수정·취소 재고 시나리오, 거부 뒤 재고·거래 그대로, 매입 수정 거부, 매출 제품·색상 변경 때 이전·새 색상 반영
  - [DB] 같은 색상에 매출 두 건 동시 저장 때 하나만 통과(레플리카셋 필요)
  - [DB] 제품 비활성화 뒤 제품·모든 색상 `isActive=false`, 중간 실패 때 하나도 안 바뀜
  - [DB] 제품명을 바꾼 뒤 과거 거래 수량만 고쳐도 거래의 제품명 그대로, 비활성 색상 거래의 메모 수정 저장
  - [DB] 대시보드 부족·품절 숫자와 링크 목록 색상 수 일치, 저장·취소 뒤 갱신, 서울 1일 새벽 거래가 그달 금액에 포함
  - [DB] `SWCHOICE_DB_CHECK=1`: 네 목록의 무한 스크롤·필터·정렬·검색, 중복 행 없음
  - [DB] 로그인·로그아웃, 8시간 뒤 재로그인, 비인증 페이지·Server Action 차단
  - [화면] S-01~S-10을 Figma v2(`docs/design.md`)와 비교(PC 1440·모바일), 키보드 포커스, 저장 중·오류 상태
  - [화면] 취소·비활성화 거부 안내와 검색 조건 유지
- 남은 제한
  - 목록은 offset 방식이라 다른 사용자가 중간에 바꾸면 순서가 달라질 수 있다(README "제한사항")
  - 거래일은 기존처럼 그날 UTC 00:00 Date로 저장한다(표시·검색 경계는 서울 기준). 저장 방식을 바꾸려면 기존 데이터 이관이 필요
  - 쓰이지 않는 레거시 컴포넌트를 유지한다(이슈 #2 결정 7): `components/DatePicker.tsx`, `EditableTable.tsx`, `Navigation.tsx`, `PageLayout.tsx`, `SearchFilter.tsx`, `Select.tsx`, `common/EmptyState.tsx`, `common/Pagination.tsx`. 퍼블리싱 뒤 `common/SubmitButton.tsx`도 화면에서 쓰이지 않는다(#23 인수 테스트가 검사)
  - `docs/prd.md` 상태 열은 갱신하지 않았다(이 이슈는 다른 문서를 바꾸지 않음)

## 문서와 달라진 점과 이유
- 저장 Action 결과 타입 `FormActionState`를 `app/actions/auth.ts`가 아니라 `lib/validation/errors.ts`에 두었다. #27 인수 테스트가 로그인 Action 파일을 그대로 두게 했기 때문(#7 회의록).
- #27 인수 테스트의 "인증 파일 변경 없음" 검사는 #27 브랜치에서만 돈다. #11이 토큰 함수를 떼어 내야 했기 때문(#11 회의록).
- 동시 매출 충돌을 위해 재고가 줄어드는 색상 문서의 `updatedAt`을 같은 트랜잭션에서 고친다. 트랜잭션만으로는 동시 저장을 막지 못하기 때문(`docs/decisions.md` #8).
- 재고 목록 품절 조건을 `0 이하`로 맞췄다. 대시보드 분류(`stockStatus`)와 숫자·목록이 같게 하려고(#10).
- 제품 폼 화면은 초기 재고를 꼭 입력하게 두고, 서버만 빈 초기 재고를 0으로 받는다(#31 화면 동작 유지, #7).

## 다음에 하면 좋을 일
- #5 의존성 보안 패치 적용: `mongodb` `^7.9.0` 이상(7.x), `zod` `^4.6.6` 이상(4.x), `vitest` `^4.1.12` 이상(4.x). 대상 패키지만 지정해 설치하고 `npm audit fix` 일괄·`--force`는 쓰지 않는다. 그 뒤 `npm audit --audit-level=high` 통과 확인.
- 위 [DB]·[화면] 항목을 개발 DB와 브라우저로 확인하고, 통과하면 `develop` → `main` 배포.
- `docs/prd.md` 상태 열을 실제 결과로 갱신.
- 레거시 컴포넌트 정리(따로 이슈로).
- 옛 GitHub Actions 파이프라인(`auto` 라벨)은 #6을 `main`에 바로 merge하고 #5를 구현 없이 닫은 일이 있었다. 계속 쓸지 정하고, 쓰지 않으면 남은 이슈의 `auto` 라벨을 정리.
