# 后端 API 对接说明

服务默认本机 `http://127.0.0.1:8000`，所有业务接口以 `/api/v1` 为前缀。启动方法见根目录 README；交互式文档为 `/docs`，OpenAPI JSON 为 `/openapi.json`。服务面向本机单用户，尚无认证，也未配置跨域；前端开发时需要同源代理或另行设计受限 CORS。本文描述当前实现，不代表前端已完成。

| 分类 | 方法与路径 | 说明 |
| --- | --- | --- |
| 健康检查 | `GET /health` | 返回 `{"status":"ok"}`；不检查模型或外部 API。 |
| 岗位 | `GET /roles` | 返回岗位 ID、名称、介绍、技术方向和标准。 |
| 面试 | `POST /interviews` | `{"role_id":"cpp"}` 创建会话，201 返回 `id`、`current_question_id`、消息和状态。`web` 为另一岗位。 |
| 面试 | `GET /interviews/{iid}` | 恢复会话、当前题目和消息；仅已成功回答的学生消息附知识证据，助理题目和追问不返回引用。 |
| 面试 | `POST /interviews/{iid}/answers` | 提交回答并同步等待模型；文字示例 `{"request_id":"answer-1","question_id":"cpp-01","text":"我的回答"}`。`question_id` 使用会话实际返回值。 |
| 面试 | `POST /interviews/{iid}/finish` | 完成面试并同步生成报告；没有回答会报错。四题全部完成后也需调用以生成待处理报告。 |
| 面试 | `GET /interviews?role_id=cpp&limit=50&offset=0` | 查询历史；岗位可省略，limit 1–100，offset 非负。 |
| 语音 | `POST /interviews/{iid}/transcriptions` | `multipart/form-data`：`question_id` 为当前题目 ID，`audio` 为 WAV 文件；201 返回转写 ID、文本、声学统计和 `requires_confirmation`。不会自动提交回答。 |
| 报告 | `GET /interviews/{iid}/report` | 返回状态 `pending`、`generating`、`ready`、`failed`；ready 含报告和引用证据。 |
| 报告 | `POST /interviews/{iid}/report/retry` | 仅重试 `failed` 报告，调用会同步等待模型。 |
| 知识库 | `GET /knowledge/items?role_id=cpp` | 返回该岗位全部内置知识条目及来源，供只读浏览。 |
| 知识库 | `GET /knowledge/search?role_id=cpp&q=vector` | 返回岗位匹配的资料、来源和词项匹配分；无匹配返回空列表。 |
| 成长 | `GET /growth?role_id=cpp` | 返回带标准版本、时间和评分维度的已完成报告数据。 |

语音确认示例：

```json
{"request_id":"voice-1","question_id":"cpp-01","text":"用户确认或修正后的文字","transcription_id":"转写接口返回的 id"}
```

语音原始上传为 16 位 PCM WAV、单/双声道、16/22.05/24/44.1/48 kHz、0.5–120 秒、最大 24 MiB。音频由后端临时处理后丢弃；转写预览、统计和确认文字存于本地数据库。用户录制的本地源文件由用户管理。确认文字和会话上下文会送给 DeepSeek；不要将音频上传至外部服务。用户未确认前不得自动提交。

`metrics.emotion.raw_label` 是 SenseVoice 原样标签，例如 `<|NEUTRAL|>`；`status=unavailable` 表示尚不能把它当作用户真实情绪结论。无可用标签时为 null；旧记录可能没有该字段。`metrics` 还包含阈值统计，以及 `clarity`、`confidence` 的不可评估状态；报告中位于 `voice_observations`，以 `message_id` 关联回答。文本评分、声学统计和模型标签是不同信息，不能把标签转为自信度或录用结论。

常见错误格式为 `{"error":{"code":"...","message":"..."}}`，输入验证还可能含 `details`。404 为资源不存在；409 为会话已结束、题目/转写不匹配、请求冲突或生成中；413 为音频超限；422 为参数、格式或时长不合法；503 为上游模型或本地语音依赖不可用。不同原因以 `error.code` 为准。上传时先检查长度和文件格式；转写网络失败后可重新上传，但可能产生另一份本地预览。

