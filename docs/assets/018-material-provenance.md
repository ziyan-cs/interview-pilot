# 018 面试官头像与场景素材记录

用户放在项目根目录的 `interviewer-avatars-final.zip` 提供六张头像，`six_tech_workplace_panels_exact.zip` 提供六张场景；按文件名、人物造型及角色内容匹配，原样提取 PNG，未重绘或重新编码。现有头像路径不变，历史会话引用相同路径时也会显示新图片。场景按内置角色 ID 匹配，自定义角色不推断场景。

| 角色 | 头像文件 | 场景文件 | 原场景文件 |
| --- | --- | --- | --- |
| 陈远 / alex | alex.png | alex.png | panel_1.png |
| 林清 / claire | claire.png | claire.png | panel_2.png |
| 周衡 / victor | victor.png | victor.png | panel_3.png |
| 许程 / ethan | ethan.png | ethan.png | panel_4.png |
| 苏宁 / grace | grace.png | grace.png | panel_5.png |
| 沈毅 / marcus | marcus.png | marcus.png | panel_6.png |

头像放在 `frontend/public/avatars/interviewers/`，场景放在 `frontend/public/images/interview-scenes/`。压缩包没有来源或许可说明，作者及使用许可未核实；原头像历史素材见 [012 素材记录](012-avatar-provenance.md)。

024 阶段补充：素材提供者表示这些头像与场景由其使用 GPT 生成，并确认可用于比赛提交及分发。原压缩包没有相关元数据，来源和授权依据为用户说明，未独立核验；前文保留当时的核对结果。

| ID | 头像 SHA-256 | 场景 SHA-256 |
| --- | --- | --- |
| alex | `925d200025fe62a6cbc193b9f7c7176e7a76107541e4790840f75d425b3c43f8` | `f17e425f3002063e9e257c1e6f5691459ea69bbe036aacc1fd0fc70f32304014` |
| claire | `da33b867ca25d6515b79af0ec385e1b50c483fdf5a3a52b9008719a2e910bb09` | `19d3e4a7887ba1428a127268179278646f6597653b3c3309bd463d806505f558` |
| victor | `7bbb5e2c6cfd1bae262123896335660089b0f453f88168ab45e8c3fddac4aaa3` | `9c556dac70c9df642476fb960a7b775a53e41a41065e6cb60740994fdab94643` |
| ethan | `9de42d2e64ab5f665fb2b70d8041ca45e152953bd1c69e32032abfae1a5010f6` | `205bcd3361c78c966c3b65370e2f47cc0cde47ba0d40d7813075058839ff8687` |
| grace | `f3972230cd8f822fbded770fb34ce88211e74ecac7b21864032869e46edddcac` | `d75d5294c08a513463243136ad6fb5e612fd4f844fa39c696ab29b351a3f0cd1` |
| marcus | `ab24fc60c36cb925acf1fbf10fac616cb237e5201bb7d2d12b558d5382355bbc` | `5d67803446763ffde755d2ae8c0aefd621e96d0d3107c8b659c5a16c9a08ee3e` |
