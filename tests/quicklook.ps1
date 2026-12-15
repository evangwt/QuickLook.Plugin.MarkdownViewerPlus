# Run in Windows PowerShell with QuickLook already running and its preview closed.
# Use the normal Toggle/Switch commands. Do not load the plugin or choose a viewer.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$ql = Get-Process QuickLook
$desktop = [Windows.Automation.AutomationElement]::RootElement
$processFilter = [Windows.Automation.PropertyCondition]::new(
    [Windows.Automation.AutomationElement]::ProcessIdProperty, $ql.Id)
$diagramFilter = [Windows.Automation.PropertyCondition]::new(
    [Windows.Automation.AutomationElement]::ClassNameProperty, 'diagram')
$webViewFilter = [Windows.Automation.PropertyCondition]::new(
    [Windows.Automation.AutomationElement]::ClassNameProperty, 'Chrome_WidgetWin_1')
$descendants = [Windows.Automation.TreeScope]::Descendants

function Get-PreviewWindow {
    $desktop.FindAll([Windows.Automation.TreeScope]::Children, $processFilter) |
        Where-Object { $_.Current.ClassName -eq 'Window' -and $_.Current.BoundingRectangle.Width -gt 100 }
}

function Send-PreviewCommand([string]$CommandName, [string]$TargetPath = '') {
    $pipeName = 'QuickLook.App.Pipe.' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $client = [IO.Pipes.NamedPipeClientStream]::new('.', $pipeName, [IO.Pipes.PipeDirection]::Out)
    try {
        $client.Connect(2000)
        $writer = [IO.StreamWriter]::new($client)
        $writer.WriteLine("QuickLook.App.PipeMessages.$CommandName|$TargetPath|")
        $writer.Flush()
    } finally {
        $client.Dispose()
    }
}

if (@(Get-PreviewWindow).Count) { throw 'Close the existing preview before running this test.' }
$dir = (New-Item -ItemType Directory -Force -Path "$PSScriptRoot\..\obj\quicklook-live").FullName
$extensions = 'md','markdown','mdx','mmd','mkd','mdwn','mdown','mdc','qmd','rmd','rmarkdown','apib','mdtxt','mdtext','mermaid'
$prefix = 'ql-check-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$results = @()
$lastTitle = ''
$command = 'Toggle'
Write-Host "QuickLook $($ql.MainModule.FileVersionInfo.FileVersion) PID $($ql.Id)"
try {
    foreach ($ext in $extensions) {
        $file = "$dir\$prefix.$ext"
        $source = if ($ext -eq 'mermaid') { 'flow.mmd' } else { 'preview.md' }
        Copy-Item -LiteralPath "$PSScriptRoot\..\test-samples\$source" -Destination $file
        $expected = if ($ext -eq 'mermaid') { 1 } else { 2 }
        if ($lastTitle -and !(Get-PreviewWindow | Where-Object { $_.Current.Name -eq $lastTitle })) {
            throw 'The active preview changed outside this test.'
        }
        Send-PreviewCommand $command $file
        $lastTitle = "QuickLook - $prefix.$ext"
        $watch = [Diagnostics.Stopwatch]::StartNew()
        $url = ''
        $count = 0
        do {
            Start-Sleep -Milliseconds 130
            $window = Get-PreviewWindow | Where-Object { $_.Current.Name -eq $lastTitle } | Select-Object -First 1
            if (!$window) { continue }
            try {
                $web = $window.FindFirst($descendants, $webViewFilter)
                if (!$web) { continue }
                $url = $web.Current.Name
                $count = $window.FindAll($descendants, $diagramFilter).Count
                if ($url -match "^([a-z]+://)?markdown\.quicklook\.invalid/\?$ext$" -and $count -eq $expected) { break }
            } catch [Windows.Automation.ElementNotAvailableException] {
                continue
            }
        } while ($watch.Elapsed.TotalSeconds -lt 20)
        if (!$window -or $url -notmatch "^([a-z]+://)?markdown\.quicklook\.invalid/\?$ext$" -or $count -ne $expected) {
            throw "Expected the Plus preview for .$ext, got '$url' with $count diagrams. Keep Explorer selection unchanged during the test."
        }
        $result = [pscustomobject]@{ Command = $command; Extension = $ext; Page = $url; Diagrams = $count }
        $results += $result
        Write-Host "$command .$ext $url ($count)"
        $command = 'Switch'
    }
    $results | Export-Csv -NoTypeInformation -Encoding UTF8 -LiteralPath "$dir\$prefix.csv"
    Write-Host "$($results.Count) previews passed. $dir\$prefix.csv"
} finally {
    if ($lastTitle -and (Get-PreviewWindow | Where-Object { $_.Current.Name -eq $lastTitle })) {
        Send-PreviewCommand Close
    }
}
