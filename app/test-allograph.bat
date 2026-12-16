<# : allograph tests - a batch launcher and a PowerShell script in one file
@echo off
setlocal
rem cmd runs these lines; PowerShell reads them as a comment and runs the rest.
set "MS_BAT=%~f0"
set "MS_ARG1=%~1"
set "MS_ARG2=%~2"
set "MS_ARG3=%~3"
set "MS_ARG4=%~4"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Expression ([System.IO.File]::ReadAllText($env:MS_BAT))"
exit /b %ERRORLEVEL%
#>

# Copyright (C) 2026 Konstantinos Mavridis - SPDX-License-Identifier: AGPL-3.0-only
#
# Runs the regression tests in app\tests\allograph.tests.js on the built page: opened from
# disk, with no network, in Microsoft Edge (or Firefox) without a window and with a new profile.
#
#   app\test-allograph.bat                  all tests
#   app\test-allograph.bat export           only tests with "export" in their name
#   app\test-allograph.bat page.html        another page; a filter can go before or after it
#   app\test-allograph.bat export firefox     in Firefox, which the runner can drive too; the tests
#                                           were written in Edge and have not been tried there
#   app\test-allograph.bat suites           all tests, every suite at once and each in a browser
#                                           of its own: the quick way on one computer
#   app\test-allograph.bat suite:files      only the suite "files" (with a filter: its tests
#                                           that the filter leaves)
#   app\test-allograph.bat names            only says which suites there are, as JSON
#
# The tests file puts each test in a suite by what it is about (SUITES there). On GitHub each
# suite is a job of its own, named for it.
#
# With ALLOGRAPH_EVIDENCE=file.json, every connection that the browser tries to make is recorded
# as well, and one that a test doesn't expect is a failure.
#
# Each test starts in a fresh page with nothing saved; a test with several steps reloads the
# page between them. This script only opens pages and collects results, over Edge's DevTools
# connection or Firefox's WebDriver BiDi; what is tested is all in the JavaScript file.
#
# Keep this file plain ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$app = [System.IO.Path]::GetDirectoryName($env:MS_BAT)
$page = [System.IO.Path]::Combine($app, 'dist\allograph.html')
$filter = ''
$browser = 'edge'
$suite = ''          # the one suite of the tests that this run takes; '': every test
$together = $false   # or it starts every suite at once, each as a run of its own
$names = $false      # or it only says which suites there are
foreach ($argument in @($env:MS_ARG1, $env:MS_ARG2, $env:MS_ARG3, $env:MS_ARG4)) {
    if (@('edge', 'firefox') -contains $argument) { $browser = $argument.ToLower() }
    elseif ($argument -match '^suite:(.+)$') { $suite = $Matches[1].ToLower() }
    elseif ($argument -eq 'suites') { $together = $true }
    elseif ($argument -eq 'names') { $names = $true }
    elseif ($argument -match '\.html?$') { $page = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine((Get-Location).ProviderPath, $argument)) }
    elseif ($argument) { $filter = $argument }
}
$stepTimeout = 240000   # milliseconds; the tests give up on their own much sooner

function Stop-Tests([string]$message) {
    Write-Host "Tests could not run: $message" -ForegroundColor Red
    exit 2
}

# The suites, as the tests file names them. They are read from its text, so that they are known
# before a browser is started: to start one for each, and for GitHub to make a job of each.
function Get-Suites {
    $text = [System.IO.File]::ReadAllText([System.IO.Path]::Combine($app, 'tests\allograph.tests.js'), $utf8)
    $list = [regex]::Match($text, '(?s)\n  const SUITES = \[(.*?)\n  \];')
    $found = @([regex]::Matches($list.Groups[1].Value, "\{ id: '([a-z][a-z-]*)', label: '([A-Za-z][A-Za-z ,]*)', of: \[") | ForEach-Object { [ordered]@{ id = $_.Groups[1].Value; label = $_.Groups[2].Value } })
    if (-not $list.Success -or -not $found) { Stop-Tests 'app\tests\allograph.tests.js names no suites (const SUITES)' }
    # One that is written in another way would be left out, and its tests with it.
    $written = [regex]::Matches($list.Groups[1].Value, '\bid:').Count
    if ($written -ne $found.Count) { Stop-Tests "app\tests\allograph.tests.js has $written suites, and $($found.Count) of them are written as this script reads them: { id: 'name', label: 'Words', of: [...] }" }
    return $found
}
if ($names) {
    Write-Host (ConvertTo-Json -InputObject @(Get-Suites) -Compress)
    exit 0
}

