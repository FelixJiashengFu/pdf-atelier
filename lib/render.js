// Drives a local headless Chrome or Edge over the DevTools protocol. Chrome is the
// only engine here that does CJK autospace, named pages, margin boxes and PDF
// outlines, and it is already on nearly every machine.
//
// Supports:
//   - Single-shot engine.print(htmlPath, opts)
//   - Persistent per-document tab sessions (engine.openSession) that mutate TOC page
//     numbers and layout density CSS variables IN-PLACE without reloading Chrome
//   - Shared idle-reaped browser pooling (acquireEngine / releaseEngine / closeSharedEngines)
//     for multi-document batch rendering, watch mode, and long-running agent sessions.

import { spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const CANDIDATES = {
  win32: [
    `${process.env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['PROGRAMFILES(X86)']}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['PROGRAMFILES(X86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${process.env.PROGRAMFILES}\\Microsoft\\Edge\\Application\\msedge.exe`,
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  linux: [
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/snap/bin/chromium', '/usr/bin/microsoft-edge',
  ],
}

export function findBrowser(explicit) {
  const list = [explicit, process.env.DSH_ATELIER_CHROME, ...(CANDIDATES[process.platform] ?? CANDIDATES.linux)]
  const found = list.find(p => p && fs.existsSync(p))
  if (!found) {
    throw new Error('no Chrome, Edge or Chromium was found. Install one, or set the plugin config "chromePath" or the DSH_ATELIER_CHROME environment variable')
  }
  return found
}

const SETTLE_AND_CHECK_EXPR = `(async()=>{
  // Margin boxes are drawn only at print time. Load the corresponding
  // subsets now so system fonts cannot replace Chinese numerals with radicals.
  const label=getComputedStyle(document.documentElement).getPropertyValue('--label');
  const heads=[document.title,...Array.from(document.querySelectorAll('.chap-title'),h=>h.textContent)].join('');
  if(label) await document.fonts.load('7.4pt '+label,heads+'0123456789').catch(()=>null);
  await document.fonts.ready;
  await Promise.all([...document.images].map(i=>i.decode().catch(()=>null)));
  await document.fonts.ready;
  // Long titles and short paper can exhaust a nominally single-page
  // contents. Use the flowing variant whenever text reaches the art.
  const toc=document.querySelector('.toc');
  const art=toc?.querySelector(':scope > .toc-art');
  if(art){
    toc.dataset.hadSingle = toc.classList.contains('single') ? '1' : '0';
    if(toc.classList.contains('single') && toc.querySelector('ol').getBoundingClientRect().bottom>art.getBoundingClientRect().top){
      toc.classList.remove('single');
      art.style.display='none';
    }
  }
  const overflow=[...document.querySelectorAll('.sheet pre,.sheet table,.sheet svg.m,.sheet svg.chart,.sheet svg.diagram,.sheet img,.sheet .stats,.sheet .flow-strip,.sheet .kpi-grid')]
    .filter(e=>{
      if(e.closest('.size-wide,.size-full,.toc-art,.opener-band,.masthead,.backcover,.part,.opener-numeral,.fig-panel')) return false;
      const sheet=e.closest('.sheet');
      if(!sheet) return false;
      const limit=sheet.getBoundingClientRect().right-parseFloat(getComputedStyle(sheet).paddingRight);
      return e.getBoundingClientRect().right>limit+3;
    })
    .map(e=>(e.textContent||e.getAttribute('aria-label')||e.tagName).trim().slice(0,60));
  return {url:location.href,missing:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),overflow};
})()`

function recheckExpr() {
  return `(()=>{
    const toc=document.querySelector('.toc');
    const art=toc?.querySelector(':scope > .toc-art');
    if(art && toc.dataset.hadSingle==='1'){
      toc.classList.add('single');
      art.style.display='';
      if(toc.querySelector('ol').getBoundingClientRect().bottom>art.getBoundingClientRect().top){
        toc.classList.remove('single');
        art.style.display='none';
      }
    }
    const overflow=[...document.querySelectorAll('.sheet pre,.sheet table,.sheet svg.m,.sheet svg.chart,.sheet svg.diagram,.sheet img,.sheet .stats,.sheet .flow-strip,.sheet .kpi-grid')]
      .filter(e=>{
        if(e.closest('.size-wide,.size-full,.toc-art,.opener-band,.masthead,.backcover,.part,.opener-numeral,.fig-panel')) return false;
        const sheet=e.closest('.sheet');
        if(!sheet) return false;
        const limit=sheet.getBoundingClientRect().right-parseFloat(getComputedStyle(sheet).paddingRight);
        return e.getBoundingClientRect().right>limit+3;
      })
      .map(e=>(e.textContent||e.getAttribute('aria-label')||e.tagName).trim().slice(0,60));
    return {missing:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),overflow};
  })()`
}

class Cdp {
  constructor(ws, signal) {
    this.ws = ws
    this.signal = signal
    this.seq = 0
    this.pending = new Map()
    signal.addEventListener('abort', () => {
      for (const request of this.pending.values()) request.reject(signal.reason)
      this.pending.clear()
    }, { once: true })
    ws.addEventListener('message', event => {
      const msg = JSON.parse(event.data)
      const key = msg.id ?? `${msg.sessionId}:${msg.method}`
      const waiter = this.pending.get(key)
      if (!waiter) return
      if (msg.error) waiter.reject(new Error(`${waiter.method}: ${msg.error.message}`))
      else waiter.resolve(msg.result)
    })
  }

  async send(method, params = {}, sessionId) {
    this.signal.throwIfAborted()
    const id = ++this.seq
    const reply = Promise.withResolvers()
    this.pending.set(id, { ...reply, method })
    try {
      this.ws.send(JSON.stringify({ id, method, params, sessionId }))
      return await reply.promise
    } finally {
      this.pending.delete(id)
    }
  }

  // Both the event and the command can fail. Subscribe before navigating,
  // and stop waiting immediately if Chrome loads its own error page.
  async navigate(url, sessionId) {
    const key = `${sessionId}:Page.loadEventFired`
    const loaded = Promise.withResolvers()
    this.pending.set(key, loaded)
    try {
      await Promise.all([
        loaded.promise,
        this.send('Page.navigate', { url }, sessionId).then(({ errorText }) => {
          if (errorText) throw new Error(`Page.navigate: ${errorText}`)
        }),
      ])
    } finally {
      this.pending.delete(key)
    }
  }
}

/** A persistent tab inside a PdfEngine, allowing zero-reload multi-pass TOC & density updates. */
class PrintSession {
  constructor(engine, targetId, sessionId) {
    this.engine = engine
    this.targetId = targetId
    this.sessionId = sessionId
    this.closed = false
    this.lastInfo = { missing: [], overflow: [] }
  }

  async load(htmlPath, { timeoutMs = 120000 } = {}) {
    const { cdp } = this.engine
    const timer = setTimeout(() => this.engine.close(new Error(`PDF print timed out after ${timeoutMs} ms`)), timeoutMs)
    try {
      const url = pathToFileURL(htmlPath).href
      await cdp.navigate(url, this.sessionId)
      const settled = await cdp.send('Runtime.evaluate', {
        awaitPromise: true,
        returnByValue: true,
        expression: SETTLE_AND_CHECK_EXPR,
      }, this.sessionId)
      if (settled.exceptionDetails) {
        const detail = settled.exceptionDetails
        throw new Error(`layout check failed: ${detail.exception?.description ?? detail.text}`)
      }
      const info = settled.result?.value
      if (info?.url !== url) throw new Error('browser did not load the requested document')
      this.lastInfo = { missing: info.missing, overflow: info.overflow }
      return this.lastInfo
    } finally {
      clearTimeout(timer)
      this.engine.lifetime.signal.throwIfAborted()
    }
  }

  /** Mutate TOC page numbers (and optional LOF/LOT page numbers) in-place without reloading the page. */
  async patchPageNumbers(pages, { timeoutMs = 30000 } = {}) {
    const { cdp } = this.engine
    const timer = setTimeout(() => this.engine.close(new Error(`PDF print timed out after ${timeoutMs} ms`)), timeoutMs)
    try {
      const payload = JSON.stringify(pages ?? null)
      const expr = `(()=>{
        const map=${payload};
        for(const a of document.querySelectorAll('.toc a[href^="#"]')){
          const id=a.getAttribute('href').slice(1);
          const span=a.querySelector('.t-p');
          if(span) span.textContent=map && map[id]!=null ? String(map[id]) : '';
        }
        return ${recheckExpr()};
      })()`
      const res = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: expr }, this.sessionId)
      if (res.exceptionDetails) {
        const detail = res.exceptionDetails
        throw new Error(`TOC update failed: ${detail.exception?.description ?? detail.text}`)
      }
      this.lastInfo = res.result?.value ?? this.lastInfo
      return this.lastInfo
    } finally {
      clearTimeout(timer)
      this.engine.lifetime.signal.throwIfAborted()
    }
  }

  /** Mutate typography density CSS variables (--lh, --para) in-place without reloading the page. */
  async patchDensity(lineHeight, paraEm, pages = null, { timeoutMs = 30000 } = {}) {
    const { cdp } = this.engine
    const timer = setTimeout(() => this.engine.close(new Error(`PDF print timed out after ${timeoutMs} ms`)), timeoutMs)
    try {
      const payload = JSON.stringify(pages ?? null)
      const expr = `(()=>{
        const root=document.documentElement.style;
        root.setProperty('--lh', ${JSON.stringify(String(lineHeight))});
        root.setProperty('--para', ${JSON.stringify(paraEm + 'em')});
        const map=${payload};
        for(const a of document.querySelectorAll('.toc a[href^="#"]')){
          const id=a.getAttribute('href').slice(1);
          const span=a.querySelector('.t-p');
          if(span) span.textContent=map && map[id]!=null ? String(map[id]) : '';
        }
        return ${recheckExpr()};
      })()`
      const res = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: expr }, this.sessionId)
      if (res.exceptionDetails) {
        const detail = res.exceptionDetails
        throw new Error(`density update failed: ${detail.exception?.description ?? detail.text}`)
      }
      this.lastInfo = res.result?.value ?? this.lastInfo
      return this.lastInfo
    } finally {
      clearTimeout(timer)
      this.engine.lifetime.signal.throwIfAborted()
    }
  }

  async printPdf({ timeoutMs = 120000, tagged = true } = {}) {
    const { cdp } = this.engine
    const timer = setTimeout(() => this.engine.close(new Error(`PDF print timed out after ${timeoutMs} ms`)), timeoutMs)
    try {
      const printed = await cdp.send('Page.printToPDF', {
        printBackground: true,
        preferCSSPageSize: true,
        generateDocumentOutline: true,
        generateTaggedPDF: tagged,
        displayHeaderFooter: false,
      }, this.sessionId)
      const bytes = Buffer.from(printed.data ?? '', 'base64')
      if (bytes.subarray(0, 5).toString() !== '%PDF-' || !bytes.subarray(-128).toString().trimEnd().endsWith('%%EOF')) {
        throw new Error('browser returned invalid or truncated PDF data')
      }
      return { bytes, missing: this.lastInfo.missing, overflow: this.lastInfo.overflow }
    } finally {
      clearTimeout(timer)
      this.engine.lifetime.signal.throwIfAborted()
    }
  }

  async close() {
    if (this.closed) return
    this.closed = true
    if (!this.engine.lifetime.signal.aborted) {
      await this.engine.cdp.send('Target.closeTarget', { targetId: this.targetId }).catch(() => {})
    }
  }
}

