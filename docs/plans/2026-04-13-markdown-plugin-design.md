# QuickLook Markdown Plugin - 高性能优化设计方案（历史设计稿）

> **文档状态：历史设计稿（2026-04-13），已归档。** 本文记录当时的性能分析与规划方案；其中的 `WebViewManager`、多套 HTML 模板、`RenderStrategy` 等结构未按原计划实现，不应作为当前实现说明。
>
> 当前版本为 **v1.4.0（xmermaid 1.1.1）**。功能、安装、构建和测试信息请以 [README](../../README.md) 和 [GitHub Pages 在线文档](https://evangwt.github.io/QuickLook.Plugin.MarkdownViewerPlus/) 为准。

**与当前实现的对应（2026-12-17）：**

- 入口：`Plugin.cs` → `UI/MarkdownPanel.xaml.cs`（单个 WebView2 面板，虚拟源 `https://markdown.quicklook.invalid`）。
- 资源：`Core/ResourceLoader.cs` 读取嵌入资源与文档目录图片；`Resources/js/preview.js` 按需加载 markdown-it、DOMPurify、highlight.js、MathJax 4.0.6 与 xmermaid 1.1.1 / Mermaid.js 双引擎。
- 文件读取：`Memory/SafeBuffer.cs` 限制 500,000 字节并检测编码。
- 当前版本：v1.4.0（程序集 1.4.0.0）；xmermaid 1.1.1 覆盖 32 类原生图表（含 `usecase`、`railroad`）。

## 概述

**目标**：解决QuickLook MarkdownViewer插件的性能问题，包括首次加载延迟、切换卡顿、大文件卡顿、复杂内容渲染慢等四个核心痛点。

**技术选型结论**：
- Rust方案：不推荐。性能瓶颈在UI渲染层（WebView2），Rust无法触及，预期收益约1%。
- .NET方案：推荐。通过WebView2预热、面板复用、按需加载、内存控制等优化，预期性能提升70-90%。

---

## 问题分析

### 现有架构性能瓶颈

| 阶段 | 耗时 | 占比 | 可优化性 |
|------|------|------|----------|
| WebView2初始化 | 200-500ms | 60% | 可优化（预热） |
| Markdown解析 | 1-5ms | 5% | 已足够快 |
| WebView2渲染 | 50-100ms | 35% | 可优化（模板精简） |

### 用户痛点映射

| 痛点 | 根因 | 解决方案 |
|------|------|----------|
| A. 首次预览延迟 | WebView2初始化开销 | 预热池 |
| B. 切换文件卡顿 | 每次新建MarkdownPanel | 面板复用 |
| C. 大文件卡顿 | 整个HTML一次性渲染 | 分块渲染+文件大小限制 |
| D. 复杂内容慢 | 所有JS库全量加载 | 按需加载 |

---

## 项目架构

```
QuickLook.Plugin.MarkdownViewer/
│
├── Plugin.cs                      # 入口：IViewer实现
├── Core/
│   ├── WebViewManager.cs          # WebView2生命周期管理（单例）
│   ├── MarkdownRenderer.cs        # 渲染引擎核心
│   ├── RenderStrategy.cs          # 智能渲染策略
│   └── ResourceLoader.cs          # 按需加载JS/CSS
│
├── UI/
│   ├── MarkdownPanel.xaml         # WPF面板
│   └── MarkdownPanel.xaml.cs      # 面板逻辑
│
├── Memory/
│   ├── MemoryMonitor.cs           # 内存监控
│   └── SafeBuffer.cs              # 安全缓冲区管理
│
└── Resources/
    ├── templates/
    │   ├── minimal.html           # 极简模板（<10KB文件）
    │   ├── base.html              # 最小化HTML模板（默认）
    │   ├── standard.html          # 标准模板（带代码高亮）
    │   └── full.html              # 完整功能模板（扩展功能）
    ├── js/
    │   ├── markdown-it.min.js     # 核心解析（始终加载）
    │   ├── highlight.min.js       # 代码高亮（默认加载）
    │   ├── mermaid.min.js         # 按需加载
    │   └── mathjax/               # 按需加载
    └── css/
        ├── github-markdown.min.css
        └── highlight-github.min.css
```

---

## 核心组件设计

### 1. WebViewManager - 单例管理器

**职责**：
- 管理单个WebView2实例的生命周期
- 提供快速获取机制（预热但不完全初始化）
- 确保资源正确释放，防止内存泄漏

**关键方法**：

| 方法 | 时机 | 作用 |
|------|------|------|
| `PreWarmAsync()` | Plugin.Init() | 静默预热CoreWebView2环境（约50ms） |
| `GetWebView()` | MarkdownPanel构造 | 获取可用的WebView实例 |
| `Reset()` | 切换文件时 | 清除事件订阅，导航到空白页 |
| `Dispose()` | 插件卸载时 | 完全释放所有资源 |
| `TryClearCache()` | 内存警告时 | 尝试清理WebView缓存 |
| `ClearCache()` | 内存临界时 | 强制清理WebView缓存 |

**设计要点**：
- 单例模式，全局只有一个WebView2实例
- 预热时不完全初始化，仅准备环境
- Reset()用于切换文件时清理状态，不销毁实例
- 所有事件订阅必须追踪，确保Cleanup时解除

```csharp
public class WebViewManager : IDisposable
{
    private static WebViewManager _instance;
    private WebView2 _webView;
    private bool _isEnvironmentReady = false;
    private bool _isDisposed = false;
    
    // 事件订阅追踪（防泄漏）
    private List<EventHandler> _registeredHandlers = new();
    
    public static WebViewManager Instance => _instance ??= new();
    
    public async void PreWarmAsync()
    {
        // 创建最小化配置的WebView2
        // 不加载任何资源，仅初始化环境
        // 约50ms即可准备好
    }
    
    public WebView2 GetWebView()
    {
        // 如果已预热，直接返回
        // 如果未完成，等待其完成（最多50ms）
        return _webView;
    }
    
    public void Reset()
    {
        // 清除所有事件订阅（防泄漏关键）
        UnsubscribeAllEvents();
        // 导航到空白页，释放当前页面资源
        _webView.CoreWebView2.Navigate("about:blank");
    }
    
    public void TryClearCache()
    {
        // 非阻塞方式清理缓存
        _webView.CoreWebView2?.Profile?.ClearBrowsingDataAsync();
    }
    
    public void ClearCache()
    {
        // 强制清理缓存（阻塞）
        _webView.CoreWebView2?.Profile?.ClearBrowsingDataAsync()
            .ConfigureAwait(false).GetAwaiter().GetResult();
    }
    
    public void Dispose()
    {
        // 完全释放资源
        UnsubscribeAllEvents();
        _webView?.Dispose();
        _webView = null;
        _instance = null;
    }
}
```

---

### 2. MarkdownRenderer - 渲染引擎核心

**职责**：
- 为MarkdownPanel提供简洁的渲染接口
- 管理渲染生命周期
- 处理回调通知（渲染完成、进度等）

**回调机制**：

| 回调 | 触发时机 |
|------|----------|
| `OnRenderStarted` | 渲染开始时 |
| `OnRenderCompleted` | 渲染成功完成时 |
| `OnProgressUpdated` | 进度更新时（10/30/100%） |
| `OnErrorOccurred` | 发生错误时 |

**关键方法**：

| 方法 | 作用 |
|------|------|
| `RenderAsync(path)` | 主渲染入口 |
| `CancelCurrentRender()` | 取消当前渲染 |
| `GetStatus()` | 获取渲染状态 |
| `Cleanup()` | 清理渲染状态 |

```csharp
public class MarkdownRenderer
{
    private readonly WebViewManager _webViewManager;
    private readonly RenderStrategy _strategy;
    
    public Action OnRenderStarted { get; set; }
    public Action OnRenderCompleted { get; set; }
    public Action<int> OnProgressUpdated { get; set; }
    public Action<string> OnErrorOccurred { get; set; }
    
    public async Task RenderAsync(string path)
    {
        // 阶段一：分析（进度10%）
        OnRenderStarted?.Invoke();
        OnProgressUpdated?.Invoke(10);
        
        var plan = _strategy.Analyze(path);
        
        // 检查是否需要拒绝
        if (plan.Strategy == RenderMethod.Reject)
        {
            OnErrorOccurred?.Invoke("文件过大，无法预览");
            return;
        }
        
        // 阶段二：执行渲染（进度30%）
        OnProgressUpdated?.Invoke(30);
        var result = await _strategy.ExecuteAsync(plan);
        
        // 阶段三：处理结果（进度100%）
        if (result.Success)
        {
            OnProgressUpdated?.Invoke(100);
            OnRenderCompleted?.Invoke();
        }
        else
        {
            OnErrorOccurred?.Invoke(result.ErrorMessage);
            ShowErrorPage(result.ErrorMessage, result.Suggestion);
        }
    }
    
    public void CancelCurrentRender()
    {
        _webViewManager.Reset();
    }
    
    public RenderStatus GetStatus()
    {
        return new RenderStatus
        {
            IsRendering = _isRendering,
            CurrentPath = _currentPath,
            MemoryUsage = MemoryMonitor.GetCurrentMemoryUsage(),
            MemoryStatus = MemoryMonitor.CheckStatus()
        };
    }
}
```

---

### 3. RenderStrategy - 智能渲染策略

**职责**：
- 根据文件大小和内容特征选择最优渲染方案
- 统一管理渲染流程的各个阶段
- 处理渲染异常和降级方案

**文件大小分级**：

| 分类 | 大小范围 | 渲染策略 |
|------|----------|----------|
| Tiny | <10KB | 直接完整渲染（极速） |
| Small | 10-50KB | 直接优化渲染 |
| Medium | 50-200KB | 分块首屏渲染 |
| Large | 200-500KB | 流式受限渲染 |
| Exceeded | >500KB | 拒绝渲染 |

**内容特征检测**：

| 特征 | 检测方式 |
|------|----------|
| Mermaid | 查找```mermaid代码块 |
| MathJax | 正则匹配$...$或$$...$$ |
| CodeBlocks | 查找```代码块 |
| Tables | 正则匹配表格语法 |

**模板选择**：

| 模板 | 使用场景 |
|------|----------|
| minimal | Tiny文件，无扩展功能 |
| base | Small文件，基础渲染 |
| standard | Medium文件，带代码高亮 |
| full | Large文件或需要Mermaid/MathJax |

```csharp
public class RenderStrategy
{
    private const long TINY_FILE = 10_000;
    private const long SMALL_FILE = 50_000;
    private const long MEDIUM_FILE = 200_000;
    private const long LARGE_FILE = 500_000;
    
    public RenderPlan Analyze(string path)
    {
        var fileSize = new FileInfo(path).Length;
        var sizeCategory = DetermineSizeCategory(fileSize);
        
        // 预分析内容特征（仅读取前5KB）
        var preview = ReadPreviewContent(path, 5_000);
        var features = AnalyzeContentFeatures(preview);
        
        // 选择模板和策略
        var template = SelectTemplate(features);
        var strategy = SelectStrategy(sizeCategory, features);
        
        return new RenderPlan
        {
            Path = path,
            FileSize = fileSize,
            SizeCategory = sizeCategory,
            Features = features,
            Template = template,
            Strategy = strategy
        };
    }
    
    public async Task<RenderResult> ExecuteAsync(RenderPlan plan)
    {
        // 内存预检查
        var memoryStatus = MemoryMonitor.CheckStatus();
        if (memoryStatus == MemoryStatus.Exceeded)
            return RenderResult.Failed("内存不足");
        
        // 根据策略执行
        switch (plan.Strategy)
        {
            case RenderMethod.DirectFull:
                return await RenderDirectFullAsync(plan);
            case RenderMethod.DirectOptimized:
                return await RenderDirectOptimizedAsync(plan);
            case RenderMethod.ChunkedFirstScreen:
                return await RenderChunkedFirstScreenAsync(plan);
            case RenderMethod.StreamingWithLimit:
                return await RenderStreamingAsync(plan);
            case RenderMethod.Reject:
                return RenderResult.Rejected("文件过大", "建议使用VS Code查看");
        }
    }
}

public enum SizeCategory { Tiny, Small, Medium, Large, Exceeded }
public enum RenderMethod { DirectFull, DirectOptimized, ChunkedFirstScreen, StreamingWithLimit, Reject }
public enum TemplateType { Minimal, Base, Standard, Full }

[Flags]
public enum ContentFeatures { Basic, CodeBlocks, Tables, Mermaid, MathJax }
```

---

### 4. ResourceLoader - 按需加载

**职责**：
- 检测内容特征决定加载哪些JS/CSS
- 管理嵌入式资源读取
- 控制内存：不缓存不必要的资源

**资源分类**：

| 类型 | 资源 | 加载时机 |
|------|------|----------|
| 核心 | markdown-it.min.js | 始终加载 |
| 核心 | github-markdown.min.css | 始终加载 |
| 默认 | highlight.min.js | 默认加载（轻量） |
| 扩展 | mermaid.min.js | 检测到```mermaid时 |
| 扩展 | mathjax | 检测到$...$时 |

```csharp
public static class ResourceLoader
{
    private static readonly string[] CoreResources = {
        "/js/markdown-it.min.js",
        "/css/github-markdown.min.css"
    };
    
    private static readonly Dictionary<ExtensionFlags, string[]> ExtensionResources = new()
    {
        [ExtensionFlags.Highlight] = new[] { "/js/highlight.min.js" },
        [ExtensionFlags.Mermaid] = new[] { "/js/mermaid.min.js" },
        [ExtensionFlags.MathJax] = new[] { "/js/mathjax/tex-mml-svg.js" }
    };
    
    public static string GenerateScriptTags(ExtensionFlags extensions)
    {
        // 根据extensions生成对应的script/link标签
    }
    
    public static string ReadTemplate(string name)
    {
        // 从嵌入式资源读取模板（不缓存）
    }
    
    public static string ReadResource(string path)
    {
        // 从嵌入式资源读取（不缓存）
    }
    
    public static Stream ReadResourceStream(string path)
    {
        // 返回字节流（用于WebView2响应）
    }
}
```

---

### 5. MemoryMonitor - 内存监控组件

**职责**：
- 监控渲染过程中的内存使用
- 在内存超限时触发警告或中断渲染
- 提供内存统计信息供调试

**内存阈值分级**：

| 状态 | 阈值 | 处理方式 |
|------|------|----------|
| Normal | <100MB | 正常运行 |
| Warning | 100-200MB | 尝试释放（非阻塞GC） |
| Critical | 200-300MB | 强制释放（阻塞GC+清缓存） |
| Exceeded | >300MB | 中断操作 |

```csharp
public static class MemoryMonitor
{
    private const long WARNING_THRESHOLD = 100_000_000;   // 100MB
    private const long CRITICAL_THRESHOLD = 200_000_000; // 200MB
    private const long MAX_THRESHOLD = 300_000_000;      // 300MB
    
    public static MemoryStatus CheckStatus()
    {
        var currentMemory = GetCurrentMemoryUsage();
        
        if (currentMemory > MAX_THRESHOLD) return MemoryStatus.Exceeded;
        if (currentMemory > CRITICAL_THRESHOLD) return MemoryStatus.Critical;
        if (currentMemory > WARNING_THRESHOLD) return MemoryStatus.Warning;
        return MemoryStatus.Normal;
    }
    
    public static long GetCurrentMemoryUsage()
    {
        using var process = Process.GetCurrentProcess();
        return process.PrivateMemorySize64;
    }
    
    public static void TryReleaseMemory()
    {
        // 清理WebView缓存（非阻塞）
        WebViewManager.Instance.TryClearCache();
        // 触发GC（低优先级）
        GC.Collect(GC.MaxGeneration, GCCollectionMode.Optimized, blocking: false);
    }
    
    public static void ForceReleaseMemory()
    {
        // 强制GC
        GC.Collect(GC.MaxGeneration);
        GC.WaitForPendingFinalizers();
        // 清空WebView缓存
        WebViewManager.Instance.ClearCache();
    }
    
    public static string GetMemoryReport()
    {
        var memoryMB = GetCurrentMemoryUsage() / 1_000_000;
        return $"[Memory] {memoryMB}MB - Status: {CheckStatus()}";
    }
}

public enum MemoryStatus { Normal, Warning, Critical, Exceeded }
```

---

### 6. SafeBuffer - 安全缓冲区管理

**职责**：
- 安全处理大文件内容读取
- 防止一次性加载过多数据导致内存溢出
- 提供流式读取和分块处理能力

**配置参数**：

| 参数 | 值 | 说明 |
|------|-----|------|
| DEFAULT_CHUNK_SIZE | 50KB | 默认块大小 |
| MAX_BUFFER_SIZE | 500KB | 最大缓冲区 |
| MAX_TOTAL_READ | 500KB | 最大读取总量 |

**关键方法**：

| 方法 | 作用 |
|------|------|
| `ReadNextChunk()` | 读取下一块内容 |
| `ReadAllAsString()` | 小文件全部读取 |
| `ReadRangeAsString(offset, length)` | 读取指定范围 |
| `Reset()` | 重置缓冲区（复用） |

```csharp
public class SafeBuffer : IDisposable
{
    private const int DEFAULT_CHUNK_SIZE = 50_000;
    private const int MAX_BUFFER_SIZE = 500_000;
    private const int MAX_TOTAL_READ = 500_000;
    
    private byte[] _buffer;
    private FileStream _stream;
    private int _currentLength = 0;
    private long _totalRead = 0;
    
    public SafeBuffer(string path, int chunkSize = DEFAULT_CHUNK_SIZE)
    {
        // 文件大小检查
        if (new FileInfo(path).Length > MAX_TOTAL_READ)
            throw new FileTooLargeException();
        
        // 初始化缓冲区和流
    }
    
    public SafeBufferChunk ReadNextChunk()
    {
        // 从流中读取指定大小
        // 返回块对象（包含内容、是否最后、位置信息）
    }
    
    public string ReadRangeAsString(long offset, int length)
    {
        // Seek到指定位置
        // 读取指定长度
        // 自动检测编码解码
    }
    
    public void Reset()
    {
        // 重置状态，复用缓冲区
    }
    
    public void Dispose()
    {
        // 关闭流
        // 清零缓冲区
    }
}

public class SafeBufferChunk
{
    public string Content { get; set; }
    public bool IsLast { get; set; }
    public long StreamPosition { get; set; }
}

public class FileTooLargeException : Exception { }
```

---

### 7. MarkdownPanel - 复用模式

**职责**：
- 承载WebView2控件
- 复用而非每次新建
- 处理内容更新而非重建控件

**内存控制策略**：

| 文件大小 | 处理方式 | 内存峰值 |
|---------|----------|----------|
| <50KB | 直接读取渲染 | <1MB |
| 50KB-500KB | 流式读取，分块渲染 | <5MB |
| >500KB | 拒绝加载，显示提示 | 防止崩溃 |

**关键方法**：

| 方法 | 作用 |
|------|------|
| `PreviewMarkdown(path)` | 主入口，委托给MarkdownRenderer |
| `SetRenderCompleteCallback()` | 设置渲染完成回调 |
| `ClearContent()` | 清除当前内容 |
| `Dispose()` | 清理资源，重置WebView状态 |

```csharp
public partial class MarkdownPanel : UserControl, IDisposable
{
    private WebView2 _webView;
    private MarkdownRenderer _renderer;
    private const long MAX_CONTENT_SIZE = 500_000;
    
    public MarkdownPanel()
    {
        _webView = WebViewManager.Instance.GetWebView();
        _renderer = new MarkdownRenderer();
        
        // 设置回调
        _renderer.OnRenderCompleted = () => { /* 关闭加载指示器 */ };
        _renderer.OnErrorOccurred = (error) => { /* 显示错误 */ };
    }
    
    public void PreviewMarkdown(string path)
    {
        var fileSize = new FileInfo(path).Length;
        
        if (fileSize > MAX_CONTENT_SIZE)
        {
            ShowTooLargeMessage(path, fileSize);
            return;
        }
        
        _renderer.RenderAsync(path);
    }
    
    public void ClearContent()
    {
        _renderer.CancelCurrentRender();
        WebViewManager.Instance.Reset();
    }
    
    public void Dispose()
    {
        _renderer?.Cleanup();
        WebViewManager.Instance.Reset();
    }
}
```

---

### 8. HTML模板优化

**minimal.html - 极简模板（<10KB文件）**

- 约300字节
- 仅markdown-it和最基础样式
- 用于Tiny文件极速渲染

**base.html - 最小化模板（默认）**

- 约500字节（原模板约15KB）
- 仅包含markdown-it和基础样式
- 默认使用，减少WebView解析开销

**standard.html - 标准模板**

- 约800字节
- 包含代码高亮样式
- 用于有代码块的文件

**full.html - 完整模板**

- 约1KB
- 包含Mermaid/MathJax样式
- 仅在检测到扩展功能需求时使用

---

### 9. Plugin.cs - 入口重构

**关键改动**：

| 方法 | 原实现 | 新实现 |
|------|--------|--------|
| `Init()` | 无操作 | 预热WebView（约50ms） |
| `View()` | 每次新建MarkdownPanel | 复用已有面板 |
| `Cleanup()` | 基础清理 | 事件解除+GC触发 |

```csharp
public sealed class Plugin : IViewer
{
    private MarkdownPanel _panel;
    private bool _isInitialized = false;
    private long _lastFileSize = 0;
    
    public int Priority => 0;
    
    public void Init()
    {
        WebViewManager.Instance.PreWarmAsync();
        _isInitialized = true;
    }
    
    public bool CanHandle(string path)
    {
        var ext = Path.GetExtension(path)?.ToLowerInvariant();
        return _extensions.Contains(ext);
    }
    
    public void Prepare(string path, ContextObject context)
    {
        var fileSize = new FileInfo(path).Length;
        context.PreferredSize = fileSize > MAX_CONTENT_SIZE 
            ? new Size(400, 200) 
            : new Size(1000, 600);
        context.IsBusy = true;
    }
    
    public void View(string path, ContextObject context)
    {
        if (_panel == null || _panel.IsDisposed)
            _panel = new MarkdownPanel();
        else
            _panel.ClearContent();
        
        _panel.SetRenderCompleteCallback(() => context.IsBusy = false);
        _panel.PreviewMarkdown(path);
        
        context.ViewerContent = _panel;
        context.Title = Path.GetFileName(path);
        _lastFileSize = new FileInfo(path).Length;
    }
    
    public void Cleanup()
    {
        _panel?.Dispose();
        WebViewManager.Instance.Reset();
        
        if (_lastFileSize > 100_000)
            GC.Collect();
    }
}
```

---

## 内存泄漏防护清单

| 风险点 | 防护措施 | 负责组件 |
|--------|----------|----------|
| WebView2事件订阅 | 追踪所有订阅，Reset/Dispose时批量解除 | WebViewManager |
| 静态资源缓存 | 每次按需读取，不缓存 | ResourceLoader |
| 面板实例累积 | 单例面板，Cleanup时Dispose | Plugin |
| 大文件内存 | 超过500KB拒绝，流式处理 | SafeBuffer, RenderStrategy |
| WebView内部缓存 | 每次Reset调用ClearBrowsingData | WebViewManager |
| 渲染过程内存增长 | 实时监控，超限时释放或中断 | MemoryMonitor |
| 缓冲区残留 | Dispose时清零数组 | SafeBuffer |

---

## 渲染流程图

```
用户按Space → Plugin.View()
    ↓
Prepare阶段 → 设置窗口大小，显示加载指示器
    ↓
MarkdownPanel.PreviewMarkdown()
    ↓
MarkdownRenderer.RenderAsync()
    ↓
RenderStrategy.Analyze()
    │
    ├─ 文件大小判断 → SizeCategory
    ├─ 内容特征预分析 → ContentFeatures  
    ├─ 模板选择 → TemplateType
    └─ 策略选择 → RenderMethod
    ↓
RenderStrategy.ExecuteAsync()
    │
    ├─ 内存预检查 → MemoryMonitor.CheckStatus()
    │
    ├─ 策略执行：
    │   ├─ DirectFull → SafeBuffer.ReadAllAsString()
    │   ├─ DirectOptimized → 检测扩展+生成HTML
    │   ├─ ChunkedFirstScreen → 首屏50KB+后台追加
    │   ├─ StreamingWithLimit → 最多200KB+截断警告
    │   └─ Reject → 显示友好提示
    ↓
WebViewManager.NavigateAsync(html)
    ↓
渲染完成 → 关闭加载指示器 → 用户看到预览
```

---

## 预期性能提升

| 场景 | 原耗时 | 优化后 | 提升 |
|------|--------|--------|------|
| 首次预览 | 300-500ms | 50-100ms | 70-85% |
| 切换文件 | 100-150ms | 20-30ms | 70-80% |
| 大文件滚动 | 卡顿 | 流畅 | 显改善 |
| 复杂内容 | 200ms+ | 50-80ms | 60-75% |

---

## 实现步骤

1. **Memory/SafeBuffer.cs** - 安全缓冲区，流式读取
2. **Memory/MemoryMonitor.cs** - 内存监控，分级处理
3. **Core/WebViewManager.cs** - 单例管理器，预热机制
4. **Core/ResourceLoader.cs** - 按需加载，不缓存
5. **Core/RenderStrategy.cs** - 智能策略，5种渲染方法
6. **Core/MarkdownRenderer.cs** - 渲染引擎，回调机制
7. **Resources/templates/** - 4种HTML模板
8. **UI/MarkdownPanel.xaml(.cs)** - 复用模式，委托渲染
9. **Plugin.cs** - 入口重构，预热+复用+清理

---

## 风险与缓解

| 风险 | 缓解措施 |
|------|----------|
| WebView2预热失败 | 降级为现场创建，不影响功能 |
| 大文件拒绝加载用户体验差 | 显示友好提示，建议专业编辑器 |
| 面板复用导致状态残留 | ClearContent彻底清除上一文件 |
| Mermaid/MathJax检测遗漏 | 正则表达式覆盖常见写法 |
| 内存监控开销 | 仅在必要时检查，不频繁轮询 |
| 分块渲染导致内容不完整 | 后台异步追加，显示加载进度 |

---

## 后续优化方向

- **虚拟滚动**：超大文件的增量渲染（如果用户需要）
- **缓存预热**：启动时预加载高频使用的JS库
- **性能监控**：记录各阶段耗时，持续优化
- **AOT编译**：.NET 8发布时单文件编译减少启动时间
- **离线渲染**：纯.NET markdown解析器（牺牲部分特性换取零延迟）

---

## 参考资料

- QuickLook源码：https://github.com/QL-Win/QuickLook
- WebView2文档：https://docs.microsoft.com/en-us/microsoft-edge/webview2/
- markdown-it：https://github.com/markdown-it/markdown-it
- UTF.Unknown编码检测：https://github.com/CharsetDetector/UTF.Unknown
