# 004 本地语音方案评估

记录实际测量，非综合榜单。测试机 AMD Ryzen 7 8745HS、16 逻辑 CPU、约 35 GiB 内存，模型均使用 CPU、4 线程；运行于临时隔离环境。单个中文真人样本长 6.14 秒，来自 [FunAudioLLM 公开示例](https://github.com/QwenAudio/FunAudioLLM.github.io/blob/master/index.html) 的 `audios/s2st/zh/zh_prompt.wav`；参考文字取自该示例页面。样本和模型未加入 Git，也没有上传用户录音。字符差异不计标点；仅一个样本，无法代表口音、噪声、专业词汇或总体准确率。

| 方案 | 模型加载 | 推理 | 进程峰值 RSS | 当前样本文字 |
| --- | --- | --- | --- | --- |
| SenseVoice Small ONNX INT8，sherpa-onnx 2.0.3 | 1.06 秒 | 0.16 秒 | 341.8 MiB | 与页面参考文字一致（去除标点后 0/31 字错误） |
| Whisper Small INT8，faster-whisper 1.2.1，beam 3 | 0.63 秒 | 1.38 秒 | 608.5 MiB | 漏掉“的话”，去除标点后 2/31 字错误 |

两组时间由本机独立进程测得，模型加载时间、推理时间分开，不含首次网络下载。RSS 是整个测试进程峰值，不是模型文件大小。SenseVoice 模型权重约 239 MB；真实 API 上传测试含模型首次加载和请求处理，两次分别为 0.91 和 1.07 秒，不能与上述纯推理时间直接比较。Whisper 初次使用 PyAV 19 时解码接口不兼容，临时降至 16.1.0 后完成测试；NixOS 两个方案均需可见 `libstdc++`/`zlib` 动态库。

SenseVoice 本次对未标注情绪的样本输出 `NEUTRAL`，但没有真实情绪标签和多样化样本，不能计算准确率；用户选择首版情绪标记不可评估。音量门限只能近似检测非静音，不能验证情绪、自信或清晰度。实际项目没有把模型情绪标签作为事实或报告评分。

实现使用 [SenseVoiceSmall](https://huggingface.co/FunAudioLLM/SenseVoiceSmall)，量化权重来源 [sherpa-onnx 导出](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17)；推理代码 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 使用 Apache-2.0，模型权重另受 [FunASR 模型许可 1.1](https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE) 约束，要求标明来源、作者和模型名称，使用及分发前应审阅完整条款。[Whisper Small 转换模型](https://huggingface.co/Systran/faster-whisper-small) 页面标注 MIT。未完成模型许可证的独立法律审核。

真实音频接口验证：使用该公开样本、临时 SQLite 和模拟面试模型（无 DeepSeek 调用），转写返回 201，确认回答与生成报告分别返回 200，报告包含一条语音观察。自动化测试同时覆盖无效音频、会话绑定、确认和文字回归。用户自己的麦克风、真实回答、实际噪声和完整四题语音面试仍待人工验证。
