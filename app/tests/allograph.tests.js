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
    { id: 'files', label: 'Files and models', of: ['Structurizr', 'Descriptions', 'API descriptions', 'UML', 'BPMN', 'ArchiMate', 'DBML', 'Compose', 'Excalidraw', 'Visio', 'draw.io', 'XML', 'Folder'] },
    { id: 'compare', label: 'Compare, impact and rules', of: ['Compare', 'Impact', 'Rules', 'Review'] },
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
  const TEMPLATE_COUNTS = { mermaid: 39, plantuml: 12, dot: 7, d2: 5, archimate: 4, uml: 4, bpmn: 4, openapi: 2, asyncapi: 2, structurizr: 2, dbml: 2, compose: 2, excalidraw: 1, drawio: 8 };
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
      ok(/^\d+ ready-made diagrams of 14 kinds\. Pick one to see it larger/.test($('tpl-lead').textContent), `the line under the heading says ${show($('tpl-lead').textContent)}`);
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
      equal([$('tpl-lead').textContent, picked()], ['1 template of 94 matches \u201cinsurance\u201d.', 'structurizr-landscape'], 'the line under the heading, and what is picked');
      equal([...document.querySelectorAll('#tpl-grid mark')].map((mark) => mark.textContent), ['Insurance'], 'what is marked');
      ok(document.querySelector('#tpl-kinds [data-kind="mermaid"]').disabled && !document.querySelector('#tpl-kinds [data-kind="structurizr"]').disabled, 'the kinds with no match can be chosen, or the one with a match cannot');
      await searchTemplates('zzzz');
      equal([$('tpl-lead').textContent, picked(), $('tpl-detail').textContent.trim()], ['None of the 94 templates matches \u201czzzz\u201d.', null, 'No template is picked.'], 'what is said where nothing matches');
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
        diskFile('deploy.yaml', 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop-web\n')),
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
      equal($('fold-lead').textContent, '14 files: 10 that allograph opens, 2 more that it knows', 'the line under it');
      equal(names().sort(), ['README.md', 'broken.vsdx', 'checkout.mmd', 'deploy.yaml', 'events.yml', 'login.puml', 'network.vsdx', 'routes.dot', 'schema.dbml', 'settings.yaml', 'shop.json', 'shop.yaml', 'spec.pdf', 'workspace.dsl'], 'the files');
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
      equal(told('deploy.yaml'), ['Kubernetes', 'data/', 'Deployment', '', false], 'the Kubernetes manifest');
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
      ok(tabs().includes('All 14') && tabs().includes('OpenAPI 2') && tabs().includes('Visio 2') && tabs().includes('DBML 1'), `the kinds are ${show(tabs())}`);
      document.querySelector('#fold-kinds [data-kind="openapi"]').click();
      equal(names().sort(), ['shop.json', 'shop.yaml'], 'the OpenAPI files');
      document.querySelector('#fold-kinds [data-kind="all"]').click();
      document.querySelector('#fold-head [data-sort="size"]').click();
      equal(names()[0], 'network.vsdx', 'the largest file');
      document.querySelector('#fold-head [data-sort="path"]').click();
      equal(names()[0], 'events.yml', 'the first file by path');
    });
    await check('a file that is not drawn says what was read of it', async () => {
      folderRow('deploy.yaml').row.click();
      const more = await until(() => document.querySelector('#fold-list .fold-more'), 'what was read');
      ok(/knows this as a Kubernetes manifest and does not draw it yet/.test(more.textContent) && /shop-web/.test(more.textContent), `it says ${show(more.textContent)}`);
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
      equal([chip(), pageTabs()], ['Structurizr', ['Landscape', 'Shop \u00b7 containers']], 'what the workspace opens as, and its pages');
    });
    await check('closing the folder takes its commands and its button away', async () => {
      await command('Close the folder');
      ok($('btn-folder').hidden, 'the button is still there');
      ok(!(await offers('Read the folder again')), 'reading it again is still on offer');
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
      await sideFile('before', 'k8s.yaml', 'apiVersion: v1\nkind: Service\nmetadata:\n  name: shop\n');
      ok(/allograph does not read a Kubernetes manifest for a comparison\./.test(cmpSide('before')), `a Kubernetes manifest says ${show(cmpSide('before'))}`);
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
    const top = diskFolder('architecture', diskFile('current.vsdx', archFile('shop.vsdx')), diskFile('notes.md', '# Notes\n\nNothing is drawn here.\n'), diskFile('k8s.yaml', 'apiVersion: v1\nkind: Service\nmetadata:\n  name: shop\n'),
      diskFolder('deploy', diskFile('docker-compose.yml', compose), diskFile('calls.graphml', '<graphml xmlns="http://graphml.graphdrawing.org/xmlns"><graph edgedefault="directed"><node id="payments"/><node id="kafka"/><edge source="payments" target="kafka"/></graph></graphml>')));
    await check('the first is chosen from a folder, whose list then shows what can be compared', async () => {
      window.showDirectoryPicker = async () => top;
      document.querySelector('#cmp-before [data-from="folder"]').click();
      await folderRead();
      ok(isOpen('modal-compare'), 'the window that compares closed');
      equal($('fold-lead').textContent, 'Choose the file to compare, as \u201cBefore\u201d. A file in grey is of a kind that is not read for a comparison.', 'the line under the name of the folder');
      equal(names().map((name) => [name, folderRow(name).opens]), [['current.vsdx', true], ['calls.graphml', true], ['docker-compose.yml', true], ['k8s.yaml', false], ['notes.md', false]], 'the files, and which can be chosen');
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
      equal(names().map((name) => [name, folderRow(name).opens]), [['current.vsdx', true], ['calls.graphml', false], ['docker-compose.yml', true], ['k8s.yaml', false], ['notes.md', false]], 'the files, and which open');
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
    await check('groups are layers, a group or a kind can be named as such, and a line with no direction is held against no rule', async () => {
      $('rules-close').click();
      await until(() => !isOpen('modal-rules'), 'the window to close');
      await type('flowchart TB\n  subgraph Web\n    ui[Shop UI]\n    admin[Admin UI]\n  end\n  subgraph Logic\n    orders[Orders]\n    billing[Billing]\n  end\n  subgraph Data\n    db[(Orders DB)]\n    bus[[Events]]\n  end\n  ui --> orders\n  admin --> billing\n  admin --> db\n  orders --> db\n  billing --> bus\n  bus --> orders\n  db --- bus\n');
      await openRules();
      await writeRules('layers: Web > Logic > Data\nlayers strict: Web > Logic > Data\nno: group:Web -> group:Data\nonly: Logic -> Data\nno cycles\nno: name:Web -> Orders\n');
      equal(rulesShown(), [
        ['layers: Web > Logic > Data', 'broken', [['Events \u2192 Orders', 'the layer \u201cData\u201d leads back to \u201cLogic\u201d']]],
        ['layers strict: Web > Logic > Data', 'broken', [['Admin UI \u2192 Orders DB', 'the layer \u201cWeb\u201d leads past \u201cLogic\u201d to \u201cData\u201d'], ['Events \u2192 Orders', 'the layer \u201cData\u201d leads back to \u201cLogic\u201d']]],
        ['no: group:Web -> group:Data', 'broken', [['Admin UI \u2192 Orders DB', '']]], ['only: Logic -> Data', 'broken', [['Admin UI \u2192 Orders DB', '']]], ['no cycles', 'holds', []], ['no: name:Web -> Orders', 'idle', []]
      ], 'each rule, and what breaks it');
      const notes = [...document.querySelectorAll('#rules-result > .cmp-note')].map((note) => note.textContent);
      equal(notes, ['1 line of the document says no direction, and is held against no rule: a rule speaks of where a line leads.'], 'what is said under the rules');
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

  test('Structurizr: a workspace is drawn as C4 diagrams', {}, async (check) => {
    await ready();
    await check('in the DSL: the landscape, the containers of a system, the components of a container', async () => {
      await type(WORKSPACE);
      expectLive('the workspace');
      equal(chip(), 'Structurizr', 'what the editor takes it for');
      equal($('st-engine').textContent.replace(/[\d.]+$/, ''), 'Structurizr \u00b7 PlantUML ', 'what the status bar says drew it');
      equal(pageTabs(), ['Landscape', 'Web shop \u00b7 containers', 'Order API \u00b7 components'], 'its pages');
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
      const written = async (text, name) => {
        await type(text);
        expectLive(`the workspace ${name}`);
        equal([chip(), pageTabs()], ['Structurizr', ['Landscape', 'Web shop \u00b7 containers', 'Order API \u00b7 components']], `what the workspace ${name} is, and its pages`);
        await showPage('Web shop \u00b7 containers');
        await command('Convert the diagram to PlantUML');
        await until(() => /^@startuml/.test(source()) && isSettled(), 'the PlantUML of the page');
        return source().split('\n').sort();
      };
      const dsl = await written(WORKSPACE, 'in the DSL');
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
      equal(panel(), 'Nothing to draw: This workspace names no person, software system, container or component in its model. It takes what it has from elsewhere (model/people.dsl), which allograph does not read with it.', 'what is said of a model that is in another file');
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
  function visioFile() {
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
        + `<Page ID='1' NameU='Page-2' Name='Second page'><PageSheet>${cell('PageWidth', 8)}${cell('PageHeight', 6)}</PageSheet><Rel r:id='rId2'/></Page>`
        + `<Page ID='2' NameU='Background-1' Name='Background' Background='1'><PageSheet>${cell('PageWidth', 11)}${cell('PageHeight', 11)}</PageSheet><Rel r:id='rId3'/></Page></Pages>`],
      ['visio/pages/_rels/pages.xml.rels', `<Relationships ${LINKS}><Relationship Id='rId1' Type='x' Target='page1.xml'/><Relationship Id='rId2' Type='x' Target='page2.xml'/><Relationship Id='rId3' Type='x' Target='page3.xml'/></Relationships>`],
      ['visio/pages/_rels/page1.xml.rels', `<Relationships ${LINKS}><Relationship Id='rId1' Type='x' Target='../media/image1.png'/><Relationship Id='rId2' Type='x' Target='../media/image2.emf'/></Relationships>`],
      ['visio/masters/masters.xml', `<Masters ${NS}>${Object.entries(masters).map(([id, [name]]) => `<Master ID='${id}' NameU='${name}'><Rel r:id='rId${id}'/></Master>`).join('')}</Masters>`],
      ['visio/masters/_rels/masters.xml.rels', `<Relationships ${LINKS}>${Object.keys(masters).map((id) => `<Relationship Id='rId${id}' Type='x' Target='master${id}.xml'/>`).join('')}</Relationships>`],
      ...Object.entries(masters).map(([id, [, xml]]) => [`visio/masters/master${id}.xml`, xml]),
      ['visio/pages/page1.xml', page],
      ['visio/pages/page2.xml', `<PageContents ${NS}><Shapes><Shape ID='1' Type='Shape' Master='1'>${at(2, 4)}<Text>On page two</Text></Shape></Shapes></PageContents>`],
      ['visio/pages/page3.xml', `<PageContents ${NS}><Shapes><Shape ID='1' Type='Shape' Master='1'>${at(2, 4)}<Text>Behind every page</Text></Shape></Shapes></PageContents>`],
      ['visio/media/image1.png', Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), (c) => c.charCodeAt(0))],
      // A metafile, as most pictures in a Visio drawing are: no browser shows one.
      ['visio/media/image2.emf', new Uint8Array([1, 0, 0, 0, 108, 0, 0, 0])]
    ]);
  }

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
      equal(rows.slice(6), [['ok', 'Templates: 94'], ['ok', 'Fonts: none included, none fetched'], ['ok', 'Connections: none'], ['ok', 'This diagram: nothing from elsewhere']], 'the rows after the engines');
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

  // A diagram can name a picture at an address, and the browser then asks for it: this test is
  // the one that lets a request out, on purpose, to a name that cannot exist.
  test('Offline check: a picture from elsewhere is said, with its line', { network: 'let in' }, async (check) => {
    await ready();
    await check('the verdict is that the diagram needs a connection', async () => {
      await type('<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>\n'
        + '<mxCell id="logo" value="Logo" style="shape=image;image=https://ext.invalid/logo.png;" vertex="1" parent="1"><mxGeometry x="20" y="20" width="80" height="60" as="geometry"/></mxCell>\n'
        + '</root></mxGraphModel></diagram></mxfile>\n');
      expectLive('the draw.io file');
      await offlineCheck();
      equal([$('ready-title').textContent, $('ready-sum').textContent], ['This diagram needs a connection', 'The editor doesn\u2019t, but pictures in the diagram come from elsewhere.'], 'the verdict');
      ok(readyRows().some(([state, head]) => state === 'warn' && head === 'This diagram: 1 picture from elsewhere'), `the rows are ${show(readyRows())}`);
      ok(/^line 2: https:\/\/ext\.invalid\/logo\.png\. The browser asks for it each time/.test(readySays('This diagram')), `of the diagram it says ${show(readySays('This diagram'))}`);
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
      equal([rulesSaid(), notesUnder('rules-result')], ['The document keeps to the rule.', ['2 lines of the document lead from a component back to itself, and are left out: what is followed leads from one component to another. 1 name is of more than one thing in the document: things of one name are one component here.']], 'what the window says');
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
    await check('the rules, held against both: what is new with the change, what was so before, and what is so no longer', async () => {
      equal(textOf(review.page.querySelector('#rules .sum')), 'compose.yaml breaks 3 of 5 rules, in 3 places: 2 new with this change and 1 as before. 2 places that broke a rule in compose.before.yaml do so no longer. '
        + '1 rule speaks of nothing that compose.yaml has. 1 line of the rules is no rule.', 'the summary');
      equal(saidOf(review.page, '#rules .rule code'), ['no cycles', 'only: api, worker -> db', 'no: web ->> queue', 'no: worker -> db', 'layers: web > api, worker > db, cache, queue', 'no: legacy* -> db', 'must: a -> b'], 'the rules, as they are written');
      equal([ruleOf(review.page, 'no cycles'), ruleOf(review.page, 'only: api, worker -> db'), ruleOf(review.page, 'no: web ->> queue'), ruleOf(review.page, 'no: worker -> db')], [
        ['holds', 'Holds', [['No longer so', 'api \u2192 cache \u2192 api a way round of 2 components', 'before: line 7']]],
        ['broken', 'Broken \u00b7 1', [['New with this change', 'web \u2192 db', 'after: line 4']]],
        ['broken', 'Broken \u00b7 1', [['New with this change', 'web \u2192 queue through api', 'after: line 4']]],
        ['broken', 'Broken \u00b7 1', [['As before', 'worker \u2192 db', 'after: line 10']]]
      ], 'what is found of four of them');
      equal([ruleOf(review.page, 'layers: web > api, worker > db, cache, queue'), ruleOf(review.page, 'no: legacy* -> db').slice(0, 2), ruleOf(review.page, 'must: a -> b').slice(0, 2)], [
        ['holds', 'Holds', [['No longer so', 'cache \u2192 api the layer \u201cdb, cache, queue\u201d leads back to \u201capi, worker\u201d', 'before: line 15']]],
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
        ['The version after keeps to the rule. 1 place that broke a rule in the version before does so no longer.', ['As it stood in the version before.']], 'the rules, and what is said of the one that was removed');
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
        ['The version after breaks 1 of 1 rule, in 1 place: none new with this change.', ['broken', 'Broken \u00b7 1', [['As before', 'c \u2192 a \u2192 b \u2192 c a way round of 3 components', 'after: line 4']]], ['0', 'places newly break a rule']], 'the way round, which starts at another service');
      await compareFiles(['compose.yaml', stack(RING_OF_TWO)], ['compose.yaml', stack(RING)]);
      const grown = await savedReview();
      equal([textOf(grown.page.querySelector('#rules .sum')), ruleOf(grown.page, 'no cycles')],
        ['The version after breaks 1 of 1 rule, in 1 place: 1 new with this change.', ['broken', 'Broken \u00b7 1', [['New with this change', 'a \u2192 b \u2192 c \u2192 a a way round of 3 components', 'after: line 4']]]], 'a group that led round before, with a way that is new: that way is the one shown');
      await compareFiles(['compose.yaml', stack(RING)], ['compose.yaml', stack(RING_OF_TWO)]);
      const shrunk = await savedReview();
      equal([textOf(shrunk.page.querySelector('#rules .sum')), ruleOf(shrunk.page, 'no cycles')],
        ['The version after breaks 1 of 1 rule, in 1 place: none new with this change. 1 place that broke a rule in the version before does so no longer.',
          ['broken', 'Broken \u00b7 1', [['As before', 'a \u2192 b \u2192 a a way round of 2 components', 'after: line 4'], ['No longer so', 'a \u2192 b \u2192 c \u2192 a a way round of 3 components', 'before: line 4']]]], 'a group that still leads round, and a way that is gone');
    });
    await check('PlantUML: C4 included from another home of the library is the copy in the page', async () => {
      const elsewhere = ARCH['c4.puml'].replace('!include <C4/C4_Container>', '!includeurl https://raw.githubusercontent.com/RicardoNiepel/C4-PlantUML/release/1-0/C4_Container.puml');
      ok(elsewhere !== ARCH['c4.puml'], 'the test did not change the line that includes C4');
      await compareFiles(['c4.puml', ARCH['c4.puml']], ['c4-elsewhere.puml', elsewhere]);
      equal([cmpSummary(), cmpGroups()], [SAME, ['looks']], 'the comparison');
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
        for (const title of ['New Mermaid diagram', 'New PlantUML diagram', 'New Graphviz graph', 'New D2 diagram', 'New Structurizr workspace', 'New DBML schema', 'New OpenAPI description', 'New AsyncAPI description', 'New Compose file']) {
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
        equal(said, Object.fromEntries(['Mermaid', 'PlantUML', 'Graphviz', 'D2', 'Structurizr', 'DBML', 'OpenAPI', 'AsyncAPI', 'Compose'].map((kind) => [kind, empty])), 'what Impact and Rules say of each');
        await startNew('New Compose file');
      });
      await check('what a tool saves has no New: it is opened, or started from a template', async () => {
        const offered = [];
        for (const title of ['New Mermaid diagram', 'New PlantUML diagram', 'New Graphviz graph', 'New D2 diagram', 'New Structurizr workspace', 'New DBML schema', 'New OpenAPI description', 'New AsyncAPI description', 'New Compose file',
          'New ArchiMate model', 'New UML model', 'New BPMN diagram', 'New draw.io diagram']) if (await offers(title)) offered.push(title.replace(/^New /, ''));
        equal(offered, ['Mermaid diagram', 'PlantUML diagram', 'Graphviz graph', 'D2 diagram', 'Structurizr workspace', 'DBML schema', 'OpenAPI description', 'AsyncAPI description', 'Compose file'], 'the kinds that New is offered of');
        await command('Start screen');
        await until(() => isOpen('modal-start'), 'the start screen');
        equal([...document.querySelectorAll('#start-kinds button')].map((b) => b.textContent), ['Mermaid', 'PlantUML', 'Graphviz', 'D2', 'OpenAPI', 'AsyncAPI', 'Structurizr', 'DBML', 'Compose'], 'the kinds that it offers an empty one of');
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
        equal(opening.first, { theme: 'light', screen: true, light: [true, true, true], backdrop: null, menus: 0 }, 'the window before the editor was set up');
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
        equal(opening.first, { theme: 'dark', screen: true, light: [false, false, false], backdrop: null, menus: 0 }, 'the window before the editor was set up');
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
