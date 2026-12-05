# Interview Pilot · 面试领航员

面向 IT 专业学生的本地中文模拟面试与学习辅助工具。选择虚拟面试官及其 C++ 后端或 Web 前端岗位，练习真实题目，通过回答证据、知识片段和岗位评分标准获得复盘建议。项目为本机单用户设计，报告仅供学习参考，不代表招聘结论。

## 功能展示

| 练习 | 复盘 | 学习 |
| --- | --- | --- |
| 岗位题库、文字面试、模型追问 | 五维评分、回答证据、改进建议 | 成长记录、岗位知识检索 |
| 浏览器录音或 WAV 上传、本地转写、编辑确认 | 报告可追溯引用；声学统计不推断情绪 | 只读 Markdown 索引、待审核片段及本地知识检索 |

![006 总览原型浅色界面](evidence/verification/006-visual/dashboard-light.png)

上图为 **006 阶段的真实浏览器截图**，展示当时的演示数据；007 已接入后端并调整界面，因此该图不代表当前页面或真实用户成绩。当前界面和录音流程尚待用户人工验收。

## 技术架构

```mermaid
flowchart LR
    Browser[浏览器 / React + Shadcn Admin] -->|HTTP /api/v1| API[FastAPI 后端]
    API --> DB[(SQLite：会话与报告)]
    API --> KB[本地岗位题库与知识摘要]
    API --> ASR[本地 SenseVoice 转写]
    API -->|回答文本与相关知识片段| LLM[DeepSeek API]
```

浏览器不持有 API 密钥；语音音频仅由后端临时处理，确认后的文字提交回答后才进入模型流程。回答及报告生成可能产生 DeepSeek 费用。后端同步返回结果，不提供检索或模型调用的逐阶段事件；问题和追问不提前展示可能泄露答案的知识引用。

## 项目目录

```text
backend/        FastAPI、模型调用、数据库迁移与题库
frontend/       Shadcn Admin 前端与上游许可
knowledge/      Markdown 岗位知识及来源
questions/      Markdown 内置题库与交换格式
scripts/        启动脚本、NixOS 音频运行库配置
docs/           API、架构与设计说明
sessions/       按编号排序的真实协作记录
evidence/       历史截图和验证材料
tests/          后端测试
```

## 环境与首次安装

- Linux：Python **3.12**、Node.js **24**、Corepack、pnpm（由 Corepack 按前端配置启用）；uv 方式还需要 `uv`。本机 NixOS 已验证一键启动；Windows PowerShell 脚本未实测。
- 后端首次启动会迁移并初始化 SQLite（默认根目录 `interview.db`）；启动器不自动安装依赖。 012 新增角色快照迁移，升级前请备份数据库；已运行的旧服务需重启后才会生效。不要把数据库、`.env`、个人笔记原件或模型权重提交到 Git。

在项目根目录选择一种后端依赖安装方式：

```bash
# uv：依赖锁定在 backend/uv.lock
uv sync --project backend

# 或标准 Python / pip（Linux）
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
```

Windows PowerShell 的标准 Python 安装：

```powershell
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
```

两种后端方式共用前端依赖：

```bash
cd frontend
corepack pnpm install --frozen-lockfile
cd ..
```

`backend/requirements.txt` 从 uv 锁文件导出；依赖更新后执行 `uv export --project backend --frozen --format requirements-txt --no-hashes --all-groups --no-emit-project -o backend/requirements.txt`。Windows 安装与激活命令尚未实测。

### 配置 DeepSeek

可在左下角「Local Workspace → 系统设置」输入密钥并选择模型，保存后立即生效。密钥保存在仅本机可读的 `.env.runtime`，不会通过读取接口返回；备份和密钥文件均已被 Git 忽略。也可将 `.env.example` 复制为根目录 `.env`，填写个人配置（不要提交或公开）：

```dotenv
DEEPSEEK_API_KEY=你的密钥
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
```

模型名按账户实际支持情况调整。没有 `.env` 或密钥也能启动并打开系统设置；设置中保存的值在后端启动时覆盖 `.env` 和环境变量。连接测试由用户主动确认并可能产生费用。回答和生成报告会向 DeepSeek 发送回答文本及整理后的相关知识片段。

### 联网检索（可选）

默认仅使用本地知识库。设置 `ONLINE_SEARCH_ENABLED=true` 后，后端优先使用 Mozilla 网站的搜索接口检索 Web 官方文档，其他情况使用 Stack Exchange 公开接口检索 Stack Overflow 补充资料；均不需要注册密钥；仅发送题库问题及岗位标签，不发送学生回答或 DeepSeek 密钥。第三方可能记录访问 IP，且接口受配额和限流约束，免费政策可能改变。每个服务超时 3 秒，Web 官方检索失败时再尝试社区，最终失败自动回退本地资料。社区标题与链接不是官方结论，联网资料和学生回答均按不可信数据处理。具体边界见 [009 上下文与检索](docs/architecture/009-context-and-search.md)。