if (-not (Test-Path -LiteralPath $page -PathType Leaf)) { Stop-Tests "there is no $page; run app\build-allograph.bat first" }
$name = @{ edge = 'Microsoft Edge'; firefox = 'Firefox' }[$browser]
$places = @{
    edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe")
    firefox = @("$env:ProgramFiles\Mozilla Firefox\firefox.exe", "${env:ProgramFiles(x86)}\Mozilla Firefox\firefox.exe", "$env:LOCALAPPDATA\Mozilla Firefox\firefox.exe")
}[$browser]
$program = $places | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $program) { Stop-Tests "$name was not found" }
$evidence = $env:ALLOGRAPH_EVIDENCE
$failures = New-Object System.Collections.Generic.List[string]

# One test's line, and under it what failed in it and what it measured.
function Write-Test([string]$title, [int]$count, $failed, $notes, [double]$seconds) {
    $line = '{0} ({1} check{2}, {3:0.0} s)' -f $title, $count, $(if ($count -eq 1) { '' } else { 's' }), $seconds
    if ($failed) {
        Write-Host "  FAILED  $line" -ForegroundColor Red
        foreach ($text in $failed) { Write-Host "            $text" -ForegroundColor Red; $failures.Add("$title > $text")
            # GitHub shows this on the page of the run, to people who are not signed in as well.
            if ($env:GITHUB_ACTIONS) { Write-Host "::error title=$title::$($text -replace '%', '%25' -replace '\r?\n', '%0A')" }
        }
    } else { Write-Host "  ok      $line" }
    foreach ($text in $notes) { Write-Host "            $text" }   # what was measured
}

