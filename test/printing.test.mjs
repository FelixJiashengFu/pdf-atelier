import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { getDocumentProxy } from 'unpdf'
import { composePdf } from '../lib/compose.js'
import { analysePdf, pageMap } from '../lib/inspect.js'
import { PdfEngine } from '../lib/render.js'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-print-test-'))
const html = path.join(root, '测试 #1.html')
fs.writeFileSync(html, '<!doctype html><meta charset="utf-8"><h1>One</h1><h2>Two</h2>')
test.after(() => fs.rmSync(root, { recursive: true, force: true }))

test('contents need unambiguous destinations in reading order', () => {
  const map = (a, b, ids = ['a', 'b']) => pageMap([{ page: a }, { page: b }], ids)
  assert.deepEqual(map(2, 2), { a: 2, b: 2 })
  for (const bad of [null, NaN, 0, -1, 1.1, '3']) assert.equal(map(1, bad), null)
  assert.equal(map(3, 2), null)
  assert.equal(map(2, 3, ['a', 'a']), null)
})

test('pre-cancelled work never launches Chrome or starts PDF parsing', async () => {
  const signal = AbortSignal.abort(new Error('cancelled by host'))
  await assert.rejects(PdfEngine.start({ signal }).then(e => e.close()), /cancelled by host/)
  await assert.rejects(analysePdf(new Uint8Array(0), { signal }), /cancelled by host/)
})

test('a failed navigation does not become a PDF of the browser error page', async () => {
  const engine = await PdfEngine.start()
  try {
    await assert.rejects(engine.print(path.join(root, 'absent.html')), /ERR_FILE_NOT_FOUND/)
    const pdf = await engine.print(html)
    const info = await analysePdf(pdf.bytes)
    assert.equal(info.pageCount, 1)
    assert.deepEqual(info.outline.map(h => h.page), [1, 1])
  } finally {
    await engine.close()
  }
})

// Drop exactly one protocol reply to simulate a hung renderer without hanging
// Chrome itself. The outer deadline catches regressions in promise settlement.
async function stalled(method, interrupt, expected) {
  const controller = new AbortController()
  const engine = await PdfEngine.start({ signal: controller.signal })
  let dropped = false
  let timer
  try {
    const send = engine.ws.send.bind(engine.ws)
    engine.ws.send = data => {
      if (JSON.parse(data).method !== method) return send(data)
      dropped = true
      interrupt?.(engine, controller)
    }
    const guard = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('unsettled command')), 4000)
    })
    await assert.rejects(Promise.race([
      engine.print(html, { timeoutMs: interrupt ? 10000 : 50 }), guard,
    ]), expected)
    assert.ok(dropped)
  } finally {
    clearTimeout(timer)
    await Promise.all([engine.close(), engine.close()])
    assert.equal(fs.existsSync(engine.profile), false)
  }
}

test('print timeout includes target creation', () => stalled('Target.createTarget', null, /timed out/i))

test('host abort rejects an outstanding PDF print', () =>
  stalled('Page.printToPDF', (_, controller) => controller.abort(new Error('host cancelled')), /host cancelled/))

test('unexpected disconnect rejects an outstanding navigation', () =>
  stalled('Page.navigate', engine => engine.ws.close(), /closed|disconnect/i))

test('browser startup has a separate deadline', async () => {
  await assert.rejects(PdfEngine.start({ timeoutMs: 1 }).then(e => e.close()), /timed out/i)
})

test('a truncated print response never reaches the caller as PDF bytes', async () => {
  const engine = await PdfEngine.start()
  try {
    const send = engine.ws.send.bind(engine.ws)
    engine.ws.send = data => {
      const { method, id } = JSON.parse(data)
      if (method !== 'Page.printToPDF') return send(data)
      const result = { data: Buffer.from('%PDF-1.4\n').toString('base64') }
      engine.ws.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ id, result }) }))
    }
    await assert.rejects(engine.print(html), /invalid|truncated/i)
  } finally {
    await engine.close()
  }
})

test('overflow checks use the requested paper width on every pass', async () => {
  const file = path.join(root, 'width.html')
  fs.writeFileSync(file, '<div class="sheet"><table style="width:650px"><tr><td>Wide</td></tr></table></div>')
  const engine = await PdfEngine.start()
  try {
    assert.deepEqual((await engine.print(file, { pageWidthMm: 148 })).overflow, ['Wide'])
    assert.deepEqual((await engine.print(file, { pageWidthMm: 254 })).overflow, [])
  } finally {
    await engine.close()
  }
})

test('short landscape pages keep every contents entry and its actual page number', async () => {
  const titles = Array.from({ length: 14 }, (_, i) => 'Item' + String(i + 1).padStart(2, '0'))
  const body = titles.map(title => '# ' + title + '\n\n' + 'Description. '.repeat(18)).join('\n\n')
  const result = await composePdf({
    path: 'landscape.pdf', title: 'Contents', lang: 'en', body, doc_type: 'report',
    cover: false, page_size: '16:9', toc: true, running_head: false,
  }, { root })
  const doc = await getDocumentProxy(new Uint8Array(fs.readFileSync(result.host_path)), { verbosity: 0 })
  try {
    const pages = []
    for (let n = 1; n <= doc.numPages; n += 1) {
      const { items } = await (await doc.getPage(n)).getTextContent()
      pages.push(items.map(i => i.str).join('').replace(/\s/g, ''))
    }
    const first = pages.findIndex(text => text.includes('Description'))
    assert.ok(first >= 2, 'the contents should span multiple pages')
    const contents = pages.slice(0, first).join('')
    for (const title of titles) {
      const actual = pages.findIndex((text, i) => i >= first && text.includes(title)) + 1
      assert.ok(actual > first, title)
      assert.ok(contents.includes(title + actual), title + ' should reference page ' + actual)
    }
  } finally {
    await doc.loadingTask.destroy()
  }
})
