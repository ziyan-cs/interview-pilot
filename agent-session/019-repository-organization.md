# 019 · 发行版目录整理与 README 接入（追加指令）

本指令是 019 最终交付的补充，不另开功能迭代。README 已由 Web AI 与用户统筹编写，Agent 不负责重新创作报告。

## 1. 最终目录

以清晰、最少必要层级为原则，冻结以下根目录。除已有工具必须放在根目录的配置文件外，不新增同类目录。

```text
interview-pilot/
├── backend/
├── frontend/
│   ├── src/
│   ├── public/             # 前端本地头像、场景、字体等
│   ├── dist/               # 正式发行包包含构建产物
│   ├── LICENSE             # 原上游许可证，原样保留
│   └── UPSTREAM.md
├── resources/
│   ├── knowledge/
│   ├── questions/
│   └── models/
│       └── sensevoice/     # 模型资源、tokens.txt、原 LICENSE
├── scripts/
├── tests/
├── docs/
│   ├── requirements/       # 赛题摘编、需求对应表
│   ├── architecture/       # 详细方案、API、业务设计
│   ├── assets/             # 依赖、素材来源、许可记录
│   ├── screenshots/        # README 展示图
│   ├── submission/         # 交付说明、提交清单、PPT、视频
│   └── evidence/
│       ├── human-changes/  # 真实人工修改说明
│       └── verification/   # 实施测试证据、真实模型抽查、必要截图
├── web-session/            # ChatGPT Web 统筹与人工审定
├── agent-session/          # 本地 Agent 提示词、主要回复、实施记录
├── start.py
├── README.md
├── AGENTS.md
├── LICENSE
├── .env.example
├── .python-version
└── .gitignore
```

本机运行数据统一归入被 Git 忽略的 `runtime/`；虚拟环境与工具缓存保持工具惯例并忽略，不属于发行源码。正式交付包输出到仓库外的发行目录，禁止将整个当前工作区直接打包。

## 2. 现有文件归属

| 当前文件或目录 | 最终归属 | 处理规则 |
| --- | --- | --- |
| `backend/`、`frontend/`、`scripts/`、`tests/` | 原位置 | 保留技术栈与内部结构，不做无关重命名 |
| `knowledge/` | `resources/knowledge/` | 整体移动，保留知识 ID、Markdown、来源及内部引用 |
| `questions/` | `resources/questions/` | 整体移动，保留题目 ID、导入格式及迁移参考 |
| `.models/sensevoice/` | `resources/models/sensevoice/` | 原样保留模型、tokens 和许可证；权重是否入发行包按实际许可及体积决定，不默认提交大文件至 Git |
| `docs/architecture/` | 原位置 | 保留已有详细设计与 `005-api-reference.md`，不要机械改名 |
| `docs/assets/` | 原位置 | 保留模板、图像、字体及模型来源记录 |
| `docs/008-delivery.md` | `docs/submission/delivery.md` | 合并已有真实运行与交付说明，补充 019 最终验收结果 |
| 赛题摘编、需求对应表 | `docs/requirements/` | 以已有真实文件为准，保留原出处；不虚构赛题细项分值 |
| `sessions/000-context.md` 等真实 Agent 上下文及 `NNN-prompt.md`、`NNN-response.md` | `agent-session/` | 保留原编号、文件内容及缺失状态；仅修正失效相对链接 |
| `sessions/` 中实际属于 ChatGPT Web 的整理记录 | `web-session/` | 先识别来源，再移动；不可把 Agent 回复冒充 Web 原文 |
| `evidence/ai-sessions/` | `web-session/` 或 `agent-session/` | 按记录来源分别归档；不重复复制，不混淆角色 |
| `evidence/human-changes/` | `docs/evidence/human-changes/` | 保留已有真实说明 |
| `evidence/verification/` | `docs/evidence/verification/` | 保留编号、测试记录、图片及合成模型请求，修正相对链接 |
| 已有 PPT、演示视频及项目提交材料 | `docs/submission/` | 仅归档真实存在的材料；在清单中列出尚未提供的材料 |
| 用户提供的 README 和首图 | `README.md`、`docs/screenshots/interview.webp` | 从 README 文件包按相对路径放入项目，不另建展示页面 |
| `.env`、`.env.secret-backup`、`interview.db`、`.backups/`、`.knowledge-index/` 及私人导入资料 | `runtime/` 的对应私有区域 | 见下方运行数据迁移约束，严禁进入发行包或 Git |
| `.venv/`、`.pytest_cache/`、`node_modules/` 等 | 工具惯例位置 | 忽略，不搬入源码目录，不打包 |

