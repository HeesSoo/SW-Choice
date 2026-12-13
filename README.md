# SW Choice v0.33

제품과 색상 옵션별 재고, 매입, 매출을 관리하는 개인용 관리자 MVP입니다. 제품에는 현재 재고를 중복 저장하지 않고 `초기 재고 + 정상 매입 - 정상 매출`로 항상 계산합니다.

## 왜 Next.js인가

Vite SPA가 MongoDB를 브라우저에서 직접 호출하면 접속 정보가 노출되며, 안전하게 운영하려면 별도 API 서버나 서버리스 함수가 필요합니다. 이 프로젝트는 Next.js App Router의 Server Component와 Server Action을 서버리스 백엔드로 사용해 인증, MongoDB 접근, 입력 검증, 화면 렌더링을 한 배포 단위에서 처리합니다.

```text
브라우저 → Next.js Server Component / Server Action → MongoDB Atlas
```

MongoDB 연결 모듈에는 `server-only`가 적용되어 있으며 클라이언트 번들에서 DB를 호출하지 않습니다.

## 구현 범위

- 환경 변수 기반 공유 계정 로그인과 jose 서명 세션 쿠키
- 제품 및 복수 색상 생성·수정·비활성화
- 텍스트 색상, 색상별 초기 재고와 부족 기준
- 등록 제품/직접 입력 매입·매출 생성·수정·취소
- 거래 시점 제품·색상 스냅샷과 서버 합계 계산
- 색상별 재고 및 제품 전체 재고, 부족/품절 상태
- 매출 재고 검증과 음수 재고를 만드는 매입 취소 차단
- 대시보드, 검색 가능한 콤보박스, 커스텀 캘린더, 필터·정렬·페이지네이션
- 모바일·데스크톱 반응형 UI, 인덱스 초기화 스크립트, 핵심 규칙 테스트

직접 입력 거래는 특정 `productVariant`와 신뢰할 수 있게 연결되지 않으므로 재고에서 제외합니다. 거래 취소는 문서를 삭제하지 않고 `CANCELED`로 바꾸며, 취소된 매입은 증가분이 빠지고 취소된 매출은 차감분이 복구됩니다.

## 로컬 실행

Node.js 20.9 이상과 npm이 필요합니다.

```bash
npm install
copy .env.example .env.local
npm run db:indexes
npm run dev
```

`http://localhost:3000/login`에서 `.env.local`에 설정한 공유 계정으로 로그인합니다. 품목을 먼저 만들고 색상 옵션을 등록한 뒤 매입·매출을 입력합니다.

## 환경 변수

```text
MONGODB_URI=mongodb+srv://...
MONGODB_DB_NAME=swchoice
MONGODB_DB_NAME_DEVELOPMENT=swchoiceDev
MONGODB_DB_NAME_PRODUCTION=swchoice
SESSION_SECRET=32자 이상의 무작위 문자열
LOGIN_ID=공유 로그인 아이디
LOGIN_PASSWORD=공유 로그인 비밀번호
```

PowerShell에서 세션 비밀키는 `[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))`로 생성할 수 있습니다. 실제 값이 든 `.env.local`은 Git에서 제외됩니다. v0.30은 소수 사용자가 `LOGIN_ID`, `LOGIN_PASSWORD`에 설정한 하나의 계정을 공유하는 방식입니다. 로그인 정보를 바꾼 뒤 애플리케이션을 다시 시작하거나 재배포하면 새 값이 적용됩니다. `SESSION_SECRET`을 변경하면 기존 로그인 세션은 모두 무효화됩니다.

## MongoDB Atlas

1. Atlas 무료 클러스터를 만들고 Database User를 생성합니다.
2. 개발/배포 환경의 접속 IP를 Network Access에 허용합니다.
3. 드라이버 연결 문자열을 `MONGODB_URI`에 넣고 개발·운영 DB 이름을 설정합니다.
4. 개발 DB에는 `npm run db:indexes`, 운영 DB에는 `npm run db:indexes:production`을 실행합니다. 스크립트는 반복 실행해도 안전합니다.
5. `.env.local`에 공유 계정의 `LOGIN_ID`, `LOGIN_PASSWORD`를 설정합니다.

