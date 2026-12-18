<p align="center">
  <img src="app/src/allograph.svg" width="112" alt="">
</p>

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/wordmark-dark.svg">
    <img src=".github/images/wordmark-light.svg" alt="allograph" height="56">
  </picture>
</h1>

<p align="center">
  <strong>Mermaid, PlantUML, Graphviz and D2 diagrams as code, and ArchiMate and UML models and BPMN and draw.io diagrams too.</strong><br>
  A complete <a href="https://mermaid.js.org/">Mermaid</a>, <a href="https://plantuml.com/">PlantUML</a>, <a href="https://graphviz.org/">Graphviz</a> and <a href="https://d2lang.com/">D2</a> editor, and a viewer of <a href="https://www.opengroup.org/archimate-forum/archimate-overview">ArchiMate</a> and <a href="https://www.uml.org/">UML</a> models and of <a href="https://www.bpmn.org/">BPMN</a> and <a href="https://www.drawio.com/">draw.io</a> diagrams, in a single HTML file.
</p>

<p align="center">
  <a href="https://konstantinos-mavridis.github.io/allograph/"><strong>Try it online</strong></a> ·
  <a href="https://github.com/Konstantinos-Mavridis/allograph/releases/latest">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#plantuml-diagrams">PlantUML</a> ·
  <a href="#graphviz-graphs">Graphviz</a> ·
  <a href="#d2-diagrams">D2</a> ·
  <a href="#archimate-models">ArchiMate</a> ·
  <a href="#uml-models">UML</a> ·
  <a href="#bpmn-diagrams">BPMN</a> ·
  <a href="#drawio-diagrams">draw.io</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#build-from-source">Build</a> ·
  <a href="#licence">Licence</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/editor-dark.png">
    <img src=".github/images/editor-light.png" alt="allograph with Mermaid source on the left and the flowchart it draws on the right" width="900">
  </picture>
</p>

Write a diagram as text and see it drawn as you type, or open a draw.io file, a BPMN file or an ArchiMate model and see it drawn by draw.io's own viewer, or a UML model and see the diagrams that PlantUML draws of it. allograph is one HTML file of about 16 MB with Mermaid, PlantUML, Graphviz, D2 and the draw.io viewer already inside, so it works offline and needs no installation, account or server. You can keep it on a USB stick, email it or put it on an intranet page.

An allograph is one of several written forms of the same thing, as the two shapes of a lowercase a are. Here the thing is a diagram, written as Mermaid, PlantUML, DOT, D2, ArchiMate, UML, BPMN or draw.io. The name itself is written **allograph**, with one a of each shape.

