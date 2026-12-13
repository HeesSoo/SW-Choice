# SW Choice 디자인 규칙 (v2)

작성: 2026-12-12 · designer / Claude (Codex 초안 검토·보완) · 브랜치 `design/system`

Figma 파일: [SW Choice · 편안한 재고 관리](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T)

기준: [화면 목록](screens.md), [통합 요구사항](requirements.md). Codex 초안(토큰·화면 구성·업무 규칙 반영)을 버리지 않고 검토해 고친 뒤 이어서 만들었다. 실제 앱 소스와 데이터는 바꾸지 않는다. `design/` 아래 HTML은 외부 리소스 없이 열리는 독립 디자인 명세이고, 인증·저장·검색·재고 계산을 하지 않는다. 샘플 금액과 수량은 설명용이다.

## Figma 파일 구성

Starter 요금제는 파일당 페이지가 3개까지라 아래처럼 3페이지로 정리했다.

| 페이지 | 내용 | 기준 여부 |
| --- | --- | --- |
| [00 · 디자인 토큰 · 컴포넌트](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-97) | 변수 31개, 텍스트 스타일 9개, 컴포넌트 세트 6개와 보조 컴포넌트, 대비표, 반응형 규칙 | **구현 기준** |
| [01 · PC 1440 · 기준 화면 (v2) + Codex 보관](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=9-82) | S-01~S-10 PC 63개 상태 (화면별 한 줄). 아래 [#67 섹션](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=348-4345)에 S-11·S-12 13개 상태. 오른쪽 섹션에 Codex PC 초안 52개 보관 | **구현 기준** (보관 섹션은 참고용) |
| [02 · 모바일 보조 (Codex 초안)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=0-1) | Codex 모바일 52개 상태, Foundations, 입력 도구 시트 | 참고용 (모바일 기준은 HTML) |

[보관 섹션 · Codex PC 초안](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-115)의 프레임 이름은 `[Codex 보관] `으로 시작한다. 구현할 때는 01 페이지 왼쪽의 v2 프레임만 본다.

## 디자인 방향

- 사용자는 60대 이상 운영자 2명이다. **PC 1440px이 주 사용 환경**이고, 모바일은 가끔 확인하는 보조 환경이다. HTML은 모바일 먼저(mobile-first) CSS로 만들고, 넓어질수록 PC 배치로 바뀐다.
- 본문 18px, 라벨 16px, 입력·버튼 높이 52px. 글자 크기를 줄여서 공간을 만들지 않는다.
- 순서는 제목 → 설명 → 입력·목록 → 행동이다. 저장·취소 같은 행동 버튼은 폼 아래 작업 영역에 모은다.
- 차분한 파란색은 주요 행동·선택·포커스에, 따뜻한 회색은 배경에 쓴다. 상태는 색만으로 구분하지 않고 항상 글자 배지(정상·부족·품절·취소·비활성 등)를 함께 쓴다.
- HTML 상단의 어두운 검토 막대(상태 이동·화면 이동)는 검토용이다. 실제 앱에는 상태 하나만 그린다.

### 반응형

| 폭 | 메뉴 | 목록 | 폼 |
| --- | --- | --- | --- |
| 760px 미만 (모바일) | 위쪽 브랜드 줄(로그아웃 옆 "거래처" 버튼) + 아래쪽 고정 메뉴 5칸 | 펼침 카드 1열 | 1열 |
| 760~1099px (중간) | 위쪽 가로 메뉴 6개 | 카드 2열 | 2열 |
| 1100px 이상 (PC) | 왼쪽 240px 사이드바 (화면 높이 끝까지) | 표 | 2열 + 오른쪽 400px 요약 영역 (매입·매출) |

PC 기준 폭은 1440px, 본문 바깥 여백 40px이다. S-01·S-02에는 운영 메뉴를 보여 주지 않는다. 등록·수정 화면에서도 상위 메뉴(제품·매입·매출·거래처)를 선택 상태로 표시한다. 모바일(760px 미만) 아래 고정 메뉴는 5칸 그대로 두고, 거래처는 위쪽 브랜드 줄의 로그아웃 옆 "거래처" 버튼(Ghost, M 44px)으로 들어간다(#67).

## 토큰

[HTML 토큰 시트](../design/tokens.html) · [Figma 토큰 프레임](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-99)

Figma 변수는 `SW Choice / Foundations` 컬렉션, Light 모드 1개다. Codex가 만든 19개를 그대로 두고 12개를 더했다. 아래 표에서 ★가 새로 더한 토큰이다.

### 색

| CSS 토큰 | 값 | 용도 |
| --- | --- | --- |
| --bg | #F4F5F2 | 페이지 배경 |
| --surface | #FFFFFF | 카드·입력·반전 글자 |
| --surfaceAlt ★ | #F8F9F6 | 표 머리글·보조 면 |
| --ink | #24344A | 본문 글자 |
| --muted | #58677A | 설명·자리표시자 |
| --primary | #285DA8 | 주요 행동·선택·포커스 |
| --primaryStrong ★ | #1F4C8C | 버튼 눌림·마우스 올림 |
| --soft | #EAF1FB | 선택 배경·안내·textarea |
| --line | #8291A5 | 입력 경계 (흰 바탕 3.21:1) |
| --divider ★ | #E2E6EA | 표 행·카드 구분선 (장식용, 입력 경계로 쓰지 않음) |
| --success | #25634D | 정상·활성 글자 |
| --successBg | #EAF4EE | 정상 배경 |
| --warning | #825613 | 부족 글자 |
| --warningBg | #FFF2D9 | 부족 배경 |
| --danger | #AA4B50 | 품절·오류·비활성화/취소 버튼 |
| --dangerBg | #FBECEE | 오류 배경 |
| --disabledBg ★ | #E3E7EB | 비활성 컨트롤·직접 입력 배지 |

### 글자

글꼴: Noto Sans KR → Malgun Gothic → Apple SD Gothic Neo → sans-serif. HTML은 외부 폰트를 내려받지 않으므로 설치된 글꼴에 따라 줄바꿈이 조금 다를 수 있다.

| Figma 텍스트 스타일 (`SW Choice/…`) | 크기 / 굵기 / 줄 높이 | 용도 |
| --- | --- | --- |
| Title | 30 / Bold / 130% | 화면 제목 |
| Heading | 20 / Bold / 160% | 카드·섹션 제목 |
| Metric | 32 / Bold / 130% | 요약 숫자 (재고 수, 금액) |
| Display ★ | 40 / Bold / 130% | 문서·시트 제목 (앱 화면에는 쓰지 않음) |
| Body | 18 / Regular / 160% | 본문·입력값 |
| Body Strong ★ | 18 / Bold / 160% | 강조 본문 |
| Button | 18 / Bold / 160% | 버튼 |
| Label | 16 / Regular / 160% | 보조 설명·표 본문 |
| Label Strong ★ | 16 / Bold / 150% | 라벨·배지·표 머리글 |

줄 높이는 Figma 텍스트 스타일(노드 [20:99](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-99))의 px 값을 비율로 옮긴 것이다: Title 39px, Heading 32px, Metric 42px, Body·Body Strong·Button 29px, Label 26px. 코드에서는 Tailwind `@theme`의 `--text-<이름>`(유틸리티 `text-title` … `text-label-strong`)과 `--text-<이름>--line-height`로 쓴다(스펙 #22). 16px 미만 글자는 쓰지 않는다.

### 크기·간격

| 토큰 | 값 | 용도 |
| --- | --- | --- |
| --control | 52px | 입력·기본 버튼 높이 |
| --controlSm ★ | 44px | 표 안 작은 버튼(수정·취소). 터치 최소 44px 유지 |
| --radius | 16px | 카드 |
| --radiusSm ★ | 12px | 입력·버튼 |
| --space | 16px | 기본 간격 |
| --gapSm / --gapMd / --gapLg / --gapXl ★ | 8 / 12 / 24 / 32px | 보조 간격 |
| --pagePad ★ | 40px | PC 본문 바깥 여백 |
| --sidebar ★ | 240px | PC 왼쪽 메뉴 폭 |

### 대비 (WCAG 2.1 계산값)

| 조합 | 대비 | 조합 | 대비 |
| --- | --- | --- | --- |
| ink / bg | 11.52 | surface / primaryStrong | 8.50 |
| ink / surface | 12.61 | primary / soft | 5.73 |
| muted / bg | 5.28 | surface / danger | 5.48 |
| muted / surface | 5.78 | danger / dangerBg | 4.79 |
| muted / surfaceAlt | 5.47 | warning / warningBg | 5.76 |
| muted / soft | 5.08 | success / successBg | 6.29 |
| surface / primary | 6.52 | ink / disabledBg | 10.15 |
| line / surface (입력 경계) | 3.21 | muted / disabledBg | 4.65 |

글자 조합은 모두 4.5:1 이상, 입력 경계는 3:1 이상이다. 색상 계산 결과일 뿐 앱 전체의 접근성 인증은 아니다. 포커스는 파란 3px 윤곽선과 2px 간격으로 표시한다.

## 컴포넌트

[Figma 컴포넌트 프레임](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-98). v2 화면 63개는 아래 컴포넌트의 인스턴스로 그렸다.

| 컴포넌트 | Figma | 속성 | 규칙 |
| --- | --- | --- | --- |
| Button | [20:179](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-179) | Type: Primary / Secondary / Danger / Ghost · State: Default / Disabled · Size: L(52) / M(44) · Label · Icon(표시 여부) | **비활성(Disabled)은 회색**(disabledBg + muted 글자). 빨간 Danger는 비활성화·거래 취소 버튼에만 쓴다. 검색 버튼은 글자에 맞는 폭. 저장 중에는 Disabled + 스피너로 중복 제출을 막는다. |
| Field | [20:333](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-333) | Kind: Text / Select / Date / Textarea · State: Default / Filled / Error / Disabled · Label · Value · Message | 라벨은 항상 위에 보인다. 필수는 `*`. Select는 아래 화살표 아이콘, Date는 달력 아이콘. 필드 오류는 바로 아래 빨간 글자 + `aria-invalid`·`aria-describedby`. 도움말은 필드 아래 회색 글자. |
| Badge | [20:379](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-379) | Tone: Success / Warning / Danger / Neutral / Info · Label | 정상=Success, 부족=Warning, 품절=Danger, 취소됨·비활성·직접 입력=Neutral, 등록 제품=Info. 표에서는 가운데 정렬. |
| Alert | [20:396](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-396) | Tone: Info / Success / Warning / Error · Title · Body | 서버 오류·저장 완료·재고 반영 안내. 필드 오류와 섞지 않는다. 완료는 `role=status`, 오류는 `role=alert`. |
| NavItem | [20:406](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-406) | State · Label | 선택 항목은 soft 배경 + 파란 굵은 글자 + 파란 막대. `aria-current=page`. |
| Checkbox | [20:416](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-416) | Checked · Label | 파란색. 상자와 글자 모두 누를 수 있다. |
| Combobox / Open | [20:422](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-422) | — | 제품 검색·선택. `role=combobox/listbox/option`, 방향키·Enter·Escape. 제품을 고르기 전 색상은 Disabled, 고른 뒤에는 활성 색상만 보인다. |
| Calendar / Open | [20:452](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-452) | — | 월 이동 + 날짜 선택. 날짜 기준은 Asia/Seoul. |
| Sidebar | [20:578](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-578) | — | 브랜드, 메뉴 6개(대시보드·재고·제품·매입·매출·거래처, #67에서 거래처 추가 `348:4233`), 아래쪽 계정 + 로그아웃. 화면 높이 끝까지 채운다. |

Figma에서 필드 아래 도움말은 Field의 Message 속성 대신 `FieldWithHelp` 묶음(Field 인스턴스 + 회색 Label 글자)으로 그렸다. 구현에서는 Field 하나에 도움말을 넣으면 된다.

### 공통 동작

- **목록:** 20개 단위 무한 스크롤 + 키보드로 누를 수 있는 "더 보기". 첫 로딩(표 모양 스켈레톤)·추가 로딩·빈 목록·마지막·첫 조회 오류·추가 조회 오류를 구분한다. 추가 조회 오류에서는 이미 받은 목록을 그대로 두고 아래에 다시 시도 버튼을 보인다. 검색·정렬·필터를 바꾸거나 저장·취소한 뒤에는 처음부터 다시 조회한다.
- **표:** 머리글은 가운데, 숫자 칸은 왼쪽, 글자 칸은 오른쪽 정렬. 금액은 천 단위 쉼표 + "원". 긴 값은 줄바꿈한다. 재고 표의 상태 칸에는 배지를 쓴다.
- **확인 창:** 비활성화·거래 취소는 실제 모달(`role=dialog`, 제목·설명·돌아가기/확인 버튼)로 한 번 더 묻는다. 거래는 삭제하지 않고 취소만 하며, 취소를 되돌리는 UI는 없다.
- **완료 알림:** 저장·취소에 성공하면 목록으로 돌아와 위쪽에 Success Alert를 보인다.

## Codex 초안 검토 결과

Codex 초안의 토큰 13색, 화면 구성, 업무 규칙 반영은 그대로 이어 쓰고, 아래 문제를 고쳤다.

| # | Codex 초안의 문제 | v2에서 고친 것 |
| --- | --- | --- |
| 1 | 비활성 버튼이 빨간색이라 "위험한 행동"과 구분되지 않음 | 비활성은 회색(disabledBg), 빨강은 비활성화·취소 행동에만 |
| 2 | "버튼 컴포넌트 5개"라고 적었지만 파일에 실제 로컬 컴포넌트가 없음 | Button·Field·Badge·Alert·NavItem·Checkbox 컴포넌트 세트(변형·속성 포함)를 만들고 PC 화면 전부를 인스턴스로 다시 그림 |
| 3 | PC 사이드바 배경이 900px 높이에서 끊김 | 화면 높이 끝까지 채움 |
| 4 | 선택 상자·날짜에 아이콘 대신 "선택", "달력" 글자 | 아래 화살표·달력 아이콘 |
| 5 | 금액에 천 단위 쉼표 없음 | 모든 금액 `3,000원` 형식 |
| 6 | 로그아웃 버튼 없음 | 사이드바 아래(PC)·위쪽 줄(모바일)에 로그아웃 |
| 7 | 최근 거래 카드에 성공 초록색을 써서 상태로 오해됨 | 기본 흰 카드, 상태는 배지로만 |
| 8 | 상태 화면이 모든 화면에서 같은 회색 상자 | 화면별 표·카드 모양 스켈레톤, 실제 모달, 화면 맥락에 맞는 빈 화면·오류 문구 |
| 9 | 재고 상태 칸에 배지 없음 | 정상·부족·품절 배지 |
| 10 | 검색 버튼이 거의 전체 폭 | 글자에 맞는 폭, 필터 줄 끝에 배치 |
| 11 | 제품 등록에서 새로 추가한 색상 행의 삭제 버튼 없음 | 새 행에만 "행 삭제", 기존 색상은 "비활성화"만 |
| 12 | 매입 취소 거부(재고가 음수가 되는 경우), 매출 재고 초과 상태 없음 | S-07 "취소 거부", S-10 "오류 (재고 초과)" 상태 추가 |
| 13 | 확인·완료가 한 프레임에 섞임 | 확인(모달)·완료(취소)·완료(저장 후 돌아옴)로 나눔 |
| 14 | 표 빈 칸이 늘어나 행 높이가 들쭉날쭉 | 행 높이 통일 |

## 화면

각 HTML 파일 위쪽 검토 막대에서 상태로 바로 이동할 수 있고, 상태마다 해당 Figma 프레임 링크가 있다. 상태별 Figma 링크 전체는 [개발 인계](../design/handoff/system.md)에 있다.

| 화면 ID | 이름 · 경로 | HTML | Figma (PC 기본) | 상태 | 요구사항 |
| --- | --- | --- | --- | --- | --- |
| S-01 | 로그인 · /login | [S-01](../design/screens/S-01.html) | [21:116](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-116) | 기본, 빈 화면(입력 누락), 로딩, 오류 | REQ-02 |
| S-02 | 루트 이동 · / | [S-02](../design/screens/S-02.html) | [21:258](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-258) | 기본(세션 있음), 빈 화면(세션 없음), 로딩, 오류 | REQ-02 |
| S-03 | 대시보드 · /dashboard | [S-03](../design/screens/S-03.html) | [22:177](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-177) | 기본, 빈 화면, 로딩, 오류 | REQ-08, REQ-07 |
| S-04 | 재고 · /inventory | [S-04](../design/screens/S-04.html) | [23:303](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-303) | 기본, 빈 화면, 로딩, 오류, 마지막(부족만 보기), 추가 조회 오류 | REQ-06, REQ-09, REQ-11 |
| S-05 | 제품 목록 · /products | [S-05](../design/screens/S-05.html) | [24:640](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-640) | 기본, 빈 화면, 로딩, 오류, 마지막, 추가 조회 오류, 확인(비활성화), 완료(비활성화), 완료(저장 후 돌아옴) | REQ-04, REQ-09, REQ-12 |
| S-06 | 제품 등록·수정 · /products/new, /products/[id]/edit | [S-06](../design/screens/S-06.html) | [24:2348](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2348) | 기본(입력 중), 빈 화면(새 등록), 로딩(저장 중), 오류, 수정 | REQ-04, REQ-10 |
| S-07 | 매입 목록 · /purchases | [S-07](../design/screens/S-07.html) | [25:1674](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-1674) | 기본, 빈 화면, 로딩, 오류, 마지막, 추가 조회 오류, 확인(취소), 취소 거부, 완료(취소), 완료(저장 후 돌아옴) | REQ-05, REQ-07, REQ-09 |
| S-08 | 매입 등록·수정 · /purchases/new, /purchases/[id]/edit | [S-08](../design/screens/S-08.html) | [26:3319](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3319) | 기본, 빈 화면(제품 선택 전), 로딩(저장 중), 오류, 수정, 직접 입력 | REQ-05, REQ-06, REQ-10 |
| S-09 | 매출 목록 · /sales | [S-09](../design/screens/S-09.html) | [25:4138](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4138) | 기본, 빈 화면, 로딩, 오류, 마지막, 추가 조회 오류, 확인(취소), 완료(취소), 완료(저장 후 돌아옴) | REQ-05, REQ-07, REQ-09 |
| S-10 | 매출 등록·수정 · /sales/new, /sales/[id]/edit | [S-10](../design/screens/S-10.html) | [26:4061](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4061) | 기본, 빈 화면(제품 선택 전), 로딩(저장 중), 오류(재고 초과), 수정, 직접 입력 | REQ-05, REQ-06, REQ-10 |
| S-11 | 거래처 목록 · /partners | [S-11](../design/screens/S-11.html) | [348:4346](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=348-4346) | 기본, 빈 목록, 검색 결과 없음, 로딩, 오류, 확인(삭제), 완료(삭제), 완료(저장 후 돌아옴) | REQ-17, REQ-09 |
| S-12 | 거래처 등록·수정 · /partners/new, /partners/[id]/edit | [S-12](../design/screens/S-12.html) | [349:4823](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=349-4823) | 등록 기본, 오류(중복 이름·이메일 형식), 오류(이름 없음), 로딩(저장 중), 수정 | REQ-17, REQ-10 |

#67(거래처·기간 합계)에서 바뀐 화면: S-07·S-09 검색 카드와 목록 사이에 "조회 기간 합계" 카드, S-09·S-10의 "고객" → "거래처", S-10 거래처 칸이 거래처 고르기 + 직접 입력(Combobox), 직접 입력 매출의 색상 칸은 선택(* 없음). S-07·S-09·S-10의 #67 변경은 Figma 호출 한도 때문에 아직 Figma 프레임에 그리지 못했고, 기준은 [#67 인계](../design/handoff/67.md)의 글 명세와 HTML이다.

### 업무 규칙을 화면에 반영한 부분

- S-02는 콘텐츠 화면이 아니라 세션 확인 중 잠깐 보이는 전환 화면이다. 세션 있음 → /dashboard, 없음 → /login.
- S-03은 활성 제품·색상 수, 전체 재고, 부족·품절 수, 서울 기준 이번 달 매입·매출 금액, 정상 매입·매출 최근 5건을 보여 준다. 부족·품절 카드는 `/inventory?stock=low&active=true`, `/inventory?stock=out&active=true`로 이동한다.
- S-04는 제품별로 묶고 색상마다 재고를 보여 준다. 0개=품절, 부족 기준 이하=부족, 나머지=정상.
- S-05는 이름·브랜드·규격·색상 수·재고·본사 원가·내 원가·판매가·상태를 보여 준다.
- S-06은 제품 정보와 색상 행을 함께 저장한다. 초기 재고·부족 기준은 0 이상 정수. 색상명은 공백·대소문자를 맞춘 뒤 중복이면 거부한다. 기존 색상은 비활성화만, 새 행만 삭제할 수 있다.
- S-08·S-10은 제품 → 활성 색상 → 수량 → 단가 순서다. 매입은 내 원가, 매출은 판매가를 처음 값으로 채우고 바꿀 수 있다. 직접 입력에는 이름·규격·브랜드·색상을 받고 재고에 반영되지 않는다고 알린다. 합계는 저장할 때 다시 계산한다고 안내한다.
- S-10은 선택한 색상의 재고보다 많이 팔면 거부한다. 수정할 때는 자기 거래를 뺀 판매 가능 재고를 보여 준다. 앞면·뒷면 인쇄 내용과 메모 칸은 폭이 같다.
- S-07은 취소하면 재고가 음수가 되는 매입을 이유와 함께 거부한다.
- 목록에는 정상·취소, 활성·비활성, 등록 제품·직접 입력을 글자 배지로 표시한다. 회원가입·비밀번호 찾기·SKU·엑셀·새 경로는 추가하지 않았다.

## 검증과 한계

- **Figma:** v2 PC 63개 프레임은 편집 가능한 자동 레이아웃 + 컴포넌트 인스턴스다(이미지로 평면화하지 않음). 63개 프레임 전체에서 글자 넘침 0건을 확인했다.
- **HTML:** S-01~S-12 + 토큰 시트 13개 파일(S-11·S-12는 #67에서 추가). 중복 id 0, 연결 안 된 `label for` 0, 연결 안 된 `aria-describedby`·`aria-controls` 0, 깨진 내부 링크 0, 외부 리소스 0(Figma 링크 제외).
- **브라우저 렌더링:** 로컬 Chrome 헤드리스로 PC 1480px(S-03, S-07, S-08, S-10)와 모바일 375px(S-01, S-04, S-07, S-10) 화면을 찍어 확인했다. 375px 가로 넘침과 세그먼트 버튼 글자 끊김을 고쳤다. 키보드 조작·스크린리더 동작은 **미검증**이다.
- **모바일 Figma:** 02 페이지의 모바일 프레임은 Codex 초안 그대로이며 v2 컴포넌트로 다시 그리지 않았다. 모바일 구현 기준은 HTML(375px 반응형)이다.
- **앱 검사:** `npm run lint` / `npm test` / `npm run build` 결과는 [개발 인계](../design/handoff/system.md)의 "확인 결과"에 적었다. 이번 작업은 디자인 파일만 바꿨다.
- 설치된 글꼴에 따라 세부 줄바꿈이 다를 수 있으므로 구현 단계에서 실제 화면으로 확인한다.

[개발 인계](../design/handoff/system.md)
