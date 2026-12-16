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
  <strong>Mermaid, PlantUML, Graphviz and D2 diagrams as code, and ArchiMate and UML models, Structurizr workspaces, DBML schemas, Compose files, BPMN, draw.io and Visio diagrams, Excalidraw sketches and OpenAPI and AsyncAPI descriptions too.</strong><br>
  A complete <a href="https://mermaid.js.org/">Mermaid</a>, <a href="https://plantuml.com/">PlantUML</a>, <a href="https://graphviz.org/">Graphviz</a> and <a href="https://d2lang.com/">D2</a> editor, and a viewer of <a href="https://www.opengroup.org/archimate-forum/archimate-overview">ArchiMate</a> and <a href="https://www.uml.org/">UML</a> models, of <a href="https://structurizr.com/">Structurizr</a> workspaces, of <a href="https://dbml.dbdiagram.io/">DBML</a> schemas and <a href="https://docs.docker.com/compose/">Docker Compose</a> files, of <a href="https://www.bpmn.org/">BPMN</a>, <a href="https://www.drawio.com/">draw.io</a> and Visio diagrams, of <a href="https://excalidraw.com/">Excalidraw</a> sketches and of <a href="https://www.openapis.org/">OpenAPI</a> and <a href="https://www.asyncapi.com/">AsyncAPI</a> descriptions, in a single HTML file.
</p>

<p align="center">
  <a href="https://konstantinos-mavridis.github.io/allograph/"><strong>Try it online</strong></a> ·
  <a href="https://github.com/Konstantinos-Mavridis/allograph/releases/latest">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#comparing-two-files">Compare</a> ·
  <a href="#plantuml-diagrams">PlantUML</a> ·
  <a href="#graphviz-graphs">Graphviz</a> ·
  <a href="#d2-diagrams">D2</a> ·
  <a href="#archimate-models">ArchiMate</a> ·
  <a href="#uml-models">UML</a> ·
  <a href="#bpmn-diagrams">BPMN</a> ·
  <a href="#openapi-and-asyncapi-descriptions">OpenAPI</a> ·
  <a href="#structurizr-workspaces">Structurizr</a> ·
  <a href="#dbml-schemas">DBML</a> ·
  <a href="#docker-compose-files">Compose</a> ·
  <a href="#drawio-diagrams">draw.io</a> ·
  <a href="#excalidraw-sketches">Excalidraw</a> ·
  <a href="#visio-drawings">Visio</a> ·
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

Write a diagram as text and see it drawn as you type, or open a draw.io file, a BPMN file, an ArchiMate model, an Excalidraw sketch or a Visio drawing and see it drawn by draw.io's own viewer, or a UML model, a Structurizr workspace, a DBML schema or a Docker Compose file and see the diagrams that PlantUML draws of it. allograph is one HTML file of about 16 MB with Mermaid, PlantUML, Graphviz, D2 and the draw.io viewer already inside, so it works offline and needs no installation, account or server. You can keep it on a USB stick, email it or put it on an intranet page.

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
    <img src=".github/images/start-light.png" alt="allograph's start screen: start from a template, open a file or a folder, start with an empty diagram, or continue with the diagram in the editor" width="900">
  </picture>
</p>

You need a current desktop browser. Each release is tested in Microsoft Edge. In Edge and Chrome, **Save** writes straight back to the file you opened; browsers that don't support this download a copy instead. Before it writes, Save looks at the file: if another program changed it since allograph read or saved it, allograph asks whether to overwrite the file or to open it as it is now. A file is written in the encoding it was read in: UTF-8 as a rule, or what the first line of an XML file names, such as the windows-1252 of Enterprise Architect, or UTF-16. Where that encoding can't hold the text, or is one that allograph can't write, the file is saved as UTF-8 and its first line is changed to say so.

## Features

**Write**

