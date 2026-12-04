# Interview Pilot

面向 IT 专业学生的中文 AI 面试与学习辅助工具。本地单用户后端已支持 C++ 后端和 Web 前端两个岗位：各 10 道待人工审核的初始题目，文字面试和追问、本地中文语音转写与确认、基于证据的评估报告、面试历史、成长数据及本地知识检索。SenseVoice 情绪标签作为未经校准的模型原始输出保留，不作为真实情绪或自信结论；语音清晰度评判尚未实现；前端已实现后端 API 对接，浏览器端录音及完整交互仍待人工联调验收。

## 前端工作台

前端位于 `frontend/`，沿用 [Shadcn Admin](https://github.com/satnaing/shadcn-admin) 移植源码及 Sidebar、组件与折叠逻辑；来源 commit 和 MIT 许可见 [上游来源](frontend/UPSTREAM.md) 和 [许可证](frontend/LICENSE)。总览、面试、报告、成长与知识检索使用后端数据，暂无数据时显示空状态。Inter、Noto Sans SC、JetBrains Mono 随前端构建打包；支持浅色、深色和跟随系统。

本地开发需要 Node.js 24 和 Corepack（上游指定 pnpm 12.23.0；本机 Linux 已验证）。先按下文启动后端，再另开终端：

```bash
cd frontend
corepack pnpm install --frozen-lockfile
corepack pnpm dev --host 127.0.0.1
```

开发服务器将 `/api/v1` 代理至 `http://127.0.0.1:8000`；生产环境默认请求同源 API，可构建前设置 `VITE_API_BASE_URL` 指定后端，跨域部署需另行配置服务端跨域策略。浏览器录音需要麦克风权限和安全上下文；录音转换成 16 kHz PCM WAV 后送到本地后端识别，上传则要求符合下文的 WAV 约束。请先编辑并确认转写，再主动发送；回答和生成报告会调用付费模型，发送文本及相关知识片段。失败回答保留原请求用于重试，页面草稿与待重试请求暂存在当前浏览器的 sessionStorage，关闭标签页后可能丢失。浏览器录音、失败恢复及完整联调尚待人工验收。

验证前端类型与构建：`corepack pnpm build`。本轮没有运行浏览器视觉检查、真人录音或真实模型调用；006 的历史截图保留在 `evidence/verification/006-visual/`，不代表当前页面。模型输入、结构校验和注入风险见 [AI 交互审查](docs/architecture/007-ai-interaction.md)。

## 环境与配置

需要 Python 3.12、可访问的 DeepSeek API，以及 uv 或 pip。启动前在项目根目录的 `.env` 中按以下格式填写；不要把密钥写入 `.env.example`、Git 或聊天：

```dotenv
DEEPSEEK_API_KEY=你的密钥
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
```

模型名可按实际账户支持情况调整。提交回答和生成报告会把面试文本和相关知识摘要发送给 DeepSeek，可能产生费用；请仅在有相应权限时使用。`.env.secret-backup` 保存此前示例文件的原内容，已被 Git 忽略，应由使用者自行核查及处理，不要提交。

### 方式一：uv

```bash
uv sync --project backend
uv run --project backend uvicorn --app-dir backend app.main:app --host 127.0.0.1 --port 8000
```

测试：`uv run --project backend python -m pytest -q`。依赖锁定在 `backend/uv.lock`。在 NixOS 上使用语音功能或运行语音测试前，先在当前终端执行 `source scripts/nixos-audio-libs.sh`，让预编译音频依赖找到 `libstdc++` 和 `zlib`；本机已验证，其他发行版一般不需要。

### 方式二：标准 Python、venv 和 pip

在项目根目录创建虚拟环境并激活：

```bash
# Linux / macOS
python3.12 -m venv .venv
source .venv/bin/activate
```

```powershell
# Windows PowerShell：需安装 Python 3.12
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
```

激活后运行：

```bash
python -m pip install -r backend/requirements.txt
python -m uvicorn --app-dir backend app.main:app --host 127.0.0.1 --port 8000
```

测试：`python -m pytest -q`。`backend/requirements.txt` 从 `backend/uv.lock` 导出并固定版本，依赖变化后使用 `uv export --project backend --frozen --format requirements-txt --no-hashes --all-groups --no-emit-project -o backend/requirements.txt` 更新。已在 Linux 上验证两种安装方案及 pip 方案服务启动；Windows 命令尚未实测。

首次启动自动执行 Alembic 迁移并导入 `backend/data/`，SQLite 文件 `interview.db` 不进入 Git。每次启动会按 ID 更新岗位和题目；从文件中移除的题目停止用于新会话，但保留原数据库记录和历史外键。历史消息保留原提问文本；进行中的会话后续评估要点会读取更新后的题目，请谨慎修改正在使用的题目。

## 本地语音模型与隐私

语音识别使用本地 SenseVoiceSmall INT8（[模型及来源](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17)）；权重受 [FunASR 模型许可 1.1](https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE) 约束，请阅读条款并保留作者及模型来源。推理依赖 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)，Apache-2.0。模型约 239 MB，不提交 Git；当前机器已下载到 `.models/sensevoice/`。新机器需手动下载 `model.int8.onnx` 与 `tokens.txt` 到该目录，或在根目录 `.env` 设置 `ASR_MODEL_DIR` 指向含这两个文件的目录。只使用文字面试时不需模型。

