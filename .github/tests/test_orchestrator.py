import importlib.util,json,os,subprocess,tempfile,unittest,sys
from pathlib import Path
from unittest.mock import patch
SCRIPTS=Path(__file__).resolve().parents[1]/'scripts'
spec=importlib.util.spec_from_file_location('orchestrator',SCRIPTS/'orchestrator.py')
o=importlib.util.module_from_spec(spec);spec.loader.exec_module(o)
def result(status='completed',questions=None,features=None):
 return {'status':status,'summary':'검증 보고','questions':questions or [],'features':features or []}
class ContractTests(unittest.TestCase):
 def test_ai_cannot_pass_failed_checks(self):
  self.assertEqual(o.decision(result(),{'passed':False,'sha':'a'},'a',1,3),'retry')
 def test_stale_checks_cannot_pass(self):
  self.assertEqual(o.decision(result(),{'passed':True,'sha':'old'},'new',1,3),'retry')
 def test_real_checks_and_qa_required(self):
  self.assertEqual(o.decision(result(),{'passed':True,'sha':'a'},'a',1,3),'pass')
  self.assertEqual(o.decision(result('changes_requested'),{'passed':True,'sha':'a'},'a',1,3),'retry')
 def test_limit_stops(self):
  self.assertEqual(o.decision(result('changes_requested'),{'passed':False},'a',3,3),'blocked')
 def test_question_stops_before_apply(self):
  self.assertEqual(o.decision(result('blocked',['정책을 정해주세요']),{},'a',1,3),'blocked')
 def test_inconsistent_status_rejected(self):
  with self.assertRaises(ValueError): o.normalize(result(questions=['질문']),'build')
 def test_unknown_response_rejected(self):
  with self.assertRaises(ValueError): o.normalize({'summary':'판정: 통과'},'verdict')
 def test_feature_overflow_not_truncated(self):
  f={'title':'a','body':'b','ui':False,'docs':False,'v01':True}
  with self.assertRaises(ValueError): o.normalize(result(features=[f]*9),'finalize',8)
 def test_feature_count_unlimited_by_default(self):
  f={'title':'a','body':'b','ui':False,'docs':False,'v01':True}
  self.assertEqual(len(o.normalize(result(features=[f]*30),'finalize')['features']),30)
  with self.assertRaises(ValueError): o.normalize(result(features=[]),'finalize')
 def test_feature_limit_setting(self):
  for unlimited in ('','0','00',' '): self.assertIsNone(o.feature_limit(unlimited))
  self.assertEqual(o.feature_limit('12'),12)
  for bad in ('-1','abc','8.5'):
   with self.assertRaises(ValueError): o.feature_limit(bad)
 def test_string_boolean_rejected(self):
  f={'title':'a','body':'b','ui':'false','docs':False,'v01':True}
  with self.assertRaises(ValueError): o.normalize(result(features=[f]),'finalize')
 def test_model_defaults_and_override(self):
  c={'defaults':{'gpt':{'model':'gpt-6-astra','effort':'medium'}},'roles':{}}
  with patch.dict(os.environ,{},clear=True): self.assertEqual(o.model_config(c,'gpt','qa')['effort'],'medium')
  with patch.dict(os.environ,{'GPT_MODEL':'gpt-6.2-sol','GPT_EFFORT':'high'},clear=True):
   self.assertEqual(o.model_config(c,'gpt','qa'),{'model':'gpt-6.2-sol','effort':'high'})
 def test_shell_injection_model_rejected(self):
  with patch.dict(os.environ,{'GPT_MODEL':'x; echo secret'},clear=True):
   with self.assertRaises(ValueError): o.model_config({'defaults':{'gpt':{}}},'gpt','qa')
class CheckTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.old=Path.cwd();os.chdir(self.tmp.name)
  subprocess.run(['git','init','-q'],check=True)
  subprocess.run(['git','-c','user.name=test','-c','user.email=test@example.com','commit','--allow-empty','-qm','init'],check=True)
 def tearDown(self): os.chdir(self.old);self.tmp.cleanup()
 def config(self,code=0):
  return {'install':['python','-c','pass'],'checks':[{'name':'test','command':['python','-c',f'raise SystemExit({code})']}],'timeout_seconds':3}
 def test_missing_project_feature_fails_install_when_real_command(self):
  config=self.config();config['install']=['python','-c','from pathlib import Path; assert Path("package.json").exists()']
  r=o.checks(config,'out','feature');self.assertFalse(r['passed'])
 def test_failure_recorded(self):
  Path('package.json').write_text('{}');r=o.checks(self.config(2),'out','feature')
  self.assertFalse(r['passed']);self.assertEqual(r['steps'][-1]['exit_code'],2)
 def test_docs_only_without_app_is_explicit(self):
  r=o.checks(self.config(),'out','docs');self.assertTrue(r['passed']);self.assertIn('skipped',r)
 def test_all_checks_success_and_sha(self):
  Path('package.json').write_text('{}');r=o.checks(self.config(),'out','feature')
  self.assertTrue(r['passed']);self.assertEqual(len(r['sha']),40)
 def test_install_failure_skips_checks(self):
  Path('package.json').write_text('{}');c=self.config();c['install']=['python','-c','raise SystemExit(1)']
  r=o.checks(c,'out','feature');self.assertFalse(r['passed']);self.assertEqual(len(r['steps']),1)

class FeatureResumeTests(unittest.TestCase):
 def setUp(self):
  spec=importlib.util.spec_from_file_location('features',SCRIPTS/'create-features.py')
  self.f=importlib.util.module_from_spec(spec);spec.loader.exec_module(self.f)
  self.tmp=tempfile.TemporaryDirectory();self.path=Path(self.tmp.name)/'features.json'
  self.item={'title':'개선','body':'범위','ui':True,'docs':False,'v01':True}
  self.path.write_text(json.dumps([self.item]),encoding='utf-8')
  self.calls=[];self.existing=[]
 def tearDown(self): self.tmp.cleanup()
 def gh(self,*args):
  self.calls.append(args)
  if args[0]=='api': return json.dumps([self.existing])
  if args[:2]==('issue','create'):
   body=Path(args[args.index('--body-file')+1]).read_text()
   self.existing.append({'body':body,'html_url':'https://github.com/o/r/issues/2'})
   return 'https://github.com/o/r/issues/2'
  raise AssertionError(args)
 def invoke(self):
  with patch.dict(os.environ,{'N':'1','GH_REPO':'o/r','RUNNER_TEMP':self.tmp.name}),patch.object(self.f,'gh',self.gh),patch.object(sys,'argv',['create',str(self.path)]): self.f.main()
 def test_resume_does_not_duplicate(self):
  self.invoke();self.invoke()
  self.assertEqual(sum(x[:2]==('issue','create') for x in self.calls),1)
 def test_many_features_created_without_limit(self):
  self.path.write_text(json.dumps([dict(self.item,title=f'기능 {i}') for i in range(20)]),encoding='utf-8')
  with patch.dict(os.environ,{'MAX_FEATURES':''}): self.invoke()
  self.assertEqual(sum(x[:2]==('issue','create') for x in self.calls),20)
 def test_configured_limit_stops_before_creating(self):
  self.path.write_text(json.dumps([self.item]*3),encoding='utf-8')
  with patch.dict(os.environ,{'MAX_FEATURES':'2'}):
   with self.assertRaises(ValueError): self.invoke()
  self.assertFalse(any(x[:2]==('issue','create') for x in self.calls))
 def test_changed_manifest_stops(self):
  self.invoke();self.item['body']='범위 변경';self.path.write_text(json.dumps([self.item]))
  with self.assertRaises(ValueError): self.invoke()
  self.assertEqual(sum(x[:2]==('issue','create') for x in self.calls),1)

