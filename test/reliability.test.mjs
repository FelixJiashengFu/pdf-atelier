import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { composeHtml, composePdf } from '../lib/compose.js'
import { apply } from '../lib/index.js'
import { parseFrontmatter } from '../lib/markdown.js'

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-check-')))
test.after(() => fs.rmSync(root, { recursive: true, force: true }))
const file = name => path.join(root, name)
const cli = (...args) => spawnSync(process.execPath, [path.resolve(import.meta.dirname, '../bin/pdf-atelier.mjs'), ...args], { cwd: root, encoding: 'utf8', timeout: 15000 })
const html = (body, opts) => composeHtml({ title: 'Demo', body, ...opts }, { root })

test('HTML and strict PDF both report lost references and malformed source before printing', async () => {
  const args = { charts: { spare: {} } }
  const body = 'Missing [^none].\n\n[[diagram:no]]\n\n~~~chart\nnull'
  const res = await html(body, args)
  for (const msg of ['none', 'diagram:no', 'unclosed', 'JSON object', 'chart:spare']) {
    assert.ok(res.warnings.some(w => w.includes(msg)), res.warnings.join('\n'))
  }
  assert.equal(res.elements.charts, 0)
  fs.writeFileSync(file('old.pdf'), 'existing')
  fs.writeFileSync(file('old.html'), 'existing')
  await assert.rejects(composePdf({ title: 'demo', path: 'old.pdf', body, strict: true, keep_html: true, ...args }, { root }), /diagram:no/)
  for (const ext of ['pdf', 'html']) assert.equal(fs.readFileSync(file('old.' + ext), 'utf8'), 'existing')
})

test('failed charts, diagrams and figures do not count as successful graphics', async () => {
  const res = await html('~~~chart\n{"type":"fake"}\n~~~\n~~~diagram\n{"type":"unknown"}\n~~~\n~~~figure\n[]\n~~~')
  assert.equal(res.elements.charts + res.elements.diagrams + res.elements.figures, 0)
  assert.ok(res.warnings.length >= 3)
})

test('only real prose outside code can define notes and promote headings', async () => {
  const body = ['# My title', '', 'Note [^a] and `[^a]`.', '', '[^a]: My note', '',
    '~~~~md', '[^a]: literal', '~~~', '# Heading sample', '~~~~', '', '## Part A', '## Part B'].join('\n')
  const { html: out, warnings } = await html(body, { title: undefined, doc_type: 'report' })
  assert.deepEqual(warnings, [])
  assert.match(out, /<code>\[\^a\]<\/code>/)
  assert.match(out, /<li id="fn1">My note<\/li>/)
  assert.match(out, /literal/)
  assert.match(out, /class="chap-title" id="c1">Part B/)
})

