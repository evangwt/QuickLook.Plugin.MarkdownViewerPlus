param([string]$PluginPath)
$ErrorActionPreference = 'Stop'
$plugin = 'QuickLook.Plugin.MarkdownViewerPlus'
$package = Join-Path $PSScriptRoot "dist\$plugin.qlplugin"
if (-not (Test-Path -LiteralPath $package -PathType Leaf)) { throw "Build the package first: $package" }

if (-not $PluginPath) {
    $desktop = "$env:APPDATA\pooi.moe\QuickLook"
    $store = "$env:LOCALAPPDATA\Packages\21090PaddyXu.QuickLook_egxr34yet59cg\LocalCache\Roaming\pooi.moe\QuickLook"
    $exe = (Get-Process QuickLook -ErrorAction SilentlyContinue | Select-Object -First 1).Path
    if ($exe -and (Test-Path -LiteralPath (Join-Path (Split-Path $exe) 'portable.lock'))) {
        $PluginPath = Join-Path (Split-Path $exe) 'UserData\QuickLook.Plugin'
    } elseif ($exe -like '*\WindowsApps\*' -or ((Test-Path -LiteralPath $store) -and !(Test-Path -LiteralPath $desktop))) {
        $PluginPath = Join-Path $store 'QuickLook.Plugin'
    } elseif (Test-Path -LiteralPath $desktop) {
        $PluginPath = Join-Path $desktop 'QuickLook.Plugin'
    } else {
        throw 'Specify the QuickLook user plugin folder with -PluginPath.'
    }
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$PluginPath = (New-Item -Path $PluginPath -ItemType Directory -Force).FullName
$target = Join-Path $PluginPath $plugin
# Keep staging and backups outside the directory scanned by QuickLook.
$parent = Split-Path $PluginPath
$staging = Join-Path $parent ($plugin + '.new-' + [IO.Path]::GetRandomFileName())
$backup = Join-Path $parent ($plugin + '.backup-' + (Get-Date -Format yyyyMMdd-HHmmss-fff))
[IO.Compression.ZipFile]::ExtractToDirectory($package, $staging)
[xml]$metadata = Get-Content -LiteralPath (Join-Path $staging 'QuickLook.Plugin.Metadata.config') -Raw
$dll = Join-Path $staging "$plugin.dll"
if ($metadata.Metadata.Namespace -ne $plugin -or [Reflection.AssemblyName]::GetAssemblyName($dll).Name -ne $plugin) {
    throw "Unexpected contents in $package"
}

if (Test-Path -LiteralPath $target) {
    if (!(Test-Path -LiteralPath (Join-Path $target "$plugin.dll")) -or
        (Get-Item -LiteralPath $target).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) {
        throw "Cannot update unexpected folder: $target"
    }
    try {
        [IO.Directory]::Move($target, $backup)
    } catch [System.UnauthorizedAccessException], [System.IO.IOException] {
        # A loaded WebView2 loader can lock the directory. Keep identical dependencies in place.
        $changes = @("$plugin.dll", 'QuickLook.Plugin.Metadata.config')
        foreach ($item in Get-ChildItem -LiteralPath $staging -Recurse -File) {
            $relative = $item.FullName.Substring($staging.Length + 1)
            if ($relative -in $changes) { continue }
            $installed = Join-Path $target $relative
            if (!(Test-Path -LiteralPath $installed -PathType Leaf) -or
                (Get-FileHash -LiteralPath $installed).Hash -ne (Get-FileHash -LiteralPath $item.FullName).Hash) {
                throw 'Dependencies changed. Exit QuickLook before updating.'
            }
        }
        New-Item -ItemType Directory -Path $backup | Out-Null
        $updated = @()
        try {
            foreach ($name in $changes) {
                $live = Join-Path $target $name
                [IO.File]::Move($live, (Join-Path $backup $name))
                $updated += $name
                [IO.File]::Move((Join-Path $staging $name), $live)
            }
        } catch {
            foreach ($name in $updated) {
                $live = Join-Path $target $name
                if (Test-Path -LiteralPath $live) { [IO.File]::Move($live, (Join-Path $staging $name)) }
                [IO.File]::Move((Join-Path $backup $name), $live)
            }
            throw
        }
        Write-Host "Previous files: $backup"
        Write-Host "Updated: $target. Restart QuickLook to load MarkdownViewerPlus."
        $temp = Get-Item -LiteralPath $staging
        if ($temp.Parent.FullName -eq $parent -and $temp.Name.StartsWith("$plugin.new-") -and !$temp.LinkType) {
            Remove-Item -LiteralPath $temp.FullName -Recurse -Force -ErrorAction Continue
        }
        return
    }
    Write-Host "Previous version: $backup"
}
try {
    [IO.Directory]::Move($staging, $target)
} catch {
    if ((Test-Path -LiteralPath $backup) -and !(Test-Path -LiteralPath $target)) {
        [IO.Directory]::Move($backup, $target)
    }
    throw
}
Write-Host "Installed: $target"
Write-Host 'Restart QuickLook to load MarkdownViewerPlus.'
