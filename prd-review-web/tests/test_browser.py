"""Real Chromium with a controlled in-memory requirements site; no external document data."""
import unittest,tempfile,sys,os,json,importlib.util
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from browser_audit import inspect
HTML='''<!doctype html><html lang="zh"><meta charset="utf-8"><style>body{font:20px sans-serif;padding:40px;background:#f5f7f2}button{padding:14px;margin:10px}</style><h1>P0 测试需求：报告入口</h1><p>本期交付报告列表与查看详情。点击查看后展示报告详情；点击返回后恢复列表。暂无报告显示空状态。此为自动化测试材料，不是真实需求。</p><button onclick="document.querySelector('#panel').innerHTML='<h2>报告详情</h2><p>本次报告结果正常，点击返回列表。</p>'">查看报告</button><button onclick="document.querySelector('#panel').innerHTML='<h2>暂无报告</h2><p>请先完成一次测量。</p>'">空状态</button><button>提交数据</button><div id="panel"><h2>报告列表</h2><p>报告一</p></div></html>'''
HTML=HTML.replace('</html>', '<select aria-label="报告类型"><option value="a">类型A</option><option value="b">类型B</option></select><input type="search" aria-label="搜索报告"></html>')
@unittest.skipUnless(importlib.util.find_spec('playwright'), 'Browser tests require Playwright')
class BrowserTest(unittest.TestCase):
 def test_render_actions_and_screenshots(self):
  from playwright.sync_api import BrowserContext
  original=BrowserContext.route
  def register(context,pattern,handler,**kw):
   def fixture(route):
    if route.request.url.startswith('https://example.com/demo/'):
     route.fulfill(status=200,content_type='text/html',body=HTML)
    else:handler(route)
   return original(context,pattern,fixture,**kw)
  with tempfile.TemporaryDirectory() as d,patch.object(BrowserContext,'route',register),patch('browser_audit.public_hosts',return_value={'example.com':'93.184.216.34'}):
   result=inspect('https://example.com/demo/',Path(d))
   self.assertGreaterEqual(len(result['captures']),5)
   self.assertTrue(any('下拉' in o['action'] for o in result['operations']))
   self.assertTrue(any('搜索' in o['action'] for o in result['operations']))
   self.assertTrue(any('查看报告'==o['action'] for o in result['operations']))
   self.assertTrue(any('提交数据' in x for x in result['pending']))
   for c in result['captures']:self.assertGreater((Path(d)/c['file']).stat().st_size,1000)
   dest=os.environ.get('BROWSER_FIXTURE_OUTPUT')
   if dest:
    import shutil
    out=Path(dest);out.mkdir(parents=True,exist_ok=True)
    for c in result['captures']:shutil.copyfile(Path(d)/c['file'],out/c['file'])
    (out/'manifest.json').write_text(json.dumps(result,ensure_ascii=False))
if __name__=='__main__':unittest.main()
