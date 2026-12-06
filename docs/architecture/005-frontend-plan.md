# 005 前端页面与交互建议（历史方案）

本文保留 005 阶段的原始设计建议；007 已实现部分前端及 API 对接。浏览器兼容性与完整联调尚未实测，当前状态见 [项目 README](../../README.md) 和 [007 记录](../../agent-sessions/007-response.md)。

| 页面 | 用户操作 | 后端接口 |
| --- | --- | --- |
| 总览与岗位 | 查看岗位、选择目标岗位、开始练习 | `GET /roles`、`POST /interviews` |
| 面试工作台 | 查看题目、文本回答或录音、检查并确认转写、追问、主动结束 | `GET /interviews/{iid}`、`POST .../transcriptions`、`POST .../answers`、`POST .../finish` |
| 评估报告 | 查看评分、回答证据、知识来源、声学观察和局限；失败时重试 | `GET .../report`、`POST .../report/retry` |
| 成长中心 | 查看面试历史，按岗位和评分标准版本展示分数 | `GET /interviews`、`GET /growth` |
| 知识库 | 按岗位和关键词搜索、查看资料来源 | `GET /knowledge/search` |

工作台建议状态：待回答 → 录音中 → 本地转换 → 转写中 → **检查/编辑预览** → 提交中 → 追问或下一题；文字输入可直接进入提交。停止、取消、重新录制和拒绝麦克风权限时释放媒体轨道；离开页面或异常时清理本地临时数据。转写成功不代表回答已提交。用户修改文字后才点击确认，发送 `transcription_id` 与最终 `text`；等待期间禁用重复提交，并保留同一请求快照和 ID。503 或网络中断时先恢复会话，再以同一请求重试；报告失败提供单独的重试按钮。语音原始标签不显示成事实，清晰度与自信度不可评估时明确显示。

浏览器录音方案建议：

1. 在 localhost 或 HTTPS 安全上下文使用 `getUserMedia({audio:true})` 并取得用户授权；权限拒绝时保留文字输入。[MDN：getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
2. `MediaRecorder` 输出格式由浏览器与 MIME 支持情况决定，不能把 WebM/Opus 文件改名为 WAV 后上传；先使用 `MediaRecorder.isTypeSupported()` 检查，录音结束后获得完整 Blob。[MDN：MediaRecorder MIME](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/mimeType)
3. 使用 Web Audio `decodeAudioData` 解码完整 Blob；混合多声道为单声道，以 `OfflineAudioContext` 渲染到 16 kHz，限制时长，再将浮点采样裁剪到 [-1,1] 并转换为**小端有符号 16 位 PCM**，写入正确的 RIFF/WAVE、fmt 和 data 头，封装为 `audio/wav` 上传。解码 API 对完整文件工作，具体 MIME 和采样率支持须在目标浏览器逐一实测。[MDN：decodeAudioData](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData)、[MDN：OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext)
4. 在转换前后检查 0.5–120 秒和 24 MiB 限制；处理录音中断、解码失败、静音和内存开销。播放预览只在本地进行，用户离开或取消时释放资源；不自动上传用户音频到外部服务。

备选方案是以后让后端引入经验证的多格式解码，减少浏览器编码工作，但会增加本地依赖与攻击面；当前后端只接受 PCM WAV。所有路径、错误与重试契约见 [API 对接说明](005-api-reference.md)。以上是 005 阶段建议，实际实现和待验收事项以 007 记录为准。
