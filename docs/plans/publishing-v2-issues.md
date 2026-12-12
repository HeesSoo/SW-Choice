# Figma v2 퍼블리싱 — GitHub 이슈 초안

작성: 2026-12-12 · 팀장. [퍼블리싱 재작업 계획](publishing-v2.md)의 "이슈 나누기"(8개)를 **공통 컴포넌트 먼저** 순서로 다시 나눈 것이다(공통 1개 → 5개로 세분, 화면 7개는 그대로). GitHub 커넥터에 이슈 쓰기 권한이 없어(403 `Resource not accessible by integration`) 아직 이슈로 올리지 못했다. 권한이 생기면 팀장이 이 파일 그대로 올린다.

## 올리는 방법

1. 맨 아래 "0. 추적 이슈"를 먼저 만든다(라벨 `퍼블리싱`).
2. 1~12번을 순서대로 만든다. 라벨 `화면`·`퍼블리싱`·`팀대기`. 추적 이슈의 하위 이슈(sub-issue)로 단다. **`auto` 라벨은 붙이지 않는다.**
3. 본문의 `선행: (1)` 같은 표시는 만든 이슈 번호(`#NN`)로 바꾼다. `순서: N`은 그대로 둔다(클라우드 루틴 `.claude/routines/next-issue.md`가 이 순서로 하나씩 집는다).
4. 추적 이슈 본문의 목록을 실제 번호로 채운다.
5. 기존 이슈 정리(아래 "결정: A안"): #13·#14·#15에서 `auto`·`대기` 라벨을 떼고, 각 이슈에 "옮겨 간 곳: #NN, #NN" 댓글을 단 뒤 중복(duplicate)으로 닫는다. **라벨은 새 이슈를 만들기 전에라도 먼저 뗀다**(Actions 대기열 `pipeline-queue`가 `대기` 이슈를 집을 수 있다).

## 순서 요약

| 순서 | 제목 | 선행 | 흡수하는 기존 이슈 |
| --- | --- | --- | --- |
| 1 | [화면] 공통 ① 디자인 토큰·글꼴·포커스 | — | — |
| 2 | [화면] 공통 ② 기본 컴포넌트 Button·Field·Badge·Alert·Checkbox | 1 | — |
| 3 | [화면] 공통 ③ 앱 레이아웃·메뉴 (Sidebar·NavItem·반응형 메뉴) | 2 | — |
| 4 | [화면] 공통 ④ 목록 상태·표·확인 창(Dialog) | 2 | #15 일부 흡수(표 정렬·확인 창 모양) |
| 5 | [화면] 공통 ⑤ 입력 도구 Combobox·Calendar 모양 | 2 | #15 일부 흡수(콤보박스·달력) |
| 6 | [화면] S-01 로그인 · S-02 루트 이동 | 2 | — |
| 7 | [화면] S-03 대시보드 | 3, 4 | #15 일부 흡수(부족·품절 카드 이동) |
| 8 | [화면] S-04 재고 | 3, 4 | #14 전부 흡수 |
| 9 | [화면] S-05 제품 목록 (비활성화 확인 모달) | 3, 4 | #15 일부 흡수(비활성화 버튼·확인) |
| 10 | [화면] S-06 제품 등록·수정 | 3 | #13 흡수(오류 변환·빈 숫자·오류 구분) |
| 11 | [화면] S-07 매입 목록 · S-09 매출 목록 | 3, 4, 5 | — |
| 12 | [화면] S-08 매입 등록·수정 · S-10 매출 등록·수정 | 3, 5, 10 | #13(화면 확인)·#15 일부 흡수(재고 안내 문구·textarea) |

공통 1~5는 모든 화면이 쓰는 토큰·컴포넌트라 먼저 한다. 2(기본 컴포넌트)가 끝나면 3·4·5는 서로 다른 파일이지만, 팀 규칙(같은 공통 파일 동시 수정 금지, 한 번에 하나)에 따라 순서대로 한다. 6(S-01·S-02)은 메뉴가 없어 3을 기다리지 않는다.

## 결정: A안 — 기존 이슈 #13·#14·#15를 퍼블리싱 이슈에 합친다 (2026-12-12 희수)

`docs/decisions.md` 2026-12-12 줄. #13·#14·#15는 Actions 파이프라인에서 빼고(`auto`·`대기` 라벨 제거), 아래 표대로 항목을 퍼블리싱 이슈로 옮긴 뒤 중복으로 닫는다. 화면 폭은 #14의 800px 대신 `docs/design.md`의 760·1100px(화면 기준 Figma v2 결정)을 따른다. 요구사항 ID·화면 ID와 "정해진 결정"(이슈 #2 결정 12)은 그대로 가져간다.