class QueueTests(unittest.TestCase):
 def setUp(self):
  with patch.dict(os.environ,{'GH_REPO':'o/r'}):
   spec=importlib.util.spec_from_file_location('queue_helper',SCRIPTS/'queue.py')
   self.q=importlib.util.module_from_spec(spec);spec.loader.exec_module(self.q)
  self.tmp=tempfile.TemporaryDirectory();self.event=Path(self.tmp.name)/'event.json';self.event.write_text('{}')
  self.items=[];self.calls=[];self.runs=[];self.prs=[];self.issue_api={}
 def tearDown(self): self.tmp.cleanup()
 def finish(self,title,conclusion):
  self.event.write_text(json.dumps({'workflow_run':{'display_title':title,'conclusion':conclusion,'html_url':'https://example.test/run'}}))
 def issue_writes(self):
  return [x for x in self.calls if x[:2] in (('issue','edit'),('issue','comment'))]
 def item(self,n,labels,state='open',body=''):
  return {'number':n,'state':state,'state_reason':'completed' if state=='closed' else None,'labels':[{'name':x} for x in labels],'body':body}
 def gh(self,*args):
  self.calls.append(args)
  if args[:2]==('run','list'): return json.dumps(self.runs)
  if args[:2]==('pr','list'): return json.dumps(self.prs)
  if args[0]=='api': return json.dumps(self.issue_api) if '/issues/' in args[1] else '[[]]'
  return ''
 def invoke(self):
  with patch.dict(os.environ,{'GITHUB_EVENT_PATH':str(self.event)}),patch.object(self.q,'issues',lambda:self.items),patch.object(self.q,'gh',self.gh): self.q.main()
 def test_pause_blocks_dispatch(self):
  self.items=[self.item(1,['auto','needs-pm']),self.item(2,['auto','대기'])];self.invoke()
  self.assertFalse(any(x[:2]==('workflow','run') for x in self.calls))
 def test_reservation_blocks_dispatch(self):
  self.items=[self.item(1,['auto','진행중']),self.item(2,['auto','대기'])];self.invoke();self.assertFalse(self.calls)
 def test_oldest_selected_and_reserved_before_dispatch(self):
  self.items=[self.item(8,['auto','대기']),self.item(3,['auto','대기'])];self.invoke()
  reserve=next(i for i,x in enumerate(self.calls) if x[:3]==('issue','edit','3') and '진행중' in x)
  dispatch=next(i for i,x in enumerate(self.calls) if x[:2]==('workflow','run'))
  self.assertLess(reserve,dispatch);self.assertIn('issue=3',self.calls[dispatch])
 def test_unplanned_service_is_not_closed(self):
  self.items=[self.item(1,['auto','서비스'])];self.invoke()
  self.assertFalse(any(x[:2]==('issue','close') for x in self.calls))
 def test_only_own_completed_children_close_service(self):
  self.items=[self.item(1,['auto','서비스']),self.item(2,['auto','서비스']),self.item(3,['auto'],'closed','<!-- ai-service:1:feature:1 -->')]
  self.invoke();closes=[x for x in self.calls if x[:2]==('issue','close')]
  self.assertEqual(closes,[('issue','close','1','--reason','completed')])
 def test_skipped_run_from_bot_comment_changes_nothing(self):
  self.items=[self.item(4,['auto','진행중'])];self.finish('plan #4 issue_comment','skipped');self.invoke()
  self.assertEqual(self.issue_writes(),[])
 def test_run_woken_by_pr_comment_is_ignored(self):
  self.issue_api={'number':3,'labels':[],'pull_request':{}};self.finish('plan #3 issue_comment','failure');self.invoke()
  self.assertEqual(self.issue_writes(),[])
 def test_real_failure_still_flags_issue(self):
  self.issue_api={'number':4,'labels':[{'name':'진행중'}]};self.finish('build #4 round 1','failure');self.invoke()
  self.assertIn(('issue','edit','4','--remove-label','진행중'),self.calls)
  self.assertIn(('issue','edit','4','--add-label','needs-pm'),self.calls)
 def test_cancelled_plan_run_on_feature_issue_changes_nothing(self):
  # 라벨을 여러 개 붙여 plan 실행이 동시 실행 제한으로 취소된 경우: needs-pm도, 진행중 해제도 하지 않는다.
  self.issue_api={'number':29,'labels':[{'name':'auto'},{'name':'진행중'}]};self.finish('plan #29 issues','cancelled');self.invoke()
  self.assertEqual(self.issue_writes(),[])
 def test_cancelled_plan_run_on_service_issue_still_flags(self):
  self.issue_api={'number':2,'labels':[{'name':'auto'},{'name':'서비스'}]};self.finish('plan #2 issue_comment','cancelled');self.invoke()
  self.assertIn(('issue','edit','2','--add-label','needs-pm'),self.calls)
 def test_cancelled_build_run_still_flags(self):
  self.issue_api={'number':22,'labels':[{'name':'auto'},{'name':'진행중'}]};self.finish('build #22 round 1','cancelled');self.invoke()
  self.assertIn(('issue','edit','22','--add-label','needs-pm'),self.calls)
 def test_inflight_run_blocks_selection(self):
  self.items=[self.item(2,['auto','대기'])];self.runs=[{'status':'in_progress'}];self.invoke()
  self.assertFalse(any(x[:2]==('workflow','run') for x in self.calls))

if __name__=='__main__': unittest.main()
