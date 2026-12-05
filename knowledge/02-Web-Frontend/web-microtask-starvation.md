---
id: "web-microtask-starvation"
role_id: "web"
title: "浏览器微任务与渲染机会"
tags: ["JavaScript", "微任务", "事件循环", "Promise", "渲染"]
source_type: "supplement"
source: "https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide"
---

微任务检查点会持续处理队列中已有及执行期间新加入的微任务，直到队列为空；之后浏览器才有机会推进后续事件循环工作和渲染。递归排入微任务可能长期占用线程，延迟后续任务及页面更新。分析具体顺序时还需考虑任务来源和运行环境。
