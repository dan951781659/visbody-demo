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

TEAM = [('hudandan','胡丹丹','admin'), ('ouyaping','欧亚平','member'),
        ('liumeng','刘蒙','member'), ('liyang','李杨','member'), ('changjunjie','常俊杰','member')]

def public_users(path):
    return [dict(username=k, name=v['name'], role=v['role'], enabled=v.get('enabled',True))
            for k,v in sorted(read_users(path).items())]

def manage_user(path, action, data, actor=None):
    """Serialize HTTP and CLI changes across processes; keep history ownership stable."""
    import fcntl
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    with open(str(path)+'.lock','a') as lock:
        os.chmod(str(path)+'.lock',0o600)
        fcntl.flock(lock,fcntl.LOCK_EX)
        users=read_users(path);result={}
        def create(username,name,role):
            if username in users:raise ValueError('账号已存在')
            if not isinstance(username,str) or not 1<=len(username)<=64 or not all(ord(c)<128 for c in username) or not username.replace('-','').replace('_','').isalnum():raise ValueError('账号须为1至64位英文、数字、短横线或下划线')
            if not isinstance(name,str) or not 1<=len(name.strip())<=50:raise ValueError('姓名须为1至50个字符')
            if role not in ('admin','member'):raise ValueError('角色无效')
            password=secrets.token_urlsafe(15)
            users[username]={'name':name.strip(),'role':role,'enabled':True,'password':password_hash(password)}
            return {'username':username,'name':name.strip(),'password':password}
        username=data.get('username','')
        if action=='create':result=create(username,data.get('name',''),data.get('role','member'))
        elif action=='team':
            result={'created':[],'existing':[]}
            for username,name,role in TEAM:
                if username in users:result['existing'].append(username)
                else:result['created'].append(create(username,name,role))
        elif action in ('reset','update'):
            if username not in users:raise ValueError('账号不存在')
            if action=='reset':
                password=secrets.token_urlsafe(15);users[username]['password']=password_hash(password)
                result={'username':username,'password':password}
            else:
                enabled=data.get('enabled',users[username].get('enabled',True));role=data.get('role',users[username]['role'])
                if not isinstance(enabled,bool) or role not in ('admin','member'):raise ValueError('状态或角色无效')
                if username==actor and (not enabled or role!='admin'):raise ValueError('不能停用或降级当前管理员账号')
                users[username].update(enabled=enabled,role=role)
        else:raise ValueError('未知账号操作')
        if not any(u.get('enabled',True) and u['role']=='admin' for u in users.values()):raise ValueError('至少保留一个启用的管理员')
        tmp=path.with_name(path.name+'.'+secrets.token_hex(8)+'.tmp')
        try:
            fd=os.open(str(tmp),os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
            with os.fdopen(fd,'w') as stream:json.dump(users,stream,ensure_ascii=False)
            tmp.replace(path)
        finally:
            if tmp.exists():tmp.unlink()
        return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description='账号管理；--init-team 创建团队账号并输出一次性初始密码')
    p.add_argument('username',nargs='?');p.add_argument('--name');p.add_argument('--admin',action='store_true')
    p.add_argument('--init-team',action='store_true')
    p.add_argument('--file',default=os.environ.get('REVIEW_USERS_FILE',str(Path(os.environ.get('REVIEW_DATA_DIR',str(Path(__file__).resolve().parent/'.local')))/'users.json')))
    a=p.parse_args()
    if a.init_team:
        print(json.dumps(manage_user(a.file,'team',{}),ensure_ascii=False,indent=2))
    else:
        if not a.username or not a.name:p.error('请提供账号和 --name，或使用 --init-team')
        result=manage_user(a.file,'create',{'username':a.username,'name':a.name,'role':'admin' if a.admin or not read_users(a.file) else 'member'})
        print(json.dumps(result,ensure_ascii=False,indent=2))
