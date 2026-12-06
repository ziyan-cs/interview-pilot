<div align="center">

# Interview Pilot · 面试领航员

**AI 模拟面试与能力提升平台**

从知识掌握，到能力展现。

第十届大学生程序设计竞赛 · AI 编程赛道 · 题目一

[快速启动](#快速启动) · [演示与验收](#演示与验收) · [核心功能](#核心功能) · [开发与构建](#开发与构建) · [项目演进](#项目演进) · [审查材料](#审查材料)

</div>

![Interview Pilot Overview](docs/screenshots/01-overview.png)

*实际应用截图，使用独立的七天模拟学生训练数据。*

## 项目简介

Interview Pilot 面向准备技术面试的高校学生，覆盖 **C++ 后端与 Web 前端**两个岗位。六位专业 AI 角色分别承担导师指导与面试考察职责，结合岗位知识、历史回答和评估结果，帮助学生发现问题、开展练习并检验阶段性进步。

导师负责培养能力，面试负责检验能力，报告与训练任务连接每一次学习。

```mermaid
flowchart LR
    A[模拟面试] --> B[能力评估] --> C[知识缺口]
    C --> D[导师指导] --> E[专项练习与复测]
    E --> F[成长记录] --> A
```

## 快速启动

### 1. 选择运行方式

| 文件来源 | 所需环境 | 操作 |
| --- | --- | --- |
| 竞赛发行包（含 `frontend/dist/`） | Python 3.12、venv、pip | 直接启动，**不需要 Node.js** |
| GitHub 源码（含源码与锁文件） | Python 3.12、Node.js、Corepack/pnpm | 先按[开发与构建](#开发与构建)生成前端，再启动 |

推荐使用 Python **3.12.16**（已验证版本）和现代浏览器。首次安装依赖需要网络。实时 AI 对话需要有效的 DeepSeek API Key 及网络；语音模型另行准备。无需独立数据库服务。

### 2. 启动应用

解压完整发行包，进入包含 `start.py` 的项目根目录。

**Windows（PowerShell）**

```powershell
py -3.12 --version
py -3.12 start.py
```

**Linux / macOS**

```bash
python3.12 --version
python3.12 start.py
```

若系统的 `python` 已指向 Python 3.12，也可直接执行 `python start.py`。

启动器检查前端构建产物、创建 `.venv`、安装缺失的 Python 依赖、启动后端并等待健康检查。首次启动初始化本地 SQLite 数据库和内置资源。

| 访问入口 | 默认地址 |
| --- | --- |
| 应用首页 | <http://127.0.0.1:8000/> |
| API 文档 | <http://127.0.0.1:8000/docs> |
| 健康检查 | <http://127.0.0.1:8000/api/v1/health> |

按 `Ctrl+C` 停止服务。端口被占用时可设置 `INTERVIEW_PORT`（例如 8001）。

### 3. 首次配置

进入 **系统设置 → 模型服务**，填写自己的 DeepSeek API Key，保存并测试连接。随后在 Mentor 中选择岗位与导师开始交流，或在 Interview 中开始面试。

密钥不随项目提交，已保存的密钥不以明文返回前端。实际模型调用可能产生费用。

### 4. 可选：启用语音

文字面试不依赖语音模型权重。使用录音转写时，从 [SenseVoice Small INT8 转换模型](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17) 获取 `model.int8.onnx` 与 `tokens.txt`，核对来源及适用许可后放入 `resources/models/sensevoice/`，或在 Web 设置中指定模型目录。

模型转换产物的分发许可尚未确认，因此发行包不含上述两份文件。版本、SHA256、许可及配置方法见[启动说明](docs/submission/startup.md)。

> [!NOTE]
> Linux 已完成独立环境部署验证；Windows 与 macOS 的命令为按现有启动器提供的复现方式，尚无实机验收结果。项目默认仅监听本机，不具备公网访问认证。若需同热点展示，参见[局域网启动说明](docs/submission/startup.md)，仅在可信网络临时开放访问。

## 演示与验收

### 七天演示数据

已准备独立的模拟学生训练案例，业务日期为 **2026-11-30 至 2026-12-06**。学生回答为合成内容，导师回复、面试追问、报告及复测评价由 DeepSeek 实际生成。

演示数据不是真实学生历史，不含音频、语音指标或 API Key，不会自动进入普通运行数据库。打开已有历史记录无需再次调用模型。

1. 获取 [025-demo-dataset.zip](docs/submission/025-demo-dataset.zip)（如发行包未附带，可从仓库单独下载），保持原文件名，放入 `docs/submission/`。
2. 先完成前端构建（若需要），停止正在运行的普通实例。
3. 在项目根目录执行以下命令：

```bash
python scripts/demo/import-025.py
python scripts/demo/start-025.py
```

Windows 可将 `python` 替换为 `py -3.12`；Linux 可替换为 `python3.12`。导入与运行使用隔离的 `runtime/demo/025-imported/`，不覆盖不同的已有演示数据库，也不修改普通运行数据。

### 推荐验收路线

| 顺序 | 页面 | 检查内容 |
| --- | --- | --- |
| 01 | Overview | 七天活动、最近面试和可比评分 |
| 02 | Mentor | 陈远的 RAII 学习对话、历史记录与学习目标 |
| 03 | Interview | 陈远的完整 C++ 面试及林清的 Web 面试 |
| 04 | Reports | 五维评价、回答证据、知识缺口与训练入口 |
| 05 | 专项训练 | 知识原文、练习记录与独立复测结果 |
| 06 | Growth | 训练进度与同岗位可比评分趋势 |
| 07 | Knowledge / Question Bank | Markdown 原文、知识检索及岗位题库 |

如需现场验证新对话，先配置自己的 DeepSeek Key，再提交一条文字回答；如需验证语音，请先完成本地模型及麦克风配置。

[完整演示指南](docs/submission/demo-guide.md) · [11 张产品截图](docs/screenshots/README.md) · [模型调用摘要](agent-sessions/025-z-01-model-call-summary.json)

## 核心功能

| 模块 | 实现内容 |
| --- | --- |
| Mentor | 自由交流、学习目标、知识讲解、专项练习和复测；相关历史证据参与后续指导 |
| Interview | 两类岗位、六位角色、四类题型；动态追问与面试流程控制 |
| Reports | 技术正确性、知识深度、逻辑结构、岗位匹配度、文字表达五维评价，提供逐题证据与改进建议 |
| Knowledge / Question Bank | Markdown 资料与题库管理、岗位及角色关联、词项检索和 RAG、资料授权 |
| Growth | 历史评分、训练任务与复测结果；只比较符合条件的同类面试 |
| 语音交互 | SenseVoice 本地转写，用户确认文本后提交；音频统计与原始情感标签分开记录 |

完整面试覆盖技术基础、项目深挖、场景分析、行为面试四类题型。六位角色共享职业身份与专业背景，导师与面试模式分别维护指令及会话。相关能力证据可共享，普通导师对话不会无条件进入其他角色上下文。

## 系统架构

```mermaid
flowchart TB
    UI[React Web UI] --> API[FastAPI REST API]
    API --> M[导师与专项训练]
    API --> I[面试状态控制]
    API --> R[评估与成长]
    API --> S[本地语音转写]
    M --> K[知识检索 RAG]
    I --> K
    K --> MD[Markdown 资源]
    M --> L[DeepSeek API]
    I --> L
    R --> L
    S --> V[SenseVoice INT8]
    M --> DB[(SQLite)]
    I --> DB
    R --> DB
```

**模型负责理解与生成，程序负责规则与证据。** 后端控制面试阶段、题量、追问预算和状态更新；模型生成交流内容及评价建议。长期训练通过持久化任务与回答证据实现，而非不断发送全部聊天历史。自定义知识向模型发送前需要授权及片段确认。

[详细架构](docs/architecture/) · [API 参考](docs/architecture/005-api-reference.md)

## 开发与构建

### 环境与依赖

以下为已记录的开发及发行验证环境，建议复现时优先使用相同版本，不自行升级依赖。

| 类型 | 版本 / 组件 | 用途 |
| --- | --- | --- |
| 操作系统 | Linux x86_64 | 024 独立发行验证环境 |
| Python | 3.12.16 | 后端、启动器和测试 |
| Node.js | 24.22.3 | 前端开发与构建 |
| Corepack / pnpm | pnpm 12.23.0 | 前端依赖安装与锁定 |
| Python 包管理 | pip / venv；uv 可选 | 运行环境与开发依赖 |
| 前端 | React、TypeScript、Vite、shadcn/ui | Web 界面 |
| 后端 | FastAPI、Uvicorn、Pydantic、HTTPX | HTTP API 与模型请求 |
| 数据 | SQLite、SQLAlchemy、Alembic | 本地数据及迁移 |
| 模型 | DeepSeek API、sherpa-onnx、SenseVoice INT8 | 语言模型与语音转写 |

实际依赖版本以仓库清单及锁文件为准：

| 文件 | 用途 |
| --- | --- |
| [backend/requirements-runtime.txt](backend/requirements-runtime.txt) | 一键启动所用的运行依赖（引用完整版本约束） |
| [backend/requirements.txt](backend/requirements.txt) | Python 完整锁定依赖，含测试依赖 |
| [backend/pyproject.toml](backend/pyproject.toml) · [uv.lock](backend/uv.lock) | uv 开发环境及依赖锁定 |
| [frontend/package.json](frontend/package.json) · [pnpm-lock.yaml](frontend/pnpm-lock.yaml) | 前端依赖、构建命令及锁文件 |
| [.env.example](.env.example) | 配置示例，不包含真实密钥 |

### 从源码复现（GitHub 下载或克隆）

使用 GitHub 的 Code → Download ZIP 下载源码并解压，也可执行：

```bash
git clone https://github.com/ziyan-cs/interview-pilot.git
cd interview-pilot
```

安装 Node.js 24.22.3，并确保 `corepack` 可用。如果系统没有 Corepack，可通过 npm 安装 Corepack 后再使用以下命令。前端依赖必须按锁文件安装，避免重新解析版本。

```bash
node --version
corepack pnpm --version
cd frontend
corepack pnpm install --frozen-lockfile
corepack pnpm build
cd ..
```

构建生成 `frontend/dist/`。若缺少该目录中的 `index.html`，根目录启动器会拒绝启动。构建完成后按[快速启动](#快速启动)运行 `start.py`；它自动准备 Python 运行环境，无需手工安装后端依赖。

### 开发环境与测试

如果需要修改后端或执行全量回归，安装完整 Python 依赖。以下两种平台使用相同的依赖清单，不需要激活 PowerShell 虚拟环境脚本。

**Windows（PowerShell）**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m pytest -q
```

**Linux / macOS**

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python -m pytest -q
```

测试源码位于 [tests/](tests/)，测试配置隔离数据库、知识索引、设置及备份，不使用普通运行数据库。前端类型检查及正式构建通过 `corepack pnpm build` 执行。

也可选用 `uv sync --project backend` 管理后端开发环境。需要前后端热更新时，使用 `scripts/start-python.sh`、`scripts/start-uv.sh`（Linux/macOS）或对应的 `.ps1` 脚本（Windows），详见 [scripts/](scripts/)。这些属于开发入口，不是发行版启动的必要条件。

### 发行构建

前端构建完成后，可在根目录生成源码与静态产物一体的发行包：

```bash
python scripts/package-release.py --team TEAM --problem 1
```

将 `TEAM` 替换为真实队伍编号。脚本在仓库外生成 `队伍编号-1.zip` 和 `SHA256SUMS`。白名单排除私人运行数据、密钥、模型权重、虚拟环境及 Node 依赖；演示数据 ZIP 需单独提供。PPT、演示视频和实际 AI 交互材料应另行核对后纳入最终提交，不能仅以源码包代替全部竞赛材料。

## 项目演进

项目按照核心功能优先、交互完善、长期训练和发行验收的顺序推进。以下编号对应开发阶段，不代表每一阶段均有独立的已归档原始对话。

| 阶段 | 主要演进 |
| --- | --- |
| 001–005 | 建立文字面试后端、两类岗位、知识检索、语音转写、报告及 API 文档 |
| 006–016 | 完成 Web 应用、Shadcn Admin 界面适配、六位角色、对话交互与提示词调整 |
| 017–018 | 完善 Markdown 题库和知识管理、角色调度、自然面试阶段及数据库兼容性 |
| 019–021 | 收束操作入口、统一启动与交付目录，准备发行方案 |
| 022 | 从单次面试扩展到 Mentor 与 Interview 双模式，引入训练任务和复测证据 |
| 023 | 支持导师自由交流、持久化学习目标，打通报告、专项训练与成长分析 |
| 024 | 完成发行预验收、干净环境部署、全量回归与资源许可检查 |
| 025 | 生成隔离七天演示数据、实际产品截图与演示导航 |

[阶段实施与关键 AI 交互](agent-sessions/) · [发行预验收记录](agent-sessions/024-response.md) · [演示数据实施记录](agent-sessions/025-response.md)

## 验证结果与能力边界

| 验证项目 | 已记录结果 |
| --- | --- |
| 024 后端全量回归 | **88 项通过**，使用隔离数据库与模型替身 |
| 024 独立部署 | Linux 中文及空格路径、全新虚拟环境安装、数据库初始化、页面与 API 健康检查通过 |
| 024 核心业务 | C++ 与 Web 的导师、面试、报告、训练与复测模拟闭环通过 |
| 024 运行管理 | 端口占用提示、退出及再次启动通过 |
| 025 实际模型演示 | **129 次 DeepSeek HTTP 200**；另一次代理异常后重试成功 |
| 025 前端与演示数据 | 构建、导入、SQLite 完整性检查、11 张 1920×1080 截图通过 |
| 内置资源（024 核查） | 20 个题目、24 个知识文件、6 组角色头像与场景 |

025 未重新执行后端全量测试，因此 88 项为 024 对应版本的历史结果。真实模型响应、自动化测试与人工验收分别记录，不相互替代。

当前限制：Windows、macOS、手机实机及真实麦克风尚无实测结果；大模型评分和教学质量尚未经系统性的真人验证；知识缺口词项匹配可能漏建或误关联；单次复测通过不等于长期掌握。情感标签及语音统计只作辅助参考，不能可靠量化自信度与清晰度。

## AI 协作

| 参与方 | 职责 |
| --- | --- |
| 参赛团队 | 确定需求与技术路线，审定界面与业务逻辑，发现问题并负责最终验收 |
| ChatGPT Web | 需求分析、方案设计、开发统筹、提示词及文档整理 |
| Codex Agent | 代码实现、迁移、测试、构建及发行 |
| GPT 图像生成 | 六位角色头像及职业场景素材 |
| DeepSeek / SenseVoice | 产品运行时的语言模型及本地语音识别，不属于开发工具分工 |

典型的人工决策是重新审视赛题，将单次模拟面试调整为长期导师指导与独立面试双模式。关键提示词、主要回复、实施结果及人工修正依据保存在协作与验证文档中。Web 原始对话在当前仓库仍未完整归档，以实际文件为准，不补造缺失交互。

## 项目结构

```text
interview-pilot/
├── backend/          # Python 后端、依赖及数据库迁移
├── frontend/         # React 源码、素材与构建配置
├── resources/        # Markdown 知识、题库及模型目录
├── scripts/          # 开发启动、演示导入与发行工具
├── tests/            # 后端自动化测试
├── docs/             # 技术方案、截图、证据与提交材料
├── agent-sessions/   # Agent 提示词及实施记录
├── web-sessions/     # Web 统筹及人工决策资料
├── start.py          # 发行版统一启动入口
├── LICENSE           # 项目自有代码 MIT 许可
└── README.md         # 项目统一入口
```

`runtime/`、虚拟环境、缓存、密钥及私人数据库不属于公开源码；`frontend/dist/` 由前端构建产生，正式发行包随附。

## 审查材料

| 教师验收内容 | 查阅入口 |
| --- | --- |
| 赛题需求与功能对应（功能正确性 80 分） | [需求文档](docs/requirements/) · [题库](resources/questions/) · [知识库](resources/knowledge/) |
| 详细方案与工程质量（10 分） | [架构](docs/architecture/) · [API](docs/architecture/005-api-reference.md) · [测试源码](tests/) · [验证证据](docs/evidence/verification/) |
| AI 协作（10 分） | [Agent Sessions](agent-sessions/) · [Web Sessions](web-sessions/) · [人工修改及验证资料](docs/evidence/) |
| 启动与发行 | [启动说明](docs/submission/startup.md) · [交付记录](docs/submission/delivery.md) · [发行脚本](scripts/package-release.py) |
| 项目演示 | [演示指南](docs/submission/demo-guide.md) · [截图索引](docs/screenshots/README.md) · [演示数据](docs/submission/025-demo-dataset.zip) |
| 竞赛提交材料 | [材料核对清单](docs/submission/materials.md) · [提交目录](docs/submission/) |
| 开源及素材来源 | [来源与许可](docs/assets/sources.md) · [上游适配说明](frontend/UPSTREAM.md) |

README 为统一阅读入口。项目简介 PPT、详细方案、演示视频、知识资料及关键 AI 交互按竞赛要求提交；PPT、视频及 Web 原始记录的最终归档状态以提交清单和实际文件为准。

## 开源与致谢

项目自有代码采用 [MIT License](LICENSE)。第三方组件、模型、字体及知识资料分别遵守对应许可。

- 前端复用 [Shadcn Admin](https://github.com/satnaing/shadcn-admin)（固定提交 `0b401cae16ef309cf79a1fe1638f46c4778f06fa`），保留上游 MIT 许可，并使用 shadcn/ui、React 等开源组件。
- 知识资料保留 cppreference、MDN、Google SRE 等实际来源；未将个人知识库原文作为公开交付资料。
- DeepSeek 用于在线对话及评价，SenseVoice 用于本地语音识别。角色素材由团队使用 GPT 生成并确认比赛分发权；演示文稿使用 Canva 模板。

完整来源及许可见 [docs/assets/sources.md](docs/assets/sources.md)。
