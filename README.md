# Interview Pilot

本地运行的 AI 面试训练与学习工具，面向计算机专业学生，当前覆盖 C++ 后端与 Web 前端。

![Interview Pilot overview](docs/screenshots/01-overview.png)

*Overview 页面实机截图，来自隔离的虚拟学生演示数据库；不是个人用户数据。*

[快速启动](#快速启动) · [功能](#功能) · [演示数据](#演示数据) · [开发环境](#开发环境) · [验证状态](#验证状态) · [文档](#文档) · [许可与来源](#许可与来源)

## 快速启动

需要 **Python 3.12+**。从发行包解压后，在项目根目录运行：

```bash
python start.py
```

Windows 可运行 `py -3.12 start.py`。启动器会创建 `.venv`、安装运行依赖并启动服务，默认仅监听 `127.0.0.1:8000`；按 `Ctrl+C` 关闭。首次启动需要网络安装依赖。进入 **系统设置 → 模型服务** 配置自己的 DeepSeek API Key；模型请求需要网络并可能产生费用。密钥由后端使用，不要提交或分享。

同一 Wi-Fi 或手机热点下的局域网演示需显式设置 `INTERVIEW_HOST=0.0.0.0`。操作步骤见[启动与热点演示说明](docs/submission/startup.md)。项目面向本机单用户，没有公网认证，不应暴露到公网。Windows 启动及手机实机访问尚未验证。

## 功能

- **面试与 Mentor**：六位虚拟角色、两类岗位、多轮对话、阶段控制和历史会话；角色资料以会话快照保存。
- **评估与成长**：根据已保存的回答生成报告、逐题证据和建议；成长视图只比较符合条件的完整面试。
- **题库与知识库**：管理岗位题目；浏览本地 Markdown 知识并检索。自定义资料发送给模型前会展示来源和内容并要求确认。
- **语音转写**：可选用本地 SenseVoice 转写；用户可预览、编辑并确认后发送。文字面试不需要语音模型。
- **本地数据**：FastAPI、SQLite 与 React 前端通过同源服务运行。DeepSeek 请求由后端发起；模型回复和检索资料仍按不可信输入处理。

实际能力以当前实现和 API 为准；模型生成质量、角色一致性及评分仍需人工判断。情绪标签不作为可靠情绪或自信度评分。

## 演示数据

独立的七天演示数据包含**虚构学生与模拟业务时间**（2026-11-30 至 2026-12-06）。其中对话和报告由 DeepSeek 实际响应生成；模型调用的日期、状态和统计见[调用摘要](agent-sessions/025-z-01-model-call-summary.json)。这不是用户历史记录，不含录音或语音指标，也不会自动导入普通数据库。

```bash
python scripts/demo/import-025.py
python scripts/demo/start-025.py
```

[演示指南](docs/submission/demo-guide.md) · [独立演示数据库包](docs/submission/025-demo-dataset.zip) · [产品截图索引](docs/screenshots/README.md)

截图均为应用构建后的浏览器页面，使用隔离演示数据库、1920×1080 与 100% 浏览器比例。它们展示产品界面，不代表真实用户数据或人工视觉验收。

## 开发环境

前端源码运行需要 Node.js 与 Corepack/pnpm。以下命令在项目根目录执行。

**Python 3.12、venv 与 pip**

Linux/macOS：

```bash
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r backend/requirements.txt
```

Windows PowerShell：

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
```

**uv**（依赖定义及锁文件位于 `backend/`）：

```bash
uv sync --project backend
```

Windows 如需使用虚拟环境，可在 PowerShell 执行 `uv sync --project backend`；uv 启动器会使用项目环境，不需要手动激活。

安装前端依赖并构建，再从项目根目录启动：

```bash
cd frontend
corepack pnpm install --frozen-lockfile
corepack pnpm build
cd ..
python start.py
```

开发模式入口：Linux/macOS 使用 `scripts/start-python.sh` 或 `scripts/start-uv.sh`；Windows PowerShell 使用 `scripts/start-python.ps1` 或 `scripts/start-uv.ps1`。它们要求前端依赖已安装，且分别使用根目录 `.venv` 或 `backend/` 的 uv 环境。已验证环境及限制见下方记录；Windows 尚未实测。

## 验证状态

- 025 阶段在独立演示数据库完成 Mentor、面试、报告、训练与复测演示链路；记录 **129 次成功的 DeepSeek HTTP 响应**，另有一次代理错误后重试成功。该数据来自虚拟学生，不是模型质量或真人面试验收。
- 025 前端 TypeScript/Vite 构建通过；发行启动器在临时数据库下完成 LAN 监听和健康检查。手机实机访问未验证。
- 024 阶段 Linux 独立路径、全新虚拟环境及模拟模型闭环通过；后端全量回归 **88 项通过**。023 阶段后端全量回归 **88 项通过**。这些是对应阶段的历史结果，不是本次文档审查新跑的测试。
- Windows、真实麦克风、完整真人面试与视觉人工验收尚未完成。PPT 和演示视频尚未制作。

逐阶段记录及早期测试限制保存在 [Agent 会话记录](agent-sessions/)；Web 会话目录仅保留目录说明，没有可核验的原始 Web 对话。

协作目录原名 `agent-session/`、`web-session/`，现统一为 `agent-sessions/`、`web-sessions/`；会话文件内容未改写。

## 文档

| 主题 | 入口 |
| --- | --- |
| 安装、启动、局域网演示 | [启动说明](docs/submission/startup.md) · [交付与迁移记录](docs/submission/delivery.md) |
| API 与架构 | [API 参考](docs/architecture/005-api-reference.md) · [架构文档](docs/architecture/) |
| 需求、题库与知识 | [需求对应](docs/requirements/) · [题库](resources/questions/) · [知识库](resources/knowledge/) |
| 测试与验证证据 | [测试源码](tests/) · [验证证据](docs/evidence/verification/) |
| 项目提交与演示 | [材料核对](docs/submission/materials.md) · [演示指南](docs/submission/demo-guide.md) · [发布打包](scripts/package-release.py) |
| AI 协作记录 | [Agent Sessions](agent-sessions/) · [Web Sessions](web-sessions/) |

## 许可与来源

项目自有代码采用 [MIT License](LICENSE)。前端基于固定版本的 [Shadcn Admin](frontend/UPSTREAM.md)，并保留上游许可。角色图片由用户说明为 GPT 生成并确认可用于提交与分发；素材包未附来源元数据，详见[来源与许可记录](docs/assets/sources.md)。DeepSeek 用于服务端模型请求；SenseVoice 是可选的本地语音模型，其许可与获取说明见[启动文档](docs/submission/startup.md)。第三方模型、字体、知识和素材各自遵循对应条款，项目 MIT 许可不自动覆盖它们。
