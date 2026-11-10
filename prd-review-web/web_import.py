"""Public interactive requirements: static evidence, never execute remote scripts."""
import re,json,urllib.parse,urllib.request,urllib.error
from package_import import plain

def import_web(url,validate,redirect):
 def read(target):
  validate(target)
  req=urllib.request.Request(target,headers={'User-Agent':'PRDReview/1.0','Accept':'text/html,text/plain,application/javascript'})
  try:
   with urllib.request.build_opener(redirect).open(req,timeout=20) as r:
    if urllib.parse.urlsplit(r.url).netloc!=urllib.parse.urlsplit(url).netloc:raise ValueError('网页跳转到其他站点，可能需要登录。请将需求站点设为可访问后重试')
    b=r.read(1500001)
    if len(b)>1500000:raise ValueError('单份网页材料过大')
    return b.decode('utf-8','replace')
  except urllib.error.HTTPError as e:
   if e.code in (401,403):raise ValueError('需求网页拒绝后端访问（HTTP '+str(e.code)+'）。请在站点发布设置中允许目标使用者访问；浏览器登录态不会自动传给审阅台。无需上传ZIP，权限调整后使用原链接重试。')
   raise
 html=read(url);text=plain(html)
 if len(text)<80:raise ValueError('页面依赖动态渲染，当前未取得需求文字，不能评分；请提供同站点可访问的规则页链接')
 refs=re.findall(r'<(?:script|a)\b[^>]*(?:src|href)=[\"\']([^\"\']+)',html,re.I)
 out=['# 需求网页链接导入','来源：'+url,'核验范围：仅取得静态材料；未操作按钮、切换页面或验证动效。脚本覆盖前后文本不等于最终规则。','## 主页面',text]
 base=urllib.parse.urlsplit(url);prefix=base.path.rsplit('/',1)[0]+'/'
 pending=['浏览器最终渲染、脚本覆盖顺序及实际交互待核验'];seen=set();count=0
 for ref in refs:
  target=urllib.parse.urljoin(url,ref);p=urllib.parse.urlsplit(target)
  if p.netloc!=base.netloc or not p.path.startswith(prefix) or target in seen:continue
  seen.add(target);name=p.path.rsplit('/',1)[-1]
  if not (name.endswith(('.md','.html')) or ('rule' in name and name.endswith('.js'))):continue
  if count>=12:pending.append('更多关联页面尚未读取');break
  try:raw=read(target)
  except Exception:pending.append(target+' 读取失败，不能认定缺失');continue
  if name.endswith('.js'):
   chunks=[]
   for lit in re.findall(r'"(?:[^"\\]|\\.)*"',raw):
    try:v=json.loads(lit)
    except Exception:continue
    if '<p' in v or '<h' in v:chunks.append(plain(v))
   body='规则脚本文字（覆盖关系待确认）：\n'+'\n'.join(chunks)
  else:body=plain(raw) if name.endswith('.html') else raw
  if len(body)>15000:pending.append(target+' 内容超过单材料容量，仅提取前15000字，剩余待核验')
  out+=['\n## 来源材料：'+target,body[:15000]];count+=1
 text='\n'.join(out)+'\n## 待核验\n'+'\n'.join('- '+x for x in pending)
 if len(text)>95000:raise ValueError('关联材料超出评分容量，请使用具体功能页面链接')
 return {'text':text,'url':url,'source':'需求网页及关联规则（静态提取）','pending':pending}
