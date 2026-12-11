# 구독 기반 프로젝트 자동화 검토 — 2026-12-12

## 결론과 사용자 조건

사용자가 이번 대화에서 확인한 조건:

- SW-Choice를 방금 공개(public) 저장소로 전환했다.
- 사용자 PC나 별도 상시 PC 없이 GitHub 서버에서만 실행하고 싶다.
- ChatGPT 구독을 사용 중이며 별도 API 비용을 전제로 한 설계를 원하지 않는다.
- GPT와 Claude의 오케스트레이션 가능성을 검토하고 Claude도 알 수 있게 기록해 달라고 요청했다.

**이 조건을 모두 유지하면서 ChatGPT 구독 인증을 GitHub Actions의 GPT 단계에 넣는 구성은 채택하지 않는다.** OpenAI 공식 문서는 계정 인증을 유지하는 CI 방식을 공개·오픈소스 저장소에서 사용하지 말라고 명시한다. 이는 GPT의 오케스트레이션 기능 부족이 아니라 이 프로젝트의 실행·인증 조건과의 불일치다.

앞선 GPT 답변 중 “구독으로 자동화 불가”라는 일반화는 정정한다. `codex exec`와 SDK는 자동화를 지원한다. 다만 구독 인증 CI에는 조건이 있으며, 지금 사용자가 정한 공개 저장소 조건에는 맞지 않는다.

## 확인한 사실과 미확인 사항

- Git remote: `https://github.com/HeesSoo/SW-Choice.git`.
- 공개 전환은 사용자의 확인에 근거한다. GitHub 연결의 OAuth 오류 때문에 원격 저장소 메타데이터는 조회하지 못했다.
- 이번 검토 시작 시 이미 `_agent.yml`, `pipeline-preflight.yml`, 역할 안내 등에 Claude 단독 기본값 변경이 작업 트리에 있었다. 해당 변경의 작성자나 원격 반영 여부는 단정하지 않는다. 이번 검토에서는 이 파일들을 수정하지 않았다.
- 현재 로컬 `_agent.yml`: `USE_GPT != true`이면 요청 담당이 gpt여도 Claude로 전환하고, 실제 담당에 맞게 모델을 선택한다. GPT 분기는 `openai/codex-action@v1`과 `secrets.OPENAI_API_KEY`를 사용한다. Claude 분기는 `claude_code_oauth_token`을 사용한다.
- 현재 로컬 preflight: `USE_GPT=true`일 때만 OpenAI 키가 필요하고, Claude 토큰은 항상 필요하다.
- 원격 Variables/Secrets, Claude 구독 종류·토큰 등록·한도, 워크플로 배포 및 실제 성공 여부는 확인하지 않았다. 키나 토큰 내용을 읽거나 발급·등록하지 않았다.

## 가능한 운영안

| 운영안 | 현재 조건과의 적합성 | 결정 |
|---|---|---|
| 공개 저장소 + GitHub-hosted + Claude 구독 OAuth | 현재 로컬 구현과 맞음. Claude 구독/토큰 및 GitHub 사용량 확인 필요 | 현재 권장안 |
| 공개 저장소 + GitHub-hosted + GPT API 인증 | 기술적으로 가능하지만 별도 API 비용 조건이 생김 | 사용자가 비용을 선택하기 전에는 켜지 않음 |
| 공개 저장소 + ChatGPT 인증 파일을 GitHub에 전달 | 공식 계정 인증 CI 지침과 맞지 않음 | 적용하지 않음 |
| 비공개 저장소 + 전용 self-hosted Codex runner | 별도 조건에서는 검토 가능 | 현재 공개/서버 전용 요구와 맞지 않음 |
| 비공개 저장소 + GitHub-hosted + 인증의 안전한 복원/갱신 저장 | 고급 구성. 인증의 지속 저장과 직렬화가 필요 | 현재 공개 요구와 맞지 않음 |

GitHub-hosted 방식에서 최초 인증 파일만 Secret에 넣고 매번 복원하는 것으로는 갱신 상태를 유지할 수 없다. 원래 파일을 반복 복원하거나 인증 파일을 artifact/cache/저장소에 올리는 우회안을 만들지 않는다. 계정 인증 경로의 공식 설명은 아래 OpenAI 출처를 따른다.

## Claude에게 넘기는 구체적 실행안

현재 조건에서는 **Claude 단독으로 Actions 파이프라인을 운영하고 GPT 자동 호출을 끄는 안**을 권장한다. GPT의 기획·QA 역할 이름과 결과 계약은 유지할 수 있지만 실행 모델은 Claude이므로, 서로 다른 모델의 교차 검증이라고 표현하지 않는다.