### 语音模型（可选）

文字面试不需要语音模型。语音功能使用本地 [SenseVoiceSmall INT8 模型](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17)，受 [FunASR 模型许可 1.1](https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE) 约束；推理使用 Apache-2.0 的 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)。下载 [model.int8.onnx](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/2365baeacb507f821a0c8120fcee3d484dba7a07/model.int8.onnx) 和 [tokens.txt](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/2365baeacb507f821a0c8120fcee3d484dba7a07/tokens.txt) 至 `.models/sensevoice/`，或在 `.env` 配置 `ASR_MODEL_DIR`。文件 SHA-256 分别为 `c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51` 和 `f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc`。

### 知识工作台

Knowledge 保留项目岗位知识检索，并支持只读浏览 Markdown。默认访问项目 `knowledge/`；若要使用其他本地目录，可在系统设置中确认授权，再在知识库选择该目录或其子目录；也可继续使用 `.env` 的 `KNOWLEDGE_ALLOWED_ROOT`。撤销所选目录授权时会回退到项目目录。首次点击 **Build Index**，可查看实际扫描、变化和失败数量；索引按文件哈希增量更新。搜索支持文件名和内容关键词，结果可定位原文，文件可在新标签页阅读。

选择片段后进入待审核列表。模型整理之前会显示拟发送的文件、具体文字及费用提示，必须主动确认；每次只发送所选片段及相对路径，结果按文件哈希缓存。模型或网络不可用不影响本地浏览和搜索。原始文件只读；索引、关键词、选中片段和模型结果保存在 Git 忽略的 `.knowledge-index/`，可能含个人信息，请自行管理。关联目录的安全读取依赖 `O_NOFOLLOW` 和目录文件描述符；不支持时拒绝直接关联读取，可改用 Web 文件夹导入副本。Windows 未验证。导入会复制文件到被 Git 忽略的 `knowledge/imports/` 和 `.knowledge-index/`，移除来源不会删除这些副本。

## 一键启动

依赖准备完成后，在任意目录执行项目脚本。脚本检查环境、依赖和端口，统一启动前后端、等待就绪并尝试打开浏览器；在运行脚本的终端按 **Ctrl+C** 同时停止服务。Linux 下控制脚本收到 SIGTERM、终端挂断或其中一个服务意外退出时，也会清理本次启动的进程组；未响应的进程会被强制结束。系统无法捕获 SIGKILL 或机器突然断电，不能保证这些情况下执行清理。端口被占用时脚本会退出，不停止其他进程。Windows PowerShell 的进程清理尚未实测。

```bash
# Linux / NixOS：在项目根目录执行
./scripts/start-uv.sh
# 或
./scripts/start-python.sh
```

```powershell
# Windows PowerShell（脚本尚未实测）
.\scripts\start-uv.ps1
# 或
.\scripts\start-python.ps1
```

默认前端地址为 `http://127.0.0.1:5173/`，后端 API 文档为 `http://127.0.0.1:8000/docs`。如端口占用，可设置 `INTERVIEW_BACKEND_PORT`、`INTERVIEW_FRONTEND_PORT`，脚本会同步设置开发代理；例如 Linux：

```bash
INTERVIEW_BACKEND_PORT=18080 INTERVIEW_FRONTEND_PORT=18081 ./scripts/start-uv.sh
```

PowerShell 中可先设置 `$env:INTERVIEW_BACKEND_PORT = '18080'` 和 `$env:INTERVIEW_FRONTEND_PORT = '18081'`。设置 `INTERVIEW_NO_BROWSER=1` 可不自动打开浏览器；自动打开失败时访问脚本打印的地址。NixOS 脚本自动查找 `libstdc++` 和 `zlib`，缺失时需先安装运行库。 启动时会自动执行数据库迁移；升级前请备份数据库。兼容迁移会补齐部分旧数据库缺失的题库字段，保留原有记录。若启动失败，请查看终端中后端输出的具体异常。

### 手动启动

```bash
# NixOS 运行语音依赖前执行；其他 Linux 一般不需要
source scripts/nixos-audio-libs.sh
uv run --project backend uvicorn --app-dir backend app.main:app --host 127.0.0.1 --port 8000
# 或先激活根目录 .venv，再执行：
python -m uvicorn --app-dir backend app.main:app --host 127.0.0.1 --port 8000
```

