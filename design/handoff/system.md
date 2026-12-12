# 디자인 시스템 인계 (v2)

특정 기능 이슈가 아닌 전체 화면 디자인 작업이다(`design/system` 브랜치에서 작업, 2026-12-12 `develop`에 반영). Codex 초안을 Claude가 검토·보완했다. 범위는 Figma, 독립 HTML, `docs/design.md`다. 이 디자인을 앱에 옮기는 순서는 [퍼블리싱 재작업 계획](../../docs/plans/publishing-v2.md)에 있다.

## 산출물

- [Figma 파일](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T)
  - [00 · 디자인 토큰 · 컴포넌트](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=20-97)
  - [01 · PC 1440 · 기준 화면 (v2)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=9-82) — 구현 기준. 오른쪽 [보관 섹션](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-115)의 `[Codex 보관]` 프레임은 참고용
  - [02 · 모바일 보조 (Codex 초안)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=0-1) — 참고용. 모바일 구현 기준은 HTML
- [디자인 규칙·토큰·컴포넌트·Codex 검토 결과](../../docs/design.md)
- [토큰 시트 HTML](../tokens.html)

## 화면별 상태 프레임 (PC 1440, 총 63개)

| 화면 | HTML | Figma 상태 프레임 |
| --- | --- | --- |
| S-01 로그인 | [HTML](../screens/S-01.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-116) · [빈 화면 (입력 누락)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-151) · [로딩](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-184) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-222) |
| S-02 루트 이동 | [HTML](../screens/S-02.html) | [기본 (세션 있음)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-258) · [빈 화면 (세션 없음)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-279) · [로딩](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-300) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=21-321) |
| S-03 대시보드 | [HTML](../screens/S-03.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-177) · [빈 화면](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-390) · [로딩](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-480) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=22-546) |
| S-04 재고 | [HTML](../screens/S-04.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-303) · [빈 화면](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-513) · [로딩](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-597) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-785) · [마지막 (부족만 보기)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-871) · [추가 조회 오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=23-1003) |
| S-05 제품 목록 | [HTML](../screens/S-05.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-640) · [빈 화면](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-860) · [로딩](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-942) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1153) · [마지막](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1234) · [추가 조회 오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1453) · [확인 (비활성화)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1675) · [완료 (비활성화)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-1904) · [완료 (저장 후 돌아옴)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2125) |
| S-06 제품 등록·수정 | [HTML](../screens/S-06.html) | [기본 (입력 중)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2348) · [빈 화면 (새 등록)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2498) · [로딩 (저장 중)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2618) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2771) · [수정](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=24-2924) |
| S-07 매입 목록 | [HTML](../screens/S-07.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-1674) · [빈 화면](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-1959) · [로딩](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2064) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2310) · [마지막](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2412) · [추가 조회 오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2696) · [확인 (취소)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-2983) · [취소 거부](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-3277) · [완료 (취소)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-3565) · [완료 (저장 후 돌아옴)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-3850) |
| S-08 매입 등록·수정 | [HTML](../screens/S-08.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3319) · [빈 화면 (제품 선택 전)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3437) · [로딩 (저장 중)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3582) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3703) · [수정](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3824) · [직접 입력](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-3943) |
| S-09 매출 목록 | [HTML](../screens/S-09.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4138) · [빈 화면](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4451) · [로딩](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4556) · [오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4802) · [마지막](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-4904) · [추가 조회 오류](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-5216) · [확인 (취소)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-5531) · [완료 (취소)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-5853) · [완료 (저장 후 돌아옴)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=25-6166) |
| S-10 매출 등록·수정 | [HTML](../screens/S-10.html) | [기본](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4061) · [빈 화면 (제품 선택 전)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4194) · [로딩 (저장 중)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4354) · [오류 (재고 초과)](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4488) · [수정](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4624) · [직접 입력](https://www.figma.com/design/EjD4GwaOHZuKFSMHEalP9T?node-id=26-4758) |

HTML은 같은 상태들을 한 파일 안에 차례로 보여 준다. 브라우저 폭을 줄이면 중간 폭(760~1099px)과 모바일(760px 미만) 배치를 볼 수 있다.

## 구현 시 주의

- 기존 라우트·서버 규칙·데이터를 그대로 둔다. 시안의 검색·선택·달력·확인 창은 모양을 보여 주는 것이고 실제 동작을 대신하지 않는다. HTML 위쪽의 어두운 검토 막대는 앱에 넣지 않는다.
- 색·간격·크기는 `docs/design.md`의 토큰 이름 그대로 CSS 변수로 옮기면 된다. 새 토큰: surfaceAlt, primaryStrong, divider, disabledBg, controlSm(44), radiusSm(12), sidebar(240), pagePad(40).
- 버튼: 비활성은 회색, 빨간 Danger는 비활성화·거래 취소에만. 저장 중에는 버튼을 막고 스피너를 보여 중복 제출을 막는다.
- 표 정렬: 머리글 가운데, 숫자 왼쪽, 글자 오른쪽. 금액은 천 단위 쉼표.
- 목록: 필터 변경, 저장·취소 성공 뒤에는 목록과 대시보드를 처음부터 다시 조회한다. 추가 조회 오류 때 받은 목록은 지우지 않는다.
- 직접 입력 거래는 이름이 같아도 재고에 연결하지 않는다.
- 필드 오류(필드 아래)와 서버 오류(폼 위 Alert)를 섞지 않는다. 오류 필드는 `aria-invalid`와 `aria-describedby`로 메시지와 연결한다.
- 포커스 이동·복원(모달 열고 닫을 때), 동적 상태 알림, 콤보박스·달력의 키보드 동작은 구현 단계에서 실제 브라우저로 확인해야 한다.

## 확인 결과 (2026-12-12)

- Figma v2 PC 프레임 63개: 글자 넘침 0건.
- HTML 11개: 중복 id·연결 안 된 라벨·연결 안 된 aria 참조·깨진 내부 링크·외부 리소스 모두 0.
- 로컬 Chrome 헤드리스 렌더링: PC 1480px(S-03, S-07, S-08, S-10), 모바일 375px(S-01, S-04, S-07, S-10) 확인. 키보드·스크린리더는 미검증.
- `npm ci` 후 `npm run lint` 통과, `npm test` 통과(56개 통과, DB 연결이 필요한 4개 건너뜀), `npm run build` 통과. 이번 작업은 앱 코드를 바꾸지 않았다.
- DB opt-in 검사는 실행하지 않았다.
