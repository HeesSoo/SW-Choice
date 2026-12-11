#!/usr/bin/env bash
# 사용법: finish-pr.sh <이슈번호> <PR번호> <브랜치> <다음기능스크립트>
# QA를 통과한 PR을 마무리한다.
#  - PR이 main/master로 가고 승인 스위치(HUMAN_APPROVAL=true)가 켜져 있거나, 멈춘 이슈가 있으면: PR을 검토 가능 상태로 두고 희수에게 알린다.
#    develop 등 다른 기준 브랜치로 가는 PR은 승인 스위치와 관계없이 자동 merge한다.
#  - 아니면: 검사(ci.yml의 test)를 돌려 통과하고, 기능 PR이면 Codex 리뷰도 통과하면 merge하고 다음 기능을 시작한다.
#    Codex가 고칠 점을 남기면 다음 차례 개발을 시작한다(반복 한도까지).
# 필요한 환경 변수: GH_TOKEN, GH_REPO, HUMAN_APPROVAL
# 선택: ROUND(기능 PR의 차례), MINUTES_SCRIPT(회의록 스크립트), MAX_ROUNDS,
#       CODEX_REVIEW(required면 Codex 리뷰 관문 사용, 기본 off), CODEX_REVIEW_WAIT_MIN(기본 20), CODEX_REVIEW_TOKEN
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

# Codex 리뷰 관문(자동 모드). 리뷰를 요청하고 Codex의 답을 기다린다. 결과는 GATE에 담는다.
#   pass: 고칠 점 없음 / changes: 줄별 지적이나 P0·P1 표시 / setup: Codex 환경 없음 / other: 그 밖의 답 / none: 시간 초과
CODEX_BOT='(.user.type == "Bot" and (.user.login | test("codex"; "i")))'
codex_count_inline() {
  { gh api --paginate "repos/$R/pulls/$PR/comments?per_page=100" \
      --jq ".[] | select($CODEX_BOT and .created_at > \"$1\") | .id" || true; } | wc -l
}
codex_gate() {
  local since wait_min limit waited=0 inline reviews body
  since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  wait_min="${CODEX_REVIEW_WAIT_MIN:-20}"; [[ "$wait_min" =~ ^[1-9][0-9]*$ ]] || wait_min=20
  limit=$(( wait_min * 60 ))
  GATE=none
  : > "$RUNNER_TEMP/codex-findings.md"
  request_codex_review
  while [ "$waited" -lt "$limit" ]; do
    sleep 30; waited=$((waited + 30))
    inline=$(codex_count_inline "$since")
    reviews=$( { gh api --paginate "repos/$R/pulls/$PR/reviews?per_page=100" \
      --jq ".[] | select($CODEX_BOT and (.submitted_at // \"\") > \"$since\") | \"리뷰: \" + (.body // \"\")" || true; } )
    body=$( { gh api --paginate "repos/$R/issues/$PR/comments?per_page=100" \
      --jq ".[] | select($CODEX_BOT and .created_at > \"$since\") | .body // \"\"" || true; } )
    if [ -n "$reviews" ] && [ "$((inline))" -eq 0 ]; then
      sleep 20; inline=$(codex_count_inline "$since")   # 줄별 지적이 리뷰보다 늦게 붙는 경우 대비
    fi
    if [ "$((inline))" -gt 0 ] || grep -qE 'P0|P1' <<<"$reviews"; then
      GATE=changes
      { echo "$reviews" | head -c 2000; echo
        gh api --paginate "repos/$R/pulls/$PR/comments?per_page=100" \
          --jq ".[] | select($CODEX_BOT and .created_at > \"$since\") | \"- \" + .path + \":\" + ((.line // .original_line // 0) | tostring) + \" \" + ((.body // \"\") | gsub(\"\\n\"; \" \") | .[0:500])" || true
      } > "$RUNNER_TEMP/codex-findings.md"
      return 0
    fi
    if [ -n "$reviews" ]; then GATE=pass; return 0; fi
    if [ -n "$body" ]; then
      if grep -qi 'environment' <<<"$body"; then GATE=setup
      elif grep -qiE "major issues|no issues|didn.t find|did not find|looks good|LGTM" <<<"$body"; then GATE=pass
      else GATE=other; fi
      return 0
    fi
  done
}

gh pr ready "$PR" >/dev/null 2>&1 || true
# 기능 PR이면 회의록(docs/meetings/<번호>.md)을 먼저 커밋한다. 아래 검사는 회의록이 들어간 최종 커밋에서 돈다.
if [ -n "${ROUND:-}" ] && [ -n "${MINUTES_SCRIPT:-}" ]; then
  bash "$MINUTES_SCRIPT" "$N" "$PR" "$BR" "$ROUND" || echo "::warning::회의록을 만들지 못했어요. merge는 계속합니다."
