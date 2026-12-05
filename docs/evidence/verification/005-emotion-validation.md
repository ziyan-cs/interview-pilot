# 005 SenseVoice 情绪标签试验

在本机以 `SenseVoiceSmall INT8`、4 线程对公开 [Chinese Speech Emotion Datasets](https://github.com/AkishinoShiame/Chinese-Speech-Emotion-Datasets) 中各取一段录音运行实际模型；源仓库说明样本为繁体中文、含来自不同来源的语音，并要求引用 Lee 等人 2017 年论文。源仓库标注 Apache-2.0，但含视频剪辑的个别素材权利未单独核验；样本仅临时下载到 `/tmp`，未纳入项目或上传。数据集标签是 Natural/Negative/Positive，而模型是离散情绪标签，两者没有一一对应关系，因此不能由以下样本算准确率。

| 样本（目录标签） | 时长 | 原始模型情绪标签 | 本次接口结果 |
| --- | --- | --- | --- |
| `Natural/Nat_Female-1.wav` | 2.49 秒 | `<|NEUTRAL|>` | 输出原始标签，结论不可评估 |
| `Negative/Neg-Male-1.wav` | 1.32 秒 | `<|NEUTRAL|>` | 输出原始标签，结论不可评估 |
| `Positive/Pos_female-10.wav` | 1.72 秒 | `<|HAPPY|>` | 输出原始标签，结论不可评估 |
| `Positive/Pos_female-1.wav` | 0.40 秒 | 无 | 低于 0.5 秒输入下限，未运行模型 |

结果显示模型标签会变化，也存在负向样本输出中性标签的情况；样本极少、非随机、未校准，且类别定义不相同，不能作为总体性能证据。用户的真实情绪、是否自信以及面试表现不能由原始标签确定。旧记录未保存标签，不补造；新记录保留 `raw_label` 与模型名称，状态仍为不可评估。后续若需要更可靠的情绪反馈，须取得许可明确、具有适配标签的多样化样本，测量混淆情况与置信度、处理语言和录音场景差异，并另行讨论使用边界。
