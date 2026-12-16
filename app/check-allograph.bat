<# : allograph check - a batch launcher and a PowerShell script in one file
@echo off
setlocal
rem cmd runs these lines; PowerShell reads them as a comment and runs the rest.
set "MS_BAT=%~f0"
set "MS_ARG1=%~1"
set "MS_ARG2=%~2"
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
# a UML model, a BPMN diagram, an OpenAPI description in YAML, a Structurizr
# workspace, a DBML schema, a Compose file, a Kubernetes manifest, a JSON
# Schema, an XML Schema and an Excalidraw sketch must each be drawn.
#
#   app\check-allograph.bat [page]          everything (default page: app\dist\allograph.html)
#   app\check-allograph.bat part:drawio     only one part of it: what draw.io's viewer draws
#   app\check-allograph.bat parts           only says which parts there are, as JSON
#
# It needs Microsoft Edge, which runs without a window: once for each of these, several at a
# time. On GitHub each part is a job of its own, named for it, and Edge is started once at a
# time there: its machines are slower with several at a time than with one (see $atOnce). The
# release workflow (.github\workflows\release.yml) runs all of it before it makes a release.
#
# Keep this file plain ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$app = [System.IO.Path]::GetDirectoryName($env:MS_BAT)
$page = [System.IO.Path]::Combine($app, 'dist\allograph.html')
$part = ''           # the one part of the check that this run does; '': all of it
$listParts = $false  # or it only says which parts there are
foreach ($argument in @($env:MS_ARG1, $env:MS_ARG2)) {
    if ($argument -match '^part:(.+)$') { $part = $Matches[1].ToLower() }
    elseif ($argument -eq 'parts') { $listParts = $true }
    elseif ($argument) { $page = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine((Get-Location).ProviderPath, $argument)) }
}

function Stop-Check([string]$message) {
    Write-Host "Check failed: $message" -ForegroundColor Red
    # GitHub shows this on the page of the run, to people who are not signed in as well.
    if ($env:GITHUB_ACTIONS) { Write-Host "::error title=Check failed::$($message -replace '%', '%25' -replace '\r?\n', '%0A')" }
    exit 1
}

