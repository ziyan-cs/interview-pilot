---
id: "web-eventloop"
role_id: "web"
title: "事件循环与微任务"
tags: ["JavaScript", "事件循环", "微任务", "宏任务", "Promise"]
source_type: "supplement"
source: "https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide"
---

浏览器执行一个任务后，会在合适的微任务检查点处理微任务队列，微任务可能继续加入微任务；随后浏览器可进行渲染。Promise 回调通常进入微任务队列，应结合执行环境分析。