fi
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
# 승인 스위치는 배포 브랜치(main/master)로 merge할 때만 사람을 기다린다. develop 같은 기준 브랜치는 항상 자동 merge.
TARGET=$(gh pr view "$PR" --json baseRefName -q .baseRefName)
MANUAL=false
if [ "${HUMAN_APPROVAL:-false}" = "true" ] && { [ "$TARGET" = main ] || [ "$TARGET" = master ]; }; then MANUAL=true; fi
echo "merge 대상: $TARGET · 사람 merge 대기: $MANUAL · 멈춘 이슈: $PAUSED"
if [ "$MANUAL" = "true" ] || [ "$PAUSED" != 0 ]; then
  gh pr edit "$PR" --add-label ready-to-merge
  if [ "${CODEX_REVIEW:-off}" = required ]; then request_codex_review; fi
  gh issue comment "$N" --body "QA와 검사를 통과했어요. PR #$PR 을 확인하고 merge해 주시면 다음 기능으로 넘어가요. 고칠 점이 있으면 merge하지 말고 이 이슈에 적은 뒤 \`/계속\`이라고 달아 주세요."
  exit 0
fi

# 자동 모드: 기능 PR(ROUND가 있을 때)은 Codex 리뷰를 통과해야 merge한다. CODEX_REVIEW=off면 건너뛴다.
if [ -n "${ROUND:-}" ] && [ "${CODEX_REVIEW:-off}" = required ]; then
  codex_gate
  echo "Codex 리뷰 관문: $GATE"
  case "$GATE" in
    pass) ;;
    changes)
      if [ "$ROUND" -lt "${MAX_ROUNDS:-3}" ]; then
        { echo "[Codex 리뷰 반려] ${ROUND}차: Codex가 PR #$PR 에 고칠 점을 남겨 $((ROUND+1))차 개발로 고쳐요. 다음 개발 담당은 아래 지적(과 PR 코드 리뷰)을 해결하세요."
          echo; cat "$RUNNER_TEMP/codex-findings.md"; } > "$RUNNER_TEMP/codex-reject.md"
        gh issue comment "$N" --body-file "$RUNNER_TEMP/codex-reject.md"
        gh workflow run pipeline-build.yml --ref "${BASE_BRANCH:-main}" -f issue="$N" -f round="$((ROUND+1))"
        exit 0
      fi
      gh pr edit "$PR" --add-label ready-to-merge
      stop "Codex 리뷰에 고칠 점이 남았는데 반복 한도(${MAX_ROUNDS:-3}차)에 닿았어요. PR #$PR 의 리뷰를 보고 괜찮으면 직접 merge해 주세요." ;;
    setup)
      stop "Codex가 리뷰하지 못했어요: 이 저장소의 Codex 환경이 없어요. https://chatgpt.com/codex/cloud/settings/environments 에서 SW-Choice 환경을 만든 뒤 PR #$PR 에 \`@codex review\`를 달고 직접 merge하거나 \`/계속\` 하세요." ;;
    other)
      gh pr edit "$PR" --add-label ready-to-merge
      stop "Codex가 리뷰 대신 다른 답을 남겼어요. PR #$PR 의 Codex 댓글을 확인하고 직접 merge해 주세요." ;;
    *)
      gh pr edit "$PR" --add-label ready-to-merge
      stop "Codex 리뷰가 시간 안에 오지 않아 merge하지 않았어요. PR #$PR 에서 리뷰를 확인하고 직접 merge해 주세요. (자주 그러면 CODEX_REVIEW_TOKEN 등록 또는 CODEX_REVIEW_WAIT_MIN을 늘려 보세요.)" ;;
  esac
fi

[ "$(gh pr view "$PR" --json headRefOid -q .headRefOid)" = "$SHA" ] || stop "검사 이후 커밋이 바뀌어 merge하지 않았어요."
if ! gh api -X PUT "repos/$R/pulls/$PR/merge" -f merge_method=squash -f sha="$SHA" > "$RUNNER_TEMP/merge-result.json"; then
  stop "자동 merge가 막혔어요. 브랜치 보호 설정(승인 필수가 꺼져 있는지)을 확인해 주세요."
fi
jq -e '.merged == true' "$RUNNER_TEMP/merge-result.json" >/dev/null || stop "GitHub가 merge 완료를 확인하지 않았어요."
gh api -X DELETE "repos/$R/git/refs/heads/$BR" >/dev/null 2>&1 || true
if [ -n "${ROUND:-}" ] && [ "${CODEX_REVIEW:-off}" = required ]; then
  gh issue comment "$N" --body "QA·검사·Codex 리뷰를 통과해서 PR #$PR 을 \`$TARGET\`에 자동으로 merge했어요. 회의록: \`docs/meetings/$N.md\`"
else
  gh issue comment "$N" --body "QA와 검사를 통과해서 PR #$PR 을 \`$TARGET\`에 자동으로 merge했어요.$( [ -n "${ROUND:-}" ] && echo " 회의록: \`docs/meetings/$N.md\`")"
fi
if ! gh issue view "$N" --json labels -q '.labels[].name' | grep -qx '서비스'; then
  gh issue close "$N" >/dev/null 2>&1 || true
fi
bash "$NEXT_SCRIPT"
