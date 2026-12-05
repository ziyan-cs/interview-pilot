---
id: "cpp-concurrency"
role_id: "cpp"
title: "线程同步与共享状态"
tags: ["线程", "并发", "互斥锁", "mutex", "原子", "数据竞争"]
source_type: "obsidian_summary"
source: "03-C++ Backend (C++ 后端)/05-Concurrency and Performance (并发与性能)/01-Threads Locks and Coordination (线程锁与协作).md"
---

线程本身不保证共享状态正确。先明确读写所有权，再使用互斥锁等同步原语；原子操作可保护特定原子变量，复合不变量仍需整体同步方案，并考虑死锁与锁持有时间。
