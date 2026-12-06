#!/usr/bin/env python3
"""Import the separate, synthetic 025 showcase database into runtime/demo."""
import argparse
import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / 'docs/submission/025-demo-dataset.zip'
PREFIX = 'Interview-Pilot-Demo-025/'


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destination', type=Path, default=ROOT / 'runtime/demo/025-imported')
    args = parser.parse_args()
    destination = args.destination.expanduser().resolve()
    destination.mkdir(parents=True, exist_ok=True)
    target = destination / 'demo.sqlite3'

    with zipfile.ZipFile(ARCHIVE) as archive:
        names = set(archive.namelist())
        expected = {PREFIX + 'demo.sqlite3', PREFIX + 'inventory.json', PREFIX + 'generation.jsonl', PREFIX + 'README.md'}
        if names != expected:
            parser.error('演示数据包成员不符合预期。')
        manifest = json.loads(archive.read(PREFIX + 'inventory.json'))
        if not str(manifest.get('classification', '')).startswith('SIMULATED DEMO DATA'):
            parser.error('数据包未标记为模拟演示数据。')
        database = archive.read(PREFIX + 'demo.sqlite3')
        inventory = archive.read(PREFIX + 'inventory.json')
        generation = archive.read(PREFIX + 'generation.jsonl')
        digest = sha256(database)

    if target.exists():
        if sha256(target.read_bytes()) != digest:
            parser.error(f'{target} 已存在且内容不同；为避免覆盖，未修改。')
        for name, content in (('inventory.json', inventory), ('generation.jsonl', generation)):
            existing = destination / name
            if existing.exists() and existing.read_bytes() != content:
                parser.error(f'{existing} 已存在且内容不同；为避免覆盖，未修改。')
            if not existing.exists():
                existing.write_bytes(content)
        print(f'演示数据库已导入且校验一致：{target}')
        return 0

    with tempfile.NamedTemporaryFile(prefix='.demo-025-', suffix='.sqlite3', dir=destination, delete=False) as stream:
        temporary = Path(stream.name)
        stream.write(database)
    try:
        with sqlite3.connect(temporary) as connection:
            if connection.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
                raise RuntimeError('演示数据库完整性检查失败。')
        temporary.replace(target)
        (destination / 'inventory.json').write_bytes(inventory)
        (destination / 'generation.jsonl').write_bytes(generation)
    finally:
        temporary.unlink(missing_ok=True)

    print(f'演示数据库已导入：{target}')
    print(f'启动入口：python scripts/demo/start-025.py --database "{target}"')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