# The parts that the check is done in where each has a machine of its own, as on GitHub: each
# named for what it holds, by what draws it. `of` are the names of the copies of the page that a
# part opens (see Add-Launch below): every copy is in one part, or the check stops and says so.
$parts = [ordered]@{
    languages    = @{ label = 'Mermaid, Graphviz and D2'; of = @('mermaid', 'graphviz', 'd2') }
    plantuml     = @{ label = 'PlantUML, UML and schemas'; of = @('plantuml', 'plantuml-c4', 'uml', 'jsonschema', 'xsd') }
    descriptions = @{ label = 'Structurizr, OpenAPI, DBML, Compose and Kubernetes'; of = @('structurizr', 'openapi', 'dbml', 'compose', 'kubernetes') }
    drawio       = @{ label = 'draw.io, ArchiMate, BPMN and Excalidraw'; of = @('drawio', 'archimate', 'bpmn', 'excalidraw') }
}
if ($listParts) {
    Write-Host (ConvertTo-Json -InputObject @($parts.Keys | ForEach-Object { [ordered]@{ id = $_; label = $parts[$_].label } }) -Compress)
    exit 0
}
if ($part -and -not $parts.Contains($part)) { Stop-Check "there is no part `"$part`": the parts are $(@($parts.Keys) -join ', ')" }
# Whether this run checks the copy of that name.
function Test-Wanted([string]$name) { return (-not $part -or $parts[$part].of -contains $name) }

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
# js-yaml reads the YAML of a description of an API, which PlantUML then draws.
$yaml = @($libraries | Where-Object { $_.name -eq 'js-yaml' } | ForEach-Object { "$($_.version)" })
if ($yaml.Count -ne 1) { Stop-Check 'third-party.json should list js-yaml once' }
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

# And with an OpenAPI description in YAML: one path, which returns one schema.
$openapi = "openapi: 3.0.3`ninfo:`n  title: Check`n  version: '1'`npaths:`n  /check:`n    get:`n      operationId: checkIt`n      responses:`n        '200':`n          description: ok`n" +
    "          content:`n            application/json:`n              schema:`n                `$ref: '#/components/schemas/CheckThing'`n" +
    "components:`n  schemas:`n    CheckThing:`n      type: object`n      properties:`n        id:`n          type: string`n"
$seedOpenapi = "localStorage.setItem($key, JSON.stringify($(@{ code = $openapi } | ConvertTo-Json -Compress)));"
# And with a Structurizr workspace in its DSL: a person who uses a software system.
$workspace = "workspace {`n  model {`n    p = person `"CheckPerson`"`n    s = softwareSystem `"CheckSystem`"`n    p -> s `"uses`"`n  }`n}`n"
$seedWorkspace = "localStorage.setItem($key, JSON.stringify($(@{ code = $workspace } | ConvertTo-Json -Compress)));"
# And with a DBML schema: two tables, and a column of one that refers to the other.
$schema = "Table check_one {`n  id int [pk]`n}`n`nTable check_two {`n  id int [pk]`n  one_id int [ref: > check_one.id]`n}`n"
$seedSchema = "localStorage.setItem($key, JSON.stringify($(@{ code = $schema } | ConvertTo-Json -Compress)));"
# And with a Compose file: a service that waits for another, which keeps a volume.
$compose = "services:`n  check-web:`n    image: check/web`n    depends_on:`n      - check-db`n  check-db:`n    image: check/db`n    volumes:`n      - check-data:/data`nvolumes:`n  check-data:`n"
$seedCompose = "localStorage.setItem($key, JSON.stringify($(@{ code = $compose } | ConvertTo-Json -Compress)));"
# And with a Kubernetes manifest of two documents: a Deployment, and the Service that finds
# its pods by their label.
$manifest = "apiVersion: apps/v1`nkind: Deployment`nmetadata:`n  name: check-web`nspec:`n  template:`n    metadata:`n      labels:`n        app: check-web`n    spec:`n      containers:`n        - name: web`n          image: check/web`n---`napiVersion: v1`nkind: Service`nmetadata:`n  name: check-svc`nspec:`n  selector:`n    app: check-web`n  ports:`n    - port: 80`n"
$seedManifest = "localStorage.setItem($key, JSON.stringify($(@{ code = $manifest } | ConvertTo-Json -Compress)));"
# And with a JSON Schema: a type that holds another, which it keeps for others to name.
$jsonSchema = '{"$schema":"https://json-schema.org/draft/2020-12/schema","title":"CheckOrder","type":"object","properties":{"line":{"$ref":"#/$defs/CheckLine"}},"$defs":{"CheckLine":{"type":"object","properties":{"sku":{"type":"string"}}}}}'
$seedJsonSchema = "localStorage.setItem($key, JSON.stringify($(@{ code = $jsonSchema } | ConvertTo-Json -Compress)));"
# And with an XML Schema: an element of a type, which holds an element of another type.
$xsd = '<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:element name="check-order" type="CheckOrder"/><xs:complexType name="CheckOrder"><xs:sequence><xs:element name="line" type="CheckLine"/></xs:sequence></xs:complexType>' +
    '<xs:complexType name="CheckLine"><xs:sequence><xs:element name="sku" type="xs:string"/></xs:sequence></xs:complexType></xs:schema>'
$seedXsd = "localStorage.setItem($key, JSON.stringify($(@{ code = $xsd } | ConvertTo-Json -Compress)));"
# And with an Excalidraw sketch: one box in a rough hand, with a hatched fill.
$sketch = '{"type":"excalidraw","version":2,"elements":[{"id":"check-box","type":"rectangle","x":10,"y":10,"width":120,"height":60,' +
    '"strokeColor":"#1e1e1e","backgroundColor":"#a5d8ff","fillStyle":"hachure","strokeWidth":1,"roughness":1}]}'
