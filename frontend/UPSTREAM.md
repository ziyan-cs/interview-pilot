# 上游来源

本目录基于 [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin)，移植自 commit `0b401cae16ef309cf79a1fe1638f46c4778f06fa`（2026-12-03 获取），采用上游 React、Vite、TypeScript、TanStack Router、Tailwind CSS、shadcn/ui、Radix UI、Recharts、Lucide 和 pnpm 技术栈。

上游采用 MIT 许可证，原始版权及许可全文保留在 [LICENSE](LICENSE)。

011 及后续用户修订以固定版本源码为基准：Dashboard 直接沿用原版统计卡片源码及网格；Interview 按原版 Chats 的 Inbox、面板、消息容器和响应式结构绑定真实会话与语音；Knowledge 使用原版 Tasks 的 Data Table、工具栏和分页模式；Growth 同样复用表格组件。Sidebar 复用原版组件、折叠逻辑和菜单容器，移除虚构账户、团队创建及无关功能。业务数据、标题、真实事件及必要控件经适配；字体保留本地中文和代码字体。三个窗口尺寸的 Interview 容器数值已对照，尚未由用户完成视觉验收，不能视为视觉定稿。

完整运行与验收方法见项目根目录 [README](../README.md)。
