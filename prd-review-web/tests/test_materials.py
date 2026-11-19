import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server

class MaterialCollection(unittest.TestCase):
    def test_nested_cross_site_and_unavailable_reference(self):
        root='https://visbodydev.yuque.com/team/book/main'
        demo='https://demo.example/prototype'
        rules='https://visbodydev.yuque.com/team/book/rules'
        locked='https://visbodydev.yuque.com/team/book/locked'
        def document(url):
            if url==locked:raise ValueError('无权访问')
            if url==root:return {'text':'# 主需求\n交互 Demo '+demo+'\n![图](https://assets.example/s.png)\n# 延期\nhttps://old.example/p'}
            return {'text':'# 原需求\n跳回 '+root+'\n引用 '+locked}
        audit={'captures':[{'id':1,'url':demo,'title':'交互原型','action':'打开','text':'产品规则','links':[{'url':rules,'label':'规则','context':''}]}],'operations':[],'pending':[]}
        data={'url':root}
        with patch.object(server,'validate'),patch.object(server,'job_update'),patch.object(server,'import_document',side_effect=document),patch.object(server,'browser_evidence',return_value=audit) as browser:
            server.collect_materials(data,'job')
        self.assertEqual(browser.call_count,1)
        self.assertEqual([r['url'] for r in data['_materials']],[root,demo,rules,locked])
        self.assertEqual(data['_materials'][2]['parent'],'M2')
        self.assertEqual(data['_materials'][-1]['status'],'待核验')
        self.assertIn('M3 原需求',data['text'])

    def test_root_error_stops_review(self):
        with patch.object(server,'validate'),patch.object(server,'job_update'),patch.object(server,'browser_evidence',side_effect=TimeoutError('超时')):
            with self.assertRaises(TimeoutError):
                server.collect_materials({'url':'https://demo.example/doc'},'job')
