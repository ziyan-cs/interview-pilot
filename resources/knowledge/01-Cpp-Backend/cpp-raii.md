---
id: "cpp-raii"
role_id: "cpp"
title: "RAII 与资源所有权"
tags: ["RAII", "资源", "析构", "异常", "智能指针"]
source_type: "obsidian_summary"
source: "03-C++ Backend (C++ 后端)/02-Object and Resource Model (对象与资源模型)/06-RAII and Custom Allocation (RAII 与自定义分配).md"
---

RAII 把资源所有权绑定到对象生命周期。已经构造完成的成员在异常展开时会析构；自身构造失败的对象不会执行自身析构。析构清理不代表操作具有强异常保证，也不保证关闭或提交成功。
