---
id: "cpp-tcp"
role_id: "cpp"
title: "TCP 字节流与分帧"
tags: ["TCP", "粘包", "拆包", "字节流", "分帧", "网络"]
source_type: "obsidian_summary"
source: "06-Systems and Networking (系统与网络)/02-Network Protocols (网络协议)/04-TCP Stream Framing (TCP 流式分帧).md"
---

TCP 提供有序字节流而不保留应用消息边界。应用需要固定长度、分隔符或长度前缀等分帧，处理部分读取和多帧合并，并对帧长度和缓冲区设置上限。
