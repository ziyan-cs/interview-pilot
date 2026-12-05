# 比赛交付启动说明

需要 Python 3.12 或更高版本（含 venv、pip）；首次安装 Python 依赖需要网络。解压完整目录，在项目根目录运行：

```bash
python start.py
```

Windows 可运行 `py -3.12 start.py`。启动器会创建项目 `.venv`、安装缺失依赖，并启动同源服务；随后访问终端显示的 `http://127.0.0.1:8000/`。端口被占用时可设置 `INTERVIEW_PORT`。按 Ctrl+C 停止。首次打开系统设置，在 Web 界面配置 DeepSeek API Key；真实模型请求可能产生费用。首次启动会自动初始化本机数据库及内置知识索引。不要将本机密钥、数据库、备份或自定义知识副本提交或共享。Windows 不具备 Unix 文件权限保护，请使用受保护的个人账户；未实测 Windows 启动与退出。

语音模型不随包提供；文字面试不依赖语音模型。要使用本地语音，请下载 [SenseVoice Small INT8 模型与 tokens](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17)，放入 `resources/models/sensevoice/`，或在 Web 设置指定模型目录。模型受 [FunASR 模型许可](https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE)约束。Windows 启动及语音设备尚未实测；请以实际平台兼容性为准。

六位人物素材由用户提供，来源与许可未核实；详见 `../assets/`，不能据此宣称可公开分发。`frontend/dist` 是预构建文件，评委不需要 Node.js、pnpm 或 uv。开发者仍可按现有开发脚本运行前后端。
