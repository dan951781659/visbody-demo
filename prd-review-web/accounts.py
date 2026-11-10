"""Individual accounts with PBKDF2 hashes; no plaintext credentials on disk."""
import os,json,hashlib,hmac,secrets,getpass,argparse
from pathlib import Path

def password_hash(password,salt=None):
    salt=salt or secrets.token_hex(16)
    return salt+':'+hashlib.pbkdf2_hmac('sha256',password.encode(),salt.encode(),310000).hex()

def verify(password,encoded):
    try:return hmac.compare_digest(password_hash(password,encoded.split(':')[0]),encoded)
    except (ValueError,AttributeError):return False

def read_users(path):
    try:return json.loads(Path(path).read_text())
    except FileNotFoundError:return {}

if __name__=='__main__':
    p=argparse.ArgumentParser(description='新增/更新审阅台账号，密码以安全提示输入')
    p.add_argument('username');p.add_argument('--name',required=True);p.add_argument('--admin',action='store_true');p.add_argument('--file',default=os.environ.get('REVIEW_USERS_FILE','.local/users.json'))
    a=p.parse_args()
    if not all(ord(char)<128 for char in a.username) or not a.username.replace('-','').replace('_','').isalnum():p.error('账号仅支持英文字母、数字、短横线和下划线')
    if not 1<=len(a.name.strip())<=50:p.error('Name must contain 1-50 characters')
    password=getpass.getpass('密码（至少12位）：')
    if len(password)<12 or password!=getpass.getpass('再次输入：'):p.error('密码长度不足或两次输入不一致')
    path=Path(a.file);path.parent.mkdir(parents=True,exist_ok=True);users=read_users(path)
    users[a.username]={'name':a.name,'role':'admin' if a.admin else 'member','password':password_hash(password)}
    tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(users,ensure_ascii=False));tmp.chmod(0o600);tmp.replace(path)
    print('账号已保存：'+a.username)
