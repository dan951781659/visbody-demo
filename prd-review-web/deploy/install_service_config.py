"""Install shared credentials outside release directories (Python 3.6+)."""
import argparse
import json
import os
import pwd
import secrets
from pathlib import Path


def install(source, target, owner=None):
    data = json.loads(Path(source).read_text(encoding='utf-8'))
    if not isinstance(data, dict):
        raise ValueError('配置须为 JSON 对象')
    for section, required in [('ai', ('key', 'base', 'model')), ('yuque', ('token',))]:
        values = data.get(section, {})
        if not isinstance(values, dict) or any(not isinstance(v, str) for v in values.values()):
            raise ValueError('授权字段必须为字符串')
        if any(not values.get(key, '').strip() for key in required):
            raise ValueError('配置不完整：' + section)
    account = pwd.getpwnam(owner) if owner else None
    target = Path(target)
    new_directory = not target.parent.exists()
    target.parent.mkdir(parents=True, exist_ok=True)
    if new_directory:
        target.parent.chmod(0o755)  # Allow the service user to reach its 600 file.
    temp = target.with_name(target.name + '.' + secrets.token_hex(8) + '.tmp')
    try:
        fd = os.open(str(temp), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, 'w') as stream:
            json.dump(data, stream, ensure_ascii=False)
        if account:
            os.chown(str(temp), account.pw_uid, account.pw_gid)
        temp.replace(target)
    finally:
        if temp.exists():
            temp.unlink()
    return target


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='安装全员共享授权；不输出密钥')
    parser.add_argument('--source', required=True)
    parser.add_argument('--target', default='/etc/prd-review/service-config.json')
    parser.add_argument('--owner', required=True, help='systemd 服务的实际运行用户名')
    args = parser.parse_args()
    try:
        target = install(args.source, args.target, args.owner)
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, '安装失败，请检查文件格式、路径及服务运行用户。\n')
    print('共享授权已安装：' + str(target) + '（权限 600；未输出密钥）')
    print('若 REVIEW_CONFIG_FILE 已设置，请确保它指向此文件。重启服务后检查评分和语雀授权状态。')
