#!/usr/bin/env python3
"""Start the local backend and frontend without installing dependencies."""
import glob
import os
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen
import webbrowser

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / 'frontend'
HOST = '127.0.0.1'
BACKEND_PORT, FRONTEND_PORT = 8000, 5173
processes = []
starting_child = False
deferred_stop = False


def log(level, message):
    print(f'[{level}] {message}', flush=True)


def fail(message):
    raise RuntimeError(message)


def free_port(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        try:
            sock.bind((HOST, port))
        except OSError:
            fail(f'{HOST}:{port} 已被占用；请停止占用该端口的服务后重试。')


def check_environment(mode):
    global BACKEND_PORT, FRONTEND_PORT
    try:
        BACKEND_PORT = int(os.environ.get('INTERVIEW_BACKEND_PORT', '8000'))
        FRONTEND_PORT = int(os.environ.get('INTERVIEW_FRONTEND_PORT', '5173'))
        if not (1 <= BACKEND_PORT <= 65535 and 1 <= FRONTEND_PORT <= 65535) or BACKEND_PORT == FRONTEND_PORT:
            raise ValueError
    except ValueError:
        fail('端口必须是 1–65535 的不同整数；请检查 INTERVIEW_BACKEND_PORT 和 INTERVIEW_FRONTEND_PORT。')
    if sys.version_info < (3, 12):
        fail('需要 Python 3.12 或更高版本，请先安装。')
    for command in ('node', 'corepack') + (('uv',) if mode == 'uv' else ()):
        if not shutil.which(command):
            fail(f'未找到 {command}；请安装并加入 PATH。')
    if not (FRONTEND / 'node_modules' / '.bin' / ('vite.cmd' if os.name == 'nt' else 'vite')).exists():
        fail('前端依赖缺失；请在 frontend 目录运行 corepack pnpm install --frozen-lockfile。')
    if mode == 'uv':
        backend = ['uv', 'run', '--no-sync', '--project', str(ROOT / 'backend'), 'python']
    else:
        python = ROOT / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
        if not python.exists():
            fail('缺少根目录 .venv；请创建 Python 虚拟环境并执行 pip install -r backend/requirements.txt。')
        backend = [str(python)]
    # 缺少模型配置也允许启动，以便从本地 Web 设置完成配置。
    probe = ("from dotenv import dotenv_values; "
             "from fastapi import FastAPI; import uvicorn, sqlalchemy, alembic, multipart, numpy, sherpa_onnx")
    try:
        result = subprocess.run(backend + ['-c', probe], cwd=ROOT, timeout=45, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail(f'后端依赖检查失败：{exc}；请按照 README 安装对应依赖。')
    if result.returncode:
        fail('后端环境或依赖不完整；请按照 README 安装对应依赖。')
    free_port(BACKEND_PORT)
    free_port(FRONTEND_PORT)
    return backend


def configure_nixos():
    if sys.platform != 'linux' or not Path('/etc/NIXOS').exists():
        return
    libs = []
    for pattern in ('/nix/store/*-gcc-*-lib/lib/libstdc++.so.6', '/nix/store/*-zlib-*/lib/libz.so.1'):
        found = glob.glob(pattern)
        if not found:
            fail('NixOS 音频依赖缺少 libstdc++ 或 zlib，请安装运行库。')
        libs.append(str(Path(found[0]).parent))
    os.environ['LD_LIBRARY_PATH'] = ':'.join(libs + ([os.environ['LD_LIBRARY_PATH']] if os.environ.get('LD_LIBRARY_PATH') else []))


def start(cmd, cwd):
    global starting_child
    if os.name == 'nt':
        # corepack.cmd 等批处理文件通过 cmd 执行，taskkill /T 负责后代进程。
        if cmd[0] in ('uv', 'corepack'):
            cmd[0] = shutil.which(cmd[0]) or cmd[0]
    starting_child = True
    try:
        if os.name == 'nt':
            process = subprocess.Popen(cmd, cwd=cwd, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
        else:
            process = subprocess.Popen(cmd, cwd=cwd, start_new_session=True)
        processes.append(process)
    finally:
        starting_child = False
    if deferred_stop:
        raise KeyboardInterrupt
    return process


def wait_ready(url, name, process):
    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        if process.poll() is not None:
            fail(f'{name} 提前退出（退出码 {process.returncode}）；请查看上方日志。')
        if any(p.poll() is not None for p in processes):
            fail('服务进程提前退出；请查看上方日志。')
        try:
            with urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except (URLError, OSError):
            time.sleep(0.3)
    fail(f'{name} 在 60 秒内未就绪；请检查上方日志和环境配置。')


def cleanup():
    # 清理期间不被重复的 Ctrl+C 或终止信号打断。
    for name in ('SIGINT', 'SIGTERM', 'SIGHUP'):
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), signal.SIG_IGN)
    for process in reversed(processes):
        if os.name == 'nt':
            if process.poll() is None:
                subprocess.run(['taskkill', '/PID', str(process.pid), '/T', '/F'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
        else:
            # 即使组长提前退出，子进程也可能仍在其进程组内。
            try:
                os.killpg(process.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
    for process in processes:
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            if os.name != 'nt':
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
            else:
                process.kill()
            process.wait()
    if os.name != 'nt':
        # 组长可能已退出，但它的后代仍在同一进程组里。
        deadline = time.monotonic() + 3
        remaining = {process.pid for process in processes}
        while remaining and time.monotonic() < deadline:
            for pid in tuple(remaining):
                try:
                    os.killpg(pid, 0)
                except ProcessLookupError:
                    remaining.remove(pid)
            if remaining:
                time.sleep(0.1)
        for pid in remaining:
            try:
                os.killpg(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
    if processes:
        log('INFO', '前后端进程已停止。')


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ('uv', 'python'):
        log('ERROR', '用法：start.py uv|python')
        return 2
    def stop_on_signal(signum, frame):
        global deferred_stop
        if starting_child:
            deferred_stop = True
        else:
            raise KeyboardInterrupt
    for name in ('SIGINT', 'SIGTERM', 'SIGHUP'):
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), stop_on_signal)
    try:
        os.chdir(ROOT)
        configure_nixos()
        backend = check_environment(sys.argv[1])
        log('INFO', '环境检查通过，正在启动服务。')
        api = start(backend + ['-m', 'uvicorn', '--app-dir', str(ROOT / 'backend'), 'app.main:app', '--host', HOST, '--port', str(BACKEND_PORT)], ROOT)
        ui = start(['corepack', 'pnpm', 'exec', 'vite', '--host', HOST, '--port', str(FRONTEND_PORT), '--strictPort'], FRONTEND)
        wait_ready(f'http://{HOST}:{BACKEND_PORT}/api/v1/health', '后端', api)
        wait_ready(f'http://{HOST}:{FRONTEND_PORT}/', '前端', ui)
        url = f'http://{HOST}:{FRONTEND_PORT}/'
        log('INFO', f'前端：{url}（启动进程 PID {ui.pid}）')
        log('INFO', f'后端：http://{HOST}:{BACKEND_PORT}/docs（启动进程 PID {api.pid}）')
        log('INFO', '按 Ctrl+C 同时停止服务。')
        if os.environ.get('INTERVIEW_NO_BROWSER') == '1':
            log('INFO', '已按 INTERVIEW_NO_BROWSER=1 跳过打开浏览器。')
        else:
            try:
                if not webbrowser.open(url):
                    log('WARN', f'无法自动打开浏览器，请手动访问 {url}')
            except Exception:
                log('WARN', f'无法自动打开浏览器，请手动访问 {url}')
        while all(p.poll() is None for p in processes):
            time.sleep(0.5)
        fail('一个服务意外退出；请查看上方日志。')
    except KeyboardInterrupt:
        log('INFO', '收到中断，正在停止服务。')
        return 0
    except (RuntimeError, OSError) as exc:
        log('ERROR', str(exc))
        return 1
    finally:
        cleanup()


if __name__ == '__main__':
    sys.exit(main())
