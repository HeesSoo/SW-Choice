#!/usr/bin/env bash
# 사용법: finish-pr.sh <이슈번호> <PR번호> <브랜치> <다음기능스크립트>
# QA를 통과한 PR을 마무리한다.
#  - 승인 스위치(HUMAN_APPROVAL=true)가 켜져 있거나 멈춤 요청이 있으면: PR을 검토 가능 상태로 두고 희수에게 알린다.
#  - 아니면: 검사(ci.yml의 test)를 돌려 통과하면 merge하고 다음 기능을 시작한다.
# 필요한 환경 변수: GH_TOKEN, GH_REPO, HUMAN_APPROVAL (선택: CODEX_REVIEW_TOKEN)
set -euo pipefail
N="$1"; PR="$2"; BR="$3"; NEXT_SCRIPT="$4"
R="$GH_REPO"
RUN_URL="${GITHUB_SERVER_URL:-https://github.com}/$R/actions/runs/${GITHUB_RUN_ID:-0}"
stop() {
  gh issue edit "$N" --add-label needs-pm
  gh issue comment "$N" --body "$1"$'\n\n'"실행 기록: $RUN_URL"$'\n'"고친 뒤 이 이슈에 \`/계속\`이라고 달면 이어서 해요."
  exit 0
}
# merge 대기 PR에 Codex 코드 리뷰를 요청한다. Codex가 봇 댓글에 반응하는지는 문서에 없어서,
# CODEX_REVIEW_TOKEN(희수 계정의 토큰)이 있으면 희수 이름으로 단다. 실패해도 진행은 막지 않는다.
request_codex_review() {
  local token="${CODEX_REVIEW_TOKEN:-$GH_TOKEN}" who="희수 계정"
  [ -n "${CODEX_REVIEW_TOKEN:-}" ] || who="Actions 봇"
  if GH_TOKEN="$token" gh pr comment "$PR" --body "@codex review" >/dev/null; then
    echo "Codex 리뷰 요청 댓글을 달았어요 ($who)"
  else
    echo "::warning::Codex 리뷰 요청 댓글을 달지 못했어요 ($who)"
  fi
}

gh pr ready "$PR" >/dev/null 2>&1 || true
SHA=$(gh pr view "$PR" --json headRefOid -q .headRefOid)

# 검사 실행 (자동화가 만든 PR에는 GitHub가 검사를 저절로 돌리지 않아서 직접 실행)
REQUEST_ID="finish-$GITHUB_RUN_ID-${GITHUB_RUN_ATTEMPT:-1}-$N-$(date +%s%N)"
gh workflow run ci.yml --ref "$BR" -f request_id="$REQUEST_ID"
RID=""
for _ in $(seq 1 30); do
  RID=$(gh run list --workflow ci.yml --branch "$BR" --event workflow_dispatch --commit "$SHA" \
        --limit 30 --json databaseId,displayTitle -q "[.[] | select(.displayTitle == \"ci $REQUEST_ID\")][0].databaseId // empty")
  [ -n "$RID" ] && break
  sleep 10
done
[ -n "$RID" ] || stop "검사(test) 실행을 찾지 못해 멈췄어요."
if ! gh run watch "$RID" --exit-status --interval 20 >/dev/null; then
  stop "QA는 통과했지만 검사(test)가 실패해서 멈췄어요."
fi

PAUSED=$(gh issue list --label needs-pm --state open --json number -q 'length')
if [ "${HUMAN_APPROVAL:-false}" = "true" ] || [ "$PAUSED" != 0 ]; then
  gh pr edit "$PR" --add-label ready-to-merge
  request_codex_review
  gh issue comment "$N" --body "QA와 검사를 통과했어요. PR #$PR 에 Codex(GPT) 리뷰를 요청했으니 리뷰를 확인하고 merge해 주시면 다음 기능으로 넘어가요. 리뷰가 달리지 않으면 PR에 \`@codex review\`라고 직접 달아 주세요. 리뷰 내용을 반영하려면 merge하지 말고 이 이슈에 \`/계속\`이라고 달아 주세요."
  exit 0
fi

[ "$(gh pr view "$PR" --json headRefOid -q .headRefOid)" = "$SHA" ] || stop "검사 이후 커밋이 바뀌어 merge하지 않았어요."
if ! gh api -X PUT "repos/$R/pulls/$PR/merge" -f merge_method=squash -f sha="$SHA" > "$RUNNER_TEMP/merge-result.json"; then
  stop "자동 merge가 막혔어요. 브랜치 보호 설정(승인 필수가 꺼져 있는지)을 확인해 주세요."
fi
jq -e '.merged == true' "$RUNNER_TEMP/merge-result.json" >/dev/null || stop "GitHub가 merge 완료를 확인하지 않았어요."
gh api -X DELETE "repos/$R/git/refs/heads/$BR" >/dev/null 2>&1 || true
gh issue comment "$N" --body "QA와 검사를 통과해서 PR #$PR 을 자동으로 merge했어요."
if ! gh issue view "$N" --json labels -q '.labels[].name' | grep -qx '서비스'; then
  gh issue close "$N" >/dev/null 2>&1 || true
fi
bash "$NEXT_SCRIPT"
