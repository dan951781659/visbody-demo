"""Start both backend services locally; production uses compose.yaml."""
import os,sys,subprocess,secrets,time,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent
if __name__=='__main__':
    env=os.environ.copy();data=Path(env.get('REVIEW_DATA_DIR',str(ROOT/'.local')));data.mkdir(exist_ok=True,parents=True)
    token=data/'browser-service-token'
    if not token.exists():token.write_text(secrets.token_urlsafe(32));token.chmod(0o600)
    env.setdefault('BROWSER_SERVICE_TOKEN',token.read_text().strip())
    chrome=Path('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    if chrome.exists():env.setdefault('BROWSER_EXECUTABLE',str(chrome))
    children=[]
    try:
        children.append(subprocess.Popen([sys.executable,'-B',str(ROOT/'browser_service.py')],env=env,cwd=ROOT))
        time.sleep(0.7)
        if children[0].poll() is not None:raise RuntimeError('浏览器服务未启动，请检查8770端口')
        children.append(subprocess.Popen([sys.executable,'-B',str(ROOT/'server.py')],env=env,cwd=ROOT))
        while all(p.poll() is None for p in children):time.sleep(1)
    except KeyboardInterrupt:pass
    finally:
        for p in children:
            if p.poll() is None:p.terminate()
        for p in children:
            try:p.wait(timeout=10)
            except subprocess.TimeoutExpired:p.kill()
