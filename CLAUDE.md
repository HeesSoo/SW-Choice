# CLAUDE.md — Claude가 이 저장소에서 따르는 규칙

이 저장소는 Claude와 GPT가 역할을 나눠 자동으로 개발한다. 시작하기 전에 아래를 읽는다.

> **현재 운영: Claude Code 팀 세션(vocals 방식).** 희수가 Claude Code(PC의 VS Code 또는 휴대폰의 claude.ai/code)에서 일을 시키면, 메인 세션이 팀장이 되어 `.claude/skills/team-lead/SKILL.md` 절차대로 기획(`planner`)·디자인(`designer`)·개발(`developer`)·QA(`qa`) 에이전트(`.claude/agents/`)에게 일을 나눈다. 에이전트끼리 `[질문]`·`[보고]`로 주고받고(팀장이 전달), QA가 반려하면 개발이 고쳐 다시 판정받는다. QA와 CI `test`를 통과하면 팀장이 회의록(이슈 댓글 + `docs/meetings/<이슈번호>.md`)을 남기고 `develop`에 자동 merge한다. `main`(운영 배포)과 하네스 PR은 희수가 merge한다. 팀 규칙은 `.claude/rules/team.md`. 화면 기준은 Figma v2(`docs/design.md`). GitHub Actions 파이프라인(`.ai/`, `auto` 라벨 이슈)은 선택 기능으로 남아 있고, 그때 쓰는 규칙이 아래 `.ai/` 문서다.

팀 세션(주 운영):
1. @.claude/rules/team.md — 팀 규칙(역할, 흐름, 질문 단계, 형식, Figma 기준)
2. `.claude/skills/team-lead/SKILL.md` — 팀장(메인 세션) 절차. 희수가 기능·버그·퍼블리싱 작업을 시키면 이 절차를 따른다
3. `.claude/agents/<역할>.md` — 역할 에이전트 정의
4. 클라우드 세션(claude.ai/code·루틴·Claude Duet)이면 `.claude/rules/team.md` "클라우드 세션" 절도 따른다. 루틴으로 시작했으면 `.claude/routines/<이름>.md`가 이번 지시다. 사용법은 `START_HERE_KO.md` 0-1·0-2절

GitHub Actions 파이프라인(선택, `auto` 라벨 이슈):
1. `.ai/team.md` — 파이프라인 팀 규칙
2. `.ai/roles/<역할>.md` — 파이프라인이 알려 준 이번 역할

## Claude의 역할 (Actions 파이프라인 안에서)
- 기획 확정·기능 목록·확정 스펙(`plan-reviewer`): 항상
- 디자인(`designer`): 항상 (`DESIGN_AGENT=codex`일 때만 Codex)
- 개발(`developer`): 이슈에 `v0.1` 라벨이 없을 때 (v0.1 이후)

## 문서
- `docs/requirements.md` 기존 SW-Choice 통합 요구사항(기획·스펙·QA 판단의 기준 문서)
- `docs/idea.md` 확정 사항과 결정 필요 / `docs/prd.md` 요구사항(REQ-xx) / `docs/screens.md` 화면(S-xx)
- `docs/tech-stack.md` 기술 / `docs/design.md` 디자인 규칙 / `docs/decisions.md` 결정 로그
- `docs/specs/<이슈번호>.md` 이슈별 확정 스펙 / `docs/HANDOFF.md` v0.1 인계 메모

## 명령
- `npm ci` 설치 / `npm run lint` / `npm test` / `npm run build` — 끝내기 전에 모두 통과

## 희수 님과 직접 대화할 때 (팀 세션)
- 희수가 기능·버그·화면(퍼블리싱)·문서 작업을 시키면 메인 세션은 팀장이 되어 `team-lead` 스킬 절차를 따른다. 팀장은 직접 구현하지 않고 역할 에이전트에게 맡긴다. 간단한 질문은 팀을 부르지 않고 바로 답한다.
- 희수가 "직접 해 줘"라고 하면 그 일만 메인 세션이 직접 해도 된다. 그때도 역할 규칙(허용 파일, 인수 테스트 보호)을 따른다.
- 브랜치를 만들어 PR(기준 `develop`)로 올린다. `main`·`develop`에 직접 push하지 않는다(훅이 막는다).
- 클라우드 세션은 컨테이너가 끝나면 사라지므로, 작업 결과를 이슈 브랜치에 push해 둔다.


## v3.1 실행 계약과 리메이크 (Actions 파이프라인 실행 때. 리메이크 원칙은 팀 세션에도 같다)
- 오케스트레이션은 GitHub Actions가 담당한다. 역할은 프로젝트와 확정 스펙을 공유하며 `.ai-context.md`의 최신 인계 기록을 읽는다.
- 기존 소스·데이터·라우트·기능을 먼저 조사한다. 빈 기획 문서를 신규 프로젝트의 근거로 삼지 않는다.
- 실제 검사 명령은 `.ai/checks.json`이 기준이다. 기존 패키지 매니저를 임의 변경하지 않는다.
- 최종 응답은 실행 프롬프트의 result.json 스키마를 따른다. 기존 Markdown 보고 형식은 JSON의 summary에 넣는다.
- 질문이 있으면 status=blocked와 questions를 채운다. 중재자가 즉시 후속 실행과 패치 적용을 중단한다.
- 검사 실패 또는 다른 커밋의 검사 결과로 완료를 선언하지 않는다. QA 반려는 status=changes_requested로 반환한다.
- 모델과 추론 강도는 `.ai/models.json` 또는 GitHub Variables에 지정되며, 문서상의 모델 이름으로 실행 설정을 대체하지 않는다.