| 기존 항목 | 옮겨 갈 이슈 |
| --- | --- |
| #13 `[CI]` `fieldErrors` → 필드별 메시지 변환 함수(색상 행 인덱스 포함) — REQ-10 | 10 (S-06에서 만들고 12가 재사용) |
| #13 `[CI]` 빈 숫자 입력을 0이 아닌 빈 값으로 보내 서버 기본 부족 기준 5 적용 — REQ-10, REQ-04 (이슈 #2 결정 12) | 10 |
| #13 `[CI]` 검증 오류와 서버 오류를 다른 상태로 구분 — REQ-10 | 10 (12가 재사용) |
| #13 `[화면]` 필드 옆 오류, 폼 위 서버 오류, 저장 중 중복 클릭 방지, 성공 메시지와 목록 이동, 취소 확인 — REQ-10 | 10, 12 |
| #14 `[CI]` 재고 상태 분류 함수(0 품절, 부족 기준 이하 부족, 그 외 정상)와 상태별 글자 — REQ-11 | 8 |
| #14 `[화면]` PC 제품별 그룹 표·표 정렬, 모바일 카드 펼침(가로 스크롤 없음, 16px 이상), 로딩·빈 목록·마지막·더 보기·오류 재시도 — REQ-11, REQ-12, REQ-09 | 8 |
| #15 `[CI]` 재고 안내 문구가 매입·매출 폼의 등록 제품·직접 입력 모드 모두에서 같은 문장(문구 상수) — REQ-12 | 12 |
| #15 `[화면]` 비활성화 버튼(빨간 배경 + 흰 글씨) + 확인 대화상자, 취소하면 아무것도 안 바뀜 — REQ-12 | 9 (Dialog 모양은 4) |
| #15 `[화면]` 대시보드 부족·품절 카드를 키보드·클릭으로 눌러 같은 조건의 재고 목록으로 이동 — REQ-08 | 7 |
| #15 `[화면]` 글자 16~18px, 검색 버튼 폭, 달력·콤보박스, textarea 같은 폭, 체크박스 메인 컬러, 표 정렬 | 1(글자), 2(버튼·체크박스), 4(표 정렬), 5(달력·콤보박스), 12(textarea), 각 화면 이슈에서 확인 |

---

## 0. 추적 이슈

- 제목: `[화면] Figma v2 퍼블리싱 — 전체 순서 (공통 컴포넌트 먼저)`
- 라벨: `퍼블리싱`

````markdown
## 요청
리메이크한 디자인(Figma v2)을 앱에 퍼블리싱한다. 공통 토큰·컴포넌트·레이아웃을 먼저 만들고, 그 위에 화면을 하나씩 옮긴다. 이 이슈는 순서를 묶는 추적용이고, 작업은 하위 이슈에서 한다.

## 기준
- 디자인: `design/system` 브랜치(커밋 `f76ff4d`)에서 만들어 `develop`에 반영됨. 기준은 `develop`의 파일이다.
- Figma `EjD4GwaOHZuKFSMHEalP9T`: [00 · 토큰·컴포넌트 (20:97)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-97), [01 · PC 1440 v2 (9:82)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=9-82). 오른쪽 `[Codex 보관]` 섹션은 구현 기준 아님
- `docs/design.md`(토큰·컴포넌트 규칙), `design/handoff/system.md`(상태별 Figma 링크), `design/screens/S-01~S-10.html`(모바일·중간 폭), `docs/plans/publishing-v2.md`(계획), `docs/plans/publishing-v2-issues.md`(이 이슈 묶음 초안)

## 범위 원칙 (모든 하위 이슈)
- 모양과 화면 상태 표시만 바꾼다. 라우트·서버 액션·DAL·검증·재고 규칙·데이터 구조는 바꾸지 않는다. 새 화면·기능을 더하지 않는다.
- 공통 파일(`app/globals.css`, `components/ui/`, `components/common/`, `app/(dashboard)/layout.tsx`)을 건드리므로 한 번에 하나씩, 앞 이슈가 `develop`에 merge된 뒤 다음을 시작한다.

## 순서
- [ ] 1 공통 ① 디자인 토큰·글꼴·포커스 — #
- [ ] 2 공통 ② 기본 컴포넌트 — #
- [ ] 3 공통 ③ 앱 레이아웃·메뉴 — #
- [ ] 4 공통 ④ 목록 상태·표·확인 창 — #
- [ ] 5 공통 ⑤ 입력 도구 Combobox·Calendar — #
- [ ] 6 S-01 로그인 · S-02 루트 이동 — #
- [ ] 7 S-03 대시보드 — #
- [ ] 8 S-04 재고 — #
- [ ] 9 S-05 제품 목록 — #
- [ ] 10 S-06 제품 등록·수정 — #
- [ ] 11 S-07 매입 목록 · S-09 매출 목록 — #
- [ ] 12 S-08 매입 등록·수정 · S-10 매출 등록·수정 — #

