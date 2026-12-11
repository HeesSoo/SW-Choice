# v3 → v3.1 변경 내역

- 모델을 명시적으로 고정: GPT-6 Astra Medium, Claude Opus 5.5 High. 파일/Variables로 변경 가능.
- JSON 결과 계약과 검증 추가. 질문 발생 시 패치 적용과 후속 역할 실행 중단.
- 모든 역할이 공유 이슈에 인계 기록을 남김. 댓글 pagination으로 오래된 첫 100개만 보던 문제 개선.
- 검사 명령을 .ai/checks.json으로 분리. 실제 종료 코드와 커밋 SHA를 저장하고 QA 판단과 함께 검증.
- 최종 CI를 요청별 식별자로 조회하여 같은 커밋의 과거 CI 실행을 잘못 기다리지 않도록 변경.
- merge 직전 커밋이 바뀌면 중단. stale ready-to-merge 라벨만으로 기능 재개·merge하지 않음.
- queue workflow를 추가해 대기열 선택을 직렬화하고 진행중 예약을 기록. 미기획 서비스가 빈 대기열 때문에 닫히지 않게 변경.
- 서비스별 기능 표식과 확정 목록을 저장해 재개 시 중복 생성 방지. 기능 수 초과 시 조용히 잘라내지 않고 중단.
- 실패·취소 감시, needs-pm 알림, 실행 링크 추가.
- 재시도 회차에서 branch job이 skipped되어 하위 작업에 영향을 주지 않도록 수정.
- 리메이크 시 문서가 비어 있다고 신규 프로젝트로 판단하지 않게 수정. 기존 기능과 코드 조사 우선.
- .claude/.codex 및 하위 지침 파일의 개발 역할 커밋을 차단.
- 기존 프로젝트 검사용 preflight workflow 추가(실제 AI 호출 없음).
- 회귀 테스트와 사용자 설치 안내 추가.

보존: 원본 역할표, GitHub Actions 기반 실행, v0.1 개발 담당 전환, HUMAN_APPROVAL 기본 false.
미포함: 로컬 VSCode 실행기, 실제 SW-Choice 코드 변경, 서버/DB/배포 연결, 실제 계정에서의 종단 간 테스트.

## SW-Choice 적용 후 변경