运行数据建议归属：`runtime/config/`（本地配置及密钥）、`runtime/db/`（运行库）、`runtime/backups/`、`runtime/knowledge-index/`、`runtime/imports/`。不为目录美观引入新存储服务。

## 3. 移动必须与业务路径同步

- 先确认 Git 状态和已有用户修改，禁止 `git reset --hard`、批量删除或恢复用户已经删除的历史文件。未提交的 `start.py` 及其他用户修改不得覆盖。
- 仅一次性调整项目根路径解析及资源、运行数据默认路径。以项目根目录为基准，不依赖当前工作目录或开发机绝对路径。
- 重点检查 Python 默认路径、配置加载优先级、SQLite/Alembic、题库初始化、知识来源注册、SenseVoice 模型路径、前端代理及静态服务、启动脚本、打包脚本、测试 fixture、`.gitignore` 和文档相对链接。
- 原运行库必须先停止项目服务并备份。迁移和路径调整先在临时副本验证，保留历史题目、角色、会话、报告、授权及用户配置，不静默初始化第二个空库。
- 对已注册的知识来源、模型路径等持久化配置，只迁移确定属于原项目内置资源的路径；用户关联的外部目录不改写。保留原有知识 ID 与来源映射，必要时重新建立派生索引。
- 兼容既有根目录 `.env`、`interview.db`、`.models` 等旧路径：若新路径尚未完成安全迁移，必须明确提示并使用经过验证的兼容方式；禁止两个配置来源静默覆盖。密钥不得输出到终端或记录迁移明文。原始文件经核对迁移成功后再按安全规则归档，不擅自删除备份。
- 如果某个运行路径移动会破坏已验证的启动链路，优先保证发行稳定，暂保留其原有忽略路径并在实际目录说明中如实记录；不能为了目录整齐引入新故障。
- 原前端组件、头像与场景不移动出 `frontend/public/`，不改变 CSS、页面结构或素材显示比例。

## 4. AI 协作审查归档

两个会话目录必须分开，内容保持实际时间及阶段顺序。

`web-session/`：用户与 ChatGPT Web 的真实沟通记录，以人工提出需求、纠正错误、设计取舍与验收为主。若使用此前脱敏整理稿，注明非逐字原文、部分早期消息及时间缺失；不得填补虚构内容。可保存实际 GPT 图像生成过程或素材说明，来源以真实记录为准。

`agent-session/`：本地 Codex Agent 的真实提示词、主要回复、实施记录及模型标识。保留 017/018/019 等真实阶段编号；某阶段无单独 prompt 时不得补造。记录 AI 参与方式及人工修改，以符合比赛要求。

保留两类记录中的时间、原有文件编号、来源及实际限制。只对必要的敏感信息脱敏，不改写真实过程来美化成绩。对发布版全面排查真实 Key、私人目录、聊天隐私、个人面试回答及测试日志；私密原件不进入公开仓库或发行包。

## 5. README 接入及 GitHub 展示

将用户提供的 `README.md` 与 `docs/screenshots/interview.webp` 放到对应位置。README 是项目总报告，既面向评委，也面向 GitHub 阅读者。

禁止重写产品叙述、亮点、角色设置、协作分工与技术取舍。只允许依据真实最终结果修正：