**回答重试约定**：同一次回答使用固定 `request_id`、`question_id`、`text` 和 `transcription_id`。模型 503 或请求超时后，用完全相同请求重试；不要生成新 ID，否则可能重复保存回答。已完成的同一请求返回此前快照；使用同一 ID 改内容返回 409。中断后先读取会话再决定重试。报告生成失败后先查询报告，`failed` 时调用 retry；`generating` 不应并发重试。结束、回答和报告是同步请求，应提供等待状态并允许恢复。

## 真人录音与真实模型人工联调

以下步骤由用户自己执行；请先确认愿意产生 DeepSeek 费用并发送确认后的回答文本及相关上下文。不要上传密钥、个人敏感材料或不愿发送的回答。语音文件只由后端本地识别。

1. 按 README 安装依赖与模型；在本机 NixOS 终端先运行 `source scripts/nixos-audio-libs.sh`，再用 README 中的 uv 或 Python 命令启动服务并打开 `/docs`。
2. 调用 `GET /api/v1/roles`，再使用 `POST /api/v1/interviews` 选择 `cpp` 或 `web`；记录实际返回的会话 `id` 和 `current_question_id`。
3. 在本机另一个终端录音：`pw-record --rate 16000 --channels 1 --format s16 /tmp/interview-answer.wav`；读出一段技术回答后按 Ctrl+C 停止。确认所选麦克风和权限正确；这条真人录音命令尚未在本轮实际验证。
4. 在 `/docs` 的 `POST /api/v1/interviews/{iid}/transcriptions` 填入会话和当前题目 ID，选择 WAV，执行后检查 `text` 与 `metrics.emotion.raw_label`；原始标签非真实情绪结论。先编辑或确认文本。
5. 调用 `POST /api/v1/interviews/{iid}/answers`，填写唯一 `request_id`、当前 `question_id`、确认后的 `text` 和返回的 `transcription_id`。实际请求会调用 DeepSeek；若失败或超时，先读取会话并按上方幂等规则重试。
6. 可继续回答，或调用 `POST .../finish` 并查询 `GET .../report`；核对每条 `voice_observations.message_id` 对应自己的回答，查看清晰度、情绪和自信度的不可评估状态。`GET /interviews?role_id=...` 与 `GET /growth?role_id=...` 可核对记录。
7. 通过操作系统或文件管理器处理自己录制的本地 WAV；服务器不会替你删除该源文件。检查麦克风权限、上传失败和报告重试的行为，记录实际观察，不要把一次测试当作模型准确率结论。


009 起支持可选联网检索、上下文字节预算及避免提前泄露知识引用，详情见 [009 上下文与检索](009-context-and-search.md)。

## 011 知识工作台

本机单用户接口，默认允许读取项目 `resources/knowledge/` 下的 Markdown。可通过系统设置确认授权或撤销本地目录，也可在根目录 `.env` 设置 `KNOWLEDGE_ALLOWED_ROOT`；项目知识目录始终可用。`POST /workspace/config` 在项目目录或允许目录内选择当前根目录，不能越界；原目录只读。

| 方法与路径 | 用途 |
| --- | --- |
| `GET /workspace/config` | 当前目录及额外允许范围 |
| `POST /workspace/config` | `{"path":"绝对目录"}`，选择工作目录 |
| `POST /workspace/index` | 启动异步增量索引，索引期间不可切换目录 |
| `GET /workspace/index/status` | 实际扫描、更新、失败数量及错误 |
| `GET /workspace/files` | 已索引文件的相对路径、标题、哈希、大小及当前索引状态 |
| `GET /workspace/file?path=...` | 在范围内只读 Markdown 原文 |
| `GET /workspace/search?q=...` | 文件名与内容关键词，返回相对路径、匹配段落和行号 |
| `GET /workspace/review` | 待审核片段、缓存结果和失败记录 |
| `POST /workspace/review` | `{"path":"相对文件.md","line":3,"excerpt":"原文片段"}`，只保存核对过的片段 |
| `POST /workspace/digest` | `{"id":1,"digest":"原文件哈希","confirm":true}`；仅发送所选片段和相对路径给 DeepSeek，可能产生费用 |

