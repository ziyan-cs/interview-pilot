# 高负载下的系统保护

来源：[Google SRE — Handling Overload](https://sre.google/sre-book/handling-overload/)。

系统负载可能超过处理能力，需要结合请求成本、资源使用、排队和超时观察瓶颈。限流、负载转移和降级可以保护服务；重试会带来额外负载，应结合故障范围和容量谨慎设计。
