<# : allograph build - a batch launcher and a PowerShell script in one file
@echo off
setlocal
rem cmd reads the first line as a label and runs these lines; PowerShell reads
rem everything up to the end of this part as a comment and runs the rest.
rem (So this part must not contain the comment-closing marker anywhere else.)
set "MS_BAT=%~f0"
set "MS_ARG1=%~1"
set "MS_ARG2=%~2"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Expression ([System.IO.File]::ReadAllText($env:MS_BAT))"
exit /b %ERRORLEVEL%
#>

# Copyright (C) 2026 Konstantinos Mavridis - SPDX-License-Identifier: AGPL-3.0-only
#
# Makes app\dist\allograph.html: the editor with Mermaid,
# PlantUML's engine, Graphviz and draw.io's viewer inside it, in one file that
# needs no server, no network and no other files.
#
#   app\build-allograph.bat [output file]   download what is missing, then build
#   app\build-allograph.bat -FetchOnly      only download (and check) the engine files
#
# 1. Downloads the files listed in app\third-party\third-party.json into app\third-party\. They
#    are the builds that Mermaid, PlantUML, Viz.js and draw.io publish. Each must have exactly the
#    SHA-256 listed there; anything else is refused and not kept. Files that
#    are already there and match are kept, so later runs need no network.
#    Other files in app\third-party\ are left alone.
# 2. Puts app\src\allograph.css and app\src\allograph.js into app\src\allograph.html, in place
#    of the tags that load them, and each engine, gzipped and in Base64, under the
#    path the editor would load it from. The editor unpacks one when it is needed.
#    The license texts go into the page as well: LICENSE, and those of the libraries,
#    including the ones bundled inside them ("bundled_notices" in third-party.json,
#    for a library that doesn't publish them itself).
#
# The same sources give the same page: it holds no dates or random values.
# To change a version, edit app\third-party\third-party.json and the matching path in
# app\src\allograph.js (MERMAID_FILE for Mermaid, DRAWIO_FILES and DRAWIO_MERMAID_FILES for draw.io,
# PLANTUML_ENGINE and PLANTUML_EXTRAS for PlantUML, GRAPHVIZ_FILE for Graphviz); the build
# stops if the two disagree.
#
# Keep this file plain ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$sha256 = [System.Security.Cryptography.SHA256]::Create()

# When started with a double-click, keep the window open so the result can be read.
function Exit-Build([int]$code) {
    try {
        $cmd = Get-CimInstance Win32_Process -Filter "ProcessId=$((Get-CimInstance Win32_Process -Filter "ProcessId=$PID").ParentProcessId)"
        $starter = Get-CimInstance Win32_Process -Filter "ProcessId=$($cmd.ParentProcessId)"
        if ($starter.Name -eq 'explorer.exe') { & cmd.exe /c pause }
    } catch { }
    exit $code
}

function Stop-Build([string]$message) {
    Write-Host "Build failed: $message" -ForegroundColor Red
    # GitHub shows this on the page of the run, to people who are not signed in as well.
    if ($env:GITHUB_ACTIONS) { Write-Host "::error title=Build failed::$($message -replace '%', '%25' -replace '\r?\n', '%0A')" }
    Exit-Build 1
}

function Get-Sha256Hex([byte[]]$bytes) {
    return (($sha256.ComputeHash($bytes) | ForEach-Object { $_.ToString('x2') }) -join '')
}

function Read-Text([string]$path) {
    return ([System.IO.File]::ReadAllText($path, $utf8) -replace "`r`n?", "`n")
}

# Replaces text by position, never through a regex, so "$" in it stays as it is.
function Set-Once([string]$text, [string]$find, [string]$replacement, [string]$what) {
    $at = $text.IndexOf($find, [System.StringComparison]::Ordinal)
    if ($at -lt 0) { Stop-Build "app\src\allograph.html has no $what ($find)" }
    if ($text.IndexOf($find, $at + 1, [System.StringComparison]::Ordinal) -ge 0) { Stop-Build "app\src\allograph.html has more than one $what ($find)" }
    return $text.Substring(0, $at) + $replacement + $text.Substring($at + $find.Length)
}

$app = [System.IO.Path]::GetDirectoryName($env:MS_BAT)
$root = [System.IO.Path]::GetDirectoryName($app)
$thirdParty = [System.IO.Path]::Combine($app, 'third-party')
$out = [System.IO.Path]::Combine($app, 'dist\allograph.html')
$fetchOnly = $false
foreach ($arg in @($env:MS_ARG1, $env:MS_ARG2)) {
    if (-not $arg) { continue }
    if ($arg -ieq '-FetchOnly') { $fetchOnly = $true }
    elseif ($arg.StartsWith('-')) { Stop-Build "unknown option $arg (there is only -FetchOnly, or an output file)" }
    else { $out = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine((Get-Location).ProviderPath, $arg)) }
}

# ---- 1. Download ---------------------------------------------------------------