/** One headless browser, reused for all the passes of a document (or across a batch). */
export class PdfEngine {
  lifetime = new AbortController()

  static async start({ chromePath, signal, timeoutMs = 30000 } = {}) {
    signal?.throwIfAborted()
    const engine = new PdfEngine()
    engine.executable = findBrowser(chromePath)
    engine.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-chrome-'))
    const abort = () => engine.close(signal.reason)
    const timer = setTimeout(() => engine.close(new Error(`browser startup timed out after ${timeoutMs} ms`)), timeoutMs)
    const lifetime = engine.lifetime.signal
    try {
      signal?.addEventListener('abort', abort, { once: true })
      engine.removeAbort = () => signal?.removeEventListener('abort', abort)
      engine.child = spawn(engine.executable, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
        '--disable-extensions', '--disable-background-networking', '--disable-sync', '--disable-component-update',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        '--disable-ipc-flooding-protection', '--disable-breakpad', '--disable-crash-reporter',
        '--metrics-recording-only', '--mute-audio', '--no-pings', '--disable-dev-shm-usage',
        '--allow-file-access-from-files', '--remote-debugging-port=0', `--user-data-dir=${engine.profile}`, 'about:blank',
      ], { stdio: 'ignore', windowsHide: true })
      engine.child.on('error', error => engine.close(error))
      engine.child.once('exit', (code, sig) => engine.close(new Error(`browser exited (${sig ?? code})`)))
      const portFile = path.join(engine.profile, 'DevToolsActivePort')
      let address
      while (!address) {
        if (fs.existsSync(portFile)) {
          address = /^(\d+)\r?\n(\/devtools\/browser\/[\w-]+)$/.exec(fs.readFileSync(portFile, 'utf8').trim())
          if (address) break
        }
        await delay(10, undefined, { signal: lifetime })
      }
      const ws = engine.ws = new WebSocket(`ws://127.0.0.1:${address[1]}${address[2]}`)
      ws.addEventListener('error', () => engine.close(new Error('browser connection error')))
      ws.addEventListener('close', () => engine.close(new Error('browser connection closed')))
      await once(ws, 'open', { signal: lifetime })
      lifetime.throwIfAborted()
      engine.cdp = new Cdp(ws, lifetime)
      return engine
    } catch (error) {
      await engine.close(error)
      throw lifetime.reason
    } finally {
      clearTimeout(timer)
    }
  }

  get alive() {
    return !this.lifetime.signal.aborted && !this.closing
  }

  /** Open a persistent tab session configured for print media and page width. */
  async openSession({ timeoutMs = 120000, pageWidthMm } = {}) {
    const { cdp } = this
    const timer = setTimeout(() => this.close(new Error(`PDF print timed out after ${timeoutMs} ms`)), timeoutMs)
    let target
    try {
      target = await cdp.send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
      const setup = [
        cdp.send('Page.enable', {}, sessionId),
        cdp.send('Runtime.enable', {}, sessionId),
        cdp.send('Emulation.setEmulatedMedia', { media: 'print' }, sessionId),
      ]
      if (pageWidthMm) {
        setup.push(cdp.send('Emulation.setDeviceMetricsOverride', {
          width: Math.floor(pageWidthMm * 96 / 25.4), height: 0, deviceScaleFactor: 1, mobile: false,
        }, sessionId))
      }
      await Promise.all(setup)
      return new PrintSession(this, target.targetId, sessionId)
    } catch (err) {
      if (target) await cdp.send('Target.closeTarget', { targetId: target.targetId }).catch(() => {})
      throw err
    } finally {
      clearTimeout(timer)
      this.lifetime.signal.throwIfAborted()
    }
  }

  /** One deadline covers target creation, navigation, layout, printing and teardown. */
  async print(htmlPath, { timeoutMs = 120000, pageWidthMm, tagged = true } = {}) {
    const deadline = Date.now() + timeoutMs
    const remaining = () => Math.max(10, deadline - Date.now())
    const session = await this.openSession({ timeoutMs: remaining(), pageWidthMm })
    try {
      await session.load(htmlPath, { timeoutMs: remaining() })
      return await session.printPdf({ timeoutMs: remaining(), tagged })
    } finally {
      await session.close()
    }
  }

  close(reason = new Error('browser closed')) {
    if (!this.closing) {
      this.closing = Promise.resolve().then(() => this.cleanup())
      this.lifetime.abort(reason)
    }
    return this.closing
  }

  async cleanup() {
    this.removeAbort?.()
    try { this.ws?.close() } catch { /* already gone */ }
    const child = this.child
    for (const sig of ['SIGTERM', 'SIGKILL']) {
      if (!child?.pid || child.exitCode !== null || child.signalCode !== null) break
      try {
        child.kill(sig)
        await once(child, 'exit', { signal: AbortSignal.timeout(3000) })
      } catch { /* escalated on timeout */ }
    }
    for (let i = 0; i < 6; i += 1) {
      try {
        fs.rmSync(this.profile, { recursive: true, force: true })
        return
      } catch {
        await delay(300)
      }
    }
  }
}