- Live preview, syntax highlighting, and errors linked to the line they are on
- The drawing leads back to its source: click a shape, a label or a title and the text that made it is selected
- Find in the source with <kbd>Ctrl</kbd>+<kbd>F</kbd>
- A start screen when it opens: start from a template, open a file, start with an empty diagram, or continue with the draft kept from last time. A switch on it stops it from coming up, and **Help > Start screen** brings it back
- **File > New** starts an empty document of a kind that people write: Mermaid, PlantUML, Graphviz, D2, Structurizr, DBML, OpenAPI, AsyncAPI or Compose. An example of the kind is only suggested: it stands faded in the editor and is drawn faded on the canvas. Typing or pasting starts your own text, and <kbd>Tab</kbd>, or **Keep the example**, makes the example your text, which undo takes out again. The document is empty until then: it is not marked as edited, and leaving it asks nothing
- What a tool saves has no **New**: an ArchiMate or UML model, a BPMN file and a draw.io drawing are opened, or started from a template
- 94 templates, grouped by engine, with previews drawn for light or dark as the editor is: 39 for Mermaid, one for every diagram type that Mermaid 13 has, from flowcharts, sequence and class diagrams to agent flows and the tree of a JSON or a YAML document, 12 for PlantUML, 7 for Graphviz, 5 for D2, 4 for ArchiMate, 4 for UML, 4 for BPMN, 2 for OpenAPI, 2 for AsyncAPI, 2 for Structurizr, 2 for DBML, 2 for Compose, 1 for Excalidraw and 8 for draw.io. Of each kind that a tool saves, one is a small file to start from
- A template is looked at before it is used. In **File > New from template**, the kinds stand in a list with how many templates each has, and a line above the templates of a kind says what a file of it is. A click picks a template, which is then drawn large beside the others, with the kind of file it is, what draws it, the name it opens under, how many lines and diagrams it holds, and how its text starts. **Use this template**, <kbd>Enter</kbd> or a double click starts from it. One search goes through names, descriptions and kinds, and marks what it found
- Opens `.mmd`, `.mermaid` and `.txt` files, [PlantUML files](#plantuml-diagrams), [Graphviz files](#graphviz-graphs), [D2 files](#d2-diagrams), Markdown files with a Mermaid, PlantUML, Graphviz or D2 block, [ArchiMate models](#archimate-models), [UML models](#uml-models), [BPMN files](#bpmn-diagrams), [OpenAPI and AsyncAPI descriptions](#openapi-and-asyncapi-descriptions), [Structurizr workspaces](#structurizr-workspaces), [DBML schemas](#dbml-schemas), [Docker Compose files](#docker-compose-files), [Excalidraw sketches](#excalidraw-sketches), [draw.io files](#drawio-diagrams) and, as a draw.io file, [Visio drawings](#visio-drawings); you can also drop a file onto the page
- Opens a [folder of files](#a-folder-of-files) into a list to search and to open from, with the formats in it that are known and not drawn yet
- [Compares two files](#comparing-two-files) by the components and dependencies that each holds, whatever the two are drawn with: a Visio drawing with a Mermaid diagram, a model with a drawing of it
- Says [what a change to a component may reach](#the-impact-of-a-component): what leads to it and what it leads to in the document, directly and through others
- Holds a document against [rules that you write](#rules-for-an-architecture): no ways round, what must not lead where, who alone may lead to something, and layers
- Writes a [review of a change](#reviewing-a-change) between two files as one HTML file: what changed, what the change reaches, and which rules it breaks that held before
- [Converts to Mermaid](#converting-to-mermaid) what a file of any other kind holds, to go on with as code: a sequence, an entity relationship, a class or a state diagram where the file is one, with its messages, columns, members and states, and otherwise a flowchart of its components, their groups and their dependencies
- A diagram pasted in its Markdown fence, as one copied out of a chat, a wiki or a README comes, is pasted without the fence. Markdown pasted as the whole text gives the diagram block in it, as opening a Markdown file does
- Markdown is read the same way wherever it comes from: a file that is opened, a paste, a file of a [folder](#a-folder-of-files) and one of the two of a [comparison](#comparing-two-files). A block is a diagram where its fence says so, as <code>```mermaid</code> does, or else where its text starts as a diagram does, and a PlantUML block may leave out its `@startuml`. Where Markdown holds several diagrams, allograph asks which one is meant, with the heading that each stands under and how it starts, and takes none if none is chosen. A text file, or one named as a diagram, that holds Markdown with a diagram in it, as a chat that was saved does, opens as that diagram too
- A menu bar, as in a desktop application: **File**, **Edit**, **View** and **Help**, the same whatever is open
- What one kind of diagram leaves to choose is on the drawing itself. A button in its top right corner shows the choice made and opens the rest: Mermaid's theme and layout, a PlantUML diagram's theme, or the layout engine of Graphviz or of D2. The pages and layers of a draw.io file, the views of an ArchiMate model and the diagrams of a UML model, a BPMN file, a Structurizr workspace or a description of an API are tabs below it. A right click on the drawing opens a menu with the same choices
- A command palette that searches every command, theme and template, and the shapes of a draw.io page
- Four layouts: source and drawing side by side or stacked, source only, or drawing only

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/templates-dark.png">
    <img src=".github/images/templates-light.png" alt="allograph's template window: the kinds in a list on the left, a preview of each template in the middle, and the picked template on the right, drawn large with what it is and how its text starts" width="900">
  </picture>
</p>

**Style**

- One switch for light or dark: the interface, the canvas and the diagram follow it together. allograph opens light, and from then on as you left it, from the first moment that the window shows anything
- A loading screen while the page comes: online it is some 17 MB, most of it the engines, and the bar on the screen shows how much of it is there. Opened from disk the page is there in a moment, and the screen passes before its logo has come up
- [Mermaid 13](#mermaid-13) with its 13 themes. The picker shows the light ones in light and the dark ones in dark, and remembers your choice for each
- A choice of layout engines and canvas grids
- PlantUML's own 43 themes and Graphviz's eight layout engines, from the same button on the drawing as Mermaid's themes

**Share**

- Export to SVG, or to PNG at 1× to 4× with a solid or transparent background
- Copy the diagram as an image, as SVG or as its source
- [A diagram as text](#a-diagram-as-text): the drawing in box-drawing characters or plain ASCII, to paste into a code comment, a commit message or a terminal
- What is exported or copied is the text as it is: a change that is still being drawn is waited for, and while the text has an error, and the canvas shows the last drawing that worked, nothing is exported and the Export menu says why

**Private by design**

- The editor makes no network requests of its own, and has no tracking
- **Offline check**, in the **Help** menu, the command palette and About, shows it rather than says it. As it opens, each of the six engines is started and draws a small diagram of its own. Then it lists what is inside the file, the fonts your diagrams use, every address the browser was asked for since the page opened, and what the diagram shown names outside the page: pictures, each with the line it is on, and links. Its verdict is one line, such as "Ready to work offline" or "This diagram needs a connection", and the report can be copied
- Your draft and settings stay in your browser's local storage, and so does a document that the draft was converted from
- The online version is the same file, hosted on GitHub Pages: your diagrams are not uploaded, but GitHub can log visits, as any web host can
- A diagram can name pictures and fonts on the web. Your browser then fetches them to show the diagram, as it would in any viewer. For a draw.io file this includes draw.io's clip art and Google Fonts

## A folder of files

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/folder-dark.png">
    <img src=".github/images/folder-light.png" alt="allograph's folder list: every file of a folder with its kind and what it holds, searched for a word, with each match shown in the words around it" width="900">
  </picture>
</p>

An architecture is rarely one file: it is a folder of them, of many kinds and from many tools. **File > Folder > Open folder** reads a folder, with the folders inside it, into a list. So does **Open a folder** on the start screen and, in Edge and Chrome, dropping a folder on the window.

- Each file is listed with what it is, what it holds, the tool that made it where the file says so, when it was changed and its size
- One search goes through the names and through what the files hold: the labels of a diagram, the names in a model, the paths of an API, the words on the pages of a Visio drawing. Each match is shown with the words around it
- The kinds that the folder has stand above the list, each with how many files the search leaves it, and a click on one shows only that kind. A click on a column heading sorts by it
- A file of a kind that allograph draws opens in the editor with a click, and in Edge and Chrome **Save** writes back to it. **Next file** and **Previous file** go through the list without opening it
- A Markdown file opens as the diagram block in it, or as the one you choose of several, a picture that draw.io exported as the diagram stored in it, and a Visio drawing as the [draw.io drawing](#visio-drawings) that allograph makes of it
- **Read again** takes in what was added, removed or changed since
- Nothing is uploaded: the folder is read in the page, as a single file is

**Formats that are known and not drawn yet.** Of these, allograph says what the file is and reads what there is to read, so that the file is listed and found. A click on one shows what was read. Two of them can be [compared](#comparing-two-files) with another file: GraphML and GEXF.

| Format | What is read of it |
| --- | --- |
| DMN and CMMN | The decisions or the cases by name, and the tool that exported them |
| GraphML and GEXF | How many nodes and edges |
| XML Schema and JSON Schema | Elements and types, or title and properties |
| Kubernetes | What kinds of thing there are in a manifest, and their names |
| Terraform, as `.tf` or as the JSON of a plan | The resources |
| SysML v2 | Its definitions by name |
| FHIR StructureDefinition | Title, kind and type |

**What the list does not do**

- PDF, Word, PowerPoint and Excel files and pictures are listed by name, and what is in them is not read
- A project file of Enterprise Architect (`.qea`, `.eap`) and a Visio file from before 2013 (`.vsd`) are listed and not read. An XMI export of the one and a `.vsdx` of the other are
- Of a file over 2 MB only the start is read, and it does not open
- A folder is read up to 3,000 files. Folders and files whose names start with a dot, and `node_modules`, are left out
- The list is not kept: when allograph is opened again, the folder has to be opened again
- The YAML of a Kubernetes manifest is read line by line, with no parser, so a file laid out in an unusual way may show fewer names
- Firefox and Safari hand over the files of a folder and no way back into it: files open, but **Save** downloads a copy and **Read again** is not offered
- It was tried on 300 public files from the makers of the tools and formats, in one folder: among them 26 drawings that Visio saved, and eight damaged ones, which are listed as files that could not be read. It was also tried on a folder of 1,200 files. It was not yet tried on a team's own folder

## Comparing two files

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/compare-dark.png">
    <img src=".github/images/compare-light.png" alt="allograph's Compare window: a Visio drawing beside a Mermaid flowchart, with a rename to confirm and the components and dependencies that were added and removed" width="900">
  </picture>
</p>

One architecture drawn in Visio and drawn again in Mermaid looks like two different things, and a comparison of the two pictures finds that everything changed. **File > Compare** compares what the two files hold. Each is read into its components, by their names, and into its dependencies: what leads from one component to another. How either file is drawn plays no part in it.

| Change | For example |
| --- | --- |
| Component added | Fraud Detection Service |
| Component removed | Legacy ESB |
| Dependency added | Payments → Kafka |
| Dependency removed | Payments → Oracle DB |
| Communication changed | Payments → Notification Service: synchronous → asynchronous |
| Component changed | db: image: postgres:16 → postgres:17 |
| Dependency changed | orders → users: reference by seller removed |
| Component possibly renamed | Customer Manager → Customer Service |
| Component moved | Payments: Core → Platform |
| Presentation only | Layout, shapes and colours |

- The two files are **Before** and **After**. Each is the document in the editor, a file from a picker, or a file chosen in the [folder's list](#a-folder-of-files), where **Compare** is a button too. The two can be swapped
- **Names are what components are matched by.** Two components are the same when their names are, whatever their case and punctuation: `PaymentService`, `payment_service` and `Payment Service` are one name
- **A guess is asked about, and never assumed.** A component that only one file has may be in the other under another name. allograph offers such a pair where the two names are alike, where one is the first letters of the other, or where the two have the same neighbours, and it says which. The two are taken for one component when you answer **The same**. Until you answer, neither is listed as added or removed, and their dependencies are left out, with a line that says how many wait. An answer can be taken back
- **Communication changed** is said of a dependency that both files have: where it leads the other way, where its label is another, or where it went from a call that is waited on to one that is not. A sequence diagram says which of the two a message is by the head of its arrow, a Structurizr model by its interaction style, and what an AsyncAPI description holds is asynchronous. Elsewhere allograph goes by the words on the line, such as REST, gRPC and JDBC, or events, publishes, queue and Kafka, and says that it did
- Between two files of one notation more is compared: the kind of line and of relationship, and where a component was only moved, reshaped or recoloured, which is counted under **Presentation only**. Two files of different notations are said to be that, and their looks are not compared
- **What a file says of a component is compared too**, between two files of one notation, and listed under **Components changed**: the columns of a table with their types and keys, the attributes and operations of a class, and of a service in a Compose file its image or build, the ports it publishes, the volumes it keeps, the networks it is on, its replicas and its profiles. These are what the drawing of the file shows. Two notations write them in two ways, an `int` here and an `integer` there, so between two notations they are left out, and the comparison says so where both files have them
- **A dependency is what joins two components, and it can be made of more than one line**: two references from one table to another, each by a column of its own, or two messages. Such a dependency is counted once, and a file that has one says how many lines its dependencies are made of. **Dependencies changed** lists what differs within one that both files have. A reference is told from the others by its columns, so one that was added or removed is listed, in any two files that name the columns. Between two files of one notation a line is also told by its words, where the two share some, and what a line says of itself is compared: how many there are at each end of a reference, and of a Compose dependency what it waits for (started, healthy or completed) and whether it must be there
- **The level of detail can be chosen.** One file may show a thing as a whole where the other shows what is in it: a container in a diagram of containers, and its components in the model. Compared as each is, little of the two matches, and the comparison says under its summary how many components are parts of what the other file shows as a whole. **Folded to match** folds those parts into that whole, so the two are compared at the level of the coarser one. **Groups only** folds every component of both files into the outermost group that it is in. A dependency of a part is then one of its group, one between two parts of a group is none, and the comparison says how many components it folded and into what
- **A row leads to where it is written.** Where a file says where its things stand in its text, a row names the line in each of the two files, and a click on it selects that text in the editor: a table, a column, a reference, a service, the line of its image or of what it waits for. A file that is not the document in the editor is opened first, as opening it by itself would, and the comparison stays the one it was. DBML schemas, Compose files, Structurizr workspaces, OpenAPI and AsyncAPI descriptions and UML models say where so far
- **Copy as Markdown** copies the comparison as a table, for a review, a ticket or a wiki
- **Save review** writes the comparison, what the change reaches and the rules it breaks into one HTML file: see [Reviewing a change](#reviewing-a-change)
- Nothing is uploaded: both files are read in the page

**What is read of each kind of file**

| File | Its components | Its dependencies |
| --- | --- | --- |
| Mermaid | The nodes of a flowchart, the participants of a sequence diagram, classes, states, entities, the elements of a C4 diagram, the services of an architecture diagram, blocks, requirements | Edges, messages, relations and transitions |
| PlantUML | What PlantUML marks as a thing in its drawing: components, classes, entities, the elements of a C4 diagram, the participants of a sequence diagram | The lines and the messages between them |
| Graphviz and D2 | Nodes, and shapes | Edges, and connections |
| draw.io | The shapes of every page that have a label, or a text in or beside them | The lines that are attached to two shapes, or end on them |
| Visio `.vsdx` | The shapes of every page that have text, also where a drawing is in a group | The connectors that are glued to two shapes, or end on them |
| Excalidraw | The shapes that have text bound to them, or standing in or beside them | The arrows that are bound to two shapes, or end on them |
| ArchiMate | The elements of the model, whatever its views show | Its relationships |
| UML | Classes, interfaces, components, actors, use cases, nodes and artifacts, a class with its attributes and operations, and the states of a state machine | Associations, communication paths, generalizations, realizations, deployments, manifestations and dependencies, and the transitions of a state machine, each with what sets it off |
| BPMN | Tasks, subprocesses, and events and gateways that have a name | Sequence flows and message flows |
| Structurizr, as DSL or JSON | People, systems, containers and components, each with its description, its technology and its tags, and the things that are none of C4's | Relationships |
| OpenAPI | Operations, those of webhooks among them, each with its id and parameters, and schemas, each with its properties | Which operation takes or returns which schema, and which schema has which |
| AsyncAPI | The application and its channels | What it sends, what it receives and what it answers, each with the messages that go along it |
| Docker Compose | Services, each with its image or build, ports, volumes, networks, replicas and profiles | `depends_on`, with what it waits for and whether it must be there, and `links`, `volumes_from`, `extends` and a network that is shared |
| GraphML and GEXF | Nodes | Edges |
| DBML | Tables, each with its columns, their types and their keys | References, each by its columns and with how many at each end |

Whatever its kind, a file is read into one model: its things and the lines between them, each with the file's own name for it, what the file says of it, and where it is written, for the kinds that say. The comparison, the [conversion to Mermaid](#converting-to-mermaid) and the [diagram as text](#a-diagram-as-text) read that model and nothing else of the file.

Mermaid, PlantUML, Graphviz and D2 are asked themselves what a text holds, so what is compared is what each engine would draw. Mermaid and D2 hand over the model that they read, Graphviz its graph, and PlantUML marks each thing and each line in its drawing.

**A drawing is read by where its things stand, too.** A drawing says less than it shows: its author put a caption under an icon and drew a line up to a box, and the file knows of neither. So in a draw.io file, a Visio drawing and an Excalidraw sketch:

- A text that stands by itself in a shape with no label, or right beside it, is taken for its label
- A line that is attached to nothing and ends on a shape is taken to lead to it. A drawing that Lucidchart exported as Visio has all of its connectors so
- A shape with no name that is part of a named one, or lies on it, stands for it: a port on a component
- A stencil shape of Visio is one thing whatever it is made of, with the text that its master gives it. A group that was drawn around such shapes is not, so a drawing that was grouped as a whole is still read

Each of these is a reading and no fact of the file, and the comparison says under its rows how many shapes and lines it read so.

**What the comparison does not do**

- Things of one name in a file are one component, wherever they are: on two pages, in two views, or twice on one
- A component that was split into two, or two that became one, is not recognised: it is listed as removed and added
- Folding goes by the groups that a file has: the subgraphs of Mermaid, the packages and boundaries of PlantUML, the containers of D2, draw.io and Visio, the systems and containers of Structurizr, the lanes and pools of BPMN, the packages of UML, the tags of OpenAPI. An ArchiMate model has none, as its composition and aggregation relationships are not taken for groups. A cluster in a cluster of Graphviz, a package in a package of UML and a lane in a pool of BPMN are known one level deep
- A thing with no name is no component: a junction, a gateway, the start of a state machine, an icon with neither a label nor a caption. What leads into it is taken to lead on to where it leads. For a drawing the comparison says how many such things have lines to them
- A line that ends on no shape at one of its ends is left out, and the comparison says how many were
- A line with no arrowhead in one file and with one in the other is not counted as a change, since one of the two just does not say. Where Visio leaves the arrowheads of a connector to its theme, the connector is read as leading from where it begins to where it ends, and the comparison says so
- In Visio a text that stands alone is a shape like any other, and is listed as a component unless it has neither a line around it nor a fill
- What is synchronous is read from words in English, where the notation does not say it
- PlantUML is drawn in order to be read, so a diagram with an error cannot be compared. An activity diagram, a mind map and a Gantt chart have no components to compare, in PlantUML and in Mermaid
- Of a Markdown file one diagram block is compared, read as the editor would open it: the one you choose, where the file has several. Of a Visio file from before 2013, and of the other formats in the folder's list, nothing is
- The differences are listed, and are not marked on a drawing

**What it was tried on.** Files written for it in each of these formats, allograph's 78 templates, of which 52 have components to compare, and 127 public files that came out of the tools themselves:

- Where the same thing exists twice, the two agree. Archi's three example models, the largest of 504 elements and 662 relationships, hold the same as Archi's own file and in the exchange format. Six APIs hold the same as YAML and as JSON. Structurizr's big bank holds the same as DSL and as a JSON workspace, but for one relationship that the two files do word differently
- Of four processes of the BPMN interchange tests, each as the reference and as Signavio and Camunda Modeler exported it, two exports hold the same as the reference. The others differ, and each difference is in the files: a gateway renamed, names left empty, a lane numbered differently, a name whose umlaut was saved wrongly, which the comparison offers as a possible rename
- 26 drawings that Visio or Lucidchart saved, 18 of draw.io's examples and one Excalidraw scene: all are read, and what the three readings of drawings above take in comes from them. A drawing made of icons with no text at all reads as few components, and says so
- Five Enterprise Architect exports of UML, 14 of the 17 samples of C4-PlantUML, and files of GraphML, GEXF, Docker Compose and DBML, of which one that a tool wrote showed its way of writing a reference
- Not read: three C4 samples that need icons or themes that are not in allograph, and four files with nothing to compare in them. It was not yet tried on a team's own files, on a drawing of several hundred shapes, or on a Visio drawing with shapes rotated or flipped, where an end of a line is looked for in the wrong place

## The impact of a component

A change to one thing reaches others. **File > Impact** takes the document in the editor, of any kind that allograph reads, and says of a component what leads to it and what it leads to: directly, and through others.

- The components of the document stand in a list, each with how many lead to it and how many it leads to. One search goes through their names and their groups. The component that the caret is on is the one asked about, where the file says where its things are written
- **Leads to it** lists every component from which a way of arrows leads to the one asked about, and **It leads to** every one that such a way leads to from it. Each says how many lines away it is and through which components, the nearest first. A component on a way round is in both
- **Which of the two a change reaches depends on what an arrow means in the file**, and allograph does not guess it. Where an arrow says that one thing uses, calls or refers to another, as in a Compose file, a schema or a C4 model, a change reaches what leads to it. Where it says that something flows, a change reaches what it leads to. The window says so above what it lists
- **A line that says no direction may lead either way.** What is joined to the component only by way of such a line is listed apart, and is in neither of the two
- A click on a component in what was found asks about that one. Where the file says where a thing is written, its row names the line, and a click selects it in the editor
- **Copy as Markdown** copies what was found of the component as a table, for a review or a ticket
- It reads the model that the comparison reads: components by their names, and a group or a text that stands alone only where a line touches it. Things of one name are one component, and a line from a component to itself leads nowhere: where a document has either, the window says how many. Nothing is uploaded

What it doesn't do:

- It looks at one document. A component of another file is not followed into that file
- It does not weigh a line: a call that happens once a day counts as one that happens a thousand times a second
- The ways are not marked on the drawing

**What it was tried on.** 1,275 public files of thirteen kinds from 41 public repositories, the same that the rules were tried on: 1,070 hold components, 9,549 in all with 9,711 dependencies, the largest a schema of 704 tables. For each of them, what the window would say of some forty of its components was held against a second calculation of where the lines lead, written for the test: the two agree for every one. The largest file is read and followed in well under half a second. Not read are files with nothing to follow in them, such as a Gantt chart, and those that their own engine refuses. It was not yet tried on a team's own files.

## Rules for an architecture

An architecture has rules: this layer does not call that one, nothing but the gateway speaks to the database, nothing leads round in a circle. **File > Rules** holds the document in the editor against rules that you write as text, one to a line, and says which it breaks and where.

| Rule | What it asks |
| --- | --- |
| `no cycles` | No way of arrows leads from a component back to itself |
| `no: web -> db` | No line leads from the one to the other |
| `no: web ->> db` | And no way does, through others |
| `only: api, worker -> db` | No other component leads to it |
| `layers: Web > Logic > Data` | A component of a layer leads to none of a layer before its own |
| `layers strict: Web > Logic > Data` | And to none but its own layer and the next |

- **A name in a rule is the name of a component or of a group**, whatever its case and punctuation, with `*` for any letters: `legacy*`, `*service`. Several names stand with commas between them. A name with a comma or an arrow in it, as real files have them, goes in double quotes: `no: "Copy, sign and scan" -> Archive`. A rule that such a name has parted says so. `group:`, `name:` or `type:` before a name says that only that is meant. A group stands for all that is in it, also in groups within it, so the layers of a diagram can be its groups
- **A rule speaks of arrows as the file has them**: from the component that a line leads from to the one that it leads to. A line that says no direction is held against no rule, and neither is one that leads from a component back to itself, as a table that refers to itself has one. The window says how many there are of each, and how many names are of more than one thing, which are one component
- Each rule is listed with how it stands: it holds, it is broken, or it speaks of nothing that the document has. A rule of the last kind can't be broken, and saying so keeps a misspelt name from passing for a rule that holds. A line of the text that is no rule says why
- What breaks a rule is listed under it: the line, the way that it leads through, or the way round. Where the file says where a thing is written, the row names the line, and a click selects it in the editor
- The rules are checked as you type them. They are kept in the browser with your settings, and **Save rules** writes them to a file, `allograph.rules`, to keep beside what they are of: **Open rules** reads one
- **Copy as Markdown** copies the rules with what breaks each as a table, for a review or a ticket
- allograph starts with one rule, `no cycles`. It reads the model that the comparison reads, and nothing is uploaded

What it doesn't do:

- It looks at the document in the editor, and not at a folder of files at once
- A rule cannot yet speak of what a file says of a component, such as its image or its technology, or of the words on a line
- A way round is right in some diagrams, as in a state machine or a flowchart with a loop: there the first rule is one to take out. Of 35 real state machines, six lead round

**What it was tried on.** The same 1,275 public files: Compose files of 18 projects, Structurizr's workspaces, schemas, Graphviz's own graphs, PlantUML, Mermaid and D2 diagrams, descriptions of APIs, UML models and state machines, BPMN processes, Visio drawings and the ArchiMate models Archisurance and ArchiMetal. Each was held against `no cycles`, against rules about lines that it has, and against its own groups as layers. In 172 of them something leads round, and what `no cycles` finds there is what a second calculation finds, written for the test: as many ways round, and each of them a way round. What the files showed is in the tests: names with commas and arrows in them, which a rule could not say; a real Compose file that the comparison, the impact and the rules refused though it was drawn; and state machines, of which nothing but the name was read. It was not yet tried on a team's own rules.

## Reviewing a change

A review of a change asks three things: what changed, what the change reaches, and whether it breaks what the architecture is to keep to. **Save review**, in the window that compares two files, answers the three for the two that are compared and writes them into one HTML file: to attach to a ticket, to send, to print or to keep.

- **Three numbers stand first**: the differences, the places that newly break a rule, and the other components with a way to or from what changed
- **What changed** is the comparison as the window shows it: the components and dependencies that came, went and changed, each with the line it is written on in the file that has it
- **What the change reaches** lists the components that the change touches, each with what happened to it, what leads to it and what it leads to, the nearest first. Above them it says how many of the other components have a way to or from what changed, and how many have none. One that both leads to what changed and is led to from it is counted once, and how many do both is said. A component that was removed is listed with what led to it and what it led to, as it stood before
- **Rules** holds both files against [the rules that you wrote](#rules-for-an-architecture). Each place that breaks a rule is marked **new with this change**, **as before**, or **no longer so** for one that the change mended. What a change does is thus told from what was wrong already
- A way round, under `no cycles`, is new where one of its lines is new, and no longer so where one of its lines is gone. A group of components that lead round has many ways round and one of them is shown: where the change added a line to the group, the way shown leads along it. A file that is only written in another order has nothing new
- Two versions of one file have one name. The review then calls them the version before and the version after, so that every sentence says which of the two it is about
- A component that may be another under a new name is a guess until you answer it in the window. A review that is saved before then says so at its top, and what leads to and from that component is not in it
- The review is at the level of detail that the two are compared at, and says which where that is not each file as it is
- **The file is one page with its styles in it and nothing else**: no script, no font, no picture and no address. It is light or dark as the reader's system is, and it prints. Nothing is uploaded to make it

What it doesn't do:

- The two drawings are not in the review, and what changed is not marked on a drawing
- It is of two files: a folder of files, or the history of a file, is not reviewed at once
- It is saved as HTML only. As Markdown, the comparison alone is copied, as before

**What it was tried on.** Files written for its tests, and the changes that 33 public projects made to their own files: 43 files, each as it stood at up to nine of the project's releases. That is 275 different versions, 26 MB in all, and 281 steps from one release to the next.

- The Compose files of 18 projects, among them the OpenTelemetry demo, Appwrite, mailcow, Mastodon, Immich, Supabase and Airflow. The API descriptions of 13, in OpenAPI 3 and in Swagger 2: among them Docker's engine, Netlify, Harbor, Argo CD, Ory's Hydra and Kratos, Qdrant, Immich and Backstage's catalog. Seven examples of AsyncAPI, from 2.2 to 3.1, three samples of C4-PlantUML, the example workspace of a Structurizr tool, and the DBML that a generator writes of a Prisma schema
- 272 of the 275 were read: 21,272 components and 24,974 dependencies, up to 779 components in one description of 1 MB. A review was made of 278 steps. 161 of them change what the file holds, by 7,106 differences in all, and 117 do not: there the review says that the two hold the same
- Every review was held against a second calculation, made from the two files without allograph's own: what came and went, what the change touches, how many others it reaches and what leads to each, and 1,769 rules made of the two files, each with what it had to come to. They speak of a line that is new, of one that was there before, of one that is gone, of a way through others, of who alone may lead to a component, and of ways round. None of the 278 reviews disagreed, and none did when all were made again at each of the two coarser levels of detail. The largest is a page of 160 KB, of 654 differences, and it took a sixth of a second to make
- Each of the 2,122 components that came or went is listed with its line, and its name stands on that line or just under it

What these changes showed, each now in the tests:

- **28 of the 80 API descriptions were refused**: those of the four projects whose JSON says what it is far down. Three write their keys in the order of the alphabet and one writes the paths first, so `"openapi"` or `"swagger"` stands after the schemas or the paths, in Weaviate's a few lines before the end. Opened by itself such a file was read, as the whole text is looked through then. The comparison and the folder's list looked at its start only, and now look through all of it too
- **Every one of the 43 files has one name in all its versions**, so a sentence of the review that named a file did not say which of the two it meant. The review now says "the version before" and "the version after" then, and the notes of the comparison say "Before" and "After"
- **In 44 steps a component both leads to what changed and is led to from it.** It was counted with each, so the numbers of the summary added up to more components than there are. It is counted once now, and how many do both is said
- **A way round was told by the components on the one way that is shown.** Writing the check showed what that does: the same group, shown by another way because the file is written in another order, came out as new and as no longer so, and a way that a change added to a group could be passed over. A way round is now new where one of its lines is, and the way shown leads along that line. Qdrant's schemas have three steps with a way round that is new
- **C4-PlantUML's first samples include the library from the address of its earlier home**, which was not taken for the copy inside allograph. It is now. The three samples of the library's first release are still refused, and for what is in them: they are written for the library as it was then, `LAYOUT_WITH_LEGEND` with no brackets, which the library inside allograph does not read

What it was not tried on, and what was seen and left:

- A UML model, an ArchiMate model, a BPMN diagram, a draw.io diagram or a Visio drawing in two versions: no public file of those kinds was found in several released versions. Structurizr and DBML are one file each, and the model of the Structurizr example is the same in all eight versions but for one tag of one system
- Rules that a team wrote: the rules were made of each pair of files
- 34 of the steps have components that may be others under a new name, 243 in all. Those that were looked at are sensible, as a path whose parameter was renamed. Nobody answers them in such a run, so what leads to and from those components is not in these reviews
- In five steps the guesses are not the same when the two files are compared the other way round, as they are picked one after another by how alike the names are. Nothing was changed for that
- A team's own files

## Converting to Mermaid

**File > Convert to Mermaid** opens what the document holds as a Mermaid diagram, from every kind that allograph reads: a Graphviz graph, a D2 or a PlantUML diagram, an ArchiMate or a UML model, a BPMN file, a Structurizr workspace, an OpenAPI or an AsyncAPI description, a DBML schema, a Compose file and an Excalidraw sketch. A draw.io file, and a Visio drawing as one, has [a way of its own](#drawio-diagrams), which goes by its shapes.

A file that is a diagram of one kind is written as that kind, and keeps what a flowchart has no place for:

| What the file is | It becomes | What is kept |
|---|---|---|
| A sequence, of PlantUML, of D2 or of a UML model | `sequenceDiagram` | Who takes part, as an actor, a database or a queue where the file says so, and the messages in their order: an answer in dashes, a message that is not waited on with an open head |
| Tables: a DBML schema, the entities of PlantUML, the SQL tables of D2 | `erDiagram` | The columns with their types and their keys (`PK`, `FK`, `UK`), and each reference with how many at each end and the column it goes by |
| Classes, of PlantUML, of D2 or of a UML model, and the schemas of an API description | `classDiagram` | Attributes and operations with their signs, interfaces and enumerations, packages as namespaces, and each line as what it is: inheritance, realisation, composition, aggregation, with how many at its ends |
| States, of PlantUML, and a state machine or an activity of a UML model | `stateDiagram-v2` | States inside states, where a machine starts and ends, and where its ways part and meet |
| Anything else | a flowchart | The components, the groups they are in and the dependencies between them |

- **A model and a description hold diagrams of several kinds**, so the diagram that is shown comes first. It is converted by itself where it is of one of those kinds: the classes, a state machine, a sequence or an activity of a UML model, and the schemas or the messages of an OpenAPI or AsyncAPI description. On any other page it is the whole file: as a class diagram where the file holds nothing but classes, and otherwise as a flowchart
- **The flowchart** is the reading of the [comparison](#comparing-two-files); the table there says what is read of each kind. A group is a subgraph, also one inside another: the clusters of a graph, the lanes of a process, the containers of a system with their components. A thing keeps its shape where its file says what it is (a database, a queue, a decision, an event, a person), and of a model its kind as well, under its name: `«container»`, `«business actor»`. A line keeps its words, its direction and whether it is dashed
- **Names are kept** where Mermaid can read them as they are, as those of tables, classes and states mostly are. Others become ids that can be read (`orderApi`) and keep their words as the label, also where Mermaid would take a name for a word of its own, as `end`
- The diagram is a new document, not saved yet, and **File > Back to…** returns to what it was made from. Its first lines say which file that was and how much it holds

What it doesn't do:

- Where things stood and how they were painted is not kept: Mermaid lays the diagram out
- A diagram of several kinds of thing is a flowchart: classes beside use cases, tables beside notes that lines lead to. So are the kinds that Mermaid has no diagram for, or only one that its authors call experimental: use cases, components, deployments, C4, ArchiMate, BPMN
- Of a sequence, the frames around messages (`alt`, `loop`), the activations and the notes are not kept: the messages of every branch follow one another
- An entity relationship diagram has no groups, so the `TableGroup` and the schema of a DBML table are not kept, and neither are indexes, defaults and notes
- Of a state, what it does on entry and while it lasts is not kept. The lanes of an activity are states with the steps inside them. A bar where ways part or meet is written as a fork
- PlantUML is read from its drawing, which is all its engine hands over. What a drawing does not show is not there: a member that is hidden, a class in a diagram that hides it
- A diagram with no components and dependencies has nothing to convert: a Gantt chart, a mind map, an activity diagram of PlantUML
- What the engine in the page does not draw can't be converted either, as it is read from that engine: a PlantUML diagram that includes another file, or one that numbers its messages in a format (`autonumber "<b>#</b>"`), which PlantUML's JavaScript engine does not take
- A very large file is converted, and Mermaid may not draw what comes of it: it stops at a drawing of four million characters, and says so. The text is there all the same, to cut down

**What it was tried on.** Every page of allograph's 44 templates of these twelve kinds, and 1,363 public files of ten kinds from 20 sources:

| Files | Where from | What came of them |
| --- | --- | --- |
| 427 PlantUML | Class diagrams that generators wrote of C#, Python and Go code, the sequence diagrams of Mojaloop's and Hyperledger Aries's documentation, and two collections with one diagram of every kind | 338 convert: 199 sequence, 108 class, 9 state and 2 entity relationship diagrams, and 20 flowcharts. 33 have no components. 53 are not drawn by the engine in the page, 24 of them because they include another file. Three are no diagrams of their own: two parts with no `@startuml` and an empty file |
| 394 D2 | The examples of D2's own documentation | 353 convert: 341 flowcharts, 10 entity relationship and 2 class diagrams. Seven hold nothing to convert. 34 are refused by the D2 in the page: 12 import another file, and the others use what a newer D2 has |
| 43 UML | 35 state machines saved by Papyrus, five exports of Enterprise Architect, and Eclipse's own metamodel, profile and primitive types | 42 convert, page by page: 50 class and 38 state diagrams. One has nothing in it to convert |
| 218 DBML | The DBML project's examples and what its importers write, and the examples of another renderer | 183 become entity relationship diagrams, and 35 hold no table |
| 46 OpenAPI and AsyncAPI | The examples of both specifications | The 42 descriptions among them become a flowchart each, and their schemas and messages 31 class diagrams. Four are parts of a description |
| 235 others | Structurizr's tests of its DSL, Docker's Compose samples, the BPMN reference diagrams and Graphviz's own sample graphs | 201 become flowcharts. 34 Structurizr workspaces have no model of their own |

- Mermaid draws 1,235 of the 1,236 diagrams that came of them. The one it does not is a schema of 704 tables and 3,175 references: its diagram is written and refused in two seconds, as the drawing would be nine million characters. Cut to its first 100 tables, Mermaid draws it in a tenth of a second
- The files showed what the first converter got wrong, each now fixed and tested:
  - A PlantUML file that starts with its licence in a comment (`/' … '/`) was taken for Mermaid: 137 of Mojaloop's 185
  - A UML file with one state machine came out as the one class that owns the machine. The diagram that is shown now comes first
  - Mermaid refused three things as they were written: a colon in the words of a line between two classes, a percent sign or a backslash in the name of a table, and a Graphviz record with nothing in its fields
  - Mermaid takes 50,000 characters unasked, and the class diagram of Eclipse's UML metamodel, with 258 classes, is 70,000. allograph now lets it take what the editor opens, and Mermaid draws those 258 classes in half a second
  - A PlantUML state with states inside it, and no way leading to it, lost them, and an arrow between a state and one inside it was read the wrong way round
- It was not yet tried on a team's own files

## A diagram as text

**Export > Diagram as text…** shows the diagram drawn in characters, to copy or to download as a `.txt` file. A drawing of that kind goes where a picture can't: a comment in code, a commit message, a terminal, a mail in plain text. It is also in the menu of a right click on the canvas and in the command palette.

```
┌─────────┐                     ╭───────────╮      ╒════════╕
│ Web App ├─── places orders ──►│ Order API ├┄┄┄┄┄►│ Orders │
└─────────┘                     ╰───────────╯      ╘════════╛
```

- **A Mermaid diagram** is drawn by Mermaid itself, which has a text drawing for each of its diagram types: a sequence diagram with its lifelines, a Gantt chart with its bars, a mind map as a tree
- **A D2 diagram** is drawn by D2 itself. D2 draws text from lines with right angles, so the text is laid out by its ELK, whichever layout draws the picture
- **Every other kind** is drawn from what the file holds: the diagram that [Convert to Mermaid](#converting-to-mermaid) writes of it, which Mermaid draws. That is a sequence, an entity relationship, a class or a state diagram where the file is one, and otherwise a flowchart of its components, their groups and their dependencies. A flowchart runs across or down, and starts with the way that makes the narrower text
- **Characters**: box drawing, as above, or ASCII only (`+--+`, `|`, `-->`) for where nothing else is safe. The choice is kept
- What an engine leaves out of the text, it says, and the dialog shows that under the text: icons, a label with no room beside its line
- The dialog says how wide and how long the text is. Nothing changes in the document

What it doesn't do:

- Of a kind other than Mermaid and D2 it is not the picture: where things stand is not kept, and what [the conversion](#converting-to-mermaid) leaves out is not there
- A diagram with no components and dependencies has no text: a Gantt chart, a mind map, an activity diagram or a JSON document of PlantUML
- A file with more than 150 components is not drawn as text: it would be wider and longer than anything shows
- D2's text has no pictures and icons, and leaves a block of Markdown empty. Some of its shapes come out rough
- Colours are not kept. A wide diagram makes a wide text, which the dialog scrolls and does not wrap
- The lines meet in a font that has the box-drawing characters at one width, which the fonts for code have. In another font, the ASCII characters are the safe choice

**What it was tried on.** The 90 templates that allograph had then. The 39 of Mermaid and the 5 of D2 are drawn by their engines. Of the 46 others, 42 are drawn from what they hold, and the four PlantUML diagrams with no components say so. And the [1,389 public files](#converting-to-mermaid) that the conversion was tried on, with the 26 test diagrams of Mermaid's command line among them: Mermaid draws all 26 of its own as text, D2 360 of its 394, which are those that the D2 in the page reads, and Mermaid 1,235 of the diagrams that the other files are converted to, which is every one that it draws as a picture.

## PlantUML diagrams

A document that starts with `@startuml`, or with any other `@start…` line such as `@startmindmap` or `@startgantt`, is PlantUML. Comments may stand before that line: lines that start with an apostrophe, and a block between `/'` and `'/`, as the licence at the top of a project's diagrams is written. allograph draws it with PlantUML's own engine, the one its authors publish for browsers, so there is no server and no Java behind it.

- Sequence, class, activity, state, component and use case diagrams, mind maps, Gantt charts, JSON and the rest of what the engine draws
- Light and dark follow the editor's switch
- The **Theme** button on the drawing lists PlantUML's themes and writes the `!theme` line for the one you choose. The list stays open, so you can try one after another
- Errors name their line, as PlantUML reports them
- Click a part of the drawing and the line that made it is selected
- Opens and saves `.puml`, `.plantuml` and `.pu` files, and opens a `plantuml` block of a Markdown file
- Icons from Open Iconic work, written as `<&name>`
- Two parts of PlantUML's standard library are inside: [C4](https://github.com/plantuml-stdlib/C4-PlantUML), for the diagrams of the C4 model, and [archimate](https://github.com/plantuml-stdlib/Archimate-PlantUML). So `!include <C4/C4_Container>` and `!include <archimate/Archimate>` work, offline as everything else does. A diagram that includes one of the two by its address on GitHub, as their own pages say to, is given the copy inside allograph, which is the one of this PlantUML and may be older than the one at that address. So is one that includes C4 from the address of its earlier home, or of a copy of it. C4's colours are its own, made for a light page: in dark mode the title of a boundary and the heading of the legend are dim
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
- Opens and saves `.dot` and `.gv` files, and opens a `dot` or `graphviz` block of a Markdown file
- Light and dark follow the editor's switch. Graphviz's black ink turns light on the dark canvas, and stays dark on a light fill that the graph gives a node, a cluster or a table cell. A graph with a `bgcolor` of its own is drawn as it is

What differs from Graphviz on a computer:

- Text is set in Helvetica, or Arial where there is no Helvetica, unless the graph names a font. Graphviz's own default is Times
- The page is transparent unless the graph sets `bgcolor`
- A picture that a graph names with `image=` is not shown, and Graphviz says so in a warning
- Graphviz measures text with tables of its own, not with the fonts on your computer, so a label in an unusual font can sit a little off-centre
- An edge that runs partly over a light cluster and partly over the dark canvas has one colour, so in dark mode one part of it is faint
## D2 diagrams

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/d2-dark.png">
    <img src=".github/images/d2-light.png" alt="allograph with D2 source on the left and the diagram that D2 draws of it on the right" width="900">
  </picture>
</p>

[D2](https://d2lang.com/) is a language for diagrams as code, with shapes inside shapes, tables, classes, sequence diagrams and grids, and a look of its own. allograph draws it with D2 itself, built for browsers as [D2.js](https://www.npmjs.com/package/@d2lang/d2): D2 as WebAssembly, which runs in the page, so there is no server behind it.

- D2 has no first line that says what it is, as the other languages have. A file named `.d2` is D2, and so is text whose first line joins two things or gives one a value, such as `a -> b` or `direction: right`, and starts with no word that starts a Mermaid diagram. **File > New D2 diagram** starts one
- The **layout** button on the drawing chooses between D2's three layout engines: Dagre, ELK and TALA, which D2's makers wrote for architecture diagrams and [made open source](https://d2lang.com/blog/tala-is-open-source/). A right click on the drawing has **Sketch**, which draws as if by hand. A diagram that sets `layout-engine`, `theme-id` or `sketch` in the `d2-config` of its `vars` keeps what it sets
- Light and dark follow the editor's switch: D2's default theme in light, and its Dark Mauve in dark. The page that D2 paints behind a diagram is left out, so the diagram sits on the canvas as the others do, unless the diagram picks its own theme
- Errors name their line, as D2 reports them
- Click a shape or a connection and its place in the source is selected
- Opens and saves `.d2` files, and opens a `d2` block of a Markdown file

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
- Opens the `.archimate` files of [Archi](https://www.archimatetool.com/), as that tool saves them. A model that Archi saved as an archive, because it has pictures, opens as the model without them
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

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/uml-dark.png">
    <img src=".github/images/uml-light.png" alt="allograph with the XMI of a UML model on the left and the class diagram that allograph makes of one of its packages on the right" width="900">
  </picture>
</p>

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
- A model can be [compared](#comparing-two-files) with another file by its classifiers and what the model says leads from one to another. The comparison and the [conversion to Mermaid](#converting-to-mermaid) read a model by the reader that its diagrams are made from, so what is a relationship, and which way it leads, is the same in each: a deployment that names its artifact, a component that names what realizes it, and a communication path between two nodes are dependencies too. Against another model, the attributes, operations and literals of each class are compared, and each row leads to the tag that it is written in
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

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/bpmn-dark.png">
    <img src=".github/images/bpmn-light.png" alt="allograph with the XML of a BPMN file on the left and its diagram on the right: a pool with two lanes, tasks, a gateway and events, and the task at the caret marked" width="900">
  </picture>
</p>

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

## OpenAPI and AsyncAPI descriptions

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/openapi-dark.png">
    <img src=".github/images/openapi-light.png" alt="allograph with the YAML of an OpenAPI description on the left and the diagram of one of its tags on the right: three paths with their operations, and the schemas that they take and return" width="900">
  </picture>
</p>

[OpenAPI](https://www.openapis.org/) describes an HTTP API: its paths, what each takes and what it answers with. [AsyncAPI](https://www.asyncapi.com/) does the same for an application that talks through messages. Both are data, written in YAML or in JSON, and neither is a drawing. So, as it does for a UML model, allograph makes the diagrams itself: it writes each one as PlantUML, and PlantUML's engine draws it. YAML is read by [js-yaml](https://github.com/nodeca/js-yaml), which is in the page.

- Opens OpenAPI 3.0 and 3.1, Swagger 2 and AsyncAPI 2 and 3: `.yaml`, `.yml` or `.json`. A text is one of them when it has the key `openapi`, `swagger` or `asyncapi` with a version. **File > New OpenAPI description** and **New AsyncAPI description** start one
- Of an OpenAPI description, a diagram for each tag. Every path of the tag is a box with its operations, each written as `GET listOrders(status, limit) : Order[]`: the method, the id of the operation, its parameters in the path and in the query and what the request carries, and what the first successful answer returns, or its status where it returns nothing. Lines lead to the schemas that the paths take and return, which are drawn with what they hold. Operations with no tag have a diagram of their own, and so have webhooks
- And a class diagram of its schemas: each property with its type, a `?` after the name of one that need not be there and after the type of one that may be null, the format in place of the type where there is one, and `[]` for a list. A schema that builds on another with `allOf` has the arrow of a generalization to it, one that is any of several has a dashed line to each, and a list of values is an enumeration
- With more than one tag, the first diagram is of the whole API: its tags, each with its paths and their methods, and its servers
- Of an AsyncAPI description, the application with its channels: those it receives from on one side and those it sends to on the other, each line with the messages that go along it, and the servers in a note. A channel says its name and, where that is another, its address. The reply of an operation is a line of its own, the other way. AsyncAPI 2 says `publish` for what the application receives and `subscribe` for what it sends: the lines say those words, and point the way the messages go
- And a class diagram of its messages, each with what its payload holds, together with the schemas
- A large description is split: a tag of more than thirty paths and schemas of more than sixty are several diagrams, and an API of more than eighty paths is shown by its tags alone on the first one
- The diagrams are tabs below the drawing. Click a box and the line of its key is selected in the text; move the caret into a path, a channel or a schema and the drawing turns to the diagram that shows it
- An error in the YAML or the JSON is shown with its line. JSON with a comma too many is read all the same
- **File > Convert to PlantUML** opens the diagram shown as PlantUML source, which can be changed as any other
- A description can be [compared](#comparing-two-files) with another file by what the two hold. The comparison and the [conversion to Mermaid](#converting-to-mermaid) read a description by the reader that its diagrams are made from: a webhook is an operation, a line of an AsyncAPI description says the messages that go along it under the names they are kept by, and what is answered is a line. A comparison takes every schema that an operation names, in a parameter, in a body of any media type and in an answer of any code, where a diagram shows the body and the first answer that goes well. Against another description, the properties of each schema with their types, the values of an enumeration, and the id, the parameters and the deprecation of each operation are compared, and each row leads to its line
- Light and dark follow the editor's switch, and a diagram exports to SVG and PNG as any drawing does

**What it was tried on.** The examples that the makers of the two standards publish: nine OpenAPI 3.0 descriptions of the [OpenAPI Initiative](https://github.com/OAI/learn.openapis.org/tree/main/examples/v3.0), in YAML and in JSON, and fifteen AsyncAPI 3.1 descriptions of the [AsyncAPI Initiative](https://github.com/asyncapi/spec/tree/master/examples), among them those of Slack's, Gitter's and Kraken's APIs. Every one of their 44 diagrams was drawn. And descriptions written for the tests, one of them with 300 paths and 200 schemas. For [the review of a change](#reviewing-a-change), 80 descriptions of 13 public APIs were read and compared, in OpenAPI 3 and in Swagger 2, up to 1 MB and 779 operations and schemas each, and 35 versions of AsyncAPI's examples, from 2.2 to 3.1: their diagrams were not drawn in that run. So drawing was not yet tried on the description of a large public API, or on an AsyncAPI 2 file that a team wrote.

What it doesn't have:

- A way to edit a description other than as text
- What is in another file: a `$ref` that points out of the file is drawn by its name alone
- Parameters in headers and cookies, the answers other than the first successful one, security schemes, callbacks, links and examples
- The bindings and traits of AsyncAPI, and the headers of a message where they are written in place and are not a schema of their own
- A click that leads to one operation or one property: it leads to the box that they are in

## Structurizr workspaces

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/structurizr-dark.png">
    <img src=".github/images/structurizr-light.png" alt="allograph with a Structurizr workspace in its DSL on the left and the containers of its system on the right, drawn as a C4 diagram: the system as a boundary around its containers, with the people and the systems outside it" width="900">
  </picture>
</p>

[Structurizr](https://structurizr.com/) keeps the architecture of software as a model in the terms of [C4](https://c4model.com/): people, software systems, the containers of a system and the components of a container, with the relationships between them. allograph reads a workspace, written in Structurizr's DSL or saved as JSON, and draws its diagrams with C4-PlantUML, which is [inside](#plantuml-diagrams). The workspace stays in the editor as it is written, and the drawing follows what you change.

- **The landscape**: the people and the software systems, and what joins them
- **The containers of each system** that has any, in the boundary of the system, with the people and the other systems that they are joined to
- **The components of each container** that has any, in the boundary of the container, with what they are joined to: other containers of the system, people and other systems
- A relationship of a part is one of the whole on a diagram that shows the whole, as Structurizr implies it: a line from a component to another system is, on the landscape, a line between the two systems
- Each diagram is a tab below the drawing. The caret in the text leads to the diagram of the system or the container that it is in, and a click on a box selects the line that defines it
- A thing tagged `External` is drawn as one from outside, and a container tagged `Database` or `Queue` in the shape of one
- In the DSL: names spoken with what they are in (`!identifiers hierarchical`), in capitals or in small letters; `this`; groups, with or without a name of their own; constants (`!const`); `description`, `technology` and `tags` written in the block of a thing or added to it later (`!element`); kinds of the workspace's own (`archetypes`), of things and of relationships; and a line that goes on after a backslash
- A file of the DSL that is a part of a workspace, with the things of a model and no `workspace` around them, is read where its name ends in `.dsl`. Containers with no system around them are drawn as what the file holds
- **Convert to PlantUML**, in the **File** menu and the command palette, opens the diagram shown as the C4-PlantUML that allograph wrote of it, to change by hand
- A workspace can be [compared](#comparing-two-files) with another file by what the two hold. The comparison and the [conversion to Mermaid](#converting-to-mermaid) read a workspace by the reader that its drawing is made from, so all of the language above is read for them too. Against another workspace, the description, the technology and the tags of each thing are compared, without the tags that Structurizr gives every thing, and each row leads to its line. A thing that is none of C4's (`element`, or a custom element in JSON) is in the model and in the comparison, and in no diagram

What it doesn't do:

- The views of a workspace are not read: which things each includes and leaves out, its layout, its styles and its themes. allograph draws the same three kinds of diagram of every workspace, and PlantUML lays them out
- Deployment environments, their nodes and instances, dynamic views and custom elements
- `!include` and `workspace extends`: what is in another file or at an address is not fetched. A workspace with nothing of its own says which files it takes its model from
- What Structurizr finds in code (`!components`), and what a script or a plugin adds

**What it was tried on.** Structurizr's own tests of the DSL, 113 files, and nine JSON workspaces that Structurizr saved:

- 87 draw, 131 diagrams in all. The big bank, which is there as one DSL file and as a JSON workspace, gives the same three diagrams from both, each with as many things and lines
- The other 35 have no model of their own and say so: they take it from files beside them, hold only views, or are wrong on purpose, as tests of a parser are. One JSON file that is no workspace is not taken for one
- The tests showed what the first reader missed, each now read: a group with a name of its own, archetypes, a name written in other letters than where it was given, a line that goes on after a backslash, and a part of a workspace with containers alone
- It was not yet tried on a team's own workspace, which as a rule is several files that include each other: opened one at a time, each shows what it holds itself

## DBML schemas

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/dbml-dark.png">
    <img src=".github/images/dbml-light.png" alt="allograph with a DBML schema on the left and the entity diagram of it on the right: the tables in the frames of their groups, each with its key above a line, and lines between them that say how many there are at each end" width="900">
  </picture>
</p>

[DBML](https://dbml.dbdiagram.io/) is text that says what a database holds: its tables with their columns, and which column refers to which. allograph reads a schema and draws it as an entity diagram, which PlantUML [draws](#plantuml-diagrams). The schema stays in the editor as it is written, and the drawing follows what you change.

- **A box for each table**, with its columns and their types. The key stands above a line. A column that must have a value is marked, and so is one that refers to another table (`FK`) and one that must be unique
- **A line for each reference**, with a crow's foot at an end where there are many: many to one, one to many, one to one and many to many. A reference is read where a column makes it (`ref: > users.id`) and where it stands by itself (`Ref: orders.user_id > users.id`), also between keys of several columns
- **The values of an enum** stand beside the tables that have a column of it, with a dotted line from each
- **The tables of a `TableGroup`** stand in a frame with its name. Where no group is named and the tables are in several schemas, those of a schema stand in a frame
- A schema of more than 40 tables is several diagrams, each a tab below the drawing: every table by its name alone, and then the tables of each group, or of each schema. The caret in the text leads to the diagram of the table that it is in
- A very large schema stays readable, and the page stays awake: above 120 tables the first diagram shows the other diagrams, each as a box that says how many tables it has, with how many references join two of them. A table of more than 30 columns shows its key, the columns that refer and the first of the others, and says how many more it has. Where a diagram would name more than 40 tables of other diagrams, it shows those diagrams instead
- A click on a table, an enum or a line selects it in the text
- Names in quotes, a short name for a table (`as U`), a key of several columns that an index names, and settings and notes that run over lines are read
- A part that several tables share (`TablePartial`) gives each table that names it (`~part`) its columns and the references they make. Tables written inside the braces of a `Project` are read as the others are
- A question mark at an end that may be missing (`<?`), as tools write it of a column that may be null: an end that is one is then drawn as none or one
- The diagram of a whole schema has the enums that no column has as well
- **Convert to PlantUML**, in the **File** menu and the command palette, opens the diagram shown as the PlantUML that allograph wrote of it, to change by hand
- A schema can be [compared](#comparing-two-files) with another file by its tables and references. Against another schema, the columns of each table are compared as well, and each reference by itself: of two from one table to another, the one that was taken out is listed
- Two templates, and **File > New DBML schema**

A text is taken for DBML when it starts with one of DBML's own words and has a table in it, or when its file is named `.dbml`.

What it doesn't do:

- Notes are not drawn. Neither are indexes that are no key, defaults, checks and the colour of a table's header
- A reference to a table that the schema does not define is left out. What a schema takes from another file (`use`) is not read
- In a diagram of more than 120 references, those between the same two tables are one line, and no line says its column
- DBML does not say where a table stands, so the layout is PlantUML's and not that of the tool the schema came from
- A click on a column selects its table: PlantUML's drawing says which box was clicked, and not which line of it

**What it was tried on.** 396 public schemas from six projects. Most are the DBML project's own: what its importers and its command line write of SQL and of live databases, the inputs of its exporters, the tests of its parser, and a schema of 704 tables and 3,175 references from its benchmarks. The others are the examples and tests of three other readers of DBML, and what two generators write of a Prisma and of a Drizzle schema.

- 330 draw, 361 diagrams in all. The other 66 hold no table and say so: 36 are empty, which is what an importer writes of SQL that defines no table, and the rest test a parser on other things
- 25 of them are the examples of [dbml-renderer](https://github.com/softwaretechnik-berlin/dbml-renderer), which come with that renderer's own drawings: allograph's diagrams have as many boxes and as many lines as each of those
- The files showed what the first reader missed, each now read and tested: a schema of tables with no columns, which PlantUML drew as a sequence diagram; the question mark of an end that may be missing; a part that tables share; tables inside a `Project`; and enums that no column has
- The schema of 704 tables kept the page busy for minutes, in boxes of up to 350 columns and diagrams of hundreds of lines. That is what the limits above are for: on the computer it was tried on it now opens in about ten seconds, and a diagram of 40 of its tables takes three to ten
- It was not yet tried on a team's own schema

## Docker Compose files

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/compose-dark.png">
    <img src=".github/images/compose-light.png" alt="allograph with a Docker Compose file on the left and its services on the right: each service a box with its image and the ports it publishes, arrows to the services it waits for, and the volumes that two of them keep" width="900">
  </picture>
</p>

A [Compose file](https://docs.docker.com/compose/) says which containers run together: each service with its image, the services it waits for, the ports it publishes, the volumes it keeps and the networks it is on. allograph reads one, with js-yaml, and writes up to two diagrams of it, which PlantUML [draws](#plantuml-diagrams). The file stays in the editor as it is written, and the drawing follows what you change.

- **Services**: a box for each, with its image or what it is built from, the ports it publishes (`8080 → 80`), how many of it run, and its profiles
- **What a service waits for** (`depends_on`) is an arrow to the other service. It says `healthy` or `completed` where the service waits for that, and is dotted where the other need not be there. `links`, `volumes_from`, `extends` within the file, and a service that shares the network of another are arrows too, each with its word
- **Volumes** that have a name are drawn as stores, with a line from each service that mounts one and the place it is mounted at. A volume that is external, or goes by another name outside the file, says so
- **Networks** are a second diagram, where the file names any: each network with the services on it. A service that names none is on `default`, as Compose has it. A network that is internal or external says so, and so does one with another driver than a bridge
- The short and the long way of writing a port, a dependency and a volume are both read
- What services share through YAML's own means (`x-common: &common` and `<<: *common`) is read as each service's own. A click on what a service has from there selects the service
- Brackets over several lines that close under their key, as `command: [` often does, are read. js-yaml refuses them and Docker allows them: allograph moves such a line in before it hands the text to js-yaml, and leaves the text in the editor as it is
- Each diagram is a tab below the drawing. The caret in the networks of the file, or of a service, leads to the networks, and a click on a service, a volume, a network or a line selects it in the text
- **Convert to PlantUML**, in the **File** menu and the command palette, opens the diagram shown as the PlantUML that allograph wrote of it, to change by hand
- A Compose file can be [compared](#comparing-two-files) with another file by its services and what they depend on. Against another Compose file, what the drawing shows of a service is compared as well: its image, its ports, its volumes, its networks, and what it waits for
- Two templates, and **File > New Compose file**

A YAML file is taken for a Compose file when it is named as one (`compose.yaml`, `docker-compose.prod.yml`), or when it has `services:` at the start of a line and a service that names an `image` or a `build`.

What it doesn't do:

- Folders of the host that a service mounts, environment variables, health checks, secrets and configs are not drawn
- `include`, and `extends` from another file: what is in another file is not read. Files that Compose would merge, as an override file is, are each drawn by themselves
- A variable (`${TAG}`) is shown as it is written
- A Compose file written as JSON is not taken for one
- Kubernetes manifests are not drawn: they are [listed](#a-folder-of-files) with what they hold

**What it was tried on.** 432 public files: Docker's 39 samples, the 374 YAML files of Compose's own tests, and the Compose files of 19 projects, among them Supabase, Airflow, Superset, Appwrite, mailcow, Mastodon, Immich and the OpenTelemetry demo.

- 400 draw, 430 diagrams in all: every sample and every project, and 342 files of the tests. The largest is Appwrite's, with 62 boxes and 95 lines
- Four files that are named as Compose files hold no service, and say so. The other 28 are the Kubernetes and Helm files that Compose's tests expect as output, which are no Compose files and are not taken for one
- The files showed what the first reader missed, each now read and tested: services that take their image and what they wait for from a shared map, as Airflow's and Superset's do, and the bracket closed under its key in the OpenTelemetry demo, which js-yaml refused
- It was not yet tried on a stack that is split over several files, or on a team's own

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
- **Convert to Mermaid**, in the same two places, turns the page shown of a draw.io file into a Mermaid flowchart: shapes become nodes, containers and swimlanes subgraphs, and connectors links, with their labels, outlines, line styles and colours. A list, a class or a table becomes one node with a line for each row. A page that draw.io or allograph made from Mermaid gives back the Mermaid source kept in the file, with any label that was changed in the drawing since written into it. Where the shapes were changed in a way that the source can't take, such as a shape added, taken out, joined anew or recoloured, the page converts as any other does, to a flowchart of the drawing as it is, and allograph says that the kept source was not used. What was changed is found by the names that draw.io's converter gives its shapes. Where another program has taken those out, the page is held against what the source draws by what it shows: the text, outline and colours of each shape, and what each line joins. So a change is not lost with the names, and only a page that shows a picture of the diagram and no shape gives back its source unasked
- A conversion, of any kind of document, opens what it makes as a new document and keeps the one it was made from as you left it, unsaved changes and all. **File > Back to**, with its name, opens it again, also after allograph was closed and opened again. Five conversions back are kept whatever they hold. Further back, a document that can be opened or made again goes, and one with changes that are in no file stays, however many conversions follow

What it doesn't do:

- It is a viewer with a text editor, not a drawing tool: you change a diagram by editing its XML, not by dragging shapes
- **Convert to Mermaid** always writes a flowchart, which Mermaid lays out again: positions, sizes, pictures and icons are not carried over. A shape with neither a label nor a connector is left out, and so is a connector with a loose end. Neither Mermaid nor draw.io has a converter for this direction, so this one is allograph's own
- A diagram converted to draw.io is laid out with dagre or ELK, the two layouts draw.io's converter has, and not with the layout chosen for Mermaid in the editor: the converter has an older Mermaid of its own inside
- Maths formulas show as they are written, because the viewer's maths script isn't in the page
- A PNG export leaves out pictures that the diagram only links to on the web

## Excalidraw sketches

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/excalidraw-dark.png">
    <img src=".github/images/excalidraw-light.png" alt="allograph with the JSON of an Excalidraw sketch on the left and the sketch on the right: boxes, a decision and arrows in a rough hand, with hatched fills" width="900">
  </picture>
</p>

[Excalidraw](https://excalidraw.com/) is a whiteboard whose drawings look as if drawn by hand. A sketch is saved as JSON: a list of elements, each with where it is and what it looks like. allograph writes them out as a draw.io page, and draw.io's viewer draws it in its sketch style, which has the same rough strokes and hatched fills. The JSON is in the editor, and the drawing follows what you change there.

- Rectangles, ellipses, diamonds, lines, arrows, free-hand lines, text, pictures and frames, each where it stands, at its size and turned as it is
- The stroke and the fill of each: its colours, its width, dashed or dotted, hatched, cross-hatched, zigzag or solid, how rough the hand is, and how much shows through
- Words that are bound to a shape or to an arrow are its label
- An arrow that is bound to a shape stays attached to it, at the place where it meets it, and ends in what the sketch gives it: an arrowhead, a triangle, a dot, a bar, a diamond or a crow's foot
- A library (`.excalidrawlib`) is a page for each of its items
- **Shapes and their JSON stay together**: click a shape to select its id in the editor; move the caret into an element and its shape is marked
- Follows light and dark with draw.io's own dark colours, much as Excalidraw's dark mode turns a sketch
- **Convert to draw.io**, in the **File** menu and the command palette, opens the sketch as a draw.io file, which draw.io can edit
- A sketch can be [compared](#comparing-two-files) with another file by what the two hold

What it doesn't do:

- It shows a sketch and does not draw one: a shape is added or moved only by editing the JSON
- Excalidraw's own fonts are not in the page. Hand-written text is set in Comic Sans MS where the computer has it, so a line of text can be a little wider or narrower than in Excalidraw
- A free-hand line is drawn as a smooth line through one in so many of its points, at one width, and not with the swell of the pen
- An embedded web page, and a picture that the file names and does not hold, are drawn as an empty box
- Groups are not kept as groups, and a frame does not cut off what reaches out of it
- A sketch that the Obsidian plugin keeps in Markdown, and one stored in a PNG or an SVG that Excalidraw exported, are not read
- A line of several points bends sharply unless the file says that it is rounded, as in Excalidraw

**What it was tried on.** 58 files: the scene of Excalidraw's own banner, 19 libraries that people saved from Excalidraw and published, and the 38 test sketches of [excalirender](https://github.com/JonRC/excalirender), another program that draws these files, which has a sketch for every kind of element.

- All 58 open, 215 pages in all with the items of the libraries
- Six of the test sketches were compared by eye with the pictures that excalirender keeps of what each should look like: shapes, fills, lines and arrows, frames, turned elements and labels on arrows. They agree, but for what is listed above
- The files showed that arrowheads were drawn too small, and that files of some years ago say in another way that a corner or a line is rounded: both are as in Excalidraw now

## Visio drawings

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/visio-dark.png">
    <img src=".github/images/visio-light.png" alt="allograph with a Visio drawing opened as a draw.io file: on the left its XML, on the right its page with a process, a decision, a database, a turned shape, a server made of parts and the connectors between them" width="900">
  </picture>
</p>

A Visio drawing (`.vsdx`) is a ZIP and no text, so it does not stay in the editor as it is. allograph opens it as a draw.io file that it makes of it, with a page for each page, and draw.io's viewer draws that. The Visio file is read and never written.

- Every shape where it stands on its page, at its size, turned and flipped as it is
- **Its own outline**: the lines, arcs and curves that the shape is made of, from the shape itself or from the master it was dropped from, at the shape's size. A plain box and a plain ellipse become those of draw.io
- Its fill and its line, with their colours, a fill that runs from one colour into another, the weight of the line, its dashes, rounded corners and how much shows through; and its text, with its size, colour and weight, where the stencil puts it: in the shape or in a part of it, below it or beside it
- What a shape leaves unsaid comes from its master, and then from the style that it follows, as in Visio. Visio writes out every measure of a shape that differs from its master's, so a master's own are taken as they stand
- **Groups**: each part of a stencil shape in its place
- **Connectors** with their route, their line and their ends, attached to the shapes that they are glued to, at the place where they meet them. So [Convert to Mermaid](#drawio-diagrams) and the [comparison](#comparing-two-files) find what each line joins
- Pictures that the drawing holds as PNG, JPEG, GIF, BMP or SVG. The place of a picture that cannot be shown is marked with a dashed outline
- It opens under a name of its own, as `name.drawio`, and **Save** writes a draw.io file. From there it is a draw.io file like any other: its pages are tabs, a click on a shape selects its XML, and it exports and converts as one

What it doesn't do:

- It does not write Visio files. What opens is allograph's own reading of the drawing, shape by shape, and not what Visio or draw.io would make of it
- Themes. A colour is read where Visio wrote it out in the file. Where the file leaves a colour to the theme, the shape is white with a black line
- Patterns of fill, shadows, and ends of a line other than arrows, dots, squares and diamonds. A gradient runs in the nearest of four directions, or from the middle
- Text in more than one format is set in the format that it starts with. A field shows the text that Visio last worked out for it. Tabs and bullets are not kept, and text that Visio fits tightly into a small box can run a little over it
- Layers, so a shape on a hidden layer is drawn. Background pages, which are left out. Hyperlinks, shape data and comments
- A picture as EMF or WMF, which browsers do not show and which most pictures in a Visio drawing are, and one over 768 KB: allograph says how many were left out
- A NURBS curve is drawn through its control points
- A drawing that is more than 2 MB as a draw.io file is tried again without its pictures, and does not open if it still is
- A stencil (`.vssx`) has no pages and does not open. A file from before 2013 (`.vsd`, `.vdx`) is not read

**What it was tried on.** 50 drawings that Visio saved, among them one that Lucidchart exported and nine that are named as written by Aspose's library: the tests of Apache POI and of the [vsdx](https://github.com/dave-howard/vsdx) library, and the examples of Aspose.Diagram.

- All 50 open: 74 pages with some 1,400 shapes and lines. Among them are Visio's own basic flowchart, a network drawing of 442 shapes on four pages, an activity diagram from Lucidchart, timelines, and racks drawn with a vendor's stencils. A file from before 2013 and a damaged one are refused, each with why, and a drawing whose one page is empty says that it has no shape
- There is no picture of how Visio draws them to compare with, so they were looked at one by one: shapes, text and connectors stand where a reader of the drawing expects them. Where they differ from Visio is what the list above says, most of all the pictures: one drawing has 58 as EMF, and shows their places only
- The drawings showed that a master's measures must be taken as they stand and not in proportion, that text can have a part of its shape to itself, and that a title block has a fill that runs from white into a colour: all three are as the files have them now
- It was not yet tried on a drawing with flipped shapes, on one of thousands of shapes, or on a team's own drawings

## Keyboard shortcuts

On a Mac, use <kbd>Cmd</kbd> instead of <kbd>Ctrl</kbd>. **Help > Keyboard shortcuts** lists them all in the editor.

| Action | Shortcut |
| --- | --- |
| Command palette | <kbd>Ctrl</kbd>+<kbd>K</kbd> |
| Menu bar, then the arrow keys | <kbd>F10</kbd> |
| New diagram | <kbd>Alt</kbd>+<kbd>N</kbd> |
| Open | <kbd>Ctrl</kbd>+<kbd>O</kbd> |
| Open a folder, show its list | <kbd>Alt</kbd>+<kbd>O</kbd>, <kbd>Alt</kbd>+<kbd>L</kbd> |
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
- **Diagram types**: every type that Mermaid 13.0.0 has is among the templates, and the tests fail if a later Mermaid brings one that is not. Beside the well-known ones there are agent flows, a JSON or a YAML document as a tree, railroad diagrams in each of their four notations (EBNF, ABNF, PEG and Mermaid's own), the newer way of writing C4 (`c4-beta`) beside the older, and ZenUML. Two names that Mermaid registers have no template: `info`, which draws Mermaid's version number, and `flowchart-elk`, a flowchart for the ELK add-on
- A Mermaid diagram of a YAML document, which starts with the word `yaml` on a line of its own, is Mermaid's whatever the document is: an OpenAPI description or a Compose file under that word is drawn as a tree, and not as what it describes
- **Large diagrams.** Unasked, Mermaid takes a text of 50,000 characters and a flowchart of 500 lines, which is meant for a page that draws what strangers send it. allograph lets it take 2 MB of text, which is the largest file that the editor opens, and 10,000 lines: a model [converted to Mermaid](#converting-to-mermaid) is soon larger than Mermaid's own limits. Mermaid still stops at a drawing of four million characters, and says so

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
| `app\check-allograph.bat` | Checks that the built page draws a diagram, offline, with Mermaid, with PlantUML, with Graphviz, with D2 and with the draw.io viewer, and one of a description that js-yaml reads (needs Microsoft Edge) |
| `app\check-allograph.bat part:drawio` | Checks only one part of that: `languages`, `plantuml`, `descriptions` or `drawio` |
| `app\test-allograph.bat` | Runs the regression tests in `app/tests/` on the built page: it drives the page in Microsoft Edge, as a person would use it |
| `app\test-allograph.bat export` | Runs only the tests with "export" in their name |
| `app\test-allograph.bat suites` | Runs all the tests, every suite at once and each in a browser of its own, and says at the end what each suite came to. On a laptop with four cores that takes about half the time of one run |
| `app\test-allograph.bat suite:files` | Runs only the suite `files`. The suites are `templates`, `files`, `compare`, `convert` and `editor` |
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
| `app/tests/` | The regression tests, which `app\test-allograph.bat` runs |
| `app/dist/` | The built page (not in the repository) |
| `.github/workflows/` | The workflows that test every push, build a release and put it online |

**Tests.** On every push to `main` and every pull request, GitHub builds the page once and runs `app\check-allograph.bat` and `app\test-allograph.bat` on it: the **Tests** workflow, under **Actions**. The regression tests are in five suites, each named for what it is about: **Templates**, **Files and models**, **Compare, impact and rules**, **Convert and export**, and **The editor**. The offline check is in four parts, each named for what draws it, such as **Offline check: PlantUML and UML**. Each suite and each part is a job of its own, all at the same time, so a run takes about as long as its slowest job, and a job that fails says by its name where to look. A release waits for the tests of the commit it is made from.

Each test starts in a page of its own with nothing saved, so the tests don't depend on each other. A test is in the suite that lists the subject its name starts with (`SUITES` in `app/tests/allograph.tests.js`), and in the last suite if none does, so none is left out. GitHub takes its jobs from that list, and from the list of parts in `app\check-allograph.bat`.

The check starts the browser once for each thing it checks, fourteen times in all. On a computer with processors to spare it starts several at a time. On GitHub's machines that took longer than one after another, 472 s against 360 s, so there each part has a machine of its own and starts them one at a time. A build that fails on GitHub says why on the page of its run, as a failed check and a failed test do, for anyone to read.

A full run keeps a laptop busy for some minutes, with five browsers at once. **To have GitHub do it for work that is not on `main` yet, push it to the branch `try`**: the same workflow runs there, and the branch is deleted when the run has said its result. One test, or one suite, is still quickest on one's own computer.

**To change the Mermaid version,** edit its address, path and SHA-256 in `app/third-party/third-party.json`, and its path in `MERMAID_FILE` in `app/src/allograph.js`. The build stops if the two don't match. Mermaid publishes a licence and a notices file with each version, and both are pinned beside the script. After a change of version, load every Mermaid template and try the three layouts: the editor offers the themes and layouts by name, and a new version can rename them.

**To change the draw.io version,** do the same for the viewer, its stencils, its ELK layout and its Mermaid converter, whose paths are in `DRAWIO_FILES` and `DRAWIO_MERMAID_FILES` in `app/src/allograph.js`, and make a notices file for the new version. Then run the check: the editor replaces a few of the viewer's functions so that it loads nothing from draw.io's servers (see `startDrawio`), and a new version can move them. The check doesn't cover the converter, so convert a Mermaid diagram by hand as well, once with Dagre and once with ELK as the layout engine. **Convert to Mermaid** reads the page through the viewer, so convert a draw.io file by hand too. An Excalidraw sketch needs the viewer's sketch style, and the outlines of a Visio drawing are packed by the viewer itself (`Graph.compress`, see `visioAsDrawio`): the tests with "Excalidraw" and "Visio" in their name cover both.

**To change the PlantUML version,** do the same for its engine, its themes and its icons, whose paths are in `PLANTUML_ENGINE` and `PLANTUML_EXTRAS` in `app/src/allograph.js`, and make a notices file for the new version. The files come from the npm package `@plantuml/core`; allograph leaves out its emoji, and its copy of Graphviz, because it has a newer one. The two parts of the standard library are not in that package: they come from PlantUML's repository, at the tag of the same version, and each is a library of its own in `app/third-party/third-party.json`, with the licence of the project it is from. After a change of version, check in that project which version of it the new file holds. The editor reads a mistake back from the picture PlantUML draws of it (see `plantumlProblem`), so after a change of version check that an error still names its line. A Structurizr workspace is drawn with the C4 library, and a click finds its things by the names that PlantUML marks them with (see `pickWritten`): the tests with "Structurizr" in their name cover that.

**To change the Graphviz version,** do the same for Viz.js, which is Graphviz built for browsers: its path is `GRAPHVIZ_FILE` in `app/src/allograph.js`. Set `graphviz` in `app/third-party/third-party.json` to the version of Graphviz inside the new Viz.js, which the check compares with what the page shows, and make a notices file for the new version. `lib/provenance.json` in the npm package `@viz-js/viz` names that version, and those of the other software inside. Check the licence of that Graphviz too: it is the Eclipse Public License 1.0 up to Graphviz 14.1.2 and 2.0 after it.

**To change the D2 version,** do the same for D2.js: its module and the script of its worker, whose paths are `D2_ENGINE` and `D2_WORKER` in `app/src/allograph.js`. Set `d2` in `app/third-party/third-party.json` to the version of D2 inside the new D2.js, which the check compares with what the page shows. D2.js publishes a licence and a notices file with each version, and both are pinned beside the module. The page hands the module its worker as a `data:` address, because a page opened from disk may not start the module's own (see `loadD2`): after a change of version, run the check, which opens the page from disk.

**To change the js-yaml version,** do the same for its script, whose path is `YAML_FILE` in `app/src/allograph.js`. It publishes a licence with each version, which is pinned beside the script. The editor asks it where it read each key (see `yamlPlaces`), so after a change of version check that a click on a box of an OpenAPI diagram still selects its line, in YAML and in JSON, and a click on a service of a Compose file its line too. The editor also moves in a bracket that is closed under its key before js-yaml reads the text (see `yamlMend`), since version 5 refuses that: if a later version allows it, that function can go.

**The comparison depends on four of the engines** for more than a drawing: it asks Mermaid for the model of a diagram (`prepare`, see `mermaidStructure`), Graphviz for its graph (`renderJSON`), D2 for what it compiled (`compile`), and reads from PlantUML's drawing the marks that PlantUML puts on each thing and each line (see `plantumlDrawn`). After a change of version of any of them, run the tests with "Compare" in their name: they read one architecture from each engine.

<details>
<summary><strong>Make a release</strong></summary>

1. Set `VERSION` in `app/src/allograph.js`, for example to `0.2.0`, then commit and push.
2. Tag that commit and push the tag:

   ```powershell
   git tag v0.2.0
   git push origin v0.2.0
   ```

3. GitHub waits for the tests of that commit, builds the page, checks it and attaches it to a draft release. Review the draft under **Releases**, then publish it.
4. Publishing also puts that page [online](https://konstantinos-mavridis.github.io/allograph/), unless it is a prerelease.

The workflow stops if the tag doesn't match `VERSION`, if the tests of that commit failed, or if the page fails its check.

</details>

## Licence

Copyright (C) 2026 Konstantinos Mavridis

allograph is free software under the [GNU Affero General Public License, version 3](LICENSE) only. You may use, share and change it. If you pass on a changed version, or let others use one over a network, you must offer them its source code under the same licence. It comes without any warranty.

**Your diagrams are yours.** The licence covers the editor, not what you make with it.

allograph includes [Mermaid](https://github.com/mermaid-js/mermaid) (MIT), [PlantUML](https://github.com/plantuml/plantuml) (MIT) with [C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML) and [Archimate-PlantUML](https://github.com/plantuml-stdlib/Archimate-PlantUML) (both MIT) of its standard library, [Graphviz](https://gitlab.com/graphviz/graphviz) (EPL 2.0) as [Viz.js](https://github.com/mdaines/viz-js) (MIT), [D2](https://github.com/terrastruct/d2) (MPL 2.0) as D2.js, the [draw.io](https://github.com/jgraph/drawio) viewer (Apache 2.0), [js-yaml](https://github.com/nodeca/js-yaml) (MIT) and the libraries inside them, each under its own licence. Smetana, the part of PlantUML that is a translation of Graphviz, is under the EPL 1.0. To read them all, choose **Help > Licences** in the editor. allograph is an independent project, not affiliated with the Mermaid project, with PlantUML, with Graphviz, with D2 or Terrastruct, with draw.io or with JGraph, with the OpenAPI Initiative or with the AsyncAPI Initiative.

The name is set in [Jost](https://github.com/indestructible-type/Jost), by indestructible type, a typeface under the SIL Open Font License. It is in the page as a drawing of the nine letters, not as a font.