test('preserve distinct chapter titles, footnotes on intro-only decks and heading text ending in #', async () => {
  const report = await html('# Learn C#\n\nBody', { doc_type: 'report' })
  assert.match(report.html, /class="chap-title" id="c0">Learn C#/)
  const intro = await html('# Learn C#\n\nFirst [^a]\n\n[^a]: Test note', { title: undefined, doc_type: 'deck' })
  assert.match(intro.html, /<title>Learn C#<\/title>/)
  assert.match(intro.html, /<li id="fn1">Test note<\/li>/)
})

test('do not swallow paragraphs between a caption candidate and a later table', async () => {
  const res = await html('Table: not a caption\n\nKeep this paragraph.\n\nTable: Actual\n\n| A | B |\n|---|---|\n| x | y |')
  assert.match(res.html, /<p[^>]*>Table: not a caption<\/p>/)
  assert.match(res.html, /class="tbl-cap"[^>]*><span class="fig-n">Table 1<\/span>Actual<\/div>/)
})

test('matrix accepts separators, keeps extra sections and reports unexpected counts', async () => {
  const ok = await html(':::matrix\nA\n---\nB\n---\nC\n---\nD\n:::')
  assert.equal(ok.html.match(/class="mx-cell/g)?.length, 4)
  const bad = await html(':::matrix\n### A\n### B\n### C\n### D\n### Extra\nRemember me\n:::')
  assert.match(bad.html, /Remember me/)
  assert.match(bad.warnings.join(' '), /matrix/)
})

test('config from the tool schema applies and malformed options fail with the field name', async () => {
  fs.writeFileSync(file('custom.json'), '{"defaults":{"theme":"fern","columns":2}}')
  const defs = new Map()
  apply({ tools: { register: t => defs.set(t.name, t), get: k => defs.get(k) }, get() {}, effect() {} }, { workspaceRoot: root })
  assert.equal(defs.get('atelier_pdf').parameters.properties.config.type, 'string')
  assert.equal((await html('hello', { config: 'custom.json' })).theme, 'fern')
  assert.equal(defs.get('atelier_pdf').parameters.properties.strict.type, 'boolean')
  for (const [key, value] of Object.entries({ lang: 'xyz', page_size: 'constructor', toc: 'false', columns: 3, title: '  ', margins: null })) {
    await assert.rejects(html('hi', { [key]: value }), new RegExp(key))
  }
  assert.equal(parseFrontmatter('\uFEFF---\ntitle: Hello\n---\nWorld').meta.title, 'Hello')
  assert.throws(() => parseFrontmatter('---\ncolumns: whoops\n---\nBody'), /columns/)
  assert.throws(() => parseFrontmatter('---\ntoc: invalid\n---\nBody'), /toc/)
})

test('file URLs with spaces load and malformed paths produce warnings', async () => {
  fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/demo.png'), file('a b.png'))
  const res = await html('![fig](' + pathToFileURL(file('a b.png')).href + ')\n\n![bad](bad%zz.png)')
  assert.equal(res.elements.images, 1)
  assert.match(res.warnings.join(' '), /bad%zz/)
})

test('check runs the whole batch without printing or creating outputs, returning JSON and per-file status', () => {
  fs.mkdirSync(file('batch'))
  fs.writeFileSync(file('batch/a.md'), 'Missing title')
  fs.writeFileSync(file('batch/b.md'), '# Demo\n\n[[chart:missing]]')
  fs.writeFileSync(file('batch/c.md'), '# Good\n\nHello.')
  const res = cli('batch', '--check', '--json')
  assert.equal(res.status, 1)
  const reports = JSON.parse(res.stdout)
  assert.equal(reports.length, 3)
  assert.match(reports[0].error, /title/)
  assert.match(reports[1].warnings.join(' '), /chart:missing/)
  assert.equal(reports[2].ok, true)
  assert.deepEqual(fs.readdirSync(file('batch')), ['a.md', 'b.md', 'c.md'])
})

test('CLI catches typos, missing values, collisions and unsafe outputs before writing', () => {
  for (const dir of ['one', 'two']) {
    fs.mkdirSync(file(dir))
    fs.writeFileSync(file(dir + '/test.md'), '# Demo\n\nHello')
  }
  for (const [args, error] of [
    [['one', '--theem', 'x'], /unknown option/i],
    [['one', '--theme'], /value/i],
    [['one', '--palette', 'bad'], /palette/i],
    [['one/test.md', '-o', 'one/test.md'], /html/i],
    [['one', 'two', '-o', 'dist'], /collision/i],
    [['one/test.md', '-o', '../' + path.basename(root) + '-outside.html'], /inside the workspace/i],
  ]) {
    const res = cli('--html-only', ...args)
    assert.equal(res.status, 1, args.join(' '))
    assert.match(res.stderr, error)
  }
  assert.ok(!fs.existsSync(file('dist')))
  const res = cli('one', '--html-only', '-o', 'dist')
  assert.equal(res.status, 0, res.stderr)
  assert.ok(fs.existsSync(file('dist/test.html')))
})

test('cancelled renders and invalid secondary outputs preserve existing PDF files', async () => {
  fs.writeFileSync(file('saved.pdf'), 'existing')
  fs.mkdirSync(file('saved.html'))
  const args = { path: 'saved.pdf', title: 'Demo', body: 'Hi' }
  await assert.rejects(composePdf(args, { root, signal: AbortSignal.abort() }), /abort/i)
  await assert.rejects(composePdf({ ...args, keep_html: true }, { root }), /saved.html/)
  assert.equal(fs.readFileSync(file('saved.pdf'), 'utf8'), 'existing')
  assert.ok(!fs.readdirSync(root).some(f => f.endsWith('.tmp')))
})

test('the plugin can preflight without a browser or output path', async () => {
  const defs = new Map()
  apply({ tools: { register: t => defs.set(t.name, t), get: k => defs.get(k) }, get() {}, effect() {} }, { workspaceRoot: root })
  const check = defs.get('atelier_check')
  assert.ok(check)
  assert.ok(!check.parameters.properties.path)
  const before = fs.readdirSync(root)
  const report = await check.execute({ body: '# Title\n\nMissing [^note]' }, {})
  assert.equal(report.ok, false)
  assert.match(report.warnings.join(' '), /note/)
  assert.ok(!('html' in report))
  assert.deepEqual(fs.readdirSync(root), before)
})

test('deck diagrams stay with their title and extra slide pages are reported', async () => {
  const { starter } = await import('../lib/starters.js')
  const deck = starter('slate')
  const clean = await composePdf(deck, { root })
  assert.equal(clean.pages, deck.body.match(/^# /gm).length + 2)
  assert.deepEqual(clean.warnings, [])
  const overflow = await composePdf({ ...deck, body: '# Long slide\n\n' + 'Long slide paragraph. '.repeat(250) }, { root })
  assert.match(overflow.warnings.join(' '), /slide/)
})

test('a print-time warning also prevents strict output replacement', async () => {
  fs.writeFileSync(file('broken.png'), 'not an image')
  fs.writeFileSync(file('old-print.pdf'), 'old')
  const args = { path: 'old-print.pdf', strict: true, title: 'Review', body: 'Hello\n\n![Broken](broken.png)' }
  await assert.rejects(composePdf(args, { root }), /image failed to load/)
  assert.equal(fs.readFileSync(file('old-print.pdf'), 'utf8'), 'old')
})

test('the measurement exercise prints all three charts in four pages', async () => {
  const body_path = path.resolve(import.meta.dirname, '../examples/measurement.md')
  const report = await composePdf({ body_path, path: 'exercise.pdf', strict: true }, { root })
  assert.equal(report.pages, 4)
  assert.equal(report.elements.charts, 3)
  assert.deepEqual(report.warnings, [])
})

test('an invalid custom theme or defaults object cannot quietly use another design', async () => {
  for (const [bad, error] of [
    [{ defaults: [] }, /defaults/],
    [{ themes: { demo: { extends: 'misst' } } }, /extends/],
    [{ themes: { demo: { covers: ['unknown'] } } }, /covers/],
    [{ themes: { demo: { motif: 'nothing' } } }, /motif/],
    [{ themes: { demo: { font_preset: 'unknown' } } }, /font_preset/],
    [{ themes: { demo: { accent: 'badcolor' } } }, /accent/],
    [{ defaults: { palette: { typo: '#123' } } }, /typo/],
  ]) {
    fs.writeFileSync(file('bad.json'), JSON.stringify(bad))
    await assert.rejects(html('A note', { config: 'bad.json' }), error)
  }
})

test('an empty Markdown file cannot replace an existing document', async () => {
  fs.writeFileSync(file('empty.md'), '  \n')
  await assert.rejects(composeHtml({ title: 'Demo', body_path: 'empty.md' }, { root }), /empty.md/)
})

test('a symlink cannot redirect a preview or the sidecar outside the output folder', async t => {
  if (process.platform === 'win32') return t.skip('symlinks may require administrator rights')
  fs.writeFileSync(file('untouched.md'), 'original')
  fs.symlinkSync(file('untouched.md'), file('alias.html'))
  const args = { path: 'alias.pdf', keep_html: true, title: 'Demo', body: 'Hello' }
  await assert.rejects(composePdf(args, { root }), /symlink/)
  assert.equal(fs.readFileSync(file('untouched.md'), 'utf8'), 'original')
  assert.equal(fs.existsSync(file('alias.pdf')), false)
})

test('check reports missing inputs alongside valid ones and never dispatches init', () => {
  fs.writeFileSync(file('valid.md'), '# Ready\n\nContent')
  const missing = cli('missing-file.md', 'valid.md', '--check', '--json')
  assert.equal(missing.status, 1)
  const [bad, good] = JSON.parse(missing.stdout)
  assert.equal(bad.ok, false)
  assert.match(bad.error, /missing-file/)
  assert.equal(good.ok, true)
  assert.equal(cli('--check', '--json').status, 1)
  assert.equal(cli('--check', 'init', '--force').status, 1)
  assert.ok(!fs.existsSync(file('atelier.config.json')))
})

test('init refuses a dangling symlink even with --force', t => {
  if (process.platform === 'win32') return t.skip('symlinks may require administrator rights')
  fs.symlinkSync(file('do-not-create.json'), file('atelier.config.json'))
  t.after(() => fs.unlinkSync(file('atelier.config.json')))
  assert.equal(cli('init', '--force').status, 1)
  assert.equal(fs.existsSync(file('do-not-create.json')), false)
})

test('strict mode detects empty coverless reports, while a standalone chart is valid content', async () => {
  const opts = { doc_type: 'report', cover: false, strict: true }
  await assert.rejects(html('---\ntitle: Empty\n---\n', opts), /empty/)
  const chart = await html('~~~chart\n{"type":"bar","values":[3,4]}\n~~~', opts)
  assert.equal(chart.elements.charts, 1)
})
