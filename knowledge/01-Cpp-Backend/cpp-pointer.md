---
id: "cpp-pointer"
role_id: "cpp"
title: "智能指针和所有权"
tags: ["unique_ptr", "shared_ptr", "weak_ptr", "智能指针", "生命周期"]
source_type: "obsidian_summary"
source: "03-C++ Backend (C++ 后端)/03-Modern C++ (现代 C++)/03-Smart Pointers (智能指针).md"
---

unique_ptr 表示独占所有权，shared_ptr 表示共享所有权，weak_ptr 可观察共享对象而不延长寿命。共享所有权需要考虑循环引用，能使用值类型或唯一所有权时无需默认共享。
