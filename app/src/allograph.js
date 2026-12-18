/*! allograph - Copyright (C) 2026 Konstantinos Mavridis - SPDX-License-Identifier: AGPL-3.0-only */
(() => {
  'use strict';

  const VERSION = '0.2.0';   // a release's tag must match it: v0.2.0

  /* ============================================================
     HELPERS
     ============================================================ */
  const $ = (id) => document.getElementById(id);
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (name, cls = '') => `<svg class="ic ${cls}"><use href="#i-${name}"/></svg>`;
  const baseName = (name) => name.replace(/\.[^./\\]+$/, '') || 'diagram';
  // The editor holds Mermaid source, a draw.io file (which is XML), PlantUML source or a graph in
  // Graphviz's DOT language. Mermaid never starts with "<", and only PlantUML starts with
  // "@start", after any comment lines. DOT starts with "graph" or "digraph", as old Mermaid
  // flowcharts do ("graph TD"), but in DOT a brace follows, after at most a name. Each comment
  // before it is taken whole (the lookahead), so a long one can't be read in many ways.
  const isDrawio = (src) => /^\s*</.test(src);
  const isPlantuml = (src) => /^(?:\s*'[^\n]*\n)*\s*@start/i.test(src);
  const isDot = (src) => /^(?:\s|(?=((?:\/\/|#)[^\n]*|\/\*[\s\S]*?\*\/))\1)*(?:strict\s+)?(?:di)?graph\b(?:\s*(?:[A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*|-?(?:\.\d+|\d+(?:\.\d*)?)|"(?:[^"\\]|\\[\s\S])*"|<[^<>]*>))?\s*\{/i.test(src);
  // An ArchiMate model: XML too, whose first element is <model> in the namespace of The Open
  // Group's exchange format, or in that of the Archi tool. Before its first element an XML file
  // may have its declaration, other instructions such as a stylesheet's, comments and a DOCTYPE.
  const isArchimate = (src) => /^\s*(?:<\?[^>]*\?>\s*|<\!--[\s\S]*?--\>\s*|<\!DOCTYPE[^>]*>\s*)*<(?:\w+:)?model\b[^>]*\sxmlns(?::\w+)?="http:\/\/www\.(?:opengroup\.org\/xsd\/archimate|archimatetool\.com\/archimate)/.test(src.slice(0, 4000));
  // A UML model: XML once more, in XMI. Its first element is <xmi:XMI>, or a <uml:Model> or a
  // <uml:Package> by itself, and names UML's namespace: the OMG's, or that of Eclipse's UML2. An
  // <XMI> with an xmi.version is XMI 1, which is said to be too old where the model is read.
  const isUml = (src) => /^\s*(?:<\?[^>]*\?>\s*|<\!--[\s\S]*?--\>\s*|<\!DOCTYPE[^>]*>\s*)*<(?:(?:\w+:)?(?:XMI|Model|Package|Profile)\b[^>]*\sxmlns:\w+="http:\/\/(?:www\.omg\.org\/spec\/UML\/|schema\.omg\.org\/spec\/UML\/|www\.eclipse\.org\/uml2\/)|XMI\b[^>]*\sxmi\.version=)/.test(src.slice(0, 4000));
  // A BPMN file: XML whose first element is <definitions> in the namespace of BPMN 2.0.
  const isBpmn = (src) => /^\s*(?:<\?[^>]*\?>\s*|<\!--[\s\S]*?--\>\s*|<\!DOCTYPE[^>]*>\s*)*<(?:[\w.-]+:)?definitions\b[^>]*\sxmlns(?::[\w.-]+)?="http:\/\/www\.omg\.org\/spec\/BPMN\/20100524\/MODEL"/.test(src.slice(0, 4000));
  // D2 has no line that says what it is, as the others have. A file named .d2 is D2. So is text
  // whose first line, after any comments of D2's, joins two things or gives one a value, and
  // starts with no word that starts a Mermaid diagram: "a -> b" and "title: Orders" are D2.
  let docName = () => '';   // the name of the file in the editor, once there is one to ask
  const MERMAID_OPENS = /^(?:graph|flowchart|sequenceDiagram|classDiagram|stateDiagram|erDiagram|journey|gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4[A-Z]\w+|mindmap|timeline|zenuml|sankey|xychart|block|packet|kanban|architecture|radar|treemap|venn|ishikawa|treeView|wardley|usecase|eventmodeling|swimlane|railroad|cynefin|info)\b/;
  const isD2 = (src) => {
    if (/\.d2$/i.test(docName())) return true;
    const first = (/^(?:[ \t]*(?:#[^\n]*)?\n)*[ \t]*([^\n]*)/.exec(src) || [])[1] || '';
    return /->|<-|--|:\s*\S/.test(first) && !/^(?:---|%%)/.test(first) && !MERMAID_OPENS.test(first);
  };
  // `isDrawio` is true of any XML, so the kinds of XML that are not draw.io's are asked first.
  // D2 is asked last, as any text that the others don't claim could be D2.
  const kindOf = (src) => (isArchimate(src) ? 'archimate' : isUml(src) ? 'uml' : isBpmn(src) ? 'bpmn' : isDrawio(src) ? 'drawio' : isPlantuml(src) ? 'plantuml' : isDot(src) ? 'dot'
    : isD2(src) ? 'd2' : 'mermaid');
  // The kinds whose files hold pages: the pages of a draw.io file, the views of an ArchiMate
  // model, the diagrams that allograph makes of a UML model.
  const hasPages = (kind) => kind === 'drawio' || kind === 'archimate' || kind === 'uml' || kind === 'bpmn';
  // The ending of a file of each kind, for one that has no name yet.
  // An ArchiMate model in the exchange format is an .xml file; one that Archi saved, an .archimate.
  // A UML model is an .xmi file; one that a tool built on Eclipse's UML2 saved, a .uml.
  const KIND_EXT = { mermaid: '.mmd', drawio: '.drawio', plantuml: '.puml', dot: '.dot', d2: '.d2', archimate: '.xml', uml: '.xmi', bpmn: '.bpmn' };
  // What the chip above the editor calls a model that another engine draws.
  const KIND_CHIPS = { archimate: 'ArchiMate', uml: 'UML', bpmn: 'BPMN' };
  const kindExt = (src) => (kindOf(src) === 'archimate' && /archimatetool\.com\/archimate/.test(src.slice(0, 4000)) ? '.archimate'
    : kindOf(src) === 'uml' && /\sxmlns:\w+="http:\/\/www\.eclipse\.org\/uml2\//.test(src.slice(0, 4000)) ? '.uml' : KIND_EXT[kindOf(src)]);

  function debounce(fn, ms) {
    let t = 0;
    const wrapped = (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
    wrapped.flush = (...args) => { clearTimeout(t); fn(...args); };
    return wrapped;
  }

  // "Mod+Shift+S" -> "Ctrl+Shift+S" (Windows/Linux) or "⌘⇧S" (macOS)
  function fmtKeys(keys) {
    if (keys.length === 1) return keys;
    const names = { Mod: isMac ? '⌘' : 'Ctrl', Alt: isMac ? '⌥' : 'Alt', Shift: isMac ? '⇧' : 'Shift', Up: '↑', Down: '↓' };
    return keys.split('+').map((k) => names[k] || k).join(isMac ? '' : '+');
  }

  /* ============================================================
     CONTENT: TEMPLATES & OPTIONS
     ============================================================ */
  const DEFAULT_DOC = `flowchart LR
    %% Edit me — the preview updates as you type
    Client([Web / Mobile Client]) -->|HTTPS / TLS 1.3| Edge[Edge API Gateway]
    Edge --> Auth{JWT & Rate Limiter}
    Auth -->|Authorized| Core[Core Orchestrator]
    Auth -.->|401 / 429| Reject([Blocked Response])

    subgraph Services [Distributed Runtime]
        direction TB
        Core --> WorkerA[Stream Processor]
        Core --> WorkerB[Graph Renderer]
        WorkerA --> Queue[(Event Bus)]
    end

    WorkerB --> Cache[(Redis Cache)]
    Queue --> Store[(Postgres Primary)]`;

  const BLANK_DOC = `flowchart TD
    A([Start]) --> B[Process step]
    B --> C{Decision}
    C -->|Yes| D([Done])
    C -->|No| B`;

  const BLANK_PLANTUML = `@startuml
actor User
participant "Web app" as Web
database Store

User -> Web : Request
Web -> Store : Query
Store --> Web : Rows
Web --> User : Response
@enduml`;

  const BLANK_D2 = `direction: right

start: Start {shape: oval}
step: Process step
check: Decision {shape: diamond}
done: Done {shape: oval}

start -> step -> check
check -> done: yes
check -> step: no`;

  const BLANK_DOT = `digraph {
  rankdir=LR;
  node [shape=box, style=rounded];

  start -> step -> check;
  check -> done [label="yes"];
  check -> step [label="no"];

  start [shape=circle];
  check [shape=diamond];
}`;

  // A model in the exchange format of The Open Group: its elements, how they relate, and one
  // view that places three of them.
  const BLANK_ARCHIMATE = `<?xml version="1.0" encoding="UTF-8"?>
<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengroup.org/xsd/archimate/3.0/ http://www.opengroup.org/xsd/archimate/3.1/archimate3_Diagram.xsd" identifier="model">
  <name xml:lang="en">New model</name>
  <elements>
    <element identifier="actor" xsi:type="BusinessActor">
      <name xml:lang="en">Actor</name>
    </element>
    <element identifier="service" xsi:type="BusinessService">
      <name xml:lang="en">Service</name>
    </element>
    <element identifier="component" xsi:type="ApplicationComponent">
      <name xml:lang="en">Component</name>
    </element>
  </elements>
  <relationships>
    <relationship identifier="serves" source="service" target="actor" xsi:type="Serving" />
    <relationship identifier="realizes" source="component" target="service" xsi:type="Realization" />
  </relationships>
  <views>
    <diagrams>
      <view identifier="view" xsi:type="Diagram">
        <name xml:lang="en">View</name>
        <node identifier="n-actor" elementRef="actor" xsi:type="Element" x="40" y="40" w="140" h="60" />
        <node identifier="n-service" elementRef="service" xsi:type="Element" x="260" y="40" w="140" h="60" />
        <node identifier="n-component" elementRef="component" xsi:type="Element" x="260" y="160" w="140" h="60" />
        <connection identifier="c-serves" relationshipRef="serves" xsi:type="Relationship" source="n-service" target="n-actor" />
        <connection identifier="c-realizes" relationshipRef="realizes" xsi:type="Relationship" source="n-component" target="n-service" />
      </view>
    </diagrams>
  </views>
</model>`;

  const BLANK_DRAWIO = `<mxfile host="allograph">
  <diagram id="page-1" name="Page-1">
    <mxGraphModel dx="800" dy="600" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="850" pageHeight="1100" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="start" value="Start" style="rounded=1;whiteSpace=wrap;html=1;arcSize=50;" vertex="1" parent="1">
          <mxGeometry x="40" y="50" width="120" height="40" as="geometry" />
        </mxCell>
        <mxCell id="step" value="Process step" style="rounded=0;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="220" y="40" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="check" value="Decision" style="rhombus;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="420" y="30" width="100" height="80" as="geometry" />
        </mxCell>
        <mxCell id="done" value="Done" style="rounded=1;whiteSpace=wrap;html=1;arcSize=50;" vertex="1" parent="1">
          <mxGeometry x="580" y="50" width="120" height="40" as="geometry" />
        </mxCell>
        <mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;" edge="1" parent="1" source="start" target="step">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e2" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;" edge="1" parent="1" source="step" target="check">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e3" value="Yes" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;labelBackgroundColor=default;" edge="1" parent="1" source="check" target="done">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="e4" value="No" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;labelBackgroundColor=default;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=1;entryDx=0;entryDy=0;" edge="1" parent="1" source="check" target="step">
          <mxGeometry relative="1" as="geometry">
            <Array as="points">
              <mxPoint x="470" y="150" />
              <mxPoint x="290" y="150" />
            </Array>
          </mxGeometry>
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;

  // A model as XMI, the way UML 2.5.1 is exchanged: two classes and the association between them.
  const BLANK_UML = `<?xml version="1.0" encoding="UTF-8"?>
<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20161101">
  <uml:Model xmi:id="model" name="New model">
    <packagedElement xmi:type="uml:Class" xmi:id="customer" name="Customer">
      <ownedAttribute xmi:id="customer-name" name="name">
        <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
      </ownedAttribute>
      <ownedAttribute xmi:id="customer-orders" name="orders" type="order" association="places">
        <lowerValue xmi:type="uml:LiteralInteger" xmi:id="customer-orders-low" value="0"/>
        <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="customer-orders-high" value="*"/>
      </ownedAttribute>
    </packagedElement>
    <packagedElement xmi:type="uml:Class" xmi:id="order" name="Order">
      <ownedAttribute xmi:id="order-total" name="total">
        <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Real"/>
      </ownedAttribute>
      <ownedOperation xmi:id="order-cancel" name="cancel"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Association" xmi:id="places" name="places" memberEnd="places-customer customer-orders">
      <ownedEnd xmi:id="places-customer" name="customer" type="customer" association="places"/>
    </packagedElement>
  </uml:Model>
</xmi:XMI>`;

  // A process in BPMN 2.0, and after it the diagram of it: where each shape is, and each line.
  const BLANK_BPMN = `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="definitions" targetNamespace="https://example.org/process">
  <process id="process" name="New process" isExecutable="false">
    <startEvent id="start" name="Start"/>
    <task id="step" name="Do the work"/>
    <endEvent id="done" name="Done"/>
    <sequenceFlow id="to-step" sourceRef="start" targetRef="step"/>
    <sequenceFlow id="to-done" sourceRef="step" targetRef="done"/>
  </process>
  <bpmndi:BPMNDiagram id="diagram" name="New process">
    <bpmndi:BPMNPlane id="plane" bpmnElement="process">
      <bpmndi:BPMNShape id="start-shape" bpmnElement="start">
        <dc:Bounds x="82" y="102" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="step-shape" bpmnElement="step">
        <dc:Bounds x="170" y="80" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="done-shape" bpmnElement="done">
        <dc:Bounds x="322" y="102" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="to-step-line" bpmnElement="to-step">
        <di:waypoint x="118" y="120"/>
        <di:waypoint x="170" y="120"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-done-line" bpmnElement="to-done">
        <di:waypoint x="270" y="120"/>
        <di:waypoint x="322" y="120"/>
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`;

  const TEMPLATES = [
    {
      id: 'flowchart', tag: 'Flowchart', title: 'Distributed API Gateway',
      desc: 'Request lifecycle with edge auth, core workers, event bus, and cache.',
      code: `flowchart LR
    Client([Web / Mobile Client]) -->|HTTPS / TLS 1.3| Edge[Edge API Gateway]
    Edge --> Auth{JWT & Rate Limiter}
    Auth -->|Authorized| Core[Core Orchestrator]
    Auth -.->|401 / 429| Reject([Blocked Response])

    subgraph Services [Distributed Runtime]
        direction TB
        Core --> WorkerA[Stream Processor]
        Core --> WorkerB[Graph Renderer]
        WorkerA --> Queue[(Event Bus)]
    end

    WorkerB --> Cache[(Redis Cache)]
    Queue --> Store[(Postgres Primary)]`
    },
    {
      id: 'sequence', tag: 'Sequence', title: 'OAuth 2.1 + PKCE Handshake',
      desc: 'Client authentication flow with token exchange and refresh rotation.',
      code: `sequenceDiagram
    autonumber
    actor User
    participant App as SPA Client
    participant Auth as Auth Server
    participant API as Resource API

    User->>App: Click Sign In
    App->>App: Generate code_verifier & challenge
    App->>Auth: GET /authorize (code_challenge)
    Auth-->>User: Prompt Login & Consent
    User->>Auth: Authenticate + Approve
    Auth-->>App: Redirect with authorization_code
    App->>Auth: POST /token (code + code_verifier)
    Auth-->>App: access_token + refresh_token
    App->>API: GET /v1/profile (Bearer JWT)
    API-->>App: 200 OK { user }`
    },
    {
      id: 'er', tag: 'ER', title: 'Multi-Tenant SaaS Schema',
      desc: 'Organizations, projects, memberships, diagrams, and version snapshots.',
      code: `erDiagram
    ORGANIZATION ||--o{ MEMBER : employs
    ORGANIZATION ||--o{ PROJECT : owns
    USER ||--o{ MEMBER : belongs_to
    PROJECT ||--o{ DIAGRAM : contains
    DIAGRAM ||--o{ VERSION : snapshots

    ORGANIZATION {
        uuid id PK
        string slug UK
        string plan
        timestamp created_at
    }
    USER {
        uuid id PK
        string email UK
        string full_name
    }
    PROJECT {
        uuid id PK
        uuid org_id FK
        string name
    }
    DIAGRAM {
        uuid id PK
        uuid project_id FK
        string title
        text source_mmd
    }`
    },
    {
      id: 'class', tag: 'Class', title: 'Event-Driven Domain Model',
      desc: 'Abstract entities, aggregates, command handlers, and domain events.',
      code: `classDiagram
    class AggregateRoot {
        <<abstract>>
        +UUID id
        -List~DomainEvent~ events
        +pullEvents() DomainEvent[]
        #record(DomainEvent event)
    }
    class DiagramDocument {
        +String fileName
        +String source
        +Boolean isDirty
        +updateSource(String text)
        +markSaved()
    }
    class RenderPipeline {
        +String theme
        +String look
        +String layout
        +render(String mmd) Promise~SVG~
    }
    class DomainEvent {
        <<interface>>
        +Date occurredAt
        +String type
    }

    AggregateRoot <|-- DiagramDocument
    DiagramDocument o-- DomainEvent
    RenderPipeline ..> DiagramDocument : renders`
    },
    {
      id: 'state', tag: 'State', title: 'Order Fulfillment Lifecycle',
      desc: 'Finite state machine with nested processing and failure recovery.',
      code: `stateDiagram-v2
    [*] --> Draft
    Draft --> PendingPayment : Checkout
    PendingPayment --> Paid : PaymentConfirmed
    PendingPayment --> Cancelled : Timeout

    state Fulfillment {
        [*] --> Picking
        Picking --> Packed : ItemsVerified
        Packed --> Dispatched : CarrierPickup
    }

    Paid --> Fulfillment : StartFulfillment
    Fulfillment --> Delivered : SignatureCaptured
    Delivered --> [*]
    Cancelled --> [*]`
    },
    {
      id: 'architecture', tag: 'Architecture', title: 'Cloud Edge Topology',
      desc: 'Built-in vector icons with groups, services, and storage.',
      code: `architecture-beta
    group edge(cloud)[Edge Network]
    group vpc(server)[Private VPC]

    service user(internet)[Clients]
    service cdn(cloud)[CDN & WAF] in edge
    service api(server)[API Cluster] in vpc
    service db(database)[Primary DB] in vpc
    service blob(disk)[Object Storage] in vpc

    user:R --> L:cdn
    cdn:R --> L:api
    api:B --> T:db
    api:R --> L:blob`
    },
    {
      id: 'kanban', tag: 'Kanban', title: 'Sprint Delivery Board',
      desc: 'Track backlog, active engineering work, review, and shipped tasks.',
      code: `kanban
    Backlog
        b1[Keyboard shortcut cheatsheet]
        b2[Multi-tab workspace state]
    In Progress
        p1[Pan & zoom viewport]
        p2[High-DPI PNG export pipeline]
    Review
        r1[Command palette fuzzy search]
    Done
        d1[Local offline Mermaid bundle]
        d2[File System Access API save/open]`
    },
    {
      id: 'mindmap', tag: 'Mindmap', title: 'System Design Pillars',
      desc: 'Hierarchical map covering reliability, performance, and security.',
      code: `mindmap
    root((System Architecture))
        Reliability
            Circuit Breakers
            Multi-AZ Failover
            Idempotent Retries
        Performance
            Edge Caching
            Read Replicas
            Connection Pooling
        Observability
            Distributed Tracing
            Structured Logs
            SLO Alerting
        Security
            Zero Trust mTLS
            Short-lived JWTs`
    },
    {
      id: 'gantt', tag: 'Gantt', title: 'Product Launch Roadmap',
      desc: 'Phased engineering, QA hardening, and rollout timeline.',
      code: `gantt
    title Q4 Release Schedule
    dateFormat  YYYY-MM-DD
    section Core Platform
        Schema Migration       :done,    des1, 2026-10-01, 7d
        API Gateway v2         :active,  des2, 2026-10-06, 10d
        Streaming Engine       :         des3, after des2, 8d
    section Polish & Launch
        Security Audit         :crit,    sec1, after des2, 6d
        Beta Rollout           :         rel1, after des3, 5d
        General Availability   :milestone, m1, after rel1, 0d`
    },
    {
      id: 'gitgraph', tag: 'Git graph', title: 'Release Branching Flow',
      desc: 'Feature branches, release candidate cut, hotfix, and main tags.',
      code: `gitGraph
    commit id: "init"
    branch develop
    checkout develop
    commit id: "core-engine"
    branch feat/canvas-hud
    checkout feat/canvas-hud
    commit id: "pan-zoom"
    commit id: "png-export"
    checkout develop
    merge feat/canvas-hud
    checkout main
    merge develop tag: "v2.0.0"
    branch hotfix/safari-svg
    commit id: "fix-foreignobj"
    checkout main
    merge hotfix/safari-svg tag: "v2.0.1"`
    },
    {
      id: 'xychart', tag: 'XY chart', title: 'Throughput vs Latency',
      desc: 'Combined bar and line chart comparing weekly request metrics.',
      code: `xychart-beta
    title "API Throughput & P95 Latency"
    x-axis [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
    y-axis "Requests (k)" 0 --> 120
    bar [48, 62, 75, 91, 108, 64, 58]
    line [34, 38, 42, 46, 52, 31, 29]`
    },
    {
      id: 'quadrant', tag: 'Quadrant', title: 'Feature Impact Matrix',
      desc: 'Evaluate features across effort versus user value.',
      code: `quadrantChart
    title Feature Prioritization Matrix
    x-axis Low Effort --> High Effort
    y-axis Low Impact --> High Impact
    quadrant-1 Strategic Bets
    quadrant-2 Quick Wins
    quadrant-3 Low Priority
    quadrant-4 Time Sinks
    Command Palette: [0.28, 0.86]
    Pan & Zoom: [0.34, 0.92]
    PNG 3x Export: [0.42, 0.78]
    ELK Layout Switch: [0.18, 0.74]
    Real-time Collab: [0.85, 0.82]
    Custom Themes: [0.68, 0.55]`
    },
    {
      id: 'pie', tag: 'Pie', title: 'Cloud Spend by Service',
      desc: 'Shares of a monthly bill, with the figures beside the legend.',
      code: `pie showData
    title Monthly Cloud Spend (USD)
    "Compute" : 18400
    "Managed Databases" : 9600
    "Storage" : 7200
    "Data Transfer" : 3900
    "Observability" : 2800`
    },
    {
      id: 'journey', tag: 'Journey', title: 'First Week Onboarding',
      desc: 'A user journey scored step by step, with who takes part in each.',
      code: `journey
    title First Week with the Product
    section Discover
        Read the landing page: 4: Visitor
        Compare the plans: 3: Visitor
    section Sign Up
        Create an account: 4: Visitor
        Verify the email: 2: Visitor
        Invite the team: 3: Admin
    section First Value
        Import a diagram: 4: Admin, Editor
        Share a link: 5: Editor
        Review comments: 4: Editor, Viewer`
    },
    {
      id: 'timeline', tag: 'Timeline', title: 'Platform Milestones',
      desc: 'Years grouped into eras, each with the events that marked it.',
      code: `timeline
    title Platform Milestones
    section Foundations
        2022 : First prototype
             : Closed alpha with 12 teams
        2023 : Public beta
             : Realtime collaboration
    section Growth
        2024 : Enterprise SSO
             : EU data residency
        2025 : Plugin marketplace
    section Scale
        2026 : Multi-region failover
             : One million diagrams a month`
    },
    {
      id: 'sankey', tag: 'Sankey', title: 'Request Traffic Flow',
      desc: 'Where requests come from and where they end up, sized by volume.',
      code: `sankey-beta

Web,Edge CDN,620
Mobile,Edge CDN,410
Partner API,API Gateway,180
Edge CDN,Cache Hit,540
Edge CDN,API Gateway,490
API Gateway,Orders,310
API Gateway,Catalog,280
API Gateway,Rejected,80
Orders,Postgres,310
Catalog,Search Index,280`
    },
    {
      id: 'requirement', tag: 'Requirement', title: 'Checkout Compliance',
      desc: 'Requirements, what satisfies them and what verifies them.',
      code: `requirementDiagram

    requirement card_data_safe {
        id: 1
        text: "Card data never touches our servers."
        risk: high
        verifymethod: inspection
    }

    functionalRequirement hosted_checkout {
        id: 1.1
        text: "Checkout sends card details straight to the processor."
        risk: medium
        verifymethod: test
    }

    performanceRequirement fast_authorisation {
        id: 1.2
        text: "Authorisation answers within 800 ms at p95."
        risk: low
        verifymethod: demonstration
    }

    element hosted_fields {
        type: "component"
    }

    element load_suite {
        type: "test suite"
    }

    card_data_safe - contains -> hosted_checkout
    card_data_safe - contains -> fast_authorisation
    hosted_fields - satisfies -> hosted_checkout
    load_suite - verifies -> fast_authorisation`
    },
    {
      id: 'c4', tag: 'C4', title: 'Ordering Platform Context',
      desc: 'A C4 system context: people, the system’s parts and what it relies on.',
      code: `C4Context
    title System Context for the Ordering Platform

    Person(customer, "Customer", "Buys products online")
    Person(agent, "Support Agent", "Resolves order problems")

    System_Boundary(platform, "Ordering Platform") {
        System(web, "Storefront", "Catalog, cart and checkout")
        System(orders, "Order Service", "Takes and tracks orders")
        SystemDb(db, "Orders Database", "Orders and their history")
    }

    System_Ext(payments, "Payment Processor", "Authorises and captures cards")
    System_Ext(courier, "Courier API", "Books and tracks deliveries")

    Rel(customer, web, "Browses and buys")
    Rel(agent, orders, "Looks up orders")
    Rel(web, orders, "Places orders", "HTTPS/JSON")
    Rel(orders, db, "Reads and writes")
    Rel(orders, payments, "Charges cards", "HTTPS")
    Rel(orders, courier, "Books deliveries", "HTTPS")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")`
    },
    {
      id: 'block', tag: 'Block', title: 'Service Layer Grid',
      desc: 'Blocks placed on a grid of columns, joined by arrows.',
      code: `block-beta
    columns 3
    client(["Web client"]):3
    space:3
    gateway["API gateway"]:3
    space:3
    auth["Auth"] orders["Orders"] catalog["Catalog"]
    space:3
    cache[("Cache")] queue[("Queue")] db[("Postgres")]

    client --> gateway
    gateway --> auth
    gateway --> orders
    gateway --> catalog
    auth --> cache
    orders --> queue
    catalog --> db`
    },
    {
      id: 'packet', tag: 'Packet', title: 'Telemetry Frame Layout',
      desc: 'The fields of a binary frame, bit by bit.',
      code: `packet-beta
    title Telemetry Frame
    0-3: "Version"
    4-7: "Type"
    8-15: "Flags"
    16-31: "Payload Length"
    32-63: "Device ID"
    64-95: "Timestamp (s)"
    96-111: "Sequence"
    112-127: "Checksum"
    128-191: "Payload (variable)"`
    },
    {
      id: 'radar', tag: 'Radar', title: 'Service Maturity Scores',
      desc: 'Two services compared on six axes.',
      code: `radar-beta
    title Service Maturity
    axis rel["Reliability"], perf["Performance"], sec["Security"]
    axis obs["Observability"], docs["Docs"], cost["Cost"]
    curve orders["Orders"]{85, 70, 80, 90, 55, 60}
    curve search["Search"]{65, 90, 60, 70, 75, 80}
    max 100
    min 0
    ticks 4`
    },
    {
      id: 'treemap', tag: 'Treemap', title: 'Codebase by Lines',
      desc: 'Nested rectangles sized by value: where the lines of a codebase are.',
      code: `treemap-beta
"Repository"
    "Frontend"
        "Components": 4200
        "Pages": 2600
        "Styles": 1800
    "Backend"
        "API": 3900
        "Jobs": 2100
        "Database": 1700
    "Shared"
        "Types": 1200
        "Utilities": 900
    "Tests"
        "Unit": 2400
        "End to end": 1500`
    },
    {
      id: 'venn', tag: 'Venn', title: 'Who Ships a Feature',
      desc: 'Three sets sized by weight, with a label on each overlap.',
      code: `venn
    title "Who Ships a Feature"
    set Design["Design"]:14
    set Engineering["Engineering"]:18
    set Product["Product"]:12
    union Design,Engineering["Prototypes"]:4
    union Engineering,Product["Roadmap"]:4
    union Design,Product["Research"]:3
    union Design,Engineering,Product["Launch"]:2`
    },
    {
      id: 'ishikawa', tag: 'Ishikawa', title: 'Why Checkout Is Slow',
      desc: 'A fishbone: one problem, and its causes grouped by where they come from.',
      code: `ishikawa
    Checkout is slow
    Code
        N+1 queries
        Unbatched tax calls
        Large JavaScript bundle
    Infrastructure
        Cold starts
        Undersized database
        No CDN for assets
    Third parties
        Payment API latency
        Fraud check timeouts
    Process
        No performance budget
        Load tests skipped`
    },
    {
      id: 'treeview', tag: 'Tree view', title: 'Project Layout',
      desc: 'Folders and files as a tree, with notes and a highlighted file.',
      code: `treeView
    storefront/
        src/
            components/
                Cart.tsx :::highlight ## the cart drawer
                Checkout.tsx
            api/
                orders.ts ## order endpoints
                payments.ts
            index.ts ## entry point
        tests/
            checkout.spec.ts
        package.json
        README.md`
    },
    {
      id: 'wardley', tag: 'Wardley', title: 'Online Store Value Chain',
      desc: 'A Wardley map: what the customer needs, placed by how evolved each part is.',
      code: `wardley
title Online Store Value Chain

evolution Genesis@0.25 -> Custom@0.5 -> Product@0.75 -> Commodity@1.0

anchor Shopper [0.95, 0.70]

component Storefront [0.82, 0.62]
component Recommendations [0.70, 0.22] (build)
component Checkout [0.68, 0.58]
component Catalog [0.52, 0.45]
component Payments [0.50, 0.82] (buy)
component Hosting [0.20, 0.92] (market)

Shopper -> Storefront
Storefront -> Recommendations
Storefront -> Checkout
Storefront -> Catalog
Checkout -> Payments
Recommendations -> Catalog
Catalog -> Hosting
Payments -> Hosting

evolve Recommendations 0.45

note "Recommendations are where we differ" [0.86, 0.05]`
    },
    {
      id: 'usecase', tag: 'Use case', title: 'Help Desk Use Cases',
      desc: 'Actors, the system’s boundary and the cases inside it, with includes.',
      code: `usecase
direction LR
actor Customer("Customer")
actor Agent("Support agent")
actor Billing("Billing system")
systemBoundary desk["Help Desk"]
    Open("Open a ticket")
    Track("Track a ticket")
    Reply("Reply to a ticket")
    Refund("Issue a refund")
    Verify("Verify the account")
end
Customer --> Open
Customer --> Track
Agent --> Reply
Agent --> Refund
Open ..> : include Verify
Refund ..> : include Verify
Refund --> Billing`
    },
    {
      id: 'eventmodeling', tag: 'Event model', title: 'Cart to Payment',
      desc: 'An event model: screens, commands, events and read models along a timeline.',
      code: `eventmodeling

tf 01 ui CartScreen
tf 02 cmd AddItem [[AddItem]]
tf 03 evt ItemAdded [[ItemAdded]]
tf 04 rmo CartSummary
tf 05 ui CheckoutScreen
tf 06 cmd PlaceOrder
tf 07 evt OrderPlaced
tf 08 pcr PaymentProcessor
tf 09 cmd ChargeCard
tf 10 evt CardCharged

data AddItem {
  sku: 'KB-75'
  quantity: 1
}

data ItemAdded {
  sku: string
  quantity: number
  price: number
}`
    },
    {
      id: 'swimlane', tag: 'Swimlane', title: 'Expense Approval',
      desc: 'A flowchart in lanes, one for each role that takes a step.',
      code: `swimlane LR
    subgraph Employee
        submit[Submit expense]
        fix[Add the receipt]
        paid([Reimbursed])
    end

    subgraph Manager
        review{Within policy?}
        approve[Approve]
    end

    subgraph Finance
        audit[Audit the claim]
        pay[Schedule payment]
    end

    submit --> review
    review -->|Yes| approve
    review -->|No| fix
    fix --> review
    approve --> audit
    audit --> pay
    pay --> paid`
    },
    {
      id: 'railroad', tag: 'Railroad', title: 'Version Number Grammar',
      desc: 'A grammar written in EBNF, drawn as railroad tracks, rule by rule.',
      code: `railroad-ebnf
title "Semantic Version"

version = core [ "-" prerelease ] [ "+" build ] ;
core = number "." number "." number ;
prerelease = identifier ( "." identifier )* ;
build = identifier ( "." identifier )* ;
identifier = ( letter | digit | "-" )+ ;
number = "0" | nonzero digit* ;`
    },
    {
      id: 'cynefin', tag: 'Cynefin', title: 'Where the Work Belongs',
      desc: 'Work sorted into the five Cynefin domains, with the moves between them.',
      code: `cynefin
    title Where the Work Belongs

    complex
        "New pricing model"
        "Onboarding redesign"

    complicated
        "Database migration"
        "Tax rules per country"

    clear
        "Password reset"
        "Invoice export"

    chaotic
        "Checkout outage"

    confusion
        "Unexplained churn"

    chaotic --> complex : "Stabilised"
    complicated --> clear : "Runbook written"`
    },
    {
      id: 'drawio-flow', tag: 'Flowchart', kind: 'drawio', title: 'Checkout Flow',
      desc: 'A flowchart with decisions, and a second page for the legend.',
      code: `<mxfile host="allograph">
  <diagram id="checkout" name="Checkout">
    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="cart" value="Cart ready" style="ellipse;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
          <mxGeometry x="40" y="60" width="110" height="60" as="geometry" />
        </mxCell>
        <mxCell id="validate" value="Validate cart" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="210" y="60" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="stock" value="In stock?" style="rhombus;whiteSpace=wrap;html=1;fillColor=#fff2cc;strokeColor=#d6b656;" vertex="1" parent="1">
          <mxGeometry x="410" y="40" width="120" height="100" as="geometry" />
        </mxCell>
        <mxCell id="charge" value="Charge card" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="590" y="60" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="paid" value="Paid?" style="rhombus;whiteSpace=wrap;html=1;fillColor=#fff2cc;strokeColor=#d6b656;" vertex="1" parent="1">
          <mxGeometry x="790" y="40" width="120" height="100" as="geometry" />
        </mxCell>
        <mxCell id="ship" value="Ship order" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
          <mxGeometry x="970" y="60" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="backorder" value="Offer back-order" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#ffe6cc;strokeColor=#d79b00;" vertex="1" parent="1">
          <mxGeometry x="400" y="220" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="retry" value="Ask for another card" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f8cecc;strokeColor=#b85450;" vertex="1" parent="1">
          <mxGeometry x="780" y="220" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="confirmed" value="Order confirmed" style="rounded=1;whiteSpace=wrap;html=1;arcSize=50;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
          <mxGeometry x="970" y="220" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="f1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="cart" target="validate">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="validate" target="stock">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f3" value="Yes" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;labelBackgroundColor=default;" edge="1" parent="1" source="stock" target="charge">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f4" value="No" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;labelBackgroundColor=default;" edge="1" parent="1" source="stock" target="backorder">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f5" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="charge" target="paid">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f6" value="Yes" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;labelBackgroundColor=default;" edge="1" parent="1" source="paid" target="ship">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f7" value="No" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;labelBackgroundColor=default;" edge="1" parent="1" source="paid" target="retry">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f8" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;dashed=1;exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=0.5;entryY=1;entryDx=0;entryDy=0;" edge="1" parent="1" source="retry" target="charge">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="f9" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="ship" target="confirmed">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
  <diagram id="legend" name="Legend">
    <mxGraphModel dx="800" dy="600" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="k1" value="Step" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="40" y="40" width="120" height="40" as="geometry" />
        </mxCell>
        <mxCell id="k2" value="Question" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fff2cc;strokeColor=#d6b656;" vertex="1" parent="1">
          <mxGeometry x="40" y="100" width="120" height="40" as="geometry" />
        </mxCell>
        <mxCell id="k3" value="Good outcome" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
          <mxGeometry x="40" y="160" width="120" height="40" as="geometry" />
        </mxCell>
        <mxCell id="k4" value="Needs the customer" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f8cecc;strokeColor=#b85450;" vertex="1" parent="1">
          <mxGeometry x="40" y="220" width="120" height="40" as="geometry" />
        </mxCell>
        <mxCell id="k5" value="This file has two pages. Their tabs are below the drawing." style="shape=note;whiteSpace=wrap;html=1;backgroundOutline=1;size=14;align=left;spacingLeft=10;spacingRight=10;" vertex="1" parent="1">
          <mxGeometry x="200" y="40" width="200" height="100" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
    },
    {
      id: 'drawio-aws', tag: 'Architecture', kind: 'drawio', title: 'Three-Tier App on AWS',
      desc: 'Stencil icons: CDN, load balancer, web servers and a database in a VPC.',
      code: `<mxfile host="allograph">
  <diagram id="aws" name="Three tiers">
    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="users" value="Customers" style="sketch=0;outlineConnect=0;fontColor=#232F3E;gradientColor=none;fillColor=#232F3D;strokeColor=none;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.users;" vertex="1" parent="1">
          <mxGeometry x="40" y="161" width="78" height="78" as="geometry" />
        </mxCell>
        <mxCell id="cdn" value="CloudFront" style="sketch=0;points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;fontColor=#232F3E;strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;fillColor=#8C4FFF;resIcon=mxgraph.aws4.cloudfront;" vertex="1" parent="1">
          <mxGeometry x="200" y="161" width="78" height="78" as="geometry" />
        </mxCell>
        <mxCell id="assets" value="Static assets" style="sketch=0;points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;fontColor=#232F3E;strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;fillColor=#7AA116;resIcon=mxgraph.aws4.s3;" vertex="1" parent="1">
          <mxGeometry x="200" y="341" width="78" height="78" as="geometry" />
        </mxCell>
        <mxCell id="vpc" value="VPC" style="points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;fontSize=12;fontStyle=0;container=1;pointerEvents=0;collapsible=0;recursiveResize=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_vpc2;strokeColor=#8C4FFF;fillColor=none;verticalAlign=top;align=left;spacingLeft=30;fontColor=#AAB7B8;dashed=0;" vertex="1" parent="1">
          <mxGeometry x="360" y="40" width="540" height="320" as="geometry" />
        </mxCell>
        <mxCell id="alb" value="Load balancer" style="sketch=0;points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;fontColor=#232F3E;strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;fillColor=#8C4FFF;resIcon=mxgraph.aws4.elastic_load_balancing;" vertex="1" parent="vpc">
          <mxGeometry x="50" y="121" width="78" height="78" as="geometry" />
        </mxCell>
        <mxCell id="web1" value="Web server A" style="sketch=0;points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;fontColor=#232F3E;strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;fillColor=#ED7100;resIcon=mxgraph.aws4.ec2;" vertex="1" parent="vpc">
          <mxGeometry x="230" y="41" width="78" height="78" as="geometry" />
        </mxCell>
        <mxCell id="web2" value="Web server B" style="sketch=0;points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;fontColor=#232F3E;strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;fillColor=#ED7100;resIcon=mxgraph.aws4.ec2;" vertex="1" parent="vpc">
          <mxGeometry x="230" y="201" width="78" height="78" as="geometry" />
        </mxCell>
        <mxCell id="db" value="Database" style="sketch=0;points=[[0,0,0],[0.25,0,0],[0.5,0,0],[0.75,0,0],[1,0,0],[0,1,0],[0.25,1,0],[0.5,1,0],[0.75,1,0],[1,1,0],[0,0.25,0],[0,0.5,0],[0,0.75,0],[1,0.25,0],[1,0.5,0],[1,0.75,0]];outlineConnect=0;fontColor=#232F3E;strokeColor=#ffffff;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize=12;fontStyle=0;aspect=fixed;shape=mxgraph.aws4.resourceIcon;fillColor=#C925D1;resIcon=mxgraph.aws4.rds;" vertex="1" parent="vpc">
          <mxGeometry x="410" y="121" width="78" height="78" as="geometry" />
        </mxCell>
        <mxCell id="a1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#545B64;" edge="1" parent="1" source="users" target="cdn">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="a2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#545B64;" edge="1" parent="1" source="cdn" target="alb">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="a3" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#545B64;dashed=1;" edge="1" parent="1" source="cdn" target="assets">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="a4" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#545B64;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="alb" target="web1">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="a5" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#545B64;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="alb" target="web2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="a6" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#545B64;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.25;entryDx=0;entryDy=0;" edge="1" parent="1" source="web1" target="db">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="a7" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#545B64;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.75;entryDx=0;entryDy=0;" edge="1" parent="1" source="web2" target="db">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
    },
    {
      id: 'drawio-swimlanes', tag: 'Swimlanes', kind: 'drawio', title: 'Support Ticket Handoff',
      desc: 'A pool with a lane for each team, and steps that cross from lane to lane.',
      code: `<mxfile host="allograph">
  <diagram id="lanes" name="Ticket handoff">
    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="pool" value="Support ticket" style="swimlane;html=1;horizontal=0;startSize=30;collapsible=0;" vertex="1" parent="1">
          <mxGeometry x="40" y="40" width="900" height="390" as="geometry" />
        </mxCell>
        <mxCell id="customer" value="Customer" style="swimlane;html=1;horizontal=0;startSize=30;collapsible=0;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="pool">
          <mxGeometry x="30" width="870" height="130" as="geometry" />
        </mxCell>
        <mxCell id="support" value="Support" style="swimlane;html=1;horizontal=0;startSize=30;collapsible=0;fillColor=#fff2cc;strokeColor=#d6b656;" vertex="1" parent="pool">
          <mxGeometry x="30" y="130" width="870" height="130" as="geometry" />
        </mxCell>
        <mxCell id="engineering" value="Engineering" style="swimlane;html=1;horizontal=0;startSize=30;collapsible=0;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="pool">
          <mxGeometry x="30" y="260" width="870" height="130" as="geometry" />
        </mxCell>
        <mxCell id="report" value="Reports a problem" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="customer">
          <mxGeometry x="60" y="35" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="confirm" value="Confirms it works" style="rounded=1;whiteSpace=wrap;html=1;arcSize=50;" vertex="1" parent="customer">
          <mxGeometry x="690" y="35" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="triage" value="Triage the ticket" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="support">
          <mxGeometry x="60" y="35" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="known" value="Known issue?" style="rhombus;whiteSpace=wrap;html=1;" vertex="1" parent="support">
          <mxGeometry x="260" y="20" width="120" height="90" as="geometry" />
        </mxCell>
        <mxCell id="workaround" value="Send the workaround" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="support">
          <mxGeometry x="470" y="35" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="reproduce" value="Reproduce it" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="engineering">
          <mxGeometry x="250" y="35" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="fix" value="Ship a fix" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="engineering">
          <mxGeometry x="470" y="35" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="s1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="report" target="triage">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="s2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="triage" target="known">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="s3" value="Yes" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;labelBackgroundColor=default;" edge="1" parent="1" source="known" target="workaround">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="s4" value="No" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;labelBackgroundColor=default;" edge="1" parent="1" source="known" target="reproduce">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="s5" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="reproduce" target="fix">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="s6" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0.25;entryY=1;entryDx=0;entryDy=0;" edge="1" parent="1" source="workaround" target="confirm">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="s7" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0.75;entryY=1;entryDx=0;entryDy=0;" edge="1" parent="1" source="fix" target="confirm">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
    },
    {
      id: 'drawio-org', tag: 'Org chart', kind: 'drawio', title: 'Product Team',
      desc: 'Who reports to whom, in three levels, with formatted labels.',
      code: `<mxfile host="allograph">
  <diagram id="org" name="Team">
    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="head" value="&lt;b&gt;Head of Product&lt;/b&gt;&lt;br&gt;Roadmap and pricing" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#e1d5e7;strokeColor=#9673a6;" vertex="1" parent="1">
          <mxGeometry x="420" y="40" width="180" height="60" as="geometry" />
        </mxCell>
        <mxCell id="design" value="&lt;b&gt;Design Lead&lt;/b&gt;&lt;br&gt;Interface and brand" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="110" y="170" width="180" height="60" as="geometry" />
        </mxCell>
        <mxCell id="eng" value="&lt;b&gt;Engineering Lead&lt;/b&gt;&lt;br&gt;Delivery and quality" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="420" y="170" width="180" height="60" as="geometry" />
        </mxCell>
        <mxCell id="research" value="&lt;b&gt;Research Lead&lt;/b&gt;&lt;br&gt;Interviews and data" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="730" y="170" width="180" height="60" as="geometry" />
        </mxCell>
        <mxCell id="d1" value="Product Designer" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="50" y="300" width="140" height="50" as="geometry" />
        </mxCell>
        <mxCell id="d2" value="Brand Designer" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="210" y="300" width="140" height="50" as="geometry" />
        </mxCell>
        <mxCell id="e1" value="Frontend Engineer" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="360" y="300" width="140" height="50" as="geometry" />
        </mxCell>
        <mxCell id="e2" value="Backend Engineer" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="520" y="300" width="140" height="50" as="geometry" />
        </mxCell>
        <mxCell id="r1" value="Data Analyst" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1">
          <mxGeometry x="750" y="300" width="140" height="50" as="geometry" />
        </mxCell>
        <mxCell id="o1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="head" target="design">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="o2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="head" target="eng">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="o3" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="head" target="research">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="o4" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="design" target="d1">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="o5" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="design" target="d2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="o6" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="eng" target="e1">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="o7" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="eng" target="e2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="o8" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;" edge="1" parent="1" source="research" target="r1">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
    },
    {
      id: 'drawio-tables', tag: 'Entities', kind: 'drawio', title: 'Blog Schema',
      desc: 'Tables with a row for each column, and relations drawn from row to row.',
      code: `<mxfile host="allograph">
  <diagram id="schema" name="Schema">
    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="authors" value="authors" style="swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=30;horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
          <mxGeometry x="40" y="60" width="180" height="108" as="geometry" />
        </mxCell>
        <mxCell id="authors-id" value="id (PK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="authors">
          <mxGeometry y="30" width="180" height="26" as="geometry" />
        </mxCell>
        <mxCell id="authors-name" value="name" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="authors">
          <mxGeometry y="56" width="180" height="26" as="geometry" />
        </mxCell>
        <mxCell id="authors-email" value="email" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="authors">
          <mxGeometry y="82" width="180" height="26" as="geometry" />
        </mxCell>
        <mxCell id="posts" value="posts" style="swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=30;horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
          <mxGeometry x="330" y="40" width="200" height="134" as="geometry" />
        </mxCell>
        <mxCell id="posts-id" value="id (PK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="posts">
          <mxGeometry y="30" width="200" height="26" as="geometry" />
        </mxCell>
        <mxCell id="posts-author" value="author_id (FK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="posts">
          <mxGeometry y="56" width="200" height="26" as="geometry" />
        </mxCell>
        <mxCell id="posts-title" value="title" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="posts">
          <mxGeometry y="82" width="200" height="26" as="geometry" />
        </mxCell>
        <mxCell id="posts-published" value="published_at" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="posts">
          <mxGeometry y="108" width="200" height="26" as="geometry" />
        </mxCell>
        <mxCell id="comments" value="comments" style="swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=30;horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;whiteSpace=wrap;html=1;fillColor=#fff2cc;strokeColor=#d6b656;" vertex="1" parent="1">
          <mxGeometry x="640" y="40" width="190" height="108" as="geometry" />
        </mxCell>
        <mxCell id="comments-id" value="id (PK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="comments">
          <mxGeometry y="30" width="190" height="26" as="geometry" />
        </mxCell>
        <mxCell id="comments-post" value="post_id (FK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="comments">
          <mxGeometry y="56" width="190" height="26" as="geometry" />
        </mxCell>
        <mxCell id="comments-body" value="body" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="comments">
          <mxGeometry y="82" width="190" height="26" as="geometry" />
        </mxCell>
        <mxCell id="tags" value="tags" style="swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=30;horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;whiteSpace=wrap;html=1;fillColor=#e1d5e7;strokeColor=#9673a6;" vertex="1" parent="1">
          <mxGeometry x="40" y="260" width="180" height="82" as="geometry" />
        </mxCell>
        <mxCell id="tags-id" value="id (PK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="tags">
          <mxGeometry y="30" width="180" height="26" as="geometry" />
        </mxCell>
        <mxCell id="tags-label" value="label" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="tags">
          <mxGeometry y="56" width="180" height="26" as="geometry" />
        </mxCell>
        <mxCell id="links" value="post_tags" style="swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=30;horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;whiteSpace=wrap;html=1;fillColor=#f5f5f5;strokeColor=#666666;fontColor=#333333;" vertex="1" parent="1">
          <mxGeometry x="640" y="260" width="190" height="82" as="geometry" />
        </mxCell>
        <mxCell id="links-post" value="post_id (FK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="links">
          <mxGeometry y="30" width="190" height="26" as="geometry" />
        </mxCell>
        <mxCell id="links-tag" value="tag_id (FK)" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=10;spacingRight=6;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;" vertex="1" parent="links">
          <mxGeometry y="56" width="190" height="26" as="geometry" />
        </mxCell>
        <mxCell id="t1" style="edgeStyle=entityRelationEdgeStyle;rounded=1;html=1;startArrow=ERmandOne;startFill=0;endArrow=ERzeroToMany;endFill=0;" edge="1" parent="1" source="authors-id" target="posts-author">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="t2" style="edgeStyle=entityRelationEdgeStyle;rounded=1;html=1;startArrow=ERmandOne;startFill=0;endArrow=ERzeroToMany;endFill=0;" edge="1" parent="1" source="posts-id" target="comments-post">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="t3" style="edgeStyle=entityRelationEdgeStyle;rounded=1;html=1;startArrow=ERmandOne;startFill=0;endArrow=ERzeroToMany;endFill=0;" edge="1" parent="1" source="posts-id" target="links-post">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="t4" style="edgeStyle=entityRelationEdgeStyle;rounded=1;html=1;startArrow=ERmandOne;startFill=0;endArrow=ERzeroToMany;endFill=0;" edge="1" parent="1" source="tags-id" target="links-tag">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
    },
    {
      id: 'drawio-kubernetes', tag: 'Kubernetes', kind: 'drawio', title: 'Web App on Kubernetes',
      desc: 'Stencil icons: an ingress, a service and the pods a deployment keeps running.',
      code: `<mxfile host="allograph">
  <diagram id="k8s" name="Cluster">
    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="visitor" value="Visitors" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=user;" vertex="1" parent="1">
          <mxGeometry x="40" y="176" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="ns" value="namespace: shop" style="rounded=1;whiteSpace=wrap;html=1;arcSize=4;dashed=1;fillColor=none;strokeColor=#2875E2;fontColor=#2875E2;verticalAlign=top;align=left;spacingLeft=12;spacingTop=4;container=1;collapsible=0;" vertex="1" parent="1">
          <mxGeometry x="170" y="40" width="760" height="340" as="geometry" />
        </mxCell>
        <mxCell id="ing" value="Ingress" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=ing;" vertex="1" parent="ns">
          <mxGeometry x="50" y="136" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="svc" value="Service" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=svc;" vertex="1" parent="ns">
          <mxGeometry x="200" y="136" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="pod1" value="Pod" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=pod;" vertex="1" parent="ns">
          <mxGeometry x="380" y="36" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="pod2" value="Pod" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=pod;" vertex="1" parent="ns">
          <mxGeometry x="380" y="136" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="pod3" value="Pod" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=pod;" vertex="1" parent="ns">
          <mxGeometry x="380" y="236" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="deploy" value="Deployment" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=deploy;" vertex="1" parent="ns">
          <mxGeometry x="530" y="136" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="hpa" value="Autoscaler" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=hpa;" vertex="1" parent="ns">
          <mxGeometry x="660" y="206" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="cm" value="ConfigMap" style="sketch=0;html=1;dashed=0;whiteSpace=wrap;fillColor=#2875E2;strokeColor=#ffffff;verticalLabelPosition=bottom;verticalAlign=top;align=center;shape=mxgraph.kubernetes.icon;prIcon=cm;" vertex="1" parent="ns">
          <mxGeometry x="660" y="66" width="50" height="48" as="geometry" />
        </mxCell>
        <mxCell id="k1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="visitor" target="ing">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="ing" target="svc">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k3" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="svc" target="pod1">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k4" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="svc" target="pod2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k5" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="svc" target="pod3">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k6" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;dashed=1;exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="deploy" target="pod1">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k7" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;dashed=1;exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="deploy" target="pod2">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k8" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;dashed=1;exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;" edge="1" parent="1" source="deploy" target="pod3">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k9" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;dashed=1;exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.75;entryDx=0;entryDy=0;" edge="1" parent="1" source="hpa" target="deploy">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="k10" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;dashed=1;exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.25;entryDx=0;entryDy=0;" edge="1" parent="1" source="cm" target="deploy">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
    },
    {
      id: 'drawio-archimate4', tag: 'ArchiMate 4', kind: 'drawio', title: 'Order Handling in ArchiMate 4',
      desc: 'draw.io’s ArchiMate 4 shapes: the role, process, service and event that every domain now shares, each marked with its domain’s letter.',
      code: `<mxfile host="allograph">
  <diagram id="archimate4" name="Order handling">
    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="customer" value="Customer" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#EDD779;shape=mxgraph.archimate4.element;appType=actor;archiType=square;archiDomain=business;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="40" y="40" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="ordering" value="Ordering" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#E5DFD3;shape=mxgraph.archimate4.element;appType=serv;archiType=rounded;archiDomain=common;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="270" y="40" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="received" value="Order received" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#E5DFD3;shape=mxgraph.archimate4.element;appType=event;archiType=rounded;archiDomain=common;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="500" y="160" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="desk" value="Order desk" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#E5DFD3;shape=mxgraph.archimate4.element;appType=role;archiType=square;archiDomain=common;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="40" y="160" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="handle" value="Handle an order" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#E5DFD3;shape=mxgraph.archimate4.element;appType=proc;archiType=rounded;archiDomain=common;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="270" y="160" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="scanner" value="Warehouse scanner" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#BCD9AE;shape=mxgraph.archimate4.element;appType=device;archiType=square;archiDomain=technology;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="40" y="280" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="app" value="Order app" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#B0D0D9;shape=mxgraph.archimate4.element;appType=comp;archiType=square;archiDomain=application;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="270" y="280" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="record" value="Order record" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#B0D0D9;shape=mxgraph.archimate4.element;appType=passive;archiType=square;archiDomain=application;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="500" y="280" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="cluster" value="App cluster" style="html=1;outlineConnect=0;whiteSpace=wrap;fillColor=#BCD9AE;shape=mxgraph.archimate4.element;appType=node;archiType=square;archiDomain=technology;archiBadge=1;" vertex="1" parent="1">
          <mxGeometry x="270" y="400" width="150" height="65" as="geometry" />
        </mxCell>
        <mxCell id="serves-customer" style="html=1;rounded=0;endArrow=open;endFill=0;" edge="1" parent="1" source="ordering" target="customer">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="realizes-service" style="html=1;rounded=0;endArrow=block;endFill=0;endSize=9;dashed=1;dashPattern=6 4;" edge="1" parent="1" source="handle" target="ordering">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="triggers" style="html=1;rounded=0;endArrow=block;endFill=1;" edge="1" parent="1" source="received" target="handle">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="assigned" style="html=1;rounded=0;startArrow=oval;startFill=1;startSize=5;endArrow=block;endFill=1;" edge="1" parent="1" source="desk" target="handle">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="serves-process" style="html=1;rounded=0;endArrow=open;endFill=0;" edge="1" parent="1" source="app" target="handle">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="keeps-record" style="html=1;rounded=0;startArrow=open;startFill=0;endArrow=open;endFill=0;dashed=1;dashPattern=1 4;" edge="1" parent="1" source="app" target="record">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="serves-app" style="html=1;rounded=0;endArrow=open;endFill=0;" edge="1" parent="1" source="scanner" target="app">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
        <mxCell id="runs-app" style="html=1;rounded=0;endArrow=open;endFill=0;" edge="1" parent="1" source="cluster" target="app">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
    },
    {
      id: 'plantuml-sequence', tag: 'Sequence', kind: 'plantuml', title: 'Checkout Sequence',
      desc: 'An order placed, paid for and confirmed, with a failure branch.',
      code: `@startuml
title Placing an order

actor Customer
participant "Web shop" as Shop
participant "Payment service" as Pay
database Orders

Customer -> Shop : Check out the cart
activate Shop
Shop -> Orders : Save the order as a draft
Shop -> Pay : Charge the card
activate Pay

alt the card is accepted
  Pay --> Shop : Receipt
  Shop -> Orders : Mark the order as paid
  Shop --> Customer : Confirmation
else the card is declined
  Pay --> Shop : Reason
  deactivate Pay
  Shop --> Customer : Ask for another card
end
deactivate Shop
@enduml`
    },
    {
      id: 'plantuml-class', tag: 'Class', kind: 'plantuml', title: 'Ordering Model',
      desc: 'Customers, orders, their lines and the ways to pay.',
      code: `@startuml
title Ordering

class Customer {
  +id: UUID
  +name: String
  +placeOrder(cart: Cart): Order
}

class Order {
  +id: UUID
  +status: Status
  +total(): Money
}

class OrderLine {
  +quantity: int
  +price: Money
}

class Product {
  +sku: String
  +name: String
}

enum Status {
  DRAFT
  PAID
  SHIPPED
}

interface Payment {
  +charge(amount: Money): Receipt
}

class CardPayment
class Invoice

Customer "1" --> "*" Order : places
Order "1" *-- "1..*" OrderLine
OrderLine "*" --> "1" Product
Order --> Status
Order ..> Payment : uses
Payment <|.. CardPayment
Payment <|.. Invoice
@enduml`
    },
    {
      id: 'plantuml-usecase', tag: 'Use case', kind: 'plantuml', title: 'Library Use Cases',
      desc: 'Actors and what each can do, with one case that includes another.',
      code: `@startuml
title Library: Use Cases
left to right direction

actor Member
actor Librarian
actor "Payment Provider" as Provider

rectangle "Library System" {
  usecase "Search the catalogue" as Search
  usecase "Borrow a book" as Borrow
  usecase "Reserve a title" as Reserve
  usecase "Return a book" as Return
  usecase "Add a new title" as Add
  usecase "Pay a late fee" as Fee
}

Member --> Search
Member --> Borrow
Member --> Reserve
Member --> Return
Librarian --> Return
Librarian --> Add
Borrow .> Search : <<include>>
Return <.. Fee : <<extend>>
Fee --> Provider
@enduml`
    },
    {
      id: 'plantuml-activity', tag: 'Activity', kind: 'plantuml', title: 'Pull Request Flow',
      desc: 'Steps, checks that run in parallel, a decision and a loop.',
      code: `@startuml
title Pull Request: From Push to Merge
start
:Push a branch;
:Open a pull request;
repeat
  fork
    :Run unit tests;
  fork again
    :Lint and type-check;
  fork again
    :Build a preview;
  end fork
  if (Checks pass?) then (yes)
    :Request a review;
  else (no)
    :Fix the failures;
  endif
repeat while (Approved?) is (not yet) not (approved)
:Squash and merge;
stop
@enduml`
    },
    {
      id: 'plantuml-component', tag: 'Component', kind: 'plantuml', title: 'Storefront Components',
      desc: 'Components in packages, with the database, queue and cloud they talk to.',
      code: `@startuml
title Storefront: Components

package "Web" {
  [Storefront UI] as UI
  [Checkout] as Checkout
}

package "Services" {
  [Catalog API] as Catalog
  [Order API] as Orders
  [Payment Adapter] as Adapter
}

database "Postgres" as DB
queue "Events" as Bus
cloud "Payment Processor" as Processor

UI --> Catalog : REST
UI --> Checkout
Checkout --> Orders : REST
Orders --> Adapter
Adapter --> Processor : HTTPS
Catalog --> DB
Orders --> DB
Orders ..> Bus : OrderPlaced
@enduml`
    },
    {
      id: 'plantuml-state', tag: 'State', kind: 'plantuml', title: 'Subscription States',
      desc: 'A state machine with a state that has states of its own.',
      code: `@startuml
title Subscription: States

[*] --> Trial
Trial --> Active : card added
Trial --> Expired : 14 days pass

state Active {
  [*] --> Current
  Current --> PastDue : payment fails
  PastDue --> Current : payment succeeds
}

Active --> Paused : pause
Paused --> Active : resume
Active --> Cancelled : cancel or 3 failed retries
Expired --> [*]
Cancelled --> [*]
@enduml`
    },
    {
      id: 'plantuml-entities', tag: 'Entities', kind: 'plantuml', title: 'Blog Entities',
      desc: 'Tables with their keys, joined by crow’s-foot relations.',
      code: `@startuml
title Blog: Entities
hide circle

entity "Author" as author {
  * id : uuid <<PK>>
  --
  * name : text
  email : text
}

entity "Post" as post {
  * id : uuid <<PK>>
  --
  * author_id : uuid <<FK>>
  * title : text
  published_at : timestamp
}

entity "Comment" as comment {
  * id : uuid <<PK>>
  --
  * post_id : uuid <<FK>>
  * body : text
}

entity "Tag" as tag {
  * id : uuid <<PK>>
  --
  * label : text
}

author ||--o{ post : writes
post ||--o{ comment : receives
post }o--o{ tag : labelled
@enduml`
    },
    {
      id: 'plantuml-mindmap', tag: 'Mind map', kind: 'plantuml', title: 'Launch Plan',
      desc: 'A mind map with branches on both sides of its root.',
      code: `@startmindmap
title Launch Plan
* Launch
** Product
*** Pricing page
*** Onboarding tour
*** Billing
** Engineering
*** Load tests
*** Rollback plan
*** Status page

left side

** Marketing
*** Announcement post
*** Launch video
** Support
*** Help articles
*** Canned replies
@endmindmap`
    },
    {
      id: 'plantuml-gantt', tag: 'Gantt', kind: 'plantuml', title: 'Release Schedule',
      desc: 'Tasks with lengths, what each waits for, closed weekends and a milestone.',
      code: `@startgantt
title Release 2.0
project starts 2026-03-02
saturday are closed
sunday are closed

[Design] lasts 5 days
[Build the API] lasts 8 days
[Build the UI] lasts 8 days
[Test] lasts 5 days

[Build the API] starts at [Design]'s end
[Build the UI] starts at [Design]'s end
[Test] starts at [Build the API]'s end
[Launch] happens at [Test]'s end
@endgantt`
    },
    {
      id: 'plantuml-json', tag: 'JSON', kind: 'plantuml', title: 'Order as JSON',
      desc: 'A JSON document drawn as nested tables.',
      code: `@startjson
title An Order
{
  "id": "ord_8141",
  "status": "paid",
  "customer": { "name": "Ada Okafor", "tier": "gold" },
  "lines": [
    { "sku": "KB-75", "qty": 1, "price": 129.00 },
    { "sku": "CBL-USB-C", "qty": 2, "price": 9.50 }
  ],
  "shipping": { "method": "express", "tracked": true },
  "notes": null
}
@endjson`
    },
    {
      id: 'plantuml-c4-context', tag: 'C4 context', kind: 'plantuml', title: 'Shop in its Context',
      desc: 'A system, the people who use it and the systems it leans on, with the C4 library of PlantUML’s standard library.',
      code: `@startuml
!include <C4/C4_Context>
title Web shop: system context

Person(customer, "Customer", "Buys goods and tracks orders")
Person(clerk, "Warehouse clerk", "Picks and packs orders")
System(shop, "Web shop", "Shows the catalogue, takes orders and payments")
System_Ext(pay, "Payment provider", "Charges cards")
System_Ext(courier, "Courier", "Collects and delivers parcels")
System_Ext(mail, "Mail service", "Sends order confirmations")

Rel(customer, shop, "Shops with")
Rel(clerk, shop, "Sees what to pack in")
Rel(shop, pay, "Charges through")
Rel(shop, courier, "Books deliveries with")
Rel(shop, mail, "Sends mail through")
Rel(mail, customer, "Delivers confirmations to")
SHOW_LEGEND()
@enduml`
    },
    {
      id: 'plantuml-c4-container', tag: 'C4 containers', kind: 'plantuml', title: 'Shop Containers',
      desc: 'The same system one level down: the applications and stores inside it, and what they say to one another.',
      code: `@startuml
!include <C4/C4_Container>
title Web shop: containers

Person(customer, "Customer", "Buys goods and tracks orders")
System_Boundary(shop, "Web shop") {
  Container(web, "Storefront", "React", "Shows the catalogue and takes orders")
  Container(api, "Order API", "Kotlin", "Places and tracks orders")
  ContainerDb(db, "Orders", "PostgreSQL", "Orders and their lines")
  ContainerQueue(events, "Order events", "Kafka", "What happened to each order")
  Container(worker, "Fulfilment worker", "Go", "Books couriers and sends mail")
}
System_Ext(pay, "Payment provider", "Charges cards")
System_Ext(courier, "Courier", "Collects and delivers parcels")

Rel(customer, web, "Shops with", "HTTPS")
Rel(web, api, "Calls", "JSON/HTTPS")
Rel(api, db, "Reads and writes", "SQL")
Rel(api, pay, "Charges through", "HTTPS")
Rel(api, events, "Publishes to")
Rel(worker, events, "Reads from")
Rel(worker, courier, "Books deliveries with", "HTTPS")
SHOW_LEGEND()
@enduml`
    },
    {
      id: 'd2-request', tag: 'Containers', kind: 'd2', title: 'Request Path',
      desc: 'What a request passes through: shapes inside a container, connections out of it by the path of a shape, and a note in Markdown.',
      code: `direction: right

user: Customer {shape: person}
cdn: CDN {shape: cloud}
shop: Web shop {
  web: Storefront
  api: Order API
  db: Orders {shape: cylinder}
  queue: Order events {shape: queue}

  web -> api: JSON
  api -> db: reads and writes
  api -> queue: publishes
}
pay: Payment provider {shape: hexagon}

user -> cdn: HTTPS
cdn -> shop.web
shop.api -> pay: charges through

note: |md
  ## Orders
  Paid **before** they ship.
|
note -> shop.db {style.stroke-dash: 4}`
    },
    {
      id: 'd2-tables', tag: 'Tables', kind: 'd2', title: 'Shop Tables',
      desc: 'Database tables with their columns and keys, joined column to column.',
      code: `direction: right

customers: {
  shape: sql_table
  id: int {constraint: primary_key}
  email: varchar {constraint: unique}
  name: varchar
}

orders: {
  shape: sql_table
  id: int {constraint: primary_key}
  customer_id: int {constraint: foreign_key}
  status: varchar
  placed_at: timestamp
}

order_lines: {
  shape: sql_table
  id: int {constraint: primary_key}
  order_id: int {constraint: foreign_key}
  sku: varchar
  quantity: int
  price: decimal
}

orders.customer_id -> customers.id
order_lines.order_id -> orders.id`
    },
    {
      id: 'd2-sequence', tag: 'Sequence', kind: 'd2', title: 'Checkout Messages',
      desc: 'A sequence diagram: actors across the top, messages in the order they are written, and a group around the ones that belong together.',
      code: `shape: sequence_diagram

customer: Customer
shop: Web shop
pay: Payment provider
warehouse: Warehouse

customer -> shop: Check out
payment: Payment {
  shop -> pay: Charge the total
  pay -> shop: Approved
}
shop -> warehouse: Pack the order
shop -> customer: Order confirmed {style.stroke-dash: 4}`
    },
    {
      id: 'd2-classes', tag: 'Classes', kind: 'd2', title: 'Order Classes',
      desc: 'Classes with their fields and methods, and the lines between them with their own arrowheads.',
      code: `direction: right

Customer: {
  shape: class
  +name: string
  +email: string
  +place(cart Cart): Order
}

Order: {
  shape: class
  -number: string
  +status: Status
  +total(): decimal
  +cancel(): void
}

OrderLine: {
  shape: class
  +quantity: int
  +price: decimal
}

Customer -> Order: places
Order -> OrderLine: holds {
  source-arrowhead.shape: diamond
  source-arrowhead.style.filled: true
}`
    },
    {
      id: 'd2-grid', tag: 'Grid', kind: 'd2', title: 'Release Board',
      desc: 'Shapes set in a grid of two rows, with a class of styles shared by the ones that are done.',
      code: `grid-rows: 2
grid-gap: 16

classes: {
  done: {
    style: {
      fill: "#d8f5e3"
      stroke: "#2f9e6e"
      font-color: "#1b4332"
    }
  }
}

plan: Plan {class: done}
build: Build {class: done}
review: Review {class: done}
test: Test
stage: Stage
ship: Ship {shape: oval}`
    },
    {
      id: 'graphviz-pipeline', tag: 'Clusters', kind: 'dot', title: 'Delivery Pipeline',
      desc: 'Checks that run side by side, then a release with an approval, as clusters.',
      code: `digraph Pipeline {
  rankdir=LR;
  node [shape=box, style=rounded];

  commit [shape=circle];
  approve [shape=diamond];

  subgraph cluster_checks {
    label="Checks";
    lint; test; scan;
  }

  subgraph cluster_release {
    label="Release";
    staging -> approve;
    approve -> production [label="yes"];
  }

  commit -> { lint test scan } -> package -> staging;
  approve -> commit [style=dashed, label="no", constraint=false];
}`
    },
    {
      id: 'graphviz-modules', tag: 'Ranks', kind: 'dot', title: 'Module Dependencies',
      desc: 'Which module uses which, in layers, with ranks kept level.',
      code: `digraph Modules {
  nodesep=0.6;
  ranksep=0.7;
  node [shape=component];
  edge [arrowhead=vee];

  { rank=same; web; cli; }
  { rank=same; orders; billing; catalog; }
  { rank=same; database; queue; }

  web -> { orders catalog };
  cli -> { orders billing };
  orders -> database;
  orders -> queue [style=dashed, label="events"];
  billing -> database;
  billing -> queue [style=dashed];
  catalog -> database;

  database [shape=cylinder];
  queue [shape=cds];
}`
    },
    {
      id: 'graphviz-states', tag: 'State machine', kind: 'dot', title: 'Connection States',
      desc: 'A state machine read left to right, with a loop and a final state.',
      code: `digraph Connection {
  rankdir=LR;
  node [shape=circle, width=1.05, fixedsize=true, fontsize=11];
  edge [fontsize=10];

  start [shape=point, width=0.12];
  closed [shape=doublecircle, label="Closed"];
  idle [label="Idle"];
  connecting [label="Connecting"];
  open [label="Open"];
  backoff [label="Backoff"];

  start -> idle;
  idle -> connecting [label="connect"];
  connecting -> open [label="ack"];
  connecting -> backoff [label="timeout"];
  backoff -> connecting [label="retry"];
  backoff -> closed [label="5 tries"];
  open -> open [label="ping"];
  open -> backoff [label="lost"];
  open -> closed [label="close"];
}`
    },
    {
      id: 'graphviz-records', tag: 'Records', kind: 'dot', title: 'B-Tree Index',
      desc: 'Nodes with fields, and edges that leave from a field.',
      code: `digraph BTree {
  node [shape=record, height=0.4];
  edge [arrowsize=0.7];

  root [label="<a> | 40 | <b> | 80 | <c>"];
  left [label="<a> | 12 | <b> | 27 | <c>"];
  mid [label="<a> | 52 | <b> | 66 | <c>"];
  right [label="<a> | 91 | <b> | 97 | <c>"];

  l1 [label="3 | 8"];
  l2 [label="15 | 21"];
  l3 [label="31 | 38"];
  m1 [label="44 | 49"];
  m2 [label="57 | 61"];
  m3 [label="70 | 75"];

  root:a -> left;
  root:b -> mid;
  root:c -> right;
  left:a -> l1;
  left:b -> l2;
  left:c -> l3;
  mid:a -> m1;
  mid:b -> m2;
  mid:c -> m3;
}`
    },
    {
      id: 'graphviz-tables', tag: 'Tables', kind: 'dot', title: 'Orders Schema',
      desc: 'Tables as HTML-like labels, with foreign keys drawn row to row.',
      code: `digraph Schema {
  rankdir=LR;
  nodesep=0.5;
  node [shape=plain];

  customers [label=<
    <table border="0" cellborder="1" cellspacing="0" cellpadding="6">
      <tr><td bgcolor="#dbeafe"><b>customers</b></td></tr>
      <tr><td port="id" align="left">id</td></tr>
      <tr><td align="left">email</td></tr>
      <tr><td align="left">name</td></tr>
    </table>>];

  orders [label=<
    <table border="0" cellborder="1" cellspacing="0" cellpadding="6">
      <tr><td bgcolor="#dcfce7"><b>orders</b></td></tr>
      <tr><td port="id" align="left">id</td></tr>
      <tr><td port="customer" align="left">customer_id</td></tr>
      <tr><td align="left">placed_at</td></tr>
    </table>>];

  lines [label=<
    <table border="0" cellborder="1" cellspacing="0" cellpadding="6">
      <tr><td bgcolor="#fef3c7"><b>order_lines</b></td></tr>
      <tr><td port="order" align="left">order_id</td></tr>
      <tr><td port="product" align="left">product_id</td></tr>
      <tr><td align="left">quantity</td></tr>
    </table>>];

  products [label=<
    <table border="0" cellborder="1" cellspacing="0" cellpadding="6">
      <tr><td bgcolor="#fce7f3"><b>products</b></td></tr>
      <tr><td port="id" align="left">id</td></tr>
      <tr><td align="left">sku</td></tr>
      <tr><td align="left">price</td></tr>
    </table>>];

  orders:customer -> customers:id;
  lines:order -> orders:id;
  lines:product -> products:id;
}`
    },
    {
      id: 'graphviz-network', tag: 'Network', kind: 'dot', title: 'Office Network',
      desc: 'An undirected graph that asks for the neato layout by name.',
      code: `graph Network {
  layout=neato;
  overlap=false;
  splines=true;
  node [shape=box, style=rounded];

  internet [shape=ellipse];
  firewall [shape=octagon];
  core [label="core switch", shape=doubleoctagon];

  internet -- firewall -- core;
  core -- { floor1 floor2 servers wifi };
  floor1 -- { desk1 desk2 printer };
  floor2 -- { desk3 desk4 };
  servers -- { files backup };
  wifi -- { laptops phones };
}`
    },
    {
      id: 'graphviz-radial', tag: 'Radial', kind: 'dot', title: 'Team Structure',
      desc: 'A tree laid out in rings around its root, by the twopi layout.',
      code: `graph Team {
  layout=twopi;
  ranksep=1.3;
  overlap=false;
  node [shape=box, style=rounded];

  cto [label="CTO", shape=doublecircle];

  cto -- { platform product data };
  platform -- { infra security tooling };
  product -- { web mobile design };
  data -- { analytics ml };
  infra -- { network storage };
  web -- { checkout catalog };
}`
    },
    {
      id: 'archimate-layered', tag: 'Layered', kind: 'archimate', title: 'Online Ordering',
      desc: 'Business, application and technology in one view, and a second view of the application alone.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengroup.org/xsd/archimate/3.0/ http://www.opengroup.org/xsd/archimate/3.1/archimate3_Diagram.xsd" identifier="online-ordering">
  <name xml:lang="en">Online Ordering</name>
  <elements>
    <element identifier="customer" xsi:type="BusinessActor"><name xml:lang="en">Customer</name></element>
    <element identifier="ordering" xsi:type="BusinessService"><name xml:lang="en">Ordering</name></element>
    <element identifier="place-order" xsi:type="BusinessProcess"><name xml:lang="en">Place an order</name></element>
    <element identifier="order" xsi:type="BusinessObject"><name xml:lang="en">Order</name></element>
    <element identifier="order-api" xsi:type="ApplicationService"><name xml:lang="en">Order API</name></element>
    <element identifier="shop" xsi:type="ApplicationComponent"><name xml:lang="en">Web shop</name></element>
    <element identifier="order-record" xsi:type="DataObject"><name xml:lang="en">Order record</name></element>
    <element identifier="cluster" xsi:type="Node"><name xml:lang="en">App cluster</name></element>
    <element identifier="runtime" xsi:type="SystemSoftware"><name xml:lang="en">Container runtime</name></element>
    <element identifier="database" xsi:type="Artifact"><name xml:lang="en">Orders database</name></element>
  </elements>
  <relationships>
    <relationship identifier="r-serves-customer" source="ordering" target="customer" xsi:type="Serving" />
    <relationship identifier="r-realizes-ordering" source="place-order" target="ordering" xsi:type="Realization" />
    <relationship identifier="r-writes-order" source="place-order" target="order" xsi:type="Access" accessType="Write" />
    <relationship identifier="r-serves-process" source="order-api" target="place-order" xsi:type="Serving" />
    <relationship identifier="r-realizes-api" source="shop" target="order-api" xsi:type="Realization" />
    <relationship identifier="r-keeps-record" source="shop" target="order-record" xsi:type="Access" accessType="ReadWrite" />
    <relationship identifier="r-serves-shop" source="cluster" target="shop" xsi:type="Serving" />
    <relationship identifier="r-has-runtime" source="cluster" target="runtime" xsi:type="Composition" />
    <relationship identifier="r-realizes-record" source="database" target="order-record" xsi:type="Realization" />
  </relationships>
  <views>
    <diagrams>
      <view identifier="layered" xsi:type="Diagram">
        <name xml:lang="en">Layered view</name>
        <node identifier="n-customer" elementRef="customer" xsi:type="Element" x="40" y="40" w="140" h="60" />
        <node identifier="n-ordering" elementRef="ordering" xsi:type="Element" x="260" y="40" w="140" h="60" />
        <node identifier="n-place-order" elementRef="place-order" xsi:type="Element" x="260" y="150" w="140" h="60" />
        <node identifier="n-order" elementRef="order" xsi:type="Element" x="480" y="150" w="140" h="60" />
        <node identifier="n-order-api" elementRef="order-api" xsi:type="Element" x="260" y="270" w="140" h="60" />
        <node identifier="n-shop" elementRef="shop" xsi:type="Element" x="260" y="380" w="140" h="60" />
        <node identifier="n-order-record" elementRef="order-record" xsi:type="Element" x="480" y="380" w="140" h="60" />
        <node identifier="n-cluster" elementRef="cluster" xsi:type="Element" x="220" y="500" w="220" h="120">
          <node identifier="n-runtime" elementRef="runtime" xsi:type="Element" x="250" y="540" w="160" h="60" />
        </node>
        <node identifier="n-database" elementRef="database" xsi:type="Element" x="480" y="530" w="140" h="60" />
        <node identifier="n-note" xsi:type="Label" x="40" y="150" w="150" h="80">
          <label xml:lang="en">Business on top, the application under it, technology at the bottom.</label>
        </node>
        <connection identifier="c-serves-customer" relationshipRef="r-serves-customer" xsi:type="Relationship" source="n-ordering" target="n-customer" />
        <connection identifier="c-realizes-ordering" relationshipRef="r-realizes-ordering" xsi:type="Relationship" source="n-place-order" target="n-ordering" />
        <connection identifier="c-writes-order" relationshipRef="r-writes-order" xsi:type="Relationship" source="n-place-order" target="n-order" />
        <connection identifier="c-serves-process" relationshipRef="r-serves-process" xsi:type="Relationship" source="n-order-api" target="n-place-order" />
        <connection identifier="c-realizes-api" relationshipRef="r-realizes-api" xsi:type="Relationship" source="n-shop" target="n-order-api" />
        <connection identifier="c-keeps-record" relationshipRef="r-keeps-record" xsi:type="Relationship" source="n-shop" target="n-order-record" />
        <connection identifier="c-serves-shop" relationshipRef="r-serves-shop" xsi:type="Relationship" source="n-cluster" target="n-shop" />
        <connection identifier="c-realizes-record" relationshipRef="r-realizes-record" xsi:type="Relationship" source="n-database" target="n-order-record" />
      </view>
      <view identifier="application" xsi:type="Diagram">
        <name xml:lang="en">Application</name>
        <node identifier="a-order-api" elementRef="order-api" xsi:type="Element" x="40" y="40" w="140" h="60" />
        <node identifier="a-shop" elementRef="shop" xsi:type="Element" x="40" y="160" w="140" h="60" />
        <node identifier="a-order-record" elementRef="order-record" xsi:type="Element" x="260" y="160" w="140" h="60" />
        <connection identifier="a-realizes-api" relationshipRef="r-realizes-api" xsi:type="Relationship" source="a-shop" target="a-order-api" />
        <connection identifier="a-keeps-record" relationshipRef="r-keeps-record" xsi:type="Relationship" source="a-shop" target="a-order-record" />
      </view>
    </diagrams>
  </views>
</model>`
    },
    {
      id: 'archimate-motivation', tag: 'Motivation', kind: 'archimate', title: 'Why Self-Service',
      desc: 'A stakeholder’s concern traced to a goal, an outcome, a principle and the requirements.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengroup.org/xsd/archimate/3.0/ http://www.opengroup.org/xsd/archimate/3.1/archimate3_Diagram.xsd" identifier="self-service">
  <name xml:lang="en">Why Self-Service</name>
  <elements>
    <element identifier="head" xsi:type="Stakeholder"><name xml:lang="en">Head of Support</name></element>
    <element identifier="volume" xsi:type="Driver"><name xml:lang="en">Rising ticket volume</name></element>
    <element identifier="status" xsi:type="Assessment"><name xml:lang="en">Half of all tickets ask where an order is</name></element>
    <element identifier="fewer" xsi:type="Goal"><name xml:lang="en">Fewer status tickets</name></element>
    <element identifier="down" xsi:type="Outcome"><name xml:lang="en">Status tickets down by 40%</name></element>
    <element identifier="answers" xsi:type="Principle"><name xml:lang="en">Answer before the question is asked</name></element>
    <element identifier="tracking" xsi:type="Requirement"><name xml:lang="en">Order tracking page</name></element>
    <element identifier="emails" xsi:type="Requirement"><name xml:lang="en">Emails when a delivery is late</name></element>
  </elements>
  <relationships>
    <relationship identifier="r-concern" source="head" target="volume" xsi:type="Association" />
    <relationship identifier="r-assessed" source="volume" target="status" xsi:type="Association" />
    <relationship identifier="r-leads" source="status" target="fewer" xsi:type="Influence" modifier="+" />
    <relationship identifier="r-outcome" source="down" target="fewer" xsi:type="Realization" />
    <relationship identifier="r-principle" source="answers" target="down" xsi:type="Realization" />
    <relationship identifier="r-tracking" source="tracking" target="answers" xsi:type="Realization" />
    <relationship identifier="r-emails" source="emails" target="answers" xsi:type="Realization" />
  </relationships>
  <views>
    <diagrams>
      <view identifier="motivation" xsi:type="Diagram">
        <name xml:lang="en">Motivation</name>
        <node identifier="n-head" elementRef="head" xsi:type="Element" x="40" y="40" w="170" h="65" />
        <node identifier="n-volume" elementRef="volume" xsi:type="Element" x="270" y="40" w="170" h="65" />
        <node identifier="n-status" elementRef="status" xsi:type="Element" x="500" y="40" w="210" h="70" />
        <node identifier="n-fewer" elementRef="fewer" xsi:type="Element" x="500" y="170" w="210" h="65" />
        <node identifier="n-down" elementRef="down" xsi:type="Element" x="500" y="290" w="210" h="70" />
        <node identifier="n-answers" elementRef="answers" xsi:type="Element" x="260" y="290" w="190" h="70" />
        <node identifier="n-tracking" elementRef="tracking" xsi:type="Element" x="40" y="240" w="170" h="65" />
        <node identifier="n-emails" elementRef="emails" xsi:type="Element" x="40" y="340" w="170" h="65" />
        <connection identifier="c-concern" relationshipRef="r-concern" xsi:type="Relationship" source="n-head" target="n-volume" />
        <connection identifier="c-assessed" relationshipRef="r-assessed" xsi:type="Relationship" source="n-volume" target="n-status" />
        <connection identifier="c-leads" relationshipRef="r-leads" xsi:type="Relationship" source="n-status" target="n-fewer" />
        <connection identifier="c-outcome" relationshipRef="r-outcome" xsi:type="Relationship" source="n-down" target="n-fewer" />
        <connection identifier="c-principle" relationshipRef="r-principle" xsi:type="Relationship" source="n-answers" target="n-down" />
        <connection identifier="c-tracking" relationshipRef="r-tracking" xsi:type="Relationship" source="n-tracking" target="n-answers" />
        <connection identifier="c-emails" relationshipRef="r-emails" xsi:type="Relationship" source="n-emails" target="n-answers" />
      </view>
    </diagrams>
  </views>
</model>`
    },
    {
      id: 'archimate-migration', tag: 'Migration', kind: 'archimate', title: 'Moving to the Cloud',
      desc: 'Plateaus from today to the target, the gap between them, and the work that closes it.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengroup.org/xsd/archimate/3.0/ http://www.opengroup.org/xsd/archimate/3.1/archimate3_Diagram.xsd" identifier="cloud-move">
  <name xml:lang="en">Moving to the Cloud</name>
  <elements>
    <element identifier="today" xsi:type="Plateau"><name xml:lang="en">Today: our own data centre</name></element>
    <element identifier="hybrid" xsi:type="Plateau"><name xml:lang="en">Next year: hybrid</name></element>
    <element identifier="target" xsi:type="Plateau"><name xml:lang="en">Target: all in the cloud</name></element>
    <element identifier="gap" xsi:type="Gap"><name xml:lang="en">Databases still on our own servers</name></element>
    <element identifier="web" xsi:type="WorkPackage"><name xml:lang="en">Rebuild the web tier</name></element>
    <element identifier="data" xsi:type="WorkPackage"><name xml:lang="en">Move the databases</name></element>
    <element identifier="runbook" xsi:type="Deliverable"><name xml:lang="en">Migration runbook</name></element>
    <element identifier="cutover" xsi:type="ImplementationEvent"><name xml:lang="en">Cut-over weekend</name></element>
  </elements>
  <relationships>
    <relationship identifier="r-first" source="today" target="hybrid" xsi:type="Triggering" />
    <relationship identifier="r-second" source="hybrid" target="target" xsi:type="Triggering" />
    <relationship identifier="r-gap-from" source="gap" target="hybrid" xsi:type="Association" />
    <relationship identifier="r-gap-to" source="gap" target="target" xsi:type="Association" />
    <relationship identifier="r-web" source="web" target="hybrid" xsi:type="Realization" />
    <relationship identifier="r-runbook" source="data" target="runbook" xsi:type="Realization" />
    <relationship identifier="r-target" source="runbook" target="target" xsi:type="Realization" />
    <relationship identifier="r-cutover" source="data" target="cutover" xsi:type="Triggering" />
  </relationships>
  <views>
    <diagrams>
      <view identifier="roadmap" xsi:type="Diagram">
        <name xml:lang="en">Roadmap</name>
        <node identifier="n-today" elementRef="today" xsi:type="Element" x="40" y="40" w="170" h="65" />
        <node identifier="n-hybrid" elementRef="hybrid" xsi:type="Element" x="290" y="40" w="170" h="65" />
        <node identifier="n-target" elementRef="target" xsi:type="Element" x="540" y="40" w="170" h="65" />
        <node identifier="n-gap" elementRef="gap" xsi:type="Element" x="415" y="160" w="170" h="65" />
        <node identifier="n-web" elementRef="web" xsi:type="Element" x="165" y="160" w="170" h="65" />
        <node identifier="n-data" elementRef="data" xsi:type="Element" x="290" y="290" w="170" h="65" />
        <node identifier="n-runbook" elementRef="runbook" xsi:type="Element" x="540" y="290" w="170" h="65" />
        <node identifier="n-cutover" elementRef="cutover" xsi:type="Element" x="40" y="290" w="170" h="65" />
        <connection identifier="c-first" relationshipRef="r-first" xsi:type="Relationship" source="n-today" target="n-hybrid" />
        <connection identifier="c-second" relationshipRef="r-second" xsi:type="Relationship" source="n-hybrid" target="n-target" />
        <connection identifier="c-gap-from" relationshipRef="r-gap-from" xsi:type="Relationship" source="n-gap" target="n-hybrid" />
        <connection identifier="c-gap-to" relationshipRef="r-gap-to" xsi:type="Relationship" source="n-gap" target="n-target" />
        <connection identifier="c-web" relationshipRef="r-web" xsi:type="Relationship" source="n-web" target="n-hybrid" />
        <connection identifier="c-runbook" relationshipRef="r-runbook" xsi:type="Relationship" source="n-data" target="n-runbook" />
        <connection identifier="c-target" relationshipRef="r-target" xsi:type="Relationship" source="n-runbook" target="n-target" />
        <connection identifier="c-cutover" relationshipRef="r-cutover" xsi:type="Relationship" source="n-data" target="n-cutover" />
      </view>
    </diagrams>
  </views>
</model>`
    },
    {
      id: 'uml-shop', tag: 'Domain model', kind: 'uml', title: 'Online Shop',
      desc: 'Two packages of classes, the use cases of a sale, the life of an order as a state machine and a checkout as a sequence: six diagrams of one model.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20161101">
  <uml:Model xmi:id="shop" name="Online shop">
    <packagedElement xmi:type="uml:Package" xmi:id="sales" name="Sales">
      <packagedElement xmi:type="uml:Class" xmi:id="customer" name="Customer">
        <ownedAttribute xmi:id="customer-name" name="name">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="customer-email" name="email">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="customer-orders" name="orders" type="order" association="places">
          <lowerValue xmi:type="uml:LiteralInteger" xmi:id="customer-orders-low" value="0"/>
          <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="customer-orders-high" value="*"/>
        </ownedAttribute>
      </packagedElement>
      <packagedElement xmi:type="uml:Class" xmi:id="order" name="Order">
        <ownedComment xmi:id="order-note">
          <body>An order keeps the prices it was placed at. Later changes to the catalogue leave it as it was.</body>
        </ownedComment>
        <interfaceRealization xmi:id="order-payable" client="order" supplier="payable" contract="payable"/>
        <ownedAttribute xmi:id="order-number" name="number" visibility="private">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="order-status" name="status" type="status"/>
        <ownedAttribute xmi:id="order-total" name="total" isDerived="true">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Real"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="order-lines" name="lines" type="line" aggregation="composite" association="holds">
          <lowerValue xmi:type="uml:LiteralInteger" xmi:id="order-lines-low" value="1"/>
          <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="order-lines-high" value="*"/>
        </ownedAttribute>
        <ownedOperation xmi:id="order-add" name="add">
          <ownedParameter xmi:id="order-add-product" name="product" type="product"/>
          <ownedParameter xmi:id="order-add-quantity" name="quantity">
            <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Integer"/>
          </ownedParameter>
        </ownedOperation>
        <ownedOperation xmi:id="order-pay" name="pay"/>
        <ownedOperation xmi:id="order-cancel" name="cancel"/>
        <ownedBehavior xmi:type="uml:StateMachine" xmi:id="lifecycle" name="Order lifecycle">
          <region xmi:id="lifecycle-region">
            <subvertex xmi:type="uml:Pseudostate" xmi:id="s-start"/>
            <subvertex xmi:type="uml:State" xmi:id="s-open" name="Open"/>
            <subvertex xmi:type="uml:Pseudostate" xmi:id="s-check" kind="choice"/>
            <subvertex xmi:type="uml:State" xmi:id="s-paid" name="Paid">
              <region xmi:id="paid-region">
                <subvertex xmi:type="uml:Pseudostate" xmi:id="s-paid-start"/>
                <subvertex xmi:type="uml:State" xmi:id="s-packing" name="Packing">
                  <entry xmi:type="uml:OpaqueBehavior" xmi:id="s-packing-entry" name="reserve stock"/>
                </subvertex>
                <subvertex xmi:type="uml:State" xmi:id="s-shipped" name="Shipped">
                  <doActivity xmi:type="uml:OpaqueBehavior" xmi:id="s-shipped-do" name="track the parcel"/>
                </subvertex>
                <transition xmi:id="t-pack" source="s-paid-start" target="s-packing"/>
                <transition xmi:id="t-ship" name="ship" source="s-packing" target="s-shipped"/>
              </region>
            </subvertex>
            <subvertex xmi:type="uml:State" xmi:id="s-cancelled" name="Cancelled"/>
            <subvertex xmi:type="uml:FinalState" xmi:id="s-end"/>
            <transition xmi:id="t-start" source="s-start" target="s-open"/>
            <transition xmi:id="t-pay" name="pay" source="s-open" target="s-check"/>
            <transition xmi:id="t-ok" source="s-check" target="s-paid" guard="t-ok-guard">
              <ownedRule xmi:id="t-ok-guard">
                <specification xmi:type="uml:LiteralString" xmi:id="t-ok-text" value="payment approved"/>
              </ownedRule>
            </transition>
            <transition xmi:id="t-no" source="s-check" target="s-open" guard="t-no-guard">
              <ownedRule xmi:id="t-no-guard">
                <specification xmi:type="uml:LiteralString" xmi:id="t-no-text" value="else"/>
              </ownedRule>
            </transition>
            <transition xmi:id="t-cancel" name="cancel" source="s-open" target="s-cancelled"/>
            <transition xmi:id="t-delivered" name="delivered" source="s-paid" target="s-end"/>
            <transition xmi:id="t-gone" source="s-cancelled" target="s-end"/>
          </region>
        </ownedBehavior>
      </packagedElement>
      <packagedElement xmi:type="uml:Class" xmi:id="line" name="OrderLine">
        <ownedAttribute xmi:id="line-quantity" name="quantity">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Integer"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="line-price" name="price">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Real"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="line-product" name="product" type="product" association="of"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Enumeration" xmi:id="status" name="OrderStatus">
        <ownedLiteral xmi:id="status-open" name="OPEN"/>
        <ownedLiteral xmi:id="status-paid" name="PAID"/>
        <ownedLiteral xmi:id="status-shipped" name="SHIPPED"/>
        <ownedLiteral xmi:id="status-cancelled" name="CANCELLED"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Interface" xmi:id="payable" name="Payable">
        <ownedOperation xmi:id="payable-pay" name="pay"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Association" xmi:id="places" name="places" memberEnd="places-customer customer-orders">
        <ownedEnd xmi:id="places-customer" name="customer" type="customer" association="places"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Association" xmi:id="holds" memberEnd="holds-order order-lines">
        <ownedEnd xmi:id="holds-order" type="order" association="holds"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Association" xmi:id="of" memberEnd="of-line line-product">
        <ownedEnd xmi:id="of-line" type="line" association="of">
          <lowerValue xmi:type="uml:LiteralInteger" xmi:id="of-line-low" value="0"/>
          <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="of-line-high" value="*"/>
        </ownedEnd>
      </packagedElement>
      <packagedElement xmi:type="uml:Actor" xmi:id="shopper" name="Shopper"/>
      <packagedElement xmi:type="uml:Actor" xmi:id="provider" name="Payment provider"/>
      <packagedElement xmi:type="uml:UseCase" xmi:id="uc-place" name="Place an order">
        <include xmi:id="uc-place-pay" addition="uc-pay"/>
      </packagedElement>
      <packagedElement xmi:type="uml:UseCase" xmi:id="uc-pay" name="Pay for an order"/>
      <packagedElement xmi:type="uml:UseCase" xmi:id="uc-cancel" name="Cancel an order"/>
      <packagedElement xmi:type="uml:UseCase" xmi:id="uc-voucher" name="Redeem a voucher">
        <extend xmi:id="uc-voucher-place" extendedCase="uc-place"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Association" xmi:id="a-place" memberEnd="a-place-shopper a-place-case">
        <ownedEnd xmi:id="a-place-shopper" type="shopper" association="a-place"/>
        <ownedEnd xmi:id="a-place-case" type="uc-place" association="a-place"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Association" xmi:id="a-cancel" memberEnd="a-cancel-shopper a-cancel-case">
        <ownedEnd xmi:id="a-cancel-shopper" type="shopper" association="a-cancel"/>
        <ownedEnd xmi:id="a-cancel-case" type="uc-cancel" association="a-cancel"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Association" xmi:id="a-pay" memberEnd="a-pay-case a-pay-provider">
        <ownedEnd xmi:id="a-pay-case" type="uc-pay" association="a-pay"/>
        <ownedEnd xmi:id="a-pay-provider" type="provider" association="a-pay"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Interaction" xmi:id="checkout" name="Checkout">
        <lifeline xmi:id="l-shopper" name="Shopper"/>
        <lifeline xmi:id="l-shop" name="Web shop"/>
        <lifeline xmi:id="l-order" name="order : Order"/>
        <lifeline xmi:id="l-provider" name="Payment provider"/>
        <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p1" covered="l-shopper" message="m-checkout"/>
        <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p2" covered="l-shop" message="m-checkout"/>
        <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p3" covered="l-shop" message="m-create"/>
        <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p4" covered="l-order" message="m-create"/>
        <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p5" covered="l-shop" message="m-charge"/>
        <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p6" covered="l-provider" message="m-charge"/>
        <fragment xmi:type="uml:CombinedFragment" xmi:id="f-result" interactionOperator="alt">
          <operand xmi:id="f-ok">
            <guard xmi:id="f-ok-guard">
              <specification xmi:type="uml:LiteralString" xmi:id="f-ok-text" value="approved"/>
            </guard>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p7" covered="l-provider" message="m-approved"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p8" covered="l-shop" message="m-approved"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p9" covered="l-shop" message="m-pay"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p10" covered="l-order" message="m-pay"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p11" covered="l-shop" message="m-confirm"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p12" covered="l-shopper" message="m-confirm"/>
          </operand>
          <operand xmi:id="f-no">
            <guard xmi:id="f-no-guard">
              <specification xmi:type="uml:LiteralString" xmi:id="f-no-text" value="declined"/>
            </guard>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p13" covered="l-provider" message="m-declined"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p14" covered="l-shop" message="m-declined"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p15" covered="l-shop" message="m-retry"/>
            <fragment xmi:type="uml:MessageOccurrenceSpecification" xmi:id="p16" covered="l-shopper" message="m-retry"/>
          </operand>
        </fragment>
        <message xmi:id="m-checkout" name="check out" sendEvent="p1" receiveEvent="p2"/>
        <message xmi:id="m-create" name="create" messageSort="createMessage" sendEvent="p3" receiveEvent="p4"/>
        <message xmi:id="m-charge" name="charge the total" sendEvent="p5" receiveEvent="p6"/>
        <message xmi:id="m-approved" name="approved" messageSort="reply" sendEvent="p7" receiveEvent="p8"/>
        <message xmi:id="m-pay" name="pay" sendEvent="p9" receiveEvent="p10"/>
        <message xmi:id="m-confirm" name="order confirmed" messageSort="reply" sendEvent="p11" receiveEvent="p12"/>
        <message xmi:id="m-declined" name="declined" messageSort="reply" sendEvent="p13" receiveEvent="p14"/>
        <message xmi:id="m-retry" name="ask for another card" messageSort="reply" sendEvent="p15" receiveEvent="p16"/>
      </packagedElement>
    </packagedElement>
    <packagedElement xmi:type="uml:Package" xmi:id="catalogue" name="Catalogue">
      <packagedElement xmi:type="uml:Class" xmi:id="product" name="Product" isAbstract="true">
        <ownedAttribute xmi:id="product-sku" name="sku">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="product-name" name="name">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="product-price" name="price">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Real"/>
        </ownedAttribute>
      </packagedElement>
      <packagedElement xmi:type="uml:Class" xmi:id="parcel" name="ShippedProduct">
        <generalization xmi:id="parcel-is" general="product"/>
        <ownedAttribute xmi:id="parcel-weight" name="weight">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Real"/>
        </ownedAttribute>
      </packagedElement>
      <packagedElement xmi:type="uml:Class" xmi:id="download" name="Download">
        <generalization xmi:id="download-is" general="product"/>
        <ownedAttribute xmi:id="download-size" name="size">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Integer"/>
        </ownedAttribute>
      </packagedElement>
      <packagedElement xmi:type="uml:Class" xmi:id="category" name="Category">
        <ownedAttribute xmi:id="category-name" name="name">
          <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
        </ownedAttribute>
        <ownedAttribute xmi:id="category-products" name="products" type="product" aggregation="shared" association="groups">
          <lowerValue xmi:type="uml:LiteralInteger" xmi:id="category-products-low" value="0"/>
          <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="category-products-high" value="*"/>
        </ownedAttribute>
      </packagedElement>
      <packagedElement xmi:type="uml:Association" xmi:id="groups" memberEnd="groups-category category-products">
        <ownedEnd xmi:id="groups-category" name="categories" type="category" association="groups">
          <lowerValue xmi:type="uml:LiteralInteger" xmi:id="groups-category-low" value="0"/>
          <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="groups-category-high" value="*"/>
        </ownedEnd>
      </packagedElement>
    </packagedElement>
  </uml:Model>
</xmi:XMI>`
    },
    {
      id: 'uml-library', tag: 'Use cases', kind: 'uml', title: 'Library Desk',
      desc: 'What a library’s members and its librarian use its system for, the parts of that system, and lending a book as an activity in two lanes.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20161101">
  <uml:Model xmi:id="library" name="Library">
    <packagedElement xmi:type="uml:Actor" xmi:id="member" name="Member"/>
    <packagedElement xmi:type="uml:Actor" xmi:id="student" name="Student">
      <generalization xmi:id="student-is" general="member"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Actor" xmi:id="librarian" name="Librarian"/>
    <packagedElement xmi:type="uml:UseCase" xmi:id="find" name="Find a book" subject="system"/>
    <packagedElement xmi:type="uml:UseCase" xmi:id="borrow" name="Borrow a book" subject="system">
      <include xmi:id="borrow-check" addition="check"/>
    </packagedElement>
    <packagedElement xmi:type="uml:UseCase" xmi:id="check" name="Check the membership" subject="system"/>
    <packagedElement xmi:type="uml:UseCase" xmi:id="return" name="Return a book" subject="system"/>
    <packagedElement xmi:type="uml:UseCase" xmi:id="fine" name="Pay a fine" subject="system">
      <extend xmi:id="fine-return" extendedCase="return"/>
    </packagedElement>
    <packagedElement xmi:type="uml:UseCase" xmi:id="stock" name="Add a book to the stock" subject="system"/>
    <packagedElement xmi:type="uml:Association" xmi:id="a-find" memberEnd="a-find-who a-find-what">
      <ownedEnd xmi:id="a-find-who" type="member" association="a-find"/>
      <ownedEnd xmi:id="a-find-what" type="find" association="a-find"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Association" xmi:id="a-borrow" memberEnd="a-borrow-who a-borrow-what">
      <ownedEnd xmi:id="a-borrow-who" type="member" association="a-borrow"/>
      <ownedEnd xmi:id="a-borrow-what" type="borrow" association="a-borrow"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Association" xmi:id="a-return" memberEnd="a-return-who a-return-what">
      <ownedEnd xmi:id="a-return-who" type="member" association="a-return"/>
      <ownedEnd xmi:id="a-return-what" type="return" association="a-return"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Association" xmi:id="a-stock" memberEnd="a-stock-what a-stock-who">
      <ownedEnd xmi:id="a-stock-what" type="stock" association="a-stock"/>
      <ownedEnd xmi:id="a-stock-who" type="librarian" association="a-stock"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Association" xmi:id="a-fine" memberEnd="a-fine-what a-fine-who">
      <ownedEnd xmi:id="a-fine-what" type="fine" association="a-fine"/>
      <ownedEnd xmi:id="a-fine-who" type="librarian" association="a-fine"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Component" xmi:id="system" name="Library system">
      <packagedElement xmi:type="uml:Component" xmi:id="desk" name="Desk"/>
      <packagedElement xmi:type="uml:Component" xmi:id="loans" name="Loans"/>
      <packagedElement xmi:type="uml:Component" xmi:id="catalogue" name="Catalogue"/>
      <packagedElement xmi:type="uml:Usage" xmi:id="desk-loans" client="desk" supplier="loans"/>
      <packagedElement xmi:type="uml:Usage" xmi:id="desk-catalogue" client="desk" supplier="catalogue"/>
      <packagedElement xmi:type="uml:Usage" xmi:id="loans-catalogue" client="loans" supplier="catalogue"/>
    </packagedElement>
    <packagedElement xmi:type="uml:Activity" xmi:id="lend" name="Lend a book">
      <node xmi:type="uml:InitialNode" xmi:id="n-start" inPartition="lane-member"/>
      <node xmi:type="uml:OpaqueAction" xmi:id="n-hand" name="Hand over the book and the card" inPartition="lane-member"/>
      <node xmi:type="uml:OpaqueAction" xmi:id="n-check" name="Check the membership" inPartition="lane-system"/>
      <node xmi:type="uml:DecisionNode" xmi:id="n-valid" inPartition="lane-system"/>
      <node xmi:type="uml:OpaqueAction" xmi:id="n-refuse" name="Refuse the loan" inPartition="lane-system"/>
      <node xmi:type="uml:OpaqueAction" xmi:id="n-record" name="Record the loan" inPartition="lane-system"/>
      <node xmi:type="uml:ForkNode" xmi:id="n-fork" inPartition="lane-system"/>
      <node xmi:type="uml:OpaqueAction" xmi:id="n-stamp" name="Stamp the due date" inPartition="lane-system"/>
      <node xmi:type="uml:OpaqueAction" xmi:id="n-receipt" name="Send a receipt" inPartition="lane-system"/>
      <node xmi:type="uml:JoinNode" xmi:id="n-join" inPartition="lane-system"/>
      <node xmi:type="uml:OpaqueAction" xmi:id="n-take" name="Take the book" inPartition="lane-member"/>
      <node xmi:type="uml:ActivityFinalNode" xmi:id="n-end" inPartition="lane-member"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f1" source="n-start" target="n-hand"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f2" source="n-hand" target="n-check"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f3" source="n-check" target="n-valid"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f4" source="n-valid" target="n-record">
        <guard xmi:type="uml:LiteralString" xmi:id="f4-guard" value="the membership is valid"/>
      </edge>
      <edge xmi:type="uml:ControlFlow" xmi:id="f5" source="n-valid" target="n-refuse">
        <guard xmi:type="uml:LiteralString" xmi:id="f5-guard" value="else"/>
      </edge>
      <edge xmi:type="uml:ControlFlow" xmi:id="f6" source="n-record" target="n-fork"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f7" source="n-fork" target="n-stamp"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f8" source="n-fork" target="n-receipt"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f9" source="n-stamp" target="n-join"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f10" source="n-receipt" target="n-join"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f11" source="n-join" target="n-take"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f12" source="n-take" target="n-end"/>
      <edge xmi:type="uml:ControlFlow" xmi:id="f13" source="n-refuse" target="n-end"/>
      <group xmi:type="uml:ActivityPartition" xmi:id="lane-member" name="Member"/>
      <group xmi:type="uml:ActivityPartition" xmi:id="lane-system" name="Library system"/>
    </packagedElement>
  </uml:Model>
</xmi:XMI>`
    },
    {
      id: 'uml-deployment', tag: 'Deployment', kind: 'uml', title: 'Storefront Deployment',
      desc: 'Where a shop runs: the phone, the servers and what links them, the artifacts deployed to them, and the components and interfaces those artifacts are built from.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20161101">
  <uml:Model xmi:id="storefront" name="Storefront">
    <packagedElement xmi:type="uml:Package" xmi:id="hosting" name="Hosting">
      <packagedElement xmi:type="uml:Device" xmi:id="phone" name="Customer’s phone"/>
      <packagedElement xmi:type="uml:Node" xmi:id="edge" name="Edge server">
        <deployment xmi:id="edge-runs" client="edge" supplier="web-image" deployedArtifact="web-image"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Node" xmi:id="cluster" name="App cluster">
        <nestedNode xmi:type="uml:ExecutionEnvironment" xmi:id="jvm" name="Java runtime">
          <deployment xmi:id="jvm-runs" client="jvm" supplier="orders-jar" deployedArtifact="orders-jar"/>
        </nestedNode>
        <nestedNode xmi:type="uml:Node" xmi:id="database" name="Database server"/>
      </packagedElement>
      <packagedElement xmi:type="uml:CommunicationPath" xmi:id="path-web" name="HTTPS" memberEnd="path-web-a path-web-b">
        <ownedEnd xmi:id="path-web-a" type="phone" association="path-web"/>
        <ownedEnd xmi:id="path-web-b" type="edge" association="path-web"/>
      </packagedElement>
      <packagedElement xmi:type="uml:CommunicationPath" xmi:id="path-app" name="gRPC" memberEnd="path-app-a path-app-b">
        <ownedEnd xmi:id="path-app-a" type="edge" association="path-app"/>
        <ownedEnd xmi:id="path-app-b" type="jvm" association="path-app"/>
      </packagedElement>
      <packagedElement xmi:type="uml:CommunicationPath" xmi:id="path-data" name="JDBC" memberEnd="path-data-a path-data-b">
        <ownedEnd xmi:id="path-data-a" type="jvm" association="path-data"/>
        <ownedEnd xmi:id="path-data-b" type="database" association="path-data"/>
      </packagedElement>
    </packagedElement>
    <packagedElement xmi:type="uml:Package" xmi:id="software" name="Software">
      <packagedElement xmi:type="uml:Interface" xmi:id="orders-api" name="Orders API">
        <ownedOperation xmi:id="orders-api-place" name="place">
          <ownedParameter xmi:id="orders-api-place-cart" name="cart">
            <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#String"/>
          </ownedParameter>
        </ownedOperation>
        <ownedOperation xmi:id="orders-api-track" name="track"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Interface" xmi:id="payments-api" name="Payments API">
        <ownedOperation xmi:id="payments-api-charge" name="charge">
          <ownedParameter xmi:id="payments-api-charge-amount" name="amount">
            <type href="http://www.omg.org/spec/UML/20161101/PrimitiveTypes.xmi#Real"/>
          </ownedParameter>
        </ownedOperation>
      </packagedElement>
      <packagedElement xmi:type="uml:Component" xmi:id="web" name="Web shop"/>
      <packagedElement xmi:type="uml:Component" xmi:id="orders" name="Order service">
        <interfaceRealization xmi:id="orders-offers" client="orders" supplier="orders-api" contract="orders-api"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Component" xmi:id="payments" name="Payment gateway">
        <interfaceRealization xmi:id="payments-offers" client="payments" supplier="payments-api" contract="payments-api"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Usage" xmi:id="web-needs" client="web" supplier="orders-api"/>
      <packagedElement xmi:type="uml:Usage" xmi:id="orders-needs" client="orders" supplier="payments-api"/>
      <packagedElement xmi:type="uml:Artifact" xmi:id="web-image" name="web.tar">
        <manifestation xmi:id="web-image-of" client="web-image" supplier="web" utilizedElement="web"/>
      </packagedElement>
      <packagedElement xmi:type="uml:Artifact" xmi:id="orders-jar" name="orders.jar">
        <manifestation xmi:id="orders-jar-of" client="orders-jar" supplier="orders" utilizedElement="orders"/>
      </packagedElement>
    </packagedElement>
  </uml:Model>
</xmi:XMI>`
    },
    {
      id: 'bpmn-order', tag: 'Lanes', kind: 'bpmn', title: 'Order Fulfilment',
      desc: 'An order in a web shop, in two lanes: a message starts it, a gateway asks whether the goods are in stock, and each way ends in an event of its own.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="order-fulfilment" targetNamespace="https://example.org/order">
  <collaboration id="shop">
    <participant id="pool" name="Web shop" processRef="fulfilment"/>
  </collaboration>
  <process id="fulfilment" name="Order fulfilment" isExecutable="false">
    <laneSet id="lanes">
      <lane id="sales" name="Sales">
        <flowNodeRef>placed</flowNodeRef>
        <flowNodeRef>check</flowNodeRef>
        <flowNodeRef>in-stock</flowNodeRef>
        <flowNodeRef>refund</flowNodeRef>
        <flowNodeRef>refused</flowNodeRef>
      </lane>
      <lane id="warehouse" name="Warehouse">
        <flowNodeRef>pick</flowNodeRef>
        <flowNodeRef>book</flowNodeRef>
        <flowNodeRef>shipped</flowNodeRef>
      </lane>
    </laneSet>
    <startEvent id="placed" name="Order placed">
      <messageEventDefinition id="placed-message"/>
    </startEvent>
    <userTask id="check" name="Check the order"/>
    <exclusiveGateway id="in-stock" name="In stock?" default="to-refund"/>
    <serviceTask id="refund" name="Refund the customer"/>
    <endEvent id="refused" name="Order refused"/>
    <manualTask id="pick" name="Pick and pack"/>
    <serviceTask id="book" name="Book the courier"/>
    <endEvent id="shipped" name="Order shipped">
      <messageEventDefinition id="shipped-message"/>
    </endEvent>
    <sequenceFlow id="to-check" sourceRef="placed" targetRef="check"/>
    <sequenceFlow id="to-stock" sourceRef="check" targetRef="in-stock"/>
    <sequenceFlow id="to-refund" name="No" sourceRef="in-stock" targetRef="refund"/>
    <sequenceFlow id="to-refused" sourceRef="refund" targetRef="refused"/>
    <sequenceFlow id="to-pick" name="Yes" sourceRef="in-stock" targetRef="pick"/>
    <sequenceFlow id="to-book" sourceRef="pick" targetRef="book"/>
    <sequenceFlow id="to-shipped" sourceRef="book" targetRef="shipped"/>
  </process>
  <bpmndi:BPMNDiagram id="diagram" name="Order fulfilment">
    <bpmndi:BPMNPlane id="plane" bpmnElement="shop">
      <bpmndi:BPMNShape id="pool-shape" bpmnElement="pool" isHorizontal="true">
        <dc:Bounds x="40" y="40" width="780" height="380"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sales-shape" bpmnElement="sales" isHorizontal="true">
        <dc:Bounds x="70" y="40" width="750" height="190"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="warehouse-shape" bpmnElement="warehouse" isHorizontal="true">
        <dc:Bounds x="70" y="230" width="750" height="190"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="placed-shape" bpmnElement="placed">
        <dc:Bounds x="122" y="117" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="check-shape" bpmnElement="check">
        <dc:Bounds x="200" y="95" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="in-stock-shape" bpmnElement="in-stock" isMarkerVisible="true">
        <dc:Bounds x="350" y="110" width="50" height="50"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="refund-shape" bpmnElement="refund">
        <dc:Bounds x="450" y="95" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="refused-shape" bpmnElement="refused">
        <dc:Bounds x="602" y="117" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="pick-shape" bpmnElement="pick">
        <dc:Bounds x="450" y="285" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="book-shape" bpmnElement="book">
        <dc:Bounds x="600" y="285" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="shipped-shape" bpmnElement="shipped">
        <dc:Bounds x="742" y="307" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="to-check-line" bpmnElement="to-check">
        <di:waypoint x="158" y="135"/>
        <di:waypoint x="200" y="135"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-stock-line" bpmnElement="to-stock">
        <di:waypoint x="300" y="135"/>
        <di:waypoint x="350" y="135"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-refund-line" bpmnElement="to-refund">
        <di:waypoint x="400" y="135"/>
        <di:waypoint x="450" y="135"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-refused-line" bpmnElement="to-refused">
        <di:waypoint x="550" y="135"/>
        <di:waypoint x="602" y="135"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-pick-line" bpmnElement="to-pick">
        <di:waypoint x="375" y="160"/>
        <di:waypoint x="375" y="325"/>
        <di:waypoint x="450" y="325"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-book-line" bpmnElement="to-book">
        <di:waypoint x="550" y="325"/>
        <di:waypoint x="600" y="325"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-shipped-line" bpmnElement="to-shipped">
        <di:waypoint x="700" y="325"/>
        <di:waypoint x="742" y="325"/>
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`
    },
    {
      id: 'bpmn-support', tag: 'Collaboration', kind: 'bpmn', title: 'Support Ticket',
      desc: 'Two participants and the messages between them, a timer on the edge of a task that escalates after two days without stopping it, and a note.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="support-ticket" targetNamespace="https://example.org/support">
  <collaboration id="support">
    <participant id="customer" name="Customer"/>
    <participant id="desk" name="Support desk" processRef="ticket"/>
    <messageFlow id="asks" name="Question" sourceRef="customer" targetRef="received"/>
    <messageFlow id="answers" name="Answer" sourceRef="answer" targetRef="customer"/>
  </collaboration>
  <process id="ticket" name="Handle a ticket" isExecutable="false">
    <startEvent id="received" name="Ticket received">
      <messageEventDefinition id="received-message"/>
    </startEvent>
    <userTask id="classify" name="Classify the ticket"/>
    <exclusiveGateway id="known" name="Known issue?"/>
    <serviceTask id="send-fix" name="Send the known fix"/>
    <userTask id="investigate" name="Investigate"/>
    <boundaryEvent id="late" name="2 days" attachedToRef="investigate" cancelActivity="false">
      <timerEventDefinition id="late-timer"/>
    </boundaryEvent>
    <endEvent id="escalated" name="Escalated">
      <escalationEventDefinition id="escalated-up"/>
    </endEvent>
    <exclusiveGateway id="merge"/>
    <sendTask id="answer" name="Answer the customer"/>
    <endEvent id="closed" name="Ticket closed"/>
    <sequenceFlow id="to-classify" sourceRef="received" targetRef="classify"/>
    <sequenceFlow id="to-known" sourceRef="classify" targetRef="known"/>
    <sequenceFlow id="to-fix" name="Yes" sourceRef="known" targetRef="send-fix"/>
    <sequenceFlow id="to-investigate" name="No" sourceRef="known" targetRef="investigate"/>
    <sequenceFlow id="fix-done" sourceRef="send-fix" targetRef="merge"/>
    <sequenceFlow id="investigate-done" sourceRef="investigate" targetRef="merge"/>
    <sequenceFlow id="to-answer" sourceRef="merge" targetRef="answer"/>
    <sequenceFlow id="to-closed" sourceRef="answer" targetRef="closed"/>
    <sequenceFlow id="to-escalated" sourceRef="late" targetRef="escalated"/>
    <textAnnotation id="note">
      <text>The known fixes are in the knowledge base</text>
    </textAnnotation>
    <association id="note-of" sourceRef="send-fix" targetRef="note"/>
  </process>
  <bpmndi:BPMNDiagram id="diagram" name="Support ticket">
    <bpmndi:BPMNPlane id="plane" bpmnElement="support">
      <bpmndi:BPMNShape id="customer-shape" bpmnElement="customer" isHorizontal="true">
        <dc:Bounds x="40" y="40" width="840" height="60"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="desk-shape" bpmnElement="desk" isHorizontal="true">
        <dc:Bounds x="40" y="160" width="840" height="350"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="received-shape" bpmnElement="received">
        <dc:Bounds x="112" y="272" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="classify-shape" bpmnElement="classify">
        <dc:Bounds x="190" y="250" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="known-shape" bpmnElement="known" isMarkerVisible="true">
        <dc:Bounds x="340" y="265" width="50" height="50"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="send-fix-shape" bpmnElement="send-fix">
        <dc:Bounds x="440" y="180" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="investigate-shape" bpmnElement="investigate">
        <dc:Bounds x="440" y="340" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="late-shape" bpmnElement="late">
        <dc:Bounds x="472" y="402" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="escalated-shape" bpmnElement="escalated">
        <dc:Bounds x="590" y="452" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="merge-shape" bpmnElement="merge" isMarkerVisible="true">
        <dc:Bounds x="590" y="265" width="50" height="50"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="answer-shape" bpmnElement="answer">
        <dc:Bounds x="690" y="250" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="closed-shape" bpmnElement="closed">
        <dc:Bounds x="822" y="272" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="note-shape" bpmnElement="note">
        <dc:Bounds x="560" y="172" width="160" height="40"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="to-classify-line" bpmnElement="to-classify">
        <di:waypoint x="148" y="290"/>
        <di:waypoint x="190" y="290"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-known-line" bpmnElement="to-known">
        <di:waypoint x="290" y="290"/>
        <di:waypoint x="340" y="290"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-fix-line" bpmnElement="to-fix">
        <di:waypoint x="365" y="265"/>
        <di:waypoint x="365" y="220"/>
        <di:waypoint x="440" y="220"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-investigate-line" bpmnElement="to-investigate">
        <di:waypoint x="365" y="315"/>
        <di:waypoint x="365" y="380"/>
        <di:waypoint x="440" y="380"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="fix-done-line" bpmnElement="fix-done">
        <di:waypoint x="540" y="220"/>
        <di:waypoint x="615" y="220"/>
        <di:waypoint x="615" y="265"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="investigate-done-line" bpmnElement="investigate-done">
        <di:waypoint x="540" y="380"/>
        <di:waypoint x="615" y="380"/>
        <di:waypoint x="615" y="315"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-answer-line" bpmnElement="to-answer">
        <di:waypoint x="640" y="290"/>
        <di:waypoint x="690" y="290"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-closed-line" bpmnElement="to-closed">
        <di:waypoint x="790" y="290"/>
        <di:waypoint x="822" y="290"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-escalated-line" bpmnElement="to-escalated">
        <di:waypoint x="490" y="438"/>
        <di:waypoint x="490" y="470"/>
        <di:waypoint x="590" y="470"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="note-of-line" bpmnElement="note-of">
        <di:waypoint x="540" y="200"/>
        <di:waypoint x="560" y="192"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="asks-line" bpmnElement="asks">
        <di:waypoint x="130" y="100"/>
        <di:waypoint x="130" y="272"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="answers-line" bpmnElement="answers">
        <di:waypoint x="740" y="250"/>
        <di:waypoint x="740" y="100"/>
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`
    },
    {
      id: 'bpmn-onboarding', tag: 'Sub-process', kind: 'bpmn', title: 'New Starter',
      desc: 'A sub-process shown open, two ways that run at the same time between parallel gateways, a task done once for each team, a call to another process and a data object.',
      code: `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="new-starter" targetNamespace="https://example.org/onboarding">
  <process id="onboarding" name="Onboard a new starter" isExecutable="false">
    <startEvent id="hired" name="Offer accepted"/>
    <userTask id="sign" name="Sign the contract">
      <dataOutputAssociation id="sign-contract">
        <targetRef>contract</targetRef>
      </dataOutputAssociation>
    </userTask>
    <dataObjectReference id="contract" name="Contract" dataObjectRef="contract-data"/>
    <dataObject id="contract-data"/>
    <parallelGateway id="split"/>
    <subProcess id="workplace" name="Set up the workplace">
      <startEvent id="workplace-start"/>
      <serviceTask id="laptop" name="Order a laptop"/>
      <scriptTask id="accounts" name="Create the accounts"/>
      <endEvent id="workplace-end"/>
      <sequenceFlow id="to-laptop" sourceRef="workplace-start" targetRef="laptop"/>
      <sequenceFlow id="to-accounts" sourceRef="laptop" targetRef="accounts"/>
      <sequenceFlow id="to-workplace-end" sourceRef="accounts" targetRef="workplace-end"/>
    </subProcess>
    <userTask id="meet" name="Meet each team">
      <multiInstanceLoopCharacteristics id="meet-each"/>
    </userTask>
    <parallelGateway id="join"/>
    <callActivity id="first-week" name="Run the first-week plan"/>
    <endEvent id="settled" name="Settled in"/>
    <sequenceFlow id="to-sign" sourceRef="hired" targetRef="sign"/>
    <sequenceFlow id="to-split" sourceRef="sign" targetRef="split"/>
    <sequenceFlow id="to-workplace" sourceRef="split" targetRef="workplace"/>
    <sequenceFlow id="to-meet" sourceRef="split" targetRef="meet"/>
    <sequenceFlow id="workplace-done" sourceRef="workplace" targetRef="join"/>
    <sequenceFlow id="meet-done" sourceRef="meet" targetRef="join"/>
    <sequenceFlow id="to-first-week" sourceRef="join" targetRef="first-week"/>
    <sequenceFlow id="to-settled" sourceRef="first-week" targetRef="settled"/>
  </process>
  <bpmndi:BPMNDiagram id="diagram" name="New starter">
    <bpmndi:BPMNPlane id="plane" bpmnElement="onboarding">
      <bpmndi:BPMNShape id="hired-shape" bpmnElement="hired">
        <dc:Bounds x="62" y="182" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sign-shape" bpmnElement="sign">
        <dc:Bounds x="140" y="160" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="contract-shape" bpmnElement="contract">
        <dc:Bounds x="172" y="50" width="36" height="50"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="split-shape" bpmnElement="split">
        <dc:Bounds x="290" y="175" width="50" height="50"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="workplace-shape" bpmnElement="workplace" isExpanded="true">
        <dc:Bounds x="390" y="50" width="390" height="180"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="workplace-start-shape" bpmnElement="workplace-start">
        <dc:Bounds x="412" y="132" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="laptop-shape" bpmnElement="laptop">
        <dc:Bounds x="480" y="110" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="accounts-shape" bpmnElement="accounts">
        <dc:Bounds x="610" y="110" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="workplace-end-shape" bpmnElement="workplace-end">
        <dc:Bounds x="732" y="132" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="meet-shape" bpmnElement="meet">
        <dc:Bounds x="540" y="290" width="100" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="join-shape" bpmnElement="join">
        <dc:Bounds x="830" y="175" width="50" height="50"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="first-week-shape" bpmnElement="first-week">
        <dc:Bounds x="920" y="160" width="110" height="80"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="settled-shape" bpmnElement="settled">
        <dc:Bounds x="1072" y="182" width="36" height="36"/>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="to-sign-line" bpmnElement="to-sign">
        <di:waypoint x="98" y="200"/>
        <di:waypoint x="140" y="200"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sign-contract-line" bpmnElement="sign-contract">
        <di:waypoint x="190" y="160"/>
        <di:waypoint x="190" y="100"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-split-line" bpmnElement="to-split">
        <di:waypoint x="240" y="200"/>
        <di:waypoint x="290" y="200"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-workplace-line" bpmnElement="to-workplace">
        <di:waypoint x="315" y="175"/>
        <di:waypoint x="315" y="140"/>
        <di:waypoint x="390" y="140"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-meet-line" bpmnElement="to-meet">
        <di:waypoint x="315" y="225"/>
        <di:waypoint x="315" y="330"/>
        <di:waypoint x="540" y="330"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-laptop-line" bpmnElement="to-laptop">
        <di:waypoint x="448" y="150"/>
        <di:waypoint x="480" y="150"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-accounts-line" bpmnElement="to-accounts">
        <di:waypoint x="580" y="150"/>
        <di:waypoint x="610" y="150"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-workplace-end-line" bpmnElement="to-workplace-end">
        <di:waypoint x="710" y="150"/>
        <di:waypoint x="732" y="150"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="workplace-done-line" bpmnElement="workplace-done">
        <di:waypoint x="780" y="140"/>
        <di:waypoint x="855" y="140"/>
        <di:waypoint x="855" y="175"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="meet-done-line" bpmnElement="meet-done">
        <di:waypoint x="640" y="330"/>
        <di:waypoint x="855" y="330"/>
        <di:waypoint x="855" y="225"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-first-week-line" bpmnElement="to-first-week">
        <di:waypoint x="880" y="200"/>
        <di:waypoint x="920" y="200"/>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="to-settled-line" bpmnElement="to-settled">
        <di:waypoint x="1030" y="200"/>
        <di:waypoint x="1072" y="200"/>
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`
    }
  ];

  // The gallery and the palette list the templates by the engine that draws them, in this order.
  const TEMPLATE_GROUPS = [
    { kind: 'mermaid', label: 'Mermaid' },
    { kind: 'plantuml', label: 'PlantUML' },
    { kind: 'dot', label: 'Graphviz' },
    { kind: 'd2', label: 'D2' },
    { kind: 'archimate', label: 'ArchiMate' },
    { kind: 'uml', label: 'UML' },
    { kind: 'bpmn', label: 'BPMN' },
    { kind: 'drawio', label: 'draw.io' }
  ].map((g) => ({ ...g, list: TEMPLATES.filter((t) => (t.kind || 'mermaid') === g.kind) }));

  // The picker offers the light ones in light mode and the dark ones in dark mode.
  const THEMES = [
    { id: 'default', label: 'Default' },
    { id: 'dark', label: 'Dark', dark: true },
    // Mermaid 13 redesigned `default` and `dark`, and kept the old designs under these names.
    { id: 'classic', label: 'Classic' },
    { id: 'classic-dark', label: 'Classic Dark', dark: true },
    { id: 'neo', label: 'Neo' },
    { id: 'neo-dark', label: 'Neo Dark', dark: true },
    { id: 'redux', label: 'Redux' },
    { id: 'redux-dark', label: 'Redux Dark', dark: true },
    { id: 'redux-color', label: 'Redux Color' },
    { id: 'redux-dark-color', label: 'Redux Dark Color', dark: true },
    { id: 'forest', label: 'Forest' },
    { id: 'neutral', label: 'Neutral' },
    { id: 'base', label: 'Base' }
  ];
  const THEME_BY_ID = new Map(THEMES.map((t) => [t.id, t]));
  // The same design in the other mode: choosing one of a pair sets its partner for that mode.
  const THEME_PAIRS = {
    'default': 'dark', 'dark': 'default',
    'classic': 'classic-dark', 'classic-dark': 'classic',
    'neo': 'neo-dark', 'neo-dark': 'neo',
    'redux': 'redux-dark', 'redux-dark': 'redux',
    'redux-color': 'redux-dark-color', 'redux-dark-color': 'redux-color'
  };
  // Mermaid's built-in layouts. Layered is the one it uses unasked (it also answers to "dagre").
  const MERMAID_LAYOUTS = [
    { value: 'layered', label: 'Layered', tip: 'Mermaid’s default layout' },
    { value: 'compass', label: 'Compass' },
    { value: 'swimlane', label: 'Swimlane' }
  ];
  // Mermaid: a script that defines window.mermaid. build-allograph.bat downloads it to
  // app/third-party/ (pinned in third-party.json there) and embeds it in the built page under
  // this path. The editor drew with Mermaid 12 as well until Mermaid 13 was released: that
  // version had looks (classic, neo, hand-drawn) and the dagre and ELK layouts, which 13 dropped.
  const MERMAID_FILE = '../third-party/mermaid/13.0.0/dist/mermaid.min.js';
  const MERMAID_VERSION = /mermaid\/([^/]+)\//.exec(MERMAID_FILE)[1];
  // The major version, kept with a draft: it says whose names for themes the draft uses.
  const MERMAID_MAJOR = MERMAID_VERSION.split('.')[0];
  // draw.io's own viewer, which draws draw.io files, and its stencils (the shape libraries such
  // as AWS and Cisco), which plug into it: they run in this order, the first time a draw.io file
  // is shown. build-allograph.bat downloads and embeds them like the Mermaid builds.
  const DRAWIO_FILES = [
    '../third-party/drawio/32.8.8/viewer-static.min.js',
    '../third-party/drawio/32.8.8/stencils.min.js'
  ];
  // draw.io's own Mermaid converter, the one behind its Insert > Mermaid dialog, and before it
  // draw.io's ELK layout, which the converter uses when a diagram is to be laid out with ELK.
  // They plug into the viewer as well, and run in this order the first time a Mermaid diagram is
  // converted to draw.io.
  const DRAWIO_MERMAID_FILES = [
    '../third-party/drawio/32.8.8/drawio-elk.min.js',
    '../third-party/drawio/32.8.8/drawio-mermaid.min.js'
  ];
  // PlantUML's own engine, in JavaScript: a module, which runs the first time a PlantUML diagram
  // is drawn. It lays diagrams out by itself (the package's Graphviz is not in allograph).
  const PLANTUML_ENGINE = '../third-party/plantuml/1.2026.10/plantuml.js';
  const PLANTUML_VERSION = /plantuml\/([^/]+)\//.exec(PLANTUML_ENGINE)[1];
  // What the engine would fetch from beside its page when a diagram names a theme or an icon,
  // or includes a part of PlantUML's standard library: scripts by these names, which the page
  // holds instead. Of the standard library it holds the two that are here. All of it is ten
  // times the size of allograph, most of that icons, which other parts of it need as well.
  const PLANTUML_EXTRAS = {
    'themes.js': '../third-party/plantuml/1.2026.10/themes.js',
    'openiconic.js': '../third-party/plantuml/1.2026.10/openiconic.js',
    'c4.min.js': '../third-party/plantuml/1.2026.10/stdlib/c4.min.js',
    'archimate.min.js': '../third-party/plantuml/1.2026.10/stdlib/archimate.min.js'
  };
  // Graphviz, as Viz.js: one script with Graphviz inside. It draws graphs written in DOT, and
  // PlantUML asks it to lay out its class, component and state diagrams.
  const GRAPHVIZ_FILE = '../third-party/viz/3.32.0/viz-global.js';
  // Graphviz's ways of laying a graph out. A graph that names its own (layout=…) keeps it.
  // D2's own engine, as D2.js: a module with D2 inside it as WebAssembly, which it runs in a
  // worker of its own.
  const D2_ENGINE = '../third-party/d2/0.4.0/index.js';
  // The script of that worker, by itself. The module would start its worker from a copy that it
  // holds, as a module from a blob, which a page opened from disk may not do: so the page hands
  // it this one, as a data: address, which such a page may start a worker from.
  const D2_WORKER = '../third-party/d2/0.4.0/worker.js';
  // D2's ways of laying a diagram out. A diagram that names its own in its d2-config keeps it.
  const D2_LAYOUTS = [
    { value: 'dagre', label: 'Dagre', note: 'layers' },
    { value: 'elk', label: 'ELK', note: 'layers, straighter lines' },
    { value: 'tala', label: 'TALA', note: 'made for architecture diagrams' }
  ];
  // The themes of D2 that the editor's light and dark draw with, by D2's numbers for them, and
  // the colour of the page that each paints behind a diagram.
  const D2_THEMES = { light: { id: 0, page: '#FFFFFF' }, dark: { id: 200, page: '#1E1E2E' } };
  const GRAPHVIZ_ENGINES = [
    { value: 'dot', label: 'Dot', note: 'layers' },
    { value: 'neato', label: 'Neato', note: 'springs' },
    { value: 'fdp', label: 'Fdp', note: 'forces' },
    { value: 'sfdp', label: 'Sfdp', note: 'forces, large graphs' },
    { value: 'circo', label: 'Circo', note: 'circles' },
    { value: 'twopi', label: 'Twopi', note: 'rings' },
    { value: 'osage', label: 'Osage', note: 'packed clusters' },
    { value: 'patchwork', label: 'Patchwork', note: 'tree map' }
  ];
  const GRIDS = [
    { value: 'dots', label: 'Dots' },
    { value: 'grid', label: 'Lines' },
    { value: 'solid', label: 'None' }
  ];
  // What an exported picture has behind the drawing.
  const EXPORT_BACKGROUNDS = [
    { value: 'solid', label: 'Canvas' },
    { value: 'transparent', label: 'Transparent' }
  ];
  // The size of the editor's text.
  const FONT_DEFAULT = 13.5;
  const FONT_MIN = 10;
  const FONT_MAX = 24;
  const LAYOUTS = [
    { value: 'split', label: 'Side by side', icon: 'split', keys: 'Alt+1' },
    { value: 'stack', label: 'Stacked', icon: 'rows', keys: 'Alt+4' },
    { value: 'code', label: 'Source only', icon: 'code', keys: 'Alt+2' },
    { value: 'preview', label: 'Canvas only', icon: 'image', keys: 'Alt+3' }
  ];
  const DIAGRAM_LABELS = {
    'flowchart': 'Flowchart', 'flowchart-v2': 'Flowchart', 'flowchart-elk': 'Flowchart', 'graph': 'Flowchart',
    'sequence': 'Sequence', 'class': 'Class', 'classDiagram': 'Class', 'state': 'State', 'stateDiagram': 'State',
    'er': 'ER', 'gantt': 'Gantt', 'pie': 'Pie', 'mindmap': 'Mindmap', 'gitGraph': 'Git graph',
    'journey': 'User journey', 'quadrantChart': 'Quadrant', 'requirement': 'Requirement', 'c4': 'C4',
    'timeline': 'Timeline', 'sankey': 'Sankey', 'xychart': 'XY chart', 'block': 'Block', 'packet': 'Packet',
    'kanban': 'Kanban', 'architecture': 'Architecture', 'radar': 'Radar', 'treemap': 'Treemap', 'venn': 'Venn',
    'swimlane': 'Swimlane', 'ishikawa': 'Ishikawa', 'usecase': 'Use case', 'treeView': 'Tree view',
    'wardley': 'Wardley map', 'eventmodeling': 'Event model', 'cynefin': 'Cynefin', 'info': 'Info',
    'railroad': 'Railroad', 'railroad-ebnf': 'Railroad', 'railroad-abnf': 'Railroad', 'railroad-peg': 'Railroad'
  };
  const diagramLabel = (type) => DIAGRAM_LABELS[type]
    || String(type || 'Diagram').replace(/[-_]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, (c) => c.toUpperCase());

  /* ============================================================
     STATE & PERSISTENCE
     ============================================================ */
  // allograph keeps its own draft and settings: MermaiDaC, on the same site or disk, can't read a draw.io file.
  // A draft from when the editor was called MermaiDraw is moved here by the page, before this script runs.
  const STORAGE_KEY = 'allograph_state_v1';
  const DEFAULT_SPLIT = 42;
  const state = {
    fileName: 'diagram.mmd',
    fileHandle: null,
    savedText: DEFAULT_DOC,     // what the file on disk (or the pristine template) contains
    savedToDisk: false,
    // Light or dark, set by the switch in the title bar: the interface, the canvas and the diagram follow it.
    uiTheme: document.documentElement.getAttribute('data-ui-theme') === 'light' ? 'light' : 'dark',
    themes: { light: 'redux-color', dark: 'redux-dark-color' },   // the Mermaid theme chosen for each
    get theme() { return this.themes[this.uiTheme]; },
    engine: 'layered',          // how Mermaid lays a diagram out
    graphvizEngine: 'dot',      // how Graphviz lays out a graph that doesn't say
    d2Layout: 'dagre',          // how D2 lays out a diagram that doesn't say
    d2Sketch: false,            // whether D2 draws as if by hand, where the diagram doesn't say
    grid: 'dots',
    layout: 'split',
    split: DEFAULT_SPLIT,
    splitStack: DEFAULT_SPLIT,   // the same, for the stacked layout: the height of the source
    fontSize: FONT_DEFAULT,
    wrap: false,
    pngScale: 2,
    exportBg: 'solid',
    drawioPage: 0,              // the page shown of a draw.io file
    showStart: true             // whether the start screen comes up when allograph opens
  };

  const appEl = $('app');
  const code = $('code');
  docName = () => state.fileName;
  const docIsDrawio = () => kindOf(code.value) === 'drawio';
  const docIsD2 = () => kindOf(code.value) === 'd2';
  const docIsArchimate = () => kindOf(code.value) === 'archimate';
  const docIsUml = () => kindOf(code.value) === 'uml';
  const docIsBpmn = () => kindOf(code.value) === 'bpmn';
  const docHasPages = () => hasPages(kindOf(code.value));
  const docIsMermaid = () => kindOf(code.value) === 'mermaid';
  const oneOf = (list, value, fallback) => (list.some((o) => o.value === value) ? value : fallback);

  const themeMode = (theme) => (theme.dark ? 'dark' : 'light');
  // The themes on offer: those that suit the light or dark in use.
  const themeOffered = (theme) => themeMode(theme) === state.uiTheme;

  function loadState() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (_) { /* storage unavailable */ }
    if (!s || typeof s !== 'object') { code.value = DEFAULT_DOC; return; }
    code.value = typeof s.code === 'string' ? s.code : DEFAULT_DOC;
    state.savedText = typeof s.lastSavedContent === 'string' ? s.lastSavedContent : code.value;
    if (typeof s.fileName === 'string' && s.fileName.trim()) state.fileName = s.fileName;
    if (s.uiTheme === 'light' || s.uiTheme === 'dark') state.uiTheme = s.uiTheme;
    // A draft kept while the editor still drew with Mermaid 12 says so, or names no version.
    // Its `default` and `dark` are the designs that Mermaid 13 calls `classic` and
    // `classic-dark`, so the choice follows them there. Its layout was one of that version's:
    // it is kept where 13 has it too. Such a draft kept a layout for 13 apart, and a later one
    // keeps only that.
    const from12 = s.mermaidVersion !== MERMAID_MAJOR;
    const renamed = { 'default': 'classic', 'dark': 'classic-dark' };
    for (const mode of ['light', 'dark']) {
      const saved = s.mermaidThemes && s.mermaidThemes[mode];
      const theme = THEME_BY_ID.get((from12 && renamed[saved]) || saved);
      if (theme && themeMode(theme) === mode) state.themes[mode] = theme.id;
    }
    const savedLayout = s.mermaidLayout !== undefined ? s.mermaidLayout : from12 ? s.layoutEngine : s.layoutEngineV13;
    state.engine = oneOf(MERMAID_LAYOUTS, savedLayout, state.engine);
    state.graphvizEngine = oneOf(GRAPHVIZ_ENGINES, s.graphvizEngine, state.graphvizEngine);
    state.d2Layout = oneOf(D2_LAYOUTS, s.d2Layout, state.d2Layout);
    state.d2Sketch = s.d2Sketch === true;
    state.grid = oneOf(GRIDS, s.pattern, state.grid);
    state.layout = oneOf(LAYOUTS, s.layoutMode, state.layout);
    if (Number.isFinite(s.splitPercent)) state.split = clamp(s.splitPercent, 15, 85);
    if (Number.isFinite(s.splitStackPercent)) state.splitStack = clamp(s.splitStackPercent, 15, 85);
    if (Number.isFinite(s.fontSize)) state.fontSize = clamp(s.fontSize, 10, 24);
    if (typeof s.wordWrap === 'boolean') state.wrap = s.wordWrap;
    if ([1, 2, 3, 4].includes(s.pngScale)) state.pngScale = s.pngScale;
    if (s.exportBg === 'solid' || s.exportBg === 'transparent') state.exportBg = s.exportBg;
    if (Number.isInteger(s.drawioPage) && s.drawioPage >= 0) state.drawioPage = s.drawioPage;
    if (typeof s.startScreen === 'boolean') state.showStart = s.startScreen;
  }

  // False when the browser would not keep the draft: its storage is full, or switched off.
  let draftKept = true;

  function saveState() {
    let kept = true;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        code: code.value,
        // Left out while it equals the text, which halves what a large file needs.
        lastSavedContent: state.savedText === code.value ? undefined : state.savedText,
        fileName: state.fileName,
        uiTheme: state.uiTheme,
        mermaidThemes: state.themes,
        mermaidLayout: state.engine,
        mermaidVersion: MERMAID_MAJOR,
        graphvizEngine: state.graphvizEngine,
        d2Layout: state.d2Layout,
        d2Sketch: state.d2Sketch,
        pattern: state.grid,
        layoutMode: state.layout,
        splitPercent: state.split,
        splitStackPercent: state.splitStack,
        fontSize: state.fontSize,
        wordWrap: state.wrap,
        pngScale: state.pngScale,
        exportBg: state.exportBg,
        drawioPage: state.drawioPage,
        startScreen: state.showStart
      }));
    } catch (_) {
      kept = false;   // quota exceeded or storage disabled
    }
    if (kept !== draftKept) { draftKept = kept; updateDocMeta(); }
  }
  const persist = debounce(saveState, 250);
  window.addEventListener('pagehide', () => persist.flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist.flush(); });

  const isDirty = () => code.value !== state.savedText;

  /* ============================================================
     TOASTS
     ============================================================ */
  const toastsEl = $('toasts');

  function dismissToast(el) {
    if (el.classList.contains('out')) return;
    el.classList.add('out');
    setTimeout(() => el.remove(), 200);
  }

  function toast(message, type = 'success') {
    for (const t of [...toastsEl.children]) if (t.dataset.msg === message) t.remove();
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.dataset.msg = message;
    el.innerHTML = icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check') + '<span></span>';
    el.lastChild.textContent = message;
    toastsEl.appendChild(el);
    while (toastsEl.children.length > 3) toastsEl.firstChild.remove();
    setTimeout(() => dismissToast(el), type === 'error' ? 5200 : 2600);
    el.addEventListener('click', () => dismissToast(el));
  }

  /* ============================================================
     TOOLTIPS  (data-tip="Label" data-keys="Mod+S")
     ============================================================ */
  const tipEl = $('tooltip');
  let tipTimer = 0;
  let tipTarget = null;
  let tipHiddenAt = 0;

  function showTip(target) {
    if (!target.isConnected || target.getAttribute('aria-expanded') === 'true') return;
    tipEl.textContent = target.dataset.tip;
    if (target.dataset.keys) {
      const k = document.createElement('kbd');
      k.textContent = fmtKeys(target.dataset.keys);
      tipEl.appendChild(k);
    }
    const r = target.getBoundingClientRect();
    const t = tipEl.getBoundingClientRect();
    // Under what it describes, or over it where there is no room below.
    let top = r.bottom + 8;
    if (top + t.height > window.innerHeight - 6) top = r.top - t.height - 8;
    const left = clamp(r.left + r.width / 2 - t.width / 2, 6, window.innerWidth - t.width - 6);
    tipEl.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    tipEl.classList.add('show');
  }

  function hideTip() {
    clearTimeout(tipTimer);
    if (tipEl.classList.contains('show')) tipHiddenAt = performance.now();
    tipEl.classList.remove('show');
    tipTarget = null;
  }

  function queueTip(target, delay) {
    hideTip();
    tipTarget = target;
    tipTimer = setTimeout(() => showTip(target), delay);
  }

  document.addEventListener('pointerover', (e) => {
    const t = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
    if (t === tipTarget) return;
    if (!t || e.pointerType === 'touch') { hideTip(); return; }
    queueTip(t, performance.now() - tipHiddenAt < 400 ? 80 : 480);
  });
  document.addEventListener('focusin', (e) => {
    const t = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
    if (t && t.matches(':focus-visible')) queueTip(t, 300);
  });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('pointerdown', hideTip, true);
  document.addEventListener('keydown', hideTip, true);
  document.addEventListener('wheel', hideTip, { capture: true, passive: true });
  document.documentElement.addEventListener('mouseleave', hideTip);

  /* ============================================================
     POPOVERS
     ============================================================ */
  let pop = null; // { el, anchor }
  let popHeld = false;   // true while a choice in the popover changes the source, which takes the keyboard

  // It goes under the anchor, or over it when there is no room, with its start or its end aligned.
  // Where there is room on neither side, it stays whole inside the window, over the anchor.
  function placePopover(el, anchor, opts) {
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = clamp(opts.align === 'end' ? a.right - w : a.left, 8, Math.max(8, window.innerWidth - w - 8));
    let top = a.bottom + 6;
    if (top + h > window.innerHeight - 8 && a.top - h - 6 >= 8) top = a.top - h - 6;
    top = clamp(top, 8, Math.max(8, window.innerHeight - h - 8));
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
  }

  function closePopover(restoreFocus = false) {
    if (!pop) return;
    const { el, anchor } = pop;
    pop = null;
    el.hidden = true;
    anchor.setAttribute('aria-expanded', 'false');
    if (restoreFocus) anchor.focus({ preventScroll: true });
  }

  function openPopover(el, anchor, opts = {}) {
    closePopover();
    closeMenus(0, false);
    hideTip();
    if (opts.beforeOpen) opts.beforeOpen();
    el.hidden = false;
    anchor.setAttribute('aria-expanded', 'true');
    pop = { el, anchor };
    placePopover(el, anchor, opts);
    if (opts.afterOpen) opts.afterOpen();
    el.focus({ preventScroll: true });
  }

  function bindPopover(anchor, el, opts) {
    anchor.addEventListener('click', () => {
      if (pop && pop.el === el) closePopover();
      else openPopover(el, anchor, opts);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
      const items = [...el.querySelectorAll('button:not(:disabled)')];
      if (!items.length) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      let n = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : items.length - 1;
      if (i === -1 && e.key === 'ArrowUp') n = items.length - 1;
      items[(n + items.length) % items.length].focus();
    });
    el.addEventListener('focusout', (e) => {
      if (popHeld) return;
      if (pop && pop.el === el && e.relatedTarget instanceof Node && !el.contains(e.relatedTarget) && !anchor.contains(e.relatedTarget)) {
        closePopover();
      }
    });
  }

  document.addEventListener('pointerdown', (e) => {
    if (pop && !pop.el.contains(e.target) && !pop.anchor.contains(e.target)) closePopover();
  }, true);
  window.addEventListener('resize', () => closePopover());

  /* ============================================================
     MENUS — those of the menu bar, and the one that opens on the canvas
     ============================================================ */
  // A menu is a list of rows, worked out as it opens, so it always says how things stand now:
  //   { label, keys, note, checked, radio, disabled, run, keep, items, swatch }   a command or a menu
  //   { sep: true }                                                              a line between groups
  //   { head: 'Layout' }                                                         a heading over a group
  // `checked` is true or false for a choice and left out for a plain command; `radio` says the
  // choice is one of several. `items` makes the row a menu of its own: a function that gives its
  // rows. `keep` leaves the menu open after the click, as for the layers of a draw.io page.
  // The menus themselves are MENUS, further down, beside the commands that they list.
  const menusEl = $('menus');
  const menubarEl = $('menubar');
  const menuAllBtn = $('menu-all');
  const menuStack = [];        // the open menus, the outermost first: { el, spec, rows, item }
  let menuTitle = null;        // the title on the bar whose menu is open
  let menuTimer = 0;           // a menu about to open or close under a resting pointer
  let focusBeforeMenus = null; // where the keyboard last was, outside the menus

  document.addEventListener('focusin', (e) => {
    if (e.target instanceof Element && !e.target.closest('.menus, .menubar, .menu-all')) focusBeforeMenus = e.target;
  });

  // Writes a menu's rows: without what doesn't apply now, and without a line at either end.
  function fillMenu(menu) {
    const rows = [];
    for (const row of menu.spec()) {
      if (!row || (row.sep && (!rows.length || rows[rows.length - 1].sep))) continue;
      rows.push(row);
    }
    while (rows.length && rows[rows.length - 1].sep) rows.pop();
    menu.rows = rows;
    const ticks = rows.some((row) => row.checked !== undefined);
    menu.el.innerHTML = rows.map((row, i) => {
      if (row.sep) return '<div class="menu-sep" role="separator"></div>';
      if (row.head) return `<div class="menu-h" role="presentation">${esc(row.head)}</div>`;
      const role = row.checked === undefined ? 'menuitem' : row.radio ? 'menuitemradio' : 'menuitemcheckbox';
      const note = row.keys ? fmtKeys(row.keys) : row.note;
      return `<button type="button" class="menu-i" role="${role}" data-i="${i}" tabindex="-1"`
        + (row.checked === undefined ? '' : ` aria-checked="${!!row.checked}"`)
        + (row.items ? ' aria-haspopup="menu" aria-expanded="false"' : '')
        + (row.disabled ? ' disabled' : '') + '>'
        + (ticks ? `<span class="menu-tick">${row.checked ? icon('check') : ''}</span>` : '')
        + (row.swatch ? '<span class="swatch"></span>' : '')
        + `<span class="menu-t">${esc(row.label)}</span>`
        + (note ? `<span class="menu-k">${esc(note)}</span>` : '')
        + (row.items ? icon('chev-r', 'ic-sm') : '')
        + '</button>';
    }).join('');
    for (const el of menu.el.querySelectorAll('.swatch')) paintSwatch(el, rows[el.parentNode.dataset.i].swatch);
  }

  // `at`: under a title of the bar (`under`), beside the row it belongs to (`item`), or at a
  // point (`x`, `y`). Always inside the window.
  function placeMenu(el, at) {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left = at.x;
    let top = at.y;
    if (at.item) {
      const row = at.item.getBoundingClientRect();
      const parent = at.item.parentNode.getBoundingClientRect();
      left = parent.right - 3;
      if (left + w > window.innerWidth - 8) left = parent.left - w + 3;   // no room on that side
      top = row.top - 5;
    } else if (at.under) {
      const title = at.under.getBoundingClientRect();
      left = title.left;
      top = title.bottom + 5;
    }
    el.style.left = Math.round(clamp(left, 8, Math.max(8, window.innerWidth - w - 8))) + 'px';
    el.style.top = Math.round(clamp(top, 8, Math.max(8, window.innerHeight - h - 8))) + 'px';
  }

  function pushMenu(spec, at, label, swap) {
    const el = document.createElement('div');
    el.className = swap ? 'menu is-swap' : 'menu';
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', label);
    el.tabIndex = -1;
    const menu = { el, spec, rows: [], item: at.item || null };
    fillMenu(menu);
    menusEl.appendChild(el);
    placeMenu(el, at);
    menuStack.push(menu);
    return menu;
  }

  // Closes the menus from `depth` inwards. When the last one closes, the keyboard goes back to
  // where it was, unless something else is about to take it (`focusBack` false).
  function closeMenus(depth = 0, focusBack = true) {
    clearTimeout(menuTimer);
    if (menuStack.length <= depth) return;
    while (menuStack.length > depth) {
      const menu = menuStack.pop();
      if (menu.item) menu.item.setAttribute('aria-expanded', 'false');
      menu.el.remove();
    }
    if (depth) return;
    if (menuTitle) menuTitle.setAttribute('aria-expanded', 'false');
    menuTitle = null;
    const back = focusBeforeMenus instanceof HTMLElement && focusBeforeMenus.isConnected && !focusBeforeMenus.closest('[hidden]') ? focusBeforeMenus : code;
    if (focusBack) back.focus({ preventScroll: true });
  }

  const menuRows = (menu) => [...menu.el.querySelectorAll('.menu-i:not(:disabled)')];
  const menuOf = (el) => menuStack.find((menu) => menu.el === el.parentNode);

  function openSubmenu(menu, el, withKeyboard) {
    const depth = menuStack.indexOf(menu) + 1;
    let sub = menuStack[depth];
    if (!sub || sub.item !== el) {
      closeMenus(depth, false);
      const row = menu.rows[el.dataset.i];
      el.setAttribute('aria-expanded', 'true');
      sub = pushMenu(row.items, { item: el }, row.label, false);
    }
    const first = menuRows(sub)[0];
    if (withKeyboard && first) first.focus();
  }

  // Opens the menu of a title on the bar. With the keyboard, its first row is ready.
  function openBarMenu(title, withKeyboard) {
    const swap = !!menuTitle;
    closeMenus(0, false);
    closePopover();
    hideTip();
    const spec = title === menuAllBtn
      ? () => MENUS.map((m) => ({ label: m.label, items: m.items }))
      : MENUS[[...menubarEl.children].indexOf(title)].items;
    menuTitle = title;
    title.setAttribute('aria-expanded', 'true');
    const menu = pushMenu(spec, { under: title }, title.textContent.trim() || 'Menu', swap);
    const first = menuRows(menu)[0];
    if (withKeyboard && first) first.focus();
    else menu.el.focus({ preventScroll: true });
  }

  // Opens a menu at a point, as for a right click on the canvas.
  function openMenuAt(x, y, spec, label) {
    closeMenus(0, false);
    closePopover();
    hideTip();
    pushMenu(spec, { x, y }, label, false).el.focus({ preventScroll: true });
  }

  const stepBarMenu = (step) => {
    const titles = [...menubarEl.children];
    openBarMenu(titles[(titles.indexOf(menuTitle) + step + titles.length) % titles.length], true);
  };

  async function runMenuRow(menu, el, withKeyboard) {
    const row = menu.rows[el.dataset.i];
    if (!row || el.disabled) return;
    if (row.items) { openSubmenu(menu, el, withKeyboard); return; }
    if (!row.keep) {
      closeMenus();   // the keyboard goes back first, so a command that moves it has the last word
      row.run();
      return;
    }
    await row.run();
    if (!menuStack.includes(menu)) return;
    fillMenu(menu);
    const again = menu.el.querySelector(`.menu-i[data-i="${el.dataset.i}"]:not(:disabled)`) || menuRows(menu)[0];
    if (again) again.focus({ preventScroll: true });
  }

  menusEl.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('.menu-i') : null;
    const menu = el && menuOf(el);
    if (menu) runMenuRow(menu, el, e.detail === 0);
  });
  // The row under the pointer is the one the keyboard is on. A row with a menu of its own opens
  // it after a moment, and a menu left behind closes after one: time to cross to it slantwise.
  menusEl.addEventListener('pointermove', (e) => {
    const el = e.target instanceof Element && e.pointerType !== 'touch' ? e.target.closest('.menu-i') : null;
    const menu = el && !el.disabled && el !== document.activeElement ? menuOf(el) : null;
    if (!menu) return;
    el.focus({ preventScroll: true });
    clearTimeout(menuTimer);
    const depth = menuStack.indexOf(menu) + 1;
    if (el.hasAttribute('aria-haspopup')) menuTimer = setTimeout(() => openSubmenu(menu, el, false), 130);
    else if (menuStack.length > depth) menuTimer = setTimeout(() => closeMenus(depth, false), 240);
  });
  menusEl.addEventListener('keydown', (e) => {
    const menu = e.target instanceof Element ? menuStack.find((m) => m.el.contains(e.target)) : null;
    if (!menu) return;
    const depth = menuStack.indexOf(menu);
    const row = e.target.classList.contains('menu-i') ? e.target : null;
    const rows = menuRows(menu);
    const at = rows.indexOf(row);
    const onBar = menuTitle && menuTitle !== menuAllBtn;
    const leave = () => { const back = menu.item; closeMenus(depth, false); back.focus({ preventScroll: true }); };
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      if (rows.length) {
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : e.key === 'ArrowDown' ? at + 1 : at === -1 ? rows.length - 1 : at - 1;
        rows[(next + rows.length) % rows.length].focus();
      }
    } else if (e.key === 'ArrowRight') {
      if (row && row.hasAttribute('aria-haspopup')) openSubmenu(menu, row, true);
      else if (onBar) stepBarMenu(1);
    } else if (e.key === 'ArrowLeft') {
      if (depth) leave();
      else if (onBar) stepBarMenu(-1);
    } else if (e.key === 'Escape') {
      if (depth) leave();
      else closeMenus();
    } else if (e.key === 'Tab') {
      closeMenus();
    } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // A letter goes to the next row that starts with it.
      const letter = e.key.toLowerCase();
      const hit = [...rows.slice(at + 1), ...rows.slice(0, at + 1)].find((r) => r.querySelector('.menu-t').textContent.toLowerCase().startsWith(letter));
      if (hit) hit.focus();
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  });
  // The keyboard left the menus for something else: they close.
  menusEl.addEventListener('focusout', (e) => {
    const to = e.relatedTarget;
    if (menuStack.length && to instanceof Element && !to.closest('.menus, .menubar, .menu-all')) closeMenus(0, false);
  });

  // The bar: a press opens a menu, and with one open the pointer moves along to the others.
  for (const host of [menubarEl, menuAllBtn]) {
    const titleOf = (e) => (e.target instanceof Element ? e.target.closest('button') : null);
    host.addEventListener('pointerdown', (e) => {
      const title = titleOf(e);
      if (!title || e.button !== 0) return;
      e.preventDefault();   // the keyboard stays where it is until the menu takes it
      if (menuTitle === title) closeMenus();
      else openBarMenu(title, false);
    });
    host.addEventListener('click', (e) => {
      const title = titleOf(e);
      if (!title || e.detail !== 0) return;   // Enter or Space: the pointer has opened it already
      if (menuTitle === title) closeMenus(0, false);
      else openBarMenu(title, true);
    });
  }
  menubarEl.addEventListener('pointerover', (e) => {
    const title = e.target instanceof Element && e.pointerType !== 'touch' ? e.target.closest('button') : null;
    if (title && menuTitle && menuTitle !== title) openBarMenu(title, false);
  });
  menubarEl.addEventListener('keydown', (e) => {
    const titles = [...menubarEl.children];
    const at = titles.indexOf(document.activeElement);
    if (at === -1) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = titles[(at + (e.key === 'ArrowRight' ? 1 : -1) + titles.length) % titles.length];
      if (menuTitle) openBarMenu(next, true);
      else next.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      openBarMenu(titles[at], true);
    } else if (e.key === 'Escape' && !menuTitle) {
      e.preventDefault();
      e.stopPropagation();
      (focusBeforeMenus instanceof HTMLElement && focusBeforeMenus.isConnected ? focusBeforeMenus : code).focus({ preventScroll: true });
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (menuStack.length && e.target instanceof Element && !e.target.closest('.menus, .menubar, .menu-all')) closeMenus(0, false);
  }, true);
  document.addEventListener('wheel', (e) => {
    if (menuStack.length && e.target instanceof Element && !e.target.closest('.menus')) closeMenus(0, false);
  }, { capture: true, passive: true });
  window.addEventListener('resize', () => closeMenus(0, false));
  window.addEventListener('blur', () => closeMenus(0, false));

  /* ============================================================
     MODALS
     ============================================================ */
  const modals = []; // stack of { el, prev, dismiss }

  function openModal(el, focusEl, dismiss) {
    closePopover();
    closeMenus(0, false);
    hideTip();
    const top = modals[modals.length - 1];
    if (top) top.el.inert = true;
    appEl.inert = true;
    modals.push({ el, prev: document.activeElement, dismiss });
    el.hidden = false;
    (focusEl || el).focus({ preventScroll: true });
  }

  function closeModal(el) {
    const i = modals.findIndex((m) => m.el === el);
    if (i === -1) return;
    const [m] = modals.splice(i, 1);
    el.hidden = true;
    el.inert = false;
    const top = modals[modals.length - 1];
    if (top) top.el.inert = false;
    else appEl.inert = false;
    const prev = m.prev instanceof HTMLElement && m.prev.isConnected && m.prev !== document.body && !m.prev.closest('[hidden]') ? m.prev : code;
    prev.focus({ preventScroll: true });
  }

  const isModalOpen = (el) => modals.some((m) => m.el === el);

  for (const el of document.querySelectorAll('.modal')) {
    el.addEventListener('pointerdown', (e) => {
      if (e.target !== el) return;
      const m = modals.find((x) => x.el === el);
      if (m && m.dismiss) m.dismiss();
    });
  }

  const confirmEl = $('modal-confirm');
  function confirmDialog({ title, body, ok = 'Discard' }) {
    return new Promise((resolve) => {
      const okBtn = $('confirm-ok');
      const cancelBtn = $('confirm-cancel');
      $('confirm-title').textContent = title;
      $('confirm-body').textContent = body;
      okBtn.textContent = ok;
      const done = (value) => {
        okBtn.onclick = cancelBtn.onclick = null;
        closeModal(confirmEl);
        resolve(value);
      };
      okBtn.onclick = () => done(true);
      cancelBtn.onclick = () => done(false);
      openModal(confirmEl, cancelBtn, () => done(false));
    });
  }

  // Resolves true when it is safe to replace the editor content.
  async function confirmDiscard(action) {
    if (!isDirty() || !code.value.trim()) return true;
    return confirmDialog({
      title: 'Discard unsaved changes?',
      body: `“${state.fileName}” has edits that are not saved to a file. ${action} will replace them.`,
      ok: 'Discard changes'
    });
  }

  /* ============================================================
     SEGMENTED CONTROLS
     ============================================================ */
  const segs = [];

  function fillSeg(el, options) {
    el.innerHTML = options.map((o) =>
      `<button type="button" role="radio" data-value="${esc(String(o.value))}"`
      + (o.icon ? ` aria-label="${esc(o.label)}" data-tip="${esc(o.label)}"` : o.tip ? ` data-tip="${esc(o.tip)}"` : '')
      + (o.keys ? ` data-keys="${o.keys}"` : '')
      + `>${o.icon ? icon(o.icon) : esc(o.label)}</button>`
    ).join('');
    el.dataset.opts = options.map((o) => o.value).join('|');
  }

  // `options` may be a function, for a control whose choices change.
  function buildSeg(el, options, get, set) {
    const list = typeof options === 'function' ? options : () => options;
    fillSeg(el, list());
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-value]');
      if (!btn) return;
      const opt = list().find((o) => String(o.value) === btn.dataset.value);
      if (opt && opt.value !== get()) set(opt.value);
    });
    segs.push({ el, get, list });
  }

  function syncSegs() {
    for (const { el, get, list } of segs) {
      const options = list();
      if (el.dataset.opts !== options.map((o) => o.value).join('|')) fillSeg(el, options);
      const v = String(get());
      for (const b of el.children) b.setAttribute('aria-checked', String(b.dataset.value === v));
    }
  }

  /* ============================================================
     CODE EDITOR — highlighted mirror under a transparent textarea
     ============================================================ */
  const editorEl = $('editor');
  const edScroll = $('ed-scroll');
  const edLines = $('ed-lines');
  const TAB = 4;
  const INDENT = ' '.repeat(TAB);

  const KEYWORDS = new Set((
    'subgraph end direction participant actor loop alt else opt par and critical option break rect note '
    + 'activate deactivate autonumber title section class classDef style linkStyle click state namespace '
    + 'dateFormat axisFormat tickInterval excludes includes todayMarker weekday commit branch checkout switch '
    + 'merge cherry-pick group service junction x-axis y-axis bar line quadrant-1 quadrant-2 quadrant-3 '
    + 'quadrant-4 accTitle accDescr root showData box create destroy link links properties details columns '
    + 'block space interpolate'
  ).split(' '));
  const INLINE_KEYWORDS = {
    participant: new Set(['as']), actor: new Set(['as']), state: new Set(['as']),
    note: new Set(['left', 'right', 'of', 'over']),
    service: new Set(['in']), group: new Set(['in']), junction: new Set(['in']),
    commit: new Set(['id', 'tag', 'type']), merge: new Set(['id', 'tag', 'type']), branch: new Set(['order']),
    click: new Set(['href', 'call', 'callback']),
    direction: new Set(['TB', 'TD', 'BT', 'LR', 'RL'])
  };
  const DIRECTIONS = new Set(['TB', 'TD', 'BT', 'LR', 'RL']);

  const RE_STR = /"(?:[^"\\]|\\.)*"?/y;
  const RE_ER = /[|}][|o](?:--|\.\.)[|o][|{]/y;
  const RE_ARROW = /(?:<\||(?<!\w)[xo*<](?=--|==|-\.))?(?:-\.+->?|-{2,}|={2,}|~{3,}|(?<![\w.])\.\.(?![\w.]))(?:\|>|>>|[>)]|[xo*](?!\w))?|-?->>|->|-x(?!\w)|-\)/y;
  const RE_NUM = /\d+(?:\.\d+)?[A-Za-z%]*/y;
  const RE_WORD = /[A-Za-z_]\w*/y;
  const RE_WORD_FIRST = /[A-Za-z_]\w*(?:-(?!-)\w+)*/y;
  const RE_OPEN = /[[({]+/y;
  const RE_CLOSE = /[\])}]+/y;

  const tk = (cls, text) => `<span class="tk-${cls}">${esc(text)}</span>`;

  // A line of XML (a draw.io file) is highlighted on its own, so its kind is where it starts:
  // in text, inside a tag, inside a comment, or inside a "…" or '…' attribute value.
  const XML_TEXT = 3;
  const XML_TAG = 4;
  const XML_COMMENT = 5;
  const XML_DQ = 6;
  const XML_SQ = 7;
  const XML_COMMENT_OPEN = '<\x21--';   // spelled so the build can put this script inside the page
  const RE_XML_OPEN = /<[/?!]?/y;
  const RE_XML_NAME = /[^\s<>/="'?]+/y;

  // Walks one line from `state`, passes each piece to `emit(class, text)` when there is one, and
  // returns the state the next line starts in.
  function scanXml(text, state, emit) {
    const n = text.length;
    const put = (cls, from, to) => { if (emit && to > from) emit(cls, text.slice(from, to)); };
    let i = 0;
    while (i < n) {
      if (state === XML_COMMENT) {
        const end = text.indexOf('-->', i);
        const stop = end === -1 ? n : end + 3;
        put('comment', i, stop);
        i = stop;
        if (end !== -1) state = XML_TEXT;
      } else if (state === XML_DQ || state === XML_SQ) {
        const end = text.indexOf(state === XML_DQ ? '"' : "'", i);
        const stop = end === -1 ? n : end + 1;
        put('str', i, stop);
        i = stop;
        if (end !== -1) state = XML_TAG;
      } else if (state === XML_TAG) {
        const ch = text[i];
        if (ch === '>' || ((ch === '/' || ch === '?') && text[i + 1] === '>')) {
          const stop = ch === '>' ? i + 1 : i + 2;
          put('punc', i, stop);
          i = stop;
          state = XML_TEXT;
        } else if (ch === '"' || ch === "'") {
          const end = text.indexOf(ch, i + 1);
          const stop = end === -1 ? n : end + 1;
          put('str', i, stop);
          i = stop;
          if (end === -1) state = ch === '"' ? XML_DQ : XML_SQ;
        } else if (ch === '=') {
          put('punc', i, i + 1);
          i++;
        } else {
          RE_XML_NAME.lastIndex = i;
          const m = RE_XML_NAME.exec(text);
          const stop = m ? i + m[0].length : i + 1;
          put(m ? 'meta' : null, i, stop);
          i = stop;
        }
      } else {
        const lt = text.indexOf('<', i);
        if (lt === -1) { put(null, i, n); break; }
        put(null, i, lt);
        if (text.startsWith(XML_COMMENT_OPEN, lt)) {
          const end = text.indexOf('-->', lt + 4);
          const stop = end === -1 ? n : end + 3;
          put('comment', lt, stop);
          i = stop;
          if (end === -1) state = XML_COMMENT;
        } else {
          RE_XML_OPEN.lastIndex = lt;
          const open = RE_XML_OPEN.exec(text)[0];
          put('punc', lt, lt + open.length);
          i = lt + open.length;
          RE_XML_NAME.lastIndex = i;
          const m = RE_XML_NAME.exec(text);
          if (m) { put('kw', i, i + m[0].length); i += m[0].length; }
          state = XML_TAG;
        }
      }
    }
    return state;
  }

  // PlantUML: its comments, the lines that open with @ or !, its words, arrows, strings and
  // colours. Past the colon that starts a message or a label, the words are text.
  const PUML = 8;           // a line of PlantUML
  const PUML_COMMENT = 9;   // one inside a comment that runs over lines: /' ... '/
  const PUML_WORDS = new Set(('abstract activate actor agent also alt annotation archimate artifact as autonumber bottom boundary box break caption card case '
    + 'circle class cloud collections component control critical database deactivate destroy detach direction down else elseif end endfooter endfork '
    + 'endheader endif endlegend endnote endsplit endswitch endtitle endwhile entity enum exception file folder footer fork frame group header hexagon hide '
    + 'if interface is json kill label left legend loop map namespace newpage node note object of on opt over package par participant partition person '
    + 'port protocol queue rectangle ref repeat return right scale show skinparam split stack start state stop storage struct switch then title together '
    + 'top up usecase while').split(' '));
  const RE_PUML_ARROW = /(?:[<>*#^+|]|\\\\|\/\/)*[-.=~]+(?:\[[^\]\n]*\])?[-.=~]*(?:[<>*#^+|]|\\\\|\/\/)*/y;
  const RE_PUML_WORD = /[A-Za-z_]\w*/y;
  function highlightPlantuml(text, kind) {
    const head = text.trimStart();
    if (kind === PUML_COMMENT || head[0] === "'" || head.startsWith("/'")) return tk('comment', text);
    let i = text.length - head.length;
    let out = esc(text.slice(0, i));
    const opener = /^[@!]\w+/.exec(head);
    if (opener) { out += tk('meta', opener[0]); i += opener[0].length; }
    let plain = '';
    let said = false;
    const n = text.length;
    const flush = () => { if (plain) { out += esc(plain); plain = ''; } };
    const emit = (cls, t) => { flush(); out += tk(cls, t); i += t.length; };
    const take = (re) => { re.lastIndex = i; const m = re.exec(text); return m && m[0] ? m[0] : null; };
    while (i < n) {
      const ch = text[i];
      let t;
      if (ch === '"' && (t = take(RE_STR))) { emit('str', t); continue; }
      if (said) { plain += ch; i++; continue; }
      if (ch === ':') { said = true; emit('punc', ch); continue; }
      if (ch === '<' && text[i + 1] === '<' && text.indexOf('>>', i + 2) !== -1) { emit('label', text.slice(i, text.indexOf('>>', i + 2) + 2)); continue; }
      if (ch === '#' && /\w/.test(text[i + 1] || '')) { emit('num', /^#\w+/.exec(text.slice(i))[0]); continue; }
      if ('-.=~<>*^|\\/+#'.includes(ch) && (t = take(RE_PUML_ARROW)) && t.length > 1) { emit('arrow', t); continue; }
      if (/[A-Za-z_]/.test(ch)) {
        t = take(RE_PUML_WORD);
        if (PUML_WORDS.has(t.toLowerCase())) emit('kw', t);
        else { plain += t; i += t.length; }
        continue;
      }
      if (ch >= '0' && ch <= '9' && !/\w/.test(text[i - 1] || '')) { emit('num', take(RE_NUM)); continue; }
      if ('{}()[]'.includes(ch)) { emit('punc', ch); continue; }
      plain += ch; i++;
    }
    flush();
    return out;
  }

  // Graphviz's DOT: its comments, its words, the names of attributes, arrows, strings and numbers.
  const DOT = 10;           // a line of DOT
  const DOT_COMMENT = 11;   // one inside a comment that runs over lines: /* ... */
  const RE_DOT_WORD = /[A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*/y;
  function highlightDot(text, kind) {
    let out = '';
    let plain = '';
    let i = 0;
    const n = text.length;
    const flush = () => { if (plain) { out += esc(plain); plain = ''; } };
    const emit = (cls, t) => { flush(); out += tk(cls, t); i += t.length; };
    const take = (re) => { re.lastIndex = i; const m = re.exec(text); return m && m[0] ? m[0] : null; };
    if (kind === DOT_COMMENT) {
      // The comment that an earlier line opened ends on this one, or runs on past it.
      const end = text.indexOf('*/');
      emit('comment', end === -1 ? text : text.slice(0, end + 2));
    }
    while (i < n) {
      const ch = text[i];
      let t;
      if (ch === '"' && (t = take(RE_STR))) { emit('str', t); continue; }
      // A comment runs to the end of the line; one that opens with /* may end before it.
      if ((ch === '/' && text[i + 1] === '/') || (ch === '#' && !text.slice(0, i).trim())) { emit('comment', text.slice(i)); continue; }
      if (ch === '/' && text[i + 1] === '*') { const end = text.indexOf('*/', i + 2); emit('comment', end === -1 ? text.slice(i) : text.slice(i, end + 2)); continue; }
      if (ch === '-' && (text[i + 1] === '>' || text[i + 1] === '-')) { emit('arrow', text.substr(i, 2)); continue; }
      if (/[A-Za-z_\u0080-\uffff]/.test(ch)) {
        t = take(RE_DOT_WORD);
        const word = t.toLowerCase();
        if (word === 'graph' || word === 'digraph' || word === 'strict') emit('type', t);
        else if (word === 'subgraph' || word === 'node' || word === 'edge') emit('kw', t);
        else if (/^\s*=/.test(text.slice(i + t.length))) emit('meta', t);   // the name of an attribute
        else { plain += t; i += t.length; }
        continue;
      }
      if ((ch >= '0' && ch <= '9') || (ch === '.' && /\d/.test(text[i + 1] || ''))) { emit('num', /^\d*\.?\d*/.exec(text.slice(i))[0]); continue; }
      if ('{}[];,='.includes(ch)) { emit('punc', ch); continue; }
      plain += ch; i++;
    }
    flush();
    return out;
  }

  // D2: its comments, strings and arrows, the keys that a colon follows, and D2's own words
  // among those keys.
  const D2 = 12;        // a line of D2
  const D2_TEXT = 13;   // one inside a block of text that runs over lines: |md ... |
  const D2_WORDS = new Set(('shape label icon style near direction link tooltip width height top left class classes vars constraint grid-rows grid-columns grid-gap '
    + 'vertical-gap horizontal-gap layers scenarios steps source-arrowhead target-arrowhead opacity fill stroke stroke-width stroke-dash border-radius shadow multiple '
    + 'double-border font font-size font-color bold italic underline text-transform animated filled fill-pattern d2-config layout-engine theme-id dark-theme-id sketch '
    + 'pad center').split(' '));
  const RE_D2_WORD = /[A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*(?:-[A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*)*/y;
  const RE_D2_ARROW = /<->|->|<-|--/y;
  const RE_STR_SINGLE = /'(?:[^'\\\n]|\\.)*'?/y;
  function highlightD2(text, kind) {
    if (kind === D2_TEXT) return tk('str', text);
    let out = '';
    let plain = '';
    let i = 0;
    const n = text.length;
    const flush = () => { if (plain) { out += esc(plain); plain = ''; } };
    const emit = (cls, t) => { flush(); out += tk(cls, t); i += t.length; };
    const take = (re) => { re.lastIndex = i; const m = re.exec(text); return m && m[0] ? m[0] : null; };
    while (i < n) {
      const ch = text[i];
      let t;
      if (ch === '"' && (t = take(RE_STR))) { emit('str', t); continue; }
      if (ch === "'" && (t = take(RE_STR_SINGLE))) { emit('str', t); continue; }
      // A comment starts a line, or follows a space, and runs to the end of the line.
      if (ch === '#' && (!i || /\s/.test(text[i - 1]))) { emit('comment', text.slice(i)); continue; }
      // A bar opens a block of text, which is the rest of the line and may be more lines.
      if (ch === '|') { emit('str', text.slice(i)); continue; }
      if ((ch === '-' || ch === '<') && (t = take(RE_D2_ARROW))) { emit('arrow', t); continue; }
      if (/[A-Za-z_\u0080-\uffff]/.test(ch)) {
        t = take(RE_D2_WORD);
        const keyed = /^\s*[:.]/.test(text.slice(i + t.length));
        if (keyed && D2_WORDS.has(t)) emit('kw', t);
        else if (/^\s*:/.test(text.slice(i + t.length))) emit('meta', t);
        else { plain += t; i += t.length; }
        continue;
      }
      if ((ch >= '0' && ch <= '9') && !/[\w-]/.test(text[i - 1] || '')) { emit('num', /^\d+\.?\d*/.exec(text.slice(i))[0]); continue; }
      if ('{}[];:'.includes(ch)) { emit('punc', ch); continue; }
      plain += ch; i++;
    }
    flush();
    return out;
  }

  // kind: 0 = body line, 1 = YAML front matter, 2 = diagram declaration line, 3 to 7 = XML,
  // 8 and 9 = PlantUML, 10 and 11 = DOT, 12 and 13 = D2
  function highlight(text, kind) {
    if (!text) return '';
    if (kind >= D2) return highlightD2(text, kind);
    if (kind >= DOT) return highlightDot(text, kind);
    if (kind >= PUML) return highlightPlantuml(text, kind);
    if (kind >= XML_TEXT) {
      let html = '';
      scanXml(text, kind, (cls, piece) => { html += cls ? tk(cls, piece) : esc(piece); });
      return html;
    }
    if (kind === 1) {
      if (/^\s*---\s*$/.test(text)) return tk('meta', text);
      const m = /^(\s*(?:-\s+)?)([\w.-]+)(\s*:)(.*)$/.exec(text);
      return m ? esc(m[1]) + tk('meta', m[2]) + tk('punc', m[3]) + (m[4] ? tk('str', m[4]) : '') : esc(text);
    }
    const head = text.trimStart();
    if (head.startsWith('%%{')) return tk('meta', text);
    if (head.startsWith('%%')) return tk('comment', text);

    let out = '';
    let plain = '';
    let i = 0;
    let depth = 0;        // bracket nesting: label text inside brackets stays plain
    let first = true;     // no token seen yet on this line
    let lineKw = '';
    const n = text.length;
    const flush = () => { if (plain) { out += esc(plain); plain = ''; } };
    const take = (re) => { re.lastIndex = i; const m = re.exec(text); return m && m[0] ? m[0] : null; };
    const emit = (cls, t) => { flush(); out += tk(cls, t); i += t.length; first = false; };

    while (i < n) {
      const ch = text[i];
      if (ch === ' ' || ch === '\t') { plain += ch; i++; continue; }
      let t;
      if (ch === '"') { emit('str', take(RE_STR)); continue; }
      if (depth === 0 && (ch === '|' || ch === '}') && (t = take(RE_ER))) { emit('arrow', t); continue; }
      if (ch === '[' || ch === '(' || ch === '{') { t = take(RE_OPEN); depth += t.length; emit('punc', t); continue; }
      if (ch === ']' || ch === ')' || ch === '}') { t = take(RE_CLOSE); depth = Math.max(0, depth - t.length); emit('punc', t); continue; }
      if (depth > 0) { plain += ch; i++; continue; }
      if ((t = take(RE_ER)) || (t = take(RE_ARROW))) {
        emit('arrow', t);
        if (text[i] === '|') {
          const j = text.indexOf('|', i + 1);
          if (j !== -1) emit('label', text.slice(i, j + 1));
        }
        continue;
      }
      if (ch >= '0' && ch <= '9' && !/\w/.test(text[i - 1] || '')) { emit('num', take(RE_NUM)); continue; }
      if (/[A-Za-z_]/.test(ch)) {
        t = take(first ? RE_WORD_FIRST : RE_WORD);
        let cls = null;
        if (first) {
          lineKw = t.toLowerCase();
          if (kind === 2) cls = 'type';
          else if (KEYWORDS.has(t) || KEYWORDS.has(lineKw)) cls = 'kw';
        } else if (kind === 2 ? DIRECTIONS.has(t) : (INLINE_KEYWORDS[lineKw] && INLINE_KEYWORDS[lineKw].has(t))) {
          cls = 'kw';
        }
        if (cls) emit(cls, t);
        else { plain += t; i += t.length; first = false; }
        continue;
      }
      plain += ch; i++; first = false;
    }
    flush();
    return out;
  }

  // A line is known by its kind and its text: one character for the kind, "0" onwards, then the text.
  const hlCache = new Map();
  function lineHtml(sig) {
    let html = hlCache.get(sig);
    if (html === undefined) {
      if (hlCache.size > 4000) hlCache.clear();
      html = highlight(sig.slice(1), sig.charCodeAt(0) - 48);
      hlCache.set(sig, html);
    }
    return html;
  }

  function lineKinds(lines, src) {
    const kinds = new Uint8Array(lines.length);
    let i = 0;
    const first = lines.find((ln) => ln.trim());
    if (first && isDrawio(first)) {
      let at = XML_TEXT;
      for (; i < lines.length; i++) {
        kinds[i] = at;
        at = scanXml(lines[i], at, null);
      }
      return kinds;
    }
    if (first && /^\s*@start/i.test(lines.find((ln) => ln.trim() && !/^\s*'/.test(ln)) || '')) {
      let inside = false;
      for (; i < lines.length; i++) {
        kinds[i] = inside ? PUML_COMMENT : PUML;
        if (inside) inside = !lines[i].includes("'/");
        else inside = lines[i].includes("/'") && !lines[i].includes("'/", lines[i].indexOf("/'") + 2);
      }
      return kinds;
    }
    if (first && isDot(src)) {
      let inside = false;
      for (; i < lines.length; i++) {
        kinds[i] = inside ? DOT_COMMENT : DOT;
        if (inside) inside = !lines[i].includes('*/');
        else inside = lines[i].includes('/*') && !lines[i].includes('*/', lines[i].indexOf('/*') + 2);
      }
      return kinds;
    }
    if (first && isD2(src)) {
      // A block of text opens with a bar at the end of a line, after any name for what it is
      // written in, and ends on a line that starts with a bar.
      let inside = false;
      for (; i < lines.length; i++) {
        const closes = inside && /^\s*\|/.test(lines[i]);
        kinds[i] = inside && !closes ? D2_TEXT : D2;
        if (closes) inside = false;
        else if (!inside) inside = /:\s*\|+`*[A-Za-z]*\s*$/.test(lines[i]);
      }
      return kinds;
    }
    if (/^\s*---\s*$/.test(lines[0])) {
      let end = -1;
      for (let j = 1; j < lines.length; j++) if (/^\s*---\s*$/.test(lines[j])) { end = j; break; }
      if (end > 0) { kinds.fill(1, 0, end + 1); i = end + 1; }
    }
    for (; i < lines.length; i++) {
      const t = lines[i].trim();
      if (t && !t.startsWith('%%')) { kinds[i] = 2; break; }
    }
    return kinds;
  }

  function makeRow(sig) {
    const row = document.createElement('div');
    row.className = 'ed-line';
    row.innerHTML = '<span class="ed-num"></span><span class="ed-text"></span>';
    row.lastChild.innerHTML = lineHtml(sig);
    return row;
  }

  let edSigs = [];
  let edActiveRow = null;
  let edErrorRow = null;
  let errorLine = null; // 1-based line of the current syntax error, if known

  // Re-render only the rows that changed since the last call.
  function renderEditor() {
    const lines = code.value.split('\n');
    const kinds = lineKinds(lines, code.value);
    const next = lines.map((ln, i) => String.fromCharCode(48 + kinds[i]) + ln);
    const prev = edSigs;
    const max = Math.min(prev.length, next.length);
    let a = 0;
    while (a < max && prev[a] === next[a]) a++;
    let pe = prev.length;
    let ne = next.length;
    while (pe > a && ne > a && prev[pe - 1] === next[ne - 1]) { pe--; ne--; }

    const rows = edLines.children;
    const common = Math.min(pe, ne) - a;
    for (let i = 0; i < common; i++) rows[a + i].lastChild.innerHTML = lineHtml(next[a + i]);
    if (ne - a > common) {
      const frag = document.createDocumentFragment();
      for (let i = a + common; i < ne; i++) frag.appendChild(makeRow(next[i]));
      edLines.insertBefore(frag, rows[a + common] || null);
    } else {
      for (let i = pe - 1; i >= a + common; i--) rows[i].remove();
    }
    edSigs = next;

    editorEl.style.setProperty('--digits', String(Math.max(2, String(next.length).length)));
    $('st-lines').textContent = `${next.length} ${next.length === 1 ? 'line' : 'lines'}`;
    $('st-chars').textContent = `${code.value.length.toLocaleString()} chars`;
    markErrorRow();
    updateCursor();
  }

  function markErrorRow() {
    const row = errorLine ? edLines.children[errorLine - 1] || null : null;
    if (row === edErrorRow) return;
    if (edErrorRow) edErrorRow.classList.remove('is-error');
    if (row) row.classList.add('is-error');
    edErrorRow = row;
  }

  function updateCursor() {
    const v = code.value;
    const s = code.selectionStart;
    const e = code.selectionEnd;
    const pos = code.selectionDirection === 'backward' ? s : e;
    let line = 0;
    let lineStart = 0;
    for (let i = v.indexOf('\n'); i !== -1 && i < pos; i = v.indexOf('\n', i + 1)) { line++; lineStart = i + 1; }
    $('st-cursor').textContent = `Ln ${line + 1}, Col ${pos - lineStart + 1}` + (s !== e ? `  (${e - s} selected)` : '');

    const row = document.activeElement === code && s === e ? edLines.children[line] || null : null;
    if (row !== edActiveRow) {
      if (edActiveRow) edActiveRow.classList.remove('is-active');
      if (row) row.classList.add('is-active');
      edActiveRow = row;
    }
    followCaret();
  }

  function applyTypography() {
    chWidth = 0;   // the font is about to change
    editorEl.style.setProperty('--ed-fs', state.fontSize + 'px');
    editorEl.style.setProperty('--ed-lh', Math.round(state.fontSize * 1.62) + 'px');
    editorEl.classList.toggle('is-wrap', state.wrap);
    code.wrap = state.wrap ? 'soft' : 'off';
  }

  function lineRange(lineNumber) {
    const v = code.value;
    let start = 0;
    for (let n = 1; n < lineNumber; n++) {
      const nl = v.indexOf('\n', start);
      if (nl === -1) break;
      start = nl + 1;
    }
    let end = v.indexOf('\n', start);
    if (end === -1) end = v.length;
    return [start, end];
  }

  function jumpToLine(lineNumber) {
    const n = clamp(lineNumber, 1, edSigs.length);
    const [start, end] = lineRange(n);
    code.focus({ preventScroll: true });
    code.setSelectionRange(start, end);
    const row = edLines.children[n - 1];
    if (row) row.scrollIntoView({ block: 'center' });
    edScroll.scrollLeft = 0;
  }

  // Brings the line of this place in the text into view, without moving the caret.
  function showOffset(offset, block = 'start') {
    const row = edLines.children[code.value.slice(0, offset).split('\n').length - 1];
    if (!row) return;
    const box = row.getBoundingClientRect();
    const frame = edScroll.getBoundingClientRect();
    if (box.top < frame.top || box.bottom > frame.bottom) row.scrollIntoView({ block });
  }

  let chWidth = 0;   // the width of a character in the editor's font, measured when first needed
  function charWidth() {
    if (!chWidth) {
      const probe = document.createElement('span');
      probe.textContent = '0'.repeat(40);
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
      editorEl.appendChild(probe);
      chWidth = probe.getBoundingClientRect().width / 40;
      probe.remove();
    }
    return chWidth;
  }

  // Selects a stretch of the text and brings its start into view, unless it is there already.
  function revealRange(start, end) {
    code.focus({ preventScroll: true });
    code.setSelectionRange(start, end);
    const row = edLines.children[code.value.slice(0, start).split('\n').length - 1];
    if (!row) return;
    const box = row.getBoundingClientRect();
    const frame = edScroll.getBoundingClientRect();
    if (box.top < frame.top || box.bottom > frame.bottom) row.scrollIntoView({ block: 'center' });
    // Sideways too: the lines of a draw.io file are long.
    const gutter = row.firstChild.offsetWidth;
    const x = state.wrap ? 0 : (start - (code.value.lastIndexOf('\n', start - 1) + 1)) * charWidth();
    edScroll.scrollLeft = x < edScroll.clientWidth - gutter - 120 ? 0 : x - 60;
  }

  // Apply an edit through the browser's editing pipeline so native undo/redo keeps working.
  function edit(start, end, text, selStart, selEnd) {
    code.focus({ preventScroll: true });
    if (start !== end || text !== '') {
      code.setSelectionRange(start, end);
      let ok = false;
      try {
        ok = text === '' ? document.execCommand('delete') : document.execCommand('insertText', false, text);
      } catch (_) { ok = false; }
      if (!ok) {
        code.setRangeText(text, start, end, 'end');
        code.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    if (selStart != null) code.setSelectionRange(selStart, selEnd == null ? selStart : selEnd);
  }

  // Bounds of the full lines touched by the selection (a selection ending at column 0 excludes that line).
  function blockBounds(v, s, e) {
    if (e > s && v[e - 1] === '\n') e--;
    const ls = v.lastIndexOf('\n', s - 1) + 1;
    let le = v.indexOf('\n', e);
    if (le === -1) le = v.length;
    return [ls, le];
  }

  const editorActions = {
    toggleComment() {
      const v = code.value, s = code.selectionStart, e = code.selectionEnd;
      const [ls, le] = blockBounds(v, s, e);
      const block = v.slice(ls, le);
      const lines = block.split('\n');
      const filled = lines.filter((l) => l.trim());
      if (!filled.length) return;
      // Mermaid comments start with %%; in a draw.io file each line becomes an XML comment.
      const xml = isDrawio(v);
      // PlantUML's comments start with an apostrophe, DOT's with two slashes and D2's with a hash.
      const mark = isPlantuml(v) ? "'" : isDot(v) ? '//' : kindOf(v) === 'd2' ? '#' : null;
      if (mark) {
        const on = new RegExp(`^(\\s*)${mark}\\s?`);
        const off = filled.every((l) => on.test(l));
        const changed = lines.map((l) => (!l.trim() ? l : off ? l.replace(on, '$1') : l.replace(/^(\s*)/, `$1${mark} `))).join('\n');
        const moved = changed.length - block.length;
        if (s === e) edit(ls, le, changed, clamp(s + moved, ls, ls + changed.length));
        else edit(ls, le, changed, ls, ls + changed.length);
        return;
      }
      const allCommented = filled.every((l) => (xml ? /^\s*<\x21--.*-->\s*$/ : /^\s*%%(?!\{)/).test(l));
      const updated = lines.map((l) => {
        if (!l.trim()) return l;
        if (xml) {
          return allCommented
            ? l.replace(/^(\s*)<\x21-- ?/, '$1').replace(/ ?-->(\s*)$/, '$1')
            : l.replace(/^(\s*)(.*?)(\s*)$/, `$1${XML_COMMENT_OPEN} $2 -->$3`);
        }
        return allCommented ? l.replace(/^(\s*)%%\s?/, '$1') : l.replace(/^(\s*)/, '$1%% ');
      }).join('\n');
      const delta = updated.length - block.length;
      if (s === e) edit(ls, le, updated, clamp(s + delta, ls, ls + updated.length));
      else edit(ls, le, updated, ls, ls + updated.length);
    },
    moveLines(dir) {
      const v = code.value, s = code.selectionStart, e = code.selectionEnd;
      const [ls, le] = blockBounds(v, s, e);
      const block = v.slice(ls, le);
      if (dir < 0) {
        if (ls === 0) return;
        const ps = v.lastIndexOf('\n', ls - 2) + 1;
        const above = v.slice(ps, ls - 1);
        edit(ps, le, block + '\n' + above, s - above.length - 1, e - above.length - 1);
      } else {
        if (le === v.length) return;
        let ne = v.indexOf('\n', le + 1);
        if (ne === -1) ne = v.length;
        const below = v.slice(le + 1, ne);
        edit(ls, ne, below + '\n' + block, s + below.length + 1, e + below.length + 1);
      }
    },
    duplicateLines(dir) {
      const v = code.value, s = code.selectionStart, e = code.selectionEnd;
      const [ls, le] = blockBounds(v, s, e);
      const block = v.slice(ls, le);
      const shift = dir > 0 ? block.length + 1 : 0;
      edit(le, le, '\n' + block, s + shift, e + shift);
    }
  };

  // Undo, redo, cut and copy are the browser's own, and act on the text field: so it takes the
  // keyboard first, with its selection as it was left.
  function editorCommand(name) {
    code.focus({ preventScroll: true });
    try { document.execCommand(name); } catch (_) { /* the browser has no such command */ }
  }

  // Reading the clipboard is the browser's to allow. Where it won't, the keyboard still pastes.
  async function pasteIntoEditor() {
    code.focus({ preventScroll: true });
    try {
      const text = await navigator.clipboard.readText();
      if (text) edit(code.selectionStart, code.selectionEnd, text.replace(/\r\n?/g, '\n'));
    } catch (_) {
      toast(`The browser keeps the clipboard from menus here: paste with ${fmtKeys('Mod+V')}`, 'info');
    }
  }

  const PAIRS = { '[': ']', '(': ')', '{': '}', '"': '"' };
  const CLOSERS = new Set([']', ')', '}', '"']);
  const BLOCK_OPENERS = /^(?:subgraph|loop|alt|opt|par|critical|break|rect|box|section)\b/;

  code.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const v = code.value;
    const s = code.selectionStart;
    const en = code.selectionEnd;
    const mod = isMac ? e.metaKey : e.ctrlKey;
    // Mermaid is indented by four spaces. A draw.io file by two, as draw.io writes it, and so are PlantUML and DOT.
    const xml = isDrawio(v);
    const tab = xml || isPlantuml(v) || isDot(v) || kindOf(v) === 'd2' ? 2 : TAB;
    const unit = ' '.repeat(tab);

    if (e.key === 'Tab' && !mod && !e.altKey) {
      e.preventDefault();
      if (!e.shiftKey && !v.slice(s, en).includes('\n')) {
        const col = s - (v.lastIndexOf('\n', s - 1) + 1);
        const count = tab - (col % tab);
        edit(s, en, ' '.repeat(count), s + count);
        return;
      }
      const [ls, le] = blockBounds(v, s, en);
      const block = v.slice(ls, le);
      let dFirst = 0;
      let dTotal = 0;
      const out = block.split('\n').map((ln, idx) => {
        if (e.shiftKey) {
          const m = (xml ? /^(?: {1,2}|\t)/ : /^(?: {1,4}|\t)/).exec(ln);
          const cut = m ? m[0].length : 0;
          if (idx === 0) dFirst = -Math.min(cut, s - ls);
          dTotal -= cut;
          return ln.slice(cut);
        }
        if (!ln.trim()) return ln;
        if (idx === 0) dFirst = tab;
        dTotal += tab;
        return unit + ln;
      }).join('\n');
      if (out !== block) edit(ls, le, out, Math.max(ls, s + dFirst), Math.max(ls, en + dTotal));
      return;
    }

    if (e.key === 'Enter' && !mod && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      const before = v.slice(ls, s);
      const indent = /^[ \t]*/.exec(before)[0];
      const trimmed = before.trim();
      if (xml) {
        // After a tag that opens, the next line goes a step in; between a pair of tags, the pair opens up.
        const opens = /<[A-Za-z_][\w:.-]*(?:\s[^<>]*)?(?<!\/)>$/.test(trimmed);
        if (opens && v.startsWith('</', en)) edit(s, en, '\n' + indent + unit + '\n' + indent, s + 1 + indent.length + tab);
        else edit(s, en, '\n' + indent + (opens ? unit : ''), s + 1 + indent.length + (opens ? tab : 0));
        return;
      }
      if (trimmed.endsWith('{') && v[en] === '}') {
        edit(s, en, '\n' + indent + INDENT + '\n' + indent, s + 1 + indent.length + TAB);
        return;
      }
      const deeper = trimmed.endsWith('{') || BLOCK_OPENERS.test(trimmed) ? INDENT : '';
      edit(s, en, '\n' + indent + deeper, s + 1 + indent.length + deeper.length);
      return;
    }

    if (mod && !e.altKey && (e.key === '/' || e.code === 'Slash')) {
      e.preventDefault();
      editorActions.toggleComment();
      return;
    }

    if (e.altKey && !mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      if (e.shiftKey) editorActions.duplicateLines(dir);
      else editorActions.moveLines(dir);
      return;
    }

    if (mod || e.altKey) return;

    // Type over a closing character that is already there.
    if (s === en && CLOSERS.has(e.key) && v[s] === e.key) {
      e.preventDefault();
      code.setSelectionRange(s + 1, s + 1);
      return;
    }

    if (PAIRS[e.key]) {
      const close = PAIRS[e.key];
      if (s !== en) {
        e.preventDefault();
        edit(s, en, e.key + v.slice(s, en) + close, s + 1, en + 1);
        return;
      }
      const next = v[s] || '';
      const prev = v[s - 1] || '';
      const roomAfter = !next || /[\s\])}>|,;:]/.test(next);
      const quoteOk = e.key !== '"' || !/[\w"]/.test(prev);
      if (roomAfter && quoteOk) {
        e.preventDefault();
        edit(s, s, e.key + close, s + 1);
      }
      return;
    }

    if (e.key === 'Backspace' && s === en && s > 0 && PAIRS[v[s - 1]] && PAIRS[v[s - 1]] === v[s]) {
      e.preventDefault();
      edit(s - 1, s + 1, '', s - 1);
    }
  });

  // Click a line number to select that line.
  edLines.addEventListener('mousedown', (e) => {
    const num = e.target instanceof Element ? e.target.closest('.ed-num') : null;
    if (!num) return;
    e.preventDefault();
    const index = Array.prototype.indexOf.call(edLines.children, num.parentNode);
    const [start, end] = lineRange(index + 1);
    code.focus({ preventScroll: true });
    code.setSelectionRange(start, Math.min(code.value.length, end + 1));
  });

  document.addEventListener('selectionchange', () => { if (document.activeElement === code) updateCursor(); });
  // Not every browser reports caret moves inside a textarea through selectionchange.
  for (const type of ['focus', 'blur', 'keyup', 'pointerup']) code.addEventListener(type, updateCursor);

  /* ---------- Find: Ctrl+F looks through the source ---------- */
  const findBar = $('findbar');
  const findInput = $('find-input');
  const findBtn = $('btn-find');
  let findHits = [];   // where each match starts
  let findAt = -1;     // the match the bar is on

  // Paints the match on the highlighted copy of the text: the textarea shows its own selection
  // only while it has the focus, and the focus is in the find bar.
  function paintFind() {
    if (!window.CSS || !CSS.highlights) return;
    CSS.highlights.delete('find-hit');
    if (findBar.hidden || findAt < 0) return;
    const text = code.value;
    const start = findHits[findAt];
    const row = edLines.children[text.slice(0, start).split('\n').length - 1];
    if (!row) return;
    // Walk the pieces of the row's text to the characters of the match.
    const from = start - (text.lastIndexOf('\n', start - 1) + 1);
    const to = from + findInput.value.length;
    const walker = document.createTreeWalker(row.lastChild, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let seen = 0;
    let begun = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const next = seen + node.length;
      if (!begun && from < next) { range.setStart(node, from - seen); begun = true; }
      if (begun && to <= next) {
        range.setEnd(node, to - seen);
        CSS.highlights.set('find-hit', new Highlight(range));
        return;
      }
      seen = next;
    }
  }

  // Brings the match into view, up and down and sideways, without taking the focus.
  function showMatch() {
    const start = findHits[findAt];
    showOffset(start, 'center');
    if (state.wrap) return;
    const x = (start - (code.value.lastIndexOf('\n', start - 1) + 1)) * charWidth();
    const gutter = edLines.firstChild ? edLines.firstChild.firstChild.offsetWidth : 0;
    const room = edScroll.clientWidth - gutter;
    if (x < edScroll.scrollLeft || x > edScroll.scrollLeft + room - 120) edScroll.scrollLeft = Math.max(0, x - 60);
  }

  // Finds every match and settles on one: the first from the caret on (step 0), the next one (1)
  // or the one before (-1). `quiet` leaves the view where it is, for when the text itself changed.
  function runFind(step, quiet) {
    const needle = findInput.value.toLowerCase();
    const before = findAt >= 0 && findAt < findHits.length ? findHits[findAt] : code.selectionStart;
    findHits = [];
    if (needle) {
      const hay = code.value.toLowerCase();
      for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) findHits.push(i);
    }
    const last = findHits.length - 1;
    if (last < 0) {
      findAt = -1;
    } else if (step < 0) {
      findAt = last;
      for (let i = last; i >= 0; i--) if (findHits[i] < before) { findAt = i; break; }
    } else {
      findAt = findHits.findIndex((hit) => (step > 0 ? hit > before : hit >= before));
      if (findAt === -1) findAt = 0;
    }
    findBar.classList.toggle('is-none', !!needle && last < 0);
    $('find-count').textContent = !needle ? '' : last < 0 ? 'No matches' : `${findAt + 1} of ${last + 1}`;
    if (findAt >= 0 && !quiet) showMatch();
    paintFind();
  }

  function openFind() {
    if (state.layout === 'preview') setLayout('split');
    findBar.hidden = false;
    findBtn.setAttribute('aria-pressed', 'true');
    // What is selected on one line is what to look for.
    const chosen = code.value.slice(code.selectionStart, code.selectionEnd);
    if (chosen && !chosen.includes('\n')) findInput.value = chosen;
    findAt = -1;
    findInput.focus();
    findInput.select();
    runFind(0);
  }

  // Closing leaves the caret on the match, ready to edit it.
  function closeFind() {
    if (findBar.hidden) return;
    const start = findAt >= 0 ? findHits[findAt] : -1;
    findBar.hidden = true;
    findBtn.setAttribute('aria-pressed', 'false');
    paintFind();
    code.focus({ preventScroll: true });
    if (start >= 0) code.setSelectionRange(start, start + findInput.value.length);
  }

  findInput.addEventListener('input', () => runFind(0));
  findInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); runFind(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); }
  });
  $('find-next').addEventListener('click', () => runFind(1));
  $('find-prev').addEventListener('click', () => runFind(-1));
  $('find-close').addEventListener('click', closeFind);
  findBtn.addEventListener('click', () => (findBar.hidden ? openFind() : closeFind()));

  /* ============================================================
     MERMAID RENDER PIPELINE
     ============================================================ */
  // Mermaid's API object, once its script has run. It shadows window.mermaid.
  let mermaid = null;
  let hasMermaid = false;
  let mermaidLabel = '';        // the Mermaid version, for the status bar
  let docKind = 'mermaid';      // what the last render took the document for: 'mermaid', 'drawio', 'plantuml', 'dot', 'd2', 'archimate', 'uml' or 'bpmn'
  // What the draw.io viewer said about the file when it last drew it, and the layers switched since.
  const drawio = {
    version: '',
    pages: [],                  // { name }, in the order of the file
    layers: [],                 // { id, name, visible } of the page shown
    compressed: false,          // some page is stored packed, unreadable in the editor
    layerChoices: new Map(),    // layer id -> shown, for layers the user switched on this page
    shapes: []                  // { id, label } of the labelled shapes on the page shown, for the palette
  };
  const CANCELLED = Symbol('cancelled');
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const canvasEl = $('canvas');
  const viewportEl = $('viewport');
  const stageEl = $('stage');
  const outEl = $('output');
  const liveEl = $('live');
  const problemEl = $('problem');
  const emptyMsg = $('canvas-empty');
  const errorMsg = $('canvas-error');
  const typeChip = $('type-chip');

  // Every mermaid call goes through one queue so configuration and render stay paired.
  let queue = Promise.resolve();
  function enqueue(job) {
    const p = queue.then(job);
    queue = p.catch(() => {});
    return p;
  }

  let configKey = '';
  function applyConfig(overrides) {
    const cfg = Object.assign({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      theme: state.theme,
      layout: state.engine,
      fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif'
    }, overrides);
    // Layered is what Mermaid uses unasked. Left unsaid, every kind of diagram keeps a default
    // of its own (a mindmap lays out as a tree), so only another choice is sent.
    if (cfg.layout === 'layered') delete cfg.layout;
    const key = JSON.stringify(cfg);
    if (key === configKey) return;
    configKey = key;
    if (mermaid.mermaidAPI && typeof mermaid.mermaidAPI.globalReset === 'function') mermaid.mermaidAPI.globalReset();
    mermaid.initialize(cfg);
  }

  function cleanupRenderNodes(id) {
    for (const prefix of ['d', 'i']) {
      const node = document.getElementById(prefix + id);
      if (node && node.parentNode === document.body) node.remove();
    }
  }

  // A theme set in the diagram's own front matter or init directive wins over the picker.
  function sourceTheme(src) {
    const head = src.slice(0, 4000);
    let m = null;
    const fm = /^[ \t]*---[ \t]*\n([\s\S]*?)\n[ \t]*---[ \t]*(?:\n|$)/.exec(head);
    if (fm) m = /^\s*theme\s*:\s*['"]?([\w-]+)/m.exec(fm[1]);
    if (!m) {
      const dir = /%%\{\s*init\s*:[\s\S]*?\}%%/.exec(head);
      if (dir) m = /['"]?theme['"]?\s*:\s*['"]([\w-]+)['"]/.exec(dir[0]);
    }
    const theme = m && THEME_BY_ID.get(m[1]);
    return theme ? theme.id : null;
  }
  // The canvas is as light or dark as the interface, with one exception: a Mermaid diagram that
  // names its own theme is drawn in it whatever the mode, and needs the backdrop that theme is made for.
  function effectiveBackdrop() {
    const own = docIsMermaid() ? sourceTheme(code.value) : null;
    return own ? themeMode(THEME_BY_ID.get(own)) : state.uiTheme;
  }
  function applyCanvasLook() {
    canvasEl.dataset.backdrop = effectiveBackdrop();
    canvasEl.dataset.grid = state.grid;
  }

  function describeError(err, src) {
    const raw = String((err && (err.str || err.message)) || err || 'Unknown error').trim();

    if ((err && err.name === 'UnknownDiagramError') || /^No diagram type detected/i.test(raw)) {
      const kinds = lineKinds(src.split('\n'), src);
      const idx = kinds.indexOf(2);
      return {
        title: 'Unknown diagram type',
        line: idx === -1 ? null : idx + 1,
        detail: 'The first line has to declare the diagram, for example:\n  flowchart LR\n  sequenceDiagram\n  classDiagram',
        summary: 'Start with a diagram declaration such as “flowchart LR” or “sequenceDiagram”.'
      };
    }

    // Mermaid counts the lines of its errors in the text as typed, front matter included.
    const match = /\bline\s+(\d+)/i.exec(raw);
    const hash = err && err.hash;
    const line = match ? parseInt(match[1], 10) : null;
    const detail = hash ? raw.replace(/^(?:Parse|Lexical) error on line \d+[.:]?[ \t]*\n?/i, '') : raw;
    const isSyntax = !!match || !!hash;
    return {
      title: isSyntax ? 'Syntax error' : 'Can’t render this diagram',
      line,
      detail: detail.trimEnd() || raw,
      summary: line ? `There is a syntax error on line ${line}. Fix it to see the preview.` : raw.split('\n')[0].slice(0, 220)
    };
  }

  const diagram = { w: 0, h: 0 };   // natural size of the rendered SVG
  let hasDiagram = false;           // a valid render of the current document is on screen
  let renderSeq = 0;
  let renderTimer = 0;
  let renderDue = false;            // a change of the text is waiting for its turn to be drawn
  let renderRun = null;             // the drawing that is being made, while one is
  let busyTimer = 0;
  let lastRenderMs = 0;

  // The chip names what the editor holds; `kind` colours its dot by the engine that draws it.
  function setChip(label, kind = 'none') {
    typeChip.textContent = label;
    typeChip.dataset.kind = kind;
  }

  // The pill on the canvas: whether the drawing matches the text.
  function setLive(mode, text) {
    liveEl.dataset.state = mode;
    // Only a button when it can jump to the line of the error.
    const jumps = mode === 'error' && !!errorLine;
    liveEl.disabled = !jumps;
    if (jumps) liveEl.dataset.tip = 'Go to the error';
    else delete liveEl.dataset.tip;
    $('live-text').textContent = text;
  }

  function setBusy(on) {
    clearTimeout(busyTimer);
    if (on) busyTimer = setTimeout(() => canvasEl.classList.add('is-busy'), 220);
    else canvasEl.classList.remove('is-busy');
  }

  const EMPTY_TITLE = $('canvas-empty-title').textContent;
  const EMPTY_TEXT = $('canvas-empty-text').textContent;

  // `note`: why a draw.io page has nothing to show. Without it, the editor is empty.
  function showEmpty(note) {
    outEl.innerHTML = '';
    hasDiagram = false;
    diagram.w = diagram.h = 0;
    errorLine = null;
    markErrorRow();
    setBusy(false);
    canvasEl.classList.remove('is-stale');
    $('canvas-empty-title').textContent = note ? 'Nothing on this page' : EMPTY_TITLE;
    $('canvas-empty-text').textContent = note || EMPTY_TEXT;
    $('empty-actions').hidden = !!note;
    emptyMsg.hidden = false;
    errorMsg.hidden = true;
    problemEl.hidden = true;
    setChip(note ? KIND_CHIPS[docKind] || 'draw.io' : 'Empty', note ? docKind : 'none');
    placePick();
    setLive('idle', note ? 'Empty page' : 'Waiting for input');
    $('st-dims').textContent = '';
    $('st-time').textContent = '';
    updateExportMeta();
  }

  function showDiagram(result, elapsed) {
    outEl.innerHTML = result.svg;
    if (typeof result.bindFunctions === 'function') result.bindFunctions(outEl);
    presentDiagram(diagramLabel(result.diagramType), elapsed, result.warnings);
  }

  // Sizes the drawing now in the canvas, whichever engine made it, and reports it. `who` is the
  // engine that the warnings are from, when it isn't Mermaid.
  function presentDiagram(chip, elapsed, warnings, who) {
    const svg = outEl.querySelector('svg');
    const vb = svg.viewBox && svg.viewBox.baseVal;
    let w = vb && vb.width > 0 ? vb.width : 0;
    let h = vb && vb.height > 0 ? vb.height : 0;
    if (!w || !h) {
      const box = svg.getBBox();
      w = box.width || 600;
      h = box.height || 400;
    }
    w = Math.ceil(w);
    h = Math.ceil(h);
    svg.style.maxWidth = 'none';
    svg.style.width = w + 'px';
    svg.style.height = h + 'px';
    diagram.w = w;
    diagram.h = h;
    hasDiagram = true;
    errorLine = null;
    markErrorRow();

    canvasEl.classList.remove('is-stale');
    emptyMsg.hidden = true;
    errorMsg.hidden = true;
    setChip(chip, docKind);
    showWarnings(warnings, who);
    $('st-dims').textContent = `${w} × ${h} px`;
    $('st-time').textContent = `Rendered in ${Math.max(1, Math.round(elapsed))} ms`;
    updateExportMeta();
    if (view.auto) fitView({ animate: false });
    else applyView();
    placePick();
  }

  // Mermaid renders anyway when it ignores or replaces part of a diagram, and says so in
  // `warnings`. List them in the problem panel, in amber, so a dropped setting isn't silent.
  function showWarnings(warnings, who) {
    const msgs = [...new Set((warnings || []).map((w) => String((w && w.message) || w)))];
    if (!msgs.length) {
      problemEl.hidden = true;
      setLive('ok', 'Live');
      return;
    }
    const label = who || 'Mermaid';
    const title = `${label}: ${msgs.length} warning${msgs.length === 1 ? '' : 's'}`;
    const body = msgs.map((m) => '• ' + m).join('\n');
    problemEl.classList.add('is-warn');
    // Only touch the text when it changes: the panel is a live region.
    if ($('problem-title').textContent !== title) $('problem-title').textContent = title;
    if ($('problem-body').textContent !== body) $('problem-body').textContent = body;
    $('problem-line').hidden = true;
    problemEl.hidden = false;
    setLive('ok', `Live · ${msgs.length} warning${msgs.length === 1 ? '' : 's'}`);
  }

  function showRenderError(err, src) {
    showProblem(describeError(err, src));
    try { setChip(diagramLabel(mermaid.detectType(src)), 'mermaid'); } catch (_) { setChip('Unknown', 'mermaid'); }
  }

  // `info`: { title, line, detail, summary }, as describeError and describeDrawioError give.
  function showProblem(info) {
    errorLine = info.line;
    markErrorRow();
    problemEl.classList.remove('is-warn');

    $('problem-title').textContent = info.title;
    $('problem-body').textContent = info.detail;
    const lineBtn = $('problem-line');
    lineBtn.hidden = !info.line;
    lineBtn.textContent = `Line ${info.line}`;
    problemEl.hidden = false;

    emptyMsg.hidden = true;
    $('st-time').textContent = '';
    if (hasDiagram) {
      // Keep the last good render visible so the canvas doesn't flash while typing.
      canvasEl.classList.add('is-stale');
      errorMsg.hidden = true;
      setLive('error', `${info.title}${info.line ? ` on line ${info.line}` : ''} · showing the last valid drawing`);
    } else {
      outEl.innerHTML = '';
      diagram.w = diagram.h = 0;
      placePick();
      canvasEl.classList.remove('is-stale');
      setLive('error', info.line ? `Error on line ${info.line}` : 'Error');
      errorMsg.hidden = false;
      $('canvas-error-title').textContent = info.title;
      $('canvas-error-text').textContent = info.summary;
      const btn = $('canvas-error-btn');
      btn.hidden = !info.line;
      btn.textContent = `Go to line ${info.line}`;
      $('st-dims').textContent = '';
      updateExportMeta();
    }
  }

  function updateEngineLabel() {
    $('st-engine').textContent = docKind === 'drawio' ? (drawio.version ? 'draw.io ' + drawio.version : '')
      : docKind === 'archimate' || docKind === 'bpmn' ? (drawio.version ? `${KIND_CHIPS[docKind]} · draw.io ${drawio.version}` : '')
      : docKind === 'uml' ? (plantumlReady ? 'UML · PlantUML ' + PLANTUML_VERSION : '')
      : docKind === 'plantuml' ? (plantumlReady ? 'PlantUML ' + PLANTUML_VERSION : '')
      : docKind === 'dot' ? (graphvizVersion ? 'Graphviz ' + graphvizVersion : '')
      : docKind === 'd2' ? (d2Version ? 'D2 ' + d2Version : '')
      : mermaidLabel;
  }

  // Draws the text in the editor, and resolves when that is done or a later drawing has taken
  // its place.
  function renderDiagram() {
    clearTimeout(renderTimer);
    renderDue = false;
    const run = drawDocument().finally(() => { if (renderRun === run) renderRun = null; });
    renderRun = run;
    return run;
  }

  // True while the canvas is behind the editor: a change is waiting to be drawn, or is being.
  const renderBehind = () => renderDue || !!renderRun;
  // Resolves once the canvas has caught up with the editor. A change that is waiting is drawn
  // now, without the wait that typing is given.
  async function caughtUp() {
    if (renderDue) renderDiagram();
    while (renderRun) await renderRun.catch(() => {});
  }

  async function drawDocument() {
    const seq = ++renderSeq;
    const src = code.value;
    const kind = kindOf(src);
    if (kind !== docKind) {
      docKind = kind;
      hasDiagram = false;   // never present the other kind's drawing as "the last valid one"
      syncControls();
      updateEngineLabel();
    } else {
      syncStyleButton();   // a theme or a layout that the source names shows on the button
    }
    applyCanvasLook();
    if (kind === 'drawio') { await renderDrawio(seq, src); return; }
    if (kind === 'archimate') { await renderConverted(seq, src, archimateAsDrawio); return; }
    if (kind === 'bpmn') { await renderConverted(seq, src, bpmnAsDrawio); return; }
    if (kind === 'uml') { await renderUml(seq, src); return; }
    if (kind === 'plantuml') { await renderPlantuml(seq, src); return; }
    if (kind === 'dot') { await renderDot(seq, src); return; }
    if (kind === 'd2') { await renderD2(seq, src); return; }
    if (!hasMermaid) {
      if (mermaidFailure) showEngineMissing('Mermaid', MERMAID_FILE, mermaidFailure);
      return;
    }
    if (!src.trim()) { showEmpty(); return; }

    setLive('busy', 'Rendering…');
    setBusy(true);
    const id = 'ms-' + seq;
    let result = null;
    let failure = null;
    let elapsed = 0;
    try {
      result = await enqueue(async () => {
        if (seq !== renderSeq) throw CANCELLED;
        applyConfig();
        const t0 = performance.now();
        try { return await mermaid.render(id, src); }
        finally { elapsed = performance.now() - t0; }
      });
    } catch (err) {
      failure = err;
    }
    cleanupRenderNodes(id);
    if (failure === CANCELLED || seq !== renderSeq) return;
    setBusy(false);
    lastRenderMs = elapsed;
    if (failure) showRenderError(failure, src);
    else showDiagram(result, elapsed);
  }

  // Debounce scales with how expensive the diagram is, so heavy layouts don't thrash.
  function scheduleRender() {
    clearTimeout(renderTimer);
    renderDue = true;
    renderTimer = setTimeout(renderDiagram, clamp(lastRenderMs * 0.6, 120, 500));
  }

  /* ============================================================
     PLANTUML — source drawn by PlantUML's own engine
     ============================================================ */
  let plantumlReady = false;               // the engine has loaded
  let plantumlTurn = Promise.resolve();    // the engine draws one diagram at a time

  // PlantUML answers a mistake with a picture of it: the line it is on, the source so far and,
  // in red, what is wrong. This reads the picture back, or gives null for a drawing.
  function plantumlProblem(markup) {
    const where = /<text\b[^>]*>\[From [^<]*\(line (\d+)\) ?\]<\/text>/.exec(markup);
    if (!where || !/<text\b[^>]*>PlantUML version /.test(markup)) return null;
    const said = [...markup.matchAll(/<text\b[^>]*\bfill="#FF0000"[^>]*>([^<]*)<\/text>/g)].map((m) => plainLabel(m[1])).filter(Boolean);
    const message = said.join('\n') || 'PlantUML could not draw this diagram.';
    // Of an include from its standard library that the page doesn't hold, PlantUML says only
    // that it cannot be included.
    const lacking = /cannot include <[^>]+>/.test(message);
    return { line: Number(where[1]), message: lacking ? `${message}\nOf PlantUML’s standard library, allograph has C4 and archimate, and no other part.` : message };
  }

  // The drawing that PlantUML, Graphviz or D2 made, as an element. The words in it are the
  // file's, so nothing in it may run, and a link in it opens a tab of its own instead of
  // replacing the editor. D2 sets some of its text as HTML inside the drawing (`html`): that
  // stays, without what in HTML can run, load a page or send a form.
  function engineSvg(markup, who, html) {
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    const svg = doc.documentElement;
    if (!svg || svg.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error(`${who}’s drawing could not be read.`);
    for (const el of svg.querySelectorAll(html ? 'script, iframe, frame, object, embed, link, meta, base, form, input, button, textarea, select, audio, video' : 'script, foreignObject')) el.remove();
    for (const el of svg.querySelectorAll('*')) {
      for (const attr of Array.from(el.attributes)) {
        if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
      }
      if (el.localName !== 'a') continue;
      const to = (el.getAttribute('href') || el.getAttribute('xlink:href') || '').trim();
      if (/^(?:https?:|mailto:)/i.test(to)) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      } else {
        for (const name of ['href', 'xlink:href', 'target']) el.removeAttribute(name);
      }
    }
    return document.importNode(svg, true);
  }

  // In dark mode PlantUML paints a page of its own behind the diagrams that Graphviz lays out
  // for it, and none behind the others. That page goes, so every drawing sits on the canvas as it
  // does in light mode. A diagram that names another colour for its page keeps it.
  const PLANTUML_DARK_PAGE = '#1B1B1B';
  function plantumlSvg(markup, dark) {
    const svg = engineSvg(markup, 'PlantUML');
    const page = dark && Array.from(svg.children).find((el) => el.localName !== 'defs');
    if (page && page.localName === 'rect' && (page.getAttribute('fill') || '').toUpperCase() === PLANTUML_DARK_PAGE
      && !Number(page.getAttribute('x')) && !Number(page.getAttribute('y'))) {
      page.remove();
      svg.style.removeProperty('background-color');
      if (!svg.getAttribute('style')) svg.removeAttribute('style');
    }
    return svg;
  }

  // The themes PlantUML has, by name: none until its themes have loaded, which the first drawing
  // sets off. A diagram names its theme in its source, so choosing one writes that line.
  const plantumlThemes = () => Object.keys(window.PLANTUML_THEMES || {}).filter((name) => name !== '_none_').sort();
  let plantumlThemesLoad = null;
  // Resolves when the names of the themes are there: the page's copy of the engine's themes file.
  function loadPlantumlThemes() {
    if (window.PLANTUML_THEMES) return Promise.resolve();
    if (!plantumlThemesLoad) {
      const p = runEngineScript(PLANTUML_EXTRAS['themes.js']);
      plantumlThemesLoad = p;
      p.catch(() => { if (plantumlThemesLoad === p) plantumlThemesLoad = null; });   // the next asking may retry
    }
    return plantumlThemesLoad;
  }
  const plantumlTheme = (src) => (/^[ \t]*!theme[ \t]+([\w-]+)/m.exec(src) || [])[1] || null;
  function setPlantumlTheme(name) {
    const src = code.value;
    const line = /^[ \t]*!theme[^\n]*\n?/m.exec(src);
    const text = name ? `!theme ${name}\n` : '';
    if (line) { edit(line.index, line.index + line[0].length, text); return; }
    const start = /^[^\n]*@start[^\n]*\n/im.exec(src);
    if (name && start) edit(start.index + start[0].length, start.index + start[0].length, text);
  }

  // Draws PlantUML source and resolves with the engine's SVG markup, in its turn. `stale` says
  // that nobody is waiting for it any more, which is asked when its turn comes.
  function drawPlantuml(render, src, dark, stale) {
    const mine = plantumlTurn.then(() => new Promise((resolve, reject) => {
      if (stale && stale()) { reject(CANCELLED); return; }
      // The engine says "java.lang.RuntimeException: …": the words after it are the reason.
      // Left to itself the engine refuses a drawing wider or taller than 8192 px, which the
      // class diagram of a real model soon is. The canvas pans and zooms over one of any size.
      render(src.split('\n'), resolve, (message) => reject(new Error(String(message).replace(/^(?:[\w.$]+(?:Exception|Error): )+/, '') || 'PlantUML could not draw this diagram.')), { dark, maxSvgSize: 0 });
    }));
    plantumlTurn = mine.catch(() => {});
    return mine;
  }

  async function renderPlantuml(seq, src) {
    setLive('busy', plantumlReady ? 'Rendering…' : 'Loading PlantUML…');
    setBusy(true);
    let render;
    try {
      render = await loadPlantuml();
    } catch (err) {
      if (seq === renderSeq) showEngineMissing('PlantUML', PLANTUML_ENGINE, err);
      return;
    }
    if (seq !== renderSeq) return;
    plantumlReady = true;
    updateEngineLabel();
    let drawn = null;
    let problem = null;
    const t0 = performance.now();
    try {
      const dark = state.uiTheme === 'dark';
      const markup = await drawPlantuml(render, src, dark, () => seq !== renderSeq);
      problem = plantumlProblem(markup);
      if (!problem) drawn = plantumlSvg(markup, dark);
    } catch (err) {
      if (err === CANCELLED) return;
      problem = { line: null, message: String((err && err.message) || err) };
    }
    const elapsed = performance.now() - t0;
    if (seq !== renderSeq) return;
    setBusy(false);
    lastRenderMs = elapsed;
    if (problem) {
      const summary = problem.message.split('\n')[0].slice(0, 220);
      showProblem({
        title: problem.line ? 'PlantUML error' : 'Can’t draw this diagram', line: problem.line,
        detail: problem.message + (problem.line ? `\n(line ${problem.line})` : ''),
        summary: problem.line ? `${summary} Line ${problem.line} is where PlantUML stopped.` : summary
      });
      setChip('PlantUML', 'plantuml');
      return;
    }
    outEl.replaceChildren(drawn);
    presentDiagram('PlantUML', elapsed, null);
    // The names of the themes, for the button on the drawing: fetched from the page once a diagram is up.
    loadPlantumlThemes().catch(() => {});
  }

  /* ============================================================
     GRAPHVIZ — graphs in DOT, drawn by Graphviz itself
     ============================================================ */
  let graphvizVersion = '';   // Graphviz's version, once it has loaded

  // The layout a graph asks for by name (layout=neato). Graphviz then uses it, whatever is chosen here.
  const dotLayout = (src) => (/\blayout\s*=\s*"?(\w+)/i.exec(src) || [])[1] || null;

  // Graphviz draws in black Times on a white page unless the graph says otherwise. These stand in
  // for its defaults: no page, so the graph sits on the canvas, a plain typeface, and in dark mode
  // light ink. Whatever the graph names itself stays as it names it.
  const DOT_INK = { line: '#c9cdd3', frame: '#9aa3af', text: '#e8eaed', dark: '#1b1f27' };
  function dotLook(dark) {
    const font = { fontname: 'Helvetica' };
    if (!dark) return { graphAttributes: { ...font, bgcolor: 'transparent' }, nodeAttributes: font, edgeAttributes: font };
    const ink = { ...font, color: DOT_INK.line, fontcolor: DOT_INK.text };
    return {
      graphAttributes: { ...font, bgcolor: 'transparent', color: DOT_INK.frame, fontcolor: DOT_INK.text },
      nodeAttributes: ink,
      edgeAttributes: ink
    };
  }

  // How light a paint of a drawing is, from 0 to 255: null where it paints nothing. A gradient
  // counts as its first colour, and what the browser can't read as black.
  let paintProbe = null;
  function paintLightness(svg, el) {
    let paint = (el.getAttribute('fill') || '').trim();
    if (!paint || /^(?:none|transparent)$/i.test(paint) || Number(el.getAttribute('fill-opacity') || 1) < 0.5) return null;
    const ref = /^url\(#([^)]+)\)/.exec(paint);
    if (ref) {
      const stop = svg.querySelector(`[id="${ref[1].replace(/["\\]/g, '')}"] stop`);
      paint = stop ? (/stop-color:\s*([^;]+)/.exec(stop.getAttribute('style') || '') || [])[1] || stop.getAttribute('stop-color') || '' : '';
    }
    paintProbe = paintProbe || document.createElement('canvas').getContext('2d');
    paintProbe.fillStyle = '#000000';
    paintProbe.fillStyle = paint;
    const read = paintProbe.fillStyle;
    const [r, g, b] = read[0] === '#' ? read.match(/[\da-f]{2}/gi).map((part) => parseInt(part, 16)) : read.match(/[\d.]+/g).map(Number);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  // The light ink of dark mode is right on the canvas and wrong on a light fill that the graph
  // gave a node, a cluster or a cell of a table: there it turns dark. The drawing is read in the
  // order it is painted, so what lies under each mark is the last thing that was filled there.
  function settleDotInk(svg) {
    const inks = new Set([DOT_INK.line, DOT_INK.frame, DOT_INK.text]);
    const numbers = (text) => (String(text || '').match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) || []).map(Number);
    // The box around a mark, from its own numbers: Graphviz writes them all in the graph's units.
    const boxOf = (el) => {
      if (el.localName === 'ellipse') {
        const [cx, cy, rx, ry] = ['cx', 'cy', 'rx', 'ry'].map((name) => Number(el.getAttribute(name)));
        return [cx - rx, cy - ry, cx + rx, cy + ry];
      }
      if (el.localName === 'text') {
        const [x, y] = [Number(el.getAttribute('x')), Number(el.getAttribute('y'))];
        return [x, y, x, y];
      }
      const at = numbers(el.getAttribute(el.localName === 'path' ? 'd' : 'points'));
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i + 1 < at.length; i += 2) {
        box[0] = Math.min(box[0], at[i]); box[1] = Math.min(box[1], at[i + 1]);
        box[2] = Math.max(box[2], at[i]); box[3] = Math.max(box[3], at[i + 1]);
      }
      return box;
    };
    const filled = [];   // what has been filled so far: its box, and whether it is light
    for (const el of svg.querySelectorAll('polygon, polyline, ellipse, path, text')) {
      if (el.closest('defs, clipPath')) continue;
      const box = boxOf(el);
      const x = (box[0] + box[2]) / 2;
      const y = (box[1] + box[3]) / 2;
      let onLight = false;
      for (let i = filled.length - 1; i >= 0; i--) {
        const under = filled[i].box;
        if (x >= under[0] && x <= under[2] && y >= under[1] && y <= under[3]) { onLight = filled[i].light; break; }
      }
      if (onLight) {
        for (const name of ['fill', 'stroke']) if (inks.has(el.getAttribute(name))) el.setAttribute(name, DOT_INK.dark);
      }
      // The head of an arrow is filled too, but nothing is written on it.
      if (el.localName === 'text' || el.closest('g.edge')) continue;
      const lightness = paintLightness(svg, el);
      if (lightness != null) filled.push({ box, light: lightness >= 140 });
    }
  }

  // Lays a graph out and draws it: { svg, warnings } or { problem }, where `problem` is as
  // showProblem takes it. `viz` is Viz.js's Graphviz, which works at once, on this thread.
  function drawDot(viz, src, engine, dark) {
    const run = (look) => {
      try {
        return viz.render(src, { format: 'svg', engine, ...look });
      } catch (err) {
        return { status: 'failure', errors: [{ level: 'error', message: String((err && err.message) || err) }] };
      }
    };
    let made = run(dotLook(dark));
    let svg = made.status === 'success' && made.output ? engineSvg(made.output, 'Graphviz') : null;
    if (svg && dark) {
      // A graph that paints a page of its own (bgcolor) was made for dark ink on it, or brings
      // its own colours: it is drawn as in light mode.
      const page = svg.querySelector('g.graph > polygon');
      if (page && paintLightness(svg, page) != null) {
        made = run(dotLook(false));
        svg = made.status === 'success' && made.output ? engineSvg(made.output, 'Graphviz') : null;
      } else {
        settleDotInk(svg);
      }
    }
    const said = (made.errors || []).map((e) => String((e && e.message) || e).trim()).filter(Boolean);
    if (svg) return { svg, warnings: said };
    const where = /\bline (\d+)\b/.exec(said.join('\n'));
    const line = where ? Number(where[1]) : null;
    const first = said[0] || 'Graphviz could not draw this graph.';
    return {
      problem: {
        title: line ? 'Graphviz error' : 'Can’t draw this graph', line,
        detail: said.join('\n') || first,
        summary: first.charAt(0).toUpperCase() + first.slice(1, 220)
      }
    };
  }

  async function renderDot(seq, src) {
    setLive('busy', graphvizVersion ? 'Rendering…' : 'Loading Graphviz…');
    setBusy(true);
    let viz;
    try {
      viz = await loadGraphviz();
    } catch (err) {
      if (seq === renderSeq) showEngineMissing('Graphviz', GRAPHVIZ_FILE, err);
      return;
    }
    if (seq !== renderSeq) return;
    graphvizVersion = String(window.Viz.graphvizVersion || '');
    updateEngineLabel();
    const t0 = performance.now();
    let made;
    try {
      made = drawDot(viz, src, state.graphvizEngine, state.uiTheme === 'dark');
    } catch (err) {
      made = { problem: { title: 'Can’t draw this graph', line: null, detail: String((err && err.message) || err), summary: String((err && err.message) || err).slice(0, 220) } };
    }
    const elapsed = performance.now() - t0;
    setBusy(false);
    lastRenderMs = elapsed;
    if (made.problem) {
      showProblem(made.problem);
      setChip('Graphviz', 'dot');
      return;
    }
    outEl.replaceChildren(made.svg);
    presentDiagram('Graphviz', elapsed, made.warnings, 'Graphviz');
  }

  /* ============================================================
     D2 — source drawn by D2's own engine
     ============================================================ */
  let d2Version = '';                // D2's version, once it has loaded
  let d2Turn = Promise.resolve();    // the engine draws one diagram at a time

  // What a diagram settles for itself, in the d2-config of its vars: its layout, its theme and
  // whether it is drawn as a sketch. The editor's choices are for what a diagram leaves open.
  const d2Own = (src) => ({
    layout: (/\blayout-engine\s*:\s*["']?([\w-]+)/.exec(src) || [])[1] || null,
    theme: /\btheme-id\s*:\s*["']?\d/.test(src),
    sketch: /\bsketch\s*:\s*["']?(?:true|false)\b/.test(src)
  });
  // The layout a diagram is drawn with: its own, if it names one, or else the one chosen here.
  const d2LayoutShown = (src) => {
    const own = d2Own(src).layout;
    return own ? chosen(D2_LAYOUTS, own.toLowerCase()) || own : chosen(D2_LAYOUTS, state.d2Layout);
  };

  // D2 says what is wrong as a list: [{ errmsg: "index:3:1: connection missing destination" }].
  function d2Problem(err) {
    const raw = String((err && err.message) || err);
    let list = null;
    try { list = JSON.parse(raw); } catch (_) { /* some other failure, in words */ }
    const said = Array.isArray(list) ? list.map((e) => /^[^:]*:(\d+):\d+: ([\s\S]*)$/.exec(String((e && e.errmsg) || ''))).filter(Boolean) : [];
    if (!said.length) return { title: 'Can’t draw this diagram', line: null, detail: raw, summary: raw.split('\n')[0].slice(0, 220) };
    const line = Number(said[0][1]);
    return {
      title: 'D2 error', line,
      detail: said.map((m) => `${m[2]}\n(line ${m[1]})`).join('\n\n'),
      summary: `${said[0][2].split('\n')[0].slice(0, 200)}. Line ${line} is where D2 stopped.`
    };
  }

  // The drawing as an element. D2 paints the page of its theme behind a diagram: where the
  // theme is the editor's choice (`page` is that page's colour), the page goes, and the diagram
  // sits on the canvas as the others do. A diagram that picks its own theme keeps its page.
  function d2Svg(markup, page) {
    const svg = engineSvg(markup, 'D2', true);
    const inner = Array.from(svg.children).find((el) => el.localName === 'svg') || svg;
    const first = inner.firstElementChild;
    if (page && first && first.localName === 'rect' && (first.getAttribute('fill') || '').toUpperCase() === page
      && /\bfill-N7\b/.test(first.getAttribute('class') || '')) first.remove();
    return svg;
  }

  // Draws D2 source and resolves with { svg } or { problem }, in its turn. `stale` says that
  // nobody is waiting for it any more, which is asked when its turn comes.
  function drawD2(d2, src, dark, stale) {
    const mine = d2Turn.then(async () => {
      if (stale && stale()) throw CANCELLED;
      const own = d2Own(src);
      const theme = dark ? D2_THEMES.dark : D2_THEMES.light;
      const options = { noXMLTag: true, pad: 16 };
      if (!own.layout) options.layout = state.d2Layout;
      if (!own.theme) options.themeID = theme.id;
      if (!own.sketch && state.d2Sketch) options.sketch = true;
      try {
        return { svg: d2Svg(await d2.renderSVG(src, options), own.theme ? null : theme.page) };
      } catch (err) {
        return { problem: d2Problem(err) };
      }
    });
    d2Turn = mine.catch(() => {});
    return mine;
  }

  async function renderD2(seq, src) {
    if (!src.trim()) { showEmpty(); return; }
    setLive('busy', d2Version ? 'Rendering…' : 'Loading D2…');
    setBusy(true);
    let d2;
    try {
      d2 = await loadD2();
    } catch (err) {
      if (seq === renderSeq) showEngineMissing('D2', D2_ENGINE, err);
      return;
    }
    if (seq !== renderSeq) return;
    updateEngineLabel();
    const t0 = performance.now();
    let made;
    try {
      made = await drawD2(d2, src, state.uiTheme === 'dark', () => seq !== renderSeq);
    } catch (err) {
      if (err === CANCELLED) return;
      made = { problem: { title: 'Can’t draw this diagram', line: null, detail: String((err && err.message) || err), summary: String((err && err.message) || err).slice(0, 220) } };
    }
    const elapsed = performance.now() - t0;
    if (seq !== renderSeq) return;
    setBusy(false);
    lastRenderMs = elapsed;
    if (made.problem) {
      showProblem(made.problem);
      setChip('D2', 'd2');
      return;
    }
    outEl.replaceChildren(made.svg);
    presentDiagram('D2', elapsed, null);
  }

  function setD2Layout(v) {
    state.d2Layout = v;
    restyleDiagram();
  }
  function toggleD2Sketch() {
    state.d2Sketch = !state.d2Sketch;
    restyleDiagram();
  }

  /* ============================================================
     DRAW.IO — files drawn by draw.io's own viewer
     ============================================================ */
  const DRAWIO_BORDER = 8;
  const DRAWIO_BLANK = '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';
  const parseXml = (text) => new DOMParser().parseFromString(text, 'text/xml');

  // Returns the root element of an XML file. An error for broken XML carries `line`.
  function xmlRoot(src) {
    // The editor may start with blank lines; XML that opens with a declaration may not.
    const lead = src.length - src.trimStart().length;
    const doc = parseXml(src.slice(lead));
    const bad = doc.getElementsByTagName('parsererror')[0];
    if (bad) {
      // Chromium and Safari say "error on line 3 at column 9: …", in a box of its own between two
      // headings; Firefox "…\nLine Number 3, Column 9:".
      const text = (bad.querySelector('div') || bad).textContent || '';
      const m = /error on line (\d+) at column (\d+):\s*([^\n]*)/.exec(text);
      const f = m ? null : /^(?:XML Parsing Error:\s*)?([^\n]*)[\s\S]*?Line Number (\d+), Column (\d+)/.exec(text);
      const err = new Error((m ? m[3] : f ? f[1] : '').trim() || 'This is not well-formed XML');
      const line = m ? Number(m[1]) : f ? Number(f[2]) : null;
      err.xml = true;
      err.line = line == null ? null : line + src.slice(0, lead).split('\n').length - 1;
      err.column = m ? Number(m[2]) : f ? Number(f[3]) : null;
      throw err;
    }
    return doc.documentElement;
  }

  // Returns the root element of a draw.io file.
  function parseDrawio(src) {
    const root = xmlRoot(src);
    const fail = (message) => { throw Object.assign(new Error(message), { notDiagram: true }); };
    if (root.nodeName === 'mxfile') {
      if (!root.getElementsByTagName('diagram').length) fail('This file has no pages. An <mxfile> holds one <diagram> for each page.');
    } else if (root.nodeName === 'svg') {
      if (!root.getAttribute('content')) fail('This SVG has no draw.io diagram stored in it.');
    } else if (root.nodeName !== 'mxGraphModel') {
      fail(`A draw.io file starts with <mxfile> or <mxGraphModel>. This one starts with <${root.nodeName}>.`);
    }
    return root;
  }

  // A label as plain text: draw.io keeps labels as HTML.
  const LABEL_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  function plainLabel(html) {
    return String(html == null ? '' : html)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, name) => {
        if (name[0] !== '#') return LABEL_ENTITIES[name.toLowerCase()] || all;
        const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
      })
      .replace(/\s+/g, ' ')
      .trim();
  }

  function describeDrawioError(err) {
    const raw = String((err && err.message) || err || 'Unknown error').trim();
    if (err && err.xml) {
      return {
        title: 'XML error',
        line: err.line,
        detail: raw + (err.line && err.column ? `\n(line ${err.line}, column ${err.column})` : ''),
        summary: err.line ? `The XML has an error on line ${err.line}. Fix it to see the preview.` : raw.slice(0, 220)
      };
    }
    if (err && err.notDiagram) return { title: err.title || 'Not a draw.io diagram', line: null, detail: raw, summary: raw };
    return { title: 'Can’t draw this diagram', line: null, detail: raw, summary: raw.split('\n')[0].slice(0, 220) };
  }

  // One viewer draws every diagram, off screen: a new one each time would leave its listeners behind.
  let drawioViewer = null;
  function drawioGraph(root, page) {
    if (!drawioViewer) {
      const host = document.createElement('div');
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText = 'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none';
      document.body.appendChild(host);
      drawioViewer = new window.GraphViewer(host, parseXml(DRAWIO_BLANK).documentElement, {
        nav: false, resize: false, lightbox: false, 'check-visible-state': false
      });
    }
    drawioViewer.currentPage = page;
    drawioViewer.setXmlNode(root);
    return drawioViewer.graph;
  }

  // Shows and hides the layers that the user switched (`choices`: layer id -> shown), and returns
  // the layers of the page.
  function shownLayers(model, choices) {
    const cells = model.getChildCells(model.getRoot());
    if (choices && choices.size) {
      model.beginUpdate();
      try {
        for (const cell of cells) if (choices.has(cell.getId())) model.setVisible(cell, choices.get(cell.getId()));
      } finally {
        model.endUpdate();
      }
    }
    return cells;
  }

  // Draws one page and returns { svg, pages, page, layers, empty, shapes }; `svg` is null for a page
  // with nothing to show. `scheme` is 'light' or 'dark'; `choices` maps the layers the user
  // switched to shown or hidden. Throws what the XML parser or the viewer reports.
  function drawDrawio(src, page, scheme, choices, wantShapes) {
    const graph = drawioGraph(parseDrawio(src), page);
    const model = graph.getModel();
    const pages = Array.from(drawioViewer.diagrams || [], (d, i) => ({
      name: d.getAttribute('name') || `Page-${i + 1}`
    }));
    const cells = shownLayers(model, choices);
    const layers = cells.map((cell, i) => ({
      id: cell.getId(), name: graph.convertValueToString(cell) || (i ? `Layer ${i}` : 'Background'), visible: model.isVisible(cell)
    }));
    const adaptive = graph.getAdaptiveColors() !== 'none';   // false: the file fixes its colours
    const bounds = graph.getGraphBounds();
    const empty = !bounds || bounds.width < 1 || bounds.height < 1;
    let svg = null;
    if (!empty) {
      // The file's own page colour, if it has one. A file with fixed colours is made for a light
      // page: in dark mode it gets a white one, as in draw.io's viewer.
      const own = graph.background && graph.background !== 'none' ? graph.background : null;
      const paper = own || (!adaptive && scheme === 'dark' ? '#ffffff' : null);
      const made = graph.getSvg(paper, 1, DRAWIO_BORDER, false, null, true, true, null, '_blank', graph.shadowVisible, null, scheme);
      if (graph.shadowVisible) graph.addSvgShadow(made);
      svg = document.importNode(made, true);
    }
    const shapes = [];
    if (wantShapes) {
      for (const cell of Object.values(model.cells || {})) {
        if (shapes.length >= 1500) break;
        if (!model.isVertex(cell) && !model.isEdge(cell)) continue;
        const label = plainLabel(graph.convertValueToString(cell));
        if (label) shapes.push({ id: cell.getId(), label });
      }
    }
    return { svg, pages, page: Math.max(0, drawioViewer.getShownPage()), layers, empty, shapes };
  }

  async function renderDrawio(seq, src) {
    setLive('busy', drawio.version ? 'Rendering…' : 'Loading draw.io…');
    setBusy(true);
    try {
      await loadDrawio();
    } catch (err) {
      if (seq === renderSeq) showEngineMissing('The draw.io viewer', DRAWIO_FILES[0], err);
      return;
    }
    if (seq !== renderSeq) return;
    updateEngineLabel();
    let drawn = null;
    let failure = null;
    const t0 = performance.now();
    try {
      drawn = drawDrawio(src, state.drawioPage, state.uiTheme, drawio.layerChoices, true);
    } catch (err) {
      failure = err;
    }
    const elapsed = performance.now() - t0;
    setBusy(false);
    lastRenderMs = elapsed;
    // A page stored packed is one line of letters and digits: the editor offers to unpack it.
    drawio.compressed = /<diagram\b[^>]*>\s*[^<\s]/.test(src);
    if (failure) {
      showProblem(describeDrawioError(failure));
      setChip(failure.xml ? 'XML' : 'draw.io', 'drawio');
      syncDrawioControls();
      return;
    }
    drawio.pages = drawn.pages;
    drawio.shapes = drawn.shapes;
    drawio.layers = drawn.layers;
    if (drawn.page !== state.drawioPage) { state.drawioPage = drawn.page; persist(); }
    applyCanvasLook();
    syncDrawioControls();
    if (drawn.empty) {
      const page = drawn.pages[drawn.page];
      const name = page ? `“${page.name}”` : 'This page';
      showEmpty(drawn.layers.some((l) => !l.visible) ? `${name} has nothing on the layers that are shown.` : `${name} has no shapes yet.`);
      return;
    }
    outEl.replaceChildren(drawn.svg);
    presentDiagram('draw.io', elapsed, null);
  }

  // Shows another page of the file. Chosen on the canvas (`reveal`), its XML comes into view in
  // the editor too; chosen by moving the caret there, the editor stays as it is.
  function setDrawioPage(index, reveal = true) {
    const count = drawio.pages.length;
    if (!hasPages(docKind) || count < 2) return Promise.resolve();
    state.drawioPage = ((index % count) + count) % count;
    drawio.layerChoices.clear();
    hasDiagram = false;
    view.auto = true;
    view.cap = 1;
    persist();
    syncDrawioControls();
    if (reveal) showOffset(drawioPageRange(code.value)[0]);
    return renderDiagram();
  }

  // Unpacks the pages that are stored compressed and indents the XML, so it can be read and edited.
  async function expandDrawio() {
    if (!docIsDrawio()) { toast('This works on a draw.io file', 'info'); return; }
    try {
      const { Editor, mxUtils } = await loadDrawio();
      let root = parseDrawio(code.value);
      if (root.nodeName === 'svg') root = Editor.extractGraphModel(root, true);
      for (const page of Array.from(root.getElementsByTagName('diagram'))) {
        const model = Editor.parseDiagramNode(page);
        if (!model) continue;
        page.textContent = '';
        page.appendChild(root.ownerDocument.importNode(model, true));
      }
      const text = mxUtils.getPrettyXml(root).trimEnd() + '\n';
      if (text === code.value) { toast('The XML is already expanded', 'info'); return; }
      edit(0, code.value.length, text, 0);
      edScroll.scrollTop = 0;
      toast('Expanded the XML');
    } catch (err) {
      toast(describeDrawioError(err).summary, 'error');
    }
  }

  /* ============================================================
     ARCHIMATE — models in The Open Group's exchange format, or in Archi's own
     ============================================================ */
  // ArchiMate is a language with file formats, and has no engine of its own to draw it. A model
  // file holds its views, each of which says where its elements sit: a view is written out as a
  // draw.io page that uses draw.io's ArchiMate shapes, and draw.io's viewer draws that.
  const XSI_NS = 'http://www.w3.org/2001/XMLSchema-instance';
  // Archi's own files name the tool in their namespace; the others are in the exchange format.
  const archimateIsArchi = (src) => /archimatetool\.com\/archimate/.test(src.slice(0, 4000));

  // What tools paint the elements of each part of the language with, unless a view says otherwise.
  const ARCHIMATE_FILL = {
    business: '#FFFFB5', application: '#B5FFFF', technology: '#C9E7B7', motivation: '#CCCCFF', strategy: '#F5DEAA',
    implementation: '#FFE0E0', plateau: '#E0FFE0', location: '#FBB875', common: '#E5DFD3', unknown: '#E6E6E6'
  };
  // Each element as draw.io's ArchiMate library draws it: the icon in its corner and the corners
  // of its box, which are square for structure, round for behaviour and cut for motivation.
  const ARCHIMATE_SHAPES = (() => {
    const table = {};
    const add = (fill, corners, icons) => { for (const [type, icon] of Object.entries(icons)) table[type] = { icon, corners, fill }; };
    const behaviour = (prefix) => ({ [prefix + 'Process']: 'proc', [prefix + 'Function']: 'func', [prefix + 'Interaction']: 'interaction', [prefix + 'Event']: 'event', [prefix + 'Service']: 'serv' });
    add('business', 'square', { BusinessActor: 'actor', BusinessRole: 'role', BusinessCollaboration: 'collab', BusinessInterface: 'interface', BusinessObject: 'passive', Contract: 'contract', Representation: 'representation', Product: 'product' });
    add('business', 'rounded', behaviour('Business'));
    add('application', 'square', { ApplicationComponent: 'comp', ApplicationCollaboration: 'collab', ApplicationInterface: 'interface', DataObject: 'passive' });
    add('application', 'rounded', behaviour('Application'));
    add('technology', 'square', {
      Node: 'node', Device: 'device', SystemSoftware: 'sysSw', TechnologyCollaboration: 'collab', TechnologyInterface: 'interface', Path: 'path',
      CommunicationNetwork: 'netw', Artifact: 'artifact', Equipment: 'equipment', Facility: 'facility', DistributionNetwork: 'distribution', Material: 'material'
    });
    add('technology', 'rounded', behaviour('Technology'));
    add('motivation', 'oct', {
      Stakeholder: 'role', Driver: 'driver', Assessment: 'assess', Goal: 'goal', Outcome: 'outcome', Principle: 'principle',
      Requirement: 'requirement', Constraint: 'constraint', Meaning: 'meaning', Value: 'amValue'
    });
    add('strategy', 'square', { Resource: 'resource' });
    add('strategy', 'rounded', { Capability: 'capability', ValueStream: 'valueStream', CourseOfAction: 'course' });
    add('implementation', 'square', { Deliverable: 'deliverable' });
    add('implementation', 'rounded', { WorkPackage: 'workPackage', ImplementationEvent: 'event' });
    add('plateau', 'square', { Plateau: 'plateau', Gap: 'gap' });
    add('location', 'square', { Location: 'location' });
    // ArchiMate 4 has one process, function, service and event for all of its domains, and one
    // role and collaboration, in a domain common to them. No file format carries a version 4
    // model yet: these are its names, read for when one does, and drawn with draw.io's shape
    // for that version.
    add('common', 'square', { Role: 'role', Collaboration: 'collab' });
    add('common', 'rounded', { Process: 'proc', Function: 'func', Service: 'serv', Event: 'event' });
    for (const type of ['Role', 'Collaboration', 'Process', 'Function', 'Service', 'Event']) table[type].four = true;
    return table;
  })();
  // Each relationship as the line that ArchiMate gives it.
  const ARCHIMATE_LINES = {
    Composition: 'startArrow=diamondThin;startFill=1;startSize=10;endArrow=none;',
    Aggregation: 'startArrow=diamondThin;startFill=0;startSize=10;endArrow=none;',
    Assignment: 'startArrow=oval;startFill=1;startSize=5;endArrow=block;endFill=1;',
    Realization: 'endArrow=block;endFill=0;endSize=9;dashed=1;dashPattern=6 4;',
    Serving: 'endArrow=open;endFill=0;',
    Access: 'endArrow=none;dashed=1;dashPattern=1 4;',
    Influence: 'endArrow=open;endFill=0;dashed=1;dashPattern=6 4;',
    Triggering: 'endArrow=block;endFill=1;',
    Flow: 'endArrow=block;endFill=1;dashed=1;dashPattern=6 4;',
    Specialization: 'endArrow=block;endFill=0;endSize=9;',
    Association: 'endArrow=none;'
  };
  // What ArchiMate 2 called some of these, for the files that still do.
  const ARCHIMATE_LINE_NAMES = { UsedBy: 'Serving', Realisation: 'Realization', Specialisation: 'Specialization' };
  const ARCHIMATE_OLD_NAMES = {
    InfrastructureService: 'TechnologyService', InfrastructureInterface: 'TechnologyInterface', InfrastructureFunction: 'TechnologyFunction',
    Network: 'CommunicationNetwork', CommunicationPath: 'Path'
  };
  // Which ends of an access line carry an arrow: the element that is read from, written to or both.
  const ARCHIMATE_ACCESS = {
    Write: 'endArrow=open;endFill=0;',
    Read: 'startArrow=open;startFill=0;',
    ReadWrite: 'startArrow=open;startFill=0;endArrow=open;endFill=0;'
  };

  const kidsNamed = (el, name) => Array.from(el.children).filter((kid) => kid.localName === name);
  const xsiType = (el) => (el.getAttributeNS(XSI_NS, 'type') || el.getAttribute('xsi:type') || '').replace(/^.*:/, '');
  const firstText = (el, name) => { const kid = kidsNamed(el, name)[0]; return kid ? kid.textContent.trim() : ''; };
  // The exchange format names a thing in <name>; its version for ArchiMate 2 did in <label>, and
  // wrote elementref where the later one writes elementRef.
  const nameText = (el) => firstText(el, 'name') || firstText(el, 'label');
  const refTo = (el, what) => el.getAttribute(what + 'Ref') || el.getAttribute(what + 'ref');
  // A colour as a file gives it, if it is one: nothing else may reach a shape's style.
  const hexColour = (value) => (/^#[0-9a-f]{6}$/i.test(value || '') ? value : null);
  const rgbColour = (el) => (el ? '#' + ['r', 'g', 'b'].map((part) => clamp(Math.round(Number(el.getAttribute(part)) || 0), 0, 255).toString(16).padStart(2, '0')).join('') : null);

  // The views of a model in the exchange format. A view places its nodes on the page, a nested
  // node included; here each is kept by its distance from the node around it, as draw.io wants.
  function archimateExchangeViews(root) {
    const elements = new Map();
    for (const group of kidsNamed(root, 'elements')) {
      for (const el of kidsNamed(group, 'element')) elements.set(el.getAttribute('identifier'), { type: xsiType(el), name: nameText(el) });
    }
    const relations = new Map();
    for (const group of kidsNamed(root, 'relationships')) {
      for (const el of kidsNamed(group, 'relationship')) {
        relations.set(el.getAttribute('identifier'), {
          type: xsiType(el).replace(/Relationship$/, ''), name: nameText(el), access: el.getAttribute('accessType'),
          modifier: el.getAttribute('modifier'), directed: el.getAttribute('isDirected') === 'true'
        });
      }
    }
    const styleOf = (el) => {
      const style = kidsNamed(el, 'style')[0];
      const font = style && kidsNamed(style, 'font')[0];
      return {
        fill: style ? rgbColour(kidsNamed(style, 'fillColor')[0]) : null,
        stroke: style ? rgbColour(kidsNamed(style, 'lineColor')[0]) : null,
        ink: font ? rgbColour(kidsNamed(font, 'color')[0]) : null
      };
    };
    const readNode = (el, left, top) => {
      const x = Number(el.getAttribute('x')) || 0;
      const y = Number(el.getAttribute('y')) || 0;
      const of = elements.get(refTo(el, 'element'));
      const junction = !!of && /Junction$/.test(of.type);
      return {
        id: el.getAttribute('identifier') || '',
        kind: junction ? 'junction' : of ? 'element' : xsiType(el) === 'Container' || el.getAttribute('type') === 'group' ? 'group' : 'note',
        type: of ? of.type : '',
        label: junction ? '' : of ? of.name : firstText(el, 'label'),
        x: x - left, y: y - top, w: Number(el.getAttribute('w')) || 120, h: Number(el.getAttribute('h')) || 55,
        ...styleOf(el),
        kids: kidsNamed(el, 'node').map((kid) => readNode(kid, x, y))
      };
    };
    const views = [];
    for (const all of kidsNamed(root, 'views')) {
      // The views are in <diagrams>; the version for ArchiMate 2 had them in <views> itself.
      for (const diagrams of [all, ...kidsNamed(all, 'diagrams')]) {
        for (const view of kidsNamed(diagrams, 'view')) {
          views.push({
            name: nameText(view) || `View ${views.length + 1}`,
            nodes: kidsNamed(view, 'node').map((el) => readNode(el, 0, 0)),
            lines: kidsNamed(view, 'connection').map((el) => {
              const of = relations.get(refTo(el, 'relationship'));
              return {
                id: el.getAttribute('identifier') || '',
                type: of ? of.type : '',
                label: of ? [of.name, of.type === 'Influence' ? of.modifier : ''].filter(Boolean).join(' ') : firstText(el, 'label'),
                access: of ? of.access : null, directed: !!of && of.directed,
                from: el.getAttribute('source'), to: el.getAttribute('target'),
                points: kidsNamed(el, 'bendpoint').map((p) => [Number(p.getAttribute('x')) || 0, Number(p.getAttribute('y')) || 0]),
                stroke: styleOf(el).stroke
              };
            })
          });
        }
      }
    }
    return { views };
  }

  // The views of a model that Archi saved. Its nodes are already placed from the corner of the
  // node around them. A bend of a line is kept as its distance from the middle of each end, and
  // lies between the two places those give, further along the line for each bend after the first.
  function archimateArchiViews(root) {
    const things = new Map();   // elements and relationships, by id
    const diagrams = [];
    for (const el of Array.from(root.getElementsByTagName('element'))) {
      if (xsiType(el) === 'ArchimateDiagramModel') diagrams.push(el);
      else things.set(el.getAttribute('id'), el);
    }
    const names = new Map(diagrams.map((el) => [el.getAttribute('id'), el.getAttribute('name') || '']));
    const ACCESS = ['Write', 'Read', 'Access', 'ReadWrite'];
    const views = diagrams.map((diagram, i) => {
      const boxes = new Map();   // node id -> where it is on the page, for the bends
      const joined = [];
      const collect = (el) => { for (const line of kidsNamed(el, 'sourceConnection')) { joined.push(line); collect(line); } };
      const readNode = (el, left, top) => {
        const bounds = kidsNamed(el, 'bounds')[0];
        const at = (name) => (bounds ? Number(bounds.getAttribute(name)) || 0 : 0);
        const x = at('x');
        const y = at('y');
        const w = at('width') > 0 ? at('width') : 120;
        const h = at('height') > 0 ? at('height') : 55;
        const kind = xsiType(el);
        const of = things.get(el.getAttribute('archimateElement'));
        const type = of ? xsiType(of) : '';
        const id = el.getAttribute('id') || '';
        boxes.set(id, [left + x, top + y, w, h]);
        collect(el);
        return {
          id,
          kind: type === 'Junction' ? 'junction' : of ? 'element' : kind === 'Group' ? 'group' : 'note',
          type: type === 'Junction' ? (of.getAttribute('type') === 'or' ? 'OrJunction' : 'AndJunction') : type,
          label: type === 'Junction' ? '' : of ? of.getAttribute('name') || ''
            : kind === 'DiagramModelReference' ? names.get(el.getAttribute('model')) || ''
              : kind === 'Group' ? el.getAttribute('name') || '' : firstText(el, 'content') || el.getAttribute('name') || '',
          x, y, w, h,
          fill: hexColour(el.getAttribute('fillColor')), stroke: hexColour(el.getAttribute('lineColor')), ink: hexColour(el.getAttribute('fontColor')),
          kids: kidsNamed(el, 'child').map((kid) => readNode(kid, left + x, top + y))
        };
      };
      const nodes = kidsNamed(diagram, 'child').map((el) => readNode(el, 0, 0));
      const lines = joined.map((el) => {
        // Archi wrote `relationship` here before it wrote `archimateRelationship`.
        const of = things.get(el.getAttribute('archimateRelationship') || el.getAttribute('relationship'));
        const type = of ? xsiType(of).replace(/Relationship$/, '') : '';
        const from = el.getAttribute('source');
        const to = el.getAttribute('target');
        const a = boxes.get(from);
        const b = boxes.get(to);
        const bends = kidsNamed(el, 'bendpoint');
        return {
          id: el.getAttribute('id') || '',
          type,
          label: of ? [of.getAttribute('name'), type === 'Influence' ? of.getAttribute('strength') : ''].filter(Boolean).join(' ') : el.getAttribute('name') || '',
          access: type === 'Access' ? ACCESS[Number(of.getAttribute('accessType')) || 0] : null,
          directed: !!of && of.getAttribute('directed') === 'true',
          from, to,
          points: a && b ? bends.map((bend, n) => {
            const part = (n + 1) / (bends.length + 1);
            const off = (name) => Number(bend.getAttribute(name)) || 0;
            return [
              Math.round((a[0] + a[2] / 2 + off('startX')) * (1 - part) + (b[0] + b[2] / 2 + off('endX')) * part),
              Math.round((a[1] + a[3] / 2 + off('startY')) * (1 - part) + (b[1] + b[3] / 2 + off('endY')) * part)
            ];
          }) : [],
          stroke: hexColour(el.getAttribute('lineColor'))
        };
      });
      return { name: diagram.getAttribute('name') || `View ${i + 1}`, nodes, lines };
    });
    return { views };
  }

  function archimateNodeStyle(node) {
    const paint = (fill) => (fill ? `fillColor=${fill};` : '') + (node.stroke ? `strokeColor=${node.stroke};` : '') + (node.ink ? `fontColor=${node.ink};` : '');
    if (node.kind === 'junction') return `ellipse;html=1;fillColor=${node.type === 'OrJunction' ? '#ffffff' : '#000000'};strokeColor=#000000;`;
    if (node.kind === 'note') return 'shape=note;size=12;whiteSpace=wrap;html=1;align=left;verticalAlign=top;spacing=6;' + paint(node.fill);
    if (node.kind === 'group') return 'rounded=0;whiteSpace=wrap;html=1;align=left;verticalAlign=top;spacingLeft=8;spacingTop=2;fontStyle=1;' + paint(node.fill || '#EEF0F0');
    if (node.type === 'Grouping') {
      return 'html=1;outlineConnect=0;whiteSpace=wrap;shape=mxgraph.archimate3.grouping;dashed=1;align=left;verticalAlign=top;spacingLeft=8;' + paint(node.fill || 'none');
    }
    // An element this table doesn't know is drawn as a plain box: its name still says what it is.
    const shape = ARCHIMATE_SHAPES[ARCHIMATE_OLD_NAMES[node.type] || node.type] || { icon: 'generic', corners: 'square', fill: 'unknown' };
    return `html=1;outlineConnect=0;whiteSpace=wrap;shape=${shape.four ? 'mxgraph.archimate4.element;archiDomain=common' : 'mxgraph.archimate3.application'};appType=${shape.icon};archiType=${shape.corners};`
      + paint(node.fill || ARCHIMATE_FILL[shape.fill])
      + (node.kids.length ? 'verticalAlign=top;spacingTop=2;' : '');   // the name clears what the element holds
  }

  function archimateLineStyle(line) {
    const type = ARCHIMATE_LINE_NAMES[line.type] || line.type;
    let look = ARCHIMATE_LINES[type] || 'endArrow=none;';
    if (type === 'Access') look += ARCHIMATE_ACCESS[line.access] || '';
    if (type === 'Association' && line.directed) look += 'endArrow=open;endFill=0;';
    return 'html=1;rounded=0;labelBackgroundColor=default;fontSize=11;' + look + (line.stroke ? `strokeColor=${line.stroke};` : '');
  }

  const xmlAttr = (text) => String(text).replace(/[&<>"\n\r\t]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\n': '&#10;', '\r': '', '\t': ' ' }[c]));

  // The model as a draw.io file: a page for each view, in the order of the file, and each shape
  // and line under the id that its node or connection has there.
  function archimateAsDrawio(src) {
    const root = xmlRoot(src);
    const fail = (message) => { throw Object.assign(new Error(message), { notDiagram: true, title: 'Not an ArchiMate model' }); };
    if (root.localName !== 'model') fail(`An ArchiMate model starts with <model>. This file starts with <${root.nodeName}>.`);
    const { views } = archimateIsArchi(src) ? archimateArchiViews(root) : archimateExchangeViews(root);
    if (!views.length) {
      throw Object.assign(new Error('This model has no views. A view is a diagram of the model, and the views of a file are what allograph draws.'), { notDiagram: true, title: 'No views to draw' });
    }
    const cellId = (id) => xmlAttr(id === '0' || id === '1' ? 'node-' + id : id);   // draw.io keeps those two for itself
    const label = (text) => xmlAttr(esc(String(text || '')).replace(/\r?\n/g, '<br>'));
    const out = ['<mxfile host="allograph">'];
    views.forEach((view, i) => {
      out.push(
        `  <diagram id="view-${i + 1}" name="${xmlAttr(view.name)}">`,
        '    <mxGraphModel dx="800" dy="600" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">',
        '      <root>',
        '        <mxCell id="0" />',
        '        <mxCell id="1" parent="0" />'
      );
      const put = (node, parent) => {
        out.push(
          `        <mxCell id="${cellId(node.id)}" value="${label(node.label)}" style="${archimateNodeStyle(node)}" vertex="1" parent="${parent}">`,
          `          <mxGeometry x="${node.x}" y="${node.y}" width="${node.w}" height="${node.h}" as="geometry" />`,
          '        </mxCell>'
        );
        for (const kid of node.kids) put(kid, cellId(node.id));
      };
      for (const node of view.nodes) put(node, '1');
      for (const line of view.lines) {
        out.push(`        <mxCell id="${cellId(line.id)}" value="${label(line.label)}" style="${archimateLineStyle(line)}" edge="1" parent="1" source="${cellId(line.from || '')}" target="${cellId(line.to || '')}">`);
        if (line.points.length) {
          out.push('          <mxGeometry relative="1" as="geometry">', '            <Array as="points">');
          for (const [x, y] of line.points) out.push(`              <mxPoint x="${x}" y="${y}" />`);
          out.push('            </Array>', '          </mxGeometry>');
        } else {
          out.push('          <mxGeometry relative="1" as="geometry" />');
        }
        out.push('        </mxCell>');
      }
      out.push('      </root>', '    </mxGraphModel>', '  </diagram>');
    });
    out.push('</mxfile>');
    return out.join('\n');
  }

  // Draws a file that draw.io's viewer draws once it is written out as a draw.io file: an
  // ArchiMate model, or a BPMN file. `asDrawio` writes it out.
  async function renderConverted(seq, src, asDrawio) {
    const chip = KIND_CHIPS[docKind];
    setLive('busy', drawio.version ? 'Rendering…' : 'Loading draw.io…');
    setBusy(true);
    try {
      await loadDrawio();
    } catch (err) {
      if (seq === renderSeq) showEngineMissing('The draw.io viewer', DRAWIO_FILES[0], err);
      return;
    }
    if (seq !== renderSeq) return;
    updateEngineLabel();
    let drawn = null;
    let failure = null;
    const t0 = performance.now();
    try {
      drawn = drawDrawio(asDrawio(src), state.drawioPage, state.uiTheme, null, true);
    } catch (err) {
      failure = err;
    }
    const elapsed = performance.now() - t0;
    setBusy(false);
    lastRenderMs = elapsed;
    drawio.compressed = false;
    drawio.layers = [];   // a view has no layers
    if (failure) {
      showProblem(describeDrawioError(failure));
      setChip(failure.xml ? 'XML' : chip, docKind);
      syncDrawioControls();
      return;
    }
    drawio.pages = drawn.pages;
    drawio.shapes = drawn.shapes;
    if (drawn.page !== state.drawioPage) { state.drawioPage = drawn.page; persist(); }
    applyCanvasLook();
    syncDrawioControls();
    if (drawn.empty) {
      const page = drawn.pages[drawn.page];
      showEmpty(`${page ? `“${page.name}”` : 'This page'} has nothing in it yet.`);
      return;
    }
    outEl.replaceChildren(drawn.svg);
    presentDiagram(chip, elapsed, null);
  }

  // Opens the views of an ArchiMate model, or the diagrams of a BPMN file, as the pages of a
  // draw.io file, which draw.io can then edit.
  async function modelToDrawio() {
    const kind = kindOf(code.value);
    if (kind !== 'archimate' && kind !== 'bpmn') { toast('This works on an ArchiMate model or a BPMN file', 'info'); return; }
    let xml;
    try {
      xml = kind === 'bpmn' ? bpmnAsDrawio(code.value) : archimateAsDrawio(code.value);
    } catch (err) {
      toast(describeDrawioError(err).summary, 'error');
      return;
    }
    if (!(await confirmDiscard('Converting to draw.io'))) return;
    const pages = (xml.match(/<diagram\b/g) || []).length;
    loadDocument(xml, baseName(state.fileName) + '.drawio', null, false);
    toast(`Converted ${pages} ${kind === 'bpmn' ? 'diagram' : 'view'}${pages === 1 ? '' : 's'} to draw.io`);
  }

  /* ============================================================
     UML — models saved as XMI, shown as the diagrams PlantUML draws of them
     ============================================================ */
  // A UML model is saved as XMI: what the model has in it and how those things relate, and as a
  // rule nothing of any diagram. So allograph makes the diagrams: of each package its classes,
  // its use cases and its components, and one of each state machine, interaction and activity.
  // It writes each as PlantUML, which PlantUML's own engine then draws.

  const UML_PACKAGES = new Set(['Model', 'Package', 'Profile']);
  // The diagram of its package that each kind of thing is drawn in.
  const UML_GROUPS = {
    Class: 'class', Interface: 'class', Enumeration: 'class', DataType: 'class', PrimitiveType: 'class', Signal: 'class', AssociationClass: 'class', Stereotype: 'class',
    UseCase: 'case', Actor: 'case',
    Component: 'part', Node: 'part', Device: 'part', ExecutionEnvironment: 'part', Artifact: 'part', DeploymentSpecification: 'part',
    InstanceSpecification: 'object'
  };
  const UML_BEHAVIOURS = { StateMachine: 'states', ProtocolStateMachine: 'states', Interaction: 'sequence', Activity: 'activity' };
  const UML_PAGE_WORDS = { class: 'classes', case: 'use cases', part: 'components', object: 'objects', states: 'states', sequence: 'sequence', activity: 'activity' };
  // What a child is where the file leaves its xmi:type out, as it may where only one type fits.
  const UML_TAG_TYPES = {
    generalization: 'Generalization', interfaceRealization: 'InterfaceRealization', packageImport: 'PackageImport', packageMerge: 'PackageMerge',
    include: 'Include', extend: 'Extend', ownedUseCase: 'UseCase', deployment: 'Deployment', manifestation: 'Manifestation'
  };
  const UML_VISIBILITY = { public: '+', private: '-', protected: '#', package: '~' };
  // PlantUML draws a state machine's start, its end and the points where its ways part and meet
  // from a mark on a state. An activity has the same ones under other names.
  const UML_PSEUDOSTATES = {
    initial: '<<start>>', choice: '<<choice>>', junction: '<<choice>>', fork: '<<fork>>', join: '<<join>>', shallowHistory: '<<history>>',
    deepHistory: '<<history*>>', entryPoint: '<<entryPoint>>', exitPoint: '<<exitPoint>>', terminate: '<<end>>'
  };
  const UML_ACTIVITY_NODES = {
    InitialNode: '<<start>>', ActivityFinalNode: '<<end>>', FlowFinalNode: '<<end>>', DecisionNode: '<<choice>>', MergeNode: '<<choice>>',
    ForkNode: '<<fork>>', JoinNode: '<<join>>'
  };
  const UML_FRAGMENT_WORDS = new Set(['alt', 'opt', 'loop', 'par', 'break', 'critical']);
  // About how many things of a package go on one diagram. With many more than this PlantUML is
  // long at laying a diagram out, and the diagram is too large to read: the things of a package
  // that has more are spread over several diagrams, in the order of the file.
  const UML_PAGE_MOST = 40;

  // An attribute of XMI's own (xmi:id, xmi:type, xmi:idref), whichever prefix the file gives XMI.
  function xmiAttr(el, name) {
    const said = el.getAttribute('xmi:' + name);
    if (said != null) return said;
    for (const attr of el.attributes) {
      if (attr.localName === name && attr.prefix && /\/XMI\b/i.test(attr.namespaceURI || '')) return attr.value;
    }
    return null;
  }

  // What a thing of the model is: "Class" for xmi:type="uml:Class". The model itself says it in
  // the name of its element, <uml:Model>.
  function umlType(el) {
    const said = xmiAttr(el, 'type') || el.getAttribute('xsi:type');
    if (said) return said.replace(/^.*:/, '');
    return /\/UML\b|\/uml2\//.test(el.namespaceURI || '') ? el.localName : UML_TAG_TYPES[el.localName] || '';
  }

  const umlPad = (depth) => '  '.repeat(depth);
  // Words of the model for a place in PlantUML's source: on one line, and between quotes that
  // they cannot close.
  const umlLine = (text) => String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  const umlQuoted = (text, or = 'Unnamed') => `"${(umlLine(text) || or).replace(/"/g, '<U+0022>')}"`;
  // A line of the model's words that stands by itself in the source, as a member of a class or
  // a line of a note does: PlantUML must not take it for a comment or an instruction of its own.
  const umlPlain = (text) => text.replace(/^(?=[!@'/}{])/, '\u200b');

  // The words of a comment as the lines of a note, wrapped, and cut short if there are many.
  function umlNoteLines(text) {
    let words = String(text || '');
    if (/<\/?(?:p|br|b|i|u|ul|ol|li|span|div|font|strong|em)\b[^>]*>/i.test(words)) words = words.replace(/<(?:br|\/p|\/li|\/div)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ');
    const lines = [];
    for (const para of words.split(/\r?\n/)) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        if (line && line.length + word.length + 1 > 46) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
      }
      if (line) lines.push(line);
    }
    if (lines.length > 12) lines.splice(11, lines.length, lines[11] + ' …');
    return lines.map(umlPlain);
  }

  // What a diagram is written into: the lines of its PlantUML, the id of the thing of the model
  // that each line came from, and a short name for each thing that the lines speak of.
  function umlWriter() {
    const text = [];
    const ids = [];
    const names = new Map();
    return {
      text, ids,
      put(line, el) {
        text.push(line);
        ids.push(el && el.nodeType === 1 ? xmiAttr(el, 'id') : null);
      },
      as(thing) {
        const key = thing.nodeType === 1 ? thing : 'outside ' + thing.outside;
        if (!names.has(key)) names.set(key, 'e' + (names.size + 1));
        return names.get(key);
      },
      has: (thing) => names.has(thing.nodeType === 1 ? thing : 'outside ' + thing.outside)
    };
  }

  // Reads a model and returns its pages. Each has a name, the id of the thing of the model that
  // it is a diagram of, and `write`, which gives the diagram as PlantUML.
  function readUml(src) {
    const root = xmlRoot(src);
    const fail = (message, title = 'Not a UML model') => { throw Object.assign(new Error(message), { notDiagram: true, title }); };
    if (root.getAttribute('xmi.version')) fail('This is XMI 1, the format that UML 1 models were saved in. allograph reads XMI 2, the format of UML 2.');
    const tops = UML_PACKAGES.has(umlType(root)) ? [root]
      : Array.from(root.children).filter((el) => UML_PACKAGES.has(umlType(el)) && xmiAttr(el, 'idref') == null);
    if (!tops.length) fail(`A UML model is a <uml:Model> or a <uml:Package>, by itself or inside an <xmi:XMI>. This file starts with <${root.nodeName}> and has neither in it.`);

    const byId = new Map();
    for (const el of [root, ...root.querySelectorAll('*')]) {
      const id = xmiAttr(el, 'id');
      if (id) byId.set(id, el);
    }
    const isThing = (x) => !!x && x.nodeType === 1;
    // What an attribute, or the children of that name, point at: things of this file by their
    // ids, and things of another file by their addresses, which stay as { outside }.
    const refs = (el, name) => {
      const found = [];
      const said = el.getAttribute(name);
      if (said) for (const id of said.trim().split(/\s+/)) found.push(byId.get(id) || { outside: id });
      for (const kid of el.children) {
        if (kid.localName !== name) continue;
        const id = xmiAttr(kid, 'idref');
        const address = id == null ? kid.getAttribute('href') : null;
        if (id != null) found.push(byId.get(id) || { outside: id });
        else if (address) found.push({ outside: address });
      }
      return found;
    };
    const ref = (el, name) => refs(el, name)[0] || null;
    const orElse = (list, other) => (list.length ? list : other);
    // The name of a thing that the file only points at is the end of its address: "String" of
    // …PrimitiveTypes.xmi#String. Enterprise Architect names the types of a programming language
    // in the id itself, as in EAJava_int.
    const outsideName = (address) => {
      const tail = address.replace(/^.*[#/]/, '');
      if (tail !== address) return tail;
      const own = /^EA(?!ID_)[A-Za-z+#]*_+(.+?)_*$/.exec(address);
      return own ? own[1] : '';
    };
    const nameOf = (x) => (!x ? '' : isThing(x) ? x.getAttribute('name') || '' : outsideName(x.outside));

    // The stereotypes of a profile are applied beside the model: <Profile:Entity base_Class="id"/>.
    const stereotypes = new Map();
    if (!tops.includes(root)) {
      for (const el of root.children) {
        if (tops.includes(el) || !el.prefix || /\/XMI\b/i.test(el.namespaceURI || '')) continue;
        for (const attr of el.attributes) {
          if (!attr.name.startsWith('base_')) continue;
          const list = stereotypes.get(attr.value) || [];
          if (!list.includes(el.localName)) list.push(el.localName);
          stereotypes.set(attr.value, list);
        }
      }
    }
    // A stereotype that only repeats what the thing is, as «enumeration» on an enumeration, is left out.
    const marks = (el, own) => [own, ...(stereotypes.get(xmiAttr(el, 'id')) || []).filter((word) => word.toLowerCase() !== umlType(el).toLowerCase())].filter(Boolean)
      .map((word) => ` <<${umlLine(word).replace(/[<>]/g, '')}>>`).join('');

    const multiplicity = (el) => {
      const low = kidsNamed(el, 'lowerValue')[0];
      const high = kidsNamed(el, 'upperValue')[0];
      if (!low && !high) return '';
      // A bound that is there without a value has the value 0, and one that is not there is 1.
      const from = low ? low.getAttribute('value') || '0' : '1';
      const to = (high ? high.getAttribute('value') || '0' : '1').replace(/^-1$/, '*');
      return from === to ? from : from === '0' && to === '*' ? '*' : `${from}..${to}`;
    };
    // What a value, a guard or a piece of behaviour says: files keep it in one of several places.
    const valueText = (el) => (!el ? '' : umlLine(el.getAttribute('value') || el.getAttribute('body') || firstText(el, 'body') || el.getAttribute('symbol') || el.getAttribute('name') || ''));
    const ruleText = (rule) => (!rule ? '' : valueText(kidsNamed(rule, 'specification')[0]) || umlLine(rule.getAttribute('name')));
    const typed = (el) => { const name = umlLine(nameOf(ref(el, 'type'))); return name ? ' : ' + name : ''; };

    /* ----- what the model has in it ----- */
    const packages = [];            // in the order of the file: { el, name, up, class, case, part, behaviours }
    const packageOf = new Map();    // the element of a package → its entry
    const homes = new Map();        // a class, a use case, a component… → the package it is drawn with
    const lines = [];               // how two things relate: { el, kind, from, to, text, sides }
    const associations = [];
    const visit = (el, pkg) => {
      const type = umlType(el);
      if (UML_PACKAGES.has(type)) {
        if (xmiAttr(el, 'idref') != null) return;
        const mine = { el, name: el.getAttribute('name') || (pkg ? 'Package' : 'Model'), up: pkg, class: [], case: [], part: [], object: [], behaviours: [] };
        packages.push(mine);
        packageOf.set(el, mine);
        for (const kid of el.children) visit(kid, mine);
        return;
      }
      if (!type || !pkg) return;
      if (UML_BEHAVIOURS[type]) { pkg.behaviours.push(el); return; }
      // An instance of an association is a link between two objects, and not an object.
      if (type === 'InstanceSpecification' && refs(el, 'classifier').some((of) => isThing(of) && umlType(of).startsWith('Association'))) return;
      if (UML_GROUPS[type]) {
        pkg[UML_GROUPS[type]].push(el);
        homes.set(el, pkg);
      }
      // A class may hold classes, a state machine and use cases of its own, and a collaboration
      // the interactions that play it out.
      if (UML_GROUPS[type] || type === 'Collaboration') for (const kid of el.children) visit(kid, pkg);
      if (type === 'Association' || type === 'AssociationClass' || type === 'CommunicationPath') associations.push(el);
      const owner = el.parentNode;
      const named = [umlLine(el.getAttribute('name')), marks(el).trim()].filter(Boolean).join(' ');
      const each = (kind, froms, tos, text, turned) => {
        for (const from of froms) for (const to of tos) lines.push({ el, kind, from, to, text: text || '', turned: !!turned });
      };
      switch (type) {
        case 'Generalization': each('general', [owner], refs(el, 'general')); break;
        case 'InterfaceRealization': each('realize', orElse(refs(el, 'client'), [owner]), orElse(refs(el, 'contract'), refs(el, 'supplier'))); break;
        case 'Realization': each('realize', refs(el, 'client'), refs(el, 'supplier')); break;
        case 'ComponentRealization': each('realize', orElse(refs(el, 'realizingClassifier'), refs(el, 'client')), orElse(refs(el, 'abstraction'), orElse(refs(el, 'supplier'), [owner]))); break;
        case 'Dependency': each('depend', refs(el, 'client'), refs(el, 'supplier'), named); break;
        case 'Usage': each('depend', refs(el, 'client'), refs(el, 'supplier'), named || '<<use>>'); break;
        case 'Abstraction': each('depend', refs(el, 'client'), refs(el, 'supplier'), named || '<<abstraction>>'); break;
        case 'Substitution': each('depend', orElse(refs(el, 'substitutingClassifier'), refs(el, 'client')), orElse(refs(el, 'contract'), refs(el, 'supplier')), '<<substitute>>'); break;
        case 'Manifestation': each('depend', orElse(refs(el, 'client'), [owner]), orElse(refs(el, 'utilizedElement'), refs(el, 'supplier')), '<<manifest>>'); break;
        // «deploy» is drawn from the artifact to where it runs: against the way of the others.
        case 'Deployment': each('depend', orElse(refs(el, 'deployedArtifact'), refs(el, 'supplier')), orElse(refs(el, 'client'), [owner]), '<<deploy>>', true); break;
        case 'Include': each('depend', [owner], refs(el, 'addition'), '<<include>>'); break;
        case 'Extend': each('depend', [owner], refs(el, 'extendedCase'), '<<extend>>'); break;
        case 'PackageImport': each('import', [pkg.el], refs(el, 'importedPackage'), '<<import>>'); break;
        case 'PackageMerge': each('import', [pkg.el], refs(el, 'mergedPackage'), '<<merge>>'); break;
        default:
      }
    };
    for (const top of tops) visit(top, null);

    // An association joins two ends. Each end is a property with the class at that end as its
    // type; it can be reached from the other class if that class owns it, and it says whether
    // the other class is a whole that this one is a part of.
    const shownEnds = new Set();
    for (const el of associations) {
      const said = refs(el, 'memberEnd').filter(isThing);
      const ends = said.length > 1 ? said : kidsNamed(el, 'ownedEnd');
      if (ends.length !== 2) continue;
      const reached = new Set(refs(el, 'navigableOwnedEnd'));
      const sides = ends.map((end) => ({
        type: ref(end, 'type'),
        reach: end.parentNode !== el || reached.has(end),
        whole: end.getAttribute('aggregation') || 'none',
        text: [umlLine(end.getAttribute('name')), multiplicity(end)].filter(Boolean).join(' ')
      }));
      if (!sides[0].type || !sides[1].type) continue;
      lines.push({ el, kind: 'associate', from: sides[0].type, to: sides[1].type, sides, text: umlLine(el.getAttribute('name')) });
      for (const end of ends) shownEnds.add(end);
    }

    const drawable = (x) => (isThing(x) ? homes.has(x) : !!nameOf(x));
    const pathOf = (pkg) => {
      const names = [];
      for (let p = pkg; p && p.up; p = p.up) names.unshift(p.name);
      return names.join('::') || pkg.name;
    };
    // The word that declares a thing in PlantUML and the mark it wears, in a class diagram or
    // among use cases and components.
    const declared = (x, family) => {
      const type = isThing(x) ? umlType(x) : 'Class';
      const mark = type[0].toLowerCase() + type.slice(1);
      if (family === 'class') {
        if (type === 'Class' || type === 'AssociationClass') return [isThing(x) && x.getAttribute('isAbstract') === 'true' ? 'abstract class' : 'class', ''];
        if (type === 'Interface') return ['interface', ''];
        if (type === 'InstanceSpecification') return ['object', ''];
        if (type === 'Enumeration') return ['enum', ''];
        return ['class', type === 'PrimitiveType' ? 'primitive' : mark];
      }
      const word = {
        Actor: 'actor', UseCase: 'usecase', Component: 'component', Node: 'node', Device: 'node', ExecutionEnvironment: 'node',
        Artifact: 'artifact', DeploymentSpecification: 'artifact', Interface: 'interface'
      }[type];
      return word ? [word, { Device: 'device', ExecutionEnvironment: 'executionEnvironment', DeploymentSpecification: 'deployment spec' }[type] || ''] : ['rectangle', mark];
    };

    // The literals, attributes and operations of a class, as the rows of its box. An attribute
    // that is an end of an association drawn as a line is not also a row.
    const members = (el) => {
      const rows = [];
      for (const literal of kidsNamed(el, 'ownedLiteral')) rows.push(umlPlain(umlLine(literal.getAttribute('name'))));
      for (const attr of kidsNamed(el, 'ownedAttribute')) {
        if (shownEnds.has(attr)) continue;
        const many = multiplicity(attr);
        const first = valueText(kidsNamed(attr, 'defaultValue')[0]);
        const row = `${attr.getAttribute('isStatic') === 'true' ? '{static} ' : ''}${UML_VISIBILITY[attr.getAttribute('visibility')] || '+'} `
          + `${attr.getAttribute('isDerived') === 'true' ? '/' : ''}${umlLine(attr.getAttribute('name'))}${typed(attr)}${many && many !== '1' ? ` [${many}]` : ''}${first ? ' = ' + first : ''}`;
        rows.push((row.includes('(') ? '{field} ' : '') + row);
      }
      for (const op of kidsNamed(el, 'ownedOperation')) {
        const params = kidsNamed(op, 'ownedParameter');
        const back = params.find((p) => p.getAttribute('direction') === 'return');
        const given = params.filter((p) => p !== back).map((p) =>
          `${/^(?:out|inout)$/.test(p.getAttribute('direction') || '') ? p.getAttribute('direction') + ' ' : ''}${umlLine(p.getAttribute('name'))}${typed(p)}`);
        rows.push(`${op.getAttribute('isStatic') === 'true' ? '{static} ' : ''}${op.getAttribute('isAbstract') === 'true' ? '{abstract} ' : ''}`
          + `${UML_VISIBILITY[op.getAttribute('visibility')] || '+'} ${umlLine(op.getAttribute('name'))}(${given.join(', ')})${back ? typed(back) : ''}`);
      }
      return rows;
    };

    // An object is named with what it is an instance of, and its rows are the values it holds.
    const objectName = (el) => [umlLine(nameOf(el)), refs(el, 'classifier').map((of) => umlLine(nameOf(of))).filter(Boolean).join(', ')].filter(Boolean).join(' : ');
    const slots = (el) => kidsNamed(el, 'slot').map((slot) => {
      const values = kidsNamed(slot, 'value').map((value) => valueText(value).replace(/^=/, '') || umlLine(nameOf(ref(value, 'instance')))).filter(Boolean);
      return umlPlain(`${umlLine(nameOf(ref(slot, 'definingFeature'))) || 'value'} = ${values.join(', ')}`);
    });

    /* ----- a package: its classes, its use cases, its components or its objects ----- */
    const structure = (pkg, group, list = pkg[group]) => () => {
      const family = group === 'class' || group === 'object' ? 'class' : 'parts';
      const out = umlWriter();
      const mine = new Set(list);
      out.put('@startuml');
      if (family === 'class') out.put('hide empty members');
      if (group === 'case') out.put('left to right direction');

      if (family === 'class') {
        for (const el of list) {
          const [word, mark] = declared(el, 'class');
          const rows = group === 'object' ? slots(el) : members(el);
          out.put(`${word} ${umlQuoted(group === 'object' ? objectName(el) : nameOf(el))} as ${out.as(el)}${marks(el, mark)}${rows.length ? ' {' : ''}`, el);
          for (const row of rows) out.put('  ' + row, el);
          if (rows.length) out.put('}', el);
        }
        // A class kept inside another hangs from it.
        for (const el of list) if (mine.has(el.parentNode)) out.put(`${out.as(el.parentNode)} +-- ${out.as(el)}`, el);
      } else {
        // What is inside another thing is drawn inside it: a component in a component, an
        // artifact on its node, a use case in the box of the system it is a use of.
        const inner = new Map();
        const firsts = [];
        for (const el of list) {
          let around = mine.has(el.parentNode) ? el.parentNode : null;
          if (!around && umlType(el) === 'UseCase') {
            const subject = ref(el, 'subject');
            around = isThing(subject) ? subject : homes.has(el.parentNode) ? el.parentNode : null;
            if (around && !mine.has(around) && !firsts.includes(around)) firsts.unshift(around);
          }
          if (around) inner.set(around, [...(inner.get(around) || []), el]);
          else firsts.push(el);
        }
        const box = (el, depth) => {
          const [word, mark] = mine.has(el) ? declared(el, 'parts') : ['rectangle', ''];
          const kids = inner.get(el) || [];
          out.put(`${umlPad(depth)}${word} ${umlQuoted(nameOf(el))} as ${out.as(el)}${marks(el, mark)}${kids.length ? ' {' : ''}`, el);
          for (const kid of kids) box(kid, depth + 1);
          if (kids.length) out.put(umlPad(depth) + '}', el);
        };
        for (const el of firsts) box(el, 0);
      }

      // The lines with an end on this page, and what they lead to in the rest of the model:
      // that is drawn too, by its name alone, which says its package as UML does: Sales::Order.
      const wanted = lines.filter((l) => l.kind !== 'import' && (mine.has(l.from) || mine.has(l.to)) && drawable(l.from) && drawable(l.to));
      for (const l of wanted) {
        for (const x of [l.from, l.to]) {
          if (out.has(x)) continue;
          const [word, mark] = declared(x, family);
          const home = isThing(x) ? homes.get(x) : null;
          const name = home && home.up && home !== pkg ? `${pathOf(home)}::${nameOf(x)}` : nameOf(x);
          out.put(`${word} ${umlQuoted(name)} as ${out.as(x)}${isThing(x) ? marks(x, mark) : ''}`, isThing(x) ? x : null);
        }
      }
      for (const l of wanted) {
        const a = out.as(l.from);
        const b = out.as(l.to);
        const text = l.text ? ' : ' + l.text : '';
        if (l.kind === 'general') out.put(`${b} <|-- ${a}`, l.el);
        else if (l.kind === 'realize') out.put(`${b} <|.. ${a}`, l.el);
        else if (l.kind === 'depend') out.put(`${a} ..> ${b}${text}`, l.el);
        else {
          // The diamond of a whole is at the end across from the property that says so, and an
          // arrowhead at the one end that can be reached, when only one can.
          const [one, two] = l.sides;
          const left = two.whole === 'composite' ? '*' : two.whole === 'shared' ? 'o' : one.reach && !two.reach ? '<' : '';
          const right = one.whole === 'composite' ? '*' : one.whole === 'shared' ? 'o' : two.reach && !one.reach ? '>' : '';
          out.put(`${a}${one.text ? ' ' + umlQuoted(one.text) : ''} ${left}--${right}${two.text ? ' ' + umlQuoted(two.text) : ''} ${b}${text}`, l.el);
          if (umlType(l.el) === 'AssociationClass' && mine.has(l.el) && a !== b) out.put(`(${a}, ${b}) .. ${out.as(l.el)}`, l.el);
        }
      }

      // Boxes that no line joins are set side by side, in a row as long as there are boxes.
      // Lines that are not drawn stand them in rows instead.
      if (family === 'class') {
        const joined = new Set(wanted.flatMap((l) => [l.from, l.to]));
        for (const el of list) if (mine.has(el.parentNode)) joined.add(el).add(el.parentNode);
        const loose = list.filter((el) => !joined.has(el));
        const across = Math.ceil(Math.sqrt(loose.length));
        if (loose.length > 6) for (let i = 0; i + across < loose.length; i++) out.put(`${out.as(loose[i])} -[hidden]-> ${out.as(loose[i + across])}`);
      }

      // The comments: a note beside what each is about, or by itself when it is about the package.
      const note = (comment, on) => {
        const body = umlNoteLines(firstText(comment, 'body') || comment.getAttribute('body') || '');
        if (!body.length) return;
        const name = out.as(comment);
        out.put(`note as ${name}`, comment);
        for (const line of body) out.put('  ' + line, comment);
        out.put('end note', comment);
        for (const x of on) out.put(`${name} .. ${out.as(x)}`, comment);
      };
      for (const comment of kidsNamed(pkg.el, 'ownedComment')) {
        const about = refs(comment, 'annotatedElement').filter((x) => isThing(x) && x !== pkg.el);
        const on = about.filter((x) => out.has(x));
        if (on.length || (group === 'class' && !about.length)) note(comment, on);
      }
      for (const el of list) {
        for (const comment of kidsNamed(el, 'ownedComment')) {
          const about = refs(comment, 'annotatedElement').filter(isThing);
          const on = about.length ? about.filter((x) => out.has(x)) : [el];
          if (on.length) note(comment, on);
        }
      }
      out.put('@enduml');
      return out;
    };

    /* ----- the packages of the model, and which of them lean on which ----- */
    const under = (pkg) => packages.filter((p) => p.up === pkg);
    const overview = () => {
      const out = umlWriter();
      const shown = new Set();
      out.put('@startuml');
      // A package with none inside it is a folder to PlantUML: it draws an empty package now
      // with its name on it, and now with the short name that this source gives it.
      const box = (pkg, depth) => {
        const kids = under(pkg);
        shown.add(pkg);
        out.put(`${umlPad(depth)}${kids.length ? 'package' : 'folder'} ${umlQuoted(pkg.name, 'Package')} as ${out.as(pkg.el)}${marks(pkg.el)}${kids.length ? ' {' : ''}`, pkg.el);
        for (const kid of kids) box(kid, depth + 1);
        if (kids.length) out.put(umlPad(depth) + '}', pkg.el);
      };
      // A file with one model in it is that model: its packages are what the page shows.
      const firsts = under(null);
      for (const pkg of firsts.length === 1 ? under(firsts[0]) : firsts) box(pkg, 0);
      const within = (a, b) => { for (let p = a; p; p = p.up) if (p === b) return true; return false; };
      const seen = new Set();
      for (const l of lines) {
        // A package leans on another when something in it is a kind of, is made of, or uses
        // something in the other.
        let from = l.kind === 'import' ? packageOf.get(l.from) : homes.get(l.from);
        let to = l.kind === 'import' ? packageOf.get(l.to) : homes.get(l.to);
        if (l.turned || (l.kind === 'associate' && l.sides[0].reach && !l.sides[1].reach)) [from, to] = [to, from];
        if (!from || !to || from === to || !shown.has(from) || !shown.has(to) || within(from, to) || within(to, from)) continue;
        const text = l.kind === 'import' ? l.text : '';
        const key = `${out.as(from.el)} ..> ${out.as(to.el)}${text ? ' : ' + text : ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.put(key, l.kind === 'import' ? l.el : null);
      }
      out.put('@enduml');
      return out;
    };

    /* ----- a state machine ----- */
    // What sets a transition off, as UML writes it: the signal or the operation of the event,
    // or "after" a time and "when" a condition. The event's own name is the last resort: a tool
    // names it for itself, as in SignalEvent1.
    const eventName = (event) => {
      if (!isThing(event)) return '';
      const of = umlLine(nameOf(ref(event, 'signal')) || nameOf(ref(event, 'operation')));
      if (of) return of;
      const when = kidsNamed(event, 'when')[0] || kidsNamed(event, 'changeExpression')[0];
      const value = when ? valueText(kidsNamed(when, 'expr')[0] || when) : '';
      if (value) return `${umlType(event) !== 'TimeEvent' ? 'when' : event.getAttribute('isRelative') === 'true' ? 'after' : 'at'} ${value}`;
      return umlLine(event.getAttribute('name'));
    };
    const states = (machine) => () => {
      const out = umlWriter();
      out.put('@startuml');
      out.put('hide empty description');
      // The regions around a vertex, the nearest first. An entry or exit point belongs to its
      // state, and so has around it what the state has.
      const around = (el) => {
        const regions = [];
        for (let at = el.parentNode; at && at !== machine.parentNode; at = at.parentNode) if (at.localName === 'region') regions.push(at);
        return regions;
      };
      // PlantUML draws the regions of a state side by side, and leads no line into or out of
      // one of them: such a line is drawn to or from the state itself.
      const lifted = (el, other) => {
        const others = around(other);
        let end = el;
        for (const region of around(el)) {
          if (kidsNamed(region.parentNode, 'region').length > 1 && !others.includes(region)) end = region.parentNode;
        }
        return end;
      };
      // Each transition is written in the innermost region that both of its ends are in, which
      // is where PlantUML wants it, or after everything else when there is no such region.
      const flows = new Map();
      for (const flow of machine.getElementsByTagName('transition')) {
        // A state that stands for another machine is entered and left through references to
        // that machine's entry and exit points: here they are the state itself.
        const [from, to] = ['source', 'target'].map((name) => {
          const end = ref(flow, name);
          return isThing(end) && umlType(end) === 'ConnectionPointReference' ? end.parentNode : end;
        });
        if (flow.parentNode.localName !== 'region' || !isThing(from) || !isThing(to)) continue;
        const a = lifted(from, to);
        const b = lifted(to, from);
        if (a === b && from !== to) continue;   // from one region of a state to another of the same state
        const theirs = around(b);
        const home = around(a).find((region) => theirs.includes(region)) || null;
        flows.set(home, [...(flows.get(home) || []), { flow, a, b }]);
      }
      const arrows = (home, depth) => {
        const seen = new Set();
        for (const { flow, a, b } of flows.get(home) || []) {
          if (!out.has(a) || !out.has(b)) continue;
          const trigger = kidsNamed(flow, 'trigger').map((t) => umlLine(t.getAttribute('name')) || eventName(ref(t, 'event'))).filter(Boolean).join(', ');
          const guard = ruleText(isThing(ref(flow, 'guard')) ? ref(flow, 'guard') : kidsNamed(flow, 'guard')[0] || kidsNamed(flow, 'ownedRule')[0]);
          const effect = valueText(kidsNamed(flow, 'effect')[0]);
          const text = [trigger || umlLine(flow.getAttribute('name')), guard && `[${guard}]`, effect && `/ ${effect}`].filter(Boolean).join(' ');
          const line = `${umlPad(depth)}${out.as(a)} --> ${out.as(b)}${text ? ' : ' + text : ''}`;
          if (!seen.has(line)) out.put(line, flow);
          seen.add(line);
        }
      };
      const vertex = (el, depth) => {
        const type = umlType(el);
        const pad = umlPad(depth);
        const name = out.as(el);
        if (type === 'Pseudostate') { out.put(`${pad}state ${name} ${UML_PSEUDOSTATES[el.getAttribute('kind') || 'initial'] || '<<choice>>'}`, el); return; }
        if (type === 'FinalState') { out.put(`${pad}state ${name} <<end>>`, el); return; }
        const regions = kidsNamed(el, 'region');
        const points = kidsNamed(el, 'connectionPoint');
        const open = regions.length || points.length;
        out.put(`${pad}state ${umlQuoted(nameOf(el) || nameOf(ref(el, 'submachine')), 'State')} as ${name}${marks(el)}${open ? ' {' : ''}`, el);
        for (const point of points) vertex(point, depth + 1);
        block(regions, depth + 1);
        if (open) out.put(pad + '}', el);
        for (const [tag, word] of [['entry', 'entry'], ['doActivity', 'do'], ['exit', 'exit']]) {
          for (const does of kidsNamed(el, tag)) {
            const what = valueText(does);
            if (what) out.put(`${pad}${name} : ${word} / ${what}`, el);
          }
        }
      };
      const block = (regions, depth) => {
        regions.forEach((region, i) => {
          if (i) out.put(umlPad(depth) + '--');
          for (const el of kidsNamed(region, 'subvertex')) vertex(el, depth);
          arrows(region, depth);
        });
      };
      const regions = kidsNamed(machine, 'region');
      const points = kidsNamed(machine, 'connectionPoint');
      const framed = regions.length > 1 || points.length > 0;
      if (framed) out.put(`state ${umlQuoted(nameOf(machine), 'State machine')} as ${out.as(machine)} {`, machine);
      for (const point of points) vertex(point, 1);
      block(regions, framed ? 1 : 0);
      if (framed) out.put('}', machine);
      arrows(null, 0);
      out.put('@enduml');
      return out;
    };

    /* ----- an interaction, as a sequence diagram ----- */
    const sequence = (interaction) => () => {
      const out = umlWriter();
      out.put('@startuml');
      for (const lifeline of kidsNamed(interaction, 'lifeline')) {
        const plays = ref(lifeline, 'represents');
        const type = isThing(plays) ? ref(plays, 'type') : null;
        const name = lifeline.getAttribute('name') || [nameOf(plays), nameOf(type)].filter(Boolean).join(' : ');
        out.put(`${isThing(type) && umlType(type) === 'Actor' ? 'actor' : 'participant'} ${umlQuoted(name, 'Lifeline')} as ${out.as(lifeline)}`, lifeline);
      }
      // A message is sent at one point of a lifeline and received at another. The fragments of
      // the interaction are those points, and the boxes around them, from the top down.
      const messages = kidsNamed(interaction, 'message');
      const ofPoint = new Map();
      for (const message of messages) {
        for (const end of ['sendEvent', 'receiveEvent']) {
          const point = ref(message, end);
          if (isThing(point)) ofPoint.set(point, message);
        }
      }
      const lifelineOf = (point) => {
        const on = isThing(point) ? ref(point, 'covered') : null;
        return isThing(on) && out.has(on) ? on : null;
      };
      const said = new Set();
      const say = (message, depth) => {
        if (said.has(message)) return;
        said.add(message);
        const from = lifelineOf(ref(message, 'sendEvent'));
        const to = lifelineOf(ref(message, 'receiveEvent'));
        if (!from && !to) return;
        const sort = message.getAttribute('messageSort') || 'synchCall';
        const arrow = sort === 'reply' ? '-->' : /^asynch/.test(sort) ? '->>' : '->';
        // One with no sender here has come from outside the diagram, and one with no receiver leaves it.
        const way = !from ? `[${arrow} ${out.as(to)}` : !to ? `${out.as(from)} ${arrow}]`
          : `${out.as(from)} ${arrow} ${out.as(to)}${from === to ? '' : sort === 'createMessage' ? ' **' : sort === 'deleteMessage' ? ' !!' : ''}`;
        const text = umlLine(message.getAttribute('name')) || umlLine(nameOf(ref(message, 'signature')));
        out.put(`${umlPad(depth)}${way}${text ? ' : ' + text : ''}`, message);
      };
      const walk = (owner, depth) => {
        for (const fragment of kidsNamed(owner, 'fragment')) {
          const type = umlType(fragment);
          const pad = umlPad(depth);
          if (type === 'CombinedFragment') {
            const operator = fragment.getAttribute('interactionOperator') || 'seq';
            const operands = kidsNamed(fragment, 'operand');
            operands.forEach((operand, i) => {
              const guard = ruleText(kidsNamed(operand, 'guard')[0]);
              out.put(`${pad}${i ? 'else' : UML_FRAGMENT_WORDS.has(operator) ? operator : 'group ' + operator}${guard ? ' ' + guard : ''}`, i ? operand : fragment);
              walk(operand, depth + 1);
            });
            if (operands.length) out.put(pad + 'end', fragment);
          } else if (type === 'InteractionUse') {
            const over = refs(fragment, 'covered').filter((x) => isThing(x) && out.has(x)).map((x) => out.as(x));
            if (over.length) out.put(`${pad}ref over ${over.join(', ')} : ${umlLine(nameOf(ref(fragment, 'refersTo')) || fragment.getAttribute('name')) || 'Interaction'}`, fragment);
          } else {
            const message = ofPoint.get(fragment) || ref(fragment, 'message');
            if (isThing(message) && messages.includes(message)) say(message, depth);
          }
        }
      };
      walk(interaction, 0);
      // A message that no fragment places comes after the others, in the order of the file.
      for (const message of messages) say(message, 0);
      out.put('@enduml');
      return out;
    };

    /* ----- an activity ----- */
    // PlantUML draws an activity only from source written as a program is, which a model's web
    // of nodes and flows cannot be turned into in general. Its state diagram draws any web, and
    // has the round boxes, the diamonds and the bars that an activity needs: so that is used.
    const activity = (act) => () => {
      const out = umlWriter();
      out.put('@startuml');
      out.put('hide empty description');
      const nodes = Array.from(act.getElementsByTagName('node')).filter((el) => umlType(el));
      const lanes = Array.from(act.getElementsByTagName('*')).filter((el) => umlType(el) === 'ActivityPartition');
      const laneOf = new Map();
      for (const lane of lanes) for (const node of refs(lane, 'node')) if (isThing(node) && !laneOf.has(node)) laneOf.set(node, lane);
      for (const node of nodes) {
        const lane = ref(node, 'inPartition');
        if (isThing(lane) && lanes.includes(lane)) laneOf.set(node, lane);
      }
      const put = (node, depth) => {
        const type = umlType(node);
        const mark = UML_ACTIVITY_NODES[type];
        const name = nameOf(node) || nameOf(ref(node, 'behavior')) || nameOf(ref(node, 'operation')) || nameOf(ref(node, 'signal'));
        out.put(mark ? `${umlPad(depth)}state ${out.as(node)} ${mark}` : `${umlPad(depth)}state ${umlQuoted(name, type.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())} as ${out.as(node)}${marks(node)}`, node);
      };
      for (const lane of lanes) {
        const mine = nodes.filter((node) => laneOf.get(node) === lane);
        if (!mine.length) continue;
        out.put(`state ${umlQuoted(nameOf(lane), 'Partition')} as ${out.as(lane)} {`, lane);
        for (const node of mine) put(node, 1);
        out.put('}', lane);
      }
      for (const node of nodes) if (!laneOf.has(node)) put(node, 0);
      // A flow may start or end at a pin of an action: the action is then its end here.
      const endOf = (x) => {
        for (let el = isThing(x) ? x : null; el && el !== act; el = el.parentNode) if (out.has(el) && !lanes.includes(el)) return el;
        return null;
      };
      for (const edge of act.getElementsByTagName('edge')) {
        const from = endOf(ref(edge, 'source'));
        const to = endOf(ref(edge, 'target'));
        if (!from || !to) continue;
        const guard = valueText(kidsNamed(edge, 'guard')[0]);
        const text = [guard && guard !== 'true' ? `[${guard}]` : '', umlLine(edge.getAttribute('name'))].filter(Boolean).join(' ');
        out.put(`${out.as(from)} ${umlType(edge) === 'ObjectFlow' ? '-[dashed]->' : '-->'} ${out.as(to)}${text ? ' : ' + text : ''}`, edge);
      }
      out.put('@enduml');
      return out;
    };

    /* ----- the pages ----- */
    const pages = [];
    // `el` is what the page is a diagram of, in the text; `part` and `last` are for a page with
    // some of the things of a package: which part it is, and the last thing on it.
    const page = (name, kind, el, write, part, last) => pages.push({
      name: kind === 'packages' ? name : `${umlLine(name) || 'Unnamed'} · ${UML_PAGE_WORDS[kind]}${part ? ' ' + part : ''}`,
      kind, id: xmiAttr(el, 'id'), last: last ? xmiAttr(last, 'id') : null, write, made: null
    });
    // The page of the packages is worth having when it shows more than one.
    const mapped = packages.length - (under(null).length === 1 ? 1 : 0) > 1;
    if (mapped) page('Packages', 'packages', tops[0], overview);
    for (const pkg of packages) {
      for (const group of ['class', 'case', 'part', 'object']) {
        const all = pkg[group];
        const parts = all.length > UML_PAGE_MOST * 1.5 ? Math.ceil(all.length / UML_PAGE_MOST) : 1;
        const each = Math.ceil(all.length / parts);
        if (parts === 1 && all.length) page(pkg.name, group, pkg.el, structure(pkg, group));
        for (let i = 0; parts > 1 && i < parts; i++) {
          const some = all.slice(i * each, (i + 1) * each);
          if (some.length) page(pkg.name, group, some[0], structure(pkg, group, some), `${i + 1}/${parts}`, some[some.length - 1]);
        }
      }
      for (const el of pkg.behaviours) {
        const kind = UML_BEHAVIOURS[umlType(el)];
        const has = kind === 'states' ? el.getElementsByTagName('subvertex').length : kind === 'sequence' ? kidsNamed(el, 'lifeline').length : el.getElementsByTagName('node').length;
        const owner = el.parentNode;
        if (has) page(nameOf(el) || (isThing(owner) ? nameOf(owner) : ''), kind, el, { states, sequence, activity }[kind](el));
      }
    }
    if (pages.length === (mapped ? 1 : 0)) {
      fail('This model has nothing in it that allograph draws: no classes, use cases, components or objects, and no state machines, interactions or activities.', 'Nothing to draw');
    }
    return pages;
  }

  // The PlantUML of a page: { text, ids }, the lines and what each came from. Written once.
  const umlPageSource = (page) => page.made || (page.made = page.write());

  // The model in the editor as it was last read, kept while the text stays the same: its pages
  // are asked for whenever the caret moves or the drawing is clicked.
  let umlKept = { src: null, pages: [], error: null, places: null, ranges: null };
  function umlPages(src) {
    if (umlKept.src !== src) {
      umlKept = { src, pages: [], error: null, places: null, ranges: null };
      try { umlKept.pages = readUml(src); } catch (err) { umlKept.error = err; }
    }
    if (umlKept.error) throw umlKept.error;
    return umlKept.pages;
  }

  // Where each thing of the model starts in the text, by its xmi:id.
  function umlPlaces(src) {
    if (umlKept.src !== src) { try { umlPages(src); } catch (_) { /* its ids are in the text all the same */ } }
    if (!umlKept.places) {
      umlKept.places = new Map();
      for (const m of src.matchAll(/\sxmi:id\s*=\s*"([^"]*)"/g)) {
        if (!umlKept.places.has(m[1])) umlKept.places.set(m[1], src.lastIndexOf('<', m.index));
      }
    }
    return umlKept.places;
  }

  // Where the element that opens at `at` closes. A tag is read with its quotes, so that a ">"
  // in a value doesn't end it.
  function xmlElementEnd(src, at) {
    const name = /^<([\w:.-]+)/.exec(src.slice(at, at + 200));
    if (!name) return src.length;
    const tag = new RegExp(`<(/)?${name[1].replace(/\./g, '\\.')}(?=[\\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>`, 'g');
    tag.lastIndex = at;
    let depth = 0;
    for (let m = tag.exec(src); m; m = tag.exec(src)) {
      if (m[1]) depth--;
      else if (!m[2].endsWith('/')) depth++;
      if (depth <= 0) return m.index + m[0].length;
    }
    return src.length;
  }

  // For each page, where the thing it is a diagram of starts and ends in the text. None, while
  // the text does not read as a model.
  function umlPageRanges(src) {
    let pages;
    try { pages = umlPages(src); } catch (_) { return []; }
    if (!umlKept.ranges) {
      const places = umlPlaces(src);
      umlKept.ranges = pages.map((page) => {
        const at = page.id == null ? null : places.get(page.id);
        const last = page.last == null ? null : places.get(page.last);
        return at == null ? [0, src.length] : [at, xmlElementEnd(src, last == null ? at : last)];
      });
    }
    return umlKept.ranges;
  }

  // The page for a place in the text: the diagram of the smallest thing around it. A package
  // has several diagrams: of those, the one shown stays, and otherwise the first is taken. The
  // diagram of the packages is of the whole model, and is the page only where no other is.
  function umlPageAt(src, pos) {
    const ranges = umlPageRanges(src);
    let best = -1;
    let least = Infinity;
    ranges.forEach(([from, to], i) => {
      if (pos < from || pos > to) return;
      const size = umlKept.pages[i].kind === 'packages' ? Number.MAX_VALUE : to - from;
      if (best === -1 || size < least || (size === least && i === state.drawioPage)) { best = i; least = size; }
    });
    return best;
  }

  async function renderUml(seq, src) {
    setLive('busy', plantumlReady ? 'Rendering…' : 'Loading PlantUML…');
    setBusy(true);
    let render;
    try {
      render = await loadPlantuml();
    } catch (err) {
      if (seq === renderSeq) showEngineMissing('PlantUML', PLANTUML_ENGINE, err);
      return;
    }
    if (seq !== renderSeq) return;
    plantumlReady = true;
    updateEngineLabel();
    let pages = null;
    let shown = 0;
    let drawn = null;
    let failure = null;
    let problem = null;
    const t0 = performance.now();
    try {
      pages = umlPages(src);
      shown = clamp(state.drawioPage, 0, pages.length - 1);
      const dark = state.uiTheme === 'dark';
      const markup = await drawPlantuml(render, umlPageSource(pages[shown]).text.join('\n'), dark, () => seq !== renderSeq);
      problem = plantumlProblem(markup);
      if (!problem) drawn = plantumlSvg(markup, dark);
    } catch (err) {
      if (err === CANCELLED) return;
      failure = err;
    }
    const elapsed = performance.now() - t0;
    if (seq !== renderSeq) return;
    setBusy(false);
    lastRenderMs = elapsed;
    drawio.compressed = false;
    drawio.layers = [];   // a model has no layers, and its diagrams no shapes to list
    drawio.shapes = [];
    if (pages) {
      drawio.pages = pages.map((page) => ({ name: page.name }));
      if (shown !== state.drawioPage) { state.drawioPage = shown; persist(); }
    } else if (failure && failure.notDiagram) {
      drawio.pages = [];   // nothing in this file is a page, so the tabs of what was open before go
    }
    applyCanvasLook();
    syncDrawioControls();
    if (failure || problem) {
      // PlantUML's complaint is about source that allograph wrote, which the editor doesn't show.
      const said = problem && problem.message.split('\n')[0].slice(0, 200);
      showProblem(problem ? {
        title: 'Can’t draw this diagram', line: null,
        detail: `${problem.message}\n(line ${problem.line} of the PlantUML that allograph wrote for “${pages[shown].name}”)`,
        summary: `PlantUML could not draw “${pages[shown].name}”: ${said} Convert to PlantUML, in the File menu, shows the source it stopped at.`
      } : failure.xml || failure.notDiagram ? describeDrawioError(failure) : {
        title: 'Can’t draw this diagram', line: null, detail: String(failure.message || failure), summary: String(failure.message || failure).split('\n')[0].slice(0, 220)
      });
      setChip(failure && failure.xml ? 'XML' : 'UML', 'uml');
      return;
    }
    outEl.replaceChildren(drawn);
    presentDiagram('UML', elapsed, null);
  }

  // Opens the diagram shown as PlantUML source, which can then be changed as any other.
  async function umlToPlantuml() {
    if (!docIsUml()) { toast('This works on a UML model', 'info'); return; }
    let page;
    let text;
    try {
      const pages = umlPages(code.value);
      page = pages[clamp(state.drawioPage, 0, pages.length - 1)];
      text = umlPageSource(page).text.join('\n');
    } catch (err) {
      toast(describeDrawioError(err).summary, 'error');
      return;
    }
    if (!(await confirmDiscard('Converting to PlantUML'))) return;
    loadDocument(text, baseName(state.fileName) + '.puml', null, false);
    toast(`Converted “${page.name}” to PlantUML`);
  }

  /* ============================================================
     BPMN — process diagrams in the OMG's XML, drawn with draw.io's BPMN shapes
     ============================================================ */
  // A BPMN file holds a model of processes and then the diagrams of it: where each shape is,
  // and the points of each line. Like ArchiMate, BPMN has no engine of its own to draw it, so
  // each diagram is written out as a draw.io page of draw.io's BPMN shapes, each where the file
  // puts it, and draw.io's viewer draws that.
  const BPMN_ACTIVITIES = new Set(['task', 'userTask', 'serviceTask', 'scriptTask', 'manualTask', 'businessRuleTask', 'sendTask', 'receiveTask',
    'subProcess', 'adHocSubProcess', 'transaction', 'callActivity']);
  const BPMN_TASK_MARKS = { userTask: 'user', serviceTask: 'service', scriptTask: 'script', manualTask: 'manual', businessRuleTask: 'businessRule', sendTask: 'send', receiveTask: 'receive' };
  // The ring of an event says where in a process it is, and the picture in it what it is about.
  const BPMN_EVENT_RINGS = { startEvent: 'standard', endEvent: 'end', intermediateCatchEvent: 'catching', intermediateThrowEvent: 'throwing', boundaryEvent: 'boundInt' };
  const BPMN_EVENT_SYMBOLS = {
    message: 'message', timer: 'timer', escalation: 'escalation', conditional: 'conditional', link: 'link', error: 'error', cancel: 'cancel',
    compensate: 'compensation', signal: 'signal', terminate: 'terminate'
  };
  const BPMN_LABEL_BELOW = 'verticalLabelPosition=bottom;verticalAlign=top;align=center;';

  // How a thing of the model is drawn: the style of its shape in draw.io's BPMN library.
  function bpmnShape(el, di, byId) {
    const type = el.localName;
    const yes = (node, name) => node.getAttribute(name) === 'true';
    if (type === 'participant' || type === 'lane') {
      // A participant whose process is not shown is a closed box with its name in the middle.
      if (type === 'participant' && !el.getAttribute('processRef')) return 'rounded=0;whiteSpace=wrap;html=1;';
      return `swimlane;html=1;whiteSpace=wrap;collapsible=0;startSize=30;fontStyle=0;horizontal=${di.getAttribute('isHorizontal') === 'false' ? 1 : 0};`;
    }
    if (BPMN_EVENT_RINGS[type]) {
      const about = Array.from(el.children).map((kid) => {
        const named = kid.localName === 'eventDefinitionRef' ? byId.get(kid.textContent.trim()) : kid;
        return named ? (/^(\w+)EventDefinition$/.exec(named.localName) || [])[1] : null;
      }).filter(Boolean);
      const symbol = about.length > 1 ? (yes(el, 'parallelMultiple') ? 'parallelMultiple' : 'multiple') : BPMN_EVENT_SYMBOLS[about[0]] || 'general';
      // A dashed ring is an event that leaves what it interrupts running.
      const ring = type === 'boundaryEvent' && el.getAttribute('cancelActivity') === 'false' ? 'boundNonint'
        : type === 'startEvent' && el.getAttribute('isInterrupting') === 'false' ? 'eventNonint' : BPMN_EVENT_RINGS[type];
      return `shape=mxgraph.bpmn.event;html=1;${BPMN_LABEL_BELOW}perimeter=ellipsePerimeter;outlineConnect=0;aspect=fixed;outline=${ring};symbol=${symbol};`;
    }
    if (type.endsWith('Gateway')) {
      // An exclusive gateway has its cross only where the diagram asks for it.
      const look = type === 'parallelGateway' ? 'gwType=parallel;'
        : type === 'inclusiveGateway' ? 'gwType=event;outline=end;symbol=general;'
        : type === 'complexGateway' ? 'gwType=complex;'
        : type === 'eventBasedGateway' ? `gwType=event;outline=${yes(el, 'instantiate') ? 'standard' : 'catching'};symbol=${el.getAttribute('eventGatewayType') === 'Parallel' ? 'parallelMultiple' : 'multiple'};`
        : di.getAttribute('isMarkerVisible') === 'true' ? 'gwType=exclusive;' : 'gwType=event;outline=none;symbol=none;';
      return `shape=mxgraph.bpmn.gateway2;html=1;${BPMN_LABEL_BELOW}perimeter=rhombusPerimeter;outlineConnect=0;${look}`;
    }
    if (BPMN_ACTIVITIES.has(type)) {
      const sub = type === 'subProcess' || type === 'adHocSubProcess' || type === 'transaction';
      // A sub-process is closed unless the diagram shows it open, and so is the process that a
      // call activity calls: a call to a single task has nothing to open or close.
      const open = (sub || type === 'callActivity') && yes(di, 'isExpanded');
      const closed = sub ? !open : type === 'callActivity' && di.getAttribute('isExpanded') === 'false';
      const loop = Array.from(el.children).find((kid) => kid.localName.endsWith('LoopCharacteristics'));
      // The marks along the bottom of a task: that it is closed, and how it repeats.
      const marks = [
        closed ? 'isLoopSub=1;' : '',
        loop && loop.localName === 'standardLoopCharacteristics' ? 'isLoopStandard=1;' : '',
        loop && loop.localName === 'multiInstanceLoopCharacteristics' ? (yes(loop, 'isSequential') ? 'isLoopMultiSeq=1;' : 'isLoopMultiParallel=1;') : '',
        yes(el, 'isForCompensation') ? 'isLoopComp=1;' : '',
        type === 'adHocSubProcess' ? 'isAdHoc=1;' : ''
      ].join('');
      const frame = type === 'transaction' ? 'transaction' : type === 'callActivity' ? 'call' : yes(el, 'triggeredByEvent') ? 'subprocess' : 'task';
      return `shape=mxgraph.bpmn.task;html=1;whiteSpace=wrap;rectStyle=rounded;size=10;bpmnShapeType=${frame};taskMarker=${BPMN_TASK_MARKS[type] || 'abstract'};${marks}`
        + (open ? 'verticalAlign=top;align=left;spacingLeft=8;spacingTop=2;' : '');
    }
    if (type === 'dataObjectReference' || type === 'dataObject' || type === 'dataInput' || type === 'dataOutput') {
      const data = type === 'dataObjectReference' ? byId.get(el.getAttribute('dataObjectRef')) : el;
      const way = type === 'dataInput' ? 'input' : type === 'dataOutput' ? 'output' : 'none';
      return `shape=mxgraph.bpmn.data;html=1;${BPMN_LABEL_BELOW}labelPosition=center;size=15;bpmnTransferType=${way};${data && yes(data, 'isCollection') ? 'isCollection=1;' : ''}`;
    }
    if (type === 'dataStoreReference' || type === 'dataStore') return `shape=datastore;html=1;${BPMN_LABEL_BELOW}labelPosition=center;`;
    if (type === 'textAnnotation') return 'shape=partialRectangle;html=1;whiteSpace=wrap;right=0;fillColor=none;align=left;spacingLeft=6;';
    if (type === 'group') return 'rounded=1;arcSize=6;html=1;dashed=1;dashPattern=8 3 1 3;fillColor=none;verticalAlign=top;';
    // A kind of thing that this doesn't know is a box with its name, so that nothing goes missing.
    return 'rounded=1;whiteSpace=wrap;html=1;';
  }

  // The words on a shape or a line.
  function bpmnLabel(el, byId) {
    const type = el.localName;
    if (type === 'textAnnotation') return firstText(el, 'text');
    if (type === 'group') return (byId.get(el.getAttribute('categoryValueRef')) || el).getAttribute('value') || '';
    const named = el.getAttribute('name');
    if (type === 'participant') return named || (byId.get(el.getAttribute('processRef')) || el).getAttribute('name') || '';
    if (type === 'dataObjectReference' || type === 'dataStoreReference') {
      const of = byId.get(el.getAttribute(type === 'dataObjectReference' ? 'dataObjectRef' : 'dataStoreRef'));
      const state = kidsNamed(el, 'dataState')[0];
      return (named || (of ? of.getAttribute('name') : '') || '') + (state && state.getAttribute('name') ? `\n[${state.getAttribute('name')}]` : '');
    }
    return named || '';
  }

  // How a line is drawn: the flow of a process, a message between two participants, or the
  // dotted line to a note or to a piece of data.
  function bpmnLine(el, from) {
    const type = el.localName;
    if (type === 'sequenceFlow') {
      // The way taken when no other is has a stroke across its start; a way taken on a
      // condition, where it leaves a task and not a gateway, starts with a diamond.
      const start = from && from.getAttribute('default') === el.getAttribute('id') ? 'startArrow=dash;startFill=0;'
        : from && BPMN_ACTIVITIES.has(from.localName) && kidsNamed(el, 'conditionExpression').length ? 'startArrow=diamondThin;startFill=0;startSize=12;' : '';
      return 'endArrow=block;endFill=1;' + start;
    }
    if (type === 'messageFlow') return 'dashed=1;dashPattern=8 4;endArrow=block;endFill=0;startArrow=oval;startFill=0;';
    if (type === 'dataInputAssociation' || type === 'dataOutputAssociation') return 'dashed=1;dashPattern=1 3;endArrow=open;';
    const way = el.getAttribute('associationDirection');
    return `dashed=1;dashPattern=1 3;endArrow=${way === 'One' || way === 'Both' ? 'open' : 'none'};startArrow=${way === 'Both' ? 'open' : 'none'};`;
  }

  // The file as a draw.io file: a page for each diagram, in the order of the file, and each
  // shape and line under the id of the thing of the model that it shows.
  function bpmnAsDrawio(src) {
    const root = xmlRoot(src);
    const fail = (message, title = 'Not a BPMN file') => { throw Object.assign(new Error(message), { notDiagram: true, title }); };
    if (root.localName !== 'definitions') fail(`A BPMN file starts with <definitions>. This file starts with <${root.nodeName}>.`);
    const all = Array.from(root.getElementsByTagName('*')).filter((el) => el.localName === 'BPMNDiagram');
    if (!all.length) {
      fail('This file has a model of processes and no diagram of it. A diagram says where each shape is, and the diagrams of a file are what allograph draws.', 'No diagrams to draw');
    }
    // A diagram with no shape and no line in it is not a page, unless the file has no other
    // kind: see `bpmnDiagramStarts`, which finds the same diagrams in the text.
    const drawn = all.filter((diagram) => Array.from(diagram.getElementsByTagName('*')).some((el) => el.localName === 'BPMNShape' || el.localName === 'BPMNEdge'));
    const diagrams = drawn.length ? drawn : all;
    const byId = new Map();
    for (const el of root.querySelectorAll('[id]')) byId.set(el.getAttribute('id'), el);
    const number = (el, name) => { const value = parseFloat(el.getAttribute(name)); return Number.isFinite(value) ? Math.round(value * 100) / 100 : null; };
    // The box that a shape or a label of a diagram is given, or null where it has none.
    const boxOf = (di) => {
      const bounds = di && Array.from(di.children).find((kid) => kid.localName === 'Bounds');
      const [x, y, w, h] = bounds ? ['x', 'y', 'width', 'height'].map((name) => number(bounds, name)) : [];
      return x == null || y == null || !(w > 0) || !(h > 0) ? null : { x, y, w, h };
    };
    // Where the diagram itself puts the words of a shape or of a line, if it says.
    const wordsBox = (di) => boxOf(Array.from(di.children).find((kid) => kid.localName === 'BPMNLabel'));
    // The colours that a diagram gives a shape, as bpmn.io writes them and as the OMG's own
    // extension does.
    const colour = (di, names) => {
      for (const attr of di.attributes) if (names.includes(attr.localName) && hexColour(attr.value)) return attr.value;
      return null;
    };
    const label = (text) => xmlAttr(esc(String(text || '')).replace(/\r?\n/g, '<br>'));
    const out = ['<mxfile host="allograph">'];
    diagrams.forEach((diagram, i) => {
      const plane = Array.from(diagram.children).find((el) => el.localName === 'BPMNPlane');
      const of = plane ? byId.get(plane.getAttribute('bpmnElement')) : null;
      const parts = plane ? Array.from(plane.getElementsByTagName('*')) : [];
      const used = new Set(['0', '1']);
      // A thing shown twice on a page keeps its id for the first of its shapes.
      const cellId = (id) => {
        let name = id;
        for (let n = 2; used.has(name); n++) name = `${id} (${n})`;
        used.add(name);
        return name;
      };
      const shapes = [];
      // Words that the diagram places away from their shape, or along their line, are a piece
      // of text of their own there: { id, text, x, y, w, h }.
      const words = [];
      for (const di of parts) {
        if (di.localName !== 'BPMNShape') continue;
        const el = byId.get(di.getAttribute('bpmnElement'));
        const box = boxOf(di);
        if (!el || !box) continue;
        const fill = colour(di, ['fill', 'background-color']);
        const stroke = colour(di, ['stroke', 'border-color']);
        const said = wordsBox(di);
        const apart = !!said && !(said.x >= box.x - 1 && said.y >= box.y - 1 && said.x + said.w <= box.x + box.w + 1 && said.y + said.h <= box.y + box.h + 1);
        shapes.push({ el, ...box, said: apart ? said : null, style: bpmnShape(el, di, byId) + (fill ? `fillColor=${fill};` : '') + (stroke ? `strokeColor=${stroke};` : '') });
      }
      // The larger shapes are drawn first, so that what holds others lies under them: a pool
      // under its lanes, a sub-process shown open under what is in it, a task under the event
      // on its edge.
      shapes.sort((a, b) => b.w * b.h - a.w * a.h);
      const placed = new Map();
      out.push(
        `  <diagram id="diagram-${i + 1}" name="${xmlAttr((diagram.getAttribute('name') || (of && of.getAttribute('name')) || `Diagram ${i + 1}`).replace(/\s+/g, ' ').trim())}">`,
        '    <mxGraphModel dx="800" dy="600" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">',
        '      <root>',
        '        <mxCell id="0" />',
        '        <mxCell id="1" parent="0" />'
      );
      for (const shape of shapes) {
        const id = cellId(shape.el.getAttribute('id'));
        const text = bpmnLabel(shape.el, byId);
        if (!placed.has(shape.el)) placed.set(shape.el, { ...shape, id });
        if (shape.said && text) words.push({ id, text, ...shape.said });
        out.push(
          `        <mxCell id="${xmlAttr(id)}" value="${shape.said ? '' : label(text)}" style="${shape.style}" vertex="1" parent="1">`,
          `          <mxGeometry x="${shape.x}" y="${shape.y}" width="${shape.w}" height="${shape.h}" as="geometry" />`,
          '        </mxCell>'
        );
      }
      for (const di of parts) {
        if (di.localName !== 'BPMNEdge') continue;
        const el = byId.get(di.getAttribute('bpmnElement'));
        const points = Array.from(di.children).filter((kid) => kid.localName === 'waypoint').map((kid) => [number(kid, 'x'), number(kid, 'y')]);
        if (!el || points.length < 2 || points.some(([x, y]) => x == null || y == null)) continue;
        // What a line joins: a flow says so itself, and a piece of data is joined to the task that the line is kept in.
        const type = el.localName;
        const ends = type === 'dataInputAssociation' ? [byId.get(firstText(el, 'sourceRef')), el.parentNode]
          : type === 'dataOutputAssociation' ? [el.parentNode, byId.get(firstText(el, 'targetRef'))]
            : [byId.get(el.getAttribute('sourceRef')), byId.get(el.getAttribute('targetRef'))];
        const [from, to] = ends.map((end) => (end ? placed.get(end) : null));
        // A line ends on its shape at the very point that the diagram gives: where that is on
        // the shape is said as a part of its width and of its height.
        const dock = (shape, [x, y], side) => `${side}X=${+clamp((x - shape.x) / shape.w, 0, 1).toFixed(4)};${side}Y=${+clamp((y - shape.y) / shape.h, 0, 1).toFixed(4)};${side}Dx=0;${side}Dy=0;${side}Perimeter=0;`;
        const fill = colour(di, ['stroke', 'border-color']);
        const style = `html=1;rounded=1;${bpmnLine(el, ends[0])}${from ? dock(from, points[0], 'exit') : ''}${to ? dock(to, points[points.length - 1], 'entry') : ''}${fill ? `strokeColor=${fill};` : ''}`;
        const id = cellId(el.getAttribute('id'));
        const said = wordsBox(di);
        if (said && el.getAttribute('name')) words.push({ id, text: el.getAttribute('name'), ...said, line: true });
        out.push(
          `        <mxCell id="${xmlAttr(id)}" value="${said ? '' : label(el.getAttribute('name'))}" style="${style}" edge="1" parent="1"${from ? ` source="${xmlAttr(from.id)}"` : ''}${to ? ` target="${xmlAttr(to.id)}"` : ''}>`,
          '          <mxGeometry relative="1" as="geometry">'
        );
        if (!from) out.push(`            <mxPoint x="${points[0][0]}" y="${points[0][1]}" as="sourcePoint" />`);
        if (!to) out.push(`            <mxPoint x="${points[points.length - 1][0]}" y="${points[points.length - 1][1]}" as="targetPoint" />`);
        if (points.length > 2) {
          out.push('            <Array as="points">');
          for (const [x, y] of points.slice(1, -1)) out.push(`              <mxPoint x="${x}" y="${y}" />`);
          out.push('            </Array>');
        }
        out.push('          </mxGeometry>', '        </mxCell>');
      }
      // The words that have a place of their own come last, over everything else. Their id is
      // that of their shape or line with " label" after it, which no id of a BPMN file ends in.
      for (const said of words) {
        out.push(
          `        <mxCell id="${xmlAttr(cellId(said.id + ' label'))}" value="${label(said.text)}" style="text;html=1;whiteSpace=wrap;strokeColor=none;fillColor=none;align=center;verticalAlign=top;fontSize=11;spacing=0;${said.line ? 'labelBackgroundColor=default;' : ''}" vertex="1" parent="1">`,
          `          <mxGeometry x="${said.x}" y="${said.y}" width="${said.w}" height="${said.h}" as="geometry" />`,
          '        </mxCell>'
        );
      }
      out.push('      </root>', '    </mxGraphModel>', '  </diagram>');
    });
    out.push('</mxfile>');
    return out.join('\n');
  }

  /* Mermaid to draw.io. draw.io reads Mermaid itself: the converter behind its Insert > Mermaid
     dialog lays the diagram out again and writes it as draw.io shapes. The layout and the looks
     are draw.io's own: close to Mermaid's, not the same. */

  // What the converter is told about looks and layout. A theme, font or layout that the diagram's
  // own source sets wins over this, as it does in Mermaid. The converter has a Mermaid of its
  // own inside, older than the editor's: it lays out with dagre or with ELK, which the editor's
  // Mermaid no longer has, so `layout` is one of those two, chosen with the command.
  function drawioMermaidConfig(layout) {
    // A draw.io page is light, and the viewer darkens it by itself: so the light theme of the two.
    // `classic` is the editor's Mermaid's name for the design that the converter's calls `default`.
    const theme = state.themes.light === 'classic' ? 'default' : state.themes.light;
    return {
      theme,
      // The Redux themes would otherwise name a font that the browser fetches from Google Fonts.
      themeVariables: { fontFamily: 'Helvetica' },
      // Left unsaid, the converter would pick ELK for some kinds of diagram by itself.
      layout: layout === 'elk' ? 'elk' : 'dagre'
    };
  }

  // The draw.io file for a Mermaid diagram, as text. Throws what the converter reports.
  function mermaidAsDrawio(converter, mxUtils, src, layout) {
    const version = converter.DEFAULTS_VERSION == null ? null : { version: converter.DEFAULTS_VERSION };
    const config = drawioMermaidConfig(layout);
    // The three settings draw.io adds itself before it converts (EditorUi.getMermaidConfig).
    const model = converter.parseText(src, { ...config, securityLevel: 'strict', startOnLoad: false, maxTextSize: 900000 }, version);
    if (model == null) throw new Error('draw.io can’t convert this kind of diagram.');
    if (!/\s(?:vertex|edge)="1"/.test(model)) throw new Error('Nothing to draw: the diagram is empty, or draw.io did not recognise its statements.');
    // As draw.io does: the shapes go into one group that keeps the Mermaid source and these
    // settings, so draw.io can open the group as Mermaid again and regenerate the shapes.
    const root = mxUtils.parseXml(converter.wrapGroup(model, src, config, { normalize: true, ...version })).documentElement;
    const doc = root.ownerDocument;
    const file = doc.createElement('mxfile');
    file.setAttribute('host', 'allograph');
    const page = doc.createElement('diagram');
    page.setAttribute('id', 'page-1');
    page.setAttribute('name', 'Page-1');
    // Mermaid's accTitle and accDescr are the page's alternative text in draw.io.
    const alt = ['accTitle', 'accDescr'].map((name) => (root.getAttribute(name) || '').trim()).filter(Boolean).join('\n');
    root.removeAttribute('accTitle');
    root.removeAttribute('accDescr');
    if (alt) page.setAttribute('alt', alt);
    page.appendChild(root);
    file.appendChild(page);
    return mxUtils.getPrettyXml(file).trimEnd() + '\n';
  }

  // Opens the Mermaid diagram in the editor as a draw.io file: a new document, not saved yet.
  // `layout` is what lays the shapes out: 'dagre', or 'elk'.
  async function convertToDrawio(layout) {
    if (!docIsMermaid()) { toast(docIsDrawio() ? 'This is already a draw.io file' : 'Only a Mermaid diagram converts to draw.io', 'info'); return; }
    const src = code.value;
    if (!src.trim()) { toast('There is no diagram to convert', 'info'); return; }
    if (!(await confirmDiscard('Converting it to draw.io'))) return;
    let text = null;
    setBusy(true);
    try {
      const converter = await loadDrawioMermaid();
      text = mermaidAsDrawio(converter, window.mxUtils, src, layout);
    } catch (err) {
      const reason = String((err && err.message) || err || 'Unknown error').split('\n')[0].slice(0, 220);
      toast(drawioMermaidLoad ? `Couldn’t convert to draw.io: ${reason}` : `draw.io’s converter could not be loaded (${reason})`, 'error');
    }
    setBusy(false);
    if (text === null || code.value !== src) return;   // the text changed while the converter loaded
    const name = baseName(state.fileName) + '.drawio';
    loadDocument(text, name, null, false);
    code.focus({ preventScroll: true });
    toast(`Converted to ${name}`);
  }

  /* draw.io to Mermaid. Neither project converts in this direction, so this is the editor's own
     work. A page becomes a Mermaid flowchart: shapes are nodes, containers are subgraphs and
     connectors are links. Mermaid lays the diagram out again, so positions, sizes and pictures
     are not carried over. Shapes that draw.io made from Mermaid are the exception: the file
     keeps their Mermaid source, and that source is the result. */

  // A draw.io style ("ellipse;whiteSpace=wrap;html=1;") as a map. A name that stands alone, such
  // as "ellipse", is a key whose value is true.
  function drawioStyle(text) {
    const style = Object.create(null);
    for (const part of String(text || '').split(';')) {
      const at = part.indexOf('=');
      if (at > 0) style[part.slice(0, at).trim()] = part.slice(at + 1).trim();
      else if (part.trim()) style[part.trim()] = true;
    }
    return style;
  }

  // A label as lines of plain text. draw.io keeps a label as HTML when its shape says html=1.
  function labelLines(value, html) {
    const text = String(value == null ? '' : value);
    const parts = html ? text.split(/<br\s*\/?>|<\/(?:div|p|li|h[1-6]|tr|pre)\s*>/i) : text.split('\n');
    return parts.map((part) => (html ? plainLabel(part) : part.replace(/\s+/g, ' ').trim())).filter(Boolean);
  }

  // Lines of text for a quoted Mermaid label. Mermaid writes special characters as #name; codes.
  const mermaidText = (lines) => lines.map((line) => line
    .replace(/#(?=\w+;)/g, '#35;')
    .replace(/"/g, '#quot;').replace(/</g, '#lt;').replace(/>/g, '#gt;')).join('<br/>');

  // A name for a node, from its label where that gives one ("API gateway" is APIGateway), or
  // else n1, n2 and so on. `taken` holds the names in use, in lower case. Mermaid's own words,
  // such as end and class, are in lower case: a name made here starts with a capital, or is n1.
  function mermaidId(lines, taken) {
    const words = (lines[0] || '').normalize('NFKD').match(/[A-Za-z0-9]+/g) || [];
    const base = words.slice(0, 4).map((w) => w[0].toUpperCase() + w.slice(1)).join('').slice(0, 28);
    const named = /^[A-Za-z]/.test(base);
    let id = named ? base : 'n1';
    for (let n = 2; taken.has(id.toLowerCase()); n++) id = (named ? base : 'n') + n;
    taken.add(id.toLowerCase());
    return id;
  }

  // The brackets that give a Mermaid node the outline nearest to a draw.io shape.
  function mermaidShape(style, box) {
    const shape = String(style.shape || '');
    const kind = shape.split('.').pop();
    const is = (...names) => names.some((name) => style[name] === true || shape === name);
    if (is('rhombus') || kind === 'decision') return ['{', '}'];
    if (is('doubleEllipse')) return ['(((', ')))'];
    if (is('ellipse') || /^(?:on-page_reference|start_2)$/.test(kind)) {
      return Math.abs(box.w - box.h) <= Math.max(box.w, box.h) * 0.15 ? ['((', '))'] : ['([', '])'];
    }
    if (is('cylinder', 'cylinder2', 'cylinder3', 'datastore') || /^(?:database|direct_data|stored_data)$/.test(kind)) return ['[(', ')]'];
    if (is('hexagon') || kind === 'preparation') return ['{{', '}}'];
    if (is('parallelogram') || /^(?:data|io)$/.test(kind)) return ['[/', '/]'];
    if (is('trapezoid') || kind === 'manual_operation') return ['[/', '\\]'];
    if (is('process') || kind === 'predefined_process') return ['[[', ']]'];
    if (/^(?:terminator|start_1)$/.test(kind)) return ['([', '])'];
    if (style.rounded === '1') return Number(style.arcSize) >= 40 ? ['([', '])'] : ['(', ')'];
    return ['[', ']'];
  }

  // The end of a connector as Mermaid draws one: '>' an arrow, 'o' a circle, 'x' a cross, '' none.
  function mermaidLinkEnd(arrow, fallback) {
    const name = arrow === undefined ? fallback : String(arrow);
    if (!name || name === 'none' || /^(?:ER|dash$|baseDash$|halfCircle$)/.test(name)) return '';
    if (/^(?:oval|circle|circlePlus)$/.test(name)) return 'o';
    return name === 'cross' ? 'x' : '>';
  }

  // A draw.io colour as Mermaid takes one, or null: "#DAE8FC", or the light one of light-dark().
  function drawioColour(value) {
    const pair = /^light-dark\(\s*([^,]+),/i.exec(String(value || ''));
    const text = String(pair ? pair[1] : value || '').trim();
    return /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(text) ? text.toLowerCase() : null;
  }

  // The colours a shape sets itself, as the styles of a Mermaid class; '' when it sets none.
  function mermaidPaint(style, group) {
    // A swimlane's fill and font colour are those of its title bar, not of its body.
    const lane = style.swimlane === true;
    const fillKey = lane ? 'swimlaneFillColor' : 'fillColor';
    const bare = style.text === true || (style[fillKey] === 'none' && style.strokeColor === 'none');
    const fill = drawioColour(style[fillKey]);
    const stroke = drawioColour(style.strokeColor);
    // Mermaid's text follows the theme, so a fill gets a text colour that can be read on it: the
    // shape's own, or else black or white. Without a fill, the theme's text colour is the one
    // that can be read.
    const dark = (hex) => {
      const [r, g, b] = (hex.length === 4 ? hex.replace(/[\da-f]/g, '$&$&') : hex).match(/[\da-f]{2}/g).map((part) => parseInt(part, 16));
      return 0.299 * r + 0.587 * g + 0.114 * b < 140;
    };
    const font = fill ? (lane ? null : drawioColour(style.fontColor)) || (dark(fill) ? '#ffffff' : '#000000') : null;
    const paint = [];
    if (bare && !group) paint.push('fill:none', 'stroke:none');
    else {
      if (fill) paint.push(`fill:${fill}`);
      if (stroke) paint.push(`stroke:${stroke}`);
    }
    if (font) paint.push(`color:${font}`);
    return paint.join(',');
  }

  // The Mermaid source that draw.io keeps with the shapes it made from it, or null.
  function keptMermaid(model, cell) {
    const value = model.getValue(cell);
    const data = value && value.nodeType === 1 ? value.getAttribute('mermaidData') : null;
    if (!data) return null;
    try {
      const kept = JSON.parse(data);
      const source = typeof kept === 'string' ? kept : kept && kept.data;
      return typeof source === 'string' && source.trim() ? source : null;
    } catch (err) {
      return null;
    }
  }

  // The page that `graph` holds, as Mermaid: { text, kept, left }. `kept`: the text is the Mermaid
  // source stored in the file. `left`: the connectors that could not be written. Throws for a
  // page with nothing to convert.
  function drawioAsMermaid(graph) {
    const model = graph.getModel();
    const childrenOf = (cell) => Array.from({ length: model.getChildCount(cell) }, (all, i) => model.getChildAt(cell, i))
      .filter((child) => model.isVisible(child));
    const top = childrenOf(model.getRoot()).flatMap(childrenOf);
    if (top.length === 1) {
      const kept = keptMermaid(model, top[0]);
      if (kept) return { text: kept.replace(/\r\n?/g, '\n').trimEnd() + '\n', kept: true, left: 0 };
    }
    // The label as the viewer shows it: with its placeholders filled in, and none where it is hidden.
    const labelOf = (cell, style) => labelLines(graph.getLabel(cell), style.html === '1');

    // Every shape, in the tree the file has them in.
    const items = new Map();
    const roots = [];
    const connectors = [];
    const read = (parent, up, left, topEdge) => {
      for (const cell of childrenOf(parent)) {
        if (model.isEdge(cell)) { connectors.push(cell); continue; }
        const geo = model.isVertex(cell) ? model.getGeometry(cell) : null;
        if (!geo || geo.relative) continue;   // a label or a port, which goes with its parent
        const style = drawioStyle(model.getStyle(cell));
        const box = { x: left + geo.x, y: topEdge + geo.y, w: geo.width, h: geo.height };
        const item = { cell, style, box, up, kids: [], lines: labelOf(cell, style), pack: null };
        items.set(cell, item);
        (up ? up.kids : roots).push(item);
        read(cell, item, box.x, box.y);
      }
    };
    for (const layer of childrenOf(model.getRoot())) read(layer, null, 0, 0);

    // A list or a class (a stack of rows) and a table (rows of cells) is one thing with lines of
    // text, not a group of shapes: it becomes one node. Not so when the rows or the cells hold
    // shapes, as the lanes of a pool do. `pack`: the node that a row is part of.
    const byRow = (a, b) => a.box.y - b.box.y || a.box.x - b.box.x;
    const textOf = (item) => [...item.lines, ...item.kids.slice().sort(byRow).flatMap(textOf)];
    const depth = (item) => item.kids.reduce((most, kid) => Math.max(most, 1 + depth(kid)), 0);
    const pack = (item) => {
      const table = item.style.shape === 'table' || item.style.childLayout === 'tableLayout';
      const levels = table ? 2 : item.style.childLayout === 'stackLayout' ? 1 : 0;
      if (!item.kids.length || depth(item) > levels) { item.kids.forEach(pack); return; }
      const mark = (kid) => { kid.pack = item; kid.kids.forEach(mark); };
      item.kids.forEach(mark);
      // A row with cells, as a table has, is one line.
      const rows = item.kids.slice().sort(byRow).flatMap((kid) => (kid.kids.length ? [textOf(kid).join(' ')] : kid.lines)).filter(Boolean);
      item.lines = [...item.lines, ...rows.slice(0, 24), ...(rows.length > 24 ? ['…'] : [])];
      item.kids = [];
    };
    roots.forEach(pack);

    // The shape that a connector's end stands for in Mermaid: the nearest one that is written.
    const standIn = (cell) => {
      if (!cell || !model.isVertex(cell)) return null;
      for (let at = cell; at; at = model.getParent(at)) {
        const item = items.get(at);
        if (item) return item.pack || item;
      }
      return null;
    };
    const within = (item, group) => { for (let at = item.up; at; at = at.up) if (at === group) return true; return false; };
    const links = [];
    let left = 0;
    for (const cell of connectors) {
      let from = standIn(model.getTerminal(cell, true));
      let to = standIn(model.getTerminal(cell, false));
      // Mermaid cannot join a group to itself or to what is inside it.
      if (!from || !to || within(from, to) || within(to, from) || (from === to && from.kids.length)) { left++; continue; }
      const style = drawioStyle(model.getStyle(cell));
      let start = mermaidLinkEnd(style.startArrow, 'none');
      let end = mermaidLinkEnd(style.endArrow, 'classic');
      if (start && !end) { [from, to] = [to, from]; [start, end] = ['', start]; }   // written the way it points
      const geo = model.getGeometry(cell);
      const texts = [{ at: (geo && geo.x) || 0, lines: labelOf(cell, style) }];
      for (const kid of childrenOf(cell)) {
        if (!model.isVertex(kid)) continue;
        const place = model.getGeometry(kid);
        texts.push({ at: (place && place.x) || 0, lines: labelOf(kid, drawioStyle(model.getStyle(kid))) });
      }
      const label = texts.sort((a, b) => a.at - b.at).map((text) => mermaidText(text.lines)).filter(Boolean).join(' ');
      const open = start === '>' ? '<' : start;
      const line = style.dashed === '1' ? `${open}-.-${end}`
        : Number(style.strokeWidth) >= 3 || style.shape === 'flexArrow' ? `${open}==${end || '='}`
        : `${open}--${end || '-'}`;
      from.linked = to.linked = true;
      links.push({ from, to, line, label });
    }

    // What is written: a shape with a label or a connector, and a group that holds one.
    const stencil = (style) => {
      const name = String(style.resIcon || style.prIcon || style.shape || '');
      return /^mxgraph\./.test(name) ? name.split('.').pop().replace(/[_-]+/g, ' ').trim() : '';
    };
    const keep = (item) => {
      item.kids = item.kids.filter(keep);
      if (!item.kids.length && !item.lines.length && item.linked) item.lines = [stencil(item.style)].filter(Boolean);
      return item.kids.length > 0 || item.lines.length > 0 || !!item.linked;
    };
    const shown = roots.filter(keep);
    if (!shown.length) throw new Error('This page has no shapes with a label or a connector.');

    // The way the diagram runs: the way most of its connectors lead.
    const run = { right: 0, left: 0, down: 0, up: 0 };
    for (const link of links) {
      const dx = link.to.box.x + link.to.box.w / 2 - link.from.box.x - link.from.box.w / 2;
      const dy = link.to.box.y + link.to.box.h / 2 - link.from.box.y - link.from.box.h / 2;
      if (dx || dy) run[Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')]++;
    }
    const across = run.right + run.left > run.down + run.up;
    const direction = across ? (run.left > run.right ? 'RL' : 'LR') : (run.up > run.down ? 'BT' : 'TB');
    const byPlace = across ? (a, b) => a.box.x - b.box.x || a.box.y - b.box.y : byRow;

    const taken = new Set();
    const paints = new Map();   // the styles of a class -> the nodes that have them
    const out = [`flowchart ${direction}`];
    let count = 0;
    const write = (list, pad) => {
      for (const item of list.slice().sort(byPlace)) {
        const group = item.kids.length > 0;
        if (group && !item.lines.length && !item.linked) { write(item.kids, pad); continue; }   // a group with no title
        item.id = mermaidId(item.lines, taken);
        item.order = count++;
        const text = mermaidText(item.lines);
        const paint = mermaidPaint(item.style, group);
        if (paint) paints.set(paint, [...(paints.get(paint) || []), item.id]);
        if (group) {
          out.push(`${pad}subgraph ${item.id}["${text || ' '}"]`);
          write(item.kids, pad + '  ');
          out.push(`${pad}end`);
          continue;
        }
        const [open, close] = mermaidShape(item.style, item.box);
        out.push(pad + (open === '[' && text === item.id ? item.id : `${item.id}${open}"${text || ' '}"${close}`));
      }
    };
    write(shown, '  ');
    links.sort((a, b) => a.from.order - b.from.order || a.to.order - b.to.order);
    for (const link of links) out.push(`  ${link.from.id} ${link.line}${link.label ? `|"${link.label}"|` : ''} ${link.to.id}`);
    let classes = 0;
    for (const [paint, ids] of paints) {
      let name = `c${++classes}`;
      while (taken.has(name)) name = `c${++classes}`;
      out.push(`  classDef ${name} ${paint}`, `  class ${ids.join(',')} ${name}`);
    }
    return { text: out.join('\n') + '\n', kept: false, left };
  }

  // Opens the page shown of the draw.io file as a Mermaid diagram: a new document, not saved yet.
  async function convertToMermaid() {
    if (!docIsDrawio()) { toast(docIsMermaid() ? 'This is already a Mermaid diagram' : 'Only a draw.io file converts to Mermaid', 'info'); return; }
    const src = code.value;
    if (!(await confirmDiscard('Converting it to Mermaid'))) return;
    let made = null;
    let page = null;
    setBusy(true);
    try {
      await loadDrawio();
      const graph = drawioGraph(parseDrawio(src), state.drawioPage);
      shownLayers(graph.getModel(), drawio.layerChoices);   // the page as it is shown
      const pages = Array.from(drawioViewer.diagrams || []);
      const at = Math.max(0, drawioViewer.getShownPage());
      page = pages.length > 1 && pages[at] ? pages[at].getAttribute('name') || `Page-${at + 1}` : null;
      made = drawioAsMermaid(graph);
    } catch (err) {
      const problem = describeDrawioError(err);
      toast(`Couldn’t convert to Mermaid: ${err && err.xml && problem.line ? `the XML has an error on line ${problem.line}` : problem.summary}`, 'error');
    }
    setBusy(false);
    if (!made || code.value !== src) return;   // the text changed while the viewer loaded
    const name = (state.fileName.replace(/(?:\.drawio)?\.[^./\\]+$/i, '') || 'diagram') + '.mmd';
    loadDocument(made.text, name, null, false);
    code.focus({ preventScroll: true });
    const what = page ? `Converted page “${page}” to ${name}` : `Converted to ${name}`;
    toast(made.kept ? `${what}: the Mermaid source kept in the file`
      : made.left ? `${what}. ${made.left === 1 ? 'One connector was' : `${made.left} connectors were`} left out (a loose end, or a group joined to its own shapes)`
      : what);
  }

  /* ============================================================
     ENGINES — Mermaid, draw.io's viewer, PlantUML and Graphviz: each loaded when it is first needed
     ============================================================ */
  // In a page made by build-allograph.bat, the engine itself: gzipped, in Base64, in an inert script.
  const embeddedEngine = (src) => document.querySelector(`script[data-engine="${src}"]`);

  async function unpackEngine(block) {
    const bytes = Uint8Array.from(atob(block.textContent.trim()), (c) => c.charCodeAt(0));
    const unzipped = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(unzipped).text();
  }

  // Runs an engine's script: the copy inside the page, or else the file beside the sources.
  // `before` runs just ahead of it, after any waiting.
  async function runEngineScript(src, before) {
    const block = embeddedEngine(src);
    const source = block ? await unpackEngine(block) : null;
    const s = document.createElement('script');
    if (before) before();
    if (source !== null) {
      s.textContent = source;
      document.head.appendChild(s);   // runs at once
    } else {
      await new Promise((resolve, reject) => {
        s.onload = resolve;
        s.onerror = () => reject(new Error(`Could not load ${src}`));
        s.src = src;
        document.head.appendChild(s);
      });
    }
    s.remove();
  }

  let mermaidLoad = null;
  // Resolves with Mermaid's API object.
  function loadMermaid() {
    if (!mermaidLoad) {
      // Cleared first, so a script that defines nothing is noticed below.
      const p = runEngineScript(MERMAID_FILE, () => { window.mermaid = undefined; }).then(() => {
        const api = window.mermaid;
        if (!api || typeof api.render !== 'function') throw new Error('The script did not define mermaid');
        return api;
      });
      mermaidLoad = p;
      p.catch(() => { if (mermaidLoad === p) mermaidLoad = null; });   // the next start may retry
    }
    return mermaidLoad;
  }

  async function startDrawio() {
    const [viewerSrc, stencilsSrc] = DRAWIO_FILES;
    // The viewer calls this once it has loaded, instead of looking for diagrams in the page.
    await runEngineScript(viewerSrc, () => { window.onDrawioViewerLoad = () => {}; });
    const { GraphViewer, Editor, EditorUi, mxStencilRegistry } = window;
    if (typeof GraphViewer !== 'function' || !Editor || !mxStencilRegistry) throw new Error('The script did not define GraphViewer');
    // Everything the viewer needs is in this page. Left alone, it would ask draw.io's servers for
    // stencils, for its translations and for a maths script, which is code. These stop it:
    mxStencilRegistry.loadStencil = (file, done) => { if (done) done(null); return null; };   // what the stencil bundle falls back to
    GraphViewer.languageResources = true;   // English is built in
    Editor.loadMath = (done) => { if (done) done(); };
    Editor.MathJaxRender = () => Editor.onMathJaxDone();   // formulas stay as they are written
    // The app chooses light or dark itself. The viewer's own listener would outlive every viewer.
    GraphViewer.prototype.installDarkModeListener = function () { this.darkModeChanged(); };
    await runEngineScript(stencilsSrc);
    drawio.version = (EditorUi && EditorUi.VERSION) || '';
    return window;
  }

  let drawioLoad = null;
  // Resolves with `window`, where the viewer keeps its API (GraphViewer, Editor, mxUtils…).
  function loadDrawio() {
    if (!drawioLoad) {
      const p = startDrawio();
      drawioLoad = p;
      p.catch(() => { if (drawioLoad === p) drawioLoad = null; });   // the next render may retry
    }
    return drawioLoad;
  }

  let drawioMermaidLoad = null;
  // Resolves with draw.io's Mermaid converter (mxMermaidToDrawio). It builds on the viewer.
  function loadDrawioMermaid() {
    if (!drawioMermaidLoad) {
      const p = loadDrawio().then(async () => {
        const [elkSrc, converterSrc] = DRAWIO_MERMAID_FILES;
        // Each is cleared first, so a script that defines nothing is noticed below.
        await runEngineScript(elkSrc, () => { window.ELK = undefined; });
        if (typeof window.ELK !== 'function') throw new Error('The script did not define ELK');
        await runEngineScript(converterSrc, () => { window.mxMermaidToDrawio = undefined; });
        const converter = window.mxMermaidToDrawio;
        if (!converter || typeof converter.parseText !== 'function') throw new Error('The script did not define mxMermaidToDrawio');
        return converter;
      });
      drawioMermaidLoad = p;
      p.catch(() => { if (drawioMermaidLoad === p) drawioMermaidLoad = null; });   // the next try may load it
    }
    return drawioMermaidLoad;
  }

  // Runs an engine that is a module, and resolves with what it exports: the copy inside the
  // page, or else the file beside the sources, which a browser only imports over http.
  // The text of a script that the page holds, or else of the file beside it.
  async function engineText(src) {
    const block = embeddedEngine(src);
    if (block) return unpackEngine(block);
    const answer = await fetch(new URL(src, document.baseURI).href);
    if (!answer.ok) throw new Error(`Could not load ${src}`);
    return answer.text();
  }

  async function importEngine(src) {
    const block = embeddedEngine(src);
    if (!block) return import(new URL(src, document.baseURI).href);
    const url = URL.createObjectURL(new Blob([await unpackEngine(block)], { type: 'text/javascript' }));
    try { return await import(url); } finally { URL.revokeObjectURL(url); }
  }

  let graphvizLoad = null;
  // Resolves with Graphviz, ready to draw: Viz.js's own object. The script leaves `Viz` in the
  // window, where PlantUML's engine looks for it as well.
  function loadGraphviz() {
    if (!graphvizLoad) {
      // Cleared first, so a script that defines nothing is noticed below.
      const p = runEngineScript(GRAPHVIZ_FILE, () => { window.Viz = undefined; }).then(() => {
        if (!window.Viz || typeof window.Viz.instance !== 'function') throw new Error('The script did not define Viz');
        return window.Viz.instance();
      });
      graphvizLoad = p;
      p.catch(() => { if (graphvizLoad === p) graphvizLoad = null; });   // the next render may retry
    }
    return graphvizLoad;
  }

  let d2Load = null;
  // Resolves with D2, ready to draw: an instance of the module's D2, which starts its worker
  // and the WebAssembly in it. D2's own version is asked for once it is up.
  function loadD2() {
    if (!d2Load) {
      const p = Promise.all([importEngine(D2_ENGINE), engineText(D2_WORKER)]).then(async ([engine, worker]) => {
        if (typeof engine.D2 !== 'function') throw new Error('The module did not export D2');
        const bytes = new TextEncoder().encode(worker);
        let packed = '';
        for (let i = 0; i < bytes.length; i += 0x8000) packed += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        const d2 = new engine.D2({ workerURL: 'data:text/javascript;base64,' + btoa(packed) });
        d2Version = String(await d2.version()).replace(/^v/, '');
        return d2;
      });
      d2Load = p;
      p.catch(() => { if (d2Load === p) d2Load = null; });   // the next render may retry
    }
    return d2Load;
  }

  let plantumlLoad = null;
  // Resolves with PlantUML's renderToString. Left alone, the engine would fetch its themes, its
  // icons and its standard library from beside the page, by adding scripts to it. This hands it
  // what the page holds and refuses the rest, so it never asks the network for anything.
  // Graphviz comes first: with it in the window the engine lays class, component and state
  // diagrams out as PlantUML does elsewhere, and without it with its own Smetana.
  function loadPlantuml() {
    if (!plantumlLoad) {
      window.PLANTUML_STDLIB_LOADER = (name, ok, fail) => {
        const src = Object.prototype.hasOwnProperty.call(PLANTUML_EXTRAS, name) ? PLANTUML_EXTRAS[name] : null;
        if (src) runEngineScript(src).then(ok, (err) => fail(String((err && err.message) || err)));
        else fail(name === 'emoji.js' ? 'PlantUML’s emoji are not in allograph.' : 'This part of PlantUML’s standard library is not in allograph.');
        return true;
      };
      const p = loadGraphviz().catch(() => null).then(() => importEngine(PLANTUML_ENGINE)).then((engine) => {
        if (typeof engine.renderToString !== 'function') throw new Error('The module did not export renderToString');
        return engine.renderToString;
      });
      plantumlLoad = p;
      p.catch(() => { if (plantumlLoad === p) plantumlLoad = null; });   // the next render may retry
    }
    return plantumlLoad;
  }

  // `name`: what could not be loaded; `src`: its script.
  function showEngineMissing(name, src, err) {
    outEl.innerHTML = '';
    hasDiagram = false;
    diagram.w = diagram.h = 0;
    errorLine = null;
    markErrorRow();
    setBusy(false);
    canvasEl.classList.remove('is-stale');
    emptyMsg.hidden = true;
    problemEl.hidden = true;
    errorMsg.hidden = false;
    $('canvas-error-btn').hidden = true;
    $('canvas-error-title').textContent = `${name} could not be loaded`;
    const reason = (err && err.message) || err;
    $('canvas-error-text').textContent = embeddedEngine(src)
      ? `The copy inside this page could not be started: ${reason}`
      : `Run app/build-allograph.bat to download it, then reload this page. (${reason})`;
    setChip('Offline');
    setLive('error', 'Engine missing');
    $('st-engine').textContent = '';
    $('st-dims').textContent = '';
    $('st-time').textContent = '';
    updateExportMeta();
  }

  let mermaidFailure = null;   // the error, when Mermaid could not be loaded
  // Mermaid loads even while another kind of document is open: the templates and the theme
  // swatches use it.
  function startMermaid() {
    mermaidFailure = null;
    if (docIsMermaid()) setLive('busy', 'Loading Mermaid…');
    // Inside the queue, so that nothing asks Mermaid to draw before it is there.
    enqueue(async () => {
      mermaid = await loadMermaid();
      hasMermaid = true;
      configKey = '';
    }).then(() => {
      mermaidLabel = 'Mermaid ' + MERMAID_VERSION;
      updateEngineLabel();
      thumbKey = '';
      if (docIsMermaid()) renderDiagram();
      setTimeout(sampleSwatches, 1500);
    }, (err) => {
      mermaid = null;
      hasMermaid = false;
      mermaidLabel = '';
      mermaidFailure = err;
      if (docIsMermaid()) showEngineMissing('Mermaid', MERMAID_FILE, err);
    });
  }

  function showLine(line) {
    if (!line) return;
    if (state.layout === 'preview') setLayout('split');
    jumpToLine(line);
  }
  $('problem-line').addEventListener('click', () => showLine(errorLine));
  $('canvas-error-btn').addEventListener('click', () => showLine(errorLine));
  liveEl.addEventListener('click', () => { if (liveEl.dataset.state === 'error') showLine(errorLine); });
  $('problem-copy').addEventListener('click', () => copyText($('problem-body').textContent, problemEl.classList.contains('is-warn') ? 'Warnings copied' : 'Error copied'));

  function onInput() {
    renderEditor();
    if (!findBar.hidden) runFind(0, true);
    updateDocMeta();
    persist();
    scheduleRender();
  }
  code.addEventListener('input', onInput);

  /* ============================================================
     CANVAS VIEW — pan, zoom, fit
     ============================================================ */
  const ZOOM_MIN = 0.1;
  const ZOOM_MAX = 8;
  const zoomLabel = $('zoom-label');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // auto: the view follows the diagram (re-fits on edits and resizes) until the user moves it.
  const view = { x: 0, y: 0, z: 1, auto: true, cap: 1 };
  let viewAnim = 0;

  function applyView() {
    stageEl.style.transform = `translate(${Math.round(view.x)}px, ${Math.round(view.y)}px) scale(${view.z})`;
    stageEl.style.setProperty('--z', view.z.toFixed(4));   // what is drawn on the stage at a fixed weight divides by it
    zoomLabel.textContent = Math.round(view.z * 100) + '%';
    let gs = 22 * view.z;
    while (gs < 14) gs *= 2;
    while (gs > 44) gs /= 2;
    canvasEl.style.setProperty('--gs', gs.toFixed(2) + 'px');
    canvasEl.style.setProperty('--gx', (((view.x % gs) + gs) % gs).toFixed(2) + 'px');
    canvasEl.style.setProperty('--gy', (((view.y % gs) + gs) % gs).toFixed(2) + 'px');
  }

  function setView(x, y, z, animate) {
    cancelAnimationFrame(viewAnim);
    if (!animate || reducedMotion.matches) {
      view.x = x; view.y = y; view.z = z;
      applyView();
      return;
    }
    const from = { x: view.x, y: view.y, z: view.z };
    const t0 = performance.now();
    const step = (now) => {
      const p = clamp((now - t0) / 220, 0, 1);
      const k = 1 - Math.pow(1 - p, 3);
      view.x = from.x + (x - from.x) * k;
      view.y = from.y + (y - from.y) * k;
      view.z = from.z * Math.pow(z / from.z, k);
      applyView();
      if (p < 1) viewAnim = requestAnimationFrame(step);
    };
    viewAnim = requestAnimationFrame(step);
  }

  function fitView({ animate = true, cap } = {}) {
    if (cap != null) view.cap = cap;
    view.auto = true;
    const vw = viewportEl.clientWidth;
    const vh = viewportEl.clientHeight;
    if (!vw || !vh || !diagram.w || !diagram.h) return;
    // The canvas controls float along the top and the bottom: a fitted drawing stays clear of them.
    const side = Math.min(40, vw * 0.08);
    const top = Math.min(56, vh * 0.14);
    const bottom = Math.min(60, vh * 0.14);
    const z = clamp(Math.min((vw - side * 2) / diagram.w, (vh - top - bottom) / diagram.h, view.cap), ZOOM_MIN, ZOOM_MAX);
    setView((vw - diagram.w * z) / 2, top + (vh - top - bottom - diagram.h * z) / 2, z, animate);
  }

  // Zoom while keeping the viewport point (cx, cy) fixed.
  function zoomTo(z, cx, cy, animate) {
    z = clamp(z, ZOOM_MIN, ZOOM_MAX);
    const k = z / view.z;
    view.auto = false;
    setView(cx - (cx - view.x) * k, cy - (cy - view.y) * k, z, animate);
  }
  const zoomBy = (factor) => zoomTo(view.z * factor, viewportEl.clientWidth / 2, viewportEl.clientHeight / 2, true);
  function zoomActual() {
    view.auto = false;
    setView((viewportEl.clientWidth - diagram.w) / 2, (viewportEl.clientHeight - diagram.h) / 2, 1, true);
  }
  function panBy(dx, dy) {
    view.auto = false;
    setView(view.x + dx, view.y + dy, view.z, false);
  }

  viewportEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = viewportEl.getBoundingClientRect();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomTo(view.z * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top, false);
  }, { passive: false });

  const pointers = new Map();
  let drag = null;   // single-pointer pan
  let pinch = null;  // two-pointer zoom

  function pinchState() {
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }

  viewportEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    if (e.button === 1) e.preventDefault();
    cancelAnimationFrame(viewAnim);
    try { viewportEl.setPointerCapture(e.pointerId); } catch (_) { /* the pointer is gone already: the pan still follows it over the canvas */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = { px: e.clientX, py: e.clientY, x: view.x, y: view.y, moved: false };
    } else if (pointers.size === 2) {
      drag = null;
      pinch = pinchState();
    }
  });

  viewportEl.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pinch && pointers.size === 2) {
      const next = pinchState();
      const r = viewportEl.getBoundingClientRect();
      view.x += next.mx - pinch.mx;
      view.y += next.my - pinch.my;
      zoomTo(view.z * (next.d / pinch.d), next.mx - r.left, next.my - r.top, false);
      pinch = next;
    } else if (drag) {
      const dx = e.clientX - drag.px;
      const dy = e.clientY - drag.py;
      if (!drag.moved && Math.hypot(dx, dy) < 3) return;
      drag.moved = true;
      viewportEl.classList.add('panning');
      view.auto = false;
      view.x = drag.x + dx;
      view.y = drag.y + dy;
      applyView();
    }
  });

  function endPointer(e) {
    if (!pointers.delete(e.pointerId)) return;
    // A press that never moved is a click.
    const clicked = e.type === 'pointerup' && e.button === 0 && drag && !drag.moved && !pointers.size;
    pinch = null;
    if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      drag = { px: p.x, py: p.y, x: view.x, y: view.y, moved: true };
    } else {
      drag = null;
      viewportEl.classList.remove('panning');
    }
    if (clicked) pickAt(e.clientX, e.clientY);
  }
  viewportEl.addEventListener('pointerup', endPointer);
  viewportEl.addEventListener('pointercancel', endPointer);
  viewportEl.addEventListener('dblclick', () => fitView({ cap: 4 }));

  /* ---------- draw.io: a shape and its XML ---------- */
  // The drawing marks each shape with the id of its cell, so a click on a shape can show its XML,
  // and the caret in a cell's XML can mark its shape.
  const pickEl = $('pick');
  let picked = null;   // the id of the marked cell

  // Where each page starts in the editor's text: a <diagram> of a draw.io file, a view of an
  // ArchiMate model.
  const pageStarts = (src) => (docKind === 'bpmn' ? bpmnDiagramStarts(src) : [...src.matchAll(
    docKind !== 'archimate' ? /<diagram\b/g : archimateIsArchi(src) ? /<element\b[^<>]*\sxsi:type="archimate:ArchimateDiagramModel"/g : /<view\b/g
  )].map((m) => m.index));

  // Where each diagram of a BPMN file that is a page starts in the text. A tool that shows a
  // closed sub-process on a page of its own writes a diagram for it even when there is nothing
  // in it: a diagram with no shape and no line is not a page, unless the file has no other kind.
  function bpmnDiagramStarts(src) {
    const all = [...src.matchAll(/<(?:[\w.-]+:)?BPMNDiagram\b[\s\S]*?(?:<\/(?:[\w.-]+:)?BPMNDiagram>|$)/g)];
    const drawn = all.filter((m) => /<(?:[\w.-]+:)?BPMN(?:Shape|Edge)\b/.test(m[0]));
    return (drawn.length ? drawn : all).map((m) => m.index);
  }

  // Where the page shown starts and ends in the editor's text.
  function drawioPageRange(src) {
    if (docKind === 'uml') return umlPageRanges(src)[state.drawioPage] || [0, src.length];
    const starts = pageStarts(src);
    if (!starts.length) return [0, src.length];
    const i = clamp(state.drawioPage, 0, starts.length - 1);
    return [starts[i], i + 1 < starts.length ? starts[i + 1] : src.length];
  }

  // The tags that the shapes and lines of a drawing come from, and the attribute with their id:
  // the cells of a draw.io file, or the nodes and connections of a view of an ArchiMate model.
  const sourceTags = (src) => (docKind !== 'archimate' ? [['mxCell', 'UserObject', 'object'], 'id']
    : archimateIsArchi(src) ? [['child', 'sourceConnection'], 'id'] : [['node', 'connection'], 'identifier']);

  // The last of these tags that opens at or before `pos`, no earlier than `from`:
  // { at, name, id, end }, where `end` is where the element closes.
  function lastOpening(src, pos, from, names, idName = 'id') {
    let at = -1;
    let name = '';
    for (const n of names) {
      const i = src.lastIndexOf('<' + n, pos);
      if (i >= from && i > at) { at = i; name = n; }
    }
    const openEnd = at === -1 ? -1 : src.indexOf('>', at);
    if (openEnd === -1) return null;
    const id = new RegExp(`\\s${idName}="([^"]*)"`).exec(src.slice(at, openEnd + 1));
    let end = openEnd + 1;
    if (src[openEnd - 1] !== '/') {
      const close = src.indexOf(`</${name}>`, openEnd);
      end = close === -1 ? src.length : close + name.length + 3;
    }
    return { at, name, id: id ? id[1] : null, end };
  }

  // The id of the cell whose XML the caret is in, on the page shown, or null.
  function cellAtCaret() {
    if (docKind === 'uml') return null;   // its drawing has no cells: a click finds the XML by PlantUML's lines
    if (docKind === 'bpmn') return bpmnCellAtCaret();
    const src = code.value;
    const pos = code.selectionStart;
    const [from, to] = drawioPageRange(src);
    if (pos < from || pos > to) return null;
    const [names, idName] = sourceTags(src);
    let cell = lastOpening(src, pos, from, names, idName);
    // A cell wrapped in <UserObject> or <object> has its id there.
    if (cell && cell.id == null && cell.name === 'mxCell') cell = lastOpening(src, cell.at, from, ['UserObject', 'object']);
    return cell && cell.id != null && pos <= cell.end ? cell.id : null;
  }

  // The opening tag of the cell with this id on the page shown, as [start, end], or null.
  function cellSource(id) {
    if (docKind === 'bpmn') return bpmnSource(id);
    const src = code.value;
    const [from, to] = drawioPageRange(src);
    const [names, idName] = sourceTags(src);
    const tag = new RegExp(`<(?:${names.join('|')})\\b[^<>]*?\\s${idName}="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^<>]*>`, 'g');
    tag.lastIndex = from;
    const m = tag.exec(src);
    return m && m.index < to ? [m.index, m.index + m[0].length] : null;
  }

  // A shape or a line of a BPMN diagram has the id of the thing of the model that it shows. This
  // is the opening tag of that thing, as [start, end], or null: of the thing itself, wherever
  // the file has it, and not of its shape among the diagram's.
  function bpmnSource(id) {
    const src = code.value;
    // The words of a shape that are set apart from it lead to the same thing as the shape does.
    const of = id.replace(/ label(?: \(\d+\))?$/, '');
    const m = new RegExp(`<[\\w.:-]+(?=\\s)[^<>]*?\\sid="${of.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^<>]*>`).exec(src);
    return m ? [m.index, m.index + m[0].length] : null;
  }

  // The id of the thing that the caret is in, if the page shown draws it: in the thing itself,
  // or in its shape or line in the diagram, which names it in bpmnElement.
  function bpmnCellAtCaret() {
    const src = code.value;
    const pos = code.selectionStart;
    const from = Math.max(0, pos - 8000);
    // The tags that open at or before the caret: the one it is in is read to its end.
    const tags = [...src.slice(from, src.indexOf('>', pos) + 1 || src.length).matchAll(/<[\w.:-]+(?=\s)[^<>]*?\s(?:id|bpmnElement)="[^"]*"/g)]
      .filter((tag) => from + tag.index <= pos).slice(-40).reverse();
    for (const tag of tags) {
      const at = from + tag.index;
      const open = src.slice(at, src.indexOf('>', at) + 1 || src.length);
      const named = /\sbpmnElement="([^"]*)"/.exec(open) || /\sid="([^"]*)"/.exec(open);
      if (!named || xmlElementEnd(src, at) < pos) continue;
      for (const g of outEl.querySelectorAll('[data-cell-id]')) if (g.getAttribute('data-cell-id') === named[1]) return named[1];
    }
    return null;
  }

  // Puts the mark around the picked shape, or takes it away when the drawing no longer has it.
  function placePick() {
    let node = null;
    if (picked != null && hasPages(docKind) && hasDiagram) {
      for (const g of outEl.querySelectorAll('[data-cell-id]')) {
        if (g.getAttribute('data-cell-id') === picked) { node = g; break; }
      }
    }
    // What the shape draws and its label. The box of the group itself is no use: the viewer
    // gives every label a frame as large as the whole drawing.
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    const parts = node ? node.querySelectorAll('path, rect, ellipse, circle, polygon, polyline, line, image, foreignObject > div > div > div') : [];
    for (const part of parts) {
      const box = part.getBoundingClientRect();
      if (!box.width && !box.height) continue;
      left = Math.min(left, box.left);
      top = Math.min(top, box.top);
      right = Math.max(right, box.right);
      bottom = Math.max(bottom, box.bottom);
    }
    if (right < left) { pickEl.hidden = true; return; }
    boxPick(left, top, right, bottom);
  }

  // Puts the mark around a box given as it is on screen.
  function boxPick(left, top, right, bottom) {
    // In the stage's own units: the stage is what zooms.
    const base = outEl.getBoundingClientRect();
    const pad = 4;
    pickEl.style.left = ((left - base.left) / view.z - pad) + 'px';
    pickEl.style.top = ((top - base.top) / view.z - pad) + 'px';
    pickEl.style.width = ((right - left) / view.z + pad * 2) + 'px';
    pickEl.style.height = ((bottom - top) / view.z + pad * 2) + 'px';
    pickEl.hidden = false;
  }

  function setPicked(id) {
    if (id === picked) return;
    picked = id;
    pickEl.hidden = true;   // so the mark arrives afresh on the next shape
    placePick();
  }

  // A click on the canvas leads to the source of what was clicked.
  function pickAt(x, y) {
    if (!hasDiagram) return;
    const hit = document.elementFromPoint(x, y);
    const inside = hit && outEl.contains(hit) ? hit : null;
    if (docKind === 'mermaid') { pickMermaid(inside); return; }
    if (docKind === 'plantuml') { pickPlantuml(inside); return; }
    if (docKind === 'uml') { pickUml(inside); return; }
    if (docKind === 'dot') { pickDot(inside); return; }
    if (docKind === 'd2') { pickD2(inside); return; }
    const node = inside ? inside.closest('[data-cell-id]') : null;
    // The root and the layers hold the shapes; they are not shapes themselves.
    const layer = node && node.parentElement.closest('[data-cell-id]');
    const isShape = !!layer && !!layer.parentElement.closest('[data-cell-id]');
    const id = isShape ? node.getAttribute('data-cell-id') : null;
    setPicked(id);
    if (id == null || state.layout === 'preview') return;
    const at = cellSource(id);
    if (at) revealRange(at[0], at[1]);
    else if (drawio.compressed) toast('Expand the XML to see this shape in the editor', 'info');
  }

  // Mermaid keeps no link from a part of its drawing to the line that made it, but a label is
  // nearly always in the source as it shows: the text that was clicked is looked up there.
  function pickMermaid(hit) {
    const part = hit && hit.closest('g.node, g.cluster, g.edgeLabel, .actor, .messageText, .noteText, .task, .taskText, text, foreignObject');
    const words = part ? part.textContent.replace(/\s+/g, ' ').trim() : '';
    picked = null;
    if (!words) { pickEl.hidden = true; return; }
    const box = part.getBoundingClientRect();
    pickEl.hidden = true;   // so the mark arrives afresh
    boxPick(box.left, box.top, box.right, box.bottom);
    if (state.layout === 'preview') return;
    // The whole label, or else its longest opening run of words: a long label is drawn on several lines.
    const src = code.value;
    const run = words.split(' ');
    for (let n = run.length; n > 0; n--) {
      const text = run.slice(0, n).join(' ');
      const at = src.indexOf(text);
      if (at !== -1) { revealRange(at, at + text.length); return; }
    }
  }

  // PlantUML says which line of the source drew each part of its drawing: that line is selected.
  function pickPlantuml(hit) {
    const part = hit && hit.closest('[data-source-line]');
    const lines = code.value.split('\n');
    const line = part ? Number(part.getAttribute('data-source-line')) : -1;
    picked = null;
    pickEl.hidden = true;   // so the mark arrives afresh
    if (!(line >= 0 && line < lines.length)) return;
    const box = part.getBoundingClientRect();
    if (box.width || box.height) boxPick(box.left, box.top, box.right, box.bottom);
    if (state.layout === 'preview') return;
    const start = lines.slice(0, line).reduce((sum, text) => sum + text.length + 1, 0);
    const indent = lines[line].length - lines[line].trimStart().length;
    revealRange(start + indent, start + lines[line].length);
  }

  // The drawing of a UML model is PlantUML's as well, of source that allograph wrote. Each line
  // of that came from a thing of the model, and it is that thing's XML which is selected.
  function pickUml(hit) {
    const part = hit && hit.closest('[data-source-line]');
    picked = null;
    pickEl.hidden = true;   // so the mark arrives afresh
    if (!part) return;
    const src = code.value;
    let id = null;
    try {
      const page = umlPages(src)[state.drawioPage];
      id = page ? umlPageSource(page).ids[Number(part.getAttribute('data-source-line'))] : null;
    } catch (_) { /* the text no longer reads as a model: the drawing is of what it was */ }
    if (!id) return;
    const box = part.getBoundingClientRect();
    if (box.width || box.height) boxPick(box.left, box.top, box.right, box.bottom);
    if (state.layout === 'preview') return;
    const at = umlPlaces(src).get(id);
    if (at != null) revealRange(at, src.indexOf('>', at) + 1 || src.length);
  }

  // Graphviz titles each node, edge and cluster of its drawing with its name in the graph: that
  // name is looked up in the source. An edge is titled "a->b", and is found where the source
  // names its two ends that way round.
  function pickDot(hit) {
    const part = hit && hit.closest('g.node, g.edge, g.cluster');
    const title = part && part.querySelector(':scope > title');
    picked = null;
    pickEl.hidden = true;   // so the mark arrives afresh
    if (!title) return;
    const box = part.getBoundingClientRect();
    boxPick(box.left, box.top, box.right, box.bottom);
    if (state.layout === 'preview') return;
    const src = code.value;
    const quoted = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const named = (name) => new RegExp(`(?:^|[^\\w"])("?${quoted(name)}"?)(?![\\w"])`).exec(src);
    const ends = part.classList.contains('edge') ? title.textContent.split(/->|--/).map((end) => end.split(':')[0]) : null;
    const edge = ends && ends.length === 2 ? new RegExp(`"?${quoted(ends[0])}"?(?::\\w+)*\\s*-[->]\\s*"?${quoted(ends[1])}"?`).exec(src) : null;
    if (edge) { revealRange(edge.index, edge.index + edge[0].length); return; }
    const found = named(ends ? ends[0] : title.textContent);
    if (found) revealRange(found.index + found[0].length - found[1].length, found.index + found[0].length);
  }

  // D2 marks each shape and each connection of its drawing with its key in Base64: "users.ann",
  // "(a -> b)[0]". The last name of a shape's key is looked up in the source, and a connection
  // where the source joins its two ends that way round.
  function pickD2(hit) {
    picked = null;
    pickEl.hidden = true;   // so the mark arrives afresh
    let part = hit;
    let key = null;
    for (; part && part !== outEl && !key; part = key ? part : part.parentElement) {
      const cls = part.localName === 'g' ? part.getAttribute('class') || '' : '';
      if (!/^[A-Za-z0-9+/]+=*$/.test(cls) || cls.length % 4) continue;
      try { key = plainLabel(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(cls), (c) => c.charCodeAt(0)))); } catch (_) { key = null; }
    }
    if (!key || !part) return;
    const box = part.getBoundingClientRect();
    if (box.width || box.height) boxPick(box.left, box.top, box.right, box.bottom);
    if (state.layout === 'preview') return;
    const src = code.value;
    const quoted = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const last = (path) => quoted(path.trim().replace(/^.*\./, '').replace(/^["']|["']$/g, ''));
    const link = /\((.*?)\s*(<->|<-|->|--)\s*(.*?)\)\[(\d+)\]$/.exec(key);
    if (link) {
      const joins = [...src.matchAll(new RegExp(`["']?${last(link[1])}["']?[ \\t]*${quoted(link[2])}[ \\t]*["']?(?:[\\w.-]*\\.)?${last(link[3])}["']?`, 'g'))];
      const found = joins[Math.min(Number(link[4]), joins.length - 1)];
      if (found) revealRange(found.index, found.index + found[0].length);
      return;
    }
    const found = new RegExp(`(?:^|[\\s;{.>-])(["']?${last(key)}["']?)(?=[ \\t]*(?:[:{.;]|->|<-|--|$))`, 'm').exec(src);
    if (found) revealRange(found.index + found[0].length - found[1].length, found.index + found[0].length);
  }

  // Marks a shape of the page shown, selects its XML and brings it to the middle of the canvas,
  // closer if it is small there.
  function focusShape(id) {
    picked = null;
    setPicked(id);
    if (pickEl.hidden) return;
    const w = parseFloat(pickEl.style.width);
    const h = parseFloat(pickEl.style.height);
    const vw = viewportEl.clientWidth;
    const vh = viewportEl.clientHeight;
    const z = clamp(Math.max(view.z, Math.min(vw * 0.4 / w, vh * 0.4 / h, 1.5)), ZOOM_MIN, ZOOM_MAX);
    view.auto = false;
    setView(vw / 2 - (parseFloat(pickEl.style.left) + w / 2) * z, vh / 2 - (parseFloat(pickEl.style.top) + h / 2) * z, z, true);
    const at = state.layout === 'preview' ? null : cellSource(id);
    if (at) revealRange(at[0], at[1]);
  }

  function toggleLayer(id) {
    const layer = drawio.layers.find((l) => l.id === id);
    if (!layer) return Promise.resolve();
    drawio.layerChoices.set(id, !layer.visible);
    return renderDiagram();
  }

  // What the open file adds to the command palette: the pages and layers of a draw.io file, and
  // the shapes of the page shown, by their labels.
  function fileCommands() {
    if (!hasPages(docKind)) return [];
    const list = [];
    if (drawio.pages.length > 1) {
      drawio.pages.forEach((p, i) => list.push({ group: 'Pages', title: 'Page: ' + p.name, run: () => setDrawioPage(i), active: () => i === state.drawioPage }));
    }
    if (drawio.layers.length > 1) {
      for (const l of drawio.layers) list.push({ group: 'Layers', title: (l.visible ? 'Hide layer: ' : 'Show layer: ') + l.name, run: () => toggleLayer(l.id) });
    }
    for (const s of drawio.shapes) list.push({ group: 'Shapes on this page', title: s.label, sub: 'Go to shape', run: () => focusShape(s.id) });
    return list;
  }

  // The page of the file that this place in the text belongs to, or -1 ahead of the first one.
  function drawioPageAt(src, pos) {
    if (docKind === 'uml') return umlPageAt(src, pos);
    let page = -1;
    for (const start of pageStarts(src)) {
      if (start > pos) break;
      page++;
    }
    return page;
  }

  // While the caret moves through a draw.io file, the canvas follows it: to the page it is in,
  // and with the mark on the shape whose XML it is in.
  let caretSeen = -1;   // where the caret was when the canvas last followed it
  const followCaret = debounce(async () => {
    if (!hasPages(docKind) || document.activeElement !== code) return;
    // Only a caret that moved leads to its page: a page chosen on the canvas stays while it rests.
    const pos = code.selectionStart;
    const moved = pos !== caretSeen;
    caretSeen = pos;
    if (moved && pos === code.selectionEnd && drawio.pages.length > 1) {
      const page = drawioPageAt(code.value, pos);
      if (page >= 0 && page < drawio.pages.length && page !== state.drawioPage) await setDrawioPage(page, false);
    }
    setPicked(cellAtCaret());
  }, 90);

  viewportEl.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 240 : 60;
    switch (e.key) {
      case '+': case '=': zoomBy(1.25); break;
      case '-': case '_': zoomBy(0.8); break;
      case '0': case 'f': case 'F': fitView({ cap: 4 }); break;
      case '1': zoomActual(); break;
      case 'ArrowLeft': panBy(step, 0); break;
      case 'ArrowRight': panBy(-step, 0); break;
      case 'ArrowUp': panBy(0, step); break;
      case 'ArrowDown': panBy(0, -step); break;
      default: return;
    }
    e.preventDefault();
  });

  $('zoom-in').addEventListener('click', () => zoomBy(1.25));
  $('zoom-out').addEventListener('click', () => zoomBy(0.8));
  $('zoom-fit').addEventListener('click', () => fitView({ cap: 4 }));
  zoomLabel.addEventListener('click', zoomActual);

  new ResizeObserver(() => { if (view.auto) fitView({ animate: false }); }).observe(viewportEl);

  /* ============================================================
     WORKSPACE LAYOUT & RESIZER
     ============================================================ */
  const workspaceEl = $('workspace');
  const resizerEl = $('resizer');
  const stacked = window.matchMedia('(max-width: 760px)');
  // The panes sit one above the other in the stacked layout, and in a narrow window.
  const isStacked = () => stacked.matches || state.layout === 'stack';
  // Each arrangement remembers its own split.
  const splitKey = () => (state.layout === 'stack' ? 'splitStack' : 'split');

  function setSplit(pct, save) {
    const size = isStacked() ? workspaceEl.clientHeight : workspaceEl.clientWidth;
    const min = size ? clamp((isStacked() ? 140 : 260) / size * 100, 12, 45) : 20;
    state[splitKey()] = clamp(pct, min, 100 - min);
    workspaceEl.style.setProperty('--split', state[splitKey()].toFixed(2));
    if (save) persist();
  }

  function setLayout(mode) {
    state.layout = mode;
    workspaceEl.dataset.layout = mode;
    resizerEl.setAttribute('aria-orientation', isStacked() ? 'horizontal' : 'vertical');
    setSplit(state[splitKey()], false);
    syncSegs();
    persist();
  }

  let resizing = false;
  resizerEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    resizing = true;
    resizerEl.classList.add('dragging');
    resizerEl.setPointerCapture(e.pointerId);
  });
  resizerEl.addEventListener('pointermove', (e) => {
    if (!resizing) return;
    const r = workspaceEl.getBoundingClientRect();
    const cs = getComputedStyle(workspaceEl);
    if (isStacked()) setSplit(((e.clientY - r.top) / r.height) * 100, false);
    else {
      const padL = parseFloat(cs.paddingLeft) || 0;
      const inner = r.width - padL - (parseFloat(cs.paddingRight) || 0);
      setSplit(((e.clientX - r.left - padL) / inner) * 100, false);
    }
  });
  const endResize = (e) => {
    if (!resizing) return;
    resizing = false;
    resizerEl.classList.remove('dragging');
    try { resizerEl.releasePointerCapture(e.pointerId); } catch (_) { /* already released */ }
    persist();
  };
  resizerEl.addEventListener('pointerup', endResize);
  resizerEl.addEventListener('pointercancel', endResize);
  resizerEl.addEventListener('dblclick', () => setSplit(DEFAULT_SPLIT, true));
  resizerEl.addEventListener('keydown', (e) => {
    const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    if (back || fwd) { e.preventDefault(); setSplit(state[splitKey()] + (fwd ? 2 : -2), true); }
    else if (e.key === 'Enter') { e.preventDefault(); setSplit(DEFAULT_SPLIT, true); }
  });
  window.addEventListener('resize', () => setSplit(state[splitKey()], false));

  /* ============================================================
     DOCUMENT — open, save, rename
     ============================================================ */
  const docBtn = $('doc-btn');
  const docInput = $('doc-input');
  const fileInput = $('file-input');
  const MAX_FILE_BYTES = 2 * 1024 * 1024;      // of text for the editor
  const MAX_IMAGE_BYTES = 32 * 1024 * 1024;    // a PNG is only searched for the diagram stored in it

  function updateDocMeta() {
    const dirty = isDirty();
    $('doc-name').textContent = state.fileName;
    $('doc-state').hidden = !dirty;
    $('btn-save').classList.toggle('is-dirty', dirty);
    $('st-doc').textContent = state.fileName;
    document.title = `${dirty ? '• ' : ''}${state.fileName} — allograph`;
    const st = $('st-save');
    // Work that is not in a file normally survives in the browser's storage. When it can't, say so.
    const lost = !draftKept && (dirty || !state.savedToDisk);
    st.className = 'st-save' + (lost ? ' lost' : dirty ? ' dirty' : state.savedToDisk ? ' saved' : '');
    st.lastElementChild.textContent = lost ? 'Not kept in this browser' : dirty ? 'Unsaved changes' : state.savedToDisk ? 'Saved' : 'Local draft';
    st.dataset.tip = lost
      ? 'Too large for the browser’s storage, or storage is off. Save to a file to keep this.'
      : 'Your work is kept in this browser automatically';
  }

  // Replace the whole document. This intentionally resets undo history: undoing across
  // documents would put one file's text under another file's name.
  function loadDocument(text, name, handle, savedToDisk) {
    closeStart();   // whatever was chosen on the start screen, it has done its work
    code.value = text.replace(/\r\n?/g, '\n');
    state.fileName = name;
    state.fileHandle = handle || null;
    state.savedText = code.value;
    state.savedToDisk = !!savedToDisk;
    state.drawioPage = 0;
    drawio.layerChoices.clear();
    drawio.pages = [];
    drawio.layers = [];
    drawio.shapes = [];
    picked = null;
    hasDiagram = false;
    view.auto = true;
    view.cap = 1;
    code.setSelectionRange(0, 0);
    edScroll.scrollTop = 0;
    edScroll.scrollLeft = 0;
    renderEditor();
    updateDocMeta();
    persist();
    renderDiagram();
  }

  const inflate = (bytes, format) => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format))).text();

  // The draw.io file that draw.io stores in a PNG it exports with a copy of the diagram, or null.
  async function drawioFromPng(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const view = new DataView(bytes.buffer);
    const latin1 = new TextDecoder('latin1');
    let found = null;
    // After the 8-byte signature come chunks: length, type, data, checksum.
    for (let at = 8; found === null && at + 12 <= bytes.length;) {
      const length = view.getUint32(at);
      const type = latin1.decode(bytes.subarray(at + 4, at + 8));
      if (type === 'IDAT' || type === 'IEND') break;   // draw.io writes its text ahead of the picture
      if (type === 'tEXt' || type === 'zTXt') {
        const data = bytes.subarray(at + 8, at + 8 + length);
        const end = data.indexOf(0);
        const key = end === -1 ? '' : latin1.decode(data.subarray(0, end));
        if (key === 'mxfile' || key === 'mxGraphModel') {
          if (type === 'tEXt') {
            found = latin1.decode(data.subarray(end + 1));
          } else {
            // Packed text follows a byte that names the method. Older draw.io wrote it without the zlib wrapper.
            const packed = data.subarray(end + 2);
            found = (await inflate(packed, 'deflate').catch(() => inflate(packed, 'deflate-raw'))).replace(/\+/g, ' ');
          }
        }
      }
      at += 12 + length;
    }
    // The text is URL-encoded, in some files twice.
    for (let i = 0; found && found[0] === '%' && i < 2; i++) found = decodeURIComponent(found);
    return found || null;
  }

  // The draw.io file that draw.io stores in an SVG it exports with a copy of the diagram, or null.
  function drawioFromSvg(text) {
    try {
      const root = parseXml(text.trimStart()).documentElement;
      let found = root && root.nodeName === 'svg' ? root.getAttribute('content') : null;
      if (!found) return null;
      // Plain XML, or packed the ways draw.io has used: Base64, and URL-encoded.
      if (found[0] !== '<' && found[0] !== '%') found = new TextDecoder().decode(Uint8Array.from(atob(found), (c) => c.charCodeAt(0)));
      if (found[0] === '%') found = decodeURIComponent(found);
      return found;
    } catch (_) {
      return null;
    }
  }

  async function readFileInto(file, handle) {
    const isPng = /\.png$/i.test(file.name) || file.type === 'image/png';
    if (file.size > (isPng ? MAX_IMAGE_BYTES : MAX_FILE_BYTES)) {
      toast(`${file.name} is too large to open (${isPng ? 32 : 2} MB max)`, 'error');
      return;
    }
    // A picture exported by draw.io can carry the diagram itself. That opens under a name of its
    // own, so saving never overwrites the picture.
    const openStored = (xml) => {
      if (!xml) { toast(`No draw.io diagram is stored in ${file.name}`, 'error'); return; }
      if (xml.length > MAX_FILE_BYTES) { toast(`The diagram in ${file.name} is too large to open (2 MB max)`, 'error'); return; }
      loadDocument(xml, file.name.replace(/(?:\.drawio)?\.[^./\\]+$/i, '') + '.drawio', null, false);
      toast(`Opened the diagram stored in ${file.name}`);
    };
    if (isPng) {
      let xml = null;
      try { xml = await drawioFromPng(file); } catch (_) { toast(`Couldn’t read ${file.name}`, 'error'); return; }
      openStored(xml);
      return;
    }
    let text;
    try {
      text = await file.text();
      // XML can say that it is in another encoding than UTF-8, as what Enterprise Architect
      // writes does: it is then read again as what it says it is.
      const said = /^\s*<\?xml[^>]*\sencoding\s*=\s*["']([\w.:-]+)["']/i.exec(text.slice(0, 200));
      if (said && !/^utf-?8$/i.test(said[1])) {
        try { text = new TextDecoder(said[1]).decode(await file.arrayBuffer()); } catch (_) { /* a name this browser doesn't know: the text stays as it was read */ }
      }
    } catch (_) { toast(`Couldn’t read ${file.name}`, 'error'); return; }
    if (text.includes('\u0000')) { toast(`${file.name} doesn’t look like a text file`, 'error'); return; }
    if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') { openStored(drawioFromSvg(text)); return; }

    if (/\.(?:md|markdown)$/i.test(file.name)) {
      // The first diagram in the file: a Mermaid block, a PlantUML one or a Graphviz one.
      const blocks = [...text.matchAll(/```(mermaid|plantuml|puml|dot|graphviz|d2)[^\n]*\n([\s\S]*?)```/gi)];
      if (!blocks.length) { toast(`No \`\`\`mermaid, \`\`\`plantuml or \`\`\`dot block found in ${file.name}`, 'error'); return; }
      const said = blocks[0][1].toLowerCase();
      const kind = said === 'mermaid' ? 'mermaid' : said === 'dot' || said === 'graphviz' ? 'dot' : said === 'd2' ? 'd2' : 'plantuml';
      const body = blocks[0][2].trimEnd();
      // Extracted diagrams get their own name so saving never overwrites the Markdown file.
      // A PlantUML block may leave out the @startuml that says what it is.
      loadDocument(kind === 'plantuml' && !isPlantuml(body) ? `@startuml\n${body}\n@enduml` : body, baseName(file.name) + KIND_EXT[kind], null, false);
      toast(blocks.length > 1 ? `Opened the first of ${blocks.length} diagram blocks in ${file.name}` : `Opened the ${{ mermaid: 'Mermaid', plantuml: 'PlantUML', dot: 'Graphviz', d2: 'D2' }[kind]} block from ${file.name}`);
      return;
    }
    loadDocument(text, file.name, handle, true);
    toast(`Opened ${file.name}`);
  }

  async function openFile() {
    if (!(await confirmDiscard('Opening another file'))) return;
    if (window.showOpenFilePicker) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{
            description: 'Mermaid, PlantUML, Graphviz, D2, ArchiMate, UML, BPMN, draw.io or Markdown',
            accept: {
              'text/plain': ['.mmd', '.mermaid', '.puml', '.plantuml', '.pu', '.iuml', '.wsd', '.dot', '.gv', '.d2', '.txt', '.md'],
              'application/vnd.jgraph.mxfile': ['.drawio', '.dio'],
              'application/xml': ['.xml', '.archimate', '.xmi', '.uml', '.bpmn'],
              'image/svg+xml': ['.svg'],
              'image/png': ['.png']
            }
          }]
        });
        await readFileInto(await handle.getFile(), handle);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    fileInput.value = '';
    fileInput.click();
  }
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) readFileInto(fileInput.files[0], null); });

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function writeToHandle(handle, text) {
    const writable = await handle.createWritable();
    await writable.write(text);
    await writable.close();
  }

  function markSaved(text) {
    state.savedText = text;
    state.savedToDisk = true;
    updateDocMeta();
    persist();
  }

  async function saveFileAs() {
    const text = code.value;
    // A draw.io file is saved as the XML in the editor, which is draw.io's own format.
    const kind = kindOf(text);
    const dio = hasPages(kind);   // XML, each of them
    const fits = { archimate: /\.(?:archimate|xml)$/i, uml: /\.(?:xmi|uml|xml)$/i, bpmn: /\.(?:bpmn|bpmn2|xml)$/i, drawio: /\.(?:drawio|dio|xml)$/i, plantuml: /\.(?:puml|plantuml|pu|iuml|wsd|txt)$/i, dot: /\.(?:dot|gv|txt)$/i, d2: /\.(?:d2|txt)$/i, mermaid: /\.(?:mmd|mermaid|txt)$/i }[kind];
    const suggestedName = fits.test(state.fileName) ? state.fileName : baseName(state.fileName) + kindExt(text);
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName,
          types: [{
            archimate: { description: 'ArchiMate model', accept: { 'application/xml': ['.xml', '.archimate'] } },
            uml: { description: 'UML model', accept: { 'application/xml': ['.xmi', '.uml', '.xml'] } },
            bpmn: { description: 'BPMN diagram', accept: { 'application/xml': ['.bpmn', '.xml'] } },
            drawio: { description: 'draw.io diagram', accept: { 'application/vnd.jgraph.mxfile': ['.drawio', '.dio'], 'application/xml': ['.xml'] } },
            plantuml: { description: 'PlantUML diagram', accept: { 'text/plain': ['.puml', '.plantuml', '.pu', '.txt'] } },
            dot: { description: 'Graphviz graph', accept: { 'text/vnd.graphviz': ['.dot', '.gv'], 'text/plain': ['.dot', '.gv', '.txt'] } },
            d2: { description: 'D2 diagram', accept: { 'text/plain': ['.d2', '.txt'] } },
            mermaid: { description: 'Mermaid diagram', accept: { 'text/vnd.mermaid': ['.mmd'], 'text/plain': ['.mmd', '.mermaid', '.txt'] } }
          }[kind]]
        });
        await writeToHandle(handle, text);
        state.fileHandle = handle;
        state.fileName = handle.name;
        markSaved(text);
        toast(`Saved ${handle.name}`);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    download(new Blob([text], { type: (dio ? 'application/xml' : 'text/plain') + ';charset=utf-8' }), suggestedName);
    state.fileName = suggestedName;
    markSaved(text);
    toast(`Downloaded ${suggestedName}`);
  }

  async function saveFile() {
    endRename(true);
    const text = code.value;
    if (state.fileHandle) {
      try {
        await writeToHandle(state.fileHandle, text);
        markSaved(text);
        toast(`Saved ${state.fileName}`);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // Permission was declined or the file moved: ask where to save instead.
      }
    }
    await saveFileAs();
  }

  async function newFile() {
    if (!(await confirmDiscard('Starting a new diagram'))) return;
    loadDocument(BLANK_DOC, 'diagram.mmd', null, false);
    code.focus({ preventScroll: true });
  }

  async function newDrawioFile() {
    if (!(await confirmDiscard('Starting a new diagram'))) return;
    loadDocument(BLANK_DRAWIO, 'diagram.drawio', null, false);
    code.focus({ preventScroll: true });
  }

  async function newPlantumlFile() {
    if (!(await confirmDiscard('Starting a new diagram'))) return;
    loadDocument(BLANK_PLANTUML, 'diagram.puml', null, false);
    code.focus({ preventScroll: true });
  }

  async function newArchimateFile() {
    if (!(await confirmDiscard('Starting a new model'))) return;
    loadDocument(BLANK_ARCHIMATE, 'model.xml', null, false);
    code.focus({ preventScroll: true });
  }

  async function newBpmnFile() {
    if (!(await confirmDiscard('Starting a new diagram'))) return;
    loadDocument(BLANK_BPMN, 'process.bpmn', null, false);
    code.focus({ preventScroll: true });
  }

  async function newUmlFile() {
    if (!(await confirmDiscard('Starting a new model'))) return;
    loadDocument(BLANK_UML, 'model.xmi', null, false);
    code.focus({ preventScroll: true });
  }

  async function newD2File() {
    if (!(await confirmDiscard('Starting a new diagram'))) return;
    loadDocument(BLANK_D2, 'diagram.d2', null, false);
    code.focus({ preventScroll: true });
  }

  async function newDotFile() {
    if (!(await confirmDiscard('Starting a new diagram'))) return;
    loadDocument(BLANK_DOT, 'graph.dot', null, false);
    code.focus({ preventScroll: true });
  }

  function setGraphvizEngine(v) {
    state.graphvizEngine = v;
    restyleDiagram();
  }

  async function revertFile() {
    if (!isDirty()) { toast('Nothing to revert', 'info'); return; }
    const ok = await confirmDialog({
      title: 'Revert to the saved version?',
      body: `This restores “${state.fileName}” to how it was last saved. ${fmtKeys('Mod+Z')} brings your edits back.`,
      ok: 'Revert'
    });
    if (!ok) return;
    edit(0, code.value.length, state.savedText, 0);
    toast('Reverted to the saved version', 'info');
  }

  function startRename() {
    closePopover();
    docBtn.hidden = true;
    docInput.hidden = false;
    docInput.value = state.fileName;
    docInput.focus();
    const dot = state.fileName.lastIndexOf('.');
    docInput.setSelectionRange(0, dot > 0 ? dot : state.fileName.length);
  }

  function endRename(commit) {
    if (docInput.hidden) return;
    docInput.hidden = true;
    docBtn.hidden = false;
    if (!commit) return;
    let next = docInput.value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim();
    if (!next || next === state.fileName) return;
    if (!/\.[a-z0-9]+$/i.test(next)) next += kindExt(code.value);
    state.fileName = next;
    // The renamed document is not the file on disk any more; the next save asks where to put it.
    state.fileHandle = null;
    state.savedToDisk = false;
    updateDocMeta();
    persist();
    // A name that ends in .d2 says that the text is D2, and one that ends so no longer may not.
    if (kindOf(code.value) !== docKind) { renderEditor(); renderDiagram(); }
  }

  docInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); endRename(true); code.focus({ preventScroll: true }); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); endRename(false); docBtn.focus(); }
  });
  docInput.addEventListener('blur', () => endRename(true));

  // Dropping a file anywhere on the window opens it.
  const dropEl = $('drop');
  let dragDepth = 0;
  const carriesFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    dropEl.hidden = false;
  });
  window.addEventListener('dragover', (e) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('dragleave', (e) => {
    if (!carriesFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) dropEl.hidden = true;
  });
  window.addEventListener('drop', async (e) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    dropEl.hidden = true;
    const file = e.dataTransfer.files[0];
    if (!file || (modals.length && !startOnly())) return;
    // The handle (when the browser offers one) lets Save write straight back to the dropped file.
    const item = e.dataTransfer.items && e.dataTransfer.items[0];
    const pendingHandle = item && typeof item.getAsFileSystemHandle === 'function'
      ? item.getAsFileSystemHandle().catch(() => null)
      : Promise.resolve(null);
    if (!(await confirmDiscard(`Opening ${file.name}`))) return;
    const handle = await pendingHandle;
    await readFileInto(file, handle && handle.kind === 'file' ? handle : null);
  });

  /* ============================================================
     EXPORT
     ============================================================ */
  const EXPORT_BG = { dark: '#0a0d11', light: '#ffffff' };
  const PNG_PADDING = 24;
  const CANVAS_MAX_SIDE = 16384;
  const CANVAS_MAX_AREA = 268435456;

  function serializeSvg(svg, w, h, background) {
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', SVG_NS);
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    clone.setAttribute('width', w);
    clone.setAttribute('height', h);
    clone.style.removeProperty('max-width');
    clone.style.removeProperty('width');
    clone.style.removeProperty('height');
    if (!clone.getAttribute('style')) clone.removeAttribute('style');
    if (background) {
      const vb = svg.viewBox && svg.viewBox.baseVal;
      const hasBox = vb && vb.width > 0 && vb.height > 0;
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', hasBox ? vb.x : 0);
      rect.setAttribute('y', hasBox ? vb.y : 0);
      rect.setAttribute('width', hasBox ? vb.width : w);
      rect.setAttribute('height', hasBox ? vb.height : h);
      rect.setAttribute('fill', background);
      clone.insertBefore(rect, clone.firstChild);
    }
    return new XMLSerializer().serializeToString(clone);
  }

  const exportBackground = () => (state.exportBg === 'solid' ? EXPORT_BG[effectiveBackdrop()] : null);

  // Output size for the chosen scale, reduced if it would exceed what a canvas can hold.
  function pngPlan(w, h) {
    const pad = state.exportBg === 'solid' ? PNG_PADDING : 0;
    const bw = w + pad * 2;
    const bh = h + pad * 2;
    const scale = Math.min(state.pngScale, CANVAS_MAX_SIDE / bw, CANVAS_MAX_SIDE / bh, Math.sqrt(CANVAS_MAX_AREA / (bw * bh)));
    return { pad, scale, width: Math.max(1, Math.floor(bw * scale)), height: Math.max(1, Math.floor(bh * scale)), reduced: scale < state.pngScale };
  }

  function updateExportMeta() {
    const meta = $('ex-png-meta');
    if (!diagram.w) { meta.textContent = ''; return; }
    const plan = pngPlan(diagram.w, diagram.h);
    meta.textContent = `${plan.width} × ${plan.height}`;
  }

  // Text that can't be drawn leaves the last drawing that could on the canvas, so that it
  // doesn't flash while one types. That drawing is of older text: it is not what an export or a
  // copy should hand over as the diagram, so while it is there they hand over nothing, and say why.
  const drawingStale = () => canvasEl.classList.contains('is-stale');
  // While a change is still on its way to the canvas, what is there says nothing of the text as
  // it is now: an export is let through then, and decides once the canvas has caught up.
  const canExport = () => !drawingStale() || renderBehind();
  const staleReason = (copy) => `The drawing is of the text before the error${errorLine ? ` on line ${errorLine}` : ''}. Fix the error to ${copy ? 'copy' : 'export'} it.`;
  // The drawing for an export or a copy to take, or null once the reason for there being none
  // has been said. Whoever asks has let the canvas catch up with the editor first.
  function drawingToTake(copy) {
    const svg = outEl.querySelector('svg');
    if (drawingStale()) { toast(staleReason(copy), 'error'); return null; }
    if (!svg || !diagram.w) { toast(copy ? 'Nothing to copy yet' : 'Nothing to export yet', 'error'); return null; }
    return svg;
  }
  // The menu of the Export button says why its rows are off while the drawing is out of date.
  function syncExportPop() {
    updateExportMeta();
    const stale = !canExport();
    $('ex-note').hidden = !stale;
    if (stale) $('ex-note').textContent = staleReason(false);
    for (const row of $('pop-export').querySelectorAll('[data-cmd]')) row.disabled = stale;
    // Opened while a change was on its way: the menu is set again once that has been drawn.
    if (renderBehind()) caughtUp().then(() => { if (pop && pop.el === $('pop-export')) syncExportPop(); });
  }

  function rasterize(markup, w, h, plan, background) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const cv = document.createElement('canvas');
          cv.width = plan.width;
          cv.height = plan.height;
          const ctx = cv.getContext('2d');
          if (background) {
            ctx.fillStyle = background;
            ctx.fillRect(0, 0, cv.width, cv.height);
          }
          ctx.drawImage(img, plan.pad * plan.scale, plan.pad * plan.scale, w * plan.scale, h * plan.scale);
          cv.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The image is too large to encode'))), 'image/png');
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('The browser could not rasterise this diagram'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    });
  }

  async function makePng() {
    const svg = outEl.querySelector('svg');
    if (!svg || !diagram.w) throw new Error('Nothing to export yet');
    const background = exportBackground();
    try {
      return await rasterize(serializeSvg(svg, diagram.w, diagram.h, null), diagram.w, diagram.h, pngPlan(diagram.w, diagram.h), background);
    } catch (err) {
      if (docKind === 'plantuml' || docKind === 'uml' || docKind === 'dot') throw err;   // their drawings have no HTML in them to leave out
      if (hasPages(docKind) || docKind === 'd2') {
        // Some browsers refuse to draw SVG that embeds HTML labels. draw.io puts each label's
        // plain text beside it, which shows once the HTML is gone.
        const plain = svg.cloneNode(true);
        for (const label of Array.from(plain.getElementsByTagName('foreignObject'))) label.remove();
        return rasterize(serializeSvg(plain, diagram.w, diagram.h, null), diagram.w, diagram.h, pngPlan(diagram.w, diagram.h), background);
      }
      // Some browsers refuse to draw SVG that embeds HTML labels. Re-render with plain SVG text.
      const src = code.value;
      const markup = await enqueue(async () => {
        const id = 'ms-png-' + Date.now();
        applyConfig({ htmlLabels: false, flowchart: { htmlLabels: false } });
        try { return (await mermaid.render(id, src)).svg; }
        finally { cleanupRenderNodes(id); }
      });
      const holder = document.createElement('div');
      holder.innerHTML = markup;
      const plain = holder.querySelector('svg');
      const vb = plain.viewBox && plain.viewBox.baseVal;
      const w = vb && vb.width > 0 ? Math.ceil(vb.width) : diagram.w;
      const h = vb && vb.height > 0 ? Math.ceil(vb.height) : diagram.h;
      return rasterize(serializeSvg(plain, w, h, null), w, h, pngPlan(w, h), background);
    }
  }

  async function exportSvg() {
    if (renderBehind()) await caughtUp();
    const svg = drawingToTake(false);
    if (!svg) return;
    const name = baseName(state.fileName) + '.svg';
    download(new Blob([serializeSvg(svg, diagram.w, diagram.h, exportBackground())], { type: 'image/svg+xml;charset=utf-8' }), name);
    toast(`Exported ${name}`);
  }

  async function exportPng() {
    if (renderBehind()) await caughtUp();
    if (!drawingToTake(false)) return;
    try {
      const plan = pngPlan(diagram.w || 1, diagram.h || 1);
      const blob = await makePng();
      const scale = Number(plan.scale.toFixed(2));
      const name = `${baseName(state.fileName)}${scale === 1 ? '' : '@' + scale + 'x'}.png`;
      download(blob, name);
      toast(plan.reduced ? `Exported ${name} — reduced to ${scale}× to fit the browser’s image limit` : `Exported ${name}`);
    } catch (err) {
      toast((err && err.message) || 'PNG export failed', 'error');
    }
  }

  async function copyPng() {
    if (!navigator.clipboard || !window.ClipboardItem) { toast('This browser can’t copy images to the clipboard', 'error'); return; }
    // The picture is handed over as a promise, so that the copy starts within the click that
    // asked for it, whatever has still to be drawn first.
    let refused = null;
    const picture = (async () => {
      if (renderBehind()) await caughtUp();
      if (drawingStale()) throw new Error(staleReason(true));
      if (!diagram.w) throw new Error('Nothing to copy yet');
      return makePng();
    })();
    picture.catch((err) => { refused = err; });
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]);
      toast('Image copied');
    } catch (err) {
      const why = refused || err;
      toast(!refused && err && err.name === 'NotAllowedError' ? 'Clipboard access was blocked' : (why && why.message) || 'Couldn’t copy the image', 'error');
    }
  }

  async function copyText(text, okMessage) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMessage);
    } catch (_) {
      toast('Clipboard access was blocked', 'error');
    }
  }

  async function copySvg() {
    if (renderBehind()) await caughtUp();
    const svg = drawingToTake(true);
    if (!svg) return;
    copyText(serializeSvg(svg, diagram.w, diagram.h, exportBackground()), 'SVG markup copied');
  }

  /* ============================================================
     APPEARANCE & PREFERENCES
     ============================================================ */
  const themeGrid = $('theme-grid');
  const layersPop = $('pop-layers');

  function paintSwatch(el, theme) {
    const sw = theme.swatch || {};
    el.style.setProperty('--sw-bg', theme.dark ? '#0a0d11' : '#ffffff');
    el.style.setProperty('--sw-fill', sw.fill || (theme.dark ? '#1f2630' : '#eceff4'));
    el.style.setProperty('--sw-stroke', sw.stroke || (theme.dark ? '#8a94a2' : '#8f96a3'));
    el.style.setProperty('--sw-edge', sw.edge || sw.stroke || (theme.dark ? '#8a94a2' : '#8f96a3'));
  }

  function paintThemeSwatches() {
    for (const btn of themeGrid.children) paintSwatch(btn.firstElementChild, THEME_BY_ID.get(btn.dataset.theme));
    paintSwatch($('style-swatch'), THEME_BY_ID.get(state.theme));
  }

  // Sample each theme's real node and edge colours from a tiny render, once. Samples are
  // queued one at a time so a diagram render requested meanwhile never waits behind them all.
  let swatchesRequested = false;
  async function sampleSwatches() {
    if (swatchesRequested || !hasMermaid) return;
    swatchesRequested = true;
    const usable = (c) => (typeof c === 'string' && /^(?:rgb|#|hsl|color)/.test(c) && !/^rgba\(0, 0, 0, 0\)$/.test(c) ? c : null);
    const current = THEME_BY_ID.get(state.theme);
    for (const theme of [current, ...THEMES.filter((t) => t !== current)]) {
      try {
        await enqueue(async () => {
          const id = 'ms-sw-' + theme.id;
          const src = 'flowchart LR\n  A[A] --> B[B]';
          applyConfig({ theme: theme.id, layout: 'layered' });
          let markup;
          try { markup = (await mermaid.render(id, src)).svg; }
          finally { cleanupRenderNodes(id); }
          const host = document.createElement('div');
          host.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none';
          host.innerHTML = markup;
          document.body.appendChild(host);
          const shape = host.querySelector('.node rect, .node polygon, .node path');
          const edge = host.querySelector('.flowchart-link, .edgePaths path');
          const shapeStyle = shape ? getComputedStyle(shape) : null;
          const edgeStyle = edge ? getComputedStyle(edge) : null;
          theme.swatch = {
            fill: shapeStyle && usable(shapeStyle.fill),
            stroke: shapeStyle && usable(shapeStyle.stroke),
            edge: edgeStyle && usable(edgeStyle.stroke)
          };
          host.remove();
        });
        paintThemeSwatches();
      } catch (_) { /* keep the neutral fallback swatch */ }
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }

  // The layers of the page shown, top layer first as draw.io lists them. The eye says which are shown.
  function fillLayersPop() {
    $('layers-list').innerHTML = drawio.layers.map((l) =>
      `<button class="mi" type="button" role="menuitemcheckbox" aria-checked="${l.visible}" data-layer="${esc(l.id)}">`
      + `${icon(l.visible ? 'eye' : 'eye-off')}<span class="mi-name">${esc(l.name)}</span></button>`
    ).reverse().join('');
  }

  // What a draw.io file adds to the canvas: a tab for each page and a button for its layers.
  let pageTabsKey = '';
  function syncDrawioControls() {
    const on = hasPages(docKind);
    const paged = drawio.pages.length > 1;
    const layered = drawio.layers.length > 1;
    canvasEl.dataset.kind = docKind;
    $('btn-expand').hidden = docKind !== 'drawio' || !drawio.compressed;
    $('pagebar').hidden = !on || (!paged && !layered);

    const tabs = $('page-tabs');
    tabs.hidden = !paged;
    $('pagebar-sep').hidden = !paged || !layered;
    // Written again only when the pages or the choice change, so typing doesn't disturb them.
    const key = paged ? state.drawioPage + '\n' + drawio.pages.map((p) => p.name).join('\n') : '';
    if (key !== pageTabsKey) {
      pageTabsKey = key;
      const focused = tabs.contains(document.activeElement);
      tabs.innerHTML = paged ? drawio.pages.map((p, i) =>
        `<button type="button" role="tab" aria-selected="${i === state.drawioPage}" tabindex="${i === state.drawioPage ? 0 : -1}" data-page="${i}">${esc(p.name)}</button>`
      ).join('') : '';
      const current = tabs.children[state.drawioPage];
      if (current) {
        const left = current.offsetLeft - tabs.offsetLeft;
        tabs.scrollLeft = clamp(tabs.scrollLeft, left + current.offsetWidth - tabs.clientWidth, left);
        if (focused) current.focus({ preventScroll: true });
      }
    }

    const shown = drawio.layers.filter((l) => l.visible).length;
    const btn = $('btn-layers');
    btn.hidden = !layered;
    btn.classList.toggle('is-partial', shown < drawio.layers.length);
    $('layers-count').textContent = shown < drawio.layers.length ? `${shown}/${drawio.layers.length}` : String(drawio.layers.length);
    if (pop && pop.el === layersPop) {
      if ($('pagebar').hidden || btn.hidden) closePopover();
      else fillLayersPop();
    }
  }

  // The button on the drawing for how it is drawn, and what it opens. Each engine leaves
  // something else to choose: Mermaid a theme and a layout, PlantUML a theme, Graphviz a
  // layout engine. A draw.io file brings its styling with it, and has its pages and layers
  // below the drawing instead.
  const stylePop = $('pop-style');
  const STYLE_KINDS = {
    mermaid: { tip: 'Mermaid theme and layout', label: 'Mermaid appearance' },
    plantuml: { tip: 'PlantUML theme', label: 'PlantUML theme', icon: 'drop' },
    dot: { tip: 'Graphviz layout engine', label: 'Graphviz layout engine', icon: 'tree' },
    d2: { tip: 'D2 layout engine', label: 'D2 layout engine', icon: 'tree' }
  };
  // The layout a graph is drawn with: its own, if it names one, or else the one chosen here.
  const dotEngineShown = (src) => {
    const own = dotLayout(src);
    return own ? chosen(GRAPHVIZ_ENGINES, own.toLowerCase()) || own : chosen(GRAPHVIZ_ENGINES, state.graphvizEngine);
  };

  function syncStyleButton() {
    const kind = STYLE_KINDS[docKind];
    const btn = $('btn-style');
    const changed = btn.dataset.kind !== docKind;
    btn.hidden = !kind;
    btn.dataset.kind = docKind;
    if (changed && pop && pop.el === stylePop) closePopover();
    if (!kind) return;
    if (changed) {
      btn.dataset.tip = kind.tip;
      stylePop.setAttribute('aria-label', kind.label);
      $('style-swatch').hidden = !!kind.icon;
      $('style-icon').hidden = !kind.icon;
      if (kind.icon) $('style-icon-use').setAttribute('href', '#i-' + kind.icon);
      for (const name of Object.keys(STYLE_KINDS)) $('style-' + name).hidden = name !== docKind;
    }
    const src = code.value;
    const name = docKind === 'plantuml' ? plantumlTheme(src) || 'Theme'
      : docKind === 'dot' ? dotEngineShown(src)
      : docKind === 'd2' ? d2LayoutShown(src)
      : THEME_BY_ID.get(state.theme).label;
    if ($('style-name').textContent !== name) $('style-name').textContent = name;
    if (docKind === 'mermaid') paintSwatch($('style-swatch'), THEME_BY_ID.get(state.theme));
    if (pop && pop.el === stylePop) fillStylePop();
  }

  // PlantUML's themes, as choices: its own look first. Their names come with the engine's themes
  // file, so until that has loaded the list says that it is on its way.
  function fillPlantumlThemes() {
    const grid = $('puml-themes');
    const names = plantumlThemes();
    const now = plantumlTheme(code.value) || '';
    if (!names.length) {
      grid.innerHTML = '<p class="pop-hint">Loading PlantUML’s themes…</p>';
      loadPlantumlThemes().then(
        () => { if (plantumlThemes().length && pop && pop.el === stylePop && docKind === 'plantuml') openPopover(stylePop, $('btn-style'), stylePopOptions); },
        () => { grid.innerHTML = '<p class="pop-hint">PlantUML’s themes could not be loaded.</p>'; }
      );
      return;
    }
    // Written once, and ticked again after that, so the list keeps its place while themes are tried.
    if (grid.dataset.names !== names.join('|')) {
      grid.dataset.names = names.join('|');
      grid.innerHTML = ['', ...names].map((name) =>
        `<button type="button" class="theme-opt is-plain" role="radio" data-name="${esc(name)}"><span>${esc(name || 'Default')}</span></button>`
      ).join('');
    }
    for (const btn of grid.children) btn.setAttribute('aria-checked', String(btn.dataset.name === now));
  }

  // Graphviz's layout engines, as choices, and a note when the graph has chosen for itself.
  function fillDotEngines() {
    const own = dotLayout(code.value);
    const now = own ? own.toLowerCase() : state.graphvizEngine;
    for (const btn of $('dot-engines').children) btn.setAttribute('aria-checked', String(btn.dataset.value === now));
    const note = $('dot-note');
    note.hidden = !own;
    if (own) note.textContent = `This graph sets its own layout (“${own}”) in its source. It overrides the choice here.`;
  }

  function fillD2Layouts() {
    const own = d2Own(code.value).layout;
    const now = own ? own.toLowerCase() : state.d2Layout;
    for (const btn of $('d2-engines').children) btn.setAttribute('aria-checked', String(btn.dataset.value === now));
    const note = $('d2-note');
    note.hidden = !own;
    if (own) note.textContent = `This diagram sets its own layout (“${own}”) in its source. It overrides the choice here.`;
  }

  function fillStylePop() {
    if (docKind === 'plantuml') { fillPlantumlThemes(); return; }
    if (docKind === 'dot') { fillDotEngines(); return; }
    if (docKind === 'd2') { fillD2Layouts(); return; }
    const fromSource = sourceTheme(code.value);
    const note = $('theme-note');
    note.hidden = !fromSource;
    if (fromSource) note.textContent = `This diagram sets its own theme (“${fromSource}”) in its source. It overrides the choice here, and the canvas is as light or dark as that theme.`;
  }
  const stylePopOptions = {
    align: 'end',
    beforeOpen: () => {
      if (docKind === 'mermaid') sampleSwatches();
      fillStylePop();
    },
    // PlantUML's themes are a long list: it opens with the theme in use in the middle of it.
    afterOpen: () => {
      const grid = $('puml-themes');
      const now = docKind === 'plantuml' ? grid.querySelector('[aria-checked="true"]') : null;
      if (now) grid.scrollTop = now.offsetTop - grid.offsetTop - (grid.clientHeight - now.offsetHeight) / 2;
    }
  };

  function syncControls() {
    syncSegs();
    syncStyleButton();
    syncDrawioControls();
    for (const btn of themeGrid.children) {
      btn.hidden = !themeOffered(THEME_BY_ID.get(btn.dataset.theme));
      btn.setAttribute('aria-checked', String(btn.dataset.theme === state.theme));
    }
    $('font-label').textContent = String(state.fontSize);
    $('sw-wrap').setAttribute('aria-checked', String(state.wrap));
    const other = state.uiTheme === 'dark' ? 'light' : 'dark';
    $('theme-icon').setAttribute('href', other === 'light' ? '#i-sun' : '#i-moon');
    $('btn-theme').dataset.tip = `Switch to ${other}`;
    $('btn-theme').setAttribute('aria-label', `Switch to ${other}`);
  }

  function restyleDiagram() {
    syncControls();
    persist();
    renderDiagram();
  }
  // The choice is kept for its own mode. The other mode takes the same design, if there is one.
  function setTheme(id) {
    const mode = themeMode(THEME_BY_ID.get(id));
    state.themes[mode] = id;
    if (THEME_PAIRS[id]) state.themes[mode === 'dark' ? 'light' : 'dark'] = THEME_PAIRS[id];
    restyleDiagram();
  }
  function setEngine(v) { state.engine = v; restyleDiagram(); }
  function setGrid(v) { state.grid = v; applyCanvasLook(); syncControls(); persist(); }
  function setPngScale(v) { state.pngScale = v; updateExportMeta(); syncControls(); persist(); }
  function setExportBg(v) { state.exportBg = v; updateExportMeta(); syncControls(); persist(); }

  // The one light/dark switch. The diagram is drawn again: a Mermaid one in the theme kept for
  // the new mode, a draw.io one in its own light or dark colours.
  function setUiTheme(mode) {
    if (mode === state.uiTheme) return;
    state.uiTheme = mode;
    document.documentElement.setAttribute('data-ui-theme', state.uiTheme);
    restyleDiagram();
  }
  const toggleUiTheme = () => setUiTheme(state.uiTheme === 'dark' ? 'light' : 'dark');

  function setFontSize(size) {
    state.fontSize = clamp(Math.round(size * 2) / 2, FONT_MIN, FONT_MAX);
    applyTypography();
    syncControls();
    persist();
  }

  function toggleWrap() {
    state.wrap = !state.wrap;
    applyTypography();
    syncControls();
    persist();
  }

  /* ============================================================
     TEMPLATE GALLERY
     ============================================================ */
  const tplModal = $('modal-templates');
  const tplGrid = $('tpl-grid');
  const tplSearch = $('tpl-search');
  const tplKinds = $('tpl-kinds');
  const thumbCache = new Map();   // template id -> svg markup (null when it failed)
  let thumbKey = '';
  let thumbGen = 0;
  let tplKind = 'all';            // the engine whose templates are shown, or all of them

  tplKinds.innerHTML = [{ kind: 'all', label: 'All' }, ...TEMPLATE_GROUPS].map((g) =>
    `<button type="button" role="radio" data-kind="${g.kind}">${esc(g.label)} <span class="tpl-count"></span></button>`
  ).join('');

  function paintThumb(id) {
    if (!thumbCache.has(id)) return;
    const box = tplGrid.querySelector(`[data-tpl="${id}"] .tpl-thumb`);
    if (!box) return;
    const made = thumbCache.get(id);
    box.classList.remove('is-loading');
    if (!made) { box.innerHTML = icon('image'); return; }
    // Mermaid gives markup, and keeps the theme's colours in its style: only the width it sets
    // there goes. The draw.io viewer gives an element, whose style says light or dark.
    if (typeof made === 'string') {
      box.innerHTML = made;
      box.querySelector('svg').style.removeProperty('max-width');
    } else {
      box.replaceChildren(made.cloneNode(true));
    }
    const svg = box.querySelector('svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('aria-hidden', 'true');
  }

  // Every engine with the templates the filter leaves it. An engine's name finds all of its own.
  function matchingTemplates() {
    const q = tplSearch.value.trim().toLowerCase();
    return TEMPLATE_GROUPS.map((g) => ({
      ...g,
      list: g.list.filter((t) => !q || `${t.title} ${t.tag} ${t.desc} ${g.label} ${g.kind}`.toLowerCase().includes(q))
    }));
  }

  // The groups on screen: those of the chosen engine, or of every engine, that have a match.
  const shownTemplates = (groups) => groups.filter((g) => g.list.length && (tplKind === 'all' || g.kind === tplKind));

  function renderTemplateGrid() {
    const groups = matchingTemplates();
    const total = groups.reduce((n, g) => n + g.list.length, 0);
    for (const btn of tplKinds.children) {
      const group = groups.find((g) => g.kind === btn.dataset.kind);
      const count = group ? group.list.length : total;
      btn.lastChild.textContent = count;
      btn.setAttribute('aria-checked', String(btn.dataset.kind === tplKind));
      btn.disabled = !count && btn.dataset.kind !== tplKind;
    }
    const shown = shownTemplates(groups);
    if (!shown.length) {
      const chosen = groups.find((g) => g.kind === tplKind);
      tplGrid.innerHTML = `<div class="tpl-none">No ${chosen ? esc(chosen.label) + ' ' : ''}templates match “${esc(tplSearch.value.trim())}”</div>`;
      return;
    }
    // One engine on its own needs no heading: its tab says which it is.
    tplGrid.innerHTML = shown.map((g) =>
      `<section class="tpl-group" data-kind="${g.kind}" aria-label="${esc(g.label)} templates">`
      + (tplKind === 'all' ? `<h3 class="tpl-group-head">${esc(g.label)} <span class="tpl-count">${g.list.length}</span></h3>` : '')
      + '<div class="tpl-cards">'
      + g.list.map((t) =>
        `<button type="button" class="tpl" data-tpl="${t.id}">`
        + '<span class="tpl-thumb is-loading"></span>'
        + `<span class="tpl-meta"><span class="tpl-top"><span class="tpl-title">${esc(t.title)}</span><span class="tpl-tag">${esc(t.tag)}</span></span>`
        + `<span class="tpl-desc">${esc(t.desc)}</span></span></button>`
      ).join('')
      + '</div></section>'
    ).join('');
    for (const g of shown) for (const t of g.list) paintThumb(t.id);
  }

  // Render previews one at a time, the chosen engine's first; closing the gallery, or choosing
  // another engine, cancels whatever is still pending.
  async function loadThumbs() {
    const gen = ++thumbGen;
    const first = TEMPLATE_GROUPS.filter((g) => g.kind === tplKind);
    const rest = TEMPLATE_GROUPS.filter((g) => g.kind !== tplKind);
    for (const t of [...first, ...rest].flatMap((g) => g.list)) {
      if (thumbCache.has(t.id)) continue;
      if (hasPages(t.kind) && t.kind !== 'uml') {
        let drawing = null;
        try {
          await loadDrawio();
          if (gen !== thumbGen) return;
          drawing = drawDrawio(t.kind === 'archimate' ? archimateAsDrawio(t.code) : t.kind === 'bpmn' ? bpmnAsDrawio(t.code) : t.code, 0, state.uiTheme, null).svg;
        } catch (_) { /* the card keeps its placeholder */ }
        if (gen !== thumbGen) return;
        thumbCache.set(t.id, drawing);
        paintThumb(t.id);
        continue;
      }
      if (t.kind === 'plantuml' || t.kind === 'uml') {
        let drawing = null;
        try {
          const dark = state.uiTheme === 'dark';
          // Of a model, the first diagram that shows what is in it: not the one of its packages.
          const pages = t.kind === 'uml' ? readUml(t.code) : null;
          const source = pages ? umlPageSource(pages.find((p) => p.kind !== 'packages') || pages[0]).text.join('\n') : t.code;
          const markup = await drawPlantuml(await loadPlantuml(), source, dark, () => gen !== thumbGen);
          if (!plantumlProblem(markup)) drawing = plantumlSvg(markup, dark);
        } catch (_) { /* the card keeps its placeholder */ }
        if (gen !== thumbGen) return;
        thumbCache.set(t.id, drawing);
        paintThumb(t.id);
        continue;
      }
      if (t.kind === 'd2') {
        let drawing = null;
        try {
          drawing = (await drawD2(await loadD2(), t.code, state.uiTheme === 'dark', () => gen !== thumbGen)).svg || null;
        } catch (_) { /* the card keeps its placeholder */ }
        if (gen !== thumbGen) return;
        thumbCache.set(t.id, drawing);
        paintThumb(t.id);
        continue;
      }
      if (t.kind === 'dot') {
        let drawing = null;
        try {
          drawing = drawDot(await loadGraphviz(), t.code, 'dot', state.uiTheme === 'dark').svg || null;
        } catch (_) { /* the card keeps its placeholder */ }
        if (gen !== thumbGen) return;
        thumbCache.set(t.id, drawing);
        paintThumb(t.id);
        continue;
      }
      if (!hasMermaid) continue;
      const id = `ms-thumb-${gen}-${t.id}`;
      let markup = null;
      try {
        markup = await enqueue(async () => {
          if (gen !== thumbGen) throw CANCELLED;
          applyConfig();
          try { return (await mermaid.render(id, t.code)).svg; }
          finally { cleanupRenderNodes(id); }
        });
      } catch (err) {
        if (err === CANCELLED) return;
      }
      if (gen !== thumbGen) return;
      thumbCache.set(t.id, markup);
      paintThumb(t.id);
    }
  }

  function closeTemplates() {
    thumbGen++;
    closeModal(tplModal);
  }

  function openTemplates() {
    if (modals.length && !startOnly()) return;
    const key = [state.uiTheme, state.theme, state.engine].join('|');
    if (key !== thumbKey) { thumbCache.clear(); thumbKey = key; }
    tplSearch.value = '';
    tplKind = 'all';
    renderTemplateGrid();
    openModal(tplModal, tplSearch, closeTemplates);
    tplGrid.scrollTop = 0;
    loadThumbs();
  }

  async function useTemplate(t) {
    if (!(await confirmDiscard(`Loading the “${t.title}” template`))) return;
    closeTemplates();
    loadDocument(t.code, t.id + KIND_EXT[t.kind || 'mermaid'], null, false);
    code.focus({ preventScroll: true });
    toast(`Loaded “${t.title}”`, 'info');
  }

  tplSearch.addEventListener('input', renderTemplateGrid);
  tplSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const [first] = shownTemplates(matchingTemplates());
      if (first) useTemplate(first.list[0]);
    } else if (e.key === 'ArrowDown') {
      const card = tplGrid.querySelector('.tpl');
      if (card) { e.preventDefault(); card.focus(); }
    }
  });
  tplKinds.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('button[data-kind]') : null;
    if (!btn || btn.dataset.kind === tplKind) return;
    tplKind = btn.dataset.kind;
    renderTemplateGrid();
    tplGrid.scrollTop = 0;
    loadThumbs();
  });
  tplGrid.addEventListener('click', (e) => {
    const card = e.target instanceof Element ? e.target.closest('.tpl') : null;
    const t = card && TEMPLATES.find((x) => x.id === card.dataset.tpl);
    if (t) useTemplate(t);
  });
  $('tpl-close').addEventListener('click', closeTemplates);

  /* ============================================================
     START — what allograph opens with: a template, a file or an empty diagram
     ============================================================ */
  const startModal = $('modal-start');
  const startTemplatesBtn = $('start-templates');
  const startContinueBtn = $('start-continue');
  // True while the start screen is the only dialog open: the gallery, the file picker and a
  // dropped file work from there, and whatever loads a diagram closes it.
  const startOnly = () => modals.length === 1 && modals[0].el === startModal;
  const closeStart = () => closeModal(startModal);

  $('start-templates-note').textContent = `${TEMPLATES.length} ready-made diagrams, for ${TEMPLATE_GROUPS.slice(0, -1).map((g) => g.label).join(', ')} and ${TEMPLATE_GROUPS[TEMPLATE_GROUPS.length - 1].label}.`;
  const START_EMPTY = { mermaid: () => newFile(), plantuml: () => newPlantumlFile(), dot: () => newDotFile(), d2: () => newD2File(), archimate: () => newArchimateFile(), uml: () => newUmlFile(), bpmn: () => newBpmnFile(), drawio: () => newDrawioFile() };
  $('start-kinds').innerHTML = TEMPLATE_GROUPS.map((g) =>
    `<button type="button" class="chip" data-kind="${g.kind}">${esc(g.label)}</button>`
  ).join('');

  // `atOpen` is true when allograph has just opened: what the editor holds then is the draft kept
  // from last time, or the example.
  function openStart(atOpen) {
    if (modals.length) return;
    const kind = kindOf(code.value);
    const example = code.value === DEFAULT_DOC && !isDirty();
    const what = { mermaid: 'A Mermaid diagram', plantuml: 'A PlantUML diagram', dot: 'A Graphviz graph', d2: 'A D2 diagram', archimate: 'An ArchiMate model', uml: 'A UML model', bpmn: 'A BPMN diagram', drawio: 'A draw.io diagram' }[kind];
    $('start-continue-name').textContent = `Continue with ${state.fileName}`;
    $('start-continue-note').textContent = !code.value.trim() ? 'An empty diagram'
      : example ? 'The example diagram'
        : what + (isDirty() ? ', with changes not saved to a file' : atOpen === true ? ', as you left it' : '');
    $('sw-start').setAttribute('aria-checked', String(state.showStart));
    openModal(startModal, example || !code.value.trim() ? startTemplatesBtn : startContinueBtn, closeStart);
  }

  startTemplatesBtn.addEventListener('click', openTemplates);
  $('start-open').addEventListener('click', openFile);
  $('start-kinds').addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('button[data-kind]') : null;
    if (btn) START_EMPTY[btn.dataset.kind]();
  });
  startContinueBtn.addEventListener('click', closeStart);
  $('start-close').addEventListener('click', closeStart);
  $('sw-start').addEventListener('click', () => {
    state.showStart = !state.showStart;
    $('sw-start').setAttribute('aria-checked', String(state.showStart));
    persist();
  });

  /* ============================================================
     ABOUT
     ============================================================ */
  const aboutModal = $('modal-about');
  $('about-version').textContent = 'Version ' + VERSION;
  const closeAbout = () => closeModal(aboutModal);
  function openAbout() {
    if (modals.length) return;
    openModal(aboutModal, $('about-close'), closeAbout);
  }
  // The build puts the licence texts in the page; the sources keep them in files.
  function showLicenses() {
    const own = $('license');
    const others = $('third-party-notices');
    if (!own || !others) { toast('See LICENSE and app/third-party in the project folder', 'info'); return; }
    const text = `allograph\n\n${own.textContent.trim()}\n\n\n${others.textContent.trim()}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  $('about-btn').addEventListener('click', openAbout);
  $('about-close').addEventListener('click', closeAbout);
  $('about-licenses').addEventListener('click', showLicenses);

  /* ============================================================
     COMMANDS & PALETTE
     ============================================================ */
  // What the editor can be told to do. The menus, the command palette and the list of keyboard
  // shortcuts are all written from this list.
  //   title    its name in the palette             menu     its name in a menu, where that is shorter
  //   keys     its keyboard shortcut               when     false: it has no place in this document
  //   enabled  false: it can't run just now        active   a choice: whether it is on (`radio`: one of several)
  //   keep     its menu stays open after it runs   palette  false: the palette leaves it out
  const COMMANDS = [
    { id: 'file.new', group: 'File', title: 'New Mermaid diagram', keys: 'Alt+N', run: newFile },
    { id: 'file.newArchimate', group: 'File', title: 'New ArchiMate model', run: newArchimateFile },
    { id: 'file.newUml', group: 'File', title: 'New UML model', run: newUmlFile },
    { id: 'file.newBpmn', group: 'File', title: 'New BPMN diagram', run: newBpmnFile },
    { id: 'file.newDrawio', group: 'File', title: 'New draw.io diagram', run: newDrawioFile },
    { id: 'file.newPlantuml', group: 'File', title: 'New PlantUML diagram', run: newPlantumlFile },
    { id: 'file.newDot', group: 'File', title: 'New Graphviz graph', run: newDotFile },
    { id: 'file.newD2', group: 'File', title: 'New D2 diagram', run: newD2File },
    { id: 'file.templates', group: 'File', title: 'Browse templates…', menu: 'New from template…', run: openTemplates },
    { id: 'file.open', group: 'File', title: 'Open file…', menu: 'Open…', sub: '.mmd, .puml, .dot, .d2, .md, .archimate, .xmi, .uml, .bpmn, .drawio, .drawio.svg, .drawio.png', keys: 'Mod+O', run: openFile },
    { id: 'file.save', group: 'File', title: 'Save', keys: 'Mod+S', run: saveFile },
    { id: 'file.saveAs', group: 'File', title: 'Save as…', keys: 'Mod+Shift+S', run: saveFileAs },
    { id: 'file.rename', group: 'File', title: 'Rename', menu: 'Rename…', keys: 'F2', run: startRename },
    { id: 'file.revert', group: 'File', title: 'Revert to saved', run: revertFile, enabled: isDirty },
    { id: 'file.toDrawio', group: 'File', title: 'Convert to draw.io', sub: 'Opens this Mermaid diagram as draw.io shapes', run: () => convertToDrawio('dagre'), when: docIsMermaid },
    { id: 'file.toDrawioElk', group: 'File', title: 'Convert to draw.io, laid out by ELK', menu: 'Convert to draw.io (ELK layout)', sub: 'The same, with draw.io’s ELK placing the shapes', run: () => convertToDrawio('elk'), when: docIsMermaid },
    { id: 'file.archimateToDrawio', group: 'File', title: 'Convert the views to draw.io', menu: 'Convert to draw.io', sub: 'Opens each view of this ArchiMate model as a draw.io page', run: modelToDrawio, when: docIsArchimate },
    { id: 'file.bpmnToDrawio', group: 'File', title: 'Convert the diagrams to draw.io', menu: 'Convert to draw.io', sub: 'Opens each diagram of this BPMN file as a draw.io page', run: modelToDrawio, when: docIsBpmn },
    { id: 'file.umlToPlantuml', group: 'File', title: 'Convert the diagram to PlantUML', menu: 'Convert to PlantUML', sub: 'Opens the diagram shown of this UML model as PlantUML source', run: umlToPlantuml, when: docIsUml },
    { id: 'file.toMermaid', group: 'File', title: 'Convert to Mermaid', sub: 'Opens this page as a Mermaid flowchart', run: convertToMermaid, when: docIsDrawio },

    { id: 'export.svg', group: 'Export', title: 'Download SVG', run: exportSvg, enabled: canExport },
    { id: 'export.png', group: 'Export', title: 'Download PNG', run: exportPng, enabled: canExport },
    { id: 'export.copyPng', group: 'Export', title: 'Copy diagram as image', menu: 'Copy as image', run: copyPng, enabled: canExport },
    { id: 'export.copySvg', group: 'Export', title: 'Copy SVG markup', run: copySvg, enabled: canExport },
    { id: 'export.copySource', group: 'Export', title: 'Copy source', run: () => copyText(code.value, 'Source copied') },

    // Undo and redo are the browser's own, so the editor can't tell whether there is anything to undo.
    { id: 'edit.undo', group: 'Edit', title: 'Undo', keys: 'Mod+Z', run: () => editorCommand('undo'), palette: false },
    { id: 'edit.redo', group: 'Edit', title: 'Redo', keys: isMac ? 'Mod+Shift+Z' : 'Mod+Y', run: () => editorCommand('redo'), palette: false },
    { id: 'edit.cut', group: 'Edit', title: 'Cut', keys: 'Mod+X', run: () => editorCommand('cut'), palette: false },
    { id: 'edit.copy', group: 'Edit', title: 'Copy', keys: 'Mod+C', run: () => editorCommand('copy'), palette: false },
    { id: 'edit.paste', group: 'Edit', title: 'Paste', keys: 'Mod+V', run: pasteIntoEditor, palette: false },
    { id: 'edit.selectAll', group: 'Edit', title: 'Select all', keys: 'Mod+A', run: () => { code.focus({ preventScroll: true }); code.select(); }, palette: false },
    { id: 'edit.find', group: 'Edit', title: 'Find in the source', menu: 'Find…', keys: 'Mod+F', run: openFind },
    { id: 'edit.findNext', group: 'Edit', title: 'Find next', keys: 'F3', run: () => (findBar.hidden ? openFind() : runFind(1)) },
    { id: 'edit.findPrev', group: 'Edit', title: 'Find previous', keys: 'Shift+F3', run: () => (findBar.hidden ? openFind() : runFind(-1)) },
    { id: 'edit.comment', group: 'Edit', title: 'Toggle comment', keys: 'Mod+/', run: editorActions.toggleComment },
    { id: 'edit.moveUp', group: 'Edit', title: 'Move line up', keys: 'Alt+Up', run: () => editorActions.moveLines(-1) },
    { id: 'edit.moveDown', group: 'Edit', title: 'Move line down', keys: 'Alt+Down', run: () => editorActions.moveLines(1) },
    { id: 'edit.duplicate', group: 'Edit', title: 'Duplicate line', keys: 'Shift+Alt+Down', run: () => editorActions.duplicateLines(1) },

    ...LAYOUTS.map((l) => ({
      id: 'view.' + l.value, group: 'View', title: 'Layout: ' + l.label, menu: l.label, keys: l.keys,
      run: () => setLayout(l.value), active: () => state.layout === l.value, radio: true
    })),
    { id: 'view.zoomIn', group: 'View', title: 'Zoom in', run: () => zoomBy(1.25), enabled: () => hasDiagram },
    { id: 'view.zoomOut', group: 'View', title: 'Zoom out', run: () => zoomBy(0.8), enabled: () => hasDiagram },
    { id: 'view.actual', group: 'View', title: 'Zoom to 100%', run: zoomActual, enabled: () => hasDiagram },
    { id: 'view.fit', group: 'View', title: 'Zoom to fit', keys: 'Alt+0', run: () => fitView({ cap: 4 }), enabled: () => hasDiagram },
    { id: 'view.uiTheme', group: 'View', title: 'Switch between light and dark', run: toggleUiTheme },
    { id: 'view.light', group: 'View', title: 'Light', run: () => setUiTheme('light'), active: () => state.uiTheme === 'light', radio: true, palette: false },
    { id: 'view.dark', group: 'View', title: 'Dark', run: () => setUiTheme('dark'), active: () => state.uiTheme === 'dark', radio: true, palette: false },
    { id: 'view.wrap', group: 'View', title: 'Toggle word wrap', menu: 'Word wrap', keys: 'Alt+Z', run: toggleWrap, active: () => state.wrap },
    { id: 'view.fontUp', group: 'View', title: 'Increase editor font size', menu: 'Larger', run: () => setFontSize(state.fontSize + 1), enabled: () => state.fontSize < FONT_MAX, keep: true },
    { id: 'view.fontDown', group: 'View', title: 'Decrease editor font size', menu: 'Smaller', run: () => setFontSize(state.fontSize - 1), enabled: () => state.fontSize > FONT_MIN, keep: true },
    { id: 'view.fontReset', group: 'View', title: 'Reset editor font size', menu: 'Reset', run: () => setFontSize(FONT_DEFAULT), enabled: () => state.fontSize !== FONT_DEFAULT, keep: true },
    { id: 'view.palette', group: 'View', title: 'Command palette…', keys: 'Mod+K', run: openPalette, palette: false },

    // For a draw.io file: its pages, and its XML when the pages are stored packed.
    { id: 'drawio.nextPage', group: 'draw.io', title: 'Next page', keys: 'Alt+PageDown', run: () => setDrawioPage(state.drawioPage + 1), when: docHasPages, enabled: () => drawio.pages.length > 1 },
    { id: 'drawio.prevPage', group: 'draw.io', title: 'Previous page', keys: 'Alt+PageUp', run: () => setDrawioPage(state.drawioPage - 1), when: docHasPages, enabled: () => drawio.pages.length > 1 },
    { id: 'drawio.expand', group: 'draw.io', title: 'Expand and indent the XML', sub: 'Unpacks compressed pages so you can edit them', run: expandDrawio, when: docIsDrawio },

    ...THEMES.map((t) => ({
      id: 'theme.' + t.id, group: 'Diagram', title: 'Theme: ' + t.label, menu: t.label, swatch: t,
      run: () => setTheme(t.id), active: () => state.theme === t.id, radio: true, when: () => docIsMermaid() && themeOffered(t)
    })),
    ...MERMAID_LAYOUTS.map((o) => ({
      id: 'engine.' + o.value, group: 'Diagram', title: 'Layout engine: ' + o.label, menu: o.label,
      run: () => setEngine(o.value), active: () => state.engine === o.value, radio: true, when: docIsMermaid
    })),
    ...D2_LAYOUTS.map((o) => ({
      id: 'd2.' + o.value, group: 'Diagram', title: 'D2 layout: ' + o.label, menu: o.label, sub: o.note, note: o.note,
      run: () => setD2Layout(o.value), active: () => state.d2Layout === o.value, radio: true,
      when: () => docIsD2() && !d2Own(code.value).layout
    })),
    {
      id: 'd2.sketch', group: 'Diagram', title: 'D2: draw as a sketch', menu: 'Sketch', run: toggleD2Sketch, active: () => state.d2Sketch,
      when: () => docIsD2() && !d2Own(code.value).sketch
    },
    ...GRAPHVIZ_ENGINES.map((o) => ({
      id: 'graphviz.' + o.value, group: 'Diagram', title: 'Graphviz layout: ' + o.label, menu: o.label, sub: o.note, note: o.note,
      run: () => setGraphvizEngine(o.value), active: () => state.graphvizEngine === o.value, radio: true,
      when: () => kindOf(code.value) === 'dot' && !dotLayout(code.value)
    })),
    ...GRIDS.map((o) => ({ id: 'grid.' + o.value, group: 'Canvas', title: 'Grid: ' + o.label, menu: o.label, run: () => setGrid(o.value), active: () => state.grid === o.value, radio: true })),

    ...TEMPLATE_GROUPS.flatMap((g) => g.list.map((t) => ({
      id: 'template.' + t.id, group: 'Templates', title: 'Template: ' + t.title, sub: `${g.label} · ${t.tag}`, run: () => useTemplate(t)
    }))),

    { id: 'help.start', group: 'Help', title: 'Start screen', sub: 'A template, a file or an empty diagram', run: () => openStart() },
    { id: 'help.keys', group: 'Help', title: 'Keyboard shortcuts', run: openShortcuts },
    { id: 'help.source', group: 'Help', title: 'Source code on GitHub', run: () => window.open($('about-source').href, '_blank', 'noopener') },
    { id: 'help.licenses', group: 'Help', title: 'Licences', run: showLicenses },
    { id: 'help.about', group: 'Help', title: 'About allograph', sub: 'Licence and source code', run: openAbout }
  ];
  const COMMAND_BY_ID = new Map(COMMANDS.map((c) => [c.id, c]));

  // A command as a row of a menu, or nothing where it has no place in this document.
  function cmdRow(id, more) {
    const c = COMMAND_BY_ID.get(id);
    if (c.when && !c.when()) return null;
    return {
      label: c.menu || c.title, keys: c.keys, note: c.note, swatch: c.swatch, run: c.run, keep: c.keep, radio: c.radio,
      checked: c.active ? c.active() : undefined, disabled: !!c.enabled && !c.enabled(), ...more
    };
  }
  const cmdRows = (...ids) => ids.map((id) => (id === '-' ? { sep: true } : cmdRow(id)));
  const chosen = (list, value) => (list.find((o) => o.value === value) || {}).label;

  // The menus of the bar. A row with `items` opens a menu of its own, and says on its line what
  // is chosen in it.
  const MENUS = [
    { label: 'File', items: () => [
      ...cmdRows('file.new', 'file.newPlantuml', 'file.newDot', 'file.newD2', 'file.newArchimate', 'file.newUml', 'file.newBpmn', 'file.newDrawio', 'file.templates', '-', 'file.open', '-', 'file.save', 'file.saveAs', 'file.rename', 'file.revert', '-', 'file.toDrawio', 'file.toDrawioElk', 'file.archimateToDrawio', 'file.bpmnToDrawio', 'file.umlToPlantuml', 'file.toMermaid', '-'),
      { label: 'Export', items: () => [
        cmdRow('export.svg', { note: 'vector' }),
        cmdRow('export.png', { note: diagram.w ? (({ width, height }) => `${width} × ${height}`)(pngPlan(diagram.w, diagram.h)) : '' }),
        ...cmdRows('-', 'export.copyPng', 'export.copySvg', 'export.copySource', '-'),
        { label: 'PNG scale', note: state.pngScale + '×', items: () => [1, 2, 3, 4].map((n) => ({ label: n + '×', checked: state.pngScale === n, radio: true, run: () => setPngScale(n) })) },
        { label: 'Background', note: chosen(EXPORT_BACKGROUNDS, state.exportBg), items: () => EXPORT_BACKGROUNDS.map((o) => ({ label: o.label, checked: state.exportBg === o.value, radio: true, run: () => setExportBg(o.value) })) }
      ] }
    ] },
    { label: 'Edit', items: () => cmdRows(
      'edit.undo', 'edit.redo', '-', 'edit.cut', 'edit.copy', 'edit.paste', 'edit.selectAll', '-',
      'edit.find', 'edit.findNext', 'edit.findPrev', '-',
      'edit.comment', 'edit.moveUp', 'edit.moveDown', 'edit.duplicate', '-', 'drawio.expand'
    ) },
    { label: 'View', items: () => [
      { head: 'Layout' },
      ...cmdRows(...LAYOUTS.map((l) => 'view.' + l.value), '-', 'view.zoomIn', 'view.zoomOut', 'view.actual', 'view.fit', '-'),
      { label: 'Canvas grid', note: chosen(GRIDS, state.grid), items: () => cmdRows(...GRIDS.map((o) => 'grid.' + o.value)) },
      { label: 'Editor text', items: () => [{ head: `Size ${state.fontSize}` }, ...cmdRows('view.fontUp', 'view.fontDown', 'view.fontReset', '-', 'view.wrap')] },
      { label: 'Appearance', note: state.uiTheme === 'dark' ? 'Dark' : 'Light', items: () => cmdRows('view.light', 'view.dark') },
      ...cmdRows('-', 'view.palette')
    ] },
    { label: 'Help', items: () => cmdRows('help.start', 'help.keys', '-', 'help.source', 'help.licenses', '-', 'help.about') }
  ];

  // What belongs to the kind of diagram in the editor: how Mermaid draws, the theme a PlantUML
  // diagram names, how Graphviz lays a graph out, or the pages and layers of a draw.io file. It
  // is on the drawing: a button and tabs there, and these rows in the menu of a right click on
  // it. The menus of the bar stay the same whatever is open, so it is in none of them.
  const diagramRows = () => (docKind === 'd2' ? [
    d2Own(code.value).layout
      ? { label: 'Layout engine', note: `${d2Own(code.value).layout}, set in the diagram`, disabled: true }
      : {
        label: 'Layout engine', note: chosen(D2_LAYOUTS, state.d2Layout),
        items: () => cmdRows(...D2_LAYOUTS.map((o) => 'd2.' + o.value))
      },
    d2Own(code.value).sketch
      ? { label: 'Sketch', note: 'set in the diagram', disabled: true }
      : { label: 'Sketch', checked: state.d2Sketch, run: toggleD2Sketch }
  ] : docKind === 'dot' ? [
    dotLayout(code.value)
      ? { label: 'Layout engine', note: `${dotLayout(code.value)}, set in the graph`, disabled: true }
      : {
        label: 'Layout engine', note: chosen(GRAPHVIZ_ENGINES, state.graphvizEngine),
        items: () => cmdRows(...GRAPHVIZ_ENGINES.map((o) => 'graphviz.' + o.value))
      }
  ] : docKind === 'plantuml' ? [
    {
      label: 'Theme', note: plantumlTheme(code.value) || 'Default', disabled: !plantumlThemes().length,
      items: () => [
        { label: 'Default', checked: !plantumlTheme(code.value), radio: true, run: () => setPlantumlTheme(null) },
        { sep: true },
        ...plantumlThemes().map((name) => ({ label: name, checked: plantumlTheme(code.value) === name, radio: true, run: () => setPlantumlTheme(name) }))
      ]
    }
  ] : docKind === 'archimate' ? [
    ...cmdRows('drawio.nextPage', 'drawio.prevPage', '-'),
    {
      label: 'View', note: (drawio.pages[state.drawioPage] || {}).name, disabled: !drawio.pages.length,
      items: () => drawio.pages.map((p, i) => ({ label: p.name, checked: i === state.drawioPage, radio: true, run: () => setDrawioPage(i) }))
    },
    ...cmdRows('-', 'file.archimateToDrawio')
  ] : docKind === 'uml' ? [
    ...cmdRows('drawio.nextPage', 'drawio.prevPage', '-'),
    {
      label: 'Diagram', note: (drawio.pages[state.drawioPage] || {}).name, disabled: !drawio.pages.length,
      items: () => drawio.pages.map((p, i) => ({ label: p.name, checked: i === state.drawioPage, radio: true, run: () => setDrawioPage(i) }))
    },
    ...cmdRows('-', 'file.umlToPlantuml')
  ] : docKind === 'bpmn' ? [
    ...cmdRows('drawio.nextPage', 'drawio.prevPage', '-'),
    {
      label: 'Diagram', note: (drawio.pages[state.drawioPage] || {}).name, disabled: !drawio.pages.length,
      items: () => drawio.pages.map((p, i) => ({ label: p.name, checked: i === state.drawioPage, radio: true, run: () => setDrawioPage(i) }))
    },
    ...cmdRows('-', 'file.bpmnToDrawio')
  ] : docKind === 'drawio' ? [
    ...cmdRows('drawio.nextPage', 'drawio.prevPage', '-'),
    {
      label: 'Page', note: (drawio.pages[state.drawioPage] || {}).name, disabled: !drawio.pages.length,
      items: () => drawio.pages.map((p, i) => ({ label: p.name, checked: i === state.drawioPage, radio: true, run: () => setDrawioPage(i) }))
    },
    {
      // The top layer first, as draw.io lists them.
      label: 'Layers', note: `${drawio.layers.filter((l) => l.visible).length} of ${drawio.layers.length}`, disabled: !drawio.layers.length,
      items: () => drawio.layers.map((l) => ({ label: l.name, checked: l.visible, keep: true, run: () => toggleLayer(l.id) })).reverse()
    },
    ...cmdRows('-', 'drawio.expand')
  ] : [
    { label: 'Theme', note: THEME_BY_ID.get(state.theme).label, items: () => cmdRows(...THEMES.map((t) => 'theme.' + t.id)) },
    { label: 'Layout engine', note: chosen(MERMAID_LAYOUTS, state.engine), items: () => cmdRows(...MERMAID_LAYOUTS.map((o) => 'engine.' + o.value)) }
  ]);

  // The menu of a right click on the canvas: the view, getting the drawing out, and what its
  // kind of diagram leaves to choose.
  const canvasMenu = () => [
    ...cmdRows('view.fit', 'view.actual', 'view.zoomIn', 'view.zoomOut', '-', 'export.copyPng', 'export.copySvg', '-', 'export.svg', 'export.png', '-'),
    ...diagramRows()
  ];

  // Every keyboard shortcut, in a sheet: those of the commands, and what the canvas and the
  // editor answer to while the keyboard is in them.
  const keysModal = $('modal-keys');
  const closeShortcuts = () => closeModal(keysModal);
  function openShortcuts() {
    if (modals.length) return;
    const groups = new Map();
    const add = (group, title, ...keys) => groups.set(group, [...(groups.get(group) || []), [title, keys]]);
    for (const c of COMMANDS) if (c.keys) add(c.group === 'draw.io' ? 'draw.io pages' : c.group, c.title.replace(/…$/, ''), fmtKeys(c.keys));
    add('View', 'Menu bar', 'F10');
    add('Canvas', 'Pan', 'Drag', '←↑↓→');
    add('Canvas', 'Zoom in and out', 'Scroll', '+', '−');
    add('Canvas', 'Zoom to fit', '0', 'F');
    add('Canvas', 'Zoom to 100%', '1');
    add('Canvas', 'Find a shape’s source', 'Click');
    add('Edit', 'Indent, and take an indent away', 'Tab', fmtKeys('Shift+Tab'));
    $('keys-grid').innerHTML = [...groups].map(([group, list]) =>
      `<section class="keys-group"><h3>${esc(group)}</h3>`
      + list.map(([title, keys]) => `<div class="keys-row"><span>${esc(title)}</span><span>${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span></div>`).join('')
      + '</section>'
    ).join('');
    openModal(keysModal, $('keys-close'), closeShortcuts);
  }
  $('keys-close').addEventListener('click', closeShortcuts);

  function runCommand(id) {
    const c = COMMAND_BY_ID.get(id);
    if (c) c.run();
  }

  // Substring matches rank first; otherwise fall back to an in-order character match.
  const WORD_START = /[\s:/(-]/;
  function fuzzy(query, text) {
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    const at = t.indexOf(q);
    if (at !== -1) {
      const idx = [];
      for (let i = 0; i < q.length; i++) idx.push(at + i);
      return { score: 1000 + (at === 0 || WORD_START.test(t[at - 1]) ? 100 : 0) - at - t.length * 0.2, idx };
    }
    const compact = q.replace(/\s+/g, '');
    if (!compact) return null;
    const idx = [];
    let score = 0;
    let qi = 0;
    let last = -2;
    for (let i = 0; i < t.length && qi < compact.length; i++) {
      if (t[i] !== compact[qi]) continue;
      score += (i === last + 1 ? 12 : 3) + (i === 0 || WORD_START.test(t[i - 1]) ? 9 : 0);
      idx.push(i);
      last = i;
      qi++;
    }
    return qi === compact.length && score >= compact.length * 5 ? { score: score - t.length * 0.2, idx } : null;
  }

  function markMatches(text, idx) {
    if (!idx || !idx.length) return esc(text);
    const hits = new Set(idx);
    let out = '';
    for (let i = 0; i < text.length; i++) out += hits.has(i) ? `<mark>${esc(text[i])}</mark>` : esc(text[i]);
    return out;
  }

  const cmdModal = $('modal-cmd');
  const cmdInput = $('cmd-input');
  const cmdList = $('cmd-list');
  let cmdResults = [];
  let cmdIndex = 0;

  function renderPalette() {
    const q = cmdInput.value.trim();
    // Unasked, the file adds its pages, its layers and its first shapes; a search looks through them all.
    const fromFile = fileCommands();
    const usable = (c) => c.palette !== false && (!c.when || c.when()) && (!c.enabled || c.enabled());
    const available = [...COMMANDS.filter(usable), ...(q ? fromFile : fromFile.slice(0, 60))];
    if (!q) {
      cmdResults = available.map((c) => ({ c, idx: null }));
    } else {
      const scored = [];
      for (const c of available) {
        const m = fuzzy(q, c.title);
        if (m) { scored.push({ c, idx: m.idx, score: m.score }); continue; }
        const alt = fuzzy(q, `${c.group} ${c.sub || ''}`);
        if (alt) scored.push({ c, idx: null, score: alt.score - 600 });
      }
      scored.sort((a, b) => b.score - a.score);
      cmdResults = scored.slice(0, 50);
    }
    cmdIndex = 0;
    if (!cmdResults.length) {
      cmdList.innerHTML = `<div class="cmd-empty">No commands match “${esc(q)}”</div>`;
      cmdInput.removeAttribute('aria-activedescendant');
      return;
    }
    let html = '';
    let group = null;
    cmdResults.forEach(({ c, idx }, i) => {
      if (!q && c.group !== group) {
        group = c.group;
        html += `<div class="cmd-group" role="presentation">${esc(group)}</div>`;
      }
      const sub = c.sub || (q ? c.group : '');
      html += `<button type="button" class="cmd" role="option" id="cmd-opt-${i}" data-i="${i}" tabindex="-1" aria-selected="${i === 0}">`
        + `<span class="cmd-title">${markMatches(c.title, idx)}</span>`
        + (sub ? `<span class="cmd-sub">${esc(sub)}</span>` : '')
        + '<span class="cmd-r">'
        + (c.active && c.active() ? icon('check', 'ic-sm') : '')
        + (c.keys ? `<kbd>${esc(fmtKeys(c.keys))}</kbd>` : '')
        + '</span></button>';
    });
    cmdList.innerHTML = html;
    cmdList.scrollTop = 0;
    cmdInput.setAttribute('aria-activedescendant', 'cmd-opt-0');
  }

  function selectCommand(i, scroll) {
    if (!cmdResults.length) return;
    const prev = $('cmd-opt-' + cmdIndex);
    if (prev) prev.setAttribute('aria-selected', 'false');
    cmdIndex = (i + cmdResults.length) % cmdResults.length;
    const next = $('cmd-opt-' + cmdIndex);
    if (!next) return;
    next.setAttribute('aria-selected', 'true');
    cmdInput.setAttribute('aria-activedescendant', next.id);
    if (scroll) {
      if (cmdIndex === 0) cmdList.scrollTop = 0;
      else next.scrollIntoView({ block: 'nearest' });
    }
  }

  function closePalette() { closeModal(cmdModal); }

  function openPalette() {
    if (modals.length) return;
    cmdInput.value = '';
    renderPalette();
    openModal(cmdModal, cmdInput, closePalette);
  }

  function runSelectedCommand() {
    const hit = cmdResults[cmdIndex];
    if (!hit) return;
    closePalette();
    hit.c.run();
  }

  cmdInput.addEventListener('input', renderPalette);
  cmdInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); selectCommand(cmdIndex + 1, true); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selectCommand(cmdIndex - 1, true); }
    else if (e.key === 'Home' && !cmdInput.value) { e.preventDefault(); selectCommand(0, true); }
    else if (e.key === 'End' && !cmdInput.value) { e.preventDefault(); selectCommand(cmdResults.length - 1, true); }
    else if (e.key === 'Enter') { e.preventDefault(); runSelectedCommand(); }
  });
  cmdList.addEventListener('pointermove', (e) => {
    const row = e.target instanceof Element ? e.target.closest('.cmd') : null;
    if (row && Number(row.dataset.i) !== cmdIndex) selectCommand(Number(row.dataset.i), false);
  });
  cmdList.addEventListener('click', (e) => {
    const row = e.target instanceof Element ? e.target.closest('.cmd') : null;
    if (!row) return;
    cmdIndex = Number(row.dataset.i);
    runSelectedCommand();
  });

  /* ============================================================
     WIRING
     ============================================================ */
  // The titles of the menu bar. The first one takes the Tab key; the arrow keys move along the rest.
  menubarEl.innerHTML = MENUS.map((m, i) =>
    `<button type="button" role="menuitem" aria-haspopup="menu" aria-expanded="false" tabindex="${i ? -1 : 0}">${esc(m.label)}</button>`
  ).join('');
  // The search field sits in the middle of the window while there is room to give the two
  // sides of the bar the same width; in less room it keeps its width and gives up the middle.
  const barSides = [menubarEl.parentNode, $('btn-theme').parentNode];
  const balanceBar = () => {
    const left = barSides[0].offsetWidth;
    barSides[1].style.minWidth = window.innerWidth >= left * 2 + 260 ? left + 'px' : '';
  };
  // Watched as a size, not as a resize of the window: so it is right in the same frame.
  const barWatch = new ResizeObserver(balanceBar);
  barWatch.observe(barSides[0]);
  barWatch.observe(barSides[0].parentNode);
  docBtn.addEventListener('click', startRename);
  // A right click on the canvas: its own menu, in place of the browser's.
  viewportEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    openMenuAt(e.clientX, e.clientY, canvasMenu, 'Canvas');
  });

  bindPopover($('btn-export'), $('pop-export'), { align: 'end', beforeOpen: syncExportPop });
  bindPopover($('btn-text'), $('pop-text'), { align: 'end' });
  bindPopover($('btn-style'), stylePop, stylePopOptions);
  // A PlantUML theme is a line of the source. Writing it takes the keyboard to the editor, so the
  // list is held open through that, and the keyboard goes back to the theme that was chosen.
  $('puml-themes').addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('.theme-opt') : null;
    if (!btn || btn.getAttribute('aria-checked') === 'true') return;
    popHeld = true;
    try { setPlantumlTheme(btn.dataset.name || null); } finally { popHeld = false; }
    if (pop && pop.el === stylePop) { fillPlantumlThemes(); btn.focus({ preventScroll: true }); }
    syncStyleButton();
  });
  $('dot-engines').innerHTML = GRAPHVIZ_ENGINES.map((o) =>
    `<button type="button" class="theme-opt is-plain" role="radio" data-value="${o.value}"><span>${esc(o.label)}</span><span class="opt-note">${esc(o.note)}</span></button>`
  ).join('');
  $('d2-engines').innerHTML = D2_LAYOUTS.map((o) =>
    `<button type="button" class="theme-opt is-plain" role="radio" data-value="${o.value}"><span>${esc(o.label)}</span><span class="opt-note">${esc(o.note)}</span></button>`
  ).join('');
  $('d2-engines').addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('.theme-opt') : null;
    if (btn && btn.dataset.value !== state.d2Layout && !d2Own(code.value).layout) setD2Layout(btn.dataset.value);
  });
  $('dot-engines').addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('.theme-opt') : null;
    if (btn && btn.dataset.value !== state.graphvizEngine) setGraphvizEngine(btn.dataset.value);
  });
  bindPopover($('btn-canvas'), $('pop-canvas'), { align: 'end' });
  bindPopover($('btn-layers'), layersPop, { beforeOpen: fillLayersPop });

  // The pages of a draw.io file are tabs: click one, or move along them with the arrow keys.
  $('page-tabs').addEventListener('click', (e) => {
    const tab = e.target instanceof Element ? e.target.closest('[data-page]') : null;
    if (tab && Number(tab.dataset.page) !== state.drawioPage) setDrawioPage(Number(tab.dataset.page));
  });
  $('page-tabs').addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    setDrawioPage(state.drawioPage + step);
  });
  // A layer is ticked like a checkbox, so its menu stays open.
  $('layers-list').addEventListener('click', async (e) => {
    const item = e.target instanceof Element ? e.target.closest('[data-layer]') : null;
    const layer = item && drawio.layers.find((l) => l.id === item.dataset.layer);
    if (!layer) return;
    await toggleLayer(layer.id);
    // The list was written again: keep the keyboard on the row that was ticked.
    const again = [...$('layers-list').children].find((b) => b.dataset.layer === layer.id);
    if (again && pop && pop.el === layersPop) again.focus({ preventScroll: true });
  });
  $('btn-expand').addEventListener('click', expandDrawio);

  // Menu rows run a command and close the menu.
  for (const el of document.querySelectorAll('.pop')) {
    el.addEventListener('click', (e) => {
      const item = e.target instanceof Element ? e.target.closest('[data-cmd]') : null;
      if (!item || item.disabled) return;
      closePopover();
      runCommand(item.dataset.cmd);
    });
  }

  themeGrid.innerHTML = THEMES.map((t) =>
    `<button type="button" class="theme-opt" role="radio" data-theme="${t.id}"><span class="swatch"></span><span>${esc(t.label)}</span></button>`
  ).join('');
  themeGrid.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('.theme-opt') : null;
    if (btn && btn.dataset.theme !== state.theme) setTheme(btn.dataset.theme);
  });

  buildSeg($('seg-layout'), LAYOUTS, () => state.layout, setLayout);
  buildSeg($('seg-engine'), MERMAID_LAYOUTS, () => state.engine, setEngine);
  buildSeg($('seg-grid'), GRIDS, () => state.grid, setGrid);
  buildSeg($('seg-scale'), [1, 2, 3, 4].map((n) => ({ value: n, label: n + '×' })), () => state.pngScale, setPngScale);
  buildSeg($('seg-bg'), EXPORT_BACKGROUNDS, () => state.exportBg, setExportBg);

  $('cmd-btn').addEventListener('click', openPalette);
  $('empty-open').addEventListener('click', openFile);
  $('empty-templates').addEventListener('click', openTemplates);
  $('btn-save').addEventListener('click', saveFile);
  $('btn-theme').addEventListener('click', toggleUiTheme);
  $('btn-copy-source').addEventListener('click', () => copyText(code.value, 'Source copied'));
  $('font-dec').addEventListener('click', () => setFontSize(state.fontSize - 1));
  $('font-inc').addEventListener('click', () => setFontSize(state.fontSize + 1));
  $('sw-wrap').addEventListener('click', toggleWrap);

  for (const k of document.querySelectorAll('kbd[data-keys]')) k.textContent = fmtKeys(k.dataset.keys);

  /* ---------- Global shortcuts ---------- */
  // Alt shortcuts match on the physical key: on macOS, Option changes the character produced.
  const ALT_SHORTCUTS = {
    Digit1: () => setLayout('split'),
    Digit2: () => setLayout('code'),
    Digit3: () => setLayout('preview'),
    Digit4: () => setLayout('stack'),
    Digit0: () => fitView({ cap: 4 }),
    KeyN: newFile,
    KeyZ: toggleWrap,
    PageDown: () => setDrawioPage(state.drawioPage + 1),
    PageUp: () => setDrawioPage(state.drawioPage - 1)
  };

  window.addEventListener('keydown', (e) => {
    const mod = isMac ? e.metaKey : e.ctrlKey;
    const key = e.key.toLowerCase();

    if (e.key === 'Escape') {
      if (menuStack.length) { closeMenus(); return; }
      if (pop) { closePopover(true); return; }
      const top = modals[modals.length - 1];
      if (top && top.dismiss) top.dismiss();
      return;
    }

    if (mod && !e.altKey && !e.shiftKey && key === 'k') {
      e.preventDefault();
      if (isModalOpen(cmdModal)) closePalette();
      else openPalette();
      return;
    }

    // Never let the browser's own save / open dialogs take over.
    const fileKey = mod && !e.altKey && (key === 's' || (key === 'o' && !e.shiftKey));
    if (fileKey) e.preventDefault();
    // A dialog takes the keys, but the start screen lets Open through.
    if (modals.length && !(startOnly() && fileKey && key === 'o')) return;

    if (fileKey) {
      closePopover();
      closeMenus();
      if (key === 'o') openFile();
      else if (e.shiftKey) saveFileAs();
      else saveFile();
      return;
    }
    // F10 is the way to the menu bar from the keyboard, as it is in desktop applications.
    if (e.key === 'F10' && !mod && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      closePopover();
      if (menuStack.length) closeMenus();
      else (menuAllBtn.offsetParent ? menuAllBtn : menubarEl.firstElementChild).focus();
      return;
    }
    if (e.key === 'F2') { e.preventDefault(); closeMenus(); startRename(); return; }
    // Find, and on to the next or the last match, in place of the browser's own search of the page.
    if (mod && !e.altKey && !e.shiftKey && key === 'f') { e.preventDefault(); closeMenus(); openFind(); return; }
    if (e.key === 'F3') { e.preventDefault(); if (findBar.hidden) openFind(); else runFind(e.shiftKey ? -1 : 1); return; }
    if (e.altKey && !mod && !e.shiftKey && ALT_SHORTCUTS[e.code]) {
      e.preventDefault();
      closePopover();
      closeMenus();
      ALT_SHORTCUTS[e.code]();
    }
  });

  /* ============================================================
     BOOT
     ============================================================ */
  loadState();
  docKind = kindOf(code.value);
  document.documentElement.setAttribute('data-ui-theme', state.uiTheme);
  workspaceEl.dataset.layout = state.layout;
  applyTypography();
  resizerEl.setAttribute('aria-orientation', isStacked() ? 'horizontal' : 'vertical');
  setSplit(state[splitKey()], false);
  applyCanvasLook();
  syncControls();
  renderEditor();
  updateDocMeta();
  applyView();

  code.setSelectionRange(0, 0);

  startMermaid();
  if (docKind !== 'mermaid') renderDiagram();   // a draw.io file or a PlantUML diagram doesn't wait for Mermaid

  code.focus({ preventScroll: true });
  if (state.showStart) openStart(true);
})();
