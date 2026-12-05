# 004 语音交互与表达分析交付

## 本轮完成

先在原项目上完成目录调整：后端源码、迁移、题库、评分和依赖配置迁至 `backend/`，岗位知识摘要按 C++ 和 Web 分至 `knowledge/`，测试继续放在根目录 `tests/`。根目录 `.env` 和现有 `interview.db` 未移动或覆盖；更新了路径、启动命令、README 和 AGENTS.md。目录调整独立提交 `da1d594`。仅创建当前实际使用的目录，未创建空前端或重复的会话 README。

在此基础上，用户选择 **SenseVoice Small INT8 本地识别**，音频仅临时处理，情绪暂标为不可评估。实现了：

1. `POST /api/v1/interviews/{iid}/transcriptions` 上传指定当前问题的 WAV，返回转写预览和统计，**不会自动提交回答**。
2. 学生确认或编辑文字后，通过原 `answers` 接口提交 `text`、`question_id`、`request_id` 和 `transcription_id`；后续追问、幂等和报告复用原文字流程。转写记录必须属于当前会话和题目，且不能重复用于新回答。
3. 报告的 `voice_observations` 关联真实回答消息，提供录音时长、基于能量阈值的非静音和内部停顿、削波比例、确认文本的每分钟汉字数与是否编辑。统计基于 30 ms、RMS 0.01 门限及至少 0.5 秒停顿；噪声会影响结果，每分钟汉字数按整段时长计算且不计英文。
4. 清晰度和情绪标为不可评估，不据此推断自信。能量门限不是可靠的人声检测，削波或音量不等于清晰度；声学统计不作为招聘结论。

支持 16 位 PCM WAV、单/双声道、16/22.05/24/44.1/48 kHz、0.5–120 秒且不超过 24 MiB。上传音频仅在请求期间驻留内存或框架临时文件，处理后关闭清理，不保存进数据库，也不上传给 DeepSeek；用户自行录制的原文件由用户管理。转写预览、统计及确认文字保存在本地 SQLite；提交确认文字后，既有面试流程会将文字发送 DeepSeek。未实现前端或浏览器内录音。

模型保存在被忽略的 `.models/sensevoice/`，约 239 MB；可通过根目录 `.env` 的 `ASR_MODEL_DIR` 指定其他路径。新增 SQLAlchemy 实体及 Alembic 迁移 `b4d6e8f0`、语音测试、NixOS 动态库辅助脚本和 `evidence/verification/004-voice-benchmark.md`。`backend/requirements.txt` 与 `backend/uv.lock` 已更新；根目录 README 包含 uv、Python/venv/pip、配置、模型下载、接口及人工验收步骤。语音阶段提交 `7caf230`。

## 模型评估与选择

本机 Ryzen 7 8745HS、16 逻辑 CPU、约 35 GiB 内存；使用 FunAudioLLM 公开的 6.14 秒中文语音及页面参考文本，本地 4 线程、单次评测：

| 模型 | 加载 | 纯推理 | 进程峰值 RSS | 参考文字对比 |
| --- | --- | --- | --- | --- |
| SenseVoice Small ONNX INT8 | 1.06 秒 | 0.16 秒 | 341.8 MiB | 去标点后 0/31 字错误 |
| Whisper Small INT8，beam 3 | 0.63 秒 | 1.38 秒 | 608.5 MiB | 去标点后 2/31 字错误 |

SenseVoice 对该未标注情绪的样本返回中性标签；没有情绪真值，不能计算情绪准确率。以上仅单样本，不能代表噪声、不同口音或专业词汇表现。Whisper 的 PyAV 19 解码接口不兼容，临时固定 PyAV 16.1.0 后完成测量；NixOS 的预编译依赖需要 `libstdc++` 和 `zlib`，提供 `source scripts/nixos-audio-libs.sh`。模型来源和许可证见 [评估记录](../docs/evidence/verification/004-voice-benchmark.md)：sherpa-onnx 为 Apache-2.0，SenseVoice 权重受 FunASR 单独模型许可约束，需注明来源、作者与模型名并审阅完整条款。

## 实际验证

- 目录迁移后，uv 与独立 pip 环境的既有回归各 **11 项通过**；以旧数据库副本启动服务，岗位和历史接口返回 200，原数据未丢失。
- 加入语音后，uv 和 pip 环境的完整回归均 **15 项通过**，覆盖文字流程、语音预览和确认、跨会话绑定、无效 WAV、静音、停顿、模型不可用、报告关联与文字回归。
- 在旧版数据库的临时副本中插入历史会话和消息，再迁移至 `b4d6e8f0`；历史会话返回 200，消息保留，原数据库未修改。
- 公开中文真实音频经过本地上传识别返回 201，确认回答及报告各返回 200，报告含一条语音观察；这项端到端测试的面试模型使用模拟响应，并未调用 DeepSeek。两次音频接口测试的总耗时均含首次加载，分别约 0.91 和 1.07 秒。
- 本轮没有调用付费模型、没有上传用户音频，也没有录制用户麦克风。Windows 命令、真人麦克风、复杂噪声、情绪准确率、完整四题语音面试和真实 DeepSeek 语音转写文本联调尚未验证；需用户人工验收。

## 启动与验收

在项目根目录先执行 `uv sync --project backend`；本机 NixOS 在启动服务及运行语音测试前执行 `source scripts/nixos-audio-libs.sh`。然后运行：

```bash
uv run --project backend uvicorn --app-dir backend app.main:app --host 127.0.0.1 --port 8000
```

打开 `http://127.0.0.1:8000/docs` 创建面试。可用 `pw-record --rate 16000 --channels 1 --format s16 /tmp/interview-answer.wav` 自行录音，按 Ctrl+C 结束；上传到转写接口，检查并确认文字后再提交回答，结束面试后检查报告中的 `voice_observations`。录音命令和真实麦克风交互尚未由本轮执行。完整接口参数、模型下载与隐私说明见根目录 README；提交文字会调用现有 DeepSeek 服务并可能收费。

本轮工作在 `da1d594`（目录迁移）和 `7caf230`（本地语音）后另提交本回复；无自动推送。用户原有的 `005-response.md` 和 `006-response.md` 删除状态未纳入本轮提交。
