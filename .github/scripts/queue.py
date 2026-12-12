#!/usr/bin/env python3
"""Single serialized scheduler. GitHub labels are durable reservations, not model memory."""
import json,os,re,subprocess,sys
R=os.environ['GH_REPO']
BASE=os.environ.get('BASE_BRANCH') or 'main'  # 기준 브랜치(워크플로가 넘김: Variables BASE_BRANCH, 비우면 develop)
def gh(*args): return subprocess.check_output(['gh',*args],text=True).strip()
def api(path): return json.loads(gh('api',path))
def issues():
    pages=json.loads(gh('api','--paginate','--slurp',f'repos/{R}/issues?state=all&per_page=100'))
    return [x for page in pages for x in page if 'pull_request' not in x]
def labels(x): return {l['name'] for l in x.get('labels',[])}
def comment(n,body): gh('issue','comment',str(n),'--body',body)
def edit(n,*args): gh('issue','edit',str(n),*args)
def main():
    with open(os.environ['GITHUB_EVENT_PATH'], encoding="utf-8") as stream:
        event=json.load(stream)
    finished=event.get('workflow_run')
    if finished:
        match=re.match(r'(?:build|plan) #(\d+)',finished.get('display_title',''))
        # skipped = 봇·다른 사람 댓글처럼 조건이 안 맞아 아무 job도 돌지 않은 실행. 실패가 아니며,
        # 진행 중인 기능의 '진행중' 예약도 건드리면 안 된다.
        issue=None
        if match and finished.get('conclusion')!='skipped':
            # Read state at the moment of cleanup; reservation spans queued and running jobs.
            issue=api(f'repos/{R}/issues/{match.group(1)}')
            # PR 댓글로 깨어난 실행은 이슈 상태를 바꾸지 않는다(gh issue edit은 PR에 쓸 수 없다).
            if 'pull_request' in issue: issue=None
            # 기능 이슈의 라벨·댓글 이벤트로 생긴 plan 실행은 할 일이 없다(gate가 auto 라벨 추가만 받는다).
            # 동시 실행 제한(ai-pipeline)으로 대기 중 취소돼도 잃는 일이 없고, 그 이슈의 '진행중' 예약도 그대로 둬야 한다.
            # 이슈를 대기열에 넣을 때는 auto와 대기 라벨을 함께 붙이면 이 실행이 취소돼도 순서가 유지된다.
            elif (match.group(0).startswith('plan') and finished.get('conclusion')=='cancelled'
                  and '서비스' not in labels(issue)):
                issue=None
        if issue:
            n=match.group(1)
            if '진행중' in labels(issue): edit(n,'--remove-label','진행중')
            if finished['conclusion']!='success':
                edit(n,'--add-label','needs-pm')
                command='/승인' if '서비스' in labels(issue) else '/계속'
                comment(n,f"자동 실행이 {finished['conclusion']} 상태로 종료됐습니다. 로그: {finished['html_url']}\n원인을 해결한 뒤 {command} 하세요. 정상 완료로 처리하지 않았습니다.")
    all_issues=issues(); opened=[x for x in all_issues if x['state']=='open']
    if any(labels(x)&{'needs-pm','needs-approval','진행중'} for x in opened): return
    # Workflow names belong to this kit. Failed/queued/resumed work must settle before selection.
    for workflow in ('pipeline-build.yml','pipeline-plan.yml'):
        runs=json.loads(gh('run','list','--workflow',workflow,'--limit','100','--json','status'))
        if any(x['status']!='completed' for x in runs): return
    prs=json.loads(gh('pr','list','--state','open','--limit','100','--json','headRefName'))
    if any(x['headRefName'].startswith('auto/') for x in prs): return
    waiting=sorted((x for x in opened if {'auto','대기'}<=labels(x) and '서비스' not in labels(x)),key=lambda x:x['number'])
    if waiting:
        n=waiting[0]['number']
        edit(n,'--add-label','진행중')
        try:
            gh('workflow','run','pipeline-build.yml','--ref',BASE,'-f',f'issue={n}','-f','round=1')
        except subprocess.CalledProcessError:
            edit(n,'--add-label','needs-pm')
            comment(n,'실행 요청 실패 또는 응답 불명확. Actions 실행 여부를 확인한 뒤 /계속 하세요.')
            raise
        edit(n,'--remove-label','대기')
        return
    for service in (x for x in opened if {'auto','서비스'}<=labels(x)):
        marker=f'<!-- ai-service:{service["number"]}:'
        children=[x for x in all_issues if marker in (x.get('body') or '')]
        if not children: continue  # Never close an unplanned service merely because the queue is empty.
        if all(x['state']=='closed' and x.get('state_reason')=='completed' for x in children):
            comment(service['number'],'연결된 모든 기능 이슈가 완료됐습니다.')
            gh('issue','close',str(service['number']),'--reason','completed')
    # Preserve original v0.1 tag convention, but only after every v0.1 child completed.
    v01=[x for x in all_issues if {'auto','v0.1'}<=labels(x)]
    if v01 and all(x['state']=='closed' and x.get('state_reason')=='completed' for x in v01):
        tags=json.loads(gh('api','--paginate','--slurp',f'repos/{R}/tags?per_page=100'))
        if not any(t['name']=='v0.1.0' for page in tags for t in page):
            sha=api(f'repos/{R}/commits/{BASE}')['sha']
            gh('api','-X','POST',f'repos/{R}/git/refs','-f','ref=refs/tags/v0.1.0','-f',f'sha={sha}')
if __name__=='__main__': main()
