# 008 交付与验证记录

## 需求与设计依据

- 项目需求及阶段变更：按时间阅读 [sessions 目录](../sessions/)，从 `000-context.md` 开始；[008 提示词](../sessions/008-prompt.md) 为本轮原始要求。
- 前端早期建议及当前模型边界：[005 前端方案](architecture/005-frontend-plan.md)、[007 AI 交互审查](architecture/007-ai-interaction.md)；历史方案不等同于当前实现。
- API、模型与数据流程：[005 API 对接说明](architecture/005-api-reference.md)、[项目 README](../README.md)。

## 启动方案决定

四个系统入口共用 Python 标准库运行管理器：uv 模式调用已有 uv 环境；标准模式调用根目录 `.venv`，运行时不依赖 uv。启动前检查依赖、配置和端口，Vite 显式固定端口；按进程组清理以避免影响已有服务。端口可用环境变量覆盖，并同步传递给 Vite 开发代理。NixOS 自动补充音频动态库搜索路径。进程日志由相应服务原样输出，启动器自己的日志使用统一级别前缀。

## 008 实测与边界

在本机 NixOS、使用独立端口及 `/tmp` 临时数据库，分别运行 uv 和标准 Python 脚本：后端健康检查、前端首页、前端到后端代理均返回 HTTP 200；同端口重复启动以错误退出；发送 SIGINT 后父进程正常退出，两个端口均不再监听。标准 Python 环境缺失依赖时先报错，安装锁定依赖后再通过。`pnpm build` 通过。未调用 DeepSeek，也未改变现有数据库。

未在 Windows 或 PowerShell 验证进程树及 Ctrl+C；未验证自动弹出浏览器、录音或浏览器视觉效果。默认 8000 与 5173 当时被其他服务占用，未停止这些服务。[006 历史截图](../evidence/verification/006-visual/dashboard-light.png) 是当时的原型演示，不代表当前页面。详细记录见 [008 回复](../sessions/008-response.md)。
