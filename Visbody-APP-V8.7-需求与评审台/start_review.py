# -*- coding: utf-8 -*-
"""Serve the bundled board on loopback only. Python 3.6.9+, no packages."""
import mimetypes
import os
import sys
import webbrowser
from http.server import HTTPServer, SimpleHTTPRequestHandler
from socketserver import ThreadingMixIn


class PreviewServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    mimetypes.add_type('application/wasm', '.wasm')
    mimetypes.add_type('application/javascript', '.js')
    required = ['index.html', '资源/训练评审.js', '文档/06 训练详细需求.html']
    required.extend('预览/{}/main.dart.js'.format(app)
                    for app in ('body', 'training-web', 'coach'))
    for path in required:
        if not os.path.isfile(path):
            sys.exit('缺少 {}，请完整解压后重试。'.format(path))
    try:
        server = PreviewServer(('127.0.0.1', 8827), PreviewHandler)
    except OSError:
        server = PreviewServer(('127.0.0.1', 0), PreviewHandler)
    with server:
        url = 'http://127.0.0.1:{}/index.html'.format(server.server_port)
        print(url, flush=True)
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
