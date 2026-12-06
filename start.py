#!/usr/bin/env python3
"""比赛版：用标准 Python 创建环境并启动本地服务。"""
import hashlib
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import time
import urllib.request
import venv
import webbrowser

ROOT = Path(__file__).resolve().parent
os.environ.setdefault('PYTHONUTF8', '1')
os.environ.setdefault('PYTHONIOENCODING', 'utf-8')


def main():
    if os.name == 'nt':
        for stream in (sys.stdout, sys.stderr):
            if hasattr(stream, 'reconfigure'):
                stream.reconfigure(encoding='utf-8', errors='strict')
    if sys.version_info < (3, 12):
        print('需要 Python 3.12 或更高版本。', file=sys.stderr); return 1
    if not (ROOT / 'frontend/dist/index.html').is_file():
        print('缺少正式前端文件 frontend/dist，请使用完整发行包。', file=sys.stderr); return 1
    if sys.platform == 'linux' and Path('/etc/NIXOS').exists():
        from scripts.start import configure_nixos
        configure_nixos()
    try:
        host = os.getenv('INTERVIEW_HOST', '127.0.0.1').strip() or '127.0.0.1'
        port = int(os.getenv('INTERVIEW_PORT', '8000'))
        if not 1 <= port <= 65535: raise ValueError()
        with socket.socket() as sock:
            if os.name != 'nt': sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            sock.bind((host, port))
    except (ValueError, OSError) as exc:
        print(f'端口无效、已占用或无法绑定（{exc}）；可设置 INTERVIEW_PORT 后重试。', file=sys.stderr); return 1
    envdir = ROOT / '.venv'
    python = envdir / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    if not python.is_file():
        print('正在创建虚拟环境；首次安装依赖需要网络。', flush=True)
        venv.EnvBuilder(with_pip=True).create(envdir)
    requirements = ROOT / 'backend/requirements-runtime.txt'
    constraints = ROOT / 'backend/requirements.txt'
    marker = envdir / '.interview-requirements.sha256'
    digest = hashlib.sha256(requirements.read_bytes() + constraints.read_bytes()).hexdigest()
    probe_code = """import importlib.metadata as m, pathlib, sys
for line in pathlib.Path(sys.argv[1]).read_text(encoding='utf-8').splitlines():
    line = line.strip()
    if not line or line.startswith(('#', '-')): continue
    name, version = line.split('==')
    if m.version(name.split('[')[0]) != version: raise SystemExit(1)
import fastapi, uvicorn, sqlalchemy, alembic, dotenv, multipart, numpy, sherpa_onnx, httpx
"""
    probe = subprocess.run([str(python), '-c', probe_code, str(requirements)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    check = subprocess.run([str(python), '-m', 'pip', 'check'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) if not probe.returncode else None
    if probe.returncode or check.returncode:
        print('正在检查并安装 Python 依赖，首次安装需要网络。', flush=True)
        if subprocess.call([str(python), '-m', 'pip', 'install', '-r', str(requirements)]) != 0:
            print('依赖安装失败，请检查网络后重试。', file=sys.stderr); return 1
    marker.write_text(digest, encoding='ascii')
    model = ROOT / 'resources/models/sensevoice'
    if not ((model / 'model.int8.onnx').is_file() and (model / 'tokens.txt').is_file()):
        print('未检测到默认 SenseVoice 模型；文字面试可用，语音需先配置模型目录。', flush=True)
    url = f'http://127.0.0.1:{port}/'
    def stop(_signal, _frame):
        raise KeyboardInterrupt
    for name in ('SIGTERM', 'SIGHUP'):
        if hasattr(signal, name): signal.signal(getattr(signal, name), stop)
    process = subprocess.Popen([str(python), '-m', 'uvicorn', '--app-dir', str(ROOT / 'backend'), 'app.main:app', '--host', host, '--port', str(port)], cwd=ROOT)
    try:
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            if process.poll() is not None:
                print('服务启动失败，请查看上方错误。', file=sys.stderr); return 1
            try:
                with urllib.request.urlopen(url + 'api/v1/health', timeout=1) as response:
                    if response.status == 200: break
            except OSError: time.sleep(.25)
        else:
            print('服务启动超时，请查看上方错误。', file=sys.stderr); return 1
        if host in ('0.0.0.0', '::'):
            print(f'服务监听：{host}:{port}；同热点设备请访问 http://<电脑热点网卡 IPv4>:{port}/', flush=True)
        else:
            print(f'访问地址：{url}  API 文档：{url}docs', flush=True)
        if os.getenv('INTERVIEW_NO_BROWSER') != '1':
            try: webbrowser.open(url)
            except Exception: pass
        while process.poll() is None: time.sleep(.5)
        return process.returncode or 0
    except KeyboardInterrupt:
        return 0
    finally:
        if process.poll() is None:
            process.terminate()
            try: process.wait(timeout=10)
            except subprocess.TimeoutExpired: process.kill(); process.wait()


if __name__ == '__main__':
    try: sys.exit(main())
    except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
        print(f'启动失败：{exc}', file=sys.stderr); sys.exit(1)
