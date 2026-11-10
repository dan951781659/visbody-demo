#!/bin/sh
# Run from any directory. Includes local modules, excludes private runtime data.
set -eu

project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
repo_dir=$(dirname -- "$project_dir")
python_bin=${PYTHON_BIN:-python3}
archive=${1:-"$repo_dir/dist/hudandan-web-dist.tar.gz"}

"$python_bin" -B "$project_dir/deploy/check_build.py"
mkdir -p "$(dirname -- "$archive")"

tar --exclude='__pycache__' --exclude='*.pyc' --exclude='*.log' \
  -zcf "$archive" -C "$repo_dir" \
  prd-review-web/server.py \
  prd-review-web/accounts.py \
  prd-review-web/package_import.py \
  prd-review-web/web_import.py \
  prd-review-web/browser_service.py \
  prd-review-web/browser_audit.py \
  prd-review-web/run_local.py \
  prd-review-web/public \
  prd-review-web/docs \
  prd-review-web/deploy \
  prd-review-web/requirements.txt \
  prd-review-web/Dockerfile \
  prd-review-web/compose.yaml \
  prd-review-web/.dockerignore \
  prd-review-web/.env.example \
  prd-review-web/README.md \
  prd-review-web/AGENTS.md \
  'prd-review-web/启动需求审阅台.command'

test -s "$archive"
"$python_bin" -c 'import sys, tarfile; t = tarfile.open(sys.argv[1], "r:gz"); names = set(t.getnames()); required = {"prd-review-web/" + n for n in ("server.py", "accounts.py", "web_import.py", "package_import.py", "public/index.html", "deploy/check_build.py")}; missing = required - names; private = any(p in (".local", ".venv", ".git", ".env") or (p.startswith(".env.") and p != ".env.example") for n in names for p in n.split("/")); t.close(); sys.exit("Package validation failed: missing files or private data") if missing or private else print("Package verified: " + sys.argv[1])' "$archive"
