#!/usr/bin/env bash
# PC에서 Codex(ChatGPT 구독)로 '디자인대기' 기능을 자동 디자인한다.
#   파이프라인이 화면 기능에서 멈추며 '디자인대기' 라벨을 붙이면
#   → Codex가 Figma에 그리고 design/ 시안·인계 md를 만든다
#   → 이 스크립트가 커밋·푸시하고 이슈에 /계속 을 달아 개발을 이어 간다.
#
# 사용법 (Git Bash, 저장소 폴더에서):
#   bash .ai/codex-design.sh              # 대기 중인 이슈를 한 번 처리하고 끝
#   bash .ai/codex-design.sh --watch      # PC가 켜져 있는 동안 10분마다 확인 (Ctrl+C로 종료)
#   bash .ai/codex-design.sh --issue 12   # 이 이슈만 처리 (라벨 없어도)
# 환경 변수(선택):
#   CODEX_DESIGN_INTERVAL=600        --watch 확인 간격(초)
#   CODEX_DESIGN_AUTO_CONTINUE=false 푸시 후 /계속 을 달지 않고 알림만 (디자인을 직접 보고 넘기고 싶을 때)
#   CODEX_DESIGN_WORKTREE=경로        작업용 폴더 (기본: 저장소 옆 SW-Choice-design)
# 필요한 것: git, gh(저장소 주인 계정으로 gh auth login), codex(codex login, Figma MCP 연결)
set -euo pipefail

LABEL=디자인대기
INTERVAL="${CODEX_DESIGN_INTERVAL:-600}"
AUTO_CONTINUE="${CODEX_DESIGN_AUTO_CONTINUE:-true}"
REPO_DIR=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
WT="${CODEX_DESIGN_WORKTREE:-$(dirname "$REPO_DIR")/$(basename "$REPO_DIR")-design}"
LOG_DIR="$REPO_DIR/.git/codex-design"
mkdir -p "$LOG_DIR"
cd "$REPO_DIR"

need() { command -v "$1" >/dev/null 2>&1 || { echo "[중단] '$1'이(가) 없어요. $2"; exit 1; }; }
need git "Git을 설치하세요."
need gh "https://cli.github.com 에서 설치한 뒤 'gh auth login' 하세요."
need codex "Codex CLI를 설치한 뒤 'codex login' 하세요."
codex login status >/dev/null 2>&1 || { echo "[중단] 'codex login'이 필요해요."; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "[중단] 'gh auth login'이 필요해요."; exit 1; }
OWNER=$(gh repo view --json owner -q .owner.login)
ME=$(gh api user -q .login)
# /계속 은 저장소 주인이 단 댓글에만 반응한다.
[ "$OWNER" = "$ME" ] || { echo "[중단] gh가 저장소 주인($OWNER)이 아닌 $ME 계정이에요."; exit 1; }

# 두 개가 동시에 돌지 않게 한다(작업 스케줄러로 반복 실행할 때). --watch가 띄운 하위 실행은 잠금을 공유한다.
LOCK="$LOG_DIR/lock"
if [ -z "${CODEX_DESIGN_CHILD:-}" ]; then
  if ! mkdir "$LOCK" 2>/dev/null; then echo "이미 실행 중이에요 ($LOCK). 아니라면 그 폴더를 지우세요."; exit 0; fi
  trap 'rmdir "$LOCK" 2>/dev/null || true' EXIT
fi

# codex.exe 같은 Windows 프로그램에 넘길 경로 (Git Bash면 C:/... 형태)
native_path() { (cd "$1" && { pwd -W 2>/dev/null || pwd; }); }

