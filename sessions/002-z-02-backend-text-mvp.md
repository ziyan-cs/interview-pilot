# Phase 01 开发记录

目标：完成两个岗位的可持久化文字面试闭环。采用 Python 3.12、uv、FastAPI、Uvicorn、SQLAlchemy、SQLite、Alembic、Pydantic、HTTPX 和 pytest；单体、本机单用户单进程。

实际文件：`app/` 保存接口、数据模型、模型网关、配置及两个提示词；`data/` 保存岗位、各 8 道题和评分权重，全部题目待人工审核；`migrations/` 和 `alembic.ini` 保存初始迁移；`tests/` 为自动化测试；`pyproject.toml`、`uv.lock`、`.env.example`、`.gitignore`、`README.md` 为依赖和运行说明。保留已有会话文档。uv 初始化生成了简单的根目录 `main.py`，实际入口为 `app.main:app`。

数据库实体为 roles、questions、interviews、messages、reports；外键连接岗位、题目、会话和消息。会话保存当前主问题、追问次数和正在处理的请求；消息记录客户端请求 ID 与已完成响应，保证重试不重复；报告保存状态、评分版本和结构化内容。SQLite `BEGIN IMMEDIATE` 串行化写入阶段，模型调用在提交事务后进行，不占用长事务；重启时把未完成生成恢复为可重试状态，仅适用于单进程。无回答不能生成报告。

实现 `/api/v1/health`、`/roles`、`/interviews` 创建和查询、`/interviews/{iid}` 查询、`/answers`、`/finish`、`/report` 和 `/report/retry`。后端选择四类题，限制每题最多两次追问；评分权重版本位于 `data/rubrics.json`，总分由后端计算，证据 ID 必须属于本场学生消息，未回答题目标记未评估。参考答案不在面试中展示。

测试：在沙箱外执行 `uv run python -m pytest -x -q`，结果 **8 passed**。测试使用模拟模型，覆盖两岗位、参数和资源错误、创建和恢复、追问与上限、四题完成、历史、提前结束和报告、重复请求、结束后拒绝回答、模拟超时、非法 JSON、超范围分数、无效证据、失败重试及并发提交。独立启动 Uvicorn 并用 HTTP 验证 `/api/v1/health` 和 `/docs` 均为 200。沙箱内 TestClient 启动阻塞，沙箱外正常；排查期间增加了 Starlette 测试客户端所需 `httpx2` 开发依赖。测试不证明真实模型输出质量。

安全和阻塞：`.env` 和 `.env.secret-backup` 未被 Git 跟踪且已忽略；`.env.example` 已换为无密钥模板，原内容保存在本地忽略备份。原 `.env` 非标准配置，不猜测或覆盖。尚未取得单独的真实付费调用授权，真实 DeepSeek 调用次数为 0，Token 用量不可得。未验证真实连接、账号、额度、实际延迟和模型质量。模型失败不伪造结果。个人 Obsidian 仅检查目录，本轮未读取笔记内容或构建检索。

后续：用户自行修正配置并授权后，少量真实调用验证追问、报告及费用；人工审核题库和评分；按项目范围再建设知识检索与语音。报告证据仅校验 ID 存在，不证明评分合理。现有题库种子只首次插入，内容更新机制待完善。完整人工验收见 README。
