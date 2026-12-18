<# : allograph check - a batch launcher and a PowerShell script in one file
@echo off
setlocal
rem cmd runs these lines; PowerShell reads them as a comment and runs the rest.
set "MS_BAT=%~f0"
set "MS_ARG1=%~1"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Expression ([System.IO.File]::ReadAllText($env:MS_BAT))"
exit /b %ERRORLEVEL%
#>

# Copyright (C) 2026 Konstantinos Mavridis - SPDX-License-Identifier: AGPL-3.0-only
#
# Checks the built page the way people use it: opened from disk, with no network.
# Mermaid must draw the starting diagram, draw.io's viewer
# must draw a draw.io file that uses a stencil shape, PlantUML's engine must
# draw a PlantUML diagram, and one that includes a part of its standard library,
# Graphviz must draw a graph, D2 must draw a diagram, and an ArchiMate model,
# a UML model and a BPMN diagram must each be drawn.
#
#   app\check-allograph.bat [page]   (default: app\dist\allograph.html)
#
# It needs Microsoft Edge, which runs without a window. The release workflow
# (.github\workflows\release.yml) runs this before it makes a release.
#
# Keep this file plain ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$app = [System.IO.Path]::GetDirectoryName($env:MS_BAT)
$page = [System.IO.Path]::Combine($app, 'dist\allograph.html')
if ($env:MS_ARG1) { $page = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine((Get-Location).ProviderPath, $env:MS_ARG1)) }

function Stop-Check([string]$message) {
    Write-Host "Check failed: $message" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path -LiteralPath $page -PathType Leaf)) { Stop-Check "there is no $page; run app\build-allograph.bat first" }
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
    Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $edge) { Stop-Check 'Microsoft Edge was not found' }

$html = [System.IO.File]::ReadAllText($page, $utf8)
$libraries = ([System.IO.File]::ReadAllText([System.IO.Path]::Combine($app, 'third-party\third-party.json'), $utf8) | ConvertFrom-Json).libraries
$mermaid = @($libraries | Where-Object { $_.name -eq 'Mermaid' } | ForEach-Object { "$($_.version)" })
if ($mermaid.Count -ne 1) { Stop-Check 'third-party.json should list Mermaid once' }
$drawio = @($libraries | Where-Object { $_.name -eq 'draw.io' } | ForEach-Object { "$($_.version)" })
if ($drawio.Count -ne 1) { Stop-Check 'third-party.json should list draw.io once' }
$plantuml = @($libraries | Where-Object { $_.name -eq 'PlantUML' } | ForEach-Object { "$($_.version)" })
if ($plantuml.Count -ne 1) { Stop-Check 'third-party.json should list PlantUML once' }
# Viz.js is Graphviz in a script: the page shows the version of the Graphviz inside it.
$graphviz = @($libraries | Where-Object { $_.name -eq 'Viz.js' } | ForEach-Object { "$($_.graphviz)" })
if ($graphviz.Count -ne 1 -or -not $graphviz[0]) { Stop-Check 'third-party.json should list Viz.js once, with the version of its Graphviz' }
# D2.js is D2 in a module: the page shows the version of the D2 inside it.
$d2 = @($libraries | Where-Object { $_.name -eq 'D2.js' } | ForEach-Object { "$($_.d2)" })
if ($d2.Count -ne 1 -or -not $d2[0]) { Stop-Check 'third-party.json should list D2.js once, with the version of its D2' }