索引按文件哈希增量更新，保存相对路径、标题、哈希和双字符检索项；不复制整个文件目录。待审核片段和模型结果保存在 Git 忽略的 `runtime/knowledge-index/`（旧安装兼容 `.knowledge-index/`），其中可能有个人内容。模型调用前客户端必须展示具体文件、片段及费用风险并取得用户确认；服务端检查确认标记及文件哈希，同一片段结果缓存。失败记录保留，模型不可用时仍可浏览和本地搜索。工作台使用 `O_NOFOLLOW` 与目录文件描述符限制路径、跳过越界符号链接，当前实现要求支持该机制的系统；Windows 功能未实测且不支持时拒绝访问。

`GET /interviews` 追加真实首题文本、完整面试标记及已有总分；`GET /growth` 每条增加完整面试标记。完整面试指四道主问题均推进完成；提前结束的报告可以查看，但不参与可比增长统计。Dashboard 累计范围为所选岗位全部会话，完成率为完整会话除以全部会话；最新评分和变化仅比较该岗位最新评分版本的完整报告。图表按 UTC 日期分组，每天取最后一份，空日期不填零。

## 012 面试官资料

- `GET /api/v1/interviewers` 按内置顺序返回六个虚拟角色及用户新增角色；`POST /api/v1/interviewers` 创建，`PUT /api/v1/interviewers/{id}` 更新姓名、职业身份、目标岗位、头像、模拟公司、背景、专项、风格与难度。头像只允许本地 `/avatars/interviewers/*.png` 路径；自定义界面可选择已提供的六张图。目标岗位仅支持 `cpp` 与 `web`，不代表其他岗位已具备题库。
- `DELETE /api/v1/interviewers/{id}` 删除角色并持久化删除标记；不删除已有面试、报告及角色快照，预置角色不会在启动时自动恢复。已删除角色不再显示于联系人列表。
- `POST /api/v1/interviews` 可传 `interviewer_id`；后端校验目标岗位匹配并保存角色快照。旧客户端不传时仍可创建旧式无角色面试；旧记录保留为空，不推测角色。`GET /interviews?interviewer_id=...` 查询该角色历史，`GET /interviews/{id}` 返回当时的角色快照。角色编辑不会改变历史快照。
- 角色快照作为不可信用户数据注入面试官和报告请求，不覆盖系统指令、评分标准与服务端状态。模型调用仍由后端发起，可能产生费用。成长数据提供 `comparison_key`；界面只比较同岗位、同评分版本、角色背景/专项/风格/难度及模拟公司一致的完整面试，旧无角色资料因无法证明可比而不纳入趋势比较。

014：面试历史增加 `interviewer_avatar`，来自创建会话时的角色快照，旧无快照会话返回 null。成长点增加已有报告的 `knowledge_gaps`，仅供客户端在同岗位、角色配置和评分版本的完整报告间做原文重复统计。内置岗位资料检索会进入回答与报告模型请求，报告 `knowledge_evidence` 保留引用；工作台 Markdown 索引不自动进入面试请求，也尚未提供面试官自定义来源绑定。

015 首批接口：`GET/PUT /api/v1/settings` 获取非敏感状态或保存模型设置；读取和参数错误不回显密钥，`POST /settings/test` 主动调用模型并可能收费。`POST /settings/backup` 在线备份，`GET /settings/backup/{name}` 下载；仅允许本机来源。`GET/POST/DELETE /workspace/authorizations` 查询、确认授权或撤销本机目录，撤销后当前目录不再允许时回退项目目录。`GET/POST /questions`、`PUT /questions/{id}` 管理岗位题库及启停，管理接口仅本机访问。新建面试冻结题目；旧会话的题目冻结于迁移时，不代表更早版本。