제품 생성과 색상 생성은 Atlas의 트랜잭션으로 원자적으로 처리됩니다. `productVariants` 명칭은 향후 옵션 확장을 고려한 것이지만 v0.30에서는 색상만 지원합니다. 색상은 HEX 코드가 아니라 `colorName`에 일반 텍스트로 입력합니다. 기존 데이터의 `colorCode`는 조회 호환성을 위해 유지하지만 새 입력 화면에서는 사용하지 않습니다. 제품 코드와 SKU도 기존 데이터 조회 호환성만 유지하며 새 입력 화면에서는 사용하지 않습니다.

## MongoDB 데이터베이스와 컬렉션

동일한 Atlas 클러스터 안에서 실행 환경에 따라 데이터베이스를 분리합니다. `npm run dev`는 `MONGODB_DB_NAME_DEVELOPMENT`의 `swchoiceDev`를 사용하고, 프로덕션 빌드와 실행은 `MONGODB_DB_NAME_PRODUCTION`의 `swchoice`를 사용합니다. 전용 변수가 없으면 기존 `MONGODB_DB_NAME`을 호환값으로 사용하며 개발 환경에서는 자동으로 `Dev`를 붙입니다.

| 화면/기능 | MongoDB 컬렉션 | 설명 |
| --- | --- | --- |
| 제품 | `products` | 제품명, 브랜드, 규격, 원가와 판매가 |
| 제품별 색상 | `productVariants` | 제품에 속한 색상과 초기 재고, 부족 기준 |
| 매입 | `purchases` | 정상·취소 매입 내역과 거래 당시 스냅샷 |
| 매출 | `sales` | 정상·취소 매출 내역과 거래 당시 스냅샷 |
| 재고 | 별도 컬렉션 없음 | `productVariants.openingStock + purchases - sales`로 실시간 계산 |

두 데이터베이스에는 동일한 네 컬렉션 구조가 만들어지지만 데이터는 서로 섞이지 않습니다. `npm run db:indexes`는 `swchoiceDev`, `npm run db:indexes:production`은 `swchoice`에 인덱스를 생성합니다.

## 제품 등록 문제 해결

v0.21에서는 텍스트 색상 입력이 보내는 `colorCode: null`과 빈 SKU의 `sku: null`을 서버 검증에서 정상값으로 허용합니다. 이전 버전에서 이 값들이 문자열 검증에 걸려 제품 등록이 중단될 수 있던 문제를 수정했습니다.

