import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { getDocumentProxy } from 'unpdf'
import { apply } from '../lib/index.js'
import { BINDINGS, COVERS } from '../lib/bindings.js'
import { EDITION_IDS, STARTER_IDS, starter } from '../lib/starters.js'
import { COLLECTIONS, MOTIFS, THEMES, recommendTheme, themeId } from '../lib/themes.js'

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-editions-')))
test.after(() => fs.rmSync(root, { recursive: true, force: true }))
const tools = new Map()
apply({ tools: { register: def => tools.set(def.name, def), get: name => tools.get(name) }, effect() {}, get() {} }, { workspaceRoot: root })
const browse = args => tools.get('atelier_themes').execute(args)
const render = args => tools.get('atelier_pdf').execute(args, {})

test('every font URL is packaged, including quoted WenKai subsets', () => {
  const base = path.resolve(import.meta.dirname, '../assets/fonts')
  const css = fs.readFileSync(path.join(base, 'fonts.css'), 'utf8')
  const urls = [...css.matchAll(/url\(['"]?([^'")]+)/g)].map(m => m[1])
  assert.ok(urls.some(url => url.includes('lxgwwenkai-regular')))
  for (const url of urls) assert.ok(fs.statSync(path.join(base, url)).size > 0, url)
})

test('the catalogue, tool schema, recommendations and starters stay in sync', async () => {
  const all = (await browse({})).themes
  assert.equal(all.length, 53)
  assert.equal(EDITION_IDS.length, 40)
  assert.equal(STARTER_IDS.length, 53)
  assert.equal(MOTIFS.length, 53)
  assert.deepEqual(COLLECTIONS, ['classic', 'study', 'arts', 'nature', 'work', 'life', 'present', 'research'])
  assert.deepEqual(tools.get('atelier_pdf').parameters.properties.cover_layout.enum, COVERS)
  assert.equal((await browse({ collection: 'classic' })).themes.length, 13)
  for (const col of ['study', 'arts', 'nature', 'work', 'life', 'research']) {
    assert.equal((await browse({ collection: col })).themes.length, 6, col)
  }
  assert.equal((await browse({ collection: 'present' })).themes.length, 4, 'present')
  for (const t of all) {
    assert.equal(themeId(t.name), t.id)
    assert.equal(themeId(t.english), t.id)
    assert.ok(t.covers.every(layout => COVERS.includes(layout)))
    const detail = await browse({ theme: t.name })
    assert.ok(detail.starter, `starter missing for ${t.id}`)
    assert.equal(detail.starter.theme, t.id)
    assert.ok(detail.starter.body.startsWith('# '), t.id)
    const view = tools.get('atelier_themes').output.render({}, detail)[0].text
    assert.ok(view.includes(detail.starter.title), t.id)
    if (t.collection !== 'classic') {
      assert.equal(recommendTheme({ title: THEMES[t.id].keys[0] })[0].theme, t.id)
    }
  }
  assert.equal((await browse({ brief: '湿地观鸟记录', collection: 'nature' })).recommended, 'reed')
  assert.equal((await browse({ brief: '核磁共振谱图', collection: 'study' })).recommended, 'spectrum')
  assert.equal((await browse({ brief: '安全审计与性能压测', collection: 'work' })).recommended, 'telemetry')
  assert.equal((await browse({ brief: '岩茶品鉴与咖啡杯测', collection: 'life' })).recommended, 'kiln')
  await assert.rejects(browse({ theme: 'constructor' }), /unknown theme/)
  await assert.rejects(browse({ theme: 'mist', collection: 'study' }), /No theme/)
})

test('all 10 bindings print on Letter with long bilingual titles, captions and artwork', async () => {
  const rendered = new Set()
  const title = '从原始观测到可复现的分析结果 · An illustrated notebook for the autumn seminar'
  for (const id of ['spectrum', 'crystal', 'folio', 'mist', 'silk', 'sonata', 'monolith', 'meridian', 'foundry', 'modula']) {
    const { starter: sample } = await browse({ theme: id })
    const report = await render({ ...sample, theme: THEMES[id].zh, title, author: 'Atelier', date: 'Autumn', page_size: 'Letter', keep_html: true })
    assert.deepEqual(report.warnings, [], id)
    assert.equal(report.theme, id)
    assert.equal(report.cover_layout, THEMES[id].covers[0])
    rendered.add(report.cover_layout)
    const html = fs.readFileSync(report.html_path, 'utf8')
    assert.ok(html.includes('class="opener-' + THEMES[id].chapter + '"'), id)
    const doc = await getDocumentProxy(new Uint8Array(fs.readFileSync(report.host_path)), { verbosity: 0 })
    try {
      for (const n of [1, 2]) {
        const text = (await (await doc.getPage(n)).getTextContent()).items.map(i => i.str).join('').replace(/\s+/g, '')
        const expected = n === 1 ? title : sample.body.split('\n')[0].slice(2)
        assert.ok(text.includes(expected.replace(/\s+/g, '')), id + ' ' + text.slice(0, 120))
        assert.doesNotMatch(text, /[⺀-⿟\uFFFD]/u)
        if (n === 1) assert.ok(text.includes('Autumn'), id)
      }
    } finally {
      await doc.loadingTask?.destroy?.()
    }
  }
  assert.deepEqual(rendered, new Set(Object.keys(BINDINGS)))
})

test('a cover override accepts local artwork, while a short article gets an inset masthead', async () => {
  fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/demo.png'), path.join(root, 'demo.png'))
  const report = await render({ ...starter('silk'), cover_image: 'demo.png', cover_layout: 'cameo', keep_html: true })
  assert.deepEqual(report.warnings, [])
  assert.match(fs.readFileSync(report.html_path, 'utf8'), /cover-cameo"><div class="plate"><img class="hero"/)
  const short = await render({ ...starter('mist'), doc_type: 'brief', body: '这是短文。', keep_html: true })
  assert.equal(short.pages, 1)
  assert.equal(short.cover_layout, 'masthead')
  assert.match(fs.readFileSync(short.html_path, 'utf8'), /<header class="mast-plate">/)
  await assert.rejects(render({ ...starter('fern'), cover_layout: 'missing' }), /cover_layout/)
})

test('every bundled starter passes source preflight, including its charts and formulas', async () => {
  for (const id of STARTER_IDS) {
    const { path, ...sample } = starter(id)
    const report = await tools.get('atelier_check').execute(sample, {})
    assert.deepEqual(report.warnings, [], id)
    assert.equal(report.theme, id)
    assert.equal(report.ok, true)
    for (const kind of ['figure', 'chart', 'diagram']) {
      const fences = sample.body.match(new RegExp('^(?:~~~|`{3})' + kind + '\\b', 'gm')) ?? []
      assert.equal(report.elements[kind + 's'], fences.length, id + ' ' + kind)
    }
  }
})

test('the gallery includes the editable starter and real artwork for every theme', () => {
  const repo = path.resolve(import.meta.dirname, '..')
  const gallery = fs.readFileSync(path.join(repo, 'TEMPLATES.md'), 'utf8')
  const samples = [...gallery.matchAll(/^```json\n([\s\S]*?)\n```/gm)].map(m => JSON.parse(m[1]))
  assert.equal(samples.length, STARTER_IDS.length)
  for (const id of STARTER_IDS) {
    const sample = samples.find(s => s.theme === id)
    assert.equal(sample.body, starter(id).body, id)
    assert.ok(gallery.includes('### ' + id + '\n'), id)
  }
  for (const [, image] of gallery.matchAll(/!\[.*?\]\((media\/editions\/[^)]+)\)/g)) {
    assert.ok(fs.statSync(path.join(repo, image)).size > 1000, image)
  }
})
