# 021 · 发行验收阶段记录

本记录概括实际操作，不补造历史对话。用户要求以 Windows x64 / Python 3.12 为重点进行发行验收；本轮没有扩大产品功能或修改视觉。

## 已完成

- 增加运行依赖清单 `backend/requirements-runtime.txt`，直接依赖固定版本，间接依赖由既有 uv 导出约束；测试及开发依赖仍保留在原清单。启动器检查已安装版本和 `pip check`，依赖满足时不重复安装。
- 启动器对 Windows 子进程显式设置 UTF-8，控制台输出采用严格 UTF-8；配置文件明确使用 UTF-8。保存设置仅在支持时调用 `fchmod`，Windows 仍依赖账户文件权限，未声称具备 Unix 权限保护。Linux 端口预检支持服务退出后的正常重启，并显示绑定错误原因。
- 在 Linux x86_64、Python 3.12 的 `/tmp` 独立中文及空格目录解压临时预验收包，使用新虚拟环境、禁用 pip 缓存安装运行依赖，首次初始化数据库；首页、`/interview`、`/docs`、OpenAPI、健康检查、岗位和面试官接口返回 200。退出后复制修正的启动器再次启动同一端口，没有重复安装依赖，再次正常退出。此临时包不是正式交付包。
- 在 NixOS 配置音频动态库后，设置、静态资源、目录和语音相关测试 16 项通过。未配置动态库的首次测试为 11 通过、5 失败；重跑时加载 `scripts/nixos-audio-libs.sh` 后通过。
- 本机 SenseVoice Small INT8 权重 SHA256 `c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51`，tokens SHA256 `f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc`；实际加载推理器并解码一秒静音，模型输出“没。”，此合成静音测试不能证明语音准确性或麦克风功能。应用本身对静音输入有音量检查。
- 模型来源为 [SenseVoiceSmall](https://huggingface.co/FunAudioLLM/SenseVoiceSmall) 及 [sherpa-onnx 转换版本](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17)；[FunASR 模型协议 1.1](https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE)允许依照条款分享并要求注明来源、作者及模型名称。转换仓库的模型卡缺少许可元数据，本轮未完成转换产物分发许可核验；预验收包不含权重及 tokens，不声称语音开箱即用。

## 尚未完成

- 当前环境没有可用的真实 Windows；Windows 启动、中文路径、麦克风、设置、目录副本导入及进程退出均未实测。Windows 安装包不能据 Linux 成功结果宣称通过。
- 完整两岗位面试、真实模型请求、报告、成长分析、真实语音、手动新增题目及文件夹导入未在本轮独立包逐项验收。本轮未发起付费模型请求。此前测试不等于本轮正式包完整验收。
- 角色图片来源及分发权待素材提供者确认；队伍编号和题号待确认。PPT、演示视频及可核验的 Web 原始对话未在工作区发现。未生成或声称完成竞赛正式发行包；临时预验收包不应对外分发。
- 工作区已有的 `20-prompt.md` 删除与 `020-prompt.md` 新文件属于本轮开始前的用户修改，予以保留，不擅自恢复或纳入提交。
