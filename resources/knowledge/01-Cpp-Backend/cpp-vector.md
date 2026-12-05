---
id: "cpp-vector"
role_id: "cpp"
title: "序列容器和迭代器失效"
tags: ["vector", "STL", "容器", "迭代器", "扩容"]
source_type: "obsidian_summary"
source: "03-C++ Backend (C++ 后端)/04-STL and Data Structures (STL 与数据结构)/01-Sequence Containers (顺序容器).md"
---

选择序列容器时考虑连续存储、两端操作和迭代器稳定性。vector 扩容重分配会使原有元素的引用、指针和迭代器失效；没有重分配时也应按具体插删操作判断失效范围。
