---
id: "web-ts"
role_id: "web"
title: "TypeScript 与运行时边界"
tags: ["TypeScript", "类型断言", "运行时", "API", "校验"]
source_type: "supplement"
source: "https://www.typescriptlang.org/docs/handbook/2/everyday-types.html"
---

TypeScript 类型标注与断言在编译后不会提供运行时校验。处理网络响应等不可信输入时，应检查实际值、字段和约束，不能把类型断言当成验证。
