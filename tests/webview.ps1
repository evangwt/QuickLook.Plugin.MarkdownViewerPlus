# Run with Windows PowerShell -STA. Use the host's IViewer contract in an independent WPF window.
param(
    [string]$PluginPath = "$PSScriptRoot\..\obj\acceptance\QuickLook.Plugin\QuickLook.Plugin.MarkdownViewerPlus",
    [string]$QuickLookDir = "$env:LOCALAPPDATA\Programs\QuickLook"
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName WindowsBase, PresentationCore, PresentationFramework, System.Windows.Forms
$work = (New-Item -ItemType Directory -Force -Path "$PSScriptRoot\..\obj\acceptance").FullName
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $work 'WebView2'
[void][Reflection.Assembly]::LoadFrom("$QuickLookDir\QuickLook.Common.dll")
$assembly = [Reflection.Assembly]::LoadFrom("$PluginPath\QuickLook.Plugin.MarkdownViewerPlus.dll")
$types = @($assembly.GetExportedTypes() | Where-Object { [QuickLook.Common.Plugin.IViewer].IsAssignableFrom($_) })
if ($types.Count -ne 1) { throw "Expected one host IViewer. Found $($types.Count)." }
$viewer = [Activator]::CreateInstance($types[0])
Write-Host "Loaded $($assembly.FullName) under $([QuickLook.Common.Plugin.IViewer].Assembly.FullName)"
$viewer.Init()
if ($viewer.Priority -ne [int]::MaxValue -or !$viewer.CanHandle('a.MD') -or $viewer.CanHandle('a.txt') -or $viewer.CanHandle('a.mm.md')) {
    throw 'Unexpected plugin selection'
}
$window = New-Object Windows.Window -Property @{
    Width = 980; Height = 710; Left = -32000; Top = -32000; ShowInTaskbar = $false; ShowActivated = $false
}
$window.Show()

function Wait-PreviewEvent {
    [System.Windows.Forms.Application]::DoEvents()
    Start-Sleep -Milliseconds 25
    if ($watch.Elapsed.TotalSeconds -gt 90) { throw "Timed out. Core ready at $initMs ms. $state" }
}

function Test-PreviewFile([string]$path, [string]$predicate) {
    Write-Host "Checking $path"
    $state = ''
    $watch = [Diagnostics.Stopwatch]::StartNew()
    $initMs = $null
    $context = New-Object QuickLook.Common.Plugin.ContextObject
    $viewer.Prepare($path, $context)
    $viewer.View($path, $context)
    $panel = $context.ViewerContent
    $window.Content = $panel
    try {
        if ($predicate -eq 'oversize') {
            while ($panel.Content -isnot [Windows.Controls.TextBlock]) { Wait-PreviewEvent }
            if (!$panel.Content.Text.Contains('488KB')) { throw $panel.Content.Text }
            Write-Host 'File size message OK'
            return
        }
        $browser = $panel.Content.Children[0]
        do {
            Wait-PreviewEvent
            if ($panel.Content -is [Windows.Controls.TextBlock]) { throw $panel.Content.Text }
            if (!$browser.CoreWebView2) { continue }
            if ($null -eq $initMs) { $initMs = $watch.ElapsedMilliseconds }
            $script = @"
(() => {
    const doc = document.getElementById('content');
    return {ready: !!doc?.dataset.ready && [...document.images].every(x => x.complete),
        url: location.href, text: document.body?.innerText.slice(0,100),
        engines: [...document.querySelectorAll('[data-engine]')].map(x => x.dataset.engine),
        images: [...document.images].map(x => x.naturalWidth),
        ok: !!doc?.dataset.ready && ($predicate)};
})()
"@
            $task = $browser.CoreWebView2.ExecuteScriptAsync($script)
            while (!$task.IsCompleted) { Wait-PreviewEvent }
            $state = $task.GetAwaiter().GetResult()
            $result = $state | ConvertFrom-Json
        } until ($result.ready)
        Write-Host "$(Split-Path $path -Leaf) Core $initMs ms, total $($watch.ElapsedMilliseconds) ms. $state"
        if (!$result.ok) { throw "Unexpected rendering: $state" }
        if ((Split-Path $path -Leaf) -eq 'mermaid.md') {
            $jump = $browser.CoreWebView2.ExecuteScriptAsync("document.querySelector('#ql-sections a[href=`"#git-graph`"]').click()")
            while (!$jump.IsCompleted) { Wait-PreviewEvent }
            do {
                Wait-PreviewEvent
                $probe = $browser.CoreWebView2.ExecuteScriptAsync("scrollY > 0 && location.hash === '#git-graph' && document.querySelector('#ql-sections [aria-current]')?.hash === '#git-graph'")
                while (!$probe.IsCompleted) { Wait-PreviewEvent }
            } until ($probe.GetAwaiter().GetResult() -eq 'true')
            Write-Host 'Sidebar navigation OK'
        }
    } finally {
        $window.Content = $null
        $viewer.Cleanup()
    }
}

try {
    $samples = (Resolve-Path "$PSScriptRoot\..\test-samples").Path
    Test-PreviewFile "$samples\small.md" "document.querySelector('.hljs-keyword') !== null && !performance.getEntriesByType('resource').some(r => /mermaid|mathjax/.test(r.name))"
    Test-PreviewFile "$samples\preview.md" "document.querySelectorAll('[data-engine=xmermaid]').length === 2 && document.querySelector('mjx-container') !== null && document.querySelectorAll('input:checked').length === 1 && document.querySelector('#ql-sections').offsetWidth > 0 && document.querySelectorAll('#ql-sections a').length === 3 && document.querySelectorAll('main nav a').length === 3"
    Test-PreviewFile "$samples\mermaid.md" "document.querySelectorAll('[data-engine=xmermaid]').length === 4 && document.querySelectorAll('[data-engine=mermaid]').length === 6 && [...document.images].every(x => x.naturalWidth > 0)"
    Test-PreviewFile "$samples\mathjax.md" "document.querySelectorAll('mjx-container > svg').length === 9 && !document.querySelector('[data-mml-node=merror]')"
    Test-PreviewFile "$samples\flow.mmd" "document.querySelector('[data-engine=xmermaid]') !== null"
    Set-Content -LiteralPath "$work\local image.svg" -Encoding UTF8 -Value '<svg xmlns="http://www.w3.org/2000/svg" width="31" height="17"><rect width="31" height="17" fill="blue"/></svg>'
    Set-Content -LiteralPath "$work\image.md" -Encoding UTF8 -Value '![image](local%20image.svg)'
    Test-PreviewFile "$work\image.md" "document.images[0]?.naturalWidth === 31"
    [IO.File]::WriteAllText("$work\large.md", ('a' * 500001))
    Test-PreviewFile "$work\large.md" 'oversize'
    # Closing during file read / WebView initialization must not navigate after disposal.
    $viewer.View("$samples\preview.md", (New-Object QuickLook.Common.Plugin.ContextObject))
    $viewer.Cleanup()
    Test-PreviewFile "$samples\small.md" "document.querySelector('h1').textContent === 'Small Markdown File'"
    Write-Host 'WPF and WebView2 checks passed.'
} finally {
    $window.Close()
}
