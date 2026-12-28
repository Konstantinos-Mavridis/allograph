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
  <strong>Mermaid, PlantUML, Graphviz and D2 diagrams as code, and ArchiMate and UML models, Structurizr workspaces, DBML, JSON and XML schemas, Compose files, Kubernetes manifests, BPMN, draw.io and Visio diagrams, Excalidraw sketches and OpenAPI and AsyncAPI descriptions too.</strong><br>
  A complete <a href="https://mermaid.js.org/">Mermaid</a>, <a href="https://plantuml.com/">PlantUML</a>, <a href="https://graphviz.org/">Graphviz</a> and <a href="https://d2lang.com/">D2</a> editor, and a viewer of <a href="https://www.opengroup.org/archimate-forum/archimate-overview">ArchiMate</a> and <a href="https://www.uml.org/">UML</a> models, of <a href="https://structurizr.com/">Structurizr</a> workspaces, of <a href="https://dbml.dbdiagram.io/">DBML</a>, <a href="https://json-schema.org/">JSON</a> and <a href="https://www.w3.org/XML/Schema">XML</a> schemas and <a href="https://docs.docker.com/compose/">Docker Compose</a> files, of <a href="https://www.bpmn.org/">BPMN</a>, <a href="https://www.drawio.com/">draw.io</a> and Visio diagrams, of <a href="https://excalidraw.com/">Excalidraw</a> sketches and of <a href="https://www.openapis.org/">OpenAPI</a> and <a href="https://www.asyncapi.com/">AsyncAPI</a> descriptions, in a single HTML file.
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
- **File > New** starts an empty document of a kind that people write: Mermaid, PlantUML, Graphviz, D2, Structurizr, DBML, OpenAPI, AsyncAPI, Compose, Kubernetes, JSON Schema or XML Schema. An example of the kind is only suggested: it stands faded in the editor and is drawn faded on the canvas. Typing or pasting starts your own text, and <kbd>Tab</kbd>, or **Keep the example**, makes the example your text, which undo takes out again. The document is empty until then: it is not marked as edited, and leaving it asks nothing
- What a tool saves has no **New**: an ArchiMate or UML model, a BPMN file and a draw.io drawing are opened, or started from a template
- 97 templates, grouped by engine, with previews drawn for light or dark as the editor is: 39 for Mermaid, one for every diagram type that Mermaid 13 has, from flowcharts, sequence and class diagrams to agent flows and the tree of a JSON or a YAML document, 12 for PlantUML, 7 for Graphviz, 5 for D2, 4 for ArchiMate, 4 for UML, 4 for BPMN, 2 for OpenAPI, 2 for AsyncAPI, 2 for Structurizr, 2 for DBML, 2 for Compose, 1 for Kubernetes, 1 for JSON Schema, 1 for XML Schema, 1 for Excalidraw and 8 for draw.io. Of each kind that a tool saves, one is a small file to start from
- A template is looked at before it is used. In **File > New from template**, the kinds stand in a list with how many templates each has, and a line above the templates of a kind says what a file of it is. A click picks a template, which is then drawn large beside the others, with the kind of file it is, what draws it, the name it opens under, how many lines and diagrams it holds, and how its text starts. **Use this template**, <kbd>Enter</kbd> or a double click starts from it. One search goes through names, descriptions and kinds, and marks what it found
- Opens `.mmd`, `.mermaid` and `.txt` files, [PlantUML files](#plantuml-diagrams), [Graphviz files](#graphviz-graphs), [D2 files](#d2-diagrams), Markdown files with a Mermaid, PlantUML, Graphviz or D2 block, [ArchiMate models](#archimate-models), [UML models](#uml-models), [BPMN files](#bpmn-diagrams), [OpenAPI and AsyncAPI descriptions](#openapi-and-asyncapi-descriptions), [Structurizr workspaces](#structurizr-workspaces), [DBML schemas](#dbml-schemas), [Docker Compose files](#docker-compose-files), [Kubernetes manifests](#kubernetes-manifests), [JSON Schema and XML Schema files](#json-schema-and-xml-schema), [Excalidraw sketches](#excalidraw-sketches), [draw.io files](#drawio-diagrams) and, as a draw.io file, [Visio drawings](#visio-drawings); you can also drop a file onto the page
- Opens a [folder of files](#a-folder-of-files) into a list to search and to open from, with the formats in it that are known and not drawn yet
- Sets [what every file of a folder says of one component](#a-component-across-a-folder) side by side: where it is, what it leads to and what leads to it, each with its file and line
- Says [where the files of a folder differ](#where-the-files-differ), and tells a contradiction from what is to interpret, from another level of detail and from missing evidence
- Holds [what an API description says an operation answers with](#an-interface-stated-and-drawn) against the answer that a sequence draws for the same call
- Asks which [names are one component](#one-component-under-two-names), as `web` and Web App may be, and reads the folder by the answer
- Keeps [which file is right about each of those, and why](#which-file-is-right), in a file beside the folder, and saves the whole as a report
- [Compares two files](#comparing-two-files) by the components and dependencies that each holds, whatever the two are drawn with: a Visio drawing with a Mermaid diagram, a model with a drawing of it
- Says [what a change to a component may reach](#the-impact-of-a-component): what leads to it and what it leads to in the document, directly and through others
- Holds a document against [rules that you write](#rules-for-an-architecture): no ways round, what must not lead where, who alone may lead to something, and layers
- Writes a [review of a change](#reviewing-a-change) between two files as one HTML file: what changed, what the change reaches, and which rules it breaks that held before. As a [package](#the-review-as-a-package), with the two files drawn in it and what changed marked on the drawings
- Sets [several versions of one architecture](#the-history-of-an-architecture) in a line: for every component and dependency the version in which it came in, changed and went, and for every rule the versions that break it. The versions are files that you name, [what git has of a file](#versions-from-git), or [a whole folder as it stood at each of its releases](#a-folder-over-time), read out of the repository in the page
- Tells a component [at three levels](#occurrences-instances-and-logical-components), to switch between: every thing of a file by itself, a name once in each group that it is in, or a name once wherever it is. A database in three regions is three instances, or one logical database
- [Converts to Mermaid](#converting-to-mermaid) what a file of any other kind holds, to go on with as code: a sequence, an entity relationship, a class or a state diagram where the file is one, with its messages, columns, members and states, and otherwise a flowchart of its components, their groups and their dependencies
- [Converts a whole folder](#converting-a-folder) to Mermaid: every file of it that allograph reads, written under the path of its file into a folder that you choose or as one ZIP file, with a table of what each conversion kept, changed and lost
- Exports a document as an [interchange file](#an-interchange-file) for another tool: its Mermaid, each component with its identity and where it is written, what the Mermaid kept, what was inferred and what is left open, as JSON
- [Reports what a conversion kept](#what-a-conversion-kept): feature by feature, how much of the source is in the converted document as it was, how much is changed and how much is lost, with each thing that is changed or lost and the line of the source that writes it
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
- A loading screen while the page comes: online it is some 18 MB, most of it the engines, and the bar on the screen shows how much of it is there. Opened from disk the page is there in a moment, and the screen passes before its logo has come up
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
- **Nothing is fetched for a diagram either.** A diagram may name a picture, a font or a file at an address, and a browser fetches what a page names: so a file from someone else could have your browser call an address of its choosing when you open it. allograph tells the browser to refuse, as the page opens and before any diagram is in it, and says which addresses were not loaded. **View > Allow pictures from the web** turns that off: it is kept for the next time, and takes the page being loaded again, as a page that has told the browser to refuse cannot take it back. Turning it on again holds at once
- **Offline check**, in the **Help** menu, the command palette and About, shows it rather than says it. As it opens, each of the six engines is started and draws a small diagram of its own. Then it lists what is inside the file, the fonts your diagrams use, every address the browser was asked for since the page opened, and what the diagram shown names outside the page: pictures, each with the line it is on, and links. Where nothing is fetched for a diagram, it says of each picture that it was not loaded. Its verdict is one line, such as "Ready to work offline" or, where pictures are allowed and the diagram names some, "This diagram needs a connection", and the report can be copied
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
- **A folder that was opened is offered again**, in Edge and Chrome: on the start screen under **Open a folder**, under **File > Folder > Open again**, and as **Open the last folder again** in the command palette. The work on a folder goes on for longer than allograph stays open, and this is the way back to it
  - allograph keeps the way into the folder that the browser gave, with the folder's name, how many files it had, and which of them was opened last. Nothing of what the files say is kept: the folder is read anew
  - The browser asks again whether allograph may read the folder, as it did the first time, unless it still remembers that. Where it says no, nothing is opened
  - The file that was opened from it last is marked in the list, where the editor still holds it
  - A folder that was moved, renamed or deleted since says so, and stays on offer until it is forgotten
  - **Close and forget** closes the folder that is open and no longer offers it, and **Forget them all** offers none. The eight that were opened last are kept, and the four last of them stand on the start screen
- **What counts**, under the kinds of the list and under **File > Folder**, leaves folders and files out of the folder: an archive, copies, what a tool generated, a document that no longer holds. What is left out is not listed, not searched, and not read for [Components](#a-component-across-a-folder) and the [Inventory](#an-inventory-of-what-the-files-hold), which say how much it is
  - The folders at the top of the folder stand there, each with how many of its files count: of all of them, also where the folder has more files than the list holds. A click leaves one out, and a second click takes it back in
  - The list itself is a text, a line to each: a folder as `archive/`, a file by its name, or a pattern as `*.bak` or `apis/v1/*.yaml`. A line with no `/` before its end fits a name wherever it stands, and one with a `/` in it is a path from the top of the folder. `*` stands for any part of a name, `?` for one character, and `#` starts a remark. Two stars stand for folders, as they do in a `.gitignore`: `**/build/` is a folder of that name at the top or under any folders, `docs/**/old.md` has any folders between or none, and `generated/**` is all that is in a folder, and not the folder. Capitals are not told apart. **Apply** reads the folder again by it
  - A line that starts with `!` takes back in what a line before it left out: of the lines that fit a file, the last decides
  - **Left out**, the last of the kinds, lists what is left out, each with **Take back in**. A folder that is left out is not gone into and is one row there, so a large one takes no time
  - The list is kept in the browser by the name of the folder, and holds when the folder is opened again
- **Its settings**, under What counts and under **File > Folder**: what is set for the work on a folder can be kept in the folder itself, in `allograph.settings.json` at its top, so that it goes where the folder goes, to a colleague or to another computer. They are what counts of it, [the rules](#rules-for-an-architecture) that its files are held against, the names that [a review package](#the-review-as-a-package) leaves out, and the notes on its comparisons
  - **Save them in the folder** makes the settings that are in use the folder's own. In Edge and Chrome the file is written into the folder, and elsewhere it is downloaded, to be put there
  - While a folder with settings of its own is open, they are the ones in use, and it says so when it opens. The rules, the names and the notes of the browser are set aside, and come back when the folder is closed
  - A change to one of them is the folder's: it is kept in the browser at once, the list says that it is not saved in the folder yet, and **Save in the folder** writes it
  - Opened again, a folder is as it was left, with what was not saved. Where its file is another since, as one that a colleague sent, the settings of the file are taken, and it says that what was not saved here is left behind
  - The file is JSON with each setting as a list of lines, to read and to tell two versions of apart. A file that another hand wrote counts as saved where it holds the same
- **Components** sets what every file of the folder says of one component side by side: see [A component across a folder](#a-component-across-a-folder)
- **Convert**, in the list and under **File > Folder**, writes every file of the folder as a Mermaid diagram: see [Converting a folder](#converting-a-folder)
- Nothing is uploaded: the folder is read in the page, as a single file is

**Formats that are known and not drawn yet.** Of these, allograph says what the file is and reads what there is to read, so that the file is listed and found. A click on one shows what was read. Two of them can be [compared](#comparing-two-files) with another file: GraphML and GEXF.

| Format | What is read of it |
| --- | --- |
| DMN and CMMN | The decisions or the cases by name, and the tool that exported them |
| GraphML and GEXF | How many nodes and edges |
| Terraform, as `.tf` or as the JSON of a plan | The resources |
| SysML v2 | Its definitions by name |
| FHIR StructureDefinition | Title, kind and type |

**What the list does not do**

- PDF, Word, PowerPoint and Excel files and pictures are listed by name, and what is in them is not read
- A project file of Enterprise Architect (`.qea`, `.eap`) and a Visio file from before 2013 (`.vsd`) are listed and not read. An XMI export of the one and a `.vsdx` of the other are
- Of a file over 2 MB only the start is read, and it does not open
- A folder is read up to 3,000 files, and the line under its name says how many more there are. Folders and files whose names start with a dot, and `node_modules`, are not listed. What the folder's own list leaves out is none of the 3,000, so leaving out makes room for the others
- Until a folder has settings of its own, what counts of it is kept in this browser by the folder's name, and two folders of one name have one list
- Where the file of a folder's settings and what was changed here are two, one of them is taken whole: they are not put together setting by setting
- What a component is told by, and whether a package holds the two files as text, stay settings of the browser. What was decided of a folder's findings and names stays in a file of its own, `allograph.decisions.json`
- The settings of a folder were not yet shared between two people
- How many files a folder that is left out holds is not said, as it is not gone into. Where a line takes something back in, every folder is gone into after all, and what is left out is told file by file
- A folder at the top that holds nothing to list, or only what starts with a dot, does not stand among the folders to leave out
- What the list held is not kept: a folder that is opened again is read again, and its search, its kind and its order start anew
- A folder is offered again in the browser that it was opened in, and by the page that opened it: the one that is online does not know of the folders that a copy on your computer opened
- Firefox and Safari hand over the files of a folder and no way back into it: files open, but **Save** downloads a copy, **Read again** is not offered, and the folder is not offered again
- It was tried on 300 public files from the makers of the tools and formats, in one folder: among them 26 drawings that Visio saved, and eight damaged ones, which are listed as files that could not be read. It was also tried on a folder of 1,200 files. It was not yet tried on a team's own folder

### What whole trees showed

What counts, the settings of a folder and the offer to open one again were tried on the whole trees of 13 public projects: 25,563 files, each by its name and where it stands, from 116 files to 6,731 in a tree. Of 366 of them, the ones that hold the architecture, what they say was there as well.

- **2,115 lists of what counts** were held against a second reading of each list, written apart from allograph's: every folder at the top as a click writes it, the names of folders and of files wherever they stand, endings, paths from the top, patterns with one star, two stars and a question mark, capitals the other way round, lines that take back in, and remarks. All agree on which files count, and on which folders and files are left out
- **In the window**, on each tree: a folder at the top left out by a click, a folder and an ending together, and nothing again, with 78 searches for what was left out and 57 rows taken back in. The line under the name, the kinds, the folders and the rows said the same as the second reading
- **The inventory** of five of the projects, with and without a folder of theirs: the files that are read, and what the first line says is left out
- **Two of the projects as folders of the browser's own file system**, which a script can open as a person opens a folder of the disk: opened, what counts set, the settings saved into the folder, allograph loaded again, and the folder opened from the offer on the start screen. Its settings were in use, and what was left out was left out

What they changed:

- **Two of the trees have more files than a list holds**, 6,704 and 4,863 that could be listed. Each folder at the top said how many of its files were among the 3,000 that were listed, and not how many it has. Now it says the second, which is what there is to leave out
- **"Left out" said two things**: what the folder's own list leaves out, and the files past the 3,000. Under a list of what is left out, "3704 more were left out" read as its doing. The files past a limit are **not listed** now, and for the components and the inventory **not read**, and the line says that What counts makes room for them. With its `docs` left out, the largest tree is 1,315 files, and all of them are listed
- **Two stars are read as a `.gitignore` reads them.** `**/assets/` did not fit `assets/` at the top, and `docs/**` left out `docs` itself
- **A folder that is offered again said how many files it had when it was first opened**: 110 of a tree of which 37 count. It says how many count, and reading it again brings that up to date
- **A folder of which a pattern leaves out every file stood among the folders as left out**, and a click on it did nothing, as no line names it. It stands there with none that count, and a click leaves it out
- Matching costs nothing that is felt: the 160 lists of the largest tree, each over its 6,731 names, took 0.6 seconds together. The time of a real folder is the time of its disk, which these trees, held in the page, do not have

What this did not try: a tree on a disk, with the browser's own way into it. A folder of settings that two people share. And whether what a team would leave out is what these lists leave out

### What real repositories showed of the list

When the [history of a whole folder](#a-folder-over-time) was tried on fifteen cloned repositories, each was opened as a folder first, as it is checked out. Two things were wrong in the list itself, and had been since it was built:

- **A template of Helm's made the page stand still, for good.** A manifest that cannot be read as YAML is described by what its lines say, and the name under `metadata:` was looked for with a pattern that could take each of the lines under it in several ways. Where no name follows that it can read, as in a template whose name Helm fills in, it tried them all: with eighty lines there, that does not end. One such file among the 377 of the Item Relationship Service was enough, and the folder could not be opened at all. The pattern takes each line in one way now, and a file forty times as long takes no time that can be measured
- **A README that starts with a tag of HTML was no Markdown.** Many do, around a logo, and such a file was listed as of no kind that allograph knows: its diagrams were not counted, not offered, and not in the [inventory](#an-inventory-of-what-the-files-hold) or among the [components](#a-component-across-a-folder). The README of C4-PlantUML has 21. A Markdown file that shows the lines of a manifest or of an API description at the start of its lines was taken for that manifest or description. **A file that is named as Markdown is Markdown now**, whatever it starts with and holds

## An inventory of what the files hold

The first question about a folder of documents is what is in it. **Inventory**, in the folder's list and under **File**, reads every file of the folder into one model, as [Components](#a-component-across-a-folder) does, and lists what they hold in three tables. With no folder open it is the inventory of the document in the editor.

| Table | A row is | What it says |
| --- | --- | --- |
| **Components** | A component, one for all the files that have it under its name | Other ways it is written, its kinds, the groups it is in, in how many files it is, how many components it leads to and how many lead to it, what the files state of it, and the file and line where it is first |
| **Dependencies** | A dependency, one for all the files that state it between the same two components the same way | Its two ends, whether it leads one way, both or says no direction, the words on it, its kinds, in how many files it is, and where it is first |
| **Files** | A file of the folder of a kind that holds an architecture, or one diagram of a Markdown file | Its kind, how many components and dependencies it holds, and why it has none where it has none: nothing in it to list, not read, too large, or past the 300 files that are read |

- Over the table stands what it comes to: how many components and dependencies in how many files, how many of the components are in one file only, and how many there are of each kind
- **A kind narrows the table to the components of that kind**, and shows all of them again at a second click. An API description holds its operations and its schemas as components, and in a folder with one they are most of what there is: the first line says how many of the components they are
- A file that is not read is a row all the same, with why: of a kind that allograph lists and does not read for what it holds, too large, or not read where the folder has more than 300 files that could be read, which the first line says too. Files of no kind that holds an architecture are counted under the table and not listed: source code, pictures, and Markdown with no diagram in it
- **A head sorts the table** by its column, and the other way round at a second click. **The search** leaves the rows that have its words anywhere: in a name, a kind, a file, or what a file states
- **The name of a component leads to what every file says of it**, and **where it is** opens that file at its line
- **Save CSV** saves the table as it is searched and sorted, with all of its rows and all that a row has: every file by name, and the names of what a component leads to and is led to by. The window itself lists 1,000 rows of a table
- **Copy as Markdown** copies the table as the window shows it
- A cell that begins with `=`, `+`, `-` or `@` is written into the CSV with an apostrophe before it. A spreadsheet works out a cell that begins so, and a name in a file from someone else is not to be worked out
- A component is the same in two files where its name is, whatever its case and punctuation, and names that were [said to be one](#one-component-under-two-names) are one here too

### What real folders showed

The inventory was tried on 13 public projects that tell one system in several kinds of file, 366 files in all, and on all of them as one folder. Each inventory was held against a second count of what the files hold, and each saved CSV was read back: every number and every cell agreed. The largest, all 366 files as one folder, has 2,754 components and 3,394 dependencies, and its tables are shown in less than a tenth of a second.

- **Seven components in ten were the operations and schemas of API descriptions**: 1,923 of the 2,754. That is why a kind narrows the table, and why the first line counts them
- **A third of the files of one project were Markdown with no diagram**, and were in no table: every file is accounted for now, as a row or in the count under the table
- A folder is read up to 300 files, and 40 of that folder were not read: the first line says so now, and each of them is a row
- **Most things of a PlantUML drawing have no kind**: 210 of the 360 components of the project with the most PlantUML. allograph reads what PlantUML drew, which does not say whether a box was written as a component, a node or a participant
- A kind of a flowchart is the shape that Mermaid draws a thing with, under Mermaid's own name for it: `round`, `lean_right`. Of a draw.io drawing it is the name of the shape

What the inventory doesn't do yet:

- A kind is the word that a file has for a thing: a service of a Compose file, a table, a container of C4, and of a flowchart the shape that it is drawn with. Kinds of two notations are not brought together
- A folder with more than 300 files that could be read is not read whole. [What counts](#a-folder-of-files) of the folder is what makes room: what is left out is none of the 300
- It lists what the files hold, not what they lack: a component that should be in a file and is not is found under [where the files differ](#where-the-files-differ)
- It has one way of writing a table out, CSV, and no page to print

## A component across a folder

An architecture is told in many files: where a service runs in one, what it is a part of in another, what it talks to in a third, its interface in a fourth. **Components**, in the folder's list and under **File > Folder**, reads every file of the folder into one model, sets what each of them says of a component side by side, and says [where they differ](#where-the-files-differ).

| File | What it says of Payment Service |
| --- | --- |
| `deploy/compose.yaml` | A service called `payment-service`, with its image and its port, that waits for `orders-db` and `broker` |
| `logical/landscape.mmd` | In the group Payments, publishes events to Broker |
| `c4/workspace.dsl` | A container of Shop, made with Java, that reads and writes Orders DB over JDBC |
| `flows/pay.mmd` | Takes `POST /payments` from Web App, and sends PaymentAccepted to Broker without waiting |
| `apis/payments.yaml` | The tag that the operation `POST /payments` stands under |

- **Every file that a [comparison](#comparing-two-files) reads is read**, by the reader that a comparison of it uses: twenty formats, among them Visio and draw.io drawings, Compose files, Kubernetes manifests, schemas, API descriptions, Structurizr workspaces and the four diagram languages. Each diagram of a Markdown file is read as a file of its own
- **The components of the whole folder stand in one list**, each with how many files have it and of which kinds, those in the most files first. A search goes through their names, in any way of writing them. What the folder's list was searched for is looked for here, and a component of that name is shown at once
- **Where it is**: each file that has it, as what kind of thing, in which group, under which way of writing its name, and the line
- **It leads to** and **Leads to it**: each dependency that a file states, file by file, with the words on the line and whether the one waits for the other. The same dependency stands once for each file that states it, so what three files say and a fourth does not is there to see
- **What the files say of it**: its image and ports in a Compose file, its technology and description in a C4 model, the columns of a table, the members of a class
- **A group of this name**: a file may have the name as a group and not as a component. The tag of an API is one, and what it holds are the operations: the interface of the component, where a team names the tag as the service
- **A row leads to its source.** Where a file says where its things are written, the row names the line and a click opens the file there. Elsewhere it opens the file. A click on a component that a row names shows the profile of that one
- **Copy as Markdown** copies the profile as tables, each row with its file and line
- **Components**, above the list, chooses [what a component is](#occurrences-instances-and-logical-components). As instances, a database in three regions is listed under its one name, with each instance and where it is
- A file is read once, and anew when it was saved since. Nothing is uploaded

### Where the files differ

What the files say of the same components is held against each other, and what differs is a finding. Which of four classes a finding is of is the point of it: a file that is silent is not a file that disagrees.

| A finding | When | In the folder above, with a second Compose file for staging |
| --- | --- | --- |
| **Contradiction** | Two files state the same thing, and state it differently | The two Compose files give `payment-service` the images 2.1 and 2.0 |
| **To interpret** | The files differ, and whether they disagree depends on what each means | Web App to Payment Service is a call that is waited for in two files, and "queues payments" in a third: allograph went by those words |
| **At another level of detail** | One file shows as a whole what another shows by its parts | Payment Service is a component in five files, and the tag of an API in the sixth |
| **Missing evidence** | One file states a dependency, and another that could says nothing of it | Three files have Payment Service lead to Broker. The C4 model and the staging file show what it leads to, and have no Broker |

- **The whole folder**, the first row of the list, says in how many places its files differ and lists the findings class by class, up to thirty of a class. A component's row says how many are about it, and its profile lists those first
- **Under a finding stands what each file says of it**, with the file and the line, and a click opens the file there
- **A contradiction needs two files that both state something.** It is said of what two files of one notation state of a component, as its image or its technology, where no value is the same in both. Of an arrow that two files of one notation draw the two ways. And of a dependency that one file says is waited for and another says is not, where both notations say so, as the arrow of a sequence diagram does
- **To interpret** is said where allograph can't tell: where it went by the words on a line, as HTTPS or queue, for whether the one waits. Where files of two notations draw an arrow the two ways, as one may say what uses what and the other what flows where. And where two files describe a thing in words of their own
- **Another level of detail** is a name that one file has as a component and another as a group of others, and a dependency that one file states between two components and another between their parts, or of the whole that one of them is a part of
- **Missing evidence** is a dependency that a file states where another has both components and no line between them, or shows what the first of the two leads to and has no such component. It does not deny, and is never counted as a contradiction. A sequence is not asked: it shows one course of events, and what it does not show is not missing from it
- **What a file does not say is nothing.** A member that one file gives a type and another names without one is no difference. Neither is what a thing is called by, as the id of an operation. And what the descriptions of two APIs state of a schema of one name is to interpret, and no contradiction: whether it is one thing in both is for you to say
- **Copy as Markdown** copies the findings of the folder, or of the component that is shown, each with what every file says

### An interface, stated and drawn

What can be asked of a component is said in two kinds of file. An API description states it: each operation, with its method, its path and what it answers with. A sequence draws it: the call, and the answer that comes back. The two are held against each other.

| The API description | A sequence | The finding |
| --- | --- | --- |
| `POST /payments`, under the tag Payment Service, answers 202 | `POST /payments` to Payment Service, answered "201 Created" | **Contradiction**: a description is expected to say what an operation answers with when it goes well |
| The same | `POST /payments` to Gateway, answered "201 Created" | **To interpret**: the description does not name Gateway, and allograph took the message for the operation by its method and path |
| `GET /payments/{paymentId}` answers 200 and 404 | `GET /payments/43`, answered "500 Internal Server Error" | **Missing evidence**: a description need not list every answer |
| No operation that deletes a payment | `DELETE /payments/42` to Payment Service | **Missing evidence**: the description of Payment Service has no such operation |

- **A message is an operation where it names its method and its path**, as `POST /payments`. A part of a path in braces stands for any one part, so `GET /payments/42` is `GET /payments/{paymentId}`. What follows a `?` is left out. A path may begin with what the description says its paths begin with, under `servers` or `basePath`
- **An answer is the answer of the latest call the other way that has none yet**, in a Mermaid, a PlantUML or a D2 sequence. Its status code is the number that it begins with, as "201 Created", "HTTP 202 (Accepted)" or "return 200"
- **A sequence is read as real ones are written.** The number that PlantUML's `autonumber` puts before a message is no part of its words. A value in pointed brackets, as in `PUT /quotes/<ID>`, is a part of the path, and no markup
- **An answer that the description lists is no finding**: by its code, by its range, as `2XX`, or as `default`, which stands for all that are not listed
- **Who is called is told by name.** A description names it by the tag of an operation, or by the title of the API, which is the name or has it word for word: "Shop Payment Service API" names Payment Service, and "Business Partner Data Management Gate" names Gate. Where the one that is called in the sequence has that name, another answer for when it goes well is a contradiction. Where it has another, as a gateway before the service has, it is to interpret
- **Its interface**, in the profile of a component: the operations that an API description has under its name, each with what it answers with, and what the sequences ask of it, each with who asks, the answer, and the operation that it was taken for. An operation leads to what its description says of it

What it doesn't do:

- **Only status codes are held against each other**: not what a request or an answer carries, not parameters and not headers
- A message that names no method and path is no operation to allograph, as "submit the payment" is none. The id of an operation is not looked for in a message
- Two sequences that draw two answers for one call are no finding: each may draw another course of events. Neither is an operation that no sequence calls
- The messages of an AsyncAPI description are not held against the messages of a sequence
- In the real folders it was tried on, most sequences say what is asked in words, as "Load the list of accounts": of 1,543 calls, 553 name a method and a path

### What real folders showed

It was tried on the files of thirteen public projects that tell one system in several kinds of file: 366 files, among them 263 PlantUML files, 43 Markdown files, 29 Compose files and 25 API descriptions. Five are projects of Eclipse Tractus-X, the others are FINOS TraderX, Mojaloop, gematik's E-Rezept, the OpenTelemetry demo, and four smaller ones.

| What was read | |
| --- | --- |
| Files and diagrams | 367, of which 348 hold components, 18 hold none, as a timeline holds none, and 1 could not be read |
| Components and dependencies | 4,090 and 4,174 |
| Components that two or more files of a project have | 412, of which 93 in files of two kinds |
| API descriptions, and operations | 24, with 792 |
| Calls in sequences | 1,543: 553 name a method and a path, and 427 of those are an operation of a description in the folder |
| Findings | 456: 20 contradictions, 41 to interpret, 81 at another level of detail and 314 of missing evidence |

- **Names do line up across kinds.** The services of a Compose file are the boxes of the architecture diagram beside it in three of the projects, and the schemas of an API description are the classes of a PlantUML data model in another
- **It found what a reader would want to know.** A sequence that draws 200 for an operation whose description answers 201. Two Compose files of one project with two versions of the same identity server. A property that is one of two words in the contract of one service and any text in the contract of another. Operations that sequences call and no description has
- **What the files taught is in the tests**: numbered messages, lines that go on in the next, a theme from an address, values in pointed brackets, titles that name a component, answers with a word before the code, a Compose file of comments alone, a member with no type, and sequences that were asked for what they do not show
- **Missing evidence is seven findings in ten.** A project that draws its system at three levels, or keeps its Compose services in files that are laid over each other, has a dependency in some files and not in others by design. The class stands last, and a decision settles a finding of it
- **A name was all there was.** One project calls the same service IRS, IRS API and Item Relationship Service, and another TraceX, Trace-X and BE: each was a component of its own. That [two names can be said to be one](#one-component-under-two-names) came of this, and was tried on these folders in its turn
- A folder of 88 files takes four seconds, most of it PlantUML drawing

### One component under two names

A name is what makes a component the same in two files, and a team writes a name in more ways than one: `web` in the Compose file is Web App in the drawing beside it. Which names are one component, allograph cannot know. It asks, and reads the folder by the answer.

- **One component under two names?**, above the findings of the whole folder, lists pairs of names that may be one: `web` and Web App, `orders-db` and Orders Database, `broker` and Message Broker. Of each it says in how many files each name is, and why it asks
- **They are one** makes the two one component from then on: one row of the list, one profile with what every file says of it under either name, and findings that hold what is said of the one against what is said of the other. A dependency that two files state under two names was two findings of missing evidence, and is none
- **They are two** is remembered as well, and the pair is not asked of again
- **Its names**, at the foot of a profile, lists what was said to be one with the component, each with the way to part them, and takes another name of it by hand: for the names that have nothing alike, as BE for the back end
- **Names that only differ in how they are written are one, with nothing asked**: `opensearch` and OpenSearch, DTR 1 and DTR1, River UI and `riverui`. So are a name and the same name with its kind before it, as PlantUML draws «system» above a component
- **What is asked of**: two names that stand in no file together, as in one file they would be two things. They are alike: the one is the other but for a word that says little, as Service or API, or they are spelt nearly alike, or the one is the first letters of the other. Where they only have words of each other, they also have a neighbour in common, and a word that no other name of the folder has: the name of the project, which half its components carry, makes no two of them one. The most alike come first, and two notations before one, twelve at a time, each component in one pair
- **What is not asked of**: a thing with members, as a class or a schema, whose name is given once and written the same. A name that is only that of a group, as the tag of an API is. An operation. And two of a kind, which a number or a letter tells apart: EDC Provider 1 and EDC Provider 2 are no two names of EDC Provider
- **The answers are kept with the decisions**, in `allograph.decisions.json` beside the folder, and the report and the Markdown say by which names the folder was read

On [the files of the thirteen projects](#what-real-folders-showed), 21 names were one with another by how they are written alone. 45 pairs are asked of at first, and 56 over all, as an answer brings the next pair of a component. By a reading of the files, and without knowing the systems, 38 of the 56 are one component, 13 are two, and of 5 the files do not tell. Answered so, the 456 findings became 474: names that are one do not make fewer findings. They make the findings of the whole of a component, where there were those of its parts.

What it doesn't do:

- **It does not decide.** Until you answer, two names are two components, and nothing is found between them
- **One pair in four that it asks of is two things**: a module and its layer, a person and the application named after them, three letters that are the first letters of two things. The answer is yours
- A finding that was decided before two names became one is of a component under another key since, and its decision no longer finds it
- Names with nothing alike are not asked of, as BE and Trace-X: those are given by hand

### Which file is right

Two files that differ are not both right, or they do not disagree after all. Which of the two it is, you know, and allograph keeps it.

- **Decide…**, on a finding, asks which of its files is right about it, or whether the files do not disagree, and why. The reason is for who reads it later, and may be left out
- **A settled finding leaves its class** and stands under **Settled**, with what was decided and the file that is right marked. The list counts what is open and what is settled, for the folder and for each component. **Change…** decides a finding anew, or takes the decision back
- **A decision holds for what the files said.** It is kept with a mark of what each file said of the finding. When one of them says something else since, the finding is open again, and what was decided of it before stands under it
- **Save decisions** writes `allograph.decisions.json` beside the files: into the folder where the browser lets allograph write there, which it asks you for, and else as a download to put there. It is text, with the finding, the file, the reason and the time of each decision, to keep under version control with the architecture. The file says what was decided when the folder is opened again, in any browser and by anyone
- **Until they are saved, decisions are kept in the browser**, by the name of the folder, as a draft is. The window says when something is not saved beside the files yet
- **Save report** saves the findings as one page, named for the folder: how many are open, each open finding with what every file says of it, each settled one with the decision, the file that is right and the day, and the files that were read. Like [the review of a change](#reviewing-a-change) it is one file with its styles in it and nothing that is loaded or run, to send and to print
- **Copy as Markdown** lists the settled findings in a table of their own

What it doesn't do:

- **A decision changes no file.** The file that is not right still says what it said, and stays listed under the finding
- **A decision is of a finding by the names of its components, and names a file by its path.** After a component or a file is renamed, the decision is of a finding that is no longer found. It stays in the file, and counts again if the finding comes back as it was
- A decision holds for what allograph read from the files. A later version that reads a file differently, or words what it says differently, opens the findings of that file again
- Where the file of the folder is another than the one the browser's decisions were begun from, as after a colleague's change to it, both count, and of a finding the later decision. A decision that one of the two took back comes back with the other's file
- The browser keeps unsaved decisions by the name of the folder: two folders of one name share them
- **A name is what makes a component the same in two files**, whatever its case and punctuation: `payment-service` and Payment Service are one, and `web` and Web App are two until [you say that they are one](#one-component-under-two-names)
- What two notations state of a component is not held against each other: a column is `int` in one and `integer` in another. Neither are the groups that two files put a component in, as two files may group by two things
- Missing evidence is plentiful by its nature: most dependencies are in some files and not in others. It is the last class, and what makes a file one that could have said it is a rule of thumb. In [real folders](#what-real-folders-showed) it is seven findings in ten
- A folder is read up to 300 files for this. A file that an engine has to draw before it can be read, as a PlantUML or a D2 diagram, takes that time, and the window says how far the reading has come
- A row names a line for the kinds that say where their things are written: DBML, Compose, Structurizr, OpenAPI, AsyncAPI and UML. For the others, among them the four diagram languages, ArchiMate, BPMN, Visio and draw.io, a row opens the file
- It was tried on [the files of thirteen public projects](#what-real-folders-showed), and not yet on the folder of an engagement of your own, with its Visio drawings: no public project was found that keeps one beside its other files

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
- **What a component is can be chosen**, under **Components**: a name once in each group that it is in, which is how the window opens, a name once wherever it is, or every thing of a file by itself. See [Occurrences, instances and logical components](#occurrences-instances-and-logical-components)
- **A guess is asked about, and never assumed.** A component that only one file has may be in the other under another name. allograph offers such a pair where the two names are alike, where one is the first letters of the other, or where the two have the same neighbours, and it says which. The two are taken for one component when you answer **The same**. Until you answer, neither is listed as added or removed, and their dependencies are left out, with a line that says how many wait. An answer can be taken back
- **Communication changed** is said of a dependency that both files have: where it leads the other way, where its label is another, or where it went from a call that is waited on to one that is not. A sequence diagram says which of the two a message is by the head of its arrow, a Structurizr model by its interaction style, and what an AsyncAPI description holds is asynchronous. Elsewhere allograph goes by the words on the line, such as REST, gRPC and JDBC, or events, publishes, queue and Kafka, and says that it did
- Between two files of one notation more is compared: the kind of line and of relationship, and where a component was only moved, reshaped or recoloured, which is counted under **Presentation only**. Two files of different notations are said to be that, and their looks are not compared
- **What a file says of a component is compared too**, between two files of one notation, and listed under **Components changed**: the columns of a table with their types and keys, the attributes and operations of a class, and of a service in a Compose file its image or build, the ports it publishes, the volumes it keeps, the networks it is on, its replicas and its profiles. These are what the drawing of the file shows. Two notations write them in two ways, an `int` here and an `integer` there, so between two notations they are left out, and the comparison says so where both files have them
- **A dependency is what joins two components, and it can be made of more than one line**: two references from one table to another, each by a column of its own, or two messages. Such a dependency is counted once, and a file that has one says how many lines its dependencies are made of. **Dependencies changed** lists what differs within one that both files have. A reference is told from the others by its columns, so one that was added or removed is listed, in any two files that name the columns. Between two files of one notation a line is also told by its words, where the two share some, and what a line says of itself is compared: how many there are at each end of a reference, and of a Compose dependency what it waits for (started, healthy or completed) and whether it must be there
- **The level of detail can be chosen.** One file may show a thing as a whole where the other shows what is in it: a container in a diagram of containers, and its components in the model. Compared as each is, little of the two matches, and the comparison says under its summary how many components are parts of what the other file shows as a whole. **Folded to match** folds those parts into that whole, so the two are compared at the level of the coarser one. **Groups only** folds every component of both files into the outermost group that it is in. A dependency of a part is then one of its group, one between two parts of a group is none, and the comparison says how many components it folded and into what
- **A row leads to where it is written.** Where a file says where its things stand in its text, a row names the line in each of the two files, and a click on it selects that text in the editor: a table, a column, a reference, a service, the line of its image or of what it waits for. A file that is not the document in the editor is opened first, as opening it by itself would, and the comparison stays the one it was. DBML schemas, Compose files, Kubernetes manifests, Structurizr workspaces, OpenAPI and AsyncAPI descriptions and UML models say where so far
- **Copy as Markdown** copies the comparison as a table, for a review, a ticket or a wiki
- Of two versions of a schema it says [what the change does to data](#what-a-change-to-a-schema-does-to-data) as well
- **Save review** writes the comparison, what the change reaches and the rules it breaks into one HTML file: see [Reviewing a change](#reviewing-a-change)
- Nothing is uploaded: both files are read in the page

**What is read of each kind of file**

| File | Its components | Its dependencies |
| --- | --- | --- |
| Mermaid | The nodes of a flowchart, but for one whose label is blank, the participants of a sequence diagram, classes with their attributes and operations, states, entities with their attributes, the elements of a C4 diagram, the services of an architecture diagram, blocks, requirements | Edges, messages, relations and transitions, and of a relation between two classes or two entities how many at each end |
| PlantUML | What PlantUML marks as a thing in its drawing: components, classes, entities, the elements of a C4 diagram, the participants of a sequence diagram | The lines and the messages between them |
| Graphviz and D2 | Nodes, and shapes | Edges, and connections |
| draw.io | The shapes of every page that have a label, or a text in or beside them, but for what is on a layer that is hidden, which is left out and counted | The lines that are attached to two shapes, or end on them. A dot, a stroke or the foot of a crow at an end is no head, and a diamond is on the whole, which leads to its part |
| Visio `.vsdx` | The shapes of every page that have text, also where a drawing is in a group, but for what is on a layer that is hidden, which is left out and counted | The connectors that are glued to two shapes, or end on them |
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
| JSON Schema and XML Schema | The types that the schema defines, each with what it holds: its properties, or its elements and attributes, with their types and whether they must be there, and the values of an enumeration | What a type holds of another, what it builds on and what it is one of |

Whatever its kind, a file is read into one model: its things and the lines between them, each with the file's own name for it, what the file says of it, and where it is written, for the kinds that say. The comparison, the [conversion to Mermaid](#converting-to-mermaid) and the [diagram as text](#a-diagram-as-text) read that model and nothing else of the file.

Mermaid, PlantUML, Graphviz and D2 are asked themselves what a text holds, so what is compared is what each engine would draw. Mermaid and D2 hand over the model that they read, Graphviz its graph, and PlantUML marks each thing and each line in its drawing.

**A drawing is read by where its things stand, too.** A drawing says less than it shows: its author put a caption under an icon and drew a line up to a box, and the file knows of neither. So in a draw.io file, a Visio drawing and an Excalidraw sketch:

- A text that stands by itself in a shape with no label, or right beside it, is taken for its label
- A line that is attached to nothing and ends on a shape is taken to lead to it. A drawing that Lucidchart exported as Visio has all of its connectors so
- A shape with no name that is part of a named one, or lies on it, stands for it: a port on a component
- A stencil shape of Visio is one thing whatever it is made of, with the text that its master gives it. A group that was drawn around such shapes is not, so a drawing that was grouped as a whole is still read

Each of these is a reading and no fact of the file, and the comparison says under its rows how many shapes and lines it read so.

**What the comparison does not do**

- Things of one name in one group of a file are one component: on two pages, in two views, or twice on one. Which of them is which is told only [as occurrences](#occurrences-instances-and-logical-components)
- A component that was split into two, or two that became one, is not recognised: it is listed as removed and added
- Folding goes by the groups that a file has: the subgraphs of Mermaid, the packages and boundaries of PlantUML, the containers of D2, draw.io and Visio, the systems and containers of Structurizr, the lanes and pools of BPMN, the packages of UML, the tags of OpenAPI. An ArchiMate model has none, as its composition and aggregation relationships are not taken for groups. A cluster in a cluster of Graphviz, a package in a package of UML and a lane in a pool of BPMN are known one level deep
- A thing with no name is no component: a junction, a gateway, the start of a state machine, an icon with neither a label nor a caption. What leads into it is taken to lead on to where it leads. For a drawing the comparison says how many such things have lines to them. Each line into such a thing is then a dependency on each thing that it leads on to, and a junction of many lines would make very many of them: past 400 they are not written out. The junction is kept instead, as a component called **Unnamed junction** with its lines as they are, so that what leads through it is still compared, followed and held against the rules, and the notes say that it was kept
- A line that ends on no shape at one of its ends is left out, and the comparison says how many were
- A line with no arrowhead in one file and with one in the other is not counted as a change, since one of the two just does not say. Where Visio leaves the arrowheads of a connector to its theme, the connector is read as leading from where it begins to where it ends, and the comparison says so
- In Visio a text that stands alone is a shape like any other, and is listed as a component unless it has neither a line around it nor a fill
- What is synchronous is read from words in English, where the notation does not say it
- PlantUML is drawn in order to be read, so a diagram with an error cannot be compared. An activity diagram, a mind map and a Gantt chart have no components to compare, in PlantUML and in Mermaid
- Of a Markdown file one diagram block is compared, read as the editor would open it: the one you choose, where the file has several. Of a Visio file from before 2013, and of the other formats in the folder's list, nothing is
- The differences are listed. They are marked on the two drawings in [a review saved as a package](#the-review-as-a-package), and not in the window

**What it was tried on.** Files written for it in each of these formats, allograph's 78 templates, of which 52 have components to compare, and 127 public files that came out of the tools themselves:

- Where the same thing exists twice, the two agree. Archi's three example models, the largest of 504 elements and 662 relationships, hold the same as Archi's own file and in the exchange format. Six APIs hold the same as YAML and as JSON. Structurizr's big bank holds the same as DSL and as a JSON workspace, but for one relationship that the two files do word differently
- Of four processes of the BPMN interchange tests, each as the reference and as Signavio and Camunda Modeler exported it, two exports hold the same as the reference. The others differ, and each difference is in the files: a gateway renamed, names left empty, a lane numbered differently, a name whose umlaut was saved wrongly, which the comparison offers as a possible rename
- 26 drawings that Visio or Lucidchart saved, 18 of draw.io's examples and one Excalidraw scene: all are read, and what the three readings of drawings above take in comes from them. A drawing made of icons with no text at all reads as few components, and says so
- Five Enterprise Architect exports of UML, 14 of the 17 samples of C4-PlantUML, and files of GraphML, GEXF, Docker Compose and DBML, of which one that a tool wrote showed its way of writing a reference
- Not read: three C4 samples that need icons or themes that are not in allograph, and four files with nothing to compare in them. It was not yet tried on a team's own files, on a drawing of several hundred shapes, or on a Visio drawing with shapes rotated or flipped, where an end of a line is looked for in the wrong place

### What a change to a schema does to data

Two versions of a schema are compared as any two files are. Under the rows of the comparison stands one part more, **Compatibility**: of each change it says what that change does to the data that is held against the schema.

| It says | What that means | For example |
| --- | --- | --- |
| **May no longer fit** | Data that fitted the first version may not fit the second | A property must be there now, a value was taken from a list, a whole number where any number was |
| **Fits now** | Data fits the second version that did not fit the first | A property need no longer be there, a value was added to a list, any number where a whole one was |
| Both | Each of the two | A text where a number was, or another order of the elements of an XML type |
| **Cannot tell** | It changed, and allograph cannot say which way | A pattern, a type in place of one that holds other members, or what an XML type builds on |

- The first is for whoever **writes** data, and whoever keeps what was written before: it may be refused now. The second is for whoever **reads** it: they may be handed what they were not written for
- **A type is held against the type of the same name**, member by member: what was added and what was removed, what must be there, what each is of, its list of values, and what the type builds on and is one of. In an XML Schema the order of the elements and how often each may be there count too, and so does an element at the top that is gone or new
- **A type that only has another name is no change.** Data does not say what its types are called. Where a type of the one file and a type of the other are the same in all but their names, they are taken for one, and that is said
- **Whether a type takes other properties decides what an addition does.** A type of a JSON Schema takes any property that it does not name, unless it says `additionalProperties: false`. In a type that takes none, and in every type of an XML Schema, a property that is added and need not be there is more that fits. In a type that takes any, the same addition narrows it: a property of that name could be anything before. The row says so, and the sentence above the rows counts apart the changes that only bite data with a property that one of the two versions does not name
- **Numbers and texts are told by which takes which**: an `integer` is a `number`, an `int32` is an `integer`, an `int` is a `long`, a `token` is a `string`, a string in a format is a string, and whatever a simple value of XML is, it is written as a text, so an `int` is a `token` too. From the one that takes less to the one that takes more, more fits, and the other way round less does
- **A member that is of another type now is held against what the two types are**, a word of the language against a type of the file, and two types of the file against each other:
  - A type that narrows a word, as a string of a least length, takes less than the word. A union takes what each of its parts takes
  - Two types that hold the same members are the same, whatever they are called: where several types of one version are one type in the next, that is no change
  - A list of values that is kept under a name is held against the list that stood at the member, value by value. A list where a text was, or a text where a list was, is told by whether each of the values is of the text
  - A list of one of several is a list: `Tag[]` that is `(Tag | Ref)[]` now takes more
  - Where one of the two is a type of another file, a thing with other members, or narrowed in a way that the other is not, the row says **Cannot tell**
- **A type in its next version is the same type**: one of another file whose address differs in a version number alone, as `.../2.6.0/info.json` and `.../3.0.0/info.json`, and one of the file whose name does
- **Where only one of the two ways can be told**, the row says that one: what may no longer fit is said to, and what certainly still fits is not said to break
- Of a schema with [more types than are read](#json-schema-and-xml-schema), the sentence says that only those were read, and nothing of all that fits
- Each row leads to its line in each of the two files
- It is said of two JSON Schemas, of two XML Schemas, and of the schemas that two versions of an [OpenAPI or AsyncAPI description](#openapi-and-asyncapi-descriptions) keep for their operations
- **Copy as Markdown** has it as a table, and [the review](#reviewing-a-change) and [its package](#the-review-as-a-package) have it as a part of their own

What it doesn't do:

- **It holds against each other what allograph reads of a schema, and no more.** A pattern, a length and a bound of a JSON Schema are not read, so a change to one is not seen. Neither is what a schema says with `if`, `not` and their like
- A type is found by its name. One that was renamed and changed at once is one that is gone and one that is new, and of what was of it the row says that it cannot tell
- Two things with members under two names are held against each other only for whether they hold the same. Where one holds more than the other, they are not taken apart member by member
- A type that is written where it is used, as one of several, is called by its turn: one that is put in before it moves the others
- It does not know which types data starts with, so a change to a type that nothing uses is listed like any other
- Of an API the schemas are held against each other, and not its operations, their parameters and what they answer with
- A JSON Schema is not held against an XML Schema
- No data was held against a schema to see whether what a row says comes true: that is what a validator does

**What it was tried on.** 1,062 public files of 29 projects, each version of a schema with the next: 1,031 steps.

- As XML Schema: Liquibase in 56 versions, the fifteen schemas of Spring in up to nine each, Hazelcast in twelve, CycloneDX in eight, those of JPA and Hibernate, and MSBuild's at nine releases
- As JSON Schema: AsyncAPI's bundle in 14 versions and each of its 70 definitions through them, CycloneDX in six with two strict forms, the Model Context Protocol in six, Docker's Compose file format in twelve, OpenTelemetry's configuration at eight releases, and the schemas of the OCI runtime and image specifications, Backstage, STAC, JSON Resume, Glean, OpenLineage and CloudEvents
- As descriptions of an API at their releases: Kratos, Hydra, Qdrant, Spotify, Airflow, Backstage and the Petstore as OpenAPI 3, Moby, Argo CD, Harbor and Netlify as Swagger 2, and AsyncAPI's seven examples

What came of it, after what is listed below:

- **1,026 of the 1,031 steps are held against each other.** The other five are of a file that is a part of a schema and none itself, and is rightly taken for none. They come to 4,484 rows in 379 steps: 2,310 say **Fits now**, 1,793 **May no longer fit**, 163 both, and 218 **Cannot tell**. Of the 647 steps with no row, 134 are one content under two versions, and 513 change what is said of the schema and nothing of the data: descriptions, examples, addresses. 81 types in 26 steps only have another name
- **Each answer was held against calculations that know nothing of how it was reached:**
  - A version against itself gives no row: all 2,052
  - The two the other way round give the same rows the other way, each **Fits now** a **May no longer fit** and back: all 4,484
  - A reading of the two files of its own, of the parsed JSON and of the elements of the XML, finds the same members added, removed, required or no longer so, and the same lists of values changed: 3,140 in 27,454 pairs of types, none that allograph lacks and none that only allograph has
  - Each of the 8,491 places that a row leads to is in its file, with the name on its line
  - The review of each step has the part with its rows and its sentence and loads nothing, and what is copied has the same rows
- The slowest step, two versions of Moby's API of 450 KB each, takes a quarter of a second. The largest schema has 709 types, so none met the limit of 800

What the files showed, each now fixed and tested:

- **A member that was of another named type now was said to go both ways, with no look at the two types**: 674 of the 923 rows on what a member is of. `boolean` that is `booleanExp` in Liquibase, a union of a boolean and a pattern, takes more and no less. So does `int` that is `token` in Spring. `string` that is `nonEmptyString` takes less. Seven types of JPA with the same members are one `lifecycle-callback` in the next version, which changes nothing. Now 74 such rows go both ways, each for a reason, and 200 say that allograph cannot tell
- **A list of values that moved from a member to a name of its own** could not be told, though both lists are in the files: Hibernate's `@style`, OpenTelemetry's and Airflow's. And a list where a text was did not get the answer the other way round that a text where a list was got
- **AsyncAPI's definitions name each other by an address with the version in it**, so every such member was a change, about a hundred rows that said nothing
- `integer` that is `int32` now, in Harbor, went both ways, and so did an object in place of which a type stands. A list of one of several was written as `A | B[]`, which reads as an A or a list of B: it is `(A | B)[]` now, in the drawing too
- **28 steps were not held at all**: the files of definitions of the OCI specifications, CloudEvents and an early JSON Resume are schemas that name no `$schema`. See [how a file is taken for a JSON Schema](#json-schema-and-xml-schema)
- Several types under other names were said as one, "2 types have another name and is", and a schema whose title ends in a full stop gave rows with two

## Occurrences, instances and logical components

A file has things: a box on a page, a class in a package, a service in a stack. Which of them are one component is a question with three answers, and each is right for something.

```mermaid
flowchart LR
    subgraph Europe
        eu[(DB)]
    end
    subgraph America
        us[(DB)]
    end
    eu -->|replicates| us
```

| Level | What is one component | This diagram |
| --- | --- | --- |
| **Occurrences** | Every thing of the file, by itself | 2 components, 1 dependency |
| **Instances** | Things of one name in one group. The same name in another group is another component | 2 components, 1 dependency |
| **Logical** | Things of one name, wherever they are | 1 component, no dependency |

**Compare**, **Impact** and **Rules** each have the choice, under **Components**. It is one choice for all three and for a [review](#reviewing-a-change), and it is kept with your settings.

- **Instances is where allograph starts.** A name that is in two groups stands for two things that run, are deployed or are owned apart: a database in each region, a class of one name in two packages, a task of one name in two pools. Each is a component, and what leads from the one to the other is a dependency. Read as one, the replication above is a line from a component to itself, and is lost
- **What a component is, and what it is called, are two things.** It is told by the name that the file gives it and, kept apart from that name, by what tells it from the others of the name: the group that it is in, and of occurrences which of them it is. What it is called says the same for a reader: `DB (Europe)` and `DB (America)`, `Pod (1st)` and `Pod (2nd)`, or both, as in `DB (Europe, 2nd)`. No component is told by what it is called. One that its author named `DB Europe` is another component beside the `DB` in Europe, with lines of its own, and a line from the one to the other is a dependency
- So a comparison matches an instance in one file with the same instance in the other, an instance that came is a component that was added, and a row, a search and what is copied all say which one is meant
- **Two groups of one name are two groups**, where each is in another group around it: a `DB` in the `Data` of `Prod` and one in the `Data` of `Test` are `DB (Prod / Data)` and `DB (Test / Data)`. A name says as many of the groups around a thing as it takes to tell it from the others, the nearest first
- Where a file itself calls a thing just as an instance would be called, letter for letter, the instance says more: `DB (in Europe)`, beside the thing that its author named `DB (Europe)`
- **A rule speaks of one or of all.** `no: api -> "DB (America)"` is of that instance. `no: api -> DB` is of every component that the file calls DB. A name in a rule is taken letter for letter where a component is called so, or where its file names it so: `"DB Europe"` is the component of that name, and `"DB (Europe)"` the instance. Only a name that is written like neither is taken by its words, as `db-europe` is, and then first as a name that a file gives
- **Logical** is for the question that an instance is too fine for: whether anything depends on the database at all, or what two drawings of one landscape have in common when one of them shows the regions and the other does not
- **Occurrences** tells apart what a group does not: three pods drawn side by side, or one system drawn on two pages
- The window of a component's impact says what the one asked about is: one of three instances of DB, or three things of the document
- Under what was found, each window says what the level made of the names that are of more than one thing: how many are one component, how many are told apart, and what another level would make of them
- A group, and a text that stands by itself, is told by its name at every level

What it doesn't do:

- **An occurrence is a thing as the file's reader gives it.** A model says each of its elements once, whatever number of views show it: of an ArchiMate or a UML model and of a Structurizr workspace, an occurrence is an element, and not each place that a diagram shows it in
- The groups around the nearest one are read of a Mermaid flowchart, state, C4 or architecture diagram, a PlantUML or D2 diagram, a draw.io drawing, a Structurizr workspace and the packages of a UML model. Of the other kinds they are read where no two groups of the file have one name. Elsewhere an instance is told by the nearest group alone: two tasks of one name in two lanes of one name, each in another pool, are one instance
- Where one file is folded into its groups for a comparison, two groups of one name are one group
- Two components can still be called alike, where a file names one thing `DB (Europe)` and another `DB (in Europe)` beside the instances. They are two all the same, and a rule or a note by that name speaks of both
- Two things of one name and of two kinds in one group, as a service and a data object both called Customer, are one instance. As occurrences they are two
- Which occurrence is the first goes by the order of the file. After a change to the file the second may be another thing, so occurrences are for looking at one file more than for comparing two
- Of allograph's own templates, the 94 that it had then, none reads differently by instances than it did as logical components, and one, three pods in a draw.io drawing, has more to say as occurrences

**What it was tried on.** That a component is told apart from what it is called, and by all the groups around it, was tried on 1,987 public files of 15 kinds: the files of the [conversion report's](#what-a-conversion-kept) trial, and 492 Kubernetes manifests of five projects. Each was read by allograph as it was before that change and as it is now, at all three levels. 1,637 hold components. The other 350 hold none or are refused by an engine, and are the same before and after.

- **As logical components nothing differs**: 11,258 components and 8,503 dependencies, name for name
- **As instances 12 files have more components**, 26 in all, and one dependency more. In four of them a name stands in two groups of one name, each in another group: a `Consumer` in the `Queue Library` of each of two workers, in D2; `ComponentA` in the `Application` of each of two systems, in Structurizr's own test of bulk operations; a `Mobile App` in each of two frames called `Interface`, in a draw.io drawing of UML packages; and an `Aside` in each of two frames of a C4 diagram. Before, the two were one component, and a line from the one led to what the other leads to
- In the other eight the names are numbers. They are D2's own examples of grids, written for a newer D2 than allograph had on that day: `layout: grid {rows: 2; columns: 4}` was read by D2 0.11 as shapes called 2 and 4. What was told apart there is no component, and it was told apart rightly. allograph has D2 0.12 since, which reads such a line as the grid that it is
- **As occurrences two files have more**, 13 components in all: grammars drawn with Graphviz, whose nodes are signs. `+ (1st)` and `* (1st)` were one component, told by "1st" alone
- The instances of every file were counted a second way, from its groups alone, and the count agreed in all 1,637. No file has two components that are called alike, and none calls a thing as an instance would be called
- 4,782 rules were written, each of a line of a file by the names of its two ends as they are shown. Each is broken by its line, before and after. 40 of them speak of more than that line, as a name that is also the name of a group is of all that is in the group
- **What goes by a component's key is what it was.** The comparison of [229 steps between versions of real files](#reviewing-a-change) found the same before and after. So did a folder's components, findings, names and inventory, in the [13 real folders](#what-real-folders-showed) and in all of them as one. Of 1,184 conversions to Mermaid the report differs in six, and has more kept in each: the groups of the files below, and the signs

What these files showed, each now in the tests:

- **A frame of PlantUML and the group of what is in it had two names.** A state that others are in was called by its first line, `Cognizant`, and the group of those others by all that it says: "Cognizant Mitigation by prevention, quick recovery, reducing impact and attacker benefit". A frame whose name is not drawn, as the layout frames of a C4 diagram are, was a group with no name, so what is in it was in no group. Both are called as the frame is. A frame that its author gave no name, as `cloud { … }`, which PlantUML numbers, is called by the word it is written with: what is in it is in `cloud`
- **A dot in a quoted name of D2 parted the name.** `"1.008"` was taken for a thing in a group called `"1`, and `"... ds"` in a group was in none: its group is the one it is written in now
- Seen and left: 53 of the 394 examples of D2 that were listed two days before were gone, and 33 had changed, as D2's documentation was rewritten in between

What it was not tried on: a team's own files, a Visio drawing, and a BPMN diagram with lanes of one name in two pools.

## The impact of a component

A change to one thing reaches others. **File > Impact** takes the document in the editor, of any kind that allograph reads, and says of a component what leads to it and what it leads to: directly, and through others.

- The components of the document stand in a list, each with how many lead to it and how many it leads to. One search goes through their names and their groups. The component that the caret is on is the one asked about, where the file says where its things are written
- **Leads to it** lists every component from which a way of arrows leads to the one asked about, and **It leads to** every one that such a way leads to from it. Each says how many lines away it is and through which components, the nearest first. A component on a way round is in both
- **Which of the two a change reaches depends on what an arrow means in the file**, and allograph does not guess it. Where an arrow says that one thing uses, calls or refers to another, as in a Compose file, a schema or a C4 model, a change reaches what leads to it. Where it says that something flows, a change reaches what it leads to. The window says so above what it lists
- **A line that says no direction may lead either way.** What is joined to the component only by way of such a line is listed apart, and is in neither of the two
- A junction of many lines that is kept as a component, **Unnamed junction**, is one of the things on a way: what leads into it leads on through it
- A click on a component in what was found asks about that one. Where the file says where a thing is written, its row names the line, and a click selects it in the editor
- **Copy as Markdown** copies what was found of the component as a table, for a review or a ticket
- It reads the model that the comparison reads: components by their names, and a group or a text that stands alone only where a line touches it. Things of one name in one group are one component, and a line from a component to itself leads nowhere: where a document has either, the window says how many. **Components** chooses [what a component is](#occurrences-instances-and-logical-components), and the one asked about stays the one asked about. Nothing is uploaded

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

- **A name in a rule is the name of a component or of a group**, whatever its case and punctuation, with `*` for any letters: `legacy*`, `*service`. Where two components differ in their punctuation alone, as an instance `DB (Europe)` and a `DB Europe` do, a name means the one that it is written like. Several names stand with commas between them. A name with a comma or an arrow in it, as real files have them, goes in double quotes: `no: "Copy, sign and scan" -> Archive`. A rule that such a name has parted says so. `group:`, `name:` or `type:` before a name says that only that is meant. A group stands for all that is in it, also in groups within it, so the layers of a diagram can be its groups
- **A rule speaks of arrows as the file has them**: from the component that a line leads from to the one that it leads to. A line that leads from a component back to itself is held against no rule, as a table that refers to itself has one. The window says how many there are, and how many names are of more than one thing. A name that is in several groups is a component in each, as **Components** has it unless you choose otherwise: a rule speaks of one of them by its name, `"DB (America)"`, or of all of them by the name that the file gives them, `DB`
- **Each rule is listed with how it stands, and a document is not said to keep to a rule that it leaves open.**

  | A rule | When |
  | --- | --- |
  | Holds | Nothing of the document breaks it, and nothing that the document leaves open would |
  | Is broken | A line, a way through others or a way round breaks it, and is listed |
  | Is inconclusive | No line that says where it leads breaks it, and a line that says no direction would if it led that way. Those lines are listed |
  | Has nothing to hold it against | It speaks of nothing that the document has. Saying so keeps a misspelt name from passing for a rule that holds |
  | Is unsupported | It asks what the document does not say: a `type:`, of a document whose components say no kind |

  The summary says "keeps to all rules" only where every rule could be decided. A line of the text that is no rule says why
- **A line that says no direction** breaks no rule, as a rule speaks of where a line leads. But `no: web -> db` cannot be said to hold where such a line joins the two, nor `no cycles` where one would close a way round if it led the one way. Then the rule is inconclusive
- **A junction that is kept is followed.** A thing with no name and many lines is kept as a component of its own, as [the comparison](#comparing-two-files) has it. A line into it leads on to what it leads to, so `no: a -> b` is broken by a way through it, as it is by one through a smaller junction, and the row says so
- What breaks a rule is listed under it: the line, the way that it leads through, or the way round. Where the file says where a thing is written, the row names the line, and a click selects it in the editor
- The rules are checked as you type them. They are kept in the browser with your settings, and **Save rules** writes them to a file, `allograph.rules`, to keep beside what they are of: **Open rules** reads one. While [a folder with settings of its own](#a-folder-of-files) is open, the rules are that folder's, and the window says so
- **Copy as Markdown** copies the rules with what breaks each as a table, for a review or a ticket
- allograph starts with one rule, `no cycles`. It reads the model that the comparison reads, and nothing is uploaded

What it doesn't do:

- It looks at the document in the editor, and not at a folder of files at once
- A rule cannot yet speak of what a file says of a component, such as its image or its technology, or of the words on a line
- A way round is right in some diagrams, as in a state machine or a flowchart with a loop: there the first rule is one to take out. Of 35 real state machines, six lead round
- **Inconclusive is said of what allograph knows that it left open**: a line that says no direction, a junction with more ways through it than are followed one by one, 100,000 of them, and for `no cycles` a document with more than 500 lines that say no direction, which are not each tried. A rule that such a junction breaks is still broken, and says that there may be more than are listed. What else a document leaves open is said in the notes and does not change how a rule stands: a line that a drawing's reader could attach to nothing, a part of a model that is in another file, a component that may be another under a new name
- The verdicts were tried on diagrams written for their test, and not yet on real files

**What it was tried on.** The same 1,275 public files: Compose files of 18 projects, Structurizr's workspaces, schemas, Graphviz's own graphs, PlantUML, Mermaid and D2 diagrams, descriptions of APIs, UML models and state machines, BPMN processes, Visio drawings and the ArchiMate models Archisurance and ArchiMetal. Each was held against `no cycles`, against rules about lines that it has, and against its own groups as layers. In 172 of them something leads round, and what `no cycles` finds there is what a second calculation finds, written for the test: as many ways round, and each of them a way round. What the files showed is in the tests: names with commas and arrows in them, which a rule could not say; a real Compose file that the comparison, the impact and the rules refused though it was drawn; and state machines, of which nothing but the name was read. It was not yet tried on a team's own rules.

## Reviewing a change

A review of a change asks three things: what changed, what the change reaches, and whether it breaks what the architecture is to keep to. **Save review**, in the window that compares two files, answers the three for the two that are compared and writes them into one HTML file: to attach to a ticket, to send, to print or to keep.

- **Three numbers stand first**: the differences, the places that newly break a rule, and the other components with a way to or from what changed
- **What changed** is the comparison as the window shows it: the components and dependencies that came, went and changed, each with the line it is written on in the file that has it
- **Compatibility**, of two schemas, is [what the change does to data](#what-a-change-to-a-schema-does-to-data): each change with whether what fitted before may no longer fit, and whether more fits now
- **What the change reaches** lists the components that the change touches, each with what happened to it, what leads to it and what it leads to, the nearest first. Above them it says how many of the other components have a way to or from what changed, and how many have none. One that both leads to what changed and is led to from it is counted once, and how many do both is said. A component that was removed is listed with what led to it and what it led to, as it stood before
- **Rules** holds both files against [the rules that you wrote](#rules-for-an-architecture). Each place that breaks a rule in the second file is marked **new with this change** or **still violated**. What a change does is thus told from what was wrong already. A rule that the second file leaves open is **inconclusive**, with what would break it marked **not decided**: the review then does not say that the file keeps to its rules, and the number of places that newly break one is not shown as all being well
- **A place that broke a rule before and does so no longer is not thereby repaired.** The review asks of each such place what became of it in the second file, and gives it one of five outcomes, with the reason beside it:

  | Outcome | What it says |
  | --- | --- |
  | **Resolved** | Its components are still there, the rule still speaks of them, and nothing breaks it: the dependency was taken out, or the rule lets it lead there now |
  | **Still violated** | The same place breaks the rule in the second file |
  | **Removed from scope** | A component of it is not in the second file, or the rule does not speak of it there, as where it left the group that the rule names. The rule has nothing left to be held against, which is no repair |
  | **Inconclusive** | The second file does not say enough to decide it: a line that says no direction joins the two, or the file does not say what the rule asks |
  | **Requires identity remapping** | A component of it has no match in the second file, which may have it under another name: a guess that is not answered, or a component of the same name that one file tells apart by its group and the other does not |

- With `no: web -> db`, taking the dependency out is **resolved** and the rule holds. Taking the database out is **removed from scope**, and the rule has nothing to be held against. The sentence above the rules counts each outcome, and says of what is removed from scope that it is not repaired. A place that is inconclusive or waits for two names to be matched is counted as not settled beside the number of places that newly break a rule, which is then not shown as all being well
- An outcome is asked of the one place, whatever else breaks the rule in the second file. Answering a guess in the window, or choosing [another level](#occurrences-instances-and-logical-components) under **Components**, settles what requires identity remapping: save the review again after
- A way round, under `no cycles`, is new where one of its lines is new, and resolved where one of its lines is gone and all its components are still there. A group of components that lead round has many ways round and one of them is shown: where the change added a line to the group, the way shown leads along it. A file that is only written in another order has nothing new
- Two versions of one file have one name. The review then calls them the version before and the version after, so that every sentence says which of the two it is about
- A component that may be another under a new name is a guess until you answer it in the window. A review that is saved before then says so at its top, and what leads to and from that component is not in it
- The review is at the level of detail that the two are compared at, and says which where that is not each file as it is. It is of [instances](#occurrences-instances-and-logical-components) unless another level is chosen, and says that too
- **The file is one page with its styles in it and nothing else**: no script, no font, no picture and no address. It is light or dark as the reader's system is, and it prints. Nothing is uploaded to make it

### The review as a package

**Save package**, beside **Save review**, writes the same review with the two files drawn in it, before and after, and what changed marked on the drawings. The review itself stays as it is: a page with no drawing in it.

- **On the drawing before**, what was removed has a red box around it. **On the drawing after**, what was added has a green one. On both, what was changed has an amber one, a component that may be another under a new name a violet one, and the two ends of a dependency that was added, removed or changed a dashed blue one. A thing that is marked for two reasons shows the weightier. Under the heading stands what each mark means
- Each file is drawn by its own engine, as allograph draws it in the editor, in the light or the dark that allograph was in when the package was saved
- **A thing is found on its drawing by its words**: the part of the drawing that shows just the name of the component, or the part around a text that is its name, as a class is with its members under it. A table that has the name of its schema before its own, as `sales.orders` has, is found under its own name, in the box of the schema, and an operation of an API, as `POST /orders`, at the box of its path. What changed and is not found so is listed under the drawing, by name, and has no mark
- **Of a file with several pages or diagrams one is drawn: the one that names the most of what is marked**, and the first where none names more. Of a drawing that is the first page with something on it, so that an empty first page is never the drawing. The page says so under the drawing
- A drawing is in the package without the remarks that an engine writes into it, which are not shown: in a PlantUML drawing they hold the text that it was drawn from
- **The package is one page too, and runs and loads nothing.** A drawing is in it as the engine made it, and what a drawing would take from an address, as a picture that a D2 diagram names by its address, is taken out of it and counted under the drawing

What else a package carries is under **For the package**, in Compare, between the two files and what they differ in. It is closed until it is wanted, and its heading says in a line what the package will have. The plain review has none of it.

**Comments and questions.** Notes on the change are written as text, one to a line, as rules are:

| A line | What it is |
| --- | --- |
| `comment Order API: why it changed` | A comment on a component, by its name |
| `question Order API -> Queue: is this meant?` | A question on a dependency, by its two ends |
| `question: who decided this?` | A question on the change as a whole |
| `answer: for the reports only` | What was answered to the note above it |

- **Note**, on a row of the comparison, starts a comment on what the row is about. A name with a colon or an arrow in it goes in double quotes, and a line that starts with `#` is a remark
- Comments are numbered C1, C2 and so on, and questions Q1, Q2, in the order in which they stand. In the window a row shows the numbers of the notes that are on it, and under the notes stands what is wrong with them: a line that is no note, and a name that neither file has
- **In the package** the notes stand under the two drawings, each with what it is on. A note on a component has its number on the drawings, at that component, also where the component did not change. A note on a dependency has its number at the row of that dependency, under "What changed". Both lead to the note
- A row that a note is at is listed in any case, also past the 200 rows that a table of the review has
- The notes are kept in the browser for the two files that they are of, by the names of the two: for the thirty pairs that were written on last

**A reviewer's answers.** Under the notes the package has a text to answer in: a first line that says which notes it is for, and a line for each number. The reviewer writes after the numbers and sends the text back, in a mail or as a file.

- **Read answers…** takes them from a text file, and so does pasting the text into the notes as it came. Each answer is put under its note as a line that says `answer:`, and the next package has it there
- An answer goes on to the next number or the next empty line, so a greeting under it is not taken, and the marks with which a mail quotes are ignored
- **Answers are taken only for the notes that they were written for.** The first line of the text is a mark of the comments and questions as they stood. Where those have changed since, or the text is for another change, nothing is taken and allograph says why: by its number alone, an answer could come to stand under another question. A text that has lost that line is taken by the numbers, and allograph says that it was

**What the review rests on.** A package says how complete its evidence is, in a table: for each of the two files what it was read as and what of it is left out or not written as a line, whether a name is left to confirm, at which level the two were compared, whether each rule could be decided, how many lines say no direction, whether a table was cut short, what of the change is marked on each drawing, whether the two files are in the package, how many questions are answered, and how many names were left out. Each row is complete, limited, missing or so by choice, and a sentence over the table says how many of them limit what the review can say.

**Names to leave out.** Each name in the field, one to a line, is replaced by its number between bars, as ▮▮1▮▮, wherever it stands in the package: in what the review says, on the drawings, in the notes and the answers, in the two files where they are in it, and in the name of the file. The same number is the same name, so that a reader can still tell two things apart, and a digit that follows the name is no part of the number: `Server2` becomes ▮▮1▮▮2.

- **A name is told by its letters and digits**, whatever stands between them and in capitals or not: `Order API` is also `OrderAPI`, `order_api`, `order-api` and `order/api`
- On a drawing a name is taken out of every text; of a text that stands in parts, a word to a line; of texts that follow one another in one part of the drawing, as Graphviz, PlantUML and draw.io write a name of several lines and the fields of a record; and of what a drawing holds and does not show, as the names that an engine gives its parts
- **The package is checked before it is saved**, and is not saved where a name is still in it. It says how many names were left out and in how many places
- A name has three letters or digits or more, and a measure of a drawing is not changed: a name that is a number may still stand among the coordinates

Tried on 239 public files of the thirteen kinds that a package draws, two to a package: 819 names of their components were left out, in 15,420 places, and a second search of each package (its text as it is written, as a browser reads it, the texts of a drawing read together, and the pictures inside a drawing) found none of them left. What it found on the way is what the list above says of lines, records and the number of a name.

**The two files.** With **With the two files as text**, the package has the text of both, as they were compared, each line with its number. A line that the review names then leads to that line. A file that is no text, as a Visio drawing, or has more than 400,000 letters is not in it, and the package says so.

What the package doesn't do yet:

- A line is not marked itself: its two ends are, and a note on a dependency is at its row and not on the drawing
- A file that allograph does not draw has no drawing, and the page says so: a Visio drawing, a GraphML or a GEXF file
- Two things of one name on one drawing are both marked where one of them changed
- A note is on a component, on a dependency or on the whole change: not on a rule, and not on a place of a drawing
- A reviewer answers in a text, not in the package itself, which runs nothing. Who answered is not recorded
- A name is left out as text. What a picture inside a drawing shows is not read, and neither is what a drawing holds in a code of its own
- The names to leave out and the choice of the two files are kept for every package, not for one pair of files

What it doesn't do:

- It is of two files: a folder of files, or the history of a file, is not reviewed at once
- It is saved as HTML only. As Markdown, the comparison alone is copied, as before
- What became of a place that broke a rule is asked of the components that the place is of. A way round that is gone is resolved though its components still lead round by another way, which is then listed as still violated. A rule that names a component which was renamed speaks of nothing in the second file: the place is removed from scope, and the rule is to be written anew
- No real change that it was tried on left a place inconclusive: that outcome was tried on the diagrams written for its test alone

**What it was tried on.** Files written for its tests, and the changes that 33 public projects made to their own files: 43 files, each as it stood at up to nine of the project's releases. That is 275 different versions, 26 MB in all, and 281 steps from one release to the next.

- The Compose files of 18 projects, among them the OpenTelemetry demo, Appwrite, mailcow, Mastodon, Immich, Supabase and Airflow. The API descriptions of 13, in OpenAPI 3 and in Swagger 2: among them Docker's engine, Netlify, Harbor, Argo CD, Ory's Hydra and Kratos, Qdrant, Immich and Backstage's catalog. Seven examples of AsyncAPI, from 2.2 to 3.1, three samples of C4-PlantUML, the example workspace of a Structurizr tool, and the DBML that a generator writes of a Prisma schema
- 272 of the 275 were read: 21,272 components and 24,974 dependencies, up to 779 components in one description of 1 MB. A review was made of 278 steps. 161 of them change what the file holds, by 7,106 differences in all, and 117 do not: there the review says that the two hold the same
- Every review was held against a second calculation, made from the two files without allograph's own: what came and went, what the change touches, how many others it reaches and what leads to each, and 1,769 rules made of the two files, each with what it had to come to. They speak of a line that is new, of one that was there before, of one that is gone, of a way through others, of who alone may lead to a component, and of ways round. None of the 278 reviews disagreed, and none did when all were made again at each of the two coarser levels of detail. The largest is a page of 160 KB, of 654 differences, and it took a sixth of a second to make
- Each of the 2,122 components that came or went is listed with its line, and its name stands on that line or just under it
- **What became of a place that broke a rule** was tried on the same changes, fetched again: 232 steps between two versions that differ, of which 229 were read. For each, rules were made that the earlier version breaks: no way round, and up to twenty of its lines, each forbidden by the names of its two ends. That is 2,933 rules, broken in 2,741 places. In the later version 2,570 of those are still violated, 57 are resolved, 44 are removed from scope and 70 require identity remapping. Before, the 171 that are not still violated were all said to be so no longer: a third of them are resolved. What became of each forbidden line was counted a second way, from the two files, and agreed for all 2,695 rules that are of one line. Nine are of several, as where two schemas have one name

What these changes showed, each now in the tests:

- **28 of the 80 API descriptions were refused**: those of the four projects whose JSON says what it is far down. Three write their keys in the order of the alphabet and one writes the paths first, so `"openapi"` or `"swagger"` stands after the schemas or the paths, in Weaviate's a few lines before the end. Opened by itself such a file was read, as the whole text is looked through then. The comparison and the folder's list looked at its start only, and now look through all of it too
- **Every one of the 43 files has one name in all its versions**, so a sentence of the review that named a file did not say which of the two it meant. The review now says "the version before" and "the version after" then, and the notes of the comparison say "Before" and "After"
- **In 44 steps a component both leads to what changed and is led to from it.** It was counted with each, so the numbers of the summary added up to more components than there are. It is counted once now, and how many do both is said
- **A way round was told by the components on the one way that is shown.** Writing the check showed what that does: the same group, shown by another way because the file is written in another order, came out as new and as no longer so, and a way that a change added to a group could be passed over. A way round is now new where one of its lines is, and the way shown leads along that line. Qdrant's schemas have three steps with a way round that is new
- **A way round that is still there was not always a place.** Of a group that leads round each file shows one way. In two of Qdrant's steps the later version shows the new way, through `NestedCondition`, while `Filter → Condition → Filter` is there as it was: the review counted one place, a new one, and said nothing of the other. A group that led round before and does so still has a place that is still violated now, whichever of the two files shows the way: beside a new way, the way that was there, and beside a way that is gone, the way that the later version shows. The same lines written in another order are one place, as they were
- **A name that changes only in its capitals was another name to a rule.** Docker's engine renamed `IdResponse` to `IDResponse`. A rule that names the one found nothing in the later version, and the place was said to break it no longer. A rule takes a name letter for letter without regard to its capitals now: the rule is broken there still, by a place that is new, and the earlier place requires identity remapping until it is said whether the two are one
- **C4-PlantUML's first samples include the library from the address of its earlier home**, which was not taken for the copy inside allograph. It is now. The three samples of the library's first release are still refused, and for what is in them: they are written for the library as it was then, `LAYOUT_WITH_LEGEND` with no brackets, which the library inside allograph does not read

What it was not tried on, and what was seen and left:

- A UML model, an ArchiMate model, a BPMN diagram, a draw.io diagram or a Visio drawing in two versions: no public file of those kinds was found in several released versions. Structurizr and DBML are one file each, and the model of the Structurizr example is the same in all eight versions but for one tag of one system
- Rules that a team wrote: the rules were made of each pair of files
- 34 of the steps have components that may be others under a new name, 243 in all. Those that were looked at are sensible, as a path whose parameter was renamed. Nobody answers them in such a run, so what leads to and from those components is not in these reviews
- In five steps the guesses are not the same when the two files are compared the other way round, as they are picked one after another by how alike the names are. Nothing was changed for that
- A team's own files

## The history of an architecture

A comparison is of two files. An architecture that has been drawn for years has more than two: the copies of a drawing that were kept, the exports of a model, a file as it stood at each release. **File > History** takes several of them as the versions of one architecture, in order, and says of every component and every dependency where it came in, where it changed and where it went.

- **The versions are files that you name.** **Add files** takes several at once from your computer, and **From the folder** offers the files of the [folder](#a-folder-of-files) that is open, with a search and **Add all** for what the search leaves: `overview` finds the overview of every year. **History** in the folder's list opens it that way
- **Or they are what git has of a file.** Where the folder that is open is a git repository, **From git** offers its files, and a click on one takes [its versions from the repository](#versions-from-git): what it held at each commit that changed it
- **Or they are the whole folder, at points in time.** **The whole folder**, beside the files that From git offers, takes [the folder as it stood](#a-folder-over-time) at its releases, or at commits from all over its history: all that its files held, as one architecture
- **They are set oldest first**: by their names, with the numbers in them in order, so that `v2` comes before `v10` and `2019/overview.mmd` before `2020/overview.mmd`. A `v` before a number is left aside, so that `v1.0.0` comes before `1.3.1`. **Date** orders them by when each file was last changed instead, and the arrows of a version move it, which makes the order yours
- Each version says what it is, of when, and what it did to the one before: how many components and dependencies came in, came back, went and changed. **Compare** opens [the comparison](#comparing-two-files) of a version with the one before it
- **The versions may be of different kinds**: a Visio drawing of 2019, a draw.io diagram of 2021 and a Mermaid file of today are three versions of one architecture, read as a comparison reads them
- **Components** has a row for each component and a column for each version: ● where it is there, ◆ where it changed, + where it came in, ↺ where it came back, − where it went. **◇ is a new version of its image, and nothing else**: of a service of a Compose file or a workload of a manifest, the same image with another tag or digest. That is told apart from a change, is counted apart in what a version did, and is not what **Came, went or changed** shows. A cell says what changed, the head of a column which file it is, and the last two columns the first and the last version that has the component
- **Dependencies** has the same for each dependency. It is the one between the same two components, whichever way it leads: where its way changes, it changed
- **Rules** holds every version against the [rules](#rules-for-an-architecture) that are in use: where each holds, where it is broken and in how many places, and where it cannot be decided. That shows in which version a violation came in, and in which it went
- **Show** narrows a table to what came, went or changed, or to what every version has. A head sorts it, by name or by the first or last version, and the search leaves the rows with its words
- **A component under another name is asked about.** Where one goes in the same version in which another comes in that is like it, by its name or by what it leads to, allograph asks whether the two are one. Said to be one, the component goes on under its new name, with the old one beside it, and its dependencies go on with it. Said to be two, that pair is not asked of again, and another that is like it may be. allograph does not decide that by itself
  - **Leave them all as two** asks nothing more, and **Ask** brings the questions back: a long history asks much, and nothing has to be answered for it to stand
  - A component that was said to go on under another name is the one that it was when it takes up its first name again, with nothing asked. Where the other name stood in earlier versions and went, it was this component then too
  - Two that an earlier version has side by side are two, and are not asked of
- **A schema with no title is called after its file**, and where the versions are told apart by the names of their files, it would be another thing in each. In a history it is called after the file of the last version, in all of them, and the comparison of a version with the one before reads it the same way
- A component that goes and comes back under its name is the one that it was
- A component is told [at the level that is chosen](#occurrences-instances-and-logical-components), as everywhere
- **Save CSV** saves the table that is shown, with what each version says of each row, and **Copy as Markdown** copies it with the list of the versions
- A file that cannot be read stays in the list, with why, and is no version. The versions stay while allograph is open, also when the window is closed

What the history doesn't do yet:

- Versions from git are those of the branch that is checked out, under the name that the file has now: see [what that does not read](#versions-from-git)
- A whole folder is taken from git only, at points that allograph chooses: see [what that does not do](#a-folder-over-time)
- A history is of up to 40 versions
- Two versions are held against each other as a comparison holds two files, so what [a comparison does not do](#comparing-two-files) holds here too. What a file says of a component, as its columns, is compared between two versions of one notation only
- A dependency whose way turns is one that changed, and not one that went and another that came
- The versions and what was said of two names are not kept when allograph is closed
- It is saved as a table. There is no report of it as a page yet, and no drawing with what came and went marked on it
- Names put versions in order only where one way of naming them is kept: `self-hosted/v0.7.2` beside `0.21.04` is set by hand, or by date
- A new version is told of an image only. Another version of a chart, a module or a base path is a change like any other

### Versions from git

A folder that is a git repository has the versions of its files in it. **From git**, in the History window, reads them out of the folder `.git` at its top: in the page, with no git program, and with nothing sent anywhere.

- A click on a file of the folder takes its versions: **what it held at each commit that changed it**, oldest first, on the branch that is checked out. A commit that changed another file is no version of this one, and neither is one that changed only how the file may be used, as whether it may be run
- **The line that is followed is that of the branch itself**: from the newest commit back along the first parent of each. Where a side branch was merged, the merge is the commit that changed the file, with all that the side branch did to it
- Each version is called by its file and the start of its commit's name, as `docs/overview.mmd @ d452df2`, says the day of the commit, and shows what the commit says of itself where the pointer rests on it: its first paragraph as one line, as git gives it. They stand in the order in which they were committed, which **As set** keeps
- **The file as it is now is the last version** where it is not what is committed, line ends aside: what you have changed and not committed yet is held against all that came before
- A history takes 40 versions. Of a file with more, 39 are taken, spread evenly over all of them with the first and the last, and it says how many there are
- It reads what git writes: objects that stand by themselves and objects in packs, among them those that are kept as a change of another, named by SHA-1 or by SHA-256
- It needs a way into the folder, which Edge and Chrome give. It opens nothing but the folder that you opened

What it does not read:

- Another branch than the one that is checked out, and a tag
- **A file under another name that it had before.** The history of a file starts where its path does: a file that was moved begins anew
- A repository whose objects are in part elsewhere: of a shallow or a partial clone it reads what is there, and says that the history ends where that does. A worktree and a submodule, whose `.git` is a note of where the repository is, are not read
- A file that Git LFS keeps: the repository has a note of where it is, not the file
- A repository that keeps its branches as a reftable, and the index of a pack that is over 256 MB
- It looks at up to 20,000 commits back, and says where it stopped there. A commit takes about two thousandths of a second, so a line of ten thousand commits takes some twenty seconds, with a count that runs meanwhile. The next file of the same repository comes at once
- Nothing is checked against its name: a repository is read, and not verified

**What it was tried on.** Four repositories that real git made, with every object read and its name worked out anew from what was read, which is how git itself tells that an object is whole: 2,605 objects, all with the name that they are kept under. Three were made for it, with 69 to 172 commits on their line, side branches that are merged, a file that is removed and brought back, and 285 objects that are changes of others, by where the other stands and by its name. One of them names its objects by SHA-256. The fourth is allograph's own repository, 69 MB, most of it objects that stand by themselves. Of one file in each, the versions were held against what git says of the same file: 146 versions, each with the commit, the content, the time and the words that git gives.

**What real repositories showed.** Fifteen public repositories were cloned from GitHub for it, 222 MB with their histories, among them those of the OpenTelemetry demo, mailcow, Google's Online Boutique, Netlify's API description and the AsyncAPI specification: 183,918 objects in the packs that GitHub hands over, and 14,673 commits on the lines of their branches.

- **8,656 versions of 63 files** were held against what git says of the same files: the file that tells the architecture, the README, and the three files that changed most often. Each has the commit, the content and the time that git gives, and none is missing. The file with the most is mailcow's `docker-compose.yml`, with 690
- **24,783 objects were read and given their names anew**: every object of the small packs, and some 1,500 from all over each large one. All have the name that they are kept under. 14,927 of them are changes of others
- **Two commits that git lists are no versions here**: they changed only whether a file may be run. That is by intent, and is said above
- **What a commit says of itself was its first line, where git gives its first paragraph as one line**: 170 of the 8,656 differed. It is the paragraph now
- **A commit takes two thousandths of a second**: the 3,215 commits on mailcow's line take six and a half seconds, and the 2,712 of the OpenTelemetry demo under six. A repository is opened in a quarter of a second at most
- In the window, mailcow's file is 39 versions from 2016 to 2026, taken evenly from its 690: 26 services over the ten years, 8 of them in every version

What this did not try: a repository of a real project that names its objects by SHA-256, of which the trial has only the one that was made for it and allograph's own. A repository on a disk through the browser's own way into a folder: these reached the page over a local server. And one that a team works in, with several packs and objects by themselves beside them

### A folder over time

A file has a history, and so has the architecture that the files of a folder tell together. **The whole folder**, in the panel that **From git** opens, takes the folder itself as the versions: all that its files held at a point in time, read as the [inventory](#an-inventory-of-what-the-files-hold) reads the folder as it is now.

- **The points are the commits that the tags of the repository mark**, in the order of the time of those commits, where it has two or more: its releases. They are the tags of every branch, as a release is often tagged on a commit that was merged in, or on a branch of its own. Up to twelve points are taken: of more tags, those that are spread evenly over all of them, with the first and the last. **The newest commit of the branch that is checked out is the last point**, whether a tag marks it or not
- **Releases go first.** Where two or more tags are of releases, the tags of versions before a release are left aside: a release candidate, an alpha, a beta, a build of what comes next, as `1.0.0-rc1`, `v0.3.0-alpha` and `v3.0.0-next-major-spec.6` are. It says how many. A word before the number says nothing of it: `stable-3508` and `helm-2.4.0` are releases
- A repository with fewer than two tags is taken at commits from all over the line of its branch, with the first and the newest
- **No point is spent on the years before the folder had a file of an architecture.** Where two or more of the first points hold none, the last of them stays, as where it begins, and the points are set anew from there on
- **The folder as it is now is the last version**, with what is not committed yet. Where nothing is, it says "As the version before". A file that is what the newest commit has, line ends aside, is not read again
- **At each point, every file that may hold an architecture is read out of the repository**, by its ending: diagrams as text, models, API descriptions, Compose files and manifests, schemas, drawings, the diagrams in a Markdown file, and the pictures that draw.io names as its own, `.drawio.svg` and `.drawio.png`. A file that turns out to hold none, as a `package.json` does, counts for nothing. Other pictures are not read
- **A component is one over all the files of a point**, by its name: with every kind and every fact that a file gives it, and every dependency that a file draws from it or to it. That is how the inventory counts, and it is so whatever is chosen under **Components**. A service that the Compose file and a drawing both have is one row, which changed where either file changed what it says of it
- **Names are counted as the inventory counts them**: two that differ only by where their words part are one, as `adservice` and `ad service` are, and so are two that were [said to be one](#one-component-under-two-names) in the folder. They are one over all the points, so that a component is the same row from one point to the next
- A version is called by the folder and its tag, as `shop @ v1.1.0`, or by the start of its commit's name where no tag marks it. It says how many files held something at that point, the day of the commit, and what the commit says of itself where the pointer rests on it
- **What the folder's own list leaves out is left out at every point**: [what counts](#a-folder-of-files) of the folder now is what counts of it then
- The marks, the rules, the questions about two names and the tables to save are those of any history. A dependency that one file draws one way and another the other way leads both ways, and a rule against ways round says so
- A file that is the same at two points is read once. A point that takes long says how far it is, file by file, and when the folder is taken, the panel closes, and the table has its room

What it does not do:

- **The points are chosen for you.** A point of your own, as a date, a commit or one branch alone, is not offered
- **The tags are those of the whole repository.** A release of an older line that was made after a newer one stands after it, as the order is that of time. And where a branch of an older line is checked out, the later releases are points all the same
- A tag is told as of a version before a release by its name alone
- A folder is read up to 300 files at each point, as its inventory is, of up to 1,200 that are looked at for what they are. It says where more were there
- Two points are not opened side by side in Compare, as two versions of a file are: neither is one file
- Where a line is written is not kept, as a component is written in many files
- A thing with no name that a file keeps as a junction is of that file alone, and is left out
- A file that Git LFS keeps is a note in the repository, and holds nothing
- What [versions from git](#versions-from-git) do not read is not read here either: a shallow clone ends where its history does

**What it was tried on first.** One repository that real git made for it: a shop that a drawing, a Compose file, an API description and a diagram in its README tell together. Each of its points was also taken out by git itself and opened as a folder, and the inventory of that folder was held against the version in the history. The tests carry it, and a second one whose first eight releases hold no file of an architecture.

**What real repositories showed.** Fifteen public repositories were cloned from GitHub for it, 321 MB with their histories: among them the Item Relationship Service, PURIS and BPDM of Tractus-X, FINOS TraderX, the OpenTelemetry demo, Google's Online Boutique, mailcow, Jitsi's and Zulip's Docker setups, C4-PlantUML, the AsyncAPI specification and the runtime specification of the Open Container Initiative. Their branches have 16,005 commits on their lines, and 1,048 commits that a tag marks. The history of each folder was taken as the window takes it, by its buttons: 178 points and the fifteen folders as they are now, with 3,624 components and 5,448 dependencies over the fifteen histories.

- **Every tagged commit** is the commit, of the time and under a name that git gives it, and every commit of the fifteen lines is as git lists it
- **The files at each of the 178 points** were held against git's own list of the tree, with the rule of which files count written anew: 16,898 files, none missing and none too many, up to 512 at a point
- **45 points were taken out by git itself**, three of each repository, 4,265 files, and opened as folders. The inventory of each was held against the version in the history: the same components and the same dependencies at all 45, with 4,982 of the one and 6,148 of the other in all
- **The folder as it is now**, which here is the newest commit as it is checked out, is "As the version before" in all fifteen
- **Fourteen take sixteen seconds at most**: under a second and a half for six of them, sixteen for the Item Relationship Service with its 85 PlantUML files and 377 files to look at. C4-PlantUML takes four minutes: every one of its 107 files draws with the C4 library, and they are read 807 times over its twelve points. That was measured with the page not in front, which a browser slows

What they changed:

- **The tags on the line of the branch were too few.** The first rule took a tag only where it marks a commit of the branch's own line. The runtime specification has 21 releases, all behind its branch, and one of them on its line: they are merged in. C4-PlantUML and Online Boutique tag their releases on branches of their own, so that 6 of 17 and 8 of 46 are behind the branch at all. The points are the tags of the whole repository now, by time
- **Release candidates crowded out the releases.** 180 of the 1,048 tagged commits are of versions before a release: 45 of 58 in the AsyncAPI specification, 99 of 161 in BPDM. Of the eleven tags that were taken of the first, ten were such, and of the second eight. Releases go first now
- **A project with no tags spent seven of its twelve points on the years before it drew anything.** The points are set anew from the last that holds nothing
- **`adservice` and `ad service` were two components here and one in the inventory**: twelve such in one release of the OpenTelemetry demo. Names are counted as the inventory counts them now, also those that were said to be one
- **Twelve draw.io pictures of BPDM were not read**, as pictures are not: those that draw.io names as its own are now
- **The folder's own list stood still on one of the repositories, for good**, and so nothing could be asked of that folder at all. That was no fault of the history: see [what real repositories showed of the list](#what-real-repositories-showed-of-the-list)
- **The README of C4-PlantUML, with 21 diagrams, was in the history and not in the inventory**, which is how it was found that the folder's list took it for no Markdown: the same place says why

What this did not try: a repository on a disk through the browser's own way into a folder, as these reached the page over a local server. A folder with work that is not committed, which only the tests have. A repository of a real project that names its objects by SHA-256. And how long it takes with the page in front
### What real versions showed

The history was tried on 44 files of 35 public projects, each as it stood at up to twelve of its project's releases: 459 versions, 20 MB, of nine kinds. Seventeen are Compose files, among them those of the OpenTelemetry demo, Mastodon, Appwrite, Immich, mailcow and Supabase. Nine are API descriptions, from Moby, Argo CD, Harbor, Airflow and others. The rest are the examples of AsyncAPI and of C4-PlantUML, the manifests of Google's Online Boutique, a Structurizr workspace, a DBML schema, and five JSON and XML schemas. 454 of the versions were read, in 410 steps from one to the next. Five were not: four C4 samples in a syntax that PlantUML no longer takes, and one version of a schema that allograph does not tell for one.

Each history was made as the window makes it and held against a reading of the trial's own, which takes where every component and dependency is from the versions themselves:

- **Every mark of 2,603 components and 3,574 dependencies** agrees, at each of the three levels of identity, and so does what each of the 410 steps is said to have done, against the comparison of the same two versions
- **Every cell of the saved tables**, 97,099 of them, read back from the CSV, and every cell that the window shows
- **Up to three rules made of each history**, held against every version: 1,280 answers, each as a way round or a line of that version says it must be
- **Every question answered**, in the 16 histories that ask any: once all as one and once all as two. No component is two things in one version, and none is lost
- A history of eleven versions of an API description of 370 KB each is there in a second. PlantUML takes longest: two to eight seconds for eleven small files

What the versions changed:

- **Most of what changes from one release to the next is the version of an image.** In the 18 histories of Compose files and manifests, 460 of the 799 cells that said "changed" said only that: every service of mailcow, at nearly every release. It has its own mark now, and what changed otherwise can be told at a glance: of mailcow's 125 such cells, 16 are changes
- **Names did not put releases in order where a project writes `v1.0.0` and `1.3.1`**, as 11 of the 37 projects that were asked for their tags do. Of 34 with numbered releases, 4,129 tags in all, seven were out of order by their names. With the `v` left aside, none is. One of the 44 histories still is not, as its project names releases in two ways
- **A schema with no title was another thing in every version**, as each was called after its file: in two of the five schema histories the schema itself went and came at every step, and with it 66 of the first 214 questions
- **148 pairs of names are asked of, in 36 of the 410 steps.** Many are what they look like: the OpenTelemetry demo renamed 17 services, as `adservice` to `ad`, Penpot went from `penpot-redis` to `penpot-valkey`, and Kratos has 49 such pairs, as `AdminUpdateIdentityBody` and `updateIdentityBody`. Others are not, which is why it is asked. Said to be two, one pair brought the next: the 49 questions of Kratos became 177 in six rounds, with 15 still open. All of them can be left now
- **A name that came back was a second row.** Supabase's gateway is `kong`, then `api-gw`, then `kong` again: said to be one at the first step, it was one row for the first two versions and another from the third. It is one component now, through all three
- 168 of the 410 steps change nothing that allograph reads: a history says "As the version before" of them

What this did not try: versions of drawings, as Visio, draw.io, ArchiMate and BPMN files have them, of which no public project keeps several released versions. Versions by date, as the files were fetched and have no dates of their own. And a team's own copies, named as people name them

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
- **The flowchart** is the reading of the [comparison](#comparing-two-files); the table there says what is read of each kind. A group is a subgraph, also one inside another: the clusters of a graph, the lanes of a process, the containers of a system with their components. Two groups of one title stay two, each with its own things: a `Data` in Europe and a `Data` in America. A thing keeps its shape where its file says what it is (a database, a queue, a decision, an event, a person), and of a model its kind as well, under its name: `«container»`, `«business actor»`. A line keeps its words, its direction and whether it is dashed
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
- What the engine in the page does not draw can't be converted either, as it is read from that engine: a PlantUML diagram that includes another file. How a diagram looks is nothing to what it holds, so two things that the engine refuses are left out of what is read, and the diagram is converted without them: the numbers of its messages (`autonumber`, which the engine does not take in every form), and what it includes from an address, as a theme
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

## Converting a folder

A conversion is of the document in the editor. At the start of an engagement there are hundreds of documents: years of drawings and models, of which text is wanted that can be kept under version control. **Convert**, in a folder's list and as **File > Folder > Convert to Mermaid**, converts every file of the folder that allograph reads for what it holds, as [Convert to Mermaid](#converting-to-mermaid) converts one.

- **A row to each diagram**: what it became, a flowchart, or a sequence, an entity relationship, a class or a state diagram where the file is one; what it is written as; how many components and dependencies it has; and how much of the file is kept, changed and lost
- **What it kept is counted by reading it back**, as [after any conversion](#what-a-conversion-kept): the Mermaid that was written is read as any file is, and held against what the source holds. Nothing of it is taken on trust
- **Each diagram of a Markdown file is a file of its own**, written under the name of the file and its number, as `README.2.mmd`, and the one diagram of a file under the name alone, as `README.mmd`
- **A model and a description are written diagram by diagram as well.** All of such a file together is a flowchart, which has no place for the members of a class or the order of a sequence. So each diagram of it that Mermaid has a kind for is a row and a file of its own, beside the flowchart of the whole: the classes, a state machine, a sequence or an activity of a UML model, and the schemas or the messages of an OpenAPI or AsyncAPI description. It is written under the name of the file and of the diagram, as `orders.Schemas.mmd`
- **A Mermaid file is taken as it is** and keeps its name, so that what is written is all of the folder
- **A file keeps its path, and gets `.mmd` for its ending**: `docs/overview.vsdx` is written as `docs/overview.mmd`. Where two files would have one name, as a drawing beside the Mermaid file of its name, the later keeps its own ending before the new one: `docs/overview.puml.mmd`
- **Into a folder** writes each diagram under its path in a folder that you choose, in Edge and Chrome. **Nothing is written into the folder that is converted**, or into a folder in it. A file that is there already is left as it is, and it says how many: **Replace those** writes over them
- **As a ZIP file** saves all of them in one file, in every browser
- Both hold what was converted as well, as `allograph.conversion.md` and `allograph.conversion.csv`: the table, and what it comes to
- The table is searched and sorted, saved as CSV and copied as Markdown
- A file that could not be converted is a row all the same, with why: one with nothing to convert, as a Gantt chart has nothing, or one that could not be read
- [What counts](#a-folder-of-files) of the folder is what is converted

What it doesn't do:

- **Mermaid is all that it writes.** A whole folder is not converted to draw.io or to PlantUML
- **A file with several pages or views becomes one diagram** of all that it holds: the pages of a draw.io file, the views of an ArchiMate model or of a Structurizr workspace. Of a UML model and an API description, a diagram that Mermaid has no kind for is in the flowchart of the whole only, and no more than 40 diagrams of one file are written by themselves: it says how many more there are
- A draw.io page that draw.io made from Mermaid is converted by what it holds here, and not from the Mermaid that it keeps, as it is in the editor
- Where things stood and how they were drawn is not kept, as in any conversion to Mermaid
- A folder is converted up to 300 files at a time, and it says how many more there are
- What each file lost is counted, and not listed: every thing that is changed or lost stands in the report of one file, in the editor, after that file is converted
- What is counted of a drawing whose shapes have no words is nothing: it is converted, and its row says that there was no component to count

### What real folders showed

It was tried on 1,222 public files in 24 folders: the 13 projects that tell one system in several kinds of file (366 files of Tractus-X, TraderX, Mojaloop, gematik, OpenTelemetry's demo and others), and eleven repositories of drawings and models of one kind each, among them draw.io's own examples, the BPMN reference diagrams, Archi's models, D2's documentation, the examples of the DBML project and Structurizr's tests.

- **1,301 rows came of them: 1,147 diagrams converted**, as 640 flowcharts, 196 sequence, 170 entity relationship, 98 class and 43 state diagrams, 41 that were Mermaid already, and 113 files that were not converted, each with why: a DBML file with no table, a workspace with no model, a D2 file that imports another
- **Mermaid's own parser takes all 1,147.** Each of the 987 that come of a text file is, letter for letter, what that document by itself is converted to
- **Every ZIP file was read back**, by the list at its end and with a sum worked out a second way: 1,236 files in 24 ZIP files, none wrong. A ZIP file that the page made of a folder of the tests, with a name that is not ASCII in it, was opened by Windows' own unzip and by Info-ZIP's. Written into a folder, the same 1,236 files read back as they were written, a second writing left them, and **Replace those** wrote over them
- **A folder is converted in seconds**: 46 seconds for all 24, of which 12 for the 300 files of D2's documentation, and 8 for one project whose API description is written as twelve class diagrams. The 13 projects as one folder of 366 files are converted to the first 300, and it says that 40 more are left
- **How much is kept depends on the kind.** A drawing and a model keep nearly all that is counted of them: 3,652 things of seven ArchiMate models with none lost, 3,565 of 76 draw.io files with 25 lost and two changed, 970 of 22 BPMN files with two lost, 6,308 of 157 DBML schemas with 95 lost. The 249 PlantUML diagrams, most of them sequences, keep 4,896 things and lose 825: of a sequence, the frames and the notes are not kept

Three things were wrong, each now fixed and tested:

- **A README with one Mermaid diagram was written under its own name**, as Mermaid in a file called `README.md`: in five of the 13 projects. It is `README.mmd` now
- **The flowchart of an API description lost two thirds of what the description holds**: 10,770 of 16,390 things in 24 descriptions, as a flowchart has no place for the members of a schema. The schemas are now written by themselves as well, as 42 class diagrams that keep 9,259 things and lose none, and so are the 77 class and state diagrams of 40 UML models
- **Two groups of one title were written as one**, which then held the things of both: a database of Europe stood in America. 18 of the 531 text files that become a flowchart have such groups, 14 of them draw.io files, as the columns of a board. This was so in **Convert to Mermaid** and in the [interchange file](#an-interchange-file) as well. Each group is now its own, in all 18 by a reading of the flowchart line by line

It was not yet tried on a team's own folder, and the pictures that Mermaid draws of what was written were not looked at one by one: the parser took them.

## What a conversion kept

A conversion writes what one notation holds in another, and the other has no place for all of it. **File > What was kept…**, on a document that was converted, says how much of its source is in it. It is there after every conversion: to Mermaid, to draw.io and to PlantUML.

| Feature | Kept | Changed | Lost |
| --- | --- | --- | --- |
| Components | 3 | 0 | 0 |
| Messages | 6 | 0 | 0 |
| Frames of a sequence, by their branches | 0 | 0 | 3 |
| Notes | 0 | 0 | 1 |

That is a PlantUML sequence of six messages, with an `alt` of two branches, a `loop` and a note, as the Mermaid sequence diagram that allograph makes of it.

- **Nothing is taken on trust from the converter.** The converted document is read back as any file is, and what it holds is held against what the source holds. So the report is of the document as it is now: take a message out of it, or change its words, and the report says so, and that the document was changed since it was converted
- **Each thing that is changed or lost is listed**, with what became of it (`“place order” became “order”`, `→ became —`) and the line of the source that writes it. The line is a button: it goes back to the source and selects the place there. Where the converted document has changes that are not saved, allograph asks first
- **Copy as Markdown** copies the table and every list, for a pull request or a decision record

What is counted:

| Feature | What it counts | When it is changed |
| --- | --- | --- |
| Components | The things of the source, each occurrence by itself | Its name is written another way. In a drawing, its words are a part of what another thing says: a caption beside a picture, where the result has one box with all the words |
| Dependencies, by their lines | Every line between two components. Of a sequence these are its messages, an answer too | Its direction, its words, whether it is dashed, or how many there are at each end |
| Groups | Groups, with what is in them | A component is no longer in it |
| Columns, attributes and operations | What a table or a class has | Its type, its key or its sign |
| Properties of a component | What else the file says of it, as the image, the ports and the networks of a Compose service | Never: a property is there as it was, or it is lost |
| Where a thing stands | The place of each thing, in a file that says one: draw.io, Visio, Excalidraw | The other file has it at a place of its own |
| Colours of a thing | The colours that the source writes as a code, as `#dae8fc` | Some of them are there and some are not |
| Frames of a sequence, by their branches | `alt`, `else`, `opt`, `loop`, `par` and the like, between PlantUML and Mermaid | Never |
| Notes | The notes of a diagram, between PlantUML and Mermaid | Never |

- An entity relationship diagram draws no heads on its lines. A reference is taken to lead the way it did where the crow's feet say the same: from the many rows that hold it to the one row that it names, and both ways between many and many
- A member is the same where all of its words are: one notation has `Name string` as the name of a member, where another tells the name from the type
- A thing of the source may stand in the result more than once, as an element of a model does that is in several views. It is counted once, a line between two such things is kept where any two of their places have it, and the report says how many there are
- Of a file with pages, only the page that was converted is counted, and the report says which
- A diagram of a model or a description that was opened as PlantUML began as the PlantUML that allograph draws it with, word for word. Nothing that the diagram shows can be lost in that, so the report counts what was changed in it since, and says that what else the file holds is not in it
- Where one of the two documents holds nothing to count, as a mind map does, the report says which of them, and why

What it doesn't do:

- It counts what allograph reads of a file, and no more. What the model has no place for is not counted, and so not reported as lost: shapes, which have another name in every notation, titles, comments, the order of the messages of a sequence, the activations of a sequence, and what a state does on entry
- **A drawing is read back by where its things stand**, as the [comparison](#comparing-two-files) reads one. So of a result that is a draw.io file the report says what a reader finds in the drawing, which is less than what was put into it: a thing that sits on the edge of another is joined to it by no line, and a relationship that is drawn by putting one thing inside another is no line either. The frames and the notes of a sequence are shapes there, which cannot be told from other shapes: they are not counted, and the report says so
- **A draw.io page is converted to Mermaid by its shapes and the connectors that are joined to them.** The report counts what the comparison reads of the page, which also goes by where things stand. A caption beside a picture, a line that only ends on a shape and a box that only stands around others are in that reading and not in the flowchart, and count as changed or lost
- A model is converted to draw.io view by view. An element and a relationship that no view shows are lost, and listed
- Two groups of one name are one group: what is in them is written into one, and the other is listed as lost
- A colour by its name (`lightblue`) is not counted, only one written as a code
- The frames and the notes of a sequence are counted in a PlantUML or a Mermaid source. In a UML model or a D2 diagram they are not
- What stands on a line is compared as text. A line whose words were written another way for the other notation is listed as changed, though it says the same
- The report is of the last conversion, to the document that is open. It is not kept when allograph closes: after that it still holds the two documents against each other, as whole files
- A thing that is listed has no line to go to where its name is not in the text of the source as allograph reads it: in a draw.io file whose pages are packed, and where a name is set in markup

**What it was tried on.** 1,548 public files of 13 kinds from 43 repositories, in 1,644 conversions: every kind to Mermaid, Mermaid to draw.io, each of up to four pages of a draw.io file to Mermaid, and ArchiMate, BPMN and Excalidraw to draw.io as well. 1,392 of them gave a report. In 53 there was nothing to convert, in 118 one of the two held nothing to count, and 81 were refused by an engine or by a converter, as files that include another file are.

| Conversion | Reports | Components | Lines | What else |
| --- | --- | --- | --- | --- |
| To a Mermaid sequence | 219 | 1,175 kept | 3,255 messages kept | 956 branches of frames and 819 notes lost |
| To an entity relationship diagram | 194 | 1,366 kept | 619 kept | 5,336 columns kept. 100 groups lost, as the diagram has none, and the colours of 15 tables |
| To a class diagram | 143 | 563 kept | 260 kept, 18 changed | 1,038 members kept and 4 lost. 63 packages kept and 8 lost |
| To a state diagram | 17 | 71 kept | 55 kept | 2 groups kept and 2 lost |
| To a flowchart | 665 | 6,765 kept, 4 lost | 6,971 kept, 1 changed, 6 lost | 523 groups kept and 14 lost. 1,291 properties and 248 members lost, and the colours of 933 things |
| Mermaid to draw.io | 14 | 68 kept, 4 lost | 54 kept, 13 lost | All that is lost is of one flowchart |
| Excalidraw to draw.io | 16 | 62 kept | 31 kept | Every place and every colour kept |
| BPMN to draw.io | 22 | 482 kept, 8 lost | 394 kept, 1 changed, 37 lost | 29 groups kept, 14 changed, 7 lost |
| ArchiMate to draw.io | 7 | 1,376 kept, 11 changed, 147 lost | 1,404 kept, 165 changed, 549 lost | 163 of the changed lines changed their direction: those looked at are relationships that ArchiMate draws with no head |
| A draw.io page to Mermaid | 95 | 1,424 kept, 118 changed, 131 lost | 647 kept, 19 changed, 991 lost | 74 groups kept and 148 lost. 942 things keep their colours, and every place is lost |

- Every report was held against a second calculation: its counts add up to what the source holds, in all 1,392
- The first run was wrong in these ways, each now fixed, and tested where a small file shows it:
  - A thing with no name came back from Mermaid named after its id (`n`, `n2`), so every line through it counted as lost: 651 lines of Graphviz's graphs, and others of BPMN, UML and ArchiMate. Mermaid's reader now takes a node with a blank label for what it is
  - 95 of 696 members of classes that tools wrote counted as lost: `Queue queue`, `Trace = 0`, `run(job Job) bool`. Mermaid's reader split them into a type and a name where PlantUML's does not
  - 29 references of many to many counted as changed, and so did the names of generic types (`<string,int>`), which were taken for markup
  - The frames and the notes of a Mermaid sequence counted as lost in a draw.io file that draws them
  - A model's element in several views made a line count as lost that another of its places has: 1,231 of ArchiMate's lines, now 549
  - In a draw.io file, a dot or a stroke at the start of a line was read as a head, and the diamond on a whole as a head at the wrong end; the name of a BPMN flow that stands beside its line was read as a text by itself. 58 of BPMN's lines counted as changed, now one
- It showed three faults of the conversions themselves, now fixed:
  - In a C4 diagram of PlantUML, the first line of what a relationship says (`Uses`, over `[JSON/HTTPS]`) was read as the name of an end where it stood nearer to one, and was missing in the flowchart: 24 of 111 relationships of C4-PlantUML's own samples
  - A label of Graphviz that is set in HTML, as a table is, was written into the flowchart with its markup
  - A label of several lines was written as one line where its line break is spelt out, as D2 has it, and so were the words of a line and the title of a group
- It was not yet tried on a team's own files, on a Visio drawing, or on a conversion that was changed by hand afterwards other than in its tests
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

## An interchange file

**Export > Interchange file** saves what allograph knows of the document as one JSON file, `<name>.allograph.json`, for a tool that is not allograph: a script, a pipeline, an assistant. It is small, nothing needs it, and it is made in the browser like everything else.

| Key | What it holds |
| --- | --- |
| `format`, `version`, `allograph`, `made` | `allograph-interchange`, the version of the format (2, since which a component has its `scope`), the version of allograph that wrote the file, and the day |
| `source` | The document: its `name`, its `kind`, `what` it is in words, and how many `lines` it has |
| `mermaid` | The document as Mermaid, in `text`. Of a Mermaid diagram that is the source itself, and `from` says so. Of every other kind it is what [Convert to Mermaid](#converting-to-mermaid) writes of all that the file holds, with its `type` |
| `components` | Every thing that has a name: its `id` in the file, its `name`, its `kind`, its `group` and its `scope`, which is every group around it with the outermost first; its `identity` at the three [levels](#occurrences-instances-and-logical-components), `logical`, `instance` and `occurrence`; its name in the Mermaid, `mermaid`; its place in the source, `source`, as a `line` and as `from` and `to` in the text; and what the file states of it, `stated`, each with its line. A group, and a text that stands by itself, has `aside`: it is a component only where a line touches it |
| `dependencies` | Every line between two such things, by their ids: `from`, `to`, its `name`, its `direction` (`forward`, `backward`, `both` or `none`), its `kind`, whether it is `dashed`, the column that it goes `by`, `how_many` there are at its ends, `answer` where it is the answer of a call, and its `source`. A line that allograph inferred says so in `inferred` |
| `fidelity` | What the Mermaid kept of the source, [as after a conversion](#what-a-conversion-kept): for each feature how many are `kept`, `changed` and `lost`, with the `changed_items` and the `lost_items` and the line of each |
| `inferred` | The dependencies that allograph did not read as they are and inferred: a line that leads through a thing with no name, which is two lines of the file read as one, and a line of a drawing that is attached to nothing and ends on a shape. Each says `why` |
| `questions` | What is left open: several things of one name, with the group and the line of each, and the lines that say no direction |
| `notes` | What the reader says of how it read the file: what it left out, and what it took for what |

- A key is left out where there is nothing to say: a component with no group has no `group` and no `scope`, and a file whose kind says no places has no `source`
- **A thing is told by the file, its `scope` and its `id`**, and not by what it is called. The names under `identity` are for a reader: two things can be called alike and be two
- The places are those of the document as it is in the editor: an offset counts the characters from its start, and a line is counted from 1
- The Mermaid is of the whole file. Of a model with several diagrams it is all of it together, and not the diagram that is shown
- A list of what was changed or lost has at most 200 things in the file, and the numbers beside it count them all

What it doesn't do:

- It is written and not read: allograph does not open an interchange file
- It is of the document in the editor, and not of a comparison or of a folder. What two files or a folder leave open, as two names that may be one component, is not in it, and neither is what the rules say
- Which things allograph took for one by a caption beside a picture is in the notes as a number, and not thing by thing
- The format is new, at version 2, and may change: `version` counts it. It was tried on documents written for its tests, of three kinds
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
- A line that ends in a backslash goes on in the next one, as PlantUML has it

What it doesn't have:

- The rest of PlantUML's standard library, which is ten times the size of allograph: the icons of AWS, Azure, Kubernetes and the others, and the libraries that need them, as DomainStory needs the Material icons. An `!include` of one fails with an error that says so. The same goes for an `!include` of another file, and of an address, as allograph loads nothing
- The numbers of messages in every form: the engine refuses `autonumber 1 "<b>PRE-#</b>"`, and the diagram is not drawn. What it holds is read all the same, for a folder, a comparison and a conversion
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
- An icon that a diagram names by a web address is not fetched, as [nothing is for a diagram](#features) unless you allow it under **View**: D2 has no icons of its own inside it, so such an icon is missing. Where it is allowed, the icon is fetched when the diagram is drawn, and is missing offline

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

- **The views that the workspace defines itself come first**, each as a tab under its title or its key: of the landscape (`systemLandscape`), of the context of a system (`systemContext`), of its containers (`container`) and of the components of a container (`component`). A view shows the things that it chooses. `include *` is what such a view shows unasked: what it is of, and the people, systems and containers that a relationship joins to that. A name adds one thing, and `exclude` with a name takes one out. In a JSON workspace a view lists its things, and those are shown
- allograph's own diagrams follow, of what no view of the workspace is of:
- **The landscape**: the people and the software systems, and what joins them
- **The containers of each system** that has any, in the boundary of the system, with the people and the other systems that they are joined to
- **The components of each container** that has any, in the boundary of the container, with what they are joined to: other containers of the system, people and other systems
- A relationship of a part is one of the whole on a diagram that shows the whole, as Structurizr implies it: a line from a component to another system is, on the landscape, a line between the two systems
- Each diagram is a tab below the drawing. The caret in the text leads to the diagram of the system or the container that it is in, and a click on a box selects the line that defines it
- A thing tagged `External` is drawn as one from outside, and a container tagged `Database` or `Queue` in the shape of one
- In the DSL: names spoken with what they are in (`!identifiers hierarchical`), in capitals or in small letters; `this`; groups, with or without a name of their own; constants (`!const`); `description`, `technology` and `tags` written in the block of a thing or added to it later (`!element`); kinds of the workspace's own (`archetypes`), of things and of relationships; and a line that goes on after a backslash
- A file of the DSL that is a part of a workspace, with the things of a model and no `workspace` around them, is read where its name ends in `.dsl`. Containers with no system around them are drawn as what the file holds
- **A workspace in several files is read whole where its [folder](#a-folder-of-files) is open.** `!include` takes in the file that it names, or every `.dsl` file of the folder that it names, where it stands, and `workspace extends` begins with all that the other workspace has. A name is looked for from the folder of the file that names it. A click on a thing that came from another file selects the line that took it in. When the folder is closed, the workspace is read by itself again
- **Convert to PlantUML**, in the **File** menu and the command palette, opens the diagram shown as the C4-PlantUML that allograph wrote of it, to change by hand
- A workspace can be [compared](#comparing-two-files) with another file by what the two hold. The comparison and the [conversion to Mermaid](#converting-to-mermaid) read a workspace by the reader that its drawing is made from, so all of the language above is read for them too. Against another workspace, the description, the technology and the tags of each thing are compared, without the tags that Structurizr gives every thing, and each row leads to its line. A thing that is none of C4's (`element`, or a custom element in JSON) is in the model and in the comparison, and in no diagram

What it doesn't do:

- Of a view, only what it shows is read. Its layout, its styles and its themes are not: PlantUML lays every diagram out. A rule of a view that is an expression, as `->api->` or `element.tag==Database`, is not read, and the view is drawn without it
- Dynamic, deployment, filtered, image and custom views are not drawn, and neither are deployment environments, their nodes and instances
- `!include` and `workspace extends` of a file that is in no open folder, or at an address: nothing is fetched. A workspace with nothing of its own says which files it takes its model from. A file that is opened by itself, with no folder, is read by itself
- The list of a folder says of each file what that file holds itself, without what it takes in
- What Structurizr finds in code (`!components`), and what a script or a plugin adds

**What it was tried on.** Structurizr's own tests of the DSL, 113 files, and nine JSON workspaces that Structurizr saved:

- 87 draw, 131 diagrams in all. The big bank, which is there as one DSL file and as a JSON workspace, gives the same three diagrams from both, each with as many things and lines
- The other 35 have no model of their own and say so: they take it from files beside them, hold only views, or are wrong on purpose, as tests of a parser are. One JSON file that is no workspace is not taken for one
- The tests showed what the first reader missed, each now read: a group with a name of its own, archetypes, a name written in other letters than where it was given, a line that goes on after a backslash, and a part of a workspace with containers alone
- The views of a workspace and a workspace in several files were tried on workspaces written for the tests, and not yet on Structurizr's own files or on a team's workspace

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

**What it was tried on.** 432 public files: Docker's 39 samples, the 374 YAML files of Compose's own tests, and the Compose files of 19 projects, among them Supabase, Airflow, Superset, Appwrite, mailcow, Mastodon, Immich and the OpenTelemetry demo.

- 400 draw, 430 diagrams in all: every sample and every project, and 342 files of the tests. The largest is Appwrite's, with 62 boxes and 95 lines
- Four files that are named as Compose files hold no service, and say so. The other 28 are the Kubernetes and Helm files that Compose's tests expect as output, which are no Compose files and are not taken for one
- The files showed what the first reader missed, each now read and tested: services that take their image and what they wait for from a shared map, as Airflow's and Superset's do, and the bracket closed under its key in the OpenTelemetry demo, which js-yaml refused
- It was not yet tried on a stack that is split over several files, or on a team's own

## Kubernetes manifests

A [Kubernetes manifest](https://kubernetes.io/docs/concepts/overview/working-with-objects/) says what a cluster is to hold: workloads that run pods, Services that lead to them, Ingresses that lead to Services, and the configuration, secrets and volumes that the pods use. No thing in it names another with a line of its own: a Service finds its pods by their labels, and a pod names what it uses deep in its template. allograph reads a manifest, with js-yaml, and writes up to two diagrams of it, which PlantUML [draws](#plantuml-diagrams). The file stays in the editor as it is written, and the drawing follows what you change.

- **Every document of a file is read**, each after a line of three dashes, and every thing of a `List`. A manifest in JSON is read too
- **Workloads**: a box for each Deployment, StatefulSet, DaemonSet, Job, CronJob and Pod, and for any other thing that holds the template of a pod. It shows its images, the ports of its containers, how many of it run, the schedule of a CronJob, and the volume that a StatefulSet asks for each of its pods
- **A Service** leads to the workloads whose pods have the labels it asks for, in its namespace, with its ports on the line (`80 → 8080`). One that finds no pod in the file says what it looks for, and one that is not of the plain type says its type
- **An Ingress** leads to the Services it names, each line with its paths, and to the Secret of its certificate. A route of the Gateway API leads to its Services, and a Gateway to its routes
- **What a pod uses**: a dotted line to each ConfigMap and Secret that its containers take their environment from or mount, to the Secret that a volume of another sort is opened with, and a line to each volume claim, with where it is mounted
- **What is not in the file** and a thing of it speaks of is drawn with a dashed outline, and says so: a Secret, as a rule, which is kept elsewhere
- **A Service that a container is given the address of** is a dotted line as well, with the name of the variable: `env DB_HOST`. Nothing in a manifest says so as a reference, so it is a guess, and is said to be one wherever the file is read for what it holds. An address is a value with a scheme (`http://api:8080`) or a host with its port (`api:8080`), and a name alone is one under a variable named as a host is (`DB_HOST`, `API_URL`)
- **The Service need not be in the file.** An application is often a file for each of its parts, and the Service that a container calls is in another. A host of one name is, to a pod, a Service of its namespace (`catalog:3550`), and one with its namespace and `svc` after it says so itself (`zipkin.tracing.svc.cluster.local`): each is drawn as a Service that is not in the file. A name with other dots in it is a machine elsewhere, and no line. A name alone is taken so only under a variable that ends in `HOST`, and a name with a number after a colon is not taken for a host under a variable named for an image or a version
- **Namespaces** are frames around what is in them. What names no namespace stands outside the frames, and so do the things of the cluster
- **Access** is a second diagram, where the file has any: service accounts, roles with what they allow, a binding as the line from those it names to the role, and the workloads that run as an account
- An autoscaler leads to what it scales, with its bounds, a disruption budget to the workloads it guards, and a network policy to the workloads it is for. Of Istio's kinds, a VirtualService leads to its Services and hangs on its gateways, and a DestinationRule leads to its Service. A thing of any other kind is a box that says its kind. More than five of one kind that no line touches stand as one box with the first five names: a file of resource definitions is drawn so
- A manifest of more than 60 things in several namespaces is drawn namespace by namespace, each with what its lines lead to elsewhere
- What a Secret holds is not read: how many keys it has is all that is drawn of it
- Each diagram is a tab below the drawing. The caret in an account, a role or a binding leads to the page of access, and so does the line where a workload names its account. A click on a thing or a line selects it in the text: a thing by its name, and a line where the file says what it leads to
- **Convert to PlantUML**, in the **File** menu and the command palette, opens the diagram shown as the PlantUML that allograph wrote of it, to change by hand
- A manifest is read for what it holds as the other kinds are: it can be [compared](#comparing-two-files) with another file, and [Impact](#the-impact-of-a-component), [Rules](#rules-for-an-architecture), [a folder's components](#a-component-across-a-folder) and [the inventory](#an-inventory-of-what-the-files-hold) read it. Things of one name in one namespace are one component there, as a rule the Deployment `web` and the Service `web` that leads to it. As [occurrences](#occurrences-instances-and-logical-components) each is a component of its own, told by its kind: `web (Deployment)` and `web (Service)`
- One template, and **File > New Kubernetes manifest**

A file is taken for a manifest when it has `apiVersion:` and `kind:`, each at the start of a line, or in JSON as two of its keys, or when it is named `kustomization.yaml`.

What it doesn't do:

- **A Helm template is not read.** It is no YAML until Helm has filled it in, and says so: allograph draws what `helm template` writes of it. A Kustomization says so too, and so does a component of Kustomize and a `kustomization.yaml` that does not say what it is. What `kubectl kustomize` writes is drawn, and overlays and patches are not applied. In [the list of a folder](#a-folder-of-files) each of the two says so beside what it holds
- A manifest is drawn file by file. What one file speaks of and another holds is drawn as not in the file. [A folder](#a-component-across-a-folder) brings the files together, by the names of their things
- Labels are matched pair by pair, as a Service writes them. The `matchExpressions` of a selector are not read
- Of a network policy the pods it is for are read, and not who may call them. Quotas, admission policies and the other kinds are boxes with no lines, and what a custom resource of an operator other than Istio leads to is not known
- **The settings of a program are written like a manifest**, with a kind and no name: of kind, of the API server, of an operator. Such a file says so and is not drawn
- A catalog file of Backstage has the same two keys and is taken for a manifest: its things are boxes with no lines
- A file in which a thing writes a key twice is refused, with the line, as js-yaml refuses it. So is one with `\'` in a text in double quotes, which one example of Kubernetes' documentation has
- A file over 2 MB is not opened, as no file is: the install file of Argo CD with its resource definitions is 2.15 MB
- Variables are read for the address of a Service and for nothing else. What a ConfigMap holds is not read for one, and neither are the arguments of a command
- A thing that names no namespace is not put in `default`, or in the one that `kubectl` would be told: it stands outside every frame, and is matched with others that name none
- The layout is PlantUML's. A manifest says nothing of where its things stand

**What it was tried on.** 1,723 public files of 16 projects. Applications: Google's Online Boutique and the Sock Shop, each as plain manifests, as one file, with Kustomize and with Helm, and podinfo, the voting app, Istio's samples and Argo CD's example applications. Examples: the 416 of Kubernetes' documentation, its older ones, the manifests of its own add-ons and tests, and those of the Gateway API. And what installs kube-prometheus, ingress-nginx, Argo CD and Flux.

- **1,507 are read as manifests**: 2,422 things and 1,230 lines, drawn as 1,631 diagrams, 267 of them of access. PlantUML refused none, and every diagram has the lines that were written for it
- **Each reading was held against a second one** that knows nothing of allograph's reader: the things of a file, the pods that a Service finds, where an Ingress and a VirtualService lead, the pods of a policy, and every ConfigMap, Secret, claim and account that stands anywhere in the template of a pod. After what is listed below, the two agree on every file. And every thing was found in the text at the line of its name, and every line at the place that says it
- Of the other files, 81 are templates of Helm and 66 files of Kustomize, and say so. 14 hold what has a kind and no name, as the settings of a program do. 49 are other YAML and JSON, as the values and the description of a chart, and are not taken for manifests. Six do not read as YAML: five write a key twice, and one writes `\'`
- 75 lines are guesses from the address that a container is given, 54 of them to a Service that the file does not hold. Read one by one, all 75 name what the container calls. No variable names a Service of its file and has no line
- The twelve manifests of Online Boutique, a file for each service, are 14 components and 18 dependencies as [a folder](#an-inventory-of-what-the-files-hold): the frontend to eight services, the checkout to six, and so on. 16 of the 18 are read from the address of a Service in another file
- A resource definition of 0.8 MB and a list of 33 ConfigMaps of 1.1 MB are each read and drawn in under a fifth of a second

What the files showed, each now read and tested:

- **A Service was drawn as a class with no members** wherever a file names no namespace, which most do. PlantUML takes the word `interface` for that of a class diagram where no frame says otherwise. It is written as a circle now
- The Secret that a volume of Ceph, of iSCSI or of ScaleIO is opened with was not read
- A thing whose name Kubernetes generates (`generateName`) was not found in the text by a click
- 27 of the 66 files of Kustomize said nothing of use: a `kustomization.yaml` need not say what it is, and a component is of another kind
- A ConfigMap of a dashboard that a tool wrote has its `kind` after 160 KB of data, and was listed in a folder as no manifest
- A catalog of Backstage has users of one name in two namespaces, which were taken for one
- Network policies, and Istio's VirtualService and DestinationRule, were boxes with no lines in the samples of a mesh

It was not yet tried on a team's own manifests, or on what Helm writes of a large chart.

## JSON Schema and XML Schema

A schema says what data is to look like: the types it has, what each of them holds, and which of them another is made of. allograph reads a [JSON Schema](https://json-schema.org/), written in JSON or in YAML, and an [XML Schema](https://www.w3.org/XML/Schema) (`.xsd`), and writes the types of either as a class diagram, which PlantUML [draws](#plantuml-diagrams). The file stays in the editor as it is written, and the drawing follows what you change.

- **A type is a class**, and what it holds are its rows: each with its type, and with a question mark where it need not be there. An enumeration lists its values
- **A line leads from a type to each type that it holds**, with a star where it holds many, to the type that it builds on, and a dotted one to each type that it is one of
- **Of a JSON Schema** a type is the schema itself, each schema that is kept under `$defs` or `definitions`, wherever in the file, and each schema with properties of its own that stands inside another, as the address of an order may. That one is named after where it stands: `Order.shipTo`
  - `allOf` is what a type builds on and adds to. A property that one part writes and another requires is required
  - `oneOf` and `anyOf` are what it is one of: a type that is named, one that is written there with properties of its own, or a word. The one written there is named after the type and its title or its turn, `Line.Priced` or `Line.2`, and the words stand in the type: `string | null`
  - `patternProperties` are a row for every name that fits a pattern, named by the pattern between slashes
  - A list with a schema for each of its places (`prefixItems`, or `items` as a list) says each: `[Line, string]`. A list of one of several says so in brackets: `(Card | Invoice)[]`
  - `then` and `else` lead with a dotted line to what holds where a condition does. The condition itself is not read
- **A `$ref` leads to where it points in the file**: by the keys on the way, by an anchor (`$anchor`, or an `id` that starts with `#`), or by the address that a schema of the file gives itself with `$id`, as the schemas of a file that bundles several do. From inside such a schema the keys are counted from it. What stands beside a `$ref` is read too
- A schema that is kept under an address is called by the end of that address, as far back as tells it from the others: `person`, or `sns/channel` and `sqs/channel`
- **Of an XML Schema** a type is each complex and each simple type that has a name, each element, attribute, group and group of attributes at the top of the schema, and each type with no name that an element holds for itself, named after where it stands. The elements of a type stand in their order, and its attributes with an `@` before their names, `@any` for any attribute at all. An extension is what a type builds on
  - A simple type says what it narrows and how, as `string, pattern [A-Z]{2}`. One with a list of values is an enumeration, and a union says each that it is one of, also where they are written in it
  - An element that is one of a few values lists them, and stays an element
  - A type with nothing in it says so: `empty`, `text` for one of text alone, `abstract` for one that others stand in for
  - A type of XML Schema's own, as `xs:string`, is a word in a row and no box
- **A type that the file names and does not define** is drawn by its name alone, with a dashed line around it: one in another file, at another address, or of another namespace. What a schema takes in from other files, with `import`, `include` or a `$ref` to another file, is not read with it. [A folder](#a-component-across-a-folder) brings the files together by the names of their types: a schema with no title is called after its file, and so is a file that another names
- A large schema is drawn as several diagrams, of some forty types each, with a tab for each below the drawing
- A click on a type or on a line selects where it is written: the key of a JSON Schema, the tag of an XML Schema
- **Convert to PlantUML**, in the **File** menu and the command palette, opens the diagram shown as the PlantUML that allograph wrote of it, and [Convert to Mermaid](#converting-to-mermaid) writes it as a class diagram
- A schema is read for what it holds as the other kinds are: it can be [compared](#comparing-two-files) with another file, and [Impact](#the-impact-of-a-component), [Rules](#rules-for-an-architecture), [a folder's components](#a-component-across-a-folder) and [the inventory](#an-inventory-of-what-the-files-hold) read it. A type is a component, what it holds is what the file states of it, and a line to another type is a dependency. Two kept schemas of one name, one of them inside another schema, are two components: the one inside is told by the schema that keeps it, as `Name (person)`
- One template of each, and **File > New JSON Schema** and **File > New XML Schema**

A file is taken for a JSON Schema where it says `"$schema"` with the address of JSON Schema at its top, where it keeps schemas under `$defs` there, or where it is named as one, as `order.schema.json` is. One that says none of these is taken for one where its top is an object with properties, `"type": "object"` beside `"properties"`, or where it keeps schemas under `definitions` and has nothing at its top but words of JSON Schema, as a file of definitions that others refer to has. In YAML a key of the top starts a line, and `type: object` beside `properties` is enough. A file that only holds schemas deeper inside, as a file of test cases does, is none. A file is an XML Schema where its first element is `schema` in the namespace of XML Schema.

What it doesn't do:

- **It does not hold data against a schema.** What a change to a schema does to data is said where two versions of it are compared: see [What a change to a schema does to data](#what-a-change-to-a-schema-does-to-data)
- What a JSON Schema says with `if`, `not`, `dependentSchemas`, `dependencies`, `propertyNames` and their like is not read. `$dynamicRef` and `$recursiveRef` are not followed
- Of what narrows a value, a format and a list of values are read, and of XML Schema the first three of the facets of a simple type. A minimum, a length and a pattern of a JSON Schema are not drawn
- An element and a type of one name, as `order` and `Order`, are one [component](#occurrences-instances-and-logical-components) to a comparison, to Impact and to Rules. As occurrences they are two, each told by what it is: `order (element)` and `Order (type)`
- Keys and what must be unique (`xs:key`, `xs:unique`) and annotations are not read. An `xs:any` is a row that says so
- A file that is nothing but a `$ref` to another address is not taken for a schema: it says nothing of its own
- Of a schema with more than 800 types the first 800 are read, and it says so
- A file over 2 MB is not opened, as no file is

**What it was tried on.** 1,864 public files of 20 projects. As JSON Schema: 886 of SchemaStore's schemas; the 723 of AsyncAPI's, a file for each definition and one that bundles them for each version; CycloneDX in six versions; and the schemas of Backstage, OpenAPI, OpenTelemetry's configuration, Glean and Compose, some of them in YAML. As XML Schema: Liquibase in 59 versions, CycloneDX in eight, Hibernate, Hazelcast, Spring, SAML, BPMN, the ArchiMate exchange format, MusicXML, MSBuild, and the schema of XML Schema itself.

- **1,654 are read as JSON Schema and 170 as XML Schema**: 17,529 and 14,682 types, with 68,957 and 50,002 members. None was refused. The first and the last diagram of each were drawn, 1,960 of 2,227: PlantUML refused none, and each has the boxes and the lines that were written for it
- **Each reading was held against a second one** that knows nothing of allograph's two readers: a walk of the parsed JSON that follows every reference as JSON Schema says to, and a walk of the elements of the XML. After what is listed below:
  - Every schema that is kept under a name, 10,050 of them, and every thing at the top of an XML Schema, 12,777, is a type, and the members of each agree
  - No line is drawn that no reference says
  - Of the XML Schemas every one of the 23,622 lines between the things of the top is read. Of the JSON Schemas all but 77 of 20,482: 69 stand under `not`, `propertyNames` or `dependencies`, or deep under a condition, which are not read, and 8 are of the one schema that has more than 800 types
  - Every type and every member was found in the text, at the key or the tag that writes it
- **The other 40 files are no schemas, and are not taken for any**: 18 are nothing but a `$ref` to another address, 10 are other JSON, five of them files of test cases with a schema in each case, 6 are YAML of data, and 6 are OpenAPI descriptions that stand beside the schema of OpenAPI. The schema of Compose is taken for a schema, and not for a Compose file
- **Opened as folders**, what a file names from outside is found in another file wherever the folder holds it: all 14 of BPMN's five files, the 34 of SAML's twelve, the 16 of Spring's fifteen, the 22 of OpenTelemetry's, the 17 of Backstage's, the 14 of ArchiMate's, and 188 of the 207 of AsyncAPI 3.0.0, whose other 19 are bindings in another folder
- The largest file, of 1.5 MB, is read in a sixth of a second. A diagram of forty types takes PlantUML a tenth to half a second, and the slowest of all 2.4 seconds

What the files showed, each now read and tested:

- **A file that bundles several schemas names each by its address**, and refers to them so. 718 of the 2,310 types that were drawn as from outside were in the file itself, and 232 more were what a reference from inside such a schema names, whose keys were counted from the top of the file
- **`patternProperties` were not read**, and a third of the files have them: 1,426 lines went unread
- **What a type is one of was read only where it was a reference.** 524 types whose choices are written in place were boxes with nothing in them
- A list with a schema for each place, what stands beside a `$ref`, and what `then` leads to were not read either. A property that another part of an `allOf` requires had a question mark
- **Two kept schemas of one name were one component**: the `Reference` of AsyncAPI and the one inside the schema of OpenAPI that it holds, and the `options` that many of TSLint's rules each keep
- **A file of test cases was taken for a schema**, as one stands in each case. And YAML that keeps its schemas under `$defs` and says no `$schema`, as OpenTelemetry's does, was not taken for one
- **In a folder a schema with no title was called after the file in the editor**, and not after its own
- A click on the row of a pattern selected the line above it: a key with a backslash in it was not found in the text. That was so for every kind that is read from YAML or JSON
- **Of an XML Schema, a union whose members are written in it said nothing**: 108 such types were boxes with nothing in them, and 137 lines to what they are one of went unread
- The attributes at the top of a schema were not drawn. Two files hold nothing else and had nothing to draw, one of them XLink's
- An element that is one of a few values was drawn as an enumeration and no element, twelve of them in MSBuild's
- 189 types with nothing in them, as an empty element, one of text alone and one that others stand in for, were boxes that said nothing
- A schema that only takes in others said that it defines no type, and not which it takes in

It was not yet tried on a team's own schemas, or on what a tool writes of the types of a program.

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
- **A layer that is hidden in Visio is hidden here too.** What is on it is not drawn, and allograph says how many shapes that is when the drawing opens. The layer is a layer of the draw.io drawing under its own name, and the button beside the page tabs shows it. A shape that is on several layers is hidden where all of them are, and a part of a group that names no layer goes by its group. A hidden layer that nothing is on is no layer here. In a [comparison](#comparing-two-files), in the impact and against the rules, what is on a hidden layer is left out, and a note says how many shapes were
- It opens under a name of its own, as `name.drawio`, and **Save** writes a draw.io file. From there it is a draw.io file like any other: its pages are tabs, a click on a shape selects its XML, and it exports and converts as one

What it doesn't do:

- It does not write Visio files. What opens is allograph's own reading of the drawing, shape by shape, and not what Visio or draw.io would make of it
- Themes. A colour is read where Visio wrote it out in the file. Where the file leaves a colour to the theme, the shape is white with a black line
- Patterns of fill, shadows, and ends of a line other than arrows, dots, squares and diamonds. A gradient runs in the nearest of four directions, or from the middle
- Text in more than one format is set in the format that it starts with. A field shows the text that Visio last worked out for it. Tabs and bullets are not kept, and text that Visio fits tightly into a small box can run a little over it
- Layers that are shown stay one drawing: only a hidden layer is a layer here, and the shapes of the others keep their order, one over the other. Whether a layer is printed, locked or coloured is not read. Background pages, which are left out. Hyperlinks, shape data and comments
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

**Tests.** On every push to `main` and every pull request, GitHub builds the page once and runs `app\check-allograph.bat` and `app\test-allograph.bat` on it: the **Tests** workflow, under **Actions**. The regression tests are in five suites, each named for what it is about: **Templates**, **Files and models**, **Compare, impact and rules**, **Convert and export**, and **The editor**. The offline check is in four parts, each named for what draws it, such as **Offline check: PlantUML, UML and schemas**. Each suite and each part is a job of its own, all at the same time, so a run takes about as long as its slowest job, and a job that fails says by its name where to look. A release waits for the tests of the commit it is made from.

Each test starts in a page of its own with nothing saved, so the tests don't depend on each other. A test is in the suite that lists the subject its name starts with (`SUITES` in `app/tests/allograph.tests.js`), and in the last suite if none does, so none is left out. GitHub takes its jobs from that list, and from the list of parts in `app\check-allograph.bat`.

The check starts the browser once for each thing it checks, seventeen times in all. On a computer with processors to spare it starts several at a time. On GitHub's machines that took longer than one after another, 472 s against 360 s, so there each part has a machine of its own and starts them one at a time. A build that fails on GitHub says why on the page of its run, as a failed check and a failed test do, for anyone to read.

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
