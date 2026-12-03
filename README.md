# Interview Pilot

面向 IT 专业学生的中文 AI 面试与学习辅助工具。本地单用户后端已支持 C++ 后端和 Web 前端两个岗位：各 10 道待人工审核的初始题目，文字面试和追问、基于证据的评估报告、面试历史、成长数据及本地知识检索。语音、情感分析和前端界面尚未实现。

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

测试：`uv run --project backend python -m pytest -q`。依赖锁定在 `backend/uv.lock`。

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

## `/docs` 人工验收

打开 http://127.0.0.1:8000/docs。依次调用：

1. `GET /api/v1/roles` 获取岗位，选择 `cpp` 或 `web`。
2. `POST /api/v1/interviews`，输入 `{"role_id":"cpp"}`；记下返回的 `id`、`current_question_id`，阅读 `messages` 中的题目和知识证据。
3. `POST /api/v1/interviews/{iid}/answers`，路径填会话 ID，请求体填写 `{"request_id":"answer-1","question_id":"当前题目 ID","text":"你的回答"}`。查看追问或下一题。每次新回答使用新的 `request_id`；模型错误后使用相同 ID 和完全相同内容重试。
4. 可继续回答，或调用 `POST /api/v1/interviews/{iid}/finish` 提前结束并同步生成报告。四题完成时会话自动结束，仍需调用 finish 生成报告；没有学生回答时不能生成报告。
5. `GET /api/v1/interviews/{iid}/report` 查看报告；失败时可调用 `POST /api/v1/interviews/{iid}/report/retry`。`GET /api/v1/interviews/{iid}` 恢复会话，`GET /api/v1/interviews?role_id=cpp` 查看历史，`GET /api/v1/growth?role_id=cpp` 查看按标准版本标注的成长分数。
6. `GET /api/v1/knowledge/search?role_id=cpp&q=vector%20迭代器` 可查看检索片段、来源及得分。无匹配时返回空列表。

健康检查：`GET /api/v1/health`。错误以 `error.code` 和 `error.message` 返回。面试题来自题库；本地检索辅助候选题选择及追问，消息记录使用的知识片段。报告保留检索证据及对应学习资料列表；资料是候选学习资源，不代表逐项建议已经人工验证。

## 知识库与代码

`knowledge/cpp-backend/knowledge.json` 和 `knowledge/web-frontend/knowledge.json` 保存独立的岗位技术摘要。`obsidian_summary` 项是来自 `obsidian_coding` 笔记的整理摘要，`source` 为相对于笔记根目录的路径；`supplement` 项是来自官方文档的补充摘要和链接。不会读取或修改原始笔记来运行服务。项目只提交相关摘要，不提交笔记原件。中文二元片段与英文词的本地匹配适合当前小语料，不能保证语义召回，检索得分也不是事实正确性或置信度。

`backend/app/main.py` 包含接口和会话流程；`backend/app/knowledge.py` 做检索；`backend/app/llm.py` 封装 DeepSeek；`backend/app/models.py`、`backend/app/database.py` 和 `backend/migrations/` 管理数据；`backend/data/questions.json` 和 `backend/data/rubrics.json` 维护题目及评分标准；`tests/` 使用可控模型响应测试。

`sessions/` 按文件名排序即可依次阅读：`000-context.md` 是共同背景；已有的 `NNN-prompt.md` 是用户提供的要求，`NNN-response.md` 是回复，`NNN-z-序号-描述` 是补充材料。并非每轮都有 prompt 文件。文字面试和知识库阶段的衔接见 [002 开发记录](sessions/002-z-01-development.md) 和 [003 开发记录](sessions/003-z-01-development.md)。

历史问答保留了当时的路径：`001-backend-text-mvp.md` 和 `002-backend-text-mvp.md` 对应现在的 [002 原始开发记录](sessions/002-z-02-backend-text-mvp.md)；`002-development.md`、`003-development.md` 对应上面的阶段记录，`003-real-api-evidence.json` 对应 [003 真实调用证据](sessions/003-z-02-real-api-evidence.json)。历史中提到的 `sessions/README.md` 已移除；它可通过 Git 历史查看，不代表当前有第二套手册。

## 限制与后续

本版仅面向本机单用户、单进程，未实现认证、可靠任务队列或多进程故障恢复。题库和知识摘要需要人工审核；报告只校验证据 ID，不能证明结论正确；评分版本不同时不应直接比较成长曲线。真实模型已用合成回答进行少量验证，但不代表所有问题、模型输出和网络环境均可靠。

语音接入建议先独立验证中文转写准确率、延迟、CPU/内存、许可和隐私边界，再接入转写后的文字面试流程；只有在音频和可验证指标可用时才评估语速或清晰度，情绪和自信度不应作为确定事实。尚未选择或验证具体识别、情感模型，也未实现相关接口。