fail() {
  local n="$1" msg="$2" log="${3:-}"
  echo "[실패] #$n: $msg"
  gh issue edit "$n" --remove-label "$LABEL" >/dev/null 2>&1 || true
  {
    echo "PC의 Codex 자동 디자인이 멈췄어요: $msg"
    if [ -n "$log" ] && [ -s "$log" ]; then
      echo; echo "<details><summary>Codex 마지막 답변</summary>"; echo; tail -c 3000 "$log"; echo; echo "</details>"
    fi
    echo
    echo "고친 뒤 \`$LABEL\` 라벨을 다시 붙이면 다시 시도해요. 직접 디자인했다면 푸시 후 \`/계속\`을 달아 주세요."
  } > "$LOG_DIR/fail-$n.md"
  gh issue comment "$n" --body-file "$LOG_DIR/fail-$n.md" >/dev/null || true
}

design_one() {
  local n="$1" br="auto/$1"
  local log="$LOG_DIR/codex-$n.txt"
  echo "== 이슈 #$n 디자인 시작 ($(date '+%F %T'))"

  git fetch -q origin "$br" 2>/dev/null || { fail "$n" "브랜치 $br 를 받지 못했어요."; return 0; }
  if git cat-file -e "origin/$br:design/handoff/$n.md" 2>/dev/null; then
    echo "이미 디자인 완료 표시(design/handoff/$n.md)가 있어 건너뛰어요."
    gh issue edit "$n" --remove-label "$LABEL" >/dev/null 2>&1 || true
    return 0
  fi
  git cat-file -e "origin/$br:docs/specs/$n.md" 2>/dev/null || { fail "$n" "확정 스펙(docs/specs/$n.md)이 브랜치에 없어요."; return 0; }

  # 내 작업 폴더는 건드리지 않고, 별도 작업 폴더(worktree)를 브랜치 최신으로 맞춘다.
  if ! git -C "$WT" rev-parse --git-dir >/dev/null 2>&1; then
    git worktree add -q --detach "$WT" "origin/$br" || { fail "$n" "작업 폴더($WT)를 만들지 못했어요."; return 0; }
  fi
  { git -C "$WT" checkout -q --detach "origin/$br" && git -C "$WT" reset -q --hard "origin/$br" && git -C "$WT" clean -qfd; } \
    || { fail "$n" "작업 폴더($WT)를 브랜치 최신으로 맞추지 못했어요."; return 0; }
  local base; base=$(git -C "$WT" rev-parse HEAD)

  local title; title=$(gh issue view "$n" --json title -q .title)
  cat > "$LOG_DIR/prompt-$n.md" <<EOF
이슈 #$n "$title"의 화면 디자인을 해 줘. 지금 폴더는 이미 auto/$n 브랜치의 최신 상태다.

.ai/roles/designer.md의 "Codex 절차"를 따른다. 단, 다음은 이 작업을 실행한 스크립트가 하므로 하지 않는다:
- 1번(브랜치 전환·git fetch), 6~7번(git commit, git push, 희수에게 알림)

규칙:
- docs/design.md 와 design/ 아래 파일만 만들거나 고친다. 다른 파일은 바꾸지 않는다.
- Figma에는 docs/design.md의 "Figma 파일" 링크 파일에만 그린다.
- 다 끝나면 design/handoff/$n.md 가 반드시 있어야 한다. 이 파일이 '디자인 완료' 표시다.
- Figma에 쓸 수 없거나, Figma 파일 링크가 없거나, 희수의 결정이 꼭 필요하면 design/handoff/$n.md 를 만들지 말고 마지막 답변에 이유를 짧게 적는다.
- 마지막 답변은 한국어로: 만든 Figma 페이지 링크, 만든 파일, 주의점.
EOF

  echo "Codex 실행 중... (기록: $log)"
  if ! codex exec -C "$(native_path "$WT")" --sandbox workspace-write -o "$(native_path "$LOG_DIR")/codex-$n.txt" - \
       < "$LOG_DIR/prompt-$n.md" > "$LOG_DIR/codex-$n.full.txt" 2>&1; then
    fail "$n" "Codex 실행이 오류로 끝났어요. 전체 기록: $LOG_DIR/codex-$n.full.txt" "$log"; return 0
  fi
  [ -f "$WT/design/handoff/$n.md" ] || { fail "$n" "Codex가 디자인 완료 표시(design/handoff/$n.md)를 만들지 않았어요." "$log"; return 0; }

  # 허용된 경로만 커밋하고, 나머지 변경은 버린다.
  git -C "$WT" add -A -- docs/design.md design || { fail "$n" "변경을 담지 못했어요." "$log"; return 0; }
  local dropped; dropped=$(git -C "$WT" status --porcelain -uall | grep -v '^[AMDR] ' || true)
  git -C "$WT" commit -q -m "designer: #$n 디자인 (Codex 자동)" -m "Refs #$n" || { fail "$n" "커밋하지 못했어요." "$log"; return 0; }
  git -C "$WT" cat-file -e "HEAD:design/handoff/$n.md" || { fail "$n" "커밋에 design/handoff/$n.md가 없어요." "$log"; return 0; }
  git -C "$WT" reset -q --hard HEAD; git -C "$WT" clean -qfd
  local sha; sha=$(git -C "$WT" rev-parse --short HEAD)

  # 그사이 브랜치가 바뀌었으면 덮어쓰지 않는다.
  git fetch -q origin "$br" || { fail "$n" "푸시 전 브랜치 확인에 실패했어요." "$log"; return 0; }
  [ "$(git rev-parse "origin/$br")" = "$base" ] || { fail "$n" "디자인하는 사이 $br 브랜치가 바뀌어 푸시하지 않았어요." "$log"; return 0; }
  git -C "$WT" push -q origin "HEAD:refs/heads/$br" || { fail "$n" "푸시에 실패했어요." "$log"; return 0; }
  gh issue edit "$n" --remove-label "$LABEL" >/dev/null 2>&1 || true

  # 디자인 대기를 건 빌드 실행이 아직 끝나지 않았으면 /계속 이 거절되므로 끝날 때까지 기다린다(최대 15분).
  local busy=1
  for _ in $(seq 1 30); do
    busy=$(gh run list --workflow pipeline-build.yml --limit 30 --json status,displayTitle \
      -q "[.[] | select(.status != \"completed\" and (.displayTitle | startswith(\"build #$n \")))] | length") || busy=1
    [ "$busy" = 0 ] && break
    sleep 30
  done
  [ "$busy" = 0 ] || AUTO_CONTINUE=false

  {
    if [ "$AUTO_CONTINUE" = true ]; then echo "/계속"; echo; fi
    echo "PC의 Codex가 디자인을 푸시했어요 (커밋 $sha)."
    [ -z "$dropped" ] || { echo; echo "허용 범위 밖이라 버린 변경:"; echo '```'; echo "$dropped"; echo '```'; }
    echo; echo "<details><summary>Codex 요약</summary>"; echo; tail -c 3000 "$log" 2>/dev/null || true; echo; echo "</details>"
    [ "$AUTO_CONTINUE" = true ] || { echo; echo "디자인을 확인한 뒤 \`/계속\`을 달면 개발이 시작돼요."; }
  } > "$LOG_DIR/done-$n.md"
  gh issue comment "$n" --body-file "$LOG_DIR/done-$n.md" >/dev/null
  echo "== 이슈 #$n 완료 (커밋 $sha)"
}

run_once() {
  local list
  list=$(gh issue list --label "$LABEL" --state open --json number -q '.[].number' | sort -n)
  [ -n "$list" ] || { echo "디자인을 기다리는 이슈가 없어요 ($(date '+%T'))."; return 0; }
  for n in $list; do design_one "$n"; done
}

case "${1:-}" in
  --issue) [[ "${2:-}" =~ ^[1-9][0-9]*$ ]] || { echo "이슈 번호를 주세요"; exit 1; }; design_one "$2" ;;
  # 확인마다 새 프로세스로 돌려, 중간 오류가 그냥 지나가지 않고 그 회차만 멈추게 한다.
  --watch) while true; do CODEX_DESIGN_CHILD=1 bash "$0" || echo "[경고] 이번 확인이 오류로 끝났어요."; sleep "$INTERVAL"; done ;;
  "") run_once ;;
  *) sed -n 2,16p "$0"; exit 1 ;;
esac