try {
    $manifest = Read-Text ([System.IO.Path]::Combine($thirdParty, 'third-party.json')) | ConvertFrom-Json
} catch {
    Stop-Build "app\third-party\third-party.json can't be read ($($_.Exception.Message))"
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$downloaded = 0
$kept = 0
foreach ($library in $manifest.libraries) {
    foreach ($entry in $library.files) {
        $name = "$($entry.file)"
        $expected = "$($entry.sha256)"
        if ($name -cnotmatch '^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$' -or $name -match '(^|/)\.\.?(/|$)') { Stop-Build "unexpected file name $name in third-party.json" }
        if ($expected -cnotmatch '^[0-9a-f]{64}$') { Stop-Build "$name has no SHA-256 in third-party.json" }
        if (-not "$($entry.url)".StartsWith('https://')) { Stop-Build "$name has no https:// address in third-party.json" }

        $target = [System.IO.Path]::Combine($thirdParty, $name.Replace('/', '\'))
        if (Test-Path -LiteralPath $target -PathType Leaf) {
            if ((Get-Sha256Hex ([System.IO.File]::ReadAllBytes($target))) -eq $expected) { $kept++; continue }
            Write-Host "  app/third-party/$name is not the pinned file; downloading it again." -ForegroundColor Yellow
        }
        # A server that is busy for a while is asked again: six times in all, over some two
        # minutes. One that doesn't answer at all is given up sooner, after its second two minutes.
        $bytes = $null
        $asking = [System.Diagnostics.Stopwatch]::StartNew()
        foreach ($wait in 2, 6, 12, 30, 60, 0) {
            try {
                $bytes = (Invoke-WebRequest -Uri "$($entry.url)" -UseBasicParsing -TimeoutSec 120).RawContentStream.ToArray()
                break
            } catch {
                if (-not $wait -or $asking.Elapsed.TotalSeconds -gt 150) { Stop-Build "could not download $($entry.url) ($($_.Exception.Message)). The first build needs an internet connection." }
                Write-Host "  $($entry.url) did not come ($($_.Exception.Message)); asking again in $wait s." -ForegroundColor Yellow
                Start-Sleep -Seconds $wait
            }
        }
        $got = Get-Sha256Hex $bytes
        if ($got -ne $expected) { Stop-Build "$($entry.url) has SHA-256 $got, not the pinned $expected, so it was refused." }
        [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($target))
        [System.IO.File]::WriteAllBytes("$target.tmp", $bytes)
        Move-Item -LiteralPath "$target.tmp" -Destination $target -Force
        Write-Host "  Downloaded app/third-party/$name"
        $downloaded++
    }
}
Write-Host "Engine files: $downloaded downloaded, $kept already there, all checked."
if ($fetchOnly) { Exit-Build 0 }

# ---- 2. Merge ------------------------------------------------------------------

function Read-Source([string]$name) {
    $path = [System.IO.Path]::Combine($app, "src\$name")
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { Stop-Build "app\src\$name is missing" }
    return (Read-Text $path)
}

# Text that would end an inline <style> or <script> early, or put the HTML parser
# into its escaped script state, must not be embedded.
function Assert-Inlinable([string]$text, [string]$name, [string]$tag) {
    foreach ($bad in "</$tag", '<!--') {
        if ($text.IndexOf($bad, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { Stop-Build "$name contains '$bad', which can't be embedded." }
    }
}

$page = Read-Source 'allograph.html'
$css = Read-Source 'allograph.css'
$js = Read-Source 'allograph.js'
Assert-Inlinable $css 'app\src\allograph.css' 'style'
Assert-Inlinable $js 'app\src\allograph.js' 'script'

# Every script the editor loads from app\third-party: Mermaid, draw.io's viewer, stencils, ELK layout and Mermaid converter, PlantUML's engine, themes and icons, and Graphviz.
$used = [regex]::Matches($js, "'\.\./third-party/([^']+)'") | ForEach-Object { $_.Groups[1].Value }
$engines = @($manifest.libraries | ForEach-Object { $_.files } | Where-Object { $_.use -eq 'engine' } | ForEach-Object { "$($_.file)" })
$difference = @(Compare-Object @($used) $engines)
if ($difference.Count) { Stop-Build "app\src\allograph.js (MERMAID_FILE, DRAWIO_FILES, DRAWIO_MERMAID_FILES, PLANTUML_ENGINE, PLANTUML_EXTRAS and GRAPHVIZ_FILE) and app\third-party\third-party.json name different engines: $(($difference | ForEach-Object { $_.InputObject }) -join ', ')" }

$packedEngines = @()
foreach ($name in $engines) {
    $bytes = [System.IO.File]::ReadAllBytes([System.IO.Path]::Combine($thirdParty, $name.Replace('/', '\')))
    $buffer = New-Object System.IO.MemoryStream
    $gzip = New-Object System.IO.Compression.GZipStream($buffer, [System.IO.Compression.CompressionLevel]::Optimal)
    $gzip.Write($bytes, 0, $bytes.Length)
    $gzip.Dispose()
    $packed = [Convert]::ToBase64String($buffer.ToArray())
    $packedEngines += "  <script type=`"text/plain`" data-engine=`"../third-party/$name`">$packed</script>"
    Write-Host ("  Embedded {0}: {1:N1} MB -> {2:N1} MB" -f $name, ($bytes.Length / 1MB), ($packed.Length / 1MB))
}

$notices = @('This page contains these libraries, unmodified:')
foreach ($library in $manifest.libraries) {
    foreach ($entry in ($library.files | Where-Object { $_.use -eq 'notice' })) {
        $text = Read-Text ([System.IO.Path]::Combine($thirdParty, "$($entry.file)".Replace('/', '\')))
        $notices += "==== $($library.name) $($library.version) ($($library.license)): $([System.IO.Path]::GetFileName("$($entry.file)")) ====`n`n$($text.Trim())"
    }
    if ($library.bundled_notices) {
        $path = [System.IO.Path]::Combine($thirdParty, "$($library.bundled_notices)")
        if (-not "$($library.bundled_notices)".Contains("$($library.version)")) { Stop-Build "$($library.bundled_notices) is not for $($library.name) $($library.version); see third-party.json" }
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { Stop-Build "app\third-party\$($library.bundled_notices) is missing" }
        $notices += "==== $($library.name) $($library.version): libraries bundled in it ====`n`n$((Read-Text $path).Trim())"
    }
}
$notice = $notices -join "`n`n"
Assert-Inlinable $notice 'a license text' 'script'

$licensePath = [System.IO.Path]::Combine($root, 'LICENSE')
if (-not (Test-Path -LiteralPath $licensePath -PathType Leaf)) { Stop-Build 'LICENSE is missing' }
$license = (Read-Text $licensePath).Trim("`n")
Assert-Inlinable $license 'LICENSE' 'script'

# The engines are most of the page, and the editor's script comes after them. While a browser is
# still fetching the page, its loading screen shows how far it has come: after each engine stands
# a call that says which share of the page is there by then (see allographLoading in the page).
$whole = $page.Length + $css.Length + $notice.Length + $license.Length + $js.Length
foreach ($block in $packedEngines) { $whole += $block.Length }
$come = $page.Length + $css.Length
$blocks = @()
foreach ($block in $packedEngines) {
    $come += $block.Length
    $blocks += $block
    $blocks += '  <script>allographLoading(' + ($come / $whole).ToString('0.###', [System.Globalization.CultureInfo]::InvariantCulture) + ')</script>'
}
$blocks += "  <script type=`"text/plain`" id=`"third-party-notices`">`n$notice`n</script>"
$blocks += "  <script type=`"text/plain`" id=`"license`">`n$license`n</script>"

$page = [regex]::Replace($page, '(?m)^  <!-- The engines load on demand: .*-->\n', '')
$page = Set-Once $page '  <!-- build:engines -->' ($blocks -join "`n") 'place for the engines'
$page = Set-Once $page '<link rel="stylesheet" href="allograph.css">' "<style>`n$($css.TrimEnd("`n"))`n  </style>" 'stylesheet link'

# Nothing in the page's own markup may still load a file (a new stylesheet, script or
# image needs a step here). Checked before the script goes in: code may hold such text.
$markup = [regex]::Replace($page, '(?s)<(script|style)\b[^>]*>.*?</\1>', { param($m) if ($m.Value -ceq '<script src="allograph.js"></script>') { '' } elseif ($m.Value -match '^<script[^>]*\ssrc=') { $m.Value } else { '' } })
# (Links are fine: they load nothing.)
$markup = [regex]::Replace($markup, '<a\s[^>]*>', '')
$left = [regex]::Match($markup, '(?i)\s(src|href)="(?!data:|#)[^"]*"')
if ($left.Success) { Stop-Build "app\src\allograph.html still loads a file after the merge: $($left.Value.Trim())" }

$page = Set-Once $page '<script src="allograph.js"></script>' "<script>`n$($js.TrimEnd("`n"))`n  </script>" 'script tag'
$page = Set-Once $page '<html' "<!-- Built by app/build-allograph.bat from app/src/. Don't edit this file: change the files in app/src/ and build again. -->`n<html" 'html tag'

$pageBytes = $utf8.GetBytes($page)
[void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($out))
# Windows keeps a file's existing capitalisation when it is overwritten in place, so the
# page is written beside the target and moved over it: the name always ends up as given.
[System.IO.File]::WriteAllBytes("$out.tmp", $pageBytes)
Move-Item -LiteralPath "$out.tmp" -Destination $out -Force
Write-Host ("Wrote {0} ({1:N1} MB)" -f $out, ($pageBytes.Length / 1MB)) -ForegroundColor Green
Write-Host "  SHA-256 $(Get-Sha256Hex $pageBytes)"
Exit-Build 0