## 기존 이슈 #13·#14·#15 (결정: 합침)
2026-12-12 희수 결정(A안, `docs/decisions.md`): 기존 `auto` 이슈 #13(폼 필드별 오류 표시)·#14(재고 그룹 표·펼침 카드)·#15(목록·대시보드·폼 접근성)는 Actions 파이프라인에서 빼고, 항목을 아래 하위 이슈로 옮긴 뒤 중복으로 닫는다. 화면 폭은 `docs/design.md`의 760·1100px를 따른다.
- #13 → S-06(오류 변환 함수·빈 숫자·오류 구분), S-08·S-10(화면 확인)
- #14 → S-04(재고 상태 분류 함수 포함 전부)
- #15 → S-05(비활성화 버튼·확인), S-03(부족·품절 카드 이동), S-08·S-10(재고 안내 문구 상수·textarea), 공통 ①②④⑤(글자·버튼·체크박스·표 정렬·달력·콤보박스)
````

---

## 1. 공통 ① 디자인 토큰·글꼴·포커스

- 제목: `[화면] 공통 ① 디자인 토큰·글꼴·포커스 (Figma v2)`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 1
선행: 없음

## 요청
Figma v2 디자인 토큰을 앱 전체의 기준 값으로 옮긴다. 이후 모든 공통 컴포넌트·화면이 이 토큰 이름만 쓴다.

## 범위
- 할 것
  - `docs/design.md` "토큰"의 색 17개(`--bg` … `--disabledBg`), 크기·간격(`--control` 52, `--controlSm` 44, `--radius` 16, `--radiusSm` 12, `--space` 16, gapSm·Md·Lg·Xl 8·12·24·32, `--pagePad` 40, `--sidebar` 240)를 `app/globals.css`의 CSS 변수 + Tailwind 4 `@theme` 한 곳에 정의
  - 글자 스타일 9개(Title 30 … Label Strong 16)를 유틸리티로, 기본 본문 18px / 줄 높이 160%
  - 글꼴 스택 Noto Sans KR → Malgun Gothic → Apple SD Gothic Neo → sans-serif(외부 폰트 내려받기 없음)
  - 포커스: 파란 3px 윤곽선 + 2px 간격(`:focus-visible`)
  - `app/globals.css`에 이미 있는 색·크기 값을 같은 뜻의 토큰으로 바꾼다(화면 배치는 바꾸지 않음)
- 하지 않을 것: 컴포넌트 만들기(공통 ②), 메뉴·레이아웃(공통 ③), 화면별 배치 변경

## 관련
- 요구사항: REQ-12 / 화면: 공통(S-01~S-10)
- Figma: [토큰 프레임 20:99](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-99), 변수 컬렉션 `SW Choice / Foundations`
- `docs/design.md` "토큰"·"대비", `design/tokens.html`
- #15에서 옮겨 온 것: 본문·입력 18px 수준, 라벨·표 머리글·배지 16px 이상(글자 토큰으로 보장)

## 완료 조건
(기획이 채운다. 참고: 토큰 이름·값이 `docs/design.md`와 같음(소스 검사), 화면·컴포넌트 파일에 색 값(hex·rgb) 직접 쓰지 않음, 포커스 규칙 존재, 기존 테스트·lint·build 통과)
````

---

## 2. 공통 ② 기본 컴포넌트

- 제목: `[화면] 공통 ② 기본 컴포넌트 Button·Field·Badge·Alert·Checkbox`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 2
선행: (1)

## 요청
Figma 컴포넌트 세트를 `components/ui/`의 공통 컴포넌트로 만든다. 화면 이슈들은 이 컴포넌트를 가져다 쓴다.

## 범위
- 할 것 (`components/ui/`, 토큰만 사용)
  - Button: Primary / Secondary / Danger / Ghost × Default / Disabled × L(52) / M(44), 아이콘 표시. **Disabled는 회색**(disabledBg + muted), Danger는 비활성화·거래 취소에만. 저장 중 Disabled + 스피너(중복 제출 방지)
  - Field: Text / Select / Date / Textarea × Default / Filled / Error / Disabled. 라벨은 항상 위, 필수 `*`, Select 아래 화살표·Date 달력 아이콘, 도움말(회색)·오류(빨간 글자, `aria-invalid`·`aria-describedby`)
  - Badge: Success(정상) / Warning(부족) / Danger(품절) / Neutral(취소됨·비활성·직접 입력) / Info(등록 제품)
  - Alert: Info / Success / Warning / Error, 제목·본문. 완료 `role=status`, 오류 `role=alert`
  - Checkbox: 파란색, 상자와 글자 모두 누를 수 있음
  - 기존 `components/common/SubmitButton.tsx`·`components/Spinner.tsx`는 새 Button을 쓰도록 바꾸되 동작(useFormStatus 등)은 그대로