## 017 知识来源与业务配置

以下路径均以 `/api/v1` 为前缀，详细参数及错误参见运行时 `/docs`。本机来源限制与用户确认不能替代部署认证。

- `POST /workspace/import` 以 multipart 上传 UTF-8 Markdown 并确认复制；`GET/POST /workspace/sources` 管理来源，`PUT /workspace/sources/{id}` 修改目录与关联，`POST /workspace/sources/{id}/state` 暂停或启用，`DELETE /workspace/sources/{id}` 移除配置。切换到新目录后需要重新索引。`POST /workspace/retrieve` 返回真实片段、匹配词与原文位置。
- `POST /questions/import/preview` 检查 Markdown 与冲突，`POST /questions/import` 需要确认且拒绝冲突，`GET /questions/{id}/markdown` 导出。
- `POST /interviews/{iid}/knowledge-preview` 根据回答检索并返回待确认原文和短期确认凭据；`POST /interviews/{iid}/answers` 在明确确认后携带该凭据，服务端重新检查请求和来源。仅用户勾选的全部片段才可发送；失败重试应重新预览和确认。
- `DELETE /settings/api-key` 清除密钥；`POST /settings/voice-test` 临时转写 WAV；`POST /settings/data/export` 导出选中面试记录，`POST /settings/data/clear` 明确确认后先备份再清理。配置读取只返回掩码与状态。

更多操作及限制见 [知识库使用说明](017-knowledge-and-operations.md)。


## 018 面试对话阶段

新建面试的 `stage` 为 `opening`，随后经历 `exploration`、`discussion`、`closing`、`evaluation`；历史会话的 `stage` 为 null，沿用旧行为。消息的 `phase` 与 `question_id` 分别记录阶段和关联考察目标；开场与候选人提问沿用关联 ID 以兼容既有协议，但不计完成题数或报告评分证据。`current_question_id` 在 closing 指向最后一个考察目标，以继续复用回答、语音确认与幂等请求；不能将其当作候选人提问属于该题的评分证据。

`POST /interviews/{iid}/answers` 根据当前状态、计划和预算推进；模型输出交流动作与问题，后端对阶段、预算、固定目标顺序及提前结束进行约束。预算用尽或明确表示不会时，如果模型未给出下一目标的转场，回退到该目标的题库问题。专项目标由后端筛选，但生成问题的语义是否严格落在范围内不能由动作字段证明。开场或收束阶段不检索自定义知识。至少回答一个考察问题后才能主动 `finish`；自然收束后进入已完成状态，Web 会调用 `finish` 生成报告，失败可通过既有重试接口处理。

## Mentor 与训练任务

- `GET/PUT /api/v1/mentor/goal` 读取或保存当前目标岗位和学习方向。
- `POST /api/v1/mentor/conversations` 选择岗位与导师创建对话；`GET /api/v1/mentor/conversations?interviewer_id=...` 列出该导师历史；`GET/DELETE /api/v1/mentor/conversations/{id}` 读取或删除指定对话。
- `POST /api/v1/mentor/conversations/{id}/turn` 提交普通对话，使用本对话最近消息、当前岗位目标和少量匹配证据；失败时学生输入仍保存在历史中。普通对话不自动创建训练任务。
- `GET /api/v1/coach/tasks?role_id=...&interview_id=...` 可限定报告来源；`GET /api/v1/coach/tasks/{id}?mentor_id=...` 限定该导师的专项对话，返回可阅读的内置资料。`DELETE /api/v1/coach/tasks/{id}/gap/{message_id}` 移除错误的来源关联，不删除原面试。
- 删除来源面试时清除其来源证据；如果任务含独立训练、复测或导师对话，保留任务及独立记录。一次复测通过仅是本次模型判断，不是长期掌握证明。旧版专项对话缺少导师归属，不自动发送到任何导师的上下文。
