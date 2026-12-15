param([string]$QuickLookDir = "$env:LOCALAPPDATA\Programs\QuickLook")
$ErrorActionPreference = 'Stop'
$plugin = 'QuickLook.Plugin.MarkdownViewerPlus'
$release = Join-Path $PSScriptRoot 'bin\Release'
$dist = Join-Path $PSScriptRoot 'dist'

dotnet build (Join-Path $PSScriptRoot "$plugin.csproj") -c Release "-p:QuickLookDir=$QuickLookDir"
if ($LASTEXITCODE -ne 0) { throw "Build failed ($LASTEXITCODE)" }

Add-Type -AssemblyName System.IO.Compression.FileSystem
New-Item -ItemType Directory -Force -Path $dist | Out-Null
$package = Join-Path $dist "$plugin.qlplugin"
$temp = Join-Path $dist ([IO.Path]::GetRandomFileName())
$files = @(
    "$plugin.dll"
    'QuickLook.Plugin.Metadata.config'
    'Microsoft.Web.WebView2.Core.dll'
    'Microsoft.Web.WebView2.Wpf.dll'
    'UtfUnknown.dll'
    'System.Text.Encoding.CodePages.dll'
    'System.Runtime.CompilerServices.Unsafe.dll'
    'runtimes/win-x64/native/WebView2Loader.dll'
    'runtimes/win-arm64/native/WebView2Loader.dll'
    'runtimes/win-x86/native/WebView2Loader.dll'
)
try {
    $zip = [IO.Compression.ZipFile]::Open($temp, 'Create')
    try {
        foreach ($file in $files) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $release $file), $file) | Out-Null
        }
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $PSScriptRoot 'Resources\js\xmermaid\LICENSE'), 'licenses/xmermaid.txt') | Out-Null
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $PSScriptRoot 'Resources\js\purify.LICENSE'), 'licenses/DOMPurify.txt') | Out-Null
    } finally {
        $zip.Dispose()
    }
    [IO.File]::Copy($temp, $package, $true)
} finally {
    if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp }
}
Get-Item -LiteralPath $package | Select-Object FullName, Length