- 하지 않을 것: 화면에 적용(각 화면 이슈), NavItem·Sidebar(공통 ③), Dialog·목록 상태(공통 ④), Combobox·Calendar(공통 ⑤), 레거시 `components/*.tsx`(결정 로그 "유지")

## 관련
- 요구사항: REQ-12, REQ-10(필드 오류 표시 모양) / 화면: 공통
- Figma: [Button 20:179](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-179) · [Field 20:333](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-333) · [Badge 20:379](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-379) · [Alert 20:396](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-396) · [Checkbox 20:416](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-416)
- `docs/design.md` "컴포넌트", `design/tokens.html`
- #15에서 옮겨 온 것: 검색 버튼은 글자에 맞는 폭, 체크박스 메인 컬러(파란색)

## 완료 조건
(기획이 채운다. 참고: 컴포넌트별 변형·상태가 Figma 속성과 같음, 접근성 속성, Disabled 회색, 토큰만 사용)
````

---

## 3. 공통 ③ 앱 레이아웃·메뉴

- 제목: `[화면] 공통 ③ 앱 레이아웃·메뉴 (Sidebar·NavItem·반응형 메뉴)`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 3
선행: (2)

## 요청
로그인 뒤 모든 화면이 쓰는 틀(메뉴·본문 여백)을 Figma v2로 바꾼다.

## 범위
- 할 것 (`app/(dashboard)/layout.tsx`, `components/common/Nav.tsx`, `components/ui/`)
  - NavItem: 선택 항목 soft 배경 + 파란 굵은 글자 + 파란 막대, `aria-current=page`. 등록·수정 화면에서도 상위 메뉴(제품·매입·매출) 선택
  - 1100px 이상: 왼쪽 240px 사이드바(화면 높이 끝까지) — 브랜드, 메뉴 5개, 아래쪽 계정 + 로그아웃. 본문 바깥 여백 40px
  - 760~1099px: 위쪽 가로 메뉴
  - 760px 미만: 위쪽 브랜드 줄(로그아웃 포함) + 아래쪽 고정 메뉴 5칸
  - 로그아웃은 기존 서버 액션(`app/actions/auth.ts`) 그대로 연결
  - `app/(dashboard)/loading.tsx`·`error.tsx`의 모양을 토큰·컴포넌트로
- 하지 않을 것: 각 화면 본문, S-01·S-02(메뉴 없음), 메뉴 항목·경로 변경

## 관련
- 요구사항: REQ-12, REQ-02(로그아웃) / 화면: S-03~S-10 공통 틀
- Figma: [NavItem 20:406](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-406) · [Sidebar 20:578](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-578), 배치 예 [S-03 기본 22:177](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-177)
- `docs/design.md` "반응형", `design/screens/S-03.html`(폭을 줄여 중간·모바일 메뉴 확인)

## 완료 조건
(기획이 채운다. 참고: 세 폭의 메뉴 배치, `aria-current`, 로그아웃 위치, 기존 라우트 그대로)
````

---

## 4. 공통 ④ 목록 상태·표·확인 창

- 제목: `[화면] 공통 ④ 목록 상태·표·확인 창(Dialog)`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 4
선행: (2)

## 요청
네 목록 화면(S-04·S-05·S-07·S-09)과 대시보드가 같이 쓰는 목록 모양·상태와 확인 창을 공통으로 만든다.

## 범위
- 할 것
  - 표: 머리글 가운데, 숫자 칸 왼쪽, 글자 칸 오른쪽, 금액 천 단위 쉼표 + "원", 긴 값 줄바꿈, 행 높이 통일, 상태 칸 Badge
  - 카드: 760px 미만 1열(펼침), 760~1099px 2열
  - 목록 상태: 첫 로딩(표·카드 모양 스켈레톤), 추가 로딩, 빈 목록, 마지막, 첫 조회 오류, 추가 조회 오류(이미 받은 목록 유지 + 아래 다시 시도), 키보드로 누를 수 있는 "더 보기"
  - `components/common/InfiniteFeed.tsx`·`FeedRows.tsx`·`EmptyState.tsx`는 동작(20개 단위, 재조회 규칙)을 그대로 두고 모양만 바꾼다
  - Dialog(확인 창): `role=dialog`, 제목·설명·돌아가기/확인 버튼, 열 때 포커스 이동·닫을 때 복원, Escape로 닫기. `components/common/ConfirmSubmit.tsx`가 이 Dialog를 쓰게 한다
  - 완료 알림: 목록 위 Success Alert 자리
- 하지 않을 것: 화면별 칸 구성(각 화면 이슈), 조회·필터 로직, 취소·비활성화 서버 동작