콘솔에 `VM... reportAllChanges` 또는 `startTime` 오류만 표시된다면 애플리케이션 코드가 아니라 브라우저에 주입된 Web Vitals 측정 스크립트에서 발생한 오류입니다. 프로젝트에는 `web-vitals`, Vercel Analytics 또는 Sentry가 설치되어 있지 않습니다. 이 경우 Chrome Web Vitals 확장을 업데이트하거나 해당 사이트에서 잠시 비활성화한 뒤 다시 확인하세요. 관련 사례는 [GoogleChrome/web-vitals 이슈 #274](https://github.com/GoogleChrome/web-vitals/issues/274)에서 확인할 수 있습니다.

## Vercel 배포

Git 저장소를 Vercel에 연결하고 `MONGODB_URI`, `MONGODB_DB_NAME_PRODUCTION=swchoice`, `SESSION_SECRET`, `LOGIN_ID`, `LOGIN_PASSWORD`를 Production 환경에 등록합니다. `MONGODB_DB_NAME=swchoice`도 하위 호환을 위해 함께 둘 수 있습니다. 배포 전 `npm run db:indexes:production`으로 운영 DB 인덱스를 생성합니다. Atlas Network Access도 Vercel에서 연결 가능하도록 설정해야 합니다.

`develop` 브랜치 배포처럼 Production이 아닌 Vercel 배포(`VERCEL_ENV=preview`)는 `NODE_ENV=production`으로 돌아도 개발 DB를 씁니다. 이때 DB 이름은 어떤 변수에서 오든 `Dev`로 끝나게 맞춰 운영 DB `swchoice`에 쓰지 않습니다. Preview 환경(또는 `develop` 브랜치 전용)에 `MONGODB_URI`, `MONGODB_DB_NAME_DEVELOPMENT=swchoiceDev`, `SESSION_SECRET`, `LOGIN_ID`, `LOGIN_PASSWORD`를 등록합니다. `MONGODB_URI` 값은 `mongodb+srv://`로 시작해야 하며 따옴표나 `MONGODB_URI=`를 붙이지 않습니다. 환경 변수를 바꾼 뒤에는 다시 배포해야 반영됩니다.

Vercel Hobby는 개인·비상업적 용도를 전제로 합니다. 실제 사업이나 회사 업무에는 플랜 약관을 확인하고 적합한 유료 플랜을 선택하세요. Vercel·MongoDB Atlas 무료 플랜 이용 조건은 영구 보장이 아닙니다. 서비스 쪽 정책이 바뀔 수 있으니 배포 전에 각 플랜 약관을 다시 확인하세요.

## 검증

```bash
npm run lint
npm run test
npm run build
```

## v0.33 변경 사항

- 등록 제품 매출은 선택한 색상의 재고에서 판매 수량만큼 차감됩니다. 수정 시 차액을 반영하고 취소 시 복구하며, 재고를 초과하는 매출은 저장하지 않습니다. 매출 입력 화면에도 동작을 안내합니다.

- 매입·매출 저장 시 누락되던 `inputType`을 저장하도록 수정했습니다. 등록 제품 매입 수량이 선택한 색상의 재고에 반영됩니다.
- 기존 거래 중 유형이 누락됐지만 제품과 색상 ID가 연결된 정상 거래도 재고 집계에 포함합니다. 취소된 거래와 직접 입력 거래는 제외합니다. 원본 거래를 일괄 변경할 필요는 없습니다.
- 제품 목록·재고 목록·거래 입력 화면·대시보드의 집계와 거래 유형 표시를 함께 수정했습니다. 거래 저장·취소 후 제품 목록도 갱신합니다.
- 실제 MongoDB에서 매입 생성/수정/취소, 매출 차감/취소, 기존 거래 호환, 직접 입력 제외를 검사하는 회귀 테스트를 추가했습니다. PowerShell에서 `$env:SWCHOICE_STOCK_CHECK='1'` 설정 후 `node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/purchase-stock.integration.test.ts`로 실행합니다. 테스트는 `swchoiceDev` 트랜잭션 내부에서만 데이터를 만들고 전부 롤백합니다.

## v0.32 변경 사항

- 제품·재고·매입·매출의 페이지 번호를 제거하고 20개씩 추가하는 무한 스크롤로 변경했습니다. 로딩, 끝 표시, 재시도와 키보드로 누를 수 있는 더 보기 버튼을 제공합니다.
- 검색·정렬·목록 범위 제한을 MongoDB에서 처리합니다. 전체 문서를 내려받지 않고 다음 항목 유무를 확인하는 1개를 포함해 최대 21개만 조회합니다.
- 색상마다 반복하던 재고 DB 조회를 일괄 집계로 변경하고 모든 실행 환경에서 MongoDB 연결 풀을 재사용합니다.
- 추가 조회도 로그인 세션을 확인하며 검색 변경이나 저장·취소 후에는 목록을 새로 시작합니다. 별도의 React Query 의존성은 추가하지 않았습니다.
- `npm run db:indexes`로 개발 DB의 이름 정렬·거래일·재고 집계 인덱스를 생성합니다. 운영 배포 시에는 `npm run db:indexes:production`을 실행합니다.
- 자동 테스트는 `npm test`로 실행합니다. 실제 개발 DB 읽기 전용 검증은 PowerShell에서 `$env:SWCHOICE_DB_CHECK='1'` 설정 후 `node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/feed-db.integration.test.ts`로 실행합니다.

목록은 정렬값과 ID를 함께 정렬한 offset 기반입니다. 다른 사용자가 목록 중간에 항목을 추가·변경한 경우 새로고침하면 최신 순서로 다시 조회합니다. 재고순 정렬과 부족/품절 필터는 대상 재고를 집계하므로 데이터 규모가 커지면 별도 성능 조정이 필요할 수 있습니다.

## v0.31 변경 사항

- `swchoice_price.xlsx`의 제품 123개를 개발 DB `swchoiceDev`로 가져오는 스크립트를 추가했습니다.
- 사용자 확인에 따라 AB-인디40/AB-뮤즈40 출하가를 2,430원/2,740원으로 수정하고, 내 원가는 15% 할인 후 원 단위 반올림합니다. 나머지 금액도 원 단위 반올림합니다.
- 브랜드는 `미지정`, 규격은 빈 값, 색상은 `기본`, 초기 재고는 0입니다. 실제 색상과 재고는 제품 수정 화면에서 입력합니다.
- 원본 금액·행 번호·파일 해시를 기록하고 동일 입력의 중복 등록을 방지합니다. 실행 방법은 `scripts/PRICE_IMPORT.md`를 참고하세요.

## v0.30 변경 사항

- 동일한 MongoDB Atlas 클러스터 안에서 개발 DB `swchoiceDev`와 운영 DB `swchoice`를 자동 분리했습니다.
- 개발·운영 인덱스 생성 명령을 분리하고 환경별 DB 선택 테스트를 추가했습니다.
- `.env.example`을 안전한 자리표시자로 정리하고 Git에 포함될 수 있도록 예외 처리했습니다.

## v0.24 변경 사항

- 60대 이상 사용자도 편하게 읽을 수 있도록 주요 본문과 입력값을 18px로 확대했습니다.
- 라벨, 표 머리글, 상태 배지와 보조 문구도 최소 16px로 확대했습니다.
- 버튼과 입력 필드의 높이 및 클릭 영역을 키우고 모바일 화면은 최소 16px를 유지하도록 조정했습니다.

## v0.23 변경 사항

- 매출의 앞면 인쇄·뒷면 인쇄·메모 textarea에 전용 스타일을 직접 적용했습니다.
- 메인 파란색 계열의 배경, 강조 테두리, placeholder와 포커스 효과를 추가하고 세 영역을 동일한 폭으로 정렬했습니다.

## v0.22 변경 사항

- 매입·매출 목록의 기본 조회 기간을 한국 시간 기준 이번 달 1일부터 오늘까지로 설정했습니다.
- 고객명·거래처명 검색을 추가하고 검색 버튼, 달력, 표 정렬을 정돈했습니다.
- 직접 입력 매출의 앞면 인쇄·뒷면 인쇄·메모를 일관된 textarea 레이아웃으로 변경했습니다.
- 제품 코드와 SKU 입력을 제거하고 체크박스·비활성화 버튼·재고 상태 배지를 개선했습니다.

## 제한사항

- 목록은 정렬값과 ID를 함께 정렬한 offset 방식입니다. 다른 사용자가 목록 중간에 항목을 추가·변경하면 이어 불러온 항목의 순서가 달라지거나 같은 항목이 다시 보일 수 있습니다. 새로고침하면 최신 순서로 다시 조회합니다.
- 재고순 정렬과 부족·품절 필터는 전체 재고를 집계한 뒤 범위를 자르므로 데이터 규모가 커지면 별도 성능 조정이 필요할 수 있습니다.
- 공유 계정 하나로 로그인합니다. 로그인 정보를 바꾼 뒤 애플리케이션을 다시 시작하거나 재배포해야 새 값이 적용됩니다.

## v0.33 제외 범위와 가정

회원가입, 다중 권한, 비밀번호 찾기, 반품·환불, 결제, 세금, 주문서, 바코드, 엑셀 UI, 이미지/파일, 실시간 알림, 감사 로그, 다중 창고, 오프라인 모드, 사이즈 옵션은 제외합니다. 목록은 DB에서 필터·정렬 후 20개씩 무한 스크롤로 조회합니다. 취소된 거래 재활성화와 거래 하드 삭제는 제공하지 않습니다.
