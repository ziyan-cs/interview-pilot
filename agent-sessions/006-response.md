# 006 前端模板移植与视觉原型

## 交付内容

- 获取 [Shadcn Admin](https://github.com/satnaing/shadcn-admin) 完整源码，上游 commit 为 `0b401cae16ef309cf79a1fe1638f46c4778f06fa`。上游为 MIT 许可，原始版权声明及许可证保留在 `frontend/LICENSE`；来源与改动见 `frontend/UPSTREAM.md`。
- 原版在隔离目录实际启动，保留 Dashboard 和 Chats 的浏览器截图；随后在 `frontend/` 建立 Interview Pilot 中文视觉原型，包含总览、模拟面试、评估报告、成长中心、知识库五页。保留原版技术栈、主题令牌、字体、布局组件、图表及深浅主题；移除登录、用户管理等演示入口及开发工具覆盖层。
- 演示数据集中在 `frontend/src/features/pilot/demo-data.ts`，页面明确标注演示；录音入口仅模拟转写确认，不采集音频、不连接后端、不调用付费模型。报告中的情绪、清晰度和自信度均标为不可评估。
- 根目录 README 已增加依赖、启动、检查及截图说明，原有后端 uv 与标准 Python 运行方式保留；AGENTS.md 已增加按需读取、限定范围、避免重复测试和由用户人工视觉验收的额度节约原则，以及后续优先复用原版页面源码的约定。

**复用边界**：本轮五个业务页面主要是按上游布局组合原版组件重新实现，并非在完整原版 Dashboard、Chats 等页面源码上直接修改；与最初“最大限度继承原版页面源码”的要求仍有差距。按用户要求本轮不再扩大修改范围，是否接受现有视觉及后续如何提高页面源码复用，留待人工验收决定。浏览器录音到 PCM WAV 的转换仅有既有方案文档，本轮未实现或实测。

## 实际检查

- 最终 `corepack pnpm build` 通过；命令包含 `tsc -b` 类型检查和 Vite 生产构建。
- 本机 Chrome 对五页浅色、深色和手机尺寸进行了实际检查并保存截图；覆盖岗位选择、演示转写确认、发送、进度、结束、筛选、知识搜索、主题切换及移动导航，未观察到页面异常或水平溢出。
- 上游保留的 7 个测试文件共 **59 项通过**，使用本机 Chrome；`lint` 和 `format:check` 通过。这些检查发生在最后一次演示数据调整之前，之后对修改文件运行了 Prettier，并完成最终构建；按用户要求未重复全部测试。
- `knip` 未通过，报告移除示例页面后保留的上游通用文件和依赖未使用；未为消除提示扩大清理范围。本轮未重复运行后端测试，也未修改后端业务。

截图目录为 `evidence/verification/006-visual/`，例如 [原版 Dashboard](../docs/evidence/verification/006-visual/original-dashboard.png)、[原版 Chats](../docs/evidence/verification/006-visual/original-chats.png)、[移植总览浅色](../docs/evidence/verification/006-visual/dashboard-light.png)、[移植报告深色](../docs/evidence/verification/006-visual/report-dark.png) 和 [手机面试页](../docs/evidence/verification/006-visual/interview-mobile.png)。这些是实际浏览器截图，视觉质量仍由用户验收。

## 启动与未完成事项

在 `frontend/` 运行：

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm dev --host 127.0.0.1
```

打开命令输出的本地地址。本机使用 Node.js 24、pnpm 12.23.0；其他系统、真实浏览器录音、PCM WAV 转换、后端联调及真实面试流程未验证。前端视觉验收通过后再进入真实 API 接入。当前提交可通过 `git log` 查询，不自动推送。