- 기능 수 기본 제한(8개) 제거: `MAX_FEATURES` 미등록·0이면 제한 없음, 숫자를 넣으면 상한(초과 시 잘라내지 않고 중단).
- 통합 요구사항을 `docs/requirements.md`로 옮겨 역할 문서에서 기준 문서로 참조.
- Claude 단독 운영 기본값: `USE_GPT=true`가 아니면 GPT 역할(기획 초안·QA·v0.1 개발)도 Claude가 실행. 워크플로가 쓰는 codex-action은 API 키 인증 경로이고, Codex의 ChatGPT 계정 인증 CI는 공개 저장소에서 쓰지 말라는 공식 지침이 있기 때문. GPT 구독은 GitHub PR의 Codex 코드 리뷰로 활용.
- 수정: `/승인` 재개 시 claude-finalize·plan-finish가 skipped되어 아무것도 진행되지 않던 문제(실행 조건 추가). 역할별 최대 턴 상향(검토 25→60, 확정 40→100, 스펙 20→50, 개발 60→120, 기본 40→60). 읽기 전용 git 명령 허용.
- 수정: 봇·타인 댓글로 아무것도 안 하고 끝난(skipped) 실행과 PR 댓글로 깨어난 실행을 대기열이 실패로 처리하던 문제. needs-pm 오표시·진행중 예약 삭제를 막음(회귀 테스트 3개).
- 수정: pipeline-build의 verify가 기능 브랜치를 얕게(1커밋) 받아 main의 검사 스크립트를 꺼내지 못하던 문제(exit 128). fetch-depth: 0 추가.
- 휴대폰 운영: `/계속` 재실행 시 Claude가 PR의 코드 리뷰(리뷰 본문·줄별 지적)도 읽도록 추가. 공개 저장소이므로 저장소 주인과 Codex 봇의 리뷰만 포함하고, 읽기 실패 시에도 실행은 계속. START_HERE_KO.md에 휴대폰 운영표 추가.
- Codex 리뷰 요청 자동화: QA·검사를 통과해 merge 대기가 된 PR(기획·기능)에 `@codex review` 댓글을 자동으로 단다. `CODEX_REVIEW_TOKEN`(희수 계정 fine-grained 토큰, 선택)이 있으면 희수 이름으로, 없으면 Actions 봇으로. 실패해도 진행은 막지 않음.
- 디자인 담당을 Codex(희수 PC, Figma)로 변경: `화면` 기능은 스펙·인수 테스트 뒤 `design-wait` 단계에서 멈추고 안내 댓글을 단다. Codex가 `design/handoff/<번호>.md`를 기능 브랜치에 푸시한 뒤 `/계속`하면 스펙·인수 테스트를 건너뛰고 개발부터 진행. `DESIGN_AGENT=claude`면 기존처럼 Claude가 HTML 시안을 자동 작성. verify·qa-verdict는 앞 단계가 성공했을 때만 실행.
- PC 자동 디자인: `.ai/codex-design.sh` 추가. `디자인대기` 라벨 이슈를 찾아 `codex exec`(구독 로그인)로 Figma 디자인·시안·인계 md를 만들게 하고, 허용 경로만 커밋·푸시한 뒤 `/계속`을 단다(`--watch`로 반복). design-wait가 `디자인대기` 라벨을 붙이고, `/계속` 시 라벨을 뗀다. setup-labels에 라벨 추가.
- 완전 자동 merge에 Codex 리뷰 관문: `HUMAN_APPROVAL=false`면 기능 PR은 QA·검사 뒤 `@codex review`를 요청하고 최대 `CODEX_REVIEW_WAIT_MIN`(기본 20)분 기다린다. 지적 없음 → 자동 merge·다음 기능, 지적(줄별 코멘트·P0/P1) → `[Codex 리뷰 반려]` 댓글과 함께 다음 차례 개발(반복 한도까지), Codex 환경 없음·무응답 → merge하지 않고 알림. `CODEX_REVIEW=off`로 끌 수 있음.
- 기준 브랜치 분리: 기능·기획 PR의 merge 대상과 워크플로 실행 기준을 `main` 고정에서 **저장소 기본 브랜치**로 변경(`develop` 권장, `main`은 배포용). 기본 브랜치가 아닌 곳으로 merge되면 `Closes`가 동작하지 않으므로 pipeline-control이 merge된 `auto/N`의 기능 이슈를 직접 닫음. ci는 `develop` push에도 실행.
- develop 자동 merge: 승인 스위치(`HUMAN_APPROVAL`)는 PR이 `main`/`master`로 갈 때만 수동 merge를 요구한다. `develop` 등 다른 기준 브랜치는 항상 자동 merge(기능 PR은 QA·검사·Codex 리뷰 통과 후). 기획 `/승인` 대기는 그대로 `HUMAN_APPROVAL`을 따른다.
- Claude 전담 + 회의록: Codex가 동작하지 않아 기본값을 Claude 전담으로 변경(`CODEX_REVIEW` 기본 off, `DESIGN_AGENT` 기본 Claude, Codex는 `required`/`codex`로 선택). QA·검사를 통과한 기능 PR은 `write-minutes.sh`가 역할별 인계 기록·반려 이력·변경 파일·커밋을 모은 회의록 `docs/meetings/<번호>.md`를 기능 브랜치에 커밋한 뒤, 그 최종 커밋으로 검사를 다시 돌려 기준 브랜치(develop)에 자동 merge한다. 회의록 작성이 실패해도 merge는 계속.