可从固定版本下载 [model.int8.onnx](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/2365baeacb507f821a0c8120fcee3d484dba7a07/model.int8.onnx) 和 [tokens.txt](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/2365baeacb507f821a0c8120fcee3d484dba7a07/tokens.txt)。文件 SHA-256 分别为 `c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51` 和 `f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc`；Linux 可用 `sha256sum` 核对。

上传时支持 16 位 PCM WAV，单声道或双声道，采样率 16、22.05、24、44.1、48 kHz；时长 0.5–120 秒、文件最多 24 MiB。上传的音频只在服务器请求处理期间暂存于内存或框架临时文件，关闭后删除，不发送给 DeepSeek；你自己录制的原文件仍由你管理。转写预览、声学统计及确认后的文字保存在本地 SQLite。确认文字后按现有面试流程发送给 DeepSeek，请勿在未授权时提交敏感内容。

## 语音验收

1. 启动服务，使用 `/docs` 创建面试并记下会话 ID 和 `current_question_id`。本机 NixOS 可在另一个终端用 `pw-record --rate 16000 --channels 1 --format s16 /tmp/interview-answer.wav` 录音，结束时按 Ctrl+C；也可使用其他工具录制上述格式。麦克风录音尚需你自己验证。
2. 在 `POST /api/v1/interviews/{iid}/transcriptions` 填入当前 `question_id` 并上传 WAV，查看返回的文字、转写 ID 和统计。此时不会自动提交回答。
3. 确认或修改转写后，在 `POST /api/v1/interviews/{iid}/answers` 的请求体填写 `question_id`、新的 `request_id`、确认后的 `text` 和 `transcription_id`。同一转写只能关联一次回答；模型出错时用同一请求 ID 和相同内容重试。
4. 结束面试并查询报告，查看 `voice_observations`：包含录音时长、固定阈值估算的非静音与停顿、削波比例，以及确认文本的每分钟汉字数。噪声会干扰阈值结果，汉字速率按整段时长计算并包含停顿；清晰度、情绪和自信度均标记不可评估；`emotion.raw_label` 仅保留模型原始输出，不代表真实情绪，也不推断自信程度。

公开样本的本机模型对比和限制见 [004 语音评估记录](evidence/verification/004-voice-benchmark.md)。

## `/docs` 人工验收

打开 http://127.0.0.1:8000/docs。依次调用：