// --- Shared Idle-Reaped Browser Pool (for plugin sessions, batch & watch workflows) ---

const SHARED_ENGINES = new Map() // key -> { enginePromise, refs, timer, idleMs }

export async function acquireEngine({ chromePath, signal, timeoutMs = 30000, idleMs = 45000 } = {}) {
  signal?.throwIfAborted()
  const key = findBrowser(chromePath)
  let slot = SHARED_ENGINES.get(key)
  if (slot) {
    clearTimeout(slot.timer)
    slot.timer = null
    slot.refs += 1
    try {
      const engine = await slot.enginePromise
      if (engine.alive) return { engine, key }
    } catch { /* fall through to restart */ }
    SHARED_ENGINES.delete(key)
  }
  const enginePromise = PdfEngine.start({ chromePath: key, timeoutMs })
  slot = { enginePromise, refs: 1, timer: null, idleMs }
  SHARED_ENGINES.set(key, slot)
  try {
    const engine = await enginePromise
    if (signal?.aborted) {
      releaseEngine(key)
      signal.throwIfAborted()
    }
    return { engine, key }
  } catch (err) {
    SHARED_ENGINES.delete(key)
    throw err
  }
}

export function releaseEngine(key) {
  const slot = SHARED_ENGINES.get(key)
  if (!slot) return
  slot.refs = Math.max(0, slot.refs - 1)
  if (slot.refs === 0) {
    clearTimeout(slot.timer)
    slot.timer = setTimeout(() => {
      const current = SHARED_ENGINES.get(key)
      if (current === slot && current.refs === 0) {
        SHARED_ENGINES.delete(key)
        current.enginePromise.then(e => e.close()).catch(() => {})
      }
    }, slot.idleMs)
    slot.timer.unref?.()
  }
}

export async function closeSharedEngines() {
  const entries = [...SHARED_ENGINES.values()]
  SHARED_ENGINES.clear()
  await Promise.all(entries.map(slot => {
    clearTimeout(slot.timer)
    return slot.enginePromise.then(e => e.close()).catch(() => {})
  }))
}
