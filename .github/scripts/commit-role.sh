#!/usr/bin/env bash
# 사용법: commit-role.sh <역할> <패치파일> <커밋메시지>
# 에이전트가 만든 변경(패치)을 깨끗한 체크아웃에 적용한 뒤, 그 역할에 허용된 경로만 커밋한다.
# 허용되지 않은 파일은 버리고 작업 요약(GITHUB_STEP_SUMMARY)에 적는다.
set -euo pipefail
ROLE="$1"; PATCH="$2"; MSG="$3"
SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/stdout}"

allowed() {
  local f="$1"
  case "$ROLE" in
    planner)
      case "$f" in docs/design.md|docs/specs/*) return 1;; docs/*) return 0;; esac ;;
    plan-reviewer)
      case "$f" in docs/design.md) return 1;; docs/*) return 0;; esac ;;
    designer)
      case "$f" in docs/design.md|design/*) return 0;; esac ;;
    qa)
      case "$f" in tests/acceptance/*) return 0;; esac ;;
    developer)
      case "$f" in
        docs/HANDOFF.md) return 0;;
        docs/*|tests/acceptance/*|.github/*|.ai/*|.claude/*|.codex/*|AGENTS.md|CLAUDE.md|*/AGENTS.md|*/CLAUDE.md|.ai-out/*|.ai-context.md) return 1;;
        *) return 0;;
      esac ;;
  esac
  return 1
}

if [ ! -s "$PATCH" ]; then
  echo "바뀐 파일이 없어 커밋하지 않았어요 ($ROLE)." >> "$SUMMARY"
  exit 0
fi

git -c core.hooksPath=/dev/null apply --index --whitespace=nowarn "$PATCH"
mapfile -d '' -t CHANGED < <(git diff --cached --name-only -z)
git reset -q

KEPT=0
DROPPED=()
for f in "${CHANGED[@]}"; do
  if allowed "$f"; then
    git add -A -- "$f"; KEPT=$((KEPT+1))
  else
    DROPPED+=("$f")
  fi
done

if [ ${#DROPPED[@]} -gt 0 ]; then
  {
    echo "### $ROLE 역할이 고칠 수 없는 파일이라 버린 변경"
    printf -- '- %s\n' "${DROPPED[@]}"
  } >> "$SUMMARY"
fi

if [ "$KEPT" -eq 0 ]; then
  echo "허용된 경로에 바뀐 파일이 없어 커밋하지 않았어요 ($ROLE)." >> "$SUMMARY"
  exit 0
fi

git -c core.hooksPath=/dev/null \
    -c user.name="ai-pipeline[$ROLE]" \
    -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
    commit -q -m "$MSG" ${TRAILER:+--trailer "$TRAILER"}
echo "커밋: $(git log -1 --format='%h %s')" >> "$SUMMARY"
