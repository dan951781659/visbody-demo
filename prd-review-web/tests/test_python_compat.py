"""可在 Python 3.6+ 运行的 HTTP 兼容回归检查，无网络或真实密钥。"""

import importlib.util
import io
import json
import os
import runpy
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock


SOURCE = Path(__file__).resolve().parents[1] / 'server.py'
sys.path.insert(0, str(SOURCE.parent))
spec = importlib.util.spec_from_file_location('review_server', str(SOURCE))
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)


class MemoryConnection:
    def __init__(self, request):
        self.request = io.BytesIO(request)
        self.response = bytearray()

    def makefile(self, *args, **kwargs):
        return self.request

    def sendall(self, data):
        self.response.extend(data)


class CompatibilityTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        public = self.root / 'public'
        public.mkdir()
        (public / 'index.html').write_text('需求审阅台测试', encoding='utf-8')
        (public / 'nested').mkdir()
        (public / 'nested' / 'index.html').write_text('nested', encoding='utf-8')
        local = self.root / '.local'
        local.mkdir()
        (local / 'ai.json').write_text(json.dumps({'key': 'private-test-value'}))
        (self.root / 'server.py').write_text('private-source')
        for name, value in (('PUBLIC', public), ('LOCAL', local),
                            ('USERS_FILE', local / 'users.json'), ('HOST', '127.0.0.1')):
            patch = mock.patch.object(server, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def request(self, path, method='GET'):
        raw = ('{} {} HTTP/1.0\r\nHost: localhost\r\n\r\n'.format(method, path)).encode()
        connection = MemoryConnection(raw)
        server.Handler(connection, ('127.0.0.1', 12345), object())
        head, _, body = bytes(connection.response).partition(b'\r\n\r\n')
        status = int(head.split(b' ', 2)[1])
        return status, head, body

    def test_homepage_independent_of_working_directory(self):
        before = os.getcwd()
        status, _, body = self.request('/')
        self.assertEqual(status, 200)
        self.assertEqual(body.decode('utf-8'), '需求审阅台测试')
        self.assertEqual(os.getcwd(), before)

    def test_nested_static_directory(self):
        self.assertEqual(self.request('/nested')[0], 301)
        status, _, body = self.request('/nested/')
        self.assertEqual((status, body), (200, b'nested'))

    def test_head(self):
        status, head, body = self.request('/', 'HEAD')
        self.assertEqual(status, 200)
        self.assertIn(b'Content-Length:', head)
        self.assertEqual(body, b'')

    def test_private_files_outside_public_are_not_served(self):
        for path in ('/server.py', '/.local/ai.json', '/%2e%2e/server.py', '/%2e%2e/.local/ai.json'):
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], 404)

    def test_status_does_not_expose_secret(self):
        status, _, body = self.request('/api/status')
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body.decode('utf-8'))['version'], server.VERSION)
        self.assertNotIn(b'private-test-value', body)

    def test_history_uses_local_database(self):
        status, _, body = self.request('/api/history')
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body.decode('utf-8')), {'items': [], 'total': 0})
        self.assertTrue((server.LOCAL / 'history.sqlite3').exists())

    def test_request_threads_are_daemons(self):
        self.assertTrue(server.ThreadingHTTPServer.daemon_threads)

    def test_account_creation(self):
        path = self.root / 'accounts.json'
        args = ['accounts.py', 'test-user', '--name', '测试用户', '--file', str(path)]
        with mock.patch.object(sys, 'argv', args), mock.patch('getpass.getpass', return_value='test-only-password'), mock.patch('builtins.print'):
            runpy.run_path(str(SOURCE.parent / 'accounts.py'), run_name='__main__')
        data = json.loads(path.read_text(encoding='utf-8'))
        self.assertEqual(data['test-user']['name'], '测试用户')
        self.assertNotEqual(data['test-user']['password'], 'test-only-password')


if __name__ == '__main__':
    unittest.main()