# ---- Every suite at once. Each is a run of this script of its own, with its own browser and
# profile, so they share nothing but the processor. Each writes what a test gave to a file, a line
# a test, and this run prints the lines as they come, adds them up, and says at the end what each
# suite came to.
if ($together) {
    if ($suite) { Stop-Tests "suites runs every suite, and suite:$suite only that one: give one of the two" }
    if ($evidence) { Stop-Tests 'ALLOGRAPH_EVIDENCE records one run: give it one suite, such as suite:files, or none' }
    $suites = @(Get-Suites)
    $work = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "allograph-suites-$PID")
    [void][System.IO.Directory]::CreateDirectory($work)
    $clock = [System.Diagnostics.Stopwatch]::StartNew()
    $checks = 0
    $stopped = $null
    $runs = @()
    try {
        $env:MS_ARG2 = $page
        $env:MS_ARG3 = $filter
        $env:MS_ARG4 = $browser
        foreach ($one in $suites) {
            $env:MS_ARG1 = "suite:$($one.id)"
            $env:ALLOGRAPH_SUITE_LOG = "$work\$($one.id).log"
            $command = @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', 'Invoke-Expression ([System.IO.File]::ReadAllText($env:MS_BAT))')
            $process = Start-Process -FilePath 'powershell.exe' -ArgumentList $command -PassThru -WindowStyle Hidden -RedirectStandardOutput "$work\$($one.id).out" -RedirectStandardError "$work\$($one.id).err"
            [void]$process.Handle   # asked for now, or Windows PowerShell can't say later how the run ended
            $runs += @{ suite = $one.id; process = $process; log = "$work\$($one.id).log"; out = "$work\$($one.id).out"; seen = 0; tests = 0; checks = 0; failed = 0; seconds = 0 }
        }
        $env:ALLOGRAPH_SUITE_LOG = ''
        do {
            $going = 0
            foreach ($run in $runs) {
                if (-not $run.process.HasExited) { $going++ } elseif (-not $run.seconds) { $run.seconds = [math]::Max(1, $clock.Elapsed.TotalSeconds) }
                $lines = @()
                try {
                    $stream = New-Object System.IO.FileStream($run.log, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                    try { $text = (New-Object System.IO.StreamReader($stream, $utf8)).ReadToEnd() } finally { $stream.Dispose() }
                    # A line that is still being written has no end yet: it waits for the next look.
                    $lines = @($text.Substring(0, $text.LastIndexOf("`n") + 1) -split "`n" | Where-Object { $_ })
                } catch { }   # no test of this suite has finished yet
                for (; $run.seen -lt $lines.Count; $run.seen++) {
                    $result = $lines[$run.seen] | ConvertFrom-Json
                    Write-Test $result.name $result.checks @($result.failed) @($result.notes) $result.seconds
                    $checks += $result.checks
                    $run.tests++
                    $run.checks += $result.checks
                    $run.failed += @($result.failed).Count
                }
            }
            if ($going) { Start-Sleep -Milliseconds 200 }
        } while ($going)
        foreach ($run in $runs) {
            $run.process.WaitForExit()
            if (@(0, 1) -contains $run.process.ExitCode) { continue }   # 1: a check failed, and its line said so
            $said = ''
            try { $said = "$(@([System.IO.File]::ReadAllLines($run.out) | Where-Object { $_.Trim() }) | Select-Object -Last 1)".Trim() } catch { }
            $stopped = "the suite `"$($run.suite)`" stopped early" + $(if ($said) { ": $($said -replace '^Tests could not run: ', '')" } else { '' })
        }
    } catch {
        $stopped = "$_"
    } finally {
        foreach ($run in $runs) { if (-not $run.process.HasExited) { & cmd.exe /c "taskkill /PID $($run.process.Id) /T /F >nul 2>&1" } }
        for ($try = 0; (Test-Path -LiteralPath $work) -and $try -lt 20; $try++) {
            Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
            if (Test-Path -LiteralPath $work) { Start-Sleep -Milliseconds 250 }
        }
    }
    if ($stopped) { Stop-Tests $stopped }
    # What each suite came to, and how long it took beside the others.
    foreach ($run in $runs) {
        $line = '  {0,-10} {1,3} test{2} {3,4} checks {4,4:0} s{5}' -f $run.suite, $run.tests, $(if ($run.tests -eq 1) { ' ' } else { 's' }), $run.checks, $run.seconds, $(if ($run.failed) { "   $($run.failed) failed" } else { '' })
        if ($run.failed) { Write-Host $line -ForegroundColor Red } else { Write-Host $line }
    }
    $time = '{0:0} s' -f $clock.Elapsed.TotalSeconds
    if ($failures.Count) {
        Write-Host "$($failures.Count) of $checks checks failed in $time, in $($runs.Count) suites at once." -ForegroundColor Red
        exit 1
    }
    Write-Host "All $checks checks passed in $time, in $($runs.Count) suites at once: $page" -ForegroundColor Green
    exit 0
}
# ---- What the page asks for, as the browser reports it, and whether the browser refused it itself.
$script:asked = [ordered]@{}
function Watch-Event($message) {
    $p = $message.params
    if ($message.method -eq 'Network.requestWillBeSent') { $id = $p.requestId; $url = $p.request.url }
    elseif ($message.method -eq 'network.beforeRequestSent') { $id = $p.request.request; $url = $p.request.url }
    elseif ($message.method -eq 'Network.loadingFailed' -and $p.blockedReason -eq 'csp' -and $script:asked.Contains("$($p.requestId)")) { $script:asked["$($p.requestId)"].refused = $true; return }
    elseif ($message.method -eq 'network.fetchError' -and $p.errorText -match 'CSP|BLOCKED' -and $script:asked.Contains("$($p.request.request)")) { $script:asked["$($p.request.request)"].refused = $true; return }
    else { return }
    if ("$url" -match '^(data|blob|file|about|chrome|resource|moz-extension):') { return }
    $script:asked["$id"] = @{ url = "$url"; refused = $false }
}

# ---- The recorder: a proxy that the browser has to send everything through. It writes down what is
# asked for and answers that there is no connection, so nothing gets further than this computer.
$script:recorder = $null
function Start-Recorder {
    $listener = New-Object System.Net.Sockets.TcpListener ([System.Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $log = New-Object 'System.Collections.Concurrent.ConcurrentQueue[string]'
    $shell = [PowerShell]::Create()
    [void]$shell.AddScript({
        param($listener, $log)
        while ($true) {
            try { $client = $listener.AcceptTcpClient() } catch { return }
            try {
                $client.ReceiveTimeout = 3000
                $stream = $client.GetStream()
                $buffer = New-Object byte[] 2048
                $count = $stream.Read($buffer, 0, $buffer.Length)
                $line = ([System.Text.Encoding]::ASCII.GetString($buffer, 0, $count) -split "`r`n")[0]
                if ($line) { $log.Enqueue($line) }
                $answer = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 502 No connection`r`nContent-Length: 0`r`nConnection: close`r`n`r`n")
                $stream.Write($answer, 0, $answer.Length)
            } catch { $log.Enqueue('a connection that sent nothing') } finally { $client.Close() }
        }
    }).AddArgument($listener).AddArgument($log)
    [void]$shell.BeginInvoke()
    $script:recorder = @{ listener = $listener; log = $log; shell = $shell; port = $listener.LocalEndpoint.Port }
}
# The places asked for since the last time, from lines such as "CONNECT example.com:443 HTTP/1.1"
# or "GET http://example.com/a HTTP/1.1".
function Read-Recorder {
    $line = $null
    $found = @()
    while ($script:recorder.log.TryDequeue([ref]$line)) {
        $address = ($line -split ' ')[1]
        $found += $(if ($line -match '^CONNECT ') { $address -replace ':443$', '' } elseif ($address -match '^https?://([^/]+)') { $Matches[1] } else { $line })
    }
    return $found
}

# ---- The connection to the browser: one JSON message each way per command, with events in between.
$script:socket = $null
$script:lastId = 0
function Receive-Message([int]$timeout) {
    $buffer = New-Object byte[] 65536
    $stream = New-Object System.IO.MemoryStream
    do {
        $task = $script:socket.ReceiveAsync((New-Object System.ArraySegment[byte] -ArgumentList @(,$buffer)), [System.Threading.CancellationToken]::None)
        if (-not $task.Wait($timeout)) { throw "$name did not answer in time" }
        if ($task.Result.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) { throw "$name closed the connection" }
        $stream.Write($buffer, 0, $task.Result.Count)
    } until ($task.Result.EndOfMessage)
    return $utf8.GetString($stream.ToArray()) | ConvertFrom-Json
}
function Invoke-Browser([string]$method, [hashtable]$params = @{}, [int]$timeout = 30000) {
    $script:lastId++
    $id = $script:lastId
    $bytes = $utf8.GetBytes((@{ id = $id; method = $method; params = $params } | ConvertTo-Json -Compress -Depth 8))
    $sent = $script:socket.SendAsync((New-Object System.ArraySegment[byte] -ArgumentList @(,$bytes)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [System.Threading.CancellationToken]::None)
    if (-not $sent.Wait($timeout)) { throw "$name did not take a command in time" }
    while ($true) {
        $message = Receive-Message $timeout
        if ($message.method -eq 'Inspector.targetCrashed') { throw 'the page crashed' }
        if ($message.id -eq $id) {
            if ($message.type -eq 'error') { throw "${method}: $($message.error) $($message.message)" }
            if ($message.error) { throw "${method}: $($message.error.message)" }
            return $message.result
        }
        if ($evidence -and $message.method) { Watch-Event $message }
    }
}

# ---- What a test run needs from a browser, for each of the two.
$script:context = $null   # Firefox's name for the tab
function Invoke-Script([string]$expression, [int]$timeout = 30000) {
    if ($browser -eq 'edge') {
        $answer = Invoke-Browser 'Runtime.evaluate' @{ expression = $expression; awaitPromise = $true; returnByValue = $true } $timeout
        if ($answer.exceptionDetails) { throw "the test script failed: $($answer.exceptionDetails.exception.description)" }
        return $answer.result.value
    }
    $answer = Invoke-Browser 'script.evaluate' @{ expression = $expression; target = @{ context = $script:context }; awaitPromise = $true } $timeout
    if ($answer.type -eq 'exception') { throw "the test script failed: $($answer.exceptionDetails.text)" }
    return $answer.result.value
}
function Reset-Page {
    if ($browser -eq 'edge') { [void](Invoke-Browser 'Page.reload') }
    else { [void](Invoke-Browser 'browsingContext.reload' @{ context = $script:context; wait = 'none' }) }
}
function Open-Page([string]$file, [string]$address) {
    $url = ([Uri]$file).AbsoluteUri + $address
    if ($browser -eq 'edge') {
        $opened = Invoke-Browser 'Page.navigate' @{ url = $url }
        if ($opened.errorText) { throw "the page could not be opened: $($opened.errorText)" }
    } else { [void](Invoke-Browser 'browsingContext.navigate' @{ context = $script:context; url = $url; wait = 'none' }) }
}
function Connect-Browser([string]$address) {
    $script:socket = New-Object System.Net.WebSockets.ClientWebSocket
    if (-not $script:socket.ConnectAsync([Uri]$address, [System.Threading.CancellationToken]::None).Wait(30000)) { throw "the connection to $name did not open" }
}
# Some tests use more tabs than the first one. Each has a connection (Edge) or a name (Firefox) of its own.
$script:tabs = @{}
$script:tab = 'A'
function Select-Tab([string]$tab) {
    if ($script:tab -ceq $tab) { return }
    $script:tab = $tab
    if ($browser -eq 'edge') { $script:socket = $script:tabs[$tab]; [void](Invoke-Browser 'Page.bringToFront') }
    else { $script:context = $script:tabs[$tab]; [void](Invoke-Browser 'browsingContext.activate' @{ context = $script:context }) }
}
function New-Tab([string]$tab) {
    $script:tabs[$script:tab] = $(if ($browser -eq 'edge') { $script:socket } else { $script:context })
    if ($browser -eq 'edge') {
        $target = Invoke-RestMethod -Method Put "http://127.0.0.1:$script:port/json/new?about:blank"
        Connect-Browser $target.webSocketDebuggerUrl
        $script:tabs[$tab] = $script:socket
        $script:tab = $tab
        [void](Invoke-Browser 'Page.enable')
        if ($evidence) { [void](Invoke-Browser 'Network.enable') }
        [void](Invoke-Browser 'Page.addScriptToEvaluateOnNewDocument' @{ source = $script:testScript })
    } else {
        $script:context = (Invoke-Browser 'browsingContext.create' @{ type = 'tab' }).context
        $script:tabs[$tab] = $script:context
        $script:tab = $tab
    }
}
# Closes a tab as a user does. The first one stays, with an empty page: the browser would end with it.
function Close-Tab([string]$tab, [string]$blank) {
    Select-Tab $tab
    if ($tab -ceq 'A') { Open-Page $blank '?closed'; [void](Get-Answer "location.search === '?closed' && document.readyState === 'complete'" "'true'"); return }
    if ($browser -eq 'edge') {
        $closing = $script:socket
        try { [void](Invoke-Browser 'Page.close') } catch { }
        # The connection ends once the page is gone.
        for ($try = 0; $closing.State -eq 'Open' -and $try -lt 50; $try++) { try { [void](Invoke-Browser 'Runtime.evaluate' @{ expression = '1' } 2000) } catch { break }; Start-Sleep -Milliseconds 50 }
        $closing.Dispose()
    } else { [void](Invoke-Browser 'browsingContext.close' @{ context = $script:context }) }
    $script:tabs.Remove($tab)
    $script:tab = ''
    Select-Tab 'A'
}

# Starts the browser with a new, empty profile: no cache, no settings, no extensions.
function Start-Browser([string]$work, [string]$tests) {
    $script:testScript = $tests
    $common = @{ FilePath = $program; PassThru = $true; WindowStyle = 'Hidden'; RedirectStandardOutput = "$work\out.log"; RedirectStandardError = "$work\err.log" }
    [void][System.IO.Directory]::CreateDirectory("$work\profile")
    if ($browser -eq 'edge') {
        # All names lead nowhere; with a recorder, everything goes there instead, also what is on this computer.
        $network = $(if ($evidence) { @("--proxy-server=127.0.0.1:$($script:recorder.port)", '--proxy-bypass-list="<-loopback>"', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-pings') } else { @('--host-resolver-rules="MAP * ~NOTFOUND"') })
        $script:process = Start-Process @common -ArgumentList (@('--headless=new', '--disable-gpu', '--no-first-run') + $network + @('--window-size=1280,800',
            '--remote-debugging-port=0', "--user-data-dir=`"$work\profile`"", 'about:blank'))
        $portFile = "$work\profile\DevToolsActivePort"
    } else {
        $port = $(if ($evidence) { $script:recorder.port } else { 9 })   # nothing listens on port 9
        $settings = [ordered]@{
            'network.proxy.type' = 1; 'network.proxy.http' = '"127.0.0.1"'; 'network.proxy.http_port' = $port; 'network.proxy.ssl' = '"127.0.0.1"'; 'network.proxy.ssl_port' = $port
            'network.proxy.no_proxies_on' = '""'; 'network.proxy.allow_hijacking_localhost' = 'true'; 'network.proxy.failover_direct' = 'false'
            'browser.shell.checkDefaultBrowser' = 'false'; 'browser.startup.homepage_override.mstone' = '"ignore"'; 'datareporting.policy.dataSubmissionEnabled' = 'false'
            'app.update.enabled' = 'false'; 'app.normandy.enabled' = 'false'; 'toolkit.telemetry.reportingpolicy.firstRun' = 'false'; 'network.captive-portal-service.enabled' = 'false'
            'network.connectivity-service.enabled' = 'false'; 'browser.safebrowsing.downloads.remote.enabled' = 'false'; 'extensions.getAddons.cache.enabled' = 'false'
        }
        [System.IO.File]::WriteAllLines("$work\profile\user.js", [string[]]@($settings.Keys | ForEach-Object { "user_pref(`"$_`", $($settings[$_]));" }))
        $script:process = Start-Process @common -ArgumentList '--headless', '--no-remote', '--width', '1280', '--height', '800', '--remote-debugging-port', '0', '--profile', "`"$work\profile`"", 'about:blank'
        $portFile = "$work\profile\WebDriverBiDiServer.json"
    }
    $port = $null
    for ($try = 0; -not $port -and $try -lt 600; $try++) {
        if ($script:process.HasExited) { throw "$name ended as soon as it started" }
        try {
            $port = $(if ($browser -eq 'edge') { @([System.IO.File]::ReadAllLines($portFile))[0] } else { ([System.IO.File]::ReadAllText($portFile) | ConvertFrom-Json).ws_port })
        } catch { }
        if (-not $port) { Start-Sleep -Milliseconds 100 }
    }
    if (-not $port) { throw "$name did not open its connection for tests" }
    $script:port = $port
    if ($browser -eq 'edge') {
        $target = $null
        for ($try = 0; -not $target -and $try -lt 50; $try++) {
            # Edge can name its port a moment before it listens there.
            try { $target = @(Invoke-RestMethod "http://127.0.0.1:$port/json/list" | ForEach-Object { $_ }) | Where-Object { $_.type -eq 'page' } | Select-Object -First 1 } catch { }
            if (-not $target) { Start-Sleep -Milliseconds 100 }
        }
        if (-not $target) { throw 'Edge has no page to test in' }
        Connect-Browser $target.webSocketDebuggerUrl
        $script:version = (Invoke-Browser 'Browser.getVersion').product -replace '^.*/', ''
        [void](Invoke-Browser 'Page.enable')
        if ($evidence) { [void](Invoke-Browser 'Network.enable') }
        [void](Invoke-Browser 'Page.addScriptToEvaluateOnNewDocument' @{ source = $tests })
    } else {
        Connect-Browser "ws://127.0.0.1:$port/session"
        $script:version = (Invoke-Browser 'session.new' @{ capabilities = @{} }).capabilities.browserVersion
        $script:context = @((Invoke-Browser 'browsingContext.getTree').contexts)[0].context
        if ($evidence) { [void](Invoke-Browser 'session.subscribe' @{ events = @('network.beforeRequestSent', 'network.fetchError') }) }
        [void](Invoke-Browser 'script.addPreloadScript' @{ functionDeclaration = "() => {`n$tests`n}" })
    }
}

# Returns what `expression` gives in the page that has just been opened or reloaded. It waits for
# `condition`, so a page that is still closing can't answer for the new one.
function Get-Answer([string]$condition, [string]$expression) {
    $guarded = "window.allographTests && $condition ? $expression : 'not yet'"
    for ($try = 0; $try -lt 200; $try++) {
        $answer = $null
        try { $answer = Invoke-Script $guarded $stepTimeout }
        catch { if ("$_" -notmatch 'context|navigated|Promise was collected|no such frame|destroyed|AbortError|document unload') { throw } }
        if ($answer -and $answer -cne 'not yet') { return $answer | ConvertFrom-Json }
        Start-Sleep -Milliseconds 50
    }
    $state = Invoke-Script "location.search + location.hash + (window.allographTests ? '' : ', where the test script did not run to its end')"
    throw "the page did not get to $condition; it is at $state"
}
$work = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "allograph-test-$PID")
[void][System.IO.Directory]::CreateDirectory($work)
$script:process = $null
$script:version = ''
$stopped = $null
$checks = 0
$records = New-Object System.Collections.Generic.List[object]
$fromBrowser = New-Object System.Collections.Generic.List[string]   # what the browser asked for on its own account
$clock = [System.Diagnostics.Stopwatch]::StartNew()
try {
    if ($evidence) { Start-Recorder }
    Start-Browser $work ([System.IO.File]::ReadAllText([System.IO.Path]::Combine($app, 'tests\allograph.tests.js'), $utf8))

    # An empty page, also from disk, shares the editor's storage: it is where each test's draft is
    # put in place. The test script can't do that as the editor's page opens. That is so early that
    # the browser can give it storage that is empty and isn't kept.
    $blank = "$work\blank.html"
    [System.IO.File]::WriteAllText($blank, '<!doctype html><title>Between tests</title>', $utf8)
    Open-Page $blank '?list'
    $all = @((Get-Answer "location.search === '?list'" 'allographTests.list()') | ForEach-Object { $_ })
    $chosen = @($all | Where-Object { -not $filter -or $_.name.IndexOf($filter, [StringComparison]::OrdinalIgnoreCase) -ge 0 })
    if (-not $chosen) { throw "no test has `"$filter`" in its name" }
    # A suite takes the tests that the page puts in it. A test in a suite that this script did not
    # read from the tests file would be run by none of the runs that take one suite each.
    $known = @(Get-Suites | ForEach-Object { $_.id })
    $astray = @($all | Where-Object { $known -notcontains $_.suite } | Select-Object -First 1)
    if ($astray) { throw "the test `"$($astray[0].name)`" is in the suite `"$($astray[0].suite)`", which is not among $($known -join ', ')" }
    if ($suite) {
        if ($known -notcontains $suite) { throw "there is no suite `"$suite`": the suites are $($known -join ', ')" }
        $chosen = @($chosen | Where-Object { $_.suite -eq $suite })
    }
    foreach ($test in $chosen) {
        $started = $clock.ElapsedMilliseconds
        $count = 0
        $failed = @()
        $notes = @()
        $script:asked = [ordered]@{}
        if ($evidence) { Read-Recorder | ForEach-Object { $fromBrowser.Add($_) } }
        Open-Page $blank "?before=$($test.index)"
        [void](Get-Answer "location.search === '?before=$($test.index)' && document.readyState === 'complete'" "allographTests.prepare($($test.index))")
        $open = @()   # the tabs that have the page open
        for ($step = 0; $step -lt $test.steps -and -not $failed; $step++) {
            $plan = @($test.plan)[$step]
            if ($plan.close) { Close-Tab $plan.close $blank; $open = @($open | Where-Object { $_ -cne $plan.close }); continue }
            $isNew = $open -cnotcontains $plan.tab
            if ($plan.tab -cne 'A' -and -not $script:tabs.ContainsKey($plan.tab)) { New-Tab $plan.tab } else { Select-Tab $plan.tab }
            if ($isNew) { Open-Page $page "?test=$($test.index)#step-$step"; $open += $plan.tab }
            elseif (-not $plan.stay) {
                # A new hash makes a new entry in the history; the page keeps what it noted in the one before.
                [void](Invoke-Script "{ const noted = history.state; location.hash = 'step-$step'; history.replaceState(noted, ''); }")
                Reset-Page
            }
            $isThere = "location.search === '?test=$($test.index)'" + $(if ($plan.stay -and -not $isNew) { '' } else { " && allographTests.step === $step" })
            foreach ($result in @((Get-Answer $isThere "allographTests.run($step)") | ForEach-Object { $_ })) {
                $count++
                if ($result.error) { $failed += "$($result.name): $($result.error)" }
                if ($result.note) { $notes += "$($result.name): $($result.note)" }
            }
        }
        foreach ($left in @($script:tabs.Keys | Where-Object { $_ -cne 'A' })) { Close-Tab $left $blank }
        Select-Tab 'A'
        if ($evidence) {
            [void](Invoke-Script '1')   # once this is answered, all that came before it has been reported
            $requests = @($script:asked.Values)
            $went = @($requests | Where-Object { -not $_.refused } | ForEach-Object { $_.url } | Select-Object -Unique)
            $refused = @($requests | Where-Object { $_.refused } | ForEach-Object { $_.url } | Select-Object -Unique)
            # Workers don't report to the page, but the recorder sees them too. All made-up names end in .invalid.
            $hosts = @($went | ForEach-Object { ([Uri]$_).Authority })
            $out = @()
            foreach ($place in @(Read-Recorder)) { if ($hosts -contains $place -or $place -match '\.invalid(:\d+)?$') { $out += $place } else { $fromBrowser.Add($place) } }
            $out = @($out | Select-Object -Unique)
            $count++
            if ($test.network -eq 'let in') {
                # This one shows that the recorders work: both have to see the image that was let in.
                if (-not ($went -match 'ext\.invalid') -or $out -notcontains 'ext.invalid') { $failed += "the connection that was let in was not recorded: the page asked for '$($went -join ', ')', and the recorder saw '$($out -join ', ')'" }
            } else {
                if ($went) { $failed += "it asked for $($went -join ', ')" }
                if ($out) { $failed += "it tried to connect to $($out -join ', ')" }
                if ($refused -and $test.network -ne 'refused') { $failed += "it asked for $($refused -join ', '), which the browser refused" }
            }
            $records.Add([ordered]@{ test = $test.name; checks = $count; failed = @($failed); expected = $(if ($test.network) { $test.network } else { 'nothing' }); connections = @($out); requests = @($went); refused = @($refused) })
        }
        $checks += $count
        $time = ($clock.ElapsedMilliseconds - $started) / 1000
        Write-Test $test.name $count $failed $notes $time
        # For the run that started this one as a suite of the tests: it prints the line again.
        if ($env:ALLOGRAPH_SUITE_LOG) {
            $result = [ordered]@{ name = $test.name; checks = $count; failed = @($failed); notes = @($notes); seconds = $time }
            [System.IO.File]::AppendAllText($env:ALLOGRAPH_SUITE_LOG, (($result | ConvertTo-Json -Compress -Depth 4) + "`n"), $utf8)
        }
    }
} catch {
    $stopped = "$_"
} finally {
    if ($script:socket) {
        try { [void](Invoke-Browser $(if ($browser -eq 'edge') { 'Browser.close' } else { 'browser.close' }) @{} 5000) } catch { }
        $script:socket.Dispose()
    }
    if ($script:process -and -not $script:process.WaitForExit(10000)) { & cmd.exe /c "taskkill /PID $($script:process.Id) /T /F >nul 2>&1" }
    if ($script:recorder) {
        Read-Recorder | ForEach-Object { $fromBrowser.Add($_) }
        $script:recorder.listener.Stop()
        $script:recorder.shell.Dispose()
    }
    for ($try = 0; (Test-Path -LiteralPath $work) -and $try -lt 20; $try++) {
        Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $work) { Start-Sleep -Milliseconds 250 }
    }
}
if ($stopped) { Stop-Tests $stopped }
if ($evidence) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $hash = ([System.BitConverter]::ToString($sha.ComputeHash([System.IO.File]::ReadAllBytes($page))) -replace '-', '').ToLower()
    $result = [ordered]@{
        page = [System.IO.Path]::GetFileName($page); sha256 = $hash; date = [DateTime]::UtcNow.ToString('yyyy-MM-dd HH:mm') + ' UTC'
        browser = $name; version = "$script:version"; system = "Windows $([System.Environment]::OSVersion.Version)"; checks = $checks; failures = $failures.Count
        tests = @($records.ToArray()); browsersOwn = @($fromBrowser | Sort-Object -Unique)
    }
    [System.IO.File]::WriteAllText([System.IO.Path]::GetFullPath($evidence), ($result | ConvertTo-Json -Depth 8), $utf8)
}
$time = '{0:0} s' -f $clock.Elapsed.TotalSeconds
$which = $(if ($suite) { ", in the suite `"$suite`"" } else { '' })
if ($failures.Count) {
    Write-Host "$($failures.Count) of $checks checks failed in $time$which." -ForegroundColor Red
    exit 1
}
# On GitHub the number is said as a notice too, which can be read without signing in.
if ($env:GITHUB_ACTIONS) { Write-Host "::notice title=Tests::$checks checks passed$which" }
Write-Host "All $checks checks passed in $time${which}: $page" -ForegroundColor Green
exit 0