- 019 实际发行启动命令、支持 Python 版本、依赖、资源分发方式与运行环境。
- 最新测试数量、实际测试结果、未验证事项及当前目录树。
- README 的本地文档链接与图片引用路径。
- 已知限制、实际许可证及素材来源信息。

README 中当前的 019 发行目标提示只能在新目录独立发行测试通过后改成已验证运行说明；不能提前删除限制。保留真实语音情感分析边界，禁止用少量模拟测试声称所有模型质量均通过。

使用 GitHub 原生 Markdown、相对链接、现有 Mermaid 图和本地 WebP 图片。不使用外部动态 badge、额外字体、复杂 HTML 或无关宣传语。不追加重复 README。检查所有相对链接，包括 `docs/architecture/005-api-reference.md`、`docs/submission/delivery.md`、`docs/requirements/`、`docs/evidence/verification/`、`web-session/`、`agent-session/017-response.md`、`agent-session/018-response.md`、`frontend/UPSTREAM.md` 与 `LICENSE`。缺失内容不得创建空文件充当已完成文档。

README 首图为人工提供的 016 阶段实际界面截图，已去除浏览器及桌面区域。如果最终有更合适且已脱敏的真实截图，可替换同一路径并更新图注；不进行自主截图探索或制作虚构成绩界面。

## 6. MIT 与来源说明

按团队确认的 MIT 许可为项目自有代码建立根目录 `LICENSE`，使用标准 MIT 全文及经确认的版权主体；不要凭空填写个人姓名或组织。保留原 Shadcn Admin 上游 MIT 文件及版权声明，不覆盖第三方 LICENSE。

`docs/assets/` 汇总实际使用的来源与许可：Shadcn Admin 固定提交、shadcn/ui、相关 Python/JS 依赖、SenseVoice INT8 实际模型许可、字体、cppreference/MDN 等知识引用，以及 GPT 生成的角色头像与职业场景。以现有素材记录与实际文件为依据。GPT 生成不意味着第三方素材自动适用 MIT；此前压缩包缺少许可的事实继续保留，不编造授权。

协作分工固定说明：ChatGPT Web 统筹需求、设计与文档；本地 Codex Agent 实施和测试；GPT 图像生成用于角色素材；产品运行调用 DeepSeek API；SenseVoice 执行本地语音识别；参赛团队负责决策、人工验收及作品责任。模型名称、版本及调用次数以实际记录为准。

## 7. 发行验收与停止条件

本次不再扩充业务功能。目录移动完成后只做必要的全量回归与发行验证：

1. 核对已跟踪文件、原始资源 ID、相对链接、许可证及真实 AI 记录无丢失。
2. 执行后端回归及正式前端构建，核对路径修改未造成业务回归。
3. 在独立临时目录解压正式发行包，使用标准 Python 启动；不依赖原仓库 `.venv`、node_modules、运行库或绝对路径。
4. 检查同源页面、静态素材、API、内置资源初始化及 Web 设置入口；模拟完整文字/语音面试与报告，按真实环境记录语音限制。
5. 确认发行包包含已构建前端、源码、依赖、题库、知识库、许可证及必要审查材料，不含真实密钥、运行库、备份、私人笔记或私人历史。
6. 提交材料清单单独核验项目概要、PPT、详细方案、演示视频及本地知识库资料。README 不替代独立的 PPT 与视频。缺失的材料明确标注，并由团队完成实际提交。

本指令作为 019 的补充归档至 `agent-session/`（例如 `019-organization.md`）；最终实施结果写入 `agent-session/019-response.md`，记录真实目录树、修改范围、测试结果、发行路径、大小、SHA256 和已知限制。不要为了保留旧路径再建立重复的 `sessions/` 或 `evidence/` 根目录。

完成必要测试、修正 README 事实和链接、Git Commit，不自动 Push。通过交付条件即停止，不开启新的视觉迭代。
