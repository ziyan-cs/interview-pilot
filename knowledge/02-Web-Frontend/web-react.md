---
id: "web-react"
role_id: "web"
title: "React 状态和渲染快照"
tags: ["React", "state", "状态", "渲染", "组件"]
source_type: "supplement"
source: "https://react.dev/learn/state-as-a-snapshot"
---

React 的每次渲染使用当次状态快照；设置状态会请求下一次渲染，当前事件处理函数捕获的状态不会立刻变成新值。需要基于前值连续更新时可使用函数式更新。
