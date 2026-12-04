# 上游来源

本目录基于 [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin)，移植自 commit `0b401cae16ef309cf79a1fe1638f46c4778f06fa`（2026-12-03 获取），采用上游 React、Vite、TypeScript、TanStack Router、Tailwind CSS、shadcn/ui、Radix UI、Recharts、Lucide 和 pnpm 技术栈。

上游采用 MIT 许可证，原始版权及许可全文保留在 [LICENSE](LICENSE)。

移植保留上游主题令牌、字体、侧栏与主体布局、卡片、表格、对话框、导航、深浅主题和图表组件；将应用名称、导航和五个业务页面替换为中文面试原型，删除认证及用户管理等演示页面，去除开发者工具覆盖层。演示数据集中在 `src/features/pilot/demo-data.ts`，没有连接后端；录音入口仅演示转写确认，未采集音频。

完整运行与验收方法见项目根目录 [README](../README.md)。
