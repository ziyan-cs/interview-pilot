<div align="center">

# Interview Pilot · 面试领航员

**AI 模拟面试与能力提升平台**

从知识掌握，到能力展现。

第十届大学生程序设计竞赛 · AI 编程赛道 · 题目一

[快速启动](#快速启动) · [演示与验收](#演示与验收) · [核心功能](#核心功能) · [开发与构建](#开发与构建) · [项目演进](#项目演进) · [审查材料](#审查材料)

</div>

![产品总览](docs/screenshots/01-overview.png)

*实际应用截图，使用独立的模拟学生训练数据。*

## 项目简介

面向高校学生的技术面试训练平台，覆盖 C++ 后端与 Web 前端两个岗位，内置六位专业 AI 角色，支持导师指导与模拟面试两种模式。

| 核心功能 | 说明 |
| --- | --- |
| 导师指导 | 知识讲解、学习目标、专项练习与复测 |
| 模拟面试 | 四类题型、多轮追问、文字回答与本地语音转写 |
| 能力评估 | 五维评分、回答证据、知识缺口及改进建议 |
| 知识与成长 | Markdown 知识库、RAG 检索、题库管理与历史成长分析 |

**训练闭环：** 模拟面试 → 能力评估 → 导师指导 → 专项练习与复测 → 成长记录。

## 快速启动

推荐使用完整竞赛发行包（包含 `frontend/dist/`）。安装 Python 3.12 后，解压并进入项目根目录。

Windows（PowerShell）：

```powershell
py -3.12 start.py
```

Linux：

```bash
python3.12 start.py
```

启动器自动创建虚拟环境、安装运行依赖并启动服务。首次安装需要网络，无需单独安装数据库或 Node.js。按 `Ctrl+C` 停止服务。

- 应用首页：<http://127.0.0.1:8000/>
- API 文档：<http://127.0.0.1:8000/docs>
- 健康检查：<http://127.0.0.1:8000/api/v1/health>

实时 AI 交互需在 **系统设置 → 模型服务** 配置自己的 DeepSeek API Key。语音功能需另行准备 SenseVoice INT8 模型文件。具体配置、端口修改和局域网访问方法见[启动说明](docs/submission/startup.md)。

## 演示与验收

提供独立七天演示数据（2026-11-30 至 2026-12-06）。学生回答为合成内容，导师回复、面试问题、报告与复测评价由 DeepSeek 实际生成，不属于真实学生记录。

下载[演示数据包](docs/submission/025-demo-dataset.zip)，保持原文件名并放入 `docs/submission/`。停止普通运行实例后，在项目根目录执行：

```bash
python scripts/demo/import-025.py
python scripts/demo/start-025.py
```

Windows 可将 `python` 替换为 `py -3.12`，Linux 可替换为 `python3.12`。演示数据与普通运行数据库隔离，查看已有记录无需重新调用模型。

建议验收顺序：**Overview → Mentor → Interview → Reports → 专项训练与复测 → Growth → Knowledge / Question Bank**。

[演示指南](docs/submission/demo-guide.md) · [产品截图](docs/screenshots/README.md)

## 开发环境

| 项目 | 已记录环境 / 技术 |
| --- | --- |
| 操作系统 | Linux x86_64 |
| Python | 3.12.16 |
| Node.js / pnpm | 24.22.3 / 12.23.0 |
| 前端 | React、TypeScript、Vite、Shadcn Admin |
| 后端 | FastAPI、SQLAlchemy、SQLite、Alembic |
| AI | DeepSeek API、SenseVoice INT8、本地知识检索 |

### 从源码构建

[GitHub 源码](github.com/ziyan-cs/interview-pilot)不含正式前端构建产物。下载或克隆源码后，安装上述 Python、Node.js 及 Corepack（用于运行 pnpm），在项目根目录执行：

```bash
cd frontend
corepack pnpm install --frozen-lockfile
corepack pnpm build
cd ..
python start.py
```

如未提供 `corepack`，需先安装 Corepack。最后一条命令可按操作系统替换为 `py -3.12 start.py` 或 `python3.12 start.py`。

构建依赖以仓库锁文件为准：[Python 运行依赖](backend/requirements-runtime.txt) · [完整 Python 依赖](backend/requirements.txt) · [uv.lock](backend/uv.lock) · [前端配置](frontend/package.json) · [pnpm-lock.yaml](frontend/pnpm-lock.yaml)。

如需执行后端测试，在已启动过的项目环境中安装完整依赖：

```bash
# Linux
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python -m pytest -q
```

```powershell
# Windows
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m pytest -q
```

## 项目演进与验证

| 阶段 | 开发成果 |
| --- | --- |
| 001–005 | 后端、知识检索、语音转写与报告 |
| 006–018 | 前端交互、角色设计、题库及面试流程 |
| 019–023 | 统一启动、导师模式与训练复测闭环 |
| 024–025 | 发行预验收、演示数据与截图 |

- **024：** 88 项后端自动化测试通过；Linux 独立环境部署及模拟业务闭环验证通过。
- **025：** 129 次 DeepSeek HTTP 成功响应；前端构建、演示数据导入及截图生成通过。

025 未重新运行全量后端测试。Windows、真实麦克风及完整真人面试尚未实测；情感标签和语音统计仅供辅助参考，不作为可靠的自信度或清晰度评分。

[024 验收记录](agent-sessions/024-response.md) · [025 实施记录](agent-sessions/025-response.md)

## 审查材料

| 材料 | 查阅入口 |
| --- | --- |
| 赛题需求与详细方案 | [需求文档](docs/requirements/) · [系统架构](docs/architecture/) |
| 源码与知识资料 | [后端](backend/) · [前端](frontend/) · [题库](resources/questions/) · [知识库](resources/knowledge/) |
| 工程测试与交付 | [测试源码](tests/) · [验证证据](docs/evidence/verification/) · [提交材料](docs/submission/) |
| AI 协作与人工决策 | [Agent 开发记录](agent-sessions/) · [Web 协作记录](web-sessions/) |

团队负责需求、设计审定、修改与验收；ChatGPT Web 辅助方案统筹，Codex Agent 执行代码实现及测试。Web 记录为脱敏摘编，并非完整逐字对话；关键开发提示词及实施结果见 Agent 记录。

项目 PPT、演示视频及演示数据包随竞赛材料核对提交；如需重新打包，见[发行脚本](scripts/package-release.py)与[材料清单](docs/submission/materials.md)。

## 开源与来源

项目自有代码采用 [MIT License](LICENSE)。前端复用 [Shadcn Admin](https://github.com/satnaing/shadcn-admin)，角色素材使用 GPT 生成，演示文稿使用 Canva 模板。DeepSeek 与 SenseVoice 分别用于在线对话和本地语音转写。

第三方资源遵循各自许可，详见[来源说明](docs/assets/sources.md)。
