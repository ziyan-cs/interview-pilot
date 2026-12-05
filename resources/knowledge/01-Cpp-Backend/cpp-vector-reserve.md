---
id: "cpp-vector-reserve"
role_id: "cpp"
title: "vector 预留容量与失效边界"
tags: ["vector", "reserve", "capacity", "迭代器", "扩容"]
source_type: "supplement"
source: "https://en.cppreference.com/w/cpp/container/vector/reserve"
---

`reserve` 用于申请至少指定容量，不改变当前元素数量。请求容量大于现有容量时会发生重新分配，现有元素引用、指针以及迭代器均失效；容量不变时 `reserve` 不使它们失效。后续插入是否使迭代器失效仍须结合是否发生重新分配及具体操作判断。