$seedSketch = "localStorage.setItem($key, JSON.stringify($(@{ code = $sketch } | ConvertTo-Json -Compress)));"

# ---- The copies of the page that Edge opens, one for each thing that is checked, in the order
# of the checks below. `seed` puts a draft in the browser's storage, in front of the line where
# the page reads it, and `tail` goes in at the end of the page.
$launches = New-Object System.Collections.Generic.List[object]
function Add-Launch([string]$name, [string]$seed, [string]$tail) {
    $in = @($parts.Keys | Where-Object { $parts[$_].of -contains $name })
    if ($in.Count -ne 1) { Stop-Check "the copy `"$name`" is in $($in.Count) parts of the check, not in one: see `$parts in this script" }
    if (Test-Wanted $name) { $launches.Add(@{ name = $name; seed = $seed; tail = $tail; process = $null; clock = $null }) }
}
# D2 is WebAssembly in a worker that the page starts from inside itself. The other pages are done
# within the time that Edge is told to make pass at once. That time runs on past a worker, which
# works by the clock on the wall. So the page for D2 keeps itself busy, a slice of some tens of
# milliseconds at a time, until D2 has drawn or enough slices have passed.
$hold = '<script>(function hold(n) { if (document.querySelector("#output svg") || n > 600) return; for (var i = 0, x = 0; i < 3e7; i++) x += i; setTimeout(function () { hold(n + 1); }, 10); })(0);</script>'
Add-Launch 'mermaid' '' ''   # the page as it is: a new visitor has no draft
Add-Launch 'drawio' $seed ''
Add-Launch 'plantuml' $seedPuml ''
Add-Launch 'plantuml-c4' $seedC4 ''
Add-Launch 'graphviz' $seedDot ''
Add-Launch 'd2' $seedD2 $hold
Add-Launch 'archimate' $seedModel ''
Add-Launch 'uml' $seedUml ''
Add-Launch 'bpmn' $seedBpmn ''
Add-Launch 'openapi' $seedOpenapi ''
Add-Launch 'structurizr' $seedWorkspace ''
Add-Launch 'dbml' $seedSchema ''
Add-Launch 'compose' $seedCompose ''
Add-Launch 'kubernetes' $seedManifest ''
Add-Launch 'jsonschema' $seedJsonSchema ''
Add-Launch 'xsd' $seedXsd ''
Add-Launch 'excalidraw' $seedSketch ''

# Edge is started for several of the copies at a time, each with a profile of its own. What they
# do does not depend on each other, and one after another they take minutes on a slow machine.
# As many at a time as the machine has processors, between two and six; ALLOGRAPH_CHECK_AT_ONCE
# says another number, and 1 is one after another, as it was. That is not always quicker: each
# Edge is several processes that all want a processor. On a laptop with four cores, six at a time
# took two thirds of the time of one at a time. On GitHub's machines, which have four processors,
# four at a time took far longer than one at a time, so the workflows say 1 there, and the parts
# of the check run at the same time on machines of their own instead.
$atOnce = [math]::Max(2, [math]::Min(6, [Environment]::ProcessorCount))
if ("$env:ALLOGRAPH_CHECK_AT_ONCE" -match '^\d+$') { $atOnce = [math]::Max(1, [math]::Min(16, [int]$env:ALLOGRAPH_CHECK_AT_ONCE)) }
function Start-Launches {
    $running = @($launches | Where-Object { $_.process -and -not $_.process.HasExited }).Count
    foreach ($launch in $launches) {
        if ($running -ge $atOnce) { return }
        if ($launch.process) { continue }
        $content = $(if ($launch.seed) { $html.Replace($seedAt, "$($launch.seed)`n    $seedAt") } else { $html })
        if ($launch.tail) { $end = $content.LastIndexOf('</body>'); $content = $content.Substring(0, $end) + $launch.tail + $content.Substring($end) }
        $copy = [System.IO.Path]::Combine($work, "$($launch.name).html")
        $dom = [System.IO.Path]::Combine($work, "$($launch.name).txt")
        [System.IO.File]::WriteAllText($copy, $content, $utf8)
        $arguments = @(
            '--headless=new', '--disable-gpu', '--no-first-run', '--host-resolver-rules="MAP * ~NOTFOUND"',
            "--user-data-dir=`"$work\profile-$($launch.name)`"", '--virtual-time-budget=20000', '--dump-dom', "`"$(([Uri]$copy).AbsoluteUri)`""
        )
        $launch.process = Start-Process -FilePath $edge -ArgumentList $arguments -RedirectStandardOutput $dom -RedirectStandardError "$dom.log" -PassThru -WindowStyle Hidden
        $null = $launch.process.Handle   # without this, 5.1 forgets the process before it can be waited for
        $launch.clock = [System.Diagnostics.Stopwatch]::StartNew()
        $running++
    }
}

# What Edge shows of one of the copies, by its name, once Edge has finished with it; or throws.
# While it waits, the places that other copies leave go to those that have not been started.
function Get-Dom([string]$name) {
    $launch = $launches | Where-Object { $_.name -eq $name }
    while ($true) {
        Start-Launches
        if ($launch.process -and $launch.process.HasExited) { break }
        if ($launch.process -and $launch.clock.Elapsed.TotalSeconds -gt 180) { & taskkill.exe /PID $launch.process.Id /T /F 2>&1 | Out-Null; throw 'Edge did not finish in three minutes' }
        Start-Sleep -Milliseconds 100
    }
    Start-Launches
    $dom = [System.IO.Path]::Combine($work, "$name.txt")
    # Edge's helper processes can hold the file for a moment after it ends.
    for ($try = 0; $try -lt 120; $try++) {
        try { return [System.IO.File]::ReadAllText($dom, $utf8) } catch [System.IO.IOException] { Start-Sleep -Milliseconds 250 }
    }
    throw "Edge's output could not be read"
}

$work = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "allograph-check-$PID")
[void][System.IO.Directory]::CreateDirectory($work)
$failure = $null
# (Windows PowerShell 5.1 can't read a quoted word inside what a string works out, so the words are put together first.)
$which = $(if ($part) { ': the part "' + $part + '" of the check, ' + $parts[$part].label } else { '' })
Write-Host "  Edge opens $($launches.Count) $(if ($launches.Count -eq 1) { 'copy' } else { 'copies' }) of the page, $atOnce at a time$which."
try {
    if (Test-Wanted 'mermaid') {
        # The page as it is: a new visitor has no draft, and gets the Mermaid diagram it starts with.
        $version = $mermaid[0]
        try { $result = Get-Dom 'mermaid' } catch { $failure = "Mermaid $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "Mermaid $version") { $failure = "Mermaid $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*aria-roledescription="flowchart') { $failure = "Mermaid $version`: no diagram was drawn" }
            else { Write-Host "  Mermaid $version draws its diagram, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'drawio')) {
        # A copy of the page that starts with the draw.io file.
        $version = $drawio[0]
        try { $result = Get-Dom 'drawio' } catch { $failure = "draw.io $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "draw.io $version") { $failure = "draw.io $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-cell-id="check-box"') { $failure = "draw.io $version`: no diagram was drawn" }
            # The icon is two paths: its tile, and the picture from the stencil library.
            elseif ($result -notmatch 'data-cell-id="check-icon"><g[^>]*>(<path[^>]*></path>){2}') { $failure = "draw.io $version`: the stencil shape was not drawn" }
            else { Write-Host "  draw.io $version draws its diagram with a stencil shape, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'plantuml')) {
        # A copy of the page that starts with the PlantUML diagram. Its engine marks each part
        # of a drawing with the line of the source that made it.
        $version = $plantuml[0]
        try { $result = Get-Dom 'plantuml' } catch { $failure = "PlantUML $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "PlantUML $version") { $failure = "PlantUML $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-source-line="1"') { $failure = "PlantUML $version`: no diagram was drawn" }
            else { Write-Host "  PlantUML $version draws its diagram, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'plantuml-c4')) {
        # A copy of the page that starts with the diagram that includes C4: what the library
        # defines is only there if the page gave the engine the library.
        $version = $plantuml[0]
        try { $result = Get-Dom 'plantuml-c4' } catch { $failure = "PlantUML's C4 library: $($_.Exception.Message)" }
        if (-not $failure) {
            if ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*CheckUser[\s\S]*CheckSystem') { $failure = "PlantUML's C4 library: the diagram that includes it was not drawn" }
            else { Write-Host "  PlantUML $version draws a diagram that includes C4, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'graphviz')) {
        # A copy of the page that starts with the graph. Graphviz draws each node as a group
        # of that class, and each edge as one of its own.
        $version = $graphviz[0]
        try { $result = Get-Dom 'graphviz' } catch { $failure = "Graphviz $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "Graphviz $version") { $failure = "Graphviz $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*class="node"[\s\S]*class="edge"') { $failure = "Graphviz $version`: no graph was drawn" }
            else { Write-Host "  Graphviz $version draws its graph, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'd2')) {
        # A copy of the page that starts with the D2 diagram, and keeps itself busy until D2 has
        # drawn (see $hold). D2 marks each shape of a drawing with its key in Base64:
        # Y2hlY2tfYQ== is check_a.
        $version = $d2[0]
        try { $result = Get-Dom 'd2' } catch { $failure = "D2 $version`: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne "D2 $version") { $failure = "D2 $version`: the page shows `"$shown`" as its version" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*class="Y2hlY2tfYQ=="') { $failure = "D2 $version`: no diagram was drawn" }
            else { Write-Host "  D2 $version draws its diagram, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'archimate')) {
        # A copy of the page that starts with the ArchiMate model. The page writes each view out
        # as a draw.io page and the draw.io viewer draws it: the element is a shape of its
        # ArchiMate library, which is a box and, in further marks, the icon in its corner.
        $version = $drawio[0]
        $engine = "ArchiMate $([char]0xB7) draw.io $version"
        try { $result = Get-Dom 'archimate' } catch { $failure = "ArchiMate: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "ArchiMate: the page shows `"$shown`" as what draws the model" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-cell-id="check-node"') { $failure = 'ArchiMate: no view was drawn' }
            elseif ($result -notmatch 'data-cell-id="check-node"><g[^>]*>(<(path|rect|ellipse)[^>]*></(path|rect|ellipse)>){3}') { $failure = 'ArchiMate: the element was drawn without its icon' }
            else { Write-Host "  An ArchiMate model is drawn by draw.io $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'uml')) {
        # A copy of the page that starts with the UML model. The page writes a class diagram of
        # it as PlantUML, whose engine draws that: both classes, and the line from the special
        # one to the general one, which is the fifth line of what the page wrote.
        $version = $plantuml[0]
        $engine = "UML $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'uml' } catch { $failure = "UML: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "UML: the page shows `"$shown`" as what draws the model" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*CheckGeneral[\s\S]*CheckSpecial') { $failure = 'UML: no class diagram was drawn' }
            elseif ($result -notmatch 'data-source-line="4" data-link-type="extension"') { $failure = 'UML: the classes were drawn without the line between them' }
            else { Write-Host "  A UML model is drawn by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'bpmn')) {
        # A copy of the page that starts with the BPMN file. The page writes the diagram out as
        # a draw.io page and the draw.io viewer draws it: the task is a shape of its BPMN
        # library, which is a box and, in further marks, the figure of a person in its corner.
        $version = $drawio[0]
        $engine = "BPMN $([char]0xB7) draw.io $version"
        try { $result = Get-Dom 'bpmn' } catch { $failure = "BPMN: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "BPMN: the page shows `"$shown`" as what draws the diagram" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-cell-id="check-task"') { $failure = 'BPMN: no diagram was drawn' }
            elseif ($result -notmatch 'data-cell-id="check-task"><g[^>]*>(<path[^>]*></path>){5}') { $failure = 'BPMN: the task was drawn without its marker' }
            else { Write-Host "  A BPMN diagram is drawn by draw.io $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'openapi')) {
        # A copy of the page that starts with the OpenAPI description. js-yaml reads its YAML,
        # the page writes the path and the schema it returns as PlantUML, and PlantUML's engine
        # draws that: the path with its operation, the schema, and the line between them.
        $version = $plantuml[0]
        $engine = "OpenAPI $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'openapi' } catch { $failure = "OpenAPI: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "OpenAPI: the page shows `"$shown`" as what draws the description" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*/check[\s\S]*checkIt[\s\S]*CheckThing') { $failure = 'OpenAPI: no diagram of the path and its schema was drawn' }
            elseif ($result -notmatch 'data-link-type="dependency"') { $failure = 'OpenAPI: the path and its schema were drawn without the line between them' }
            else { Write-Host "  An OpenAPI description in YAML is read by js-yaml $($yaml[0]) and drawn by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'structurizr')) {
        # A copy of the page that starts with the Structurizr workspace. The page writes its
        # landscape as a C4 diagram, with the C4 library that is in the page, and PlantUML's
        # engine draws that: the person, the system, and the line between them.
        $version = $plantuml[0]
        $engine = "Structurizr $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'structurizr' } catch { $failure = "Structurizr: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "Structurizr: the page shows `"$shown`" as what draws the workspace" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*CheckPerson[\s\S]*CheckSystem') { $failure = 'Structurizr: no diagram of the person and the system was drawn' }
            elseif ($result -notmatch 'class="entity" data-qualified-name="e1"') { $failure = 'Structurizr: the person was drawn without the name that the page finds it by' }
            elseif ($result -notmatch 'data-link-type="dependency"') { $failure = 'Structurizr: the person and the system were drawn without the line between them' }
            else { Write-Host "  A Structurizr workspace is drawn as a C4 diagram by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'dbml')) {
        # A copy of the page that starts with the DBML schema. The page writes it as an entity
        # diagram and PlantUML's engine draws that: the two tables, with the column that
        # refers marked as a foreign key, and the line between them.
        $version = $plantuml[0]
        $engine = "DBML $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'dbml' } catch { $failure = "DBML: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "DBML: the page shows `"$shown`" as what draws the schema" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*check_one[\s\S]*check_two[\s\S]*one_id : int') { $failure = 'DBML: no diagram of the two tables was drawn' }
            elseif ($result -notmatch 'class="entity" data-qualified-name="t2"') { $failure = 'DBML: a table was drawn without the name that the page finds it by' }
            elseif ($result -notmatch 'class="link" data-entity-1') { $failure = 'DBML: the two tables were drawn without the line between them' }
            else { Write-Host "  A DBML schema is drawn as an entity diagram by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'compose')) {
        # A copy of the page that starts with the Compose file. js-yaml reads its YAML, the page
        # writes its services and the volume as PlantUML, and PlantUML's engine draws that: the
        # two services with the line of the dependency, and the volume.
        $version = $plantuml[0]
        $engine = "Compose $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'compose' } catch { $failure = "Compose: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "Compose: the page shows `"$shown`" as what draws the file" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*check-web[\s\S]*check/db[\s\S]*check-data') { $failure = 'Compose: no diagram of the services and the volume was drawn' }
            elseif ($result -notmatch 'data-link-type="dependency"') { $failure = 'Compose: the services were drawn without the line of the dependency' }
            else { Write-Host "  A Compose file is read by js-yaml $($yaml[0]) and drawn by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'kubernetes')) {
        # A copy of the page that starts with the manifest. js-yaml reads its two documents, the
        # page writes the Deployment and the Service as PlantUML, and PlantUML's engine draws
        # that: the two, and the line from the Service to the pods that have its label.
        $version = $plantuml[0]
        $engine = "Kubernetes $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'kubernetes' } catch { $failure = "Kubernetes: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "Kubernetes: the page shows `"$shown`" as what draws the manifest" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*check-web[\s\S]*check/web[\s\S]*check-svc') { $failure = 'Kubernetes: no diagram of the Deployment and the Service was drawn' }
            elseif ($result -notmatch 'data-link-type="dependency"') { $failure = 'Kubernetes: the two were drawn without the line from the Service to its pods' }
            else { Write-Host "  A Kubernetes manifest is read by js-yaml $($yaml[0]) and drawn by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'jsonschema')) {
        # A copy of the page that starts with the JSON Schema. The page reads its two types and
        # writes them as PlantUML, and PlantUML's engine draws that: the two classes, and the
        # line from the one to the other that a property of it is of.
        $version = $plantuml[0]
        $engine = "JSON Schema $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'jsonschema' } catch { $failure = "JSON Schema: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "JSON Schema: the page shows `"$shown`" as what draws the schema" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*CheckOrder[\s\S]*CheckLine[\s\S]*sku') { $failure = 'JSON Schema: no diagram of the two types was drawn' }
            elseif ($result -notmatch 'class="link" data-entity-1') { $failure = 'JSON Schema: the two types were drawn without the line between them' }
            else { Write-Host "  A JSON Schema is drawn as its types by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'xsd')) {
        # A copy of the page that starts with the XML Schema. The page reads its element and its
        # two types and writes them as PlantUML, and PlantUML's engine draws that: the three,
        # and the lines between them.
        $version = $plantuml[0]
        $engine = "XML Schema $([char]0xB7) PlantUML $version"
        try { $result = Get-Dom 'xsd' } catch { $failure = "XML Schema: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "XML Schema: the page shows `"$shown`" as what draws the schema" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*check-order[\s\S]*CheckOrder[\s\S]*CheckLine[\s\S]*sku : string') { $failure = 'XML Schema: no diagram of the element and the two types was drawn' }
            elseif ($result -notmatch 'class="link" data-entity-1') { $failure = 'XML Schema: the types were drawn without the lines between them' }
            else { Write-Host "  An XML Schema is drawn as its types by PlantUML $version, from disk and offline." }
        }
    }
    if (-not $failure -and (Test-Wanted 'excalidraw')) {
        # A copy of the page that starts with the Excalidraw sketch. The page writes it out as a
        # draw.io page and the draw.io viewer draws it in its sketch style: the box is the many
        # strokes of a rough hand, and no plain rectangle.
        $version = $drawio[0]
        $engine = "Excalidraw $([char]0xB7) draw.io $version"
        try { $result = Get-Dom 'excalidraw' } catch { $failure = "Excalidraw: $($_.Exception.Message)" }
        if (-not $failure) {
            $shown = [regex]::Match($result, 'id="st-engine"[^>]*>([^<]*)<').Groups[1].Value
            if ($shown -cne $engine) { $failure = "Excalidraw: the page shows `"$shown`" as what draws the sketch" }
            elseif ($result -notmatch 'id="output"><svg[^>]*>[\s\S]*data-cell-id="check-box"') { $failure = 'Excalidraw: no sketch was drawn' }
            elseif ($result -notmatch 'data-cell-id="check-box"><g[^>]*><rect[^>]*></rect><path d="[^"]{300,}"') { $failure = 'Excalidraw: the box was drawn without the strokes of a rough hand' }
            else { Write-Host "  An Excalidraw sketch is drawn by draw.io $version, from disk and offline." }
        }
    }
} finally {
    # A check that failed leaves the copies after it running, or not started: none is waited for.
    foreach ($launch in $launches) { if ($launch.process -and -not $launch.process.HasExited) { & taskkill.exe /PID $launch.process.Id /T /F 2>&1 | Out-Null } }
    for ($try = 0; (Test-Path -LiteralPath $work) -and $try -lt 20; $try++) {
        Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $work) { Start-Sleep -Milliseconds 250 }
    }
}
if ($failure) { Stop-Check $failure }
$where = $(if ($part) { ', in the part "' + $part + '" of the check' } else { '' })
Write-Host "The page works${where}: $page" -ForegroundColor Green
exit 0
