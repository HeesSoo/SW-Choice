#!/usr/bin/env python3
"""Idempotent child issue creation. Same service + index must retain the same feature."""
import hashlib,json,os,subprocess,sys
from pathlib import Path

def gh(*args): return subprocess.check_output(['gh',*args],text=True).strip()
def main():
    n=os.environ['N']; repo=os.environ['GH_REPO']; features=json.loads(Path(sys.argv[1]).read_text())
    # 비어 있거나 0이면 제한 없음. 양의 정수면 상한이며, 넘으면 잘라내지 않고 멈춘다.
    raw=os.getenv('MAX_FEATURES','').strip() or '0'
    if not (raw.isascii() and raw.isdigit()): raise ValueError('MAX_FEATURES는 0(제한 없음) 또는 양의 정수여야 합니다')
    maximum=int(raw)
    if not isinstance(features,list) or not features: raise ValueError('기능 목록이 비어 있습니다')
    if maximum and len(features)>maximum: raise ValueError(f'기능 수({len(features)})가 MAX_FEATURES({maximum})를 넘었습니다')
    pages=json.loads(gh('api','--paginate','--slurp',f'repos/{repo}/issues?state=all&per_page=100'))
    existing=[x for page in pages for x in page if 'pull_request' not in x]
    linked=[x for x in existing if f'<!-- ai-service:{n}:' in (x.get('body') or '')]
    if len(linked)>len(features): raise ValueError('이미 생성된 기능 목록을 축소할 수 없습니다. 기존 기능 이슈를 수정하세요')
    # Check every existing item before creating any new one.
    planned=[]
    for index,item in enumerate(features,1):
        fingerprint=hashlib.sha256(json.dumps(item,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
        marker=f'<!-- ai-service:{n}:feature:{index} -->'
        digest=f'<!-- ai-feature-sha256:{fingerprint} -->'
        found=[x for x in linked if marker in (x.get('body') or '')]
        if len(found)>1: raise ValueError('중복 기능 이슈: '+marker)
        if found and digest not in found[0]['body']: raise ValueError('이미 생성된 기능 내용이 달라졌습니다. 자동 재생성하지 않습니다: '+marker)
        planned.append((item,marker,digest,found))
    for item,marker,digest,found in planned:
        if found:
            print('기존 이슈 재사용:',found[0]['html_url']); continue
        labels=['auto','대기']
        for field,label in [('ui','화면'),('docs','문서'),('v01','v0.1')]:
            if item[field]: labels.append(label)
        path=Path(os.environ['RUNNER_TEMP'])/'feature-body.md'
        path.write_text(item['body']+f'\n\n서비스 이슈: #{n}\n{marker}\n{digest}\n',encoding='utf-8')
        print(gh('issue','create','--title',item['title'][:120],'--body-file',str(path),'--label',','.join(labels)))
if __name__=='__main__': main()
