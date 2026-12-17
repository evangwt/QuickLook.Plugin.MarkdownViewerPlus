# QuickLook.Plugin.MarkdownViewerPlus

**Windows QuickLook 的离线 Markdown 预览插件** — 选中文件按空格，即可在同一页查看目录、Mermaid 图表、MathJax 公式、表格、代码高亮和本地图片。

> 安装后必须完全退出并重新启动 QuickLook。1.3.0 升级到 1.4.0 时元数据 `Version` 从 5 提升到 6；若重启后仍显示内置 MarkdownViewer，请确认插件目录中 `QuickLook.Plugin.Metadata.config` 的 `Version` 为 6，`QuickLook.Plugin.MarkdownViewerPlus.dll` 的文件版本为 1.4.0.0。

[在线文档（GitHub Pages）](https://evangwt.github.io/QuickLook.Plugin.MarkdownViewerPlus/) · [下载 v1.4.0](https://github.com/evangwt/QuickLook.Plugin.MarkdownViewerPlus/releases/latest) · [GitHub 仓库](https://github.com/evangwt/QuickLook.Plugin.MarkdownViewerPlus) · [安装](#安装) · [使用](#使用) · [常见问题](#常见问题faq)

![平台：Windows 10/11](docs/images/badges/platform.svg) ![QuickLook 4.6](docs/images/badges/quicklook.svg) ![.NET Framework 4.6.2](docs/images/badges/dotnet.svg) ![隐私：100% 离线](docs/images/badges/offline.svg) [![版本 1.4.0](docs/images/badges/version.svg)](https://github.com/evangwt/QuickLook.Plugin.MarkdownViewerPlus/releases/tag/v1.4.0)

QuickLook.Plugin.MarkdownViewerPlus（MarkdownViewerPlus）是面向 Windows QuickLook 的离线 Markdown 预览插件，适合快速查看项目 README、技术文档、API Blueprint（`.apib`）、MultiMarkdown（`.mmd`）和独立 Mermaid 图表文件。插件内置 markdown-it、DOMPurify、highlight.js、MathJax 与 xmermaid 1.1.1 / Mermaid.js 双引擎，支持侧栏目录、代码复制、明暗主题和相对路径本地图片；所有脚本、样式与 WASM 随插件分发，预览过程不发起网络请求。

| 亮色主题 | 暗色主题 |
| --- | --- |
| ![QuickLook Markdown 插件亮色主题预览：侧栏目录、Mermaid 流程图与任务列表](docs/images/preview-light-wide.png) | ![QuickLook Markdown 插件暗色主题预览：侧栏目录、Mermaid 流程图与任务列表](docs/images/preview-dark-wide.png) |

> **快速开始**：已安装插件时，直接选中 [综合示例](test-samples/preview.md) 按空格即可体验；首次使用请先阅读[安装](#安装)。

## 目录

- [功能特性](#功能特性)
- [适用场景](#适用场景)
- [支持的文件格式](#支持的文件格式)
- [安装](#安装)
- [使用](#使用)
- [Mermaid 图表与 MathJax 公式](#mermaid-图表与-mathjax-公式)
- [安全与隐私](#安全与隐私)
- [限制与已知行为](#限制与已知行为)
- [工作原理](#工作原理)
- [构建与测试](#构建与测试)
- [项目结构](#项目结构)
- [GitHub Pages 在线文档](#github-pages-在线文档)
- [更新日志](#更新日志)
- [第三方组件](#第三方组件)
- [常见问题（FAQ）](#常见问题faq)

## 功能特性

| 能力 | 说明 |
| --- | --- |
| **离线渲染** | 脚本、样式与 WASM 全部随插件分发，不依赖 CDN 或网络字体；预览过程不请求网络，只有点击 HTTP/HTTPS 链接时才会交给系统浏览器打开。 |
| **Markdown 渲染** | 支持表格、任务列表、`[TOC]`、标题锚点、自动链接、原始 HTML（经白名单清理）和相对路径本地图片。 |
| **双引擎 Mermaid 图表** | 主引擎 xmermaid 1.1.1 覆盖 Mermaid 11.16.0 图表目录及原生扩展的 32 类图表；类图、ER 图、状态图、Git 图、时间线和甘特图再尝试 Mermaid.js 以获得更接近官方的布局，失败时回退 xmermaid。支持独立 `.mermaid` 与 `.mmd` 文件。 |
| **MathJax 公式排版** | 支持 `$…$`、`$$…$$`、`\(…\)`、`\[…\]`，以 SVG 输出，不依赖在线字体。 |
| **阅读交互** | 有标题时自动生成侧栏目录并随滚动高亮，窄窗口自动收起；代码块可一键复制，图表可切换源码与原始大小。 |
| **明暗主题** | 跟随系统 `prefers-color-scheme` 自动切换，代码高亮、图表和目录同步适配。 |
| **按需加载** | 没有公式或图表的文档不会加载对应的大型脚本；图表逐个渲染，单个错误不影响其余内容。 |
| **安全边界** | 通过 WebView2 虚拟源、CSP、DOMPurify 白名单与严格的图表安全策略隔离文档内容。 |

## 适用场景

- 在资源管理器中快速预览 README、CHANGELOG、技术笔记和项目文档，无需打开编辑器或浏览器。
- 查看包含 Mermaid 流程图、时序图、类图、ER 图、状态图、甘特图、Git 图、时间线、思维导图、看板、架构图或象限图的技术文档。
- 离线阅读包含 LaTeX / MathJax 公式的笔记、论文摘要或 API 文档。
- 预览 `.apib`、`.mmd`、`.mermaid` 等特殊扩展名文件，以及引用本地图片的 Markdown 文档。

## 支持的文件格式

| 类型 | 扩展名 | 预览方式 |
| --- | --- | --- |
| Markdown | `.md` `.markdown` `.mkd` `.mdwn` `.mdown` `.mdc` `.qmd` `.rmd` `.rmarkdown` `.apib` `.mdtxt` `.mdtext` | 按 Markdown 渲染 |
| MDX | `.mdx` | 按 Markdown 渲染，不执行 JSX/MDX 代码 |
| 独立图表 | `.mermaid` `.mmd` | `.mermaid` 始终按图表源码渲染；`.mmd` 若能识别为图表则渲染图表，否则按 Markdown/MultiMarkdown 渲染 |

- 本插件优先级为 `int.MaxValue`，高于内置 MarkdownViewer；两者会同时出现在 QuickLook 插件列表中，QuickLook 会选择优先级更高的本插件。
- 主文件名以 `.mm` 结尾的 `.md`、`.markdown`、`.mdown`、`.rmd` 文件（如 `diagram.mm.md`）留给 Markmap 专用插件处理，本插件不接管。
- 目录不会被当作文档预览。

## 安装

### 环境要求

- Windows 10/11
- [QuickLook](https://github.com/QL-Win/QuickLook)（已在 4.6 验证）
- Microsoft Edge WebView2 Runtime（Windows 11 通常已自带；Windows 10 可从微软官网安装）
- 插件目标框架为 .NET Framework 4.6.2（Windows 10/11 通常已自带）；`QuickLook.Common` 由 QuickLook 宿主提供

### 方式一：使用安装包

1. 下载 [最新发布版 v1.4.0](https://github.com/evangwt/QuickLook.Plugin.MarkdownViewerPlus/releases/latest) 中的 `QuickLook.Plugin.MarkdownViewerPlus.qlplugin`。也可以克隆仓库后按[构建安装包](#构建安装包)自行生成 `dist\QuickLook.Plugin.MarkdownViewerPlus.qlplugin`。
2. 在资源管理器中选中 `.qlplugin` 文件并按空格，在 QuickLook 中按提示安装；也可以使用下面的脚本方式。
3. 完全退出 QuickLook 并重新启动，使新插件生效。

> **提示**：`dist\`、`bin\`、`obj\`、`output\` 均为构建或测试产物，已由 `.gitignore` 忽略；仓库中只保存源码与文档。

### 方式二：使用安装脚本

```powershell
# 双击 install.cmd，或在 PowerShell 中运行：
.\install.ps1

# 安装到指定插件目录（例如便携版或其他 QuickLook 安装）
.\install.ps1 -PluginPath 'D:\Apps\QuickLook\UserData\QuickLook.Plugin'
```

- 脚本从 `dist\QuickLook.Plugin.MarkdownViewerPlus.qlplugin` 读取安装包；如果文件不存在，会提示先运行 `.\build-package.ps1`。
- 未指定 `-PluginPath` 时，脚本会自动识别当前运行的便携版（`portable.lock`）、Microsoft Store 版和桌面版；桌面版默认目录为 `%APPDATA%\pooi.moe\QuickLook\QuickLook.Plugin`。无法判断时会要求用 `-PluginPath` 指定。
- 安装前会校验包内元数据与程序集名称；暂存目录和备份放在插件扫描目录之外，避免被 QuickLook 误加载。更新时旧版本会保留为备份；如果 WebView2 加载器锁定了目录且依赖文件未变化，脚本只替换插件 DLL 与元数据文件，否则会要求先退出 QuickLook。
- 安装或更新完成后需要重启 QuickLook。

### 卸载

1. 完全退出 QuickLook。
2. 删除插件目录 `%APPDATA%\pooi.moe\QuickLook\QuickLook.Plugin\QuickLook.Plugin.MarkdownViewerPlus`（Store 版或便携版请删除对应 `QuickLook.Plugin` 目录下的同名文件夹）。
3. 可选：删除 QuickLook 本地数据目录下的 `MarkdownViewerPlus_Data`，清理 WebView2 缓存。

卸载后，内置 MarkdownViewer 会重新接管 Markdown 文件。

## 使用

在资源管理器中选中支持的文档，按空格打开 QuickLook 预览。鼠标悬停在图表或代码块上会显示操作按钮。

可先用 [综合示例](test-samples/preview.md) 体验：鼠标移到图表上时，右上角会出现“源码”和“复制”。

| 操作 | 效果 |
| --- | --- |
| 点击左上角目录按钮 | 收起或展开侧栏目录；窗口宽度不超过 640 像素时默认收起 |
| 点击目录项或标题锚点 | 跳转到对应章节；滚动时目录自动高亮当前章节；窄屏下选中章节后目录自动收起，按 `Esc` 或点击目录外部也会收起 |
| 在文档中单独写一段 `[TOC]` | 在该段落原位生成目录；有标题时左侧仍会显示固定目录 |
| 悬停代码块并点击“复制” | 复制代码源码，按钮短暂显示“已复制”或“复制失败” |
| 悬停图表并点击“源码”/“图表” | 在渲染结果和原始 Mermaid 源码之间切换；点击“复制”可复制图表源码 |
| 点击图表 | 在适应宽度和原始大小之间切换 |
| 点击 HTTP/HTTPS 链接 | 使用系统默认浏览器打开；页内锚点用于章节跳转，其他协议不会启动外部程序 |

| 项目 | 说明 |
| --- | --- |
| 文件大小上限 | **500,000 字节**（约 488 KB），超过上限时预览区域显示文件大小提示 |
| 文本编码 | 自动检测，无法识别时按 UTF-8 解码；中文文档建议保存为 UTF-8 |
| 主题 | 跟随系统明暗设置自动切换，插件内没有手动切换开关 |
| 本地图片 | 使用相对文档目录的路径，支持子目录、URL 编码和多种图片格式，详见[安全与隐私](#安全与隐私) |

## Mermaid 图表与 MathJax 公式

| MathJax 公式 | Mermaid 图表 |
| --- | --- |
| ![MathJax 公式预览：行内公式、块级积分、矩阵与复杂方程](docs/images/preview-math-wide.png) | ![Mermaid 图表预览：流程图、时序图、饼图、类图、ER 图与甘特图](docs/images/preview-diagrams-wide.png) |

### Mermaid 图表

在 `mermaid` 代码块中编写图表，也可以使用 `flowchart`、`sequence`、`class`、`state`、`er`、`gitGraph`、`gantt`、`pie`、`timeline`、`mindmap`、`journey`、`quadrantChart`、`requirementDiagram`、`kanban`、`architecture-beta`、`sankey-beta`、`xychart-beta`、`block-beta`、`packet-beta`、`radar-beta`、`C4Context`、`zenuml` 等语言名；当代码块缺少图表类型声明时，插件会根据语言名补全。

主引擎 xmermaid 1.1.1 对齐 Mermaid 11.16.0 图表目录并扩展 32 类原生图表：流程图、泳道图、时序图、类图、状态图、ER 图、用户旅程、甘特图、饼图、象限图、需求图、Git 图、C4、思维导图、时间线、ZenUML、桑基图、XY 图、块图、数据包图、看板、架构图、雷达图、事件建模、矩形树图、维恩图、石川图、Wardley 图、Cynefin、树视图、usecase 和 railroad。其中流程图覆盖较深，用户旅程、甘特图和饼图支持核心语法，其余类型为部分支持；无法渲染的语法会给出诊断或回退到 Mermaid.js。

| 图表类型 | 渲染策略 |
| --- | --- |
| 流程图、时序图、饼图、思维导图、旅程图、象限图、看板、架构图等 | 由 xmermaid 1.1.1 主渲染 |
| 类图、ER 图、状态图、Git 图、时间线、甘特图 | xmermaid 1.1.1 渲染后，再尝试 Mermaid.js 以获得更接近官方布局的细节；Mermaid.js 失败时回退到 xmermaid 结果 |
| 独立 `.mermaid` / `.mmd` 文件 | `.mermaid` 始终作为图表源码渲染；`.mmd` 自动判断是图表还是 MultiMarkdown 文档 |

- 其他图表在 xmermaid 失败时会尝试 Mermaid.js；两个引擎都无法处理时，图表位置显示错误原因（有诊断信息时包含行列位置），同时保留可切换的源码，不影响文档其余部分。
- 如果 xmermaid 的安全检查拦截了内容，不会再把内容交给 Mermaid.js 重试。
- 图表 SVG 以图片方式隔离样式与链接，图表可点击切换适应宽度与原始大小。

示例：[综合示例](test-samples/preview.md)、[图表示例](test-samples/mermaid.md)、[xmermaid 1.1 图表示例](test-samples/xmermaid.md)、[独立流程图](test-samples/flow.mmd)。

![xmermaid 1.1 图表示例：看板与象限图](docs/images/preview-xmermaid-wide.png)

### MathJax 公式

| 语法 | 类型 | 说明 |
| --- | --- | --- |
| `$…$` | 行内公式 | 不跨行；开头 `$` 后和结尾 `$` 前不能紧邻空白；结尾 `$` 后不能紧跟数字 |
| `\(…\)` | 行内公式 | 可跨行 |
| `$$…$$` | 块级公式 | 可跨行 |
| `\[…\]` | 块级公式 | 可跨行 |

- 公式以 MathJax SVG 输出，不依赖在线字体；TeX 内容不会被 Markdown 的转义或强调语法改写。
- 代码块和行内代码中的公式保持原样，不会渲染。
- 为保持离线与安全，MathJax 禁用了 `autoload`、`require`、`html`、`configmacros` 扩展，未内置的宏包不会自动加载。

示例：[公式示例](test-samples/mathjax.md)。

## 安全与隐私

插件把文档视为不可信输入，并通过多层机制限制文档内容可以访问的资源：

- **完全离线**：页面、脚本、样式与 WASM 均来自程序集嵌入资源，不使用网络字体，预览过程不发起网络请求；文档内容不会上传到任何位置。
- **资源访问受控**：WebView2 导航到虚拟源 `https://markdown.quicklook.invalid`，`MarkdownPanel` 拦截该源的全部请求，只返回嵌入资源、`/source` 正文和文档所在目录及其子目录中的图片。远程图片、协议相对地址和以 `/` 开头的绝对路径会被移除，只保留替代文本；符号链接/重解析点不会被跟随。
- **本地图片格式**：PNG、JPEG、GIF、SVG、ICO、WebP、BMP、AVIF，以及 `data:image/*` 内联图片。路径中的空格等字符需要 URL 编码，例如 `![图](local%20image.png)`。
- **HTML 清理**：Markdown 中的原始 HTML 会经过 DOMPurify 白名单过滤，脚本、样式、iframe、表单、事件处理属性等不会保留；`.mdx` 中的 JSX 不会执行。
- **浏览器隔离**：页面启用 CSP，禁用宿主对象、Web 消息、脚本对话框和新窗口；图表 SVG 以图片方式隔离样式与链接；Mermaid 使用严格安全级别。
- **链接处理**：HTTP/HTTPS 外链交给系统默认浏览器打开；页内锚点用于章节跳转；其他协议和站外导航不会在预览窗口中加载。
- **文件读取**：后台线程通过 `SafeBuffer` 读取文件，上限 500,000 字节；文件以共享方式只读打开，不修改原文件。

## 限制与已知行为

| 限制 | 说明 |
| --- | --- |
| 文件大小 | 单个文件最大 500,000 字节；超过上限会显示错误提示，不会截断预览 |
| 网络资源 | 不加载远程图片、远程样式、远程脚本或网络字体 |
| 原始 HTML / MDX | 仅保留白名单内的标签与属性；MDX/JSX 不会执行 |
| Markmap 文件 | `.mm.md` 等 Markmap 文件交给 Markmap 专用插件处理 |
| 图表引擎差异 | xmermaid 与 Mermaid.js 的渲染结果可能存在差异；两个引擎都失败时保留源码并显示诊断信息 |
| 主题切换 | 明暗主题跟随系统设置，插件内没有手动切换开关 |
| MathJax 扩展 | 不自动加载外部扩展包；复杂宏包可能需要改用内置支持的写法 |

## 工作原理

1. QuickLook 调用 `Plugin.View` 创建 `MarkdownPanel`。面板在后台线程用 `SafeBuffer` 读取文件（上限 500,000 字节，自动检测编码）。
2. WebView2 导航到虚拟源 `https://markdown.quicklook.invalid`。`MarkdownPanel` 拦截该源的所有请求：页面与脚本来自程序集嵌入资源，图片仅来自文档所在目录，正文通过 `/source` 以 UTF-8 返回。
3. `preview.js` 获取正文后用 markdown-it 解析、DOMPurify 清理并渲染；仅当文档出现公式、图表或带语言标记的代码块时，才按需加载 MathJax、xmermaid/Mermaid.js 和 highlight.js。

## 构建与测试

### 构建安装包

构建需要 Windows、.NET SDK、.NET Framework 4.6.2 引用程序集和 QuickLook 安装目录（提供 `QuickLook.Common.dll`）；运行验收测试还需要 WebView2 运行时。`QuickLookDir` 默认是 `%LOCALAPPDATA%\Programs\QuickLook`。

```powershell
.\build-package.ps1
# 其他安装目录可指定 -QuickLookDir 'D:\Apps\QuickLook'

.\build-package.ps1 -QuickLookDir 'D:\Apps\QuickLook'
```

脚本会执行 Release 构建，并在 `dist\QuickLook.Plugin.MarkdownViewerPlus.qlplugin` 生成安装包，内含插件 DLL、元数据、WebView2 与编码检测依赖、`WebView2Loader.dll` 以及 `licenses/` 下的第三方许可文本。

### 验收测试

先把安装包安装到隔离目录，再运行 WebView2 验收测试：

```powershell
.\install.ps1 -PluginPath "$PWD\obj\acceptance\QuickLook.Plugin"
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\tests\webview.ps1
```

`tests/webview.ps1` 默认读取 `obj\acceptance\QuickLook.Plugin\QuickLook.Plugin.MarkdownViewerPlus`，QuickLook 安装目录默认是 `%LOCALAPPDATA%\Programs\QuickLook`；两者都可以通过 `-PluginPath`、`-QuickLookDir` 覆盖。

在真实 QuickLook 中验证 15 种扩展名（需先安装插件、启动 QuickLook 并等待其完全就绪、关闭现有预览窗口，并在测试期间保持资源管理器选中项不变）：

```powershell
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\tests\quicklook.ps1
```

脚本通过 QuickLook 自己的 Toggle/Switch 命令切换预览，核对页面地址和图表数量，结果写入 `obj\quicklook-live\<前缀>.csv`。

浏览器端验收使用 Playwright 拦截本地资源请求，需要 Node.js、Chrome 以及首次获取 `@playwright/cli` 的网络：

```powershell
New-Item -ItemType Directory -Force output/playwright | Out-Null
Push-Location output/playwright
try {
    npx --yes --package @playwright/cli playwright-cli -s=qlmd open about:blank --browser=chrome
    npx --yes --package @playwright/cli playwright-cli -s=qlmd run-code --filename=../../tests/browser.js
} finally {
    npx --yes --package @playwright/cli playwright-cli -s=qlmd close
    Pop-Location
}
```

截图保存在 `output/playwright`。

| 脚本 | 验证内容 |
| --- | --- |
| `tests/webview.ps1` | 在独立 WPF 窗口中按宿主 `IViewer` 契约加载插件，检查优先级与扩展名判断、Markdown/图表/公式/独立 `.mmd`、本地图片（含 URL 编码空格）、超限提示、侧栏跳转，以及加载过程中关闭面板的安全性 |
| `tests/browser.js` | Playwright 检查按需加载、双引擎图表覆盖、xmermaid 1.1 新图表别名、公式数量、`.mmd`/`.mermaid`、重复标题锚点、侧栏与窄屏行为、错误隔离与安全拦截、源码/原始大小切换以及明暗主题 |
| `tests/quicklook.ps1` | 在真实 QuickLook 进程中通过 Toggle/Switch 打开 15 种扩展名，核对 Plus 页面地址与图表数量 |

## 项目结构

```text
QuickLook.Plugin.MarkdownViewerPlus/
├─ Plugin.cs                         # IViewer 入口：扩展名判断、优先级、创建面板
├─ Core/ResourceLoader.cs            # 嵌入资源与文档目录图片的安全读取
├─ UI/MarkdownPanel.xaml(.cs)        # WebView2 宿主、页面加载、导航与资源拦截
├─ Memory/
│  ├─ SafeBuffer.cs                  # 500,000 字节上限、读取与编码检测
│  └─ MemoryMonitor.cs               # 进程内存状态阈值辅助
├─ Resources/
│  ├─ templates/preview.html         # 预览页与 CSP
│  ├─ css/                           # GitHub 风格样式、代码高亮与明暗主题
│  └─ js/                            # preview.js、markdown-it、DOMPurify、highlight.js、Mermaid、xmermaid、MathJax
├─ test-samples/                     # 综合、图表、公式、表格等示例文档
├─ tests/                            # WebView2、Playwright 与真实 QuickLook 验收脚本
├─ docs/                             # GitHub Pages 静态站点、README 配图与设计方案
│  ├─ index.html                     # 在线文档首页
│  ├─ assets/                        # 站点样式与脚本
│  ├─ images/                        # 截图、徽章与社交分享封面
│  ├─ samples/                       # 在线示例文档
│  └─ plans/                         # 历史性能优化设计稿（2026-04-13）
├─ .github/workflows/pages.yml       # GitHub Pages 自动部署工作流
├─ Dependencies/                     # QuickLook 接口参考桩文件（不参与编译）
├─ build-package.ps1                 # 构建并生成 .qlplugin 安装包
├─ install.ps1 / install.cmd         # 安装与更新脚本
└─ QuickLook.Plugin.MarkdownViewerPlus.csproj
```

历史设计文档见 [性能优化设计方案（2026-04-13）](docs/plans/2026-04-13-markdown-plugin-design.md)。

## GitHub Pages 在线文档

项目的 GitHub Pages 站点由 `docs/` 目录提供，默认地址为 <https://evangwt.github.io/QuickLook.Plugin.MarkdownViewerPlus/>。页面为纯静态 HTML/CSS/JS，不依赖外部 CDN，包含响应式布局、明暗主题切换、代码复制、页内目录与 SEO 元数据（canonical、Open Graph、Twitter Card、JSON-LD、`sitemap.xml`、`robots.txt`）。

### 启用方式

1. 将仓库推送到 GitHub。
2. 打开仓库 **Settings → Pages → Build and deployment**。
3. **推荐：GitHub Actions** — 将 Source 设为 **GitHub Actions**。推送到 `main` 后，`.github/workflows/pages.yml` 会自动构建并部署 `docs/`；工作流会用实际 Pages 地址替换 canonical、Open Graph、`sitemap.xml`、`robots.txt` 和仓库链接中的默认地址，因此仓库改名后也能正确部署。
4. **备选：分支部署** — 将 Source 设为 **Deploy from a branch**，选择 `main` 分支和 `/docs` 目录。如果仓库不是 `evangwt/QuickLook.Plugin.MarkdownViewerPlus`，请同步修改 `docs/index.html`、`docs/sitemap.xml` 和 `docs/robots.txt` 中的默认 URL。

### 本地预览

```powershell
# 使用 Python 3
python -m http.server 8000 --directory docs
# 然后访问 http://localhost:8000/

# 或使用 Node.js
npx --yes serve docs
```

## 更新日志

### v1.4.0（2026-12-17）

- 发布 [v1.4.0](https://github.com/evangwt/QuickLook.Plugin.MarkdownViewerPlus/releases/tag/v1.4.0)：升级 xmermaid 到 1.1.1，支持 32 类原生图表（新增 `usecase`、`railroad`），同步 ESM 与 WASM。
- 适配 xmermaid 1.1 的 WASM 初始化流程，显式初始化本地 WASM 地址。
- 插件元数据 `Version` 提升到 6，程序集版本更新为 1.4.0.0。
- 补充 QuickLook 重启与内置 MarkdownViewer 接管的排查说明。

### 2026-12-16

- 发布 [v1.3.0](https://github.com/evangwt/QuickLook.Plugin.MarkdownViewerPlus/releases/tag/v1.3.0)，提供 `.qlplugin` 安装包与 `.sha256` 校验文件。
- 升级 xmermaid 到 1.0.0，对齐 Mermaid 11.16.0 图表目录，覆盖 30 类图表。
- 新增 `quadrantChart`、`requirementDiagram`、`C4*`、`zenuml`、`sankey-beta`、`xychart-beta`、`block-beta`、`packet-beta`、`kanban`、`architecture-beta`、`radar-beta` 等代码块语言别名。
- 新增 [xmermaid 1.0 图表示例](test-samples/xmermaid.md) 与配套截图，并补充浏览器验收测试。

### 2026-12-15

- 新增 [GitHub Pages 在线文档](https://evangwt.github.io/QuickLook.Plugin.MarkdownViewerPlus/)，提供响应式布局、明暗主题、页内目录与 SEO 元数据。
- 重排 README，补充安装、使用、安全、构建与测试、常见问题等完整说明。

## 第三方组件

| 组件 | 版本 | 用途 | 许可 |
| --- | --- | --- | --- |
| markdown-it | 14.1.1 | Markdown 解析 | MIT |
| DOMPurify | 3.5.1 | HTML 白名单清理 | Apache-2.0 / MPL-2.0 |
| highlight.js | 11.9.0 | 代码高亮 | BSD-3-Clause |
| Mermaid | 随 `Resources/js/mermaid.min.js` 分发 | 图表回退渲染 | MIT |
| xmermaid | 1.1.1 | 主图表渲染引擎（含 WASM） | MIT |
| MathJax | 4.0.6 | TeX 公式排版（SVG 输出） | Apache-2.0 |
| github-markdown-css | 5.8.1 | 页面基础样式 | MIT |
| highlight.js GitHub 主题 | 随 `highlight-github.min.css` 分发 | 代码块亮色主题 | MIT |

所有第三方资源都在 `Resources/` 中，不依赖 CDN。安装包的 `licenses/` 目录包含 xmermaid 与 DOMPurify 的许可文本。升级 xmermaid 时，`Resources/js/xmermaid/xmermaid.esm.js` 与 `xmermaid_wasm_bg.wasm` 必须来自同一 npm 包版本并同步更新，同时核对 `LICENSE`。

## 常见问题（FAQ）

### 按空格后仍由内置 MarkdownViewer 打开？

先完全退出 QuickLook 再启动。插件运行中替换 DLL 不会改变当前进程已经加载的插件集合，必须重启。若重启后仍由内置插件接管，按以下顺序检查：

1. 当前用户插件目录中的 `QuickLook.Plugin.Metadata.config` 是否存在，`Version` 是否为 6。
2. `QuickLook.Plugin.MarkdownViewerPlus.dll` 的文件版本是否为 1.4.0.0。
3. 插件扫描目录是否只保留一份 `QuickLook.Plugin.MarkdownViewerPlus` 文件夹。
4. 是否存在其他 Markdown 插件或 `portable.lock` 指向了另一套用户数据目录。

本机的验收测试已在真实 QuickLook 4.6 中打开 15 种 Markdown 扩展名，全部进入 `markdown.quicklook.invalid`，说明插件优先级和扩展名注册正确。若本机重启后仍看到内置预览，需检查是否启动了另一个安装位置或便携版实例。

请确认插件已安装并完全退出、重新启动 QuickLook；本插件优先级最高，正常情况下会覆盖内置 MarkdownViewer。`.mm.md` 等 Markmap 文件按设计交给 Markmap 专用插件。如果提示缺少 WebView2 运行时，请安装 Microsoft Edge WebView2 Runtime。

### 图表显示“图表无法渲染”？

错误提示会给出出错的行列位置，并保留可查看的源码。请检查 Mermaid 语法，或确认该图表类型是否受支持。若内容被安全检查拦截，插件不会把它交给备用引擎重试。

### 公式没有渲染？

请使用 `$…$`、`$$…$$`、`\(…\)`、`\[…\]` 语法；行内 `$…$` 不能跨行，开头和结尾不能紧邻空白，结尾 `$` 后不能紧跟数字。代码块和行内代码中的公式不会解析，未内置的 MathJax 宏包也不会自动加载。

### 本地图片不显示？

图片需使用相对文档所在目录的路径（可包含子目录），空格等字符要 URL 编码；仅支持 PNG、JPEG、GIF、SVG、ICO、WebP、BMP、AVIF 和 `data:image/*`。远程图片、以 `/` 开头的绝对路径以及重解析点不会被加载。

### 安装或更新失败？

先确认已运行 `.\build-package.ps1` 生成安装包。更新时请完全退出 QuickLook；如果依赖文件发生变化而旧目录仍被 WebView2 加载器占用，脚本会要求先退出 QuickLook。无法自动判断安装位置时，使用 `-PluginPath` 指定 `QuickLook.Plugin` 目录。

### 文件过大或中文乱码？

单个文件上限为 500,000 字节，超过后不会预览。插件会自动检测编码并在无法识别时按 UTF-8 解码，中文文档建议保存为 UTF-8。

### 点击链接没有反应？

只有 HTTP/HTTPS 链接会在系统浏览器中打开；页内锚点用于章节跳转，`mailto:`、`file:` 等其他协议不会启动外部程序。
