# 比赛交付启动说明

需要 Python 3.12 或更高版本（含 venv、pip）；首次安装 Python 依赖需要网络。解压完整目录，在项目根目录运行：

```bash
python start.py
```

Windows 可运行 `py -3.12 start.py`。启动器会创建项目 `.venv`、安装缺失依赖，并启动同源服务；随后访问终端显示的 `http://127.0.0.1:8000/`。端口被占用时可设置 `INTERVIEW_PORT`。按 Ctrl+C 停止。首次打开系统设置，在 Web 界面配置 DeepSeek API Key；真实模型请求可能产生费用。首次启动会自动初始化本机数据库及内置知识索引。不要将本机密钥、数据库、备份或自定义知识副本提交或共享。Windows 不具备 Unix 文件权限保护，请使用受保护的个人账户；未实测 Windows 启动与退出。

同一 Wi-Fi 或手机热点演示时，可显式允许局域网访问：Linux/macOS 执行 `INTERVIEW_HOST=0.0.0.0 python start.py`；PowerShell 执行 `$env:INTERVIEW_HOST="0.0.0.0"; py -3.12 start.py`。在电脑上用 `ip -4 addr`（Windows 用 `ipconfig`）找到连接该热点的网卡 IPv4 地址，然后在手机浏览器打开 `http://电脑的热点网卡 IPv4:8000/`。如修改了 `INTERVIEW_PORT`，手机端也使用该端口。完成演示后按 Ctrl+C 关闭服务。默认 `INTERVIEW_HOST=127.0.0.1`，仍只接受本机访问。

语音模型不随包提供；文字面试不依赖语音模型。要使用本地语音，请从 [SenseVoice Small INT8 转换模型](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/tree/main)获取 `model.int8.onnx` 和 `tokens.txt`，放入 `resources/models/sensevoice/`，或在 Web 设置指定模型目录。本地曾验证的文件 SHA256 分别为 `c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51`、`f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc`；下载版本不同应核对来源后再使用。原始 [SenseVoiceSmall](https://huggingface.co/FunAudioLLM/SenseVoiceSmall) 指向模型许可，[FunASR 模型许可](https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE)需单独遵守；转换模型页面缺少明确许可元数据，分发许可尚未核实。Windows 启动及语音设备尚未实测。

六位人物素材由用户提供，用户表示使用 GPT 生成并确认比赛提交及分发权；原始素材包未附元数据，详见 `../assets/`。`frontend/dist` 是预构建文件，评委不需要 Node.js、pnpm 或 uv。开发者仍可按现有开发脚本运行前后端。

构建前端后，可在项目根目录执行 `python scripts/package-release.py --team TEAM --problem PROBLEM` 生成白名单压缩包。`TEAM` 与 `PROBLEM` 是占位值，提交前改为真实队伍编号与题号；脚本同时写出 SHA256 校验文件。尚缺的人工提交材料和实际验证限制见 [材料核对](materials.md)与 [024 记录](../../agent-sessions/024-response.md)。
