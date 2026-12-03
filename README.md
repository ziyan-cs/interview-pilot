# Interview Pilot

面向 IT 专业学生的中文模拟面试与学习辅助工具。本轮实现本地单用户文字面试：C++ 后端、Web 前端岗位，四类主问题、动态追问、基于回答证据的结构化报告和历史记录。题目均待人工审核。语音、知识检索、成长曲线和前端尚未实现。

## 代码导览

- `app/main.py`：接口、面试流程与报告生成；业务流程由后端控制。
- `app/llm.py`：DeepSeek 请求、错误处理和模型输出校验；`app/prompts/` 保存面试和评估提示词。
- `app/models.py`、`app/database.py`：数据实体和 SQLite 连接；`migrations/` 管理数据库迁移。
- `data/`：岗位、题库与评分权重；`tests/`：不调用真实模型的自动化测试。

一次回答先保存到数据库，再调用模型并依据追问上限决定下一步；模型失败时可使用同一请求 ID 重试。结束面试后，报告根据学生消息生成，由后端按权重计算总分并检查证据 ID。

## 环境与启动

需要 Python 3.12 和 uv。FastAPI、Uvicorn、SQLAlchemy、SQLite、Alembic、Pydantic、HTTPX、pytest 的具体版本见 `uv.lock`。

1. 执行 `uv sync` 安装项目依赖。
2. 手动检查并修正项目根目录 `.env`，格式如下；填写自己的实际密钥及 DeepSeek 支持的模型名，不要提交该文件：

   ```dotenv
   DEEPSEEK_API_KEY=你的密钥
   DEEPSEEK_BASE_URL=https://api.deepseek.com
   DEEPSEEK_MODEL=你的模型名
   ```

   当前原始 `.env` 不是标准赋值格式；之前放在 `.env.example` 的原始内容被保存在忽略的 `.env.secret-backup`，请自行核对其含义，勿把备份或密钥粘贴进会话。`.env.example` 只含空值模板。
3. 执行 `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`。启动时自动执行 Alembic 迁移并导入本地初始题库，数据保存在被忽略的 `interview.db`。
4. 打开 http://127.0.0.1:8000/docs 查看接口文档。健康检查为 `/api/v1/health`。

配置和服务本身不会自动调用 DeepSeek；提交回答或生成报告会调用外部模型，可能收费并会发送相关面试文本。请在获得费用及数据发送授权后操作。当前仓库没有真实 API 集成测试记录。

## `/docs` 人工验收

以下流程会调用真实 DeepSeek，先配置并确认授权；不能在未配置模型时得到真实追问或报告。

1. 调用 `GET /api/v1/roles`，选择 `cpp` 或 `web`。
2. 调用 `POST /api/v1/interviews`，填写 `{"role_id":"cpp"}` 或 `{"role_id":"web"}`。记下返回的会话 `id` 和 `current_question_id`，阅读 `messages` 中的问题。
3. 调用 `POST /api/v1/interviews/{iid}/answers`，在路径填写会话 ID，请求体填写 `{"request_id":"answer-1","question_id":"上一步的 current_question_id","text":"你的回答"}`。查看返回消息中的追问或下一道主问题。每次新回答使用新的 `request_id`；发生模型错误时，用相同 ID 和完全相同内容重试。
4. 重复提交回答，或随时调用 `POST /api/v1/interviews/{iid}/finish` 主动结束并同步生成报告。四道主问题均结束时会话自动完成，调用 finish 生成报告。
5. 通过 `GET /api/v1/interviews/{iid}/report` 查看报告；若生成失败，先查看错误，再调用 `POST /api/v1/interviews/{iid}/report/retry`。无任何回答时无法生成报告。
6. 用 `GET /api/v1/interviews/{iid}` 恢复对话，用 `GET /api/v1/interviews` 查询历史；可用 `role_id` 筛选。

## 测试和限制

运行 `uv run python -m pytest -q`。测试使用临时 SQLite 数据库与模拟模型响应，不调用付费服务。本环境中受限沙箱的本地测试客户端会阻塞，沙箱外运行通过。初始题库只在首次插入时加载，编辑已有题目后需要另行设计同步或迁移，不能假定文件修改会覆盖已有数据。

目前为**单进程、单用户、本机**设计：请勿使用多 worker 或公开到网络；未实现身份认证、数据清理、可靠后台队列或跨进程故障恢复。一次模型请求可能等待网络超时及有限重试。自动完成的会话在调用 finish 前报告处于 pending。模型评分只是学习参考，不能保证正确；代码只验证证据 ID 存在，不能保证引用内容足以支撑结论。所有本地题目待人工审核，个人 Obsidian 笔记本轮未读取内容、复制或上传。
