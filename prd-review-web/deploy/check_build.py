"""Run from any working directory with Python 3.6+. Does not start services."""
import ast
import importlib
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
for relative in ('server.py', 'accounts.py', 'package_import.py', 'web_import.py',
                 'public/index.html', 'docs/需求文档评审规范.md'):
    if not (root / relative).is_file():
        raise SystemExit('Missing project file: ' + relative)
for name in ('accounts', 'package_import', 'web_import', 'server'):
    path = root / (name + '.py')
    ast.parse(path.read_text(encoding='utf-8'), filename=str(path))
    module = importlib.import_module(name)
    if Path(module.__file__).resolve() != path:
        raise SystemExit('Unexpected module path: ' + name)
print('Build check passed on Python ' + sys.version.split()[0])
