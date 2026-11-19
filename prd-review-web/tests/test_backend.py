import unittest,tempfile,sys,json,time,threading,urllib.request,urllib.error,base64,os
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from accounts import password_hash,verify
from browser_audit import public_hosts
class Backend(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.old=(server.LOCAL,server.USERS_FILE,server.HOST)
  server.LOCAL=Path(self.tmp.name);server.USERS_FILE=server.LOCAL/'users.json';server.HOST='127.0.0.1'
  self.users={'alice':{'name':'Alice','role':'member','password':password_hash('alice-test-password')},'bob':{'name':'Bob','role':'member','password':password_hash('bob-test-password')},'admin':{'name':'管理员','role':'admin','password':password_hash('admin-test-password')}}
  server.USERS_FILE.write_text(json.dumps(self.users));server.history_db().close()
  self.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler);self.thread=threading.Thread(target=self.http.serve_forever,daemon=True);self.thread.start()
 def tearDown(self):
  self.http.shutdown();self.http.server_close();server.LOCAL,server.USERS_FILE,server.HOST=self.old;self.tmp.cleanup()
 def request(self,path,user=None,data=None):
  headers={}
  if user:headers['Authorization']='Basic '+base64.b64encode((user+':'+user+'-test-password').encode()).decode()
  if data is not None:headers['Content-Type']='application/json'
  req=urllib.request.Request('http://127.0.0.1:'+str(self.http.server_port)+path,data=json.dumps(data).encode() if data is not None else None,headers=headers)
  try:
   with urllib.request.urlopen(req) as r:return r.status,json.load(r)
  except urllib.error.HTTPError as e:
   raw=e.read();return e.code,json.loads(raw) if raw else {}
 def test_account_management_permissions_and_lifecycle(self):
  self.assertEqual(self.request('/api/users','alice')[0],403)
  self.assertEqual(self.request('/api/users','alice',{'action':'team'})[0],403)
  status,result=self.request('/api/users','admin',{'action':'team'})
  self.assertEqual(status,200);self.assertEqual(len(result['created']),5)
  users=json.loads(server.USERS_FILE.read_text())
  for account in result['created']:
   self.assertTrue(verify(account['password'],users[account['username']]['password']))
  self.assertEqual(users['hudandan']['role'],'admin')
  status,again=self.request('/api/users','admin',{'action':'team'})
  self.assertEqual(again['created'],[]);self.assertEqual(len(again['existing']),5)
  self.assertEqual(users,json.loads(server.USERS_FILE.read_text()))
  listing=self.request('/api/users','admin')[1]
  self.assertNotIn('password',json.dumps(listing))
  self.assertEqual(self.request('/api/users','admin',{'action':'update','username':'alice','enabled':False})[0],200)
  self.assertEqual(self.request('/api/history','alice')[0],401)
  self.assertEqual(self.request('/api/users','admin',{'action':'update','username':'admin','enabled':False})[0],400)
  self.assertEqual(self.request('/api/users','admin',{'action':'update','username':'alice','enabled':True})[0],200)
  self.assertEqual(self.request('/api/history','alice')[0],200)
  status,reset=self.request('/api/users','admin',{'action':'reset','username':'alice'})
  self.assertEqual(status,200)
  self.assertEqual(self.request('/api/history','alice')[0],401)
  self.assertTrue(verify(reset['password'],json.loads(server.USERS_FILE.read_text())['alice']['password']))
  self.assertEqual(server.USERS_FILE.stat().st_mode & 0o777,0o600)
 def test_last_admin_and_duplicate_account_guard(self):
  from accounts import manage_user
  with self.assertRaises(ValueError):manage_user(server.USERS_FILE,'update',{'username':'admin','role':'member'})
  self.assertEqual(self.request('/api/users','admin',{'action':'create','username':'alice','name':'覆盖'})[0],400)
  self.assertEqual(self.request('/api/users','admin',{'action':'create','username':'../x','name':'坏账号'})[0],400)
 def test_persistent_shared_config_installation(self):
  import importlib.util
  spec=importlib.util.spec_from_file_location('config_installer',Path(server.__file__).parent/'deploy'/'install_service_config.py')
  installer=importlib.util.module_from_spec(spec);spec.loader.exec_module(installer)
  source=server.LOCAL/'source.json';target=server.LOCAL/'persistent'/'service-config.json'
  data={'ai':{'key':'fixture-key','base':'https://example.com/v1','model':'fixture-model'},'yuque':{'token':'fixture-token'}}
  source.write_text(json.dumps(data));installer.install(source,target)
  self.assertEqual(target.stat().st_mode & 0o777,0o600)
  with patch.object(server,'SYSTEM_CONFIG_FILE',target),patch.dict(os.environ,{'REVIEW_CONFIG_FILE':'','REVIEW_API_KEY':'','REVIEW_API_BASE':'','REVIEW_MODEL':''}):
   self.assertEqual(server.ai_settings({}),('fixture-key','https://example.com/v1','fixture-model'))
   self.assertEqual(server.saved_yuque()['token'],'fixture-token')
   status,response=self.request('/api/status','alice')
   self.assertTrue(response['configured']);self.assertTrue(response['yuque']['saved'])
   override=server.LOCAL/'override.json';override.write_text(json.dumps({'ai':{'key':'override'}}))
   with patch.dict(os.environ,{'REVIEW_CONFIG_FILE':str(override)}):self.assertEqual(server.saved_ai()['key'],'override')
  source.write_text('{}')
  with self.assertRaises(ValueError):installer.install(source,target)
  self.assertEqual(json.loads(target.read_text()),data)
 def test_passwords(self):
  self.assertTrue(verify('alice-test-password',self.users['alice']['password']));self.assertFalse(verify('wrong',self.users['alice']['password']))
 def test_auth_roles_and_history(self):
  self.assertEqual(self.request('/api/history')[0],401)
  self.assertEqual(self.request('/api/config','alice',{'key':'not-a-real-key','remember':True})[0],403)
  with server.history_db() as db:
   db.execute('INSERT INTO reviews VALUES (?,?,?,?,?,?,?,?)',('a','now','Alice','A',80,'达标','{"id":"a"}','alice'))
   db.execute('INSERT INTO reviews VALUES (?,?,?,?,?,?,?,?)',('b','now','Bob','B',90,'优秀','{"id":"b"}','bob'))
  self.assertEqual(len(self.request('/api/history','alice')[1]['items']),1)
  self.assertEqual(len(self.request('/api/history','admin')[1]['items']),2)
  self.assertEqual(self.request('/api/history/b','alice')[0],404)
 def test_job_and_evidence_owner(self):
  jid='a'*32
  with server.history_db() as db:db.execute('INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?,?)',(jid,'alice','{}','running','browser','','',0,0))
  directory=server.LOCAL/'evidence'/jid;directory.mkdir(parents=True);(directory/'01.jpg').write_bytes(b'test')
  self.assertEqual(self.request('/api/jobs/'+jid,'bob')[0],404)
  self.assertEqual(self.request('/api/evidence/'+jid+'/01.jpg','bob')[0],404)
  self.assertEqual(self.request('/api/evidence/../users.json','alice')[0],404)
  with patch('threading.Thread.start'):server.start_worker()
  self.assertEqual(self.request('/api/jobs/'+jid,'alice')[1]['status'],'interrupted')
 def test_csrf(self):
  req=urllib.request.Request('http://127.0.0.1:'+str(self.http.server_port)+'/api/yuque',data=b'{}',headers={'Origin':'https://evil.example','Authorization':'Basic '+base64.b64encode(b'alice:alice-test-password').decode()})
  with self.assertRaises(urllib.error.HTTPError) as e:urllib.request.urlopen(req)
  self.assertEqual(e.exception.code,400)
 def test_submit_identity_and_secrets(self):
  with patch.object(server,'ai_settings',return_value=('key','https://example.com','model')):
   status,res=self.request('/api/jobs','alice',{'text':'需求'*50,'uploader':'伪造姓名','key':'nope'})
  self.assertEqual(status,202)
  with server.history_db() as db:payload=json.loads(db.execute('SELECT payload FROM jobs WHERE id=?',(res['id'],)).fetchone()[0])
  self.assertEqual(payload['uploader'],'Alice');self.assertNotIn('key',payload)
  server.JOB_QUEUE.get_nowait();server.JOB_QUEUE.task_done()
 def test_worker_scores_and_links_history(self):
  data={'text':'P0 requirement text '*20,'uploader':'Alice','scope':'all'}
  model={'dimensions':[{'name':n,'summary':'Test explanation','items':[{'name':x,'score':5,'reason':'Clear requirement','evidence':'','line':None,'suggestion':''} for x in items]} for n,_,items in server.RUBRIC],'summary':'Test report','pending':[],'excluded':[],'scope_note':'Test scope'}
  identity={'username':'alice','name':'Alice','role':'member'}
  with patch.object(server,'ai_settings',return_value=('fake','https://example.com/v1','test-model')):
   job=server.submit_job(data,identity)
   task=server.JOB_QUEUE.get_nowait()
   server.JOB_QUEUE.task_done()
   with patch.object(server.JOB_QUEUE,'get',side_effect=[task,SystemExit()]),patch.object(server.JOB_QUEUE,'task_done'),patch.object(server,'chat_endpoint',return_value='https://example.com/v1/chat/completions'),patch.object(server,'chat_call',return_value={'choices':[{'message':{'content':json.dumps(model)}}]}):
    with self.assertRaises(SystemExit):server.job_worker()
  status,result=self.request('/api/jobs/'+job['id'],'alice')
  self.assertEqual(status,200);self.assertEqual(result['status'],'completed')
  self.assertEqual(self.request('/api/history/'+result['report_id'],'alice')[1]['total'],100)
  self.assertEqual(self.request('/api/history/'+result['report_id'],'bob')[0],404)
 def test_shared_config_ignores_request_credentials(self):
  config={'ai':{'key':'server-key','base':'https://example.com/v1','model':'shared-model'},'yuque':{'token':'shared-token'}}
  (server.LOCAL/'service-config.json').write_text(json.dumps(config))
  with patch.dict(os.environ,{'REVIEW_API_KEY':'','REVIEW_API_BASE':'','REVIEW_MODEL':''}):
   self.assertEqual(server.ai_settings({'key':'client-key','base':'https://evil.example'}),('server-key','https://example.com/v1','shared-model'))
  server.REQUEST_USER.identity={'username':'bob'}
  self.assertEqual(server.saved_yuque()['token'],'shared-token')
  status,body=self.request('/api/status','alice')
  self.assertEqual(status,200)
  self.assertNotIn('server-key',json.dumps(body));self.assertNotIn('shared-token',json.dumps(body))
  self.assertEqual(self.request('/api/yuque','admin',{'token':'overwrite'})[0],403)
 def test_submission_has_no_account_quota(self):
  with server.history_db() as db:
   for i in range(12):db.execute('INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?,?)',(str(i),'alice','{}','running','','','',time.time(),time.time()))
  with patch.object(server,'ai_settings',return_value=('test','','')):
   status,result=self.request('/api/jobs','alice',{'text':'test '*30,'uploader':'Alice'})
  self.assertEqual(status,202)
  server.JOB_QUEUE.get_nowait();server.JOB_QUEUE.task_done()
 def test_browser_private_address_blocked(self):
  with patch('browser_audit.socket.getaddrinfo',return_value=[(2,1,6,'',('127.0.0.1',443))]):
   with self.assertRaises(ValueError):public_hosts('https://example.com/')
  for url in ['http://example.com','https://u:p@example.com','https://example.com:444']:
   with self.assertRaises(ValueError):public_hosts(url)
 def test_grade_pending_prevents_ready(self):
  r={'total':95,'dimensions':[{'name':'可阅读性与表达质量','earned':20,'possible':20}],'pending':['未检查页面']}
  self.assertEqual(server.review_grade(r,'p0')['status'],'待材料核验')
if __name__=='__main__':unittest.main()