1. 작업 트리에 있는 Claude 단독 전환 변경을 검토한다. 기존 사용자/다른 에이전트 변경을 덮어쓰지 않는다.
2. GitHub Variables에서 `USE_GPT`가 미등록 또는 `false`인지 확인한다. **현재 코드에서 `USE_GPT=true`는 구독 전환이 아니라 기존 API 경로를 켠다.** 원격 값은 이번에 변경하지 않았다.
3. Claude의 구독 OAuth 토큰을 별도로 준비하고 실제 등록 여부를 확인한다. 구독 자동화는 [Anthropic 공식 설정 안내](https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md)의 `claude setup-token` / `CLAUDE_CODE_OAUTH_TOKEN` 경로를 따른다. ChatGPT 구독이 Claude 구독을 대신하지 않는다.
4. `OPENAI_API_KEY`를 요구하는 안내는 GPT API 경로를 명시적으로 선택한 경우로 한정한다. “Codex 전체가 API만 지원한다”라는 표현은 사용하지 않는다. 현재 `CHANGELOG_v3.1.md`, `START_HERE_KO.md`의 설명은 이 구분을 반영할 필요가 있다.
5. `_agent.yml`의 담당 선택을 유지하고 실제 실행 AI를 인계 기록에 남긴다. `gpt-draft` 같은 기존 job 이름만으로 GPT가 실행됐다고 판단하지 않는다.
6. `_agent.yml`의 결과 스키마 검증, 질문 시 후속 작업 중단, 역할별 파일 제한, 동일 커밋 검사 및 QA 통과 후 적용 구조를 유지한다. 개발과 QA는 별도 실행으로 유지한다.
7. 공개 저장소 이벤트와 권한을 검토한다. 기존 `pipeline-plan`의 소유자 이벤트 제한을 유지하며, 외부 PR/댓글이 토큰을 가진 실행을 임의로 시작하지 않도록 한다. 구독 인증을 쓴다고 외부 기여 코드까지 신뢰할 수 있는 것은 아니다.
8. 인프라 변경은 통상 developer 역할의 자동 패치 적용 경로에서 제외된다(`commit-role.sh`). 허용 범위를 임의 확대하지 말고 유지보수 변경으로 검토·반영한다.

### 적용 전후 검증 기준

- `USE_GPT` 미설정/false에서는 OpenAI 키 없이 preflight의 OpenAI 인증 검사를 건너뛰고 Claude 역할 실행 경로를 선택해야 한다.
- `USE_GPT=true`와 키 누락 조합은 API 인증 안내와 함께 조기에 실패해야 한다. 이 값이 구독 인증으로 해석되어서는 안 된다.
- 기획, 인수 테스트 작성, 개발, QA 각 실행의 실제 담당과 모델을 확인한다.
- 정상 JSON, blocked 질문, 실패/누락/다른 SHA의 검사 결과에 대한 중재자 동작을 검증한다.
- `.github/tests`의 중재자 회귀 검사와 `.ai/checks.json`의 npm ci/lint/test/build를 해당 변경 커밋에서 수행한다. 문서 검토만으로 실행 통과를 선언하지 않는다.
- 원격 반영 후 preflight와 소규모 이슈를 실제로 실행하고, 실패 시 다음 단계 및 merge가 중단되는지 확인한다. 구독 한도 초과는 유료 API 자동 전환 대신 중단·재개 대상으로 처리한다.

## GitHub 연결 오류 — 자동화 장애와 별도

사용자 보고: `The redirect_uri is not associated with this application`.

GitHub OAuth 앱의 요청 redirect URI와 등록된 callback 설정이 맞지 않을 때 발생하는 유형이다. OpenAI API 키 누락, Claude 토큰 누락, 저장소 공개 여부와 같은 오류로 취급하지 않는다. 이번 GitHub 커넥터는 인증 요청 후에도 저장소 정보를 반환하지 않았고 추가 재시도는 중단했다.

연결을 시작한 앱의 정상 연결 메뉴에서 새로 시도하고, 반복되면 해당 앱 운영자에게 앱 이름·발생 시각·오류 문구를 전달한다. 다른 사람이 운영하는 OAuth 앱의 callback 설정은 저장소 설정에서 고칠 수 없다. URL을 임의로 편집해 통과시키거나 전체 인증 URL/토큰을 공유하지 않는다. 이 앱 연결 문제를 해결하지 않아도 저장소의 기존 Actions는 별도 인증으로 동작할 수 있다.

## 공식 출처와 이번 작업 범위

- [OpenAI — Non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode): CLI 자동화, 결과 스키마, API 및 계정 인증 경로.
- [OpenAI — Maintain Codex account auth in CI/CD](https://learn.chatgpt.com/docs/auth/ci-cd-auth): 공개 저장소에서 계정 인증 CI 사용 금지, 신뢰하는 private runner, 인증 갱신과 지속 저장·직렬화 조건.
- [Anthropic — Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions): 구독 OAuth/API 선택과 GitHub 실행.
- [GitHub — OAuth redirect URI mismatch](https://docs.github.com/en/apps/oauth-apps/maintaining-oauth-apps/troubleshooting-oauth-app-access-token-request-errors): callback 불일치 설명.

이번 작업은 검토와 로컬 인계 문서 작성이다. 워크플로·원격 설정·구독 결제·인증 파일을 변경하지 않았으며 원격 실행 성공은 확인하지 않았다. 문서는 `git diff --check`로 확인한다. Claude Code가 같은 작업 디렉터리를 사용하면 이 문서를 읽을 수 있고, 원격 실행에는 별도 반영이 필요하다.
