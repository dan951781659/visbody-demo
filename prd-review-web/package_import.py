"""Read-only interactive requirement package importer. Never executes uploaded scripts."""
import io,zipfile,re,json
from pathlib import PurePosixPath
from html.parser import HTMLParser
class Text(HTMLParser):
 def __init__(self):super().__init__();self.parts=[];self.skip=0
 def handle_starttag(self,t,a):
  if t in ('script','style'):self.skip+=1
  if t in ('h1','h2','h3','h4','p','li','br','tr','button','option'):self.parts.append('\n')
 def handle_endtag(self,t):
  if t in ('script','style'):self.skip=max(0,self.skip-1)
 def handle_data(self,d):
  if not self.skip:self.parts.append(d)
def plain(s):
 p=Text();p.feed(s);return re.sub(r'\n\s*\n+','\n', ''.join(p.parts)).strip()
def import_package(raw):
 if len(raw)>150*1024*1024:raise ValueError('ZIP不得超过150MB')
 z=zipfile.ZipFile(io.BytesIO(raw));entries=z.infolist()
 if len(entries)>5000 or sum(i.file_size for i in entries)>300*1024*1024:raise ValueError('压缩包文件过多或展开体积超过300MB')
 names=[]
 for i in entries:
  n=i.filename;p=PurePosixPath(n)
  if p.is_absolute() or '..' in p.parts:raise ValueError('ZIP包含不安全路径')
  if i.flag_bits&1:raise ValueError('不支持加密ZIP')
  if not n.endswith('/') and '__MACOSX' not in p.parts and 'node_modules' not in p.parts and not p.name.startswith('.'):
   names.append(n)
 if not names:raise ValueError('没有可读取文档')
 root=PurePosixPath(names[0]).parts[0]+'/' if all(n.startswith(PurePosixPath(names[0]).parts[0]+'/') for n in names) else ''
 pages=[n for n in names if n.endswith('.html')]
 out=['# 交互式需求包审阅材料','说明：以下为静态提取材料，不是浏览器运行结果。页面链接与脚本存在不代表已验证可用性、覆盖或动效。规则补丁按加载顺序生效，历史、替换前文案不能认定为当前需求。未确认最终规则请列为待确认，不扣冲突分。','## 页面清单']
 out.extend('- '+n[len(root):] for n in pages)
 selected=[n for n in names if n.endswith('.md') and n[len(root):].count('/')==0 and 'CHANGELOG' not in n]
 selected += [n for n in pages if n[len(root):].count('/')==0]
 selected += [n for n in names if PurePosixPath(n).name in ('rulebook-data.js','rulebook-v3-data.js','rulebook-v3-appendix.js')]
 for n in selected:
  info=z.getinfo(n)
  if info.file_size>500000:continue
  s=z.read(n).decode('utf-8','replace');kind=PurePosixPath(n).suffix
  if kind=='.html':
   order=re.findall(r'<script[^>]+src=[\"\']([^\"\']+)',s,re.I)
   s=plain(s)+'\n脚本加载顺序：'+' → '.join(order)
  elif kind=='.js':
   chunks=[]
   for lit in re.findall(r'"(?:[^"\\]|\\.)*"',s):
    try:v=json.loads(lit)
    except Exception:continue
    if '<p' in v or '<h' in v:chunks.append(plain(v))
   s='规则源码文本（可能包含替换前后或覆盖数据，未经运行确认）：\n'+'\n'.join(chunks)
  s=s[:18000]
  out+=['\n## 来源文件：'+n[len(root):],s]
 result='\n'.join(out)
 if len(result)>95000:raise ValueError('提取材料超过评分容量，请拆分当前版本模块后上传')
 return {'text':result,'source':'交互式ZIP静态材料','pages':len(pages),'files':len(selected),'pending':['运行最终页面确认规则覆盖顺序','实际操作各端页面、状态、动效及关联跳转']}
