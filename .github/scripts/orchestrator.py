#!/usr/bin/env python3
"""Trusted workflow helpers. No API calls to AI providers; all model runs stay in _agent.yml."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def save(path, value):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def feature_limit(raw=None):
    """MAX_FEATURES: 비어 있거나 0이면 제한 없음(None), 양의 정수면 그 개수가 상한."""
    raw = (os.getenv('MAX_FEATURES', '') if raw is None else raw).strip()
    if not raw:
        return None
    if not (raw.isascii() and raw.isdigit()):
        raise ValueError('MAX_FEATURES는 0(제한 없음) 또는 양의 정수여야 합니다')
    return int(raw) or None


def normalize(data, mode, maximum=None):
    if not isinstance(data, dict) or set(data) != {'status', 'summary', 'questions', 'features'}:
        raise ValueError('결과 JSON 필드가 올바르지 않습니다')
    if data['status'] not in ('completed', 'changes_requested', 'blocked'):
        raise ValueError('알 수 없는 status')
    if not isinstance(data['summary'], str) or not data['summary'].strip():
        raise ValueError('summary 누락')
    if not isinstance(data['questions'], list) or any(not isinstance(q,str) or not q.strip() for q in data['questions']):
        raise ValueError('questions 형식 오류')
    if not isinstance(data['features'], list):
        raise ValueError('features 형식 오류')
    if data['questions'] and data['status'] != 'blocked':
        raise ValueError('질문이 있으면 blocked여야 합니다')
    if data['status'] == 'blocked' and not data['questions']:
        raise ValueError('blocked에는 질문 또는 중단 사유가 필요합니다')
    if data['status'] == 'changes_requested' and mode != 'verdict':
        raise ValueError('changes_requested는 QA verdict 전용입니다')
    if mode == 'finalize' and data['status'] == 'completed':
        if not data['features']:
            raise ValueError('확정된 기능 목록이 비어 있습니다')
        if maximum is not None and len(data['features']) > maximum:
            raise ValueError(f'기능 수({len(data["features"])})가 MAX_FEATURES({maximum})를 넘었습니다. 목록을 잘라서 진행하지 않습니다')
        for f in data['features']:
            if not isinstance(f,dict) or set(f) != {'title','body','ui','docs','v01'}:
                raise ValueError('기능 필드 오류')
            if any(not isinstance(f[k],str) or not f[k].strip() for k in ('title','body')):
                raise ValueError('빈 기능 제목/본문')
            if any(type(f[k]) is not bool for k in ('ui','docs','v01')):
                raise ValueError('기능 플래그는 boolean이어야 합니다')
    elif data['features']:
        raise ValueError('features는 완료된 finalize에서만 허용합니다')
    return data


def decision(report, checks, sha, round_number, maximum):
    normalize(report, 'verdict')
    if report['status'] == 'blocked':
        return 'blocked'
    # An AI cannot overrule failed/missing checks or a different tested commit.
    passed = checks.get('passed') is True and checks.get('sha') == sha
    if passed and report['status'] == 'completed':
        return 'pass'
    return 'retry' if round_number < maximum else 'blocked'


def model_config(config, agent, role):
    value = dict(config['defaults'][agent])
    value.update(config.get('roles',{}).get(role,{}).get(agent,{}))
    prefix = 'GPT' if agent == 'gpt' else 'CLAUDE'
    suffix = role.upper().replace('-','_')
    model = os.getenv(prefix+'_MODEL_'+suffix) or os.getenv(prefix+'_MODEL') or value.get('model','')
    effort = os.getenv(prefix+'_EFFORT_'+suffix) or os.getenv(prefix+'_EFFORT') or value.get('effort','high')
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._:/-]*', model):
        raise ValueError(prefix+'_MODEL에 사용 가능한 모델 ID를 지정하세요 (공백·셸 문자 불가)')
    if effort not in ('low','medium','high','xhigh','max','minimal','none'):
        raise ValueError('추론 수준 값 오류')
    return {'model':model,'effort':effort}


def checks(config, out, mode):
    out=Path(out).resolve(); out.mkdir(parents=True,exist_ok=True)
    root=Path.cwd().resolve(); cwd=(root/config.get('working_directory','.')).resolve()
    if not cwd.is_relative_to(root) or not cwd.is_dir():
        raise ValueError('working_directory는 저장소 내부 디렉터리여야 합니다')
    sha=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
    result={'sha':sha,'passed':False,'steps':[]}
    log=out/'test-result.txt'
    if not (cwd/'package.json').is_file() and mode == 'docs':
        result.update(passed=True,skipped='문서 전용 저장소: package.json 없음')
        log.write_text(result['skipped']+'\n',encoding='utf-8')
    elif not (cwd/'package.json').is_file():
        result['error']='기능 검사에는 package.json이 필요합니다'
        log.write_text(result['error']+'\n',encoding='utf-8')
    else:
        jobs=[{'name':'install','command':config['install']}]+config['checks']
        if not config['checks']:
            raise ValueError('검사 목록이 비어 있습니다')
        with log.open('w',encoding='utf-8') as stream:
            for job in jobs:
                command=job['command']
                if not isinstance(command,list) or not command or any(not isinstance(x,str) for x in command):
                    raise ValueError('명령은 문자열 배열이어야 합니다')
                stream.write('\n===== '+job['name']+' '+json.dumps(command)+' =====\n'); stream.flush()
                start=time.monotonic()
                try:
                    proc=subprocess.run(command,cwd=cwd,stdout=stream,stderr=subprocess.STDOUT,
                        env={**os.environ,'CI':'true'},timeout=config.get('timeout_seconds',900))
                    code=proc.returncode
                except subprocess.TimeoutExpired:
                    code=124; stream.write('검사 시간 제한 초과\n')
                except OSError as exc:
                    code=127; stream.write(str(exc)+'\n')
                result['steps'].append({'name':job['name'],'exit_code':code,'seconds':round(time.monotonic()-start,2)})
                stream.write('EXIT_CODE='+str(code)+'\n'); stream.flush()
                if job['name']=='install' and code:
                    break
        result['passed']=len(result['steps'])==len(jobs) and all(x['exit_code']==0 for x in result['steps'])
    save(out/'checks.json',result)
    print(json.dumps(result,ensure_ascii=False))
    return result


def main():
    p=argparse.ArgumentParser(); sub=p.add_subparsers(dest='cmd',required=True)
    m=sub.add_parser('model'); m.add_argument('config'); m.add_argument('agent'); m.add_argument('role')
    n=sub.add_parser('normalize'); n.add_argument('response'); n.add_argument('mode'); n.add_argument('--out',default='.ai-out')
    c=sub.add_parser('check'); c.add_argument('config'); c.add_argument('--out',default='out'); c.add_argument('--mode',default='feature'); c.add_argument('--strict',action='store_true')
    d=sub.add_parser('decide'); d.add_argument('report'); d.add_argument('checks'); d.add_argument('sha'); d.add_argument('round',type=int); d.add_argument('maximum',type=int)
    args=p.parse_args()
    if args.cmd=='model':
        result=model_config(read(args.config),args.agent,args.role)
        with open(os.environ['GITHUB_OUTPUT'],'a',encoding='utf-8') as f:
            for k,v in result.items(): f.write(k+'='+v+'\n')
        print(json.dumps(result))
    elif args.cmd=='normalize':
        data=normalize(read(args.response),args.mode,feature_limit())
        out=Path(args.out); out.mkdir(parents=True,exist_ok=True)
        save(out/'result.json',data)
        (out/'final.md').write_text(data['summary']+'\n',encoding='utf-8')
        if data['features']: save(out/'features.json',data['features'])
        if data['questions']:
            (out/'questions.md').write_text('\n\n'.join(data['questions'])+'\n',encoding='utf-8')
        # Failing a blocked stage prevents later agents and the patch apply job.
        if data['status']=='blocked': return 2
    elif args.cmd=='check':
        result=checks(read(args.config),args.out,args.mode)
        if args.strict and not result['passed']: return 1
    else:
        print(decision(read(args.report),read(args.checks),args.sha,args.round,args.maximum))
    return 0

if __name__=='__main__':
    try: sys.exit(main())
    except (ValueError,KeyError,TypeError,OSError,json.JSONDecodeError) as exc:
        print('중재자 오류: '+str(exc),file=sys.stderr); sys.exit(1)