另开终端执行 `cd frontend && corepack pnpm dev --host 127.0.0.1`。Vite 默认将 `/api/v1` 代理至 8000；手动改变后端端口时，启动 Vite 前同样设置 `INTERVIEW_BACKEND_PORT`。生产环境默认访问同源 API；构建前可用 `VITE_API_BASE_URL` 指定后端，跨域部署需自行配置服务端跨域策略。

## 当前功能状态

018 在 017 的知识与题库基础上增加自然交流阶段：开场、考察、讨论、候选人提问和报告。模型根据实际回答组织问题，后端控制考察目标、预算和进度；题库不再是新会话逐字照读的脚本。题库修改只影响新面试；旧面试仅冻结迁移时可见题目，无法还原更早版本。升级前先备份。参见 [知识库与操作说明](docs/architecture/017-knowledge-and-operations.md) 和 [需求对应表](docs/architecture/015-requirements.md)。视觉和真实模型评价效果仍待人工验收。

侧栏左上显示 Interview Pilot 品牌及图标；左下 Local Workspace 菜单提供系统设置、服务状态、使用指南和关于项目。业务页面内容靠左并使用可用宽度，Interview 联系人列表采用紧凑布局，仅显示头像和职业定位；业务页面左上主标题统一使用英文；统计卡片的口径可悬停标题查看。页面视觉效果以人工验收为准。

## 使用流程与 API

1. 打开 Interview，选择虚拟面试官并开始面试；联系人默认依次为陈远、林清、周衡、许程、苏宁、沈毅，公司及经历均为虚构设定。点击对话顶部的面试官信息可在弹窗查看专业资料和角色设计，未开始面试时场景旁展示该角色的专项、考察重点、面试方式和职业经历；设计方向及追问示例不代表当前题库或模型已经覆盖；联系人入口支持创建、编辑和删除角色，删除前会确认，历史面试及其角色快照保留，被删除的预置角色不会在重启时自动恢复。每场面试固定保存当时的角色资料；“清空当前对话并重新开始”保留原会话历史。回答支持 Markdown 和代码。提交回答会发起真实模型调用。
2. 如需语音，可在输入栏录音，收束阶段也可使用。确认录音后才转写，结果追加到已有草稿；检查或编辑后主动发送，才提交回答。转写期间若面试状态变化，需重新录制。录音需要安全上下文与麦克风权限。后端 WAV 转写接口仍保留，支持 16 位 PCM、单/双声道、16/22.05/24/44.1/48 kHz、0.5–120 秒及 24 MiB 内的音频。
3. 开场介绍不计入题数；完成考察后，面试官邀请提问，回答后自动生成报告。也可在至少回答一个考察问题后主动结束。在报告查看维度、回答证据、改进建议和知识引用。失败的回答须以原请求 ID 和完全相同的内容重试；前端保留重试快照。
4. 在成长中心查看已生成的报告趋势，在知识库按岗位检索来源。不同岗位、专项或评分标准版本不宜直接比较。

浏览器按面试保存草稿、转写关联及待重试请求至当前标签的 sessionStorage，关闭标签后可能丢失。发送使用 Enter，Shift+Enter 换行；中文输入法选词时不发送。[API 对接说明](docs/architecture/005-api-reference.md) 包含接口、请求示例和重试规则；启动后可通过 `/docs` 查看可交互的 OpenAPI 文档。[AI 上下文与检索](docs/architecture/009-context-and-search.md) 说明提示词、证据校验和信任边界。

## 验证与限制

- 018：隔离数据验证新旧流程、语音和知识授权；使用同一合成回答对六个角色进行真实模型抽查，并对 HR 和主管复测。截图与结果见 [018 验证材料](evidence/verification/018/) 和 [开发记录](sessions/018-response.md)。角色区别有所体现，但存在并列追问、话题转移等问题，不能据此保证完整对话质量；视觉和完整真实面试仍需人工验收。

