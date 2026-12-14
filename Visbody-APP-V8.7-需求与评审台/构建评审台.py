from pathlib import Path
import json,re,html,urllib.parse as u
from markdown_it import MarkdownIt
root=Path(__file__).resolve().parent
md=MarkdownIt('commonmark',{'html':True}).enable('table')
docs={}; rows=json.loads((root/'资源/页面索引.json').read_text())
by_id = {r['id']: r for r in rows}
assert len(by_id) == len(rows)
for row in rows:
 seen = {row['id']}
 parent = row.get('parent')
 while parent:
  if parent in seen or parent not in by_id:
   raise ValueError(f"目录关系无效 {row['name']}")
  seen.add(parent)
  parent = by_id[parent].get('parent')
targets = {r['name']: {'steps': r['steps'], 'marker': r['marker']} for r in rows}
if len(targets) != len(rows):
 raise ValueError("评审目标名称重复")
web = root.parent / 'VisBodyAPP-V8.6-source' / 'web'
if web.is_dir():
 (web / 'review-targets.json').write_text(json.dumps(targets, ensure_ascii=False, indent=1) + '\n')
for p in sorted((root/'文档').glob('*.md')):
 s=p.read_text()
 def diagram(m):
  return '\n<pre class="mermaid">'+html.escape(m[1])+'</pre>\n'
 s=re.sub(r'```mermaid\n(.*?)\n```',diagram,s,flags=re.S)
 out=md.render(s)
 def url(m):
  attr,raw=m.groups();link=html.unescape(raw)
  if link.startswith(('http:', 'https:', '#','data:')):return m[0]
  return attr+'="'+html.escape('文档/'+link,quote=True)+'"'
 out=re.sub(r'(href|src)="([^"]*)"',url,out)
 docs[p.name]=out
payload=json.dumps({'docs':docs,'rows':rows},ensure_ascii=False).replace('<','\\u003c')
(root/'资源/正文.js').write_text('window.PRD='+payload)

# file:// blocks fetch(). Keep a local, non-executable snapshot of the template.
training=(root/'文档'/'06 训练详细需求.html').read_text(encoding='utf-8')
(root/'资源'/'训练正文.js').write_text('window.visbodyTrainingDocument='+json.dumps(training,ensure_ascii=False).replace('<','\\u003c')+';',encoding='utf-8')
