# 008 · 一键启动、运行管理与文档交付

## 交付内容

- 增加 `scripts/start-uv.sh`、`scripts/start-python.sh` 及对应 PowerShell 入口，共用 `scripts/start.py`。检查 Python、Node、Corepack、后端依赖、DeepSeek 配置及端口；同时启动 FastAPI 和 Vite、等待 HTTP 就绪，打印地址与启动 PID，尝试打开浏览器，Ctrl+C 时清理子进程。标准模式运行时不依赖 uv。
- 默认监听 127.0.0.1:8000 和 :5173；可通过 `INTERVIEW_BACKEND_PORT` 与 `INTERVIEW_FRONTEND_PORT` 指定端口，Vite 开发代理跟随后端端口。`INTERVIEW_NO_BROWSER=1` 用于跳过自动打开。启动器日志使用 `[INFO]`、`[WARN]`、`[ERROR]`，子服务保留自身日志。NixOS 自动查找 libstdc++ 和 zlib。
- 重整根目录 README：提供项目说明、功能、明确标注阶段的真实截图、Mermaid 架构、目录、依赖安装、模型配置、双平台启动、使用流程、API、限制、许可证和协作入口；新增 `docs/008-delivery.md`。更新 005 前端建议和上游说明的现状标记，保留历史会话原文及证据。更新 AGENTS.md。

## 实际验证

- 本机 NixOS 实际验证 uv、标准 Python 两套启动。使用独立端口 18080/18081 和 18090/18091、`/tmp` 临时数据库，后端健康检查、前端首页及代理均返回 HTTP 200；重复启动同端口返回错误，SIGINT 后启动器正常退出且测试端口释放。未停止原本占用默认端口的服务。
- 原 `.venv` 缺少 pip 与部分依赖，启动器正确报错；通过 `ensurepip` 和 `pip install -r backend/requirements.txt` 补齐后验证标准方式成功。
- `pnpm build` 通过；启动脚本 Bash 语法和 Python 编译检查通过。检查 README、AGENTS、上游说明、docs 与证据 Markdown 的本地链接，未发现失效链接。
- 未进行付费模型请求、浏览器自动打开及视觉验收、真实录音或后端测试。未在 Windows/PowerShell 实测：其进程树清理和 Ctrl+C 行为仍需目标环境验证。006 截图是历史原型，并非当前界面。
