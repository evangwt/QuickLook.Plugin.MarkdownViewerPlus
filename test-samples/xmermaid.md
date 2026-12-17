# xmermaid 1.1 图表示例

本文件演示 xmermaid 1.1.1 支持的图表语言别名。使用 QuickLook 预览时，每个代码块都会由 xmermaid 主引擎渲染。

## 看板（kanban）

```kanban
  Todo[待办]
    task[更新 README]
    release[准备发布]
  Doing[进行中]
    test[验证图表渲染]
  Done[已完成]
    upgrade[升级 xmermaid 1.1.1]
```

## 象限图（quadrantChart）

```mermaid
quadrantChart
    title 文档预览体验评估
    x-axis 低覆盖 --> 高覆盖
    y-axis 低交互 --> 高交互
    quadrant-1 优先采用
    quadrant-2 保持关注
    quadrant-3 暂不处理
    quadrant-4 可做增强
    Markdown 预览: [0.82, 0.78]
    Mermaid 图表: [0.86, 0.74]
    MathJax 公式: [0.74, 0.68]
```

## 架构图（architecture-beta）

```architecture-beta
    group api(cloud)[QuickLook 插件]
    service preview(server)[Markdown 预览] in api
    service diagram(disk)[Mermaid 图表] in api
    service math(database)[MathJax 公式] in api
    preview:L -- R:diagram
    preview:L -- R:math
```

## 数据包图（packet-beta）

```packet-beta
    title Markdown 预览流程
    0-15: "文件读取"
    16-31: "Markdown 解析"
    32-47: "图表与公式渲染"
```

## 桑基图（sankey-beta）

```sankey-beta
打开文档,Markdown 渲染,80
打开文档,Mermaid 图表,35
打开文档,MathJax 公式,20
Markdown 渲染,本地图片,25
```

## XY 图（xychart-beta）

```xychart-beta
    title "预览耗时（毫秒）"
    x-axis [流程图, 时序图, 公式, 代码高亮]
    y-axis "耗时" 0 --> 120
    bar [42, 38, 55, 28]
```

## 用例图（usecase-beta）

```usecase-beta
direction LR
actor Visitor
actor Staff
systemBoundary Entry
 Visit("Check in")
 Confirm("Confirm booking")
end
systemBoundary Service
 Review("Review booking")
end
Visitor --> Visit
Visit ..> : include Confirm
Visitor --> Review
Staff --> Review
```

## 铁路语法图（railroad-ebnf-beta）

```railroad-ebnf-beta
title "Grammar"
accTitle: Example grammar
accDescr: Use a sign or a word
sign = "+" | "-" ;
main ::= sign , " " , "ok" | "<literal>&" ;
```
