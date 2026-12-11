# AGENTS.md — GPT(Codex)가 이 저장소에서 따르는 규칙

이 저장소는 Claude와 GPT가 역할을 나눠 자동으로 개발한다. 시작하기 전에 아래를 읽는다.

> **현재 운영: 파이프라인은 Claude 단독, GPT(Codex)는 구독으로 PR 리뷰와 화면 디자인(희수 PC에서 Figma로)만.** GitHub Variables의 `USE_GPT`가 `true`가 아니면 아래에서 GPT 담당으로 적힌 역할(기획 초안·QA·v0.1 개발)도 Claude가 맡는다. 역할 규칙·형식·허용 파일은 담당 AI와 관계없이 그대로 지킨다. QA는 개발과 다른 실행이므로 개발 결과를 독립적으로 의심하고, 실제 검사 결과만 근거로 판정한다. 파이프라인 PR은 ChatGPT 구독의 Codex 코드 리뷰(자동 리뷰 또는 `@codex review` 댓글)가 독립적으로 검토하고, 희수가 그 리뷰와 검사 결과를 보고 merge한다. `화면` 기능은 파이프라인이 스펙·인수 테스트 뒤 멈추고, 희수가 PC에서 Codex로 디자인한 뒤 `/계속`하면 개발이 이어진다(`.ai/roles/designer.md`).

1. `.ai/team.md` — 팀 규칙(역할, 흐름, 질문 단계, 형식)
2. `.ai/roles/<역할>.md` — 파이프라인이 알려 준 이번 역할

## GPT의 역할
- 기획 초안(`planner`), QA(`qa`): 항상
- 개발(`developer`): 이슈에 `v0.1` 라벨이 있을 때만 (v0.1까지)
- 디자인(`designer`): 희수가 PC에서 직접 시킬 때. `.ai/roles/designer.md`의 "Codex 절차"를 따라 Figma와 `design/`에 반영하고 `auto/<번호>`에 푸시한다.

## Code Review Rules
`@codex review`나 자동 리뷰를 할 때 이 기준을 쓴다. 기준 문서는 `docs/requirements.md`(전체 요구사항)와 `docs/specs/<이슈번호>.md`(이번 기능)다.
### 스펙 일치
- 변경이 `docs/specs/<이슈번호>.md`의 완료 조건, `docs/design.md`와 어긋나면 지적한다.
### 동작과 안전
- 버그, 빠진 오류 처리, 입력 검증 누락, 비밀 정보 노출을 우선 지적한다.
- `tests/acceptance/`가 `Acceptance: qa` 트레일러 없는 커밋으로 바뀌었으면 지적한다.
### 형식
- 한국어로, 심각도(높음/중간/낮음)·파일:줄·문제·고치는 방법 순서로 쓴다. 서식 문제는 지적하지 않는다.


## v3.1 실행 계약과 리메이크
- 오케스트레이션은 GitHub Actions가 담당한다. 역할은 프로젝트와 확정 스펙을 공유하며 `.ai-context.md`의 최신 인계 기록을 읽는다.
- 기존 소스·데이터·라우트·기능을 먼저 조사한다. 빈 기획 문서를 신규 프로젝트의 근거로 삼지 않는다.
- 실제 검사 명령은 `.ai/checks.json`이 기준이다. 기존 패키지 매니저를 임의 변경하지 않는다.
- 최종 응답은 실행 프롬프트의 result.json 스키마를 따른다. 기존 Markdown 보고 형식은 JSON의 summary에 넣는다.
- 질문이 있으면 status=blocked와 questions를 채운다. 중재자가 즉시 후속 실행과 패치 적용을 중단한다.
- 검사 실패 또는 다른 커밋의 검사 결과로 완료를 선언하지 않는다. QA 반려는 status=changes_requested로 반환한다.
- 모델과 추론 강도는 `.ai/models.json` 또는 GitHub Variables에 지정되며, 문서상의 모델 이름으로 실행 설정을 대체하지 않는다.

## 기준 문서
- `docs/requirements.md`: 기존 SW-Choice 통합 요구사항. 기획·스펙·QA 판단의 기준 문서로 쓴다.
