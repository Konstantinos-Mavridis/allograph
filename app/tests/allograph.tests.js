/* Copyright (C) 2026 Konstantinos Mavridis - SPDX-License-Identifier: AGPL-3.0-only

   Regression tests for the built page, run by app/test-allograph.bat.

   The runner puts this script into the page ahead of the editor's own, once per step. The tests
   use the editor as a person does: they type, press keys, click and read what the page shows.
   Only what leaves the page is replaced: downloads, the clipboard, and the pickers of files and
   folders, which hand over files that are kept in the page.

   test(name, options, step, step, ...)   Each test starts in a fresh page with nothing saved.
                                          The page is reloaded between steps.
     options.saved    the draft and settings found in the browser (an object, or raw text)
     options.before   runs ahead of the editor, to change what it finds
     options.network  what may go on there: nothing, by default
   A step is an async function. It calls check(name, fn) for each thing it checks, so that one
   failure doesn't hide the others. */
(() => {
  'use strict';
  const STORAGE_KEY = 'allograph_state_v1';
  const SOURCES_KEY = 'allograph_sources_v1';
  const tests = [];
  const test = (name, options, ...steps) => tests.push({ name, options, steps });

  // The suites that the tests are run as, each named for what it is about. A test's name starts
  // with its subject and a colon, and the test is in the suite that lists that subject. One whose
  // subject no suite lists is in the last suite, so no test is left out of all of them: give a new
  // subject its place here. On GitHub each suite is a job of its own, and a job that fails says by
  // its name where to look. The runner reads this list from the text of this file, before it
  // starts a browser: keep each suite on a line of its own, written as these are.
  // They take about as long as each other: when one grows much longer than the rest, move a subject.
  const SUITES = [
    { id: 'templates', label: 'Templates', of: ['Templates'] },
    { id: 'files', label: 'Files and models', of: ['Structurizr', 'Descriptions', 'API descriptions', 'UML', 'BPMN', 'ArchiMate', 'DBML', 'Compose', 'Kubernetes', 'Schemas', 'Excalidraw', 'Visio', 'draw.io', 'XML', 'Folder'] },
    { id: 'compare', label: 'Compare, impact and rules', of: ['Compare', 'Impact', 'Rules', 'Review', 'History'] },
    { id: 'convert', label: 'Convert and export', of: ['Convert', 'Export'] },
    { id: 'editor', label: 'The editor', of: [] }
  ];
  const suiteOf = (name) => (SUITES.find((suite) => suite.of.includes(name.split(':')[0])) || SUITES[SUITES.length - 1]).id;

  /* ============================================================
     HELPERS
     ============================================================ */
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const squeeze = (text) => text.replace(/\s+/g, '');
  const show = (v) => { const s = typeof v === 'string' ? `"${v}"` : JSON.stringify(v); return s && s.length > 300 ? s.slice(0, 300) + '...' : s; };
  function ok(value, what) { if (!value) throw new Error(what); }
  function equal(actual, expected, what) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what} is ${show(actual)}, not ${show(expected)}`);
  }
  async function until(fn, what, ms = 20000) {
    const end = performance.now() + ms;
    for (;;) {
      const value = fn();
      if (value) return value;
      if (performance.now() > end) throw new Error(`waited ${ms / 1000} s for ${what}`);
      await wait(10);
    }
  }

  const source = () => $('code').value;
  const drawing = () => $('output').querySelector('svg');
  const liveState = () => $('live').dataset.state;
  const isSettled = () => ['ok', 'error', 'idle'].includes(liveState());
  const panel = () => ($('problem').hidden ? null : `${$('problem-title').textContent}: ${$('problem-body').textContent}`);
  const toasts = () => [...document.querySelectorAll('#toasts .toast')].map((t) => t.textContent);
  const clearToasts = () => document.querySelectorAll('#toasts .toast').forEach((t) => t.remove());
  const said = (re, what = `a message like ${re}`) => until(() => toasts().find((t) => re.test(t)), what);
  const isOpen = (id) => !$(id).hidden;
  const chip = () => $('type-chip').textContent.trim();
  const docName = () => $('doc-name').textContent;
  const isEdited = () => !$('doc-state').hidden;
  const pageTabs = () => [...document.querySelectorAll('#page-tabs button')].map((b) => b.textContent.trim());
  const saved = (key = STORAGE_KEY) => JSON.parse(localStorage.getItem(key));

  // The editor has drawn for the first time: the pill no longer says what the page starts with.
  const ready = () => until(() => $('live-text').textContent !== 'Preview' && isSettled(), 'the first drawing', 60000);
  // Does something that makes the editor draw, and waits for the result of exactly that.
  async function rendered(act, ms = 60000) {
    $('live').dataset.state = 'awaited';
    await act();
    await until(isSettled, 'the drawing', ms);
  }
  // The caret is left at the start: at the end, where setting the text puts it, the canvas of a
  // file with pages would follow it to the last page.
  function enter(text) {
    $('code').value = text;
    $('code').setSelectionRange(0, 0);
    $('code').dispatchEvent(new Event('input', { bubbles: true }));
  }
  const type = (text) => rendered(() => enter(text));
  // Adds to the end of the text, as typing there does: the editor's own undo knows of it.
  const append = (text) => rendered(() => {
    $('code').focus();
    $('code').setSelectionRange(source().length, source().length);
    document.execCommand('insertText', false, text);
  });
  const key = (name, mods = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...mods }));

  function expectLive(what = 'the diagram') {
    ok(liveState() === 'ok', `${what} did not draw: ${panel() || $('live-text').textContent}`);
    equal(panel(), null, `the problem panel for ${what}`);
    ok(drawing() && drawing().getBoundingClientRect().width > 0, `${what} drew nothing`);
  }
  const drawn = (text) => !!drawing() && squeeze(drawing().textContent).includes(squeeze(text));
  // The words in the drawing. draw.io's viewer puts a style sheet in it, under a name that it
  // makes up anew each time.
  function words() {
    const copy = drawing().cloneNode(true);
    for (const style of copy.querySelectorAll('style')) style.remove();
    return squeeze(copy.textContent);
  }

  // Runs a command as a person does from the command palette: by its title, which has to be
  // on offer there.
  async function palette(title) {
    if (!isOpen('modal-cmd')) key('k', { ctrlKey: true });
    await until(() => isOpen('modal-cmd'), 'the command palette');
    $('cmd-input').value = title.replace(/\u2026$/, '');
    $('cmd-input').dispatchEvent(new Event('input', { bubbles: true }));
    await wait(60);
    return [...document.querySelectorAll('#cmd-list .cmd')].find((row) => row.querySelector('.cmd-title').textContent === title) || null;
  }
  async function command(title) {
    const row = await palette(title);
    if (!row) { key('Escape'); throw new Error(`the command "${title}" is not on offer`); }
    row.click();
    await until(() => !isOpen('modal-cmd'), 'the command palette to close');
  }
  async function offers(title) {
    const row = await palette(title);
    key('Escape');
    await until(() => !isOpen('modal-cmd'), 'the command palette to close');
    return !!row;
  }

  // The question that the editor asks before it does what can't be undone, and an answer to it.
  const asked = () => (isOpen('modal-confirm') ? `${$('confirm-title').textContent} | ${$('confirm-body').textContent}` : null);
  const answers = () => [...document.querySelectorAll('#modal-confirm button')].filter((b) => !b.hidden).map((b) => b.textContent.trim());
  function answer(label) {
    const button = [...document.querySelectorAll('#modal-confirm button')].find((b) => !b.hidden && b.textContent.trim() === label);
    ok(button, `the question has no answer "${label}": it has ${answers().join(', ')}`);
    button.click();
  }

  // The question of which diagram is meant, of the several that Markdown holds: what is on offer,
  // each by its title and its kind, and a choice of one of them, counted from 1.
  const offered = () => (isOpen('modal-pick') ? [...document.querySelectorAll('#pick-list .pick-row')].map((row) => [row.querySelector('b').textContent, row.querySelector('.chip').textContent]) : null);
  const choose = (n) => document.querySelector(`#pick-list [data-i="${n - 1}"]`).click();

  /* ---------- What leaves the page ---------- */
  const outbox = [];       // downloads and clipboard writes, as { name, type, blob }
  function catchOutput() {
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.hasAttribute('download')) { click.call(this); return; }
      const name = this.download;
      outbox.push(fetch(this.href).then((r) => r.blob()).then((blob) => ({ name, type: blob.type, blob })));
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (text) => { outbox.push({ name: 'clipboard', type: 'text/plain', blob: new Blob([text]) }); },
      write: async ([item]) => {
        const [kind] = item.types;
        const blob = await item.getType(kind);
        outbox.push({ name: 'clipboard', type: kind, blob });
      }
    } });
  }
  async function output(act, what) {
    outbox.length = 0;
    clearToasts();
    await act();
    await until(() => outbox.length || document.querySelector('#toasts .toast.error'), what);
    if (!outbox.length) throw new Error(`${what} failed: ${toasts().join(' / ')}`);
    const item = await outbox[0];
    return { ...item, text: /image\/png/.test(item.type) ? '' : await item.blob.text() };
  }
  // A row of the Export menu, clicked: the menu is opened first, as that is when it finds out
  // whether there is a drawing to export.
  function exportRow(id) {
    if (!isOpen('pop-export')) $('btn-export').click();
    const row = document.querySelector(`#pop-export [data-cmd="${id}"]`);
    row.click();
    return row;
  }

  function paste(text, from = 0, to = source().length) {
    $('code').focus();
    $('code').setSelectionRange(from, to);
    const data = new DataTransfer();
    data.setData('text/plain', text);
    const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    $('code').dispatchEvent(event);
    // Left alone, the browser puts the text in as it is.
    if (!event.defaultPrevented) document.execCommand('insertText', false, text.replace(/\r\n?/g, '\n'));
    return event.defaultPrevented;
  }
  function giveFile(name, content) {
    const data = new DataTransfer();
    data.items.add(new File([content], name));
    $('file-input').files = data.files;
    $('file-input').dispatchEvent(new Event('change'));
  }

  /* ---------- Files and folders, kept in the page ---------- */
  const bytesOf = (content) => (typeof content === 'string' ? new TextEncoder().encode(content) : content);
  // A file as a picker hands one over. What Save writes to it can be read back, and `change`
  // is another program writing to it.
  function diskFile(name, content) {
    let bytes = bytesOf(content);
    let modified = Date.now() - 600000;
    const file = {
      bytes: () => bytes,
      text: (encoding = 'utf-8') => new TextDecoder(encoding).decode(bytes),
      change(next) { bytes = bytesOf(next); modified += 5000; },
      handle: {
        kind: 'file', name,
        getFile: async () => new File([bytes], name, { lastModified: modified }),
        createWritable: async () => {
          const parts = [];
          return {
            write: async (data) => { parts.push(data); },
            close: async () => { bytes = new Uint8Array(await new Blob(parts).arrayBuffer()); modified += 1000; }
          };
        }
      }
    };
    return file;
  }
  // A folder as the picker of folders hands one over: of files, and of folders made the same way.
  const diskFolder = (name, ...inside) => ({
    kind: 'directory', name,
    entries: async function* entries() { for (const one of inside) yield [(one.handle || one).name, one.handle || one]; }
  });
  // Opens a file through the editor's own Open, with the picker handing this one over.
  async function openFile(file) {
    window.showOpenFilePicker = async () => [file.handle];
    $('live').dataset.state = 'awaited';
    key('o', { ctrlKey: true });
    await until(() => docName() === file.handle.name && isSettled(), `${file.handle.name} to open`, 60000);
  }
  const save = () => { clearToasts(); key('s', { ctrlKey: true }); };

  // Text in an encoding with one byte to a character, as a program that writes it would give it.
  function oneByte(text, encoding) {
    const reader = new TextDecoder(encoding);
    const table = new Map();
    for (let byte = 0; byte < 256; byte++) table.set(reader.decode(Uint8Array.of(byte)), byte);
    return Uint8Array.from([...text].map((ch) => table.get(ch)));
  }
  function utf16(text, little) {
    const bytes = new Uint8Array(2 + text.length * 2);
    const view = new DataView(bytes.buffer);
    view.setUint16(0, 0xfeff, little);
    for (let i = 0; i < text.length; i++) view.setUint16(2 + i * 2, text.charCodeAt(i), little);
    return bytes;
  }
  // A ZIP with its files stored as they are, which is all that a .vsdx needs to be one.
  function zip(files) {
    const encoder = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    for (const [name, text] of files) {
      const data = typeof text === 'string' ? encoder.encode(text) : text;
      const label = encoder.encode(name);
      const local = new Uint8Array(30 + label.length);
      const head = new DataView(local.buffer);
      head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true);
      head.setUint32(18, data.length, true); head.setUint32(22, data.length, true); head.setUint16(26, label.length, true);
      local.set(label, 30);
      const entry = new Uint8Array(46 + label.length);
      const line = new DataView(entry.buffer);
      line.setUint32(0, 0x02014b50, true); line.setUint16(4, 20, true); line.setUint16(6, 20, true);
      line.setUint32(20, data.length, true); line.setUint32(24, data.length, true); line.setUint16(28, label.length, true); line.setUint32(42, offset, true);
      entry.set(label, 46);
      parts.push(local, data);
      central.push(entry);
      offset += local.length + data.length;
    }
    const end = new Uint8Array(22);
    const tail = new DataView(end.buffer);
    tail.setUint32(0, 0x06054b50, true); tail.setUint16(8, files.length, true); tail.setUint16(10, files.length, true);
    tail.setUint32(12, central.reduce((n, entry) => n + entry.length, 0), true); tail.setUint32(16, offset, true);
    const all = [...parts, ...central, end];
    const whole = new Uint8Array(all.reduce((n, part) => n + part.length, 0));
    let at = 0;
    for (const part of all) { whole.set(part, at); at += part.length; }
    return whole;
  }

  const FLOW = 'flowchart LR\n  %% a comment that only the source has\n  user([Customer]) -->|orders| api[Order API]\n  subgraph store [Storage]\n    direction TB\n    db[(Orders)]\n    cache[(Cache)]\n  end\n  api --> db\n  api -.-> cache\n  classDef hot fill:#fde68a,stroke:#b45309\n  class api hot\n';
  const FENCE = '`'.repeat(3);
  // A small draw.io file with one shape, whose first line names an encoding.
  const boxFile = (declared, label) => `<?xml version="1.0" encoding=${declared}?>\n<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="${label}" style="rounded=1;" vertex="1" parent="1"><mxGeometry x="20" y="20" width="160" height="40" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>\n`;
  const labelOf = (xml) => (/value="([^"]*)" style/.exec(xml) || [])[1];

  /* ============================================================
     TEMPLATES
     ============================================================ */
  // Every template of a kind is opened from the gallery and has to draw. The gallery says which
  // templates there are, so one that is added is tested without being named here.
  const TEMPLATE_COUNTS = { mermaid: 39, plantuml: 12, dot: 7, d2: 5, archimate: 4, uml: 4, bpmn: 4, openapi: 2, asyncapi: 2, structurizr: 2, dbml: 2, compose: 2, kubernetes: 1, jsonschema: 1, xsd: 1, excalidraw: 1, drawio: 8 };
  async function gallery() {
    await command('Browse templates\u2026');
    await until(() => isOpen('modal-templates') && document.querySelector('#tpl-grid .tpl'), 'the gallery');
  }
  const cardsOf = (kind) => [...document.querySelectorAll(`#tpl-grid .tpl-group[data-kind="${kind}"] .tpl`)].map((card) => card.dataset.tpl);
  // A click on a template picks it, and it is used from beside the others. In a narrow window
  // there is no room beside them, and the click uses it.
  async function openTemplate(id) {
    await gallery();
    $('live').dataset.state = 'awaited';
    document.querySelector(`#tpl-grid [data-tpl="${id}"]`).click();
    if (isOpen('modal-templates') && !asked()) $('tpl-use').click();
    await until(() => asked() || docName().startsWith(`${id}.`), `the template ${id}`);
    if (asked()) answer('Discard changes');
    await until(() => docName().startsWith(`${id}.`) && isSettled(), `the template ${id} to draw`, 90000);
  }
  for (const [kind, count] of Object.entries(TEMPLATE_COUNTS)) {
    test(`Templates: ${kind}, all ${count} draw`, {}, async (check) => {
      await ready();
      let ids = [];
      const types = new Set();   // what Mermaid takes each of its templates for
      await check('the gallery has them', async () => {
        await gallery();
        ids = cardsOf(kind);
        $('tpl-close').click();
        equal(ids.length, count, `the number of ${kind} templates`);
      });
      for (const id of ids) {
        await check(id, async () => {
          await openTemplate(id);
          expectLive(id);
          ok(!/^(?:Unknown|XML|Empty)$/.test(chip()), `the editor takes ${id} for "${chip()}"`);
          ok(drawing().querySelectorAll('*').length > 5, `${id} drew next to nothing`);
          ok(!isEdited(), `${id} counts as edited as soon as it is opened`);
          if (kind === 'mermaid') types.add(window.mermaid.detectType(source()));
        });
      }
      if (kind === 'mermaid') {
        await check('there is one for every diagram type that the engine has', async () => {
          // What the engine registers that is no diagram to start from: its pictures of an error
          // and of front matter with nothing after it, the one of its version number, and a
          // flowchart for a layout that is an add-on, which allograph does not carry.
          const none = ['error', '---', 'info', 'flowchart-elk'];
          const all = window.mermaid.getRegisteredDiagramsMetadata().map((diagram) => diagram.id).filter((id) => !none.includes(id));
          ok(all.length >= 39, `the engine says it has ${show(all)}`);
          equal(all.filter((id) => !types.has(id)), [], 'the diagram types that have no template');
        });
      }
    });
  }

  // What stands beside the templates of the one that is picked.
  const picked = () => (document.querySelector('#tpl-grid .tpl.is-picked') || { dataset: {} }).dataset.tpl || null;
  const facts = () => Object.fromEntries([...document.querySelectorAll('#tpl-detail .tpl-facts div')].map((row) => [row.querySelector('dt').textContent, row.querySelector('dd').textContent.trim()]));
  async function searchTemplates(text) {
    $('tpl-search').value = text;
    $('tpl-search').dispatchEvent(new Event('input', { bubbles: true }));
    await wait(60);
  }
  test('Templates: one is looked at before it is used', {}, async (check) => {
    await ready();
    await type('flowchart LR\n  Mine --> Kept');
    await check('the kinds stand in a list, each with how many templates it has', async () => {
      await gallery();
      const rail = [...document.querySelectorAll('#tpl-kinds button')].map((b) => [b.dataset.kind, Number(b.querySelector('.tpl-count').textContent)]);
      equal(rail[0], ['all', Object.values(TEMPLATE_COUNTS).reduce((a, b) => a + b, 0)], 'the first of the list');
      equal(Object.fromEntries(rail.slice(1)), TEMPLATE_COUNTS, 'the kinds and their templates');
      equal([...document.querySelectorAll('#tpl-kinds .tpl-rail-head')].map((el) => el.textContent), ['Diagrams as code', 'Models and files'], 'what the list is divided into');
      ok(/^\d+ ready-made diagrams of 17 kinds\. Pick one to see it larger/.test($('tpl-lead').textContent), `the line under the heading says ${show($('tpl-lead').textContent)}`);
    });
    await check('the first template is picked, and a click picks another without using it', async () => {
      equal(picked(), cardsOf('mermaid')[0], 'the template that is picked when the window opens');
      document.querySelector('#tpl-grid [data-tpl="uml-shop"]').click();
      equal([picked(), isOpen('modal-templates'), source()], ['uml-shop', true, 'flowchart LR\n  Mine --> Kept'], 'what is picked, that the window is open, and the document');
      equal($('tpl-detail').querySelector('h3').textContent, 'Online Shop', 'the name of the picked template');
      equal(facts(), { Kind: 'UML', 'Drawn by': 'PlantUML', 'Opens as': 'uml-shop.xmi', Holds: '215 lines \u00b7 6 diagrams' }, 'what is said of it');
      ok(/^<\?xml|^<xmi:XMI|^<uml:Model/.test($('tpl-detail').querySelector('.tpl-source pre').textContent), `its text starts with ${show($('tpl-detail').querySelector('.tpl-source pre').textContent.slice(0, 40))}`);
      await until(() => $('tpl-detail').querySelector('.tpl-large svg'), 'its drawing, large', 60000);
      ok(/has changes that are not saved to a file/.test($('tpl-detail').querySelector('.tpl-detail-foot p').textContent), 'that the document has changes which are not saved is not said');
    });
    await check('a kind shows its own templates, and says what a file of it is', async () => {
      document.querySelector('#tpl-kinds [data-kind="structurizr"]').click();
      equal([[...document.querySelectorAll('#tpl-grid .tpl')].map((card) => card.dataset.tpl), picked()], [['structurizr-shop', 'structurizr-landscape'], 'structurizr-shop'], 'the templates shown, and the one picked');
      ok(/^C4 workspaces in Structurizr/.test(document.querySelector('#tpl-grid .tpl-group-about').textContent), 'what a Structurizr file is, above its templates');
      equal(facts().Holds, '37 lines \u00b7 3 diagrams', 'what the picked workspace holds');
      document.querySelector('#tpl-kinds [data-kind="all"]').click();
    });
    await check('a search picks its first match and marks what it found', async () => {
      await searchTemplates('insurance');
      equal([$('tpl-lead').textContent, picked()], ['1 template of 97 matches \u201cinsurance\u201d.', 'structurizr-landscape'], 'the line under the heading, and what is picked');
      equal([...document.querySelectorAll('#tpl-grid mark')].map((mark) => mark.textContent), ['Insurance'], 'what is marked');
      ok(document.querySelector('#tpl-kinds [data-kind="mermaid"]').disabled && !document.querySelector('#tpl-kinds [data-kind="structurizr"]').disabled, 'the kinds with no match can be chosen, or the one with a match cannot');
      await searchTemplates('zzzz');
      equal([$('tpl-lead').textContent, picked(), $('tpl-detail').textContent.trim()], ['None of the 97 templates matches \u201czzzz\u201d.', null, 'No template is picked.'], 'what is said where nothing matches');
    });
    await check('the keys go from the search to the cards and through them', async () => {
      await searchTemplates('');
      $('tpl-search').focus();
      const press = (name) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
      press('ArrowDown');
      const [first, second] = cardsOf('mermaid');
      equal(document.activeElement.dataset.tpl, first, 'where the down key leads from the search');
      press('ArrowRight');
      equal([document.activeElement.dataset.tpl, picked()], [second, second], 'the card to the right, which is picked as the keys reach it');
      press('ArrowLeft');
      press('ArrowUp');
      equal(document.activeElement.id, 'tpl-search', 'where the up key leads from the first row');
    });
    await check('Enter in the search, the button and a double click each use the picked template', async () => {
      await searchTemplates('insurance');
      $('live').dataset.state = 'awaited';
      $('tpl-search').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await until(asked, 'the question about the changes that are not saved');
      answer('Discard changes');
      await until(() => docName() === 'structurizr-landscape.dsl' && isSettled(), 'the template that the search found', 60000);
      ok(!isOpen('modal-templates'), 'the window stayed open');
      await gallery();
      document.querySelector('#tpl-grid [data-tpl="graphviz-pipeline"]').click();
      ok(/^It opens as a new document, in place of \u201cstructurizr-landscape\.dsl\u201d\.$/.test($('tpl-detail').querySelector('.tpl-detail-foot p').textContent), `under a document with no changes it says ${show($('tpl-detail').querySelector('.tpl-detail-foot p').textContent)}`);
      $('live').dataset.state = 'awaited';
      $('tpl-use').click();
      await until(() => docName() === 'graphviz-pipeline.dot' && isSettled(), 'the template that the button uses', 60000);
      await gallery();
      $('live').dataset.state = 'awaited';
      document.querySelector('#tpl-grid [data-tpl="sequence"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await until(() => docName() === 'sequence.mmd' && isSettled(), 'the template that was double-clicked', 60000);
    });
  });

  /* ============================================================
     EXPORT
     ============================================================ */
  test('Export: never an older drawing', {}, async (check) => {
    await ready();
    await type('flowchart LR\n  First --> Second');
    const rows = () => [...document.querySelectorAll('#pop-export [data-cmd^="export."]')].filter((row) => row.dataset.cmd !== 'export.copySource');
    await check('a drawing that is current is copied', async () => {
      const copy = await output(() => exportRow('export.copySvg'), 'the copy');
      ok(copy.text.includes('Second'), 'the copy is not of the drawing');
    });
    await check('with an error in the text, nothing is exported, and the menu says why', async () => {
      await type('flowchart LR\n  First --> Changed[Broken');
      equal(liveState(), 'error', 'the state of the drawing');
      ok(drawn('Second'), 'the last drawing that worked is no longer shown');
      $('btn-export').click();
      ok(rows().length >= 4 && rows().every((row) => row.disabled), 'a row of the Export menu can still be clicked');
      ok(/before the error on line 2/.test($('ex-note').textContent) && !$('ex-note').hidden, `the note says "${$('ex-note').textContent}"`);
      outbox.length = 0;
      exportRow('export.copySvg');
      exportRow('export.svg');
      await wait(400);
      equal(outbox.length, 0, 'how many things left the page');
      key('Escape');
    });
    await check('a change that is still being drawn is waited for', async () => {
      await type('flowchart LR\n  First --> Second');
      enter('flowchart LR\n  First --> Third');
      const copy = await output(() => exportRow('export.copySvg'), 'the copy');
      ok(copy.text.includes('Third') && !copy.text.includes('Second'), 'the copy is of the drawing before the change');
      const file = await output(() => exportRow('export.svg'), 'the download');
      equal(file.name, 'diagram.svg', 'the name of the download');
      ok(file.text.includes('Third'), 'the download is not of the drawing');
    });
    await check('an error typed just before is not exported either', async () => {
      await until(isSettled, 'the drawing');
      outbox.length = 0;
      clearToasts();
      enter('flowchart LR\n  First --> Fourth[Broken');
      exportRow('export.copySvg');
      await said(/before the error on line 2.*copy/);
      equal(outbox.length, 0, 'how many things left the page');
    });
  });

  // The dialog of a diagram as text, opened from the palette: the lines that it shows.
  const textShown = () => $('text-out').textContent;
  const textNotes = () => [...$('text-notes').children].map((note) => note.textContent);
  const textChoice = (id) => ($(id).querySelector('[aria-checked="true"]') || { textContent: '' }).textContent;
  const textSize = () => (/^(\d+) columns? \u00d7 (\d+) lines?$/.exec($('text-size').textContent) || []).slice(1).map(Number);
  async function asText(what) {
    clearToasts();
    await command('Diagram as text\u2026');
    await until(() => isOpen('modal-text') || toasts().length, `the text of ${what}`, 60000);
    ok(isOpen('modal-text'), `${what} has no text: ${toasts().join(' / ')}`);
    return textShown().split('\n');
  }
  // A choice of the dialog, clicked, and the lines that come of it.
  async function textPick(id, label) {
    const before = textShown();
    const button = [...$(id).children].find((b) => b.textContent === label);
    ok(button, `the dialog has no choice "${label}"`);
    if (button.getAttribute('aria-checked') !== 'true') {
      button.click();
      await until(() => textShown() !== before, `the text with ${label}`);
    }
    return textShown().split('\n');
  }
  async function closeText() {
    $('text-close').click();
    await until(() => !isOpen('modal-text'), 'the dialog of the text to close');
  }

  test('Export: a diagram as text', {}, async (check) => {
    await ready();
    const CHART = 'flowchart LR\n  web[Web App] -->|places orders| api(Order API)\n  api -.-> db[(Orders)]\n';
    await check('Mermaid draws its own diagram in characters, in box drawing or in ASCII', async () => {
      await type(CHART);
      expectLive('the flowchart');
      await asText('the flowchart');
      const boxes = await textPick('seg-text-chars', 'Box drawing');
      equal(boxes.length, 3, 'how many lines the text has');
      ok(/^\u2502 Web App \u251c\u2500+ places orders \u2500+\u25ba\u2502 Order API \u251c\u2504+\u25ba\u2502 Orders \u2502$/.test(boxes[1]), `the line with the names is ${show(boxes[1])}`);
      equal(textSize(), [61, 3], 'the size that the dialog says');
      ok(/^Mermaid\u2019s own drawing of this diagram in characters/.test($('text-sum').textContent), `the dialog says ${show($('text-sum').textContent)}`);
      ok($('text-flow').hidden && $('text-notes').hidden, 'a diagram of Mermaid is offered a flow, or told of something left out');
      equal(await textPick('seg-text-chars', 'ASCII'), [
        '+---------+                     +-----------+      +========+',
        '| Web App +--- places orders -->| Order API +.....>| Orders |',
        '+---------+                     +-----------+      +========+'
      ], 'the text in ASCII');
      await until(() => saved().textChars === 'ascii', 'the characters to be kept for the next time');
    });
    await check('it is copied and downloaded as it is shown, and the document stays', async () => {
      const copy = await output(() => $('text-copy').click(), 'the copy');
      equal(copy.text, textShown(), 'the copy');
      const file = await output(() => $('text-save').click(), 'the download');
      equal([file.name, file.text], ['diagram.txt', textShown() + '\n'], 'the download');
      ok(/^text\/plain/.test(file.type), `the download is ${file.type}`);
      await textPick('seg-text-chars', 'Box drawing');
      key('Escape');
      await until(() => !isOpen('modal-text'), 'Escape to close the dialog');
      equal([source(), chip()], [CHART, 'Flowchart'], 'the document after it');
    });
    await check('what Mermaid leaves out of a text, it says', async () => {
      await type('architecture-beta\n  group api(cloud)[API]\n  service db(database)[Database] in api\n  service server(server)[Server] in api\n  db:L -- R:server\n');
      const lines = await asText('the architecture diagram');
      ok(lines.some((line) => line.includes('Database')) && lines.some((line) => line.includes('Server')), `the text:\n${lines.join('\n')}`);
      ok(!$('text-notes').hidden && textNotes().some((note) => /no service and group icons/.test(note)), `the notes are ${show(textNotes())}`);
      await closeText();
    });
    await check('D2 draws its own, laid out by ELK whatever the diagram names', async () => {
      await type('vars: {\n  d2-config: {\n    layout-engine: dagre\n  }\n}\ndirection: right\nshop: Web shop {\n  web: Storefront\n  api: Order API\n  web -> api: JSON\n}\nshop.api -> pay: charges\n');
      expectLive('the D2 diagram');
      const text = (await asText('the D2 diagram')).join('\n');
      ok(/Storefront/.test(text) && /Order API/.test(text) && /Web shop/.test(text), `the names:\n${text}`);
      ok(/\u2500JSON\u2500+\u25b6/.test(text) && /\u2500charges\u2500+\u25b6/.test(text), `the lines with their words and their heads:\n${text}`);
      ok(/^D2\u2019s own drawing/.test($('text-sum').textContent) && textNotes().some((note) => /ELK/.test(note)) && $('text-flow').hidden, `the dialog says ${show($('text-sum').textContent)}, ${show(textNotes())}`);
      const plain = (await textPick('seg-text-chars', 'ASCII')).join('\n');
      ok(/^[\x20-\x7e\n]*$/.test(plain) && /-JSON-+>/.test(plain), `the text in ASCII:\n${plain}`);
      await textPick('seg-text-chars', 'Box drawing');
      await closeText();
    });
    await check('of another kind it draws what the file holds, the way that is narrower', async () => {
      await type([
        'digraph {', '  subgraph cluster_shop {', '    label="Shop"', '    web [label="Web App"]', '    api [label="Order API"]', '  }',
        '  db [label="Orders" shape=cylinder]', '  web -> api [label="places orders"]', '  api -> db [style=dashed]', '}', ''
      ].join('\n'));
      expectLive('the graph');
      const down = (await asText('the graph')).join('\n');
      ok(/^What this Graphviz graph holds, drawn in characters: 3 components in 1 group, 2 dependencies\. It is the flowchart of Convert to Mermaid, not the picture/.test($('text-sum').textContent), `the dialog says ${show($('text-sum').textContent)}`);
      equal([$('text-flow').hidden, textChoice('seg-text-flow')], [false, 'Down'], 'the flow that it starts with');
      ok(/\u2500 Shop \u2500/.test(down) && /\u2502 Web App \u2502/.test(down) && /places orders/.test(down) && /\u2502 Orders \u2502/.test(down), `the text:\n${down}`);
      const [narrow] = textSize();
      const across = (await textPick('seg-text-flow', 'Across')).join('\n');
      ok(textSize()[0] > narrow && /\u2502 Web App \u251c\u2500+ places orders \u2500+\u25ba\u2502 Order API \u251c/.test(across), `across it is ${textSize()[0]} columns, and down ${narrow}:\n${across}`);
      await closeText();
      equal(chip(), 'Graphviz', 'the document after it');
    });
    await check('a diagram with no components says so, and one with an error is not drawn as text', async () => {
      await type('@startmindmap\n* Shop\n** Catalogue\n** Orders\n@endmindmap\n');
      expectLive('the mind map');
      clearToasts();
      await command('Diagram as text\u2026');
      await said(/^This PlantUML diagram has no components and dependencies, which is what a drawing of it in text would show$/);
      ok(!isOpen('modal-text'), 'the dialog opened with nothing to show');
      // The canvas keeps the last drawing that worked, which is of the text before the error.
      await type(CHART);
      await type('flowchart LR\n  First --> Changed[Broken');
      equal(liveState(), 'error', 'the state of the drawing');
      ok(exportRow('export.text').disabled, 'the row of the Export menu can be clicked');
      await wait(300);
      ok(!isOpen('modal-text'), 'the text of a diagram with an error is shown');
      key('Escape');
    });
  });

  /* ============================================================
     CONVERSIONS
     ============================================================ */
  // To draw.io and back. `change` is what another program does to the file in between.
  async function toDrawio() {
    $('live').dataset.state = 'awaited';
    await command('Convert to draw.io');
    await until(() => source().startsWith('<mxfile') && isSettled(), 'the draw.io file', 90000);
    return source();
  }
  async function toMermaid() {
    clearToasts();
    $('live').dataset.state = 'awaited';
    await command('Convert to Mermaid');
    await until(() => !source().startsWith('<') && isSettled(), 'the Mermaid diagram', 90000);
    return source();
  }
  test('Convert: draw.io back to Mermaid keeps what was changed', {}, async (check) => {
    await ready();
    await type(FLOW);
    const file = await toDrawio();
    await check('shapes that nobody touched give the source kept in the file', async () => {
      ok(file.includes('mermaidData='), 'the file does not keep its Mermaid source');
      equal(await toMermaid(), FLOW, 'the Mermaid');
      ok(toasts().some((t) => /the Mermaid source kept in the file$/.test(t)), `it said ${show(toasts())}`);
    });
    await check('a label that was changed is written into the kept source', async () => {
      await type(file.replace('label="Order API"', 'label="Orders service"'));
      equal(await toMermaid(), FLOW.replace('api[Order API]', 'api[Orders service]'), 'the Mermaid');
      ok(toasts().some((t) => /with the label that was changed in the drawing/.test(t)), `it said ${show(toasts())}`);
      expectLive('the Mermaid with the new label');
    });
    await check('a label that needs quotes gets them', async () => {
      await type(file.replace('label="Order API"', 'label="Orders (v2) &amp;quot;new&amp;quot;"'));
      ok((await toMermaid()).includes('api["Orders (v2) #quot;new#quot;"]'), `the Mermaid is ${show(source())}`);
      expectLive('the Mermaid with the quoted label');
    });
    await check('three labels at once, on a shape, a line and a group', async () => {
      await type(file.replace('label="Order API"', 'label="Orders service"').replace('label="Cache"', 'label="Redis"').replace('label="orders"', 'label="buys"'));
      const text = await toMermaid();
      ok(text.includes('-->|buys| api[Orders service]') && text.includes('cache[(Redis)]') && text.includes('%% a comment'), `the Mermaid is ${show(text)}`);
      ok(toasts().some((t) => /with the 3 labels that were changed/.test(t)), `it said ${show(toasts())}`);
    });
    await check('a shape that was moved changes nothing', async () => {
      let n = 0;
      const moved = file.replace(/<mxGeometry\b[^>]*\bx="([\d.]+)"/g, (all, x) => (n++ === 2 ? all.replace(`x="${x}"`, `x="${Number(x) + 37}"`) : all));
      ok(moved !== file, 'the test moved nothing');
      await type(moved);
      equal(await toMermaid(), FLOW, 'the Mermaid');
    });
    await check('a shape that was taken out gives a flowchart of the drawing, and says so', async () => {
      const without = file.replace(/<UserObject label="Cache"[\s\S]*?<\/UserObject>\s*/, '').replace(/<UserObject label=""[^>]*mermaidId="e:api-&gt;cache#0"[\s\S]*?<\/UserObject>\s*/, '');
      ok(without !== file, 'the test took nothing out');
      await type(without);
      const text = await toMermaid();
      ok(/^flowchart LR\n {2}Customer\(\["Customer"\]\)/.test(text) && !text.includes('Cache') && !text.includes('%% a comment'), `the Mermaid is ${show(text)}`);
      ok(toasts().some((t) => /no longer matches its shapes/.test(t)), `it said ${show(toasts())}`);
      expectLive('the flowchart of the drawing');
    });
    // The names that draw.io's converter gives its shapes, and what it notes of how it made
    // them, can be gone: another program wrote the file anew, or someone tidied it.
    const noNames = (text) => text.replace(/ mermaidId="[^"]*"/g, '');
    const noMarks = (text) => text.replace(/ mermaid(?:Id|BaseStyle|BaseValue)="[^"]*"/g, '');
    await check('with the names of its shapes gone, shapes that nobody touched still give the kept source', async () => {
      ok(noNames(file) !== file && noMarks(file) !== noNames(file), 'the test took nothing out');
      await type(noNames(file));
      equal(await toMermaid(), FLOW, 'the Mermaid of the file without names');
      await type(noMarks(file));
      equal(await toMermaid(), FLOW, 'the Mermaid of the file without any mark');
      ok(toasts().some((t) => /the Mermaid source kept in the file$/.test(t)), `it said ${show(toasts())}`);
    });
    await check('and a label that was changed is not lost with them', async () => {
      const renamed = file.replace('label="Order API"', 'label="Orders service"');
      await type(noNames(renamed));
      equal(await toMermaid(), FLOW.replace('api[Order API]', 'api[Orders service]'), 'the Mermaid of the file without names');
      ok(toasts().some((t) => /with the label that was changed in the drawing/.test(t)), `it said ${show(toasts())}`);
      await type(noMarks(renamed));
      equal(await toMermaid(), FLOW.replace('api[Order API]', 'api[Orders service]'), 'the Mermaid of the file without any mark');
      expectLive('the Mermaid with the new label');
    });
    await check('nor are two labels, a line that was turned round, a colour or a shape that was taken out', async () => {
      await type(noMarks(file.replace('label="Order API"', 'label="Orders service"').replace('label="Cache"', 'label="Redis"')));
      let text = await toMermaid();
      ok(text.includes('OrdersService["Orders service"]') && text.includes('Redis[("Redis")]') && !text.includes('Order API') && !text.includes('Cache'), `two labels: the Mermaid is ${show(text)}`);
      let turned = 0;
      const reversed = file.replace(/(<mxCell\b[^>]*\bedge="1"[^>]*>)/, (cell) => {
        const [from, to] = [/\bsource="([^"]*)"/.exec(cell), /\btarget="([^"]*)"/.exec(cell)];
        if (!from || !to) return cell;
        turned++;
        return cell.replace(from[0], 'source="\u0000"').replace(to[0], `target="${from[1]}"`).replace('source="\u0000"', `source="${to[1]}"`);
      });
      equal(turned, 1, 'how many lines the test turned round');
      await type(noMarks(reversed));
      text = await toMermaid();
      ok(text.includes('OrderAPI -->|"orders"| Customer') && !text.includes('Customer -->|"orders"| OrderAPI'), `a line turned round: the Mermaid is ${show(text)}`);
      const recoloured = file.replace(/(<UserObject label="Order API"[^>]*>\s*<mxCell[^>]*style="[^"]*)fillColor=#fde68a/, '$1fillColor=#ff0000');
      ok(recoloured !== file, 'the test changed no colour');
      await type(noMarks(recoloured));
      text = await toMermaid();
      ok(/classDef \w+ fill:#ff0000,/.test(text) && !text.includes('#fde68a'), `a colour: the Mermaid is ${show(text)}`);
      const without = file.replace(/<UserObject label="Cache"[\s\S]*?<\/UserObject>\s*/, '').replace(/<UserObject label=""[^>]*mermaidId="e:api-&gt;cache#0"[\s\S]*?<\/UserObject>\s*/, '');
      await type(noMarks(without));
      text = await toMermaid();
      ok(/^flowchart LR\n {2}Customer\(\["Customer"\]\)/.test(text) && !text.includes('Cache'), `a shape taken out: the Mermaid is ${show(text)}`);
      ok(toasts().some((t) => /no longer matches its shapes/.test(t)), `it said ${show(toasts())}`);
      expectLive('the flowchart of the drawing');
    });
    await check('a page that keeps its source with a picture of the diagram, and no shape, gives the source', async () => {
      const kept = 'flowchart LR\n  A[One] --> B[Two]\n';
      const data = JSON.stringify({ data: kept, config: {} }).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      await type(`<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><UserObject label="" mermaidData="${data}" id="2">`
        + '<mxCell style="shape=image;noLabel=1;imageAspect=1;image=data:image/svg+xml,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCIvPg==;" vertex="1" parent="1">'
        + '<mxGeometry x="20" y="20" width="200" height="80" as="geometry"/></mxCell></UserObject></root></mxGraphModel></diagram></mxfile>\n');
      equal(await toMermaid(), kept, 'the Mermaid');
    });
  });

  test('Convert: keeps the document it was made from', {}, async (check) => {
    await ready();
    await type('flowchart LR\n  Mine[Work I typed] --> Kept[Only in the draft]\n');
    await check('converting asks nothing and keeps the source beside the result', async () => {
      clearToasts();
      await toDrawio();
      equal(asked(), null, 'the question');
      equal(docName(), 'diagram.drawio', 'the name of the document');
      await said(/diagram\.mmd.*is kept as you left it/);
      await until(() => localStorage.getItem(SOURCES_KEY), 'the source to be kept in the browser');
      const [from] = saved(SOURCES_KEY);
      equal([from.fileName, from.code.includes('Work I typed'), typeof from.savedText], ['diagram.mmd', true, 'string'], 'what is kept');
      await until(() => saved().fileName === 'diagram.drawio', 'the draft to be kept');
      ok(await offers('Back to what this was converted from'), 'the way back is not on offer');
    });
  }, async (check) => {
    await ready();
    await check('both are there when allograph opens again', async () => {
      equal([docName(), chip()], ['diagram.drawio', 'draw.io'], 'the document');
      equal(saved(SOURCES_KEY).map((from) => from.fileName), ['diagram.mmd'], 'what it was converted from');
    });
    await check('another document in its place asks about the unsaved source', async () => {
      await command('New PlantUML diagram');
      await until(asked, 'the question');
      ok(/diagram\.mmd.*which .diagram\.drawio. was converted from/.test(asked()), `it asked ${show(asked())}`);
      answer('Cancel');
      equal(docName(), 'diagram.drawio', 'the document');
    });
    await check('the way back gives the source as it was left, still not saved', async () => {
      $('live').dataset.state = 'awaited';
      await command('Back to what this was converted from');
      await until(() => docName() === 'diagram.mmd' && isSettled(), 'the source');
      equal(source(), 'flowchart LR\n  Mine[Work I typed] --> Kept[Only in the draft]\n', 'the text');
      ok(isEdited(), 'the source no longer counts as edited');
      expectLive('the source');
      await until(() => localStorage.getItem(SOURCES_KEY) === null, 'the kept source to be gone from the browser');
      ok(!(await offers('Back to what this was converted from')), 'a way back is still on offer');
    });
  });

  // Five conversions back are kept whatever they hold. Further back, what can be made or opened
  // again goes, and what has edits that are in no file stays.
  const MINE = 'flowchart LR\n  Mine[Work I typed] --> Kept[Only in the draft]\n';
  const keptSources = () => (saved(SOURCES_KEY) || []).map((from) => [from.fileName, typeof from.savedText === 'string']);
  const SEVEN_ON = [['diagram.mmd', false], ['diagram.drawio', false], ['diagram.mmd', false], ['diagram.drawio', false], ['diagram.mmd', false], ['diagram.mmd', true]];
  test('Convert: a document that is not saved outlasts any number of conversions', {}, async (check) => {
    await ready();
    await type(MINE);
    await check('a sixth conversion does not drop it', async () => {
      for (let n = 1; n <= 6; n++) await (n % 2 ? toDrawio() : toMermaid());
      await until(() => keptSources().length === 6, 'six documents to be kept');
      equal(keptSources().map(([, unsaved]) => unsaved), [false, false, false, false, false, true], 'which of them are not saved');
      equal(saved(SOURCES_KEY)[5].code, MINE, 'the text that is in no file');
    });
    await check('a seventh drops the oldest that can be made again, and not it', async () => {
      await toDrawio();
      await until(() => JSON.stringify(keptSources()) === JSON.stringify(SEVEN_ON), 'the documents to be kept');
      equal(saved(SOURCES_KEY)[5].code, MINE, 'the text that is in no file');
    });
  }, async (check) => {
    await ready();
    await check('it is there when allograph opens again, and the way back ends in it', async () => {
      equal(keptSources(), SEVEN_ON, 'what is kept');
      for (let n = 0; n < 6; n++) {
        $('live').dataset.state = 'awaited';
        await command('Back to what this was converted from');
        await until(isSettled, 'the document before');
      }
      equal([docName(), source(), isEdited()], ['diagram.mmd', MINE, true], 'the document that the way back ends in');
      ok(!(await offers('Back to what this was converted from')), 'a way back is still on offer');
    });
  });

  /* ============================================================
     XML IN SINGLE QUOTES
     ============================================================ */
  // XML allows both kinds of quotes, and spaces around "=". Visio writes single quotes.
  const singleQuoted = (xml) => xml.replace(/<[^<>!?][^<>]*>/g, (tag) => tag.replace(/([\w:.-]+)="([^"]*)"/g, (all, name, value) => `${name}='${value.replace(/'/g, '&apos;')}'`))
    .replace(/<\?xml[^>]*\?>/, (line) => line.replace(/"/g, "'"));
  test('XML: read as XML allows it to be written', {}, async (check) => {
    await ready();
    for (const [id, label] of [['archimate-motivation', 'ArchiMate'], ['uml-library', 'UML'], ['bpmn-order', 'BPMN'], ['drawio-flow', 'draw.io']]) {
      await check(`${label}: ${id}`, async () => {
        await openTemplate(id);
        expectLive(id);
        const before = { chip: chip(), tabs: pageTabs(), words: words() };
        equal(before.chip, label, 'what the editor takes the template for');
        const single = singleQuoted(source());
        ok(single !== source() && !/="/.test(single.replace(/>[^<]*</g, '><')), 'the test left double quotes in');
        await type(single);
        expectLive(`${id} in single quotes`);
        equal({ chip: chip(), tabs: pageTabs(), words: words() }, before, 'what is shown');
      });
    }
    // A licence in a comment at the top of a file can run to pages: the first element, which
    // says what the file is, then comes late.
    const LICENCE = `<!--\n${'  Licensed under terms that run to pages, and are long enough to test with.\n'.repeat(120)}-->\n`;
    const under = (ahead, xml) => (/^\s*<\?xml[^>]*\?>/.test(xml) ? xml.replace(/^\s*<\?xml[^>]*\?>\s*/, (line) => line + ahead) : ahead + xml);
    for (const [id, label] of [['archimate-layered', 'ArchiMate'], ['uml-library', 'UML'], ['bpmn-order', 'BPMN'], ['drawio-flow', 'draw.io']]) {
      await check(`${label} under a long comment: ${id}`, async () => {
        await openTemplate(id);
        const before = { chip: chip(), tabs: pageTabs(), words: words() };
        const long = under(LICENCE, source());
        ok(long.indexOf('-->') > 8000 && long.length > source().length, 'the comment of the test is a short one');
        await type(long);
        expectLive(`${id} under a long comment`);
        equal({ chip: chip(), tabs: pageTabs(), words: words() }, before, 'what is shown');
      });
    }
    await check('an instruction, comments and a DOCTYPE with declarations of its own, all before the first element', async () => {
      await openTemplate('bpmn-order');
      const before = { chip: chip(), words: words() };
      await type(under(`<?xml-stylesheet type="text/xsl" href="look.xsl"?>\n${LICENCE}<!DOCTYPE definitions [\n  <!ENTITY who "me">\n]>\n${LICENCE}`, source()));
      expectLive('the model');
      equal({ chip: chip(), words: words() }, before, 'what is shown');
    });
    await check('spaces around the equals sign, and a ">" in a value before the namespace', async () => {
      await openTemplate('archimate-motivation');
      const spaced = source().replace(/^[\s\S]*?<model /, "<model note='a > b' ").replace(/xmlns="/, 'xmlns\n   =   "');
      await type(spaced);
      equal(chip(), 'ArchiMate', 'what the editor takes it for');
      expectLive('the model');
    });
  });

  /* ============================================================
     API DESCRIPTIONS
     ============================================================ */
  const SHOP_API = [
    'openapi: 3.0.3',
    'info:',
    '  title: Shop API',
    '  version: 1.4.0',
    'tags:',
    '  - name: orders',
    '  - name: people',
    'paths:',
    '  /orders:',
    '    get:',
    '      tags: [orders]',
    '      operationId: listOrders',
    '      parameters:',
    '        - {name: status, in: query, schema: {type: string}}',
    '        - {name: X-Trace, in: header, schema: {type: string}}',
    '      responses:',
    "        '200':",
    '          description: The orders',
    '          content:',
    '            application/json:',
    '              schema:',
    '                type: array',
    '                items:',
    "                  $ref: '#/components/schemas/Order'",
    '    post:',
    '      tags: [orders]',
    '      operationId: placeOrder',
    '      requestBody:',
    '        content:',
    '          application/json:',
    '            schema:',
    "              $ref: '#/components/schemas/NewOrder'",
    '      responses:',
    "        '201':",
    '          description: The order',
    '          content:',
    '            application/json:',
    '              schema:',
    "                $ref: '#/components/schemas/Order'",
    '  /people/{personId}:',
    '    delete:',
    '      tags: [people]',
    '      operationId: forget',
    '      deprecated: true',
    '      parameters:',
    '        - {name: personId, in: path, required: true, schema: {type: string}}',
    '      responses:',
    "        '204':",
    '          description: Forgotten',
    'components:',
    '  schemas:',
    '    NewOrder:',
    '      type: object',
    '      required: [lines]',
    '      properties:',
    '        lines:',
    '          type: array',
    '          items:',
    "            $ref: '#/components/schemas/Line'",
    '        note:',
    '          type: string',
    '    Order:',
    '      allOf:',
    "        - $ref: '#/components/schemas/NewOrder'",
    '        - type: object',
    '          required: [id, status]',
    '          properties:',
    '            id:',
    '              type: string',
    '              format: uuid',
    '            status:',
    '              type: string',
    '              enum: [open, paid]',
    '    Line:',
    '      type: object',
    '      properties:',
    '        sku:',
    '          type: string',
    '          nullable: true',
    ''
  ].join('\n');
  const shownTab = () => (document.querySelector('#page-tabs [aria-selected="true"]') || { textContent: '' }).textContent.trim();
  // Shows the page of that name, as a click on its tab does.
  async function showPage(name) {
    const tab = [...document.querySelectorAll('#page-tabs button')].find((button) => button.textContent.trim() === name);
    ok(tab, `there is no page "${name}" among ${show(pageTabs())}`);
    if (tab.getAttribute('aria-selected') !== 'true') await rendered(() => tab.click());
    equal(shownTab(), name, 'the page shown');
  }
  test('Descriptions: OpenAPI is read and drawn', {}, async (check) => {
    await ready();
    await check('in YAML: a page for the whole, one for each tag and one for the schemas', async () => {
      await type(SHOP_API);
      expectLive('the description');
      equal(chip(), 'OpenAPI', 'what the editor takes it for');
      equal($('st-engine').textContent.replace(/[\d.]+$/, ''), 'OpenAPI \u00b7 PlantUML ', 'what the status bar says drew it');
      equal(pageTabs(), ['Overview', 'orders \u00b7 endpoints', 'people \u00b7 endpoints', 'Schemas'], 'its pages');
      await showPage('Overview');
      ok(drawn('Shop API 1.4.0') && drawn('GET \u00b7 POST') && drawn('/people/{personId}'), `the overview says ${words()}`);
    });
    await check('a tag: its paths with their operations, and the schemas they take and return', async () => {
      await showPage('orders \u00b7 endpoints');
      expectLive('the page of the tag');
      ok(drawn('GET listOrders(status) : Order[]'), `a parameter of the query, none of the header, and what comes back: ${words()}`);
      ok(drawn('POST placeOrder(NewOrder) : Order'), `what is sent and what comes back: ${words()}`);
      ok(drawn('takes') && drawn('returns'), 'the lines to the schemas say which way');
      ok(drawn('id : uuid') && !drawn('/people'), 'the schema of an order is drawn, and no path of another tag');
      await showPage('people \u00b7 endpoints');
      ok(drawn('DELETE forget(personId) : 204') && drawn('deprecated'), `an operation with nothing to return: ${words()}`);
    });
    await check('the schemas: what must be there, what may be null, what builds on what', async () => {
      await showPage('Schemas');
      ok(drawn('lines : Line[]') && drawn('note? : string'), `a property that must be there and one that need not: ${words()}`);
      ok(drawn('sku? : string?'), 'a property that may be null');
      ok(drawn('status : open | paid'), 'the values of a short list are said');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
      ok(/^s\d+ <\|-- s\d+$/m.test(source()), `an "allOf" with a "$ref" is not written as a generalization:\n${source()}`);
      ok(/^s\d+ --> "\*" s\d+ : lines$/m.test(source()), 'a list of another schema is not written as a line to many');
      equal(chip(), 'PlantUML', 'what the converted page is');
      expectLive('the PlantUML that allograph wrote');
    });
    await check('the caret leads to the page of what it is in', async () => {
      await type(SHOP_API);
      await showPage('Overview');
      $('code').focus();
      const at = source().indexOf('operationId: forget');
      $('code').setSelectionRange(at, at);
      document.dispatchEvent(new Event('selectionchange'));
      await until(() => shownTab() === 'people \u00b7 endpoints' && isSettled(), 'the page of the tag that the caret is in');
      const inSchema = source().indexOf('nullable: true');
      $('code').setSelectionRange(inSchema, inSchema);
      document.dispatchEvent(new Event('selectionchange'));
      await until(() => shownTab() === 'Schemas' && isSettled(), 'the page of the schemas');
    });
    await check('in JSON it is the same description', async () => {
      await type(SHOP_API);
      await showPage('orders \u00b7 endpoints');
      const before = { tabs: pageTabs(), words: words() };
      await type(JSON.stringify(window.jsyaml.load(SHOP_API), null, 2));
      expectLive('the description in JSON');
      equal(chip(), 'OpenAPI', 'what the editor takes it for');
      equal({ tabs: pageTabs(), words: words() }, before, 'what is shown');
    });
    await check('an error is shown on its line, of YAML and of JSON', async () => {
      await type(SHOP_API.replace('  version: 1.4.0', '   version: 1.4.0'));
      equal(chip(), 'YAML', 'the chip');
      ok(/^YAML error: /.test(panel()), `the panel says ${panel()}`);
      equal([$('problem-line').hidden, $('problem-line').textContent], [false, 'Line 4'], 'the line it names');
      await type('{\n  "openapi": "3.0.3",\n  "info": { "title": "T" "version": "1" }\n}');
      equal(chip(), 'JSON', 'the chip');
      equal([$('problem-line').hidden, $('problem-line').textContent], [false, 'Line 3'], 'the line it names');
    });
    await check('Swagger 2 is read as well', async () => {
      await type('swagger: "2.0"\ninfo: {title: Pets, version: "1"}\npaths:\n  /pets:\n    get:\n      parameters:\n        - {name: limit, in: query, type: integer}\n      responses:\n        200:\n          description: ok\n          schema:\n            type: array\n            items: {$ref: "#/definitions/Pet"}\n    post:\n      parameters:\n        - {name: pet, in: body, schema: {$ref: "#/definitions/Pet"}}\n      responses:\n        201: {description: made}\ndefinitions:\n  Pet:\n    type: object\n    properties: {name: {type: string}}\n');
      expectLive('the Swagger description');
      equal([chip(), pageTabs()], ['OpenAPI', ['Endpoints', 'Schemas']], 'the kind and the pages');
      await showPage('Endpoints');
      ok(drawn('GET (limit) : Pet[]') && drawn('POST (Pet) : 201'), `its operations: ${words()}`);
    });
    await check('it is not D2, and D2 is not it', async () => {
      await type('openapi: 3.1.0\ninfo:\n  title: Nothing yet\n  version: "0"\npaths: {}\n');
      equal(chip(), 'OpenAPI', 'a description with nothing to draw');
      ok(/^Nothing to draw: /.test(panel()), `the panel says ${panel()}`);
      await type('direction: right\nopenapi -> paths: has');
      equal(chip(), 'D2', 'D2 that speaks of an API');
      expectLive('the D2 diagram');
      await type('yaml\nopenapi: 3.0.3\ninfo:\n  title: Shop API\n  version: "1"\npaths: {}\n');
      equal(chip(), 'YAML', 'a Mermaid diagram of the YAML of a description');
      expectLive('the Mermaid diagram of a description');
    });
    await check('a file of it opens as what it is', async () => {
      giveFile('shop.yaml', SHOP_API);
      await until(() => docName() === 'shop.yaml' && isSettled() && chip() === 'OpenAPI', 'the file to open');
      expectLive('the file');
      ok(!isEdited(), 'the file counts as edited as soon as it is opened');
    });
  });

  test('Descriptions: AsyncAPI is read and drawn', {}, async (check) => {
    await ready();
    await check('version 3: what the application sends and what it receives', async () => {
      await type('asyncapi: 3.0.0\ninfo: {title: Order service, version: 2.1.0}\nservers:\n  production: {host: "broker.example.com:9092", protocol: kafka}\nchannels:\n  placed:\n    address: shop.orders.placed\n    messages:\n      placed: {$ref: "#/components/messages/OrderPlaced"}\n  paid:\n    address: shop.payments.received\n    messages:\n      paid:\n        payload:\n          type: object\n          required: [orderId]\n          properties: {orderId: {type: string, format: uuid}}\noperations:\n  announce: {action: send, channel: {$ref: "#/channels/placed"}}\n  onPayment: {action: receive, channel: {$ref: "#/channels/paid"}}\ncomponents:\n  messages:\n    OrderPlaced:\n      payload: {$ref: "#/components/schemas/Order"}\n  schemas:\n    Order:\n      type: object\n      properties: {id: {type: string}}\n');
      expectLive('the description');
      equal([chip(), pageTabs()], ['AsyncAPI', ['Channels', 'Messages']], 'the kind and the pages');
      await showPage('Channels');
      ok(drawn('Order service 2.1.0') && drawn('shop.orders.placed') && drawn('shop.payments.received'), `the application and its channels: ${words()}`);
      ok(drawn('production: kafka broker.example.com:9092'), 'the server it is reached at');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
      ok(/^a1 --> c\d+ : send\\nOrderPlaced$/m.test(source()), `what it sends does not go from it:\n${source()}`);
      ok(/^c\d+ --> a1 : receive\\npaid$/m.test(source()), `what it receives does not come to it:\n${source()}`);
    });
    await check('version 3: a reply goes the other way, and a channel says its name and its address', async () => {
      await type('asyncapi: 3.0.0\ninfo: {title: Sums, version: "1"}\nchannels:\n  ask: {address: rpc/ask, messages: {sum: {payload: {type: string}}}}\n  told:\n    address: rpc/told\n    messages:\n      result: {payload: {type: number}}\n      failed:\n        payload:\n          oneOf:\n            - {$ref: "#/components/schemas/Refused"}\n            - {$ref: "#/components/schemas/Broken"}\noperations:\n  add:\n    action: receive\n    channel: {$ref: "#/channels/ask"}\n    reply:\n      channel: {$ref: "#/channels/told"}\n      messages:\n        - {$ref: "#/channels/told/messages/result"}\ncomponents:\n  schemas:\n    Refused: {type: object, properties: {why: {type: string}}}\n    Broken: {type: object, properties: {code: {type: integer}}}\n');
      expectLive('the description');
      await showPage('Channels');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
      ok(/^queue "ask\\nrpc\/ask" as c\d+$/m.test(source()), `a channel does not say its name and its address:\n${source()}`);
      ok(/^c\d+ --> a1 : receive\\nsum$/m.test(source()), 'what it receives does not come to it');
      ok(/^a1 --> c\d+ : reply\\nresult$/m.test(source()), `the reply does not go from it, with the one message it names:\n${source()}`);
      await command('Back to what this was converted from');
      await until(() => chip() === 'AsyncAPI' && isSettled(), 'the description to come back');
      await showPage('Messages');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
      equal((source().match(/^m\d+ \.\.> s\d+ : oneOf$/gm) || []).length, 2, 'the lines from a payload that is one of two schemas');
      ok(!/ : payload$/m.test(source()), `a payload that is one of two is drawn twice:\n${source()}`);
    });
    await check('version 2: what is published it receives, what is subscribed to it sends', async () => {
      await type('asyncapi: 2.6.0\ninfo: {title: Climate, version: "1"}\nchannels:\n  rooms/{room}/temperature:\n    publish:\n      message:\n        name: TemperatureRead\n        payload:\n          type: object\n          properties: {celsius: {type: number}}\n  alerts:\n    subscribe:\n      message:\n        oneOf:\n          - {name: Warning, payload: {type: string}}\n          - {name: Alarm, payload: {type: string}}\n');
      expectLive('the description');
      equal([chip(), pageTabs()], ['AsyncAPI', ['Channels', 'Messages']], 'the kind and the pages');
      await showPage('Messages');
      ok(drawn('TemperatureRead') && drawn('celsius? : number') && drawn('payload : string'), `the messages and what they carry: ${words()}`);
      await showPage('Channels');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
      ok(/^c\d+ --> a1 : publish\\nTemperatureRead$/m.test(source()), `what is published does not come to it:\n${source()}`);
      ok(/^a1 --> c\d+ : subscribe\\nWarning\\nAlarm$/m.test(source()), `what is subscribed to does not go from it:\n${source()}`);
    });
  });

  /* ============================================================
     MARKDOWN
     ============================================================ */
  test('Paste: a diagram in its Markdown fence', {}, async (check) => {
    await ready();
    const BODY = 'flowchart LR\n  A[Start] --> B[End]';
    const whole = async (text) => {
      let taken = false;
      clearToasts();
      await rendered(() => { taken = paste(text); });
      return taken;
    };
    await check('a fenced block alone is pasted without its fence', async () => {
      ok(await whole(`${FENCE}mermaid\n${BODY}\n${FENCE}\n`), 'the paste was left to the browser');
      equal(source(), BODY + '\n', 'the text');
      expectLive('the pasted diagram');
      ok(toasts().some((t) => /Pasted the Mermaid block without its Markdown fence/.test(t)), `it said ${show(toasts())}`);
    });
    await check('so is one with Windows line ends, tildes, no word, or no closing fence', async () => {
      for (const text of [`${FENCE}mermaid\r\n${BODY.replace(/\n/g, '\r\n')}\r\n${FENCE}\r\n`, `~~~mermaid\n${BODY}\n~~~`, `${FENCE}\n${BODY}\n${FENCE}`, `${FENCE}mermaid\n${BODY}\n`]) {
        await whole('flowchart LR\n  Other --> Text');
        await whole(text);
        equal(source(), BODY + '\n', `the text after pasting ${show(text.slice(0, 12))}`);
      }
    });
    await check('Markdown around a block gives the block', async () => {
      await whole(`Here is the diagram:\n\n${FENCE}mermaid\n${BODY}\n${FENCE}\n\nLet me know.`);
      equal(source(), BODY + '\n', 'the text');
      ok(toasts().some((t) => /Pasted the Mermaid block out of the Markdown/.test(t)), `it said ${show(toasts())}`);
    });
    await check('a PlantUML block gets the first line it may leave out', async () => {
      await whole(`${FENCE}plantuml\nAlice -> Bob: hello\n${FENCE}`);
      equal(source(), '@startuml\nAlice -> Bob: hello\n@enduml\n', 'the text');
      expectLive('the PlantUML diagram');
    });
    await check('a D2 block that nothing in its text tells from Mermaid is taken for D2', async () => {
      await whole(`${FENCE}d2\nserver\nserver -> db\n${FENCE}`);
      equal([source(), docName(), chip()], ['server\nserver -> db\n', 'diagram.d2', 'D2'], 'the document');
      expectLive('the D2 diagram');
      await whole(`${FENCE}mermaid\n${BODY}\n${FENCE}`);
      equal([docName(), chip()], ['diagram.mmd', 'Flowchart'], 'the document after a Mermaid block');
    });
    await check('a block pasted into a diagram loses its fence too', async () => {
      await whole(BODY + '\n');
      await rendered(() => paste(`${FENCE}mermaid\n  B --> C[More]\n${FENCE}\n`, source().length, source().length));
      equal(source(), BODY + '\n  B --> C[More]\n', 'the text');
    });
    await check('what is no single block is pasted as it is', async () => {
      ok(!(await whole(BODY + '\n')), 'a paste with no fence was taken over');
      const mixed = `also:\n${FENCE}mermaid\n  B --> C\n${FENCE}\n`;
      let taken = true;
      await rendered(() => { taken = paste(mixed, source().length, source().length); });
      ok(!taken, 'text and a block, pasted into a diagram, were taken over');
      equal(source(), BODY + '\n' + mixed, 'the text');
    });
    // A text holds one diagram: of several, the one that is meant is asked for.
    const CALLS = 'sequenceDiagram\n  A->>B: hi';
    const SEVERAL = `# Notes\n\n## The flow\n\n${FENCE}mermaid\n${BODY}\n${FENCE}\n\n## The calls\n\nWho asks whom.\n\n${FENCE}mermaid\n${CALLS}\n${FENCE}\n`;
    await check('Markdown with several diagrams asks which one, and pastes that one', async () => {
      await whole('flowchart LR\n  Other --> Text');
      clearToasts();
      ok(paste(SEVERAL), 'the paste was left to the browser');
      await until(offered, 'the question of which diagram');
      equal(offered(), [['The flow', 'Mermaid'], ['The calls', 'Mermaid']], 'the diagrams on offer');
      equal(source(), 'flowchart LR\n  Other --> Text', 'the text while the question is open');
      await rendered(() => choose(2));
      equal([source(), isOpen('modal-pick')], [CALLS + '\n', false], 'the text, and whether the question is still open');
      expectLive('the diagram that was chosen');
      ok(toasts().some((t) => /Pasted diagram 2 of the 2 in the Markdown/.test(t)), `it said ${show(toasts())}`);
    });
    await check('and nothing where none is chosen', async () => {
      paste(SEVERAL);
      await until(offered, 'the question of which diagram');
      key('Escape');
      await until(() => !isOpen('modal-pick'), 'the question to close');
      equal(source(), CALLS + '\n', 'the text');
    });
    await check('blocks and nothing else, pasted into a diagram, ask too and leave their fences behind', async () => {
      await whole(BODY + '\n');
      ok(paste(`${FENCE}mermaid\n  B --> C[More]\n${FENCE}\n\n${FENCE}mermaid\n  B --> D[Other]\n${FENCE}\n`, source().length, source().length), 'the paste was left to the browser');
      await until(offered, 'the question of which diagram');
      equal(offered(), [['Diagram 1', 'Mermaid'], ['Diagram 2', 'Mermaid']], 'the diagrams on offer');
      await rendered(() => choose(1));
      equal(source(), BODY + '\n  B --> C[More]\n', 'the text');
      expectLive('the diagram with what was pasted');
    });
  });

  test('Markdown: a file opens as a diagram block in it', {}, async (check) => {
    await ready();
    const open = async (name, text, as) => {
      clearToasts();
      $('live').dataset.state = 'awaited';
      giveFile(name, text);
      await until(() => docName() === as && isSettled(), `${name} to open as ${as}`);
    };
    await check('backticks and Windows line ends', async () => {
      await open('notes.md', `# Notes\r\n\r\n${FENCE}mermaid\r\nflowchart LR\r\n  A --> B\r\n${FENCE}\r\n`, 'notes.mmd');
      equal(source(), 'flowchart LR\n  A --> B', 'the text');
      expectLive('the block');
    });
    await check('tildes, and a space before the word', async () => {
      await open('wiki.md', 'Text\n\n~~~ mermaid\nsequenceDiagram\n  A->>B: hi\n~~~\n', 'wiki.mmd');
      equal(chip(), 'Sequence', 'what the editor takes it for');
    });
    await check('of several blocks the one that is chosen opens, under a name of its own', async () => {
      const BOTH = `# Wiki\n\n## Calls\n\n~~~ mermaid\nsequenceDiagram\n  A->>B: hi\n~~~\n\n## Graph\n\n${FENCE}dot\ndigraph { a -> b }\n${FENCE}\n`;
      const asks = async () => {
        clearToasts();
        giveFile('both.md', BOTH);
        await until(offered, 'the question of which diagram');
      };
      await asks();
      equal([offered(), docName()], [[['Calls', 'Mermaid'], ['Graph', 'Graphviz']], 'wiki.mmd'], 'the diagrams on offer, and the document meanwhile');
      await rendered(() => choose(2));
      await until(() => docName() === 'both-2.dot' && isSettled(), 'the second diagram to open');
      equal([source(), chip()], ['digraph { a -> b }', 'Graphviz'], 'the document');
      expectLive('the second diagram');
      ok(toasts().some((t) => /Opened diagram 2 of the 2 in both\.md/.test(t)), `it said ${show(toasts())}`);
      await asks();
      await rendered(() => choose(1));
      await until(() => docName() === 'both.mmd' && isSettled(), 'the first diagram to open');
      equal(chip(), 'Sequence', 'what the editor takes the first for');
      await asks();
      $('pick-cancel').click();
      await until(() => !isOpen('modal-pick'), 'the question to close');
      equal(docName(), 'both.mmd', 'the document after none was chosen');
    });
    await check('a block with no word that starts as a diagram', async () => {
      await open('plain.md', `Text\n\n${FENCE}\n@startuml\nAlice -> Bob\n@enduml\n${FENCE}\n`, 'plain.puml');
      expectLive('the block');
    });
    await check('a text file that holds Markdown opens as the diagram in it, and one that is a diagram as it is', async () => {
      await open('answer.txt', `Here is your diagram:\n\n${FENCE}mermaid\nflowchart LR\n  A --> B\n${FENCE}\n\nLet me know.\n`, 'answer.mmd');
      equal(source(), 'flowchart LR\n  A --> B', 'the text of a chat that was saved');
      ok(toasts().some((t) => /Opened the Mermaid block from answer\.txt/.test(t)), `it said ${show(toasts())}`);
      await open('saved.puml', `${FENCE}plantuml\nAlice -> Bob\n${FENCE}\n`, 'saved.puml');
      equal(source(), '@startuml\nAlice -> Bob\n@enduml', 'the text of a block that was saved under the name of a diagram');
      expectLive('the block');
      await open('flow.mmd', 'flowchart LR\n  P --> Q\n', 'flow.mmd');
      equal(source(), 'flowchart LR\n  P --> Q\n', 'the text of a diagram');
      // D2 may hold Markdown as the text of a shape, with a fenced block of its own.
      const withText = `explain: |md\n  # Note\n  ${FENCE}mermaid\n  graph TD\n  ${FENCE}\n|\nexplain -> other\n`;
      await open('notes.d2', withText, 'notes.d2');
      equal(source(), withText, 'the text of D2 with a fenced block in a text of its own');
    });
    await check('a file with no diagram says so and opens nothing', async () => {
      clearToasts();
      giveFile('readme.md', `# Only words\n\n${FENCE}bash\nnpm i\n${FENCE}\n`);
      await said(/No diagram block found in readme\.md/);
      equal(docName(), 'notes.d2', 'the document');
    });
  });

  /* ============================================================
     SAVING
     ============================================================ */
  test('Save: a file that another program changed', {}, async (check) => {
    await ready();
    const BASE = 'flowchart LR\n  A --> B\n';
    const file = diskFile('orders.mmd', BASE);
    await openFile(file);
    const saves = async () => { save(); await said(/^Saved orders\.mmd$/, 'the file to be saved'); };
    await check('a file that nobody else touched is saved as ever', async () => {
      await append('  B --> Mine\n');
      await saves();
      equal(asked(), null, 'the question');
      equal(file.text(), source(), 'what the file holds');
      ok(!isEdited(), 'the document still counts as edited');
    });
    await check('changed outside: the editor asks, and Cancel leaves both as they are', async () => {
      file.change(BASE + '  B --> Theirs\n');
      await append('  Mine --> More\n');
      save();
      await until(asked, 'the question');
      ok(/orders\.mmd.*was changed outside allograph/.test(asked()), `it asked ${show(asked())}`);
      equal(answers(), ['Cancel', 'Open the file as it is', 'Overwrite the file'], 'the answers');
      answer('Cancel');
      equal([file.text(), source()], [BASE + '  B --> Theirs\n', BASE + '  B --> Mine\n  Mine --> More\n'], 'the file and the editor');
      ok(isEdited(), 'the document no longer counts as edited');
    });
    await check('the file as it is can be opened, and undo brings the text back', async () => {
      save();
      await until(asked, 'the question');
      await rendered(() => answer('Open the file as it is'));
      equal(source(), BASE + '  B --> Theirs\n', 'the text');
      ok(!isEdited(), 'the file as it is counts as edited');
      await rendered(() => { $('code').focus(); document.execCommand('undo'); });
      equal(source(), BASE + '  B --> Mine\n  Mine --> More\n', 'the text after undo');
    });
    await check('the file was seen as it is, so the next save asks nothing', async () => {
      await saves();
      equal(asked(), null, 'the question');
      equal(file.text(), source(), 'what the file holds');
    });
    await check('changed outside again, and overwritten on purpose', async () => {
      file.change(BASE + '  B --> TheirsAgain\n');
      await append('  More --> Last\n');
      save();
      await until(asked, 'the question');
      answer('Overwrite the file');
      await said(/^Saved orders\.mmd$/, 'the file to be saved');
      equal(file.text(), source(), 'what the file holds');
    });
    await check('written again outside with the text it had is no change', async () => {
      file.change(source());
      await append('  Last --> End\n');
      await saves();
      equal(asked(), null, 'the question');
    });
    await check('changed outside to what the editor holds: nothing to write', async () => {
      await append('  End --> Done\n');
      file.change(source());
      save();
      await said(/orders\.mmd already holds this text/);
      equal(asked(), null, 'the question');
      ok(!isEdited(), 'the document still counts as edited');
    });
  });

  test('Save: a file keeps its encoding', {}, async (check) => {
    await ready();
    const WORDS = 'Bl\u00e5b\u00e6r \u2013 caf\u00e9';
    await check('windows-1252 is read, and written as windows-1252', async () => {
      const file = diskFile('ea.drawio', oneByte(boxFile('"windows-1252"', WORDS), 'windows-1252'));
      await openFile(file);
      equal(labelOf(source()), WORDS, 'the label as it was read');
      expectLive('the file');
      await type(source().replace('caf\u00e9', 'caf\u00e9 au lait'));
      save();
      await said(/^Saved ea\.drawio$/);
      ok(!file.bytes().includes(0xc3) && file.bytes().includes(0xe5), 'the file was written as UTF-8');
      equal(file.text('windows-1252'), source(), 'the file, read as its first line says');
    });
    await check('a character that windows-1252 does not have makes the file UTF-8, and says so', async () => {
      const file = diskFile('arrow.drawio', oneByte(boxFile('"windows-1252"', WORDS), 'windows-1252'));
      await openFile(file);
      await type(source().replace('caf\u00e9', 'caf\u00e9 \u2192 \u03a9'));
      save();
      await said(/windows-1252 can.t hold every character.*saved as UTF-8/);
      await said(/^Saved arrow\.drawio$/);
      ok(source().startsWith('<?xml version="1.0" encoding="UTF-8"?>'), `the first line is ${show(source().split('\n')[0])}`);
      equal(new TextDecoder('utf-8', { fatal: true }).decode(file.bytes()), source(), 'the file, read as UTF-8');
      ok(!isEdited(), 'the document still counts as edited');
    });
    await check('ISO-8859-1, named in single quotes', async () => {
      const file = diskFile('latin.drawio', oneByte(boxFile("'ISO-8859-1'", 'Bl\u00e5b\u00e6r caf\u00e9'), 'latin1'));
      await openFile(file);
      equal(labelOf(source()), 'Bl\u00e5b\u00e6r caf\u00e9', 'the label as it was read');
      await type(source().replace('caf\u00e9', 'caf\u00e9s'));
      save();
      await said(/^Saved latin\.drawio$/);
      equal(file.text('latin1'), source(), 'the file, read as its first line says');
    });
    await check('UTF-16 with no first line to say so is read, and written as UTF-16', async () => {
      const file = diskFile('wide.mmd', utf16('flowchart LR\n  A[Bl\u00e5b\u00e6r] --> B[\u03a9]\n', false));
      await openFile(file);
      equal(source(), 'flowchart LR\n  A[Bl\u00e5b\u00e6r] --> B[\u03a9]\n', 'the text as it was read');
      expectLive('the file');
      await type(source().replace('B[\u03a9]', 'B[\u03a9 mega]'));
      save();
      await said(/^Saved wide\.mmd$/);
      equal([file.bytes()[0], file.bytes()[1]], [0xfe, 0xff], 'the first two bytes of the file');
      equal(new TextDecoder('utf-16be').decode(file.bytes()), source(), 'the file, read as UTF-16');
    });
    await check('a file that names windows-1252 and is UTF-8 is read as UTF-8', async () => {
      const file = diskFile('mislabelled.drawio', boxFile('"windows-1252"', WORDS));
      await openFile(file);
      equal(labelOf(source()), WORDS, 'the label as it was read');
    });
    await check('an encoding that allograph reads and can.t write becomes UTF-8, and says so', async () => {
      const file = diskFile('sjis.drawio', boxFile('"Shift_JIS"', 'Plain'));
      await openFile(file);
      await type(source().replace('Plain', '\u65e5\u672c\u8a9e'));
      save();
      await said(/allograph can.t write Shift_JIS.*saved as UTF-8/);
      equal(new TextDecoder('utf-8', { fatal: true }).decode(file.bytes()), source(), 'the file, read as UTF-8');
    });
  });

  // A Kubernetes manifest of several documents and a list: an Ingress, two Services that find
  // their pods by labels, what a pod reads by name, two Secrets that the file does not hold, a
  // variable that names a Service, and an account with the role it is bound to.
  const MANIFEST = [
    'apiVersion: v1', 'kind: Namespace', 'metadata:', '  name: shop', '---',
    'apiVersion: networking.k8s.io/v1', 'kind: Ingress', 'metadata:', '  name: front', '  namespace: shop', 'spec:', '  tls:', '    - secretName: front-tls', '  rules:', '    - host: shop.example.com', '      http:', '        paths:', '          - path: /', '            backend:', '              service:', '                name: web', '                port:', '                  number: 80', '---',
    'apiVersion: v1', 'kind: Service', 'metadata:', '  name: web', '  namespace: shop', 'spec:', '  type: LoadBalancer', '  selector:', '    app: web', '  ports:', '    - port: 80', '      targetPort: 8080', '---',
    'apiVersion: apps/v1', 'kind: Deployment', 'metadata:', '  name: web', '  namespace: shop', 'spec:', '  replicas: 3', '  template:', '    metadata:', '      labels:', '        app: web', '        tier: front', '    spec:', '      serviceAccountName: runner', '      containers:', '        - name: web', '          image: shop/web:2', '          ports:', '            - containerPort: 8080',
    '          envFrom:', '            - configMapRef:', '                name: settings', '          env:', '            - name: DB_HOST', '              value: db', '            - name: MODE', '              value: db', '            - name: TOKEN', '              valueFrom:', '                secretKeyRef:', '                  name: tokens', '                  key: api',
    '          volumeMounts:', '            - name: files', '              mountPath: /data', '      volumes:', '        - name: files', '          persistentVolumeClaim:', '            claimName: files', '---',
    'apiVersion: v1', 'kind: List', 'items:',
    '  - apiVersion: v1', '    kind: ConfigMap', '    metadata:', '      name: settings', '      namespace: shop', '    data:', '      A: "1"', '      B: "2"',
    '  - apiVersion: v1', '    kind: PersistentVolumeClaim', '    metadata:', '      name: files', '      namespace: shop', '    spec:', '      resources:', '        requests:', '          storage: 5Gi',
    '---',
    'apiVersion: v1', 'kind: Service', 'metadata:', '  name: db', '  namespace: shop', 'spec:', '  selector:', '    app: db', '  ports:', '    - port: 5432', '---',
    'apiVersion: apps/v1', 'kind: StatefulSet', 'metadata:', '  name: db', '  namespace: shop', 'spec:', '  template:', '    metadata:', '      labels:', '        app: db', '    spec:', '      containers:', '        - name: db', '          image: postgres:17', '  volumeClaimTemplates:', '    - metadata:', '        name: data', '      spec:', '        resources:', '          requests:', '            storage: 20Gi', '---',
    'apiVersion: v1', 'kind: ServiceAccount', 'metadata:', '  name: runner', '  namespace: shop', '---',
    'apiVersion: rbac.authorization.k8s.io/v1', 'kind: RoleBinding', 'metadata:', '  name: runner-reads', '  namespace: shop', 'subjects:', '  - kind: ServiceAccount', '    name: runner', 'roleRef:', '  kind: ClusterRole', '  name: view', ''
  ].join('\n');

  /* ============================================================
     A FOLDER OF FILES
     ============================================================ */
  const VISIO = zip([
    ['docProps/app.xml', '<Properties><Application>Microsoft Visio</Application><AppVersion>16.0000</AppVersion></Properties>'],
    ['docProps/core.xml', "<cp:coreProperties xmlns:cp='x' xmlns:dc='y'><dc:title>Data centre network</dc:title></cp:coreProperties>"],
    // As Visio writes it: in single quotes.
    ['visio/pages/pages.xml', "<Pages><Page ID='0' NameU='Page-1' Name='Core switches'/><Page ID='4' NameU='Page-2' Name='DMZ &amp; firewalls'/></Pages>"],
    ['visio/pages/page1.xml', "<PageContents><Shapes><Shape ID='1'><Text><cp IX='0'/>Core switch A</Text></Shape><Shape ID='2'><Text>Core switch B</Text></Shape></Shapes></PageContents>"],
    ['visio/pages/page2.xml', "<PageContents><Shapes><Shape ID='1'><Text>Perimeter firewall</Text></Shape></Shapes></PageContents>"]
  ]);
  function teamFolder() {
    const checkout = diskFile('checkout.mmd', 'flowchart LR\n  Basket --> Pay[Take the payment]\n');
    const top = diskFolder('team',
      diskFolder('flows', checkout, diskFile('login.puml', '@startuml\ntitle Signing in\nUser -> Site: password\n@enduml\n'), diskFile('routes.dot', 'digraph routes { internet -> firewall }\n')),
      diskFolder('apis',
        diskFile('shop.yaml', 'openapi: 3.0.3\ninfo:\n  title: Shop API\n  version: 1.4.0\npaths:\n  /basket:\n    get: {}\n  "/basket/{id}/refund":\n    post: {}\n'),
        diskFile('shop.json', JSON.stringify({ openapi: '3.0.3', info: { title: 'Shop API' }, paths: { '/basket': {}, '/basket/{id}/refund': {} } })),
        diskFile('events.yml', 'asyncapi: 2.6.0\ninfo:\n  title: Order events\nchannels:\n  order/placed:\n    publish: {}\n')),
      diskFolder('data', diskFile('schema.dbml', 'Table "dbo"."users" {\n  id int\n}\n\nTable "dbo"."orders" {\n  id int\n}\n'), diskFile('settings.yaml', 'retries: 3\n'),
        diskFile('deploy.yaml', 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop-web\n'), diskFile('main.tf', 'resource "aws_instance" "shop_web" {\n  ami = "ami-1"\n}\n'),
        diskFile('service.yaml', 'apiVersion: v1\nkind: Service\nmetadata:\n  name: {{ .Release.Name }}-web\n')),
      diskFolder('c4', diskFile('workspace.dsl', '!const NAME "Shop"\n\nworkspace "Web shop" {\n  model {\n    customer = person "Customer"\n    shop = softwaresystem "Shop" {\n      web = container "Web app"\n    }\n  }\n  views {\n    container shop "Containers" {\n      include *\n    }\n  }\n}\n')),
      diskFolder('visio', diskFile('network.vsdx', VISIO), diskFile('broken.vsdx', new Uint8Array([0x50, 0x4b, 3, 4, 9, 9, 9, 9, 9, 9, 9, 9]))),
      diskFolder('docs',
        diskFile('README.md', `# Shop architecture\n\n${FENCE}mermaid\nflowchart LR\n  Cart --> Checkout\n${FENCE}\n`),
        diskFile('spec.pdf', new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 1, 2]))),
      diskFolder('.git', diskFile('config', '[core]\n')),
      diskFolder('node_modules', diskFile('index.js', 'x')));
    return { top, checkout };
  }
  // The rows of the list, as what a person reads in them.
  const folderRows = () => [...document.querySelectorAll('#fold-list .fold-row')].map((row) => {
    const cells = row.children;
    return {
      row, kind: cells[0].textContent.trim(), name: cells[1].querySelector('b').textContent, under: (cells[1].querySelector('i') || { textContent: '' }).textContent,
      hit: cells[1].querySelector('em') ? cells[1].querySelector('em').textContent : '', marked: cells[1].querySelector('mark') ? cells[1].querySelector('mark').textContent : '',
      holds: cells[2].textContent.trim(), tool: cells[3].textContent.trim(), opens: !row.classList.contains('is-listed')
    };
  });
  const folderRow = (name) => folderRows().find((row) => row.name === name);
  const names = () => folderRows().map((row) => row.name);
  async function searchFolder(text) {
    $('fold-search').value = text;
    $('fold-search').dispatchEvent(new Event('input', { bubbles: true }));
    await wait(200);
  }
  const folderRead = () => until(() => isOpen('modal-folder') && !/^Reading/.test($('fold-lead').textContent) && $('fold-lead').textContent, 'the folder to be read');

  test('Folder: a list of its files, to search and to open from', {}, async (check) => {
    await ready();
    const { top, checkout } = teamFolder();
    window.showDirectoryPicker = async () => top;
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    await check('every file is listed, but what a system or a tool keeps for itself', async () => {
      equal($('fold-heading').textContent, 'team', 'the name of the folder');
      equal($('fold-lead').textContent, '16 files: 12 that allograph opens, 2 more that it knows', 'the line under it');
      equal(names().sort(), ['README.md', 'broken.vsdx', 'checkout.mmd', 'deploy.yaml', 'events.yml', 'login.puml', 'main.tf', 'network.vsdx', 'routes.dot', 'schema.dbml', 'service.yaml', 'settings.yaml', 'shop.json', 'shop.yaml', 'spec.pdf', 'workspace.dsl'], 'the files');
      ok(!$('btn-folder').hidden, 'the button that shows the list is hidden');
    });
    await check('each says what it is and what it holds', async () => {
      const told = (name) => { const row = folderRow(name); return [row.kind, row.under, row.holds, row.tool, row.opens]; };
      equal(told('checkout.mmd'), ['Mermaid', 'flows/', 'Flowchart \u00b7 3 lines', '', true], 'the Mermaid file');
      equal(told('login.puml'), ['PlantUML', 'flows/ \u00b7 Signing in', '5 lines', '', true], 'the PlantUML file');
      equal(told('shop.yaml'), ['OpenAPI', 'apis/ \u00b7 Shop API', 'OpenAPI 3.0.3 \u00b7 2 paths', '', true], 'the OpenAPI file in YAML');
      equal(told('shop.json'), ['OpenAPI', 'apis/ \u00b7 Shop API', 'OpenAPI 3.0.3 \u00b7 2 paths', '', true], 'the OpenAPI file in JSON');
      equal(told('events.yml'), ['AsyncAPI', 'apis/ \u00b7 Order events', 'AsyncAPI 2.6.0 \u00b7 1 channel', '', true], 'the AsyncAPI file');
      equal(told('schema.dbml'), ['DBML', 'data/', '2 tables \u00b7 0 references', '', true], 'the DBML file');
      equal(told('deploy.yaml'), ['Kubernetes', 'data/', 'Deployment', '', true], 'the Kubernetes manifest');
      equal(told('main.tf'), ['Terraform', 'data/', '1 resource', '', false], 'the Terraform file');
      equal(told('service.yaml'), ['Kubernetes', 'data/', 'Service \u00b7 a template of Helm\u2019s, not yet filled in', '', true], 'the template of Helm\u2019s');
      equal(told('workspace.dsl'), ['Structurizr', 'c4/ \u00b7 Web shop', '1 system \u00b7 1 container \u00b7 1 person', '', true], 'the Structurizr file');
      equal(told('network.vsdx'), ['Visio', 'visio/ \u00b7 Data centre network', '2 pages \u00b7 3 shapes', 'Microsoft Visio 16.0000', true], 'the Visio drawing');
      equal(told('broken.vsdx'), ['Visio', 'visio/', 'Could not be read', '', false], 'the damaged Visio drawing');
      equal(told('README.md'), ['Markdown', 'docs/ \u00b7 Shop architecture', '1 diagram block: Mermaid', '', true], 'the Markdown file');
      equal(told('settings.yaml').slice(0, 1), ['Other'], 'a YAML file that is none of these');
      equal(told('spec.pdf').slice(0, 1), ['Document'], 'the PDF');
    });
    await check('one search goes through names and through what the files hold', async () => {
      await searchFolder('firewall');
      equal(names().sort(), ['network.vsdx', 'routes.dot'], 'the files with "firewall"');
      equal([folderRow('network.vsdx').marked, /Perimeter firewall/.test(folderRow('network.vsdx').hit)], ['firewall', true], 'the match in the Visio drawing');
      await searchFolder('refund');
      equal(names().sort(), ['shop.json', 'shop.yaml'], 'the files with "refund"');
      await searchFolder('take the payment');
      equal(names(), ['checkout.mmd'], 'the files with both words');
      await searchFolder('zzzz');
      ok(/No file has .zzzz./.test($('fold-list').textContent), `the list says ${show($('fold-list').textContent)}`);
      await searchFolder('');
    });
    await check('a kind and a column heading narrow and order the list', async () => {
      const tabs = () => [...document.querySelectorAll('#fold-kinds button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim());
      ok(tabs().includes('All 16') && tabs().includes('Kubernetes 2') && tabs().includes('OpenAPI 2') && tabs().includes('Visio 2') && tabs().includes('DBML 1'), `the kinds are ${show(tabs())}`);
      document.querySelector('#fold-kinds [data-kind="openapi"]').click();
      equal(names().sort(), ['shop.json', 'shop.yaml'], 'the OpenAPI files');
      document.querySelector('#fold-kinds [data-kind="all"]').click();
      document.querySelector('#fold-head [data-sort="size"]').click();
      equal(names()[0], 'network.vsdx', 'the largest file');
      document.querySelector('#fold-head [data-sort="path"]').click();
      equal(names()[0], 'events.yml', 'the first file by path');
    });
    await check('a file that is not drawn says what was read of it', async () => {
      folderRow('main.tf').row.click();
      const more = await until(() => document.querySelector('#fold-list .fold-more'), 'what was read');
      ok(/knows this as a Terraform file and does not draw it yet/.test(more.textContent) && /shop_web/.test(more.textContent), `it says ${show(more.textContent)}`);
      ok(isOpen('modal-folder'), 'the list closed');
    });
    await check('a file that is drawn opens in the editor, and saves back to the folder', async () => {
      $('live').dataset.state = 'awaited';
      folderRow('checkout.mmd').row.click();
      await until(() => docName() === 'checkout.mmd' && isSettled(), 'the file to open');
      ok(!isOpen('modal-folder'), 'the list stayed open');
      expectLive('the file');
      await append('  Pay --> Zebra[Zebra crossing]\n');
      save();
      await said(/^Saved checkout\.mmd$/);
      equal(checkout.text(), source(), 'what the file holds');
    });
    await check('the list comes back at that file, and knows what was saved', async () => {
      key('l', { altKey: true, code: 'KeyL' });
      await until(() => isOpen('modal-folder'), 'the list');
      equal([...document.querySelectorAll('#fold-list .is-current b')].map((b) => b.textContent), ['checkout.mmd'], 'the file that is marked');
      await until(() => { $('fold-search').value = 'zebra crossing'; $('fold-search').dispatchEvent(new Event('input', { bubbles: true })); return names().includes('checkout.mmd'); }, 'the saved text to be found', 5000);
      await searchFolder('');
      key('Escape');
      await until(() => !isOpen('modal-folder'), 'the list to close');
    });
    await check('the next file opens without the list, and Markdown as its diagram', async () => {
      $('live').dataset.state = 'awaited';
      await command('Next file in the folder');
      await until(() => docName() === 'login.puml' && isSettled(), 'the next file', 60000);
      expectLive('the next file');
      $('live').dataset.state = 'awaited';
      await command('Previous file in the folder');
      await until(() => docName() === 'checkout.mmd' && isSettled(), 'the file before');
      $('live').dataset.state = 'awaited';
      await command('Previous file in the folder');
      await until(() => docName() === 'README.mmd' && isSettled(), 'the Markdown file');
      equal(source(), 'flowchart LR\n  Cart --> Checkout', 'the text');
    });
    await check('a Visio drawing opens from the list as a draw.io one, and a workspace as its diagrams', async () => {
      const fromList = async (name, opened) => {
        key('l', { altKey: true, code: 'KeyL' });
        await until(() => isOpen('modal-folder'), 'the list');
        $('live').dataset.state = 'awaited';
        folderRow(name).row.click();
        await until(() => docName() === opened && isSettled(), `${name} to open`, 60000);
        expectLive(name);
      };
      await fromList('network.vsdx', 'network.drawio');
      equal([chip(), pageTabs()], ['draw.io', ['Core switches', 'DMZ & firewalls']], 'what the drawing opens as, and its pages');
      ok(drawn('Core switch A') && drawn('Core switch B'), `its first page shows ${words()}`);
      await fromList('workspace.dsl', 'workspace.dsl');
      equal([chip(), pageTabs()], ['Structurizr', ['Containers', 'Landscape']], 'what the workspace opens as, and its pages: the view that it defines first');
    });
    await check('closing the folder takes its commands and its button away', async () => {
      await command('Close the folder');
      ok($('btn-folder').hidden, 'the button is still there');
      ok(!(await offers('Read the folder again')), 'reading it again is still on offer');
    });
  });

  /* The folders that were opened are kept in the browser's own database, each by the way into it
     that the browser gave. A folder that is kept in the page, as the folders of these tests are,
     cannot go into that database, and a page that is opened from the disk, as the page under
     test is, gets no folder of the browser's own to try it on. So the database is stood in for
     here: by one that keeps its rows in the tab, across a reload, and the way into a folder by
     the folder's name. The folder is made anew in each page, and answers as a way into a folder
     does: whether it is the same folder as another, whether it may be read, and that it is gone. */
  let teamAgain = null;
  function keepsFolders() {
    const team = Object.assign(diskFolder('team', diskFile('checkout.mmd', 'flowchart LR\n  Cart --> Pay\n'), diskFolder('flows', diskFile('login.puml', '@startuml\nAlice -> Bob: Sign in\n@enduml\n'))),
      { may: 'granted', answers: [], asked: 0, gone: false });
    const inside = team.entries;
    team.entries = () => { if (team.gone) throw Object.assign(new Error('A requested file or directory could not be found.'), { name: 'NotFoundError' }); return inside.call(team); };
    team.isSameEntry = async (other) => other === team;
    team.queryPermission = async () => team.may;
    team.requestPermission = async () => { team.asked++; return team.answers.shift() || 'denied'; };
    const folders = { team };
    const ROWS = 'allograph-test-folders';
    const rows = () => { try { return JSON.parse(sessionStorage.getItem(ROWS) || '[]'); } catch (_) { return []; } };
    const keep = (list) => sessionStorage.setItem(ROWS, JSON.stringify(list));
    const asked = (result) => ({ result, onsuccess: null, onerror: null, onblocked: null, onupgradeneeded: null });
    const soon = (request) => { setTimeout(() => { if (request.onsuccess) request.onsuccess(); }, 0); return request; };
    const db = {
      close() {},
      createObjectStore() {},
      transaction() {
        const step = { oncomplete: null, onerror: null, onabort: null, error: null };
        step.objectStore = () => ({
          getAll: () => asked(rows().map((row) => ({ ...row, handle: folders[row.handle] })).filter((row) => row.handle)),
          put: (value) => { keep([...rows().filter((row) => row.id !== value.id), { ...value, handle: value.handle.name }]); return asked(value.id); },
          delete: (id) => { keep(rows().filter((row) => row.id !== id)); return asked(undefined); },
          clear: () => { keep([]); return asked(undefined); }
        });
        setTimeout(() => { if (step.oncomplete) step.oncomplete(); }, 0);
        return step;
      }
    };
    Object.defineProperty(window, 'indexedDB', { configurable: true, value: { open: () => soon(asked(db)), deleteDatabase: () => soon(asked(undefined)) } });
    teamAgain = team;
  }
  test('Folder: one that was opened is offered again, and opened by the way that was kept', { saved: { startScreen: true }, before: keepsFolders },
    async (check) => {
      await ready();
      window.showDirectoryPicker = async () => teamAgain;
      await check('a folder that is opened is kept, and while it is open it is not the one to open again', async () => {
        ok(isOpen('modal-start') && $('start-again').hidden, 'a folder is offered before any was opened');
        $('start-folder').click();
        await folderRead();
        equal([$('fold-heading').textContent, names().sort()], ['team', ['checkout.mmd', 'login.puml']], 'the folder and its files');
        $('live').dataset.state = 'awaited';
        folderRow('checkout.mmd').row.click();
        await until(() => docName() === 'checkout.mmd' && isSettled(), 'the file to open');
        ok(!(await offers('Open the last folder again')), 'the folder that is open is offered to be opened again');
        ok(await offers('Close the folder and forget it'), 'forgetting it is not on offer');
      });
    },
    async (check) => {
      await ready();
      await check('when allograph opens again, the start screen offers the folder', async () => {
        await until(() => isOpen('modal-start') && !$('start-again').hidden, 'the folder to be offered');
        equal([...document.querySelectorAll('#start-folders button')].map((b) => [b.textContent, b.dataset.tip]), [['team', '2 files \u00b7 opened today']], 'the folders on offer');
      });
      await check('a click opens it by the way that was kept, at the file that was opened from it last', async () => {
        document.querySelector('#start-folders button').click();
        await folderRead();
        equal([isOpen('modal-start'), $('fold-heading').textContent, names().sort()], [false, 'team', ['checkout.mmd', 'login.puml']], 'the list');
        equal([...document.querySelectorAll('#fold-list .is-current b')].map((b) => b.textContent), ['checkout.mmd'], 'the file that is marked');
        key('Escape');
        await until(() => !isOpen('modal-folder'), 'the list to close');
      });
      await check('the browser is asked whether allograph may read it, and where it says no, that is said', async () => {
        await command('Close the folder');
        Object.assign(teamAgain, { may: 'prompt', answers: ['denied', 'granted'], asked: 0 });
        clearToasts();
        await command('Open the last folder again');
        await said(/^The browser did not let allograph into team$/);
        ok(!isOpen('modal-folder'), 'the list opened all the same');
        await command('Open the last folder again');
        await folderRead();
        equal([teamAgain.asked, $('fold-heading').textContent], [2, 'team'], 'how often the browser was asked, and what opened');
        teamAgain.may = 'granted';
        key('Escape');
        await until(() => !isOpen('modal-folder'), 'the list to close');
      });
      await check('a folder that is gone says so, and one that is forgotten is no longer offered', async () => {
        await command('Close the folder');
        teamAgain.gone = true;
        clearToasts();
        await command('Open the last folder again');
        await said(/^team is no longer where it was: it was moved, renamed or deleted$/);
        ok(!isOpen('modal-folder'), 'the list opened');
        await command('Forget the folders that were opened');
        await said(/^1 folder is no longer offered to be opened again$/);
        ok(!(await offers('Open the last folder again')), 'it is still offered');
        await command('Start screen');
        await until(() => isOpen('modal-start'), 'the start screen');
        ok($('start-again').hidden, 'the start screen still offers it');
      });
    });

  // A folder of an engagement: what counts of it, an archive of two years, an older flow, and a
  // copy that a program left behind.
  const engagementFolder = () => diskFolder('engagement',
    diskFile('overview.mmd', 'flowchart LR\n  web --> api\n'), diskFile('notes.bak', 'x'),
    diskFolder('apis', diskFile('shop.yaml', 'openapi: 3.0.3\ninfo:\n  title: Shop\n  version: "1"\npaths: {}\n')),
    diskFolder('flows', diskFile('login.puml', '@startuml\nAlice -> Bob: hi\n@enduml\n'), diskFolder('old', diskFile('login-v1.puml', '@startuml\nAlice -> Bob: old\n@enduml\n'))),
    diskFolder('archive', diskFolder('2019', diskFile('overview.mmd', 'flowchart LR\n  a --> b\n')), diskFolder('2020', diskFile('overview.mmd', 'flowchart LR\n  a --> c\n'))));
  // Waits for the list to say a line under the name of the folder, after it was read again.
  async function leadOf(expected) {
    try { await until(() => isOpen('modal-folder') && $('fold-lead').textContent === expected, 'the list', 15000); } catch (_) { equal($('fold-lead').textContent, expected, 'the line under the name of the folder'); }
  }
  const kindTabs = () => [...document.querySelectorAll('#fold-kinds button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim());
  const foldersOffered = () => [...document.querySelectorAll('#fold-dirs button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim() + (b.getAttribute('aria-pressed') === 'true' ? '' : ' (left out)'));
  const leftOutRows = () => [...document.querySelectorAll('#fold-list .fold-out')].map((row) => [row.querySelector('.chip').textContent, row.querySelector('b').textContent]);
  async function leaveOut(text) {
    $('fold-out').value = text;
    $('fold-out').dispatchEvent(new Event('input', { bubbles: true }));
    ok(!$('fold-out-apply').disabled, 'the list cannot be applied');
    $('fold-out-apply').click();
  }
  // A template of Helm's as real charts have them: under "metadata" a name that Helm fills in,
  // and then a hundred and twenty lines that are set in, none of them a name.
  const HELM_INGRESS = ['{{- $name := default .Chart.Name .Values.nameOverride }}', '{{- range .Values.ingresses }}', '---', 'apiVersion: networking.k8s.io/v1', 'kind: Ingress', 'metadata:', '  name: {{ $name }}-{{ .hostname }}', '  labels:',
    ...Array.from({ length: 40 }, (unused, i) => `    {{- if .label${i} }}\n    part-${i}: {{ .label${i} | quote }}\n    {{- end }}`), 'spec:', '  rules:', '    - host: {{ .hostname }}', '{{- end }}', ''].join('\n');
  // A README as many are: a logo in a tag of HTML first, a manifest shown as an example, and a diagram.
  const README_WITH_LOGO = '<p align="center">\n  <img src="logo.svg" alt="Shop" width="120">\n</p>\n\n# Shop\n\nHow it is deployed:\n\n```yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\n```\n\nWho uses it:\n\n```mermaid\nflowchart LR\n  customer((Customer)) --> web[Web]\n```\n';
  test('Folder: what the folders of real repositories showed of its list', {}, async (check) => {
    await ready();
    window.showDirectoryPicker = async () => diskFolder('charts',
      diskFolder('templates', diskFile('ingress.yaml', HELM_INGRESS)), diskFile('README.md', README_WITH_LOGO),
      diskFile('notes.md', '# Notes\n\nA manifest, as it is written:\n\napiVersion: v1\nkind: Service\nmetadata:\n  name: web\n'), diskFile('overview.mmd', 'flowchart LR\n  web --> api\n'));
    key('o', { altKey: true, code: 'KeyO' });
    const said = (name) => { const row = folderRow(name); return row ? [row.kind, row.under, row.holds, row.opens] : null; };
    await check('a template of Helm\u2019s with many lines under its metadata is listed, and does not hold the page', async () => {
      // Looking for the name under "metadata" took each of those lines in several ways, and tried them all: the page stood still.
      await folderRead();
      equal([$('fold-lead').textContent, said('ingress.yaml')], ['4 files: 3 that allograph opens, 0 more that it knows', ['Kubernetes', 'templates/', 'Ingress \u00b7 a template of Helm\u2019s, not yet filled in', true]], 'the folder and the template');
    });
    await check('a file that is named as Markdown is Markdown: one that starts with a tag of HTML, and one that shows the lines of a manifest', async () => {
      equal([said('README.md'), said('notes.md')], [['Markdown', 'Shop', '1 diagram block: Mermaid', true], ['Markdown', 'Notes', 'No diagram in it', false]], 'the two files of Markdown');
    });
    await check('what such a README draws is in the inventory of the folder', async () => {
      $('fold-inventory').click();
      await invRead();
      equal(invRows().map((row) => row[0]), ['api', 'Customer', 'webalso Web'], 'the components: of the drawing and of the README');
      $('inv-close').click();
      await until(() => !isOpen('modal-inventory'), 'the inventory to close');
      await command('Close the folder');
    });
  });

  test('Folder: what counts of it, and the folders and files that are left out', {}, async (check) => {
    await ready();
    window.showDirectoryPicker = async () => engagementFolder();
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    await check('all of a folder counts until something is left out, and its folders stand ready to be', async () => {
      key('Escape');
      await until(() => !isOpen('modal-folder'), 'the list to close');
      await command('What counts in the folder\u2026');
      await until(() => isOpen('modal-folder'), 'the list');
      equal([$('fold-scope').open, $('fold-scope-said').textContent, $('fold-lead').textContent, foldersOffered(), $('fold-out-apply').disabled],
        [true, 'All of the folder', '7 files: 6 that allograph opens, 0 more that it knows', ['apis/ 1', 'archive/ 2', 'flows/ 2'], true], 'the panel of what counts');
    });
    await check('a click on a folder leaves it out: its files are no longer listed, counted or searched', async () => {
      document.querySelector('#fold-dirs [data-dir="archive"]').click();
      await leadOf('5 files: 4 that allograph opens, 0 more that it knows. 1 folder is left out');
      equal([$('fold-out').value, $('fold-scope-said').textContent, foldersOffered(), kindTabs()],
        ['/archive/', '1 folder left out', ['apis/ 1', 'archive/ (left out)', 'flows/ 2'], ['All 5', 'Mermaid 1', 'PlantUML 2', 'OpenAPI 1', 'Other 1', 'Left out 1']], 'what the panel and the kinds say');
      await searchFolder('overview');
      equal(names(), ['overview.mmd'], 'the files that a search for the name finds: the one that counts, and neither of the archive');
      await searchFolder('');
    });
    await check('a name and a pattern leave out too, and what is left out is listed', async () => {
      await leaveOut('/archive/\n*.bak\nold/\n');
      await leadOf('3 files: 3 that allograph opens, 0 more that it knows. 2 folders and 1 file are left out');
      document.querySelector('#fold-kinds [data-kind="out"]').click();
      equal([leftOutRows(), names()], [[['Folder', 'archive/'], ['Folder', 'flows/old/'], ['File', 'notes.bak']], []], 'what is left out, in place of the files');
    });
    await check('the components and the inventory are of what counts, and say what does not', async () => {
      $('fold-inventory').click();
      await invRead();
      const said = textOf(document.querySelector('#inv-result .cmp-sum'));
      ok(said.endsWith(' 2 folders and 1 file are left out of what counts of the folder, and are not in the tables.'), `the inventory says ${show(said)}`);
      const listed = invRows().map((row) => row[0]);
      ok(listed.includes('web') && !listed.includes('a') && !listed.includes('c'), `its components are ${show(listed)}`);
      $('inv-close').click();
      await until(() => !isOpen('modal-inventory'), 'the inventory to close');
      key('l', { altKey: true, code: 'KeyL' });
      await until(() => isOpen('modal-folder'), 'the list');
    });
    await check('each can be taken back in: by its own line where it has one, and else by a line that says so', async () => {
      document.querySelector('#fold-kinds [data-kind="out"]').click();
      [...document.querySelectorAll('#fold-list [data-back]')].find((button) => button.dataset.back === 'flows/old/').click();
      await leadOf('4 files: 4 that allograph opens, 0 more that it knows. 3 files are left out');
      equal([$('fold-out').value, leftOutRows()], ['/archive/\n*.bak\nold/\n!/flows/old/', [['File', 'archive/2019/overview.mmd'], ['File', 'archive/2020/overview.mmd'], ['File', 'notes.bak']]],
        'the list, and what is left out: with a line that takes back in, a folder is gone into and its files are told one by one');
      document.querySelector('#fold-dirs [data-dir="archive"]').click();
      await leadOf('6 files: 6 that allograph opens, 0 more that it knows. 1 file is left out');
      equal([$('fold-out').value, foldersOffered()], ['*.bak\nold/\n!/flows/old/', ['apis/ 1', 'archive/ 2', 'flows/ 2']], 'the list without the line of the archive');
    });
    await check('the list is kept for the folder: opened again, it leaves out the same, and an empty list leaves out nothing', async () => {
      key('Escape');
      await until(() => !isOpen('modal-folder'), 'the list to close');
      await command('Close the folder');
      key('o', { altKey: true, code: 'KeyO' });
      await leadOf('6 files: 6 that allograph opens, 0 more that it knows. 1 file is left out');
      equal($('fold-out').value, '*.bak\nold/\n!/flows/old/', 'the list of the folder that was opened again');
      await leaveOut('');
      await leadOf('7 files: 6 that allograph opens, 0 more that it knows');
      equal([$('fold-scope-said').textContent, kindTabs().includes('Left out 1'), kindTabs()[0]], ['All of the folder', false, 'All 7'], 'nothing is left out');
      key('Escape');
    });
  });

  // What the whole trees of real projects showed of what counts. A folder with more files than a
  // list holds: 3,000 that a tool generated, and two small folders that are read after them.
  const pageOf = (name) => ({ kind: 'file', name, getFile: async () => new File(['x'], name) });
  const largeFolder = () => diskFolder('large',
    diskFile('overview.mmd', 'flowchart LR\n  web --> api\n'),
    diskFolder('generated', ...Array.from({ length: 3000 }, (unused, n) => pageOf(`page-${String(n + 1).padStart(4, '0')}.txt`))),
    diskFolder('apis', diskFile('shop.yaml', 'openapi: 3.0.3\ninfo:\n  title: Shop\n  version: "1"\npaths: {}\n'), diskFile('pay.yaml', 'openapi: 3.0.3\ninfo:\n  title: Pay\n  version: "1"\npaths: {}\n')),
    diskFolder('flows', diskFile('login.puml', '@startuml\nAlice -> Bob: hi\n@enduml\n')));
  const leftOutSorted = () => leftOutRows().map((row) => row.join(' ')).sort();
  const foldersOnOffer = () => [...document.querySelectorAll('#start-folders button')].map((b) => [b.textContent, b.dataset.tip]);
  test('Folder: what the trees of real projects showed of what counts', { before: keepsFolders }, async (check) => {
    await ready();
    window.showDirectoryPicker = async () => engagementFolder();
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    $('fold-scope').open = true;
    await check('two stars stand for folders: any or none before a name, any between two names, and all that is in a folder', async () => {
      await leaveOut('**/archive/');
      await leadOf('5 files: 4 that allograph opens, 0 more that it knows. 1 folder is left out');
      document.querySelector('#fold-kinds [data-kind="out"]').click();
      equal(leftOutRows(), [['Folder', 'archive/']], 'no folder before the name: the one at the top');
      await leaveOut('**/old/');
      await leadOf('6 files: 5 that allograph opens, 0 more that it knows. 1 folder is left out');
      equal(leftOutRows(), [['Folder', 'flows/old/']], 'a folder before the name');
      await leaveOut('archive/**/overview.mmd');
      await leadOf('5 files: 4 that allograph opens, 0 more that it knows. 2 files are left out');
      equal(leftOutSorted(), ['File archive/2019/overview.mmd', 'File archive/2020/overview.mmd'], 'any folders between: the two of the archive, and not the one at the top');
      await leaveOut('flows/**');
      await leadOf('5 files: 4 that allograph opens, 0 more that it knows. 1 folder and 1 file are left out');
      equal(leftOutSorted(), ['File flows/login.puml', 'Folder flows/old/'], 'all that is in the folder, and not the folder itself');
    });
    await check('a folder of which a pattern leaves out every file is not left out itself: none of it counts, and a click leaves it out', async () => {
      equal(foldersOffered(), ['apis/ 1', 'archive/ 2', 'flows/ 0'], 'the folders at the top');
      document.querySelector('#fold-dirs [data-dir="flows"]').click();
      await leadOf('5 files: 4 that allograph opens, 0 more that it knows. 1 folder is left out');
      equal([$('fold-out').value, foldersOffered()], ['flows/**\n/flows/', ['apis/ 1', 'archive/ 2', 'flows/ (left out)']], 'the list after a click, and the folders');
      document.querySelector('#fold-dirs [data-dir="flows"]').click();
      await leadOf('5 files: 4 that allograph opens, 0 more that it knows. 1 folder and 1 file are left out');
      equal([$('fold-out').value, foldersOffered()], ['flows/**', ['apis/ 1', 'archive/ 2', 'flows/ 0']], 'the list after a second click, and the folders');
    });
    await check('a folder with more files than a list holds says how many more there are, and each folder at its top how many of all its files count', async () => {
      await closeList();
      await command('Close the folder');
      window.showDirectoryPicker = async () => largeFolder();
      key('o', { altKey: true, code: 'KeyO' });
      await until(() => isOpen('modal-folder') && /^\d+ files/.test($('fold-lead').textContent), 'the large folder to be read', 60000);
      equal($('fold-lead').textContent, '3000 files: 1 that allograph opens, 0 more that it knows. 4 more are not listed: a folder is read up to 3000 files, and What counts makes room for them', 'the line under the name of the folder');
      equal(foldersOffered(), ['apis/ 2', 'flows/ 1', 'generated/ 3000'], 'the folders at the top: also the two that are read after the files that are listed');
      document.querySelector('#fold-dirs [data-dir="generated"]').click();
      await leadOf('4 files: 4 that allograph opens, 0 more that it knows. 1 folder is left out');
      equal([foldersOffered(), names().sort()], [['apis/ 2', 'flows/ 1', 'generated/ (left out)'], ['login.puml', 'overview.mmd', 'pay.yaml', 'shop.yaml']], 'with the large one left out, there is room for the others');
    });
    await check('of a folder that is offered again, how many of its files count is what is said of it', async () => {
      await closeList();
      await command('Close the folder');
      window.showDirectoryPicker = async () => teamAgain;
      key('o', { altKey: true, code: 'KeyO' });
      await leadOf('2 files: 2 that allograph opens, 0 more that it knows');
      await until(() => foldersOnOffer().length === 1, 'the folder to be kept');
      equal(foldersOnOffer(), [['team', '2 files \u00b7 opened today']], 'the folder on offer, as it was opened');
      document.querySelector('#fold-dirs [data-dir="flows"]').click();
      await leadOf('1 file: 1 that allograph opens, 0 more that it knows. 1 folder is left out');
      try { await until(() => foldersOnOffer()[0][1] !== '2 files \u00b7 opened today', 'the offer to say what counts', 5000); } catch (_) { /* the check below says what it is */ }
      equal(foldersOnOffer(), [['team', '1 file \u00b7 opened today']], 'the folder on offer, with a folder of it left out');
      key('Escape');
    });
  });

  // A folder with settings of its own, in the file that keeps them at its top: an archive that
  // is left out, two rules, a name that a package leaves out, and a note on a comparison.
  const SETTINGS_WAS = { allograph: 'settings', version: 1, folder: 'engagement', leftOut: ['/archive/'], rules: ['no cycles', 'no: web -> db'], leaveOutNames: ['Acme'], notes: [{ of: ['a.mmd', 'b.mmd'], text: ['comment web: why?'] }] };
  const settingsWritten = (settings) => `${JSON.stringify(settings, null, 2)}\n`;
  const settingsSaid = () => [$('fold-settings-said').textContent, $('fold-settings-save').textContent, $('fold-settings-save').disabled];
  async function closeList() {
    key('Escape');
    await until(() => !isOpen('modal-folder'), 'the list to close');
  }
  // The rules that are in use, as the window of the rules has them, and whose it says they are.
  async function rulesInUse() {
    await command('Check the rules\u2026');
    await until(() => isOpen('modal-rules'), 'the rules');
    return [$('rules-text').value, $('rules-of').hidden ? '' : $('rules-of').textContent.split('.')[0]];
  }
  test('Folder: its settings are kept in it, taken from it, and in use while it is open', {}, async (check) => {
    await ready();
    const file = diskFile('allograph.settings.json', settingsWritten(SETTINGS_WAS));
    const top = writableFolder('engagement', diskFile('overview.mmd', 'flowchart LR\n  web --> api\n  api --> db\n'), diskFolder('archive', diskFile('old.mmd', 'flowchart LR\n  a --> b\n')), file);
    window.showDirectoryPicker = async () => top;
    const open = async () => { clearToasts(); key('o', { altKey: true, code: 'KeyO' }); await folderRead(); };
    await check('a folder with settings of its own brings them into use: what counts of it, and its rules', async () => {
      await open();
      await said(/^engagement has settings of its own, which are in use while it is open: 2 rules, 1 name to leave out, notes on 1 comparison, 1 line of what counts\.$/);
      equal([$('fold-lead').textContent, $('fold-out').value, settingsSaid()], ['2 files: 1 that allograph opens, 0 more that it knows. 1 folder is left out', '/archive/', ['Its own, kept in the folder', 'Save in the folder', true]], 'the list of the folder, and what it says of its settings');
      await closeList();
      equal(await rulesInUse(), ['no cycles\nno: web -> db', 'These are the rules of engagement'], 'the rules, and whose they are');
    });
    await check('a change to one of them is the folder\u2019s: said not to be saved, and written into the folder when it is, while the browser keeps its own', async () => {
      $('rules-text').value += '\nlayers: web > api > db';
      $('rules-text').dispatchEvent(new Event('input', { bubbles: true }));
      await wait(400);
      await closeRules();
      await command('Settings of the folder\u2026');
      await until(() => isOpen('modal-folder'), 'the list');
      equal([$('fold-settings').open, settingsSaid()], [true, ['Its own, and not saved in the folder yet', 'Save in the folder', false]], 'what the list says of the settings');
      clearToasts();
      $('fold-settings-save').click();
      await said(/^Saved allograph\.settings\.json in engagement$/);
      equal([JSON.parse(file.text()).rules, JSON.parse(file.text()).leftOut, settingsSaid()[0]], [['no cycles', 'no: web -> db', 'layers: web > api > db'], ['/archive/'], 'Its own, kept in the folder'], 'what the file in the folder holds');
      await wait(400);
      equal(saved().rules, 'no cycles\n', 'the rules that the browser keeps as its own');
    });
    await check('when the folder is closed, the rules of the browser are back', async () => {
      await closeList();
      await command('Close the folder');
      equal(await rulesInUse(), ['no cycles\n', ''], 'the rules, which are no folder\u2019s');
      await closeRules();
    });
    await check('what was changed and not saved holds when the folder is opened again, until its file is another', async () => {
      await open();
      await leaveOut('');
      await leadOf('3 files: 2 that allograph opens, 0 more that it knows');
      equal(settingsSaid()[0], 'Its own, and not saved in the folder yet', 'what the list says after the change');
      await closeList();
      await command('Close the folder');
      await open();
      equal([$('fold-lead').textContent, settingsSaid()[0]], ['3 files: 2 that allograph opens, 0 more that it knows', 'Its own, and not saved in the folder yet'], 'the folder as it was left, with the change that is in no file');
      await closeList();
      await command('Close the folder');
      // A colleague's file takes the place of the one that the change was begun from.
      file.change(settingsWritten({ ...SETTINGS_WAS, rules: ['no cycles'] }));
      await open();
      await said(/^engagement has settings of its own, which are in use while it is open: 1 rule, 1 name to leave out, notes on 1 comparison, 1 line of what counts\. What was changed here and not saved is left behind: the file in the folder is another since\.$/);
      equal([$('fold-lead').textContent, settingsSaid()[0]], ['2 files: 1 that allograph opens, 0 more that it knows. 1 folder is left out', 'Its own, kept in the folder'], 'the folder by the file that is in it now');
      await closeList();
      await command('Close the folder');
    });
    await check('a folder with none uses those of the browser, and saving them in it makes them its own', async () => {
      const fresh = writableFolder('fresh', diskFile('overview.mmd', 'flowchart LR\n  web --> api\n'));
      window.showDirectoryPicker = async () => fresh;
      await open();
      equal(settingsSaid(), ['Those of this browser', 'Save them in the folder', false], 'what the list says of the settings');
      $('fold-settings-save').click();
      await said(/^Saved allograph\.settings\.json in fresh$/);
      equal([JSON.parse(fresh.made[0].text()), settingsSaid()], [{ allograph: 'settings', version: 1, folder: 'fresh', leftOut: [], rules: ['no cycles'], leaveOutNames: [] }, ['Its own, kept in the folder', 'Save in the folder', true]], 'the file that was made in the folder');
      await closeList();
    });
  });

  /* ============================================================
     COMPARE
     ============================================================ */
  // A Visio drawing of boxes, each [id, text], and of connectors glued to two of them, each
  // [id, from, to, text, cells]. A connector takes from its master that it ends in an arrow.
  // `more`: other shapes, and `glued`: what joins them. Master 6 is a stencil shape made of
  // parts, which keeps its text in one of them.
  function visioDrawing(boxes, wires, more = '', glued = '') {
    const NS = "xmlns='http://schemas.microsoft.com/office/visio/2012/main' xmlns:r='http://schemas.openxmlformats.org/officeDocument/2006/relationships'";
    const box = ([id, text]) => `<Shape ID='${id}' Type='Shape' Master='2'><Cell N='PinX' V='${id}'/><Cell N='PinY' V='5'/><Cell N='Width' V='1.5'/><Cell N='Height' V='0.75'/><Text>${text}</Text></Shape>`;
    const wire = ([id, , , text, cells]) => `<Shape ID='${id}' Type='Shape' Master='4'><Cell N='BeginX' V='1'/><Cell N='EndX' V='2'/>${cells || ''}${text ? `<Text>${text}</Text>` : ''}</Shape>`;
    const glue = ([id, from, to]) => (from ? `<Connect FromSheet='${id}' FromCell='BeginX' ToSheet='${from}'/>` : '') + (to ? `<Connect FromSheet='${id}' FromCell='EndX' ToSheet='${to}'/>` : '');
    return zip([
      ['[Content_Types].xml', '<Types/>'],
      ['visio/pages/pages.xml', `<Pages ${NS}><Page ID='0' Name='Page-1'/></Pages>`],
      ['visio/masters/masters.xml', `<Masters ${NS}><Master ID='2' NameU='Process'><Rel r:id='rId1'/></Master><Master ID='4' NameU='Dynamic connector'><Rel r:id='rId2'/></Master><Master ID='6' NameU='Server'><Rel r:id='rId3'/></Master></Masters>`],
      ['visio/masters/_rels/masters.xml.rels', "<Relationships xmlns='http://schemas.openxmlformats.org/package/2006/relationships'><Relationship Id='rId1' Type='x' Target='master1.xml'/><Relationship Id='rId2' Type='x' Target='master2.xml'/><Relationship Id='rId3' Type='x' Target='master3.xml'/></Relationships>"],
      ['visio/masters/master3.xml', `<MasterContents ${NS}><Shapes><Shape ID='5' Type='Group'><Cell N='Width' V='1'/><Shapes><Shape ID='6' Type='Shape'/><Shape ID='7' Type='Shape'><Text>Mail server</Text></Shape></Shapes></Shape></Shapes></MasterContents>`],
      ['visio/masters/master1.xml', `<MasterContents ${NS}><Shapes><Shape ID='5' Type='Shape'><Cell N='Width' V='1'/></Shape></Shapes></MasterContents>`],
      ['visio/masters/master2.xml', `<MasterContents ${NS}><Shapes><Shape ID='5' Type='Shape'><Cell N='BeginX' V='0'/><Cell N='EndX' V='1'/><Cell N='BeginArrow' V='0'/><Cell N='EndArrow' V='4'/><Cell N='LinePattern' V='1'/></Shape></Shapes></MasterContents>`],
      ['visio/pages/page1.xml', `<PageContents ${NS}><Shapes>${boxes.map(box).join('')}${more}${wires.map(wire).join('')}</Shapes><Connects>${wires.map(glue).join('')}${glued}</Connects></PageContents>`]
    ]);
  }

  // One small architecture in each notation: five components, two of them in a group, and four
  // dependencies. One dependency is written against the way it leads, and one line is loose.
  const ARCH = {
    'shop.mmd': 'flowchart LR\n  cs[Customer Service] -->|REST| pay[Payments]\n  pay -->|JDBC| ora[(Oracle DB)]\n  pay -.->|publishes events| kafka{{Kafka}}\n  kafka --> led[Ledger]\n  subgraph Core\n    pay\n    cs\n  end\n',
    'shop.puml': '@startuml\npackage Core {\n  [Customer Service] as cs\n  [Payments] as pay\n}\ndatabase "Oracle DB" as ora\nqueue Kafka as kafka\n[Ledger] as led\ncs --> pay : REST\npay --> ora : JDBC\npay ..> kafka : publishes events\nled <-- kafka\n@enduml\n',
    'shop.dot': 'digraph G {\n  subgraph cluster_core { label="Core"; cs [label="Customer\\nService"]; pay [label="Payments"]; }\n  ora [label="Oracle DB", shape=cylinder];\n  kafka [label="Kafka"]; led [label="Ledger"];\n  cs -> pay [label="REST"]; pay -> ora [label="JDBC"]; pay -> kafka [label="publishes events", style=dashed];\n  led -> kafka [dir=back];\n}\n',
    'shop.d2': 'core: Core {\n  cs: Customer Service\n  pay: Payments\n}\nora: Oracle DB {shape: cylinder}\nkafka: Kafka {shape: queue}\nled: Ledger\ncore.cs -> core.pay: REST\ncore.pay -> ora: JDBC\ncore.pay -> kafka: publishes events {style.stroke-dash: 3}\nled <- kafka\n',
    'shop.drawio': '<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>'
      + '<mxCell id="g" value="Core" style="swimlane;" vertex="1" parent="1"><mxGeometry x="0" y="0" width="400" height="200" as="geometry"/></mxCell>'
      + '<mxCell id="cs" value="Customer&lt;br&gt;Service" style="rounded=1;html=1;" vertex="1" parent="g"><mxGeometry x="20" y="40" width="120" height="40" as="geometry"/></mxCell>'
      + '<mxCell id="pay" value="Payments" style="rounded=1;" vertex="1" parent="g"><mxGeometry x="200" y="40" width="120" height="40" as="geometry"/></mxCell>'
      + '<UserObject label="Oracle DB" id="ora"><mxCell style="shape=cylinder3;" vertex="1" parent="1"><mxGeometry x="500" y="40" width="80" height="80" as="geometry"/></mxCell></UserObject>'
      + '<mxCell id="kafka" value="Kafka" style="rounded=0;" vertex="1" parent="1"><mxGeometry x="500" y="200" width="80" height="40" as="geometry"/></mxCell>'
      + '<mxCell id="led" value="Ledger" style="rounded=0;" vertex="1" parent="1"><mxGeometry x="700" y="200" width="80" height="40" as="geometry"/></mxCell>'
      + '<mxCell id="e1" value="REST" style="endArrow=classic;" edge="1" parent="1" source="cs" target="pay"><mxGeometry relative="1" as="geometry"/></mxCell>'
      + '<mxCell id="e2" style="" edge="1" parent="1" source="pay" target="ora"><mxGeometry relative="1" as="geometry"/></mxCell>'
      + '<mxCell id="e2l" value="JDBC" style="edgeLabel;" vertex="1" connectable="0" parent="e2"><mxGeometry relative="1" as="geometry"/></mxCell>'
      + '<mxCell id="e3" value="publishes events" style="dashed=1;" edge="1" parent="1" source="pay" target="kafka"><mxGeometry relative="1" as="geometry"/></mxCell>'
      + '<mxCell id="e4" style="startArrow=classic;endArrow=none;" edge="1" parent="1" source="led" target="kafka"><mxGeometry relative="1" as="geometry"/></mxCell>'
      + '<mxCell id="e5" value="loose" style="" edge="1" parent="1" source="led"><mxGeometry relative="1" as="geometry"/></mxCell>'
      + '</root></mxGraphModel></diagram></mxfile>',
    'shop.excalidraw': JSON.stringify({ type: 'excalidraw', version: 2, elements: [
      { id: 'f', type: 'frame', name: 'Core', x: 0, y: 0, width: 400, height: 200 },
      { id: 'cs', type: 'rectangle', x: 10, y: 10, width: 100, height: 40, frameId: 'f' }, { id: 'cst', type: 'text', text: 'Customer\nService', containerId: 'cs' },
      { id: 'pay', type: 'rectangle', x: 200, y: 10, width: 100, height: 40, frameId: 'f' }, { id: 'payt', type: 'text', text: 'Payments', containerId: 'pay' },
      { id: 'ora', type: 'ellipse', x: 500, y: 10, width: 100, height: 40 }, { id: 'orat', type: 'text', text: 'Oracle DB', containerId: 'ora' },
      { id: 'kafka', type: 'diamond', x: 500, y: 200, width: 100, height: 40 }, { id: 'kt', type: 'text', text: 'Kafka', containerId: 'kafka' },
      { id: 'led', type: 'rectangle', x: 700, y: 200, width: 100, height: 40 }, { id: 'lt', type: 'text', text: 'Ledger', containerId: 'led' },
      { id: 'a1', type: 'arrow', startBinding: { elementId: 'cs' }, endBinding: { elementId: 'pay' }, endArrowhead: 'arrow', startArrowhead: null, strokeStyle: 'solid' }, { id: 'a1t', type: 'text', text: 'REST', containerId: 'a1' },
      { id: 'a2', type: 'arrow', startBinding: { elementId: 'pay' }, endBinding: { elementId: 'ora' }, endArrowhead: 'arrow', strokeStyle: 'solid' }, { id: 'a2t', type: 'text', text: 'JDBC', containerId: 'a2' },
      { id: 'a3', type: 'arrow', startBinding: { elementId: 'pay' }, endBinding: { elementId: 'kafka' }, endArrowhead: 'arrow', strokeStyle: 'dashed' }, { id: 'a3t', type: 'text', text: 'publishes events', containerId: 'a3' },
      { id: 'a4', type: 'arrow', startBinding: { elementId: 'led' }, endBinding: { elementId: 'kafka' }, startArrowhead: 'arrow', endArrowhead: null },
      { id: 'a5', type: 'arrow', startBinding: { elementId: 'led' }, endBinding: null, endArrowhead: 'arrow' },
      { id: 'title', type: 'text', text: 'A title', x: 0, y: -50 }, { id: 'gone', type: 'rectangle', isDeleted: true }
    ] }),
    'shop.vsdx': () => visioDrawing(
      [[1, 'Customer\nService'], [2, 'Payments'], [3, 'Oracle DB'], [4, 'Kafka'], [5, 'Ledger']],
      [[10, 1, 2, 'REST'], [11, 2, 3, 'JDBC'], [12, 2, 4, 'publishes events', "<Cell N='LinePattern' V='2'/>"], [13, 5, 4, '', "<Cell N='BeginArrow' V='4'/><Cell N='EndArrow' V='0'/>"], [14, 5, 0, 'loose']],
      "<Shape ID='20' Type='Shape'><Section N='User'><Row N='msvStructureType'><Cell N='Value' V='\"Container\"'/></Row></Section><Cell N='Relationships' V='0' F='SUM(DEPENDSON(1,Sheet.1!SheetRef(),Sheet.2!SheetRef()))'/><Text>Core</Text></Shape>"
    ),
    'shop.xml': '<?xml version="1.0" encoding="UTF-8"?>\n<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="m1"><name xml:lang="en">Shop</name><elements>'
      + '<element identifier="cs" xsi:type="ApplicationComponent"><name>Customer Service</name></element><element identifier="pay" xsi:type="ApplicationComponent"><name>Payments</name></element>'
      + '<element identifier="ora" xsi:type="SystemSoftware"><name>Oracle DB</name></element><element identifier="kafka" xsi:type="SystemSoftware"><name>Kafka</name></element>'
      + '<element identifier="led" xsi:type="ApplicationComponent"><name>Ledger</name></element><element identifier="j" xsi:type="AndJunction"><name>Junction</name></element></elements><relationships>'
      + '<relationship identifier="r1" source="cs" target="pay" xsi:type="Serving"><name>REST</name></relationship><relationship identifier="r2" source="pay" target="ora" xsi:type="Access"><name>JDBC</name></relationship>'
      + '<relationship identifier="r3" source="pay" target="j" xsi:type="Flow"><name>publishes events</name></relationship><relationship identifier="r3b" source="j" target="kafka" xsi:type="Flow"></relationship>'
      + '<relationship identifier="r4" source="kafka" target="led" xsi:type="Flow"></relationship></relationships></model>',
    'workspace.dsl': 'workspace "Shop" {\n  model {\n    shop = softwareSystem "Core" {\n      cs = container "Customer Service"\n      pay = container "Payments" "Takes payments" "Java" {\n        -> ora "JDBC"\n      }\n    }\n    ora = softwareSystem "Oracle DB"\n    kafka = softwareSystem "Kafka"\n    led = softwareSystem "Ledger"\n    cs -> pay "REST"\n    pay -> kafka "publishes events"\n    kafka -> led\n  }\n  views {\n    dynamic shop "d" {\n      led -> cs "only in a view"\n    }\n  }\n}\n',
    'workspace.json': JSON.stringify({ name: 'Shop', model: { softwareSystems: [
      { id: '2', name: 'Core', containers: [
        { id: '1', name: 'Customer Service', relationships: [{ id: 'r1', sourceId: '1', destinationId: '3', description: 'REST', interactionStyle: 'Synchronous' }, { id: 'r9', sourceId: '1', destinationId: '4', linkedRelationshipId: 'r1' }] },
        { id: '3', name: 'Payments', relationships: [{ id: 'r2', sourceId: '3', destinationId: '4', description: 'JDBC' }, { id: 'r3', sourceId: '3', destinationId: '5', description: 'publishes events', interactionStyle: 'Asynchronous' }] }] },
      { id: '4', name: 'Oracle DB' }, { id: '5', name: 'Kafka', relationships: [{ id: 'r4', sourceId: '5', destinationId: '6' }] }, { id: '6', name: 'Ledger' }
    ] } }),
    'shop.graphml': '<?xml version="1.0"?><graphml xmlns="http://graphml.graphdrawing.org/xmlns"><key id="d0" for="node" attr.name="label" attr.type="string"/><key id="d1" for="edge" attr.name="label" attr.type="string"/><graph edgedefault="directed">'
      + '<node id="cs"><data key="d0">Customer Service</data></node><node id="pay"><data key="d0">Payments</data></node><node id="ora"><data key="d0">Oracle DB</data></node><node id="kafka"><data key="d0">Kafka</data></node><node id="led"><data key="d0">Ledger</data></node>'
      + '<edge source="cs" target="pay"><data key="d1">REST</data></edge><edge source="pay" target="ora"><data key="d1">JDBC</data></edge><edge source="pay" target="kafka"><data key="d1">publishes events</data></edge><edge source="kafka" target="led"/></graph></graphml>',
    'c4.mmd': 'C4Container\n  System_Boundary(core, "Core") {\n    Container(cs, "Customer Service")\n    Container(pay, "Payments", "Java", "Takes payments")\n  }\n  ContainerDb(ora, "Oracle DB", "Oracle")\n  ContainerQueue(kafka, "Kafka")\n  System(led, "Ledger")\n  Rel(cs, pay, "REST")\n  Rel(pay, ora, "JDBC")\n  Rel(pay, kafka, "publishes events")\n  Rel_Back(led, kafka, "")\n',
    'c4.puml': '@startuml\n!include <C4/C4_Container>\nSystem_Boundary(core, "Core") {\n  Container(cs, "Customer Service")\n  Container(pay, "Payments", "Java", "Takes payments")\n}\nContainerDb(ora, "Oracle DB", "Oracle")\nContainerQueue(kafka, "Kafka")\nSystem(led, "Ledger")\nRel(cs, pay, "REST")\nRel(pay, ora, "JDBC")\nRel(pay, kafka, "publishes events")\nRel_Back(led, kafka, "feeds")\n@enduml\n',
    'calls.mmd': 'sequenceDiagram\n  participant cs as Customer Service\n  participant pay as Payments\n  participant ora as Oracle DB\n  participant kafka as Kafka\n  participant led as Ledger\n  cs->>pay: REST\n  pay->>ora: JDBC\n  ora-->>pay: rows\n  pay-)kafka: publishes events\n  kafka-)led: delivers\n  pay-->>cs: done\n',
    'calls.puml': '@startuml\nparticipant "Customer Service" as cs\nparticipant Payments as pay\ndatabase "Oracle DB" as ora\nqueue Kafka as kafka\nparticipant Ledger as led\ncs -> pay : REST\npay -> ora : JDBC\nora --> pay : rows\npay ->> kafka : publishes events\nkafka ->> led : delivers\npay --> cs : done\n@enduml\n'
  };
  const archFile = (name) => (typeof ARCH[name] === 'function' ? ARCH[name]() : ARCH[name]);

  // What the window that compares shows.
  // A side: what its file is, its name, and what it holds or why it could not be read.
  const cmpSide = (side) => [...document.querySelector(`#cmp-${side} .cmp-file`).children].map((part) => part.textContent.replace(/\s+/g, ' ').trim()).join(' ');
  const cmpHolds = (side) => document.querySelector(`#cmp-${side} .cmp-file i`).textContent;
  const cmpRows = (group) => [...document.querySelectorAll(`#cmp-result [data-group="${group}"] .cmp-row`)].map((row) => [row.querySelector('b').textContent, (row.querySelector('i') || { textContent: '' }).textContent]);
  const cmpGroups = () => [...document.querySelectorAll('#cmp-result .cmp-group')].map((group) => group.dataset.group);
  const cmpSummary = () => { const p = document.querySelector('#cmp-result .cmp-sum'); return p ? p.firstChild.textContent.trim() : null; };
  const cmpNotes = () => [...document.querySelectorAll('#cmp-result > .cmp-note')].map((note) => note.textContent);
  // Both files are read, and either they are set side by side or one of them says why not.
  const compared = () => until(() => !/Reading/.test($('modal-compare').textContent) && (cmpSummary() || document.querySelector('#modal-compare .cmp-file.is-error')), 'the comparison', 90000);
  // Gives a side of the window a file, through its picker.
  async function sideFile(side, name, content) {
    const file = diskFile(name, content);
    window.showOpenFilePicker = async () => [file.handle];
    // The side is written anew when it has the file: a file before it may have had the same name.
    const was = document.querySelector(`#cmp-${side} .cmp-file`);
    document.querySelector(`#cmp-${side} [data-from="file"]`).click();
    await until(() => document.querySelector(`#cmp-${side} .cmp-file`) !== was && cmpSide(side).includes(name) && !/Reading/.test(cmpSide(side)), `${name} to be read`, 90000);
  }
  async function compareFiles([beforeName, before], [afterName, after]) {
    await sideFile('before', beforeName, before);
    await sideFile('after', afterName, after);
    await compared();
  }
  const openCompare = async () => { await command('Compare two files\u2026'); await until(() => isOpen('modal-compare'), 'the window that compares'); };
  // Answers a guess, or takes an answer back, by the button on its row.
  function cmpAnswer(group, text, label) {
    const row = [...document.querySelectorAll(`#cmp-result [data-group="${group}"] .cmp-row`)].find((one) => one.textContent.includes(text));
    ok(row, `no row with "${text}" in ${group}`);
    const button = [...row.querySelectorAll('button')].find((b) => b.textContent.trim() === label);
    ok(button, `the row has no button "${label}"`);
    button.click();
  }
  const SAME = 'The two files hold the same: 5 components and 4 dependencies.';

  test('Compare: one architecture reads the same from every notation', {}, async (check) => {
    await ready();
    await openCompare();
    for (const name of Object.keys(ARCH).filter((one) => one !== 'shop.mmd')) {
      await check(`${name} holds what the Mermaid flowchart holds`, async () => {
        await compareFiles(['shop.mmd', ARCH['shop.mmd']], [name, archFile(name)]);
        equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], [SAME, []], `the comparison with ${name}`);
      });
    }
    await check('a line that is attached at one end only is left out, and that is said', async () => {
      await compareFiles(['shop.mmd', ARCH['shop.mmd']], ['shop.drawio', ARCH['shop.drawio']]);
      equal(cmpNotes(), ['shop.drawio: 1 line of the drawing is not attached to a shape at both ends, and is left out.'], 'the note of the draw.io file');
      await compareFiles(['shop.mmd', ARCH['shop.mmd']], ['shop.vsdx', archFile('shop.vsdx')]);
      equal(cmpNotes(), ['shop.vsdx: 1 connector of the drawing is not glued to a shape at both ends, and is left out.'], 'the note of the Visio drawing');
      ok(/^Visio shop\.vsdx Visio drawing \u00b7 5 components \u00b7 4 dependencies$/.test(cmpSide('after')), `the side says ${show(cmpSide('after'))}`);
    });
    await check('classes and entities read the same from Mermaid and PlantUML, whose notes are no components', async () => {
      await compareFiles(
        ['model.mmd', 'classDiagram\n  class Order {\n    +int id\n    +pay()\n  }\n  class Customer\n  class Payment\n  class Entity\n  Customer "1" --> "*" Order : places\n  Order ..> Payment : uses\n  Entity <|-- Order\n  Order *-- Line\n'],
        ['model.puml', '@startuml\nclass Order {\n  +id: int\n  +pay()\n}\nclass Customer\nclass Payment\nclass Entity\nclass Line\nCustomer --> Order : places\nOrder ..> Payment : uses\nEntity <|-- Order\nOrder *-- Line\nnote right of Order : a note here\nnote "floating" as N1\n@enduml\n']
      );
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], [SAME, []], 'the two class diagrams');
      await compareFiles(
        ['data.mmd', 'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ LINE : has\n'],
        ['data.puml', '@startuml\nentity CUSTOMER\nentity ORDER\nentity LINE\nCUSTOMER ||--o{ ORDER : places\nORDER ||--|{ LINE : has\n@enduml\n']
      );
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], ['The two files hold the same: 3 components and 2 dependencies.', []], 'the two entity diagrams');
      await compareFiles(['shop.mmd', ARCH['shop.mmd']], ['shop.vsdx', archFile('shop.vsdx')]);
    });
    await check('two notations are said to be two, and their looks are not compared', async () => {
      equal(cmpRows('looks'), [['A Mermaid flowchart and a Visio drawing: how each of the two is drawn is not compared.', '']], 'what is said of the looks');
    });
    await check('models and other files that are not drawings are read as well', async () => {
      const holds = async (name, content) => { await compareFiles([name, content], [name, content]); return cmpHolds('after'); };
      const xmi = '<?xml version="1.0" encoding="UTF-8"?>\n<xmi:XMI xmi:version="2.1" xmlns:xmi="http://schema.omg.org/spec/XMI/2.1" xmlns:uml="http://www.eclipse.org/uml2/5.0.0/UML"><uml:Model xmi:id="m" name="Shop"><packagedElement xmi:type="uml:Package" xmi:id="p" name="Core">'
        + '<packagedElement xmi:type="uml:Class" xmi:id="cs" name="Customer Service"><ownedAttribute xmi:id="a1" name="payments" type="pay" association="as1"/></packagedElement>'
        + '<packagedElement xmi:type="uml:Class" xmi:id="pay" name="Payments"><generalization xmi:id="g1" general="base"/><interfaceRealization xmi:id="ir1" contract="ipay"/></packagedElement>'
        + '<packagedElement xmi:type="uml:Association" xmi:id="as1" name="REST" memberEnd="a1 a2"><ownedEnd xmi:id="a2" type="cs" association="as1"/></packagedElement></packagedElement>'
        + '<packagedElement xmi:type="uml:Class" xmi:id="base" name="Service"/><packagedElement xmi:type="uml:Interface" xmi:id="ipay" name="IPay"/><packagedElement xmi:type="uml:Component" xmi:id="ora" name="Oracle DB"/>'
        + '<packagedElement xmi:type="uml:Usage" xmi:id="u1" name="JDBC" client="pay" supplier="ora"/></uml:Model></xmi:XMI>';
      const bpmn = '<?xml version="1.0" encoding="UTF-8"?>\n<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" id="d"><process id="p1" name="Order"><startEvent id="s"/><task id="t1" name="Take order"/><exclusiveGateway id="g"/><task id="t2" name="Take payment"/><task id="t3" name="Refuse"/><endEvent id="e" name="Done"/>'
        + '<sequenceFlow id="f1" sourceRef="s" targetRef="t1"/><sequenceFlow id="f2" sourceRef="t1" targetRef="g"/><sequenceFlow id="f3" name="in stock" sourceRef="g" targetRef="t2"/><sequenceFlow id="f4" name="sold out" sourceRef="g" targetRef="t3"/><sequenceFlow id="f5" sourceRef="t2" targetRef="e"/></process></definitions>';
      const compose = 'services:\n  customer-service:\n    image: cs\n    depends_on:\n      - payments\n  payments:\n    image: pay\n    depends_on:\n      oracle-db:\n        condition: service_healthy\n      kafka:\n        condition: service_started\n  oracle-db:\n    image: oracle\n  kafka:\n    image: kafka\n  ledger:\n    image: ledger\n    depends_on: [kafka]\n';
      const dbml = 'Table users as U {\n  id int [pk]\n}\nTable orders {\n  id int [pk]\n  user_id int [ref: > users.id]\n}\nTable "order items" {\n  order_id int\n  product_id int\n}\nTable products {\n  id int\n}\nRef: "order items".order_id > orders.id\nRef named: products.id < "order items".product_id\n';
      const asyncapi = 'asyncapi: 3.0.0\ninfo:\n  title: Payments\n  version: 1.0.0\nchannels:\n  paid:\n    address: payments.paid\n  orders:\n    address: orders.placed\noperations:\n  sendPaid:\n    action: send\n    channel:\n      $ref: "#/channels/paid"\n  onOrder:\n    action: receive\n    channel:\n      $ref: "#/channels/orders"\n';
      equal(await holds('shop.xmi', xmi), 'UML model \u00b7 5 components \u00b7 4 dependencies', 'the UML model');
      equal(await holds('order.bpmn', bpmn), 'BPMN file \u00b7 4 components \u00b7 3 dependencies', 'the BPMN file, with its gateway and its start left out');
      equal(await holds('docker-compose.yml', compose), 'Docker Compose file \u00b7 5 components \u00b7 4 dependencies', 'the Compose file');
      equal(await holds('shop.dbml', dbml), 'DBML schema \u00b7 4 components \u00b7 3 dependencies', 'the DBML schema');
      // Things of one name are one component: the Deployment "web" and the Service that leads to it.
      equal(await holds('shop.k8s.yaml', MANIFEST), 'Kubernetes manifest \u00b7 9 components \u00b7 8 dependencies', 'the Kubernetes manifest');
      equal(await holds('shop.yaml', SHOP_API), 'OpenAPI description \u00b7 6 components \u00b7 5 dependencies', 'the OpenAPI description');
      equal(await holds('events.yaml', asyncapi), 'AsyncAPI description \u00b7 3 components \u00b7 2 dependencies', 'the AsyncAPI description');
      // A deployment against the drawing of it: the names are the same though they are written differently.
      await compareFiles(['shop.mmd', ARCH['shop.mmd']], ['docker-compose.yml', compose]);
      equal([cmpGroups(), cmpRows('talk')], [['talk', 'looks'], [['ledger \u2192 kafka', 'it was kafka \u2192 ledger']]], 'the Compose file against the flowchart');
    });
    await check('a file with nothing to compare says so on its side', async () => {
      await sideFile('before', 'plan.mmd', 'gantt\n  title Plan\n  section A\n  Task :a1, 2026-01-01, 3d\n');
      ok(/A Gantt chart has no components and dependencies to compare\./.test(cmpSide('before')), `a Gantt chart says ${show(cmpSide('before'))}`);
      await sideFile('before', 'needs.mmd', 'requirementDiagram\n  requirement login {\n    id: 1\n    text: sign in\n  }\n  element web {\n    type: app\n  }\n  web - satisfies -> login\n');
      equal(cmpHolds('before'), 'Mermaid requirement diagram \u00b7 2 components \u00b7 1 dependency', 'a requirement diagram');
      await sideFile('before', 'main.tf', 'resource "aws_instance" "shop" {}\n');
      ok(/allograph does not read a Terraform file for a comparison\./.test(cmpSide('before')), `a Terraform file says ${show(cmpSide('before'))}`);
      await sideFile('before', 'broken.drawio', '<mxfile><diagram>');
      ok(document.querySelector('#cmp-before .cmp-file.is-error'), `broken XML says ${show(cmpSide('before'))}`);
      equal(cmpSummary(), null, 'the comparison');
    });
  });

  test('Compare: what changed, and what is only a guess', {}, async (check) => {
    await ready();
    await openCompare();
    const before = visioDrawing(
      [[1, 'Customer Manager'], [2, 'Payments'], [3, 'Oracle DB'], [4, 'Legacy ESB'], [5, 'Ledger'], [6, 'Notification Service'], [7, 'Mainframe']],
      [[10, 1, 2, 'REST'], [11, 2, 3, 'JDBC'], [12, 2, 4, 'SOAP'], [13, 4, 5], [14, 4, 7], [15, 5, 3, 'JDBC'], [16, 2, 6, 'REST call']]
    );
    const after = 'flowchart LR\n  cs[Customer Service] -->|REST| pay[Payments]\n  pay -->|publishes events| kafka{{Kafka}}\n  kafka --> fraud[Fraud Detection Service]\n  kafka --> led[Ledger]\n  led -->|JDBC| ora[(Oracle DB)]\n  pay -.->|payment events| notif[Notification Service]\n';
    await compareFiles(['current.vsdx', before], ['proposal.mmd', after]);
    await check('a Visio drawing against Mermaid: what came, what went and what changed', async () => {
      equal(cmpRows('added'), [['Kafka', 'with 3 dependencies'], ['Fraud Detection Service', 'with 1 dependency']], 'the components added');
      equal(cmpRows('removed'), [['Legacy ESB', 'with 3 dependencies'], ['Mainframe', 'with 1 dependency']], 'the components removed');
      equal(cmpRows('linesAdded').map((row) => row[0]), ['Payments \u2192 Kafka', 'Kafka \u2192 Fraud Detection Service', 'Kafka \u2192 Ledger'], 'the dependencies added');
      equal(cmpRows('linesRemoved').map((row) => row[0]), ['Payments \u2192 Oracle DB', 'Payments \u2192 Legacy ESB', 'Legacy ESB \u2192 Ledger', 'Legacy ESB \u2192 Mainframe'], 'the dependencies removed');
      equal(cmpRows('talk'), [['Payments \u2192 Notification Service', 'synchronous \u2192 asynchronous, going by the words on the line; \u201cREST call\u201d \u2192 \u201cpayment events\u201d']], 'the communication that changed');
    });
    await check('a component under another name is a guess, and is asked about', async () => {
      equal(cmpRows('open'), [['Customer Manager \u2192 Customer Service', 'both names have \u201ccustomer\u201d, 1 of 1 neighbour is the same']], 'what is to confirm');
      equal(cmpRows('renamed'), [], 'what is taken for renamed before an answer');
      ok(!cmpRows('added').some((row) => /Customer/.test(row[0])) && !cmpRows('removed').some((row) => /Customer/.test(row[0])), 'a component to confirm is listed as added or removed');
      equal(cmpSummary(), '13 differences in what the two files hold, 1 of them to confirm. 4 components and 1 dependency are the same in both.', 'the summary');
      equal(cmpNotes(), ['2 dependencies of the components to confirm are not listed until you have answered.'], 'what waits for the answer');
    });
    await check('said to be the same, it is a rename, and its dependencies are the same ones', async () => {
      cmpAnswer('open', 'Customer Manager', 'The same');
      await until(() => cmpRows('renamed').length, 'the rename');
      equal(cmpRows('renamed'), [['Customer Manager \u2192 Customer Service', 'you said that the two are the same']], 'the rename');
      equal([cmpRows('open'), cmpNotes()], [[], []], 'what is still to confirm, and what waits');
      equal(cmpSummary(), '13 differences in what the two files hold. 4 components and 2 dependencies are the same in both.', 'the summary');
    });
    await check('the comparison is copied as a table in Markdown', async () => {
      const copy = await output(() => $('cmp-copy').click(), 'the copy');
      const lines = copy.text.split('\n');
      equal(lines[0], '# current.vsdx \u2192 proposal.mmd', 'its heading');
      ok(lines.includes('| Component renamed | Customer Manager \u2192 Customer Service |') && lines.includes('| Component added | Kafka |') && lines.includes('| Dependency removed | Payments \u2192 Oracle DB |')
        && lines.includes('| Communication changed | Payments \u2192 Notification Service: synchronous \u2192 asynchronous, going by the words on the line; \u201cREST call\u201d \u2192 \u201cpayment events\u201d |'), `the table is ${show(copy.text)}`);
    });
    await check('an answer is taken back, and said to be different the two are two components', async () => {
      cmpAnswer('renamed', 'Customer Manager', 'Undo');
      await until(() => cmpRows('open').length, 'the question again');
      cmpAnswer('open', 'Customer Manager', 'Different');
      await until(() => !cmpRows('open').length, 'the answer');
      ok(cmpRows('added').some((row) => row[0] === 'Customer Service') && cmpRows('removed').some((row) => row[0] === 'Customer Manager'), `added ${show(cmpRows('added'))}, removed ${show(cmpRows('removed'))}`);
      ok(cmpRows('linesAdded').some((row) => row[0] === 'Customer Service \u2192 Payments'), 'the dependency of the new component is not listed');
      $('cmp-again').click();
      await until(() => cmpRows('open').length, 'the question once more');
    });
    await check('swapped, what was added is removed', async () => {
      $('cmp-swap').click();
      await compared();
      equal(cmpRows('removed').map((row) => row[0]), ['Kafka', 'Fraud Detection Service'], 'the components removed');
      equal(cmpRows('open').map((row) => row[0]), ['Customer Service \u2192 Customer Manager'], 'what is to confirm');
    });
    await check('components with the same neighbours are a guess too', async () => {
      await compareFiles(
        ['old.mmd', 'flowchart LR\n  api[API] --> esb[Legacy ESB]\n  esb --> led[Ledger]\n  esb --> crm[CRM]\n'],
        ['new.d2', 'api: API\nbus: Kafka\nled: Ledger\ncrm: CRM\napi -> bus\nbus -> led\nbus -> crm\n']
      );
      equal(cmpRows('open'), [['Legacy ESB \u2192 Kafka', '3 of 3 neighbours are the same']], 'what is to confirm');
    });
    await check('two files of one notation: the way of a call, its direction, a group and the looks', async () => {
      const calls = ARCH['calls.mmd'];
      await compareFiles(['a.mmd', calls], ['b.mmd', calls.replace('cs->>pay: REST', 'cs-)pay: order placed')]);
      equal(cmpRows('talk'), [['Customer Service \u2192 Payments', 'synchronous \u2192 asynchronous; \u201cREST\u201d \u2192 \u201corder placed\u201d']], 'a call that is no longer waited on');
      const changed = 'flowchart TB\n  cs[Customer Service] -->|gRPC| pay[Payments]\n  pay -->|JDBC| ora[(Oracle DB)]\n  kafka{{Kafka}} -->|publishes events| pay\n  kafka ==> led[Ledger]\n  subgraph Core\n    cs\n  end\n  subgraph Platform\n    pay\n  end\n  style pay fill:#f00\n';
      await compareFiles(['a.mmd', ARCH['shop.mmd']], ['b.mmd', changed]);
      equal(cmpRows('talk'), [['Customer Service \u2192 Payments', '\u201cREST\u201d \u2192 \u201cgRPC\u201d'], ['Kafka \u2192 Payments', 'it was Payments \u2192 Kafka; a dashed line \u2192 a solid line']], 'what changed of the dependencies');
      equal(cmpRows('moved'), [['Payments', 'Core \u2192 Platform']], 'the component that moved');
      equal(cmpRows('looks'), [['Shapes and colours: 1 of them is drawn differently.', '']], 'the looks');
      await compareFiles(['a.mmd', ARCH['shop.mmd']], ['b.mmd', ARCH['shop.mmd'].replace('flowchart LR', 'flowchart TB\n  %% turned')]);
      equal([cmpSummary(), cmpRows('looks')], [SAME, [['The two texts differ and hold the same: in their order, their spacing, their comments or how they are styled.', '']]], 'a text that changed and holds the same');
    });
  });

  // What drawings from the tools themselves showed: a caption is a text of its own beside its
  // icon, a line is drawn up to a shape and attached to nothing, a port is a small shape on its
  // component, and a whole drawing is in one group.
  test('Compare: a drawing is read by where its things stand', {}, async (check) => {
    await ready();
    await openCompare();
    const cell = (id, value, style, x, y, w, h, parent = '1') => `<mxCell id="${id}" value="${value}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`;
    const line = (id, from, to) => `<mxCell id="${id}" style="" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
    const drawnFile = '<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>'
      + cell('icon', '', 'shape=mxgraph.aws4.lambda;', 40, 40, 60, 60) + cell('cap', 'Orders API', 'text;html=1;', 30, 104, 80, 20)
      + cell('box', '', 'rounded=1;', 300, 40, 140, 60) + cell('boxt', 'Billing', 'text;html=1;', 330, 60, 80, 20)
      + cell('comp', 'Ledger', 'shape=module;', 300, 200, 140, 80) + cell('port', '', 'rounded=0;', -6, 30, 12, 12, 'comp')
      + cell('db', 'Store', 'shape=cylinder3;', 560, 200, 80, 80) + cell('dbport', '', 'ellipse;', 554, 234, 12, 12)
      + cell('anon', '', 'ellipse;', 700, 60, 30, 30)
      + '<mxCell id="e1" value="places orders" style="" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="100" y="70" as="sourcePoint"/><mxPoint x="300" y="70" as="targetPoint"/></mxGeometry></mxCell>'
      + line('e2', 'box', 'port') + line('e3', 'port', 'dbport') + line('e4', 'box', 'anon') + line('e5', 'anon', 'db')
      + '</root></mxGraphModel></diagram></mxfile>';
    const meant = 'flowchart LR\n  api[Orders API] -->|places orders| bill[Billing]\n  bill --> led[Ledger]\n  led --> store[(Store)]\n  bill --> store\n';
    await check('draw.io: a caption, a line that ends on a shape, a port and a shape with no name', async () => {
      await compareFiles(['meant.mmd', meant], ['drawn.drawio', drawnFile]);
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], ['The two files hold the same: 4 components and 4 dependencies.', []], 'the comparison');
      equal(cmpNotes(), [
        'drawn.drawio: 2 shapes have no label of their own and are named by the text in or beside them.',
        'drawn.drawio: 1 line of the drawing is not attached at both ends and ends on a shape: it is read as joined to it.',
        'drawn.drawio: 1 thing that lines lead to has no name: a line is followed through it to the next thing that has one, and is left out where there is none.'
      ], 'what is said of how it was read');
    });
    await check('draw.io: a dot or a stroke at the start of a line is no head, and a diamond is on the whole, which leads to its part', async () => {
      const marked = (id, from, to, style) => `<mxCell id="${id}" style="${style}" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
      const file = '<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>'
        + cell('o', 'Order', 'rounded=0;', 40, 40, 120, 60) + cell('l', 'Line', 'rounded=0;', 300, 40, 120, 60)
        + cell('d', 'Desk', 'rounded=0;', 40, 200, 120, 60) + cell('h', 'Handle', 'rounded=0;', 300, 200, 120, 60)
        + marked('e1', 'o', 'l', 'startArrow=diamondThin;startFill=1;endArrow=none;') + marked('e2', 'd', 'h', 'startArrow=oval;startFill=1;endArrow=block;endFill=1;')
        + marked('e3', 'h', 'l', 'endArrow=block;endFill=1;startArrow=dash;startFill=0;')
        + '</root></mxGraphModel></diagram></mxfile>';
      await compareFiles(['meant.mmd', 'flowchart LR\n  Order --> Line\n  Desk --> Handle\n  Handle --> Line\n'], ['marked.drawio', file]);
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], ['The two files hold the same: 4 components and 3 dependencies.', []], 'the comparison');
    });
    await check('Excalidraw: a text that stands in a shape, and an arrow that is bound to nothing', async () => {
      const sketch = JSON.stringify({ type: 'excalidraw', version: 2, elements: [
        { id: 'r1', type: 'rectangle', x: 0, y: 0, width: 120, height: 60 }, { id: 't1', type: 'text', text: 'Orders API', x: 20, y: 20, width: 80, height: 20 },
        { id: 'r2', type: 'rectangle', x: 300, y: 0, width: 120, height: 60 }, { id: 't2', type: 'text', text: 'Billing', containerId: 'r2' },
        { id: 'a1', type: 'arrow', x: 120, y: 30, points: [[0, 0], [90, -20], [180, 0]], startBinding: null, endBinding: null, endArrowhead: 'arrow' },
        { id: 'note', type: 'text', text: 'Draft, 3 March', x: 0, y: 300, width: 120, height: 20 }
      ] });
      await compareFiles(['meant.mmd', 'flowchart LR\n  api[Orders API] --> bill[Billing]\n'], ['sketch.excalidraw', sketch]);
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], ['The two files hold the same: 2 components and 1 dependency.', []], 'the comparison');
      equal(cmpNotes(), [
        'sketch.excalidraw: 1 shape has no label of its own and is named by the text in or beside it.',
        'sketch.excalidraw: 1 arrow of the sketch is not attached at both ends and ends on a shape: it is read as joined to it.'
      ], 'what is said of how it was read');
    });
    await check('Visio: a connector that is glued to nothing, a drawing in a group, and a stencil made of parts', async () => {
      const drawing = visioDrawing(
        [[1, 'Orders API'], [2, 'Billing']],
        [[10, 0, 0, 'places orders', "<Cell N='BeginY' V='5'/><Cell N='EndY' V='5'/>"], [50, 2, 41], [51, 2, 31]],
        "<Shape ID='30' Type='Group'><Text>Platform</Text><Shapes><Shape ID='31' Type='Shape' Master='2'><Cell N='PinX' V='1'/><Cell N='PinY' V='1'/><Text>Ledger</Text></Shape>"
          + "<Shape ID='32' Type='Shape' Master='2'><Cell N='PinX' V='3'/><Cell N='PinY' V='1'/><Text>Store</Text></Shape><Shape ID='33' Type='Shape' Master='4'><Cell N='BeginX' V='1'/><Cell N='EndX' V='3'/></Shape></Shapes></Shape>"
          + "<Shape ID='40' Type='Group' Master='6'><Cell N='PinX' V='8'/><Cell N='PinY' V='5'/><Shapes><Shape ID='41' Type='Shape' MasterShape='6'/><Shape ID='42' Type='Shape' MasterShape='7'/></Shapes></Shape>",
        "<Connect FromSheet='33' FromCell='BeginX' ToSheet='31'/><Connect FromSheet='33' FromCell='EndX' ToSheet='32'/>"
      );
      const same = 'flowchart LR\n  api[Orders API] -->|places orders| bill[Billing]\n  bill --> mail[Mail server]\n  bill --> led[Ledger]\n  subgraph Platform\n    led --> store[(Store)]\n  end\n';
      await compareFiles(['meant.mmd', same], ['drawn.vsdx', drawing]);
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], ['The two files hold the same: 5 components and 4 dependencies.', []], 'the comparison');
      equal(cmpNotes(), ['drawn.vsdx: 1 connector of the drawing is not attached at both ends and ends on a shape: it is read as joined to it.'], 'what is said of how it was read');
    });
    await check('a drawing of groups alone says that it is one', async () => {
      const groups = visioDrawing([], [], "<Shape ID='30' Type='Shape'><Section N='User'><Row N='msvStructureType'><Cell N='Value' V='\"Container\"'/></Row></Section><Text>Region</Text></Shape>");
      await sideFile('before', 'groups.vsdx', groups);
      equal(cmpHolds('before'), 'allograph found no component in it: only groups, and texts that stand by themselves, with no line to them.', 'what its side says');
    });
    await check('DBML as a tool writes it: names in quotes, marks with a question mark, keys of several columns', async () => {
      const schema = 'Table "dbo"."users" {\n  "id" int [pk]\n}\n\nTable "dbo"."orders" {\n  "id" int [pk]\n  "user_id" int\n}\n\nTable "dbo"."order_items" {\n  "order_id" int\n  "product_id" int\n}\n\n'
        + 'Ref "fk_user":"dbo"."users"."id" <? "dbo"."orders"."user_id" [delete: cascade]\n\nRef "fk_items":"dbo"."orders".("id", "id") ?<? "dbo"."order_items".("order_id", "product_id")\n\nRef "fk_self":"dbo"."users"."id" < "dbo"."users"."id"\n';
      await compareFiles(['schema.dbml', schema], ['meant.mmd', 'flowchart LR\n  o[dbo.orders] --> u[dbo.users]\n  i[dbo.order_items] --> o\n']);
      equal([cmpHolds('before'), cmpSummary()], ['DBML schema \u00b7 3 components \u00b7 2 dependencies', 'The two files hold the same: 3 components and 2 dependencies.'], 'the schema, and the comparison');
    });
    await check('PlantUML: C4 included by its address on GitHub is the copy in the page', async () => {
      const byAddress = ARCH['c4.puml'].replace('!include <C4/C4_Container>', '!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Container.puml');
      ok(byAddress !== ARCH['c4.puml'], 'the test did not change the line that includes C4');
      await compareFiles(['c4.puml', ARCH['c4.puml']], ['c4-by-address.puml', byAddress]);
      equal([cmpSummary(), cmpGroups()], [SAME, ['looks']], 'the comparison');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await type(byAddress);
      expectLive('the diagram that includes C4 by its address');
      ok(drawn('Payments'), `the drawing has ${show(drawing() && drawing().textContent.slice(0, 120))}`);
    });
  });

  // A diagram of containers beside a model that goes down to the components in one of them.
  test('Compare: two files at two levels of detail', {}, async (check) => {
    await ready();
    await openCompare();
    const containers = 'flowchart LR\n  user[Customer] --> web[Web App]\n  web --> api[API Application]\n  api --> db[(Database)]\n  api --> mainframe[Mainframe]\n  subgraph Internet Banking\n    web\n    api\n    db\n  end\n';
    const model = 'workspace "Bank" {\n  model {\n    user = person "Customer"\n    bank = softwareSystem "Internet Banking" {\n      web = container "Web App"\n      api = container "API Application" {\n'
      + '        signin = component "Sign In Controller"\n        accounts = component "Accounts Controller"\n        security = component "Security Component"\n        signin -> security "Uses"\n      }\n      db = container "Database"\n    }\n'
      + '    mainframe = softwareSystem "Mainframe"\n    user -> web "Uses"\n    web -> signin "Calls"\n    web -> accounts "Calls"\n    security -> db "Reads"\n    accounts -> mainframe "Uses"\n  }\n}\n';
    const levels = () => [...document.querySelectorAll('#cmp-level button')].map((b) => `${b.textContent.trim()}${b.getAttribute('aria-checked') === 'true' ? ' *' : ''}`);
    const level = async (label) => { [...document.querySelectorAll('#cmp-level button')].find((b) => b.textContent.trim() === label).click(); await compared(); };
    const hint = () => { const p = document.querySelector('#cmp-result .cmp-hint'); return p ? p.textContent : null; };
    await compareFiles(['containers.mmd', containers], ['workspace.dsl', model]);
    await check('each as it is, the two differ, and it is said what brings them to one level', async () => {
      equal(levels(), ['Each as it is *', 'Folded to match', 'Groups only'], 'the levels');
      equal([cmpRows('removed').map((row) => row[0]), cmpRows('added').map((row) => row[0])], [['API Application'], ['Sign In Controller', 'Accounts Controller', 'Security Component']], 'what went and what came');
      equal(cmpRows('open'), [], 'a whole and a part of it, offered as one thing under two names');
      equal(hint(), '3 components are parts of what the other file shows as a whole. \u201cFolded to match\u201d, above, compares the two at that level.', 'what is said under the summary');
    });
    await check('folded to match, the parts give way to the whole that the other file shows', async () => {
      await level('Folded to match');
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks'), hint()], ['The two files hold the same: 5 components and 4 dependencies.', [], null], 'the comparison');
      equal(cmpNotes(), ['workspace.dsl: 3 components are folded into 1 thing that the other file shows as a whole: API Application.'], 'what is said of the folding');
    });
    await check('what is copied says the level', async () => {
      const copy = await output(() => $('cmp-copy').click(), 'the copy');
      ok(copy.text.split('\n').includes('Level of detail: folded to match.'), `the copy is ${show(copy.text)}`);
    });
    await check('groups only, each file is its outermost groups', async () => {
      await level('Groups only');
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], ['The two files hold the same: 3 components and 2 dependencies.', []], 'the comparison');
      equal(cmpNotes(), ['containers.mmd: 3 components are folded into 1 group: Internet Banking.', 'workspace.dsl: 5 components are folded into 1 group: Internet Banking.'], 'what is said of the folding');
    });
    await check('a change inside a whole is still a change of the whole', async () => {
      await level('Folded to match');
      const changed = model.replace('    security -> db "Reads"\n', '').replace('    mainframe = softwareSystem "Mainframe"\n', '    mainframe = softwareSystem "Mainframe"\n    audit = softwareSystem "Audit Log"\n')
        .replace('    accounts -> mainframe "Uses"\n', '    accounts -> mainframe "Uses"\n    accounts -> audit "Writes"\n');
      ok(changed.includes('Audit Log') && !changed.includes('security -> db'), 'the test did not change the model');
      await compareFiles(['containers.mmd', containers], ['workspace.dsl', changed]);
      equal([cmpRows('added'), cmpRows('linesAdded').map((row) => row[0]), cmpRows('linesRemoved').map((row) => row[0])],
        [[['Audit Log', 'with 1 dependency']], ['API Application \u2192 Audit Log'], ['API Application \u2192 Database']], 'what changed');
    });
    await check('each as it is again, nothing stays folded', async () => {
      await level('Each as it is');
      equal(levels()[0], 'Each as it is *', 'the level');
      ok(cmpRows('added').some((row) => row[0] === 'Sign In Controller') && cmpNotes().every((note) => !/folded/.test(note)), `added ${show(cmpRows('added'))}, notes ${show(cmpNotes())}`);
    });
  });

  test('Compare: the two files come from the editor, a picker or the folder', {}, async (check) => {
    await ready();
    await type(ARCH['shop.mmd']);
    await check('the document in the editor is the second of the two', async () => {
      await openCompare();
      ok(/No file chosen/.test(cmpSide('before')), `the first side says ${show(cmpSide('before'))}`);
      await until(() => /5 components/.test(cmpSide('after')), 'the document to be read');
      ok(/^Mermaid diagram\.mmd Mermaid flowchart \u00b7 5 components \u00b7 4 dependencies$/.test(cmpSide('after')), `the second side says ${show(cmpSide('after'))}`);
      ok($('cmp-copy').disabled, 'a comparison of one file can be copied');
    });
    const compose = 'services:\n  payments:\n    image: pay\n    depends_on: [kafka]\n  kafka:\n    image: kafka\n';
    const top = diskFolder('architecture', diskFile('current.vsdx', archFile('shop.vsdx')), diskFile('notes.md', '# Notes\n\nNothing is drawn here.\n'), diskFile('main.tf', 'resource "aws_instance" "shop" {}\n'),
      diskFolder('deploy', diskFile('docker-compose.yml', compose), diskFile('calls.graphml', '<graphml xmlns="http://graphml.graphdrawing.org/xmlns"><graph edgedefault="directed"><node id="payments"/><node id="kafka"/><edge source="payments" target="kafka"/></graph></graphml>')));
    await check('the first is chosen from a folder, whose list then shows what can be compared', async () => {
      window.showDirectoryPicker = async () => top;
      document.querySelector('#cmp-before [data-from="folder"]').click();
      await folderRead();
      ok(isOpen('modal-compare'), 'the window that compares closed');
      equal($('fold-lead').textContent, 'Choose the file to compare, as \u201cBefore\u201d. A file in grey is of a kind that is not read for a comparison.', 'the line under the name of the folder');
      equal(names().map((name) => [name, folderRow(name).opens]), [['current.vsdx', true], ['calls.graphml', true], ['docker-compose.yml', true], ['main.tf', false], ['notes.md', false]], 'the files, and which can be chosen');
      folderRow('current.vsdx').row.click();
      await until(() => !isOpen('modal-folder'), 'the list to close');
      await compared();
      equal([cmpSummary(), /^Visio current\.vsdx Visio drawing/.test(cmpSide('before'))], [SAME, true], 'the comparison');
    });
    await check('the list by itself opens files again, and leads to the comparison', async () => {
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      key('l', { altKey: true, code: 'KeyL' });
      await until(() => isOpen('modal-folder'), 'the list');
      equal(names().map((name) => [name, folderRow(name).opens]), [['current.vsdx', true], ['calls.graphml', false], ['docker-compose.yml', true], ['main.tf', false], ['notes.md', false]], 'the files, and which open');
      folderRow('calls.graphml').row.click();
      const more = await until(() => document.querySelector('#fold-list .fold-more'), 'what is said of the graph');
      ok(/It can be compared with another file/.test(more.textContent), `it says ${show(more.textContent)}`);
      $('fold-compare').click();
      await until(() => isOpen('modal-compare') && !isOpen('modal-folder'), 'the window that compares');
      equal(cmpSummary(), SAME, 'the comparison that was made');
    });
    await check('a side that is the document follows what the editor holds', async () => {
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await append('  led --> audit[Audit Log]\n');
      await openCompare();
      await compared();
      equal([cmpRows('added'), cmpRows('linesAdded')], [[['Audit Log', 'with 1 dependency']], [['Ledger \u2192 Audit Log', '']]], 'what the edit added');
    });
  });

  // What the drawing of a file shows of a component and of a dependency is compared as well,
  // between two files of one notation: the columns of a table, the image and the ports of a
  // service, and each of the lines that a dependency is made of.
  test('Compare: what a file says of its components and of its dependencies', {}, async (check) => {
    await ready();
    await openCompare();
    const changes = async (name, before, after) => { await compareFiles([name, before], [name, after]); return [cmpRows('changed'), cmpRows('linesChanged')]; };
    const DBML = 'Table users {\n  id int [pk]\n  name varchar\n}\n\nTable orders {\n  id int [pk]\n  buyer int\n  seller int\n}\n\nRef: orders.buyer > users.id\nRef: orders.seller > users.id\n';
    await check('two references from one table to another are one dependency of two lines', async () => {
      await compareFiles(['shop.dbml', DBML], ['shop.dbml', DBML]);
      equal([cmpHolds('before'), cmpSummary(), cmpGroups()], ['DBML schema \u00b7 2 components \u00b7 1 dependency (2 lines)', 'The two files hold the same: 2 components and 1 dependency.', []], 'the schema against itself');
    });
    await check('and one of them is missed when it goes', async () => {
      equal(await changes('shop.dbml', DBML, DBML.replace('Ref: orders.seller > users.id\n', '')),
        [[['orders', 'column seller: int, FK \u2192 int']], [['orders \u2192 users', 'reference by seller removed']]], 'what taking a reference out changes');
      equal([cmpHolds('after'), cmpSummary()], ['DBML schema \u00b7 2 components \u00b7 1 dependency', '2 differences in what the two files hold. 2 components and 0 dependencies are the same in both.'], 'the schema with one reference, and the summary');
      equal(await changes('shop.dbml', DBML.replace('Ref: orders.seller > users.id\n', ''), DBML), [[['orders', 'column seller: int \u2192 int, FK']], [['orders \u2192 users', 'reference by seller added']]], 'what putting it in changes');
    });
    await check('a column that changed, one that was added, and a reference that leads to one row', async () => {
      equal(await changes('shop.dbml', DBML, DBML.replace('name varchar', 'name text\n  email varchar')), [[['users', 'column name: varchar \u2192 text; column email varchar added']], []], 'the columns');
      equal(await changes('shop.dbml', DBML, DBML.replace('Ref: orders.seller > users.id', 'Ref: orders.seller - users.id')), [[], [['orders \u2192 users', 'reference by seller: how many: * to 1 \u2192 1 to 1']]], 'the reference');
    });
    const COMPOSE = ['services:', '  web:', '    image: nginx:1.25', '    ports:', '      - "8080:80"', '    depends_on:', '      api:', '        condition: service_started', '    networks: [front]',
      '  api:', '    build: ./api', '    depends_on:', '      db:', '        condition: service_healthy', '    networks: [front, back]',
      '  db:', '    image: postgres:16', '    volumes:', '      - pgdata:/var/lib/postgresql/data', '    networks: [back]', 'volumes:', '  pgdata:', 'networks:', '  front:', '  back:', ''].join('\n');
    await check('a Compose file against itself', async () => {
      await compareFiles(['compose.yaml', COMPOSE], ['compose.yaml', COMPOSE]);
      equal([cmpHolds('before'), cmpSummary(), cmpGroups()], ['Docker Compose file \u00b7 3 components \u00b7 2 dependencies', 'The two files hold the same: 3 components and 2 dependencies.', []], 'the comparison');
    });
    // Each of these is one change to the file, and one difference.
    const EDITS = [
      ['a port that is published', ['"8080:80"', '"9090:80"'], [[['web', 'port: 8080:80 \u2192 9090:80']], []]],
      ['a port more', ['      - "8080:80"\n', '      - "8080:80"\n      - "8443:443"\n'], [[['web', 'port 8443:443 added']], []]],
      ['the tag of an image', ['postgres:16', 'postgres:17'], [[['db', 'image: postgres:16 \u2192 postgres:17']], []]],
      ['an image in place of a build', ['build: ./api', 'image: shop/api:2'], [[['api', 'build ./api removed; image shop/api:2 added']], []]],
      ['a named volume', ['      - pgdata:/var', '      - dbdata:/var'], [[['db', 'volume: pgdata at /var/lib/postgresql/data \u2192 dbdata at /var/lib/postgresql/data']], []]],
      ['a network that a service is on', ['networks: [front, back]', 'networks: [back]'], [[['api', 'network front removed']], []]],
      ['what a service waits for', ['condition: service_started', 'condition: service_healthy'], [[], [['web \u2192 api', 'condition: started \u2192 healthy']]]],
      ['a dependency that need not be there', ['        condition: service_healthy\n', '        condition: service_healthy\n        required: false\n'], [[], [['api \u2192 db', 'required: yes \u2192 no']]]]
    ];
    for (const [what, [from, to], expected] of EDITS) {
      await check(`Compose: ${what}`, async () => {
        ok(COMPOSE.includes(from), 'the test changes nothing');
        equal(await changes('compose.yaml', COMPOSE, COMPOSE.replace(from, to)), expected, 'what is listed');
        ok(/^1 difference in what the two files hold\./.test(cmpSummary()), `the summary is ${show(cmpSummary())}`);
      });
    }
    await check('Compose: a dependency that was taken out is one that was removed, as before', async () => {
      await compareFiles(['compose.yaml', COMPOSE], ['compose.yaml', COMPOSE.replace('    depends_on:\n      api:\n        condition: service_started\n', '')]);
      equal([cmpGroups(), cmpRows('linesRemoved')], [['linesRemoved'], [['web \u2192 api', '']]], 'what is listed');
    });
    await check('the changes are in what is copied as Markdown', async () => {
      await compareFiles(['compose.yaml', COMPOSE], ['compose.yaml', COMPOSE.replace('postgres:16', 'postgres:17').replace('condition: service_started', 'condition: service_healthy')]);
      const lines = (await output(() => $('cmp-copy').click(), 'the copy')).text.split('\n');
      ok(lines.includes('| Component changed | db: image: postgres:16 \u2192 postgres:17 |') && lines.includes('| Dependency changed | web \u2192 api: condition: started \u2192 healthy |'), `the table is ${show(lines.join('\n'))}`);
    });
    await check('the members of a class, and the words of the lines between two things', async () => {
      const classes = '@startuml\nclass Order {\n  +id: int\n  +total(): Money\n}\nclass Line {\n  +sku: String\n}\nOrder "1" *-- "many" Line : holds\n@enduml\n';
      equal(await changes('shop.puml', classes, classes.replace('+sku: String', '-sku: Text\n  -price: Money').replace('+total(): Money', '+total(): Decimal').replace('"many" Line', '"1..*" Line')),
        [[['Order', 'operation total(): Money, public \u2192 Decimal, public'], ['Line', 'attribute sku: String, public \u2192 Text, private; attribute price Money, private added']], [['Order \u2192 Line', 'how many: 1 to many \u2192 1 to 1..*']]], 'two class diagrams');
      const calls = 'sequenceDiagram\n  A->>B: one\n  A->>B: two\n  B-->>A: done\n';
      equal(await changes('calls.mmd', calls, calls.replace('  A->>B: two\n', '  A->>B: three\n')), [[], [['A \u2192 B', '\u201ctwo\u201d removed; \u201cthree\u201d added']]], 'two sequence diagrams');
    });
    await check('between two notations none of it is compared, which is said where both say it', async () => {
      await compareFiles(['compose.yaml', COMPOSE], ['shop.mmd', 'flowchart LR\n  web --> api\n  api --> db\n']);
      equal([cmpSummary(), cmpGroups(), cmpRows('looks').length], ['The two files hold the same: 3 components and 2 dependencies.', ['looks'], 1], 'a Compose file against a flowchart');
      const tables = 'users: {\n  shape: sql_table\n  id: int {constraint: primary_key}\n  name: text\n}\norders: {\n  shape: sql_table\n  id: int {constraint: primary_key}\n  buyer: int {constraint: foreign_key}\n  seller: int {constraint: foreign_key}\n}\norders.buyer -> users.id\norders.seller -> users.id\n';
      await compareFiles(['shop.dbml', DBML], ['shop.d2', tables]);
      equal([cmpSummary(), cmpGroups()], ['The two files hold the same: 2 components and 1 dependency.', ['looks']], 'a schema against D2');
      ok(cmpRows('looks').some(([said]) => /are compared between two files of one notation: here that is left out, for 2 components\./.test(said)), `it says ${show(cmpRows('looks'))}`);
    });
  });

  // A thing of what a file holds knows where it is written, where its reader does. A row of the
  // comparison then says the line in each of the two files, and leads to it.
  const cmpLines = (group) => [...document.querySelectorAll(`#cmp-result [data-group="${group}"] .cmp-row`)].map((row) => [row.querySelector('b').textContent, [...row.querySelectorAll('.cmp-line')].map((button) => button.textContent)]);
  const cmpLine = (group, what, n = 0) => [...document.querySelectorAll(`#cmp-result [data-group="${group}"] .cmp-row`)].find((row) => row.querySelector('b').textContent === what).querySelectorAll('.cmp-line')[n];
  test('Compare: a row leads to where it is written', {}, async (check) => {
    await ready();
    const BEFORE = 'Table users {\n  id int [pk]\n  name varchar\n}\n\nTable orders {\n  id int [pk]\n  buyer int\n  seller int\n}\n\nRef: orders.buyer > users.id\nRef: orders.seller > users.id\n';
    const AFTER = BEFORE.replace('Ref: orders.seller > users.id\n', '').replace('name varchar', 'name text') + '\nTable audit {\n  id int [pk]\n  user_id int [ref: > users.id]\n}\n';
    // The second of the two is the document in the editor, and the first a file.
    $('live').dataset.state = 'awaited';
    giveFile('shop.dbml', AFTER);
    await until(() => docName() === 'shop.dbml' && isSettled(), 'the schema to open');
    const compares = async () => { await openCompare(); await compared(); };
    await check('each row says the line in each file that has it', async () => {
      await openCompare();
      await sideFile('before', 'old.dbml', BEFORE);
      await compared();
      equal(cmpLines('added'), [['audit', ['line 14']]], 'a table that only the second has');
      equal(cmpLines('changed'), [['users', ['before: line 3', 'after: line 3']], ['orders', ['before: line 9', 'after: line 9']]], 'the columns that changed');
      equal([cmpLines('linesAdded'), cmpLines('linesChanged')], [[['audit \u2192 users', ['line 16']]], [['orders \u2192 users', ['before: line 13', 'after: line 12']]]], 'the references');
      equal(cmpLine('added', 'audit').dataset.tip, 'Show it in shop.dbml', 'what the line of a row says it does');
    });
    await check('a line of the document in the editor is selected there', async () => {
      cmpLine('added', 'audit').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      equal([docName(), selected()], ['shop.dbml', 'Table audit {'], 'the document, and what is selected in it');
    });
    await check('a line of the other file opens that file, and the comparison stays the one it was', async () => {
      await compares();
      $('live').dataset.state = 'awaited';
      cmpLine('linesChanged', 'orders \u2192 users').click();
      await until(() => docName() === 'old.dbml' && isSettled(), 'the first file to open');
      equal([asked(), isOpen('modal-compare'), selected(), isEdited()], [null, false, 'orders.seller > users.id', false], 'the question, the window, what is selected and whether it counts as edited');
      await compares();
      ok(/^DBML old\.dbml /.test(cmpSide('before')) && /^DBML shop\.dbml DBML schema \u00b7 3 components/.test(cmpSide('after')), `the two sides are ${show([cmpSide('before'), cmpSide('after')])}`);
      equal(cmpLines('added'), [['audit', ['line 14']]], 'the rows');
    });
    await check('a document with changes that are in no file is asked about first', async () => {
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await append('\nTable more {\n  id int\n}\n');
      await compares();
      cmpLine('added', 'audit').click();
      await until(asked, 'the question');
      ok(/old\.dbml.*has edits that are not saved to a file\. Opening shop\.dbml will replace them/.test(asked()), `it asked ${show(asked())}`);
      answer('Cancel');
      equal([docName(), isOpen('modal-compare')], ['old.dbml', true], 'the document, and the window');
    });
    await check('a Compose file: the line of what changed, also where a service has it from another map', async () => {
      const compose = ['x-common: &common', '  networks: [back]', 'services:', '  web:', '    image: nginx:1.25', '    ports:', '      - "8080:80"', '    depends_on:', '      api:', '        condition: service_started',
        '  api:', '    <<: *common', '    build: ./api', '    depends_on: [db]', '  db:', '    image: postgres:16', 'networks:', '  back:', '  front:', ''].join('\n');
      const changed = compose.replace('"8080:80"', '"9090:80"').replace('postgres:16', 'postgres:17').replace('service_started', 'service_healthy').replace('  networks: [back]\nservices', '  networks: [front]\nservices').replace('    depends_on: [db]\n', '');
      await compareFiles(['compose.yaml', compose], ['compose.new.yaml', changed]);
      // What stands on the line that a row names, in the file that it names it of.
      const written = ([what, said]) => [what, said.map((one) => (/^after/.test(one) ? changed : compose).split('\n')[Number(/line (\d+)$/.exec(one)[1]) - 1].trim())];
      equal(cmpLines('changed').map(written), [['web', ['ports:', 'ports:']], ['api', ['api:', 'api:']], ['db', ['image: postgres:16', 'image: postgres:17']]], 'the lines of the components');
      equal([cmpLines('linesRemoved').map(written), cmpLines('linesChanged')], [[['api \u2192 db', ['depends_on: [db]']]], [['web \u2192 api', ['before: line 10', 'after: line 10']]]], 'the lines of the dependencies');
    });
  });

  // A workspace of Structurizr has one reader: what the drawing reads of the language, the
  // comparison reads too, and each takes of it what it needs.
  test('Structurizr: the drawing and the comparison read a workspace the same', {}, async (check) => {
    await ready();
    // What a second, simpler reader did not know: a constant, a kind of the workspace's own, a
    // kind of relationship, a name spoken with what the thing is in, and more said of a thing later.
    const WORKSPACE = ['!const ORG "Acme"', 'workspace "Shop" "The ${ORG} shop" {', '  model {', '    archetypes {', '      app = container {', '        technology "Spring Boot"', '      }',
      '      https = -> {', '        technology "HTTPS"', '      }', '    }', '    customer = person "Customer" "Buys things"', '    group "Core" {', '      shop = softwareSystem "Web Shop" "Sells things" {',
      '        web = container "Web App" "Shows the shop" "React"', '        api = app "Shop API" "Takes orders" {', '          orders = component "Orders" "Places orders" "Java"', '          stock = component "Stock" "Counts"',
      '          orders -> stock "asks"', '        }', '        db = container "Database" "Keeps orders" "PostgreSQL" "Database"', '        web -> api "calls" "JSON/HTTPS"', '        api -> db "reads and writes" "JDBC"', '      }', '    }',
      '    pay = softwareSystem "Payments" "Takes money" "External"', '    customer -> shop.web "uses"', '    shop.api --https-> pay "charges"', '  }', '}', ''].join('\n');
    await check('what the drawing shows of it is what the comparison holds of it', async () => {
      await type(WORKSPACE);
      expectLive('the workspace');
      equal([chip(), pageTabs()], ['Structurizr', ['Landscape', 'Web Shop \u00b7 containers', 'Shop API \u00b7 components']], 'the kind and the diagrams');
      await openCompare();
      await until(() => /components/.test(cmpSide('after')), 'the document to be read');
      equal(cmpHolds('after'), 'Structurizr workspace \u00b7 7 components \u00b7 5 dependencies', 'what the comparison holds of it');
    });
    await check('what the workspace says of a thing is compared, and each row leads to its line', async () => {
      const before = WORKSPACE.replace('"Shows the shop" "React"', '"Shows the shop" "Angular"').replace('"Keeps orders"', '"Keeps the orders"').replace('"Takes money" "External"', '"Takes money"') + '\n';
      await sideFile('before', 'old.dsl', before.replace('    shop.api --https-> pay "charges"\n', ''));
      await compared();
      equal(cmpRows('changed'), [['Web App', 'technology: Angular \u2192 React'], ['Database', 'description: Keeps the orders \u2192 Keeps orders'], ['Payments', 'tag External added']], 'what changed of the things');
      equal([cmpRows('linesAdded'), cmpLines('linesAdded')], [[['Shop API \u2192 Payments', '']], [['Shop API \u2192 Payments', ['line 28']]]], 'the relationship that came, of a kind of the workspace\'s own');
      cmpLine('linesAdded', 'Shop API \u2192 Payments').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      equal(selected(), 'shop.api --https-> pay "charges"', 'what is selected in the editor');
    });
    await check('the same workspace as JSON holds the same, with what Structurizr tags every thing by left out', async () => {
      const dsl = 'workspace "Shop" {\n  model {\n    customer = person "Customer"\n    shop = softwareSystem "Web Shop" {\n      web = container "Web App" "Shows the shop" "React"\n      api = container "Shop API" "Takes orders" "Java"\n      web -> api "calls" "HTTPS"\n    }\n    customer -> web "uses"\n  }\n}\n';
      const json = JSON.stringify({ name: 'Shop', model: {
        people: [{ id: '1', name: 'Customer', tags: 'Element,Person', relationships: [{ id: '9', sourceId: '1', destinationId: '3', description: 'uses' }, { id: '10', sourceId: '1', destinationId: '2', description: 'uses', linkedRelationshipId: '9' }] }],
        softwareSystems: [{ id: '2', name: 'Web Shop', tags: 'Element,Software System', containers: [
          { id: '3', name: 'Web App', description: 'Shows the shop', technology: 'React', tags: 'Element,Container', relationships: [{ id: '11', sourceId: '3', destinationId: '4', description: 'calls', technology: 'HTTPS' }] },
          { id: '4', name: 'Shop API', description: 'Takes orders', technology: 'Java', tags: 'Element,Container' }] }]
      } }, null, 2);
      await openCompare();
      await compareFiles(['shop.dsl', dsl], ['shop.json', json]);
      equal([cmpSummary(), cmpGroups().filter((group) => group !== 'looks')], ['The two files hold the same: 3 components and 2 dependencies.', []], 'the comparison');
    });
    await check('a thing that is none of C4\'s is in the model and in no diagram', async () => {
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      const withLogs = 'workspace "Shop" {\n  model {\n    shop = softwareSystem "Web Shop"\n    logs = element "Log Store" "Store" "Keeps the logs"\n    shop -> logs "writes to"\n  }\n}\n';
      await type(withLogs);
      expectLive('the workspace');
      ok(drawn('Web Shop') && !drawn('Log Store'), `the drawing shows ${words()}`);
      await openCompare();
      document.querySelector('#cmp-after [data-from="document"]').click();
      await until(() => /2 components/.test(cmpSide('after')), 'the document to be read');
      equal(cmpHolds('after'), 'Structurizr workspace \u00b7 2 components \u00b7 1 dependency', 'what the comparison holds of it');
      await sideFile('before', 'old.dsl', withLogs.replace('"Keeps the logs"', '"Keeps logs"'));
      await compared();
      equal(cmpRows('changed'), [['Log Store', 'description: Keeps logs \u2192 Keeps the logs']], 'what changed of it');
    });
  });

  // A description of an API has one reader of its kind: what its diagrams show, the comparison
  // holds, and each takes of it what it needs.
  test('API descriptions: the diagrams and the comparison read a description the same', {}, async (check) => {
    await ready();
    const SHOP = ['openapi: 3.1.0', 'info: {title: Shop, version: "1"}', 'paths:', '  /orders:', '    get:', '      operationId: listOrders', '      parameters:', '        - {name: status, in: query, schema: {type: string}}',
      '      responses:', '        "200":', '          content:', '            application/json:', '              schema: {type: array, items: {$ref: "#/components/schemas/Order"}}',
      '        "400":', '          content:', '            application/json:', '              schema: {$ref: "#/components/schemas/Problem"}',
      'webhooks:', '  orderShipped:', '    post:', '      requestBody:', '        content:', '          application/json:', '            schema: {$ref: "#/components/schemas/Order"}', '      responses:', '        "204": {description: taken}',
      'components:', '  schemas:', '    Order:', '      type: object', '      required: [id]', '      properties:', '        id: {type: string}', '        total: {type: number}',
      '    Problem:', '      type: object', '      properties:', '        title: {type: string}', ''].join('\n');
    await check('OpenAPI: a webhook is an operation of the comparison as it is of the diagrams', async () => {
      await type(SHOP);
      expectLive('the description');
      ok(pageTabs().includes('Webhooks \u00b7 endpoints'), `the diagrams are ${show(pageTabs())}`);
      await openCompare();
      await until(() => /components/.test(cmpSide('after')), 'the document to be read');
      equal(cmpHolds('after'), 'OpenAPI description \u00b7 4 components \u00b7 3 dependencies', 'what the comparison holds of it');
    });
    await check('OpenAPI: what a schema and an operation say of themselves is compared, and each row leads to its line', async () => {
      const before = SHOP.replace('operationId: listOrders', 'operationId: findOrders').replace('total: {type: number}', 'total: {type: string}').replace(/webhooks:[\s\S]*?(?=components:)/, '');
      ok(!before.includes('webhooks') && before.includes('components:'), 'the test took out too much, or nothing');
      await sideFile('before', 'old.yaml', before);
      await compared();
      equal(cmpRows('added'), [['POST orderShipped', 'in Webhooks, with 1 dependency']], 'the webhook that came');
      equal(cmpRows('changed'), [['Order', 'property total: string \u2192 number'], ['GET /orders', 'operation id: findOrders \u2192 listOrders']], 'what changed of a schema and of an operation');
      equal(cmpLines('changed'), [['Order', ['before: line 25', 'after: line 34']], ['GET /orders', ['before: line 6', 'after: line 6']]], 'where each is written');
      cmpLine('changed', 'Order', 1).click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      equal(selected(), 'total: {type: number}', 'what is selected in the editor');
    });
    const EVENTS = ['asyncapi: 3.0.0', 'info: {title: Order service, version: "1"}', 'channels:', '  placed:', '    address: shop.orders.placed', '    messages:', '      placed: {$ref: "#/components/messages/OrderPlaced"}',
      '  ask: {address: rpc/ask, messages: {sum: {payload: {type: string}}}}', '  told: {address: rpc/told, messages: {result: {payload: {type: number}}}}',
      'operations:', '  announce: {action: send, channel: {$ref: "#/channels/placed"}}', '  add:', '    action: receive', '    channel: {$ref: "#/channels/ask"}', '    reply:', '      channel: {$ref: "#/channels/told"}',
      'components:', '  messages:', '    OrderPlaced: {payload: {type: string}}', ''].join('\n');
    await check('AsyncAPI: a line says the messages that its diagram shows on it, and what is answered is a line', async () => {
      await type(EVENTS);
      expectLive('the description');
      ok(drawn('OrderPlaced') && drawn('reply') && drawn('result'), `the diagram of the channels shows ${words()}`);
      await openCompare();
      document.querySelector('#cmp-after [data-from="document"]').click();
      await until(() => /AsyncAPI description/.test(cmpSide('after')), 'the document to be read');
      equal(cmpHolds('after'), 'AsyncAPI description \u00b7 4 components \u00b7 3 dependencies', 'what the comparison holds of it');
      await sideFile('before', 'old.yaml', EVENTS.replace(/OrderPlaced/g, 'OrderSent').replace('    reply:\n      channel: {$ref: "#/channels/told"}\n', ''));
      await compared();
      equal([cmpRows('talk'), cmpRows('linesAdded')], [[['Order service \u2192 shop.orders.placed', '\u201cOrderSent\u201d \u2192 \u201cOrderPlaced\u201d']], [['Order service \u2192 rpc/told', '']]], 'the message that was renamed, and the answer that came');
      equal(cmpLines('linesAdded'), [['Order service \u2192 rpc/told', ['line 15']]], 'where the answer is written');
    });
  });

  // A UML model has one reader: what is a relationship and which way it leads is the same in
  // the comparison as in a diagram.
  test('UML: the diagrams and the comparison read a model the same', {}, async (check) => {
    await ready();
    // A deployment that names its artifact, and a path between two nodes: a diagram draws both.
    const MODEL = ['<?xml version="1.0" encoding="UTF-8"?>', '<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20161101">', '  <uml:Model xmi:id="m" name="Shop">',
      '    <packagedElement xmi:type="uml:Package" xmi:id="run" name="Runtime">', '      <packagedElement xmi:type="uml:Node" xmi:id="server" name="Server">', '        <deployment xmi:type="uml:Deployment" xmi:id="d1" deployedArtifact="war"/>', '      </packagedElement>',
      '      <packagedElement xmi:type="uml:Device" xmi:id="phone" name="Phone"/>', '      <packagedElement xmi:type="uml:Artifact" xmi:id="war" name="shop.war"/>',
      '      <packagedElement xmi:type="uml:CommunicationPath" xmi:id="cp1" name="HTTPS" memberEnd="ce1 ce2">', '        <ownedEnd xmi:id="ce1" type="phone" association="cp1"/>', '        <ownedEnd xmi:id="ce2" type="server" association="cp1"/>', '      </packagedElement>',
      '      <packagedElement xmi:type="uml:Class" xmi:id="order" name="Order">', '        <ownedAttribute xmi:id="order_id" name="id" visibility="private" type="text"/>', '      </packagedElement>',
      '      <packagedElement xmi:type="uml:PrimitiveType" xmi:id="text" name="Text"/>', '      <packagedElement xmi:type="uml:PrimitiveType" xmi:id="uuid" name="Uuid"/>', '    </packagedElement>', '  </uml:Model>', '</xmi:XMI>', ''].join('\n');
    await check('a deployment and a path between two nodes are dependencies of the comparison, as a diagram draws them', async () => {
      await type(MODEL);
      expectLive('the model');
      ok(pageTabs().includes('Runtime \u00b7 components'), `the diagrams are ${show(pageTabs())}`);
      await openCompare();
      await until(() => /components/.test(cmpSide('after')), 'the document to be read');
      equal(cmpHolds('after'), 'UML model \u00b7 6 components \u00b7 2 dependencies', 'what the comparison holds of it');
    });
    await check('what changed of a class is listed, and each row leads to its tag', async () => {
      const before = MODEL.replace('visibility="private" type="text"', 'visibility="private" type="uuid"').replace(/ {6}<packagedElement xmi:type="uml:CommunicationPath"[\s\S]*?<\/packagedElement>\n/, '');
      ok(!before.includes('CommunicationPath') && before.includes('uml:Class'), 'the test took out too much, or nothing');
      await sideFile('before', 'old.xmi', before);
      await compared();
      equal([cmpRows('changed'), cmpLines('changed')], [[['Order', 'attribute id: Uuid, private \u2192 Text, private']], [['Order', ['before: line 11', 'after: line 15']]]], 'the attribute that changed, and where it is written');
      equal([cmpRows('linesAdded'), cmpLines('linesAdded')], [[['Phone \u2014 Server', '']], [['Phone \u2014 Server', ['line 10']]]], 'the path that came');
      cmpLine('linesAdded', 'Phone \u2014 Server').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      equal(selected(), '<packagedElement xmi:type="uml:CommunicationPath" xmi:id="cp1" name="HTTPS" memberEnd="ce1 ce2">', 'what is selected in the editor');
    });
  });

  // Markdown is read for a comparison as the editor opens it: the same blocks count as diagrams,
  // a PlantUML block may leave out its first line, and of several one is chosen.
  test('Compare: a diagram out of Markdown, read as the editor opens it', {}, async (check) => {
    await ready();
    await type('@startuml\nCart -> Checkout: pay\n@enduml\n');
    await openCompare();
    const PAIR = 'The two files hold the same: 2 components and 1 dependency.';
    await check('of several diagrams the one that is chosen is compared', async () => {
      const file = diskFile('notes.md', `# Notes\n\n## Flow\n\n${FENCE}mermaid\nflowchart LR\n  Cart --> Checkout\n  Checkout --> Bank\n${FENCE}\n\n## Calls\n\n${FENCE}plantuml\nCart -> Checkout: pay\n${FENCE}\n`);
      window.showOpenFilePicker = async () => [file.handle];
      document.querySelector('#cmp-before [data-from="file"]').click();
      await until(offered, 'the question of which diagram');
      equal([offered(), isOpen('modal-compare')], [[['Flow', 'Mermaid'], ['Calls', 'PlantUML']], true], 'the diagrams on offer, over the window that compares');
      choose(2);
      await compared();
      equal(cmpSummary(), PAIR, 'the comparison');
      ok(/^PlantUML notes\.md \u00b7 diagram 2 of 2 PlantUML sequence diagram \u00b7 2 components/.test(cmpSide('before')), `the first side says ${show(cmpSide('before'))}`);
    });
    await check('choosing none leaves the side as it was', async () => {
      const file = diskFile('other.md', `${FENCE}mermaid\nflowchart LR\n  A --> B\n${FENCE}\n\n${FENCE}mermaid\nflowchart LR\n  C --> D\n${FENCE}\n`);
      window.showOpenFilePicker = async () => [file.handle];
      document.querySelector('#cmp-before [data-from="file"]').click();
      await until(offered, 'the question of which diagram');
      $('pick-cancel').click();
      await until(() => !isOpen('modal-pick'), 'the question to close');
      equal([cmpSummary(), /notes\.md/.test(cmpSide('before'))], [PAIR, true], 'the comparison, and whether the first side is the file it was');
    });
    await check('a block with no word, and a text file that holds Markdown', async () => {
      await sideFile('before', 'plain.md', `Text\n\n${FENCE}\n@startuml\nCart -> Checkout: pay\n@enduml\n${FENCE}\n`);
      await compared();
      equal(cmpSummary(), PAIR, 'the comparison with a block that says nothing of what it is');
      await sideFile('before', 'answer.txt', `Here it is:\n\n${FENCE}plantuml\nCart -> Checkout: pay\n${FENCE}\n\nLet me know.\n`);
      await compared();
      equal(cmpSummary(), PAIR, 'the comparison with a text file');
    });
    await check('Markdown with no diagram says so', async () => {
      await sideFile('before', 'words.md', `# Only words\n\n${FENCE}bash\nnpm i\n${FENCE}\n`);
      await compared();
      ok(/Markdown with no diagram block in it/.test(cmpSide('before')), `the first side says ${show(cmpSide('before'))}`);
    });
  });

  /* ============================================================
     IMPACT
     ============================================================ */
  // What the window of a component's impact shows: the components in its list, each with what
  // is said under its name and whether it is the one asked about, what it says first of that
  // one, and the rows of a part of what it found.
  const impListed = () => [...document.querySelectorAll('#imp-list .imp-item')].map((item) => [item.querySelector('b').textContent, (item.querySelector('i') || { textContent: '' }).textContent, item.classList.contains('is-current')]);
  const impSaid = () => { const p = document.querySelector('#imp-result .cmp-sum'); return p ? p.textContent : $('imp-result').textContent.trim(); };
  const impRows = (part) => [...document.querySelectorAll(`#imp-result [data-group="${part}"] .cmp-row`)].map((row) => [row.querySelector('b').textContent, row.querySelector('i').textContent, [...row.querySelectorAll('.cmp-line')].map((button) => button.textContent).join()]);
  const impParts = () => [...document.querySelectorAll('#imp-result .cmp-group')].map((group) => group.dataset.group);
  const openImpact = async () => { await command('Impact of a component\u2026'); await until(() => isOpen('modal-impact') && !/^Reading/.test($('imp-lead').textContent), 'the document to be read'); };
  const impPick = (name) => [...document.querySelectorAll('#imp-list .imp-item')].find((item) => item.querySelector('b').textContent === name).click();
  const closeImpact = async () => { $('imp-close').click(); await until(() => !isOpen('modal-impact'), 'the window to close'); };
  test('Impact: what a component leads to, and what leads to it', {}, async (check) => {
    await ready();
    const COMPOSE = ['services:', '  web:', '    image: nginx:1.25', '    depends_on: [api]', '  api:', '    build: ./api', '    depends_on:', '      db:', '        condition: service_healthy', '      cache:', '        condition: service_started',
      '  worker:', '    build: ./worker', '    depends_on: [db, queue]', '  db:', '    image: postgres:16', '  cache:', '    image: redis:7', '  queue:', '    image: rabbitmq:3', '  mail:', '    image: mailhog', ''].join('\n');
    await check('the components of the document are listed, each with how many lead to it and how many it leads to', async () => {
      await type(COMPOSE);
      await openImpact();
      equal($('imp-lead').textContent, 'diagram.mmd \u00b7 Docker Compose file \u00b7 7 components \u00b7 5 dependencies', 'what the window says of the document');
      equal(impListed(), [['api', '1 leads to it, it leads to 2', false], ['cache', '2 lead to it', false], ['db', '3 lead to it', false], ['mail', 'no arrow to it or from it', false], ['queue', '1 leads to it', false],
        ['web', 'it leads to 3', false], ['worker', 'it leads to 2', false]], 'the components');
      ok(/^Choose a component/.test(impSaid()) && $('imp-copy').disabled, `with none chosen it says ${show(impSaid())}`);
    });
    await check('of one that is chosen: what leads to it, directly and through others, with the line of each', async () => {
      impPick('db');
      equal(impSaid(), 'Of the 6 other components, 3 lead to it. 3 have no way to it or from it.', 'what it says first');
      equal([impParts(), impRows('up')], [['up'], [['api', 'directly', 'line 5'], ['worker', 'directly', 'line 12'], ['web', '2 lines away, through api', 'line 2']]], 'what leads to it');
      equal(impListed().filter(([, , chosen]) => chosen).map(([name]) => name), ['db'], 'the one marked in the list');
    });
    await check('a click on a row asks about that component, and the search leaves those of a name', async () => {
      [...document.querySelectorAll('#imp-result .imp-name')].find((button) => button.textContent === 'api').click();
      equal([impSaid(), impRows('up'), impRows('down')], ['Of the 6 other components, 1 leads to it and it leads to 2. 3 have no way to it or from it.', [['web', 'directly', 'line 2']], [['cache', 'directly', 'line 17'], ['db', 'directly', 'line 15']]], 'what is said of it');
      $('imp-search').value = 'WOR';
      $('imp-search').dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => impListed().length === 1, 'the search');
      $('imp-search').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      equal([impListed().map(([name, , chosen]) => [name, chosen]), impRows('down').map(([name]) => name)], [[['worker', true]], ['db', 'queue']], 'the one that Enter took, and what it leads to');
    });
    await check('it is copied as Markdown', async () => {
      impPick('worker');
      const copy = await output(() => $('imp-copy').click(), 'the copy');
      const lines = copy.text.split('\n');
      equal([lines[0], lines[2]], ['# Impact of worker in diagram.mmd', 'Docker Compose file, 7 components, 5 dependencies.'], 'how it starts');
      ok(lines.includes('| It leads to | db | 1 |  |') && lines.includes('| It leads to | queue | 1 |  |'), `the table is ${show(copy.text)}`);
    });
    await check('the line of a row is selected in the editor, and the caret says which component is asked about', async () => {
      $('imp-search').value = '';
      $('imp-search').dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => impListed().length === 7, 'the whole list');
      impPick('db');
      document.querySelector('#imp-result [data-group="up"] .cmp-line').click();
      await until(() => !isOpen('modal-impact'), 'the window to close');
      equal(selected(), 'api:', 'what is selected');
      await openImpact();
      equal(impListed().filter(([, , chosen]) => chosen).map(([name]) => name), ['api'], 'the component that the caret is on');
      await closeImpact();
    });
    await check('a way round, a line both ways and a line that says no direction', async () => {
      await type('flowchart LR\n  subgraph Core\n    A[Orders] --> B[Payments]\n    B --> C[Ledger]\n    C --> A\n  end\n  B --- D[Audit]\n  D --> E[Archive]\n  F[Mail] <--> A\n  G[Alone]\n');
      await openImpact();
      impPick('Payments');
      equal(impSaid(), 'Of the 6 other components, 3 lead to it, it leads to 3 and 2 are joined to it by lines that say no direction. 1 has no way to it or from it.', 'what it says first');
      equal(impRows('up').map(([name, more]) => [name, more]), [['Orders', 'directly \u00b7 in Core'], ['Ledger', '2 lines away, through Orders \u00b7 in Core'], ['Mail', '2 lines away, through Orders']], 'what leads to it');
      equal(impRows('down').map(([name, more]) => [name, more]), [['Ledger', 'directly \u00b7 in Core'], ['Orders', '2 lines away, through Ledger \u00b7 in Core'], ['Mail', '3 lines away, through Ledger, Orders']], 'what it leads to');
      equal(impRows('beside').map(([name, more]) => [name, more]), [['Audit', 'directly'], ['Archive', '2 lines away, through Audit']], 'what is joined to it with no direction said');
      impPick('Alone');
      equal([impSaid(), impParts()], ['No line leads to it or from it: none of the 6 others is reached.', []], 'a component with no line');
      await closeImpact();
    });
    await check('a document with nothing to follow says so', async () => {
      await type('gantt\n  title Plan\n  section A\n  Task :a1, 2026-01-01, 3d\n');
      await openImpact();
      equal([impSaid(), impListed().length], ['A Gantt chart has no components and dependencies.', 0], 'what the window says');
      await closeImpact();
    });
  });

  /* ============================================================
     RULES
     ============================================================ */
  // What the window of the rules shows: each rule with how it stands and what breaks it, and
  // what it says first. Rules are typed as a person types them, and are kept as they are typed.
  const rulesShown = () => [...document.querySelectorAll('#rules-result .rule')].map((rule) => [rule.querySelector('code').textContent, rule.dataset.state,
    [...rule.querySelectorAll('.cmp-row')].map((row) => [row.querySelector('b').textContent, (row.querySelector('i') || { textContent: '' }).textContent])]);
  const rulesSaid = () => { const p = document.querySelector('#rules-result .cmp-sum'); return p ? p.textContent : $('rules-result').textContent.trim(); };
  const rulesNote = (text) => { const rule = [...document.querySelectorAll('#rules-result .rule')].find((one) => one.querySelector('code').textContent === text); return rule && rule.querySelector('.cmp-note') ? rule.querySelector('.cmp-note').textContent : ''; };
  const openRules = async () => { await command('Check the rules\u2026'); await until(() => isOpen('modal-rules') && !/^Reading/.test($('rules-lead').textContent), 'the document to be read'); };
  async function writeRules(text) {
    $('rules-text').value = text;
    $('rules-text').dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => saved().rules === text, 'the rules to be kept');
  }
  const RULED_STACK = ['services:', '  web:', '    image: nginx:1.25', '    depends_on: [api]', '  api:', '    build: ./api', '    depends_on:', '      db:', '        condition: service_healthy', '      cache:', '        condition: service_started',
    '  worker:', '    build: ./worker', '    depends_on: [db, queue, api]', '  db:', '    image: postgres:16', '  cache:', '    image: redis:7', '  queue:', '    image: rabbitmq:3', '    depends_on: [worker]', ''].join('\n');
  const TEAM_RULES = '# what the stack is to keep to\nno: web -> db\nlayers: web > api, worker > db, cache, queue\n';
  test('Rules: what an architecture is to keep to, and where a document breaks it', {}, async (check) => {
    await ready();
    await type(RULED_STACK);
    await check('allograph starts with one rule, that nothing leads back to itself', async () => {
      await openRules();
      equal([$('rules-text').value, $('rules-lead').textContent], ['no cycles\n', 'diagram.mmd \u00b7 Docker Compose file \u00b7 6 components \u00b7 6 dependencies (7 lines)'], 'the rules, and what the window says of the document');
      equal([rulesSaid(), rulesShown()], ['1 of 1 rule is broken, in 1 place.', [['no cycles', 'broken', [['worker \u2192 queue \u2192 worker', 'a way round of 2 components']]]]], 'what is found');
    });
    await check('a line that must not be, a way that must not be, who alone may lead somewhere, and layers', async () => {
      await writeRules('no: web -> db\nno: web ->> db\nonly: api -> db\nonly: api, worker -> db, cache\nno: *er -> que*\nlayers: web > api, worker > db, cache, queue\nlayers strict: web > api > db\n');
      equal(rulesShown(), [
        ['no: web -> db', 'holds', []], ['no: web ->> db', 'broken', [['web \u2192 db', 'through api']]], ['only: api -> db', 'broken', [['worker \u2192 db', '']]], ['only: api, worker -> db, cache', 'holds', []],
        ['no: *er -> que*', 'broken', [['worker \u2192 queue', '']]], ['layers: web > api, worker > db, cache, queue', 'broken', [['queue \u2192 worker', 'the layer \u201cdb, cache, queue\u201d leads back to \u201capi, worker\u201d']]],
        ['layers strict: web > api > db', 'holds', []]
      ], 'each rule, and what breaks it');
      equal(rulesSaid(), '4 of 7 rules are broken, in 4 places.', 'what it says first');
    });
    await check('a rule that speaks of nothing in the document says so, and so does a line that is no rule', async () => {
      await writeRules('# a remark\n\nno: legacy* -> db\nmust: a -> b\nno: -> db\nlayers: web\nno: api -> db\n');
      equal(rulesShown().map(([text, state]) => [text, state]), [['no: legacy* -> db', 'idle'], ['must: a -> b', 'error'], ['no: -> db', 'error'], ['layers: web', 'error'], ['no: api -> db', 'broken']], 'how each stands');
      equal([rulesNote('no: legacy* -> db'), rulesNote('no: -> db')], ['\u201clegacy*\u201d is of no component or group of this document.', 'A name is missing at one end of the arrow.'], 'what is said of two of them');
      equal(rulesSaid(), '1 of 1 rule is broken, in 1 place. 1 rule speaks of nothing that this document has. 3 lines of the text are no rule.', 'what it says first');
    });
    await check('what breaks a rule leads to its line, and the rules are copied as Markdown', async () => {
      const copy = await output(() => $('rules-copy').click(), 'the copy');
      const lines = copy.text.split('\n');
      ok(lines[0] === '# Rules for diagram.mmd' && lines.includes('| `no: api -> db` | Broken | api \u2192 db |') && lines.includes('| `must: a -> b` | Not a rule | allograph does not know this rule. A rule starts with \u201cno cycles\u201d, \u201cno:\u201d, \u201conly:\u201d or \u201clayers:\u201d. |'), `the table is ${show(copy.text)}`);
      document.querySelector('#rules-result .rule[data-state="broken"] .cmp-line').click();
      await until(() => !isOpen('modal-rules'), 'the window to close');
      equal(selected(), 'db:', 'what is selected in the editor');
    });
    await check('rules are saved to a file and opened from one', async () => {
      await openRules();
      const file = await output(() => $('rules-save').click(), 'the file of the rules');
      equal([file.name, file.text], ['allograph.rules', '# a remark\n\nno: legacy* -> db\nmust: a -> b\nno: -> db\nlayers: web\nno: api -> db\n'], 'the file');
      const data = new DataTransfer();
      data.items.add(new File([TEAM_RULES.replace(/\n/g, '\r\n')], 'team.rules'));
      $('rules-input').files = data.files;
      $('rules-input').dispatchEvent(new Event('change'));
      await until(() => saved().rules === TEAM_RULES, 'the rules of the file to be kept');
      equal([$('rules-text').value, rulesShown().map(([text, state]) => [text, state])], [TEAM_RULES, [['no: web -> db', 'holds'], ['layers: web > api, worker > db, cache, queue', 'broken']]], 'the rules, and how each stands');
    });
  }, async (check) => {
    await ready();
    await check('the rules are there when allograph opens again', async () => {
      await openRules();
      equal([$('rules-text').value, rulesSaid()], [TEAM_RULES, '1 of 2 rules is broken, in 1 place.'], 'the rules, and what is found');
    });
    await check('groups are layers, a group or a kind can be named as such, and a line with no direction that would close a way round leaves that rule undecided', async () => {
      $('rules-close').click();
      await until(() => !isOpen('modal-rules'), 'the window to close');
      await type('flowchart TB\n  subgraph Web\n    ui[Shop UI]\n    admin[Admin UI]\n  end\n  subgraph Logic\n    orders[Orders]\n    billing[Billing]\n  end\n  subgraph Data\n    db[(Orders DB)]\n    bus[[Events]]\n  end\n  ui --> orders\n  admin --> billing\n  admin --> db\n  orders --> db\n  billing --> bus\n  bus --> orders\n  db --- bus\n');
      await openRules();
      await writeRules('layers: Web > Logic > Data\nlayers strict: Web > Logic > Data\nno: group:Web -> group:Data\nonly: Logic -> Data\nno cycles\nno: name:Web -> Orders\n');
      equal(rulesShown(), [
        ['layers: Web > Logic > Data', 'broken', [['Events \u2192 Orders', 'the layer \u201cData\u201d leads back to \u201cLogic\u201d']]],
        ['layers strict: Web > Logic > Data', 'broken', [['Admin UI \u2192 Orders DB', 'the layer \u201cWeb\u201d leads past \u201cLogic\u201d to \u201cData\u201d'], ['Events \u2192 Orders', 'the layer \u201cData\u201d leads back to \u201cLogic\u201d']]],
        ['no: group:Web -> group:Data', 'broken', [['Admin UI \u2192 Orders DB', '']]], ['only: Logic -> Data', 'broken', [['Admin UI \u2192 Orders DB', '']]],
        // Orders leads to the database and the events lead to Orders: the line between those two closes a way round if it leads from the database.
        ['no cycles', 'unsure', [['Orders DB \u2014 Events', 'a line that says no direction']]], ['no: name:Web -> Orders', 'idle', []]
      ], 'each rule, and what breaks it or would');
      const notes = [...document.querySelectorAll('#rules-result > .cmp-note')].map((note) => note.textContent);
      equal([rulesSaid(), notes], ['4 of 5 rules are broken, in 5 places. 1 of 5 rules is inconclusive: the document does not say enough to decide it. 1 rule speaks of nothing that this document has.',
        ['1 line of the document says no direction. A rule speaks of where a line leads: one that such a line would break, if it led that way, is inconclusive.']], 'what is said first, and under the rules');
    });
    await check('a document with nothing to hold against the rules says so', async () => {
      $('rules-close').click();
      await until(() => !isOpen('modal-rules'), 'the window to close');
      await type('gantt\n  title Plan\n  section A\n  Task :a1, 2026-01-01, 3d\n');
      await openRules();
      equal([rulesSaid(), $('rules-copy').disabled], ['A Gantt chart has no components and dependencies.', true], 'what the window says');
    });
  });

  /* ============================================================
     STRUCTURIZR, EXCALIDRAW AND VISIO
     ============================================================ */
  // What the editor has selected, and a click on the canvas where the middle of a part of the
  // drawing is.
  const selected = () => source().slice($('code').selectionStart, $('code').selectionEnd);
  function press(part) {
    ok(part, 'the drawing has no such part to click');
    const box = part.getBoundingClientRect();
    const at = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, pointerId: 7, button: 0, pointerType: 'mouse', bubbles: true };
    $('viewport').dispatchEvent(new PointerEvent('pointerdown', at));
    $('viewport').dispatchEvent(new PointerEvent('pointerup', at));
  }
  function caretAt(text, into = 0) {
    const at = source().indexOf(text);
    ok(at >= 0, `the text has no ${show(text)}`);
    $('code').focus();
    $('code').setSelectionRange(at + into, at + into);
    document.dispatchEvent(new Event('selectionchange'));
  }
  // The ids of what draw.io's viewer drew, in the order it drew them: its layers are left out.
  const cells = () => [...document.querySelectorAll('#output g[data-cell-id]')].map((g) => g.getAttribute('data-cell-id')).filter((id) => id !== '0' && id !== '1');
  // A cell of the draw.io file in the editor: its attributes, its style as a map and its geometry.
  function cellOf(id) {
    const doc = new DOMParser().parseFromString(source(), 'text/xml');
    const cell = [...doc.getElementsByTagName('mxCell')].find((one) => one.getAttribute('id') === id);
    ok(cell, `the file has no cell ${show(id)}`);
    const box = cell.getElementsByTagName('mxGeometry')[0];
    const style = new Map((cell.getAttribute('style') || '').split(';').filter(Boolean).map((pair) => { const at = pair.indexOf('='); return at < 0 ? [pair, ''] : [pair.slice(0, at), pair.slice(at + 1)]; }));
    return {
      value: cell.getAttribute('value'), source: cell.getAttribute('source'), target: cell.getAttribute('target'), style,
      box: ['x', 'y', 'width', 'height'].map((name) => Number(box.getAttribute(name))),
      points: [...box.getElementsByTagName('mxPoint')].map((point) => [point.getAttribute('as') || 'by', Number(point.getAttribute('x')), Number(point.getAttribute('y'))])
    };
  }

  const WORKSPACE = [
    '/* The shop, as a team would write it. */',
    '!const ORG "Acme"',
    'workspace "${ORG} shop" "How the shop takes an order." {',
    '  !identifiers hierarchical',
    '  model {',
    '    properties {',
    '      "structurizr.groupSeparator" "/"',
    '    }',
    '    customer = person "Customer" "Buys from the shop."',
    '    group "${ORG}" {',
    '      shop = softwareSystem "Web shop" "Takes orders." {',
    '        // what it is made of',
    '        web = container "Web application" "What customers see." "React"',
    '        api = container "Order API" "Takes and tracks orders." "Kotlin" {',
    '          orders = component "Order controller" "Takes an order." "REST controller"',
    '          billing = component "Billing" "Asks for the money." "Service"',
    '          orders -> billing "Asks to take the payment"',
    '          this -> db "Keeps orders in" "JDBC"',
    '        }',
    '        db = container "Orders database" {',
    '          description "Orders and their lines."',
    '          technology "PostgreSQL"',
    '          tags "Database"',
    '        }',
    '        web -> api.orders "Places orders with" "JSON over HTTPS"',
    '      }',
    '    }',
    '    payments = softwareSystem "Payment provider" "Takes card payments." "External"',
    '    customer -> shop.web "Shops in"',
    '    shop.api.billing --https-> payments "Charges the card through" "HTTPS"',
    '    live = deploymentEnvironment "Live" {',
    '      deploymentNode "Cloud" {',
    '        containerInstance shop.web',
    '      }',
    '    }',
    '  }',
    '  views {',
    '    systemContext shop "Context" {',
    '      include *',
    '    }',
    '    styles {',
    '      element "Person" {',
    '        shape person',
    '      }',
    '    }',
    '  }',
    '}',
    ''
  ].join('\n');
  // The same model as Structurizr saves it: a relationship that it implied from another names that other.
  const WORKSPACE_JSON = JSON.stringify({ id: 1, name: 'Acme shop', model: {
    people: [{ id: '1', name: 'Customer', description: 'Buys from the shop.', tags: 'Element,Person', relationships: [
      { id: '20', sourceId: '1', destinationId: '3', description: 'Shops in' }, { id: '21', sourceId: '1', destinationId: '2', description: 'Shops in', linkedRelationshipId: '20' }] }],
    softwareSystems: [
      { id: '2', name: 'Web shop', description: 'Takes orders.', tags: 'Element,Software System', containers: [
        { id: '3', name: 'Web application', description: 'What customers see.', technology: 'React', tags: 'Element,Container', relationships: [{ id: '22', sourceId: '3', destinationId: '5', description: 'Places orders with', technology: 'JSON over HTTPS' }] },
        { id: '4', name: 'Order API', description: 'Takes and tracks orders.', technology: 'Kotlin', tags: 'Element,Container', relationships: [{ id: '23', sourceId: '4', destinationId: '7', description: 'Keeps orders in', technology: 'JDBC' }], components: [
          { id: '5', name: 'Order controller', description: 'Takes an order.', technology: 'REST controller', tags: 'Element,Component', relationships: [{ id: '24', sourceId: '5', destinationId: '6', description: 'Asks to take the payment' }] },
          { id: '6', name: 'Billing', description: 'Asks for the money.', technology: 'Service', tags: 'Element,Component', relationships: [{ id: '25', sourceId: '6', destinationId: '8', description: 'Charges the card through', technology: 'HTTPS' }] }] },
        { id: '7', name: 'Orders database', description: 'Orders and their lines.', technology: 'PostgreSQL', tags: 'Element,Container,Database' }] },
      { id: '8', name: 'Payment provider', description: 'Takes card payments.', tags: 'Element,Software System,External' }]
  }, views: {} }, null, 2);

  test('Structurizr: the views that a workspace defines, and a workspace in several files', {}, async (check) => {
    await ready();
    await check('a workspace takes in the files that it names from the folder that is open: a file, the files of a folder, and the workspace that it extends', async () => {
      const top = diskFolder('c4',
        diskFile('workspace.dsl', 'workspace extends base.dsl {\n  model {\n    !include people.dsl\n    !include systems\n    customer -> web "Shops in"\n    web -> mail "Sends mail through"\n  }\n}\n'),
        diskFile('base.dsl', 'workspace "Shop" {\n  model {\n    mail = softwareSystem "Mail"\n  }\n}\n'),
        diskFile('people.dsl', 'customer = person "Customer"\n'),
        diskFolder('systems', diskFile('shop.dsl', 'shop = softwareSystem "Web shop" {\n  web = container "Web"\n}\n')));
      window.showDirectoryPicker = async () => top;
      key('o', { altKey: true, code: 'KeyO' });
      await folderRead();
      $('live').dataset.state = 'awaited';
      folderRow('workspace.dsl').row.click();
      await until(() => docName() === 'workspace.dsl' && isSettled(), 'the workspace to open', 60000);
      expectLive('the workspace of four files');
      equal([chip(), pageTabs()], ['Structurizr', ['Landscape', 'Web shop \u00b7 containers']], 'what it is, and its pages');
      await showPage('Landscape');
      ok(drawn('Shop: people and software systems') && drawn('Customer') && drawn('Mail') && drawn('Web shop') && drawn('Shops in'), `the landscape shows ${words()}`);
      await showPage('Web shop \u00b7 containers');
      ok(drawn('Web') && drawn('Sends mail through') && drawn('Mail'), `the containers show ${words()}`);
    });
    await check('with the folder closed, the files that it names are said to be elsewhere', async () => {
      await command('Close the folder');
      await until(() => panel() && /elsewhere/.test(panel()), 'the workspace to be read without its files');
      equal(panel(), 'Nothing to draw: This workspace names no person, software system, container or component in its model. It takes what it has from elsewhere (base.dsl, people.dsl, systems). allograph reads such a file with it where the folder that holds both is open.', 'what is said');
      await check('a view shows what it chooses: all that belongs to it unasked, without what it takes out, or the things that it names', async () => {
      await type([
        'workspace "Shop" {', '  model {', '    customer = person "Customer"', '    admin = person "Admin"', '    shop = softwareSystem "Shop" {', '      web = container "Web"', '      api = container "API"', '      db = container "Database"', '    }',
        '    mail = softwareSystem "Mail"', '    customer -> web "uses"', '    admin -> api "runs"', '    web -> api "calls"', '    api -> db "reads"', '    api -> mail "sends"', '  }',
        '  views {', '    container shop "ShopContainers" "The shop" {', '      include *', '      exclude admin', '      title "Inside the shop"', '      autoLayout lr', '    }',
        '    systemLandscape "Everything" {', '      include customer shop', '    }', '    dynamic shop "Flow" {', '      customer -> web', '    }', '    styles {', '      element "Person" {', '        shape person', '      }', '    }', '  }', '}', ''
      ].join('\n'));
      expectLive('the workspace');
      equal(pageTabs(), ['Inside the shop', 'Everything'], 'its pages: its own views, and none of allograph\u2019s where a view is of the same');
      await showPage('Inside the shop');
      ok(drawn('Web') && drawn('API') && drawn('Database') && drawn('Customer') && drawn('Mail') && drawn('sends') && !drawn('Admin') && !drawn('runs'), `the view of the containers shows ${words()}`);
      await showPage('Everything');
      ok(drawn('Customer') && drawn('Shop') && drawn('uses') && !drawn('Mail') && !drawn('Admin') && !drawn('Database'), `the landscape of two things shows ${words()}`);
    });
  });
  });

  test('Structurizr: a workspace is drawn as C4 diagrams', {}, async (check) => {
    await ready();
    await check('in the DSL: the landscape, the containers of a system, the components of a container', async () => {
      await type(WORKSPACE);
      expectLive('the workspace');
      equal(chip(), 'Structurizr', 'what the editor takes it for');
      equal($('st-engine').textContent.replace(/[\d.]+$/, ''), 'Structurizr \u00b7 PlantUML ', 'what the status bar says drew it');
      equal(pageTabs(), ['Context', 'Landscape', 'Web shop \u00b7 containers', 'Order API \u00b7 components'], 'its pages: the view that it defines, and then allograph\u2019s own');
      // The view of the context of the shop: the system as a whole, and what a relationship joins to it.
      await showPage('Context');
      ok(drawn('Web shop: system context') && drawn('Customer') && drawn('Payment provider') && drawn('Shops in') && !drawn('Order API'), `the view of the workspace\u2019s own shows ${words()}`);
      await showPage('Landscape');
      ok(drawn('Acme shop: people and software systems'), `a constant is not put in the name: ${words()}`);
      ok(drawn('Customer') && drawn('Buys from the shop.') && drawn('Payment provider') && drawn('\u00abexternal_system\u00bb'), `the people and systems: ${words()}`);
      ok(!drawn('Web application') && !drawn('Cloud') && !drawn('Context'), `a container, a deployment node or a view is on the landscape: ${words()}`);
    });
    await check('a relationship of a part is one of the whole, where the whole is what is shown', async () => {
      ok(drawn('Shops in') && drawn('Charges the card through') && drawn('[HTTPS]'), `the landscape has ${words()}`);
      await showPage('Web shop \u00b7 containers');
      expectLive('the containers');
      ok(drawn('Places orders with') && drawn('[JSON over HTTPS]'), `a line to a component is not shown as one to its container: ${words()}`);
      ok(drawn('Keeps orders in') && drawn('[JDBC]'), `a line from "this" is missing: ${words()}`);
      ok(drawn('Orders and their lines.') && drawn('[PostgreSQL]'), `what a thing says of itself in its block is missing: ${words()}`);
      ok(drawn('Charges the card through') && drawn('Payment provider') && !drawn('Asks to take the payment'), `what leaves the container, and nothing of what stays in it: ${words()}`);
      await showPage('Order API \u00b7 components');
      ok(drawn('Order controller') && drawn('Asks to take the payment') && drawn('Web application') && drawn('Payment provider') && !drawn('Customer'), `the components, and only what they are joined to: ${words()}`);
    });
    await check('a click on a thing finds it in the text, and the caret leads to its diagram', async () => {
      await showPage('Web shop \u00b7 containers');
      // The things are called e1, e2… in the order of the text: the Order API is the fourth.
      press(document.querySelector('#output [data-qualified-name$="e4"]'));
      equal(selected(), 'api = container "Order API" "Takes and tracks orders." "Kotlin" {', 'what a click on the Order API selects');
      equal(shownTab(), 'Web shop \u00b7 containers', 'the page after the click');
      caretAt('billing = component');
      await until(() => shownTab() === 'Order API \u00b7 components' && isSettled(), 'the components of the container that the caret is in');
      caretAt('web = container');
      await until(() => shownTab() === 'Web shop \u00b7 containers' && isSettled(), 'the containers of the system that the caret is in');
    });
    await check('as JSON it is the same workspace', async () => {
      // What is written of a page says it all. The two files tell their relationships in
      // another order, which is the order of the lines and no more.
      // The workspace in the DSL defines a view, which the one in JSON does not.
      const written = async (text, name, views = []) => {
        await type(text);
        expectLive(`the workspace ${name}`);
        equal([chip(), pageTabs()], ['Structurizr', [...views, 'Landscape', 'Web shop \u00b7 containers', 'Order API \u00b7 components']], `what the workspace ${name} is, and its pages`);
        await showPage('Web shop \u00b7 containers');
        await command('Convert the diagram to PlantUML');
        await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
        return source().split('\n').sort();
      };
      const dsl = await written(WORKSPACE, 'in the DSL', ['Context']);
      equal(await written(WORKSPACE_JSON, 'in JSON'), dsl, 'the containers of the workspace in JSON');
      ok(dsl.includes('Rel(e3, e4, "Places orders with", "JSON over HTTPS")') && !dsl.some((line) => /^Rel\(e1, e2,/.test(line)), `a relationship that Structurizr implied is drawn again:\n${dsl.join('\n')}`);
    });
    await check('a diagram opens as the PlantUML that allograph wrote of it', async () => {
      await type(WORKSPACE);
      await showPage('Web shop \u00b7 containers');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
      ok(/^!include <C4\/C4_Container>$/m.test(source()) && /^System_Boundary\(e2, "Web shop"\) \{$/m.test(source()), `it is not a container diagram of C4:\n${source()}`);
      ok(/^ {2}ContainerDb\(e7, "Orders database", "PostgreSQL", "Orders and their lines\."\)$/m.test(source()), `a thing tagged as a database is not drawn as one:\n${source()}`);
      ok(/^Rel\(e3, e4, "Places orders with", "JSON over HTTPS"\)$/m.test(source()), `the line to the component is not written to its container:\n${source()}`);
      equal(chip(), 'PlantUML', 'what the converted page is');
      expectLive('the PlantUML that allograph wrote');
    });
    await check('a part of a workspace is read by the name of its file, and an empty model says so', async () => {
      giveFile('people.dsl', 'dev = person "Developer"\nrepo = softwareSystem "Repository" {\n  container "Runner"\n}\ndev -> repo "Pushes to"\n');
      await until(() => docName() === 'people.dsl' && isSettled(), 'the part to open');
      expectLive('the part');
      equal([chip(), pageTabs()], ['Structurizr', ['Landscape', 'Repository \u00b7 containers']], 'what it is and its pages');
      giveFile('details.dsl', 'web = container "Web"\napi = container "API" {\n  rest = component "REST"\n}\nweb -> rest "Calls"\n');
      await until(() => docName() === 'details.dsl' && isSettled(), 'the part with no system to open');
      expectLive('containers with no system around them');
      equal(pageTabs(), ['Landscape', 'API \u00b7 components'], 'its pages');
      await type('workspace "Nothing yet" {\n  model {\n  }\n  views {\n  }\n}\n');
      equal(panel(), 'Nothing to draw: This workspace names no person, software system, container or component in its model.', 'what is said of a model with nothing in it');
      await type('workspace {\n  model {\n    !include model/people.dsl\n  }\n}\n');
      equal(panel(), 'Nothing to draw: This workspace names no person, software system, container or component in its model. It takes what it has from elsewhere (model/people.dsl). allograph reads such a file with it where the folder that holds both is open.', 'what is said of a model that is in another file');
    });
    await check('kinds of the workspace\u2019s own, a group with a name, names in other letters, and a line that goes on', async () => {
      await type([
        'workspace {', '  model {', '    archetypes {', '      service = container {', '        technology "Spring Boot"', '        tag "Service"', '      }',
        '      store = container {', '        tags "Database"', '      }', '      team = group', '      https = -> {', '        technology "HTTPS"', '      }', '    }',
        '    user = person "User"', '    shop = softwareSystem "Shop" {', '      checkout = team "Checkout team" {', '        basket = service "Basket"',
        '        ledger = store "Ledger" \\', '          "Keeps what was sold." \\', '          "PostgreSQL"', '      }', '    }',
        '    // a comment may end in a backslash \\', '    USER --https-> Shop.Basket "Shops in"', '    basket -> LEDGER "Writes to"', '  }', '}', ''
      ].join('\n'));
      expectLive('the workspace with kinds of its own');
      equal(pageTabs(), ['Landscape', 'Shop \u00b7 containers'], 'its pages');
      await showPage('Shop \u00b7 containers');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
      const lines = source().split('\n').map((line) => line.trim());
      ok(lines.includes('Container(e3, "Basket", "Spring Boot", "")'), `a thing of a kind of the workspace\u2019s own, in a group with a name, is not drawn with what its kind says:\n${source()}`);
      ok(lines.includes('ContainerDb(e4, "Ledger", "PostgreSQL", "Keeps what was sold.")'), `a thing written over three lines is not read as one:\n${source()}`);
      ok(lines.includes('Rel(e1, e3, "Shops in", "HTTPS")') && lines.includes('Rel(e3, e4, "Writes to")'), `the relationships, one of a kind of its own and both in other letters:\n${source()}`);
    });
  });

  /* ============================================================
     DBML AND COMPOSE
     ============================================================ */
  // A schema that uses what DBML offers: a project, an enum, a short name for a table, a name
  // in quotes, settings and a note over lines, a key of several columns, and a group.
  const SCHEMA = [
    '// The tables of a shop.', 'Project shop {', "  database_type: 'PostgreSQL'", '}', '',
    'Enum order_status {', '  placed', "  paid [note: 'The money arrived.']", '}', '',
    'Table customers as C [headercolor: #3498db] {', '  id integer [pk, increment]', '  email varchar(255) [not null, unique]',
    "  note text [note: '''", '    Free words, with { a brace } and [a bracket].', "  ''']", '}', '',
    'Table "order lines" {', '  order_id integer [ref: > orders.id]', '  sku varchar(32)', '  indexes {', '    (order_id, sku) [pk]', '  }', '}', '',
    'Table orders {', '  id integer [pk]', '  customer_id integer [not null]', '  status order_status', '  tags text[]', '}', '',
    'Ref: orders.customer_id > C.id // by the short name', '', 'TableGroup sales {', '  orders', '  "order lines"', '}', ''
  ].join('\n');

  // The words on a line of a drawing that PlantUML made: a click on them is a click on the line.
  const lineSaying = (word) => [...document.querySelectorAll('#output g.link text')].find((text) => text.textContent.includes(word));

  test('DBML: a schema is drawn as an entity diagram', {}, async (check) => {
    await ready();
    await check('each table with its columns, and what refers to what', async () => {
      await type(SCHEMA);
      expectLive('the schema');
      equal(chip(), 'DBML', 'what the editor takes it for');
      equal($('st-engine').textContent.replace(/[\d.]+$/, ''), 'DBML \u00b7 PlantUML ', 'what the status bar says drew it');
      equal(pageTabs(), [], 'a schema of three tables is one diagram');
      ok(drawn('shop') && drawn('customers') && drawn('order lines') && drawn('sales'), `the project, the tables and the group: ${words()}`);
      ok(drawn('id : integer \u00abPK\u00bb') && drawn('email : varchar(255) \u00abunique\u00bb') && drawn('tags : text[]'), `the columns: ${words()}`);
      ok(drawn('order_id : integer \u00abPK\u00bb \u00abFK\u00bb') && drawn('sku : varchar(32) \u00abPK\u00bb'), `a key of two columns, one of which refers to a table: ${words()}`);
      ok(drawn('customer_id : integer \u00abFK\u00bb') && drawn('placed') && drawn('paid') && !drawn('The money arrived'), `a column that refers, and the values of the enum without their notes: ${words()}`);
    });
    await check('a click on a table or a reference finds it in the text', async () => {
      // The tables are called t1, t2… in the order of the text. One in a frame has the frame's name before its own.
      press(document.querySelector('#output [data-qualified-name$="t3"]'));
      equal(selected(), 'Table orders {', 'what a click on the table selects');
      press(lineSaying('order_id'));
      equal(selected(), 'ref: > orders.id', 'what a click on a reference that a column makes selects');
      press(lineSaying('customer_id'));
      equal(selected(), 'orders.customer_id > C.id', 'what a click on a reference that stands by itself selects');
      press(document.querySelector('#output [data-qualified-name="e1"]'));
      equal(selected(), 'Enum order_status {', 'what a click on the enum selects');
    });
    await check('in dark, the dot of a column that must have a value is not black on its dark box', async () => {
      const dots = () => [...document.querySelectorAll('#output [data-visibility-modifier="IE_MANDATORY"] circle')].map((dot) => dot.getAttribute('fill'));
      const isDark = () => $('btn-theme').getAttribute('aria-label') === 'Switch to light';
      const seen = {};
      seen[isDark() ? 'dark' : 'light'] = dots();
      await rendered(() => $('btn-theme').click());
      seen[isDark() ? 'dark' : 'light'] = dots();
      await rendered(() => $('btn-theme').click());
      ok(seen.dark.length === 6 && seen.dark.every((fill) => fill !== '#000000'), `the dots in dark are ${show(seen.dark)}`);
      equal(seen.light, Array(6).fill('#000000'), 'the dots in light, as PlantUML draws them');
    });
    await check('it opens as the PlantUML that allograph wrote of it', async () => {
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the schema');
      const lines = source().split('\n');
      ok(lines.includes('entity "customers" as t1 {') && lines.includes('  * id : integer <<PK>>') && lines.includes('  --') && lines.includes('  note : text'), `the key of a table is not above a line:\n${source()}`);
      ok(lines.includes('package "sales" {') && lines.includes('  entity "order lines" as t2 {') && lines.includes('    * order_id : integer <<PK>> <<FK>>'), `the tables of a group are not in its frame:\n${source()}`);
      ok(lines.includes('t3 }o--|| t1 : customer_id') && lines.includes('t2 }o--|| t3 : order_id') && lines.includes('t3 ..> e1'), `the references, one by a short name, and the line to the enum:\n${source()}`);
      equal(chip(), 'PlantUML', 'what the converted schema is');
      expectLive('the PlantUML that allograph wrote');
    });
    await check('tables of two schemas stand in frames, and many to many is no foreign key', async () => {
      await type('Table auth.users {\n  id uuid [pk]\n}\n\nTable blog.posts {\n  id bigint [pk]\n  author uuid [ref: > auth.users.id]\n}\n\nTable blog.tags {\n  id bigint [pk]\n}\n\nRef: blog.posts.id <> blog.tags.id\nRef: blog.tags.id - auth.users.id\n');
      expectLive('the schema in two schemas');
      ok(drawn('auth') && drawn('blog') && drawn('users') && !drawn('auth.users'), `a table in the frame of its schema goes by its name alone: ${words()}`);
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the schema');
      const lines = source().split('\n');
      ok(lines.includes('package "blog" {') && lines.includes('  entity "posts" as t2 {') && lines.includes('    * id : bigint <<PK>>'), `many to many made a key a foreign one:\n${source()}`);
      ok(lines.includes('t2 }o--o{ t3 : id') && lines.includes('t3 ||--|| t1 : id') && lines.includes('t2 }o--|| t1 : author'), `the ends of the lines:\n${source()}`);
    });
    await check('as real schemas have it: a part that tables share, tables in a project, a table with no column, an end that may be missing', async () => {
      await type([
        'Project shop {', "  database_type: 'PostgreSQL'", '  Table inside {', '    id int [pk]', '  }', '}', '',
        'TablePartial stamped {', '  created_at timestamp [not null]', '  owner int [ref: > users.id]', '}', '',
        'Table users {', '  id int [pk]', '  ~stamped', '  name text', '  Ref: name > inside.id', '}', '',
        'Table empty {', '}', '',
        'Enum unused {', '  a', '  b', '}', '',
        'Ref "fk_inside":"inside"."id" <? "users"."id"', 'ref: users.id ?- inside.id', ''
      ].join('\n'));
      expectLive('the schema');
      ok(drawn('inside') && drawn('created_at : timestamp') && drawn('owner : int \u00abFK\u00bb') && drawn('empty') && drawn('unused'), `a table in the project, the columns of the part, the table with no column and the enum that no column has: ${words()}`);
      ok(!document.querySelector('#output .participant'), 'a table with no column made PlantUML draw a sequence diagram');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the schema');
      const lines = source().split('\n');
      ok(lines.includes('entity "empty" as t3 {') && lines.includes('enum "unused" as e1 {'), `the table with no column is not written with its braces:\n${source()}`);
      ok(lines.includes('t2 }o--|| t2 : owner') && lines.includes('t2 }o--|| t1 : name') && lines.includes('t1 ||--o{ t2 : id') && lines.includes('t2 |o--|| t1 : id'), `the reference of the part, the one written among the columns, and the two with a question mark:\n${source()}`);
    });
    await check('a table of very many columns shows the first of them, and a schema of very many tables its diagrams', async () => {
      const wide = `Table wide {\n  id int [pk]\n${Array.from({ length: 60 }, (_, n) => `  c${n + 1} int${n === 49 ? ' [ref: > t1.id]' : ''}\n`).join('')}}\n`;
      const tables = Array.from({ length: 129 }, (_, n) => `Table t${n + 1} {\n  id int [pk]\n  up int${n ? ` [ref: > t${n}.id]` : ''}\n}\n`).join('');
      // The caret, which typing leaves at the start, leads to the page of the table that it is
      // in, some time after a text of this length is typed. A comment comes first, so that the
      // caret is in no table and the overview stays, however long the drawing takes.
      await type('// A schema of very many tables\n' + tables + wide);
      expectLive('the very large schema');
      equal(pageTabs(), ['Overview', 'Tables 1/4', 'Tables 2/4', 'Tables 3/4', 'Tables 4/4'], 'its pages');
      ok(drawn('Tables 1/4') && drawn('33 tables') && drawn('31 tables') && drawn('1 reference') && !drawn('t17'), `the overview has the diagrams, and no table: ${words()}`);
      // By the caret, and not by its tab: the caret leads to a page some time after a text of
      // this length is typed, which would undo a click on a tab that came before it.
      caretAt('Table wide {', 3);
      await until(() => shownTab() === 'Tables 4/4' && isSettled(), 'the page of the wide table');
      ok(drawn('c50 : int \u00abFK\u00bb') && drawn('c28 : int') && !drawn('c29 : int') && drawn('and 31 more columns'), `the wide table has its key, the column that refers and the first of the others: ${words()}`);
    });
    await check('a schema too large for one diagram is an overview and a page for each group', async () => {
      const tables = Array.from({ length: 44 }, (_, n) => `Table t${n + 1} {\n  id int [pk]\n  up int${n ? ` [ref: > t${n}.id]` : ''}\n}\n`).join('');
      const group = (name, from, to) => `TableGroup ${name} {\n${Array.from({ length: to - from + 1 }, (_, n) => `  t${from + n}`).join('\n')}\n}\n`;
      await type(tables + group('first', 1, 20) + group('second', 21, 40));
      expectLive('the large schema');
      equal(pageTabs(), ['Overview', 'first', 'second', 'Other tables'], 'its pages');
      await showPage('Overview');
      ok(drawn('t1') && drawn('t44') && !drawn('id : int'), `the overview has the tables by name alone: ${words()}`);
      caretAt('Table t43 {', 3);
      await until(() => shownTab() === 'Other tables' && isSettled(), 'the page of the table that the caret is in');
      ok(drawn('t43') && drawn('up : int \u00abFK\u00bb') && drawn('t40') && !drawn('t39'), `the tables of the page, and one that a line leads to by its name: ${words()}`);
    });
    await check('it is not D2, and D2 is not it', async () => {
      await type('table: {\n  shape: sql_table\n  id: int\n}\ntable -> other: refers\n');
      equal(chip(), 'D2', 'D2 that speaks of a table');
      expectLive('the D2 diagram');
    });
    await check('a file of it opens as what it is, and one with no table says so', async () => {
      giveFile('shop.dbml', SCHEMA);
      await until(() => docName() === 'shop.dbml' && isSettled() && chip() === 'DBML', 'the file to open');
      expectLive('the file');
      ok(!isEdited(), 'the file counts as edited as soon as it is opened');
      giveFile('types.dbml', 'Enum status {\n  on\n  off\n}\n');
      await until(() => docName() === 'types.dbml' && isSettled(), 'the file with no table to open');
      equal(panel(), 'Nothing to draw: This schema names no table: a table is written as  Table users { id integer }.', 'what is said of a schema with no table');
    });
  });

  // A Compose file with the short and the long way of writing a port, a dependency and a
  // volume, a service on two networks and one on none.
  const STACK = [
    'name: shop', 'services:',
    '  proxy:', '    image: nginx:1.27', '    ports:', '      - "8080:80"', '      - target: 53', '        published: 5353', '        protocol: udp', '      - "127.0.0.1:9000:9000"', '    depends_on: [api]', '    networks: [edge]',
    '  api:', '    build:', '      context: ./api', '      dockerfile: Dockerfile.prod', '    depends_on:', '      db:', '        condition: service_healthy', '      cache:', '        condition: service_started', '        required: false',
    '    networks:', '      edge:', '      backend:', '        aliases: [orders]',
    '  db:', '    image: postgres:17', '    volumes:', '      - db-data:/var/lib/postgresql/data', '      - ./init:/docker-entrypoint-initdb.d:ro', '      - type: volume', '        source: db-data', '        target: /backup', '    networks: [backend]',
    '  cache:', '    image: redis:7', '    deploy:', '      replicas: 2', '    profiles: [fast]',
    'volumes:', '  db-data:', '    external: true',
    'networks:', '  edge:', '  backend:', '    internal: true', ''
  ].join('\n');

  test('Compose: a file is drawn as its services', {}, async (check) => {
    await ready();
    await check('the services: what each runs and publishes, what it waits for and what it keeps', async () => {
      await type(STACK);
      expectLive('the Compose file');
      equal(chip(), 'Compose', 'what the editor takes it for');
      equal($('st-engine').textContent.replace(/[\d.]+$/, ''), 'Compose \u00b7 PlantUML ', 'what the status bar says drew it');
      equal(pageTabs(), ['Services', 'Networks'], 'its pages');
      ok(drawn('shop') && drawn('nginx:1.27') && drawn('8080 \u2192 80') && drawn('5353 \u2192 53/udp') && drawn('127.0.0.1:9000 \u2192 9000'), `the image and the ports, written both ways: ${words()}`);
      ok(drawn('build ./api \u00b7 Dockerfile.prod') && drawn('\u00d7 2') && drawn('profile fast'), `what is built, how many run and under which profile: ${words()}`);
      ok(drawn('db-data') && drawn('external') && drawn('/var/lib/postgresql/data, /backup') && !drawn('docker-entrypoint'), `the volume with both places it is mounted at, and no folder of the host: ${words()}`);
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the services');
      const lines = source().split('\n');
      ok(lines.includes('s1 --> s2') && lines.includes('s2 --> s3 : healthy') && lines.includes('s2 ..> s4'), `the dependencies, one on a healthy service and one that need not be there:\n${source()}`);
      ok(lines.includes('s3 -- v1 : /var/lib/postgresql/data, /backup') && lines.some((line) => /^database "db-data\\n.*external.*" as v1$/.test(line)), `the volume and its line:\n${source()}`);
      equal(chip(), 'PlantUML', 'what the converted page is');
      expectLive('the PlantUML that allograph wrote');
    });
    await check('the networks, with the services on each', async () => {
      await type(STACK);
      await showPage('Networks');
      expectLive('the networks');
      ok(drawn('shop: networks') && drawn('edge') && drawn('backend') && drawn('internal') && drawn('default'), `the networks, and the one for a service that names none: ${words()}`);
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the networks');
      const lines = source().split('\n');
      equal(lines.filter((line) => / -- /.test(line)), ['n1 -- s1', 'n1 -- s2', 'n2 -- s2', 'n2 -- s3', 'n0 -- s4'], 'which service is on which network');
    });
    await check('a click finds a service, a dependency and a volume in the text, and the caret leads to its page', async () => {
      await type(STACK);
      await showPage('Services');
      clearToasts();   // a message about the conversion before may lie over the foot of the drawing
      press(document.querySelector('#output [data-qualified-name="s3"]'));
      equal(selected(), 'db:', 'what a click on a service selects');
      press(document.querySelector('#output [data-qualified-name="v1"]'));
      equal(selected(), 'db-data:', 'what a click on the volume selects');
      press(lineSaying('healthy'));
      equal(selected(), 'db:', 'what a click on a dependency selects');
      ok(source().slice(0, $('code').selectionStart).endsWith('depends_on:\n      '), 'the dependency is selected where the service that waits says it');
      caretAt('aliases: [orders]');
      await until(() => shownTab() === 'Networks' && isSettled(), 'the networks, for the caret in the networks of a service');
      press(document.querySelector('#output [data-qualified-name="n2"]'));
      equal(selected(), 'backend:', 'what a click on a network selects');
      caretAt('    external: true');
      await until(() => shownTab() === 'Services' && isSettled(), 'the services, for the caret in a volume');
    });
    await check('as real files have it: what services share through YAML, and a bracket closed under its key', async () => {
      await type([
        'x-common: &common', '  image: shop/app:1', '  depends_on:', '    db:', '      condition: service_healthy',
        'x-more: &more', '  image: shop/other', '  ports: ["9000:9000"]',
        'services:', '  web:', '    <<: *common', '    command: [', '      "serve"', '    ]', '  worker:', '    <<: [*common, *more]', '  db:', '    image: postgres', ''
      ].join('\n'));
      expectLive('the file with shared maps');
      equal(chip(), 'Compose', 'what the editor takes it for');
      ok(drawn('shop/app:1') && drawn('9000 \u2192 9000') && !drawn('shop/other'), `a service has what the shared maps say, of two the first: ${words()}`);
      clearToasts();
      press(document.querySelector('#output [data-qualified-name="s3"]'));
      equal(selected(), 'db:', 'what a click on a service below the bracket selects');
      ok(source().slice(0, $('code').selectionStart).endsWith('    <<: [*common, *more]\n  '), 'the selection is not where the service is written');
      press(lineSaying('healthy'));
      equal(selected(), 'web:', 'what a click on a dependency from a shared map selects');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the services');
      ok(source().split('\n').includes('s1 --> s3 : healthy') && source().split('\n').includes('s2 --> s3 : healthy'), `both services wait for the database:\n${source()}`);
    });
    await check('a file with no network is one diagram, and other YAML is not taken for one', async () => {
      await type('services:\n  web:\n    image: nginx\n    links:\n      - "store:db"\n    volumes_from:\n      - store\n  side:\n    image: envoy\n    network_mode: "service:web"\n  store:\n    image: mariadb\n');
      expectLive('the file with no network');
      equal([chip(), pageTabs()], ['Compose', []], 'what it is and its pages');
      ok(drawn('links') && drawn('volumes from') && drawn('shares network'), `the other ways in which a service speaks of another: ${words()}`);
      await type('services:\n  - name: billing\n    owner: finance\n');
      ok(chip() !== 'Compose', 'a list of services that run nothing is taken for a Compose file');
      await type('---\ntitle: The stack\n---\nyaml\nservices:\n  web:\n    image: nginx\n  db:\n    image: postgres\n');
      equal(chip(), 'YAML', 'a Mermaid diagram of the YAML of a Compose file');
      expectLive('the Mermaid diagram of a Compose file');
    });
    await check('a file of it opens as what it is, and one with no service says so', async () => {
      giveFile('compose.yaml', 'services:\n');
      await until(() => docName() === 'compose.yaml' && isSettled(), 'the file with no service to open');
      equal([chip(), panel()], ['Compose', 'Nothing to draw: This file names no service under \u201cservices\u201d.'], 'what is said of a file with no service');
      giveFile('docker-compose.override.yml', 'volumes:\n  data:\nnetworks:\n  inner:\n');
      await until(() => docName() === 'docker-compose.override.yml' && isSettled(), 'the file with no services at all to open');
      equal([chip(), panel()], ['Compose', 'Nothing to draw: This file names no service under \u201cservices\u201d.'], 'a file that is a Compose file by its name alone');
      await type('services:\n  web:\n    image: nginx\n   ports: [\n');
      ok(/^YAML error: /.test(panel()) && /\(line 4, column \d+\)$/.test(panel()), `the panel says ${panel()}`);
      giveFile('docker-compose.yml', STACK);
      await until(() => docName() === 'docker-compose.yml' && isSettled() && chip() === 'Compose', 'the file to open');
      expectLive('the file');
      ok(!isEdited(), 'the file counts as edited as soon as it is opened');
    });
  });

  /* ============================================================
     SCHEMAS: a JSON Schema and an XML Schema, drawn as the types that they define
     ============================================================ */
  // An order as a JSON Schema: the schema itself, what it keeps for others to name, a type that
  // stands inside another, one that is in another file, and two that build on one.
  const ORDER_SCHEMA = JSON.stringify({
    $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Order', type: 'object', required: ['id', 'customer', 'lines'],
    properties: {
      id: { type: 'string', format: 'uuid' }, status: { $ref: '#/$defs/Status' }, customer: { $ref: '#/$defs/Customer' }, lines: { type: 'array', items: { $ref: '#/$defs/Line' } },
      shipTo: { type: 'object', properties: { street: { type: 'string' }, city: { type: 'string' } }, required: ['street'] }, payment: { oneOf: [{ $ref: '#/$defs/Card' }, { $ref: '#/$defs/Invoice' }] }
    },
    $defs: {
      Status: { enum: ['placed', 'paid'] }, Customer: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, friend: { $ref: 'https://example.com/person.json' } } },
      Line: { type: 'object', properties: { sku: { type: 'string' }, quantity: { type: 'integer' } } }, Payment: { type: 'object', properties: { amount: { type: 'number' } } },
      Card: { allOf: [{ $ref: '#/$defs/Payment' }], properties: { last4: { type: 'string' } } }, Invoice: { allOf: [{ $ref: '#/$defs/Payment' }], properties: { dueInDays: { type: 'integer' } } }
    }
  }, null, 2);
  // The same order as an XML Schema: an element of a type, a type with no name inside an element,
  // one from another namespace, an enumeration, a narrowed string, a value with an attribute, and an extension.
  const ORDER_XSD = ['<?xml version="1.0" encoding="UTF-8"?>', '<!-- an order -->',
    '<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns="https://example.com/orders" xmlns:c="https://example.com/common" targetNamespace="https://example.com/orders" elementFormDefault="qualified">',
    '  <xs:import namespace="https://example.com/common" schemaLocation="common.xsd"/>', '  <xs:element name="order" type="Order"/>', '  <xs:complexType name="Order">', '    <xs:sequence>',
    '      <xs:element name="customer" type="Customer"/>', '      <xs:element name="line" type="Line" maxOccurs="unbounded"/>', '      <xs:element name="payment" type="Payment"/>', '      <xs:element name="note" minOccurs="0">',
    '        <xs:complexType><xs:sequence><xs:element name="text" type="xs:string"/></xs:sequence><xs:attribute name="lang" type="xs:language"/></xs:complexType>', '      </xs:element>',
    '      <xs:element name="owner" type="c:Person" minOccurs="0"/>', '    </xs:sequence>', '    <xs:attribute name="id" type="xs:ID" use="required"/>', '    <xs:attribute name="status" type="Status" use="required"/>', '  </xs:complexType>',
    '  <xs:simpleType name="Status"><xs:restriction base="xs:string"><xs:enumeration value="placed"/><xs:enumeration value="paid"/></xs:restriction></xs:simpleType>',
    '  <xs:simpleType name="CountryCode"><xs:restriction base="xs:string"><xs:pattern value="[A-Z]{2}"/></xs:restriction></xs:simpleType>',
    '  <xs:complexType name="Customer"><xs:sequence><xs:element name="name" type="xs:string"/><xs:element name="country" type="CountryCode"/></xs:sequence></xs:complexType>',
    '  <xs:complexType name="Line"><xs:sequence><xs:element name="sku" type="xs:string"/><xs:element name="price" type="Money" minOccurs="0"/></xs:sequence></xs:complexType>',
    '  <xs:complexType name="Money"><xs:simpleContent><xs:extension base="xs:decimal"><xs:attribute name="currency" type="xs:string" use="required"/></xs:extension></xs:simpleContent></xs:complexType>',
    '  <xs:complexType name="Payment" abstract="true"><xs:sequence><xs:element name="amount" type="Money"/></xs:sequence></xs:complexType>',
    '  <xs:complexType name="Card"><xs:complexContent><xs:extension base="Payment"><xs:sequence><xs:element name="last4" type="xs:string"/></xs:sequence></xs:extension></xs:complexContent></xs:complexType>',
    '</xs:schema>', ''].join('\n');
  test('Schemas: a JSON Schema and an XML Schema are drawn as their types', {}, async (check) => {
    await ready();
    const converted = async (what) => {
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), `the PlantUML of ${what}`);
      return source().split('\n');
    };
    const typeAt = (name) => document.querySelector(`#output [data-qualified-name="${name}"]`);
    await check('a JSON Schema: the schema itself, what it keeps for others, a type inside another, and one from another file', async () => {
      await type(ORDER_SCHEMA);
      expectLive('the schema');
      equal([chip(), $('st-engine').textContent.replace(/[\d.]+$/, ''), pageTabs()], ['JSON Schema', 'JSON Schema \u00b7 PlantUML ', []], 'what the editor takes it for, what the status bar says drew it, and its pages');
      ok(drawn('Order.shipTo') && drawn('lines : Line[]') && drawn('payment? : Card | Invoice') && drawn('placed'), `the types, with what they hold: ${words()}`);
      const lines = await converted('the schema');
      equal(lines.filter((line) => /^(?:class|enum) /.test(line)), ['class "Order" as t1 {', 'enum "Status" as t2 {', 'class "Customer" as t3 {', 'class "Line" as t4 {', 'class "Payment" as t5 {', 'class "Card" as t6 {', 'class "Invoice" as t7 {',
        'class "Order.shipTo" as t8 {', 'class "person" as t9 #line.dashed'], 'the types: the one in another file by its name alone, with a dashed line around it');
      equal(lines.slice(lines.indexOf('class "Order" as t1 {') + 1, lines.indexOf('enum "Status" as t2 {')), ['  {field} id : uuid', '  {field} status? : Status', '  {field} customer : Customer', '  {field} lines : Line[]', '  {field} shipTo? : Order.shipTo',
        '  {field} payment? : Card | Invoice', '}'], 'what the order holds, each with a question mark where it need not be there');
      equal(lines.filter((line) => /^t\d+ \S+ /.test(line)), ['t1 --> t2 : status', 't1 --> t3 : customer', 't1 --> "*" t4 : lines', 't1 --> t8 : shipTo', 't1 --> t6 : payment', 't1 --> t7 : payment', 't3 --> t9 : friend', 't5 <|-- t6', 't5 <|-- t7'],
        'the lines: what a type holds, with a star where it holds many, and what it builds on');
    });
    await check('a click on a type or on a line selects where it is written', async () => {
      await type(ORDER_SCHEMA);
      expectLive('the schema');
      clearToasts();   // a message about the conversion before may lie over the foot of the drawing
      press(typeAt('t1'));
      equal(selected(), '"title": "Order",', 'the schema itself, by its title');
      press(typeAt('t3'));
      equal(selected(), '"Customer": {', 'a type that it keeps for others');
      press(typeAt('t8'));
      equal(selected(), '"shipTo": {', 'a type that stands inside another');
      press(lineSaying('lines'));
      equal(selected(), '"lines": {', 'a line, by the property that it is of');
    });
    await check('an XML Schema: the element at the top, its types, one with no name, and one from another namespace', async () => {
      await type(ORDER_XSD);
      expectLive('the schema');
      equal([chip(), $('st-engine').textContent.replace(/[\d.]+$/, '')], ['XML Schema', 'XML Schema \u00b7 PlantUML '], 'what the editor takes it for, and what the status bar says drew it');
      const lines = await converted('the schema');
      equal(lines.filter((line) => /^(?:class|enum) /.test(line)), ['class "order" as t1 << (E,#9cc3f5) element >>', 'class "Order" as t2 {', 'class "Order.note" as t3 {', 'enum "Status" as t4 {', 'class "CountryCode" as t5 {', 'class "Customer" as t6 {',
        'class "Line" as t7 {', 'class "Money" as t8 {', 'class "Payment" as t9 {', 'class "Card" as t10 {', 'class "Person" as t11 #line.dashed'], 'the element, the types, the type of the note under the name of where it stands, and the one that is imported');
      equal(lines.slice(lines.indexOf('class "Order" as t2 {') + 1, lines.indexOf('class "Order.note" as t3 {')), ['  {field} customer : Customer', '  {field} line : Line[]', '  {field} payment : Payment', '  {field} note? : Order.note', '  {field} owner? : Person',
        '  {field} @id : ID', '  {field} @status : Status', '}'], 'the elements of the order in their order, and its attributes with an @');
      ok(lines.includes('  {field} string, pattern [A-Z]{2}') && lines.includes('  {field} value : decimal') && lines.includes('  {field} @currency : string'), `a string that is narrowed, and a value with an attribute beside it:\n${source()}`);
      equal(lines.filter((line) => /^t\d+ \S+ /.test(line)), ['t1 --> t2 : type', 't2 --> t6 : customer', 't2 --> "*" t7 : line', 't2 --> t9 : payment', 't2 --> t3 : note', 't2 --> t11 : owner', 't2 --> t4 : @status', 't6 --> t5 : country', 't7 --> t8 : price',
        't9 --> t8 : amount', 't9 <|-- t10'], 'the lines: the type of the element, what a type holds, and what extends what');
    });
    await check('a click selects the tag that opens a type, also of one with no name', async () => {
      await type(ORDER_XSD);
      expectLive('the schema');
      clearToasts();   // as above: the type that a line at the foot leads to stands under where a message is shown
      press(typeAt('t6'));
      equal(selected(), '<xs:complexType name="Customer">', 'a complex type');
      press(typeAt('t3'));
      equal(selected(), '<xs:complexType>', 'the type of the note');
      press(typeAt('t4'));
      equal(selected(), '<xs:simpleType name="Status">', 'a simple type');
      press(lineSaying('country'));
      equal(selected(), '<xs:element name="country" type="CountryCode"/>', 'a line, by the element that it is of');
    });
    await check('both are read for what they hold: by Impact, and as a Mermaid class diagram', async () => {
      await type(ORDER_SCHEMA);
      await openImpact();
      equal([impHolds(), impListed().map(([name, said]) => [name, said])], ['JSON Schema \u00b7 9 components \u00b7 9 dependencies', [['Card', '1 leads to it, it leads to 1'], ['Customer', '1 leads to it, it leads to 1'], ['Invoice', '1 leads to it, it leads to 1'],
        ['Line', '1 leads to it'], ['Order', 'it leads to 8'], ['Order.shipTo', '1 leads to it'], ['Payment', '3 lead to it'], ['person', '2 lead to it'], ['Status', '1 leads to it']]], 'the types of the JSON Schema as components');
      await closeImpact();
      await type(ORDER_XSD);
      await openImpact();
      // An element and a type of one name, as "order" and "Order", are one component: as occurrences they are two.
      equal([impHolds(), impListed().map(([name]) => name)], ['XML Schema \u00b7 10 components \u00b7 10 dependencies', ['Card', 'CountryCode', 'Customer', 'Line', 'Money', 'order', 'Order.note', 'Payment', 'Person', 'Status']], 'the types of the XML Schema as components');
      chooseIdentity('imp', 'Occurrences');
      equal([impHolds(), impListed().map(([name]) => name).filter((name) => /^order/i.test(name))], ['XML Schema \u00b7 11 components \u00b7 11 dependencies', ['order (element)', 'Order (type)', 'Order.note']], 'the element and its type, each by itself and told by what it is');
      chooseIdentity('imp', 'Instances');
      await closeImpact();
      await type(ORDER_SCHEMA);
      await command('Convert to Mermaid');
      await until(() => /^classDiagram$/m.test(source()) && isSettled(), 'the Mermaid of the schema');
      ok(source().includes('  class Status {\n    <<enumeration>>\n    placed\n    paid\n  }') && source().includes('  Order --> "*" Line : lines') && source().includes('  Card --|> Payment'), `the class diagram:\n${source()}`);
    });
  });

  /* What 1,864 real schemas showed, each as it was found in them. A JSON Schema that holds
     another under an address: a reference by that address, by the keys from inside it, and by
     an anchor; two kept schemas of one name; what is written beside a reference; a property
     that one part of an "allOf" writes and another requires; a list with a schema for each
     place; what a type is one of, written where it stands; a pattern that names may fit, with
     a backslash in it; and what holds where a condition does. */
  const BASKET_SCHEMA = JSON.stringify({
    $schema: 'http://json-schema.org/draft-07/schema#', $id: 'https://example.com/shop/basket.json', title: 'Basket', type: 'object',
    allOf: [{ properties: { owner: { $ref: 'https://example.com/shop/person.json' } } }, { required: ['owner'] }],
    properties: { lines: { type: 'array', items: [{ $ref: '#/definitions/Line' }] }, extra: { $ref: '#/definitions/Line', properties: { note: { type: 'string' } } }, coupon: { $ref: '#code' } },
    definitions: {
      'https://example.com/shop/person.json': { $id: 'https://example.com/shop/person.json', type: 'object', properties: { name: { $ref: '#/definitions/Name' } }, definitions: { Name: { type: 'string' } } },
      Line: { oneOf: [{ title: 'Priced', type: 'object', properties: { price: { type: 'number' } } }, { type: 'string' }, { type: 'null' }] },
      Name: { type: 'integer' }, Code: { $anchor: 'code', type: 'string' }, Tags: { type: 'object', patternProperties: { '^x-\\w+$': { $ref: '#/definitions/Code' } } },
      Gift: { if: { required: ['wrap'] }, then: { $ref: '#/definitions/Line' } }
    }
  }, null, 2);
  // And an XML Schema: an attribute of the top and one that names it, a union whose members are
  // written in it, an element that is one of a few values, one of text alone, and any attribute.
  const FLAGS_XSD = ['<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns="https://example.com/flags" targetNamespace="https://example.com/flags">',
    '  <xs:attribute name="lang" type="xs:language"/>', '  <xs:simpleType name="Expr"><xs:restriction base="xs:string"/></xs:simpleType>',
    '  <xs:simpleType name="Flag"><xs:union><xs:simpleType><xs:restriction base="xs:boolean"/></xs:simpleType><xs:simpleType><xs:restriction base="Expr"/></xs:simpleType></xs:union></xs:simpleType>',
    '  <xs:element name="mode"><xs:simpleType><xs:restriction base="xs:string"><xs:enumeration value="fast"/><xs:enumeration value="safe"/></xs:restriction></xs:simpleType></xs:element>',
    '  <xs:element name="note"><xs:complexType mixed="true"/></xs:element>',
    '  <xs:complexType name="Setting"><xs:attribute ref="lang"/><xs:attribute name="on"><xs:simpleType><xs:union memberTypes="Flag xs:int"/></xs:simpleType></xs:attribute><xs:anyAttribute/></xs:complexType>',
    '</xs:schema>', ''].join('\n');
  test('Schemas: what real schemas showed', {}, async (check) => {
    await ready();
    const converted = async (what) => {
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), `the PlantUML of ${what}`);
      return source().split('\n');
    };
    await check('a JSON Schema: a reference by an address of the file, from inside a schema that has one, and by an anchor; what stands beside a reference, a list of places, a pattern, and what a type is one of', async () => {
      await type(BASKET_SCHEMA);
      expectLive('the schema');
      const lines = await converted('the schema');
      equal(lines.filter((line) => /^(?:class|enum) /.test(line)), ['class "Basket" as t1 {', 'class "person" as t2 {', 'class "Name" as t3 {', 'class "Line" as t4 {', 'class "Name" as t5 {', 'class "Code" as t6 {', 'class "Tags" as t7 {', 'class "Gift" as t8',
        'class "Basket.extra" as t9 {', 'class "Line.Priced" as t10 {'], 'the types: the schema that the file holds under an address by the end of that address, and none of them from outside');
      equal(lines.slice(lines.indexOf('class "Basket" as t1 {') + 1, lines.indexOf('class "person" as t2 {')), ['  {field} owner : person', '  {field} lines? : [Line]', '  {field} extra? : Basket.extra', '  {field} coupon? : Code', '}'],
        'the basket: its owner is required, which another part of the "allOf" says; a list with a schema for its place; a type of its own where properties stand beside a reference; and the type that an anchor names');
      ok(lines.includes('  {field} string | null') && lines.includes('  {field} /^x-\\w+$/ : Code') && lines.includes('  {field} price? : number'), `what a type is one of that is no type of the file, a member for every name that fits a pattern, and the one that is written where it stands:\n${lines.join('\n')}`);
      equal(lines.filter((line) => /^t\d+ \S+ /.test(line)), ['t1 --> t2 : owner', 't1 --> "*" t4 : lines', 't1 --> t9 : extra', 't1 --> t6 : coupon', 't2 --> t3 : name', 't4 ..> t10 : oneOf', 't7 --> "*" t6 : /^x-\\w+$/', 't8 ..> t4 : then', 't4 <|-- t9'],
        'the lines: the name inside the person is the one that the person keeps, and not the other of that name');
    });
    await check('a click on the line of a pattern selects the pattern, as it is written with its backslash', async () => {
      await type(BASKET_SCHEMA);
      expectLive('the schema');
      clearToasts();
      press(lineSaying('^x-'));
      equal(selected(), '"^x-\\\\w+$": {', 'the key of the pattern');
    });
    await check('two kept schemas of one name are two components, the one told by the schema that keeps it', async () => {
      await type(BASKET_SCHEMA);
      await openImpact();
      equal([impHolds(), impListed().map(([name]) => name)], ['JSON Schema \u00b7 10 components \u00b7 9 dependencies', ['Basket', 'Basket.extra', 'Code', 'Gift', 'Line', 'Line.Priced', 'Name', 'Name (person)', 'person', 'Tags']], 'the types as components');
      await closeImpact();
    });
    await check('a file that only holds schemas inside is none, and YAML that keeps schemas under "$defs" is one', async () => {
      giveFile('cases.json', JSON.stringify({ description: 'cases', tests: [{ schema: { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', properties: { a: { type: 'string' } } }, valid: true }] }, null, 2));
      await until(() => docName() === 'cases.json' && isSettled(), 'the file of cases to open');
      ok(chip() !== 'JSON Schema', `a file of cases is taken for ${chip()}`);
      giveFile('common.yaml', '$defs:\n  Tag:\n    type: object\n    properties:\n      name:\n        type: string\n');
      await until(() => docName() === 'common.yaml' && isSettled() && chip() === 'JSON Schema', 'the YAML to open as a schema');
      expectLive('the schema in YAML');
      ok(drawn('Tag') && drawn('name? : string'), `the type that it keeps: ${words()}`);
    });
    await check('an XML Schema: an attribute of the top, a union written in place, an element of a few values, and one of text alone', async () => {
      await type(FLAGS_XSD);
      expectLive('the schema');
      const lines = await converted('the schema');
      equal(lines.filter((line) => /^(?:class|enum) /.test(line)), ['class "lang" as t1 << (A,#9cc3f5) attribute >> {', 'class "Expr" as t2 {', 'class "Flag" as t3 {', 'enum "mode" as t4 << (E,#9cc3f5) element >> {', 'class "note" as t5 << (E,#9cc3f5) element >> {', 'class "Setting" as t6 {'],
        'the attribute, the types, and the two elements: the one of a few values keeps that it is an element');
      ok(lines.includes('  {field} language') && lines.includes('  {field} boolean | Expr') && lines.includes('  fast') && lines.includes('  {field} text'), `what each is, said in it:\n${lines.join('\n')}`);
      equal(lines.slice(lines.indexOf('class "Setting" as t6 {') + 1, lines.indexOf('class "Setting" as t6 {') + 5), ['  {field} @lang? : language', '  {field} @on? : Flag | int', '  {field} @any? : any', '}'], 'the attributes: the one of the top with its type, the union, and any other');
      equal(lines.filter((line) => /^t\d+ \S+ /.test(line)), ['t3 ..> t2 : union', 't6 --> t1 : @lang', 't6 --> t3 : @on'], 'the lines: to what a union written in place is one of, and to the attribute of the top');
    });
    await check('a schema that only takes in others says which', async () => {
      await type('<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">\n  <xs:include schemaLocation="types.xsd"/>\n</xs:schema>\n');
      equal(panel(), 'Nothing to draw: This XML Schema defines no type of its own: there is nothing in it to draw. This schema takes in 1 other schema, which is not read with it: types.xsd.', 'what is said of it');
    });
    await check('in a folder a schema with no title is called after its own file, and what it names in another file is found there', async () => {
      const top = diskFolder('schemas',
        diskFile('person.json', JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', properties: { name: { type: 'string' } } }, null, 2)),
        diskFile('order.schema.json', JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', properties: { buyer: { $ref: 'person.json' } } }, null, 2)));
      window.showDirectoryPicker = async () => top;
      key('o', { altKey: true, code: 'KeyO' });
      await folderRead();
      $('fold-inventory').click();
      await invRead();
      equal(invRows().map((row) => row.slice(0, 6)), [['order', 'type', '', '1', '1', '0'], ['person', 'type', '', '2', '0', '1']], 'the two schemas, the person in both files');
      $('inv-close').click();
      await until(() => !isOpen('modal-inventory'), 'the inventory to close');
      await command('Close the folder');
    });
  });

  test('Kubernetes: a manifest is drawn as what runs, what leads to it and what it reads', {}, async (check) => {
    await ready();
    const converted = async (what) => {
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), `the PlantUML of ${what}`);
      return source().split('\n');
    };
    await check('what runs: every document and every thing of a list, in its namespace', async () => {
      await type(MANIFEST);
      expectLive('the manifest');
      equal(chip(), 'Kubernetes', 'what the editor takes it for');
      equal($('st-engine').textContent.replace(/[\d.]+$/, ''), 'Kubernetes \u00b7 PlantUML ', 'what the status bar says drew it');
      equal(pageTabs(), ['Workloads', 'Access'], 'its pages');
      ok(drawn('\u00abnamespace\u00bb') && drawn('Ingress \u00b7 shop.example.com') && drawn('Service \u00b7 LoadBalancer') && drawn('Deployment \u00b7 \u00d7 3') && drawn('shop/web:2') && drawn('port 8080'), `the namespace, the way in and the workload: ${words()}`);
      ok(drawn('ConfigMap \u00b7 2 keys') && drawn('PersistentVolumeClaim \u00b7 5Gi') && drawn('keeps data \u00b7 20Gi'), `the two things of the list, and the volume that a StatefulSet asks for: ${words()}`);
      ok(drawn('Secret \u00b7 not in this file') && !drawn('runner') && !drawn('view'), `what the file speaks of and does not hold is drawn, and who may do what is not on this page: ${words()}`);
      const lines = await converted('what runs');
      ok(lines.includes('frame "shop" <<namespace>> as f1 {') && lines.includes('() "web\\n<size:11>Service \u00b7 LoadBalancer</size>" as k3') && lines.includes('file "tokens\\n<size:11>Secret \u00b7 not in this file</size>" as k11 #line.dashed'), `the boxes:\n${source()}`);
      equal(lines.filter((line) => /^k\d+ \S+ k\d+/.test(line)), ['k4 ..> k5 : env', 'k4 ..> k11 : env', 'k4 --> k6 : /data', 'k2 --> k3 : /', 'k2 ..> k12 : tls', 'k3 --> k4 : 80 \u2192 8080', 'k7 --> k8 : 5432', 'k4 ..> k7 : env DB_HOST'],
        'the lines: what a pod reads and mounts, where the Ingress leads, which pods a Service finds by their labels, and the Service that a variable names. MODE has the same value and is no address');
      equal(chip(), 'PlantUML', 'what the converted page is');
    });
    await check('who may do what: the account that a workload runs as, and the role it is bound to', async () => {
      await type(MANIFEST);
      await showPage('Access');
      expectLive('the page of access');
      ok(drawn('ServiceAccount') && drawn('ClusterRole \u00b7 not in this file') && drawn('runs as') && drawn('runner-reads') && !drawn('Ingress'), `the account, the role and the binding as the line between them: ${words()}`);
      const lines = await converted('access');
      equal(lines.filter((line) => /^k\d+ \S+ k\d+/.test(line)), ['k4 ..> k9 : runs as', 'k9 --> k13 : runner-reads'], 'the lines');
      // A role of the cluster is in no namespace: it stands before the frame.
      ok(lines.indexOf('card "view\\n<size:11>ClusterRole \u00b7 not in this file</size>" as k13 #line.dashed') < lines.indexOf('frame "shop" <<namespace>> as f1 {'), `the role of the cluster:\n${source()}`);
    });
    await check('a click finds a thing and a line in the text, and the caret leads to its page', async () => {
      await type(MANIFEST);
      await showPage('Workloads');
      clearToasts();   // a message about the conversion before may lie over the foot of the drawing
      // PlantUML names a thing in a frame by the frame and its own name.
      press(document.querySelector('#output [data-qualified-name="f1.k4"]'));
      equal(selected(), 'name: web', 'what a click on a workload selects');
      ok(source().slice(0, $('code').selectionStart).endsWith('kind: Deployment\nmetadata:\n  '), 'the name of the Service is selected, and not that of the Deployment');
      press(document.querySelector('#output [data-qualified-name="f1.k6"]'));
      equal(selected(), 'name: files', 'what a click on a thing of the list selects');
      press(lineSaying('env DB_HOST'));
      equal(selected(), 'name: DB_HOST', 'what a click on the line of a variable selects');
      press(lineSaying('80 \u2192 8080'));
      equal(selected(), 'selector:', 'what a click on the line of a Service selects');
      caretAt('  name: view');
      await until(() => shownTab() === 'Access' && isSettled(), 'the page of access, for the caret in a binding');
      press(lineSaying('runner-reads'));
      equal(selected(), 'kind: ServiceAccount', 'what a click on a binding selects: the one it names');
      // The workload is on both pages, as it runs as an account: the line that names the account is of the second.
      caretAt('claimName: files');
      await until(() => shownTab() === 'Workloads' && isSettled(), 'what runs, for the caret in a workload');
      caretAt('serviceAccountName: runner');
      await until(() => shownTab() === 'Access' && isSettled(), 'the page of access, for the caret where a workload names its account');
      caretAt('image: shop/web:2');
      await until(() => shownTab() === 'Workloads' && isSettled(), 'what runs, for the caret in the image of the workload');
    });
    await check('JSON, a Service that finds no pod, many things of one kind, and a namespace alone', async () => {
      await type(JSON.stringify({ apiVersion: 'v1', kind: 'List', items: [
        { apiVersion: 'v1', kind: 'Service', metadata: { name: 'web' }, spec: { selector: { app: 'web' }, ports: [{ port: 80 }] } },
        { apiVersion: 'v1', kind: 'Pod', metadata: { name: 'web-1', labels: { app: 'web' } }, spec: { containers: [{ name: 'c', image: 'nginx' }] } },
        { apiVersion: 'v1', kind: 'Service', metadata: { name: 'lost' }, spec: { selector: { app: 'ghost' } } }
      ] }, null, 2));
      expectLive('the manifest in JSON');
      equal([chip(), pageTabs()], ['Kubernetes', []], 'what it is and its pages');
      ok(drawn('Pod') && drawn('nginx') && drawn('selects app=ghost') && !drawn('namespace'), `a pod that a Service finds, and a Service that says what it looks for in vain: ${words()}`);
      // A document with no name and an empty one are left out, and a thing written twice is drawn once.
      await type(['apiVersion: v1', 'kind: ConfigMap', 'metadata:', '  labels: {a: b}', '---', '---', 'apiVersion: v1', 'kind: ConfigMap', 'metadata:', '  name: one', '---',
        ...[1, 2, 3, 4, 5, 6, 7].flatMap((n) => ['apiVersion: apiextensions.k8s.io/v1', 'kind: CustomResourceDefinition', 'metadata:', `  name: things${n}.example.com`, '---']),
        'apiVersion: v1', 'kind: ConfigMap', 'metadata:', '  name: one', ''].join('\n'));
      expectLive('the manifest of many definitions');
      ok(drawn('CustomResourceDefinition \u00d7 7') && drawn('things5.example.com') && drawn('and 2 more') && !drawn('things6.example.com'), `seven things of one kind that no line touches stand as one: ${words()}`);
      equal((squeeze(drawing().textContent).match(/ConfigMap/g) || []).length, 1, 'how often the thing that is written twice is drawn');
      await type('apiVersion: v1\nkind: Namespace\nmetadata:\n  name: empty\n');
      expectLive('the namespace alone');
      ok(drawn('\u00abnamespace\u00bb') && drawn('empty'), `a namespace with nothing in it: ${words()}`);
      // More than sixty things in several namespaces: a page for each, and one for what is in none.
      const many = ['east', 'west'].flatMap((space) => Array.from({ length: 31 }, (_, n) => ['apiVersion: v1', 'kind: ConfigMap', 'metadata:', `  name: cfg-${space}-${n + 1}`, `  namespace: ${space}`, '---']).flat());
      await type([...many, 'apiVersion: v1', 'kind: Pod', 'metadata:', '  name: reader', '  namespace: west', 'spec:', '  containers:', '    - name: c', '      image: busybox', '      envFrom:', '        - configMapRef:', '            name: cfg-west-1',
        '---', 'apiVersion: v1', 'kind: PersistentVolume', 'metadata:', '  name: disk', ''].join('\n'));
      expectLive('the manifest of two namespaces');
      equal(pageTabs(), ['east', 'west', 'No namespace'], 'the pages of a large manifest');
      ok(drawn('cfg-east-31') && !drawn('cfg-west-1') && !drawn('disk'), `the first page holds its own namespace: ${words().slice(0, 200)}`);
      caretAt('  name: reader');
      await until(() => shownTab() === 'west' && isSettled(), 'the page of the namespace that the caret is in');
      ok(drawn('reader') && drawn('busybox') && drawn('cfg-west-1'), `the pod and what it reads: ${words().slice(0, 200)}`);
    });
    await check('what is no manifest yet says so, and other YAML is not taken for one', async () => {
      await type('apiVersion: v1\nkind: Service\nmetadata:\n  name: {{ include "x.name" . }}\n  labels:\n    {{- include "x.labels" . | nindent 4 }}\n');
      ok(chip() === 'Kubernetes' && /^A Helm template: This is a template of Helm\u2019s: /.test(panel()), `a template of Helm\u2019s says ${panel()}`);
      await type('{{- if .Values.enabled }}\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{ .Release.Name }}\n{{- end }}\n');
      ok(chip() === 'Kubernetes' && /^A Helm template: /.test(panel()), `one that starts with two braces says ${panel()}`);
      await type('apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nresources:\n  - deployment.yaml\n');
      ok(/^A Kustomization: A Kustomization says which files Kustomize puts together/.test(panel()), `a Kustomization says ${panel()}`);
      await type('apiVersion: v1\nkind: ConfigMap\nmetadata:\n  labels: {a: b}\n');
      equal(panel(), 'Nothing to draw: What this file holds has no name under \u201cmetadata\u201d: ConfigMap. A thing that a cluster holds has one. The settings of a program have a kind too and no name, and are not drawn.', 'what is said of a thing with no name');
      await type('apiVersion: v1\nkind: List\nitems: []\n');
      equal(panel(), 'Nothing to draw: This file names no thing of Kubernetes: each has a kind and, under \u201cmetadata\u201d, a name.', 'what is said of a list with nothing in it');
      await type('apiVersion: v1\nkind: Service\nmetadata:\n  name: web\nspec:\n  ports: [\n');
      ok(/^YAML error: /.test(panel()) && /\(line \d+, column \d+\)$/.test(panel()), `YAML that does not read says ${panel()}`);
      // The file that describes a chart of Helm's has a version of an API and no kind.
      await type('apiVersion: v2\nname: chart\nversion: 1.0.0\n');
      ok(chip() !== 'Kubernetes', 'the description of a chart is taken for a manifest');
      await type('---\ntitle: The manifest\n---\nyaml\napiVersion: v1\nkind: Service\nmetadata:\n  name: web\n');
      equal(chip(), 'YAML', 'a Mermaid diagram of the YAML of a manifest');
      expectLive('the Mermaid diagram of a manifest');
    });
    await check('a file of it opens as what it is, and is read for what it holds', async () => {
      giveFile('shop.yaml', MANIFEST);
      await until(() => docName() === 'shop.yaml' && isSettled() && chip() === 'Kubernetes', 'the file to open');
      expectLive('the file');
      ok(!isEdited(), 'the file counts as edited as soon as it is opened');
      await openImpact();
      // Things of one name are one component, and as occurrences each says what it is.
      equal($('imp-lead').textContent, 'shop.yaml \u00b7 Kubernetes manifest \u00b7 9 components \u00b7 8 dependencies', 'what Impact says of it, by instances');
      [...document.querySelectorAll('#modal-impact button')].find((button) => button.textContent.trim() === 'Occurrences').click();
      await until(() => /11 components/.test($('imp-lead').textContent), 'the occurrences');
      const names = [...document.querySelectorAll('#modal-impact button')].map((el) => el.textContent.trim());
      ok(names.some((name) => name.startsWith('web (Deployment)')) && names.some((name) => name.startsWith('web (Service)')) && names.some((name) => name.startsWith('db (StatefulSet)')), `each thing of one name is told by its kind: ${show(names.filter((name) => /\(/.test(name)))}`);
      equal($('imp-lead').textContent, 'shop.yaml \u00b7 Kubernetes manifest \u00b7 11 components \u00b7 10 dependencies', 'what Impact says of it, by occurrences');
      [...document.querySelectorAll('#modal-impact button')].find((button) => button.textContent.trim() === 'Instances').click();
      await until(() => /9 components/.test($('imp-lead').textContent), 'the instances again');
      await closeImpact();
    });
  });

  // As real manifests have it: no namespace anywhere, addresses of Services that are in other
  // files, the Secret that a volume is opened with, a name that is generated, a policy, and
  // the two of Istio's kinds that say where calls go.
  const MANIFEST_REAL = [
    'apiVersion: v1', 'kind: Service', 'metadata:', '  name: web', 'spec:', '  selector:', '    app: web', '  ports:', '    - port: 80', '---',
    'apiVersion: apps/v1', 'kind: Deployment', 'metadata:', '  name: web', 'spec:', '  template:', '    metadata:', '      labels:', '        app: web', '    spec:', '      containers:', '        - name: web', '          image: shop/web:2', '          env:',
    '            - name: CATALOG_ADDR', '              value: "catalog:3550"', '            - name: DB_HOST', '              value: db', '            - name: MODE', '              value: fast', '            - name: SIDECAR_IMAGE', '              value: "redis:70"',
    '            - name: DOCS_URL', '              value: https://example.com/docs', '            - name: ZIPKIN', '              value: zipkin.tracing.svc.cluster.local',
    '      volumes:', '        - name: files', '          cephfs:', '            monitors: ["mon:6789"]', '            secretRef:', '              name: ceph-secret', '---',
    'apiVersion: batch/v1', 'kind: Job', 'metadata:', '  generateName: migrate-', 'spec:', '  template:', '    spec:', '      containers:', '        - name: migrate', '          image: shop/migrate:2', '---',
    'apiVersion: networking.k8s.io/v1', 'kind: NetworkPolicy', 'metadata:', '  name: web-only', 'spec:', '  podSelector:', '    matchLabels:', '      app: web', '---',
    'apiVersion: networking.istio.io/v1', 'kind: VirtualService', 'metadata:', '  name: web', 'spec:', '  hosts: [shop.example.com]', '  gateways: [edge]', '  http:', '    - route:', '        - destination:', '            host: web', '        - destination:', '            host: web.shop.svc.cluster.local', '      mirror:', '        host: audit.example.com', '---',
    'apiVersion: networking.istio.io/v1', 'kind: DestinationRule', 'metadata:', '  name: web', 'spec:', '  host: web', ''
  ].join('\n');

  test('Kubernetes: a page that is chosen on the canvas stays while the caret rests', {}, async (check) => {
    await ready();
    await check('a caret that has not moved does not take the canvas back to its page, where the browser says that the selection changed', async () => {
      $('code').focus();
      await type(MANIFEST);
      equal([pageTabs(), shownTab(), document.activeElement === $('code'), $('code').selectionStart], [['Workloads', 'Access'], 'Workloads', true, 0], 'the pages, the page shown, and where the caret is');
      // What a browser says when the editor takes the focus back, or late on a busy machine: the selection changed, and the caret did not move.
      document.dispatchEvent(new Event('selectionchange'));
      await showPage('Access');
      await wait(300);
      await until(isSettled, 'the drawing');
      equal(shownTab(), 'Access', 'the page shown once the canvas has had the time to follow the caret');
    });
  });

  test('Kubernetes: what real manifests showed', {}, async (check) => {
    await ready();
    await check('a Service is a circle where the file names no namespace, and no class of a class diagram', async () => {
      await type(MANIFEST_REAL);
      expectLive('the manifest');
      equal([chip(), pageTabs()], ['Kubernetes', []], 'what it is and its pages');
      // PlantUML takes the word "interface" for a class where no frame says otherwise: a box with a letter in a circle, and two rules.
      const service = document.querySelector('#output [data-qualified-name="k1"]');
      ok(service && service.querySelector('circle') && !service.querySelector('rect') && !service.querySelector('line'), `the Service is drawn as ${service ? [...service.children].map((el) => el.localName).join(', ') : 'nothing'}`);
    });
    await check('an address names a Service that the file does not hold, and what is no address names none', async () => {
      ok(drawn('env CATALOG_ADDR') && drawn('env DB_HOST') && drawn('env ZIPKIN'), `a host with its port, a name under a variable that ends as HOST does, and a whole name of a Service: ${words()}`);
      ok(!drawn('MODE') && !drawn('SIDECAR_IMAGE') && !drawn('DOCS_URL') && !drawn('audit'), `a word, an image with its version and a host elsewhere are no Service: ${words()}`);
      ok(drawn('tracing') && drawn('zipkin') && drawn('opens the volume') && drawn('ceph-secret'), `the Service of another namespace in its frame, and the Secret that a volume is opened with: ${words()}`);
      clearToasts();
      press(document.querySelector('#output [data-qualified-name="k3"]'));
      equal(selected(), 'generateName: migrate-', 'what a click on a thing with a generated name selects');
      await command('Convert the diagram to PlantUML');
      await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the manifest');
      const lines = source().split('\n');
      ok(lines.includes('() "web\\n<size:11>Service</size>" as k1') && lines.includes('() "catalog\\n<size:11>Service \u00b7 not in this file</size>" as k10 #line.dashed') && lines.includes('frame "tracing" <<namespace>> as f2 {'), `the Services:\n${source()}`);
      equal(lines.filter((line) => /^k\d+ \S+ k\d+/.test(line)), ['k2 ..> k7 : opens the volume', 'k1 --> k2 : 80', 'k4 ..> k2 : applies to', 'k8 --> k5', 'k5 --> k1', 'k5 --> k9', 'k6 ..> k1 : applies to', 'k2 ..> k10 : env CATALOG_ADDR', 'k2 ..> k11 : env DB_HOST', 'k2 ..> k12 : env ZIPKIN'],
        'the lines: the policy and the rule to what they are for, the gateway to the VirtualService and that to its two Services, one of them in another namespace, and none to a host elsewhere');
    });
    await check('the settings of a program, and what is written like a manifest and is none', async () => {
      await type('kind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n  - role: control-plane\n');
      equal(panel(), 'Nothing to draw: What this file holds has no name under \u201cmetadata\u201d: Cluster. A thing that a cluster holds has one. The settings of a program have a kind too and no name, and are not drawn.', 'what is said of settings');
      // A catalog of Backstage has the two keys of a manifest, and users of one name in two namespaces.
      await type('apiVersion: backstage.io/v1alpha1\nkind: User\nmetadata:\n  name: ada\n  namespace: team-a\n---\napiVersion: backstage.io/v1alpha1\nkind: User\nmetadata:\n  name: ada\n  namespace: team-b\n');
      expectLive('the two users');
      ok(drawn('team-a') && drawn('team-b') && (squeeze(drawing().textContent).match(/User/g) || []).length === 2, `two users of one name in two namespaces are two: ${words()}`);
    });
    await check('a manifest whose kind stands far down is known where a file is told by its start', async () => {
      // As a tool writes a ConfigMap of a dashboard: the keys in the order of the alphabet, so "kind" after the data.
      const big = `apiVersion: v1\ndata:\n  dashboard.json: |-\n${Array.from({ length: 900 }, (_, n) => `    "panel ${n}": "a line of a dashboard, which is long enough"`).join('\n')}\nkind: ConfigMap\nmetadata:\n  name: dashboards\n`;
      ok(big.indexOf('\nkind:') > 20000, 'the kind stands within what is looked at first');
      await openCompare();
      await compareFiles(['dashboards.yaml', big], ['dashboards.yaml', big]);
      equal(cmpHolds('after'), 'Kubernetes manifest \u00b7 1 component \u00b7 0 dependencies', 'what the comparison takes it for');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
    });
    await check('a file of Kustomize says what it is, by its kind and by its name', async () => {
      await type('apiVersion: kustomize.config.k8s.io/v1alpha1\nkind: Component\nresources:\n  - cache.yaml\n');
      ok(/^A Kustomization: A Kustomization says which files Kustomize puts together/.test(panel()), `a component of Kustomize says ${panel()}`);
      // One that does not say what it is, as Kustomize allows: it is known by its name.
      giveFile('kustomization.yaml', 'resources:\n  - web.yaml\nnamePrefix: shop-\n');
      await until(() => docName() === 'kustomization.yaml' && isSettled(), 'the file of Kustomize to open');
      ok(chip() === 'Kubernetes' && /^A Kustomization: /.test(panel()), `a file that is one by its name is ${chip()} and says ${panel()}`);
    });
  });

  // An element as Excalidraw wrote one for years: its type first, and its id after its version.
  const sketched = (type, id, x, y, width, height, more) => ({
    type, version: 12, versionNonce: 1, isDeleted: false, id, fillStyle: 'hachure', strokeWidth: 1, strokeStyle: 'solid', roughness: 1, opacity: 100, angle: 0, x, y,
    strokeColor: '#000000', backgroundColor: 'transparent', width, height, seed: 1, groupIds: [], boundElements: null, ...more
  });
  function sketchFile() {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [8, 6];
    canvas.getContext('2d').fillRect(0, 0, 8, 6);
    return JSON.stringify({ type: 'excalidraw', version: 2, source: 'https://excalidraw.com', elements: [
      sketched('frame', 'fr', 0, 0, 620, 300, { name: 'Checkout' }),
      sketched('rectangle', 'cart', 40, 60, 160, 70, { backgroundColor: '#ffd8a8', fillStyle: 'zigzag', roughness: 2, boundElements: [{ type: 'text', id: 'cart-t' }] }),
      sketched('text', 'cart-t', 80, 80, 80, 25, { text: 'Cart', fontSize: 20, fontFamily: 1, textAlign: 'center', verticalAlign: 'middle', containerId: 'cart' }),
      sketched('ellipse', 'pay', 380, 60, 160, 70, { backgroundColor: '#d0bfff', fillStyle: 'solid', roughness: 0 }),
      sketched('text', 'free', 420, 82, 100, 25, { text: 'Pay & go', fontSize: 20, fontFamily: 3, containerId: null }),
      sketched('arrow', 'loose', 205, 95, 170, 0, { points: [[0, 0], [170, 0]], startBinding: null, endBinding: null, startArrowhead: 'dot', endArrowhead: 'triangle' }),
      sketched('arrow', 'elbow', 120, 135, 340, 110, { points: [[0, 0], [0, 110], [340, 110], [340, 0]], startBinding: { elementId: 'cart', focus: 0, gap: 5 }, endBinding: { elementId: 'pay', focus: 0, gap: 5 }, startArrowhead: null, endArrowhead: 'arrow', strokeStyle: 'dotted' }),
      sketched('text', 'elbow-t', 270, 235, 40, 20, { text: 'then', fontSize: 16, fontFamily: 1, containerId: 'elbow' }),
      // As Excalidraw said for years that a line is rounded.
      sketched('line', 'old', 40, 250, 200, 30, { points: [[0, 0], [100, 30], [200, 0]], strokeSharpness: 'round' }),
      sketched('freedraw', 'scribble', 230, 160, 120, 40, { points: Array.from({ length: 200 }, (_, i) => [i * 0.6, Math.sin(i / 8) * 20]) }),
      sketched('image', 'pic', 500, 180, 80, 60, { fileId: 'f1', status: 'saved' }),
      sketched('image', 'gone', 20, 180, 60, 60, { fileId: 'nowhere', status: 'pending' }),
      sketched('rectangle', 'deleted', 0, 0, 900, 900, { isDeleted: true }),
      sketched('diamond', 'choice', 250, 30, 90, 60, { opacity: 50 })
    ], appState: { viewBackgroundColor: '#fdf8f6' }, files: { f1: { mimeType: 'image/png', id: 'f1', dataURL: canvas.toDataURL('image/png') } } }, null, 1);
  }

  test('Excalidraw: a sketch is drawn as it stands', {}, async (check) => {
    await ready();
    await check('every element where it is, and words as the label of what they are bound to', async () => {
      await type(sketchFile());
      expectLive('the sketch');
      equal(chip(), 'Excalidraw', 'what the editor takes it for');
      equal($('st-engine').textContent.replace(/[\d.]+$/, ''), 'Excalidraw \u00b7 draw.io ', 'what the status bar says drew it');
      equal(cells(), ['fr', 'cart', 'pay', 'free', 'loose', 'elbow', 'old', 'scribble', 'pic', 'gone', 'choice'], 'what is drawn: no deleted element, and no bound words on their own');
      ok(drawn('Checkout') && drawn('Cart') && drawn('Pay & go') && drawn('then'), `the words are ${words()}`);
      // The outline of a shape: the group of its cell is as wide as the drawing, for its label.
      const box = (id) => document.querySelector(`#output g[data-cell-id="${id}"] :is(path, rect, ellipse)`).getBoundingClientRect();
      const [cart, pay, frame] = [box('cart'), box('pay'), box('fr')];
      // The cart is 160 wide and the payment starts 340 to its right: a rough outline strays a little.
      ok(Math.abs((pay.left - cart.left) / cart.width - 340 / 160) < 0.12, `the payment stands ${(pay.left - cart.left) / cart.width} widths of the cart from it`);
      ok(frame.left < cart.left && frame.right > pay.right && frame.top < cart.top, 'the frame is not around what is in it');
    });
    await check('a rough hand where the sketch has one, and a clean outline where it has none', async () => {
      const paths = (id) => [...document.querySelectorAll(`#output g[data-cell-id="${id}"] path`)].reduce((n, path) => n + (path.getAttribute('d') || '').length, 0);
      ok(paths('cart') > 800, `the zigzag fill and rough outline of the cart are ${paths('cart')} characters of path`);
      ok(document.querySelector('#output g[data-cell-id="pay"] ellipse') && paths('pay') === 0, 'the ellipse with no roughness is not a plain ellipse');
      ok(document.querySelector('#output g[data-cell-id="pic"] image'), 'the picture is not in the drawing');
    });
    await check('a click finds the element in the text, and the caret marks what its text draws', async () => {
      press(document.querySelector('#output g[data-cell-id="cart"] path'));
      equal(selected(), '"cart"', 'what a click on the cart selects');
      ok(!$('pick').hidden, 'the cart that was clicked is not marked');
      caretAt('"type": "excalidraw"');
      await until(() => $('pick').hidden, 'the mark to go, with the caret in no element');
      caretAt('"cart-t"', 3);
      await until(() => !$('pick').hidden, 'the mark on the shape that the bound words belong to');
    });
    await check('it opens as a draw.io page, with its lines glued where they were', async () => {
      await command('Convert the sketch to draw.io');
      await until(() => docName() === 'diagram.drawio' && isSettled(), 'the draw.io file');
      await said(/^Converted 1 sketch to draw\.io$/);
      equal(chip(), 'draw.io', 'what the converted sketch is');
      expectLive('the draw.io page');
      const elbow = cellOf('elbow');
      equal([elbow.source, elbow.target, elbow.value], ['cart', 'pay', 'then'], 'the ends and the words of the glued arrow');
      equal([elbow.style.get('exitX'), elbow.style.get('exitY'), elbow.style.get('entryX'), elbow.style.get('entryY')], ['0.5', '1', '0.5', '1'], 'where it leaves the cart and reaches the payment');
      equal(elbow.points, [['by', 120, 245], ['by', 460, 245]], 'the corners of its route');
      equal(cellOf('loose').points, [['sourcePoint', 205, 95], ['targetPoint', 375, 95]], 'the ends of the arrow that is glued to nothing');
      equal([cellOf('loose').style.get('startArrow'), cellOf('loose').style.get('endArrow')], ['oval', 'block'], 'what its ends are drawn with');
      equal([cellOf('loose').style.get('startSize'), cellOf('loose').style.get('endSize'), elbow.style.get('endSize')], ['11', '13', '22'], 'how large its ends are, and the arrowhead of the other: as Excalidraw draws them');
      ok(cellOf('old').style.has('curved') && !elbow.style.has('curved'), 'a line that says it is rounded in the old way is not curved, or one that does not say so is');
      equal(cellOf('cart').box, [40, 60, 160, 70], 'where the cart stands');
      ok(cellOf('cart').style.get('sketch') === '1' && cellOf('cart').style.get('fillStyle') === 'zigzag' && !cellOf('pay').style.has('sketch'), 'which shapes are in a rough hand');
      ok(/background="#fdf8f6"/.test(source()), 'the colour of the canvas');
    });
    await check('a library is a page for each of its items', async () => {
      await type(JSON.stringify({ type: 'excalidrawlib', version: 2, libraryItems: [
        { id: 'a', status: 'published', name: 'Server', elements: [sketched('rectangle', 's1', 0, 0, 60, 90, {}), sketched('ellipse', 's2', 40, 70, 10, 10, {})] },
        { id: 'b', status: 'published', name: 'Queue', elements: [sketched('rectangle', 'q1', 0, 0, 120, 40, {}), sketched('line', 'q2', 40, 0, 0, 40, { points: [[0, 0], [0, 40]] })] }] }));
      expectLive('the library');
      equal([chip(), pageTabs()], ['Excalidraw', ['Server', 'Queue']], 'what it is and its pages');
      await showPage('Queue');
      equal(cells(), ['q1', 'q2'], 'what the second item draws');
    });
    await check('what is wrong with the file is said, with its line where it has one', async () => {
      await type('{\n  "type": "excalidraw",\n  "elements": [\n    { "id": "a", ]\n}\n');
      ok(/^JSON error: /.test(panel()), `a fault in the JSON is said as ${show(panel())}`);
      equal(chip(), 'JSON', 'what the chip says of it');
      await type('{ "type": "excalidraw", "version": 2 }');
      equal(panel(), 'Not an Excalidraw file: An Excalidraw file has a list of elements. This file has none.', 'a file with no elements');
    });
  });

  // A Visio drawing as Visio writes one: styles, masters with outlines of their own, and on its
  // first page shapes of them at other sizes, turned, in a group, with connectors and pictures.
  // A shape says itself every measure that differs from its master's, marked as inherited, and
  // leaves out those that are the same: so a master's value is taken as it stands.
  // `layered`: the second page has two layers, one of them hidden, with a shape on each.
  function visioFile(layered = false) {
    const NS = "xmlns='http://schemas.microsoft.com/office/visio/2012/main' xmlns:r='http://schemas.openxmlformats.org/officeDocument/2006/relationships'";
    const LINKS = "xmlns='http://schemas.openxmlformats.org/package/2006/relationships'";
    const cell = (n, v, f) => `<Cell N='${n}' V='${v}'${f ? ` F='${f}'` : ''}/>`;
    const outline = (ix, rows, flags = '') => `<Section N='Geometry' IX='${ix}'>${flags}${rows.map(([t, cells], i) => `<Row T='${t}' IX='${i + 1}'>${Object.entries(cells).map(([n, v]) => cell(n, v)).join('')}</Row>`).join('')}</Section>`;
    const box = (w, h) => outline(0, [['MoveTo', { X: 0, Y: 0 }], ['LineTo', { X: w, Y: 0 }], ['LineTo', { X: w, Y: h }], ['LineTo', { X: 0, Y: h }], ['LineTo', { X: 0, Y: 0 }]]);
    const lettered = (size, colour, style = 0) => `<Section N='Character'><Row IX='0'>${cell('Color', colour)}${cell('Style', style)}${cell('Size', size)}</Row></Section>`;
    const sized = (w, h) => cell('Width', w) + cell('Height', h) + cell('LocPinX', w / 2, 'Width*0.5') + cell('LocPinY', h / 2, 'Height*0.5');
    const at = (x, y) => cell('PinX', x) + cell('PinY', y);
    const master = (shapes) => `<MasterContents ${NS}><Shapes>${shapes}</Shapes></MasterContents>`;
    // What Visio writes of a box of a master at another size: where its pin is in it, and the corners that moved.
    const resized = (w, h) => cell('Width', w) + cell('Height', h) + cell('LocPinX', w / 2, 'Inh') + cell('LocPinY', h / 2, 'Inh')
      + `<Section N='Geometry' IX='0'><Row T='LineTo' IX='2'>${cell('X', w, 'Inh')}</Row><Row T='LineTo' IX='3'>${cell('X', w, 'Inh')}${cell('Y', h, 'Inh')}</Row><Row T='LineTo' IX='4'>${cell('Y', h, 'Inh')}</Row></Section>`;
    const styles = `<VisioDocument ${NS}><StyleSheets>`
      + `<StyleSheet ID='0' NameU='No Style'>${cell('LineWeight', 0.0104)}${cell('LineColor', 0)}${cell('LinePattern', 1)}${cell('FillForegnd', 1)}${cell('FillPattern', 1)}${cell('VerticalAlign', 1)}${lettered(0.1667, 0)}<Section N='Paragraph'><Row IX='0'>${cell('HorzAlign', 1)}</Row></Section></StyleSheet>`
      + `<StyleSheet ID='1' NameU='Text Only' LineStyle='3' FillStyle='3' TextStyle='0'>${cell('VerticalAlign', 0)}<Section N='Paragraph'><Row IX='0'>${cell('HorzAlign', 0)}</Row></Section></StyleSheet>`
      + `<StyleSheet ID='3' NameU='None' LineStyle='0' FillStyle='0' TextStyle='0'>${cell('LinePattern', 0)}${cell('FillPattern', 0)}</StyleSheet>`
      + `<StyleSheet ID='6' NameU='Connector' LineStyle='0' FillStyle='0' TextStyle='0'>${lettered(0.1111, 0)}</StyleSheet></StyleSheets></VisioDocument>`;
    const masters = {
      1: ['Process', master(`<Shape ID='5' Type='Shape' LineStyle='0' FillStyle='0' TextStyle='0'>${sized(1, 0.75)}${cell('FillForegnd', '#5b9bd5', 'THEMEVAL()')}${cell('LineColor', '#41719c')}${cell('LineWeight', 0.0139)}${lettered(0.1389, '#ffffff')}${box(1, 0.75)}</Shape>`)],
      2: ['Decision', master(`<Shape ID='5' Type='Shape' LineStyle='0' FillStyle='0' TextStyle='0'>${sized(1, 1)}${cell('FillForegnd', '#ed7d31')}${outline(0, [['RelMoveTo', { X: 0, Y: 0.5 }], ['RelLineTo', { X: 0.5, Y: 0 }], ['RelLineTo', { X: 1, Y: 0.5 }], ['RelLineTo', { X: 0.5, Y: 1 }], ['RelLineTo', { X: 0, Y: 0.5 }]])}</Shape>`)],
      3: ['Database', master(`<Shape ID='5' Type='Shape' LineStyle='0' FillStyle='0' TextStyle='0'>${sized(1, 1.2)}${cell('FillForegnd', '#70ad47')}`
        + outline(0, [['MoveTo', { X: 0, Y: 1 }], ['LineTo', { X: 0, Y: 0.2 }], ['EllipticalArcTo', { X: 1, Y: 0.2, A: 0.5, B: 0, C: 0, D: 2.5 }], ['LineTo', { X: 1, Y: 1 }], ['EllipticalArcTo', { X: 0, Y: 1, A: 0.5, B: 1.2, C: 0, D: 2.5 }]])
        + outline(1, [['MoveTo', { X: 0, Y: 1 }], ['EllipticalArcTo', { X: 1, Y: 1, A: 0.5, B: 0.8, C: 0, D: 2.5 }]], cell('NoFill', 1)) + '</Shape>')],
      4: ['Dynamic connector', master(`<Shape ID='5' Type='Shape' LineStyle='6' FillStyle='6' TextStyle='6'>${cell('BeginX', 0)}${cell('BeginY', 0)}${cell('EndX', 1)}${cell('EndY', 1)}${cell('BeginArrow', 0)}${cell('EndArrow', 4)}${outline(0, [['MoveTo', { X: 0, Y: 0 }], ['LineTo', { X: 1, Y: 1 }]], cell('NoFill', 1))}</Shape>`)],
      5: ['Circle', master(`<Shape ID='5' Type='Shape' LineStyle='0' FillStyle='0' TextStyle='0'>${sized(1, 1)}${cell('FillForegnd', '#ffc000')}${outline(0, [['Ellipse', { X: 0.5, Y: 0.5, A: 1, B: 0.5, C: 0.5, D: 1 }]])}</Shape>`)],
      6: ['Server', master(`<Shape ID='5' Type='Group' LineStyle='0' FillStyle='0' TextStyle='0'>${sized(1, 1.5)}${cell('TxtPinX', 0.5)}${cell('TxtPinY', -0.2)}${cell('TxtWidth', 1.6)}${cell('TxtHeight', 0.3)}${cell('TxtLocPinX', 0.8)}${cell('TxtLocPinY', 0.15)}<Shapes>`
        + `<Shape ID='6' Type='Shape' LineStyle='0' FillStyle='0'>${cell('PinX', 0.5, 'Sheet.5!Width*0.5')}${cell('PinY', 0.75, 'Sheet.5!Height*0.5')}${sized(1, 1.5)}${cell('FillForegnd', '#a5a5a5')}${box(1, 1.5)}</Shape>`
        + `<Shape ID='7' Type='Shape' LineStyle='0' FillStyle='0'>${cell('PinX', 0.5)}${cell('PinY', 1.2)}${sized(0.7, 0.12)}${cell('FillForegnd', '#262626')}${box(0.7, 0.12)}</Shape></Shapes></Shape>`)]
    };
    const wire = (id, [bx, by], [ex, ey], route, words, more = '') => `<Shape ID='${id}' Type='Shape' Master='4'>${at((bx + ex) / 2, (by + ey) / 2)}${cell('Width', ex - bx)}${cell('Height', ey - by)}${cell('LocPinX', (ex - bx) / 2)}${cell('LocPinY', (ey - by) / 2)}`
      + `${cell('BeginX', bx)}${cell('BeginY', by)}${cell('EndX', ex)}${cell('EndY', ey)}${more}${outline(0, route.map(([x, y], i) => [i ? 'LineTo' : 'MoveTo', { X: x - bx, Y: y - by }]), cell('NoFill', 1))}${words ? `<Text>${words}</Text>` : ''}</Shape>`;
    const glue = (id, from, to) => `<Connect FromSheet='${id}' FromCell='BeginX' ToSheet='${from}'/><Connect FromSheet='${id}' FromCell='EndX' ToSheet='${to}'/>`;
    const page = `<PageContents ${NS}><Shapes>`
      + `<Shape ID='7' Type='Shape' LineStyle='3' FillStyle='3' TextStyle='1'>${at(5, 10.3)}${sized(4, 0.4)}<Section N='Character'><Row IX='0'>${cell('Size', 0.25)}${cell('Style', 1)}</Row></Section>${box(4, 0.4)}<Text>Order handling</Text></Shape>`
      + `<Shape ID='1' Type='Shape' Master='1'>${at(2, 9)}${resized(2, 1)}<Text><cp IX='0'/>Order service</Text></Shape>`
      + `<Shape ID='2' Type='Shape' Master='2'>${at(5, 9)}${cell('Width', 1.5)}${cell('Height', 1.5)}${cell('LocPinX', 0.75, 'Inh')}${cell('LocPinY', 0.75, 'Inh')}<Text>In stock?</Text></Shape>`
      + `<Shape ID='3' Type='Shape' Master='3'>${at(8, 9)}<Text>Orders</Text></Shape>`
      + `<Shape ID='4' Type='Shape' Master='5'>${at(2, 6.5)}<Text>Start</Text></Shape>`
      + `<Shape ID='5' Type='Shape' Master='1'>${at(5, 6.3)}${cell('Angle', 0.5236)}<Text>Turned</Text></Shape>`
      + `<Shape ID='6' Type='Shape' LineStyle='0' FillStyle='0' TextStyle='0'>${at(8, 6.5)}${sized(1.6, 0.8)}${cell('Rounding', 0.1)}${cell('FillForegnd', '#ffe699')}${cell('FillBkgnd', '#8aaaff')}${cell('FillPattern', 28)}${box(1.6, 0.8)}<Text>Note</Text></Shape>`
      // The group is a fifth larger than its master. Its body follows it, and says so; the part on it keeps its size, and says nothing.
      + `<Shape ID='8' Type='Group' Master='6'>${at(2, 3.5)}${cell('Width', 1.2)}${cell('Height', 1.8)}${cell('LocPinX', 0.6, 'Inh')}${cell('LocPinY', 0.9, 'Inh')}${cell('TxtPinX', 0.6, 'Inh')}<Shapes>`
      + `<Shape ID='9' Type='Shape' MasterShape='6'>${cell('PinX', 0.6, 'Inh')}${cell('PinY', 0.9, 'Inh')}${resized(1.2, 1.8)}</Shape><Shape ID='10' Type='Shape' MasterShape='7'/></Shapes><Text>Mail server</Text></Shape>`
      + `<Shape ID='30' Type='Foreign'>${at(5, 3.5)}${sized(1, 1)}<ForeignData ForeignType='Bitmap' CompressionType='PNG'><Rel r:id='rId1'/></ForeignData></Shape>`
      + `<Shape ID='31' Type='Foreign'>${at(8, 2.9)}${sized(1, 1)}${box(1, 1)}<ForeignData ForeignType='EnhMetaFile'><Rel r:id='rId2'/></ForeignData></Shape>`
      + `<Shape ID='12' Type='Shape' LineStyle='0' FillStyle='0' TextStyle='0'>${at(8, 4.8)}${sized(2, 1)}${cell('TxtPinX', 1.5)}${cell('TxtPinY', 0.5)}${cell('TxtWidth', 1)}${cell('TxtHeight', 1)}${cell('TxtLocPinX', 0.5)}${cell('TxtLocPinY', 0.5)}${box(2, 1)}<Text>On the right</Text></Shape>`
      + wire(20, [3, 9], [4.25, 9], [[3, 9], [4.25, 9]], 'checks')
      + wire(22, [5, 8.25], [8, 6.9], [[5, 8.25], [5, 7.6], [8, 7.6], [8, 6.9]], 'no', cell('LinePattern', 2))
      + wire(23, [2.5, 6.5], [4.2, 6.5], [[2.5, 6.5], [4.2, 6.5]], '', cell('EndArrow', 0))
      + wire(24, [8, 8.4], [2.6, 3.9], [[8, 8.4], [8, 7.9], [9.3, 7.9], [9.3, 3.9], [2.6, 3.9]], 'mails', cell('BeginArrow', 10))
      + `</Shapes><Connects>${glue(20, 1, 2)}${glue(22, 2, 6)}${glue(24, 3, 8)}</Connects></PageContents>`;
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [8, 8];
    canvas.getContext('2d').fillRect(0, 0, 8, 8);
    return zip([
      ['[Content_Types].xml', '<Types/>'],
      ['visio/document.xml', styles],
      ['visio/pages/pages.xml', `<Pages ${NS}><Page ID='0' NameU='Page-1' Name='Orders'><PageSheet>${cell('PageWidth', 11)}${cell('PageHeight', 11)}${cell('PageScale', 1)}${cell('DrawingScale', 1)}</PageSheet><Rel r:id='rId1'/></Page>`
        + `<Page ID='1' NameU='Page-2' Name='Second page'><PageSheet>${cell('PageWidth', 8)}${cell('PageHeight', 6)}${layered ? `<Section N='Layer'><Row IX='0'>${cell('Name', 'Current')}${cell('Visible', 1)}</Row><Row IX='1'>${cell('Name', 'Retired')}${cell('Visible', 0)}</Row><Row IX='2'>${cell('Name', 'Unused')}${cell('Visible', 0)}</Row></Section>` : ''}</PageSheet><Rel r:id='rId2'/></Page>`
        + `<Page ID='2' NameU='Background-1' Name='Background' Background='1'><PageSheet>${cell('PageWidth', 11)}${cell('PageHeight', 11)}</PageSheet><Rel r:id='rId3'/></Page></Pages>`],
      ['visio/pages/_rels/pages.xml.rels', `<Relationships ${LINKS}><Relationship Id='rId1' Type='x' Target='page1.xml'/><Relationship Id='rId2' Type='x' Target='page2.xml'/><Relationship Id='rId3' Type='x' Target='page3.xml'/></Relationships>`],
      ['visio/pages/_rels/page1.xml.rels', `<Relationships ${LINKS}><Relationship Id='rId1' Type='x' Target='../media/image1.png'/><Relationship Id='rId2' Type='x' Target='../media/image2.emf'/></Relationships>`],
      ['visio/masters/masters.xml', `<Masters ${NS}>${Object.entries(masters).map(([id, [name]]) => `<Master ID='${id}' NameU='${name}'><Rel r:id='rId${id}'/></Master>`).join('')}</Masters>`],
      ['visio/masters/_rels/masters.xml.rels', `<Relationships ${LINKS}>${Object.keys(masters).map((id) => `<Relationship Id='rId${id}' Type='x' Target='master${id}.xml'/>`).join('')}</Relationships>`],
      ...Object.entries(masters).map(([id, [, xml]]) => [`visio/masters/master${id}.xml`, xml]),
      ['visio/pages/page1.xml', page],
      ['visio/pages/page2.xml', `<PageContents ${NS}><Shapes><Shape ID='1' Type='Shape' Master='1'>${at(2, 4)}${layered ? cell('LayerMember', '0') : ''}<Text>On page two</Text></Shape>`
        + `${layered ? `<Shape ID='2' Type='Shape' Master='1'>${at(5, 4)}${cell('LayerMember', '1')}<Text>Old gateway</Text></Shape><Shape ID='3' Type='Shape' Master='1'>${at(5, 2)}${cell('LayerMember', '0;1')}<Text>On both layers</Text></Shape>` : ''}</Shapes></PageContents>`],
      ['visio/pages/page3.xml', `<PageContents ${NS}><Shapes><Shape ID='1' Type='Shape' Master='1'>${at(2, 4)}<Text>Behind every page</Text></Shape></Shapes></PageContents>`],
      ['visio/media/image1.png', Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), (c) => c.charCodeAt(0))],
      // A metafile, as most pictures in a Visio drawing are: no browser shows one.
      ['visio/media/image2.emf', new Uint8Array([1, 0, 0, 0, 108, 0, 0, 0])]
    ]);
  }

  test('Visio: what is on a hidden layer is hidden, can be shown, and is left out of a comparison', {}, async (check) => {
    await ready();
    await check('a layer that Visio hides is a hidden layer of the drawing, and that is said', async () => {
      $('live').dataset.state = 'awaited';
      giveFile('layers.vsdx', visioFile(true));
      await until(() => docName() === 'layers.drawio' && isSettled(), 'the drawing to open');
      await said(/ 1 shape is on a layer that is hidden in Visio: hidden here too, and shown with Layers, under the drawing\. The Visio file stays as it is\.$/);
      ok(/<mxCell id="layer-1" value="Retired" parent="0" visible="0" \/>/.test(source()) && !/id="layer-0"/.test(source()) && !/id="layer-2"/.test(source()), `the layers of the drawing are not as Visio has them:\n${source().split('\n').filter((line) => /layer-/.test(line)).join('\n')}`);
      await showPage('Second page');
      ok(drawn('On page two') && drawn('On both layers') && !drawn('Old gateway'), `the second page shows ${words()}`);
    });
    await check('the layer can be shown, and what is on it is then drawn', async () => {
      $('live').dataset.state = 'awaited';
      await command('Show layer: Retired');
      await until(() => isSettled() && drawn('Old gateway'), 'the hidden layer to be shown');
      ok(drawn('On page two'), `the page with its layer shown has ${words()}`);
    });
    await check('in a comparison what is on a hidden layer is left out, of a Visio drawing and of a draw.io one, and each says so', async () => {
      await openCompare();
      await compareFiles(['layers.vsdx', visioFile(true)], ['orders.vsdx', visioFile()]);
      ok(cmpNotes().includes('layers.vsdx: 1 shape of the drawing is on a layer that is hidden in Visio, and is left out.'), `the notes are ${show(cmpNotes())}`);
      const cell = (id, value, parent, x) => `<mxCell id="${id}" value="${value}" style="rounded=0;" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="40" width="120" height="60" as="geometry"/></mxCell>`;
      const drawing = '<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="old" value="Retired" parent="0" visible="0"/>'
        + cell('w', 'Web', '1', 40) + cell('a', 'API', '1', 240) + cell('g', 'Old gateway', 'old', 440)
        + '<mxCell id="e1" style="" edge="1" parent="1" source="w" target="a"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e2" style="" edge="1" parent="old" source="g" target="a"><mxGeometry relative="1" as="geometry"/></mxCell>'
        + '</root></mxGraphModel></diagram></mxfile>';
      await compareFiles(['meant.mmd', 'flowchart LR\n  Web --> API\n'], ['layers.drawio', drawing]);
      equal([cmpSummary(), cmpNotes()], ['The two files hold the same: 2 components and 1 dependency.', ['layers.drawio: 1 shape of the drawing is on a layer that is hidden, and is left out.']], 'the draw.io file against what it shows');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
    });
  });

  test('Visio: a drawing opens as a draw.io one', {}, async (check) => {
    await ready();
    await check('under a name of its own, a page for each page that is not a background', async () => {
      $('live').dataset.state = 'awaited';
      giveFile('orders.vsdx', visioFile());
      await until(() => docName() === 'orders.drawio' && isSettled(), 'the drawing to open');
      await said(/^Opened orders\.vsdx as a draw\.io drawing of its 2 pages, without a picture of a kind or size that is not shown\. The Visio file stays as it is\.$/);
      expectLive('the drawing');
      equal([chip(), pageTabs()], ['draw.io', ['Orders', 'Second page']], 'what it is and its pages');
      ok(['Order handling', 'Order service', 'In stock?', 'Orders', 'Start', 'Turned', 'Note', 'Mail server', 'checks', 'mails'].every(drawn), `the words on the first page are ${words()}`);
    });
    await check('each shape where it stands and at its size, whatever its master\u2019s is', async () => {
      // An inch is 96 points, and the page is 11 inches high: Visio measures upwards.
      equal(cellOf('shape-1').box, [96, 144, 192, 96], 'the process, twice as wide as its master');
      equal([cellOf('shape-1').style.get('fillColor'), cellOf('shape-1').style.get('strokeColor'), cellOf('shape-1').style.get('fontColor'), cellOf('shape-1').style.has('rounded')], ['#5b9bd5', '#41719c', '#ffffff', true], 'its colours, from its master, and that it is a plain box');
      equal(cellOf('shape-5').style.get('rotation'), '-30', 'the turn of the shape that is turned a twelfth');
      equal([cellOf('shape-6').style.get('rounded'), cellOf('shape-6').style.get('arcSize'), cellOf('shape-6').style.get('fillColor')], ['1', '19.2', '#ffe699'], 'the corners and the fill of the shape that has no master');
      equal([cellOf('shape-6').style.get('gradientColor'), cellOf('shape-6').style.get('gradientDirection')], ['#8aaaff', 'south'], 'the colour that its fill runs into, and which way');
      equal(['spacingLeft', 'spacingTop', 'spacingRight', 'spacingBottom'].map((side) => cellOf('shape-12').style.get(side)), ['96', '0', '0', '0'], 'the room around words that have the right half of their shape');
      ok(cellOf('shape-4').style.has('ellipse') && /^stencil\(/.test(cellOf('shape-2').style.get('shape')) && /^stencil\(/.test(cellOf('shape-3').style.get('shape')), 'a circle is not an ellipse, or a shape with an outline of its own is not drawn by it');
      equal([cellOf('shape-7').style.get('fillColor'), cellOf('shape-7').style.get('strokeColor'), cellOf('shape-7').style.get('fontStyle'), cellOf('shape-7').style.get('fontSize'), cellOf('shape-7').style.get('align')], ['none', 'none', '1', '24', 'left'], 'the words that follow the style of text alone');
    });
    await check('a part of a group is where the file says, or else where its master has it, and the words of the group where the stencil puts them', async () => {
      equal(cellOf('shape-9').box, [134.4, 633.6, 115.2, 172.8], 'the body of the server, a fifth larger than in its master');
      equal(cellOf('shape-10').box.map(Math.round), [149, 685, 67, 12], 'the part on it, which says nothing and so is as in the master');
      equal([cellOf('shape-8-words').value, cellOf('shape-8-words').style.get('verticalLabelPosition')], ['Mail server', 'bottom'], 'the words of the group, which are below it');
      ok(cells().indexOf('shape-8-words') > cells().indexOf('shape-10'), 'the words of the group are behind its parts');
    });
    await check('a connector keeps its route, its ends and what it is glued to', async () => {
      const no = cellOf('shape-22');
      equal([no.source, no.target, no.value, no.style.get('dashed'), no.style.get('endArrow')], ['shape-2', 'shape-6', 'no', '1', 'block'], 'the dashed connector');
      equal(no.points, [['by', 480, 326.4], ['by', 768, 326.4]], 'the corners of its route');
      equal([no.style.get('exitX'), no.style.get('exitY'), no.style.get('entryX'), no.style.get('entryY')], ['0.5', '1', '0.5', '0'], 'where it leaves the decision and reaches the note');
      equal([cellOf('shape-24').source, cellOf('shape-24').target, cellOf('shape-24').style.get('startArrow')], ['shape-3', 'shape-8', 'oval'], 'the connector to the group');
      equal([cellOf('shape-23').source, cellOf('shape-23').points, cellOf('shape-23').style.get('endArrow')], [null, [['sourcePoint', 240, 432], ['targetPoint', 403.2, 432]], 'none'], 'the line that is glued to nothing');
    });
    await check('a picture that the drawing holds is in it, and the second page is its own', async () => {
      ok(/^data:image\/png,[A-Za-z0-9+/=]+$/.test(cellOf('shape-30').style.get('image')), `the picture is ${show(cellOf('shape-30').style.get('image'))}`);
      ok(document.querySelector('#output g[data-cell-id="shape-30"] image'), 'the picture is not drawn');
      equal([cellOf('shape-31').style.get('dashed'), cellOf('shape-31').style.get('fillColor'), cellOf('shape-31').style.has('image')], ['1', 'none', false], 'the place of the picture that no browser shows');
      await showPage('Second page');
      ok(drawn('On page two') && !drawn('Order service') && !drawn('Behind every page'), `the second page shows ${words()}`);
    });
    await check('a file that is not such a drawing says why it does not open', async () => {
      clearToasts();
      giveFile('old.vsd', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]));
      await said(/^old\.vsd is in the format of Visio before 2013, which allograph does not read\. Saved from Visio as \.vsdx, it opens\.$/);
      giveFile('shapes.vssx', zip([['visio/document.xml', '<VisioDocument/>'], ['visio/masters/masters.xml', '<Masters/>']]));
      await said(/^Couldn\u2019t read shapes\.vssx: it has no pages: it may be a stencil, which has masters alone$/);
      giveFile('torn.vsdx', new Uint8Array([0x50, 0x4b, 3, 4, 9, 9, 9, 9]));
      await said(/^Couldn\u2019t read torn\.vsdx: it is not a Visio drawing of 2013 or later, which is a ZIP of XML$/);
      equal(docName(), 'orders.drawio', 'the document in the editor');
    });
  });

  /* ============================================================
     OFFLINE CHECK
     ============================================================ */
  // The rows of the window, each [how it is marked, its heading], and what one of them says.
  const readyRows = () => [...document.querySelectorAll('#ready-list li')].map((row) => [row.dataset.state, row.querySelector('b').textContent]);
  const readySays = (start) => {
    const row = [...document.querySelectorAll('#ready-list li')].find((li) => li.querySelector('b').textContent.startsWith(start));
    return row ? row.querySelector('span').textContent : null;
  };
  // Opens the check and waits for it: it starts every engine, which takes a while.
  async function offlineCheck(open = () => command('Offline check')) {
    await open();
    await until(() => isOpen('modal-ready') && $('ready-title').textContent !== 'Checking\u2026', 'the check to finish', 120000);
  }

  test('Offline check: what is included, and what the diagram needs', {}, async (check) => {
    await ready();
    await check('every engine is in the file, starts and draws', async () => {
      await offlineCheck();
      equal([$('ready-title').textContent, $('ready-sum').textContent], ['Ready to work offline', 'The editor needs no connection, and makes none by itself.'], 'the verdict');
      const rows = readyRows();
      equal(rows.slice(0, 6).map(([state, head]) => [state, head.replace(/ [\d.]+$/, '')]),
        [['ok', 'Mermaid'], ['ok', 'PlantUML'], ['ok', 'Graphviz'], ['ok', 'D2'], ['ok', 'draw.io viewer'], ['ok', 'js-yaml']], 'the engines');
      ok(rows.slice(0, 6).every(([, head]) => / \d+\.\d+/.test(head)), `an engine has no version: ${show(rows)}`);
      ok(/^Inside this file, with its themes, .* It started, and drew a diagram of its own\.$/.test(readySays('PlantUML')), `of PlantUML it says ${show(readySays('PlantUML'))}`);
      equal(rows.slice(6), [['ok', 'Templates: 97'], ['ok', 'Fonts: none included, none fetched'], ['ok', 'Connections: none'], ['ok', 'This diagram: nothing from elsewhere']], 'the rows after the engines');
    });
    await check('the report can be copied', async () => {
      const report = await output(() => $('ready-copy').click(), 'the report');
      ok(/^Ready to work offline\. The editor needs no connection, and makes none by itself\.\nallograph \d+\.\d+\.\d+, \d{4}-\d\d-\d\d \d\d:\d\d UTC\n/.test(report.text), `the report starts ${show(report.text.slice(0, 160))}`);
      ok(/\nOK {2}Mermaid \d[\d.]*\n {4}Inside this file\./.test(report.text) && /\nOK {2}Connections: none\n/.test(report.text), `the report is ${show(report.text)}`);
      $('ready-close').click();
      await until(() => !isOpen('modal-ready'), 'the window to close');
    });
    await check('a link is no connection until it is clicked', async () => {
      await type('digraph {\n  a [URL="https://example.invalid/page"]\n  a -> b\n}\n');
      expectLive('the graph');
      await offlineCheck(async () => {
        $('about-btn').click();
        await until(() => isOpen('modal-about'), 'the window about allograph');
        $('about-ready').click();
      });
      ok(!isOpen('modal-about'), 'the window about allograph stayed open under the check');
      equal($('ready-title').textContent, 'Ready to work offline', 'the verdict');
      ok(readyRows().some(([state, head]) => state === 'note' && head === 'Links: 1'), `the rows are ${show(readyRows())}`);
      ok(readyRows().some(([state, head]) => state === 'ok' && head === 'This diagram: nothing from elsewhere'), `a link was taken for something that is fetched: ${show(readyRows())}`);
      ok(readyRows().some(([state, head]) => state === 'ok' && head === 'Connections: none'), `a link was followed: ${show(readyRows())}`);
      $('ready-close').click();
    });
  });

  // A diagram can name a picture at an address. The browser is told to refuse it, and lists the
  // address among what it was asked for all the same: so this test does not hold that list empty.
  test('Offline check: a picture from elsewhere is said, with its line', { network: 'let in' }, async (check) => {
    await ready();
    await check('the picture is not loaded, the check says so with its line, and the verdict stays that nothing needs a connection', async () => {
      await type('<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>\n'
        + '<mxCell id="logo" value="Logo" style="shape=image;image=https://ext.invalid/logo.png;" vertex="1" parent="1"><mxGeometry x="20" y="20" width="80" height="60" as="geometry"/></mxCell>\n'
        + '</root></mxGraphModel></diagram></mxfile>\n');
      expectLive('the draw.io file');
      await offlineCheck();
      equal([$('ready-title').textContent, $('ready-sum').textContent], ['Ready to work offline', 'The editor needs no connection, and makes none by itself.'], 'the verdict');
      ok(readyRows().some(([state, head]) => state === 'note' && head === 'This diagram: 1 picture from elsewhere, not loaded'), `the rows are ${show(readyRows())}`);
      ok(/^line 2: https:\/\/ext\.invalid\/logo\.png\. allograph did not fetch it: nothing is fetched for a diagram unless you allow it, under View\./.test(readySays('This diagram')), `of the diagram it says ${show(readySays('This diagram'))}`);
      ok(readyRows().some(([state, head]) => state === 'ok' && head === 'Connections: none'), `an address that was refused is said to have been asked for: ${show(readyRows())}`);
      ok(readyRows().slice(0, 6).every(([state]) => state === 'ok'), `an engine is marked for what the diagram does: ${show(readyRows())}`);
    });
  });

  /* ============================================================
     ANYTHING TO MERMAID
     ============================================================ */
  // Runs the conversion and gives the lines of the flowchart that it opens, once that is drawn.
  async function toFlowchart(what, wanted = 'Flowchart') {
    clearToasts();
    $('live').dataset.state = 'awaited';
    await command('Convert to Mermaid');
    await until(() => /^%% /.test(source()) && isSettled(), `the Mermaid diagram of ${what}`, 60000);
    equal(chip(), wanted, `what ${what} was converted to`);
    expectLive(`the Mermaid diagram of ${what}`);
    return source().split('\n');
  }
  // The same, to the kind of diagram that the file is: its lines from the one that says the kind.
  const toDiagram = async (what, wanted) => (await toFlowchart(what, wanted)).slice(2).filter(Boolean);
  async function backFrom(wanted) {
    await command('Back to what this was converted from');
    await until(() => chip() === wanted && isSettled(), `the ${wanted} document again`);
  }

  test('Convert: a diagram of one kind keeps its kind', {}, async (check) => {
    await ready();
    await check('a sequence: who takes part and of what sort, and the messages in their order', async () => {
      await type('@startuml\nactor Customer\nparticipant "Web shop" as Web\ndatabase Orders\nCustomer -> Web : checkout\nWeb -> Orders : save; as a draft\nOrders --> Web : saved\nWeb ->> Customer : receipt\n@enduml\n');
      expectLive('the sequence');
      const lines = await toFlowchart('the sequence', 'Sequence');
      equal(lines.slice(1, 3), ['%% PlantUML sequence diagram: 3 participants, 4 messages. Where they stood and how they were drawn is not kept.', 'sequenceDiagram'], 'what it says of itself');
      equal(lines.slice(3).filter(Boolean), [
        '  actor customer as Customer', '  participant webShop as Web shop', '  participant orders@{ "type": "database" } as Orders',
        '  customer->>webShop: checkout', '  webShop->>orders: save#59; as a draft', '  orders-->>webShop: saved', '  webShop-)customer: receipt'
      ], 'the sequence diagram');
      await said(/^Converted to diagram\.mmd, a sequence diagram: 3 participants and 4 messages\./);
      await backFrom('PlantUML');
    });
    await check('classes: their members and signs, what kind each is, and what each line is', async () => {
      await type('@startuml\nclass Order {\n  -number: String\n  +total(): Money\n}\ninterface Payable {\n  +pay()\n}\nenum Status {\n  OPEN\n  PAID\n}\nclass "Order line" as Line\nOrder "1" *-- "1..*" Line : holds\nOrder ..|> Payable\nOrder --> Status\n@enduml\n');
      equal(await toDiagram('the classes', 'Class'), [
        'classDiagram', '  class Order {', '    -number: String', '    +total() Money', '  }', '  class Payable {', '    <<interface>>', '    +pay()', '  }',
        '  class Status {', '    <<enumeration>>', '    OPEN', '    PAID', '  }', '  class orderLine["Order line"]',
        '  Order "1" *-- "1..*" orderLine : holds', '  Order ..|> Payable', '  Order --> Status'
      ], 'the class diagram');
      await backFrom('PlantUML');
    });
    await check('states: one inside another, also where PlantUML is told to draw them plainly', async () => {
      await type('@startuml\nhide empty description\n[*] --> Open\nOpen --> Paid : pay\nstate Paid {\n  [*] --> Packing\n  Packing --> Shipped : ship\n}\nPaid --> [*] : delivered\n@enduml\n');
      equal(await toDiagram('the states', 'State'), [
        'stateDiagram-v2', '  state Paid {', '    [*] --> Packing', '    Packing --> Shipped: ship', '  }', '  [*] --> Open', '  Open --> Paid: pay', '  Paid --> [*]: delivered'
      ], 'the state diagram');
      await backFrom('PlantUML');
    });
    await check('tables: columns, keys and how many, from DBML and from D2', async () => {
      await type('Table end {\n  id int [pk]\n}\n\nTable "2fa codes" {\n  id int [pk]\n  end_id int [ref: > end.id]\n}\n\nTable "List<Item>" {\n  id int [pk, ref: - end.id]\n}\n');
      equal(await toDiagram('the schema', 'ER'), [
        'erDiagram', '  end_["end"] {', '    int id PK', '  }', '  t2faCodes["2fa codes"] {', '    int id PK', '    int end_id FK', '  }', '  listItem["List#lt;Item#gt;"] {', '    int id PK, FK', '  }',
        '  t2faCodes }o--|| end_ : "end_id"', '  listItem ||--|| end_ : "id"'
      ], 'the entity relationship diagram of the schema');
      await backFrom('DBML');
      await type('customers: {\n  shape: sql_table\n  id: int {constraint: primary_key}\n  email: varchar {constraint: unique}\n}\norders: {\n  shape: sql_table\n  id: int {constraint: primary_key}\n  customer_id: int {constraint: foreign_key}\n}\norders.customer_id -> customers.id\n');
      equal(await toDiagram('the tables of D2', 'ER'), [
        'erDiagram', '  customers {', '    int id PK', '    varchar email UK', '  }', '  orders {', '    int id PK', '    int customer_id FK', '  }', '  orders }o--|| customers : ""'
      ], 'the entity relationship diagram of the tables');
      await backFrom('D2');
    });
    await check('a sequence of D2, where a line of dashes is an answer', async () => {
      await type('shape: sequence_diagram\nshop: Web shop\npay: Payment provider\nshop -> pay: charge\npay -> shop: approved {style.stroke-dash: 4}\n');
      equal(await toDiagram('the sequence of D2', 'Sequence'), [
        'sequenceDiagram', '  participant webShop as Web shop', '  participant paymentProvider as Payment provider', '  webShop->>paymentProvider: charge', '  paymentProvider-->>webShop: approved'
      ], 'the sequence diagram');
      await backFrom('D2');
    });
    await check('of a description, the page of its schemas is a class diagram, and another page the whole as a flowchart', async () => {
      await type(SHOP_API);
      expectLive('the description');
      await showPage('Schemas');
      const lines = await toFlowchart('the schemas', 'Class');
      ok(/^%% \u201cSchemas\u201d of diagram\.\w+, as a class diagram/.test(lines[0]) && /^%% OpenAPI description: \d+ classes, \d+ relations\./.test(lines[1]), `it says ${show(lines.slice(0, 2))}`);
      const text = lines.join('\n');
      ok(/\n {2}class NewOrder \{\n(?: {4}[^\n]+\n)* {4}note\??: string\n/.test(text) && /\n {2}class Order \{\n/.test(text), `the schemas with their fields:\n${text}`);
      await said(/^Converted \u201cSchemas\u201d to diagram\.mmd, a class diagram: /);
      await backFrom('OpenAPI');
      await showPage('Overview');
      const whole = await toFlowchart('the description');
      ok(/^%% OpenAPI description: \d+ components/.test(whole[1]) && whole[2] === 'flowchart LR', `it says ${show(whole.slice(0, 3))}`);
    });
  });

  // What files from the tools themselves showed, each as small as it can be.
  const DOORS = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<uml:Model xmi:version="20131001" xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.eclipse.org/uml2/5.0.0/UML" xmi:id="m" name="Doors">',
    '  <packagedElement xmi:type="uml:Class" xmi:id="c" name="Door">',
    '    <ownedBehavior xmi:type="uml:StateMachine" xmi:id="sm" name="Door machine">',
    '      <region xmi:id="r" name="r">',
    '        <subvertex xmi:type="uml:Pseudostate" xmi:id="i"/>',
    '        <subvertex xmi:type="uml:State" xmi:id="s1" name="Closed"/>',
    '        <subvertex xmi:type="uml:State" xmi:id="s2" name="Open"/>',
    '        <transition xmi:id="t0" source="i" target="s1"/>',
    '        <transition xmi:id="t1" name="open" source="s1" target="s2"/>',
    '        <transition xmi:id="t2" name="close" source="s2" target="s1"/>',
    '      </region>',
    '    </ownedBehavior>',
    '  </packagedElement>',
    '</uml:Model>',
    ''
  ].join('\n');
  // The report of what a conversion kept: its table, a feature in each row with how many were
  // kept, changed and lost, and the things that it lists, each with what is said of it and its line.
  async function keptReport() {
    await command('What the conversion kept\u2026');
    await until(() => isOpen('modal-fidelity') && !/^Reading/.test($('fid-lead').textContent) && $('fid-result').querySelector('.cmp-sum'), 'the report of the conversion', 60000);
    return {
      sum: $('fid-result').querySelector('.cmp-sum').textContent,
      table: [...document.querySelectorAll('#fid-result .fid-table tbody tr')].map((tr) => [tr.dataset.feature, ...[...tr.querySelectorAll('td')].map((td) => Number(td.textContent))]),
      lists: [...document.querySelectorAll('#fid-result .cmp-group')].map((group) => [group.dataset.group, group.dataset.feature, [...group.querySelectorAll('.cmp-row')].map((row) => [...row.children].map((part) => part.textContent))]),
      notes: [...document.querySelectorAll('#fid-result > .cmp-note')].map((note) => note.textContent)
    };
  }
  const closeReport = async () => { $('fid-close').click(); await until(() => !isOpen('modal-fidelity'), 'the report to close'); };
  const SEQUENCE_WITH_FRAMES = '@startuml\nactor Customer\nparticipant "Order API" as api\ndatabase Orders\nCustomer -> api : place order\nalt in stock\n  api -> Orders : insert\n  Orders --> api : id\nelse sold out\n  api --> Customer : 409 sold out\nend\nloop every minute\n  api -> Orders : poll\nend\nnote over api : keeps no state\napi --> Customer : 201 created\n@enduml\n';

  test('Convert: what a conversion kept of its source, feature by feature', {}, async (check) => {
    await ready();
    await check('a sequence keeps who takes part and every message, and its frames and its note are lost, each listed with its line', async () => {
      ok(!(await offers('What the conversion kept\u2026')), 'the report is offered for a document that was not converted');
      await type(SEQUENCE_WITH_FRAMES);
      await toDiagram('the sequence', 'Sequence');
      const report = await keptReport();
      equal(report.table, [['components', 3, 0, 0], ['dependencies', 6, 0, 0], ['frames', 0, 0, 3], ['notes', 0, 0, 1]], 'the table');
      equal(report.lists, [
        ['removed', 'frames', [['alt in stock', '', 'line 6'], ['else sold out', '', 'line 9'], ['loop every minute', '', 'line 12']]],
        ['removed', 'notes', [['note over api : keeps no state', '', 'line 15']]]
      ], 'what is lost, with where it is written');
      ok(/^Of 13 things counted in \S+, \S+ has 9 as they were, and 4 are lost\.$/.test(report.sum), `the report says ${show(report.sum)}`);
      equal(report.notes.length, 1, 'only what is counted is said under it');
    });
    await check('the report is copied as Markdown, and a row leads back to its line in the source', async () => {
      const copy = (await output(() => $('fid-copy').click(), 'the copy')).text;
      ok(copy.includes('| Feature | Kept | Changed | Lost |') && copy.includes('| Messages | 6 | 0 | 0 |') && copy.includes('| Frames of a sequence, by their branches | 0 | 0 | 3 |'), `the table in Markdown:\n${copy}`);
      ok(copy.includes('## Lost: notes') && copy.includes('| note over api : keeps no state |  | line 15 |'), `the list in Markdown:\n${copy}`);
      [...document.querySelectorAll('#fid-result .cmp-line')].find((button) => button.textContent === 'line 9').click();
      await until(() => chip() === 'PlantUML' && !isOpen('modal-fidelity') && selected() === 'else sold out', 'the line of the source');
      ok(!(await offers('What the conversion kept\u2026')), 'the report is still offered, back in the source');
    });
    await check('a schema keeps its columns and how many at each end, and classes their members and their package', async () => {
      await type('Table users {\n  id int [pk]\n  email varchar [unique]\n}\n\nTable orders {\n  id int [pk]\n  buyer int [ref: > users.id]\n  seller int [ref: > users.id]\n  total decimal(10,2)\n}\n');
      await toDiagram('the schema', 'ER');
      let report = await keptReport();
      equal([report.table, report.lists], [[['components', 2, 0, 0], ['dependencies', 2, 0, 0], ['members', 6, 0, 0]], []], 'the schema as an entity relationship diagram');
      ok(/ has all that was counted in \S+: 10 things, of 3 features\.$/.test(report.sum), `the report says ${show(report.sum)}`);
      await closeReport();
      await backFrom('DBML');
      await type('@startuml\npackage shop {\n  class Order {\n    -number: String\n    +total(): Money\n  }\n  interface Payable {\n    +pay()\n  }\n}\nclass Line\nOrder "1" *-- "1..*" Line : lines\nOrder ..|> Payable\nnote right of Order : the aggregate\n@enduml\n');
      await toDiagram('the classes', 'Class');
      report = await keptReport();
      equal(report.table, [['components', 3, 0, 0], ['dependencies', 2, 0, 0], ['groups', 1, 0, 0], ['members', 3, 0, 0], ['notes', 0, 0, 1]], 'the classes as a class diagram');
      await closeReport();
      await backFrom('PlantUML');
    });
    await check('what a flowchart has no place for is lost: what a Compose file says of a service, and a colour', async () => {
      await type('services:\n  proxy:\n    image: nginx:1.27\n    depends_on:\n      - api\n  api:\n    image: shop/api:2.1\n    depends_on:\n      - db\n  db:\n    image: postgres:16\n');
      await toFlowchart('the Compose file');
      let report = await keptReport();
      equal(report.table, [['components', 3, 0, 0], ['dependencies', 2, 0, 0], ['stated', 0, 0, 3]], 'the Compose file as a flowchart');
      equal(report.lists, [['removed', 'stated', [['proxy: image', 'nginx:1.27', 'line 3'], ['api: image', 'shop/api:2.1', 'line 7'], ['db: image', 'postgres:16', 'line 11']]]], 'the images, with their lines');
      await closeReport();
      await backFrom('Compose');
      await type('digraph {\n  subgraph cluster_shop {\n    label="Shop"\n    web [label="Web App" fillcolor="#dae8fc" style=filled]\n    api [label="Order API"]\n  }\n  db [label="Orders" shape=cylinder]\n  web -> api [label="places orders"]\n  api -> db [style=dashed]\n}\n');
      await toFlowchart('the graph');
      report = await keptReport();
      equal(report.table, [['components', 3, 0, 0], ['dependencies', 2, 0, 0], ['groups', 1, 0, 0], ['paints', 0, 0, 1]], 'the graph as a flowchart');
      equal(report.lists, [['removed', 'paints', [['Web App', '#dae8fc', 'line 4']]]], 'the colour that is lost');
      ok(/ How it was drawn is not kept as it was\.$/.test(report.sum), `the report says ${show(report.sum)}`);
      await closeReport();
      await backFrom('Graphviz');
    });
    await check('the converted document as it is now is what is counted, and that it was changed is said', async () => {
      await type('@startuml\nactor Customer\nparticipant "Order API" as api\nCustomer -> api : place order\napi --> Customer : 201 created\napi --> Customer : 409 sold out\n@enduml\n');
      await toDiagram('the sequence', 'Sequence');
      await type(source().replace('  orderAPI-->>customer: 409 sold out\n', '').replace('place order', 'order'));
      const report = await keptReport();
      equal(report.table, [['components', 2, 0, 0], ['dependencies', 1, 1, 1]], 'the table');
      equal(report.lists, [
        ['removed', 'dependencies', [['Customer \u2190 Order API: 409 sold out', '', 'line 6']]],
        ['changed', 'dependencies', [['Customer \u2192 Order API: place order', '\u201cplace order\u201d became \u201corder\u201d', 'line 4']]]
      ], 'what is lost and what is changed');
      ok(report.notes.some((note) => / was changed since it was converted: /.test(note)), `the notes are ${show(report.notes)}`);
      await closeReport();
      await command('Back to what this was converted from');
      await until(() => asked(), 'the question of the changes');
      answer('Discard changes');
      await until(() => chip() === 'PlantUML' && isSettled(), 'the PlantUML document again');
    });
  });

  // The browser lists an address that it refused among what it was asked for: so this test does not hold that list empty.
  test('Privacy: what a diagram names at an address is not fetched, unless that is allowed', { network: 'let in' }, async (check) => {
    await ready();
    const PICTURE = '<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="Logo" style="shape=image;image=https://pictures.example.invalid/logo.png;" vertex="1" parent="1"><mxGeometry x="40" y="40" width="80" height="80" as="geometry"/></mxCell>'
      + '<mxCell id="b" value="Web" style="rounded=1;" vertex="1" parent="1"><mxGeometry x="200" y="40" width="120" height="60" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>\n';
    await check('the page tells the browser to fetch nothing for a diagram, a picture at an address is refused, and allograph says so', async () => {
      ok(document.querySelector('meta[http-equiv="Content-Security-Policy"]'), 'the page has not told the browser what to refuse');
      clearToasts();
      await type(PICTURE);
      expectLive('the drawing with a picture from elsewhere');
      await said(/^What this diagram names at an address was not loaded \(pictures\.example\.invalid\)\. allograph fetches nothing for a diagram unless you allow it: View > Allow pictures from the web\.$/);
      ok(window.allographRefused.some((to) => to.includes('pictures.example.invalid')), `what was refused is ${show(window.allographRefused)}`);
      ok(drawn('Web'), `the rest of the drawing is not there: ${words()}`);
      const listed = performance.getEntriesByType('resource').map((entry) => entry.name).filter((name) => !/^(?:blob|data):/.test(name));
      ok(listed.every((name) => window.allographRefused.includes(name)), `the browser was asked for more than it refused: ${show(listed)}`);
    });
    await check('allowing it is kept for the next time and takes the page being loaded again, and taking it back holds at once', async () => {
      clearToasts();
      await command('Allow pictures from the web');
      await until(() => saved() && saved().outside === 'allow', 'the choice to be kept');
      await said(/^Allowed, from the next time on: load allograph again/);
      clearToasts();
      await command('Allow pictures from the web');
      await until(() => saved() && saved().outside === 'never', 'the choice to be taken back');
      await said(/^Nothing is fetched for a diagram from now on\.$/);
    });
  });

  test('Export: a document as an interchange file, for another tool to read', {}, async (check) => {
    await ready();
    // The file that the command saves: its name, and what it holds.
    const interchange = async () => {
      const file = await output(() => command('Download interchange file'), 'the interchange file');
      return { name: file.name, data: JSON.parse(file.text) };
    };
    await check('the Mermaid of the document, each component with where it is written, and what the Mermaid lost of the source', async () => {
      await type('services:\n  proxy:\n    image: nginx:1.27\n    depends_on:\n      - api\n  api:\n    image: shop/api:2.1\n    depends_on:\n      - db\n  db:\n    image: postgres:16\n');
      expectLive('the Compose file');
      const { name, data } = await interchange();
      ok(/\.allograph\.json$/.test(name) && /^Saved \S+\.allograph\.json: 3 components, 2 dependencies$/.test(toasts().join('|')), `the file is ${show(name)}, and allograph says ${show(toasts())}`);
      equal([data.format, data.version, data.source.kind, data.source.what, data.source.lines], ['allograph-interchange', 2, 'compose', 'Docker Compose file', 12], 'what it says it is, and of what');
      equal([data.mermaid.type, data.mermaid.text.split('\n').slice(2)], ['flowchart', ['flowchart LR', '  proxy("proxy")', '  api("api")', '  db("db")', '  proxy --> api', '  api --> db', '']], 'the Mermaid');
      equal(data.components[0], { id: 'proxy', name: 'proxy', kind: 'service', identity: { logical: 'proxy', instance: 'proxy', occurrence: 'proxy' }, mermaid: 'proxy', source: { line: 2, from: 12, to: 18 }, stated: [{ what: 'image', value: 'nginx:1.27', line: 3 }] }, 'a component');
      equal(data.dependencies[0], { from: 'proxy', to: 'api', direction: 'forward', kind: 'depends on', source: { line: 5, from: 65, to: 68 } }, 'a dependency');
      equal(data.fidelity.features.map((one) => [one.id, one.kept, one.changed, one.lost]), [['components', 3, 0, 0], ['dependencies', 2, 0, 0], ['stated', 0, 0, 3]], 'what the Mermaid kept');
      equal([data.fidelity.features[2].lost_items[0], data.inferred, data.questions], [{ what: 'proxy: image', said: 'nginx:1.27', line: 3 }, [], []], 'what it lost, with its line, and nothing inferred or open');
    });
    await check('two things of one name are told apart at each level, a line through a thing with no name is said to be inferred, and what is open is asked', async () => {
      await type('digraph {\n  subgraph cluster_eu { label="Europe"; eu [label="DB"] }\n  subgraph cluster_us { label="America"; us [label="DB"] }\n  a [label="Web"]\n  j [label="" shape=point]\n  a -> j\n  j -> eu\n  eu -> us [dir=none]\n}\n');
      expectLive('the graph');
      const { data } = await interchange();
      equal(data.components.map((one) => [one.name, one.identity.logical, one.identity.instance, one.mermaid]), [['DB', 'db', 'DB (Europe)', 'db'], ['DB', 'db', 'DB (America)', 'db2'], ['Web', 'web', 'Web', 'web']], 'the components, by their names at two levels and in the Mermaid');
      equal(data.inferred.map((one) => [one.from, one.to, /through a thing that has no name/.test(one.why)]), [['Web', 'DB (Europe)', true]], 'what was inferred');
      equal(data.questions.map((one) => [one.question, one.about || one.count]), [['One component, or several of one name?', 'DB'], ['Which way do these lines lead? The file says no direction.', 1]], 'what is left open');
      equal(data.questions[0].things.map((one) => one.group), ['Europe', 'America'], 'the things that the first question is about');
      equal(data.components.map((one) => [one.id, one.scope || null]), [[data.components[0].id, ['Europe']], [data.components[1].id, ['America']], [data.components[2].id, null]], 'the groups around each, which with its id tell it in the file');
    });
    await check('the groups around a thing are all there, the outermost first', async () => {
      await type('flowchart LR\n  subgraph Prod\n    subgraph pd[Data]\n      a[(DB)]\n    end\n  end\n  subgraph Test\n    subgraph td[Data]\n      b[(DB)]\n    end\n  end\n  a -->|copies| b\n');
      expectLive('the flowchart');
      const { data } = await interchange();
      equal(data.components.filter((one) => !one.aside).map((one) => [one.id, one.scope, one.identity.instance]), [['a', ['Prod', 'Data'], 'DB (Prod / Data)'], ['b', ['Test', 'Data'], 'DB (Test / Data)']], 'each thing by its id, its groups and what it is called as an instance');
    });
    await check('of a Mermaid diagram the Mermaid is the source itself, and nothing is measured', async () => {
      const text = 'flowchart LR\n  web[Web App] --> api[Order API]\n  api --> db[(Orders)]\n';
      await type(text);
      expectLive('the flowchart');
      const { data } = await interchange();
      equal([data.mermaid.text, data.mermaid.from, 'fidelity' in data, data.components.map((one) => [one.id, one.mermaid, one.name])], [text, 'the source itself', false, [['web', 'web', 'Web App'], ['api', 'api', 'Order API'], ['db', 'db', 'Orders']]], 'the file of a Mermaid diagram');
    });
  });

  test('Convert: what real files showed of what a conversion kept', {}, async (check) => {
    await ready();
    const row = (report, id) => report.table.find((one) => one[0] === id) || [id, 0, 0, 0];
    await check('a member that is written with no colon is one member, in the class diagram as in the source', async () => {
      await type('@startuml\nclass Scheduler {\n  -Queue queue\n  +Name string\n  +run(job Job, n int) bool\n}\nenum Level {\n  Trace = 0\n  Debug = 1\n}\nScheduler --> Level\n@enduml\n');
      await toDiagram('the classes', 'Class');
      const report = await keptReport();
      const members = row(report, 'members');
      ok(members[1] >= 4 && members[2] === 0 && members[3] === 0, `the members are counted as ${show(members)}, and listed as ${show(report.lists)}`);
      equal([row(report, 'components'), row(report, 'dependencies')], [['components', 2, 0, 0], ['dependencies', 1, 0, 0]], 'the classes and the line between them');
      await closeReport();
      await backFrom('PlantUML');
    });
    await check('a thing with no name has none in the flowchart either, and what leads through it is kept', async () => {
      await type('digraph {\n  a [label="Web"]\n  j [label="" shape=point]\n  b [label="Store"]\n  a -> j\n  j -> b\n}\n');
      await toFlowchart('the graph');
      const report = await keptReport();
      equal([report.table, report.lists], [[['components', 2, 0, 0], ['dependencies', 1, 0, 0]], []], 'the graph as a flowchart');
      ok(!report.notes.some((note) => / has \d+ things? that /.test(note)), `the flowchart is said to have a thing of its own: ${show(report.notes)}`);
      await closeReport();
      await backFrom('Graphviz');
    });
    await check('a label that is set in HTML is written as its words', async () => {
      await type('digraph {\n  t [shape=plaintext label=<<TABLE><TR><TD>Orders</TD> <TD>API</TD></TR></TABLE>>]\n  s [label="Store"]\n  t -> s\n}\n');
      const lines = await toFlowchart('the graph');
      ok(lines.some((line) => /\["Orders API"\]/.test(line)) && !/TABLE|#lt;/.test(lines.slice(2).join('\n')), `the flowchart has the markup of the label:\n${lines.join('\n')}`);
      const report = await keptReport();
      equal([row(report, 'components'), row(report, 'dependencies')], [['components', 2, 0, 0], ['dependencies', 1, 0, 0]], 'what is kept of it');
      await closeReport();
      await backFrom('Graphviz');
    });
    await check('a reference of many to many leads both ways, as the entity relationship diagram says by its feet', async () => {
      await type('Table students {\n  id int [pk]\n}\n\nTable courses {\n  id int [pk]\n}\n\nRef: students.id <> courses.id\n');
      await toDiagram('the schema', 'ER');
      const report = await keptReport();
      equal([row(report, 'dependencies'), report.lists], [['dependencies', 1, 0, 0], []], 'the reference');
      await closeReport();
      await backFrom('DBML');
    });
    await check('the frames and the notes of a sequence are not counted where the result is a drawing, and that is said', async () => {
      await type('sequenceDiagram\n  participant Web\n  participant Store\n  loop every day\n    Web->>Store: ask\n    Store-->>Web: answer\n  end\n  Note over Web,Store: twice a day\n');
      await toDrawio();
      const report = await keptReport();
      ok(!report.table.some((one) => one[0] === 'frames' || one[0] === 'notes'), `frames or notes are counted: ${show(report.table)}`);
      ok(report.notes.some((note) => /^The frames and the notes of \S+ are not counted: in a draw\.io file they are shapes/.test(note)), `the notes are ${show(report.notes)}`);
      equal(row(report, 'components'), ['components', 2, 0, 0], 'who takes part');
      await closeReport();
      await backFrom('Sequence');
    });
  });

  test('Convert: what real files showed', {}, async (check) => {
    await ready();
    await check('a diagram under its licence, in a comment above it, is still PlantUML', async () => {
      await type("/'*****\n License\n A file of a project starts with one.\n*****'/\n\n' and a line of comment\n@startuml\nAlice -> Bob : hello\n@enduml\n");
      equal(chip(), 'PlantUML', 'what the editor takes it for');
      expectLive('the diagram under its licence');
      equal(await toDiagram('it', 'Sequence'), ['sequenceDiagram', '  participant alice as Alice', '  participant bob as Bob', '  alice->>bob: hello'], 'the sequence diagram');
      await backFrom('PlantUML');
    });
    await check('marks that Mermaid would take for its own are written as codes, and a thing with no words keeps its place', async () => {
      await type('@startuml\nclass Basket\nclass Item\nBasket o-- "0..*" Item : items:List<Item>\n@enduml\n');
      equal(await toDiagram('the classes', 'Class'), ['classDiagram', '  class Basket', '  class Item', '  Basket o-- "0..*" Item : items#58;List#lt;Item#gt;'], 'a colon in the words of a line');
      await backFrom('PlantUML');
      await type('Table "100% done" {\n  id int [pk]\n}\n\nTable b {\n  id int [pk]\n  ref_id int [ref: > "100% done".id]\n}\n');
      equal(await toDiagram('the schema', 'ER'), ['erDiagram', '  t100Done["100#37; done"] {', '    int id PK', '  }', '  b {', '    int id PK', '    int ref_id FK', '  }', '  b }o--|| t100Done : "ref_id"'], 'a percent sign in the name of a table');
      await backFrom('DBML');
      await type('digraph {\n  node [shape=record]\n  slots [label="<a> |<b> |<c> "]\n  item [label="{key|value}"]\n  slots:a -> item\n}\n');
      equal(await toDiagram('the records', 'Flowchart'), ['flowchart LR', '  n[" "]', '  keyValue["key<br/>value"]', '  n --> keyValue'], 'a record with nothing in its fields');
      await backFrom('Graphviz');
    });
    await check('states inside a state that no way leads to stay inside it, and a way to an inner state leads there', async () => {
      await type('@startuml\nstate Order {\n  state Paid\n  state Packed\n  Paid --> Packed : pack\n}\nstate Lost\nstate Shop {\n  state Open\n  state Closed\n}\nOrder --> Paid : reopen\nPacked --> Lost\nShop --> Open\n@enduml\n');
      equal(await toDiagram('the states', 'State'), [
        'stateDiagram-v2', '  state Order {', '    Paid --> Packed: pack', '  }', '  state Shop {', '    Open', '    Closed', '  }', '  Order --> Paid: reopen', '  Packed --> Lost', '  Shop --> Open'
      ], 'the state diagram');
      await backFrom('PlantUML');
    });
    await check('of a model with a state machine, the machine that is shown is converted, and not the class that has it', async () => {
      await type(DOORS);
      expectLive('the model');
      equal(pageTabs(), ['Doors \u00b7 classes', 'Door machine \u00b7 states'], 'its pages');
      await showPage('Door machine \u00b7 states');
      equal(await toDiagram('the machine', 'State'), ['stateDiagram-v2', '  [*] --> Closed', '  Closed --> Open: open', '  Open --> Closed: close'], 'the state diagram');
      await backFrom('UML');
      await showPage('Doors \u00b7 classes');
      equal(await toDiagram('the classes of it', 'Class'), ['classDiagram', '  class Door'], 'the class diagram');
    });
    await check('a diagram of more than 50,000 characters, as a large model becomes, is drawn', async () => {
      const big = [
        'classDiagram',
        ...Array.from({ length: 320 }, (_, n) => `  class Thing${n} {\n    +identifier: UUID\n    +name: String\n    +describe(language: Locale, style: Style) String\n    +compareTo(other: Thing${(n + 1) % 320}) int\n  }`),
        ...Array.from({ length: 320 }, (_, n) => `  Thing${n} --> Thing${(n * 7 + 1) % 320} : knows`), ''
      ].join('\n');
      ok(big.length > 50000, `the diagram is only ${big.length} characters`);
      await type(big);
      expectLive('the large diagram');
    });
  });

  test('Convert: anything to a Mermaid flowchart', {}, async (check) => {
    await ready();
    await check('a graph: its clusters are groups, and its shapes and lines are kept', async () => {
      await type([
        'digraph {', '  subgraph cluster_shop {', '    label="Shop"', '    web [label="Web App"]', '    api [label="Order API"]', '  }',
        '  db [label="Orders" shape=cylinder]', '  ok [label="In stock?" shape=diamond]',
        '  web -> api [label="places orders"]', '  api -> db [style=dashed]', '  api -> ok', '  ok -> web [dir=none]', '}', ''
      ].join('\n'));
      expectLive('the graph');
      const lines = await toFlowchart('the graph');
      equal(lines.slice(1, 3), ['%% Graphviz graph: 4 components in 1 group, 4 dependencies. Where they stood and how they were drawn is not kept.', 'flowchart LR'], 'what it says of itself');
      equal(lines.slice(3, 9), ['  subgraph shop["Shop"]', '    webApp["Web App"]', '    orderAPI["Order API"]', '  end', '  orders[("Orders")]', '  inStock{"In stock?"}'], 'the things, in their group and in their shapes');
      equal(lines.slice(9, 13), ['  webApp -- "places orders" --> orderAPI', '  orderAPI -.-> orders', '  orderAPI --> inStock', '  inStock --- webApp'], 'the lines');
      equal(docName(), 'diagram.mmd', 'the name of the flowchart');
      await command('Back to what this was converted from');
      await until(() => chip() === 'Graphviz' && isSettled(), 'the graph again');
    });
    await check('a model keeps what its things are, and groups within groups', async () => {
      await type(WORKSPACE);
      const text = (await toFlowchart('the workspace')).join('\n');
      ok(/\n {2}subgraph \w+\["Web shop"\]\n/.test(text) && /\n {4}subgraph \w+\["Order API"\]\n {6}\w+\["Order controller<br\/>\u00abcomponent\u00bb"\]\n/.test(text), `a container is not inside its system, with its components inside it:\n${text}`);
      ok(/\n {2}\w+\(\["Customer<br\/>\u00abperson\u00bb"\]\)\n/.test(text), `a person is not drawn as one:\n${text}`);
      ok(/ -- "Places orders with \[JSON over HTTPS\]" --> /.test(text), `a relationship lost its words:\n${text}`);
    });
    await check('a Compose file, and names that a flowchart would take for its own words', async () => {
      await type(STACK);
      const stack = await toFlowchart('the Compose file');
      ok(stack.includes('  proxy("proxy")') && stack.includes('  proxy --> api') && stack.includes('  api --> db') && stack.includes('  api --> cache'), `the services and what they wait for:\n${stack.join('\n')}`);
      await type('digraph {\n  end -> "2fa codes"\n  "List<Item>" -> end [dir=none]\n}\n');
      const graph = await toFlowchart('the graph');
      ok(graph.includes('  end_["end"]') && graph.includes('  n2faCodes["2fa codes"]') && graph.includes('  listItem["List#lt;Item#gt;"]'), `the things, under names that a flowchart can read:\n${graph.join('\n')}`);
      ok(graph.includes('  end_ --> n2faCodes') && graph.includes('  listItem --- end_'), `the lines:\n${graph.join('\n')}`);
    });
    await check('a diagram of several kinds of thing is a flowchart, with its words and its dashes', async () => {
      await type('@startuml\n[Web] --> [API] : calls\ndatabase Orders\n[API] ..> Orders\n@enduml\n');
      expectLive('the components');
      const lines = await toFlowchart('the components');
      ok(lines.includes('  web -- "calls" --> api') && lines.includes('  api -.-> orders'), `the lines:\n${lines.join('\n')}`);
    });
    await check('a diagram with no components says so, and a Mermaid diagram is not offered it', async () => {
      await type('@startmindmap\n* Shop\n** Catalogue\n** Orders\n@endmindmap\n');
      expectLive('the mind map');
      clearToasts();
      await command('Convert to Mermaid');
      await said(/^This PlantUML diagram has no components and dependencies, which is what a flowchart of it would show$/);
      equal(chip(), 'PlantUML', 'the document after it');
      await type(FLOW);
      ok(!(await offers('Convert to Mermaid')), 'a Mermaid diagram is offered a conversion to Mermaid');
    });
  });

  // What 1,275 public files showed of Impact and Rules, each as a small file of its own here.
  const notesUnder = (id) => [...document.querySelectorAll(`#${id} > .cmp-note`)].map((p) => p.textContent);
  const closeRules = async () => { $('rules-close').click(); await until(() => !isOpen('modal-rules'), 'the window to close'); };
  test('Rules: what real files showed', {}, async (check) => {
    await ready();
    await check('a name with a comma or an arrow in it is written in quotes, and a rule that parts it says so', async () => {
      // A task of a process, a class with two types, a label with an arrow: names as files have them.
      await type('flowchart LR\n  copy["Copy, sign and scan"] --> file["File it"]\n  raw["Raw \u2192 ready"] --> file\n  pair["Pair of T1,T2"] --> copy\n');
      expectLive('the flowchart');
      await openRules();
      await writeRules('no: Copy, sign and scan -> File it\nno: "Copy, sign and scan" -> File it\nno: "Raw \u2192 ready" -> File it\nonly: "Copy, sign and scan" -> File it\nno: "Pair of T1,T2" ->> File it\nlayers: "Pair of T1,T2" > "Copy, sign and scan" > File it\n');
      equal(rulesShown().map(([text, state, rows]) => [state, rows.map(([what]) => what)]), [
        ['idle', []],
        ['broken', ['Copy, sign and scan \u2192 File it']],
        ['broken', ['Raw \u2192 ready \u2192 File it']],
        ['broken', ['Raw \u2192 ready \u2192 File it']],
        ['broken', ['Pair of T1,T2 \u2192 File it']],
        ['holds', []]
      ], 'what is found of each rule');
      equal(rulesNote('no: Copy, sign and scan -> File it'), '\u201cCopy\u201d and \u201csign and scan\u201d are of no component or group of this document. A name with a comma or an arrow in it is written in double quotes.', 'what the parted name is told');
      await closeRules();
    });
    await check('lines that lead from a component to itself, and things of one name, are said', async () => {
      await type('flowchart LR\n  a[Server] --> b[Server]\n  a --> db[(Store)]\n  db --> db\n  b --> db\n');
      await openRules();
      await writeRules('no cycles\n');
      equal([rulesSaid(), notesUnder('rules-result')], ['The document keeps to the rule.', ['2 lines of the document lead from a component back to itself, and are left out: what is followed leads from one component to another. 1 name is of more than one thing that no group tells apart: those are one component here, and each by itself as occurrences.']], 'what the window says');
      await closeRules();
      await openImpact();
      impPick('Store');
      equal([impRows('up').map(([name]) => name), notesUnder('imp-result').length], [['Server'], 1], 'what leads to the store, and the note under it');
      await closeImpact();
    });
    await check('a Compose file that closes a bracket under its key is read as it is drawn', async () => {
      await type('services:\n  web:\n    image: nginx\n    command: [\n      "start"\n    ]\n    depends_on: [db]\n  db:\n    image: postgres\n');
      expectLive('the Compose file');
      await openImpact();
      ok(/Docker Compose file \u00b7 2 components \u00b7 1 dependency$/.test($('imp-lead').textContent), `the window says ${show($('imp-lead').textContent)}`);
      await closeImpact();
    });
    await check('a state machine is its states, and its transitions with what sets them off', async () => {
      await type(['<?xml version="1.0" encoding="UTF-8"?>', '<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20161101">', '  <uml:Model xmi:id="m" name="Orders">',
        '    <packagedElement xmi:type="uml:StateMachine" xmi:id="life" name="Order lifecycle">', '      <region xmi:id="r" name="main">',
        '        <subvertex xmi:type="uml:Pseudostate" xmi:id="s0"/>', '        <subvertex xmi:type="uml:State" xmi:id="open" name="Open"/>', '        <subvertex xmi:type="uml:Pseudostate" xmi:id="check" kind="choice"/>',
        '        <subvertex xmi:type="uml:State" xmi:id="paid" name="Paid"/>', '        <subvertex xmi:type="uml:State" xmi:id="cancelled" name="Cancelled"/>', '        <subvertex xmi:type="uml:FinalState" xmi:id="end"/>',
        '        <transition xmi:id="t0" source="s0" target="open"/>', '        <transition xmi:id="t1" name="pay" source="open" target="check"/>', '        <transition xmi:id="t2" name="accepted" source="check" target="paid"/>',
        '        <transition xmi:id="t3" name="refused" source="check" target="open"/>', '        <transition xmi:id="t4" name="cancel" source="open" target="cancelled"/>', '        <transition xmi:id="t5" name="reopen" source="cancelled" target="open"/>',
        '        <transition xmi:id="t6" source="paid" target="end"/>', '      </region>', '    </packagedElement>', '  </uml:Model>', '</xmi:XMI>', ''].join('\n'));
      expectLive('the state machine');
      await openImpact();
      ok(/UML model \u00b7 3 components \u00b7 2 dependencies \(3 lines\)$/.test($('imp-lead').textContent), `the window says ${show($('imp-lead').textContent)}`);
      equal(impListed().map(([name, said]) => [name, said]), [['Cancelled', 'in Order lifecycle \u00b7 1 leads to it, it leads to 2'], ['Open', 'in Order lifecycle \u00b7 1 leads to it, it leads to 2'], ['Paid', 'in Order lifecycle \u00b7 2 lead to it']], 'the states, and what leads where');
      await closeImpact();
      await openRules();
      await writeRules('no cycles\nno: Paid ->> Open\n');
      equal(rulesShown().map(([text, state, rows]) => [state, rows.map(([what, more]) => [what, more])]), [['broken', [['Open \u2192 Cancelled \u2192 Open', 'a way round of 2 components']]], ['holds', []]], 'what is found of each rule');
      await closeRules();
    });
  });

  /* ============================================================
     PROFILE: a component across the files of a folder, and where the files differ
     ============================================================ */
  // A payment service as six files of one folder tell it: where it runs, in two environments,
  // what it is a part of, what it talks to, and its interface. A seventh has nothing of the kind.
  const STAGING_COMPOSE = 'services:\n  payment-service:\n    image: shop/payments:2.0\n    depends_on: [orders-db]\n  orders-db:\n    image: postgres:16\n';
  const paymentsFolder = () => diskFolder('payments', ...paymentsParts(diskFile('compose.staging.yaml', STAGING_COMPOSE)));
  // What the folder holds. `staging`: the Compose file of the second environment.
  const paymentsParts = (staging) => [
    diskFolder('deploy',
      diskFile('compose.yaml', 'services:\n  web:\n    image: shop/web:3.2\n    depends_on: [payment-service]\n  payment-service:\n    image: shop/payments:2.1\n    ports: ["8080:8080"]\n    depends_on: [orders-db, broker]\n  orders-db:\n    image: postgres:16\n  broker:\n    image: rabbitmq:3\n'),
      staging),
    diskFolder('logical', diskFile('landscape.mmd', 'flowchart LR\n  subgraph Payments\n    pay[Payment Service]\n    ledger[Ledger]\n  end\n  web[Web App] -->|queues payments| pay\n  pay -->|publishes events| broker[[Broker]]\n  pay --> db[(Orders DB)]\n  pay --> ledger\n')),
    diskFolder('c4', diskFile('workspace.dsl', 'workspace "Shop" {\n  model {\n    shop = softwareSystem "Shop" {\n      web = container "Web App" "The shop front" "React"\n      pay = container "Payment Service" "Takes payments" "Java"\n      db = container "Orders DB" "Orders and payments" "PostgreSQL"\n    }\n    web -> pay "Submits payments" "HTTPS"\n    pay -> db "Reads and writes" "JDBC"\n  }\n}\n')),
    diskFolder('flows', diskFile('pay.mmd', 'sequenceDiagram\n  participant W as Web App\n  participant P as Payment Service\n  participant B as Broker\n  W->>P: POST /payments\n  P-->>W: 201 Created\n  P-)B: PaymentAccepted\n'),
      diskFile('plan.mmd', 'gantt\n  title Plan\n  section A\n  Task :a1, 2026-01-01, 3d\n')),
    diskFolder('apis', diskFile('payments.yaml', 'openapi: 3.0.3\ninfo:\n  title: Payments API\n  version: "1.0"\ntags:\n  - name: Payment Service\npaths:\n  /payments:\n    post:\n      tags: [Payment Service]\n      operationId: submitPayment\n      responses:\n        "202":\n          description: Accepted\n          content:\n            application/json:\n              schema:\n                $ref: "#/components/schemas/Payment"\ncomponents:\n  schemas:\n    Payment:\n      type: object\n      properties:\n        id:\n          type: string\n'))];
  // What the window of the folder's components shows: its list, what it says first, the parts
  // of a profile, each row as its name, what is said of it and the way to where it is written,
  // and the findings of a class, each as its rows: the first says what it is of.
  const profRead = () => until(() => isOpen('modal-profile') && !/^Reading/.test($('prof-lead').textContent) && $('prof-lead').textContent, 'the files of the folder to be read', 90000);
  const profListed = () => [...document.querySelectorAll('#prof-list .imp-item')].map((item) => [item.querySelector('b').textContent, item.querySelector('i').textContent, item.classList.contains('is-current')]);
  const profSaid = () => { const p = document.querySelector('#prof-result .cmp-sum'); return p ? p.textContent : $('prof-result').textContent.trim(); };
  const profRow = (row) => { const way = row.querySelector('.cmp-line:not(.find-decide)'); return [row.querySelector('b').textContent, row.querySelector('i').textContent, way ? way.textContent : '']; };
  const profRows = (part) => [...document.querySelectorAll(`#prof-result [data-group="${part}"] > .cmp-row`)].map(profRow);
  const profFindings = (cls) => [...document.querySelectorAll(`#prof-result [data-group="${cls}"] .finding`)].map((finding) => [...finding.querySelectorAll('.cmp-row')].map(profRow));
  const profHeads = () => [...document.querySelectorAll('#prof-result .cmp-group h3')].map((head) => head.textContent.replace(/\s+/g, ' ').trim());
  const profChosen = () => document.querySelector('#prof-result .imp-chosen h3').textContent;
  const profPick = (name) => [...document.querySelectorAll('#prof-list .imp-item')].find((item) => item.querySelector('b').textContent === name).click();
  test('Folder: a component across its files, with what each of them says of it', {}, async (check) => {
    await ready();
    window.showDirectoryPicker = async () => paymentsFolder();
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    await check('every file that has components is read, and each component is listed with the files that have it, those of the most files first', async () => {
      $('fold-profile').click();
      await profRead();
      equal([$('prof-lead').textContent, isOpen('modal-folder')], ['payments \u00b7 6 files with components \u00b7 10 components', false], 'what the window says of the folder');
      equal(profListed().map(([name]) => name), ['The whole folder', 'Payment Service', 'Orders DB', 'Broker', 'Web App', 'Ledger', 'Payment', 'Payments', 'POST /payments', 'Shop', 'web'], 'the folder, and its components');
      equal(profListed().slice(0, 4), [['The whole folder', '6 findings', true], ['Payment Service', '6 files \u00b7 Structurizr, Compose, Mermaid, OpenAPI \u00b7 6 findings', false], ['Orders DB', '4 files \u00b7 Structurizr, Compose, Mermaid', false],
        ['Broker', '3 files \u00b7 Compose, Mermaid \u00b7 1 finding', false]], 'what is said of the first four');
      $('prof-close').click();
      await until(() => !isOpen('modal-profile'), 'the window to close');
    });
    await check('what the list of files was searched for is looked for, and the component of that name is shown', async () => {
      $('btn-folder').click();
      await folderRead();
      await searchFolder('payment service');
      $('fold-profile').click();
      await profRead();
      equal([$('prof-search').value, profListed()], ['payment service', [['Payment Service', '6 files \u00b7 Structurizr, Compose, Mermaid, OpenAPI \u00b7 6 findings', true]]], 'the search, and what it leaves');
      equal([profChosen(), profSaid()], ['Payment Service', 'In 6 of the 6 files that were read, also written payment-service. Over all of them it leads to 3 components, and 2 lead to it. '
        + 'The files differ about it in 6 places: 2 contradictions, 1 to interpret, 1 at another level of detail and 2 of missing evidence.'], 'the profile, and what it says first');
      equal(profHeads(), ['Contradictions 2', 'To interpret 1', 'At another level of detail 1', 'Missing evidence 2', 'Where it is 5', 'It leads to 3', 'Leads to it 2', 'Its interface 1', 'What the files say of it 5', 'A group of this name 1'], 'its parts');
    });
    await check('where it is: the file, as what, in which group, and the line', async () => {
      equal(profRows('places'), [['c4/workspace.dsl', 'Structurizr \u00b7 container \u00b7 in Shop', 'line 5'], ['deploy/compose.staging.yaml', 'Compose \u00b7 as payment-service \u00b7 service', 'line 2'],
        ['deploy/compose.yaml', 'Compose \u00b7 as payment-service \u00b7 service', 'line 5'], ['flows/pay.mmd', 'Mermaid', 'open'], ['logical/landscape.mmd', 'Mermaid \u00b7 square \u00b7 in Payments', 'open']], 'the five files that have it as a component');
      equal(profRows('groups'), [['apis/payments.yaml', 'OpenAPI \u00b7 holds 1 component: POST /payments', 'open']], 'and the one that has it as a group: the tag of an API');
    });
    await check('what it leads to and what leads to it, file by file, with what each line says', async () => {
      equal(profRows('down'), [
        ['Broker', 'deploy/compose.yaml \u00b7 as broker', 'line 8'], ['Broker', 'flows/pay.mmd \u00b7 \u201cPaymentAccepted\u201d \u00b7 asynchronous', 'open'], ['Broker', 'logical/landscape.mmd \u00b7 \u201cpublishes events\u201d \u00b7 asynchronous', 'open'],
        ['Ledger', 'logical/landscape.mmd', 'open'],
        ['Orders DB', 'c4/workspace.dsl \u00b7 \u201cReads and writes [JDBC]\u201d \u00b7 synchronous', 'line 9'], ['Orders DB', 'deploy/compose.staging.yaml \u00b7 as orders-db', 'line 4'], ['Orders DB', 'deploy/compose.yaml \u00b7 as orders-db', 'line 8'], ['Orders DB', 'logical/landscape.mmd', 'open']
      ], 'what it leads to');
      equal(profRows('up'), [['web', 'deploy/compose.yaml', 'line 4'], ['Web App', 'c4/workspace.dsl \u00b7 \u201cSubmits payments [HTTPS]\u201d \u00b7 synchronous', 'line 8'],
        ['Web App', 'flows/pay.mmd \u00b7 \u201cPOST /payments\u201d \u00b7 synchronous', 'open'], ['Web App', 'logical/landscape.mmd \u00b7 \u201cqueues payments\u201d \u00b7 asynchronous', 'open']], 'what leads to it: a name that one file writes another way is another component');
      equal(profRows('asked'), [['POST /payments', 'apis/payments.yaml \u00b7 submitPayment \u00b7 answers 202', 'line 9'], ['POST /payments', 'flows/pay.mmd \u00b7 from Web App \u00b7 synchronous \u00b7 answered \u201c201 Created\u201d', 'open']],
        'its interface: the operation that an API description has under its name, and the call that a sequence draws, with its answer');
    });
    await check('what the files state of it, and what is said of the folder under it', async () => {
      equal(profRows('facts'), [['description: Takes payments', 'c4/workspace.dsl', 'open'], ['image: shop/payments:2.0', 'deploy/compose.staging.yaml', 'line 3'], ['image: shop/payments:2.1', 'deploy/compose.yaml', 'line 6'],
        ['port: 8080:8080', 'deploy/compose.yaml', 'line 7'], ['technology: Java', 'c4/workspace.dsl', 'open']], 'what three of the files state');
      equal(notesUnder('prof-result'), ['1 file of the folder has no components to list, as a Gantt chart has none.',
        'A component is the same in two files where its name is, whatever its case and punctuation. One that a file calls by another name is another component here, until the two names are said to be one. '
        + 'A finding says where files differ in what they state: a file that says nothing of a thing does not deny it.'], 'the notes');
      const copy = await output(() => $('prof-copy').click(), 'the copy');
      ok(copy.text.startsWith('# Payment Service in payments\n') && copy.text.includes('| Orders DB | deploy/compose.yaml, line 8 | as orders-db |') && copy.text.includes('| image: shop/payments:2.1 | deploy/compose.yaml, line 6 |')
        && copy.text.includes('| Payment Service: image | Contradictions: The files state it, and not the same. | deploy/compose.staging.yaml, line 3 | shop/payments:2.0 |'), `the profile as Markdown is ${show(copy.text.slice(0, 1400))}`);
    });
  });

  test('Folder: where its files differ, as contradictions, things to interpret, other levels of detail and missing evidence', {}, async (check) => {
    await ready();
    window.showDirectoryPicker = async () => paymentsFolder();
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    $('fold-profile').click();
    await profRead();
    await check('the folder as a whole says in how many places its files differ, class by class', async () => {
      equal([profChosen(), profSaid(), profHeads()], ['payments', 'The files of the folder differ in 6 places: 2 contradictions, 1 to interpret, 1 at another level of detail and 2 of missing evidence. Choose a component for what every file says of it.',
        ['Contradictions 2', 'To interpret 1', 'At another level of detail 1', 'Missing evidence 2']], 'what it says first, and the classes');
    });
    await check('a contradiction is two files of one notation that state a thing, and not the same: each with its line', async () => {
      equal(profFindings('contradiction')[0], [['Payment Service: image', 'The files state it, and not the same.', ''], ['deploy/compose.staging.yaml', 'shop/payments:2.0', 'line 3'], ['deploy/compose.yaml', 'shop/payments:2.1', 'line 6']], 'the image, in the two Compose files');
    });
    await check('so is an answer that a sequence draws for an operation, and that its API description does not have for when it goes well', async () => {
      equal(profFindings('contradiction')[1], [['POST /payments: answered 201', 'The API description says that it answers 202 when it goes well, and a sequence draws 201.', ''], ['apis/payments.yaml', 'answers 202', 'line 13'],
        ['flows/pay.mmd', 'Web App \u2192 Payment Service: \u201cPOST /payments\u201d, answered \u201c201 Created\u201d', 'open']], 'the description says 202, and the sequence 201');
    });
    await check('where allograph went by the words on a line, what differs is to interpret, and no contradiction', async () => {
      equal(profFindings('interpret'), [[['Web App \u2192 Payment Service: waited for, or not', 'One file has the one wait for the other and another has it not, and allograph went by the words on a line for one of the two.', ''],
        ['c4/workspace.dsl', 'synchronous \u00b7 going by the words on the line \u00b7 \u201cSubmits payments [HTTPS]\u201d', 'line 8'], ['flows/pay.mmd', 'synchronous \u00b7 as the notation says \u00b7 \u201cPOST /payments\u201d', 'open'],
        ['logical/landscape.mmd', 'asynchronous \u00b7 going by the words on the line \u00b7 \u201cqueues payments\u201d', 'open']]], 'a call that is waited for in two files, and queued in a third');
    });
    await check('a name that is a component in one file and a group in another is the same thing at two levels of detail', async () => {
      const [level] = profFindings('level');
      equal([level[0], level.length, level[level.length - 1]], [['Payment Service: a whole, or its parts', '5 files have it as one component, and 1 as a group of others.', ''], 7, ['apis/payments.yaml', 'a group of 1 component: POST /payments', 'open']], 'the service, and the tag of its API');
    });
    await check('a file that shows what a component leads to, and not this, is missing evidence: it is silent, and does not deny', async () => {
      // The sequence has the service lead to the broker alone, and is no file that lacks the others: it shows one course of events.
      equal(profFindings('missing').map(([head]) => head.slice(0, 2)), [['Payment Service \u2192 Broker', '3 files state it \u00b7 2 have no Broker'], ['Payment Service \u2192 Ledger', '1 file states it \u00b7 3 have no Ledger']],
        'the two dependencies that a file which shows what the service leads to does not have');
      equal(profFindings('missing')[0].slice(1), [['deploy/compose.yaml', 'Payment Service \u2192 Broker', 'line 8'], ['flows/pay.mmd', 'Payment Service \u2192 Broker \u00b7 \u201cPaymentAccepted\u201d \u00b7 asynchronous', 'open'],
        ['logical/landscape.mmd', 'Payment Service \u2192 Broker \u00b7 \u201cpublishes events\u201d \u00b7 asynchronous', 'open'], ['c4/workspace.dsl', 'shows what Payment Service leads to, and has no Broker', 'open'],
        ['deploy/compose.staging.yaml', 'shows what Payment Service leads to, and has no Broker', 'open']], 'the broker: three files state it, and two that show what the service leads to have none');
      const copy = await output(() => $('prof-copy').click(), 'the copy');
      ok(copy.text.startsWith('# payments\n') && copy.text.includes('| Payment Service \u2192 Broker | Missing evidence: 3 files state it \u00b7 2 have no Broker | deploy/compose.yaml, line 8 | Payment Service \u2192 Broker |'), `the findings as Markdown are ${show(copy.text.slice(0, 1400))}`);
    });
    await check('a component lists the findings that are about it, a row names another component, and a row leads to the line of its file', async () => {
      profPick('Broker');
      equal([profChosen(), profHeads().slice(0, 2), profFindings('missing').map(([head]) => head[0])], ['Broker', ['Missing evidence 1', 'Where it is 3'], ['Payment Service \u2192 Broker']], 'the broker, and the one finding about it');
      equal(profRows('places').map(([file, said, line]) => [file, line]), [['deploy/compose.yaml', 'line 11'], ['flows/pay.mmd', 'open'], ['logical/landscape.mmd', 'open']], 'where it is');
      profPick('Orders DB');
      equal([profChosen(), profHeads()], ['Orders DB', ['Where it is 4', 'Leads to it 1', 'What the files say of it 4']], 'the database, about which no file differs');
      [...document.querySelectorAll('#prof-result [data-group="up"] .imp-name')].find((button) => button.textContent === 'Payment Service').click();
      equal(profChosen(), 'Payment Service', 'the component that a row names');
      profPick('The whole folder');
      equal([profChosen(), profListed()[0]], ['payments', ['The whole folder', '6 findings', true]], 'and the folder again');
      profPick('Orders DB');
      [...document.querySelectorAll('#prof-result [data-group="places"] .cmp-line')].find((button) => button.textContent === 'line 9').click();
      await until(() => !isOpen('modal-profile') && docName() === 'compose.yaml' && isSettled(), 'the Compose file to open', 60000);
      equal([docName(), source().slice(0, $('code').selectionStart).split('\n').length, selected().trim().split(/[:\s]/)[0]], ['compose.yaml', 9, 'orders-db'], 'the file, the line, and what is selected in it');
    });
  });

  const DECISIONS_KEY = 'allograph_decisions_v1';
  // A folder that the browser gave a way into: allograph may ask it for a file, and make one in it.
  function writableFolder(name, ...inside) {
    const made = [];
    return {
      kind: 'directory', name, made,
      entries: async function* entries() { for (const one of [...inside, ...made]) yield [(one.handle || one).name, one.handle || one]; },
      getFileHandle: async (fileName, options = {}) => {
        const had = [...inside, ...made].find((one) => one.handle && one.handle.name === fileName);
        if (had) return had.handle;
        if (!options.create) throw new DOMException('A requested file or directory could not be found.', 'NotFoundError');
        made.push(diskFile(fileName, ''));
        return made[made.length - 1].handle;
      }
    };
  }
  // A finding by what it is of, the choices of the form that decides it, and deciding it.
  const profFinding = (title) => [...document.querySelectorAll('#prof-result .finding')].find((one) => one.querySelector('.find-head b').textContent === title);
  const profChoice = (radio) => radio.parentElement.textContent.trim();
  async function profForm(title) {
    profFinding(title).querySelector('.find-decide').click();
    return until(() => document.querySelector('#prof-result .find-form'), 'the form of the decision');
  }
  const profDecided = () => until(() => !document.querySelector('#prof-result .find-form'), 'the decision to be taken');
  async function profDecide(title, pick, why) {
    const form = await profForm(title);
    const choices = [...form.querySelectorAll('input[name="verdict"]')];
    choices.find((radio) => profChoice(radio) === pick).click();
    form.elements.why.value = why;
    form.requestSubmit();
    await profDecided();
    return choices.map(profChoice);
  }
  const closeProfile = async () => { $('prof-close').click(); await until(() => !isOpen('modal-profile'), 'the window to close'); };
  test('Folder: of a finding, which file is right and why, kept beside the files and saved as a report', {}, async (check) => {
    await ready();
    localStorage.removeItem(DECISIONS_KEY);
    const staging = diskFile('compose.staging.yaml', STAGING_COMPOSE);
    const top = writableFolder('engagement', ...paymentsParts(staging));
    // Opens a folder as the picker hands it over, and the window of its components.
    const openIt = async (folder) => {
      window.showDirectoryPicker = async () => folder;
      key('o', { altKey: true, code: 'KeyO' });
      await folderRead();
      $('fold-profile').click();
      await profRead();
    };
    const IMAGE = ['Payment Service: image', 'deploy/compose.yaml is right: Production runs 2.1, and staging is a release behind'];
    const CALL = ['Web App \u2192 Payment Service: waited for, or not', 'The files do not disagree: The call is waited for, and the work behind it is queued'];
    await openIt(top);
    await check('a finding is decided by the file that is right about it, and why: it stands with the settled ones, and that file is marked', async () => {
      equal([$('prof-decisions').disabled, $('prof-report').disabled, profHeads().length], [true, false, 4], 'nothing is decided yet');
      const choices = await profDecide(IMAGE[0], 'deploy/compose.yaml is right', 'Production runs 2.1, and staging is a release behind');
      equal(choices, ['deploy/compose.staging.yaml is right', 'deploy/compose.yaml is right', 'The files do not disagree'], 'what can be decided of it');
      equal([profSaid(), profHeads()], ['The files of the folder differ in 5 places: 1 contradiction, 1 to interpret, 1 at another level of detail and 2 of missing evidence. 1 more is settled. Choose a component for what every file says of it.',
        ['Contradictions 1', 'To interpret 1', 'At another level of detail 1', 'Missing evidence 2', 'Settled 1']], 'what the folder says, and its parts');
      equal(profFindings('settled'), [[[...IMAGE, ''], ['deploy/compose.staging.yaml', 'shop/payments:2.0', 'line 3'], ['deploy/compose.yaml', 'shop/payments:2.1 \u00b7 taken as right', 'line 6']]], 'the settled finding');
      equal([...profFinding(IMAGE[0]).querySelectorAll('.find-row.is-right b')].map((b) => b.textContent), ['deploy/compose.yaml'], 'the file that is right is marked');
      equal(profListed().slice(0, 3).map(([name, said]) => [name, said]), [['The whole folder', '5 findings \u00b7 1 settled'], ['Payment Service', '6 files \u00b7 Structurizr, Compose, Mermaid, OpenAPI \u00b7 5 findings \u00b7 1 settled'],
        ['Orders DB', '4 files \u00b7 Structurizr, Compose, Mermaid']], 'the list counts what is open, and what is settled');
    });
    await check('files that differ and do not disagree are settled as that, and a decision that is not chosen is not kept', async () => {
      const form = await profForm(CALL[0]);
      clearToasts();
      form.requestSubmit();
      await said(/^Choose the file that is right, or that the files do not disagree$/);
      form.querySelector('[data-cancel]').click();
      await profDecided();
      equal(profHeads().slice(0, 2), ['Contradictions 1', 'To interpret 1'], 'nothing was decided');
      await profDecide(CALL[0], 'The files do not disagree', '  The call is waited for,   and the work behind it is queued ');
      equal([profHeads(), profFindings('settled').map(([head]) => head.slice(0, 2))], [['Contradictions 1', 'At another level of detail 1', 'Missing evidence 2', 'Settled 2'], [IMAGE, CALL]], 'the two that are settled');
      profPick('Web App');
      equal([profChosen(), profSaid(), profHeads().slice(0, 2)], ['Web App', 'In 3 of the 6 files that were read. Over all of them it leads to 1 component, and none leads to it. The files differ about it in 1 place, and it is settled.', ['Settled 1', 'Where it is 3']], 'a component says so of its own');
      profPick('The whole folder');
      const copy = await output(() => $('prof-copy').click(), 'the copy');
      ok(copy.text.includes('## Settled\n\n| Finding | What was decided | When |\n') && /\n\| Payment Service: image \| deploy\/compose\.yaml is right: Production runs 2\.1, and staging is a release behind \| \d{4}-\d\d-\d\d \|\n/.test(copy.text)
        && !copy.text.includes('| Payment Service: image | Contradictions'), `the findings as Markdown are ${show(copy.text.slice(0, 1600))}`);
    });
    await check('what was decided is saved to a file beside the files of the folder, as text to read', async () => {
      equal([$('prof-decisions').disabled, $('prof-lead').textContent], [false, 'engagement \u00b7 6 files with components \u00b7 10 components \u00b7 what was decided is not saved beside the files yet'], 'there is something to save');
      clearToasts();
      $('prof-decisions').click();
      await said(/^Saved allograph\.decisions\.json in engagement$/);
      const held = JSON.parse(top.made[0].text());
      equal([top.made.map((file) => file.handle.name), held.allograph, held.folder, held.decisions.map((one) => [one.finding, one.verdict, one.source || '', one.why])],
        [['allograph.decisions.json'], 'decisions', 'engagement', [['Payment Service: image', 'source', 'deploy/compose.yaml', 'Production runs 2.1, and staging is a release behind'],
          ['Web App \u2192 Payment Service: waited for, or not', 'none', '', 'The call is waited for, and the work behind it is queued']]], 'the file, and what it holds');
      ok(held.decisions.every((one) => /^\d{4}-\d\d-\d\dT/.test(one.decided) && /^[0-9a-f]{8}$/.test(one.evidence)), `each says when, and of what the files said: ${show(top.made[0].text())}`);
      equal([$('prof-decisions').disabled, $('prof-lead').textContent], [true, 'engagement \u00b7 6 files with components \u00b7 10 components'], 'and nothing is left to save');
    });
    await check('the report is one page: what is open, what is settled, and the files that were read', async () => {
      const file = await output(() => $('prof-report').click(), 'the report');
      const page = new DOMParser().parseFromString(file.text, 'text/html');
      equal([file.name, page.title, saidOf(page, 'h1'), saidOf(page, '.sum')], ['engagement-reconciliation.html', 'Reconciliation: engagement', ['engagement'],
        ['The files of the folder differ in 4 places: 1 contradiction, 1 at another level of detail and 2 of missing evidence. 2 more are settled.']], 'the page');
      equal([partsOf(page, '.tile'), saidOf(page, 'h2')], [[['4', 'places in which the files differ'], ['1', 'contradiction'], ['2', 'settled']],
        ['Contradictions 1', 'At another level of detail 1', 'Missing evidence 2', 'Settled 2', 'The files 6', 'To read it rightly']], 'the tiles, and its parts');
      equal([...page.querySelectorAll('#contradiction .rule')].map((rule) => [textOf(rule.querySelector('b')), textOf(rule.querySelector('.state')), textOf(rule.querySelector('p'))]),
        [['POST /payments: answered 201', 'Contradictions', 'The API description says that it answers 202 when it goes well, and a sequence draws 201.']], 'the contradiction that is open');
      const first = page.querySelector('#settled .rule');
      equal([textOf(first.querySelector('b')), /^Settled \d{4}-\d\d-\d\d$/.test(textOf(first.querySelector('.state'))), textOf(first.querySelector('p')), [...first.querySelectorAll('tbody tr')].map((row) => [...row.children].map(textOf))],
        [IMAGE[0], true, IMAGE[1], [['deploy/compose.staging.yaml', 'shop/payments:2.0', 'line 3'], ['deploy/compose.yaml Right', 'shop/payments:2.1', 'line 6']]], 'a settled finding, with the file that is right');
      equal([...page.querySelectorAll('#missing .rule')].map((rule) => [textOf(rule.querySelector('b')), textOf(rule.querySelector('.state'))]),
        [['Payment Service \u2192 Broker', 'Missing evidence'], ['Payment Service \u2192 Ledger', 'Missing evidence']], 'the open ones, class by class');
      ok(rowsOf(page, '#files').some((row) => row.join(' | ') === 'deploy/compose.yaml | Docker Compose file | 4 components, 3 dependencies'), `the files are ${show(rowsOf(page, '#files'))}`);
      ok(!page.querySelector('script, link, img, iframe') && !/https?:\/\//.test(file.text), 'nothing in it is loaded or run');
    });
    await check('the file says it when the folder is opened again, and a decision can be taken back', async () => {
      await closeProfile();
      localStorage.removeItem(DECISIONS_KEY);   // as in another browser: the file alone says it
      await openIt(top);
      equal([profHeads(), $('prof-decisions').disabled, $('prof-lead').textContent], [['Contradictions 1', 'At another level of detail 1', 'Missing evidence 2', 'Settled 2'], true, 'engagement \u00b7 6 files with components \u00b7 10 components'], 'read from the file, which is no file of the architecture');
      const form = await profForm(CALL[0]);
      equal([profChoice(form.querySelector('input[name="verdict"]:checked')), form.elements.why.value], ['The files do not disagree', 'The call is waited for, and the work behind it is queued'], 'the form says what was decided');
      form.querySelector('[data-undo]').click();
      await profDecided();
      equal([profHeads(), $('prof-decisions').disabled], [['Contradictions 1', 'To interpret 1', 'At another level of detail 1', 'Missing evidence 2', 'Settled 1'], false], 'open again, and to be saved');
    });
    await check('a decision holds for what the files said: when one says something else, the finding is open again, with what was decided of it', async () => {
      await closeProfile();
      staging.change(STAGING_COMPOSE.replace('payments:2.0', 'payments:2.2'));
      await openIt(top);
      equal(profHeads(), ['Contradictions 2', 'To interpret 1', 'At another level of detail 1', 'Missing evidence 2'], 'the contradiction is open again, and what was taken back and not saved stays taken back');
      equal([...document.querySelectorAll('#prof-result .find-old')].map((note) => note.textContent), [`Decided before, and the files say something else of it since: ${IMAGE[1]}`], 'with what was decided of it before');
      equal(profFindings('contradiction')[0].slice(1), [['deploy/compose.staging.yaml', 'shop/payments:2.2', 'line 3'], ['deploy/compose.yaml', 'shop/payments:2.1', 'line 6']], 'and what the files say now');
    });
    await check('where the browser gave no way into the folder, the file is handed over to put there', async () => {
      await closeProfile();
      await openIt(diskFolder('handed', ...paymentsParts(diskFile('compose.staging.yaml', STAGING_COMPOSE))));
      equal(profHeads(), ['Contradictions 2', 'To interpret 1', 'At another level of detail 1', 'Missing evidence 2'], 'another folder has decisions of its own: none');
      await profDecide(IMAGE[0], 'deploy/compose.staging.yaml is right', '');
      equal(profFindings('settled')[0][0], [IMAGE[0], 'deploy/compose.staging.yaml is right', ''], 'a decision with no reason given');
      const file = await output(() => $('prof-decisions').click(), 'the file of the decisions');
      equal([file.name, JSON.parse(file.text).decisions.map((one) => [one.finding, one.source, one.why]), $('prof-decisions').disabled], ['allograph.decisions.json', [[IMAGE[0], 'deploy/compose.staging.yaml', '']], true], 'the file, as a download');
      await closeProfile();
    });
    localStorage.removeItem(DECISIONS_KEY);
  });

  // An interface as two API descriptions state it, and as four sequences draw it, in three
  // notations. One description names who is called by a tag, the other by its title.
  const interfacesFolder = () => diskFolder('interfaces',
    diskFolder('apis',
      diskFile('payments.yaml', 'openapi: 3.0.3\ninfo:\n  title: Payments API\n  version: "1.0"\nservers:\n  - url: https://shop.example/api/v1\npaths:\n  /payments:\n    post:\n      tags: [Payment Service]\n      operationId: submitPayment\n      responses:\n        "202":\n          description: Accepted\n  /payments/{paymentId}:\n    get:\n      tags: [Payment Service]\n      operationId: readPayment\n      responses:\n        "200":\n          description: The payment\n        "404":\n          description: No such payment\n'),
      diskFile('ledger.yaml', 'openapi: 3.0.3\ninfo:\n  title: Ledger\n  version: "1.0"\npaths:\n  /entries:\n    post:\n      operationId: book\n      responses:\n        "201":\n          description: Booked\n        default:\n          description: Anything else\n    get:\n      operationId: list\n      responses:\n        "2XX":\n          description: The entries\n')),
    diskFolder('flows',
      diskFile('pay.mmd', 'sequenceDiagram\n  participant W as Web App\n  participant G as Gateway\n  participant P as Payment Service\n  participant L as Ledger\n  W->>G: POST /payments\n  G->>P: POST /api/v1/payments\n  P->>L: POST /entries\n  L-->>P: 200 OK\n  P-->>G: 201 Created\n  G-->>W: 201 Created\n'),
      diskFile('read.mmd', 'sequenceDiagram\n  participant W as Web App\n  participant P as Payment Service\n  participant L as Ledger\n  W->>P: GET /payments/42\n  P->>L: GET /entries?payment=42\n  L-->>P: 206 Partial Content\n  P-->>W: 200 OK\n  W->>P: GET /payments/43\n  P-->>W: 500 Internal Server Error\n  W->>P: DELETE /payments/42\n  P-->>W: 204 No Content\n  W->>P: Are you there?\n  P-->>W: took 250 ms\n'),
      diskFile('retry.puml', '@startuml\nparticipant "Web App" as W\nparticipant "Payment Service" as P\nW -> P: POST /payments\nP --> W: 200 OK\n@enduml\n'),
      diskFile('lost.d2', 'shape: sequence_diagram\nw: Web App\np: Payment Service\nw -> p: GET /payments/7\np -> w: 404 Not Found {\n  style.stroke-dash: 3\n}\n')));
  test('Folder: what an operation answers with, in its API description and in the sequences that call it', {}, async (check) => {
    await ready();
    localStorage.removeItem(DECISIONS_KEY);
    window.showDirectoryPicker = async () => interfacesFolder();
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    $('fold-profile').click();
    await profRead();
    const DIFFERS = (code) => `The API description says that it answers 202 when it goes well, and a sequence draws ${code}.`;
    await check('an answer for when it goes well that the description does not have is a contradiction, where the description names who is called: in a Mermaid and in a PlantUML sequence', async () => {
      equal([$('prof-lead').textContent, profSaid(), profHeads()], ['interfaces \u00b7 6 files with components \u00b7 8 components',
        'The files of the folder differ in 6 places: 2 contradictions, 1 to interpret, 1 at another level of detail and 2 of missing evidence. Choose a component for what every file says of it.',
        ['Contradictions 2', 'To interpret 1', 'At another level of detail 1', 'Missing evidence 2']], 'what the folder says');
      equal(profFindings('contradiction'), [
        [['POST /payments: answered 200', DIFFERS(200), ''], ['apis/payments.yaml', 'answers 202', 'line 13'], ['flows/retry.puml', 'Web App \u2192 Payment Service: \u201cPOST /payments\u201d, answered \u201c200 OK\u201d', 'open']],
        [['POST /payments: answered 201', DIFFERS(201), ''], ['apis/payments.yaml', 'answers 202', 'line 13'], ['flows/pay.mmd', 'Gateway \u2192 Payment Service: \u201cPOST /api/v1/payments\u201d, answered \u201c201 Created\u201d', 'open']]
      ], 'the two answers that the description does not have: a path is taken with what the description says its paths begin with');
    });
    await check('where the description does not name who is called, the message is taken for the operation by its method and path: that is to interpret', async () => {
      equal(profFindings('interpret'), [[['POST /payments, asked of Gateway: answered 201', `${DIFFERS(201)} allograph took the message for the operation by its method and path: the description does not name Gateway.`, ''],
        ['apis/payments.yaml', 'answers 202', 'line 13'], ['flows/pay.mmd', 'Web App \u2192 Gateway: \u201cPOST /payments\u201d, answered \u201c201 Created\u201d', 'open']]], 'the same operation, asked of a gateway before it');
    });
    await check('an answer of another kind that the description lacks is missing evidence, and so is a call that it has no operation for', async () => {
      equal(profFindings('missing'), [
        [['GET /payments/{paymentId}: answered 500', 'A sequence draws this answer, and the API description does not list it. A description need not list every answer.', ''], ['apis/payments.yaml', 'answers 200, 404', 'line 20'],
          ['flows/read.mmd', 'Web App \u2192 Payment Service: \u201cGET /payments/43\u201d, answered \u201c500 Internal Server Error\u201d', 'open']],
        [['Payment Service: DELETE /payments/42', 'A sequence has it called, and the API description of Payment Service has no such operation.', ''], ['flows/read.mmd', 'Web App \u2192 Payment Service: \u201cDELETE /payments/42\u201d', 'open'],
          ['apis/payments.yaml', 'describes Payment Service, and has no DELETE /payments/42', 'open']]
      ], 'an error that is not listed, and an operation that is not there');
    });
    await check('an answer that the description lists is no finding: by its code, by its range or as default. Neither are words that are no status code', async () => {
      // Not found: 200 and 404 of the payment that is read, 206 of a 2XX, 200 where there is a default, and "took 250 ms".
      equal([...document.querySelectorAll('#prof-result .find-head b')].map((b) => b.textContent), ['POST /payments: answered 200', 'POST /payments: answered 201', 'POST /payments, asked of Gateway: answered 201',
        'Payment Service: a whole, or its parts', 'GET /payments/{paymentId}: answered 500', 'Payment Service: DELETE /payments/42'], 'the six findings, and no other: a sequence that does not show a line is no file that lacks it');
    });
    await check('a component has its interface: the operations under its name, and what sequences ask of it, each with its answer and the operation it was taken for', async () => {
      profPick('Payment Service');
      const READ = ' \u00b7 the operation GET /payments/{paymentId} of apis/payments.yaml';
      equal([profHeads().slice(-2), profRows('asked')], [['Its interface 8', 'A group of this name 1'], [
        ['Are you there?', 'flows/read.mmd \u00b7 from Web App \u00b7 synchronous \u00b7 answered \u201ctook 250 ms\u201d', 'open'],
        ['DELETE /payments/42', 'flows/read.mmd \u00b7 from Web App \u00b7 synchronous \u00b7 answered \u201c204 No Content\u201d', 'open'],
        ['GET /payments/{paymentId}', 'apis/payments.yaml \u00b7 readPayment \u00b7 answers 200, 404', 'line 16'],
        ['GET /payments/7', `flows/lost.d2 \u00b7 from Web App \u00b7 answered \u201c404 Not Found\u201d${READ}`, 'open'],
        ['GET /payments/42', `flows/read.mmd \u00b7 from Web App \u00b7 synchronous \u00b7 answered \u201c200 OK\u201d${READ}`, 'open'],
        ['GET /payments/43', `flows/read.mmd \u00b7 from Web App \u00b7 synchronous \u00b7 answered \u201c500 Internal Server Error\u201d${READ}`, 'open'],
        ['POST /api/v1/payments', 'flows/pay.mmd \u00b7 from Gateway \u00b7 synchronous \u00b7 answered \u201c201 Created\u201d \u00b7 the operation POST /payments of apis/payments.yaml', 'open'],
        ['POST /payments', 'apis/payments.yaml \u00b7 submitPayment \u00b7 answers 202', 'line 9'],
        ['POST /payments', 'flows/retry.puml \u00b7 from Web App \u00b7 synchronous \u00b7 answered \u201c200 OK\u201d', 'open']
      ]], 'the service, by the tag of its operations: an answer is that of the latest call that has none yet, in a D2 sequence as well');
      profPick('Ledger');
      equal([profHeads(), profRows('asked')], [['Where it is 2', 'Leads to it 1', 'Its interface 3'], [
        ['GET /entries', 'apis/ledger.yaml \u00b7 list \u00b7 answers 2XX', 'line 14'],
        ['GET /entries?payment=42', 'flows/read.mmd \u00b7 from Payment Service \u00b7 synchronous \u00b7 answered \u201c206 Partial Content\u201d \u00b7 the operation GET /entries of apis/ledger.yaml', 'open'],
        ['POST /entries', 'apis/ledger.yaml \u00b7 book \u00b7 answers 201, default', 'line 7'],
        ['POST /entries', 'flows/pay.mmd \u00b7 from Payment Service \u00b7 synchronous \u00b7 answered \u201c200 OK\u201d', 'open']
      ]], 'the ledger, by the title of its API, with nothing that differs');
      [...document.querySelectorAll('#prof-result [data-group="asked"] .imp-name')].find((button) => button.textContent === 'POST /entries').click();
      equal([profChosen(), profRows('facts')], ['POST /entries', [['answers: 201', 'apis/ledger.yaml', 'line 10'], ['answers: default', 'apis/ledger.yaml', 'line 12'], ['operation id: book', 'apis/ledger.yaml', 'line 8']]],
        'an operation of the interface leads to what its description says of it');
    });
    await closeProfile();
  });

  /* What the folders of thirteen real projects showed, each in a file of this one: a sequence
     as real ones are written, two API descriptions that name who they are of in their titles,
     two Compose files of which one is there to be filled in, and two sketches of one class. */
  const lessonsFolder = () => diskFolder('lessons',
    diskFolder('apis',
      diskFile('shop.yaml', 'openapi: 3.0.3\ninfo:\n  title: Shop Payment Service API\n  version: "1.0"\npaths:\n  /payments/{paymentId}:\n    put:\n      operationId: changePayment\n      responses:\n        "200":\n          description: Changed\n  /health:\n    get:\n      operationId: shopHealth\n      responses:\n        "200":\n          description: Up\ncomponents:\n  schemas:\n    Payment:\n      type: object\n      required: [id]\n      properties:\n        id:\n          type: string\n'),
      diskFile('ledger.yaml', 'openapi: 3.0.3\ninfo:\n  title: Ledger API\n  version: "1.0"\npaths:\n  /entries:\n    post:\n      operationId: book\n      responses:\n        "201":\n          description: Booked\n  /health:\n    get:\n      operationId: ledgerHealth\n      responses:\n        "200":\n          description: Up\ncomponents:\n  schemas:\n    Payment:\n      type: object\n      properties:\n        id:\n          type: integer\n')),
    diskFolder('deploy',
      diskFile('compose.yaml', 'services:\n  payment-service:\n    image: shop/payments:2.1\n    depends_on: [ledger]\n  ledger:\n    image: shop/ledger:1.4\n'),
      diskFile('compose.extras.yaml', '# Extras: add services of your own here.\n#\n# services:\n#   my-backend:\n#     image: vendor/backend:latest\n')),
    // A theme from an address, numbers in a form that the engine refuses, a line that goes on
    // in the next, a value in pointed brackets, and answers with a word before the code.
    diskFolder('flows', diskFile('pay.puml', '@startuml\n!include https://example.invalid/themes/house-theme.puml\nautonumber 1 "<b>PAY-#</b>"\nparticipant "Web App" as W\nparticipant "Payment Service" as P\nparticipant "Ledger" as L\nW -> P: PUT /payments/<id>\\n\\\n  Idempotency-Key: abc\nP -> L: POST /entries\nL --> P: return 200\nP --> W: HTTP 201 (Created)\n@enduml\n')),
    diskFolder('logical',
      diskFile('landscape.mmd', 'flowchart LR\n  web[Web App] --> pay[Payment Service]\n  pay --> ledger[Ledger]\n  pay --> broker[[Broker]]\n'),
      diskFile('model.puml', '@startuml\nclass Receipt {\n  number : String\n  total\n}\n@enduml\n'),
      diskFile('sketch.puml', '@startuml\nclass Receipt {\n  number\n  total : Money\n}\n@enduml\n')));
  test('Folder: what the folders of real projects showed', {}, async (check) => {
    await ready();
    localStorage.removeItem(DECISIONS_KEY);
    window.showDirectoryPicker = async () => lessonsFolder();
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    $('fold-profile').click();
    await profRead();
    await check('a sequence is read as real ones are written: with a theme from an address, numbered messages and a line that goes on in the next', async () => {
      equal([$('prof-lead').textContent, notesUnder('prof-result')[0], profSaid()], ['lessons \u00b7 7 files with components \u00b7 9 components', '1 file of the folder has no components to list, as a Gantt chart has none.',
        'The files of the folder differ in 4 places: 2 contradictions, 1 to interpret and 1 of missing evidence. Choose a component for what every file says of it.'], 'every file is read, and a Compose file of comments alone holds nothing and is no file that failed');
      profPick('Payment Service');
      equal(profRows('up'), [['Web App', 'flows/pay.puml \u00b7 \u201cPUT /payments/<id> Idempotency-Key: abc\u201d \u00b7 synchronous', 'open'], ['Web App', 'logical/landscape.mmd', 'open']],
        'the message without its number, with the value in pointed brackets and what its second line says');
    });
    await check('the title of an API names a component that it has word for word, and an answer has its code after a word', async () => {
      equal(profRows('asked'), [['GET /health', 'apis/shop.yaml \u00b7 shopHealth \u00b7 answers 200', 'line 13'], ['PUT /payments/{paymentId}', 'apis/shop.yaml \u00b7 changePayment \u00b7 answers 200', 'line 7'],
        ['PUT /payments/<id> Idempotency-Key: abc', 'flows/pay.puml \u00b7 from Web App \u00b7 synchronous \u00b7 answered \u201cHTTP 201 (Created)\u201d \u00b7 the operation PUT /payments/{paymentId} of apis/shop.yaml', 'open']],
        'the interface of the service, which the description names as Shop Payment Service API');
      profPick('The whole folder');
      equal(profFindings('contradiction'), [
        [['POST /entries: answered 200', 'The API description says that it answers 201 when it goes well, and a sequence draws 200.', ''], ['apis/ledger.yaml', 'answers 201', 'line 10'],
          ['flows/pay.puml', 'Payment Service \u2192 Ledger: \u201cPOST /entries\u201d, answered \u201creturn 200\u201d', 'open']],
        [['PUT /payments/{paymentId}: answered 201', 'The API description says that it answers 200 when it goes well, and a sequence draws 201.', ''], ['apis/shop.yaml', 'answers 200', 'line 10'],
          ['flows/pay.puml', 'Web App \u2192 Payment Service: \u201cPUT /payments/<id> Idempotency-Key: abc\u201d, answered \u201cHTTP 201 (Created)\u201d', 'open']]
      ], 'two contradictions, as both descriptions name who is called');
    });
    await check('what two APIs call alike is to interpret, what a thing is called by is no statement, and a member with no type states nothing', async () => {
      equal(profFindings('interpret'), [[['Payment: property id', 'The descriptions of two APIs state it, and not the same: whether it is one thing in both is for you to say.', ''],
        ['apis/ledger.yaml', 'integer', 'line 23'], ['apis/shop.yaml', 'string, required', 'line 24']]], 'a schema of one name in two APIs: the ids of GET /health differ too, and are no finding');
      profPick('Receipt');
      equal([profHeads(), profRows('facts').map(([what]) => what)], [['Where it is 2', 'What the files say of it 4'], ['attribute number: String', 'attribute number', 'attribute total', 'attribute total: Money']],
        'a class of which each sketch gives one member its type: nothing differs');
    });
    await check('a sequence that does not show a line is no file that lacks it', async () => {
      profPick('The whole folder');
      equal(profFindings('missing'), [[['Payment Service \u2192 Broker', '1 file states it \u00b7 1 has no Broker', ''], ['logical/landscape.mmd', 'Payment Service \u2192 Broker', 'open'],
        ['deploy/compose.yaml', 'shows what Payment Service leads to, and has no Broker', 'open']]], 'the Compose file lacks the broker, and the sequence, which has the service lead to the ledger alone, is not asked');
    });
    await closeProfile();
  });

  // The names that are asked of, or that a component has by what was said: the two, what is
  // said of them, and the answers that can be given.
  const namesAsked = () => [...document.querySelectorAll('#prof-result .names-ask .cmp-row')].map((row) => [row.querySelector('b').textContent, row.querySelector('i').textContent, [...row.querySelectorAll('button')].map((button) => button.textContent)]);
  test('Folder: two names that are one component, said once and read by from then on', {}, async (check) => {
    await ready();
    localStorage.removeItem(DECISIONS_KEY);
    const top = writableFolder('naming', ...paymentsParts(diskFile('compose.staging.yaml', STAGING_COMPOSE)));
    const openIt = async (folder) => {
      window.showDirectoryPicker = async () => folder;
      key('o', { altKey: true, code: 'KeyO' });
      await folderRead();
      $('fold-profile').click();
      await profRead();
    };
    await openIt(top);
    await check('names that are alike and stand in no file together are asked of, before the findings', async () => {
      // Not asked of: Payment, a schema, and Payment Service, which runs; and Payments, the group that the service is in.
      equal([$('prof-lead').textContent, namesAsked()], ['naming \u00b7 6 files with components \u00b7 10 components',
        [['web \u2014 Web App', '1 file \u00b7 Compose \u2014 3 files \u00b7 Structurizr, Mermaid \u00b7 both names have \u201cweb\u201d \u00b7 1 neighbour in common', ['They are one', 'They are two']]]], 'the service of the Compose file, and the container of the model');
    });
    await check('said to be one, they are one component: in the list, in what every file says of it, and under its names', async () => {
      document.querySelector('#prof-result .names-ask [data-verdict="same"]').click();
      await until(() => !document.querySelector('#prof-result .names-ask'), 'the question to be answered');
      equal([$('prof-lead').textContent, profListed().find(([name]) => name === 'Web App'), profListed().some(([name]) => name === 'web')],
        ['naming \u00b7 6 files with components \u00b7 9 components \u00b7 what was decided is not saved beside the files yet', ['Web App', '4 files \u00b7 Structurizr, Compose, Mermaid \u00b7 1 finding', false], false], 'one component of four files');
      profPick('Web App');
      equal([profSaid(), profRows('places')[1], profRows('down')[1]], ['In 4 of the 6 files that were read, also written web. Over all of them it leads to 1 component, and none leads to it. The files differ about it in 1 place: 1 to interpret.',
        ['deploy/compose.yaml', 'Compose \u00b7 as web \u00b7 service', 'line 2'], ['Payment Service', 'deploy/compose.yaml \u00b7 as payment-service', 'line 4']], 'the Compose file is one of its files, and says what it leads to');
      const [own] = namesAsked();
      equal([own[0], /^said to be one component on \d{4}-\d\d-\d\d$/.test(own[1]), own[2]], ['web = Web App', true, ['They are two']], 'its names, and the way to part them');
    });
    await check('it is kept with the decisions in the file beside the folder, read from it, and in the report', async () => {
      clearToasts();
      $('prof-decisions').click();
      await said(/^Saved allograph\.decisions\.json in naming$/);
      const held = JSON.parse(top.made[0].text());
      equal([held.decisions, held.names.map((one) => [one.names, one.are, one.keys])], [[], [[['web', 'Web App'], 'one', ['web', 'web app']]]], 'the file, and what it holds');
      await closeProfile();
      localStorage.removeItem(DECISIONS_KEY);   // as in another browser: the file alone says it
      await openIt(top);
      profPick('The whole folder');
      equal([$('prof-lead').textContent, namesAsked(), $('prof-decisions').disabled], ['naming \u00b7 6 files with components \u00b7 9 components', [], true], 'read from the file: one component, and nothing to ask');
      const file = await output(() => $('prof-report').click(), 'the report');
      const page = new DOMParser().parseFromString(file.text, 'text/html');
      equal([saidOf(page, '#names h2'), saidOf(page, '#names td b')], [['Names taken as one 1'], ['web = Web App']], 'the report says by which names the folder was read');
    });
    await check('parted, they are two again and are not asked of anew, and a name is given by hand', async () => {
      profPick('Web App');
      document.querySelector('#prof-result .names-ask [data-part]').click();
      await until(() => profSaid().startsWith('In 3 of'), 'the names to be parted');
      profPick('The whole folder');
      equal([$('prof-lead').textContent.replace(/ \u00b7 what was decided.*$/, ''), namesAsked()], ['naming \u00b7 6 files with components \u00b7 10 components', []], 'two components, and no question');
      profPick('Web App');
      const form = document.querySelector('#prof-result .names-form');
      form.elements.other.value = 'nothing of the kind';
      clearToasts();
      form.requestSubmit();
      await said(/^No component of the folder has that name$/);
      document.querySelector('#prof-result .names-form').elements.other.value = 'web';
      document.querySelector('#prof-result .names-form').requestSubmit();
      await until(() => profSaid().startsWith('In 4 of'), 'the name to be taken');
      equal([profChosen(), namesAsked().map(([names]) => names)], ['Web App', ['web = Web App']], 'one component again, by what was typed');
      profPick('The whole folder');
      const copy = await output(() => $('prof-copy').click(), 'the copy');
      ok(/\n## Names taken as one\n\n\| Names \| When \|\n\| --- \| --- \|\n\| web = Web App \| \d{4}-\d\d-\d\d \|\n/.test(copy.text), `the findings as Markdown are ${show(copy.text.slice(-700))}`);
    });
    await check('names that are less alike are asked of where the two have a neighbour in common, the most alike first', async () => {
      await closeProfile();
      localStorage.removeItem(DECISIONS_KEY);
      await openIt(diskFolder('pairs',
        diskFile('compose.yaml', 'services:\n  web:\n    image: shop/web:3.2\n    depends_on: [payment-service]\n  payment-service:\n    image: shop/payments:2.1\n    depends_on: [orders-db, broker]\n  orders-db:\n    image: postgres:16\n  broker:\n    image: rabbitmq:3\n'),
        diskFile('landscape.mmd', 'flowchart LR\n  web[Web App] -->|queues payments| pay[Payment Service]\n  pay -->|publishes events| broker[[Message Broker]]\n  pay --> db[(Orders Database)]\n')));
      equal(namesAsked().map(([names, said]) => [names, said.replace(/^.* \u00b7 both/, 'both')]), [['Orders Database \u2014 orders-db', 'both names have \u201corder db\u201d \u00b7 1 neighbour in common'],
        ['web \u2014 Web App', 'both names have \u201cweb\u201d \u00b7 1 neighbour in common'], ['broker \u2014 Message Broker', 'both names have \u201cbroker\u201d \u00b7 1 neighbour in common']], 'three pairs of the two files');
      equal(profFindings('missing').map(([head]) => head[0]), ['payment-service \u2192 broker', 'payment-service \u2192 Message Broker', 'payment-service \u2192 Orders Database', 'payment-service \u2192 orders-db'], 'what the two files have in common is four findings while the names are two');
      for (const names of ['broker \u2014 Message Broker', 'Orders Database \u2014 orders-db']) {
        [...document.querySelectorAll('#prof-result .names-ask .cmp-row')].find((row) => row.querySelector('b').textContent === names).querySelector('[data-verdict="same"]').click();
        await until(() => !namesAsked().some(([asked]) => asked === names), 'the question to be answered');
      }
      [...document.querySelectorAll('#prof-result .names-ask .cmp-row')].find((row) => row.querySelector('b').textContent === 'web \u2014 Web App').querySelector('[data-verdict="apart"]').click();
      await until(() => !document.querySelector('#prof-result .names-ask'), 'the last question to be answered');
      equal([profSaid(), profHeads()], ['Where two files of the folder state something of the same components, they state the same. Choose a component for what every file says of it.', []], 'and none once the names are one: the two files agree');
      await closeProfile();
    });
    await check('names that only differ in how they are written are one with nothing asked, and two of a kind and the tag of an API are not asked of', async () => {
      localStorage.removeItem(DECISIONS_KEY);
      // As real folders have them: opensearch and OpenSearch, a kind of thing written before the
      // name where PlantUML draws it, EDC Provider 1 and 2 beside an edc-provider, and a tag.
      await openIt(diskFolder('kinds',
        diskFile('compose.yaml', 'services:\n  shop-api:\n    image: shop/api:1.0\n    depends_on: [opensearch, edc-provider, shop-db]\n  opensearch:\n    image: opensearchproject/opensearch:2\n  edc-provider:\n    image: tractusx/edc:0.7\n  shop-db:\n    image: postgres:16\n'),
        diskFile('landscape.mmd', 'flowchart LR\n  api[Shop API] --> os[OpenSearch]\n  api --> p1[EDC Provider 1]\n  api --> p2[EDC Provider 2]\n  api --> db[(Shop Database)]\n'),
        diskFile('context.puml', '@startuml\ncomponent "Shop API" <<service>> as api\ncomponent "OpenSearch" <<system>> as os\napi --> os\n@enduml\n'),
        diskFile('shop.yaml', 'openapi: 3.0.3\ninfo:\n  title: Shop\n  version: "1.0"\npaths:\n  /orders:\n    get:\n      tags: [Shop API Service]\n      responses:\n        "200":\n          description: The orders\n')));
      equal([$('prof-lead').textContent, profListed().slice(1, 3).map(([name, said]) => [name, said])], ['kinds \u00b7 4 files with components \u00b7 9 components',
        [['OpenSearch', '3 files \u00b7 Compose, PlantUML, Mermaid'], ['Shop API', '3 files \u00b7 Compose, PlantUML, Mermaid \u00b7 5 findings']]], 'one component each, in the three files that write it three ways');
      equal(namesAsked().map(([names, said]) => [names, said]), [['Shop Database \u2014 shop-db', '1 file \u00b7 Mermaid \u2014 1 file \u00b7 Compose \u00b7 both names have \u201cshop db\u201d \u00b7 1 neighbour in common']],
        'the one pair that is asked of: a database under two names');
      await closeProfile();
    });
    localStorage.removeItem(DECISIONS_KEY);
  });

  /* ============================================================
     COMPLETENESS: what cannot be decided is not said to hold
     ============================================================ */
  // A thing with no name that `ins` things lead into and that leads on to `outs`: a junction.
  const junctionGraph = (ins, outs) => ['digraph {', '  hub [label="", shape=point];', ...Array.from({ length: ins }, (_, i) => `  a${i + 1} -> hub;`), ...Array.from({ length: outs }, (_, i) => `  hub -> b${i + 1};`), '}', ''].join('\n');
  const JUNCTION_RULES = 'no: a1 ->> b1\nno: a1 -> b1\nonly: a1 -> b1\nno cycles\n';
  const rulesHolds = () => $('rules-lead').textContent.replace(/^.*? \u00b7 /, '');
  // Of each rule, how it stands, how many rows it has, and its first row.
  const rulesBrief = () => rulesShown().map(([text, state, rows]) => [state, rows.length, rows[0] || null]);
  test('Rules: a junction of many lines is still followed, and what cannot be decided is not said to hold', {}, async (check) => {
    await ready();
    await check('a junction of twenty lines in and twenty out is followed line by line: what leads through it breaks the rules', async () => {
      await type(junctionGraph(20, 20));
      expectLive('the graph');
      await openRules();
      await writeRules(JUNCTION_RULES);
      equal([rulesHolds(), rulesBrief()], ['Graphviz graph \u00b7 40 components \u00b7 400 dependencies',
        [['broken', 1, ['a1 \u2192 b1', '']], ['broken', 1, ['a1 \u2192 b1', '']], ['broken', 19, ['a2 \u2192 b1', '']], ['holds', 0, null]]], 'what is found of each rule');
      await closeRules();
    });
    await check('with one line more it is kept as a junction, and the same rules are broken by the same ways through it', async () => {
      await type(junctionGraph(20, 21));
      expectLive('the larger graph');
      await openRules();
      equal([rulesHolds(), rulesBrief()], ['Graphviz graph \u00b7 42 components \u00b7 41 dependencies',
        [['broken', 1, ['a1 \u2192 b1', 'through Unnamed junction']], ['broken', 1, ['a1 \u2192 b1', 'through Unnamed junction']], ['broken', 19, ['a2 \u2192 b1', 'through Unnamed junction']], ['holds', 0, null]]], 'what is found of each rule');
      equal([rulesSaid(), notesUnder('rules-result')], ['3 of 4 rules are broken, in 21 places.',
        ['1 thing with no name has too many lines to follow each of them through to the next thing that has a name: it is kept as a junction of its own, and what leads into it is followed through it.']], 'what the window says');
      await closeRules();
      await openImpact();
      impPick('a1');
      equal([impSaid(), impRows('down').length, impRows('down')[1].slice(0, 2)], ['Of the 41 other components, it leads to 22. 19 have no way to it or from it.', 22, ['b1', '2 lines away, through Unnamed junction']], 'what the first of them leads to');
      await closeImpact();
    });
    await check('a junction with more ways through it than are followed one by one breaks what it breaks, and what it leaves open is not said to hold', async () => {
      await type(junctionGraph(320, 320));
      expectLive('the largest graph');
      await openRules();
      await writeRules('no: a1 -> b1\nno: b1 -> a1\nno cycles\n');
      equal([rulesHolds(), rulesBrief(), rulesSaid()], ['Graphviz graph \u00b7 641 components \u00b7 640 dependencies',
        [['broken', 1, ['a1 \u2192 b1', 'through Unnamed junction']], ['unsure', 0, null], ['unsure', 0, null]],
        '1 of 3 rules is broken, in 1 place. 2 of 3 rules are inconclusive: the document does not say enough to decide them.'], 'what is found of each rule');
      equal(rulesNote('no cycles'), 'A junction of this document has more lines than are followed one by one, so it cannot be said that nothing breaks this rule.', 'why the last is not decided');
      await writeRules(JUNCTION_RULES);
      await closeRules();
    });
    await check('a line that says no direction could break a rule: then the rule is inconclusive, and not said to hold', async () => {
      await type('flowchart LR\n  web --- db\n  web --- api\n  api --> db\n  api --> queue\n  cron --> queue\n');
      expectLive('the flowchart');
      await openRules();
      await writeRules('no: web -> db\nno: cron ->> db\nno: db ->> cron\nno: cron -> db\nonly: api -> db\nno cycles\nlayers: web > api > db\n');
      equal(rulesShown().map(([text, state, rows]) => [text, state, rows.map(([what]) => what)]), [
        ['no: web -> db', 'unsure', ['web \u2014 db']],
        ['no: cron ->> db', 'holds', []],
        ['no: db ->> cron', 'holds', []],
        ['no: cron -> db', 'holds', []],
        ['only: api -> db', 'unsure', ['web \u2014 db']],
        ['no cycles', 'unsure', ['web \u2014 db', 'web \u2014 api']],
        ['layers: web > api > db', 'unsure', ['web \u2014 db', 'web \u2014 api']]
      ], 'how each rule stands, and the lines that could break it');
      equal([rulesSaid(), rulesNote('no: web -> db')], ['No rule is broken. 4 of 7 rules are inconclusive: the document does not say enough to decide them.',
        'No line that says where it leads breaks it. 1 line that says no direction would, if it led that way.'], 'what the window says, and what it says of the first');
      await closeRules();
    });
    await check('a rule that asks what the document does not say is unsupported, and not said to speak of nothing', async () => {
      await type(junctionGraph(2, 2));
      expectLive('a small graph');
      await openRules();
      await writeRules('no: type:database -> b1\nno: a9 -> b1\nno: a1 -> b1\n');
      equal(rulesShown().map(([text, state]) => state), ['unsupported', 'idle', 'broken'], 'how each rule stands');
      equal([rulesNote('no: type:database -> b1'), rulesSaid()], ['This document does not say what kind of thing a component is, so a rule that asks for a type cannot be held against it.',
        '1 of 1 rule is broken, in 1 place. 1 rule speaks of nothing that this document has. 1 rule asks what this document does not say.'], 'what the window says');
      await writeRules('no cycles\n');
      await closeRules();
    });
    await check('a review says what is inconclusive, and its numbers do not say that all is well', async () => {
      await openRules();
      await writeRules('no: web -> db\nno: api -> cache\n');
      await closeRules();
      await openCompare();
      await compareFiles(['stack.mmd', 'flowchart LR\n  web --> api\n  api --> db\n'], ['stack.mmd', 'flowchart LR\n  web --> api\n  api --> db\n  web --- db\n  api --> cache\n']);
      const review = await savedReview();
      equal([textOf(review.page.querySelector('#rules .sum')), partsOf(review.page, '.tile')[1], ruleOf(review.page, 'no: web -> db')],
        ['The version after breaks 1 of 2 rules, in 1 place: 1 new with this change. 1 rule is inconclusive: the file does not say enough to decide it.',
          ['1', 'place newly breaks a rule \u00b7 1 rule is inconclusive'], ['unsure', 'Inconclusive \u00b7 1', [['Not decided', 'web \u2014 db a line that says no direction', '']]]], 'the rules of the review');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await openRules();
      await writeRules('no cycles\n');
      await closeRules();
    });
  });

  /* ============================================================
     IDENTITY: a name by its occurrences, by its instances and as one logical component
     ============================================================ */
  // A database that runs in two regions and replicates from the one to the other, in three,
  // and with one of them drawn twice.
  const REGIONS_TWO = 'flowchart LR\n    subgraph Europe\n        eu[(DB)]\n    end\n    subgraph America\n        us[(DB)]\n    end\n    eu -->|replicates| us\n';
  const REGIONS_THREE = 'flowchart LR\n    subgraph Europe\n        eu[(DB)]\n    end\n    subgraph America\n        us[(DB)]\n    end\n    subgraph Asia\n        as[(DB)]\n    end\n    eu -->|replicates| us\n    eu -->|replicates| as\n';
  const REGIONS_TWICE = 'flowchart LR\n    subgraph Europe\n        eu[(DB)]\n        eu2[(DB)]\n    end\n    subgraph America\n        us[(DB)]\n    end\n    api[Order API] --> eu\n    eu -->|replicates| us\n    eu2 --> us\n';
  // The level of identity that a window shows as chosen, and choosing another in it.
  const identityOf = (win) => ($(`${win}-identity`).querySelector('[aria-checked="true"]') || { textContent: '' }).textContent;
  const chooseIdentity = (win, level) => [...$(`${win}-identity`).querySelectorAll('button')].find((button) => button.textContent === level).click();
  const impHolds = () => $('imp-lead').textContent.replace(/^.*? \u00b7 /, '');
  const impChosen = () => { const said = document.querySelector('#imp-result .imp-chosen i'); return said ? said.textContent : null; };
  test('Impact: a name by its occurrences, by its instances and as one logical component', {}, async (check) => {
    await ready();
    await check('a name that is in two groups is an instance in each, and what leads from the one to the other is a dependency', async () => {
      await type(REGIONS_TWO);
      expectLive('the flowchart');
      await openImpact();
      equal([impHolds(), identityOf('imp'), impListed().map(([name, said]) => [name, said])],
        ['Mermaid flowchart \u00b7 2 components \u00b7 1 dependency', 'Instances', [['DB (America)', 'in America \u00b7 1 leads to it'], ['DB (Europe)', 'in Europe \u00b7 it leads to 1']]], 'what the window says of the document');
      impPick('DB (Europe)');
      equal([impChosen(), impRows('down').map(([name, more]) => [name, more]), notesUnder('imp-result')],
        ['cylinder \u00b7 in Europe \u00b7 one of 2 instances of DB', [['DB (America)', 'directly \u00b7 in America']], ['1 name is in more than one group of the document: it is a component of its own in each group, named with it.']], 'the instance in Europe, and what it leads to');
    });
    await check('as logical components the two are one, and the line between them is left out, which is said', async () => {
      chooseIdentity('imp', 'Logical');
      equal([impHolds(), identityOf('imp'), impListed(), impChosen(), impSaid()],
        ['Mermaid flowchart \u00b7 1 component \u00b7 0 dependencies', 'Logical', [['DB', 'in Europe, America \u00b7 no arrow to it or from it', true]], 'cylinder \u00b7 in Europe, America \u00b7 2 things of the document', 'It is the only component of the document.'], 'the one database, which is still the one asked about');
      equal(notesUnder('imp-result'), ['1 line of the document leads from a component back to itself, and is left out: what is followed leads from one component to another. '
        + '1 name is of more than one thing in the document: things of one name are one component here. It is in more than one group: as instances, it is a component of its own in each.'], 'what is said of what is left out');
      chooseIdentity('imp', 'Instances');
      equal([impHolds(), impListed().filter(([, , chosen]) => chosen).length], ['Mermaid flowchart \u00b7 2 components \u00b7 1 dependency', 1], 'and back');
      await closeImpact();
    });
    await check('as occurrences every thing is a component of its own, and one that a group does not tell apart says which it is', async () => {
      await type(REGIONS_TWICE);
      expectLive('the flowchart with a database drawn twice');
      await openImpact();
      equal([impHolds(), impListed().map(([name]) => name), notesUnder('imp-result')],
        ['Mermaid flowchart \u00b7 3 components \u00b7 2 dependencies (3 lines)', ['DB (America)', 'DB (Europe)', 'Order API'], []], 'by instances: the two in Europe are one');
      impPick('DB (Europe)');
      equal([impChosen(), notesUnder('imp-result')], ['cylinder \u00b7 in Europe \u00b7 one of 2 instances of DB, 2 things of the document',
        ['1 name is in more than one group of the document: it is a component of its own in each group, named with it. 1 name is of more than one thing that no group tells apart: those are one component here, and each by itself as occurrences.']], 'what is said of it');
      chooseIdentity('imp', 'Occurrences');
      equal([impHolds(), impListed().map(([name, said]) => [name, said])], ['Mermaid flowchart \u00b7 4 components \u00b7 3 dependencies', [['DB (America)', 'in America \u00b7 3 lead to it'],
        ['DB (Europe, 1st)', 'in Europe \u00b7 1 leads to it, it leads to 1'], ['DB (Europe, 2nd)', 'in Europe \u00b7 it leads to 1'], ['Order API', 'it leads to 2']]], 'by occurrences');
      chooseIdentity('imp', 'Instances');
      await closeImpact();
    });
    await check('a rule speaks of one instance by its name, or of all of them by the name that the file gives them', async () => {
      await openRules();
      equal(identityOf('rules'), 'Instances', 'the level that the window is at');
      await writeRules('no: Order API -> DB\nno: Order API -> "DB (America)"\nno: "DB (Europe)" -> "DB (America)"\nonly: Order API -> DB\n');
      equal(rulesShown().map(([text, state, rows]) => [state, rows.map(([what]) => what)]), [['broken', ['Order API \u2192 DB (Europe)']], ['holds', []], ['broken', ['DB (Europe) \u2192 DB (America)']], ['holds', []]], 'what is found of each rule');
      chooseIdentity('rules', 'Logical');
      equal([rulesShown().map(([text, state]) => state), identityOf('rules')], [['broken', 'idle', 'idle', 'holds'], 'Logical'], 'the same rules of the one logical database');
      chooseIdentity('rules', 'Instances');
      await writeRules('no cycles\n');
      await closeRules();
    });
    await check('a comparison is of instances too: an instance that came is a component that was added, and the choice is one for every window', async () => {
      await openCompare();
      await compareFiles(['regions.mmd', REGIONS_TWO], ['regions.mmd', REGIONS_THREE]);
      equal([identityOf('cmp'), cmpHolds('before'), cmpHolds('after'), cmpRows('added'), cmpRows('linesAdded').map(([what]) => what)],
        ['Instances', 'Mermaid flowchart \u00b7 2 components \u00b7 1 dependency', 'Mermaid flowchart \u00b7 3 components \u00b7 2 dependencies', [['DB (Asia)', 'in Asia, with 1 dependency']], ['DB (Europe) \u2192 DB (Asia)']], 'what the third region is');
      chooseIdentity('cmp', 'Logical');
      await until(() => /hold the same/.test(cmpSummary() || ''), 'the comparison of the logical components');
      equal([cmpSummary(), cmpHolds('after')], ['The two files hold the same: 1 component and 0 dependencies.', 'Mermaid flowchart \u00b7 1 component \u00b7 0 dependencies'], 'the two as one logical database each');
      const review = await savedReview();
      equal(saidOf(review.page, 'header .hint'), ['Components: logical. Things of one name are one component, wherever they are.'], 'what a review says of the level');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await openImpact();
      equal(identityOf('imp'), 'Logical', 'the level in another window');
      chooseIdentity('imp', 'Instances');
      await closeImpact();
    });
  });

  // A component that its author called as the instance in Europe is called, a thing that the
  // file calls just that letter for letter, and two groups of one name, each in another group.
  const REGIONS_NAMED = 'flowchart LR\n    subgraph Europe\n        eu[(DB)]\n    end\n\n    subgraph America\n        us[(DB)]\n    end\n\n    extra[DB Europe]\n\n    eu -->|replicates| us\n    extra -->|audit| eu\n';
  const REGIONS_LITERAL = REGIONS_NAMED.replace('extra[DB Europe]', 'extra["DB (Europe)"]');
  const REGIONS_DEEP = 'flowchart LR\n  subgraph Prod\n    subgraph pd[Data]\n      a[(DB)]\n    end\n  end\n  subgraph Test\n    subgraph td[Data]\n      b[(DB)]\n    end\n  end\n  a -->|copies| b\n';
  test('Impact: what a component is, and what it is called, are two things', {}, async (check) => {
    await ready();
    await check('a component whose author called it as an instance is called is another one, with its line', async () => {
      await type(REGIONS_NAMED);
      expectLive('the flowchart');
      await openImpact();
      equal([impHolds(), identityOf('imp'), impListed().map(([name, said]) => [name, said])], ['Mermaid flowchart \u00b7 3 components \u00b7 2 dependencies', 'Instances',
        [['DB (America)', 'in America \u00b7 2 lead to it'], ['DB (Europe)', 'in Europe \u00b7 1 leads to it, it leads to 1'], ['DB Europe', 'it leads to 2']]], 'three components and both lines');
      impPick('DB (Europe)');
      equal([impChosen(), impRows('up').map(([name]) => name), impRows('down').map(([name]) => name)], ['cylinder \u00b7 in Europe \u00b7 one of 2 instances of DB', ['DB Europe'], ['DB (America)']], 'the instance in Europe, what leads to it and what it leads to');
      impPick('DB Europe');
      equal([impChosen(), impRows('down').map(([name, more]) => [name, more])], ['square', [['DB (Europe)', 'directly \u00b7 in Europe'], ['DB (America)', '2 lines away, through DB (Europe) \u00b7 in America']]], 'the one that the author named, which is no instance of DB');
      chooseIdentity('imp', 'Logical');
      equal([impHolds(), impListed().map(([name]) => name)], ['Mermaid flowchart \u00b7 2 components \u00b7 1 dependency', ['DB', 'DB Europe']], 'as logical components: the database, and the other');
      chooseIdentity('imp', 'Occurrences');
      equal([impHolds(), impListed().map(([name]) => name)], ['Mermaid flowchart \u00b7 3 components \u00b7 2 dependencies', ['DB (America)', 'DB (Europe)', 'DB Europe']], 'as occurrences');
      chooseIdentity('imp', 'Instances');
      await closeImpact();
    });
    await check('a rule takes a name letter for letter where it can, and by its words where it cannot', async () => {
      await openRules();
      await writeRules('no: "DB Europe" -> DB\nno: "DB (Europe)" -> "DB (America)"\nno: "DB Europe" -> "DB (America)"\nno: db-europe -> "DB (Europe)"\nonly: "DB Europe" -> "DB (Europe)"\nno: DB* -> DB*\nno: "DB (America)" -> DB\n');
      equal(rulesShown().map(([text, state, rows]) => [state, rows.map(([what]) => what)]), [
        ['broken', ['DB Europe \u2192 DB (Europe)']], ['broken', ['DB (Europe) \u2192 DB (America)']], ['holds', []], ['broken', ['DB Europe \u2192 DB (Europe)']], ['holds', []],
        ['broken', ['DB (Europe) \u2192 DB (America)', 'DB Europe \u2192 DB (Europe)']], ['holds', []]], 'what each rule speaks of');
      await writeRules('no cycles\n');
      await closeRules();
    });
    await check('a comparison matches components by what they are: the one that came is added, and no instance is taken for it', async () => {
      await openCompare();
      await compareFiles(['regions.mmd', REGIONS_TWO], ['regions.mmd', REGIONS_NAMED]);
      equal([cmpHolds('before'), cmpHolds('after'), cmpGroups(), cmpRows('added'), cmpRows('linesAdded').map(([what]) => what)],
        ['Mermaid flowchart \u00b7 2 components \u00b7 1 dependency', 'Mermaid flowchart \u00b7 3 components \u00b7 2 dependencies', ['added', 'linesAdded'], [['DB Europe', 'with 1 dependency']], ['DB Europe \u2192 DB (Europe)']], 'what the second file has more');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
    });
    await check('where the file calls a thing just as an instance would be called, the instance says more, and the two are still two', async () => {
      await type(REGIONS_LITERAL);
      expectLive('the flowchart');
      await openImpact();
      equal([impHolds(), impListed().map(([name, said]) => [name, said])], ['Mermaid flowchart \u00b7 3 components \u00b7 2 dependencies',
        [['DB (America)', 'in America \u00b7 2 lead to it'], ['DB (Europe)', 'it leads to 2'], ['DB (in Europe)', 'in Europe \u00b7 1 leads to it, it leads to 1']]], 'the names of the three');
      await closeImpact();
    });
    await check('two groups of one name, each in another group, are two: a name is an instance in each', async () => {
      await type(REGIONS_DEEP);
      expectLive('the flowchart');
      await openImpact();
      equal([impHolds(), impListed().map(([name, said]) => [name, said])], ['Mermaid flowchart \u00b7 2 components \u00b7 1 dependency', [['DB (Prod / Data)', 'in Data \u00b7 it leads to 1'], ['DB (Test / Data)', 'in Data \u00b7 1 leads to it']]], 'by instances');
      await closeImpact();
      await openRules();
      await writeRules('no: "DB (Prod / Data)" -> "DB (Test / Data)"\nno: "DB (Test / Data)" -> DB\n');
      equal(rulesShown().map(([text, state, rows]) => [state, rows.map(([what]) => what)]), [['broken', ['DB (Prod / Data) \u2192 DB (Test / Data)']], ['holds', []]], 'a rule of the one and of the other');
      await writeRules('no cycles\n');
      await closeRules();
    });
    await check('the packages around a class of a UML model are all there too, and PlantUML\u2019s frames', async () => {
      await type(['<?xml version="1.0" encoding="UTF-8"?>', '<xmi:XMI xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20131001">', '  <uml:Model xmi:id="m" name="Shop">',
        '    <packagedElement xmi:type="uml:Package" xmi:id="p1" name="orders">', '      <packagedElement xmi:type="uml:Package" xmi:id="p11" name="impl">', '        <packagedElement xmi:type="uml:Class" xmi:id="c1" name="Service"/>', '      </packagedElement>', '    </packagedElement>',
        '    <packagedElement xmi:type="uml:Package" xmi:id="p2" name="billing">', '      <packagedElement xmi:type="uml:Package" xmi:id="p21" name="impl">', '        <packagedElement xmi:type="uml:Class" xmi:id="c2" name="Service"/>', '      </packagedElement>', '    </packagedElement>',
        '    <packagedElement xmi:type="uml:Dependency" xmi:id="d1" client="c1" supplier="c2"/>', '  </uml:Model>', '</xmi:XMI>', ''].join('\n'));
      await openImpact();
      equal([impHolds(), impListed().map(([name, said]) => [name, said])], ['UML model \u00b7 2 components \u00b7 1 dependency', [['Service (billing / impl)', 'in impl \u00b7 1 leads to it'], ['Service (orders / impl)', 'in impl \u00b7 it leads to 1']]], 'a class of one name in two packages of one name');
      await closeImpact();
      await type('@startuml\npackage Prod {\n  package "Data" as pd {\n    database "DB" as a\n  }\n}\npackage Test {\n  package "Data" as td {\n    database "DB" as b\n  }\n}\na --> b : copies\n@enduml\n');
      await openImpact();
      equal([impHolds(), impListed().map(([name]) => name)], ['PlantUML diagram \u00b7 2 components \u00b7 1 dependency', ['DB (Prod / Data)', 'DB (Test / Data)']], 'the same of a PlantUML diagram');
      await closeImpact();
    });
  });

  // What 2,040 real files showed of it: a frame of PlantUML and the group of what is in it under
  // two names, a name of D2 with a dot in quotes, names that are signs, and groups in groups.
  test('Impact: what real files showed of what a component is', {}, async (check) => {
    await ready();
    const listed = async (text) => {
      await type(text);
      await openImpact();
      const found = [impHolds(), impListed().map(([name, said]) => [name, said])];
      await closeImpact();
      return found;
    };
    await check('a state that others are in is their group under its own name, whatever is said of what it does', async () => {
      equal(await listed('@startuml\nstate Oblivious {\n  state "Lost" as lost1\n}\nOblivious: Mitigation by prevention\n\nstate Cognizant {\n  state Lost\n}\nCognizant: Quick recovery,\\nand less to gain\n\nFunctional --> Cognizant\nlost1 --> Lost\n@enduml\n'),
        ['PlantUML diagram \u00b7 4 components \u00b7 2 dependencies', [['Cognizant', '1 leads to it'], ['Functional', 'it leads to 1'], ['Lost (Cognizant)', 'in Cognizant \u00b7 1 leads to it'], ['Lost (Oblivious)', 'in Oblivious \u00b7 it leads to 1']]], 'the states, and the two that are called Lost');
    });
    await check('a frame that its author gave no name is called by the word it is written with, and one whose name is not drawn by that name', async () => {
      equal(await listed('@startuml\ncloud {\n  [Example 1]\n}\nnode "Server" {\n  [Example 2]\n}\n[Example 1] --> [Example 2]\n@enduml\n'),
        ['PlantUML diagram \u00b7 2 components \u00b7 1 dependency', [['Example 1', 'in cloud \u00b7 it leads to 1'], ['Example 2', 'in Server \u00b7 1 leads to it']]], 'a cloud with no name');
      equal(await listed(['@startuml', 'skinparam package<<Layout>> {', '  borderColor Transparent', '  backgroundColor Transparent', '  fontColor Transparent', '  stereotypeFontColor Transparent', '}',
        'package one <<Layout>> {', '  [Aside] as a1', '  [Step 1] as s1', '}', 'package two <<Layout>> {', '  [Aside] as a2', '  [Step 2] as s2', '}', 's1 --> a1', 's2 --> a2', '@enduml', ''].join('\n')),
      ['PlantUML diagram \u00b7 4 components \u00b7 2 dependencies', [['Aside (one)', 'in one \u00b7 1 leads to it'], ['Aside (two)', 'in two \u00b7 1 leads to it'], ['Step 1', 'in one \u00b7 it leads to 1'], ['Step 2', 'in two \u00b7 it leads to 1']]], 'two frames that are drawn with no name');
    });
    await check('a dot in a quoted name of D2 is a letter of the name: it parts no group from what is in it', async () => {
      equal(await listed('langunit: {\n  "v1.0"\n}\nother: {\n  "v1.0"\n}\n"1.008" -> langunit."v1.0"\n"1.008" -> other."v1.0"\n'),
        ['D2 diagram \u00b7 3 components \u00b7 2 dependencies', [['1.008', 'it leads to 2'], ['v1.0 (langunit)', 'in langunit \u00b7 1 leads to it'], ['v1.0 (other)', 'in other \u00b7 1 leads to it']]], 'the number, and the version in each of the two');
    });
    await check('names that are signs are told apart as words are: two signs are two components, and each occurrence of one is its own', async () => {
      await type('digraph G {\n  e [label="E"];\n  a [label="+"];\n  b [label="*"];\n  c [label="+"];\n  d [label="*"];\n  e -> a;\n  e -> b;\n  e -> c;\n  e -> d;\n}\n');
      await openImpact();
      equal([impHolds(), impListed().map(([name]) => name)], ['Graphviz graph \u00b7 3 components \u00b7 2 dependencies (4 lines)', ['*', '+', 'E']], 'by instances');
      chooseIdentity('imp', 'Occurrences');
      equal([impHolds(), impListed().map(([name, said]) => [name, said])], ['Graphviz graph \u00b7 5 components \u00b7 4 dependencies',
        [['* (1st)', '1 leads to it'], ['* (2nd)', '1 leads to it'], ['+ (1st)', '1 leads to it'], ['+ (2nd)', '1 leads to it'], ['E', 'it leads to 4']]], 'by occurrences');
      chooseIdentity('imp', 'Instances');
      await closeImpact();
    });
    await check('a container of one name in two systems is two groups: a component of one name is an instance in each', async () => {
      equal(await listed(['workspace {', '  model {', '    shop = softwareSystem "Shop" {', '      container "Application" {', '        so = component "Orders"', '      }', '    }',
        '    billing = softwareSystem "Billing" {', '      container "Application" {', '        bo = component "Orders"', '      }', '    }', '    so -> bo "Sends invoices"', '  }', '}', ''].join('\n')),
      ['Structurizr workspace \u00b7 2 components \u00b7 1 dependency', [['Orders (Billing / Application)', 'in Application \u00b7 1 leads to it'], ['Orders (Shop / Application)', 'in Application \u00b7 it leads to 1']]], 'the two that are called Orders');
    });
  });

  /* ============================================================
     COMPATIBILITY: what a change to a schema does to the data that is held against it
     ============================================================ */
  // The rows of the section: what each is about, which way it goes, and what is said of it.
  const cmpFits = () => [...document.querySelectorAll('#cmp-result [data-group="compat"] .cmp-row')].map((row) => [row.querySelector('b').textContent, [...row.querySelectorAll('.cmp-fit')].map((mark) => mark.textContent).join(' + '), row.querySelector('i').textContent]);
  const cmpFitSaid = () => { const note = document.querySelector('#cmp-result [data-group="compat"] .cmp-note'); return note ? note.textContent : null; };
  // An order as a JSON Schema, and what a second version does to it: a property that must be
  // there now, one that is gone, a number where a whole number was, a value more and one less,
  // a type under another name, and in a type that takes no other property one more.
  const SHOP_WAS = {
    $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Order', type: 'object', required: ['id', 'customer'],
    properties: { id: { type: 'string', format: 'uuid' }, status: { $ref: '#/$defs/Status' }, customer: { $ref: '#/$defs/Customer' }, note: { type: 'string' }, total: { type: 'integer' }, shipTo: { $ref: '#/$defs/Address' } },
    $defs: { Status: { enum: ['placed', 'paid', 'void'] }, Customer: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: { type: 'string' }, email: { type: 'string' } } }, Address: { type: 'object', properties: { street: { type: 'string' } } } }
  };
  const SHOP_NOW = {
    $schema: SHOP_WAS.$schema, title: 'Order', type: 'object', required: ['id', 'customer', 'channel'],
    properties: { id: { type: 'string', format: 'uuid' }, status: { $ref: '#/$defs/Status' }, customer: { $ref: '#/$defs/Customer' }, total: { type: 'number' }, shipTo: { $ref: '#/$defs/PostalAddress' }, channel: { type: 'string' } },
    $defs: { Status: { enum: ['placed', 'paid', 'shipped'] }, Customer: { type: 'object', additionalProperties: false, required: ['name', 'email'], properties: { name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' } } }, PostalAddress: { type: 'object', properties: { street: { type: 'string' } } } }
  };
  const ordersXsd = (...body) => ['<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns="https://example.com/orders" targetNamespace="https://example.com/orders">', ...body, '</xs:schema>', ''].join('\n');
  const ordersApi = (schemas) => `openapi: 3.0.3\ninfo:\n  title: Orders\n  version: "1"\npaths:\n  /orders:\n    get:\n      responses:\n        "200":\n          description: ok\n          content:\n            application/json:\n              schema:\n                $ref: "#/components/schemas/Order"\ncomponents:\n  schemas:\n${schemas}`;
  test('Compare: what a change to a schema does to the data that fits it', {}, async (check) => {
    await ready();
    await openCompare();
    const said = '6 changes to what data is to look like. After 3, data that fitted the version before may not fit the version after. After 4, data fits the version after that did not fit the version before (1 of them only for data with a property that one of the two does not name). '
      + '1 type has another name and is otherwise the same: Address is PostalAddress. Data does not say what its types are called.';
    await check('two versions of a JSON Schema: of each change, whether what fitted may no longer fit, and whether more fits now', async () => {
      await compareFiles(['order.schema.json', JSON.stringify(SHOP_WAS, null, 2)], ['order.schema.json', JSON.stringify(SHOP_NOW, null, 2)]);
      equal(cmpFitSaid(), said, 'what is said of the change');
      equal(cmpFits(), [
        ['Order.channel', 'May no longer fit', 'added, and must be there \u00b7 what was written before has none'],
        ['Order.note', 'Fits now', 'removed \u00b7 it can be anything now'],
        ['Order.total', 'Fits now', 'integer \u2192 number \u00b7 what is of the type now may not have been before'],
        ['Status', 'May no longer fit + Fits now', '1 value added: shipped; 1 value removed: void \u00b7 what has a value that was removed no longer fits, and a value that was added did not fit before'],
        ['Customer.phone', 'Fits now', 'added, and need not be there \u00b7 what has it did not fit before'],
        ['Customer.email', 'May no longer fit', 'must be there now \u00b7 what has none no longer fits']
      ], 'the changes: the type that is called otherwise is none of them, and in the type that takes no other property one more is more that fits');
      equal([...document.querySelector('#cmp-result [data-group="compat"] .cmp-row').querySelectorAll('.cmp-line')].map((line) => line.textContent), ['before: line 3', 'after: line 27'], 'where the first of them is written: the type in the one file, and the new property in the other');
    });
    await check('it is in what is copied as Markdown', async () => {
      const lines = (await output(() => $('cmp-copy').click(), 'the copy')).text.split('\n');
      ok(lines.includes('## Compatibility') && lines.includes(said) && lines.includes('| Order.total | integer \u2192 number: what is of the type now may not have been before | Fits now |')
        && lines.includes('| Status | 1 value added: shipped; 1 value removed: void: what has a value that was removed no longer fits, and a value that was added did not fit before | May no longer fit, Fits now |'), `the copy is ${show(lines)}`);
    });
    await check('and in the review, as a part of its own with the lines of each change', async () => {
      const { page } = await savedReview();
      equal([textOf(page.querySelector('#compatibility h2')), textOf(page.querySelector('#compatibility .sum'))], ['Compatibility', said], 'the part, and what it says first');
      const rows = rowsOf(page, '#compatibility');
      equal([rows.length, rows[0], rows[3]], [6, ['Order.channel', 'added, and must be there what was written before has none', 'May no longer fit', 'before: line 3 \u00b7 after: line 27'],
        ['Status', '1 value added: shipped; 1 value removed: void what has a value that was removed no longer fits, and a value that was added did not fit before', 'May no longer fit Fits now', 'before: line 31 \u00b7 after: line 32']], 'its rows');
      equal([...page.querySelectorAll('#compatibility .badge')].map((badge) => badge.dataset.tone || '').slice(0, 5), ['bad', 'warn', 'warn', 'bad', 'warn'], 'the marks, by which way each goes');
    });
    await check('two versions of an XML Schema: an element that is gone, an order that changed, one that may be there many times, and a pattern that cannot be told', async () => {
      await compareFiles(['orders-1.xsd', ordersXsd('  <xs:element name="order" type="Order"/>', '  <xs:element name="receipt" type="xs:string"/>', '  <xs:complexType name="Order">', '    <xs:sequence>', '      <xs:element name="customer" type="xs:string"/>',
        '      <xs:element name="line" type="Line"/>', '      <xs:element name="total" type="xs:int"/>', '      <xs:element name="note" type="xs:string" minOccurs="0"/>', '    </xs:sequence>', '    <xs:attribute name="id" type="xs:ID"/>', '  </xs:complexType>',
        '  <xs:simpleType name="Status"><xs:restriction base="xs:string"><xs:enumeration value="placed"/><xs:enumeration value="paid"/></xs:restriction></xs:simpleType>',
        '  <xs:simpleType name="Code"><xs:restriction base="xs:string"><xs:pattern value="[A-Z]{2}"/></xs:restriction></xs:simpleType>',
        '  <xs:complexType name="Line"><xs:sequence><xs:element name="sku" type="xs:string"/><xs:element name="quantity" type="xs:int"/></xs:sequence></xs:complexType>')],
      ['orders-2.xsd', ordersXsd('  <xs:element name="order" type="Order"/>', '  <xs:element name="invoice" type="Order"/>', '  <xs:complexType name="Order">', '    <xs:sequence>', '      <xs:element name="line" type="Line" maxOccurs="unbounded"/>',
        '      <xs:element name="customer" type="xs:string"/>', '      <xs:element name="total" type="xs:long"/>', '      <xs:element name="channel" type="xs:string"/>', '    </xs:sequence>', '    <xs:attribute name="id" type="xs:ID" use="required"/>', '  </xs:complexType>',
        '  <xs:simpleType name="Status"><xs:restriction base="xs:string"><xs:enumeration value="placed"/><xs:enumeration value="paid"/><xs:enumeration value="shipped"/></xs:restriction></xs:simpleType>',
        '  <xs:simpleType name="Code"><xs:restriction base="xs:string"><xs:pattern value="[A-Z]{3}"/></xs:restriction></xs:simpleType>',
        '  <xs:complexType name="Line"><xs:sequence><xs:element name="sku" type="xs:token"/><xs:element name="quantity" type="xs:int"/></xs:sequence></xs:complexType>')]);
      equal(cmpFitSaid(), '11 changes to what data is to look like. After 6, data that fitted orders-1.xsd may not fit orders-2.xsd. After 6, data fits orders-2.xsd that did not fit orders-1.xsd. Of 1, allograph cannot tell which way it goes.', 'what is said of the change');
      equal(cmpFits(), [
        ['receipt', 'May no longer fit', 'the element is gone \u00b7 a document that has it no longer fits'],
        ['Order.channel', 'May no longer fit + Fits now', 'added, and must be there \u00b7 what was written before has none, and what has it did not fit before'],
        ['Order.note', 'May no longer fit', 'removed \u00b7 what has it no longer fits'],
        ['Order.line', 'Fits now', 'Line \u2192 Line[] \u00b7 what is of the type now may not have been before'],
        ['Order.total', 'Fits now', 'int \u2192 long \u00b7 what is of the type now may not have been before'],
        ['Order.@id', 'May no longer fit', 'must be there now \u00b7 what has none no longer fits'],
        ['Order', 'May no longer fit + Fits now', 'the order of its elements changed \u00b7 what is written in the order customer, line, total no longer fits'],
        ['Status', 'Fits now', '1 value added: shipped \u00b7 a value that was added did not fit before'],
        ['Code', 'Cannot tell', 'string, pattern [A-Z]{2} \u2192 string, pattern [A-Z]{3} \u00b7 allograph cannot tell which of the two takes more'],
        ['Line.sku', 'May no longer fit', 'string \u2192 token \u00b7 what was of the type before may not be of it now'],
        ['invoice', 'Fits now', 'a new element at the top \u00b7 a document may start with it now']
      ], 'the changes of the XML Schema');
    });
    await check('the schemas of two versions of an API description are held against each other too', async () => {
      await compareFiles(['orders-1.yaml', ordersApi('    Order:\n      type: object\n      required: [id]\n      properties:\n        id:\n          type: string\n        state:\n          type: string\n          enum: [open, closed]\n        buyer:\n          type: object\n          properties:\n            name:\n              type: string\n')],
        ['orders-2.yaml', ordersApi('    Order:\n      type: object\n      required: [id, state]\n      properties:\n        id:\n          type: string\n        state:\n          type: string\n          enum: [open, closed, held]\n        buyer:\n          type: object\n          required: [name]\n          properties:\n            name:\n              type: string\n')]);
      equal(cmpFits(), [['Order.state', 'May no longer fit', 'must be there now \u00b7 what has none no longer fits'], ['Order.state', 'Fits now', '1 value added: held \u00b7 a value that was added did not fit before'],
        ['Order.buyer.name', 'May no longer fit', 'must be there now \u00b7 what has none no longer fits']], 'the changes to the schemas that the description keeps');
    });
    await check('what is only said of a schema changes nothing for data, and two files that are no schemas have no such part', async () => {
      await compareFiles(['one.schema.json', JSON.stringify({ $schema: SHOP_WAS.$schema, title: 'A', type: 'object', properties: { x: { type: 'string' } } })],
        ['two.schema.json', JSON.stringify({ $schema: SHOP_WAS.$schema, title: 'A', type: 'object', description: 'said more', properties: { x: { type: 'string', description: 'its x' } } })]);
      equal([cmpFitSaid(), cmpFits()], ['Nothing that allograph reads of the two changes what data is to look like: what fits one.schema.json fits two.schema.json, and the other way round.', []], 'two schemas that say more and ask the same');
      await compareFiles(['a.mmd', 'flowchart LR\n  a --> b\n'], ['b.mmd', 'flowchart LR\n  a --> c\n']);
      equal(cmpFitSaid(), null, 'two flowcharts');
      $('cmp-close').click();
    });
  });

  // What real versions of schemas showed. Two versions of an XML Schema whose members become of
  // other types: two types with the same members that are one type now, a type in place of one
  // that held less, a union, a word that takes more, a text that is narrowed, a narrowing that
  // is written at the attribute, and a list of values where a boolean was.
  const changesXsd = (...body) => ['<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns="https://example.com/changes" targetNamespace="https://example.com/changes">', ...body, '</xs:schema>', ''].join('\n');
  const callbackType = (name) => `  <xs:complexType name="${name}"><xs:sequence><xs:element name="note" type="xs:string"/></xs:sequence><xs:attribute name="method" type="xs:string"/></xs:complexType>`;
  const CHANGES_WAS = changesXsd('  <xs:element name="changes" type="Changes"/>', '  <xs:complexType name="Changes">', '    <xs:sequence>', '      <xs:element name="before" type="Before"/>', '      <xs:element name="after" type="After"/>',
    '      <xs:element name="where" type="Where"/>', '    </xs:sequence>', '    <xs:attribute name="run" type="xs:boolean"/>', '    <xs:attribute name="order" type="xs:int"/>', '    <xs:attribute name="author" type="xs:string"/>',
    '    <xs:attribute name="size" type="xs:positiveInteger"/>', '    <xs:attribute name="lazy" type="xs:boolean"/>', '  </xs:complexType>', callbackType('Before'), callbackType('After'),
    '  <xs:complexType name="Where"><xs:sequence><xs:element name="table" type="xs:string"/></xs:sequence></xs:complexType>');
  const CHANGES_NOW = changesXsd('  <xs:element name="changes" type="Changes"/>', '  <xs:complexType name="Changes">', '    <xs:sequence>', '      <xs:element name="before" type="Callback"/>', '      <xs:element name="after" type="Callback"/>',
    '      <xs:element name="where" type="Place"/>', '    </xs:sequence>', '    <xs:attribute name="run" type="BooleanExp"/>', '    <xs:attribute name="order" type="xs:token"/>', '    <xs:attribute name="author" type="NonEmpty"/>',
    '    <xs:attribute name="size"><xs:simpleType><xs:restriction base="xs:int"><xs:minInclusive value="16"/></xs:restriction></xs:simpleType></xs:attribute>', '    <xs:attribute name="lazy" type="Lazy"/>', '  </xs:complexType>', callbackType('Callback'),
    '  <xs:complexType name="Place"><xs:sequence><xs:element name="table" type="xs:string"/><xs:element name="schema" type="xs:string"/></xs:sequence></xs:complexType>',
    '  <xs:simpleType name="Expression"><xs:restriction base="xs:string"><xs:pattern value="\\$\\{.+\\}"/></xs:restriction></xs:simpleType>', '  <xs:simpleType name="BooleanExp"><xs:union memberTypes="xs:boolean Expression"/></xs:simpleType>',
    '  <xs:simpleType name="NonEmpty"><xs:restriction base="xs:string"><xs:minLength value="1"/></xs:restriction></xs:simpleType>',
    '  <xs:simpleType name="Lazy"><xs:restriction base="xs:string"><xs:enumeration value="default"/><xs:enumeration value="true"/><xs:enumeration value="false"/></xs:restriction></xs:simpleType>');
  // And two of a JSON Schema: a list of values that is kept under a name now, with the same
  // values and with one more, a list where any text was, a whole number in a format, a list of
  // one of two, a type where any object was, a type of another file at the address of its next
  // version, and a whole number where a list of texts was. Its title ends in a full stop.
  const PAY_TAG = { type: 'object', properties: { name: { type: 'string' } } };
  const PAY_WAS = {
    $schema: SHOP_WAS.$schema, title: 'Payment.', type: 'object',
    properties: { state: { enum: ['open', 'paid'] }, kind: { enum: ['card', 'cash'] }, method: { type: 'string' }, tries: { type: 'integer' }, tags: { type: 'array', items: { $ref: '#/$defs/Tag' } }, extra: { type: 'object' },
      amount: { $ref: 'https://example.com/defs/1.0.0/money.json' }, fee: { $ref: 'https://example.com/base/money.json' }, code: { enum: ['a', 'b'] } },
    $defs: { Tag: PAY_TAG }
  };
  const PAY_NOW = {
    $schema: SHOP_WAS.$schema, title: 'Payment.', type: 'object',
    properties: { state: { $ref: '#/$defs/State' }, kind: { $ref: '#/$defs/Kind' }, method: { enum: ['card', 'cash'] }, tries: { type: 'integer', format: 'int32' }, tags: { type: 'array', items: { oneOf: [{ $ref: '#/$defs/Tag' }, { $ref: '#/$defs/Ref' }] } },
      extra: { $ref: '#/$defs/Extra' }, amount: { $ref: 'https://example.com/defs/1.1.0/money.json' }, fee: { $ref: 'https://example.com/base/money.json' }, code: { type: 'integer' } },
    $defs: { Tag: PAY_TAG, Ref: { type: 'object', properties: { to: { type: 'string' } } }, State: { enum: ['open', 'paid'] }, Kind: { enum: ['card', 'cash', 'voucher'] }, Extra: { type: 'object', properties: { note: { type: 'string' } } } }
  };
  test('Compare: what real versions of schemas showed', {}, async (check) => {
    await ready();
    await openCompare();
    await check('a member that is of another type now is held against what the two types are, and where that cannot be told it is said', async () => {
      await compareFiles(['changes-1.xsd', CHANGES_WAS], ['changes-2.xsd', CHANGES_NOW]);
      equal(cmpFitSaid(), '6 changes to what data is to look like. After 2, data that fitted changes-1.xsd may not fit changes-2.xsd. After 3, data fits changes-2.xsd that did not fit changes-1.xsd. Of 2, allograph cannot tell which way they go.', 'what is said of the change');
      equal(cmpFits(), [
        ['Changes.where', 'Cannot tell', 'Where \u2192 Place \u00b7 allograph cannot tell which of the two takes more'],
        ['Changes.@run', 'Fits now', 'boolean \u2192 BooleanExp \u00b7 what is of the type now may not have been before'],
        ['Changes.@order', 'Fits now', 'int \u2192 token \u00b7 what is of the type now may not have been before'],
        ['Changes.@author', 'May no longer fit', 'string \u2192 NonEmpty \u00b7 what was of the type before may not be of it now'],
        ['Changes.@size', 'Cannot tell', 'positiveInteger \u2192 int, from 16 \u00b7 allograph cannot tell which of the two takes more'],
        ['Changes.@lazy', 'May no longer fit + Fits now', 'boolean \u2192 Lazy \u00b7 what was of the one type is not of the other']
      ], 'the two types of the same members that are one now are no change, and each of the others by what its type is');
    });
    await check('a list of values under a name is the list that stood at the member, a number in a format is a number, and a list of one of several is a list', async () => {
      await compareFiles(['payment.schema.json', JSON.stringify(PAY_WAS, null, 2)], ['payment.schema.json', JSON.stringify(PAY_NOW, null, 2)]);
      equal(cmpFitSaid(), '6 changes to what data is to look like. After 4, data that fitted the version before may not fit the version after. After 3, data fits the version after that did not fit the version before.', 'what is said of the change');
      equal(cmpFits(), [
        ['Payment.kind', 'Fits now', '1 value added: voucher \u00b7 a value that was added did not fit before'],
        ['Payment.method', 'May no longer fit', 'one of a list of values now: card, cash \u00b7 what is none of the values no longer fits'],
        ['Payment.tries', 'May no longer fit', 'integer \u2192 int32 \u00b7 what was of the type before may not be of it now'],
        ['Payment.tags', 'Fits now', 'Tag[] \u2192 (Tag | Ref)[] \u00b7 what is of the type now may not have been before'],
        ['Payment.extra', 'May no longer fit', 'object \u2192 Extra \u00b7 what was of the type before may not be of it now'],
        ['Payment.code', 'May no longer fit + Fits now', 'no longer one of a list of values: integer \u00b7 what is none of the values may fit now, and one of the values may no longer fit']
      ], 'the list of the same values under a name and the type at its next address are no change; the name of the schema ends in a full stop, and no row has two');
    });
    await check('a file of definitions alone, and an object with properties that names no "$schema", are schemas and are held against each other', async () => {
      await compareFiles(['defs.json', JSON.stringify({ description: 'Definitions that others refer to', definitions: { Size: { type: 'integer' } } })], ['defs.json', JSON.stringify({ description: 'Definitions that others refer to', definitions: { Size: { type: 'string' } } })]);
      equal(cmpFits(), [['Size', 'May no longer fit + Fits now', 'integer \u2192 string \u00b7 what was of the one type is not of the other']], 'the file of definitions');
      await compareFiles(['person.json', JSON.stringify({ title: 'Person', type: 'object', properties: { name: { type: 'string' } } })], ['person.json', JSON.stringify({ title: 'Person', type: 'object', required: ['name'], properties: { name: { type: 'string' } } })]);
      equal(cmpFits(), [['Person.name', 'May no longer fit', 'must be there now \u00b7 what has none no longer fits']], 'the object with properties');
    });
    await check('several types under other names are said as several', async () => {
      const pair = (a, b) => JSON.stringify({ $schema: SHOP_WAS.$schema, title: 'Pair', type: 'object', properties: { x: { $ref: `#/$defs/${a}` }, y: { $ref: `#/$defs/${b}` } }, $defs: { [a]: { type: 'object', properties: { a: { type: 'string' } } }, [b]: { type: 'object', properties: { b: { type: 'string' } } } } });
      await compareFiles(['a.schema.json', pair('A1', 'B1')], ['b.schema.json', pair('A2', 'B2')]);
      equal([cmpFitSaid(), cmpFits()], ['Nothing that allograph reads of the two changes what data is to look like: what fits a.schema.json fits b.schema.json, and the other way round. 2 types have another name and are otherwise the same: A1 is A2, B1 is B2. '
        + 'Data does not say what its types are called.', []], 'two types that are called otherwise');
    });
    await check('of a schema with more types than are read, only what was read is spoken of', async () => {
      const many = (kind) => JSON.stringify({ $schema: SHOP_WAS.$schema, title: 'Many', type: 'object', $defs: Object.fromEntries(Array.from({ length: 801 }, (_, i) => [`T${i}`, { type: i === 5 ? kind : 'string' }])) });
      await compareFiles(['many.schema.json', many('string')], ['many.schema.json', many('integer')]);
      equal(cmpFitSaid(), '1 change to what data is to look like. After it, data that fitted the version before may not fit the version after. After it, data fits the version after that did not fit the version before. '
        + 'Only the first 800 types of each were read: what the others changed is not said.', 'a change in what was read');
      await compareFiles(['many.schema.json', many('string')], ['more.schema.json', many('string')]);
      equal(cmpFitSaid(), 'Nothing in the types that allograph read of the two changes what data is to look like. Only the first 800 types of each were read: what the others changed is not said.', 'no change in what was read: nothing is said of all that fits');
      $('cmp-close').click();
    });
  });

  /* ============================================================
     REVIEW: a change as one document
     ============================================================ */
  // The review that the window saves: its name, its text, and the page that the text is.
  async function savedReview() {
    const file = await output(() => $('cmp-review').click(), 'the review');
    return { name: file.name, type: file.type, text: file.text, page: new DOMParser().parseFromString(file.text, 'text/html') };
  }
  const textOf = (node) => node.textContent.replace(/\s+/g, ' ').trim();
  const saidOf = (page, selector) => [...page.querySelectorAll(selector)].map(textOf);
  // What stands in each part of the things that a selector finds: the cells of a row, the number and the words of a tile.
  const partsOf = (page, selector) => [...page.querySelectorAll(selector)].map((one) => [...one.children].map(textOf));
  const rowsOf = (page, selector) => [...page.querySelectorAll(`${selector} tbody tr`)].map((row) => [...row.children].map(textOf));
  // The tables under a heading of the page, up to the next heading of its rank: the rows of each.
  const under = (page, section, title) => {
    const head = [...page.querySelectorAll(`#${section} h3`)].find((h) => h.firstChild.textContent === title);
    const rows = [];
    for (let at = head && head.nextElementSibling; at && at.tagName !== 'H3'; at = at.nextElementSibling) if (at.tagName === 'TABLE') rows.push(...[...at.querySelectorAll('tbody tr')].map((row) => [...row.children].map(textOf)));
    return rows;
  };
  const ruleOf = (page, text) => {
    const rule = [...page.querySelectorAll('#rules .rule')].find((one) => one.querySelector('code').textContent === text);
    return rule ? [rule.dataset.state, textOf(rule.querySelector('.state')), [...rule.querySelectorAll('tr')].map((row) => [...row.children].map(textOf))] : null;
  };
  const stack = (lines) => ['services:', ...lines.flatMap(([name, image, needs]) => [`  ${name}:`, `    image: ${image}`, ...(needs ? [`    depends_on: [${needs}]`] : [])]), ''].join('\n');
  const STACK_WAS = stack([['web', 'nginx:1.25', 'api'], ['api', 'shop/api:1.4', 'db, cache'], ['worker', 'shop/worker:1.4', 'db'], ['db', 'postgres:16'], ['cache', 'redis:7', 'api'], ['reports', 'shop/reports:1.0', 'worker'], ['mailer', 'shop/mailer:1.0']]);
  const STACK_NOW = stack([['web', 'nginx:1.27', 'api, db'], ['api', 'shop/api:2.0', 'db, queue'], ['worker', 'shop/worker:2.0', 'db, queue'], ['db', 'postgres:16'], ['queue', 'rabbitmq:3'], ['reports', 'shop/reports:1.0', 'worker'], ['mailer', 'shop/mailer:1.0']]);
  const STACK_RULES = '# what the stack is to keep to\nno cycles\nonly: api, worker -> db\nno: web ->> queue\nno: worker -> db\nlayers: web > api, worker > db, cache, queue\nno: legacy* -> db\nmust: a -> b\n';
  test('Review: a change as one document, with what it reaches and the rules it breaks', {}, async (check) => {
    await ready();
    await openRules();
    await writeRules(STACK_RULES);
    await closeRules();
    await openCompare();
    let review;
    await check('a review is of two files that are compared, and is one file that loads and runs nothing', async () => {
      await sideFile('after', 'compose.yaml', STACK_NOW);
      equal($('cmp-review').disabled, true, 'whether there is a review of one file');
      await sideFile('before', 'compose.before.yaml', STACK_WAS);
      await compared();
      equal($('cmp-review').disabled, false, 'whether there is a review of two');
      review = await savedReview();
      equal([review.name, review.type.split(';')[0], toasts()], ['compose-review.html', 'text/html', ['Saved compose-review.html']], 'the file, and what allograph says');
      equal([review.page.title, review.page.documentElement.lang, textOf(review.page.querySelector('h1')), partsOf(review.page, '.files tr')],
        ['Review: compose.before.yaml \u2192 compose.yaml', 'en', 'compose.before.yaml \u2192 compose.yaml',
          [['Before', 'compose.before.yaml Docker Compose file, 7 components, 5 dependencies (6 lines)'], ['After', 'compose.yaml Docker Compose file, 7 components, 7 dependencies']]], 'what it is of');
      equal([review.page.querySelectorAll('script, link, img, iframe, object, embed, a, form, video, audio, source, base').length, review.page.querySelectorAll('style').length, /https?:|url\(|@import|\bsrc=|\bhref=|\bon[a-z]+=/i.test(review.text)],
        [0, 1, false], 'what it has that loads or runs, its styles, and whether it names an address');
      equal(partsOf(review.page, '.tile'), [['9', 'differences in what the two hold'], ['2', 'places newly break a rule'], ['1', 'other component with a way to or from what changed']], 'what it says first');
    });
    await check('what changed is the comparison, with the line of each thing in the file that has it', async () => {
      equal(textOf(review.page.querySelector('#changes .sum')), cmpSummary(), 'the summary, against the window');
      equal(saidOf(review.page, '#changes h3'), ['Components added1', 'Components removed1', 'Components changed3', 'Dependencies added3', 'Dependencies removed1'], 'the groups');
      equal([under(review.page, 'changes', 'Components added'), under(review.page, 'changes', 'Components removed')], [[['queue', 'with 2 dependencies', 'after: line 13']], [['cache', 'with 1 dependency', 'before: line 13']]], 'what came and went');
      equal(under(review.page, 'changes', 'Components changed'), [['web', 'image: nginx:1.25 \u2192 nginx:1.27', 'before: line 3 \u00b7 after: line 3'], ['api', 'image: shop/api:1.4 \u2192 shop/api:2.0', 'before: line 6 \u00b7 after: line 6'],
        ['worker', 'image: shop/worker:1.4 \u2192 shop/worker:2.0', 'before: line 9 \u00b7 after: line 9']], 'what changed of a component');
      equal([under(review.page, 'changes', 'Dependencies added'), under(review.page, 'changes', 'Dependencies removed')],
        [[['web \u2192 db', '', 'after: line 4'], ['api \u2192 queue', '', 'after: line 7'], ['worker \u2192 queue', '', 'after: line 10']], [['api \u2194 cache', '', 'before: line 7']]], 'the dependencies');
    });
    await check('what the change reaches: what leads to each component that it touches, and what each leads to', async () => {
      equal(textOf(review.page.querySelector('#reach .sum')), 'The change touches 5 of the 7 components of compose.yaml, and removes 1 that compose.before.yaml had. Of the 2 others, 1 leads to a component that it touches; 1 has no way to them or from them.', 'the summary');
      equal(rowsOf(review.page, '#reach .reach'), [
        ['api', 'changed, 1 dependency added, 1 dependency removed', '1 \u00b7 web', '2 \u00b7 db, queue'],
        ['db', '1 dependency added', '4 \u00b7 api, web, worker, reports', 'none'],
        ['queue', 'added, 2 dependencies added', '4 \u00b7 api, worker, reports, web', 'none'],
        ['web', 'changed, 1 dependency added', 'none', '3 \u00b7 api, db, queue'],
        ['worker', 'changed, 1 dependency added', '1 \u00b7 reports', '2 \u00b7 db, queue']
      ], 'the components that it touches');
      equal([saidOf(review.page, '#reach .lost th'), rowsOf(review.page, '#reach .lost')], [['Removed', 'Led to it', 'It led to'], [['cache', '2 \u00b7 api, web', '2 \u00b7 api, db']]], 'the one that it removes, as it stood before');
    });
    await check('the rules, held against both: what is new with the change, what is still so, and what became of what is so no longer', async () => {
      equal(textOf(review.page.querySelector('#rules .sum')), 'compose.yaml breaks 3 of 5 rules, in 3 places: 2 new with this change and 1 as before. Of the 3 places that broke a rule in compose.before.yaml, 1 is still violated and 2 are removed from scope. '
        + 'A place that is removed from scope is not repaired: what broke the rule is no longer there to hold it against. 1 rule speaks of nothing that compose.yaml has. 1 line of the rules is no rule.', 'the summary');
      equal(saidOf(review.page, '#rules .rule code'), ['no cycles', 'only: api, worker -> db', 'no: web ->> queue', 'no: worker -> db', 'layers: web > api, worker > db, cache, queue', 'no: legacy* -> db', 'must: a -> b'], 'the rules, as they are written');
      equal([ruleOf(review.page, 'no cycles'), ruleOf(review.page, 'only: api, worker -> db'), ruleOf(review.page, 'no: web ->> queue'), ruleOf(review.page, 'no: worker -> db')], [
        ['holds', 'Holds', [['Removed from scope', 'api \u2192 cache \u2192 api a way round of 2 components \u00b7 cache is not in compose.yaml', 'before: line 7']]],
        ['broken', 'Broken \u00b7 1', [['New with this change', 'web \u2192 db', 'after: line 4']]],
        ['broken', 'Broken \u00b7 1', [['New with this change', 'web \u2192 queue through api', 'after: line 4']]],
        ['broken', 'Broken \u00b7 1', [['Still violated', 'worker \u2192 db', 'after: line 10']]]
      ], 'what is found of four of them');
      equal([ruleOf(review.page, 'layers: web > api, worker > db, cache, queue'), ruleOf(review.page, 'no: legacy* -> db').slice(0, 2), ruleOf(review.page, 'must: a -> b').slice(0, 2)], [
        ['holds', 'Holds', [['Removed from scope', 'cache \u2192 api the layer \u201cdb, cache, queue\u201d leads back to \u201capi, worker\u201d \u00b7 cache is not in compose.yaml', 'before: line 15']]],
        ['idle', 'Nothing to hold it against'], ['error', 'Not a rule']
      ], 'and of the other three');
    });
    await check('a guess that is not confirmed is said, and a name is written as it stands, whatever is in it', async () => {
      await sideFile('before', 'crm.before.yaml', 'services:\n  "Customer Manager":\n    image: crm:1\n    depends_on: [payments]\n  payments:\n    image: pay:1\n');
      await sideFile('after', 'R&D stack.yaml', 'services:\n  "Customer Service":\n    image: crm:1\n    depends_on: [payments]\n  payments:\n    image: pay:1\n    depends_on: ["Billing & <Ledger"]\n  "Billing & <Ledger":\n    image: "led<ger>&co:2"\n');
      await compared();
      equal(cmpRows('open').map((row) => row[0]), ['Customer Manager \u2192 Customer Service'], 'what is to confirm');
      const guessed = await savedReview();
      equal([guessed.name, textOf(guessed.page.querySelector('h1')), textOf(guessed.page.querySelector('.notice'))],
        ['R&D stack-review.html', 'crm.before.yaml \u2192 R&D stack.yaml', '1 component may be another under a new name: that is not confirmed, and what leads to and from it is not in this review yet.'], 'the review, and what it says of the guess');
      ok(guessed.text.includes('R&amp;D stack.yaml') && guessed.text.includes('Billing &amp; &lt;Ledger') && !/<Ledger|<ger>/.test(guessed.text), `the names are written into the page as they are: ${show(guessed.text.slice(guessed.text.indexOf('<main>'), guessed.text.indexOf('<main>') + 900))}`);
      equal(rowsOf(guessed.page, '#reach .reach').map((row) => row.slice(0, 2)), [['Billing & <Ledger', 'added, 1 dependency added'], ['Customer Service', 'possibly Customer Manager under another name'], ['payments', '1 dependency added']], 'the components that the change touches');
      cmpAnswer('open', 'Customer Manager', 'The same');
      await until(() => cmpRows('renamed').length, 'the rename');
      const answered = await savedReview();
      equal([answered.page.querySelector('.notice'), rowsOf(answered.page, '#reach .reach').map((row) => row.slice(0, 2))[1]], [null, ['Customer Service', 'was Customer Manager']], 'the review once it is said that the two are the same');
    });
    await check('with no rules there is none to hold it against, and a level of detail is said', async () => {
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await openRules();
      await writeRules('');
      await closeRules();
      await openCompare();
      [...$('cmp-level').querySelectorAll('button')].find((button) => button.textContent === 'Groups only').click();
      await compared();
      const plain = await savedReview();
      equal([partsOf(plain.page, '.tile')[1], textOf(plain.page.querySelector('#rules .sum')), plain.page.querySelectorAll('#rules .rule').length, textOf(plain.page.querySelector('header .hint'))],
        [['\u2013', 'no rule to hold it against'], 'No rules are written. In allograph they are under File > Rules, one to a line.', 0, 'Level of detail: groups only. All of this review is at that level.'], 'what it says of the rules, and of the level');
    });
  });

  // A description as a tool writes it, with its keys in the order of the alphabet: the key that
  // says what it is comes after all that the description holds.
  const sortedApi = (more) => JSON.stringify({
    components: { schemas: {
      Order: { type: 'object', properties: { buyer: { $ref: '#/components/schemas/User' }, ...(more ? { invoice: { $ref: '#/components/schemas/Invoice' } } : {}) } },
      ...(more ? { Invoice: { type: 'object', properties: { total: { type: 'number' } } } } : {}), User: { type: 'object', properties: { name: { type: 'string' } } }
    } },
    info: { description: 'What the shop sells. '.repeat(1100), title: 'Shop', version: more ? '2.0' : '1.0' }, openapi: '3.0.3',
    paths: { '/orders': { get: { responses: { 200: { description: 'The orders', content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' } } } } } } } }
  }, null, 1);
  const LATE_SWAGGER = `definitions:\n  User:\n    type: object\n    description: >-\n      ${'A person who buys. '.repeat(1200)}\n    properties:\n      name:\n        type: string\ninfo:\n  title: Shop\n  version: "1.0"\n`
    + 'paths:\n  /users:\n    get:\n      responses:\n        "200":\n          description: The users\n          schema:\n            $ref: "#/definitions/User"\nswagger: "2.0"\n';
  // Three services that lead round, and the same three with two of them only.
  const RING = [['a', 'x:1', 'b'], ['b', 'x:1', 'a, c'], ['c', 'x:1', 'a']];
  const RING_OF_TWO = [['a', 'x:1', 'b'], ['b', 'x:1', 'a'], ['c', 'x:1']];
  // The package that the window saves, as the review above.
  async function savedPackage() {
    const file = await output(() => $('cmp-package').click(), 'the package');
    return { name: file.name, type: file.type, text: file.text, page: new DOMParser().parseFromString(file.text, 'text/html') };
  }
  test('Review: a package has the two files drawn, with what changed marked on the drawings', {}, async (check) => {
    await ready();
    await openCompare();
    let pack;
    // The marks on one of the two drawings: how each thing is marked, by its name.
    const marksOn = (side) => [...pack.page.querySelectorAll(`figure.drawing[data-side="${side}"] rect[data-mark]`)].map((rect) => `${rect.dataset.mark}: ${rect.querySelector('title').textContent.replace(/^.*: /, '')}`).sort();
    const WAS = 'flowchart LR\n  web[Web App] --> api[Order API]\n  api --> mail[Mailer]\n';
    const NOW = 'flowchart LR\n  web[Web App] --> api[Order API]\n  api --> q[[Queue]]\n';
    await check('the two drawings, before and after, in one page that runs nothing and takes nothing from an address', async () => {
      equal($('cmp-package').disabled, true, 'whether there is a package of no files');
      await compareFiles(['shop.mmd', WAS], ['shop.mmd', NOW]);
      equal($('cmp-package').disabled, false, 'whether there is a package of two');
      pack = await savedPackage();
      equal([pack.name, pack.type.split(';')[0], toasts()], ['shop-review-package.html', 'text/html', ['Saved shop-review-package.html']], 'the file, and what allograph says');
      equal([pack.page.querySelectorAll('figure.drawing svg').length, pack.page.querySelectorAll('script, link, img, iframe, object, embed, form, video, audio, base').length, /(?:href|src)="(?!#|data:)/i.test(pack.text), /\son[a-z]+="/i.test(pack.text)],
        [2, 0, false, false], 'its drawings, what it has that loads or runs, and whether it names an address to take something from');
      equal(saidOf(pack.page, 'figure.drawing figcaption'), ['Before shop.mmd, the version before \u00b7 2 marked', 'After shop.mmd, the version after \u00b7 2 marked'], 'what stands over each drawing');
    });
    await check('what was removed is marked on the drawing before, what was added on the one after, and the ends of a changed dependency on both', async () => {
      equal([marksOn('before'), marksOn('after')], [['line: Order API', 'removed: Mailer'], ['added: Queue', 'line: Order API']], 'the marks');
      equal(saidOf(pack.page, '.legend span'), ['Added', 'Removed', 'An end of a dependency that was added, removed or changed'], 'what the marks mean');
    });
    await check('a package is the review with its drawings, and the review itself stays a page with no drawing', async () => {
      ok(pack.page.querySelector('#drawings') && pack.page.querySelector('#changes') && pack.page.querySelector('#reach') && pack.page.querySelector('#rules'), 'the package lacks a part of a review');
      const review = await savedReview();
      equal([review.name, review.page.querySelectorAll('svg, figure').length, review.page.querySelector('#drawings')], ['shop-review.html', 0, null], 'the plain review');
    });
    await check('a class is found on its drawing by its name, with its members under it, and a file that is not drawn has no drawing', async () => {
      await compareFiles(
        ['model.puml', '@startuml\nclass Order {\n  +id: int\n}\nclass Invoice\nOrder --> Invoice\n@enduml\n'],
        ['model.puml', '@startuml\nclass Order {\n  +id: int\n  +total: Money\n}\nclass Payment\nOrder --> Payment\n@enduml\n']
      );
      pack = await savedPackage();
      equal([marksOn('before'), marksOn('after')], [['changed: Order', 'removed: Invoice'], ['added: Payment', 'changed: Order']], 'the marks on two class diagrams');
      await compareFiles(['shop.graphml', archFile('shop.graphml')], ['shop.mmd', ARCH['shop.mmd']]);
      pack = await savedPackage();
      equal([pack.page.querySelectorAll('figure.drawing[data-side="before"] svg').length, pack.page.querySelectorAll('figure.drawing[data-side="after"] svg').length], [0, 1], 'which of the two is drawn');
      ok(/^allograph draws no /.test(textOf(pack.page.querySelector('figure.drawing[data-side="before"] .hint'))), `the page says ${show(textOf(pack.page.querySelector('figure.drawing[data-side="before"]')))}`);
    });
    $('cmp-close').click();
    await until(() => !isOpen('modal-compare'), 'the window to close');
  });

  // What a package carries besides the review, as the fields of the window have it.
  const packSays = () => $('cmp-pack-said').textContent;
  const notesWrong = () => [...document.querySelectorAll('#cmp-notes-said li')].map((line) => line.textContent);
  const rowTags = (group) => [...document.querySelectorAll(`#cmp-result [data-group="${group}"] .cmp-row`)].map((row) => [row.querySelector('b').textContent, [...row.querySelectorAll('.cmp-tags span')].map((tag) => tag.textContent).join(' ')]);
  async function writeField(id, text, kept) {
    $(id).value = text;
    $(id).dispatchEvent(new Event('input', { bubbles: true }));
    await until(kept, `what was written in ${id} to be kept`);
  }
  // Gives the window a reviewer's answers as a file, and says what allograph says of them.
  async function giveAnswers(name, content) {
    clearToasts();
    const data = new DataTransfer();
    data.items.add(new File([content], name));
    $('cmp-answers-input').files = data.files;
    $('cmp-answers-input').dispatchEvent(new Event('change'));
    await until(() => toasts().length, 'what allograph says of the answers');
    return toasts();
  }
  test('Review: a package with notes on the change, what it rests on, names left out, the two files and a reviewer\u2019s answers', {}, async (check) => {
    await ready();
    await openCompare();
    const WAS = 'flowchart LR\n  web[Web App] --> api[Order API]\n  api --> mail[Mailer]\n';
    const NOW = 'flowchart LR\n  web[Web App] --> api[Order API]\n  api --> q[[Queue]]\n';
    const NOTES = 'comment Queue: It takes over from the mailer\nquestion Order API -> Queue: Is the queue durable?\nquestion: Who signs this off?\nnonsense here\n';
    const bar = (n) => `\u25ae\u25ae${n}\u25ae\u25ae`;
    let pack;
    // The notes of the package: of each its number, its kind, what it is on, what it says, and what was answered.
    const notesIn = () => [...pack.page.querySelectorAll('#discussion .note')].map((note) => [note.id, note.dataset.kind, ...[...note.querySelectorAll('div span, p')].map(textOf)]);
    const evidence = () => [...pack.page.querySelectorAll('#evidence tbody tr')].map((row) => [row.dataset.state, textOf(row.children[0])]);
    const evidenceOf = (what) => { const row = [...pack.page.querySelectorAll('#evidence tbody tr')].find((one) => textOf(one.children[0]) === what); return row ? textOf(row.children[2]) : null; };
    await check('a note is a line of text, on a component, on a dependency or on the change as a whole, and a row starts one', async () => {
      await compareFiles(['shop.mmd', WAS], ['shop.mmd', NOW]);
      equal([$('cmp-pack').open, packSays()], [false, 'the review and its two drawings, and nothing more'], 'the fields before anything is written');
      [...document.querySelectorAll('#cmp-result [data-group="added"] .cmp-row')].find((row) => row.querySelector('b').textContent === 'Queue').querySelector('.cmp-add').click();
      equal([$('cmp-pack').open, $('cmp-notes').value, document.activeElement === $('cmp-notes')], [true, 'comment Queue: ', true], 'what the button of a row starts');
      await writeField('cmp-notes', NOTES, () => Object.values(saved().reviewNotes || {}).includes(NOTES));
      await until(() => /2 questions/.test(packSays()), 'the notes to be read');
      equal([packSays(), notesWrong()], ['1 comment \u00b7 2 questions', ['Line 4: Not a note. A line starts with \u201ccomment\u201d, \u201cquestion\u201d or \u201canswer:\u201d.']], 'what the window says of the notes');
      equal([rowTags('added'), rowTags('linesAdded'), rowTags('removed')], [[['Queue', 'C1']], [['Order API \u2192 Queue', 'Q1']], [['Mailer', '']]], 'the notes at the rows that they are on');
    });
    await check('the package has the notes, each at what it is on: at its row, and on the drawing at its component', async () => {
      pack = await savedPackage();
      equal(notesIn(), [['c1', 'comment', 'Comment on Queue', 'It takes over from the mailer'], ['q1', 'question', 'Question on Order API \u2192 Queue', 'Is the queue durable?', 'Not answered yet.'], ['q2', 'question', 'Question on the change as a whole', 'Who signs this off?', 'Not answered yet.']], 'the notes of the package');
      equal([...pack.page.querySelectorAll('#changes a.tag')].map((tag) => [textOf(tag.closest('tr').children[0]), tag.getAttribute('href')]), [['Queue C1', '#c1'], ['Order API \u2192 Queue Q1', '#q1']], 'the notes at the rows of what changed');
      equal([...pack.page.querySelectorAll('figure.drawing text[data-note]')].map((label) => [label.closest('figure').dataset.side, label.textContent]), [['after', 'C1']], 'the notes on the drawings');
      equal(textOf(pack.page.querySelector('#discussion .sum')), '1 comment and 2 questions on this change. 0 of 2 questions are answered.', 'what the package says of the notes');
      equal([pack.page.querySelectorAll('script, link, img, iframe, object, embed, form, video, audio, base').length, /(?:href|src)="(?!#|data:)/i.test(pack.text), /\son[a-z]+="/i.test(pack.text)], [0, false, false], 'what the package has that loads or runs');
      const review = await savedReview();
      equal([review.page.querySelector('#discussion, #evidence, #sources'), review.page.querySelectorAll('a').length], [null, 0], 'the plain review, which has none of it');
    });
    await check('the package says what the review rests on, and what limits it', async () => {
      equal(evidence(), [['full', 'Before: shop.mmd'], ['full', 'After: shop.mmd'], ['full', 'Names'], ['full', 'Rules'], ['full', 'Drawing before'], ['full', 'Drawing after'], ['plain', 'The two files'], ['part', 'Questions']], 'the rows of the evidence');
      equal([textOf(pack.page.querySelector('#evidence .sum')), evidenceOf('Before: shop.mmd'), evidenceOf('Rules'), evidenceOf('Drawing after'), evidenceOf('Questions')],
        ['One thing limits what this review can say: it is marked below.', 'Read as a Mermaid flowchart, with 3 components and 2 dependencies. Nothing of it is known to be left out.', 'The one rule could be decided.', '2 things that changed are marked on it.', '0 of 2 questions are answered.'], 'what it says of them');
      await compareFiles(['net.mmd', 'flowchart LR\n  a[Alpha] --> b[Beta]\n'], ['net.mmd', 'flowchart LR\n  a[Alpha] --> b[Beta]\n  b --- c[Gamma]\n']);
      equal($('cmp-notes').value, '', 'the notes of two other files');
      pack = await savedPackage();
      equal([evidence().find(([, what]) => what === 'Directions'), evidenceOf('Directions'), pack.page.querySelector('#discussion')],
        [['part', 'Directions'], '1 line of the version after says no direction: where the change reaches along it is listed apart, and a rule that speaks of where a line leads is not decided by it.', null], 'a line that says no direction, in a package with no notes');
    });
    await check('a reviewer\u2019s answers are read from a file or pasted into the notes, and only where they answer these notes', async () => {
      await compareFiles(['shop.mmd', WAS], ['shop.mmd', NOW]);
      equal($('cmp-notes').value, NOTES, 'the notes of the two files, which were kept');
      pack = await savedPackage();
      const reply = pack.page.querySelector('pre.reply').textContent;
      const mark = /^allograph review ([0-9a-f]{8})\nC1: \nQ1: \nQ2: \n$/.exec(reply);
      ok(mark, `the text to answer in is ${show(reply)}`);
      equal(await giveAnswers('reply.txt', 'allograph review 00000000\nQ1: Yes\n'), ['No answer was taken from reply.txt: they were written for other notes than these. The notes have changed since that package was saved, or it is the package of another change.'], 'answers to other notes');
      equal($('cmp-notes').value, NOTES, 'the notes after answers that were not taken');
      equal(await giveAnswers('reply.txt', `Hello,\n\n> allograph review ${mark[1]}\n> Q1: Yes, it is\n> on disk.\n>\n> Q2:\n\nBest regards\n`), ['1 answer taken from reply.txt'], 'answers to these notes, as a mail quotes them');
      equal($('cmp-notes').value, 'comment Queue: It takes over from the mailer\nquestion Order API -> Queue: Is the queue durable?\nanswer: Yes, it is on disk.\nquestion: Who signs this off?\nnonsense here\n', 'the notes with the answer under its question');
      clearToasts();
      $('cmp-notes').value += `allograph review ${mark[1]}\nQ2: The architecture board\n`;
      $('cmp-notes').dispatchEvent(new Event('input', { bubbles: true }));
      await said(/^1 answer taken into the notes$/);
      await until(() => /2 answered/.test(packSays()), 'the answers to be read');
      equal([$('cmp-notes').value.split('\n').slice(3, 6), packSays()], [['question: Who signs this off?', 'answer: The architecture board', 'nonsense here'], '1 comment \u00b7 2 questions, 2 answered'], 'answers that were pasted into the notes');
      pack = await savedPackage();
      equal([notesIn().slice(1).map((note) => note.slice(3)), evidence().find(([, what]) => what === 'Questions'), evidenceOf('Questions')],
        [[['Is the queue durable?', 'Answer Yes, it is on disk.'], ['Who signs this off?', 'Answer The architecture board']], ['full', 'Questions'], '2 of 2 questions are answered.'], 'the answers in the next package');
    });
    await check('names are left out wherever they stand, and the package says that it has done so', async () => {
      await writeField('cmp-redact', 'Order API\nMailer\nshop\nab\n', () => saved().redact === 'Order API\nMailer\nshop\nab\n');
      await until(() => /3 names left out/.test(packSays()), 'the names to be read');
      equal(notesWrong().slice(-1), ['\u201cab\u201d is too short to leave out: a name has three letters or more.'], 'a name that is too short');
      $('cmp-sources').click();
      await until(() => saved().packSources === true, 'the choice to be kept');
      pack = await savedPackage();
      ok(/^Saved redacted-review-package\.html \u00b7 3 names left out, in \d+ places$/.test(toasts()[0]), `allograph says ${show(toasts())}`);
      equal([pack.name, pack.page.title, (pack.text.match(/order[\s_.-]*api|mailer|shop/gi) || []).length], ['redacted-review-package.html', `Review: ${bar(3)}.mmd, before \u2192 after`, 0], 'the name of the file, its title, and how often a name is still in it');
      equal(notesIn().map((note) => note.slice(2, 4)), [['Comment on Queue', `It takes over from the ${bar(2)}`], [`Question on ${bar(1)} \u2192 Queue`, 'Is the queue durable?'], ['Question on the change as a whole', 'Who signs this off?']], 'the notes without the names');
      equal([...pack.page.querySelectorAll('figure.drawing[data-side="before"] rect[data-mark] title')].map((title) => title.textContent.replace(/^.*: /, '')).sort(), [bar(1), bar(2)], 'the marks on the drawing before');
      ok(new RegExp(`^3 names are left out of this package, in \\d+ places: where a number stands between bars, as in ${bar(1)}, a name was\\. The same number is the same name\\.$`).test(evidenceOf('Names left out')), `the evidence says ${show(evidenceOf('Names left out'))}`);
    });
    await check('the two files are in the package as text where that is chosen, and a line that the review names leads to it', async () => {
      equal([...pack.page.querySelectorAll('#sources .source')].map((one) => [one.dataset.side, textOf(one.querySelector('summary')), [...one.querySelectorAll('pre span')].map((line) => line.textContent)]),
        [['before', `Before ${bar(3)}.mmd, the version before \u00b7 3 lines`, ['flowchart LR', `  web[Web App] --> api[${bar(1)}]`, `  api --> mail[${bar(2)}]`]], ['after', `After ${bar(3)}.mmd, the version after \u00b7 3 lines`, ['flowchart LR', `  web[Web App] --> api[${bar(1)}]`, '  api --> q[[Queue]]']]], 'the two files, without the names');
      equal(evidenceOf('The two files'), 'Both are in this package as text: a line that the review names leads to it.', 'what the evidence says of them');
      await writeField('cmp-redact', '', () => !saved().redact);
      await compareFiles(['compose.yaml', STACK_WAS], ['compose.yaml', STACK_NOW]);
      pack = await savedPackage();
      equal(toasts(), ['Saved compose-review-package.html'], 'what allograph says of a package with no name left out');
      const links = [...pack.page.querySelectorAll('td.where a')].map((link) => link.getAttribute('href'));
      ok(links.length > 4 && links.every((to) => /^#(?:before|after)-L\d+$/.test(to) && pack.page.getElementById(to.slice(1))), `the lines that lead somewhere are ${show(links)}`);
      const first = links.find((to) => /^#after-/.test(to));
      equal(pack.page.getElementById(first.slice(1)).textContent, STACK_NOW.split('\n')[Number(first.replace(/\D+/g, '')) - 1], 'the line of the file that a line of the review leads to');
      $('cmp-sources').click();
      await until(() => !saved().packSources, 'the choice to be taken back');
    });
    $('cmp-close').click();
    await until(() => !isOpen('modal-compare'), 'the window to close');
  });

  test('Review: what real files showed of a package', {}, async (check) => {
    await ready();
    await openCompare();
    const bar = (n) => `\u25ae\u25ae${n}\u25ae\u25ae`;
    let pack;
    const marksOn = (side) => [...pack.page.querySelectorAll(`figure.drawing[data-side="${side}"] rect[data-mark]`)].map((rect) => `${rect.dataset.mark}: ${rect.querySelector('title').textContent.replace(/^.*: /, '')}`).sort();
    // The texts of one of the two drawings, without the numbers of the notes on it.
    const textsOn = (side) => [...pack.page.querySelectorAll(`figure.drawing[data-side="${side}"] svg text`)].filter((text) => !text.dataset.note).map((text) => text.textContent.trim()).filter(Boolean);
    const leaveOut = (names) => writeField('cmp-redact', names, () => (saved().redact || '') === names);
    $('cmp-sources').click();
    await until(() => saved().packSources === true, 'the choice to be kept');
    await check('a name that stands over several lines of a drawing, or in the fields of a record, is left out, and so is a name however it is written', async () => {
      const graph = (more) => `digraph {\n  a [label="Order\\nAPI"];\n  b [label="Billing"];\n  c [shape=record, label="{Edge|Agent}"];\n  a -> b;\n  b -> c;\n${more}}\n`;
      await compareFiles(['shop.gv', graph('')], ['shop.gv', graph('  d [label="order_api2"];\n  a -> d;\n')]);
      await leaveOut('Order API\nEdge Agent\n');
      pack = await savedPackage();
      ok(/^Saved shop-review-package\.html \u00b7 2 names left out, in \d+ places$/.test(toasts()[0]), `allograph says ${show(toasts())}`);
      const after = textsOn('after');
      equal([after.filter((text) => /order|api|edge|agent/i.test(text)), after.includes(bar(1)), after.includes(bar(2)), after.includes(`${bar(1)}2`), after.includes('Billing')], [[], true, true, true, true], `the texts of the drawing after, which are ${show(after)}: what is left of the names, and whether their marks and the other name are there`);
    });
    await check('the mark of one name is no part of another: a package that leaves out both is saved', async () => {
      const chart = (more) => `flowchart LR\n  a[Send mail] --> b[Task 1]\n  c[Task Send mail] --> b\n${more}`;
      await compareFiles(['tasks.mmd', chart('')], ['tasks.mmd', chart('  b --> d[Done]\n')]);
      await leaveOut('Send mail\nTask 1\n');
      pack = await savedPackage();
      ok(/^Saved tasks-review-package\.html \u00b7 2 names left out, in \d+ places$/.test(toasts()[0]), `allograph says ${show(toasts())}`);
      equal([...pack.page.querySelectorAll('#sources .source[data-side="after"] pre span')].map((line) => line.textContent), ['flowchart LR', `  a[${bar(1)}] --> b[${bar(2)}]`, `  c[Task ${bar(1)}] --> b`, '  b --> d[Done]'], 'the file after, without the two names');
      await leaveOut('');
    });
    await check('of a drawing with several pages the one that shows the most of what changed is drawn, and not an empty one', async () => {
      const sheet = (name, cells) => `<diagram name="${name}"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel></diagram>`;
      const box = (id, value, x) => `<mxCell id="${id}" value="${value}" style="rounded=0;" vertex="1" parent="1"><mxGeometry x="${x}" y="40" width="120" height="60" as="geometry"/></mxCell>`;
      const line = (id, from, to) => `<mxCell id="${id}" style="" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
      const book = (more) => `<mxfile>${sheet('Cover', '')}${sheet('Front', box('w', 'Web', 40) + box('a', 'API', 240) + line('e1', 'w', 'a'))}${sheet('Back', box('s', 'Store', 40) + box('q', 'Queue', 240) + line('e2', 's', 'q') + more)}</mxfile>\n`;
      await compareFiles(['book.drawio', book('')], ['book.drawio', book(box('l', 'Ledger', 440) + line('e3', 'q', 'l'))]);
      pack = await savedPackage();
      equal([marksOn('before'), marksOn('after')], [['line: Queue'], ['added: Ledger', 'line: Queue']], 'the marks, which are on the third page');
      await compareFiles(['book.drawio', book('')], ['book.drawio', book('')]);
      pack = await savedPackage();
      equal([pack.page.querySelectorAll('figure.drawing svg').length, /Web/.test(textOf(pack.page.querySelector('figure.drawing[data-side="after"] .sheet')))], [2, true], 'the drawings of a file whose first page is empty, and whether the one after is the first page that has something');
    });
    await check('a table is found on its drawing under its own name, in the box of its schema, and an operation of an API at its path', async () => {
      const TABLE = 'Table sales.orders {\n  id int [pk]\n}\n';
      await compareFiles(['shop.dbml', TABLE], ['shop.dbml', `${TABLE}\nTable sales.items {\n  id int [pk]\n  order_id int [ref: > sales.orders.id]\n}\n`]);
      pack = await savedPackage();
      ok(marksOn('after').includes('added: sales.items'), `the marks on the tables are ${show(marksOn('after'))}`);
      const api = (more) => ['openapi: 3.0.0', 'info:', '  title: Pets', '  version: "1"', 'paths:', '  /pets:', '    get:', '      operationId: listPets', '      responses:', '        "200":', '          description: The pets', ...more, ''].join('\n');
      await compareFiles(['pets.yaml', api([])], ['pets.yaml', api(['    post:', '      operationId: addPet', '      responses:', '        "201":', '          description: Made'])]);
      pack = await savedPackage();
      ok(marksOn('after').includes('added: POST /pets'), `the marks on the description are ${show(marksOn('after'))}`);
    });
    await check('a row that a note is at is listed, also past the two hundred rows that a table has', async () => {
      const numbered = (i) => `Node ${String(i + 1).padStart(3, '0')}`;
      const many = Array.from({ length: 205 }, (unused, i) => `  hub --> n${i + 1}[${numbered(i)}]`).join('\n');
      await compareFiles(['wide.mmd', 'flowchart LR\n  hub[Hub]\n  hub --> first[First]\n'], ['wide.mmd', `flowchart LR\n  hub[Hub]\n  hub --> first[First]\n${many}\n`]);
      await writeField('cmp-notes', 'comment Node 205: the last of them\n', () => Object.values(saved().reviewNotes || {}).includes('comment Node 205: the last of them\n'));
      pack = await savedPackage();
      equal([...pack.page.querySelectorAll('#changes a.tag')].map((tag) => textOf(tag.closest('tr').children[0])), ['Node 205 C1'], 'the row of the note');
      const hints = saidOf(pack.page, '#changes .hint');
      ok(hints.includes('4 more rows are not listed.') && hints.includes('5 more rows are not listed.'), `under the tables stands ${show(hints)}`);
      // Four components that were added, five dependencies, and six of the 206 components that the change touches.
      equal([saidOf(pack.page, '#reach .hint').includes('6 more components are not listed.'), textOf([...pack.page.querySelectorAll('#evidence tbody tr')].find((row) => textOf(row.children[0]) === 'Tables').children[2])],
        [true, '15 rows are not listed: a table of this review has 200 rows at most, and those besides that a note is at.'], 'what stands under the table of what the change reaches, and what the evidence says of the tables');
    });
    $('cmp-sources').click();
    await until(() => !saved().packSources, 'the choice to be taken back');
    $('cmp-close').click();
    await until(() => !isOpen('modal-compare'), 'the window to close');
  });

  /* ============================================================
     INVENTORY: what the files hold, as tables
     ============================================================ */
  // The table that the window of the inventory shows: its heads, and the cells of its rows.
  const invHeads = () => [...document.querySelectorAll('#inv-result th')].map((head) => head.textContent.trim());
  const invRows = () => [...document.querySelectorAll('#inv-result tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent.trim()));
  const invNotes = () => [...document.querySelectorAll('#inv-result .cmp-note')].map((note) => note.textContent);
  const invRead = () => until(() => isOpen('modal-inventory') && !/^Reading/.test($('inv-result').textContent) && document.querySelector('#inv-result .inv-table, #inv-result .tpl-none'), 'the inventory to be read', 90000);
  async function invTable(label) {
    [...document.querySelectorAll('#inv-table button')].find((button) => button.textContent === label).click();
    await until(() => document.querySelector('#inv-table button[aria-checked="true"]').textContent === label && document.querySelector('#inv-result .inv-table'), `the table of the ${label.toLowerCase()}`);
  }
  async function invSearch(text) {
    $('inv-search').value = text;
    $('inv-search').dispatchEvent(new Event('input', { bubbles: true }));
    await wait(200);
  }
  test('Folder: an inventory of what its files hold, as tables to search, sort and take along', {}, async (check) => {
    await ready();
    const top = diskFolder('shop',
      diskFile('compose.yaml', 'services:\n  web:\n    image: nginx:1.27\n    depends_on: [api]\n  api:\n    image: shop/api:2.0\n    depends_on: [db, queue]\n  worker:\n    image: shop/worker:2.0\n    depends_on: [db, queue]\n  db:\n    image: postgres:16\n  queue:\n    image: rabbitmq:3\n'),
      diskFile('overview.mmd', 'flowchart LR\n  customer((Customer)) --> web[Web]\n  web --> api[API]\n  api --> db[(DB)]\n  api --- mail[Mailer]\n'),
      diskFolder('docs', diskFile('deploy.puml', '@startuml\nnode "web" as w\nnode "api" as a\ndatabase "db" as d\nw --> a : calls\na --> d : reads\n@enduml\n'), diskFile('plan.mmd', 'gantt\n  title Plan\n  section A\n  Task :a1, 2026-01-01, 3d\n')));
    await check('every component of the folder is a row: what it is, in how many files, how many it leads to and is led to by, and where it is first', async () => {
      window.showDirectoryPicker = async () => top;
      key('o', { altKey: true, code: 'KeyO' });
      await folderRead();
      $('fold-inventory').click();
      await invRead();
      equal([$('inv-lead').textContent, textOf(document.querySelector('#inv-result .cmp-sum')), saidOf(document, '.inv-kinds button')],
        ['What the files of shop hold', '7 components and 7 dependencies in 3 files. 4 of the components are in one file only, 3 in several. 1 file has nothing in the tables: the table of the files says why.', ['service 5', 'square 3', 'circle 1', 'cylinder 1']], 'what the inventory says first');
      equal(invHeads(), ['Component \u25b2', 'Kind', 'In', 'Files', 'Leads to', 'Led to by', 'Says of it', 'Where'], 'the heads of the table');
      equal(invRows(), [
        ['apialso API', 'service, square', '', '3', '2', '1', 'image', 'compose.yaml:5+2'], ['Customer', 'circle', '', '1', '1', '0', '', 'overview.mmd'], ['dbalso DB', 'service, cylinder', '', '3', '0', '2', 'image', 'compose.yaml:11+2'],
        ['Mailer', 'square', '', '1', '0', '0', '', 'overview.mmd'], ['queue', 'service', '', '1', '0', '2', 'image', 'compose.yaml:13'], ['webalso Web', 'service, square', '', '3', '1', '1', 'image', 'compose.yaml:2+2'], ['worker', 'service', '', '1', '2', '0', 'image', 'compose.yaml:8']
      ], 'the components');
      ok(invNotes().includes('1 file of the folder has no components to list, as a Gantt chart has none.'), `under the table stands ${show(invNotes())}`);
    });
    await check('a table is sorted by a head, the other way round by the same head again, and searched by all that a row has', async () => {
      document.querySelector('#inv-result th button[data-sort="files"]').click();
      equal([invHeads()[3], invRows().slice(-3).map((row) => row[0])], ['Files \u25b2', ['apialso API', 'dbalso DB', 'webalso Web']], 'sorted by the number of files, the fewest first');
      document.querySelector('#inv-result th button[data-sort="files"]').click();
      equal([invHeads()[3], document.querySelector('#inv-result th[aria-sort="descending"]').textContent.trim(), invRows().slice(0, 3).map((row) => row[0])], ['Files \u25bc', 'Files \u25bc', ['apialso API', 'dbalso DB', 'webalso Web']], 'and the most first');
      await invSearch('rabbit');
      equal([invRows().map((row) => row[0]), invNotes()[0]], [['queue'], '1 of 7 components matches the search.'], 'searched for a word of what a file says of a component');
      await invSearch('');
      document.querySelector('#inv-result th button[data-sort="name"]').click();
    });
    await check('every dependency is a row, one for all the files that state it, and every file with how much it holds', async () => {
      await invTable('Dependencies');
      equal([invHeads(), invRows()], [['From \u25b2', '', 'To', 'As', 'Kind', 'Files', 'Where'], [
        ['api', '\u2192', 'db', 'reads', 'depends on, dependency', '3', 'compose.yaml:7+2'], ['api', '\u2192', 'queue', '', 'depends on', '1', 'compose.yaml:7'], ['api', '\u2014', 'Mailer', '', '', '1', 'overview.mmd'], ['Customer', '\u2192', 'web', '', '', '1', 'overview.mmd'],
        ['web', '\u2192', 'api', 'calls', 'depends on, dependency', '3', 'compose.yaml:4+2'], ['worker', '\u2192', 'db', '', 'depends on', '1', 'compose.yaml:10'], ['worker', '\u2192', 'queue', '', 'depends on', '1', 'compose.yaml:10']
      ]], 'the dependencies');
      await invTable('Files');
      equal(invRows(), [['compose.yaml', 'Compose', '5', '5', ''], ['docs/deploy.puml', 'PlantUML', '3', '2', ''], ['docs/plan.mmd', 'Mermaid', '0', '0', 'Nothing in it to list'], ['overview.mmd', 'Mermaid', '5', '4', '']], 'the files');
    });
    await check('a table is saved as CSV with all that a row has, and copied as Markdown', async () => {
      await invTable('Components');
      const file = await output(() => $('inv-csv').click(), 'the CSV');
      const lines = file.text.split('\r\n');
      // The file begins with the mark by which a spreadsheet tells that it is UTF-8: reading it as text leaves that out.
      equal([file.name, file.type.split(';')[0], [...new Uint8Array(await file.blob.arrayBuffer()).slice(0, 3)], toasts(), lines.length, lines[0], lines[1]], ['shop-components.csv', 'text/csv', [0xef, 0xbb, 0xbf], ['Saved shop-components.csv'], 9,
        'Component,Also written,Kind,In,Files,In files,Places,Leads to,"Leads to, by name",Led to by,"Led to by, by name","Joined to, no direction said",Says of it,First in,Line',
        'api,API,service; square,,3,compose.yaml; docs/deploy.puml; overview.mmd,3,2,db; queue,1,web,Mailer,image: shop/api:2.0,compose.yaml,5'], 'the file, and its first two lines');
      let copied = '';
      navigator.clipboard.writeText = async (text) => { copied = text; };
      $('inv-copy').click();
      await said(/^Inventory copied as Markdown$/);
      equal(copied.split('\n').slice(0, 7), ['# Inventory of shop: components', '', '7 components and 7 dependencies in 3 files. 4 of the components are in one file only, 3 in several. 1 file has nothing in the tables: the table of the files says why.', '',
        '| Component | Kind | In | Files | Leads to | Led to by | Says of it | Where |', '| --- | --- | --- | ---: | ---: | ---: | --- | --- |', '| api | service, square |  | 3 | 2 | 1 | image | compose.yaml:5 |'], 'the Markdown');
    });
    await check('the name of a component leads to what every file says of it, and where it is to its line in its file', async () => {
      [...document.querySelectorAll('#inv-result .inv-name')].find((button) => button.textContent === 'api').click();
      await until(() => isOpen('modal-profile') && !isOpen('modal-inventory') && /also written API/.test($('prof-result').textContent), 'the profile of the component');
      $('prof-close').click();
      await until(() => !isOpen('modal-profile'), 'the profile to close');
      await command('Inventory of what the files hold\u2026');
      await invRead();
      $('live').dataset.state = 'awaited';
      [...document.querySelectorAll('#inv-result tbody tr')].find((row) => row.children[0].textContent.trim() === 'worker').querySelector('.cmp-line').click();
      await until(() => docName() === 'compose.yaml' && isSettled() && !isOpen('modal-inventory'), 'the file of the component to open', 60000);
      equal(source().slice(0, $('code').selectionStart).split('\n').length, 8, 'the line that the caret is on');
    });
    await check('with no folder open the inventory is of the document, and a name that begins as a formula does is saved as a text', async () => {
      await command('Close the folder');
      $('live').dataset.state = 'awaited';
      giveFile('names.mmd', 'flowchart LR\n  a["=SUM(A1)"] --> b[Plain]\n  b --> c["-minus"]\n');
      await until(() => docName() === 'names.mmd' && isSettled(), 'the document to open', 60000);
      expectLive('the document');
      await command('Inventory of what the files hold\u2026');
      await invRead();
      ok(document.querySelector('#inv-result .inv-table'), `the inventory says ${show($('inv-result').textContent)}`);
      equal([$('inv-lead').textContent, textOf(document.querySelector('#inv-result .cmp-sum')), invHeads(), invRows().map((row) => row.slice(0, 5)).sort()],
        ['What names.mmd holds', '3 components and 2 dependencies in names.mmd.', ['Component \u25b2', 'Kind', 'In', 'Leads to', 'Led to by', 'Says of it', 'Where'], [['-minus', 'square', '', '0', '1'], ['=SUM(A1)', 'square', '', '1', '0'], ['Plain', 'square', '', '1', '1']]], 'the inventory of the document');
      const file = await output(() => $('inv-csv').click(), 'the CSV');
      equal([file.name, file.text.split('\r\n').slice(1, 4).map((line) => line.split(',')[0]).sort()], ['names-components.csv', ["'-minus", "'=SUM(A1)", 'Plain']], 'the names as the file has them');
      $('inv-close').click();
      await until(() => !isOpen('modal-inventory'), 'the window to close');
    });
  });

  test('Folder: what real folders showed of an inventory', {}, async (check) => {
    await ready();
    const top = diskFolder('mix',
      diskFile('compose.yaml', 'services:\n  web:\n    image: nginx:1.27\n    depends_on: [api]\n  api:\n    image: shop/api:2.0\n'),
      diskFile('orders.yaml', 'openapi: 3.0.0\ninfo:\n  title: Orders\n  version: "1"\npaths:\n  /orders:\n    get:\n      operationId: listOrders\n      responses:\n        "200":\n          description: The orders\n          content:\n            application/json:\n              schema:\n                $ref: "#/components/schemas/Order"\ncomponents:\n  schemas:\n    Order:\n      type: object\n      properties:\n        id:\n          type: string\n'),
      diskFile('main.tf', 'resource "aws_instance" "web" {\n  ami = "ami-1"\n}\n'),
      diskFile('notes.md', '# Notes\n\nNothing is drawn here.\n'),
      diskFile('readme.txt', 'A text.\n'));
    window.showDirectoryPicker = async () => top;
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    $('fold-inventory').click();
    await invRead();
    await check('the operations and schemas of an API description are counted apart, as they are most of what a folder with one holds', async () => {
      equal(textOf(document.querySelector('#inv-result .cmp-sum')), '4 components and 2 dependencies in 2 files. 2 of the components are the operations and schemas of API descriptions. 4 of the components are in one file only, 0 in several. 1 file has nothing in the tables: the table of the files says why.', 'what the inventory says first');
    });
    await check('a kind narrows the table to the components of that kind, and again shows all of them', async () => {
      const kinds = () => [...document.querySelectorAll('#inv-result .inv-kinds button')].map((button) => [textOf(button), button.getAttribute('aria-pressed')]);
      equal(kinds(), [['service 2', 'false'], ['operation 1', 'false'], ['schema 1', 'false']], 'the kinds on offer');
      document.querySelector('#inv-result .inv-kinds button[data-kind="service"]').click();
      equal([invRows().map((row) => row[0]), invNotes()[0], kinds()[0]], [['api', 'web'], '2 of 4 components are of the kind service.', ['service 2', 'true']], 'the components of one kind');
      await invSearch('nginx');
      equal([invRows().map((row) => row[0]), invNotes()[0]], [['web'], '1 of 4 components is of the kind service, and matches the search.'], 'and searched among them');
      const file = await output(() => $('inv-csv').click(), 'the CSV');
      equal(file.text.split('\r\n').slice(1).filter(Boolean).map((line) => line.split(',')[0]), ['web'], 'what is saved of a table that is narrowed and searched');
      await invSearch('');
      document.querySelector('#inv-result .inv-kinds button[data-kind="service"]').click();
      equal([invRows().length, kinds()[0]], [4, ['service 2', 'false']], 'all of them again');
    });
    await check('every file of a kind that holds an architecture is a row, also one that is not read, and the others are counted', async () => {
      await invTable('Files');
      equal(invRows().map((row) => [row[0], row[1], row[4]]), [['compose.yaml', 'Compose', ''], ['main.tf', 'Terraform', 'Listed, and not read for what it holds'], ['orders.yaml', 'OpenAPI', '']], 'the files');
      ok(invNotes().includes('2 other files of the folder are of no kind that holds an architecture, and are not listed: 1 of them is Markdown with no diagram in it.'), `under the table stands ${show(invNotes())}`);
    });
    $('inv-close').click();
    await until(() => !isOpen('modal-inventory'), 'the window to close');
  });
  test('Review: what real changes showed', {}, async (check) => {
    await ready();
    await openRules();
    await writeRules('no cycles\n');
    await closeRules();
    await openCompare();
    await check('a description with its keys in the order of the alphabet says what it is far down, and is read', async () => {
      ok(sortedApi(false).indexOf('"openapi"') > 20000 && LATE_SWAGGER.indexOf('swagger:') > 20000, 'the test files do not say what they are far enough down');
      await compareFiles(['openapi.json', sortedApi(false)], ['openapi.json', sortedApi(true)]);
      equal([cmpHolds('before'), cmpHolds('after'), cmpRows('added'), cmpRows('changed')],
        ['OpenAPI description \u00b7 3 components \u00b7 2 dependencies', 'OpenAPI description \u00b7 4 components \u00b7 3 dependencies', [['Invoice', 'with 1 dependency']], [['Order', 'property invoice Invoice added']]], 'the two descriptions, and what differs');
      await sideFile('before', 'api.yaml', LATE_SWAGGER);
      equal(cmpHolds('before'), 'Swagger description \u00b7 2 components \u00b7 1 dependency', 'a description in YAML that says so on its last line');
    });
    await check('two versions of one file have one name: the review calls each by which of the two it is', async () => {
      await compareFiles(['compose.yaml', STACK_WAS], ['compose.yaml', STACK_NOW]);
      const review = await savedReview();
      equal([review.name, review.page.title, textOf(review.page.querySelector('h1')), partsOf(review.page, '.files tr').map((row) => row[0])],
        ['compose-review.html', 'Review: compose.yaml, before \u2192 after', 'compose.yaml before \u2192 after', ['Before', 'After']], 'what it is of');
      equal(textOf(review.page.querySelector('#reach .sum')), 'The change touches 5 of the 7 components of the version after, and removes 1 that the version before had. Of the 2 others, 1 leads to a component that it touches; 1 has no way to them or from them.', 'what it reaches');
      equal([textOf(review.page.querySelector('#rules .sum')), saidOf(review.page, '#reach h3 + .hint')],
        ['The version after keeps to the rule. The one place that broke a rule in the version before is removed from scope. A place that is removed from scope is not repaired: what broke the rule is no longer there to hold it against.', ['As it stood in the version before.']],
        'the rules, and what is said of the one that was removed');
      ok(!saidOf(review.page, '.sum, .hint, #notes li').some((said) => said.includes('compose.yaml')), `no sentence calls a file by the name that both have: ${show(saidOf(review.page, '.sum, .hint, #notes li'))}`);
    });
    await check('a component that leads to what changed and is led to from it is counted once, and that is said', async () => {
      const services = (web, db) => stack([['web', `nginx:${web}`, 'api'], ['api', 'shop/api:1', 'db, cache'], ['db', `postgres:${db}`], ['cache', 'redis:7'], ['cron', 'shop/cron:1', 'api']]);
      await compareFiles(['compose.yaml', services(1, 16)], ['compose.yaml', services(2, 17)]);
      const review = await savedReview();
      equal([textOf(review.page.querySelector('#reach .sum')), partsOf(review.page, '.tile')[2]],
        ['The change touches 2 of the 5 components of the version after. Of the 3 others, 2 lead to a component that it touches and 2 are led to from one (1 of them does both).', ['3', 'other components with a way to or from what changed']], 'what it reaches');
    });
    await check('a way round is new where a line of it is, not where the file is written in another order', async () => {
      await compareFiles(['compose.yaml', stack(RING)], ['compose.yaml', stack([RING[2], RING[0], RING[1]])]);
      equal(cmpSummary(), 'The two files hold the same: 3 components and 3 dependencies.', 'the same services in another order');
      const turned = await savedReview();
      equal([textOf(turned.page.querySelector('#rules .sum')), ruleOf(turned.page, 'no cycles'), partsOf(turned.page, '.tile')[1]],
        ['The version after breaks 1 of 1 rule, in 1 place: none new with this change.', ['broken', 'Broken \u00b7 1', [['Still violated', 'c \u2192 a \u2192 b \u2192 c a way round of 3 components', 'after: line 4']]], ['0', 'places newly break a rule']], 'the way round, which starts at another service');
      await compareFiles(['compose.yaml', stack(RING_OF_TWO)], ['compose.yaml', stack(RING)]);
      const grown = await savedReview();
      equal([textOf(grown.page.querySelector('#rules .sum')), ruleOf(grown.page, 'no cycles')],
        ['The version after breaks 1 of 1 rule, in 2 places: 1 new with this change and 1 as before.', ['broken', 'Broken \u00b7 2',
          [['New with this change', 'a \u2192 b \u2192 c \u2192 a a way round of 3 components', 'after: line 4'], ['Still violated', 'a \u2192 b \u2192 a a way round of 2 components', 'after: line 4']]]],
        'a group that led round before, with a way that is new: that way is the one shown, and the way that was there is a place as before');
      await compareFiles(['compose.yaml', stack(RING)], ['compose.yaml', stack(RING_OF_TWO)]);
      const shrunk = await savedReview();
      equal([textOf(shrunk.page.querySelector('#rules .sum')), ruleOf(shrunk.page, 'no cycles')],
        ['The version after breaks 1 of 1 rule, in 1 place: none new with this change. Of the 2 places that broke a rule in the version before, 1 is still violated and 1 is resolved.',
          ['broken', 'Broken \u00b7 1', [['Still violated', 'a \u2192 b \u2192 a a way round of 2 components', 'after: line 4'], ['Resolved', 'a \u2192 b \u2192 c \u2192 a a way round of 3 components', 'before: line 4']]]],
        'a group that still leads round by a way that was there, and a way that is gone: two places before, of which the first file showed the one');
    });
    await check('PlantUML: C4 included from another home of the library is the copy in the page', async () => {
      const elsewhere = ARCH['c4.puml'].replace('!include <C4/C4_Container>', '!includeurl https://raw.githubusercontent.com/RicardoNiepel/C4-PlantUML/release/1-0/C4_Container.puml');
      ok(elsewhere !== ARCH['c4.puml'], 'the test did not change the line that includes C4');
      await compareFiles(['c4.puml', ARCH['c4.puml']], ['c4-elsewhere.puml', elsewhere]);
      equal([cmpSummary(), cmpGroups()], [SAME, ['looks']], 'the comparison');
    });
  });

  // A web that leads to a database that it is not to lead to, and what a change may make of that.
  const RULED_WAS = 'flowchart LR\n  web --> api\n  web --> db\n  api --> db\n';
  const NOT_REPAIRED = 'A place that is removed from scope is not repaired: what broke the rule is no longer there to hold it against.';
  test('Review: what became of a place that broke a rule', {}, async (check) => {
    await ready();
    await openRules();
    await writeRules('no: web -> db\n');
    await closeRules();
    await openCompare();
    // The review of a change: what it says of the rules, of the one rule, and the number that it shows.
    const reviewed = async (after, before = RULED_WAS, rule = 'no: web -> db') => {
      await compareFiles(['shop.mmd', before], ['shop.mmd', after]);
      const review = await savedReview();
      return [textOf(review.page.querySelector('#rules .sum')), ruleOf(review.page, rule), partsOf(review.page, '.tile')[1]];
    };
    await check('a dependency that was taken out is resolved', async () => {
      equal(await reviewed('flowchart LR\n  web --> api\n  api --> db\n'), ['The version after keeps to the rule. The one place that broke a rule in the version before is resolved.',
        ['holds', 'Holds', [['Resolved', 'web \u2192 db', '']]], ['0', 'places newly break a rule']], 'the review');
    });
    await check('a dependency that is still there is still violated', async () => {
      equal(await reviewed(`${RULED_WAS}  api --> cache\n`), ['The version after breaks 1 of 1 rule, in 1 place: none new with this change.',
        ['broken', 'Broken \u00b7 1', [['Still violated', 'web \u2192 db', '']]], ['0', 'places newly break a rule']], 'the review');
    });
    await check('a component that was taken out is removed from scope: the rule is no longer held against anything, which is no repair', async () => {
      equal(await reviewed('flowchart LR\n  web --> api\n'), [`The one place that broke a rule in the version before is removed from scope. ${NOT_REPAIRED} 1 rule speaks of nothing that the version after has.`,
        ['idle', 'Nothing to hold it against', [['Removed from scope', 'web \u2192 db db is not in the version after', '']]], ['\u2013', 'no rule to hold it against']], 'the review');
    });
    await check('a line that says no direction where the dependency was is inconclusive, and the number is not shown as all being well', async () => {
      equal(await reviewed('flowchart LR\n  web --> api\n  api --> db\n  web --- db\n'), [
        'The version after breaks none of its one rule for certain. 1 rule is inconclusive: the file does not say enough to decide it. The one place that broke a rule in the version before is inconclusive.',
        ['unsure', 'Inconclusive \u00b7 1', [['Not decided', 'web \u2014 db a line that says no direction', ''], ['Inconclusive', 'web \u2192 db a line of the version after that says no direction would break it, if it led that way', '']]],
        ['0', 'places newly break a rule \u00b7 1 rule is inconclusive \u00b7 1 earlier place is not settled']], 'the review');
    });
    await check('a component that may be there under another name requires identity remapping, until that is answered', async () => {
      equal(await reviewed('flowchart LR\n  web --> api\n  web --> odb[Orders DB]\n  api --> odb\n'), ['The one place that broke a rule in the version before requires identity remapping. 1 rule speaks of nothing that the version after has.',
        ['idle', 'Nothing to hold it against', [['Requires identity remapping', 'web \u2192 db db may be Orders DB under another name, which is not answered', '']]], ['0', 'places newly break a rule \u00b7 1 earlier place is not settled']], 'the review, with the question open');
      cmpAnswer('open', 'Orders DB', 'Different');
      await until(() => !cmpRows('open').length, 'the answer');
      const review = await savedReview();
      equal([textOf(review.page.querySelector('#rules .sum')), ruleOf(review.page, 'no: web -> db')[2]], [`The one place that broke a rule in the version before is removed from scope. ${NOT_REPAIRED} 1 rule speaks of nothing that the version after has.`,
        [['Removed from scope', 'web \u2192 db db is not in the version after', '']]], 'the review, once it is said that the two are different');
    });
    await check('so does a name that one version tells apart by its group and the other does not', async () => {
      equal(await reviewed('flowchart LR\n  subgraph Europe\n    eu[(DB)]\n  end\n  web --> eu\n', 'flowchart LR\n  subgraph Europe\n    eu[(DB)]\n  end\n  subgraph America\n    us[(DB)]\n  end\n  web --> eu\n  eu --> us\n'), [
        'The version after breaks 1 of 1 rule, in 1 place: 1 new with this change. The one place that broke a rule in the version before requires identity remapping.',
        ['broken', 'Broken \u00b7 1', [['New with this change', 'web \u2192 DB', ''], ['Requires identity remapping', 'web \u2192 DB (Europe) DB (Europe) is matched with no component of the version after, which has DB of that name', '']]],
        ['1', 'place newly breaks a rule \u00b7 1 earlier place is not settled']], 'the review');
    });
    await check('a component that the rule no longer speaks of, as it left the group that the rule names, is removed from scope too', async () => {
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await openRules();
      await writeRules('no: group:Web -> db\n');
      await closeRules();
      await openCompare();
      equal(await reviewed('flowchart LR\n  subgraph Web\n    admin\n  end\n  ui --> db\n  admin --> api\n  api --> db\n', 'flowchart LR\n  subgraph Web\n    ui\n    admin\n  end\n  ui --> db\n  admin --> api\n  api --> db\n', 'no: group:Web -> db'), [
        `The version after keeps to the rule. The one place that broke a rule in the version before is removed from scope. ${NOT_REPAIRED}`,
        ['holds', 'Holds', [['Removed from scope', 'ui \u2192 db the rule does not speak of ui in the version after', '']]], ['0', 'places newly break a rule']], 'the review');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await openRules();
      await writeRules('no cycles\n');
      await closeRules();
    });
  });

  // What 232 real changes showed of it: of a group that leads round each file shows one way,
  // and a name that changes only in its capitals is the same name to a rule.
  test('Review: what real changes showed of what became of a place', {}, async (check) => {
    await ready();
    const ruled = async (rules) => { await openRules(); await writeRules(rules); await closeRules(); };
    const reviewed = async (before, after, rule) => {
      await compareFiles(['shop.mmd', before], ['shop.mmd', after]);
      const review = await savedReview();
      return [textOf(review.page.querySelector('#rules .sum')), ruleOf(review.page, rule), partsOf(review.page, '.tile')[1]];
    };
    const [ROUND_OF_TWO, ROUND_OF_THREE] = ['flowchart LR\n  a --> b\n  b --> a\n', 'flowchart LR\n  a --> b\n  b --> a\n  b --> c\n  c --> a\n'];
    await ruled('no cycles\n');
    await openCompare();
    await check('a way round that is still there is a place as before, beside the new way round that the second file shows of its group', async () => {
      equal(await reviewed(ROUND_OF_TWO, ROUND_OF_THREE, 'no cycles'), ['The version after breaks 1 of 1 rule, in 2 places: 1 new with this change and 1 as before.',
        ['broken', 'Broken \u00b7 2', [['New with this change', 'a \u2192 b \u2192 c \u2192 a a way round of 3 components', ''], ['Still violated', 'a \u2192 b \u2192 a a way round of 2 components', '']]],
        ['1', 'place newly breaks a rule']], 'the review');
    });
    await check('and a way round that the first file did not show, as it showed one that is gone, is still violated', async () => {
      equal(await reviewed(ROUND_OF_THREE, ROUND_OF_TWO, 'no cycles'), [
        `The version after breaks 1 of 1 rule, in 1 place: none new with this change. Of the 2 places that broke a rule in the version before, 1 is still violated and 1 is removed from scope. ${NOT_REPAIRED}`,
        ['broken', 'Broken \u00b7 1', [['Still violated', 'a \u2192 b \u2192 a a way round of 2 components', ''], ['Removed from scope', 'a \u2192 b \u2192 c \u2192 a a way round of 3 components \u00b7 c is not in the version after', '']]],
        ['0', 'places newly break a rule']], 'the review');
    });
    await check('a name that changes only in its capitals is the same name to a rule: the rule is broken still, and whether the two are one is asked', async () => {
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await ruled('no: web -> "IdResponse"\n');
      await openCompare();
      equal(await reviewed('flowchart LR\n  web --> IdResponse\n  web --> api\n', 'flowchart LR\n  web --> IDResponse\n  web --> api\n', 'no: web -> "IdResponse"'), [
        'The version after breaks 1 of 1 rule, in 1 place: 1 new with this change. The one place that broke a rule in the version before requires identity remapping.',
        ['broken', 'Broken \u00b7 1', [['New with this change', 'web \u2192 IDResponse', ''], ['Requires identity remapping', 'web \u2192 IdResponse IdResponse may be IDResponse under another name, which is not answered', '']]],
        ['1', 'place newly breaks a rule \u00b7 1 earlier place is not settled']], 'the review');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await ruled('no cycles\n');
    });
  });

  /* ============================================================
     HISTORY: several versions of one architecture, in order
     ============================================================ */
  // A version as a picker hands it over: a file with the day on which it was last changed.
  const versionFile = (name, text, day) => ({ kind: 'file', name, getFile: async () => new File([text], name, { lastModified: new Date(`${day}T12:00:00`).getTime() }) });
  // The versions as the window lists them: the number, the name, what it is and of when, and what it did to the one before.
  const histList = () => [...document.querySelectorAll('#hist-versions li')].map((row) => [row.querySelector('b').textContent, row.querySelector('.hist-name').textContent, row.querySelector('i').textContent, row.querySelector('.hist-did').textContent]);
  const histHeads = () => [...document.querySelectorAll('#hist-result th')].map((head) => head.textContent.trim());
  const histRows = () => [...document.querySelectorAll('#hist-result tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent.trim()));
  const histSaid = () => { const sum = document.querySelector('#hist-result .cmp-sum'); return sum ? sum.textContent : ''; };
  const histAsked = () => [...document.querySelectorAll('#hist-result .hist-ask > span:first-child')].map(textOf);
  // The history of so many files is worked out, or says why there is none.
  const histWorked = (files) => until(() => isOpen('modal-history') && document.querySelectorAll('#hist-versions li').length === files && !/^Reading/.test($('hist-lead').textContent)
    && document.querySelector('#hist-result .cmp-sum, #hist-result .tpl-none'), 'the history to be worked out', 90000);
  async function openHistory() {
    await command('History of several versions\u2026');
    await until(() => isOpen('modal-history'), 'the history');
  }
  async function closeHistory() {
    $('hist-close').click();
    await until(() => !isOpen('modal-history'), 'the history to close');
  }
  // Hands files to the window through its picker.
  async function addVersions(files, all = files.length) {
    window.showOpenFilePicker = async () => files;
    $('hist-add').click();
    await histWorked(all);
  }
  async function histSeg(id, label) {
    [...document.querySelectorAll(`#${id} button`)].find((button) => button.textContent === label).click();
    await until(() => document.querySelector(`#${id} button[aria-checked="true"]`).textContent === label && !/^Reading/.test($('hist-lead').textContent), `${label} to be chosen`);
  }
  // A shop over four years: a queue and a worker come in, the API gives way to another, and the database goes and comes back.
  const SHOP_YEARS = [
    versionFile('shop-2019.mmd', 'flowchart LR\n  web[Web] --> api[API]\n  api --> db[(DB)]\n', '2019-03-04'),
    versionFile('shop-2020.mmd', 'flowchart LR\n  web[Web] --> api[API]\n  api --> db[(DB)]\n  api --> queue[Queue]\n  queue --> worker[Worker]\n', '2020-06-11'),
    versionFile('shop-2021.mmd', 'flowchart LR\n  web[Web] --> orders[Order API]\n  orders --> queue[Queue]\n  queue --> worker[Worker]\n  worker --> orders\n', '2021-09-20'),
    versionFile('shop-2022.mmd', 'flowchart LR\n  web[Web] --> orders[Order API]\n  orders --> queue[Queue]\n  queue --> worker[Worker]\n  orders --> db[(DB)]\n  db --> web\n', '2022-01-15')
  ];
  test('History: several versions of one architecture, and where each component and dependency came in, changed and went', {}, async (check) => {
    await ready();
    await check('a history starts with no version, and says what it is of', async () => {
      await openHistory();
      equal([$('hist-lead').textContent, $('hist-box-said').textContent, histList(), $('hist-csv').disabled, $('hist-copy').disabled, $('hist-clear').disabled, $('hist-folder').hidden],
        ['Several versions of one architecture, in the order in which they followed one another', 'None yet', [], true, true, true, true], 'the window with no version');
      ok(/^Add the versions of one architecture/.test(textOf($('hist-result'))), `the window says ${show(textOf($('hist-result')))}`);
    });
    await check('the files that are added are its versions, oldest first by their names, each with what it did to the one before', async () => {
      await addVersions([SHOP_YEARS[2], SHOP_YEARS[0], versionFile('plan.pdf', '%PDF-1.4', '2022-05-01'), SHOP_YEARS[3], SHOP_YEARS[1]]);
      equal([$('hist-lead').textContent, $('hist-box-said').textContent], ['Where each component and dependency came in, changed and went, from one version to the next', '5, oldest first: 1 could not be read and is left out'], 'what the window says of them');
      equal(histList(), [
        ['\u2013', 'plan.pdf', '2022-05-01', 'Not a kind of file that allograph reads.'],
        ['1', 'shop-2019.mmd', 'Mermaid \u00b7 2019-03-04', '3 components, 2 dependencies'],
        ['2', 'shop-2020.mmd', 'Mermaid \u00b7 2020-06-11', 'Components: 2 came in \u00b7 Dependencies: 2 came in'],
        ['3', 'shop-2021.mmd', 'Mermaid \u00b7 2021-09-20', 'Components: 1 came in, 2 went \u00b7 Dependencies: 3 came in, 3 went'],
        ['4', 'shop-2022.mmd', 'Mermaid \u00b7 2022-01-15', 'Components: 1 came back \u00b7 Dependencies: 2 came in, 1 went']
      ], 'the versions');
    });
    await check('every component is a row, with a column to each version: there, came in, went, and came back', async () => {
      equal([histSaid(), histHeads()], ['6 components over 4 versions: 1 in every one, 3 that came in after the first, and 1 that the last no longer has.', ['Component \u25b2', 'Kind', '1', '2', '3', '4', 'First in', 'Last in']], 'what it comes to, and the heads');
      equal(histRows(), [
        ['API', 'square', '\u25cf', '\u25cf', '\u2212', '', '1', '2'], ['DB', 'cylinder', '\u25cf', '\u25cf', '\u2212', '\u21ba', '1', '4'], ['Order API', 'square', '', '', '+', '\u25cf', '3', '4'],
        ['Queue', 'square', '', '+', '\u25cf', '\u25cf', '2', '4'], ['Web', 'square', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '4'], ['Worker', 'square', '', '+', '\u25cf', '\u25cf', '2', '4']
      ], 'the components');
      const cells = [...document.querySelectorAll('#hist-result tbody tr')][1].querySelectorAll('td.hist-v');
      equal([...cells].map((cell) => [cell.dataset.mark, cell.dataset.tip || '']), [['first', 'Version 1: there'], ['same', 'Version 2: there'], ['out', 'Version 3: went'], ['back', 'Version 4: came back']], 'what the cells of the database say');
      equal(document.querySelector('#hist-result th.hist-v').dataset.tip, 'shop-2019.mmd \u00b7 2019-03-04', 'what the head of a version says');
    });
    await check('the table is narrowed to what came, went or changed, or to what every version has, and searched and sorted', async () => {
      await histSeg('hist-only', 'In every version');
      equal(histRows().map((row) => row[0]), ['Web'], 'what every version has');
      await histSeg('hist-only', 'Came, went or changed');
      equal(histRows().map((row) => row[0]), ['API', 'DB', 'Order API', 'Queue', 'Worker'], 'what is not in every version');
      await histSeg('hist-only', 'All');
      document.querySelector('#hist-result th button[data-sort="first"]').click();
      equal([histHeads()[6], histRows().map((row) => row[0])], ['First in \u25b2', ['API', 'DB', 'Web', 'Queue', 'Worker', 'Order API']], 'sorted by where each is first');
      document.querySelector('#hist-result th button[data-sort="name"]').click();
      $('hist-search').value = 'cylinder';
      $('hist-search').dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => histRows().length === 1, 'the search');
      equal(histRows().map((row) => row[0]), ['DB'], 'searched for a kind');
      $('hist-search').value = '';
      $('hist-search').dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => histRows().length === 6, 'all the rows again');
    });
    await check('every dependency is a row too, between the two components that it joins', async () => {
      await histSeg('hist-table', 'Dependencies');
      equal([histSaid(), histHeads()], ['9 dependencies over 4 versions: 0 in every one, 7 that came in after the first, and 4 that the last no longer has.', ['Dependency \u25b2', '1', '2', '3', '4', 'First in', 'Last in']], 'what it comes to, and the heads');
      equal(histRows(), [
        ['API \u2192 DB', '\u25cf', '\u25cf', '\u2212', '', '1', '2'], ['API \u2192 Queue', '', '+', '\u2212', '', '2', '2'], ['DB \u2192 Web', '', '', '', '+', '4', '4'], ['Order API \u2192 DB', '', '', '', '+', '4', '4'],
        ['Order API \u2192 Queue', '', '', '+', '\u25cf', '3', '4'], ['Queue \u2192 Worker', '', '+', '\u25cf', '\u25cf', '2', '4'], ['Web \u2192 API', '\u25cf', '\u25cf', '\u2212', '', '1', '2'], ['Web \u2192 Order API', '', '', '+', '\u25cf', '3', '4'],
        ['Worker \u2192 Order API', '', '', '+', '\u2212', '3', '3']
      ], 'the dependencies');
    });
    await check('a table is saved as CSV with what each version says, and copied as Markdown', async () => {
      const file = await output(() => $('hist-csv').click(), 'the CSV');
      const lines = file.text.split('\r\n');
      equal([file.name, file.type.split(';')[0], toasts(), lines.length, lines[0], lines[1], lines[9]], ['shop-2022-history-dependencies.csv', 'text/csv', ['Saved shop-2022-history-dependencies.csv'], 11,
        'From,To,Direction,As,1 shop-2019.mmd,2 shop-2020.mmd,3 shop-2021.mmd,4 shop-2022.mmd,First in,Last in', 'API,DB,one way,,there,there,went,,1,2', 'Worker,Order API,one way,,,,came in,went,3,3'], 'the file, and three of its lines');
      let copied = '';
      navigator.clipboard.writeText = async (text) => { copied = text; };
      await histSeg('hist-table', 'Components');
      $('hist-copy').click();
      await said(/^History copied as Markdown$/);
      equal(copied.split('\n').slice(0, 11), ['# History of 4 versions: components', '', '1. shop-2019.mmd, 2019-03-04', '2. shop-2020.mmd, 2020-06-11: Components: 2 came in \u00b7 Dependencies: 2 came in',
        '3. shop-2021.mmd, 2021-09-20: Components: 1 came in, 2 went \u00b7 Dependencies: 3 came in, 3 went', '4. shop-2022.mmd, 2022-01-15: Components: 1 came back \u00b7 Dependencies: 2 came in, 1 went', '',
        '6 components over 4 versions: 1 in every one, 3 that came in after the first, and 1 that the last no longer has.', '',
        '| Component | Also called | Kind | 1 shop-2019.mmd | 2 shop-2020.mmd | 3 shop-2021.mmd | 4 shop-2022.mmd | First in | Last in |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'], 'the Markdown');
      ok(copied.includes('| DB |  | cylinder | there | there | went | came back | 1 | 4 |'), `the Markdown has no row of the database: ${show(copied)}`);
    });
    await check('the rules that are in use are held against every version: where each holds, and where it is broken', async () => {
      await histSeg('hist-table', 'Rules');
      equal([histSaid(), histRows()], ['1 rule over 4 versions: 1 is broken in one version or more.', [['no cycles', '\u2713', '\u2713', '\u2717 1', '\u2717 1']]], 'the one rule that allograph starts with');
      await closeHistory();
      await openRules();
      await writeRules('no cycles\nno: web ->> queue\nno: mailer -> db\nnot a rule\n');
      await closeRules();
      await openHistory();
      await histWorked(5);
      equal([histSaid(), histHeads(), histRows()], ['3 rules over 4 versions: 2 are broken in one version or more.', ['Rule', '1', '2', '3', '4'],
        [['no cycles', '\u2713', '\u2713', '\u2717 1', '\u2717 1'], ['no: web ->> queue', '\u2013', '\u2717 1', '\u2717 1', '\u2717 1'], ['no: mailer -> db', '\u2013', '\u2013', '\u2013', '\u2013']]], 'the rules, version by version');
      equal([...document.querySelectorAll('#hist-result tbody tr')][1].querySelectorAll('td.hist-v')[1].dataset.tip, 'Version 2: Broken, in 1 place', 'what a cell says');
    });
    await check('the versions stay when the window is closed, and Remove all starts anew', async () => {
      equal(histList().length, 5, 'the versions after the window was closed and opened');
      $('hist-clear').click();
      equal([histList(), $('hist-box-said').textContent, $('hist-csv').disabled], [[], 'None yet', true], 'the window with all removed');
      await closeHistory();
    });
  });

  // A shop of which the API goes on under another name: what it leads to stays what it was.
  const NAMED = {
    first: 'flowchart LR\n  web[Web] --> api[API]\n  api --> db[(DB)]\n  api --> queue[Queue]\n',
    second: 'flowchart LR\n  web[Web] --> orders[Order Service]\n  orders --> db[(DB)]\n  orders --> queue[Queue]\n',
    third: '@startuml\n[Web] --> [Order Service]\n[Order Service] --> [Queue]\n[Order Service] --> [Cache]\n@enduml\n'
  };
  test('History: versions by name or by date, a component under another name, and the files of a folder', {}, async (check) => {
    await ready();
    await check('numbers in names are in order, and the order is by date or as it is set where that is chosen', async () => {
      await openHistory();
      await addVersions([versionFile('v10.mmd', NAMED.second, '2020-01-01'), versionFile('v2.mmd', NAMED.second, '2021-01-01'), versionFile('v1.mmd', NAMED.first, '2022-01-01')]);
      equal(histList().map((row) => row.slice(0, 2)), [['1', 'v1.mmd'], ['2', 'v2.mmd'], ['3', 'v10.mmd']], 'by their names: 2 before 10');
      await histSeg('hist-order', 'Date');
      equal(histList().map((row) => [row[1], row[2]]), [['v10.mmd', 'Mermaid \u00b7 2020-01-01'], ['v2.mmd', 'Mermaid \u00b7 2021-01-01'], ['v1.mmd', 'Mermaid \u00b7 2022-01-01']], 'by when each was last changed');
      document.querySelector('#hist-versions li[data-i="0"] [data-move="1"]').click();
      await until(() => histList()[0][1] === 'v2.mmd' && !/^Reading/.test($('hist-lead').textContent), 'the version to move');
      equal([histList().map((row) => row[1]), document.querySelector('#hist-order button[aria-checked="true"]').textContent], [['v2.mmd', 'v10.mmd', 'v1.mmd'], 'As set'], 'one moved later, and what the order is then');
      document.querySelector('#hist-versions li[data-i="1"] [data-drop]').click();
      await until(() => histList().length === 2 && !/^Reading/.test($('hist-lead').textContent), 'the version to go');
      await histSeg('hist-order', 'Name');
      equal(histList(), [['1', 'v1.mmd', 'Mermaid \u00b7 2022-01-01', '4 components, 3 dependencies'], ['2', 'v2.mmd', 'Mermaid \u00b7 2021-01-01', 'Components: 1 came in, 1 went \u00b7 Dependencies: 3 came in, 3 went']], 'one removed, and by their names again');
    });
    await check('two names that may be one component are asked of, and said to be one, it goes on under the new name', async () => {
      equal([histAsked(), histRows().map((row) => row.slice(0, 4))], [['From version 1 to 2: is Order Service what API was? 3 of 3 neighbours are the same'],
        [['API', 'square', '\u25cf', '\u2212'], ['DB', 'cylinder', '\u25cf', '\u25cf'], ['Order Service', 'square', '', '+'], ['Queue', 'square', '\u25cf', '\u25cf'], ['Web', 'square', '\u25cf', '\u25cf']]], 'the question, and the components before it is answered');
      document.querySelector('#hist-result [data-say="same"]').click();
      await until(() => histRows().length === 4 && !/^Reading/.test($('hist-lead').textContent), 'the answer to be taken');
      equal([histAsked(), histRows().map((row) => row.slice(0, 4)), histList()[1][3]], [[], [['DB', 'cylinder', '\u25cf', '\u25cf'], ['Order Servicealso API', 'square', '\u25cf', '\u25c6'], ['Queue', 'square', '\u25cf', '\u25cf'], ['Web', 'square', '\u25cf', '\u25cf']],
        'Components: 1 changed'], 'the components once it is answered, and what the second version did');
      equal(document.querySelector('#hist-result td.hist-v[data-mark="changed"]').dataset.tip, 'Version 2: changed: it was API', 'what the cell says');
      await histSeg('hist-table', 'Dependencies');
      equal(histRows(), [['Order Service \u2192 DB', '\u25cf', '\u25cf', '1', '2'], ['Order Service \u2192 Queue', '\u25cf', '\u25cf', '1', '2'], ['Web \u2192 Order Service', '\u25cf', '\u25cf', '1', '2']], 'its dependencies go on with it');
      await histSeg('hist-table', 'Components');
    });
    await check('a version is compared with the one before it in the window that compares, where what was said holds too', async () => {
      document.querySelector('#hist-versions li[data-i="1"] [data-compare]').click();
      await until(() => isOpen('modal-compare') && !isOpen('modal-history'), 'the comparison');
      await compared();
      equal([/^1 difference in what the two files hold\./.test(cmpSummary()), cmpRows('renamed'), /v1\.mmd/.test(cmpSide('before')), /v2\.mmd/.test(cmpSide('after'))], [true, [['API \u2192 Order Service', 'you said that the two are the same']], true, true], `the comparison of the two, which says ${show(cmpSummary())}`);
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await openHistory();
      await histWorked(2);
      document.querySelector('#hist-result [data-again]').click();
      await until(() => histAsked().length === 1 && !/^Reading/.test($('hist-lead').textContent), 'the question to be put again');
      equal(histRows().length, 5, 'the components once it is asked again');
      $('hist-clear').click();
      await closeHistory();
    });
    await check('the files of the folder that is open are on offer as versions, and a search narrows them', async () => {
      window.showDirectoryPicker = async () => diskFolder('engagement', diskFile('notes.txt', 'x'),
        diskFolder('archive', diskFolder('2019', versionFile('overview.mmd', NAMED.first, '2019-05-05')), diskFolder('2020', versionFile('overview.mmd', NAMED.second, '2020-05-05'))),
        diskFolder('now', versionFile('overview.puml', NAMED.third, '2023-02-02'), diskFile('api.yaml', 'openapi: 3.0.3\ninfo:\n  title: Shop\n  version: "1"\npaths: {}\n')));
      key('o', { altKey: true, code: 'KeyO' });
      await folderRead();
      $('fold-history').click();
      await until(() => isOpen('modal-history') && !isOpen('modal-folder'), 'the history in place of the list');
      const offered = () => [...document.querySelectorAll('#hist-pick-list button')].map((button) => `${button.textContent}${button.getAttribute('aria-pressed') === 'true' ? ' \u2713' : ''}`);
      equal([$('hist-pick').hidden, $('hist-folder').getAttribute('aria-expanded'), offered(), $('hist-pick-all').textContent], [false, 'true', ['archive/2019/overview.mmd', 'archive/2020/overview.mmd', 'now/api.yaml', 'now/overview.puml'], 'Add all 4'], 'the files on offer');
      $('hist-pick-search').value = 'overview';
      $('hist-pick-search').dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => offered().length === 3, 'the search of the files');
      $('hist-pick-all').click();
      await histWorked(3);
      equal([offered(), histList()], [['archive/2019/overview.mmd \u2713', 'archive/2020/overview.mmd \u2713', 'now/overview.puml \u2713'], [
        ['1', 'archive/2019/overview.mmd', 'Mermaid \u00b7 2019-05-05', '4 components, 3 dependencies'],
        ['2', 'archive/2020/overview.mmd', 'Mermaid \u00b7 2020-05-05', 'Components: 1 came in, 1 went \u00b7 Dependencies: 3 came in, 3 went'],
        ['3', 'now/overview.puml', 'PlantUML \u00b7 2023-02-02', 'Components: 1 came in, 1 went \u00b7 Dependencies: 1 came in, 1 went']
      ]], 'the three as versions: of two notations, by their paths');
      equal(histRows().map((row) => row.slice(0, 5)), [['API', 'square', '\u25cf', '\u2212', ''], ['Cache', '', '', '', '+'], ['DB', 'cylinder', '\u25cf', '\u25cf', '\u2212'], ['Order Service', 'square', '', '+', '\u25cf'], ['Queue', 'square', '\u25cf', '\u25cf', '\u25cf'], ['Web', 'square', '\u25cf', '\u25cf', '\u25cf']], 'the components over the three');
    });
    await check('a click on a file that is a version takes it out again', async () => {
      document.querySelector('#hist-pick-list [data-path="now/overview.puml"]').click();
      await histWorked(2);
      equal(histList().map((row) => row[1]), ['archive/2019/overview.mmd', 'archive/2020/overview.mmd'], 'the versions that are left');
      $('hist-clear').click();
      await closeHistory();
    });
  });

  // What the versions of real projects showed. A stack over three releases: most that changes
  // from one to the next is the version of an image, and the names of the files mix "v1" and "1".
  const STACK_RELEASES = [
    versionFile('v1.10.0-stack.yaml', 'services:\n  web:\n    image: caddy:2\n    depends_on: [api]\n  api:\n    image: shop/api:1.1\n    ports: ["8080:80"]\n    depends_on: [db]\n  db:\n    image: postgres:16\n', '2023-01-01'),
    versionFile('1.3.1-stack.yaml', 'services:\n  web:\n    image: nginx:1.27\n    depends_on: [api]\n  api:\n    image: shop/api:1.1\n    ports: ["8080:80"]\n    depends_on: [db]\n  db:\n    image: postgres:16\n', '2022-01-01'),
    versionFile('v1.0.0-stack.yaml', 'services:\n  web:\n    image: nginx:1.25\n    depends_on: [api]\n  api:\n    image: shop/api:1.0\n    depends_on: [db]\n  db:\n    image: postgres:15\n', '2021-01-01')
  ];
  // A schema with no title, in two files that are told apart by their names.
  const ORDER_VERSION = (more) => JSON.stringify({
    $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object',
    properties: { id: { type: 'string' }, lines: { type: 'array', items: { $ref: '#/$defs/Line' } }, ...(more ? { total: { $ref: '#/$defs/Money' } } : null) },
    $defs: { Line: { type: 'object', properties: { sku: { type: 'string' } } }, ...(more ? { Money: { type: 'object', properties: { amount: { type: 'number' } } } } : null) }
  });
  test('History: what the versions of real projects showed', {}, async (check) => {
    await ready();
    await openHistory();
    await check('a v before a number is left aside where names put the versions in order', async () => {
      await addVersions(STACK_RELEASES);
      equal(histList().map((row) => row.slice(0, 2)), [['1', 'v1.0.0-stack.yaml'], ['2', '1.3.1-stack.yaml'], ['3', 'v1.10.0-stack.yaml']], 'the versions, by their names');
    });
    await check('a new version of the same image is told apart from a change, and is not what Came, went or changed shows', async () => {
      equal(histList().map((row) => row[3]), ['3 components, 2 dependencies', 'Components: 1 changed, 2 on a new version of their image', 'Components: 1 changed'], 'what each version did');
      equal(histRows(), [['api', 'service', '\u25cf', '\u25c6', '\u25cf', '1', '3'], ['db', 'service', '\u25cf', '\u25c7', '\u25cf', '1', '3'], ['web', 'service', '\u25cf', '\u25c7', '\u25c6', '1', '3']], 'the components');
      const cells = [...document.querySelectorAll('#hist-result tbody tr')].map((row) => [...row.querySelectorAll('td.hist-v')].map((cell) => cell.dataset.tip));
      equal([cells[1][1], cells[2][2]], ['Version 2: a new version of its image: image: postgres:15 \u2192 postgres:16', 'Version 3: changed: image: nginx:1.27 \u2192 caddy:2'], 'what a cell says of a new version, and of another image');
      ok([...document.querySelectorAll('#hist-result .cmp-note')].some((note) => note.textContent.includes('\u25c7 a new version of its image, and nothing else')), 'the marks are explained without the new one');
      await histSeg('hist-only', 'Came, went or changed');
      equal(histRows().map((row) => row[0]), ['api', 'web'], 'what changed: not the one that is only on a new version');
      await histSeg('hist-only', 'All');
      const file = await output(() => $('hist-csv').click(), 'the CSV');
      equal(file.text.split('\r\n')[2], 'db,,service,there,a new version of its image: image: postgres:15 \u2192 postgres:16,there,1,3', 'the row of the database as it is saved');
      $('hist-clear').click();
    });
    await check('a schema with no title is one thing in every version, whatever its files are called', async () => {
      await addVersions([versionFile('order-v2.json', ORDER_VERSION(true), '2024-01-01'), versionFile('order-v1.json', ORDER_VERSION(false), '2023-01-01')]);
      equal([histList().map((row) => [row[1], row[3]]), histRows().map((row) => [row[0], row[2], row[3]])],
        [[['order-v1.json', '2 components, 1 dependency'], ['order-v2.json', 'Components: 1 came in, 1 changed \u00b7 Dependencies: 1 came in']], [['Line', '\u25cf', '\u25cf'], ['Money', '', '+'], ['order-v2', '\u25cf', '\u25c6']]], 'the versions, and the types: the schema itself is called after the last of them');
      document.querySelector('#hist-versions li[data-i="1"] [data-compare]').click();
      await until(() => isOpen('modal-compare') && !isOpen('modal-history'), 'the comparison');
      await compared();
      equal([cmpRows('removed'), cmpRows('added').map((row) => row[0])], [[], ['Money']], 'what the comparison of the two says came and went: the schema itself did neither');
      $('cmp-close').click();
      await until(() => !isOpen('modal-compare'), 'the window to close');
      await openHistory();
      await histWorked(2);
      $('hist-clear').click();
    });
    await check('what is asked of names can all be left, and asked again', async () => {
      await addVersions([
        versionFile('shop-1.mmd', 'flowchart LR\n  web[Web] --> api[API]\n  api --> db[(DB)]\n  api --> queue[Queue]\n  worker[Worker] --> queue\n  worker --> db\n', '2021-01-01'),
        versionFile('shop-2.mmd', 'flowchart LR\n  web[Web] --> orders[Order Service]\n  orders --> db[(DB)]\n  orders --> queue[Queue]\n  jobs[Job Runner] --> queue\n  jobs --> db\n', '2022-01-01')
      ]);
      equal(histAsked().map((said) => said.replace(/\?.*$/, '?')), ['From version 1 to 2: is Order Service what API was?', 'From version 1 to 2: is Job Runner what Worker was?'], 'what is asked');
      document.querySelector('#hist-result [data-leave]').click();
      equal([histAsked(), [...document.querySelectorAll('#hist-result .cmp-note')].map((note) => note.firstChild.textContent.trim())[0], histRows().length], [[], '2 pairs of names may be one component each, and are left as two.', 7], 'left as two: nothing is asked, and the components are as they were');
      document.querySelector('#hist-result [data-ask]').click();
      equal(histAsked().length, 2, 'the questions once they are asked again');
    });
    await check('a component that is said to go on under another name is the one that it was when it takes its first name up again', async () => {
      $('hist-clear').click();
      await addVersions([
        versionFile('gate-1.mmd', 'flowchart LR\n  web[Web] --> kong[Kong]\n  kong --> auth[Auth]\n  kong --> rest[Rest]\n', '2021-01-01'),
        versionFile('gate-2.mmd', 'flowchart LR\n  web[Web] --> gw[API Gateway]\n  gw --> auth[Auth]\n  gw --> rest[Rest]\n', '2022-01-01'),
        versionFile('gate-3.mmd', 'flowchart LR\n  web[Web] --> kong[Kong]\n  kong --> auth[Auth]\n  kong --> rest[Rest]\n  kong --> storage[Storage]\n', '2023-01-01')
      ]);
      equal([histAsked().map((said) => said.replace(/\?.*$/, '?')), histRows().map((row) => row.slice(0, 5))], [['From version 1 to 2: is API Gateway what Kong was?', 'From version 2 to 3: is Kong what API Gateway was?'],
        [['API Gateway', 'square', '', '+', '\u2212'], ['Auth', 'square', '\u25cf', '\u25cf', '\u25cf'], ['Kong', 'square', '\u25cf', '\u2212', '\u21ba'], ['Rest', 'square', '\u25cf', '\u25cf', '\u25cf'], ['Storage', 'square', '', '', '+'], ['Web', 'square', '\u25cf', '\u25cf', '\u25cf']]], 'what is asked, and the components before an answer');
      document.querySelector('#hist-result [data-say="same"]').click();
      await until(() => histRows().length === 5 && !/^Reading/.test($('hist-lead').textContent), 'the answer to be taken');
      equal([histAsked(), histRows().map((row) => row.slice(0, 5))], [[], [['Auth', 'square', '\u25cf', '\u25cf', '\u25cf'], ['Kongalso API Gateway', 'square', '\u25cf', '\u25c6', '\u25c6'], ['Rest', 'square', '\u25cf', '\u25cf', '\u25cf'], ['Storage', 'square', '', '', '+'], ['Web', 'square', '\u25cf', '\u25cf', '\u25cf']]],
        'one answer, and it is one component in all three: nothing more is asked');
      equal([...document.querySelectorAll('#hist-result td.hist-v[data-mark="changed"]')].map((cell) => cell.dataset.tip), ['Version 2: changed: it was Kong', 'Version 3: changed: it was API Gateway'], 'what its two cells say');
      $('hist-clear').click();
      await closeHistory();
    });
  });

  /* Two very small repositories, as real git made them: what is in the .git folder of each,
     every file by its path and in base64. The first names its objects by SHA-1. It has seven
     commits on its branch: one is the merge of a side branch, one changes only how a file may
     be used, and one says of itself what stands on two lines. It has a pack with objects that
     are kept as changes of others, and its last commit and its branch by themselves. The
     second names its objects by SHA-256. They are made by survey scripts, not by hand: a
     repository that is written by hand proves little about reading what git writes. */
  const GIT_SHOP = {
    'HEAD': 'cmVmOiByZWZzL2hlYWRzL21haW4K',
    'config': 'W2NvcmVdCglyZXBvc2l0b3J5Zm9ybWF0dmVyc2lvbiA9IDAKCWZpbGVtb2RlID0gZmFsc2UKCWJhcmUgPSBmYWxzZQoJbG9nYWxscmVmdXBkYXRlcyA9IHRydWUKCXN5bWxpbmtzID0gZmFsc2UKCWlnbm9yZWNhc2UgPSB0cnVlCg==',
    'packed-refs': 'IyBwYWNrLXJlZnMgd2l0aDogcGVlbGVkIGZ1bGx5LXBlZWxlZCBzb3J0ZWQgCjdhMjQwNGJkNzk0OTc1NDM4MTA4NDU5OTdiZjllYjZjNDQ0MDY3YTggcmVmcy9oZWFkcy9tYWluCg==',
    'objects/0b/82eb53787c4b49f1f361477c7e0421c8b337c2': 'eAGt0z1rwzAQBuDO/hXvEkihgaqp26ZDIGQqZGi6eBAeTs4ZmXzIkWTUnx+kKVOhcItOutM922tOzkCpVf3Qn1zqLPmI3U81m4EQrBufQAFDxBBw8JQu6J1HtIzIdP6E5zP5IxRcj2QplpFxvxwQIl0O+ft/sRdJbCmJvUpitST2Jom9S2IfkthKElPPoppoBpRoCJRoCtTfMQASG92wabFYrEHjoDffX22FfC2t68QT630+c7s8yyA5f2Svm1LuNzrqLOv5NpfHtroB5uiP9w==',
    'objects/3a/8604cc31e3e39874ca93060b056545f50b3155': 'eAErKUpNVTCzYDAxAAKFlPzkYoYEpvgbsVeedjbt2cO6KTukUXaqOo+hgYGZiYlCXn5JarFeSUUJw35+6xwe7YeR/Y9bNz1waX952kyiDQD1GxzS',
    'objects/60/025fd85dd4e58982bcbc05b26b54811d95270c': 'eAErKUpNVTAxYDA0MDA3NVXIL0stKstMLdfLzU1h4G56HVxR4+358XOie00di+KJzeaHAH7gEdw=',
    'objects/c9/6ddd60b43069d931ee1325e9fd00c0efbfd2b7': 'eAGVjksKwjAQQF3nFLMXZNJMfiDiIXqBSTq1hf5Io3h8tTfwbd7qwcvrPI8VmiacahEBw8Eh5Wy0GDExeMocDTpMaJ0l21tMRlurNi6yVPDcEFLqfKToLZmgMZCN0ac+SnKZiNB5DoqfdVgLtLJXKXCth+/y5nmb5DIuL57G7gbaadTROEQ44xeVj8Ff83eq2kGg48qJd4HHKrv6AGVkRus=',
    'objects/pack/pack-b0ced6546b526dabc5e2a511cec12fc1ced8d076.idx': '/3RPYwAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAQAAAAEAAAABAAAAAQAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAHAAAABwAAAAcAAAAIAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAoAAAAKAAAACgAAAAoAAAAKAAAACwAAAAsAAAALAAAACwAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAAADQAAAA4AAAAOAAAADgAAAA4AAAAPAAAADwAAAA8AAAAPAAAADwAAAA8AAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABIAAAASAAAAEgAAABIAAAASAAAAEgAAABIAAAASAAAAEwAAABMAAAATAAAAEwAAABMAAAATAAAAEwAAABMAAAATAAAAEwAAABMAAAATAAAAEwAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAWAAAAFgAAABYAAAAXAAAAFwAAABcAAAAXAAAAFwAAABcAAAAYBNgOkosUnI2i5RNfhtysId/HniEMK4T8yHvqNmEVqBXhTne/7biApw7WDH1QegIlKRGaWiCVEaAgzRDBGfBGox1Pf2jzD2O8d6KQUugljc4eEnXK655sTlqrjLK/+MWIWrPHAjkM3LlNOGhnqDxyBk92mNqEF2ClVN8r3xepDxXQG+Mo2mRpYZGMgNZXAlkhg3pjutigYdExzo7CAWEdfljx1ScX0ojDjjjVhLuYZXP7v9zVcTtxFTSW2nV4+uJv48UqQKV5tW52ETRE1grpNbBS+bRjhfxHa8R69nokBL15SXVDgQhFmXv562xEQGeojjv8CiUt8J/vkNLBRjYkair+q1engyXrsLsJbdflXxvKpyL5hqgUE6unwy/3oec+oNIANWMiHly2P4jVsc3KpinR+S32zLcfqKn2a4wSivS/DztsDCvhWY/jhbLgRIfpyzYYhr+mVRESkwN6VWQIjRqbvKTLz0Rrx78RLQ+BE9UFDlONgWC+dVTadgvUUt8reauCUg2tkOqb2aOZbPZONNSxtmFfl8VmkP8o36+Bu8V07VW/1OaxIeZ6rzVfR3BciKWQMEIHPKL5BwkhbmV7wUkvWiJVTh9ZR1F4dv9WjEshXyci+nhF8wEZznx0lKd6Op/r4p5OgF4bVTLBXTOKxzF+C0Pj8Xgm/mjQvHMlDRy0Qvyk86YKEtGdnqGgoOq3zNuPnB++zSsh+w0wBGbddIP/BXxaHHYfpOQE+ZLdovbxDgmTe8QhALi9Jg7sRwF2AAACYwAABqMAAAcDAAAGtQAABxoAAAWhAAAH+wAAB2gAAAIGAAADEwAAB+kAAAAMAAAELQAABnAAAAFsAAAAtAAABPwAAAhJAAAGIgAAA64AAAVuAAAF7wAABR8AAAe2sM7WVGtSbavF4qURzsEvwc7Y0HbzW0M73RH5y19WhE1YheG2IC50GQ==',
    'objects/pack/pack-b0ced6546b526dabc5e2a511cec12fc1ced8d076.pack': 'UEFDSwAAAAIAAAAYkA94nJWPSw7CIBQA95zi7U0MjxQoiTHewI0XeMAjJaGfUKr29lZv4GxmNYtplRmSk1Y6hYaNtj5g51TSpJTWHWPSrrMabW+NWKjy1MBjiIHIKBcxORWTCcFbTNSTS8b4PqDqKXWCtjbMFR68Nq5waT/f+E3jUvicpyeVHK+ABiVKq6SEkzwQYR7H3L7N36m4T2WHYX5BG46zXBhG2sEzbCtH8QHiOEmHkhF4nJWMMU4EMQxF+5wiPRJy4knskdCKC9BxAcd2mJF2dlchII7PQkHPb17z3p/DPeIKatrWxZArVxJGpQx16VRXNuElUQUp4SbDLzMW7slKpkSWmRXZka3w0trKtRD21rqp/fnShBRz7yTJCV3AMgCWijknL9oqdr4/BPmY23XEV3+fPuLT/OWzf8lxO/vjfvmU826nmGoCyMAA8QHuC3o9jn3+NP9Ow4uPN49z86iim4dvIu9R7pAOeJyVjkkKAjEQAO95Re6CdPaOiPgH/UBP0mECsxGj+HxHf+Cl6lRQvTFLFQtYT0ZlW0LxWAwUb4YUAukITjNqhzmx2Kjx0iXYjMBR46BsTJhJs1PGFfQ5UdIqlxQiayXo2ce1yTs/Ojd57j9f+U3zNvGxLi+aar5I5SGiRQCQhx0g0jrPtX+bv1Nxq5lPkuR+MrL4AKipQ9TmBYAaeJx7wHiHUbekKDVVIdk8Kc3Q0CjFIM3C0NA4xdTA1CDV1NgixcLQzCAp1dzU1CQl0RzInKgbw2JpbGIysddcAkQbGChoGwABF5dvYmaeQl5+SSoXACw9F1abD3iclY5LbsMgFEXnrOLNK0WA/QBLVdTsIRt44EttxZ+U4DjLj9sd9A7OGR3p1gKQgbGekyB2cKkFi8SQoo05h8QhsMQmeW3VXQqWSt400RvDTdu5Xjz7kAXWZTSJrbRa2HeRHZRsdVgLXfGoKPRZ//yFl8z3Cadxeco09mcyTnfeHdT0oY+ptM7zWH+bf6fqQj8bNpAsPQnta7mhqHy82AepVOWGB03r8q3e+FxORp0NeJyVjE0KwjAQRvc5RfaCTJLmZ0DEE7jyApPMiIW2KTGK3t7qDfw2b/Pe15uI9hGsR2uSixRcJk4EwbBxpkiSYsEEYziKWqnJ0jUP3vLV5oiUk/UWmBhBCDMjOcRQrmEQNyh69Ftt+iL3Lk0f+o8nedG8TrIflydNIx+1CYAhbj+gd7BNlTrPY/82f6fqXDdX12V6qw+ip0MjkAt4nJXLSQ7CMAxA0X1O4T0SsksTEgkhVpyAC7i1A5E6KTXD8RluwN/81bOqCr6V3HSSac8JM3lB6nTXROHQhhQoUewjSnB8t9tc4aKraYWD/X7SF4/LoNsyPXgocgQKmHyMERE2+Mn18zgW+5q/qTuXuhpI5WeZru4N7z42xL5LeJyt0zuLAjEUBeDeX3EaQUHB6PosBF0bYQu1sQgWd2bukMFH3CQSf74zqawE4Ta5yUnydae82JgbcgF/h1a7DYI39t4DeVQBlUfhKN5QWodgGIHpuoDjK7kzFGyJaCikq8w+2cMHuhXN82+xoSQ2ksR+JLGxJDaRxKaS2EwSm0tiaiCqiXZAiZZAibZAfa4BEDnTR85O6PeXoHulV7vtqc7rbYqKTHc26+579P/gB+t9szZxOqaLaN2ZnT6m8f4jp9yw7vw2o6ZeNBKSGbACeJzLyy9JLebKzS9KVcgDMxPBtEJ+nkJuYmYeFwDBWgs9pAR4nDMxAAKFlPzkYoYrG7clxk8/mjbhv8b99Y27j5a8Dd1vaGBgZmKikJdfklqsV1JRwrCf3zqHR/thZP/j1k0PXNpfnjaTaAMA6K4d/qgCeJwzNDAwNzVVyC9LLSrLTC3Xy81NYeiz/sOlqvth/vsJlw66malkaf1bHQ4AINAQLKQEeJwzMQAChZT85GKGK882Kj6rWm8a714Q07F0goETu80iQwMDMxMThbz8ktRivZKKEob9/NY5PNoPI/sft2564NL+8rSZRBsAYzYa3KgCeJwzNDAwMzFRyC9LLSrLTC3Xy81NYeiz/sOlqvth/vsJlw66malkaf1bHQ4AIGQQKaQEeJwzMQAChZT85GKG5c2qrzfs5sy9/jRe+tRypZ9tK0SEDQ0MzExMFPLyS1KL9UoqShj281vn8Gg/jOx/3LrpgUv7y9NmEm0AhOwbuKgCeJwzNDAwMzFRyC9LLSrLTC3Xy81NYeDRbvlzovqVWaLoCtGHfuX73+5oWA4AHXUQsWeDdnic28e5lHPDUhYADCoCz6QEeJwzMQAChZT85GKGK882Kj6rWm8a714Q07F0goETu80iQwMDMxMThbz8ktRivZKKEga+azy1AVVMqpqCs6IUpgouUDgrcBAAQzsXyrEBeJzLyy9JLebKzS9KVcgDMwE6rQY6pAR4nDMxAAKFlPzkYoblzaqvN+zmzL3+NF761HKln20rRIQNDQzMTEwU8vJLUov1SipKGPiu8dQGVDGpagrOilKYKrhA4azAQQBk8RimpAR4nDMxAAKFlPzkYob/YT3eivHqSr8qXD8zSp6rKZmyvMrQwMDMxEQhL78ktVivpKKEge8aT21AFZOqpuCsKIWpggsUzgocBAAquhegqAJ4nDM0MDAzMVHIL0stKstMLdfLzU1hKBM0cbnG9dJ0Q9DPLcmtf9yzj1R9AwAX5xCpZ4Y8eJzbx/mZY0MxCwANSALqpAR4nDMxAAKFlPzkYob/YT3eivHqSr8qXD8zSp6rKZmyvMrQwMDMxEQhL78ktVivpKKEYf+yUEGhycxVoSkcvVKz9yw5fd4lGwA9dhmJNnicy8svSS3mAgAItAI0sM7WVGtSbavF4qURzsEvwc7Y0HY=',
    'refs/heads/main': 'Yzk2ZGRkNjBiNDMwNjlkOTMxZWUxMzI1ZTlmZDAwYzBlZmJmZDJiNwo='
  };
  const GIT_WIDE = {
    'HEAD': 'cmVmOiByZWZzL2hlYWRzL21haW4K',
    'config': 'W2V4dGVuc2lvbnNdCglvYmplY3Rmb3JtYXQgPSBzaGEyNTYKW2NvcmVdCglyZXBvc2l0b3J5Zm9ybWF0dmVyc2lvbiA9IDEKCWZpbGVtb2RlID0gZmFsc2UKCWJhcmUgPSBmYWxzZQoJbG9nYWxscmVmdXBkYXRlcyA9IHRydWUKCXN5bWxpbmtzID0gZmFsc2UKCWlnbm9yZWNhc2UgPSB0cnVlCg==',
    'packed-refs': 'IyBwYWNrLXJlZnMgd2l0aDogcGVlbGVkIGZ1bGx5LXBlZWxlZCBzb3J0ZWQgCjY4OWVjZTJlOTBhN2ViN2Q1ODhmZWE2OWNjOGVmNjQ0NzY4MmRhYWFjNjVjNDc4ZTU0MmJjNjMxYjM0ZGMxZjggcmVmcy9oZWFkcy9tYWluCg==',
    'objects/pack/pack-a85c2eae205a8a9bf943f562e13bd20571429eb33c4aae9863ae28891ade83f0.idx': '/3RPYwAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABgAAAAcAAAAHAAAABwAAAAcAAAAHAAAABwAAAAcAAAAHAAAABwAAAAcAAAAHAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACwAAAAsAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMI9ve6Yws/SrmoeGI1acQQoTgGTKnL+Hel4MbvWyRXXgu6ZabPQVAdGol4ZpDcf+0PBy0Q3st8U3ts0Ne/9HYODA1mNk5r3mf6lScF7TT+Yqu3dOYphUDFWsnD/PF9c+4Opc2qr+HC/d2HkEdqf00R5WdJOYu+BqqeHxKOUyl6rBRQZl3XhR7HpcB19+PZTL/4nVbzTx/nbCS2DB9TCP7Z2dgw9UKaJZqb04KD3gcXy25HJTQ/ccFdbNdZWTIpAGtaJ7OLpCn631Yj+ppzI72RHaC2qrGXEeOVCvGMbNNwfhz90BOLvDwRChMr5hWryGWjQj/3OR0uYoxj74vMPfp1XnSo0Svuy5xKib3Qi/+Eg1U0YcGZzJichiihtdHVJWug9u32x/Qpq9U99GdLExfI5PogiDEgk9GPmjgKsiHiWzQlfPHWi95iDhMclWSuLv+H6gS9vRZwj3fG7PwLkVJYtKi4q9z/ycY8zgmrW3nLaPWj1j9uoLw51plwWnzqmVipY++fpT9o1d4I+5WG1Uywd8PasRaHHYfF7Q5E2JbeB0227f4nYzDs13nUrEivZNlAAAEQQAAAYEAAAIPAAAC0wAABC8AAASoAAAADAAAA1MAAADIAAAD/QAAA5QAAALqqFwuriBaipv5Q/Vi4TvSBXFCnrM8Sq6YY64oiRreg/BK/JbLkjUesk6306n//AaLbWSTicBQW4qLkncr0CHpwg==',
    'objects/pack/pack-a85c2eae205a8a9bf943f562e13bd20571429eb33c4aae9863ae28891ade83f0.pack': 'UEFDSwAAAAIAAAAMlxF4nJWMQU7FMAxE9z2F90gocRI7lRCCO3AB99sWFb/tJ6TA8QncgFnMzOa93sxAUdBQnJM7cqyeUkUSJTVGlaRUvVTXRSp6MC5C5RJp9iTjEU43abZ34HmYUs7iy4LGcWjJOSO6W8SgJWusHIg4ISFjrIKVlDOXPBexSc7+ejR4sY9uDR763z7Zt2y3q92v+6dcV32ESGFmGh3gLoxMl2Pb1v7L/BudnuH9tNNAdgWBr6O9WZt+AMlBUymdEHiclY1NSgUxEIT3c4rsBUk63Uka5OEJXHmBdNKNA/PzGKPo7Y3ewNoUBfVVjUvVdc9ksWWqYJlLiQVbBiIGKSKmwWoJYMmQuEHs3YJINA+KhJxguddLj+FAlTmxxO4JfcZUgTRwxZiDmWBsoQnOJDAnsGuXiJHUrIc+X5f6Md7Oy73q+9DLPY0/f9avut83fVyPz7qt/eZC8pwygffuwU8t7dz3dfwy/0aXl3N23Xls38sPndxQmpgMeJyVy8kNwjAQRuG7q/AdCXmcxWMJIU5UQAMTzx+wlBDkmKV8lg54l3f6agGsb3RQIHLyaVQv6IVAzNpJINd6buEoNl6CH0GKGLihYdA+Reo0sJF7vSzFnrBWFLurvx/wkvk2YZuvD5my7i31LnbM7JzduE8mLfOc69f8Tc0xl7VaLfLM17N5AzS9Pei1SnicrdM/C8IwEAXw3U/xFkFBwfhfB0FxERzUxSF0uNorLWpTk0j8+NpMToJwS5J7F37by28mXAqyHvtTq90GwRWm7oEcSo/SIbMUKuTGwhcMz3RfwvKd7BUKJkcoyMdVal7s4DxVWfP9X2woiY0ksbEkNpHEppLYTBKbS2ILSUwNRDXRDijREijRFqjfNQACp/rMaYJ+fwWqS70+7JJP/nnGKEt1Z7vpfkePJz9ZH5uzieMYF8HYK1t9jlfSegNHxorssQF4nMvLL0kt5srNL0pVyAMzATqtBjqsBXicAVwAo/80MDAwMCBkb2NzAHP3QE4u8PBEKEyvmFavIZaNCP/c5HS5ijGPvi8w9+nVMTAwNjQ0IG5vdGVzLnR4dAA6lzaqv4cL93YeQR2p/TRHlZ0k5i74Gqp4fEo5TKXqsAqpKFakA3icATQAy/8xMDA2NDQgb3ZlcnZpZXcubW1kADA1mNk5r3mf6lScF7TT+Yqu3dOYphUDFWsnD/PF9c+4GXoXoqwFeJwBXACj/zQwMDAwIGRvY3MAg9u32x/Qpq9U99GdLExfI5PogiDEgk9GPmjgKsiHiWwxMDA2NDQgbm90ZXMudHh0ADqXNqq/hwv3dh5BHan9NEeVnSTmLvgaqnh8SjlMpeqwCQsny+UCgCp4nDMxmSCiEOg4szxOpFpuOuP1+/2pRv8flUaftamfu2HSDYNaH+Xf6QAbzhC8Z4MgeJxbyvmZY0MxCwAMmQLRrAV4nDMxAAKFlPzkYobm29tvy19Ytj7k+8W5Oj7xypNfNCkcafJ3s8t4oHWivTPH0MDAzMREIS+/JLVYr6SihCE94fBVroxpWfl+XPwVMvG6O2WmXPh7nLV0c2xqyokljGsB+FomyDZ4nMvLL0kt5gIACLQCNKhcLq4gWoqb+UP1YuE70gVxQp6zPEqumGOuKIka3oPw'
  };
  const unpacked = (text) => Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));
  // A folder kept in the page that answers as a folder of the browser does: by its files, each by its path.
  function pathFolder(name, files) {
    const fileOf = (path) => ({ kind: 'file', name: path.split('/').pop(), getFile: async () => new File([files.get(path)], path.split('/').pop(), { lastModified: Date.now() - 600000 }) });
    const gone = () => Object.assign(new Error('A requested file or directory could not be found.'), { name: 'NotFoundError' });
    const dirOf = (prefix, called) => ({
      kind: 'directory', name: called,
      getDirectoryHandle: async (part) => { if (![...files.keys()].some((path) => path.startsWith(`${prefix}${part}/`))) throw gone(); return dirOf(`${prefix}${part}/`, part); },
      getFileHandle: async (part) => { if (!files.has(`${prefix}${part}`)) throw gone(); return fileOf(`${prefix}${part}`); },
      entries: async function* entries() {
        const seen = new Set();
        for (const path of [...files.keys()]) {
          if (!path.startsWith(prefix)) continue;
          const rest = path.slice(prefix.length);
          const part = rest.split('/')[0];
          if (seen.has(part)) continue;
          seen.add(part);
          yield [part, rest.includes('/') ? dirOf(`${prefix}${part}/`, part) : fileOf(path)];
        }
      }
    });
    return dirOf('', name);
  }
  // The folder of a repository: its .git folder, and the files that are checked out.
  const repoFiles = (git, work) => new Map([...Object.entries(git).map(([path, text]) => [`.git/${path}`, unpacked(text)]), ...Object.entries(work)]);
  const SHOP_REMARKS = Array.from({ length: 14 }, (unused, j) => `%% a shop, as it is drawn for the team: remark ${j + 1} of what the boxes stand for`);
  const shopDrawn = (...lines) => ['flowchart LR', ...SHOP_REMARKS, ...lines, ''].join('\n');
  // The drawing as its last commit has it, and as the commit of the second repository has it.
  const SHOP_COMMITTED = shopDrawn('  web[Web] --> api[API]', '  api --> queue[Queue]', '  queue --> worker[Worker]', '  api --> cache[(Cache)]');
  const WIDE_COMMITTED = shopDrawn('  web[Web] --> api[API]', '  api --> db[(DB)]', '  api --> queue[Queue]', '  queue --> worker[Worker]');
  // Opens a folder as the picker would hand it over, and the history with the files of the folder on offer.
  async function historyOfFolder(top) {
    window.showDirectoryPicker = async () => top;
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    $('fold-history').click();
    await until(() => isOpen('modal-history') && !isOpen('modal-folder'), 'the history in place of the list');
  }
  const gitOffered = () => [...document.querySelectorAll('#hist-pick-list button')].map((button) => button.textContent);
  test('History: the versions of a file from git, where the folder is a repository', {}, async (check) => {
    await ready();
    await check('a folder that is no repository says so', async () => {
      await historyOfFolder(engagementFolder());
      equal([$('hist-git').hidden, $('hist-git').getAttribute('aria-expanded')], [false, 'false'], 'the way to git, before it is taken');
      clearToasts();
      $('hist-git').click();
      await said(/^No versions from git for engagement\. It has no \.git folder at its top: it is no git repository, or not the top of one\.$/);
      equal([$('hist-git').getAttribute('aria-expanded'), $('hist-pick-said').hidden], ['false', true], 'the files of the folder are on offer as they are, not their versions');
      await closeHistory();
      await command('Close the folder');
    });
    const work = { 'docs/overview.mmd': `${SHOP_COMMITTED}  api --> mail[Mailer]\n`, 'docs/new.mmd': 'flowchart LR\n  a --> b\n', 'notes.txt': 'notes\n' };
    const files = repoFiles(GIT_SHOP, work);
    await check('the files of a repository are on offer for their versions in git', async () => {
      await historyOfFolder(pathFolder('shop', files));
      $('hist-git').click();
      await until(() => !$('hist-pick-said').hidden, 'the repository to be opened');
      equal([$('hist-pick-said').textContent, gitOffered(), $('hist-pick-all').hidden, $('hist-git').getAttribute('aria-expanded'), $('hist-folder').getAttribute('aria-expanded')],
        ['A click on a file takes its versions from git: what it held at each commit of main that changed it. The whole folder is all that its files held, at up to 12 points in time.', ['docs/new.mmd', 'docs/overview.mmd'], true, 'true', 'false'], 'what the panel says and offers');
    });
    await check('the commits of the branch that changed a file are its versions, oldest first, and the file as it is now is the last', async () => {
      clearToasts();
      document.querySelector('#hist-pick-list [data-path="docs/overview.mmd"]').click();
      await histWorked(5);
      equal(histList().slice(0, 4), [
        ['1', 'docs/overview.mmd @ d452df2', 'Mermaid \u00b7 2021-01-02', '3 components, 2 dependencies'],
        ['2', 'docs/overview.mmd @ 04d80e9', 'Mermaid \u00b7 2021-01-04', 'Components: 2 came in \u00b7 Dependencies: 2 came in'],
        ['3', 'docs/overview.mmd @ b1cdcaa', 'Mermaid \u00b7 2021-01-07', 'Components: 1 came in \u00b7 Dependencies: 1 came in'],
        ['4', 'docs/overview.mmd @ c96ddd6', 'Mermaid \u00b7 2021-01-09', 'Components: 1 went \u00b7 Dependencies: 1 went']
      ], 'the four commits that changed what it holds: not the two that changed another file, not the one that changed only how it may be used, and the merge for what the side branch did');
      equal([histList()[4][1], histList()[4][3], [...document.querySelectorAll('#hist-versions .hist-name')].map((one) => one.dataset.tip), document.querySelector('#hist-order button[aria-checked="true"]').textContent],
        ['docs/overview.mmd, as it is now', 'Components: 1 came in \u00b7 Dependencies: 1 came in', ['First drawing', 'A queue and a worker for what takes long', 'Merge the cache', 'The database goes', 'Not committed'], 'As set'], 'the file as it is now, what each version says of itself, which is its first paragraph as one line, and the order');
      equal(toasts(), ['5 versions of docs/overview.mmd from git, on main: 7 commits were looked at.'], 'what is said of it');
      equal(histRows(), [
        ['API', 'square', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '5'], ['Cache', 'cylinder', '', '', '+', '\u25cf', '\u25cf', '3', '5'], ['DB', 'cylinder', '\u25cf', '\u25cf', '\u25cf', '\u2212', '', '1', '3'],
        ['Mailer', 'square', '', '', '', '', '+', '5', '5'], ['Queue', 'square', '', '+', '\u25cf', '\u25cf', '\u25cf', '2', '5'], ['Web', 'square', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '5'], ['Worker', 'square', '', '+', '\u25cf', '\u25cf', '\u25cf', '2', '5']
      ], 'the components over the five');
    });
    await check('a file that is what is committed has no version of now, whatever its line ends, and one that was never committed says so', async () => {
      $('hist-clear').click();
      files.set('docs/overview.mmd', SHOP_COMMITTED.replace(/\n/g, '\r\n'));
      document.querySelector('#hist-pick-list [data-path="docs/overview.mmd"]').click();
      await histWorked(4);
      equal(histList().map((row) => row[1]), ['docs/overview.mmd @ d452df2', 'docs/overview.mmd @ 04d80e9', 'docs/overview.mmd @ b1cdcaa', 'docs/overview.mmd @ c96ddd6'], 'the versions, with none of now');
      clearToasts();
      document.querySelector('#hist-pick-list [data-path="docs/new.mmd"]').click();
      await said(/^docs\/new\.mmd has no version in git on main: it is not committed$/);
      equal(histList().length, 4, 'the versions after a file with none in git was asked for');
      $('hist-clear').click();
      await closeHistory();
      await command('Close the folder');
    });
    await check('a repository that names its objects by SHA-256 is read the same', async () => {
      await historyOfFolder(pathFolder('wide', repoFiles(GIT_WIDE, { 'docs/overview.mmd': WIDE_COMMITTED, 'notes.txt': 'notes\n' })));
      $('hist-git').click();
      await until(() => !$('hist-pick-said').hidden, 'the repository to be opened');
      clearToasts();
      document.querySelector('#hist-pick-list [data-path="docs/overview.mmd"]').click();
      await histWorked(2);
      equal([histList(), toasts()], [[
        ['1', 'docs/overview.mmd @ 2ee9969', 'Mermaid \u00b7 2021-01-02', '3 components, 2 dependencies'],
        ['2', 'docs/overview.mmd @ 689ece2', 'Mermaid \u00b7 2021-01-04', 'Components: 2 came in \u00b7 Dependencies: 2 came in']
      ], ['2 versions of docs/overview.mmd from git, on main: 3 commits were looked at.']], 'its two versions, and what is said of them');
      $('hist-clear').click();
      await closeHistory();
    });
  });

  /* A third small repository that real git made, by a survey script: a folder that tells one
     shop in a drawing, a Compose file, an API description and a diagram in its README. It has
     seven commits and six tags: two are objects of their own, one is of a release candidate,
     and one marks a commit of a branch that was never merged. Three tags are in the list of
     packed names, and the last is a file by itself, as are its last two commits. */
  const GIT_FOLDER = {
    'HEAD': 'cmVmOiByZWZzL2hlYWRzL21haW4K',
    'config': 'W2NvcmVdCglyZXBvc2l0b3J5Zm9ybWF0dmVyc2lvbiA9IDAKCWZpbGVtb2RlID0gZmFsc2UKCWJhcmUgPSBmYWxzZQoJbG9nYWxscmVmdXBkYXRlcyA9IHRydWUKCXN5bWxpbmtzID0gZmFsc2UKCWlnbm9yZWNhc2UgPSB0cnVlCg==',
    'packed-refs': 'IyBwYWNrLXJlZnMgd2l0aDogcGVlbGVkIGZ1bGx5LXBlZWxlZCBzb3J0ZWQgCjgzNGE1M2IxZGNhYTc0ZTgwMmIwMTZkNDUxMjVlZTg0MjdmYmJjZDMgcmVmcy9oZWFkcy9tYWluCjdmOGZmY2JjNjU0ZmQ4ZDA2OTA5NzU4Y2Q0MTJjMDU5OWZlNGVjMmMgcmVmcy9oZWFkcy9yZWxlYXNlLzEueAowNjU0MDk3Yzk5NWRhYzgxY2M0ZjY5NzE0YWFkMWU1MDU1ZDhjMDM3IHJlZnMvdGFncy92MS4wLjAKNjFkMjg4ZmYyMWVkMjE4MmFhN2U3M2I0ZGJhNzQ4OGU4ODRiN2Q2MiByZWZzL3RhZ3MvdjEuMS4wCl45YzYyZTFlYThiM2UxODAzMTU5NWRkOTM2MjNjYjc2MDVjYWY2OWRmCjg1NTlhMzg1YjcyZmFmMWJlMzk0MTZjYWViZDA5ODMwNjIwZDQ4ZTUgcmVmcy90YWdzL3YxLjEuMC1yYzEKODM0YTUzYjFkY2FhNzRlODAyYjAxNmQ0NTEyNWVlODQyN2ZiYmNkMyByZWZzL3RhZ3MvdjEuMS4xCjdmOGZmY2JjNjU0ZmQ4ZDA2OTA5NzU4Y2Q0MTJjMDU5OWZlNGVjMmMgcmVmcy90YWdzL3YxLjEuMgo=',
    'objects/05/65ca9e8538ab8ae990bb424914a58961a95487': 'eAErKUpNVTAxYDA0MDAzMVHIL0stKstMLdfLzU1hOJU7SXz6lpdtbr2BNWu7ZuoyaTBeBgCH4RGc',
    'objects/08/abe19d14db6aba5e7d9cb37e7851df0cc07827': 'eAErKUpNVTA2ZzA0MDAzMVEozsgv0KtMzM1hEDi28rLTfYMM5oLSXz86NOttLHlqAVAWEDg=',
    'objects/10/c6a9d342df3068037075faf888297f3c390c7d': 'eAF9jTESAiEMRa05RYYDrCs7WnADKwtPwC7RZUSSIYznF1A7tftJ/subI81gDvsNMSbHwcI0jMOkQrqQVQAllIgWzitxnR6YJVCyoI1W7MoqrbOl7OuhRYArllcAqC+zK7V/9BZikHLqvV4DyChMSfDNNVabcdQfui08ypIDtx8W6NZJJvlu4OgW7Iq/ht1vw915VE98Cku1',
    'objects/37/7d37d25a7322c0e07ba31452230ec0f4273470': 'eAErKUpNVTAyN2cwMQACBb30zJKM0iSG5w94eUxjbi6YXfHAl2uFjl7ugvd3DA0MzExMFIJcHV18XfVyUxja5fL/bvDdx3+DZc/uv3VpDwuDbfkhxiQWZBYzcKx+OFfkdtauuNo5m+sqAu/zHKhQh0oXJWdklqUyRO7fVpAwUXvGB9Y7Wm+/3otPP8M5HaIiJbUgJ7+SweVL56O7Rw/cilwdGfLs47+7ejkvX0IV5CcXM7CmnprXarG66+WE3U6eIks7E1eGtENdmZdfklqsV1JRwsByMbiwyaLmQzPHz8n7L6duXL7tsRBUUUFicnZieqpeVnF+HkPiA8OalXF/lrmLqqcvEvvMuGy5TikAWAx2fw==',
    'objects/44/f489e2ddc5c0da59ab5954e6f1fedd2e6ce9e9': 'eAErKUpNVTAxYDA0MDAzMVFIzs8tyC9O1atMzM1hOH+IocXqiZnVrqStMUrfPrw6L9R2EQCHrRNV',
    'objects/5a/6faad31c092a7ac641202b2f01b1b127bb12a2': 'eAGVjk0KwjAQRl3nFLMXJGkmbQIiegcvMDOZ0EL/qFE8vtob+G0eb/Hgk2WahgoN+kPdVCF5kSIp2oCFuHgbmRI77EIuiQu61rZdlGxW2nSuED1S8OyyEHWo0TZsXZsxuCaoRmy6wizZG3rWftngro+qG5zrzqu+aVpHPQ3zi8YhX8C1wacU0Vo42u+M7Ad/zd+puYGQ9ArDDOtIorAUqF/PVInpoeYDpGtObQ==',
    'objects/67/e3a70ae8060d26337ad0cd29378a3f1045a8c0': 'eAGVjk0KwjAQhV3nFLMXZDL5GQoi3sCNF5gkUyy0taRRPL61N/A9eN/qg5ef0zQ0IGcPraqCYy6OCwVhR5RRkZM46wORQ83Ye2LnGc0iVecGQWIvUpzN2JGw5OgtISXq0aatxGkbISOv9nhWuOvatMK57bzqR6Zl1NMwv2UcygVsDDF06BHhiFtM3g/+nL9Vc6tF6wpZZkgKyyhZi/kC0flIzw==',
    'objects/87/1e6ffdb04dbe0fd804bcbbfd7e66e171533d0f': 'eAFLyslPUjA0sGRQVgjOyC/g4grPyFcoLU4tVsgsseLiSkhIyE0tyk3MTOFKy8kvT85ILCpR8AniUlBILi0uyQfKaWg4Q1mamgq6unYK5alJ0eGpSbFANUAmWCg3I9o3MTNHwSM/PRZkJBcAjoMksw==',
    'objects/93/ccfc98054fabf308ba9b1475df9bf4160678cd': 'eAErKUpNVTAyN2cwMQACBb30zJKM0iSG5w94eUxjbi6YXfHAl2uFjl7ugvd3DA0MzExMFIJcHV18XfVyUximzuawT7xhlMhRPTPklsmSwAcc8i8hxiQWZBYzzDSI/jid98zGb0c45j23Yv73uOHdP6h0UXJGZlkqQ+T+bQUJE7VnfGC9o/X267349DOc0yEqUlILcvIrGVy+dD66e/TArcjVkSHPPv67q5fzEmpDSn5yMQNr6ql5rRaru15O2O3kKbK0M3FlSDvUlXn5JanFeiUVJQwsF4MLmyxqPjRz/Jy8/3LqxuXbHgtBFRUkJmcnpqfqZRXn5zEkPjCsWRn3Z5m7qHr6IrHPjMuW65QCAJZ1dy0=',
    'objects/ca/6d921797b4e986468d517cad8a992d022801d3': 'eAFLyslPUjA0NGJIy8kvT85ILCpR8AniUlAoT02KDk9NilXQ1bVTSCzIjHYM8IwFigOZYKHkxOSM1GgNZxCliSxRWJpamhodCCJBwmAuWEd5flF2alF0OJiK5QIAseslZg==',
    'objects/cf/c200843ae4363aba62b55c22f6f0eacf1286d1': 'eAFtjVsKwjAQRf12FbOAUm0qCLMVEcljaAdtkibWuvwmoT9Bvy5z7xyOejkF4tIfIoUPa4p4BFhJ5QDgSQ6EYAe2X+xacS2tIU/WxIezCDfp+Z7aFBUSR+dPuRTt+RfSUo/UwLzQQpkud8UHMhwx+8pTvUml+D3N2Kd5deFJodqLe++7f/rduwHisUve',
    'objects/dd/95747d49cc63ee9b2687a0c4e460548cb080fa': 'eAEdjF0KgzAQhPucU+x7QTarxgql9BBeYBNXTfGPuEh7+6adD+abp1EewVbusvmXBIWa3cDclzZgS9xwcJUlJE8DWp+hxudiMvrZBcK2LFGN5o+TCizwN0dJ0MmhWXf9+ylvXvZZiriePMf+AdbVZdveKkS4Yo4x3SSgU0w9JJmFDzFfFJEu9w==',
    'objects/pack/pack-408e28bb61eb9a825374c3d9c86d4a7c2a4157ff.idx': '/3RPYwAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAEAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAGAAAABgAAAAgAAAAIAAAACAAAAAgAAAAIAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAoAAAAKAAAACgAAAAoAAAALAAAACwAAAAsAAAALAAAADQAAAA4AAAAOAAAADgAAAA4AAAAOAAAADgAAAA4AAAAOAAAADgAAAA4AAAAPAAAADwAAAA8AAAAPAAAADwAAAA8AAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEQAAABEAAAARAAAAEQAAABIAAAASAAAAFAAAABQAAAAUAAAAFAAAABQAAAAVAAAAFQAAABUAAAAVAAAAFQAAABUAAAAVAAAAFQAAABUAAAAVAAAAFQAAABYAAAAWAAAAFgAAABYAAAAXAAAAFwAAABcAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAGAAAABgAAAAZAAAAGQAAABkAAAAZAAAAGQAAABkAAAAZAAAAGQAAABoAAAAaAAAAGwAAABsAAAAbAAAAGwAAABsAAAAbAAAAGwAAABsAAAAbAAAAGwAAABsAAAAbAAAAHAAAABwAAAAcAAAAHAAAABwAAAAcAAAAHAAAABwAAAAcAAAAHAAAAB0AAAAdAAAAHQAAAB0AAAAeAAAAHgAAAB4AAAAeAAAAHgAAAB4AAAAeAAAAHgAAAB4AAAAeAAAAHgAAAB4AAAAfAAAAHwAAAB8AAAAfAAAAHwAAAB8AAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIQAAACEAAAAhAAAAIQAAACEAAAAhAAAAIQAAACEAAAAhBNFTcYI4fPCDCPmTv9Nlsae24xIGVAl8mV2sgcxPaXFKrR5QVdjANwaS3rSB7TGRix+feL/qMsL1QUK/GBCTYjlPvE449v5r4TLNKGLpmVxAhVz5sCuUgajpTVHHzT7DpEg7mkgVeRfJcq5vbDBcSaaZJLfbc9KASnloTIhK1lZdcysnuZmPE59dh/RKwp80GEODapvrSszyOdOcMjNW3k+kpdJYeN59zabIlYbaKlIv2ne7Wb+2cGCRK5jwBdwq7fXeX2fMCZddVYAOlA9ngAavfEGXCh2t8TBHomHSiP8h7SGCqn5ztNunSI6IS31iYeAxfKle/KZHFSdnohbzAaanLHVin+pH/uHf0q0hzCUmOAuflv3ks2wIz4SJByQ7G+/VUtGXCpi4I+nxct7u/TJtzG28ls0FLUAOW0dsPIB/j/y8ZU/Y0GkJdYzUEsBZn+TsLINKU7HcqnToArAW1FEl7oQn+7zThVmjhbcvrxvjlBbK69CYMGINSOWFbRr9L3fehkJs4EU9COhS/MUClYqKYeS/DUKx3mbmdjMXjw2fa1/rlZsIP2HYMmEIe5lU2jSkUeAIH+mZMFvxlw3MsfbECJ7nOgP+44Du/pxi4eqLPhgDFZXdk2I8t2Bcr2nft5LSZ0hN3V69D9r4Apu3reuzauO/plUREpMDelVkCI0am7yky89Ea8G8XpHxPCj/5KgLKEiN/zpMomPfzR0gefzNuaAaCZYjLfYUzIvaN+DXjqpZyC4vPdd0J1p7ZUBw4bYajdvce7KlLIdPJiRgG/RfLGqCvvEB5+ANDDVc2aCbeOBNCqgsLm2g79ztdb2+wgVGRqU5pFo3gon+Tm08evcKfSyeWrFlV/OU12QVEpaIcApRBQUMB2XO9kvK20SO5TRmdWUOmOATcjC6SlIwweHsjEqbM0WqAQZKbm/nwfkEMkwBPVIPwSEV0STz/wqtJcbaHeNM5O4cvDtW5wZnrTahpO+gGJqYKaqBTk7/2VKR59Ha/ik7AFocdh+6pZpXdn0cULFq0h7ZVFxnwcRGA0cAqvKhLPxwAAAJXgAAAoMAAAa/AAAIRAAABR8AAAXiAAAHHQAABg8AAAbyAAAE8QAABVIAAAMEAAAJcgAABYQAAAeQAAAGjAAAAAwAAACtAAAB6gAABkIAAAjLAAAHOQAABMEAAAFJAAAI3wAACgUAAAgNAAAJoQAACPoAAAOJAAAElQAACVAAAAWvQI4ou2HrmoJTdMPZyG1KfCpBV/+MxYTyf3O3uBI41nHZ/JKRDsGZpQ==',
    'objects/pack/pack-408e28bb61eb9a825374c3d9c86d4a7c2a4157ff.pack': 'UEFDSwAAAAIAAAAhnA54nJXLSQoCMRBA0X1OUXtBksrUDSJ6By9QSSp0oCdiKR7f4Qb+zV896cwQcKxMLlZmU2pBKmhyRo/BDjqNdQy1sEtW7dR5FRisI2+TKZkoOh40Jm1Ccd6gZx4cxppSLlbRQ6atw43vwh1O8vuFX7TsMx/b+qS5lTOY4DFqdFrDQX9SeVuWJl/zN1VX2EnyBFsFmRhq63eBua2s3q+4SRufDXiclctNDsIgEEDhPadgb2JggCkkxngCV15ggEFJWttQ/Dm+1Rv4Nm/19cYsc8xpiBHIQfKDLYBgUelYrCuQkDxELlppsVDje5chIbBm8tGw9spoF1zOwSCYFAdULlHBkIugR7/NTV547dzkof9+4jdNy8j7en/SWPNRanTaKrRKyZ3aEmmeptq/5m8qzvzaQJ3oyqv4ALL2RE2XDniclctJjgIxDEDRfU7hPRLKHFtCiL5DX8BJXKIENZBONRyf4Qb8zV+93kTAowmJTCqULEscYnE6FE8ciazPqebkqkWtVm4yd8AQiB2GnOzAg8niyJtYWHLVhE5Hq6tHCYq3fl4a/MpflwaH/vlJHjytV9mP8z9fx3oEEz2i8V5r2OlXqizTNPa3+ZqqH7htsgnwXIHhvrSLNPUE8wBFsp0NeJyVi0kKAjEQAO95Re6CdDLpLCDiCzz5gaa7gwOzSIyiv3f0B9alLlW9qdqMURxV8TUl0RyDj6wQcBDImtFXZgRf0Nyo6dItRAxQEpeCQpwdc6ixJBeIxCkComSGIRl69Ova7EXvXZs99J9P+qL5Nul+XJ40jXK0LobovQ8Adgcbhtd5Hvv3+Xs153Vr7bpMb/MBnClC0ZgLeJyVy0sKwjAQgOF9TjF7QWKalyDiIXqBaWZKAo0pySge38cN/Df/6pPODHZFi46MiyESB0qEPsWzi57QoDNmJQxhWRQ+JLcOMw/hDhf5/cYvrPvGx3J/4lboCidvJz9pqzUc9CeVWq1FvuZvqubMMHLbAQcUgSHYZag3Na06M8MJeJwdxkEOgyAURdE5q/jzJoYvSiFpmi7CDSA8LQ2KEWLa3df2Ts7N4wu+kvW6BcOZUYGNVNzbPgSrdKv8eNWy927SNkyifjaQz8sSq6hupoMbbuRvZ+w0oNSTW/37wNstW0IT18OlGO7EujOGu05KusgzIYYnqMDnNdCOBFcgvhVBLWqlEXicMzEAAgW99MySjNIkhucPeHlMY24umF3xwJdrhY5e7oL3dwwNDMxMTBSCXB1dfF31clMYps7msE+8YZTIUT0z5JbJksAHHPIvTcDGJBZkFjPMNIj+OJ33zMZvRzjmPbdi/ve44d0/qHRRckZmWSpD5P5tBQkTtWd8YL2j9fbrvfj0M5zTISpSUgty8isZHFpjfm7QntK44qVv4PGzdoeXeFjPgirITy5miA1t4JvCn97Atr7GcTqX7NqPBu6LoK7Myy9JLdYrqShhYLkYXNhkUfOhmePn5P2XUzcu3/ZYCKqoIDE5OzE9VS+rOD+PIfGBYc3KuD/L3EXV0xeJfWZctlynFADCTG+logJ4nDM0MDAzMVFIztSrzM1h8KrM8OnwuhYWW6ytvnNmv/D82PYvALiEDJ6lAnicMzQwMDMxUSjOyC/Qq0zMzWHI4Tjf0smuYi39/mrQxelcM3Yov/wIAOOYDpGjAnicMzQwMDMxUcjPSdHLzU1hOLgnbuJHG43/T1Zwa3j0/rfyWZR8HwDhnw64qAJ4nDM0MDAzMVFIzs8tyC9O1atMzM1h6OpKfLKf12njvbRnZcbi/bzzs+NfAwAhoxAZqAJ4nDM0MDAzMVHIL0stKstMLdfLzU1huN63KvKEnr7t9RL1qOpUh4KH26R6AR6hD5fuAYJ7eJybyjSVacJUke9ctTrzojamhn+ecj1FVGhaRwFX4MSVOQDD5AzvqAJ4nDM0MDAzMVFIzs8tyC9O1atMzM1hkBCYnGTpv8fP4tu/7IdGZzWSXs6MAQAPOg+17gGDWXicAR4A4f+VApUCkJUUSsKfNBhDg2qb60rM8jnTnDIzVt6RqWzG7g4EqAJ4nDM0MDAzMVFIzs8tyC9O1atMzM1h2D7pUrqH7924vfy3fjDN3r729easxwAtAhID7QOEOXicm8o0lWnCVOOie+/+GuWeyd0z7SyrrgNftHuOTYOJARAopOQnFzOwTbq3pfGt4cRu+fkV+18ZHfrq6LR/4glfAC0yG1WoAnicMzQwMDMxUUjOzy3IL07Vq0zMzWE4K6tQ+efszgVSnNOUdb+JnOm+Zf4AABv6ECeoAnicMzQwMDMxUcgvSy0qy0wt18vNTWF4W7p33yFWN7ellkuizJs6//nl2lQBACWrD/DuAYAweJybyjSVacJNkf3LQgWFJjNXhaZw9ErN3rPk9HmX7IlvNQC4tQzrsgF4nMtLzE21UkjO5MrPs1IoKC3O4AIAOTUF07YFeJxTVgjOyC/g4grPyFcoLU4tVsgsseLiSkhIyE0tyk3MTOFKy8kvT85ILCpR8AniUlBILi0uyQfKaWg4Q1mamgq6unYK5alJ0eGpSbEgvVwAtpQbrLUKeJxFjUEOwjAMBO95xSoPKIHe8gNOHHhBRAy1qGIrtng/aQFxm9WMtKLUinLGPKVpDtzukgPg7CtlXBfRsV7UjaVlxGMMWnyxrTlIr0NsCDzIPwCIUi8++nPNWNn8sndf28lUmpH9ciCeUor/CVSyW2f1/VOe4Q2CQS5LtwN4nEvLyS9PzkgsKlHwCeJSUMhJTU9Mroz2AVOxCrq6dgq5iZl5aUWJuanRvjBWLBcAF8ETL7MPeJxljtEKAiEQRd/7ivmAsKagwF+JCM3Bhlh1x93q81PZF/HpwuEe7s0kH35S1juAL9kaADwZTxqC5/DTqE7XRh0lCi4/YtBwM4nvhZbolPyK6VAhKhwlZ/cwr7RSVV0/lmJevJQjeGlq63UNMdbyMs36XL9GeZOM2xtHdRznt+k/Y3pJGWmAB3ic+8z4kXHClInTYgEXlQSP4AGAG3ic+8z4kXGCKqPpRLVcIDEtFgAy/QWwugZ4nEvLyS9PzkgsKlHwCeJSUChPTYoOT02KVdDVtVNILMiMdgzwjAWKA5lgoZSkaA0XJ01kocLS1NLU6EAQCRIGc8ES5flF2alF0eFgKpYLALKxIJdkVnicy7KYYAEAA6wBazt4nMvLL0kt5srNL0rlAgAZvwPxtwJ4nKtWUMpLzE1VslJQKs7IL1DSUVAqSy0qzszPAwkZ6hnoGSgp1HIBAOUaCqG+CHicK04tKstMTi224lJQKE9NAlEKCpm5iempVgp56Zl5FVaGekamYNGU1ILUvJTi+Pw8K4XoxILMWKAokELRUpyRX6APEjTUM8DUlJIE0pOCaktBfnFJehHQBYamXAC5FSnFNnicy8svSS3mAgAItAI0QI4ou2HrmoJTdMPZyG1KfCpBV/8=',
    'refs/heads/main': 'NjdlM2E3MGFlODA2MGQyNjMzN2FkMGNkMjkzNzhhM2YxMDQ1YThjMAo=',
    'refs/tags/v2.0.0': 'ZGQ5NTc0N2Q0OWNjNjNlZTliMjY4N2EwYzRlNDYwNTQ4Y2IwODBmYQo='
  };
  // The files of that folder as its last commit has them, with a service that is not committed yet.
  const SHOP_FOLDER_NOW = {
    'docs/overview.mmd': 'flowchart LR\n  web[Web] --> api[API]\n  api --> cache[(Cache)]\n  api --> queue[Queue]\n  queue --> worker[Worker]\n',
    'deploy/compose.yaml': 'services:\n  web:\n    image: nginx:1.27\n    depends_on: [api]\n  api:\n    image: shop/api:2.0\n    depends_on: [cache, queue]\n  cache:\n    image: redis:7\n  queue:\n    image: rabbitmq:3\n  worker:\n    image: shop/worker:1.0\n    depends_on: [queue]\n  mailhog:\n    image: mailhog:1\n    depends_on: [api]\n',
    'apis/shop.yaml': 'openapi: 3.0.3\ninfo:\n  title: Shop\n  version: "2"\npaths:\n  /orders:\n    get:\n      operationId: listOrders\n      responses:\n        "200":\n          description: ok\n    post:\n      operationId: placeOrder\n      responses:\n        "201":\n          description: made\n',
    'README.md': '# Shop\n\nWho uses it:\n\n```mermaid\nflowchart LR\n  customer((Customer)) --> web[Web]\n  web --> mh[Mail Hog]\n```\n',
    'archive/old.mmd': 'flowchart LR\n  legacy[Legacy] --> mainframe[Mainframe]\n',
    'package.json': '{ "name": "shop", "version": "1.0.0" }\n',
    'notes.txt': 'notes\nmore\n'
  };
  test('History: a whole folder from git, as it stood at its releases and as it is now', {}, async (check) => {
    await ready();
    await historyOfFolder(pathFolder('shop', repoFiles(GIT_FOLDER, SHOP_FOLDER_NOW)));
    $('hist-git').click();
    await until(() => !$('hist-pick-said').hidden, 'the repository to be opened');
    await check('the folder is taken at the commits that the tags of its releases mark, on whatever branch, at its newest commit, and as it is now', async () => {
      equal([$('hist-git-folder').hidden, $('hist-pick-said').textContent.includes('The whole folder is all that its files held, at up to 12 points in time.')], [false, true], 'the way to the whole folder');
      clearToasts();
      $('hist-git-folder').click();
      await histWorked(7);
      equal(histList().slice(0, 6), [
        ['1', 'shop @ v1.0.0', 'Folder \u00b7 5 files \u00b7 2022-01-31', '7 components, 4 dependencies'],
        ['2', 'shop @ v1.1.0', 'Folder \u00b7 5 files \u00b7 2022-04-01', 'Components: 2 came in, 1 on a new version of its image \u00b7 Dependencies: 2 came in'],
        ['3', 'shop @ v1.1.1', 'Folder \u00b7 5 files \u00b7 2022-05-01', 'Components: 2 on a new version of their image'],
        ['4', 'shop @ v1.1.2', 'Folder \u00b7 5 files \u00b7 2022-05-16', 'Components: 1 on a new version of its image'],
        ['5', 'shop @ v2.0.0', 'Folder \u00b7 5 files \u00b7 2022-05-31', 'Components: 1 came in, 1 went, 1 on a new version of its image \u00b7 Dependencies: 1 came in, 1 went'],
        ['6', 'shop @ 67e3a70', 'Folder \u00b7 5 files \u00b7 2022-06-30', 'Components: 2 came in \u00b7 Dependencies: 1 came in']
      ], 'the six points: five tags of releases, of which two are objects of their own and one marks a commit of a branch that was not merged, and the newest commit, which no tag marks. The tag of the release candidate is none');
      equal([histList()[6][1], histList()[6][3], [...document.querySelectorAll('#hist-versions .hist-name')].map((one) => one.dataset.tip), toasts(), document.querySelectorAll('#hist-versions [data-compare]').length, $('hist-pick').hidden],
        ['shop, as it is now', 'Components: 1 changed \u00b7 Dependencies: 1 came in',
          ['The shop as it starts', 'A queue and a worker', 'Newer images', 'A patch of the first line', 'A cache in place of the database', 'Orders can be placed', 'What the folder holds now, committed or not'],
          ['shop at 6 points in time from git, and as it is now: at its tags of releases and at the newest commit of main. 1 tag of versions before a release, as a release candidate is, was left aside.'], 0, true],
        'the folder as it is now, what each point says of itself, what is said of all, that two folders are not compared as two files, and that the panel has made room for the table');
    });
    await check('a component is one over all the files of the folder, and over its points under names that differ only by where their words part', async () => {
      equal([histSaid(), histRows()], ['12 components over 7 versions: 6 in every one, 5 that came in after the first, and 1 that the last no longer has.', [
        ['api', 'service, square', '\u25cf', '\u25c7', '\u25cf', '\u25cf', '\u25c7', '\u25cf', '\u25cf', '1', '7'], ['cache', 'service, cylinder', '', '', '', '', '+', '\u25cf', '\u25cf', '5', '7'],
        ['Customer', 'circle', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '7'], ['db', 'service, cylinder', '\u25cf', '\u25cf', '\u25c7', '\u25c7', '\u2212', '', '', '1', '4'],
        ['GET /orders', 'operation', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '7'], ['Legacy', 'square', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '7'],
        ['mailhogalso Mail Hog', 'square, service', '', '', '', '', '', '+', '\u25c6', '6', '7'], ['Mainframe', 'square', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '7'],
        ['POST /orders', 'operation', '', '', '', '', '', '+', '\u25cf', '6', '7'], ['queue', 'service, square', '', '+', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '2', '7'],
        ['web', 'service, square', '\u25cf', '\u25cf', '\u25c7', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '1', '7'], ['worker', 'service, square', '', '+', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '2', '7']
      ]], 'the components: of a drawing, a Compose file, an API description and the diagram of a README. Mail Hog of the README and mailhog of the Compose file are one');
      ok([...document.querySelectorAll('#hist-result .cmp-note')].some((note) => note.textContent.includes('A folder is one component to a name, whatever is chosen under Components')), 'it is not said what a folder is told by');
      await histSeg('hist-table', 'Dependencies');
      equal(histRows().map((row) => row.slice(0, 8)), [
        ['api \u2192 cache', '', '', '', '', '+', '\u25cf', '\u25cf'], ['api \u2192 db', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u2212', '', ''], ['api \u2192 queue', '', '+', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf'],
        ['Customer \u2192 web', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf'], ['Legacy \u2192 Mainframe', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf'], ['mailhog \u2192 api', '', '', '', '', '', '', '+'],
        ['queue \u2194 worker', '', '+', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf'], ['web \u2192 api', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf', '\u25cf'], ['web \u2192 mailhog', '', '', '', '', '', '+', '\u25cf']
      ], 'the dependencies: where the drawing and the Compose file draw an arrow the two ways, it leads both');
    });
    await check('the rules are held against the folder at each point, with all that its files draw together', async () => {
      await histSeg('hist-table', 'Rules');
      equal(histRows(), [['no cycles', '\u2713', '\u2717 1', '\u2717 1', '\u2717 1', '\u2717 1', '\u2717 1', '\u2717 1']], 'the one rule: a way round from the second point on, as two files draw one arrow the two ways');
      await histSeg('hist-table', 'Components');
      $('hist-clear').click();
      await closeHistory();
    });
    await check('what the folder\u2019s own list leaves out is left out at every point', async () => {
      key('l', { altKey: true, code: 'KeyL' });
      await until(() => isOpen('modal-folder'), 'the list');
      await leaveOut('/archive/');
      await leadOf('6 files: 4 that allograph opens, 0 more that it knows. 1 folder is left out');
      $('fold-history').click();
      await until(() => isOpen('modal-history') && !isOpen('modal-folder'), 'the history in place of the list');
      $('hist-git').click();
      await until(() => !$('hist-pick-said').hidden, 'the repository to be opened');
      $('hist-git-folder').click();
      await histWorked(7);
      equal([histList().map((row) => row[2].split(' \u00b7 ').slice(0, 2).join(' \u00b7 ')), histRows().map((row) => row[0])], [Array.from({ length: 7 }, () => 'Folder \u00b7 4 files'),
        ['api', 'cache', 'Customer', 'db', 'GET /orders', 'mailhogalso Mail Hog', 'POST /orders', 'queue', 'web', 'worker']], 'the files that are read at each point, and the components: none of the archive');
      $('hist-clear').click();
      await closeHistory();
    });
  });

  /* A fourth, of a folder that has no file of an architecture in its first eight releases, and
     one drawing that grows by a service in each of the eight after: sixteen tags, all in one
     pack, the last on the newest commit. */
  const GIT_LATE = {
    'HEAD': 'cmVmOiByZWZzL2hlYWRzL21haW4K',
    'config': 'W2NvcmVdCglyZXBvc2l0b3J5Zm9ybWF0dmVyc2lvbiA9IDAKCWZpbGVtb2RlID0gZmFsc2UKCWJhcmUgPSBmYWxzZQoJbG9nYWxscmVmdXBkYXRlcyA9IHRydWUKCXN5bWxpbmtzID0gZmFsc2UKCWlnbm9yZWNhc2UgPSB0cnVlCg==',
    'packed-refs': 'IyBwYWNrLXJlZnMgd2l0aDogcGVlbGVkIGZ1bGx5LXBlZWxlZCBzb3J0ZWQgCjQ5NGNjZjM4ZjYzYWM0NTM3YzljYWU0YmMwYWIzYTdhZjY4MzY4ZTkgcmVmcy9oZWFkcy9tYWluCjZmNTJmZjEzMGJhYjU4ZDNjZWZiMWFkY2U5NjNiMmJhYjI1MmFiYTAgcmVmcy90YWdzL3YwLjEKZmRmNGFmNTE2YjBhMmNhODYyN2I0YmI4ZDY3ZmVkMWFjODRjOWRjMyByZWZzL3RhZ3MvdjAuMgplOWEwMjU3MzJiMTM3ZWQyZTYxOThlNDAzMmMyMjVlM2YwYmIwMWFjIHJlZnMvdGFncy92MC4zCjdiNzA5M2Y3NDBjYTc4NjgyMmYyODU0NDQxN2Q1ODNiNDdiMjUzYmQgcmVmcy90YWdzL3YwLjQKODQwZWQwYzZjNTI3OWU2ZGQyOWY1YWRhYjBhMzhkNjcxYmMyMjVmNiByZWZzL3RhZ3MvdjAuNQo4ODYzZTU1Y2Y5NTRlMDFjYzQ1ZWQ4NDBmN2IwMGFjMjU1NTJlOGNjIHJlZnMvdGFncy92MC42CmE3NjM5ZDg4ZjNjZGQ4ZjQ3ZTkwZWIyMWRmYmY4MjNmY2M4ZjAzYjAgcmVmcy90YWdzL3YwLjcKNmYzOThlYzBhNGE5MjhmMWU5MGU3OGUxYmM3YzNjYTI5YmM4M2E1OCByZWZzL3RhZ3MvdjAuOAplOGJiZjYyZTRiMWM4NTAwZmZlYzZjMGJkOGNiZmI0MTBlZjMxY2UzIHJlZnMvdGFncy92MS4wCjZmMDIyNjAzMmE5NTRmNDk4NmQ0NGU1Y2NiOWVhMTE4NDQ3Njg4YmMgcmVmcy90YWdzL3YxLjEKNzllYjJjYzc2YzQyZjMwZTZlNmMyMTNhYWFkNjg5Y2RiZWY3M2I1MCByZWZzL3RhZ3MvdjEuMgo5OGVkNGMzNGEwY2RmM2NjNzAwNGI4YjYyMDljZmY0OWJjYWE1MjdlIHJlZnMvdGFncy92MS4zCmI0ZTM2YjgxMDExMmE0YjA3NWIzOTM2NGZjYjE4OGQ1YzM2MDQ4MDYgcmVmcy90YWdzL3YxLjQKYjQ5OTg4YjljNWE5MGJlODRiMjg5MzMyOTFkZDQ2ZmJlYzYxYTU4OCByZWZzL3RhZ3MvdjEuNQoyMGVjYmU1NDkwODM0OTkwNTIxODYyNWRmODhhNmRlZjQzMDI2M2IzIHJlZnMvdGFncy92MS42CjQ5NGNjZjM4ZjYzYWM0NTM3YzljYWU0YmMwYWIzYTdhZjY4MzY4ZTkgcmVmcy90YWdzL3YxLjcK',
    'objects/pack/pack-f20e890f43250d6bdbad30f9cf116ff40d409a08.idx': '/3RPYwAAAAIAAAAAAAAAAAAAAAEAAAABAAAAAQAAAAEAAAABAAAAAwAAAAMAAAADAAAAAwAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAYAAAAGAAAABgAAAAYAAAAHAAAABwAAAAcAAAAHAAAABwAAAAcAAAAHAAAABwAAAAcAAAAHAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACQAAAAkAAAAJAAAACgAAAAoAAAAKAAAACgAAAAsAAAALAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAANAAAADQAAAA0AAAAOAAAADgAAAA4AAAAOAAAADgAAAA4AAAAOAAAADgAAAA4AAAAOAAAADgAAAA8AAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAARAAAAEQAAABEAAAAUAAAAFAAAABQAAAAUAAAAFAAAABQAAAAVAAAAFQAAABUAAAAVAAAAFgAAABYAAAAXAAAAFwAAABcAAAAXAAAAFwAAABcAAAAXAAAAGAAAABgAAAAZAAAAGQAAABkAAAAZAAAAGgAAABoAAAAaAAAAGgAAABoAAAAaAAAAGgAAABoAAAAbAAAAGwAAABsAAAAbAAAAGwAAABsAAAAbAAAAGwAAABwAAAAcAAAAHAAAABwAAAAcAAAAHQAAAB0AAAAdAAAAHQAAAB0AAAAeAAAAHgAAAB4AAAAeAAAAHgAAAB8AAAAfAAAAHwAAAB8AAAAfAAAAHwAAACAAAAAgAAAAIAAAACAAAAAgAAAAIgAAACMAAAAlAAAAJgAAACcAAAAnAAAAJwAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACkAAAApAAAAKQAAACkAAAApAAAAKQAAACkAAAApAAAAKQAAACkAAAApAAAAKgAAACoAAAAqAAAAKwAAACsAAAArAAAALAAAACwAAAAsAAAALAAAAC0AAAAtAAAALQAAAC0AAAAtAAAALgAAAC4AAAAvAAAAMAAAADIAAAAyAAAAMwAAADMAAAAzAAAAMwAAADMAAAAzAAAAMwAAADMAAAAzAAAANAAAADQAAAA0AAAANAAAADQAAAA2AAAANgAAADYAAAA2AAAANwAAADgAAAA4Ahf6VeLqKb9e9e2mcWLNrTYeFucHXzNsNzBTSw4ooKwYps1RNcVmAQesYTnc0yUj/2l2IqlzVhVYjqBcC6dCdnkBDtP+1rAXGg/nJtReY+gTHmtNf9D6+KG8JCdsn7EyB5CohiDsvlSQg0mQUhhiXfiKbe9DAmOzJHYPHGcP+mvJPZWjwTJ+YE9lLWMuZu5rusIlnqxDZCLCgV59atoYTi7EVcgh9yx77cOoIbiLg7Qedq3BQ1aVuiEUaq0BjoviA+SPNx0CKMZHhLrHHnu2IhkxMMoAT+O61GHPBklMzzj2OsRTfJyuS8CrOnr2g2jpUYPjdNFnMuBjucgKKn8EVMzzA5ZUo0Sj26iBIKx7yTgW3bsuv/gSk1/b4GMmgQGoMHI+8tEm1U5xuSxrYANWOrp3kDdF3ydU+tZjeKB+GN5sDoQBQv0wxpcZ3FLe5M1d8VHC4W8CJgMqlU9JhtROXMueoRhEdoi8bzmOwKSpKPHpDnjhvHw8opvIOlhvUv8TC6tY0877GtzpY7K6slKroHURfayixbuoJTUGZLtKZN67DPjdeessx2xC8w5ubCE6qtaJzb73O1B7cJP3QMp4aCLyhURBfVg7R7JTvYK4b80gCtCRmWK8gDfnJvcm3pmnhA7QxsUnnm3Sn1rasKONZxvCJfaIY+Vc+VTgHMRe2ED3sArCVVLozJCf6JaTPxD0jwDua4Ak+sG9JJ1wmO1MNKDN88xwBLi2IJz/SbyqUn6dCY1/C0ms5Y/SVuKiU8RN/hRco6LRzRE74+cRaTvsHx0/rRd0Drnqp2OdiPPN2PR+kOsh37+CP8yPA7CtuqCshwqtL5suF7GxpQdDz5iZ/7KfR8cIERvBrPkXKkEyxIohdRIPssYQid41cZQeWz3WsfTYSuliZl6zhnHCmoiDeO7LBgNKz8RTe2POKrSZiLnFqQvoSyiTMpHdRvvsYaWItONrgQESpLB1s5Nk/LGI1cNgSAa1earEOp1LBmS17HWxUVgECut4r7YEX/NZcV7TdxxPAnAxoguyNEKyuSnLn72c/9876udzSgRxAO20LMDL3CRp+1gbRnZooMjm9a9hECQTvNb7fQXsdf5qQxWxfqHlYRIjE1OF2RPGOUS6pGIgOcry3xReue3tzKPc8SIfEBQfwtjDh4SgdmV+aVO3ZeCtLjOHGBf6J7hlr/mAiXAr+w+Y5b7CP7V2akov8jx/IK5QcIkB0dznmQn9DB50yrV0jvnDyzcy8sFkyOi79i5LHIUA/+xsC9jL+0EO8xzj6WnlsnfXKfkKPOkDxr15P9PhljPpoCVzKxN+0uYZjkAywiXj8LsBrOvNkzD0coafEkkBFT2dXxDbOUqm9OYfcTsNBkR/f0k1/t3SxI2cCWz5exSCk2Si/hTsIc+O2JrzQ1ueBfmNuyg440Bd4dsIgQBassmVf511/fSvUWsKLKhie0u41n/tGshMncP+A0Zg2o8iYJHTABwLehlCOvh6PBEpLlBWpy4edOSUlmcNYGQouGy1FZuwQHRHDp35POH7xq8wQhJbx/2sOh1mz6QqHeACDTDHYT+eNSHdmgo6B5gD/FbZZyIN4ymfrB7UOb+cCUMMfjqIovPJ6hcTlJZi7qOkEGOzfWEGlqCekaP9hj3qY9tuQvZodPEDm+30/eYn8V+PpdgvN0ijP6cadgFUC8dXnO0RdHrpFcXoiv9whu0pIvyjIIEhKZBtPxAfu+KRknYZugf1OpkP35kmiDbodeRZZ6Cu7Yww6vmRP9bKDEYg5fPTxeAaCjHuYZKEfKnbAAAKvAAADXMAAAm5AAAMcgAAC/EAAACjAAAQewAAD8UAAA2jAAAOYgAAC74AAAAMAAAOAwAAEF4AAAlrAAAQlgAADpIAAAOaAAAExwAACPAAAA+WAAADAgAABygAABA+AAAGjwAABfcAABDCAAACagAADdMAAA+FAAAFXwAACjsAAAs9AAAMwAAAEK4AAAE6AAAB0gAACewAAAw/AAAM8wAACm4AAA+nAAAOwgAAD2QAAA7yAAAPtwAAC3AAAAQwAAANQQAAB8AAAArvAAAQHAAADjMAAA90AAAIWAAAD+ryDokPQyUNa9utMPnPEW/0DUCaCL1BmiLcHkiQbtKGWhHeXBaJmQWk',
    'objects/pack/pack-f20e890f43250d6bdbad30f9cf116ff40d409a08.pack': 'UEFDSwAAAAIAAAA4nA14nJXLSQ4CIRBA0T2nYG9iigIKSIzxDnoBhiKS9BTEjsd3uIF/81dvdGZpa0kMpJG8AhW9BoeaKxaFVKxhp1LATElssfMyJALnxNYE8NqEABaVJ7Sleh+pcDUakHTSIj7Hfe3yxo/BXZ7G7xd+xXmb+NiWPU6tnKUiC8EZAyAP8EnkdZ7b+Jq/qbhy31tm6cUb5kNBdJwNeJyVy0kOAiEQQNE9p2BvYqApoEiM8Q56gSqojiQ9BbHj8R1u4N/81etNRLOPiSiDo1SATQjAXnL0bL31aMCQcEQa1UZNlq4ZUkLklD0lw4LAAybnhmRLgTCy5GDJIyp69vva9E0eXZo+9d8v8qJ5m+RYl52mWs7aBkCHAxijD+aTyus81/41f1N1lbbXLDqqN7igQq6cDXiclctLCgIxDIDhfU/RvSDJNM10QMQ76AWaToqFeVHr4PF93MB/86++VlVtkjF1xEMWH1CIe+YQIQXl7GNmROgInSSzxapLs0LqWAICYhdJoPfiBseUk2AIo0+OgQKwic92X6u96aNptaf2+0Vfcd4mPZZlj1MZzxaZfD8AAdgDfDJpnefSvuZvaq5a95LUsnkDN3FBx5wNeJyVy0sKAjEMgOF9T9G9IOk0M9OAiHfQC6RpioV5Uevg8X3cwH/zr75WVa1GSeQ9ZBy7MFB2HRI41/tEqc8OUvSEzIPZuOrSLAVNKB4ZJGUvMgJgDHHogCRnpCjMfTeq4We7r9Xe9NG02lP7/aIvnrdJj2XZeSrpbN2A3lFAAHuAT0bWeS7ta/6m5qp1L6K2N2/IakLznA14nJWMQQ7CIBBF95yCvYmZAoWSGOMd9ALD8IlN2togNh7f6g38i/dW77cKaIQYKZZM0iE44dQHN6BEsZJssKYY6byTQa1csTQdIpIRCV6cKZbg4cV0lpmzH6LkhBJs6knxq90fVd/wbKj61H6+4M3zOuE4LhtPYz7r/Zw87SB9oH1KHvM8tm/zd6quqNso0E59AEG7Q4OcDXiclctJCgIxEEDRfU6RvSBVSXUGEPEOeoFKUsGGnoix8fgON/Bv/ur1JqLRorhExdcClWtgTNmQ8S7HmtAa8BE4BKc2brJ07SoY48AajgNVisEVIhlyTlEYMRB5F0LKip/9vjZ9k0eXpk/994u8eN4mOY7LztNYzhqdDYBEAPoAn1Re53nsX/M3VVdp+5hFW/UGVeFB/ZwNeJyVjEkOAiEUBfecgr2J+QwNmBjjHfQCfHhEkp6C2PH4tt7A2tSqqjdAEkdvtXf+RIqQTUF2TMqrSAVeu2wHOIMg1tgwd4nAXJyGZZXCQFQKkkvEOSQubPdHMSrBiPjqj6XJO54dTZ77z1e847SOONZ5i2PNF6mcGazWlkgeaEekZZpq/zZ/p+KGttUEqcUHMIFDjpwNeJyVy0sKwjAURuF5VpG5IDcPmwRE3INu4ObmDxbaWmIsLt/HDjyTM/p6A3RONklONZcktZbqMhghOM/kgyFCyd6KkFq5Yel6qC5FCLHnZGM1SIQQYbIEccI2ZYmOD1Hxs9/uTV/x6Gj62H8/48XzOmE/LhtPYzlpMzgbHXkivaNPSu7zPPav+ZuqC9o2CrRRb8ABRAibDXiclYtLCgIxDED3PUX3iqTNtBNBxBO48gJpmuLA/KhVPL6jN/Bt3ua9VlUt9KEgRsEeIWCXQD0xsDjiKDk4DBJiBGdWrjo3y33EYyYqKDlT6Xo9gibvckmFPBYRKoAJDD/bfan2po+m1Z7azxd987SOehjmF49DPlsXETxSB2B3sGFkmaahfZ+/V3NdtnZvyXwALSNB5JsNeJyVy00KwjAQBeB9TpG9IpM0PyOIeAJXXmAymWKhbUqM4vGN3sC3eTx4X6si2go77xmtGaPlmCTzQH0lxIRDckZioMxGbVRlbRoxDNLBePROwHDXktHBGBMAsfXeW0FmRc92L1Xf5NGk6lP79UXetGyzHKb1RfOUz9oEG4MLDkDvoEdxWZapfc3fVF1L/+51VB+jDkJdmw14nJWLSQ7CMAwA73lF7iDkunGaSBXiBZz4gBs7olI3hYB4PoUfMJe5zNSiaqNADNJlGFzkpBSyIHlFRmqTc5K1cZS4NRsXXaoNDlQg+UTYRfUiGDOx8ADcBvFdMyREyt7ws97XYm/6qFpsX3++6JvnbdLTuLx4GuVsG48E5ByAPcCOSes8j/X7/L2a67q3R+vNB+GIQrCbDXiclYtJDsIwDADveUXuIOTaTpxKCPECTnwgiyMqtbQqAfF8Cj9gLnOZaauqdV0gJeHSeSFU8JT6HCBilArsOOdKQL03S1z13qwkgZ6qMOQowQfEisExcyfFBUosCR2lYuKz3ebVXvXRdLXH9vNZ33FaRj0M91cch3KynUdkjwxgd7Bh8jxNQ/s+f6/mMm/t3jrzAT+FQEKbDXiclctLDsIgFIXhOatgrjGXCxRIjHEFjtwA0ENs0lcQjcu3dQeeyT85X6uALMElZTwH3ZnIBcogs8rFo/chFm20TQFkxRor5iYRIrF1mpPSDj2jU8HDkObMbKELpUQqZhFf7bFUecezocpz+/WKT5zWEadhfsdx6C9S7d6RIZIH2ibyMk1D283fVNyW7XuURnwBOupBwJsNeJyVi0sOwiAQQPecgr3GMAOFadIYT+DKCwwwxCb9BdF4fKs38G3e5r1WRbSzne+7yAjgPHM2QEJR0FhxVGyAbBApebVxlaXpkovj0oGPhjExeQzRxUjZhyIZOJFLfU5W8bPd16pv8mhS9dB+vsib522S07i8eBrzWYOHgIGcMfpgdlRa53ls3+fvVV3XvT1qqz6Mr0J6mw14nJWLSwoCMRAF9zlF9oqkOx9nQMQTuPICne4ODsyPGMXjO3oDa/OgeNWqqk3stAsOAhbxjlN/hF44oqgGligFIjAqmJWqzs2mErEU8C5Tjp141pKBhLVPPuMmMSJlcoae7b5Ue9NH02pP7bcXfdO0jnoY5heNg5wtJAipS8E5u3MbhpdpGtq3+Ts112X77i2aDyUBQ1CbCniclYxBDgIhDEX3nKJ7jWkBSUiM8QSuvEAHOpFkEIN1MscXvYF/8zbvfe0ikCO5FFz0fmL2wVp0MfFs80z+KFOULDkldobfem8dbvJS6XDSHy+ycX0uciiPlZeSz0CBLI43RNjhmEmt1qLf5u/UXNtw90DmA0H7NPakBHicMzEAAoWU/ORiBvY1iZZ3Lqsq/88sU1pZHCYa0bcgxtDAwMzERCEvvyS1WK+kooRBL+1d9q5DqvPWOKcoHWqMq826JeEHADyBGdqoAnicMzQwMDMxUcgvSy0qy0wt18vNTWF4sFbPuF1C/Jf6jtT1Pxs6C7R/888AAB23EAOkBHicMzEAAoWU/ORihrW7Fqxp51qrP1tPfOPGpezO52fM/G9oYGBmYqKQl1+SWqxXUlHCoJf2LnvXIdV5a5xTlA41xtVm3ZLwAwCHaRt9qAJ4nDM0MDAzMVHIL0stKstMLdfLzU1huPNRSV5ARP7QjcPtLQvKUusyg7enAgAbRg+9pAR4nDMxAAKFlPzkYgYm8V+hj15p7o/7+nZZYdLZtWZyYs8NDQzMTEwU8vJLUov1SipKGPTS3mXvOqQ6b41zitKhxrjarFsSfgCYlBvNqAJ4nDM0MDAzMVHIL0stKstMLdfLzU1h+Nm7W8PisUPsw9scjQxRm05OrZ9bCgAnuxCUpAR4nDMxAAKFlPzkYoZN892PcwhKH1zzU1zL0ehIl2KpEL+hgYGZiYlCXn5JarFeSUUJg17au+xdh1TnrXFOUTrUGFebdUvCDwAXORjfqAJ4nDM0MDAzMVHIL0stKstMLdfLzU1hWHTxrKD14+eCmdZv5GXt14qX8O18BQAfjQ+OpAR4nDMxAAKFlPzkYgb3ll3H5aq3KUkaGpxi8H+860rieTZDAwMzExOFvPyS1GK9kooSBr20d9m7DqnOW+OconSoMa4265aEHwBHdBokqAJ4nDM0MDAzMVHIL0stKstMLdfLzU1hKBWsXbPo6O4VqqZsKbu9Uu7t5vlxFwAbVRBTpAR4nDMxAAKFlPzkYoZtLPGfIwvjLpfL+DMVGC7i3mTitMnQwMDMxEQhL78ktVivpKKEQS/tXfauQ6rz1jinKB1qjKvNuiXhBwAjaBlAqAJ4nDM0MDAzMVHIL0stKstMLdfLzU1huPa7lvVN6b8sZ9GNdQufJgopCwe3AgAstg/dpAR4nDMxAAKFlPzkYoZNxwQ675kWTpGLtr228csNr5dJaXGGBgZmJiYKefklqcV6JRUlDHpp77J3HVKdt8Y5RelQY1xt1i0JPwCTYBu4qAJ4nDM0MDAzMVHIL0stKstMLdfLzU1heLrvkP3Wsiwv/U829QrrAgo6GS/eAQAnmBBXpAR4nDMxAAKFlPzkYoaXmU83lV/X/Mll85L52N5K+8sPpxkbGhiYmZgo5OWXpBbrlVSUMOilvcvedUh13hrnFKVDjXG1Wbck/AC8ZxxwqAJ4nDM0MDAzMVHIL0stKstMLdfLzU1h+MfslnCrXylh4mUGGe4qSSerH1U2AA+gDg2lAnicMzQwMDMxUcjLL0kt1iupKGHQS3uXveuQ6rw1zilKhxrjarNuSfgBAPRqDnClAnicMzQwMDMxUcjLL0kt1iupKGH48ky+0JqXzaW+3tP0391LR3rncOYAAO7RDo6lAnicMzQwMDMxUcjLL0kt1iupKGFo2pF/VoHrwsSZSXsazJ+rfVe7N3M5APn3D76lAnicMzQwMDMxUcjLL0kt1iupKGEIWeyy+PaKRoU11SctxO7u1tv/Q2gyAPmnD2mlAnicMzQwMDMxUcjLL0kt1iupKGFQKeOXSef/lX3Sdurig0Z1Cf6puskA3UYM+qUCeJwzNDAwMzFRyMsvSS3WK6koYUhgDrPaVT7B3PW+esiva8kVC+ok7gEA5O4OUKUCeJwzNDAwMzFRyMsvSS3WK6koYdjcVnhoVkdzxbvTbMxe548EVyef0wIAAFIPWKUCeJwzNDAwMzFRyMsvSS3WK6koYZgw/8W0yfYCX/oZ3mU3qPw6uFdlbgEAAFUPv70ReJxNyjEKgDAQBdE+p9gLCMbEaOUJrLSUFBIiCoKgotcXd+Gz5Qxv2Y83rfN5Uz8Yoqucxnw+W8pURiqKji6LY+MvdIuocCoWukU4HMdCtwiP41noFlHj1Cx0iwg4gYVuEQ1Ow0K3iBanjeYDTqJV42ZyeJyby/SbccJvAAnIAydmgAJ4nJvLdJNxwk0ACR4C42aAE3icm8u0nXHCdgAIdAKfZoAkeJybyzSVccJUAAfKAltlgDV4nJvLVDyhGAAGCgIWZBB4nCsOnBAIAAQ0Aaa4A3icy8svSVUw5MoDUUYQyhhCmUAoUwhlBqHMIZQFFwDpCxClvwJ4nEvLyS9PzkgsKlHwCeJSUCg2iA5OLSrLTE5VMIhV0NW1Uyg2hIsYxnIBAHF2Dq+xA3icy8svSVUw5MoDUUYQyhhCmUAoUwhlBqHMuQB44g6NugJ4nMvLL0lVMOTKA1FGEMoYQplAKFMIZcYFABdcDHazAnicy8svSVUw5MoDUUYQyhhCmUAoUy4AxGMKYLwBeJzLyy9JVTDkygNRRhDKGEKZcAEAgA4IS7UBeJzLyy9JVTDkygNRRhDKmAsASkcGNz54nMvLL0lVMOTKA1FGXAAjBwQkN3icy8svSVUw5AIACkcCEvIOiQ9DJQ1r260w+c8Rb/QNQJoI'
  };
  const LATE_NOW = { 'docs/overview.mmd': ['flowchart LR', ...Array.from({ length: 8 }, (unused, n) => `  s${n}[Service ${n}] --> s${n + 1}[Service ${n + 1}]`), ''].join('\n'), 'notes.txt': Array.from({ length: 8 }, (unused, n) => `note ${n + 1}\n`).join('') };
  test('History: a folder with more tags than points, of which the first hold no architecture', {}, async (check) => {
    await ready();
    await historyOfFolder(pathFolder('late', repoFiles(GIT_LATE, LATE_NOW)));
    $('hist-git').click();
    await until(() => !$('hist-pick-said').hidden, 'the repository to be opened');
    await check('the points are set anew from the last that holds nothing, and so none is spent on the years before', async () => {
      clearToasts();
      $('hist-git-folder').click();
      await histWorked(10);
      equal([histList().map((row) => [row[0], row[1], row[2].split(' \u00b7 ').slice(0, 2).join(' \u00b7 ')]), toasts()], [[
        ['\u2013', 'late @ v0.8', 'Folder \u00b7 0 files'], ['1', 'late @ v1.0', 'Folder \u00b7 1 file'], ['2', 'late @ v1.1', 'Folder \u00b7 1 file'], ['3', 'late @ v1.2', 'Folder \u00b7 1 file'], ['4', 'late @ v1.3', 'Folder \u00b7 1 file'],
        ['5', 'late @ v1.4', 'Folder \u00b7 1 file'], ['6', 'late @ v1.5', 'Folder \u00b7 1 file'], ['7', 'late @ v1.6', 'Folder \u00b7 1 file'], ['8', 'late @ v1.7', 'Folder \u00b7 1 file'], ['9', 'late, as it is now', 'Folder \u00b7 1 file']
      ], ['late at 9 points in time from git, and as it is now: at 9 of its 16 tags. Its files hold no architecture at v0.8 and before: the points are from there on.']],
      'the points: of twelve that were spread over sixteen tags, six held nothing. From the last of those on, every tag is a point');
      equal([histList()[0][3], histList()[1][3], histList()[2][3], histList()[9][3], histSaid()],
        ['It has no file that holds an architecture.', '2 components, 1 dependency', 'Components: 1 came in \u00b7 Dependencies: 1 came in', 'As the version before', '9 components over 9 versions: 2 in every one, 7 that came in after the first, and 0 that the last no longer has.'],
        'what the first says, what the next ones did, and that the folder as it is now is what is committed');
      $('hist-clear').click();
      await closeHistory();
    });
  });

  /* ============================================================
     CONVERT A FOLDER: every file that allograph reads, as Mermaid
     ============================================================ */
  // A shop in six kinds of file: with one that is Mermaid already, one with nothing to convert,
  // two diagrams in a README, and a file that allograph does not read.
  const shopOfKinds = () => diskFolder('shop',
    diskFolder('docs', diskFile('overview.mmd', 'flowchart LR\n  web[Web] --> api[API]\n  api --> db[(DB)]\n'), diskFile('overview.puml', '@startuml\n[Web] --> [API]\n[API] --> [Queue]\n@enduml\n'),
      diskFile('checkout.puml', '@startuml\nactor Customer\nCustomer -> Web: order\nWeb -> API: POST /orders\nAPI --> Web: 201\n@enduml\n'), diskFile('plan.puml', '@startgantt\n[Design] lasts 5 days\n@endgantt\n')),
    diskFolder('deploy', diskFile('compose.yaml', 'services:\n  web:\n    image: nginx:1.27\n    depends_on: [api]\n  api:\n    image: shop/api:2.0\n    depends_on: [db]\n  db:\n    image: postgres:16\n')),
    diskFolder('data', diskFile('shop.dbml', 'Table orders {\n  id int [pk]\n  customer_id int [ref: > customers.id]\n}\nTable customers {\n  id int [pk]\n  name varchar\n}\n'), diskFile('overview.dot', 'digraph shop { web -> api; api -> db }\n')),
    diskFile('README.md', '# Shop\n\n```mermaid\nflowchart LR\n  customer((Customer)) --> web[Web]\n```\n\nAnd as it runs:\n\n```plantuml\n@startuml\n[Web] --> [Mail]\n@enduml\n```\n'),
    diskFile('notes.txt', 'notes\n'));
  // A folder to write into, kept in the page: what was written is in `held`, by its path.
  function writtenFolder(name, held = new Map()) {
    const gone = () => Object.assign(new Error('A requested file or directory could not be found.'), { name: 'NotFoundError' });
    const dirOf = (prefix, called) => ({
      kind: 'directory', name: called,
      getDirectoryHandle: async (part, options) => { if (!(options && options.create) && ![...held.keys()].some((path) => path.startsWith(`${prefix}${part}/`))) throw gone(); return dirOf(`${prefix}${part}/`, part); },
      getFileHandle: async (part, options) => {
        const path = `${prefix}${part}`;
        if (!held.has(path) && !(options && options.create)) throw gone();
        return { kind: 'file', name: part, createWritable: async () => { const parts = []; return { write: async (data) => { parts.push(data); }, close: async () => { held.set(path, await new Blob(parts).text()); } }; } };
      },
      isSameEntry: async function isSameEntry(other) { return other === this; },
      resolve: async () => null
    });
    return { top: dirOf('', name), held };
  }
  // The files of a ZIP file, each by its path with its text: read by the list at its end, as a program that unpacks it does.
  async function unzipped(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer);
    const end = bytes.length - 22;
    ok(view.getUint32(0, true) === 0x04034b50 && view.getUint32(end, true) === 0x06054b50, 'it does not start and end as a ZIP file does');
    const files = new Map();
    let at = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      ok(view.getUint32(at, true) === 0x02014b50, 'the list of the ZIP file is broken');
      const [method, packed, size, named, local] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint32(at + 24, true), view.getUint16(at + 28, true), view.getUint32(at + 42, true)];
      const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + named));
      const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(from, from + packed);
      const plain = method === 8 ? new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : data;
      equal([method === 8 || method === 0, plain.length], [true, size], `how ${name} is kept`);
      files.set(name, new TextDecoder().decode(plain));
      at += 46 + named + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return files;
  }
  const convertedRows = () => [...document.querySelectorAll('#batch-result tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent.trim()));
  const convertedSaid = () => { const sum = document.querySelector('#batch-result .cmp-sum'); return sum ? sum.textContent : ''; };
  const converted = () => until(() => isOpen('modal-batch') && document.querySelector('#batch-result .inv-table, #batch-result .tpl-none') && convertedSaid() && !/^Converting/.test(convertedSaid()), 'the folder to be converted', 90000);
  const COMPOSE_AS_MERMAID = '%% deploy/compose.yaml, as a flowchart: what the file holds, written by allograph.\n%% Docker Compose file: 3 components, 2 dependencies. Where they stood and how they were drawn is not kept.\nflowchart LR\n  web("web")\n  api("api")\n  db("db")\n  web --> api\n  api --> db\n';
  const CONVERTED_PATHS = ['data/overview.mmd', 'data/shop.mmd', 'deploy/compose.mmd', 'docs/checkout.mmd', 'docs/overview.mmd', 'docs/overview.puml.mmd', 'README.1.mmd', 'README.2.mmd', 'allograph.conversion.md', 'allograph.conversion.csv'];
  test('Convert: a whole folder to Mermaid, with what each file kept', {}, async (check) => {
    await ready();
    const top = shopOfKinds();
    top.isSameEntry = async function isSameEntry(other) { return other === this; };
    window.showDirectoryPicker = async () => top;
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    await check('every file that allograph reads is converted, each diagram of a Markdown file by itself, and what each kept is counted', async () => {
      $('fold-convert').click();
      await converted();
      equal([$('batch-lead').textContent, convertedSaid()], ['The files of shop, each as a Mermaid diagram',
        '9 diagrams of 8 files of shop: 6 converted to Mermaid (4 as a flowchart, 1 as an entity relationship diagram, 1 as a sequence diagram), 2 Mermaid already and 1 not converted. Of 34 things counted in what was converted, 31 are kept as they were, and 3 are lost.'], 'what it says first');
      equal(convertedRows(), [
        ['data/overview.dotas data/overview.mmd', 'Graphviz', 'a flowchart', '3', '2', '5', '0', '0', ''],
        ['data/shop.dbmlas data/shop.mmd', 'DBML', 'an entity relationship diagram', '2', '1', '7', '0', '0', ''],
        ['deploy/compose.yamlas deploy/compose.mmd', 'Compose', 'a flowchart', '3', '2', '5', '0', '3', ''],
        ['docs/checkout.pumlas docs/checkout.mmd', 'PlantUML', 'a sequence diagram', '3', '3', '6', '0', '0', ''],
        ['docs/overview.mmdas docs/overview.mmd', 'Mermaid', 'as it is', '', '', '', '', '', ''],
        ['docs/overview.pumlas docs/overview.puml.mmd', 'PlantUML', 'a flowchart', '3', '2', '5', '0', '0', ''],
        ['docs/plan.puml', 'PlantUML', 'not converted', '', '', '', '', '', 'Nothing in it to convert: PlantUML marked no thing in its drawing of this diagram: there are no components and dependencies.'],
        ['README.md \u00b7 diagram 1 of 2as README.1.mmd', 'Mermaid', 'as it is', '', '', '', '', '', ''],
        ['README.md \u00b7 diagram 2 of 2as README.2.mmd', 'PlantUML', 'a flowchart', '2', '1', '3', '0', '0', '']
      ], 'a row to each diagram: what it became, what it is written as, and what it kept. A file beside a Mermaid file of its name keeps its own ending');
      equal([...document.querySelectorAll('#batch-result .cmp-note')].map((note) => note.textContent), [
        'Where things stood and how they were drawn is not kept. A file with several pages or diagrams becomes one diagram of all that it holds, and a model or a description is written diagram by diagram as well, where Mermaid has a kind for the diagram.',
        '1 other file of the folder is of no kind that allograph reads for what it holds, and is not listed.'], 'what stands under the table');
    });
    await check('the table is searched and sorted, and taken along as CSV and as Markdown', async () => {
      $('batch-search').value = 'plantuml flowchart';
      $('batch-search').dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => convertedRows().length === 2, 'the search');
      equal([convertedRows().map((row) => row[0]), document.querySelector('#batch-result .cmp-note').textContent], [['docs/overview.pumlas docs/overview.puml.mmd', 'README.md \u00b7 diagram 2 of 2as README.2.mmd'], '2 of 9 rows match the search.'], 'the rows that have both words');
      $('batch-search').value = '';
      $('batch-search').dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => convertedRows().length === 9, 'all the rows again');
      document.querySelector('#batch-result th button[data-sort="lost"]').click();
      document.querySelector('#batch-result th button[data-sort="lost"]').click();
      equal(convertedRows()[0].slice(0, 2), ['deploy/compose.yamlas deploy/compose.mmd', 'Compose'], 'the file that lost the most, first');
      document.querySelector('#batch-result th button[data-sort="file"]').click();
      const csv = await output(() => $('batch-csv').click(), 'the CSV');
      equal([csv.name, csv.text.replace(/^\ufeff/, '').split('\r\n').slice(0, 3)], ['shop-conversion.csv', ['File,Kind,As Mermaid,Written as,Components,Dependencies,Kept,Changed,Lost,Note',
        'data/overview.dot,Graphviz,a flowchart,data/overview.mmd,3,2,5,0,0,', 'data/shop.dbml,DBML,an entity relationship diagram,data/shop.mmd,2,1,7,0,0,']], 'the CSV, with what each is written as in a column of its own');
      const copied = (await output(() => $('batch-copy').click(), 'the Markdown')).text;
      ok(copied.startsWith('# shop, converted to Mermaid\n\n9 diagrams of 8 files of shop: ') && copied.includes('| deploy/compose.yaml | Compose | a flowchart | deploy/compose.mmd | 3 | 2 | 5 | 0 | 3 |  |'), `the Markdown is ${show(copied.slice(0, 400))}`);
    });
    await check('as a ZIP file: every diagram under the path of its file, with what was converted', async () => {
      const zip = await output(() => $('batch-zip').click(), 'the ZIP file');
      const files = await unzipped(zip.blob);
      equal([zip.name, [...files.keys()], files.get('deploy/compose.mmd'), files.get('docs/overview.mmd')], ['shop-mermaid.zip', CONVERTED_PATHS, COMPOSE_AS_MERMAID, 'flowchart LR\n  web[Web] --> api[API]\n  api --> db[(DB)]\n'],
        'the files of the ZIP file, one that was converted, and the Mermaid file as it is');
      ok(files.get('allograph.conversion.md').startsWith('# shop, converted to Mermaid\n') && files.get('allograph.conversion.csv').includes('docs/plan.puml,PlantUML,not converted,'), 'what was converted is not in it, as Markdown and as CSV');
      equal($('batch-said').textContent, 'Saved shop-mermaid.zip, with 8 diagrams and what was converted', 'what the window says of it');
    });
    await check('into a folder of your choice: a file that is there is left until it is said to be replaced, and the folder that is converted is refused', async () => {
      const out = writtenFolder('converted', new Map([['docs/checkout.mmd', 'mine, and not to be written over\n']]));
      let asked = null;
      window.showDirectoryPicker = async (options) => { asked = options; return out.top; };
      $('batch-folder').click();
      await until(() => /^Wrote /.test($('batch-said').textContent), 'the folder to be written');
      equal([asked, $('batch-said').textContent, $('batch-replace').hidden, [...out.held.keys()].sort(), out.held.get('docs/checkout.mmd'), out.held.get('deploy/compose.mmd')],
        [{ mode: 'readwrite', id: 'allograph-converted' }, 'Wrote 9 files into converted. 1 file was there already, and was left as it is', false, CONVERTED_PATHS.slice().sort(), 'mine, and not to be written over\n', COMPOSE_AS_MERMAID],
        'what was asked of the browser, what was written, and the file that was there');
      $('batch-replace').click();
      await until(() => $('batch-replace').hidden && /^Wrote 10 /.test($('batch-said').textContent), 'the file to be replaced');
      equal([$('batch-said').textContent, out.held.get('docs/checkout.mmd').split('\n')[2]], ['Wrote 10 files into converted', 'sequenceDiagram'], 'after it was said to be replaced');
      window.showDirectoryPicker = async () => top;
      clearToasts();
      $('batch-folder').click();
      await said(/^Choose a folder that is not shop: nothing is written into the folder that is converted$/);
      $('batch-close').click();
      await until(() => !isOpen('modal-batch'), 'the window to close');
    });
    await check('the command opens it, and a folder with nothing to convert says so', async () => {
      await command('Convert the folder to Mermaid\u2026');
      await converted();
      equal(convertedRows().length, 9, 'the rows, by the command');
      $('batch-close').click();
      await until(() => !isOpen('modal-batch'), 'the window to close');
      await command('Close the folder');
      window.showDirectoryPicker = async () => diskFolder('papers', diskFile('notes.txt', 'notes\n'), diskFile('letter.md', '# A letter\n\nNo diagram in it.\n'));
      key('o', { altKey: true, code: 'KeyO' });
      await folderRead();
      $('fold-convert').click();
      await until(() => isOpen('modal-batch') && /nothing to convert/.test($('batch-result').textContent), 'the folder to be read');
      equal([$('batch-result').textContent.trim(), $('batch-zip').disabled, $('batch-folder').disabled, $('batch-csv').disabled], ['papers has no file that allograph reads for what it holds: there is nothing to convert.', true, true, true], 'a folder with nothing to convert');
      $('batch-close').click();
      await until(() => !isOpen('modal-batch'), 'the window to close');
      await command('Close the folder');
    });
  });

  /* What the folders of real projects showed of it: a README with one Mermaid diagram was written
     under its own name, as Mermaid in a file that says it is Markdown; of a description, the
     flowchart of the whole lost most of what its schemas hold; and of two frames of one title,
     the things of both were written into one. */
  const ORDERS_API = ['openapi: 3.0.3', 'info:', '  title: Orders API', '  version: 1.0.0', 'paths:', '  /orders:', '    get:', '      operationId: listOrders', '      responses:', "        '200':", '          description: The orders',
    '          content:', '            application/json:', '              schema:', '                type: array', '                items:', "                  $ref: '#/components/schemas/Order'", 'components:', '  schemas:', '    Order:', '      type: object', '      required: [id]',
    '      properties:', '        id:', '          type: string', '        customer:', "          $ref: '#/components/schemas/Customer'", '    Customer:', '      type: object', '      properties:', '        name:', '          type: string', ''].join('\n');
  // Two frames that are both called Data, each with a database of its own.
  const REGIONS_D2 = 'europe: Europe {\n  data: Data {\n    db: DB\n  }\n}\namerica: America {\n  data: Data {\n    db: DB\n  }\n}\nweb: Web\nweb -> europe.data.db: reads\nweb -> america.data.db\n';
  // A board of draw.io with two columns of one title. `inside`: each card is a child of its column; otherwise it only lies on it.
  const boardOfCards = (inside) => {
    const cell = (id, value, parent, x, y, w, h) => `<mxCell id="${id}" value="${value}" style="rounded=0;" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`;
    return `<mxfile host="app.diagrams.net"><diagram id="d1" name="Board"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
      cell('a', 'To do', '1', 0, 0, 200, 200), cell('a1', 'Task 1', inside ? 'a' : '1', 20, 40, 100, 40),
      cell('b', 'To do', '1', 300, 0, 200, 200), cell('b1', 'Task 2', inside ? 'b' : '1', inside ? 20 : 320, 40, 100, 40)].join('')}</root></mxGraphModel></diagram></mxfile>`;
  };
  test('Convert: what the folders of real projects showed of a whole folder', {}, async (check) => {
    await ready();
    const top = diskFolder('estate',
      diskFolder('api', diskFile('orders.yaml', ORDERS_API)),
      diskFolder('boards', diskFile('board.drawio', boardOfCards(true)), diskFile('wall.drawio', boardOfCards(false))),
      diskFolder('docs', diskFile('flow.mermaid', 'flowchart LR\n  a[Shop] --> b[Bank]\n'), diskFile('\u00dcbersicht.puml', '@startuml\n[Web] --> [API]\n@enduml\n')),
      diskFile('README.md', '# Estate\n\n```mermaid\nflowchart LR\n  web[Web] --> api[API]\n```\n'),
      diskFile('regions.d2', REGIONS_D2));
    window.showDirectoryPicker = async () => top;
    key('o', { altKey: true, code: 'KeyO' });
    await folderRead();
    let files = null;
    await check('a description is written diagram by diagram as well, and the one Mermaid diagram of a Markdown file under a name of its own', async () => {
      $('fold-convert').click();
      await converted();
      equal(convertedSaid(), '8 diagrams of 7 files of estate: 6 converted to Mermaid (5 as a flowchart, 1 as a class diagram) and 2 Mermaid already. Of 35 things counted in what was converted, 30 are kept as they were, and 5 are lost.', 'what it says first');
      equal(convertedRows(), [
        ['api/orders.yamlas api/orders.mmd', 'OpenAPI', 'a flowchart', '3', '2', '5', '0', '5', ''],
        ['api/orders.yaml \u00b7 Schemasas api/orders.Schemas.mmd', 'OpenAPI', 'a class diagram', '2', '1', '6', '0', '0', ''],
        ['boards/board.drawioas boards/board.mmd', 'draw.io', 'a flowchart', '2', '0', '3', '0', '0', ''],
        ['boards/wall.drawioas boards/wall.mmd', 'draw.io', 'a flowchart', '4', '0', '5', '0', '0', ''],
        ['docs/flow.mermaidas docs/flow.mermaid', 'Mermaid', 'as it is', '', '', '', '', '', ''],
        ['docs/\u00dcbersicht.pumlas docs/\u00dcbersicht.mmd', 'PlantUML', 'a flowchart', '2', '1', '3', '0', '0', ''],
        ['README.mdas README.mmd', 'Mermaid', 'as it is', '', '', '', '', '', ''],
        ['regions.d2as regions.mmd', 'D2', 'a flowchart', '3', '2', '8', '0', '0', '']
      ], 'the schemas of the description are a row of their own, which lost nothing; a Mermaid file keeps its name, and the diagram of the README gets one');
      const zip = await output(() => $('batch-zip').click(), 'the ZIP file');
      files = await unzipped(zip.blob);
      equal([[...files.keys()], files.get('README.mmd'), files.get('docs/flow.mermaid'), files.get('api/orders.Schemas.mmd').split('\n').slice(2)],
        [['api/orders.mmd', 'api/orders.Schemas.mmd', 'boards/board.mmd', 'boards/wall.mmd', 'docs/flow.mermaid', 'docs/\u00dcbersicht.mmd', 'README.mmd', 'regions.mmd', 'allograph.conversion.md', 'allograph.conversion.csv'],
          'flowchart LR\n  web[Web] --> api[API]\n', 'flowchart LR\n  a[Shop] --> b[Bank]\n',
          ['classDiagram', '  class Order {', '    id: string', '    customer?: Customer', '  }', '  class Customer {', '    name?: string', '  }', '  Order --> Customer : customer', '']],
        'what is in the ZIP file: no file that says it is Markdown and holds Mermaid, and the schemas with their members');
    });
    await check('two frames of one title stay two, each with its own things', async () => {
      equal(files.get('regions.mmd').split('\n').slice(1), ['%% D2 diagram: 3 components in 4 groups, 2 dependencies. Where they stood and how they were drawn is not kept.', 'flowchart LR',
        '  subgraph europe["Europe"]', '    subgraph data["Data"]', '      db["DB"]', '    end', '  end',
        '  subgraph america["America"]', '    subgraph data2["Data"]', '      db2["DB"]', '    end', '  end',
        '  web["Web"]', '  web -- "reads" --> db', '  web --> db2', ''], 'the Data of Europe and the Data of America, each with its database');
      equal(files.get('boards/board.mmd').split('\n').slice(2), ['flowchart LR', '  subgraph toDo["To do"]', '    task1["Task 1"]', '  end', '  subgraph toDo2["To do"]', '    task2["Task 2"]', '  end', ''], 'two columns of a board, each with its card');
      equal(files.get('boards/wall.mmd').split('\n').slice(2), ['flowchart LR', '  subgraph toDo["To do"]', '    task1["Task 1"]', '  end', '  subgraph toDo2["To do"]', '    task2["Task 2"]', '  end', '  toDo3["To do"]', '  toDo4["To do"]', ''],
        'and where the columns are shapes that the cards only lie on: each is a thing, and what lies on it a group of its title');
      $('batch-close').click();
      await until(() => !isOpen('modal-batch'), 'the window to close');
      await command('Close the folder');
    });
  });

  /* ============================================================
     NEW: an empty document of the kind that was chosen, with an example that is only suggested
     ============================================================ */
  // What a new document shows of the example it suggests: the faded lines in the editor, the line
  // under it that says what they are, and the canvas.
  const suggestedText = () => ($('editor').classList.contains('is-suggested') ? [...document.querySelectorAll('#ed-lines .ed-text')].map((row) => row.textContent).join('\n') : null);
  const suggestedAs = () => ($('suggest').hidden ? null : $('suggest-text').textContent);
  const onEmptyCanvas = () => ($('canvas-empty').hidden ? null : [$('canvas-empty-title').textContent, $('live-text').textContent, !$('empty-sample').hidden, !$('empty-keep').hidden]);
  const counted = () => [$('st-lines').textContent, $('st-chars').textContent];
  const pressTab = () => $('code').dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
  // Starts a new document as a person does, and waits until the canvas has taken it in.
  const startNew = (title) => rendered(() => command(title));

  test('New: an empty document of its kind, with an example that typing replaces and Tab keeps', {},
    async (check) => {
      await ready();
      let example = '';
      await check('a new PlantUML diagram is empty, is PlantUML, and suggests an example', async () => {
        await startNew('New PlantUML diagram');
        equal([source(), docName(), chip(), isEdited()], ['', 'diagram.puml', 'PlantUML', false], 'the document');
        equal(counted(), ['1 line', '0 chars'], 'what is counted of it');
        example = suggestedText();
        ok(example && example.startsWith('@startuml') && example.trimEnd().endsWith('@enduml'), `the lines in the editor: ${show(example)}`);
        equal(suggestedAs(), 'An example. Type or paste to start your own.', 'the line under the editor');
        equal($('code').placeholder, '', 'what the empty editor says of itself, under the example');
        equal(onEmptyCanvas(), ['An example of a PlantUML diagram', 'Example', true, true], 'the canvas');
        await until(() => $('empty-sample').querySelector('svg'), 'the example to be drawn on the canvas', 60000);
        ok(/User/.test($('empty-sample').textContent), `the picture of it: ${show($('empty-sample').textContent)}`);
      });
      await check('typing starts the document, and the example is gone', async () => {
        await type('@startuml\nMine -> Yours : typed\n@enduml\n');
        expectLive('what was typed');
        ok(drawn('typed') && !drawn('User'), `the drawing: ${show(words())}`);
        equal([suggestedText(), suggestedAs(), onEmptyCanvas(), chip()], [null, null, null, 'PlantUML'], 'what is left of the example');
        equal($('code').placeholder.startsWith('Type Mermaid'), true, 'what an empty editor says of itself');
      });
      await check('emptied again, it suggests the example as before, and is still PlantUML', async () => {
        await type('');
        equal([squeeze(suggestedText() || ''), chip(), onEmptyCanvas()], [squeeze(example), 'PlantUML', ['An example of a PlantUML diagram', 'Example', true, true]], 'the document');
      });
      await check('Tab keeps the example: it is the text now, and it is drawn', async () => {
        await rendered(pressTab);
        equal([squeeze(source()), $('code').selectionStart, docName(), chip(), isEdited()], [squeeze(example), 0, 'diagram.puml', 'PlantUML', true], 'the document');
        expectLive('the example');
        ok(drawn('User'), `the drawing: ${show(words())}`);
        equal([suggestedText(), suggestedAs(), onEmptyCanvas()], [null, null, null], 'what is left of the suggestion');
      });
      await check('undo takes it out again, and it is a suggestion as before', async () => {
        await rendered(() => { $('code').focus(); document.execCommand('undo'); });
        equal([source(), squeeze(suggestedText() || ''), isEdited()], ['', squeeze(example), false], 'the document');
      });
      await check('the button under the editor keeps it too, and so does the one on the canvas', async () => {
        await rendered(() => $('suggest-keep').click());
        equal(squeeze(source()), squeeze(example), 'the text after the button under the editor');
        await type('');
        await rendered(() => $('empty-keep').click());
        equal(squeeze(source()), squeeze(example), 'the text after the button on the canvas');
        // Left empty, so that what comes next is not asked whether to discard it.
        await type('');
        await until(() => saved().code === '' && saved().fresh === 'plantuml', 'the empty document to be kept');
      });
    },
    async (check) => {
      await ready();
      await check('a kind whose text would not say what it is: a new D2 diagram is D2 while it is empty', async () => {
        await startNew('New D2 diagram');
        equal([source(), docName(), chip(), suggestedAs()], ['', 'diagram.d2', 'D2', 'An example. Type or paste to start your own.'], 'the document');
        await until(() => $('empty-sample').querySelector('svg'), 'the example to be drawn on the canvas', 60000);
      });
      await check('a new document that is still empty is left without a question', async () => {
        await startNew('New Compose file');
        equal([asked(), source(), docName(), chip(), onEmptyCanvas()], [null, '', 'compose.yaml', 'Compose', ['An example of a Compose file', 'Example', true, true]], 'the document');
        ok(suggestedText().includes('services:'), `the lines in the editor: ${show(suggestedText())}`);
        await until(() => saved().fresh === 'compose', 'the new document to be kept');
      });
      await check('what is asked of an empty new document is answered, whatever kind it is of', async () => {
        const said = {};
        for (const title of ['New Mermaid diagram', 'New PlantUML diagram', 'New Graphviz graph', 'New D2 diagram', 'New Structurizr workspace', 'New DBML schema', 'New OpenAPI description', 'New AsyncAPI description', 'New Compose file', 'New Kubernetes manifest',
          'New JSON Schema', 'New XML Schema']) {
          await startNew(title);
          await openImpact();
          const impact = impSaid();
          await closeImpact();
          await openRules();
          said[chip()] = [impact, rulesSaid()];
          $('rules-close').click();
          await until(() => !isOpen('modal-rules'), 'the window to close');
        }
        const empty = ['The editor is empty: there is nothing to look at.', 'The editor is empty: there is nothing to hold against the rules.'];
        equal(said, Object.fromEntries(['Mermaid', 'PlantUML', 'Graphviz', 'D2', 'Structurizr', 'DBML', 'OpenAPI', 'AsyncAPI', 'Compose', 'Kubernetes', 'JSON Schema', 'XML Schema'].map((kind) => [kind, empty])), 'what Impact and Rules say of each');
        await startNew('New Compose file');
      });
      await check('what a tool saves has no New: it is opened, or started from a template', async () => {
        const offered = [];
        for (const title of ['New Mermaid diagram', 'New PlantUML diagram', 'New Graphviz graph', 'New D2 diagram', 'New Structurizr workspace', 'New DBML schema', 'New OpenAPI description', 'New AsyncAPI description', 'New Compose file', 'New Kubernetes manifest', 'New JSON Schema', 'New XML Schema',
          'New ArchiMate model', 'New UML model', 'New BPMN diagram', 'New draw.io diagram']) if (await offers(title)) offered.push(title.replace(/^New /, ''));
        equal(offered, ['Mermaid diagram', 'PlantUML diagram', 'Graphviz graph', 'D2 diagram', 'Structurizr workspace', 'DBML schema', 'OpenAPI description', 'AsyncAPI description', 'Compose file', 'Kubernetes manifest', 'JSON Schema', 'XML Schema'],
          'the kinds that New is offered of');
        await command('Start screen');
        await until(() => isOpen('modal-start'), 'the start screen');
        equal([...document.querySelectorAll('#start-kinds button')].map((b) => b.textContent), ['Mermaid', 'PlantUML', 'Graphviz', 'D2', 'OpenAPI', 'AsyncAPI', 'Structurizr', 'DBML', 'Compose', 'Kubernetes', 'JSON Schema', 'XML Schema'], 'the kinds that it offers an empty one of');
        equal($('start-continue-note').textContent, 'A Compose file, still empty', 'what it says of the document');
        $('start-close').click();
      });
    },
    async (check) => {
      await ready();
      await check('when allograph opens again, the new document is as it was left: empty, a Compose file, with its example', async () => {
        // What the browser kept is said with it: a page that finds nothing kept opens with the example.
        const kept = localStorage.getItem(STORAGE_KEY);
        ok(kept !== null && saved().fresh === 'compose', `what the browser kept for this page: ${kept === null ? `nothing, of ${localStorage.length} things` : show(kept.slice(0, 160))}`);
        equal([source(), docName(), chip(), suggestedAs(), onEmptyCanvas()], ['', 'compose.yaml', 'Compose', 'An example. Type or paste to start your own.', ['An example of a Compose file', 'Example', true, true]], 'the document');
        await until(() => $('empty-sample').querySelector('svg'), 'the example to be drawn on the canvas', 60000);
        ok(/web/.test($('empty-sample').textContent), `the picture of it: ${show($('empty-sample').textContent)}`);
      });
      await check('a document that was not started with New suggests nothing when it is emptied: here, one that a conversion made', async () => {
        await rendered(pressTab);
        expectLive('the example of a Compose file');
        await rendered(() => command('Convert to Mermaid'));
        ok(/^flowchart /m.test(source()) && chip() !== 'Compose', `the conversion: ${show(source())}`);
        await type('');
        equal([suggestedText(), suggestedAs(), onEmptyCanvas()], [null, null, ['Nothing to draw yet', 'Waiting for input', false, false]], 'the empty document');
      });
    });

  /* ============================================================
     OPENING: what the window shows before the editor's script, at the end of the page, has run
     ============================================================ */
  // Watches the page being read, from before its first element, and notes what the window was like
  // at the first moment that the canvas was there. The editor's script comes long after that: all
  // the engines stand between the two. It also notes what the bar on the loading screen was told.
  const opening = { first: null, shares: [], last: null };
  function watchOpening() {
    const isLight = (el) => { const [r, g, b] = getComputedStyle(el).backgroundColor.match(/[\d.]+/g).map(Number); return r + g + b > 382; };
    const look = (records) => {
      for (const r of records) {
        if (r.type !== 'attributes' || r.target.id !== 'splash-bar') continue;
        opening.shares.push(r.oldValue);
        opening.last = r.target.getAttribute('aria-valuenow');
      }
      if (opening.first || !document.body || !$('canvas')) return;
      const splash = $('splash');
      opening.first = {
        theme: document.documentElement.getAttribute('data-ui-theme'),
        screen: !!splash && !splash.classList.contains('is-done'),
        light: [document.body, $('canvas'), ...(splash ? [splash] : [])].map(isLight),
        // The name on the screen fills its box from side to side, so its box must not cut what it draws.
        name: splash && splash.querySelector('.splash-name') ? getComputedStyle(splash.querySelector('.splash-name')).overflow : null,
        backdrop: $('canvas').getAttribute('data-backdrop'),
        menus: $('menubar') ? $('menubar').childElementCount : -1   // the editor's script writes them
      };
    };
    const observer = new MutationObserver(look);
    observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-valuenow'], attributeOldValue: true });
    window.addEventListener('load', () => { look(observer.takeRecords()); observer.disconnect(); }, { once: true });
  }
  const openedAs = () => [document.documentElement.getAttribute('data-ui-theme'), $('canvas').dataset.backdrop, $('btn-theme').getAttribute('aria-label')];

  test('Opening: light or as it was left, under a loading screen until the editor is set up', { before: watchOpening },
    async (check) => {
      await ready();
      await check('while the page was still coming, the window was light all over, under the loading screen', () => {
        equal(opening.first, { theme: 'light', screen: true, light: [true, true, true], name: 'visible', backdrop: null, menus: 0 }, 'the window before the editor was set up');
      });
      await check('the bar on the screen said how far the page had come', () => {
        const shares = [...opening.shares.slice(1), opening.last].map(Number);
        const rising = shares.every((share, i) => share >= 0 && share <= 100 && (i === 0 || share >= shares[i - 1]));
        ok(shares.length >= 5 && rising && shares[shares.length - 1] >= 85, `what it was told: ${shares.join(', ')}`);
      });
      await check('the screen goes once the editor is set up, and the editor is light too', async () => {
        await until(() => !$('splash'), 'the loading screen to go');
        equal(openedAs(), ['light', 'light', 'Switch to dark'], 'the editor');
      });
      await check('dark is chosen, and kept', async () => {
        $('btn-theme').click();
        await until(() => saved().uiTheme === 'dark', 'the choice to be kept');
        equal(openedAs(), ['dark', 'dark', 'Switch to light'], 'the editor');
      });
    },
    async (check) => {
      await ready();
      await check('on the next visit the window is dark all over from the first moment, under the loading screen', () => {
        equal(opening.first, { theme: 'dark', screen: true, light: [false, false, false], name: 'visible', backdrop: null, menus: 0 }, 'the window before the editor was set up');
      });
      await check('and the editor opens dark, with the screen gone', async () => {
        await until(() => !$('splash'), 'the loading screen to go');
        equal(openedAs(), ['dark', 'dark', 'Switch to light'], 'the editor');
      });
    });

  /* ============================================================
     RUNNING
     ============================================================ */
  const query = new URLSearchParams(location.search);
  const current = query.has('test') ? tests[Number(query.get('test'))] : null;
  // Nothing here may touch the page's storage: this runs so early that the browser can hand out
  // storage that is empty and isn't kept. The runner puts each test's draft in place beforehand.
  const step = Number(location.hash.replace('#step-', ''));
  const broken = [];   // errors nothing caught
  if (current) {
    window.addEventListener('error', (e) => broken.push(`error: ${e.message}`));
    window.addEventListener('unhandledrejection', (e) => broken.push(`unhandled rejection: ${(e.reason && e.reason.message) || e.reason}`));
    catchOutput();
    if (current.options.before) current.options.before();
  }

  window.allographTests = {
    step,
    async prepare(index) {
      const { saved: start } = tests[index].options;
      localStorage.clear();
      sessionStorage.clear();
      // And no folder is kept from the test before.
      await new Promise((done) => { try { const gone = indexedDB.deleteDatabase('allograph_folders_v1'); gone.onsuccess = done; gone.onerror = done; gone.onblocked = done; } catch (_) { done(); } });
      if (typeof start === 'string') localStorage.setItem(STORAGE_KEY, start);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify({ startScreen: false, ...start }));
      return 'true';
    },
    list: () => JSON.stringify(tests.map((t, index) => ({ index, name: t.name, suite: suiteOf(t.name), steps: t.steps.length, plan: t.steps.map((s) => ({ tab: s.tab || 'A', stay: !!s.stay, close: s.close || '' })), network: t.options.network || '' }))),
    async run(n = step) {
      const results = [];
      const attempt = async (name, fn) => {
        try { const note = await fn(); results.push(typeof note === 'string' ? { name, note } : { name }); } catch (err) { results.push({ name, error: (err && err.message) || String(err) }); }
      };
      if (document.readyState !== 'complete') await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
      try { await current.steps[n](attempt); } catch (err) { results.push({ name: `step ${n + 1}`, error: (err && err.message) || String(err) }); }
      await attempt('no errors in the page', () => equal(broken, [], 'the list of errors'));
      if (!current.options.network) await attempt('no network requests', () =>
        equal(performance.getEntriesByType('resource').map((e) => e.name).filter((name) => !/^(?:blob|data):/.test(name)), [], 'the list of requests'));
      // The page saves its draft as it closes, which can be after the next test has started.
      if (n === current.steps.length - 1) Storage.prototype.setItem = () => {};
      return JSON.stringify(results);
    }
  };
})();
