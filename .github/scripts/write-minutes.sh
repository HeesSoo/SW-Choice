#!/usr/bin/env bash
# 사용법: write-minutes.sh <이슈번호> <PR번호> <브랜치> <차례>
# QA를 통과한 기능의 회의록(docs/meetings/<이슈번호>.md)을 만들어 기능 브랜치에 커밋한다.
# 역할별 인계 기록(이슈의 ai-handoff 댓글), 반려·재작업 이력, PR 변경 내용을 모아 정리한다. AI는 호출하지 않는다.
# 필요한 환경 변수: GH_TOKEN(contents: write), GH_REPO / 선택: BASE_BRANCH
set -euo pipefail
N="$1"; PR="$2"; BR="$3"; ROUND="${4:-1}"
R="$GH_REPO"
BASE="${BASE_BRANCH:-main}"
TMP="${RUNNER_TEMP:-/tmp}"
OUT="$TMP/minutes-$N.md"
FILE="docs/meetings/$N.md"
NOW=$(TZ=Asia/Seoul date '+%Y-%m-%d %H:%M')

ISSUE=$(gh api "repos/$R/issues/$N")
TITLE=$(jq -r .title <<<"$ISSUE")
COMMENTS=$(gh api --paginate --slurp "repos/$R/issues/$N/comments?per_page=100" | jq 'add // []')
PRJSON=$(gh pr view "$PR" --json url,files,commits)

{
  echo "# 회의록: #$N $TITLE"
  echo
  echo "- 일시: $NOW (KST)"
  echo "- 안건: [#$N]($(jq -r .html_url <<<"$ISSUE")) $TITLE"
  echo "- PR: [#$PR]($(jq -r .url <<<"$PRJSON")) → \`$BASE\` 자동 merge"
  echo "- 참석(역할): 기획 확정·디자인·개발·QA — Claude / 진행: 자동화 파이프라인 / 최종 책임: 희수(PM)"
  echo "- 진행 차례: ${ROUND}차 · 확정 스펙: \`docs/specs/$N.md\`"
  echo
  echo "## 결론"
  echo "QA 판정과 실제 검사(lint·test·build)를 통과해 \`$BASE\`에 반영한다."
  echo
  echo "## 반려와 재작업 이력"
  jq -r '[.[] | select((.body // "") | test("^\\[(QA 반려|Codex 리뷰 반려)\\]"))]
    | if length == 0 then "- 없음 (한 번에 통과)"
      else .[] | "- " + (.created_at[0:16] | sub("T"; " ")) + " UTC · " + ((.body | split("\n"))[0]) end' <<<"$COMMENTS"
  echo
  echo "## 역할별 보고"
  echo "각 역할의 마지막 인계 기록이다. 전체 내용은 이슈 댓글에 있다."
  jq -r '
    [ .[] | select((.body // "") | test("<!-- ai-handoff "))
      | { meta: ((.body | capture("<!-- ai-handoff (?<j>\\{.*?\\}) -->").j | fromjson?) // {}),
          body: (.body | sub("<!-- ai-handoff \\{.*?\\} -->\\s*"; "") | sub("^### 작업 인계:[^\n]*\n"; "")),
          at: .created_at } ]
    | group_by((.meta.ROLE // "") + "/" + (.meta.MODE // ""))
    | map(max_by(.at)) | sort_by(.at) | .[]
    | "\n### " + (.meta.ROLE // "?") + " · " + (.meta.MODE // "?") + " · " + (.meta.ROUND // "?") + "차\n\n"
      + (.body | gsub("^#{1,6} "; "#### ") | .[0:3000])
      + (if (.body | length) > 3000 then "\n\n…(이하 생략, 이슈 댓글 참고)" else "" end)
  ' <<<"$COMMENTS"
  echo
  echo "## 변경 내용"
  jq -r '.files | if length == 0 then "- 없음"
    else .[] | "- `" + .path + "` (+" + (.additions | tostring) + " / -" + (.deletions | tostring) + ")" end' <<<"$PRJSON"
  echo
  echo "### 커밋"
  jq -r '.commits[] | "- " + .oid[0:7] + " " + .messageHeadline' <<<"$PRJSON"
  echo
  echo "## 다음 할 일"
  echo "- 대기 중인 다음 기능을 자동으로 시작한다."
  echo "- 운영 배포는 희수가 \`$BASE\` → \`main\` PR로 결정한다."
} > "$OUT"

# 기능 브랜치에 커밋한다(이미 있으면 갱신). 내용이 길 수 있어 요청 본문은 파일로 보낸다.
SHA_OLD=$(gh api "repos/$R/contents/$FILE?ref=$BR" --jq .sha 2>/dev/null || true)
base64 -w0 "$OUT" > "$TMP/minutes-$N.b64"
jq -n --arg m "docs: #$N 회의록" --rawfile c "$TMP/minutes-$N.b64" --arg b "$BR" --arg s "$SHA_OLD" \
  '{message: $m, content: $c, branch: $b} + (if $s == "" then {} else {sha: $s} end)' > "$TMP/minutes-$N.json"
gh api -X PUT "repos/$R/contents/$FILE" --input "$TMP/minutes-$N.json" >/dev/null
echo "회의록을 $BR 의 $FILE 에 커밋했어요."
