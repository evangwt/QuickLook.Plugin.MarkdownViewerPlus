# 发布流程

[TOC]

## 构建与验证

```mermaid
flowchart LR
    A[提交代码] --> B[构建]
    B --> C{测试通过？}
    C -->|是| D[发布]
    C -->|否| E[修复]
    E --> B
```

- [x] 构建安装包
- [ ] 重启 QuickLook

## 接口

~~~Mermaid
sequenceDiagram
    participant A as 客户端
    participant B as 服务端
    A->>B: 获取版本
    B-->>A: 返回结果
~~~

| 项目 | 结果 |
| --- | ---: |
| 用例 | 12 |
| 通过 | 11 |

通过率为 $p = \frac{11}{12}$。

```js
const passed = tests.filter(test => test.ok);
```
