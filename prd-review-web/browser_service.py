"""Private browser worker API. Deploy without application secrets or database mounts."""
import base64,json,os,secrets,tempfile,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from browser_audit import inspect
LIMIT=threading.BoundedSemaphore(1)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def reply(self,status,data):
        raw=json.dumps(data,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
    def do_GET(self):self.reply(200,{'ok':True}) if self.path=='/health' else self.reply(404,{})
    def do_POST(self):
        key=os.environ.get('BROWSER_SERVICE_TOKEN','')
        if not key or not secrets.compare_digest(self.headers.get('Authorization',''),'Bearer '+key):return self.reply(401,{'error':'浏览器服务未授权'})
        if self.path!='/inspect':return self.reply(404,{})
        n=int(self.headers.get('Content-Length','0'))
        if n>4000:return self.reply(413,{'error':'请求过大'})
        if not LIMIT.acquire(False):return self.reply(429,{'error':'浏览器正忙，请稍后重试'})
        try:
            data=json.loads(self.rfile.read(n))
            with tempfile.TemporaryDirectory() as d:
                report=inspect(data['url'],Path(d),os.environ.get('BROWSER_ASSET_HOSTS',''))
                for c in report['captures']:c['image']=base64.b64encode((Path(d)/c['file']).read_bytes()).decode()
                self.reply(200,report)
        except Exception as e:self.reply(400,{'error':str(e)[:500]})
        finally:LIMIT.release()
if __name__=='__main__':ThreadingHTTPServer((os.environ.get('BROWSER_HOST','127.0.0.1'),8770),Handler).serve_forever()