# A draw.io file with a plain shape and one from a stencil library (the AWS icons), as the
# draft the page starts with: the page keeps its draft in the browser's storage under this key.
$key = "'allograph_state_v1'"
$seedAt = '// Apply the saved UI theme before first paint.'
foreach ($once in @($key, $seedAt)) {
    $count = ($html.Length - $html.Replace($once, '').Length) / $once.Length
    $expected = if ($once -eq $key) { 2 } else { 1 }
    if ($count -ne $expected) { Stop-Check "the page has $once $count times, not $expected, so this check can't give it a draw.io file" }
}
$icon = 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#ED7100;strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.ec2;'
$file = '<mxfile><diagram id="check" name="Check"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
    '<mxCell id="check-box" value="Box" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="20" y="20" width="120" height="60" as="geometry"/></mxCell>' +
    "<mxCell id=`"check-icon`" value=`"Server`" style=`"$icon`" vertex=`"1`" parent=`"1`"><mxGeometry x=`"200`" y=`"11`" width=`"78`" height=`"78`" as=`"geometry`"/></mxCell>" +
    '</root></mxGraphModel></diagram></mxfile>'
$seed = "localStorage.setItem($key, JSON.stringify($(@{ code = $file } | ConvertTo-Json -Compress)));"
# The same, with a PlantUML diagram as the draft.
$puml = "@startuml`nAlice -> Bob : Hello`nBob --> Alice : Hi`n@enduml"
$seedPuml = "localStorage.setItem($key, JSON.stringify($(@{ code = $puml } | ConvertTo-Json -Compress)));"
# And with one that includes C4, a part of PlantUML's standard library that the page holds.
$c4 = "@startuml`n!include <C4/C4_Context>`nPerson(user, `"CheckUser`")`nSystem(app, `"CheckSystem`")`nRel(user, app, `"Uses`")`n@enduml"
$seedC4 = "localStorage.setItem($key, JSON.stringify($(@{ code = $c4 } | ConvertTo-Json -Compress)));"
# And with a graph in Graphviz's DOT language.
$dot = "digraph Check {`n  first -> second;`n}"
$seedDot = "localStorage.setItem($key, JSON.stringify($(@{ code = $dot } | ConvertTo-Json -Compress)));"
# And with a diagram in D2: the page takes it for D2 by its arrow, as it has no name that says so.
$d2Source = 'check_a -> check_b: joins'
$seedD2 = "localStorage.setItem($key, JSON.stringify($(@{ code = $d2Source } | ConvertTo-Json -Compress)));"
# And with an ArchiMate model in the exchange format: one element, placed in one view.
$model = '<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="check">' +
    '<elements><element identifier="actor" xsi:type="BusinessActor"><name>Actor</name></element></elements>' +
    '<views><diagrams><view identifier="view" xsi:type="Diagram"><name>View</name>' +
    '<node identifier="check-node" elementRef="actor" xsi:type="Element" x="20" y="20" w="120" h="55"/></view></diagrams></views></model>'
$seedModel = "localStorage.setItem($key, JSON.stringify($(@{ code = $model } | ConvertTo-Json -Compress)));"
# And with a UML model as XMI: two classes, one a kind of the other.
$uml = '<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20161101"><uml:Model xmi:id="check" name="Check">' +
    '<packagedElement xmi:type="uml:Class" xmi:id="general" name="CheckGeneral"/>' +
    '<packagedElement xmi:type="uml:Class" xmi:id="special" name="CheckSpecial"><generalization xmi:id="is" general="general"/></packagedElement>' +
    '</uml:Model></xmi:XMI>'
$seedUml = "localStorage.setItem($key, JSON.stringify($(@{ code = $uml } | ConvertTo-Json -Compress)));"
# And with a BPMN file: one task for a person to do, and the diagram that places it.
$bpmn = '<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" id="check">' +
    '<process id="process"><userTask id="check-task" name="Task"/></process>' +
    '<bpmndi:BPMNDiagram id="diagram"><bpmndi:BPMNPlane id="plane" bpmnElement="process"><bpmndi:BPMNShape id="shape" bpmnElement="check-task">' +
    '<dc:Bounds x="20" y="20" width="100" height="80"/></bpmndi:BPMNShape></bpmndi:BPMNPlane></bpmndi:BPMNDiagram></definitions>'
$seedBpmn = "localStorage.setItem($key, JSON.stringify($(@{ code = $bpmn } | ConvertTo-Json -Compress)));"

function Get-Dom([string]$name, [string]$content) {
    # A copy of the page with a browser profile of its own; returns what Edge shows, or throws.
    $copy = [System.IO.Path]::Combine($work, "$name.html")
    $dom = [System.IO.Path]::Combine($work, "$name.txt")
    [System.IO.File]::WriteAllText($copy, $content, $utf8)
    $arguments = @(
        '--headless=new', '--disable-gpu', '--no-first-run', '--host-resolver-rules="MAP * ~NOTFOUND"',
        "--user-data-dir=`"$work\profile-$name`"", '--virtual-time-budget=20000', '--dump-dom', "`"$(([Uri]$copy).AbsoluteUri)`""
    )
    $process = Start-Process -FilePath $edge -ArgumentList $arguments -RedirectStandardOutput $dom -RedirectStandardError "$dom.log" -PassThru -WindowStyle Hidden
    $null = $process.Handle   # without this, 5.1 forgets the process before it can be waited for
    if (-not $process.WaitForExit(120000)) { & taskkill.exe /PID $process.Id /T /F 2>&1 | Out-Null; throw 'Edge did not finish in two minutes' }
    # Edge's helper processes can hold the file for a moment after it ends.
    for ($try = 0; $try -lt 120; $try++) {
        try { return [System.IO.File]::ReadAllText($dom, $utf8) } catch [System.IO.IOException] { Start-Sleep -Milliseconds 250 }
    }
    throw "Edge's output could not be read"
}

$work = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "allograph-check-$PID")
[void][System.IO.Directory]::CreateDirectory($work)
$failure = $null
try {
    # The page as it is: a new visitor has no draft, and gets the Mermaid diagram it starts with.
    $version = $mermaid[0]
    try { $result = Get-Dom 'mermaid' $html } catch { $failure = "Mermaid $version`: $($_.Exception.Message)" }
    if (-not $failure) {
        $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
        if ($shown -cne "Mermaid $version") { $failure = "Mermaid $version`: the page shows `"$shown`" as its version" }
        elseif ($result -notmatch 'id="output"><svg[^>]*aria-roledescription="flowchart') { $failure = "Mermaid $version`: no diagram was drawn" }
        else { Write-Host "  Mermaid $version draws its diagram, from disk and offline." }
    }
    if (-not $failure) {
        # A copy of the page that starts with the draw.io file.
        $version = $drawio[0]
        try { $result = Get-Dom 'drawio' $html.Replace($seedAt, "$seed`n    $seedAt") } catch { $failure = "draw.io $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "draw.io $version") { $failure = "draw.io $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-cell-id="check-box"') { $failure = "draw.io $version`: no diagram was drawn" }
            # The icon is two paths: its tile, and the picture from the stencil library.
            elseif ($result -notmatch 'data-cell-id="check-icon"><g[^>]*>(<path[^>]*></path>){2}') { $failure = "draw.io $version`: the stencil shape was not drawn" }
            else { Write-Host "  draw.io $version draws its diagram with a stencil shape, from disk and offline." }
        }
    }
    if (-not $failure) {
        # A copy of the page that starts with the PlantUML diagram. Its engine marks each part
        # of a drawing with the line of the source that made it.
        $version = $plantuml[0]
        try { $result = Get-Dom 'plantuml' $html.Replace($seedAt, "$seedPuml`n    $seedAt") } catch { $failure = "PlantUML $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "PlantUML $version") { $failure = "PlantUML $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-source-line="1"') { $failure = "PlantUML $version`: no diagram was drawn" }
            else { Write-Host "  PlantUML $version draws its diagram, from disk and offline." }
        }
    }
    if (-not $failure) {
        # A copy of the page that starts with the diagram that includes C4: what the library
        # defines is only there if the page gave the engine the library.
        $version = $plantuml[0]
        try { $result = Get-Dom 'plantuml-c4' $html.Replace($seedAt, "$seedC4`n    $seedAt") } catch { $failure = "PlantUML's C4 library: $($_.Exception.Message)" }
        if (-not $failure) {
            if ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*CheckUser[\s\S]*CheckSystem') { $failure = "PlantUML's C4 library: the diagram that includes it was not drawn" }
            else { Write-Host "  PlantUML $version draws a diagram that includes C4, from disk and offline." }
        }
    }
    if (-not $failure) {
        # A copy of the page that starts with the graph. Graphviz draws each node as a group
        # of that class, and each edge as one of its own.
        $version = $graphviz[0]
        try { $result = Get-Dom 'graphviz' $html.Replace($seedAt, "$seedDot`n    $seedAt") } catch { $failure = "Graphviz $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "Graphviz $version") { $failure = "Graphviz $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*class="node"[\s\S]*class="edge"') { $failure = "Graphviz $version`: no graph was drawn" }
            else { Write-Host "  Graphviz $version draws its graph, from disk and offline." }
        }
    }
    if (-not $failure) {
        # A copy of the page that starts with the D2 diagram. D2 is WebAssembly in a worker that
        # the page starts from inside itself, and it marks each shape of a drawing with its key
        # in Base64: Y2hlY2tfYQ== is check_a.
        # The other pages are done within the time that Edge is told to make pass at once. That
        # time runs on past a worker, which works by the clock on the wall. So this page keeps
        # itself busy, a slice of some tens of milliseconds at a time, until D2 has drawn or
        # enough slices have passed.
        $version = $d2[0]
        $hold = '<script>(function hold(n) { if (document.querySelector("#output svg") || n > 600) return; for (var i = 0, x = 0; i < 3e7; i++) x += i; setTimeout(function () { hold(n + 1); }, 10); })(0);</script>'
        $seeded = $html.Replace($seedAt, "$seedD2`n    $seedAt")
        $end = $seeded.LastIndexOf('</body>')
        try { $result = Get-Dom 'd2' ($seeded.Substring(0, $end) + $hold + $seeded.Substring($end)) } catch { $failure = "D2 $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "D2 $version") { $failure = "D2 $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*class="Y2hlY2tfYQ=="') { $failure = "D2 $version`: no diagram was drawn" }
            else { Write-Host "  D2 $version draws its diagram, from disk and offline." }
        }
    }
    if (-not $failure) {
        # A copy of the page that starts with the ArchiMate model. The page writes each view out
        # as a draw.io page and the draw.io viewer draws it: the element is a shape of its
        # ArchiMate library, which is a box and, in further marks, the icon in its corner.
        $version = $drawio[0]
        $engine = "ArchiMate $([char]0xB7) draw.io $version"
        try { $result = Get-Dom 'archimate' $html.Replace($seedAt, "$seedModel`n    $seedAt") } catch { $failure = "ArchiMate: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "ArchiMate: the page shows `"$shown`" as what draws the model" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-cell-id="check-node"') { $failure = 'ArchiMate: no view was drawn' }
            elseif ($result -notmatch 'data-cell-id="check-node"><g[^>]*>(<(path|rect|ellipse)[^>]*></(path|rect|ellipse)>){3}') { $failure = 'ArchiMate: the element was drawn without its icon' }
            else { Write-Host "  An ArchiMate model is drawn by draw.io $version, from disk and offline." }
        }
    }
    if (-not $failure) {
        # A copy of the page that starts with the UML model. The page writes a class diagram of
        # it as PlantUML, whose engine draws that: both classes, and the line from the special
        # one to the general one, which is the fifth line of what the page wrote.
        $version = $plantuml[0]
        $engine = "UML $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'uml' $html.Replace($seedAt, "$seedUml`n    $seedAt") } catch { $failure = "UML: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "UML: the page shows `"$shown`" as what draws the model" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*CheckGeneral[\s\S]*CheckSpecial') { $failure = 'UML: no class diagram was drawn' }
            elseif ($result -notmatch 'data-source-line="4" data-link-type="extension"') { $failure = 'UML: the classes were drawn without the line between them' }
            else { Write-Host "  A UML model is drawn by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure) {
        # A copy of the page that starts with the BPMN file. The page writes the diagram out as
        # a draw.io page and the draw.io viewer draws it: the task is a shape of its BPMN
        # library, which is a box and, in further marks, the figure of a person in its corner.
        $version = $drawio[0]
        $engine = "BPMN $([char]0xB7) draw.io $version"
        try { $result = Get-Dom 'bpmn' $html.Replace($seedAt, "$seedBpmn`n    $seedAt") } catch { $failure = "BPMN: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "BPMN: the page shows `"$shown`" as what draws the diagram" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-cell-id="check-task"') { $failure = 'BPMN: no diagram was drawn' }
            elseif ($result -notmatch 'data-cell-id="check-task"><g[^>]*>(<path[^>]*></path>){5}') { $failure = 'BPMN: the task was drawn without its marker' }
            else { Write-Host "  A BPMN diagram is drawn by draw.io $version, from disk and offline." }
        }
    }
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}
if ($failure) { Stop-Check $failure }
Write-Host "The page works: $page" -ForegroundColor Green
exit 0