## 관련
- 요구사항: REQ-09, REQ-12 / 화면: S-03, S-04, S-05, S-07, S-09
- Figma 예(S-05): [로딩 24:942](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-942) · [빈 화면 24:860](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-860) · [마지막 24:1234](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1234) · [추가 조회 오류 24:1453](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1453) · [확인 24:1675](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1675) · [완료 24:1904](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1904)
- `docs/design.md` "공통 동작"
- #15에서 옮겨 온 것: 표 정렬(머리글 가운데·숫자 왼쪽·글자 오른쪽), 확인 대화상자 모양(비활성화 버튼 적용은 S-05 이슈)

## 완료 조건
(기획이 채운다. 참고: 상태 6가지 구분, Dialog 접근성·포커스, 기존 무한 스크롤 테스트 통과)
````

---

## 5. 공통 ⑤ 입력 도구 Combobox·Calendar

- 제목: `[화면] 공통 ⑤ 입력 도구 Combobox·Calendar 모양`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 5
선행: (2)

## 요청
매입·매출 폼과 목록 기간 필터가 쓰는 제품 검색 콤보박스와 달력을 Figma v2 모양으로 바꾼다.

## 범위
- 할 것 (`components/common/Combobox.tsx`, `components/common/CalendarInput.tsx`)
  - Combobox: Field 모양(라벨 위, 아래 화살표), 열린 목록 모양. `role=combobox/listbox/option`, 방향키·Enter·Escape 동작 유지
  - Calendar: 월 이동 + 날짜 선택 모양, 달력 아이콘. 날짜 기준 Asia/Seoul 유지(`lib/utils/date.ts`)
  - 제품을 고르기 전 색상 선택은 Disabled, 고른 뒤 활성 색상만 보이는 모양(동작은 기존대로)
- 하지 않을 것: 레거시 `components/DatePicker.tsx`·`components/Select.tsx`(결정 로그 "유지"), 검색·필터 로직, 폼 배치(S-08·S-10 이슈)

## 관련
- 요구사항: REQ-12, REQ-07 / 화면: S-07~S-10
- Figma: [Combobox / Open 20:422](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-422) · [Calendar / Open 20:452](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-452)
- #15에서 옮겨 온 것: 커스텀 달력·콤보박스 점검(글자 16~18px, 키보드)

## 완료 조건
(기획이 채운다. 참고: 접근성 역할·키보드, 서울 날짜 기준 테스트 통과, 토큰만 사용)
````

---

## 6. S-01 로그인 · S-02 루트 이동

- 제목: `[화면] S-01 로그인 · S-02 루트 이동`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 6
선행: (2)

## 요청
로그인 화면과 세션 확인 중 잠깐 보이는 루트 이동 화면을 Figma v2로 바꾼다.

## 범위
- 할 것 (`app/login/page.tsx`, `app/page.tsx`)
  - S-01: 왼쪽 소개 600px + 오른쪽 로그인 영역(PC), 모바일 1열. 상태: 기본, 빈 화면(입력 누락), 로딩, 오류. 공통 ② Field·Button·Alert 사용
  - S-02: 전환 화면 상태(세션 있음 → /dashboard, 없음 → /login, 로딩, 오류)
  - 운영 메뉴를 보여 주지 않는다
- 하지 않을 것: 인증·세션 로직(`app/actions/auth.ts`, `lib/auth/session.ts`), 회원가입·비밀번호 찾기

## 관련
- 요구사항: REQ-02, REQ-12 / 화면: S-01, S-02
- Figma S-01: [기본 21:116](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-116) · [입력 누락 21:151](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-151) · [로딩 21:184](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-184) · [오류 21:222](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-222)
- Figma S-02: [세션 있음 21:258](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-258) · [세션 없음 21:279](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-279) · [로딩 21:300](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-300) · [오류 21:321](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-321)
- `design/screens/S-01.html`, `S-02.html`

## 완료 조건
(기획이 채운다. 참고: Figma 상태 프레임마다 한 줄 — 상태가 화면에 있는지(문구·컴포넌트·role/aria), 반응형 세 폭, 인증 동작 그대로)
````

---

## 7. S-03 대시보드

- 제목: `[화면] S-03 대시보드`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 7
선행: (3), (4)

## 요청
대시보드를 Figma v2로 바꾼다.

## 범위
- 할 것 (`app/(dashboard)/dashboard/page.tsx`)
  - 요약 카드(Metric 32px): 활성 제품·색상 수, 전체 재고, 부족·품절 수, 서울 기준 이번 달 매입·매출 금액
  - 부족·품절 카드는 눌러서(키보드 포함) `/inventory?stock=low&active=true`, `/inventory?stock=out&active=true`로 이동
  - 최근 정상 매입·매출 5건: 흰 카드, 상태는 배지로만
  - 상태: 기본, 빈 화면, 로딩(카드 모양 스켈레톤), 오류
- 하지 않을 것: 집계 로직(`lib/dal/`), 새 지표

