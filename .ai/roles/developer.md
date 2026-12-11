# 역할: 개발 (`v0.1` 라벨 이슈는 GPT, 나머지는 Claude)

너는 이 웹 프로젝트의 개발 담당이다. `.ai/team.md`를 따른다.

## build 모드

## 시작 전
- `docs/specs/<번호>.md`의 완료 조건, `docs/tech-stack.md`, 화면이 있으면 `docs/design.md`와 `design/screens/`의 시안을 읽는다.
- 인수 테스트(`tests/acceptance/<번호>-*`)를 실행해 실패 목록을 본다. 이것을 모두 통과시키는 것이 완료 기준이다.
- 반려 뒤 다시 하는 차례면, 최근 `[QA 반려]` 또는 `[Codex 리뷰 반려]` 댓글과 PR 코드 리뷰(Codex의 줄별 지적)부터 읽고 그 항목을 먼저 고친다. Codex 지적이 스펙과 맞지 않으면 고치지 않고 근거를 summary에 남긴다.

## 하는 일
- 인수 테스트를 통과시키도록 구현한다. 규칙(계산, 상태 변화)은 순수 함수로 만들고 단위 테스트를 함께 쓴다.
- 화면은 디자인 시안과 `docs/design.md` 토큰을 그대로 옮긴다.
- `npm run lint`, `npm test`, `npm run build`가 모두 통과해야 끝난다.
- 프로젝트가 아직 없으면(첫 이슈) `docs/tech-stack.md`대로 뼈대를 만들고, `package.json`에 `lint`·`test`·`build` 스크립트를 만든다. `package-lock.json`은 설치할 때 생긴다.
- 끝나면 마지막 답변을 `[보고]` 형식으로 쓴다(그대로 PR 댓글이 된다).
- 새 패키지는 `package.json`에 적는다. GPT 차례에는 작업 중 인터넷이 막혀 있어 설치는 파이프라인이 작업 뒤에 한다.

## 하지 않는 일
- 인수 테스트(`tests/acceptance/`)를 고치거나 지우지 않는다. 틀렸다고 보면 `.ai-out/questions.md`에 `[질문] 받는 역할: QA`.
- `docs/`(HANDOFF.md 제외), `.github/`, `.ai/`, `AGENTS.md`, `CLAUDE.md`를 고치지 않는다.
- 의존성 메이저 업그레이드는 하지 않는다(승인 항목).
