# SW-Choice용 Claude·GPT 자동화 v3.1

이 수정본은 첨부된 starter-kit-v3에 오케스트레이션 보완을 적용한 키트입니다.
SW-Choice 실제 소스, package.json, GitHub 설정은 제공되지 않아 확인하지 못했습니다.
사용자 PC 파일이나 GitHub 저장소는 직접 변경하지 않았습니다.

## 0. 지금 쓰는 방식: Claude Code 팀 세션 (vocals 방식)

2026-12-12부터 주 운영은 GitHub Actions가 아니라 **Claude Code 팀 세션**입니다([vocals](https://github.com/Yun-Jehyeok/vocals)와 같은 구조). 아래 1~10절의 Actions 파이프라인은 `auto` 라벨을 단 이슈에서만 도는 선택 기능으로 남아 있습니다.

### 어떻게 돌아가나

| 단계 | 누가 | 하는 일 |
|---|---|---|
| 접수 | 팀장(메인 세션) | 희수 요청을 GitHub 이슈로 만들고 순서를 알림 |
| 기획 | `planner` 에이전트 | 확정 스펙 `docs/specs/<번호>.md`, 완료 조건 |
| 인수 테스트 | `qa` 에이전트 | 이슈 브랜치 + draft PR(기준 `develop`), `tests/acceptance/<번호>-*` |
| 디자인 | `designer` 에이전트 | Figma·`docs/design.md`·`design/handoff/<번호>.md` |
| 개발 | `developer` 에이전트 | Figma 기준 구현, 인수 테스트 통과 |
| 판정 | `qa` 에이전트 | 실행 결과 + Figma 비교로 통과/반려. 반려면 개발이 고치고 다시 판정(최대 3차) |
| 마무리 | 팀장 | 회의록(이슈 댓글 + `docs/meetings/<번호>.md`) → ready → CI `test` 통과 확인 → **`develop`에 자동 merge** |

- 에이전트끼리 묻고 답할 일은 `[질문]`·`[보고]` 형식으로 팀장이 전달합니다. 희수에게는 돈·법·범위·승인 항목만 모아서 묻습니다.
- 규칙 파일: `.claude/rules/team.md`(팀 규칙), `.claude/skills/team-lead/SKILL.md`(팀장 절차), `.claude/agents/*.md`(역할), `.claude/hooks/`(역할별 파일 범위·push·merge 차단).
- 훅이 막는 것: 역할 밖 파일 수정, `main`·`develop` 직접 push·강제 push, 기준이 `develop`이 아닌 PR merge, 하네스 파일(`.claude/`·`.github/`·`.ai/`·`CLAUDE.md`·`AGENTS.md`)이 바뀐 PR의 자동 merge, 디자인 담당 밖의 Figma 쓰기.
- `main`(운영 배포)은 희수가 `develop → main` PR로 merge합니다.

### 일 시키는 법

- **PC**: VS Code의 Claude Code에서 이 저장소를 열고 새 대화를 시작한 뒤 말합니다.
- **휴대폰·클라우드**: claude.ai/code(또는 Claude Duet)에서 `HeesSoo/SW-Choice` 저장소로 새 세션을 열고 말합니다. PC가 꺼져 있어도 됩니다. 자세한 방법은 아래 0-1·0-2절.
- 예시
  - `팀장으로 docs/plans/publishing-v2.md 순서대로 퍼블리싱 재작업 진행해줘`
  - `팀장으로 재고 화면에 "부족만 보기" 버튼이 안 눌리는 버그 고쳐줘`
- `.claude/` 파일은 세션을 열 때 읽힙니다. 이 파일들을 바꾼 뒤에는 새 대화를 시작하세요.

### 처음 한 번 할 일

1. 이번 변경을 `develop`에 올립니다(희수가 커밋·푸시).
2. GitHub 기본 브랜치(Default branch)는 **`main`(운영)으로 둡니다.** `develop`은 테스트용이고, 희수가 `develop`에서 확인한 뒤 `main`으로 merge합니다. 클라우드 세션은 보통 기본 브랜치(`main`)에서 시작하므로, 팀 설정(`.claude/`)을 바꾼 뒤에는 `develop` → `main` merge까지 해야 세션에 반영됩니다. 급하면 세션을 열 때 "develop 브랜치에서 시작해"라고 말하세요.
3. Settings → Branches(또는 Rules) → `main` 보호 규칙: PR 필수, 승인 1명(희수). `develop` 보호 규칙: PR 필수, 필수 검사 `test`, 승인 필요 없음(팀장이 자동 merge하므로).
4. claude.ai → 설정 → 커넥터에서 **GitHub**과 **Figma**가 연결돼 있는지 확인합니다(PC에는 `gh`가 없어 팀장이 GitHub 커넥터로 이슈·PR·merge를 합니다. 클라우드 세션은 커넥터가 없으면 `gh api`를 씁니다).
5. Figma 파일은 Starter 요금제라 페이지가 3개까지입니다. 지금 3개를 다 쓰고 있으니 페이지를 새로 만들지 마세요(에이전트 규칙에도 적어 두었습니다).
6. Actions → **setup-labels**를 한 번 실행해 `팀대기`·`팀시작`·`퍼블리싱` 라벨을 만듭니다(없어도 이슈에 붙이면 회색 라벨로 생기지만 설명이 빠집니다).

### 0-1. 클라우드 세션으로 돌리기 (PC 대신)

팀 세션은 PC의 VS Code가 아니어도 claude.ai/code 클라우드 세션(휴대폰 포함)에서 똑같이 돕니다. 저장소에 들어 있는 `.claude/`(팀 규칙·에이전트·훅·스킬)와 `CLAUDE.md`를 클라우드 세션이 그대로 읽기 때문입니다. PC 전용이던 것은 아래처럼 바꿨습니다.

| PC에서 하던 것 | 클라우드에서 |
|---|---|
| GitHub 커넥터로 이슈·PR·merge | 커넥터가 있으면 같고, 없으면 `gh api`(REST). `gh pr`·`gh issue`는 클라우드에서 막혀 있습니다. 명령 표는 `.claude/rules/team.md` "클라우드 세션" |
| 희수가 직접 push | 세션이 이슈 브랜치에 push합니다(컨테이너가 끝나면 사라지므로). `main`·`develop` 직접 push는 여전히 훅이 막습니다 |
| `node_modules`가 PC에 있음 | 세션 시작 훅이 `npm ci`로 설치합니다 |
| `.env.local`(DB 연결) | 클라우드에는 넣지 않습니다. DB가 필요한 테스트는 건너뛰고, 화면 실행 확인은 "확인 못 함"으로 남습니다 |
| `bash .ai/codex-design.sh --watch`(PC Codex 디자인 대기) | 쓰지 않습니다. 팀 세션은 `designer` 에이전트(Claude)가 Figma 커넥터로 디자인합니다. Actions 파이프라인을 쓸 때도 Variables `DESIGN_AGENT`를 비워 두세요 |
| Codex PR 리뷰 | 그대로 씁니다(OpenAI 서버에서 돌아 PC 불필요). 팀장이 merge 전에 Codex 리뷰가 달려 있으면 읽고 높은 지적은 개발에게 돌려보냅니다. 리뷰를 기다리느라 멈추지는 않습니다 |

처음 한 번 (claude.ai/code → 환경 설정):

1. 기본 브랜치는 `main` 그대로 둡니다(위 2번). 클라우드 세션과 루틴은 `main`에서 시작하고, 세션 시작 훅이 "이슈 브랜치는 `origin/develop`에서 딴다"고 알려 줍니다. `main`의 `.claude/`가 `develop`보다 오래됐으면 세션을 열 때 "develop 브랜치에서 시작해"라고 말하세요.
2. 환경(Environment)을 하나 만들고 이름을 `SW-Choice`로 합니다.
   - 네트워크: **Limited + 패키지 매니저 허용**(기본값)이면 충분합니다. GitHub은 별도 프록시로 연결됩니다.
   - 설정 스크립트(Setup script): 비워 둬도 됩니다. 세션이 시작될 때 팀 훅(`.claude/hooks/session-start.mjs`)이 `node_modules`가 없으면 `npm ci`를 실행합니다(세션마다 1~2분). 설정 스크립트는 저장소를 받기 전에 도는 경우가 있어, 저장소 폴더 위치를 확인하기 전에는 `npm ci`를 넣지 않았습니다.
   - 환경 변수: 넣지 않습니다. 특히 `MONGODB_URI`·`LOGIN_PASSWORD` 같은 운영 값은 넣지 마세요(환경을 쓰는 누구나 값을 읽을 수 있습니다).
3. 세션에는 **SW-Choice 저장소 하나만** 붙입니다. 저장소를 여러 개 붙이면 팀 훅(역할 범위·push·merge 차단)이 꺼집니다.

일 시키기: 세션을 열고 `팀장으로 #NN 진행해줘` 또는 `팀장으로 팀대기 이슈 순서대로 하나 진행해줘`. 세션 하나에 이슈 하나가 기본입니다. 끝날 때 팀장이 이슈에 인계 회의록을 남기므로 다음 세션이 이어 받습니다.

### 0-2. 루틴으로 자동 반복하기 (사람이 세션을 열지 않아도)

claude.ai/code → Routines(또는 Claude Code에서 `/schedule`)에서 만듭니다. 루틴은 매번 새 클라우드 세션을 열어 지시문대로 일하고, 승인 창 없이 끝까지 돕니다. 희수의 구독 사용량을 씁니다.

| 루틴 | 실행 조건 | 지시문(루틴 프롬프트에 그대로) |
|---|---|---|
| 다음 이슈 | 일정: 하루 1~2번(예: 매일 13:17, 정각은 피함. 1시간보다 자주는 안 됨) | `develop 브랜치로 바꾸고 .claude/routines/next-issue.md를 읽고 그대로 따라줘.` |
| 바로 시작 | GitHub 이벤트: 이슈(라벨 추가) | `develop 브랜치로 바꾸고 .claude/routines/issue-labeled.md를 읽고 그대로 따라줘.` |

- 두 루틴 모두 저장소 `HeesSoo/SW-Choice` 하나, 환경 `SW-Choice`, 커넥터 **GitHub·Figma**를 고릅니다.
- 휴대폰에서: 이슈에 `팀대기` 라벨 + 본문 맨 위 `순서: N`을 적어 두면 "다음 이슈" 루틴이 순서대로 하나씩 합니다. 바로 시키려면 `팀시작` 라벨을 붙입니다.
- 멈춤: PM 결정이 필요하면 이슈에 질문 댓글과 `needs-pm` 라벨이 붙고 그 이슈에서 멈춥니다. 답을 댓글로 달고 `needs-pm`을 뗀 뒤 `팀시작`을 붙이면 이어 갑니다. 루틴 자체를 멈추려면 Routines 화면에서 끕니다.
- 동시에 두 이슈를 하지 않습니다(같은 공통 파일을 고칠 수 있어서). `진행중` 라벨이 있으면 루틴은 그 이슈를 이어서 합니다.
- `auto` 라벨 이슈(Actions 파이프라인, #5~#15)는 루틴이 건드리지 않습니다. 같은 화면을 두 방식이 동시에 고치지 않게, 팀 세션으로 할 이슈에는 `auto`를 붙이지 마세요.
- 확인 못 한 것: 루틴의 GitHub 이벤트가 "라벨 추가"만 골라 받을 수 있는지는 화면에서 확인하세요. 모든 이슈 이벤트로 실행되더라도 지시문이 `팀시작` 라벨이 아니면 바로 끝내지만, 실행 한 번마다 사용량이 조금 듭니다. Claude Duet에서 같은 일을 할 때는 위 지시문 한 줄을 그대로 쓰면 되지만, Duet의 일정 기능 이름·설정 화면은 공식 문서에서 확인하지 못했습니다.

### 사용량(크레딧)

- 팀 세션은 희수의 Claude 구독 사용 한도를 씁니다(claude.ai·Claude Code·Claude Duet이 같은 한도를 나눠 씀). 에이전트 4개가 각자 일하므로 한 이슈에 드는 양이 큽니다.
- Claude Duet 전용 크레딧을 Claude Code보다 먼저 쓰게 하는 설정은 없습니다(2026-12-12 Claude 도움말 기준). 저장소 설정으로 바꿀 수 있는 부분이 아닙니다.

## 1. 확정 모델

| 담당 | 모델 ID | 추론 수준 |
|---|---|---|
| GPT 기획·QA·v0.1 개발 | `gpt-6-astra` | `medium` |
| Claude 기획 확정·디자인·v0.1 이후 개발 | `claude-opus-5-5` | `high` |

GPT는 사용자가 마지막으로 선택한 **6 Astra Medium**입니다. 6.2가 아닙니다.
`.ai/models.json`에 지정했습니다. 자동으로 더 비싼 모델로 전환하는 로직을 추가하지 않았습니다.
실행 계정이 이 모델에 접근할 수 있어야 합니다. 이름·형식 검사는 실제 계정 접근권 검사와 다릅니다.

모델 변경 우선순위:
1. GitHub Variables의 `GPT_MODEL`, `GPT_EFFORT`, `CLAUDE_MODEL`, `CLAUDE_EFFORT`
2. `.ai/models.json`의 `roles`에 해당 역할/제공자 설정
3. 같은 파일의 `defaults`

기존 Variables가 있다면 파일 설정을 덮어씁니다. 원하지 않는 이전 모델 변수를 지우세요.
역할별 설정 예시(별도 비용 전환 없이 필요할 때 직접 수정):

```json
"roles": {
  "qa": {
    "gpt": { "model": "gpt-6-astra", "effort": "high" }
  }
}
```

현재 배포 기본값은 모든 GPT 역할 medium, 모든 Claude 역할 high입니다.
`max_turns`는 추론 수준과 다른 작업 횟수 제한입니다.

## 2. 오케스트레이션 설치란?

별도 서버나 오케스트레이션 제품을 설치하지 않습니다.
**GitHub Actions 워크플로 + Python/Bash 스크립트**가 중재자입니다.
프로그램이 순서·결과 전달·검사·재시도·중단을 관리하고 두 AI가 맡은 작업을 수행합니다.
Python·Node·gh는 GitHub-hosted Ubuntu runner에서 제공/설정합니다. 이 키트를 쓰기 위해 PC에 Python을 설치할 필요는 없습니다.
Claude 구독 토큰 생성에는 기존 가이드의 Claude Code 설치·로그인이 필요합니다.

## 3. 기존 SW-Choice 저장소에 반영

1. 진행 중인 자동화가 있으면 `/멈춤`을 남기고 현재 실행이 끝나는 것을 확인합니다.
2. Git에서 작업 브랜치를 만들고 현재 변경을 보존합니다.
3. ZIP의 `starter-kit-v3.1` 폴더를 엽니다. 그 **안의 파일들**을 대상 저장소 최상위에 반영합니다.
4. `.github/`, `.ai/`의 변경분을 반영합니다. 기존에 자체 CI가 있다면 `ci.yml`을 비교해서 기존 검사를 유지하며 합치세요. 사용자 정의 자동화는 삭제하지 않습니다.
5. `CLAUDE.md`, `AGENTS.md`, `.gitignore`는 기존 내용을 보존하며 병합합니다.
6. `docs/`, `design/`, `tests/acceptance/`는 원본 키트의 기본 문서입니다. 이미 실제 프로젝트 내용이 들어 있다면 덮어쓰지 않습니다.
7. `.ai/checks.json`을 실제 프로젝트에 맞춥니다(다음 절).
8. 변경을 PR로 올립니다. 기존 하네스 보호 CI가 켜져 있으면 `harness` 라벨을 붙입니다.
9. 확인 후 main에 반영합니다. 현재 키트는 **기본 브랜치 main, 개인 소유 저장소**를 전제로 합니다. 조직 저장소의 명령 권한 규칙은 따로 바꿔야 합니다.

ZIP의 `CHANGES.patch`는 첨부한 원본 키트 대비 변경 내역입니다. 이미 파일을 개인화했다면 무조건 적용하지 말고 비교용으로 사용하세요.

## 4. 실제 프로젝트 검사 명령 맞추기

기본 `.ai/checks.json`:

```json
{
  "working_directory": ".",
  "install": ["npm", "ci"],
  "checks": [
    {"name": "lint", "command": ["npm", "run", "lint"]},
    {"name": "test", "command": ["npm", "test"]},
    {"name": "build", "command": ["npm", "run", "build"]}
  ],
  "timeout_seconds": 900
}
```

- `npm ci`에는 package-lock.json이 필요합니다. 기존 프로젝트가 pnpm/yarn이면 설치 명령·검사 명령과 runner의 패키지 매니저 준비 단계도 변경해야 합니다. 이 키트가 pnpm/yarn을 자동 설치하지는 않습니다.
- Vitest가 watch 모드에 들어가는 구성이라면 `test` 명령을 `["npm","test","--","--run"]`으로 바꾸세요.
- Jest·Node 내장 테스트에는 Vitest의 `--run` 옵션을 그대로 붙이지 않습니다.
- Next.js에 lint 스크립트가 없다면 해당 버전과 프로젝트에 맞는 lint 명령을 먼저 구성하세요. 성공으로 가장하는 빈 명령을 만들지 않습니다.
- 앱이 하위 폴더에 있으면 `working_directory`를 바꿉니다. 모노레포 전체 설치/검사가 필요하면 루트 명령을 쓰세요.
- 테스트 스크립트가 `tests/acceptance/`를 실제로 실행하는지 확인해야 합니다.
- 빌드에 환경 변수나 테스트 DB가 필요하면 workflow의 **검사 단계**에 필요한 테스트용 값만 설정하세요. 현재 키트에는 서비스별 DB/배포 설정이 없습니다.
- 일반 기능 검사는 package.json이 없으면 실패합니다. package.json 자체가 없는 문서 전용 저장소에서는 CI가 앱 검사를 명시적으로 생략합니다.

SW-Choice의 package.json을 확인하지 못했으므로 이 단계는 아직 사용자 프로젝트에 맞춰 검증되지 않았습니다.

## 5. GitHub에서 처음 한 번 할 일

기존 v3 설정을 했다면 그대로 재사용합니다.

### Secrets

Settings → Secrets and variables → Actions → Secrets:
- `OPENAI_API_KEY`: `USE_GPT=true`일 때만 필요. 미설정이면 GPT 역할도 Claude가 맡습니다(현재 기본).
- `CLAUDE_CODE_OAUTH_TOKEN`
- `CODEX_REVIEW_TOKEN` (선택): merge 대기 PR에 `@codex review`를 희수 계정 이름으로 자동으로 달기 위한 토큰. GitHub → Settings → Developer settings → Fine-grained tokens에서 저장소는 SW-Choice만, 권한은 Pull requests: Read and write만 주고 만료일을 정해 만듭니다. 없으면 Actions 봇 이름으로 다는데, Codex가 봇 댓글에 반응하는지는 문서에 없습니다.

Claude GitHub 앱도 해당 저장소에 설치되어 있어야 합니다.
ChatGPT 구독과 OpenAI API 요금은 별도이며, 자동화가 실행될 때 API 비용이 발생합니다.

### 권한과 브랜치

**기준 브랜치는 `develop`**: 자동화는 기능 PR을 `develop`으로 merge합니다(Variables `BASE_BRANCH`로 바꿀 수 있고, 비우면 `develop`). 저장소 기본 브랜치는 `main`(운영)으로 두고, 희수가 `develop`에서 확인한 뒤 `develop` → `main` PR로 올립니다.
1. `main`에서 `develop` 브랜치를 만들어 푸시합니다(`git switch -c develop && git push -u origin develop`).
2. 기본 브랜치는 `main` 그대로 둡니다. 다만 이슈 라벨·댓글·대기열 같은 이벤트 워크플로는 **`main`에 있는 워크플로 파일**로 실행됩니다. 그래서 자동화 설정(`.github/`, `.ai/`) 변경은 `develop`에 merge한 뒤 `main`까지 올려야 이벤트 실행에 반영됩니다. 작업 실행(build)과 대기열 스크립트는 `develop`의 파일을 씁니다.
3. Settings → Branches에서 `develop`에도 보호 규칙을 겁니다(PR 경유, 필수 검사 `test`, 자동 merge를 쓰려면 사람 승인 필수는 끔). `main`은 사람 승인 필수로 더 엄격하게 둬도 됩니다.
4. Vercel 등 배포가 `main`에 연결돼 있으면 기능 merge는 운영 배포를 일으키지 않고, `develop`은 미리보기 배포만 됩니다.
5. 릴리스: GitHub에서 `develop` → `main` PR을 만들어 검사 통과 후 merge합니다. 자동화 설정이 바뀐 릴리스면 `harness` 라벨을 붙입니다.


- Settings → Actions → General: Read and write permissions, PR 생성 허용.
- main 보호: PR 경유, 필수 검사 `test`. 완전 자동 merge를 원하면 사람의 승인 필수 규칙과 충돌하지 않아야 합니다.
- 자동 merge는 기존 Vercel/GitHub 배포와 연결돼 있으면 운영 배포를 일으킬 수 있습니다. 이 키트 자체는 배포를 추가하지 않습니다.
- merge 방식은 squash이며 저장소에서 허용되어야 합니다.

### Variables (선택)

- `HUMAN_APPROVAL`: `true`면 서비스 기획에서 `/승인`을 기다립니다. merge는 기준 브랜치가 `develop`이면 이 값과 관계없이 **항상 자동**(기능 PR은 QA·검사·Codex 리뷰 통과 후)이고, 기준 브랜치가 `main`일 때만 `true`면 희수의 수동 merge를 기다립니다.
- `CODEX_REVIEW`: 미등록(기본)이면 Codex 리뷰 없이 QA·검사 통과 후 회의록을 남기고 merge합니다. `required`면 merge 전에 Codex 리뷰를 기다립니다(Codex 환경·토큰 필요).
- `CODEX_REVIEW_WAIT_MIN`: Codex 리뷰를 기다리는 시간(분, 기본 20). 넘기면 merge하지 않고 알립니다.
- `MAX_FEATURES`: 미등록 또는 `0`이면 기능 수 제한 없음(기본). 숫자를 넣으면 그 개수를 넘는 기획은 잘라내지 않고 멈춥니다.
- `MAX_ROUNDS`: 기본 3. 1차 구현을 포함한 총 회차입니다.
- `DESIGN_AGENT`: 미등록(기본)이면 Claude가 멈추지 않고 HTML 시안을 만듭니다. `codex`면 디자인 단계에서 멈추고 PC의 Codex 디자인을 기다립니다.
- `USE_GPT`: `true`면 원래 분담대로 GPT를 씁니다. 이 경로는 OpenAI API 키(구독과 별도 과금)를 쓰며 ChatGPT 구독으로 전환되지 않습니다. 미등록이면 모든 역할을 Claude가 맡습니다.
- 모델 변수는 1절 참고. 미등록이면 파일에 적힌 확정 모델 사용.

### GPT(Codex) PR 리뷰 — ChatGPT 구독 사용

Actions 파이프라인 안에서는 GPT를 구독으로 실행할 수 없습니다. 파이프라인이 쓰는 codex-action은 API 키(별도 과금) 경로이고, Codex 계정 인증 CI는 OpenAI 공식 지침상 공개 저장소에서 쓰지 않습니다.
대신 ChatGPT 구독에 포함된 Codex 코드 리뷰로 파이프라인 PR을 독립 검토합니다. OpenAI 서버에서 실행되며 API 키나 PC가 필요 없습니다.

1. ChatGPT의 Codex에서 GitHub를 연결하고 이 저장소를 추가합니다.
2. https://chatgpt.com/settings/code-review 에서 이 저장소의 코드 리뷰를 켜고 자동 리뷰를 All PRs로 설정합니다.
3. **Codex 클라우드 환경을 만듭니다**: https://chatgpt.com/codex/cloud/settings/environments 에서 SW-Choice 환경 생성. 없으면 `@codex review`에 "create an environment for this repo"라고만 답하고 리뷰하지 않습니다.
4. 기준 브랜치가 `develop`이면(또는 `HUMAN_APPROVAL`이 꺼져 있으면) 파이프라인이 Codex 리뷰를 요청하고 기다렸다가, 지적이 없으면 merge하고 지적(줄별 코멘트·P0/P1)이 있으면 Claude가 다음 차례에 고칩니다. 기준 브랜치가 `main`이고 `HUMAN_APPROVAL=true`면 리뷰 요청만 하고 희수가 merge합니다.
5. 파이프라인이 QA·검사를 통과한 PR을 merge 대기로 둘 때 `@codex review` 댓글을 자동으로 답니다(`CODEX_REVIEW_TOKEN` 참고). 리뷰가 안 달리면 직접 답니다. 자동 리뷰(All PRs)도 켜 두면 리뷰가 두 번 달릴 수 있으니, 그러면 한쪽을 끕니다. 리뷰 기준은 `AGENTS.md`의 Code Review Rules입니다.

확인 필요: 봇이 초안(draft)으로 만든 PR에도 자동 리뷰가 붙는지는 문서에 없어 첫 PR에서 확인합니다.

### Codex 디자인 (Figma) — PC에서

`화면` 라벨 기능은 스펙과 인수 테스트를 만든 뒤 멈추고 이슈에 안내 댓글을 답니다. 구독 Codex는 Actions에서 돌 수 없어서 이 단계만 PC에서 합니다.

처음 한 번:
1. PC에 Codex 앱이나 CLI를 설치하고 ChatGPT 계정으로 로그인합니다.
2. Figma 원격 MCP 서버를 연결합니다. 데스크톱(로컬) MCP 서버로는 Figma에 쓸 수 없으니 원격 서버여야 합니다.
   - Codex CLI: `codex mcp add figma --url https://mcp.figma.com/mcp` → 안내대로 Figma 로그인·접근 허용. CLI 방식은 Figma 스킬이 설치되지 않으므로, Figma가 권하는 `figma-use` 스킬을 따로 설치하면 쓰기가 더 안정적입니다.
   - ChatGPT 데스크톱 앱: 왼쪽 위 **Plugins** → Figma → **Install Figma** → **Allow access**.
   - 확인: Codex에게 "Figma `whoami` 실행해 줘"라고 해서 계정과 좌석(seat)이 나오면 연결된 것입니다.
3. Figma에 디자인 파일을 하나 만들고 링크를 `docs/design.md`의 "Figma 파일"에 적어 main에 반영합니다.
4. Figma에 쓰기(write to canvas)는 **Professional 이상 요금제의 Full seat**와 그 파일의 편집 권한이 필요합니다. 무료(Starter)는 Figma 문서의 쓰기 지원 대상에 없습니다. Professional Full seat 기준 Figma에서 읽어 오는 호출은 하루 200회·분당 10회까지입니다.

**자동으로 (권장)** — PC가 켜져 있는 동안 Codex가 알아서 디자인하고 푸시합니다.
1. 처음 한 번: GitHub CLI 설치(`winget install GitHub.cli`) 후 `gh auth login`(저장소 주인 계정), Codex CLI 설치 후 `codex login`(ChatGPT 계정), 위의 Figma 연결.
2. Actions → setup-labels를 한 번 실행해 `디자인대기` 라벨을 만듭니다.
3. 첫 시험은 직접 봅니다: 디자인 대기 이슈가 생기면 Git Bash에서 `bash .ai/codex-design.sh --issue N`. Codex가 Figma에 그리고 `design/handoff/N.md`까지 만들면 스크립트가 커밋·푸시하고 이슈에 `/계속`을 답니다.
4. 이후: PC를 켤 때 `bash .ai/codex-design.sh --watch`를 켜 두면 10분마다 `디자인대기` 이슈를 찾아 처리합니다. 디자인을 직접 보고 넘기고 싶으면 `CODEX_DESIGN_AUTO_CONTINUE=false`로 실행합니다(푸시만 하고 `/계속`은 희수가).

스크립트가 하는 일: 내 작업 폴더는 건드리지 않고 옆 폴더(`SW-Choice-design`)에서 작업, `docs/design.md`와 `design/`만 커밋(나머지 변경은 버리고 댓글에 적음), 그사이 브랜치가 바뀌었으면 푸시하지 않음, 실패하면 이슈에 이유를 남기고 라벨을 떼서 반복 실패하지 않음(라벨을 다시 붙이면 재시도). 기록은 `.git/codex-design/`에 남습니다.

주의: Codex가 사람 없이 실행될 때(`codex exec`) Figma 도구 호출을 승인 대기로 막는지는 OpenAI 문서에 나와 있지 않습니다. 첫 시험에서 "승인이 필요하다"며 멈추면 `~/.codex/config.toml`의 Figma 서버 설정에서 도구 승인 방식을 자동으로 바꿔야 합니다.

**직접 (수동)**
1. 이슈에 "Codex 디자인을 기다려요" 댓글이 달리면 PC의 Codex에게 "이슈 #N 디자인 해줘. `.ai/roles/designer.md`의 Codex 절차를 따르고 `auto/N` 브랜치에 푸시해."라고 시킵니다.
2. Codex가 Figma 화면, `design/screens/` 시안, `design/handoff/N.md`를 푸시하면 이슈에 `/계속`을 답니다(휴대폰 가능). 스펙·인수 테스트는 다시 만들지 않고 개발부터 이어 갑니다.

### 휴대폰으로 운영하기 (PC 꺼져 있어도 됨)

Claude 실행은 GitHub 서버, Codex 리뷰는 OpenAI 서버에서 돌기 때문에 GitHub 모바일 앱만 있으면 됩니다.

| 할 일 | 휴대폰에서 하는 것 |
|---|---|
| 새 기능 요청 | 이슈 작성 → `auto` 라벨(서비스 단위면 `서비스`도) |
| 기획 확인 | 이슈 댓글 `/승인` 또는 `/다시 (고칠 점)` |
| 화면 디자인 | 이 단계만 PC의 Codex로(위 절). 푸시 후 휴대폰에서 `/계속` |
| 리뷰·merge | 기준 브랜치가 `develop`이면 할 일 없음: Codex 리뷰 요청·반영·develop merge·다음 기능까지 자동. 배포는 희수가 `develop` → `main` PR로 |
| 리뷰 직접 반영 | (`true`일 때) merge하지 말고 **기능 이슈**에 `/계속` → Claude가 PR의 희수·Codex 코드 리뷰를 읽고 다시 개발·QA |
| 멈췄을 때 | 실제 오류·질문·Codex 무응답일 때만 이슈에 안내가 달립니다. 해결 후 `/계속` |
| 멈추기 | 기능 이슈에 `/멈춤` |

- 명령은 저장소 주인(희수) 계정으로 달아야 동작합니다.
- 다음 차례 Claude가 읽는 코드 리뷰는 저장소 주인과 Codex 봇이 쓴 것만입니다(공개 저장소라 다른 사람의 리뷰는 넣지 않음). 일반 PR 댓글은 기존처럼 최근 20개를 읽습니다.
- Codex가 고칠 점을 남긴 PR을 merge하지 않고 `/계속`하면 같은 브랜치에서 이어서 고칩니다.

### 실행 순서

1. **Actions → setup-labels → Run workflow**: 새 `진행중` 라벨까지 만듭니다.
2. **Actions → pipeline-preflight → Run workflow**: 모델 설정, Secret 등록 유무, 기본 검사 명령을 확인합니다. AI를 호출하지 않습니다.
3. preflight 통과 후 Issues → New issue → 서비스 만들기.
4. 처음에는 기존 서비스 전체 교체 대신 작은 리메이크 범위 한 개로 실제 호출·검사·merge까지 확인합니다.

preflight는 토큰이 만료되지 않았는지, API에 모델 접근권이 있는지까지 확인하지 않습니다. 최초 AI 실행에서 확인됩니다.

## 6. 실제 요청 예시

> 기존 SW-Choice의 상품 목록 화면을 리메이크해줘.
> 먼저 기존 기능·라우트·데이터 구조와 테스트를 분석해줘.
> 기존 API와 데이터 구조, 로그인 흐름은 유지하고 목록 UI와 컴포넌트 구조만 개선해줘.
> 새 프로젝트로 초기화하지 말고 기존 코드를 수정해줘.
> 기능별 완료 조건을 정하고 인수 테스트·lint·build로 검증해줘.
> DB 변경, 결제 추가, 자동화 설정 변경은 이번 범위에서 제외해줘.

## 7. 중재자가 하는 일 / 확인하는 곳

| 단계 | 관리 파일 | 확인 위치 |
|---|---|---|
| 서비스 기획·검토·기능 생성 | pipeline-plan.yml | Actions, 서비스 이슈 |
| 역할 실행·모델 지정·결과 계약 검증 | _agent.yml, orchestrator.py | 각 job, 이슈 인계 댓글, artifact |
| 기능 개발·실행 검사·QA·재시도 | pipeline-build.yml | Actions, 기능 이슈, PR |
| 다음 기능 선택·실행 예약·실패 알림 | pipeline-queue.yml, queue.py | Actions, 진행중/대기/needs-pm 라벨 |
| 중단·재개 | pipeline-control.yml | 이슈 명령과 댓글 |
| 최종 검사·커밋 확인·merge | ci.yml, finish-pr.sh | PR 검사, Actions |

각 역할 결과는 `status`, `summary`, `questions`, `features`의 JSON 계약을 따릅니다.
- `completed`: 역할 작업 완료(그 자체로 merge 허가는 아님).
- `changes_requested`: QA가 수정 요청.
- `blocked`: 사용자 판단 또는 필요한 정보가 없어 중단.

이슈 댓글에 역할·모드·회차·모델·실행 링크·기준 커밋·보고서를 남깁니다.
검사 JSON에는 실제 exit code와 검사 대상 SHA가 있습니다. AI가 통과라 답해도 검사가 실패했거나 커밋이 다르면 통과시키지 않습니다.
원본의 단순 첫 줄 "판정: 통과" 문자열을 merge 근거로 삼지 않습니다.
artifact는 기본 14일 보존되고 이슈 인계 기록은 이슈에 남습니다.

## 8. 중단과 재개

- `/멈춤`: 현재 AI 프로세스를 즉시 종료하는 기능은 아닙니다. 이후 merge/다음 기능을 보류합니다.
- 기능 이슈의 `/계속`: 현재 실행 중이면 중복 시작하지 않습니다. 완료된 실행이면 1차부터 재검증합니다. 내부 AI 대화창의 정확한 중간 지점 복원은 아닙니다.
- 서비스 이슈의 `/승인` 또는 `/계속`: 기획 확정 재개. 이미 기획 PR이 merge됐다면 대기열 재개.
- `/다시 (수정 사항)`: 기능 이슈 생성 전 기획 재작성. 생성 후에는 기존 기능 이슈를 수정합니다.
- 기능 생성 도중 실패해도 `서비스 번호 + 기능 순번` 표식으로 기존 이슈를 재사용합니다. 이미 확정된 기능 내용이 바뀌면 중단합니다.
- 반복 한도 도달 후 `/계속`은 새 1차를 시작하므로 추가 API 비용이 발생합니다.
- 수동으로 workflow를 취소하면 완료 감시 workflow가 needs-pm을 남깁니다.

워크플로 전체를 하나씩 처리합니다. 여러 서비스 요청을 동시에 몰아서 넣기보다 한 서비스씩 진행하세요. GitHub concurrency에는 대기 실행 수 제한이 있어, 취소된 요청은 Actions와 needs-pm을 확인하고 재개해야 합니다.

## 9. 확인한 범위와 남은 검증

로컬에서 중재자 회귀 테스트 24개, actionlint 워크플로 검사, 셸 문법 검사를 실행했습니다.
검사 실패/다른 SHA/반복 한도/blocked 결과/모델 설정/기능 중복 생성/대기열 예약 등을 확인했습니다.

아직 확인하지 않은 것:
- 실제 GitHub API 이벤트 순서와 저장소 권한으로 끝까지 실행
- 사용자 API 키·Claude 구독의 모델 접근권과 사용 한도
- SW-Choice의 의존성 설치·테스트·빌드·배포
- 기존 커스텀 워크플로와 병합 후 호환성

완전 자동 개발은 기능의 실제 품질까지 보장하지 않습니다. 인수 테스트의 범위와 실제 앱 동작 검증이 필요합니다.
브랜치 보호 검사 실패 시 검사를 없애서 통과시키지 말고 로그와 실제 검사 명령을 확인하세요.

## 10. 모델 설정 참고

- https://developers.openai.com/api/docs/models/gpt-6-astra
- https://code.claude.com/docs/en/model-config
- https://github.com/openai/codex-action/blob/v1/action.yml
- https://code.claude.com/docs/en/cli-reference

원본 역할 분담(v0.1은 GPT 개발, 이후 Claude 개발)은 유지했습니다.
모델 선택과 오케스트레이션은 별개입니다. 중재자는 정해진 두 모델을 호출하며 세 번째 AI를 추가하지 않습니다.
