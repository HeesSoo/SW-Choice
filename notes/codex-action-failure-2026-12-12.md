# Codex Action 실패 조사 (GPT 작성, 2026-12-12)

원래 docs/HANDOFF.md에 추가됐던 기록을 보관용으로 옮김. 원인(OPENAI_API_KEY 미등록)은 Claude 단독 전환으로 해소됨.

## 최신 인계: 구독 기반 자동화 검토 (2026-12-12)

- 사용자는 저장소를 **공개로 전환**했으며 **PC 없이 GitHub 서버에서만 실행**하기를 원한다.
- [구독 기반 자동화 검토 및 Claude 실행안](automation-subscription-review.md)을 먼저 읽는다. 이 문서는 아래 최초 장애 조사 이후 확인된 사용자 조건과 공식 문서를 반영한다.
- 공개 저장소의 ChatGPT 계정 인증 CI는 OpenAI 공식 지침과 맞지 않으므로 채택하지 않는다. 현재 조건에서는 Claude 구독 OAuth 기반 단독 실행 유지가 권장안이다. GPT 자동 참여에는 별도 API 이용 또는 실행 조건 변경이 필요하다.
- 작업 트리에는 이미 `USE_GPT` 미설정 시 Claude로 전환하는 변경이 있다. 이번 검토는 그 변경을 덮어쓰지 않았다. **현재 코드의 `USE_GPT=true`는 API 경로를 켜며 구독 인증 전환이 아니다.** 아래의 API 키 등록 안내는 사용자가 별도 API 경로를 선택한 경우에만 적용한다.
- GitHub 연결의 `redirect_uri` 오류 때문에 원격 Variables/Secrets/실행 결과는 확인하지 못했다. 공개 여부는 사용자 확인에 근거한다. 로컬 인계 기록만 작성했으며 푸시·댓글 전송은 하지 않았다.


## 원문

- 요청: 사용자가 제공한 Codex Action 실패 로그의 원인을 조사하고 인계 기록을 남김. 자동화 설정 수정이나 원격 실행은 하지 않음.
- 결론: `openai/codex-action@v1`에 API 키가 빈 값으로 전달되어 인증 프록시가 시작되지 않은 정황이 매우 강함. Secret 미등록·이름/범위 오류·전달 누락 중 어느 원인인지는 GitHub 설정과 실패 실행의 커밋을 확인해야 확정 가능.

### 로그 근거와 원인

- 저장소 쓰기 권한 확인(admin), CLI 및 프록시 패키지 설치는 성공.
- `Check Responses API proxy status`, `Start Responses API proxy`, 서버 정보 파일 보호 단계는 모두 skipped.
- 이후 `Read server info`에서 `/home/runner/.codex/48814819241.json`을 찾지 못해 ENOENT 및 exit code 1 발생. `Run codex exec`는 실행되지 않음.
- 조회한 [공식 action.yml](https://github.com/openai/codex-action/blob/v1/action.yml)의 조건상 API 키 또는 명시적 GitHub OIDC 인증이 있어야 프록시를 시작한다. 인증 입력이 없어도 기존 프록시 재사용을 위해 검증을 통과할 수 있으며, prompt가 있으면 서버 정보 읽기를 시도한다. 따라서 `Validate authentication settings` 성공은 API 키 전달/유효성 확인 성공을 뜻하지 않는다.
- 현재 로컬 `.github/workflows/_agent.yml:118`은 `secrets.OPENAI_API_KEY`를 사용하며 `github-oidc: true`는 지정하지 않는다. `id-token: write`만으로 OIDC 인증이 켜지지는 않는다.
- 이는 애플리케이션 테스트 실패나 모델 답변 오류 이전의 초기화 장애다. 빈 JSON 파일을 수동으로 만들어 해결할 문제가 아니다.
- 주의: `@v1`은 이동 가능한 참조다. 위 공식 소스와 로컬 워크플로를 실패 당시 액션 SHA 및 저장소 커밋과 대조해야 한다.

### Claude가 이어서 확인할 사항

1. GitHub 저장소 Settings → Secrets and variables → Actions의 **Secrets**에 정확히 `OPENAI_API_KEY`가 등록되어 있는지 확인. Variables에만 등록하면 현재 참조로 읽을 수 없다. 값은 로그나 문서에 출력하지 않는다.
2. Organization Secret이면 이 저장소에 대한 접근 허용을 확인. Environment Secret이면 해당 job에 environment가 연결되어 있는지 확인한다. 현재 로컬 `_agent.yml`의 run job에는 environment 지정이 없다.
3. 실패 실행의 호출 경로에서 재사용 워크플로까지 Secret이 전달되는지 확인. 현재 로컬 `pipeline-plan.yml`, `pipeline-build.yml`의 `_agent.yml` 호출에는 이미 `secrets: inherit`가 있으므로 전달 설정이 전혀 없다고 단정하지 않는다.
4. 기존 `pipeline-preflight`를 수동 실행하면 Secret이 비어 있는지 확인할 수 있다. 이 검사는 키 유효성이나 모델 접근권을 검증하지 않으며, 실제 에이전트 job과 Secret 범위가 같아야 비교가 유효하다.
5. 재발 시 명확한 메시지를 받도록 GPT 실행 직전에 `OPENAI_API_KEY` 존재 검사 단계를 추가하는 방안을 검토한다. 현재 preflight는 `workflow_dispatch` 전용이라 모든 실행에 자동 적용되는 방어가 아니다. 이번 작업에서는 CI 설정을 수정하지 않았다.
6. 설정 보완 후 해당 파이프라인을 재실행해 프록시 시작, 서버 정보 읽기, `Run codex exec` 실행까지 확인한다. 이후 인증/모델 오류가 나타나면 별도로 조사한다.

### 검증 범위와 기록 위치

- 제공 로그, 로컬 워크플로/인계 생성 스크립트, 공식 액션 소스를 대조함. GitHub Secret 설정 및 실패 실행의 실제 커밋/SHA는 조회하지 않음. CI 재실행과 복구 확인은 미완료.
- 문서만 변경했으므로 애플리케이션 lint/test/build는 실행하지 않음. `git diff --check`로 문서 패치를 확인.
- `.ai-context.md`는 로컬에 없으며 실행 시 생성되는 파일이므로, `CLAUDE.md`가 참조하는 이 문서에 기록함. 로컬 기록이며 커밋·푸시·이슈 댓글 전송은 하지 않음. 원격 Claude 실행에 전달하려면 이 문서 변경을 해당 실행 브랜치에 반영하거나 인계 내용으로 제공해야 함.