1. `GET /api/v1/roles` 获取岗位，选择 `cpp` 或 `web`。
2. `POST /api/v1/interviews`，输入 `{"role_id":"cpp"}`；记下返回的 `id`、`current_question_id`，阅读 `messages` 中的题目和知识证据。
3. `POST /api/v1/interviews/{iid}/answers`，路径填会话 ID，请求体填写 `{"request_id":"answer-1","question_id":"当前题目 ID","text":"你的回答"}`。查看追问或下一题。每次新回答使用新的 `request_id`；模型错误后使用相同 ID 和完全相同内容重试。
4. 可继续回答，或调用 `POST /api/v1/interviews/{iid}/finish` 提前结束并同步生成报告。四题完成时会话自动结束，仍需调用 finish 生成报告；没有学生回答时不能生成报告。
5. `GET /api/v1/interviews/{iid}/report` 查看报告；失败时可调用 `POST /api/v1/interviews/{iid}/report/retry`。`GET /api/v1/interviews/{iid}` 恢复会话，`GET /api/v1/interviews?role_id=cpp` 查看历史，`GET /api/v1/growth?role_id=cpp` 查看按标准版本标注的成长分数。
6. `GET /api/v1/knowledge/search?role_id=cpp&q=vector%20迭代器` 可查看检索片段、来源及得分。无匹配时返回空列表。

健康检查：`GET /api/v1/health`。错误以 `error.code` 和 `error.message` 返回。接口分类、请求示例、重试约定与真人语音/真实模型联调步骤见 [API 对接说明](docs/architecture/005-api-reference.md)，早期前端方案见 [005 前端建议](docs/architecture/005-frontend-plan.md)，当前实现以本手册和 007 记录为准。面试题来自题库；本地检索辅助候选题选择及追问，消息记录使用的知识片段。报告保留检索证据及对应学习资料列表；资料是候选学习资源，不代表逐项建议已经人工验证。

## 知识库与代码

`knowledge/cpp-backend/knowledge.json` 和 `knowledge/web-frontend/knowledge.json` 保存独立的岗位技术摘要。`obsidian_summary` 项是来自 `obsidian_coding` 笔记的整理摘要，`source` 为相对于笔记根目录的路径；`supplement` 项是来自官方文档的补充摘要和链接。不会读取或修改原始笔记来运行服务。项目只提交相关摘要，不提交笔记原件。中文二元片段与英文词的本地匹配适合当前小语料，不能保证语义召回，检索得分也不是事实正确性或置信度。

`backend/app/main.py` 包含接口和会话流程；`backend/app/knowledge.py` 做检索；`backend/app/llm.py` 封装 DeepSeek；`backend/app/models.py`、`backend/app/database.py` 和 `backend/migrations/` 管理数据；`backend/data/questions.json` 和 `backend/data/rubrics.json` 维护题目及评分标准；`tests/` 使用可控模型响应测试。

`sessions/` 按文件名排序即可依次阅读：`000-context.md` 是共同背景；已有的 `NNN-prompt.md` 是用户提供的要求，`NNN-response.md` 是回复，`NNN-z-序号-描述` 是补充材料。并非每轮都有 prompt 文件。文字面试和知识库阶段的衔接见 [002 开发记录](sessions/002-z-01-development.md) 和 [003 开发记录](sessions/003-z-01-development.md)。

历史问答保留了当时的路径：`001-backend-text-mvp.md` 和 `002-backend-text-mvp.md` 对应现在的 [002 原始开发记录](sessions/002-z-02-backend-text-mvp.md)；`002-development.md`、`003-development.md` 对应上面的阶段记录，`003-real-api-evidence.json` 对应 [003 真实调用证据](sessions/003-z-02-real-api-evidence.json)。历史中提到的 `sessions/README.md` 已移除；它可通过 Git 历史查看，不代表当前有第二套手册。

## 限制与后续

本版仅面向本机单用户、单进程，未实现认证、可靠任务队列或多进程故障恢复。题库和知识摘要需要人工审核；报告只校验证据 ID，不能证明结论正确；评分版本不同时不应直接比较成长曲线。真实模型已用合成回答进行少量验证，但不代表所有问题、模型输出和网络环境均可靠。

已用少量公开中文样本检查模型原始情绪标签；样本少且标签体系不同，不能证明准确率，详见 [情绪标签试验](evidence/verification/005-emotion-validation.md)。不同口音、噪声、专业术语、其他设备和完整真人面试仍需人工验收。清晰度、情绪和自信度不作确定性评判。
