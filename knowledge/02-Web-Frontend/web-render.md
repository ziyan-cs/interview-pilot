---
id: "web-render"
role_id: "web"
title: "浏览器关键渲染路径"
tags: ["浏览器", "HTML", "CSS", "DOM", "渲染", "首屏", "性能"]
source_type: "supplement"
source: "https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path"
---

浏览器解析 HTML 形成 DOM、处理样式形成 CSSOM，再进行渲染树构建、布局和绘制。性能优化应先测量瓶颈，再考虑阻塞资源、资源体积和布局开销。