- 012：面试官角色、快照、语音和报告使用模拟模型完成测试；原头像素材历史记录见 [012 素材记录](docs/assets/012-avatar-provenance.md)；现使用用户随后提供的头像及场景图，见 [素材对应记录](docs/assets/018-material-provenance.md)。真实录音及视觉效果仍待用户验收。
- 面试官资料：六位角色及上下文注入、重复初始化和删除保留历史已验证；11 次真实模型抽查显示周衡、许程的追问仍偏技术基础，角色差异尚不稳定，见[验证记录](evidence/verification/013-role-live.md)。本轮未新增付费调用，后续提示词调整的实际效果未验证。视觉和完整真实面试待人工验收。
- 017：内置 Markdown 和经用户逐条确认的自定义片段可参与面试；报告保留实际引用。自定义片段不会未经再次确认发送给报告模型。具体验证和限制见 [017 开发记录](sessions/017-response.md)。
- 011：针对性后端、统计和模拟浏览器交互测试通过；知识索引测试使用临时文件及模拟模型。Interview 在三个窗口尺寸下数值对照上游，尚未完成用户视觉验收。
- 010：`corepack pnpm build` 通过；使用模拟 API 和音频的无截图浏览器测试验证新建面试、录音取消及确认、草稿保留、输入法、换行、失败重试、会话切换和刷新恢复。真人录音、实际后端联调和视觉效果由用户验收。
- 009：离线针对性测试覆盖上下文保存、知识引用遮蔽、联网失败回退和六类回答的传递；用通用关键词各一次确认 Stack Exchange 和 Mozilla 搜索接口可访问；未调用真实模型，无法断言实际追问与评分质量。上下文超过 100,000 UTF-8 字节会明确失败并保留记录；当前超长会话无法无损分段生成报告。
- 008：在 NixOS 上使用独立端口及临时数据库验证 uv 和标准 Python 一键启动、前后端 HTTP 就绪、开发代理、端口占用和 Ctrl+C 清理；不调用付费模型。Windows 脚本、自动打开实际浏览器及完整产品交互未实测。
- 007：`corepack pnpm build`（TypeScript + Vite）通过；前端与真实后端的完整交互、浏览器录音及当前视觉效果尚待人工验收。
- 本地单用户、单进程，未实现认证、可靠任务队列或多进程恢复；不要直接暴露到公网。题库和知识摘要需要人工审核；检索得分不是置信度。报告检查证据 ID，不保证结论的语义或技术正确性。
- 情绪原始标签未经校准，情绪、清晰度、自信度均不可可靠评估；不同口音、噪声与设备仍需验收。[语音基准](evidence/verification/004-voice-benchmark.md) 与 [情绪标签试验](evidence/verification/005-emotion-validation.md) 给出历史证据。
- 后端测试命令：`uv run --project backend python -m pytest -q`；pip 环境可在激活后执行 `python -m pytest -q`。015 当前阶段使用隔离数据库完成 51 项后端测试。

## 协作记录与资料

[010 核心交互方案与实施记录](sessions/010-response.md) 包含确认前方案、实施内容及实际验证。

`sessions/` 按文件名排序阅读：`000-context.md` 是共同背景；`NNN-prompt.md` 是用户实际提供的要求，`NNN-response.md` 是对应回复，`NNN-z-序号-描述` 是补充材料；并非每轮都有 prompt。文字面试与知识库的衔接见 [002 开发记录](sessions/002-z-01-development.md) 和 [003 开发记录](sessions/003-z-01-development.md)。

历史问答保留当时的路径：`001-backend-text-mvp.md`、`002-backend-text-mvp.md` 对应现 [002 原始开发记录](sessions/002-z-02-backend-text-mvp.md)；`002-development.md`、`003-development.md` 对应上述阶段记录，`003-real-api-evidence.json` 对应 [003 调用证据](sessions/003-z-02-real-api-evidence.json)。历史提到的 `sessions/README.md` 已移除，可通过 Git 历史查看。

[008 交付与验证记录](docs/008-delivery.md) 汇总需求入口和启动设计；[011 开发记录](sessions/011-response.md) 包含原版页面适配、知识工作台与验证情况；[012 开发记录](sessions/012-response.md) 记录角色快照和数据保留；`docs/architecture/` 保存 API、设计建议和模型交互审查；`evidence/verification/` 保留历史截图及验证材料。`knowledge/` 中 `obsidian_summary` 是整理摘要，`source` 为相对原笔记根目录的路径；运行时不读取或修改笔记原件。

## 开源组件与来源

前端基于 [Shadcn Admin](https://github.com/satnaing/shadcn-admin)，上游 commit、许可证及修改范围见 [frontend/UPSTREAM.md](frontend/UPSTREAM.md) 和 [MIT 许可证](frontend/LICENSE)。使用 React、Vite、TanStack Router、Tailwind CSS、Radix UI 和 Recharts 等组件，具体版本见 `frontend/package.json` 和锁文件。后端依赖版本见 `backend/pyproject.toml`、`backend/uv.lock`；语音模型与推理许可见上文。各依赖和模型分别遵循其自身许可证。当前用户提供的头像与场景图作者、来源和许可证尚未确认，详情见 [素材对应记录](docs/assets/018-material-provenance.md)。
