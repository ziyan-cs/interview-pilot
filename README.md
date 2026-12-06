# Interview Pilot · 面试领航员

面向计算机专业学生的本地 AI 面试训练与学习工具。它结合角色化面试、回答证据、针对性练习和独立复测，帮助用户持续改进。当前支持 C++ 后端和 Web 前端。

[Quick Start](#quick-start) · [Features](#features) · [Demo](#demo) · [Architecture](#architecture) · [Competition](#competition) · [Verification](#verification) · [Documentation](#documentation)

![Interview Pilot 面试官与场景页面](docs/screenshots/interview.webp)

*019 阶段的实际浏览器页面，使用隔离临时数据库；面试官为虚拟角色，不含个人面试记录。*

## Quick Start

需要 **Python 3.12 或更高版本**。已构建前端的发行目录不要求安装 Node.js、pnpm 或 uv；首次安装 Python 依赖需要网络。

本轮使用 Linux x86_64、Python 3.12.16；从源码构建前端使用 Node.js 24.22.3 和 pnpm 12.23.0（由 Corepack 选择）。Windows 及其他版本尚未实测。

```bash
python start.py
```

Windows 可使用 `py -3.12 start.py`。启动器会创建项目虚拟环境、安装缺失依赖并输出访问地址，默认只监听 `127.0.0.1:8000`。按 `Ctrl+C` 停止服务；端口被占用时可设置 `INTERVIEW_PORT`。

首次打开后，在 **Local Workspace → 系统设置 → 模型服务** 中填写自己的 DeepSeek API Key。模型调用需要网络，可能产生费用。语音模型需单独获取，文字面试无需模型权重；安装方法与许可见[启动说明](docs/submission/startup.md)。

> 024 阶段在 Linux 独立中文路径、全新虚拟环境及无 pip 缓存下验证了启动、初始化和模拟模型业务闭环。025 阶段补充真实模型生成的独立七天演示数据和产品截图；Windows、真实麦克风、手机热点实机访问和完整真人面试尚未验收，PPT 与演示视频仍需补齐。

发行运行依赖为 [requirements-runtime.txt](backend/requirements-runtime.txt)，间接依赖版本受 [requirements.txt](backend/requirements.txt) 约束；后者还包含开发与测试工具。前端开发依赖由 `frontend/` 锁文件管理。首次安装需访问 Python 包源；DeepSeek 请求还需要有效密钥及服务网络。运行期设置含密钥，Windows 不提供 Unix 文件权限保护，请使用受保护的个人账户。

从源码仓库运行时，`frontend/dist` 不随 Git 提交，需要先安装前端开发依赖并构建，再执行上述命令：

```bash
cd frontend
corepack pnpm install --frozen-lockfile
corepack pnpm build
cd ..
python start.py
```

开发环境、备份及故障处理见[交付说明](docs/submission/delivery.md)。服务启动后可通过 `/docs` 阅读 API 文档。

## Features

**岗位化面试。** 两个岗位的题库覆盖技术基础、项目经历、场景分析和行为面试。完整面试按四类考察目标建立计划，专项面试按所选范围筛选；资料不足时明确提示。

**六位不同视角的虚拟面试官。** 他们共用岗位题库，由角色资料和后端调度决定考察侧重：

| 面试官 | 考察侧重 |
| --- | --- |
| 陈远 | C++ 原理、资源管理、并发与网络 |
| 林清 | 前端实现、浏览器与工程实践 |
| 周衡 | 系统约束、架构取舍与可靠性 |
| 许程 | 项目经历、个人贡献与问题验证 |
| 苏宁 | 行为事例、沟通与协作 |
| 沈毅 | 技术判断、工程质量与风险 |

**有边界的自然交流。** 面试包含开场、探索、讨论、收束和评价。DeepSeek 根据回答提出问题或追问，后端控制考察目标、阶段与追问预算，并保存实际对话与目标的关联。角色差异是设计目标，模型仍可能偏题或提出多个并列问题。

**Mentor 与持续训练。** 同一角色可作为 Mentor 引导学习，或在 Interview 中负责岗位考察。选择导师后可直接交流，并保存学习目标及各导师的对话；题库主题可用于专项练习。报告生成后，能与已回答题目及评价证据关联的知识缺口会生成训练任务。练习和独立复测证据保存在本地；后续面试优先考虑未完成的相关题目，并仅携带当前题目的少量关联训练证据。角色信息、回答及资料均是不可信输入。

当前知识点以题目 ID 作为稳定标识，不同题目涉及同一知识点仍可能形成多个任务；自由文本缺口无法可靠关联时不会自动建任务，可移除错误关联。一次模型复测通过只表示本次结果，不代表长期掌握。专项训练支持 Markdown 和语音转写预览；Mentor 语音入口尚未进行浏览器实测。

**可维护的题库与知识库。** Markdown 用于维护内置知识和交换题目，运行时题库保存在 SQLite。用户可以编辑、启停和导入题目；知识工作台支持授权目录、浏览、检索和增量索引。自定义知识在发送模型前展示原文及来源，须由用户确认；报告区分面试引用和报告模型实际使用的资料。

**语音与复盘。** SenseVoice 在本地转写录音，用户可编辑后主动发送。报告依据真实回答展示综合评价、能力维度、逐题复盘和建议；Growth 只比较条件相同的完整面试，单次报告作为基线。

## Demo

本项目提供一套明确标记为**虚拟学生演示数据**的七天样本，覆盖 Mentor、Interview、Reports、Growth、知识库和岗位题库。示例会话由 DeepSeek 实际响应生成，数据库中的业务时间映射至 2026-11-30 至 2026-12-06；实际模型请求日期与来源记录在 [025 模型调用摘要](agent-session/025-z-01-model-call-summary.json)。该数据不代表真实用户历史，不含录音或语音指标。

- [11 张 1920×1080 产品截图及 PPT 用途索引](docs/screenshots/README.md)
- [推荐演示顺序与记录定位](docs/submission/demo-guide.md)
- [独立演示数据库包](docs/submission/025-demo-dataset.zip)：需主动导入，不会进入正式空白数据库。

[Overview](docs/screenshots/01-overview.png) · [Interview](docs/screenshots/05-interview-conversation.png) · [Report](docs/screenshots/06-report-overview.png)

![Interview Pilot Overview](docs/screenshots/01-overview.png)

```bash
python scripts/demo/import-025.py
python scripts/demo/start-025.py
```

手机与电脑连接同一热点时，可用 `INTERVIEW_HOST=0.0.0.0` 启动演示服务，并在手机访问电脑热点网卡的 IPv4 地址。详细命令见[热点演示说明](docs/submission/startup.md)。PPT 和录屏视频目前尚未制作。

## Architecture

```mermaid
flowchart LR
    UI[React / Shadcn Admin] -->|同源 API| API[FastAPI]
    API --> P[面试计划与状态控制]
    API --> K[Markdown 知识与本地检索]
    API --> V[本地 SenseVoice 转写]
    API --> DB[(SQLite)]
    P --> L[DeepSeek API]
    K --> P
```

后端保存面试官与题目快照，控制问题推进，并以请求标识处理失败重试。评分、报告及成长统计使用已保存的回答和证据；本地索引不依赖额外模型调用。自定义资料和用户回答均按不可信内容处理，但这不能保证完全防御提示词注入。

项目面向**本机单用户**，没有完整的公网认证机制，不应直接暴露到公网。接口和数据边界见 [API 参考](docs/architecture/005-api-reference.md)与[架构文档](docs/architecture/)。

## Competition

| 需求 | 项目中的实现 | 入口 |
| --- | --- | --- |
| 岗位题库与考点 | 两个岗位、四类题型、Markdown 导入与题目管理 | Question Bank / Interview |
| 知识增强 | 本地检索、发送确认与可追溯引用 | Knowledge / Reports |
| 文字与语音交互 | 多轮文字、本地转写及确认发送 | Interview |
| 多维评价与反馈 | 内容维度、回答证据、知识缺口与建议 | Reports |
| 历史与成长 | 面试记录、可比趋势与重复薄弱点 | 历史面试 / Growth |
| 工程与 AI 协作 | 源码、测试、文档及真实协作记录 | [需求对应](docs/requirements/) / [验证证据](docs/evidence/verification/) |

完整需求摘录见 [项目上下文](agent-session/000-context.md)。语音统计已实现；可靠的情绪、清晰度和自信程度量化仍是限制。

## Verification

- 019 阶段隔离后端回归 **81 项通过**，覆盖数据迁移、题库、知识授权、对话阶段和语音预览；前端 TypeScript/Vite 构建通过。测试结果见 [019 实施记录](agent-session/019-response.md)。
- 021 阶段对设置、静态资源、路径和语音执行针对性测试，16 项通过；独立发行预验收及其限制见 [021 记录](agent-session/021-response.md)。
- 022 阶段的模拟模型测试与局限见 [022 记录](agent-session/022-response.md)；本轮未使用付费模型或进行真人验收。
- 023 阶段隔离后端全量回归 **88 项通过**，之后针对导师历史兼容调整的专项测试通过；前端构建通过。模拟模型与未完成项见 [023 记录](agent-session/023-response.md)。
- 024 阶段后端全量回归 **88 项通过**，前端构建及独立目录模拟模型闭环通过；实际环境与未验收事项见 [024 记录](agent-session/024-response.md)。
- 025 阶段使用独立演示数据库完成 Mentor、面试、报告、训练和复测链路；记录 129 次成功 DeepSeek HTTP 响应，另有 1 次早期代理环境错误后重试成功。前端 TypeScript/Vite 构建、发行版 LAN 监听启动和 11 张 1920×1080 浏览器截图完成；手机实机连接未验证。详见 [025 实施记录](agent-session/025-response.md)。
- 013 阶段记录了 11 次成功的真实模型逻辑调用；018 阶段使用合成回答进行了 8 次真实请求。它们不能证明角色稳定性、语义覆盖或评分质量已通过真人验收。[真实抽查记录](docs/evidence/verification/013-role-live.md)与 [018 结果](docs/evidence/verification/018/)保留了已发现的问题。
- 使用 SQLite 在线备份和临时副本验证目录迁移；本机数据库迁入 `runtime/` 并经逐表核对。新旧数据库或配置同时存在时会提示冲突，不静默覆盖。
- Windows、真实麦克风及完整真人面试未实测。语音模型的情感标签不能作为真实情绪、自信度或清晰度评分；超长会话受上下文预算限制。
- 用户说明头像与场景由其使用 GPT 生成并确认可用于比赛提交及分发；素材包没有来源元数据，项目 MIT 许可不自动涵盖这些素材。PPT、演示视频及可核验的 Web 原始对话未在工作区发现，见[提交材料核对](docs/submission/materials.md)。

## Documentation

| 内容 | 入口 |
| --- | --- |
| 运行、模型资源与交付 | [启动说明](docs/submission/startup.md) · [交付与迁移记录](docs/submission/delivery.md) |
| 需求与技术设计 | [需求对应](docs/requirements/) · [架构文档](docs/architecture/) · [API 参考](docs/architecture/005-api-reference.md) |
| 知识与题库 | [知识库](resources/knowledge/) · [题库](resources/questions/) · [维护说明](docs/architecture/017-knowledge-and-operations.md) |
| 测试与素材来源 | [测试源码](tests/) · [验证证据](docs/evidence/verification/) · [来源与许可](docs/assets/sources.md) |
| 协作与提交材料 | [Web 统筹记录](web-session/) · [Agent 执行记录](agent-session/) · [提交材料核对](docs/submission/materials.md) |

团队负责需求、取舍和人工验收；ChatGPT Web 用于设计与统筹，Codex Agent 用于工程实施与测试，GPT 图像生成用于角色素材，DeepSeek API 用于产品中的面试与评价，SenseVoice 用于本地转写。`web-session/` 当前没有可核验的 Web 原始对话；`agent-session/` 保存实际提示词与实施记录，不补造缺失内容。

主要目录为 `backend/`、`frontend/`、`resources/`、`scripts/`、`tests/`、`docs/`、`web-session/` 和 `agent-session/`。本机配置、数据库、备份和私人资料存放于 Git 忽略的 `runtime/`。

## License

项目自有代码采用 [MIT License](LICENSE)。前端基于固定版本的 [Shadcn Admin](frontend/UPSTREAM.md)，保留其[上游许可](frontend/LICENSE)。模型、字体、知识来源和图像素材分别遵循各自条款，详见[来源与许可记录](docs/assets/sources.md)。