## 관련
- 요구사항: REQ-08, REQ-07, REQ-12 / 화면: S-03
- Figma: [기본 22:177](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-177) · [빈 화면 22:390](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-390) · [로딩 22:480](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-480) · [오류 22:546](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-546)
- `design/screens/S-03.html`
- #10(대시보드 DB 집계 전환, `auto`)은 로직이라 겹치지 않지만 같은 파일을 고칠 수 있어 동시에 하지 않는다

## #15에서 옮겨 온 완료 조건 (그대로 포함)
- [ ] `[화면]` 대시보드 부족·품절 카드를 키보드·클릭으로 눌러 같은 조건의 재고 목록(`active=true`)으로 이동한다 — REQ-08

## 완료 조건
(기획이 위 항목을 포함해 채운다)
````

---

## 8. S-04 재고

- 제목: `[화면] S-04 재고`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 8
선행: (3), (4)

## 요청
재고 화면을 Figma v2로 바꾼다.

## 범위
- 할 것 (`app/(dashboard)/inventory/page.tsx`)
  - 검색·필터 줄(검색 버튼은 글자 폭, 줄 끝)
  - PC: 제품별 그룹 표(제품 행 + 색상 행), 상태 칸 정상·부족·품절 Badge(가운데)
  - 모바일: 펼침 카드(위에 전체 재고, 펼치면 색상별 재고), 중간 폭 2열
  - 상태: 기본, 빈 화면, 로딩, 오류, 마지막(부족만 보기), 추가 조회 오류
- 하지 않을 것: 재고 계산·조회 로직, 새 필터

## 관련
- 요구사항: REQ-11, REQ-06, REQ-09, REQ-12 / 화면: S-04
- Figma: [기본 23:303](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-303) · [빈 화면 23:513](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-513) · [로딩 23:597](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-597) · [오류 23:785](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-785) · [마지막 23:871](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-871) · [추가 조회 오류 23:1003](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-1003)
- `design/screens/S-04.html`
## #14에서 옮겨 온 완료 조건 (그대로 포함, #14는 중복으로 닫음)
- [ ] `[CI]` 재고 상태 분류 함수(0 품절, 부족 기준 이하 부족, 그 외 정상)와 상태별 글자 — REQ-11
- [ ] `[화면]` PC(1100px 이상) 제품별 그룹 표(제품 행: 이름·브랜드·규격·제품 재고 / 색상 행: 색상·색상 재고·상태), 표 정렬(머리글 가운데·숫자 왼쪽·글자 오른쪽), 상태 배지 색+글자 가운데, 색상칩을 쓰면 색상명도 함께 — REQ-11, REQ-12
- [ ] `[화면]` 모바일(760px 미만) 카드 펼침(위에 전체 재고, 펼치면 색상별 재고), 가로 스크롤 없음, 16px 이상 글자. 중간 폭(760~1099px) 카드 2열 — REQ-11, REQ-12
- [ ] `[화면]` 로딩·빈 목록·마지막 안내·더 보기·오류 재시도가 두 배치 모두에서 동작. 검색·필터·정렬·무한 스크롤 동작은 유지 — REQ-09

폭 기준은 #14의 800px 대신 `docs/design.md`의 760·1100px(결정 로그 2026-12-12).

## 완료 조건
(기획이 위 항목을 포함해 채운다)
````

---

## 9. S-05 제품 목록

- 제목: `[화면] S-05 제품 목록 (비활성화 확인 모달 포함)`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 9
선행: (3), (4)

## 요청
제품 목록을 Figma v2로 바꾼다.

## 범위
- 할 것 (`app/(dashboard)/products/page.tsx`)
  - 표 칸: 이름·브랜드·규격·색상 수·재고·본사 원가·내 원가·판매가·상태(활성·비활성 Badge), 필터 줄
  - 비활성화: Danger 버튼 → 공통 ④ Dialog로 한 번 더 묻기 → 완료 Success Alert
  - 저장 후 돌아왔을 때 완료 Alert
  - 상태: 기본, 빈 화면, 로딩, 오류, 마지막, 추가 조회 오류, 확인(비활성화), 완료(비활성화), 완료(저장 후 돌아옴)
- 하지 않을 것: 비활성화 서버 동작(`app/actions/products.ts`), 조회 로직

## 관련
- 요구사항: REQ-04, REQ-09, REQ-12 / 화면: S-05
- Figma: [기본 24:640](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-640) · [빈 화면 24:860](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-860) · [로딩 24:942](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-942) · [오류 24:1153](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1153) · [마지막 24:1234](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1234) · [추가 조회 오류 24:1453](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1453) · [확인 24:1675](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1675) · [완료 (비활성화) 24:1904](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1904) · [완료 (저장 후) 24:2125](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2125)
- `design/screens/S-05.html`
## #15에서 옮겨 온 완료 조건 (그대로 포함)
- [ ] `[화면]` 비활성화 버튼이 부드러운 빨간 배경(Danger) + 흰 글씨이고, 확인 대화상자에서 취소(돌아가기)하면 아무것도 바뀌지 않는다 — REQ-12