allograph began as a fork of [MermaiDaC](https://github.com/Konstantinos-Mavridis/MermaiDaC), which is the same editor for Mermaid alone, in a file of under 4 MB. It was called MermaiDraw while it drew only Mermaid and draw.io; a draft kept by a copy with that name is carried over.

## Get started

To try it without downloading anything, [open the editor online](https://konstantinos-mavridis.github.io/allograph/). To keep your own copy:

1. Download `allograph.html` from the [latest release](https://github.com/Konstantinos-Mavridis/allograph/releases/latest).
2. Open it in your browser.
3. On the start screen, choose a template or open a file of your own: a `.mmd`, `.puml`, `.dot`, `.d2` or `.drawio` file, among others. Or close it and edit the example.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/start-dark.png">
    <img src=".github/images/start-light.png" alt="allograph's start screen: start from a template, open a file, start with an empty diagram, or continue with the diagram in the editor" width="900">
  </picture>
</p>

You need a current desktop browser. Each release is tested in Microsoft Edge. In Edge and Chrome, **Save** writes straight back to the file you opened; browsers that don't support this download a copy instead.

## Features

**Write**

- Live preview, syntax highlighting, and errors linked to the line they are on
- The drawing leads back to its source: click a shape, a label or a title and the text that made it is selected
- Find in the source with <kbd>Ctrl</kbd>+<kbd>F</kbd>
- A start screen when it opens: start from a template, open a file, start with an empty diagram, or continue with the draft kept from last time. A switch on it stops it from coming up, and **Help > Start screen** brings it back
- 71 templates, grouped by engine, with previews drawn for light or dark as the editor is: 31 for Mermaid, from flowcharts, sequence and class diagrams to Wardley maps and railroad diagrams, 12 for PlantUML, 7 for Graphviz, 5 for D2, 3 for ArchiMate, 3 for UML, 3 for BPMN and 7 for draw.io
- Opens `.mmd`, `.mermaid` and `.txt` files, [PlantUML files](#plantuml-diagrams), [Graphviz files](#graphviz-graphs), [D2 files](#d2-diagrams), Markdown files with a Mermaid, PlantUML, Graphviz or D2 block, [ArchiMate models](#archimate-models), [UML models](#uml-models), [BPMN files](#bpmn-diagrams) and [draw.io files](#drawio-diagrams); you can also drop a file onto the page
- A menu bar, as in a desktop application: **File**, **Edit**, **View** and **Help**, the same whatever is open
- What one kind of diagram leaves to choose is on the drawing itself. A button in its top right corner shows the choice made and opens the rest: Mermaid's theme and layout, a PlantUML diagram's theme, or the layout engine of Graphviz or of D2. The pages and layers of a draw.io file, the views of an ArchiMate model and the diagrams of a UML model or a BPMN file are tabs below it. A right click on the drawing opens a menu with the same choices
- A command palette that searches every command, theme and template, and the shapes of a draw.io page
- Four layouts: source and drawing side by side or stacked, source only, or drawing only

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/templates-dark.png">
    <img src=".github/images/templates-light.png" alt="allograph's template gallery, with a tab for each engine and a preview of each template" width="900">
  </picture>
</p>

**Style**

- One switch for light or dark: the interface, the canvas and the diagram follow it together
- [Mermaid 13](#mermaid-13) with its 13 themes. The picker shows the light ones in light and the dark ones in dark, and remembers your choice for each
- A choice of layout engines and canvas grids
- PlantUML's own 43 themes and Graphviz's eight layout engines, from the same button on the drawing as Mermaid's themes

**Share**

- Export to SVG, or to PNG at 1× to 4× with a solid or transparent background
- Copy the diagram as an image, as SVG or as its source
- What is exported or copied is the text as it is: a change that is still being drawn is waited for, and while the text has an error, and the canvas shows the last drawing that worked, nothing is exported and the Export menu says why

**Private by design**

- The editor makes no network requests of its own, and has no tracking
- Your draft and settings stay in your browser's local storage
- The online version is the same file, hosted on GitHub Pages: your diagrams are not uploaded, but GitHub can log visits, as any web host can
- A diagram can name pictures and fonts on the web. Your browser then fetches them to show the diagram, as it would in any viewer. For a draw.io file this includes draw.io's clip art and Google Fonts

## PlantUML diagrams

A document that starts with `@startuml`, or with any other `@start…` line such as `@startmindmap` or `@startgantt`, is PlantUML. allograph draws it with PlantUML's own engine, the one its authors publish for browsers, so there is no server and no Java behind it.

- Sequence, class, activity, state, component and use case diagrams, mind maps, Gantt charts, JSON and the rest of what the engine draws
- Light and dark follow the editor's switch
- The **Theme** button on the drawing lists PlantUML's themes and writes the `!theme` line for the one you choose. The list stays open, so you can try one after another
- Errors name their line, as PlantUML reports them
- Click a part of the drawing and the line that made it is selected
- Opens and saves `.puml`, `.plantuml` and `.pu` files, and opens the first `plantuml` block of a Markdown file
- Icons from Open Iconic work, written as `<&name>`
- Two parts of PlantUML's standard library are inside: [C4](https://github.com/plantuml-stdlib/C4-PlantUML), for the diagrams of the C4 model, and [archimate](https://github.com/plantuml-stdlib/Archimate-PlantUML). So `!include <C4/C4_Container>` and `!include <archimate/Archimate>` work, offline as everything else does. C4's colours are its own, made for a light page: in dark mode the title of a boundary and the heading of the legend are dim
- Class, component, state and use case diagrams are laid out by [Graphviz](#graphviz-graphs), as PlantUML does on a computer with Graphviz installed. The engine has a layout of its own for them as well, Smetana, which it uses if Graphviz can't start

What it doesn't have:

- The rest of PlantUML's standard library, which is ten times the size of allograph: the icons of AWS, Azure, Kubernetes and the others, and the libraries that need them, as DomainStory needs the Material icons. An `!include` of one fails with an error that says so. The same goes for an `!include` of another file
- Emoji written as `<:name:>`
- Conversion to or from draw.io and Mermaid

## Graphviz graphs

A document that starts with `digraph`, `graph` or `strict`, followed by a name or straight by `{`, is a graph in DOT, the language of Graphviz. allograph draws it with Graphviz itself, built for browsers as [Viz.js](https://github.com/mdaines/viz-js), so there is nothing to install. A Mermaid flowchart that starts with `graph TD` is still Mermaid: in DOT a brace follows.

- Everything DOT has: clusters, ranks, records, HTML-like labels, and Graphviz's shapes, arrows and colours
- The button on the drawing chooses the layout engine: Dot, Neato, Fdp, Sfdp, Circo, Twopi, Osage or Patchwork. A graph that names its own with `layout=` keeps it, and the button says so
- Errors name their line, and Graphviz's warnings are listed as well
- Click a node, an edge or a cluster and its name is selected in the source
- Opens and saves `.dot` and `.gv` files, and opens the first `dot` or `graphviz` block of a Markdown file
- Light and dark follow the editor's switch. Graphviz's black ink turns light on the dark canvas, and stays dark on a light fill that the graph gives a node, a cluster or a table cell. A graph with a `bgcolor` of its own is drawn as it is

What differs from Graphviz on a computer:

- Text is set in Helvetica, or Arial where there is no Helvetica, unless the graph names a font. Graphviz's own default is Times
- The page is transparent unless the graph sets `bgcolor`
- A picture that a graph names with `image=` is not shown, and Graphviz says so in a warning
- Graphviz measures text with tables of its own, not with the fonts on your computer, so a label in an unusual font can sit a little off-centre
- An edge that runs partly over a light cluster and partly over the dark canvas has one colour, so in dark mode one part of it is faint
## D2 diagrams

[D2](https://d2lang.com/) is a language for diagrams as code, with shapes inside shapes, tables, classes, sequence diagrams and grids, and a look of its own. allograph draws it with D2 itself, built for browsers as [D2.js](https://www.npmjs.com/package/@d2lang/d2): D2 as WebAssembly, which runs in the page, so there is no server behind it.

- D2 has no first line that says what it is, as the other languages have. A file named `.d2` is D2, and so is text whose first line joins two things or gives one a value, such as `a -> b` or `direction: right`, and starts with no word that starts a Mermaid diagram. **File > New D2 diagram** starts one
- The **layout** button on the drawing chooses between D2's three layout engines: Dagre, ELK and TALA, which D2's makers wrote for architecture diagrams and [made open source](https://d2lang.com/blog/tala-is-open-source/). A right click on the drawing has **Sketch**, which draws as if by hand. A diagram that sets `layout-engine`, `theme-id` or `sketch` in the `d2-config` of its `vars` keeps what it sets
- Light and dark follow the editor's switch: D2's default theme in light, and its Dark Mauve in dark. The page that D2 paints behind a diagram is left out, so the diagram sits on the canvas as the others do, unless the diagram picks its own theme
- Errors name their line, as D2 reports them
- Click a shape or a connection and its place in the source is selected
- Opens and saves `.d2` files, and opens the first `d2` block of a Markdown file

What it doesn't have:

- Imports of other files: a diagram is the one file in the editor
- A choice among D2's other themes on the button: set `theme-id` in the diagram for that
- Animations between the boards of a diagram with layers, scenarios or steps: the first board is drawn
- An icon that a diagram names by a web address is fetched from there when the diagram is drawn, as D2 has no icons of its own inside it: offline, such an icon is missing

D2 is the largest of the engines: it is 6 MB of the file.

## ArchiMate models

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/archimate-dark.png">
    <img src=".github/images/archimate-light.png" alt="allograph with the XML of an ArchiMate model on the left and one of its views on the right, drawn with ArchiMate's notation" width="900">
  </picture>
</p>

[ArchiMate](https://www.opengroup.org/archimate-forum/archimate-overview) is The Open Group's language for modelling an enterprise's architecture. It is a standard with file formats and no engine of its own to draw it, so allograph reads a model file and has draw.io's viewer draw each of its views, with the shapes of draw.io's ArchiMate library.

- Opens models in The Open Group's exchange format, which are `.xml` files: the current format, for ArchiMate 3.1 and 3.2, and the one before it, for ArchiMate 2.1
- Opens the `.archimate` files of [Archi](https://www.archimatetool.com/), as that tool saves them
- Every view of the model is a tab below the drawing
- Elements have ArchiMate's notation: the icon of their kind in the corner, a box with square, round or cut corners, and for each relationship its own line and arrowheads. A view's own colours are kept; where it names none, an element has the colour that tools give its layer
- Elements inside other elements, groups, notes, junctions and the bends of a line are where the view puts them
- Click a shape or a line and its place in the XML is selected; move the caret through the XML and the drawing follows it, to the view it is in
- **File > Convert to draw.io** opens the views as the pages of a draw.io file, which draw.io can edit
- Light and dark follow the editor's switch, and a view exports to SVG and PNG as any drawing does

**Which ArchiMate.** ArchiMate 4, of April 2026, is the latest version of the language. No file format for it has been published: the exchange format in use is the one for 3.1 and 3.2, and Archi does not save version 4 models yet, so model files are of version 3 or older. ArchiMate 4 merged the processes, functions, services, events, roles and collaborations of the three layers into one of each. allograph reads those names too and draws them with draw.io's ArchiMate 4 shape, for when files carry them. draw.io itself has a shape library for ArchiMate 4, and a diagram drawn with it shows as any draw.io file does: one of the draw.io templates is such a diagram.

What it doesn't have:

- A way to edit a model other than as XML
- The parts of a model that are in no view: only the views are drawn
- The sketches and canvases of an Archi file, and pictures placed in a view
- The icons of ArchiMate written as PlantUML. PlantUML's archimate library is [inside](#plantuml-diagrams), and its boxes, their colours and its relationships draw, but the version of the engine here leaves out the icon in the corner of a box and writes its kind in words instead

## UML models

[UML](https://www.uml.org/) is the Object Management Group's modelling language for software. A tool saves a UML model as XMI: what the model has in it and how those things relate and, as a rule, nothing of the diagrams drawn of it in the tool. So allograph makes the diagrams itself. It writes each one as PlantUML, and PlantUML's engine draws it.

- Opens UML 2 models saved as XMI 2: `.xmi` files, the `.uml` files of tools built on Eclipse UML2, such as Papyrus, and XMI saved as `.xml`
- Of each package, a class diagram: its classes, interfaces, enumerations and data types with their attributes and operations, and the generalizations, realizations, dependencies and associations between them, with multiplicities, role names, the arrowhead of an end that can be reached and the diamonds of aggregation and composition
- Of each package that has them, a use case diagram, with the use cases in the box of their subject, a diagram of its components, nodes, devices, execution environments and artifacts, one inside another where the model has them so, and a diagram of its objects, with the values they hold
- A package with many things in it has them spread over several diagrams, of about forty each, in the order of the file: a diagram of hundreds of classes takes long to lay out and is too large to read
- A diagram of each state machine, with its composite states, regions, choices, forks, joins and history; of each interaction, as a sequence diagram with its combined fragments; and of each activity, with its partitions
- A diagram of the model's packages, and of which of them lean on which
- What a diagram shows of another package is named with it, as in `Catalogue::Product`. Comments are notes, and the stereotypes that a profile applies show as «marks»
- Every diagram is a tab below the drawing. Click a shape or a line and its place in the XML is selected; move the caret through the XML and the drawing follows it, to the diagram of what the caret is in
- **File > Convert to PlantUML** opens the diagram shown as PlantUML source, which you can then change as any other
- Light and dark follow the editor's switch, and a diagram exports to SVG and PNG as any drawing does

**Which UML.** UML 2.5.1, of December 2017, is the current version of the language. allograph reads the XMI of UML 2.1 and later, in the namespaces of the OMG and in that of Eclipse UML2, and the form in which Enterprise Architect exports it. Tools differ in the details of what they write. allograph has been tried on 41 models that Eclipse UML2, Papyrus and Enterprise Architect saved, the metamodels of UML and of KerML among them: class models, a profile, objects and state machines. Of interactions and activities it has so far seen only models written by hand. If a model of yours draws wrongly, an issue with the file, or a part of it, is welcome.

What it doesn't have:

- The diagrams as they were drawn in the modelling tool. Their layout is not in the XMI that tools exchange: each tool keeps it in a way of its own
- A way to edit a model other than as XML, or a choice of PlantUML theme: convert a diagram to PlantUML for that
- XMI 1, the format of UML 1 models, and the files of tools that don't save XMI, such as StarUML's `.mdj`
- The parts, ports and connectors inside a class or a component, associations with more than two ends, and the activations of a sequence diagram
- A line into or out of one of the regions of a state that has several side by side: PlantUML draws none, so it is drawn to or from the state itself
- The look of an activity diagram in full. PlantUML's own activity diagrams are written as a program is, which a model's web of nodes and flows cannot be turned into in general, so an activity is drawn by its state diagram: actions as round boxes, decisions, forks and joins as they are, a partition as a box around its actions and not as a lane, and no pins
- Models of more than 2 MB, which is the largest file that allograph opens

## BPMN diagrams

[BPMN](https://www.bpmn.org/) is the Object Management Group's notation for business processes. A BPMN file holds a model of processes and, after it, the diagrams of that model: where each shape is, and the points of each line. Like ArchiMate, BPMN has no engine of its own to draw it, so allograph has draw.io's viewer draw each diagram, with the shapes of draw.io's BPMN library, each where the file puts it.

- Opens BPMN 2.0 files: `.bpmn`, or `.xml`
- Every diagram of the file is a tab below the drawing. A diagram with nothing in it, which some tools write for a sub-process that is closed, is left out
- Events have their ring and the picture in it: start, intermediate, boundary and end events, for a message, a timer, an error, an escalation, a signal and the others, with a dashed ring where an event doesn't interrupt
- Tasks have the mark of their kind, for a person, a service, a script and so on, and the marks of a loop, of several instances, of compensation and of a sub-process that is closed. A sub-process shown open, a transaction, an event sub-process and a call activity have their frames
- Gateways, pools and lanes, data objects and data stores, notes and groups
- Sequence flows, with the mark of a default one or a conditional one, message flows and associations run through the very points that the file gives
- A name is where the file puts it. Where the file doesn't say, it is under its event, gateway or piece of data, and in the middle of its line
- The colours that a diagram gives a shape, as bpmn.io writes them, are kept
- Click a shape or a line and the thing it shows is selected in the XML; move the caret into a thing, or into its shape in the diagram's part of the file, and the drawing marks it
- **File > Convert to draw.io** opens the diagrams as the pages of a draw.io file, each line joined to its shapes, which draw.io can edit
- Light and dark follow the editor's switch, and a diagram exports to SVG and PNG as any drawing does

**What it was tried on.** The 22 reference diagrams of the [BPMN Model Interchange Working Group](https://github.com/bpmn-miwg/bpmn-miwg-test-suite)'s test suite, and what bpmn.io (Camunda Modeler), SAP Signavio, Enterprise Architect and Bizagi Modeler made of them: 130 files, every diagram of which draws. A tool's own file is drawn as that tool wrote it, which is not always as the reference has it: Bizagi, for one, leaves the cross out of an exclusive gateway. If a file of yours draws wrongly, an issue with the file, or a part of it, is welcome.

What it doesn't have:

- A way to edit a diagram other than as XML
- A drawing of a process that has no diagram in the file: allograph lays nothing out for it
- Choreographies and conversations: their shapes are plain boxes with their names

## draw.io diagrams

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/drawio-dark.png">
    <img src=".github/images/drawio-light.png" alt="allograph with the XML of a draw.io file on the left and its AWS diagram on the right" width="900">
  </picture>
</p>

allograph shows a draw.io file with draw.io's own viewer, so it looks as it does in draw.io. The file's XML is in the editor, and the preview follows what you change there.

- Opens `.drawio`, `.dio` and `.xml` files, and the diagram that draw.io stores inside a `.drawio.svg` or `.drawio.png` export
- Draws shapes from draw.io's stencil libraries, such as AWS, Azure, Cisco and Kubernetes, without a network
- **Pages and layers**: each page is a tab below the drawing, and a button beside the tabs shows or hides layers
- **Shapes and their XML stay together**: click a shape to select its XML in the editor; move the caret through the XML and the shape it belongs to is marked, on whichever page it is
- **Go to a shape by its label**: type part of it in the command palette, and the shape is marked, centred and selected in the XML
- Follows light and dark with draw.io's own dark colours; a file whose colours are fixed keeps its white page
- **Expand XML** unpacks a file whose pages are stored compressed, and indents it, so you can read and edit it
- **Save** writes the XML back as a `.drawio` file, which draw.io opens as usual
- Export and copy work as they do for Mermaid
- **Convert to draw.io**, in the **File** menu and the command palette, turns the Mermaid diagram in the editor into a draw.io file. It uses draw.io's own Mermaid converter, the one behind its **Insert > Mermaid**, so the shapes are laid out and styled by draw.io and differ a little from Mermaid's drawing. It places the shapes with dagre, unless the diagram asks for ELK itself; **Convert to draw.io (ELK layout)**, beside it, has draw.io's ELK place them. The Mermaid source stays inside the file: draw.io can open the group of shapes as Mermaid again
- **Convert to Mermaid**, in the same two places, turns the page shown of a draw.io file into a Mermaid flowchart: shapes become nodes, containers and swimlanes subgraphs, and connectors links, with their labels, outlines, line styles and colours. A list, a class or a table becomes one node with a line for each row. A page that draw.io or allograph made from Mermaid gives back the Mermaid source kept in the file, unchanged, even if its shapes were edited since

What it doesn't do:

- It is a viewer with a text editor, not a drawing tool: you change a diagram by editing its XML, not by dragging shapes
- **Convert to Mermaid** always writes a flowchart, which Mermaid lays out again: positions, sizes, pictures and icons are not carried over. A shape with neither a label nor a connector is left out, and so is a connector with a loose end. Neither Mermaid nor draw.io has a converter for this direction, so this one is allograph's own
- A diagram converted to draw.io is laid out with dagre or ELK, the two layouts draw.io's converter has, and not with the layout chosen for Mermaid in the editor: the converter has an older Mermaid of its own inside
- Maths formulas show as they are written, because the viewer's maths script isn't in the page
- A PNG export leaves out pictures that the diagram only links to on the web

## Keyboard shortcuts

On a Mac, use <kbd>Cmd</kbd> instead of <kbd>Ctrl</kbd>. **Help > Keyboard shortcuts** lists them all in the editor.

| Action | Shortcut |
| --- | --- |
| Command palette | <kbd>Ctrl</kbd>+<kbd>K</kbd> |
| Menu bar, then the arrow keys | <kbd>F10</kbd> |
| New diagram | <kbd>Alt</kbd>+<kbd>N</kbd> |
| Open | <kbd>Ctrl</kbd>+<kbd>O</kbd> |
| Save, Save as | <kbd>Ctrl</kbd>+<kbd>S</kbd>, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> |
| Rename | <kbd>F2</kbd> |
| Find in the source | <kbd>Ctrl</kbd>+<kbd>F</kbd> |
| Comment or uncomment lines | <kbd>Ctrl</kbd>+<kbd>/</kbd> |
| Move lines up or down | <kbd>Alt</kbd>+<kbd>↑</kbd>, <kbd>Alt</kbd>+<kbd>↓</kbd> |
| Side by side, source only, drawing only, stacked | <kbd>Alt</kbd>+<kbd>1</kbd>, <kbd>Alt</kbd>+<kbd>2</kbd>, <kbd>Alt</kbd>+<kbd>3</kbd>, <kbd>Alt</kbd>+<kbd>4</kbd> |
| Zoom to fit | <kbd>Alt</kbd>+<kbd>0</kbd> |
| Next or previous page of a draw.io file | <kbd>Alt</kbd>+<kbd>Page Down</kbd>, <kbd>Alt</kbd>+<kbd>Page Up</kbd> |

## Mermaid 13

allograph draws Mermaid diagrams with Mermaid 13.0.0. Until that version was released it carried Mermaid 12 as well, and let you switch between the two. What is different from 12:

- **Layout engines** are Layered (the default), Compass and Swimlane. Mermaid 13 takes `dagre` as another name for Layered. ELK and Grid are add-ons to it now, and are not in allograph: a diagram that asks for one is drawn with Layered, and a warning says so
- **Looks** (Classic, Neo, Sketch) are gone: a theme is all there is to choose. A diagram that still sets `look` is drawn without it, with a warning
- **Themes** `default` and `dark` have new designs. The old ones are still there, as Classic and Classic Dark
- **Errors** give the line as it is numbered in the editor, front matter and comments included

A draft that an earlier allograph kept comes over as it was: a choice of Default or Dark becomes Classic or Classic Dark, and a Layered or Swimlane layout is kept.

## Build from source

You need Windows 10 or later, and an internet connection for the first build. In the project folder, run:

```powershell
.\app\build-allograph.bat
```

This creates `app\dist\allograph.html`. The first build downloads Mermaid, PlantUML, Graphviz, D2 and the draw.io viewer listed in `app/third-party/third-party.json`, and every build checks them against their SHA-256. The same sources always give the same file, byte for byte.

| Command | What it does |
| --- | --- |
| `app\build-allograph.bat` | Builds the editor |
| `app\build-allograph.bat C:\path\page.html` | Builds it to another file |
| `app\build-allograph.bat -FetchOnly` | Only downloads and checks Mermaid, PlantUML, Graphviz and the draw.io viewer |
| `app\check-allograph.bat` | Checks that the built page draws a diagram, offline, with Mermaid, with PlantUML, with Graphviz, with D2 and with the draw.io viewer (needs Microsoft Edge) |
| `allograph.bat` | Serves the project folder and opens the source version of the editor |

## Development

The editor is plain HTML, CSS and JavaScript, with no framework or package manager.

1. Run `app\build-allograph.bat -FetchOnly` once to download Mermaid, PlantUML, Graphviz and the draw.io viewer.
2. Start `allograph.bat`, or open `app/src/allograph.html` in your browser. PlantUML needs the first way: its engine is a module, which a browser only loads from a server.
3. Edit the files in `app/src/` and reload the page.

| Path | Contents |
| --- | --- |
| `app/src/` | The editor's page, styles, code and logo |
| `app/third-party/` | The list of Mermaid, PlantUML, Graphviz and draw.io files with their checksums, and licence notices |
| `app/dist/` | The built page (not in the repository) |
| `.github/workflows/` | The workflows that build a release and put it online |

**To change the Mermaid version,** edit its address, path and SHA-256 in `app/third-party/third-party.json`, and its path in `MERMAID_FILE` in `app/src/allograph.js`. The build stops if the two don't match. Mermaid publishes a licence and a notices file with each version, and both are pinned beside the script. After a change of version, load every Mermaid template and try the three layouts: the editor offers the themes and layouts by name, and a new version can rename them.

**To change the draw.io version,** do the same for the viewer, its stencils, its ELK layout and its Mermaid converter, whose paths are in `DRAWIO_FILES` and `DRAWIO_MERMAID_FILES` in `app/src/allograph.js`, and make a notices file for the new version. Then run the check: the editor replaces a few of the viewer's functions so that it loads nothing from draw.io's servers (see `startDrawio`), and a new version can move them. The check doesn't cover the converter, so convert a Mermaid diagram by hand as well, once with Dagre and once with ELK as the layout engine. **Convert to Mermaid** reads the page through the viewer, so convert a draw.io file by hand too.

**To change the PlantUML version,** do the same for its engine, its themes and its icons, whose paths are in `PLANTUML_ENGINE` and `PLANTUML_EXTRAS` in `app/src/allograph.js`, and make a notices file for the new version. The files come from the npm package `@plantuml/core`; allograph leaves out its emoji, and its copy of Graphviz, because it has a newer one. The two parts of the standard library are not in that package: they come from PlantUML's repository, at the tag of the same version, and each is a library of its own in `app/third-party/third-party.json`, with the licence of the project it is from. After a change of version, check in that project which version of it the new file holds. The editor reads a mistake back from the picture PlantUML draws of it (see `plantumlProblem`), so after a change of version check that an error still names its line.

**To change the Graphviz version,** do the same for Viz.js, which is Graphviz built for browsers: its path is `GRAPHVIZ_FILE` in `app/src/allograph.js`. Set `graphviz` in `app/third-party/third-party.json` to the version of Graphviz inside the new Viz.js, which the check compares with what the page shows, and make a notices file for the new version. `lib/provenance.json` in the npm package `@viz-js/viz` names that version, and those of the other software inside. Check the licence of that Graphviz too: it is the Eclipse Public License 1.0 up to Graphviz 14.1.2 and 2.0 after it.

**To change the D2 version,** do the same for D2.js: its module and the script of its worker, whose paths are `D2_ENGINE` and `D2_WORKER` in `app/src/allograph.js`. Set `d2` in `app/third-party/third-party.json` to the version of D2 inside the new D2.js, which the check compares with what the page shows. D2.js publishes a licence and a notices file with each version, and both are pinned beside the module. The page hands the module its worker as a `data:` address, because a page opened from disk may not start the module's own (see `loadD2`): after a change of version, run the check, which opens the page from disk.

<details>
<summary><strong>Make a release</strong></summary>

1. Set `VERSION` in `app/src/allograph.js`, for example to `0.2.0`, then commit and push.
2. Tag that commit and push the tag:

   ```powershell
   git tag v0.2.0
   git push origin v0.2.0
   ```

3. GitHub builds the page, checks it and attaches it to a draft release. Review the draft under **Releases**, then publish it.
4. Publishing also puts that page [online](https://konstantinos-mavridis.github.io/allograph/), unless it is a prerelease.

The workflow stops if the tag doesn't match `VERSION`, or if the page fails its check.

</details>

## Licence

Copyright (C) 2026 Konstantinos Mavridis

allograph is free software under the [GNU Affero General Public License, version 3](LICENSE) only. You may use, share and change it. If you pass on a changed version, or let others use one over a network, you must offer them its source code under the same licence. It comes without any warranty.

**Your diagrams are yours.** The licence covers the editor, not what you make with it.

allograph includes [Mermaid](https://github.com/mermaid-js/mermaid) (MIT), [PlantUML](https://github.com/plantuml/plantuml) (MIT) with [C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML) and [Archimate-PlantUML](https://github.com/plantuml-stdlib/Archimate-PlantUML) (both MIT) of its standard library, [Graphviz](https://gitlab.com/graphviz/graphviz) (EPL 2.0) as [Viz.js](https://github.com/mdaines/viz-js) (MIT), [D2](https://github.com/terrastruct/d2) (MPL 2.0) as D2.js, the [draw.io](https://github.com/jgraph/drawio) viewer (Apache 2.0) and the libraries inside them, each under its own licence. Smetana, the part of PlantUML that is a translation of Graphviz, is under the EPL 1.0. To read them all, choose **Help > Licences** in the editor. allograph is an independent project, not affiliated with the Mermaid project, with PlantUML, with Graphviz, with D2 or Terrastruct, with draw.io or with JGraph.

The name is set in [Jost](https://github.com/indestructible-type/Jost), by indestructible type, a typeface under the SIL Open Font License. It is in the page as a drawing of the nine letters, not as a font.