## 완료 조건
(기획이 위 항목을 포함해 채운다)
````

---

## 10. S-06 제품 등록·수정

- 제목: `[화면] S-06 제품 등록·수정`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 10
선행: (3)

## 요청
제품 등록·수정 화면을 Figma v2로 바꾼다.

## 범위
- 할 것 (`components/products/ProductForm.tsx`, `app/(dashboard)/products/new`, `[id]/edit`)
  - 제품 정보 Field + 색상 행 표. 새로 추가한 행에만 "행 삭제", 기존 색상은 "비활성화"만
  - 필드 오류는 필드 아래(공통 ② Field Error), 서버 오류는 폼 위 Error Alert — 섞지 않는다
  - 저장 중 Button Disabled + 스피너, 행동 버튼은 폼 아래 작업 영역
  - 상태: 기본(입력 중), 빈 화면(새 등록), 로딩(저장 중), 오류, 수정
- 하지 않을 것: 서버 검증 규칙·저장 로직(`lib/validation/`, `app/actions/products.ts`). 아래 #13 항목의 오류 변환·빈 숫자 처리는 폼(클라이언트) 쪽이라 이 이슈에서 한다

## 관련
- 요구사항: REQ-04, REQ-10, REQ-12 / 화면: S-06
- Figma: [기본 24:2348](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2348) · [새 등록 24:2498](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2498) · [저장 중 24:2618](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2618) · [오류 24:2771](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2771) · [수정 24:2924](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2924)
- `design/screens/S-06.html`
## #13에서 옮겨 온 완료 조건 (그대로 포함, 화면 확인 항목은 S-08·S-10 이슈와 나눔)
- [ ] `[CI]` 서버가 주는 `fieldErrors` → 필드별 한국어 메시지(색상 행 인덱스 포함) 변환 함수. 매입·매출 폼(순서 12)도 이 함수를 재사용한다 — REQ-10
- [ ] `[CI]` 빈 숫자 입력의 직렬화 결과가 0이 아니라 빈 값이고, 서버 검증 후 부족 기준 5가 된다(`components/products/ProductForm.tsx`의 `Number("")` 문제) — REQ-10, REQ-04 (정해진 결정: 이슈 #2 결정 12)
- [ ] `[CI]` 검증 오류와 서버 오류(저장 실패)가 서로 다른 상태로 구분된다. 브라우저 확장 등 외부 스크립트 오류는 앱 오류로 표시하지 않는다 — REQ-10
- [ ] `[화면]` 제품 폼에서 필드 옆 오류, 폼 위 서버 오류, 저장 중 중복 클릭 방지, 성공 메시지와 목록 이동, 취소 확인을 PC·모바일에서 확인 — REQ-10

## 완료 조건
(기획이 위 항목을 포함해 채운다)
````

---

## 11. S-07 매입 목록 · S-09 매출 목록

- 제목: `[화면] S-07 매입 목록 · S-09 매출 목록`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 11
선행: (3), (4), (5)

## 요청
매입·매출 목록을 Figma v2로 바꾼다. 두 화면은 구조가 같아 한 이슈로 한다.

## 범위
- 할 것 (`app/(dashboard)/purchases/page.tsx`, `sales/page.tsx`, `components/transactions/TransactionList.tsx`)
  - 기간(공통 ⑤ Calendar, 기본 서울 기준 월초~오늘)·검색 필터, PC 표 / 모바일·중간 카드
  - 정상·취소, 등록 제품·직접 입력 Badge, 금액 쉼표 + 원
  - 거래 취소: Danger 버튼 → Dialog → 완료 Alert. S-07은 취소하면 재고가 음수가 되는 매입의 "취소 거부" 상태(이유 표시)
  - 상태: 기본, 빈 화면, 로딩, 오류, 마지막, 추가 조회 오류, 확인(취소), (S-07) 취소 거부, 완료(취소), 완료(저장 후 돌아옴)
- 하지 않을 것: 취소 서버 규칙(`app/actions/transactions.ts`), 조회 로직

## 관련
- 요구사항: REQ-05, REQ-06, REQ-07, REQ-09, REQ-12 / 화면: S-07, S-09
- Figma S-07: [기본 25:1674](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-1674) · [빈 화면 25:1959](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-1959) · [로딩 25:2064](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2064) · [오류 25:2310](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2310) · [마지막 25:2412](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2412) · [추가 조회 오류 25:2696](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2696) · [확인 25:2983](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2983) · [취소 거부 25:3277](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-3277) · [완료 (취소) 25:3565](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-3565) · [완료 (저장 후) 25:3850](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-3850)
- Figma S-09: [기본 25:4138](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4138) · [빈 화면 25:4451](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4451) · [로딩 25:4556](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4556) · [오류 25:4802](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4802) · [마지막 25:4904](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4904) · [추가 조회 오류 25:5216](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-5216) · [확인 25:5531](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-5531) · [완료 (취소) 25:5853](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-5853) · [완료 (저장 후) 25:6166](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-6166)
- `design/screens/S-07.html`, `S-09.html`

## 완료 조건
(기획이 채운다)
````

---

## 12. S-08 매입 등록·수정 · S-10 매출 등록·수정

- 제목: `[화면] S-08 매입 등록·수정 · S-10 매출 등록·수정`
- 라벨: `화면`, `퍼블리싱`, `팀대기`

````markdown
순서: 12
선행: (3), (5), (10)

## 요청
매입·매출 등록·수정 화면을 Figma v2로 바꾼다. 같은 폼 컴포넌트를 써서 한 이슈로 한다.

## 범위
- 할 것 (`components/transactions/TransactionForm.tsx`, `app/(dashboard)/purchases|sales/new`, `[id]/edit`)
  - PC 2열 폼 + 오른쪽 400px 요약 영역, 중간 2열, 모바일 1열
  - 등록 제품 / 직접 입력 전환, 제품(공통 ⑤ Combobox) → 활성 색상 → 수량 → 단가 순서, 날짜(Calendar)
  - 재고 안내(직접 입력은 재고에 반영되지 않음), 합계는 저장할 때 다시 계산한다는 안내
  - S-10: 재고 초과 오류 상태, 수정 때 자기 거래를 뺀 판매 가능 재고 표시, 앞면·뒷면 인쇄·메모 textarea 같은 폭
  - 필드 오류(필드 아래)와 서버 오류(폼 위 Alert) 구분, 저장 중 Button Disabled + 스피너
  - 상태: 기본, 빈 화면(제품 선택 전), 로딩(저장 중), 오류(S-10은 재고 초과), 수정, 직접 입력
- 하지 않을 것: 재고 검증·합계 계산·스냅샷 규칙(`lib/inventory/`, `app/actions/transactions.ts`)

## 관련
- 요구사항: REQ-05, REQ-06, REQ-10, REQ-12 / 화면: S-08, S-10
- Figma S-08: [기본 26:3319](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3319) · [제품 선택 전 26:3437](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3437) · [저장 중 26:3582](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3582) · [오류 26:3703](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3703) · [수정 26:3824](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3824) · [직접 입력 26:3943](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3943)
- Figma S-10: [기본 26:4061](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4061) · [제품 선택 전 26:4194](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4194) · [저장 중 26:4354](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4354) · [재고 초과 26:4488](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4488) · [수정 26:4624](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4624) · [직접 입력 26:4758](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4758)
- `design/screens/S-08.html`, `S-10.html`
- 선행 (10): S-06에서 만든 `fieldErrors` 변환 함수와 오류 상태 구분을 재사용한다

## #13·#15에서 옮겨 온 완료 조건 (그대로 포함)
- [ ] `[CI]` 재고 안내 문구("등록 제품 매입은 재고 증가, 매출은 차감, 직접 입력은 재고 제외")가 매입·매출 폼의 등록 제품·직접 입력 모드 모두에서 같은 문장이다(문구 상수 테스트) — REQ-12 (#15)
- [ ] `[화면]` 매입·매출 폼에서 필드 옆 오류, 폼 위 서버 오류, 저장 중 중복 클릭 방지, 성공 메시지와 목록 이동, 취소 확인을 PC·모바일에서 확인 — REQ-10 (#13)
- [ ] `[화면]` 본문·입력 18px 수준, 라벨·표 머리글·배지 16px 이상, 커스텀 달력·콤보박스, 앞면·뒷면 인쇄·메모 textarea 같은 폭, 체크박스 메인 컬러를 PC·모바일에서 확인 — REQ-12 (#15)

## 완료 조건
(기획이 위 항목을 포함해 채운다)
````

---

## 기존 이슈 #13·#14·#15 닫을 때 댓글

새 이슈를 만든 뒤, 각 이슈에서 `auto`·`대기` 라벨을 떼고 아래 댓글을 달고 중복(duplicate)으로 닫는다. `#NN`은 만든 이슈 번호로 바꾼다.

````markdown
Figma v2 퍼블리싱으로 합쳐서 닫습니다(2026-12-12 희수 결정, `docs/decisions.md`).
이 이슈의 완료 조건은 아래 이슈에 그대로 옮겼습니다. 화면 폭 기준은 `docs/design.md`의 760·1100px를 따릅니다.
- 옮겨 간 곳: #NN (…), #NN (…)
- 전체 순서: #NN (추적 이슈)
````

- #13 → 순서 10(S-06), 12(S-08·S-10)
- #14 → 순서 8(S-04)
- #15 → 순서 9(S-05), 7(S-03), 12(S-08·S-10), 1·2·4·5(공통)
