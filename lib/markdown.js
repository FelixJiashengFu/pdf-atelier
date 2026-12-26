// Extended Markdown → themed HTML. Plain Markdown plus:
//   $inline$  $$display$$            MathJax, typeset as font-free outlines
//   ```chart / ```figure             declarative charts and geometry figures
//   [[figure:name size=wide]]        a figure from the `figures` argument
//   ![caption](path "wide")          auto-numbered figure with caption
//   :::callout key 标题 … :::        layout components (see COMPONENTS)
//   [^id] / [^id]: text              notes collected at the end of the document

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Marked } from 'marked'
import hljs from 'highlight.js/lib/common'
import { renderFigure, renderTex, scanDocument } from '@jaxzhou/dsh-mathmatic-symbol'
import { formatBibEntryHtml, formatShortCite } from './bib.js'
import { renderChart } from './charts.js'
import { renderDiagram } from './diagrams.js'
import { BASEDIR_RE, extractSection, hydrateChartSpec, parseDelimitedData, resolveInputFile, shiftHeadings, sliceLines } from './integrate.js'
import { renderQrSvg } from './qr.js'

const INLINE_OPEN = ''
const INLINE_CLOSE = ''
const FIG_MARK = 'F'
const TABLE_MARK = 'T'
const EQ_MARK = 'E'
const blockToken = i => `<!--atelier-block-${i}-->`
const BLOCK_RE = /<!--atelier-block-(\d+)-->/g
const INLINE_RE = /(\d+)/g

// Memoize MathJax SVG rendering across chapters, watch rebuilds, and batch jobs.
const MATH_CACHE = new Map()
const MATH_CACHE_MAX = 1024

function renderSparklineSvg(raw, tokens) {
  const vals = String(raw).split(/[\s,;]+/).map(Number).filter(Number.isFinite)
  if (vals.length < 2) return ''
  const W = 60
  const H = 16
  const pad = 2
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const span = (max - min) || 1
  const pts = vals.map((v, i) => [
    pad + (i / (vals.length - 1)) * (W - pad * 2),
    H - pad - ((v - min) / span) * (H - pad * 2),
  ])
  const d = 'M' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')
  const last = pts[pts.length - 1]
  const color = vals[vals.length - 1] >= vals[0] ? tokens.accent : tokens.accent2
  return `<svg class="spark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2" fill="${color}"/></svg>`
}

function parseLineSet(spec) {
  const set = new Set()
  if (!spec) return set
  for (const part of String(spec).split(',')) {
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part.trim())
    if (!m) continue
    const lo = Number(m[1])
    const hi = m[2] ? Number(m[2]) : lo
    for (let n = lo; n <= hi; n += 1) set.add(n)
  }
  return set
}

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// A shorter or different fence inside a code example is literal text.
const openFence = /^ {0,3}(`{3,}|~{3,})/
function closingFence(marker) {
  return new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}\\s*$')
}

export function mapProseLines(text, visit) {
  let close
  return text.split('\n').map((line, i) => {
    if (close) {
      if (close.test(line)) close = null
      return line
    }
    const marker = openFence.exec(line)
    if (!marker) return visit(line, i)
    close = closingFence(marker[1])
    return line
  }).join('\n')
}

/** Parse simple YAML frontmatter at the top of a Markdown file (including nested palette block). */
export function parseFrontmatter(raw) {
  const text = String(raw).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text)
  if (!match) return { meta: {}, body: text }
  const meta = {}
  const allowed = new Set([
    'title', 'subtitle', 'kicker', 'author', 'org', 'date', 'brief', 'theme', 'motif',
    'doc_type', 'cover_layout', 'cover_image', 'logo', 'page_size', 'lang', 'seal',
    'watermark', 'footer_note', 'page_numbers', 'abstract',
    'chapter_style', 'font_preset', 'margins', 'columns', 'running_head',
    'list_of_figures', 'list_of_tables', 'list_of_equations', 'strict', 'custom_css', 'config_path',
    'cover', 'back_cover', 'toc', 'number_chapters', 'font_scale',
    'bib', 'cite_style', 'version', 'status', 'doi', 'url', 'tags',
    'reading_time', 'cover_qr', 'fast',
  ])
  const paletteKeys = new Set(['accent', 'accent2', 'accent3', 'paper', 'ink', 'deep'])
  const boolKeys = new Set(['cover', 'back_cover', 'toc', 'number_chapters', 'list_of_figures', 'list_of_tables', 'list_of_equations', 'strict', 'reading_time', 'cover_qr', 'fast'])
  let blockKey = null
  const unquote = v => ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) ? v.slice(1, -1) : v
  for (const line of match[1].split('\n')) {
    if (blockKey && /^\s+([A-Za-z_][\w-]*)\s*:\s*(.*?)\s*$/.test(line)) {
      const m = /^\s+([A-Za-z_][\w-]*)\s*:\s*(.*?)\s*$/.exec(line)
      const pk = blockKey === 'palette' ? m[1].replace(/-/g, '_') : m[1]
      const pv = unquote(m[2])
      if (blockKey === 'palette' && paletteKeys.has(pk) && pv !== '') {
        meta.palette = meta.palette ?? {}
        meta.palette[pk] = pv
      } else if (blockKey === 'vars' && pv !== '') {
        meta.vars = meta.vars ?? {}
        meta.vars[pk] = pv
      }
      continue
    }
    blockKey = null
    const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*?)\s*$/.exec(line)
    if (!kv) continue
    const key = kv[1].replace(/-/g, '_')
    const val = unquote(kv[2])
    if ((key === 'palette' || key === 'vars') && val === '') {
      blockKey = key
      continue
    }
    if (!allowed.has(key)) continue
    if (boolKeys.has(key)) {
      if (/^(true|yes)$/i.test(val)) meta[key] = true
      else if (/^(false|no)$/i.test(val)) meta[key] = false
      else throw new Error('frontmatter "' + key + '" must be true or false')
    } else if (key === 'running_head') {
      if (/^(true|yes)$/i.test(val)) meta[key] = true
      else if (/^(false|no)$/i.test(val)) meta[key] = false
      else if (val !== '') meta[key] = val
    } else if (key === 'tags') {
      const cleaned = val.replace(/^\[|\]$/g, '')
      const list = cleaned.split(/[,，|·]/).map(s => unquote(s.trim())).filter(Boolean)
      if (list.length) meta.tags = list
    } else if (key === 'font_scale' || key === 'columns') {
      const n = Number(val)
      if (!val || !Number.isFinite(n)) throw new Error('frontmatter "' + key + '" must be numeric')
      meta[key] = n
    } else if (val !== '') {
      meta[key] = val
    }
  }
  return { meta, body: text.slice(match[0].length) }
}

const LABELS = {
  zh: {
    note: '注', tip: '提示', warn: '注意', key: '要点', example: '例', theorem: '定理', definition: '定义', proof: '证明', lemma: '引理', summary: '小结',
    corollary: '推论', proposition: '命题', remark: '注记', abstract: '摘要',
    pros: '优势', cons: '局限', tldr: '核心结论', before: '变更前', after: '变更后',
    figure: '图', table: '表', equation: '式', notes: '注释', bibliography: '参考文献',
    summaryRow: '汇总 / 均值',
  },
  en: {
    note: 'Note', tip: 'Tip', warn: 'Caution', key: 'Key point', example: 'Example', theorem: 'Theorem', definition: 'Definition', proof: 'Proof', lemma: 'Lemma', summary: 'Summary',
    corollary: 'Corollary', proposition: 'Proposition', remark: 'Remark', abstract: 'Abstract',
    pros: 'Strengths', cons: 'Trade-offs', tldr: 'Key Takeaways', before: 'Before', after: 'After',
    figure: 'Figure', table: 'Table', equation: 'Eq.', notes: 'Notes', bibliography: 'References',
    summaryRow: 'Summary / Avg',
  },
}
const CALLOUTS = new Set(['note', 'tip', 'warn', 'key', 'example', 'theorem', 'definition', 'proof', 'lemma', 'summary', 'corollary', 'proposition', 'remark', 'abstract'])

function parseAttrs(text) {
  const attrs = {}
  const rest = []
  const re = /([A-Za-z_][\w-]*)=(?:"([^"]*)"|'([^']*)'|(\S+))|"([^"]*)"|(\S+)/g
  let m
  while ((m = re.exec(text ?? '')) !== null) {
    if (m[1]) attrs[m[1]] = m[2] ?? m[3] ?? m[4]
    else rest.push(m[5] ?? m[6])
  }
  return { attrs, rest }
}

function sizeClass(value) {
  return ['wide', 'full', 'half', 'small', 'side'].includes(value) ? ` size-${value}` : ''
}

/** Substitute theme tokens and give undecorated curves the palette, so a spec written without colours still looks designed. */
function themeFigureSpec(spec, tokens) {
  const named = {
    accent: tokens.accent, accent2: tokens.accent2, accent3: tokens.accent3,
    ink: tokens.ink, muted: tokens.ink3, paper: tokens.paper, rule: tokens.rule,
  }
  const clone = JSON.parse(JSON.stringify(spec))
  const swap = (obj, key) => {
    if (typeof obj[key] === 'string' && named[obj[key]]) obj[key] = named[obj[key]]
  }
  if (Array.isArray(clone.elements)) {
    let cycle = 0
    for (const el of clone.elements) {
      swap(el, 'color')
      swap(el, 'fill')
      const stroked = ['curve', 'parametric', 'polar', 'vector', 'ray'].includes(el.type)
      if (stroked && el.color === undefined) {
        el.color = tokens.chart[cycle % 3]
        cycle += 1
      }
      if (el.type === 'polygon' && el.fill === undefined) el.fill = tokens.accent
      if (el.type === 'circle' && el.color === undefined) el.color = tokens.accent
      if (el.type === 'point' && el.color === undefined) el.color = tokens.ink
      if (el.type === 'angle' && el.color === undefined) el.color = tokens.accentText
    }
  }
  return clone
}

function themeFigureSvg(svg, tokens) {
  return svg
    .replace(/<svg([^>]*?)\swidth="[^"]*"/, '<svg$1')
    .replace(/<svg([^>]*?)\sheight="[^"]*"/, '<svg$1')
    .replaceAll('#1f2937', tokens.ink)
    .replaceAll('#94a3b8', tokens.ink3)
    .replaceAll('#e2e8f0', tokens.rule)
    .replaceAll('#0f172a', tokens.ink)
    .replaceAll('#ffffff', tokens.paper)
}

export class BodyRenderer {
  /**
   * @param options - { tokens, lang, figures, charts, diagrams, baseDirs, vars, bib, citeStyle }
   */
  constructor({ tokens, lang, figures = {}, charts = {}, diagrams = {}, baseDirs = [], vars = {}, bib = new Map(), citeStyle = 'numeric' }) {
    this.tokens = tokens
    this.lang = lang
    this.labels = LABELS[lang] ?? LABELS.en
    this.figures = figures
    this.charts = charts
    this.diagrams = diagrams
    this.baseDirs = [...baseDirs]
    this.activeDir = this.baseDirs[0] ?? process.cwd()
    this.vars = vars ?? {}
    this.bib = bib instanceof Map ? bib : new Map()
    this.citeStyle = citeStyle === 'author-year' ? 'author-year' : 'numeric'
    this.citations = new Map() // citeKey -> 1-based number in order of first citation
    this.hasExplicitBib = false
    this.dependencies = new Set()
    this.blocks = []
    this.inlines = []
    this.chapters = []
    this.parts = []
    this.warnings = []
    this.usedFigures = new Set()
    this.notes = new Map()
    this.noteRefs = new Map()
    this.headingSeq = 0
    this.nested = 0
    this.figureList = []
    this.tableList = []
    this.equationList = []
    this.refTargets = new Map() // userId -> { anchor, label }
    this.counts = { images: 0, figures: 0, charts: 0, diagrams: 0, components: 0, formulas: 0, tables: 0, code: 0, citations: 0 }
    this.marked = this.makeMarked()
  }

  warn(message) {
    if (!this.warnings.includes(message)) this.warnings.push(message)
  }

  candidateDirs() {
    const dirs = []
    if (this.activeDir) dirs.push(this.activeDir)
    for (const d of this.baseDirs) if (d && !dirs.includes(d)) dirs.push(d)
    return dirs
  }

  resolveFile(ref) {
    const found = resolveInputFile(ref, this.candidateDirs())
    if (found) this.dependencies.add(found)
    return found
  }

  registerDir(dir) {
    const idx = this.baseDirs.indexOf(dir)
    if (idx !== -1) return idx
    this.baseDirs.push(dir)
    return this.baseDirs.length - 1
  }

  makeMarked() {
    const self = this
    const marked = new Marked({ gfm: true, breaks: false })
    marked.use({
      renderer: {
        heading({ tokens, depth }) {
          let html = this.parser.parseInline(tokens)
          let customId = null
          html = html.replace(/\s*\{#([\w:-]+)\}\s*$/, (_, id) => {
            customId = id
            return ''
          })
          if (depth === 1 && self.nested === 0) {
            const cIdx = self.chapters.length
            self.chapters.push({ html, customId })
            if (customId) self.refTargets.set(customId, { anchor: `c${cIdx}`, label: html.replace(/<[^>]+>/g, '').trim() })
            return `<!--atelier-chapter-${cIdx}-->`
          }
          const level = self.nested > 0 ? Math.min(6, depth + 3) : depth
          self.headingSeq += 1
          const anchor = `s${self.headingSeq}`
          if (customId) self.refTargets.set(customId, { anchor, label: html.replace(/<[^>]+>/g, '').trim() })
          return `<h${level} id="${anchor}">${html}</h${level}>\n`
        },
        paragraph({ tokens }) {
          const meaningful = tokens.filter(t => !(t.type === 'text' && t.raw.trim() === '') && t.type !== 'br')
          if (meaningful.length > 0 && meaningful.every(t => t.type === 'image')) {
            return meaningful.length === 1 ? self.figureFromImage(meaningful[0]) : self.galleryFromImages(meaningful)
          }
          return `<p>${this.parser.parseInline(tokens)}</p>\n`
        },
        image({ href, text }) {
          const src = self.resolveImage(href)
          return src ? `<img class="inline" src="${esc(src)}" alt="${esc(text ?? '')}">` : ''
        },
        code({ text, lang }) {
          return self.codeBlock(text, (lang ?? '').trim().split(/\s+/)[0])
        },
        table(token) {
          self.counts.tables += 1
          const numeric = token.header.map((_, col) => {
            const cells = token.rows.map(row => row[col]?.text ?? '').filter(c => c.trim() !== '')
            const hits = cells.filter(c => /^[-+−~≈]?\s*[$¥€£]?\s*\d[\d,.]*\s*(%|‰|万|亿|k|m|b|x|倍|元|mg|g|kg|ml|mm|cm|nm|°C|K)?$/i.test(c.trim()))
            return cells.length > 0 && hits.length / cells.length >= 0.7
          })
          const cls = (i, align) => {
            const a = align ?? (numeric[i] ? 'right' : null)
            return a ? ` class="${a === 'right' ? 'num' : a === 'center' ? 'ctr' : ''}"` : ''
          }
          const head = token.header.map((c, i) => `<th${cls(i, c.align)}>${this.parser.parseInline(c.tokens)}</th>`).join('')
          const rows = token.rows.map(row => `<tr>${row.map((c, i) => `<td${cls(i, c.align)}>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`).join('\n')
          return `<div class="table-wrap${token.rows.length <= 12 ? ' keep' : ''}"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`
        },
        link({ href, tokens }) {
          return `<a href="${esc(href)}">${this.parser.parseInline(tokens)}</a>`
        },
        checkbox({ checked }) {
          return `<span class="chk${checked ? ' on' : ''}" aria-hidden="true">${checked ? '✓' : ''}</span>`
        },
      },
    })
    return marked
  }

  resolveImage(href) {
    if (/^data:image\//i.test(href)) return href
    if (/^https?:/i.test(href)) {
      this.warn(`remote image skipped (${href}): PDFs are built offline; save the file into the workspace and reference that path`)
      return null
    }
    let clean
    try {
      clean = /^file:/i.test(href) ? fileURLToPath(href) : decodeURI(href)
    } catch {
      this.warn('invalid image path: ' + href)
      return null
    }
    const candidates = path.isAbsolute(clean) ? [clean] : this.candidateDirs().map(dir => path.resolve(dir, clean))
    const found = candidates.find(p => fs.statSync(p, { throwIfNoEntry: false })?.isFile())
    if (!found) {
      this.warn(`image not found: ${href}`)
      return null
    }
    this.dependencies.add(found)
    return pathToFileURL(found).href
  }

  figureHtml(inner, caption, size, refId) {
    const dataAttr = refId ? ` data-ref="${esc(refId)}"` : ''
    const cap = caption
      ? `<figcaption${dataAttr}><span class="fig-n">${this.labels.figure} ${FIG_MARK}</span>${caption}</figcaption>`
      : (refId ? `<figcaption${dataAttr}><span class="fig-n">${this.labels.figure} ${FIG_MARK}</span></figcaption>` : '')
    return `<figure class="fig${sizeClass(size)}">${inner}${cap}</figure>`
  }

  figureFromImage(token) {
    const src = this.resolveImage(token.href)
    if (!src) return ''
    this.counts.images += 1
    let size
    let refId
    if (token.title) {
      for (const tok of token.title.trim().split(/\s+/)) {
        if (tok.startsWith('#')) refId = tok.slice(1)
        else if (['wide', 'full', 'half', 'small', 'side'].includes(tok)) size = tok
      }
    }
    const caption = token.text ? this.marked.parseInline(token.text) : ''
    return this.figureHtml(`<img src="${esc(src)}" alt="${esc(token.text ?? '')}">`, caption, size, refId)
  }

  galleryFromImages(tokens) {
    const items = tokens.map(t => {
      const src = this.resolveImage(t.href)
      if (!src) return ''
      this.counts.images += 1
      return `<div class="gal-item"><img src="${esc(src)}" alt="${esc(t.text ?? '')}">${t.text ? `<div class="gal-cap">${this.marked.parseInline(t.text)}</div>` : ''}</div>`
    })
    return `<div class="gallery n${Math.min(3, tokens.length)}">${items.join('')}</div>`
  }

  codeBlock(text, lang, opts = {}) {
    this.counts.code += 1
    let body = esc(text)
    if (lang && hljs.getLanguage(lang)) {
      try {
        body = hljs.highlight(text, { language: lang, ignoreIllegals: true }).value
      } catch { /* fall back to plain text */ }
    }
    const title = opts.title ? String(opts.title) : ''
    const hlSet = parseLineSet(opts.hl ?? opts.highlight)
    const showNumbers = opts.numbers === true || opts.numbers === 'true' || opts.numbers === '1'
    const startLine = Number(opts.startLine) || 1
    if (!title && !showNumbers && hlSet.size === 0) {
      const tag = lang ? `<span class="code-lang">${esc(lang)}</span>` : ''
      return `<pre class="code">${tag}<code>${body}</code></pre>\n`
    }
    const rawLines = body.split('\n')
    if (rawLines.length > 1 && rawLines[rawLines.length - 1] === '') rawLines.pop()
    const renderedLines = rawLines.map((ln, idx) => {
      const num = startLine + idx
      const hl = hlSet.has(num) ? ' hl' : ''
      const gutter = showNumbers ? `<span class="code-ln">${num}</span>` : ''
      return `<span class="code-row${hl}">${gutter}<span class="code-tx">${ln || ' '}</span></span>`
    }).join('')
    const header = title || lang
      ? `<div class="code-bar"><span class="code-title">${esc(title || lang)}</span>${title && lang ? `<span class="code-badge">${esc(lang)}</span>` : ''}</div>`
      : ''
    return `<div class="code-frame">${header}<pre class="code code-enhanced${showNumbers ? ' numbered' : ''}"><code>${renderedLines}</code></pre></div>\n`
  }

  stashBlock(html) {
    this.blocks.push(html)
    return `\n\n${blockToken(this.blocks.length - 1)}\n\n`
  }

  async mathSvg(tex, display) {
    this.counts.formulas += 1
    const cacheKey = `${display ? 'D' : 'I'}|${tex}`
    const hit = MATH_CACHE.get(cacheKey)
    if (hit) {
      if (hit.errored) this.warn(`LaTeX error in: ${tex.slice(0, 80)}`)
      return hit.svg
    }
    try {
      const r = await renderTex(tex, display)
      if (r.errored) this.warn(`LaTeX error in: ${tex.slice(0, 80)}`)
      const total = r.above + r.depth
      const svg = `<svg class="m" xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-r.above} ${r.width} ${total}" style="width:${(r.width / 1000).toFixed(3)}em;height:${(total / 1000).toFixed(3)}em;vertical-align:${(-r.depth / 1000).toFixed(3)}em" role="img" aria-label="${esc(tex)}">${r.inner}</svg>`
      if (MATH_CACHE.size >= MATH_CACHE_MAX) MATH_CACHE.delete(MATH_CACHE.keys().next().value)
      MATH_CACHE.set(cacheKey, { svg, errored: Boolean(r.errored) })
      return svg
    } catch (error) {
      this.warn(`LaTeX failed (${error.message}): ${tex.slice(0, 80)}`)
      return `<code>${esc(tex)}</code>`
    }
  }

  citeInline(rawKeys) {
    const keys = rawKeys.split(/[;,]\s*/).map(k => k.trim().replace(/^@/, '')).filter(Boolean)
    if (keys.length === 0) return ''
    const rendered = []
    for (const key of keys) {
      const entry = this.bib.get(key)
      if (!entry) {
        this.warn(`citation not found: @${key}`)
        rendered.push(`<span class="cite-miss">[?${esc(key)}]</span>`)
        continue
      }
      if (!this.citations.has(key)) this.citations.set(key, this.citations.size + 1)
      this.counts.citations += 1
      const num = this.citations.get(key)
      const label = this.citeStyle === 'author-year' ? formatShortCite(entry, this.lang) : String(num)
      rendered.push(`<a href="#bib-${esc(key)}">${esc(label)}</a>`)
    }
    const wrap = this.citeStyle === 'author-year'
      ? `(${rendered.join('; ')})`
      : `[${rendered.join(', ')}]`
    this.inlines.push(`<span class="cite">${wrap}</span>`)
    return INLINE_OPEN + (this.inlines.length - 1) + INLINE_CLOSE
  }

  /** Replace math, footnotes, citations, cross-refs, and micro-visuals; inline code stays untouched. */
  async prepInline(text) {
    const codes = []
    const guarded = text.replace(/(`+)[\s\S]*?\1/g, m => {
      codes.push(m)
      return `${codes.length - 1}`
    })
    const segments = scanDocument(guarded)
    // Render all math formulas in this chunk concurrently for speed.
    const mathResults = await Promise.all(segments.map(seg => {
      if (seg.kind === 'text' || seg.kind === 'figure') return null
      let tex = seg.tex
      let eqLabel = null
      if (seg.display) {
        tex = tex.replace(/\\label\{([^}]+)\}/, (_, id) => {
          eqLabel = id.trim()
          return ''
        }).trim()
      }
      return this.mathSvg(tex, seg.display).then(svg => ({ svg, eqLabel }))
    }))

    let out = ''
    for (let sIdx = 0; sIdx < segments.length; sIdx += 1) {
      const seg = segments[sIdx]
      if (seg.kind === 'text') {
        out += seg.text
          .replace(/(?<!\\)\[\^([^\]\s]+)\]/g, (m, id) => {
            if (!this.notes.has(id)) {
              this.warn('missing footnote ' + m)
              return m
            }
            if (!this.noteRefs.has(id)) this.noteRefs.set(id, this.noteRefs.size + 1)
            const n = this.noteRefs.get(id)
            this.inlines.push('<sup class="fnref"><a href="#fn' + n + '">' + n + '</a></sup>')
            return INLINE_OPEN + (this.inlines.length - 1) + INLINE_CLOSE
          })
          .replace(/\[@([^\]]+)\]/g, (_, keys) => this.citeInline(keys))
          .replace(/\[\[var:([\w.-]+)\]\]/g, (m, key) => {
            if (Object.hasOwn(this.vars, key)) return String(this.vars[key])
            this.warn(`undefined variable [[var:${key}]]`)
            return m
          })
          .replace(/\[\[ref:([\w:-]+)\]\]/g, (_, id) => {
            this.inlines.push(`<!--atelier-ref:${esc(id)}-->`)
            return INLINE_OPEN + (this.inlines.length - 1) + INLINE_CLOSE
          })
          .replace(/(?<![A-Za-z0-9_.-])@((?:fig|tbl|eq|sec):[\w-]+)/g, (_, id) => {
            this.inlines.push(`<!--atelier-ref:${esc(id)}-->`)
            return INLINE_OPEN + (this.inlines.length - 1) + INLINE_CLOSE
          })
          .replace(/\[\[(?:pill|badge):([^\]|\n]+?)(?:\|([\w-]+))?\]\]/g, (_, txt, tone) => {
            const cls = ['accent', 'accent2', 'accent3', 'deep', 'muted'].includes(tone) ? ` p-${tone}` : ''
            this.inlines.push(`<span class="pill${cls}">${esc(txt.trim())}</span>`)
            return INLINE_OPEN + (this.inlines.length - 1) + INLINE_CLOSE
          })
          .replace(/\[\[spark:([^\]]+)\]\]/g, (_, series) => {
            const svg = renderSparklineSvg(series, this.tokens)
            if (!svg) return ''
            this.inlines.push(svg)
            return INLINE_OPEN + (this.inlines.length - 1) + INLINE_CLOSE
          })
          .replace(/\[\[qr:([^\]]+)\]\]/g, (_, payload) => {
            try {
              const svg = renderQrSvg(payload.trim(), { fg: this.tokens.ink, bg: this.tokens.paper, className: 'qr-inline' })
              this.inlines.push(svg)
              return INLINE_OPEN + (this.inlines.length - 1) + INLINE_CLOSE
            } catch (err) {
              this.warn(`QR code failed: ${err.message}`)
              return ''
            }
          })
          .replace(/==([^=\n]+?)==/g, (_, inner) => `<mark>${inner}</mark>`)
          .replace(/\[\[kbd:([^\]\n]+?)\]\]/g, (_, key) => `<kbd>${esc(key.trim())}</kbd>`)
      } else if (seg.kind === 'figure') out += `[[figure:${seg.name}]]`
      else if (seg.display) {
        const res = mathResults[sIdx]
        if (res.eqLabel) {
          out += this.stashBlock(`<div class="eq eq-numbered" data-eq-ref="${esc(res.eqLabel)}"><div class="eq-body">${res.svg}</div><span class="eq-num">(${EQ_MARK})</span></div>`)
        } else {
          out += this.stashBlock(`<div class="eq">${res.svg}</div>`)
        }
      } else {
        this.inlines.push(mathResults[sIdx].svg)
        out += `${INLINE_OPEN}${this.inlines.length - 1}${INLINE_CLOSE}`
      }
    }
    return out.replace(/(\d+)/g, (_, i) => codes[+i])
  }

  async inline(text) {
    return this.marked.parseInline(await this.prepInline(text.trim()))
  }

  async nestedBlocks(text) {
    this.nested += 1
    try {
      return await this.render(text)
    } finally {
      this.nested -= 1
    }
  }

  async figureBlock(name, specRaw, attrs) {
    try {
      if (!specRaw || typeof specRaw !== 'object' || Array.isArray(specRaw)) throw new Error('figure spec must be a JSON object')
      const { caption: specCaption, size: specSize, id: specId, ...spec } = specRaw
      const rendered = await renderFigure(themeFigureSpec(spec, this.tokens), { background: 'transparent', padding: 8 })
      for (const w of rendered.warnings) this.warn(`figure ${name}: ${w}`)
      const caption = attrs.caption ?? specCaption
      const inner = `<div class="fig-svg" style="--w:${rendered.width}">${themeFigureSvg(rendered.svg, this.tokens)}</div>`
      const html = this.figureHtml(inner, caption ? await this.inline(caption) : '', attrs.size ?? specSize, attrs.id ?? specId)
      this.counts.figures += 1
      return html
    } catch (error) {
      this.warn(`figure ${name} failed: ${error.message}`)
      return ''
    }
  }

  async chartBlock(specRaw, attrs) {
    try {
      let working = specRaw
      const dataRef = working.src ?? working.data_file
      if (dataRef) {
        const resolved = this.resolveFile(dataRef)
        if (!resolved) throw new Error(`chart data file not found: ${dataRef}`)
        working = hydrateChartSpec(working, resolved)
      }
      const { caption: specCaption, size: specSize, id: specId, ...spec } = working
      const caption = attrs.caption ?? specCaption
      const html = this.figureHtml(renderChart(spec, this.tokens), caption ? await this.inline(caption) : '', attrs.size ?? specSize, attrs.id ?? specId)
      this.counts.charts += 1
      return html
    } catch (error) {
      this.warn(`chart failed: ${error.message}`)
      return ''
    }
  }

  async diagramBlock(specRaw, attrs) {
    try {
      const { caption: specCaption, size: specSize, id: specId, ...spec } = specRaw
      const caption = attrs.caption ?? specCaption
      const html = this.figureHtml(renderDiagram(spec, this.tokens), caption ? await this.inline(caption) : '', attrs.size ?? specSize, attrs.id ?? specId)
      this.counts.diagrams += 1
      return html
    } catch (error) {
      this.warn(`diagram failed: ${error.message}`)
      return ''
    }
  }

  parseJsonFence(text, kind) {
    try {
      const spec = JSON.parse(text)
      if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
        this.warn(kind + ' block must contain a JSON object')
        return null
      }
      return spec
    } catch (error) {
      this.warn(`\`\`\`${kind} block is not valid JSON: ${error.message}`)
      return null
    }
  }

  async items(text) {
    const rows = []
    for (const line of text.split('\n')) {
      const m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line)
      if (m) rows.push(await Promise.all(m[1].split(/\s+\|\s+/).map(cell => this.inline(cell))))
      else if (line.trim() !== '' && rows.length > 0) {
        const last = rows[rows.length - 1]
        last[last.length - 1] += ` ${await this.inline(line)}`
      }
    }
    return rows
  }

  async component(name, rest, attrs, inner) {
    this.counts.components += 1
    const label = t => `<div class="c-label">${t}</div>`
    const kind = CALLOUTS.has(name) ? name : (name === 'callout' ? (rest[0] && CALLOUTS.has(rest[0]) ? rest[0] : 'note') : null)
    if (kind) {
      const words = name === 'callout' && rest[0] === kind ? rest.slice(1) : rest
      const custom = (attrs.title ?? words.join(' ')).trim()
      const duplicate = custom.toLowerCase() === this.labels[kind].toLowerCase()
      const head = custom && !duplicate ? `${this.labels[kind]} · ${await this.inline(custom)}` : this.labels[kind]
      const bodyHtml = await this.nestedBlocks(inner)
      const tail = kind === 'proof' ? '<div class="qed" aria-label="QED">∎</div>' : ''
      return `<aside class="callout k-${kind}">${label(head)}${bodyHtml}${tail}</aside>`
    }
    switch (name) {
      case 'lead':
        return `<div class="lead">${await this.nestedBlocks(inner)}</div>`
      case 'quote': {
        const who = attrs.author ?? attrs.by ?? rest.join(' ')
        return `<blockquote class="pull"><div class="pull-text">${await this.nestedBlocks(inner)}</div>${who ? `<div class="pull-by">${await this.inline(who)}</div>` : ''}</blockquote>`
      }
      case 'stats': {
        const rows = await this.items(inner)
        const cells = rows.map(r => `<div class="stat"><div class="stat-v">${r[0] ?? ''}</div><div class="stat-l">${r[1] ?? ''}</div>${r[2] ? `<div class="stat-n">${r[2]}</div>` : ''}</div>`)
        // Headline numbers stay on one line: the whole row shrinks to fit its longest value.
        const widest = Math.max(0, ...rows.map(r => [...(r[0] ?? '').replace(/<svg[^]*?<\/svg>/g, 'xx').replace(/<[^>]+>/g, '')].reduce((sum, ch) => sum + (/[\u3400-\u9fff]/.test(ch) ? 1.8 : 1), 0)))
        const room = { 1: 30, 2: 13, 3: 8.5, 4: 5.8 }[Math.min(4, rows.length)] ?? 5.8
        const fit = widest > room ? ` style="--stat:${Math.max(13, Math.floor((25 * room) / widest))}pt"` : ''
        return `<div class="stats n${Math.min(4, rows.length)}"${fit}>${cells.join('')}</div>`
      }
      case 'timeline': {
        const rows = await this.items(inner)
        return `<ol class="timeline">${rows.map(r => `<li><div class="tl-t">${r[0] ?? ''}</div><div class="tl-b"><div class="tl-h">${r[1] ?? ''}</div>${r[2] ? `<div class="tl-d">${r[2]}</div>` : ''}</div></li>`).join('')}</ol>`
      }
      case 'steps': {
        const rows = await this.items(inner)
        return `<ol class="steps">${rows.map((r, i) => `<li><div class="st-n">${String(i + 1).padStart(2, '0')}</div><div class="st-b"><div class="st-h">${r[0] ?? ''}</div>${r[1] ? `<div class="st-d">${r[1]}</div>` : ''}</div></li>`).join('')}</ol>`
      }
      case 'glossary': {
        const rows = await this.items(inner)
        return `<dl class="glossary">${rows.map(r => `<div><dt>${r[0] ?? ''}</dt><dd>${r[1] ?? ''}</dd></div>`).join('')}</dl>`
      }
      case 'kv':
      case 'meta': {
        const rows = await this.items(inner)
        const cols = Number(attrs.cols) || (rows.length <= 2 ? rows.length || 1 : rows.length === 3 ? 3 : 2)
        return `<dl class="kv n${Math.min(4, Math.max(1, cols))}">${rows.map(r => `<div><dt>${r[0] ?? ''}</dt><dd>${r[1] ?? ''}</dd></div>`).join('')}</dl>`
      }
      case 'checklist': {
        const rows = []
        for (const line of inner.split('\n')) {
          const m = /^\s*[-*+]\s+(?:\[([ xX✓])\]\s+)?(.*)$/.exec(line)
          if (!m) continue
          const done = !!(m[1] && m[1] !== ' ')
          const cells = await Promise.all(m[2].split(/\s+\|\s+/).map(c => this.inline(c)))
          rows.push(`<li class="${done ? 'done' : 'todo'}"><span class="chk${done ? ' on' : ''}" aria-hidden="true">${done ? '✓' : ''}</span><div class="cl-b"><div class="cl-h">${cells[0] ?? ''}</div>${cells[1] ? `<div class="cl-d">${cells[1]}</div>` : ''}</div></li>`)
        }
        return `<ul class="checklist">${rows.join('')}</ul>`
      }
      case 'bars':
      case 'progress': {
        const rawRows = []
        for (const line of inner.split('\n')) {
          const m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line)
          if (m) rawRows.push(m[1].split(/\s+\|\s+/))
        }
        const rows = await Promise.all(rawRows.map(async r => {
          const rawVal = (r[1] ?? '0').trim()
          let pct = 0
          const frac = /^([\d.]+)\s*\/\s*([\d.]+)$/.exec(rawVal)
          if (frac && +frac[2] > 0) pct = (+frac[1] / +frac[2]) * 100
          else pct = parseFloat(rawVal) || 0
          pct = Math.max(0, Math.min(100, pct))
          const lbl = await this.inline(r[0] ?? '')
          const note = r[2] ? `<div class="bar-n">${await this.inline(r[2])}</div>` : ''
          return `<div class="bar-row"><div class="bar-head"><span class="bar-l">${lbl}</span><span class="bar-v">${esc(rawVal)}</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>${note}</div>`
        }))
        return `<div class="bars">${rows.join('')}</div>`
      }
      case 'proscons': {
        const headerText = rest.join(' ')
        const splitHead = headerText.includes('|') ? headerText.split('|').map(s => s.trim()) : []
        const prosTitle = attrs.pros ?? splitHead[0] ?? this.labels.pros
        const consTitle = attrs.cons ?? splitHead[1] ?? this.labels.cons
        const pros = []
        const cons = []
        if (/^\s*(?:---|\+\+\+)\s*$/m.test(inner)) {
          const [left, right] = inner.split(/^\s*(?:---|\+\+\+)\s*$/m)
          for (const line of (left ?? '').split('\n')) {
            const m = /^\s*[-+*]\s+(.*)$/.exec(line)
            if (m) pros.push(await this.inline(m[1]))
          }
          for (const line of (right ?? '').split('\n')) {
            const m = /^\s*[-+*]\s+(.*)$/.exec(line)
            if (m) cons.push(await this.inline(m[1]))
          }
        } else {
          for (const line of inner.split('\n')) {
            const pm = /^\s*\+\s+(.*)$/.exec(line)
            const cm = /^\s*-\s+(.*)$/.exec(line)
            if (pm) pros.push(await this.inline(pm[1]))
            else if (cm) cons.push(await this.inline(cm[1]))
          }
        }
        return `<div class="proscons"><div class="pc-col pc-pro"><div class="pc-h">${await this.inline(prosTitle)}</div><ul>${pros.map(p => `<li>${p}</li>`).join('')}</ul></div><div class="pc-col pc-con"><div class="pc-h">${await this.inline(consTitle)}</div><ul>${cons.map(c => `<li>${c}</li>`).join('')}</ul></div></div>`
      }
      case 'badges':
      case 'tags': {
        const raw = inner.split('\n').flatMap(l => l.replace(/^\s*[-*+]\s+/, '').split(/\s*[·|,、]\s*/)).map(s => s.trim()).filter(Boolean)
        const pills = await Promise.all(raw.map(async t => `<span class="badge">${await this.inline(t)}</span>`))
        return `<div class="badges">${pills.join('')}</div>`
      }
      case 'flow': {
        const rows = await this.items(inner)
        const steps = rows.map((r, i) => `<div class="fl-step"><div class="fl-n">${String(i + 1).padStart(2, '0')}</div><div class="fl-h">${r[0] ?? ''}</div>${r[1] ? `<div class="fl-d">${r[1]}</div>` : ''}</div>`)
        return `<div class="flow-strip n${Math.min(5, Math.max(2, rows.length))}">${steps.join('')}</div>`
      }
      case 'qa':
      case 'dialogue': {
        const rows = await this.items(inner)
        const items = rows.map(r => {
          const tag = r[0] ?? ''
          const plainTag = tag.replace(/<[^>]+>/g, '').trim()
          const isQ = /^(q|question|问|提问)/i.test(plainTag)
          return `<div class="qa-row ${isQ ? 'qa-q' : 'qa-a'}"><div class="qa-tag">${tag}</div><div class="qa-body">${r[1] ?? ''}</div></div>`
        })
        return `<div class="qa">${items.join('')}</div>`
      }
      case 'cards': {
        const sections = inner.split(/^(?=#{1,4}\s)/m).filter(s => s.trim() !== '')
        const cards = await Promise.all(sections.map(async s => {
          const m = /^#{1,4}\s+(.*)\n?([\s\S]*)$/.exec(s)
          return m
            ? `<div class="card"><div class="card-h">${await this.inline(m[1])}</div>${await this.nestedBlocks(m[2])}</div>`
            : `<div class="card">${await this.nestedBlocks(s)}</div>`
        }))
        return `<div class="cards n${attrs.cols ?? Math.min(3, Math.max(2, cards.length === 4 ? 2 : cards.length))}">${cards.join('')}</div>`
      }
      case 'columns':
      case 'compare': {
        const parts = inner.split(/^\s*(?:---|\+\+\+)\s*$/m)
        const cols = await Promise.all(parts.map(p => this.nestedBlocks(p)))
        return `<div class="${name} n${Math.min(3, cols.length)}">${cols.map(c => `<div class="col">${c}</div>`).join('')}</div>`
      }
      case 'aside':
        return `<aside class="margin">${attrs.title ? label(await this.inline(attrs.title)) : ''}${await this.nestedBlocks(inner)}</aside>`
      case 'refs':
      case 'references': {
        const rows = []
        for (const line of inner.split('\n')) {
          const m = /^\s*(?:[-*+]|\d+[.)]|\[\d+\])\s+(.*)$/.exec(line)
          if (m) rows.push(await this.inline(m[1]))
          else if (line.trim() !== '' && rows.length > 0) rows[rows.length - 1] += ` ${await this.inline(line)}`
        }
        const title = (attrs.title ?? rest.join(' ')).trim()
        const head = title ? `<div class="refs-h">${await this.inline(title)}</div>` : ''
        return `<div class="refs">${head}<ol>${rows.map(r => `<li>${r}</li>`).join('')}</ol></div>`
      }
      case 'pricing':
      case 'tiers': {
        const sections = inner.split(/^(?=#{1,4}\s)/m).filter(s => s.trim() !== '')
        const tiers = await Promise.all(sections.map(async s => {
          const m = /^#{1,4}\s+(.*)\n?([\s\S]*)$/.exec(s)
          if (!m) return `<div class="tier">${await this.nestedBlocks(s)}</div>`
          const parts = m[1].split(/\s*\|\s*/)
          const nameHtml = await this.inline(parts[0] ?? '')
          const priceHtml = parts[1] ? await this.inline(parts[1]) : ''
          const tagRaw = (parts[2] ?? '').trim()
          const featured = /^(recommended|featured|popular|推荐|主推)$/i.test(tagRaw)
          const tagHtml = tagRaw ? `<div class="tier-tag">${featured ? (this.lang === 'zh' ? '推荐' : 'Recommended') : await this.inline(tagRaw)}</div>` : ''
          return `<div class="tier${featured ? ' featured' : ''}">${tagHtml}<div class="tier-name">${nameHtml}</div>${priceHtml ? `<div class="tier-price">${priceHtml}</div>` : ''}<div class="tier-body">${await this.nestedBlocks(m[2])}</div></div>`
        }))
        return `<div class="pricing n${Math.min(4, Math.max(2, tiers.length))}">${tiers.join('')}</div>`
      }
      case 'signature': {
        const rows = await this.items(inner)
        const cells = rows.map(r => `<div class="sig-cell"><div class="sig-role">${r[0] ?? ''}</div><div class="sig-line"></div><div class="sig-name">${r[1] ?? ''}</div>${r[2] ? `<div class="sig-date">${r[2]}</div>` : ''}</div>`)
        return `<div class="signature n${Math.min(3, Math.max(1, rows.length))}">${cells.join('')}</div>`
      }
      case 'matrix': {
        const sections = inner.split(/^(?=#{1,4}\s)/m).filter(s => s.trim() !== '')
        const quadrants = /^\s*(?:---|\+\+\+)\s*$/m.test(inner)
          ? inner.split(/^\s*(?:---|\+\+\+)\s*$/m).map(x => x.trim())
          : sections
        if (quadrants.length !== 4) this.warn(':::matrix expects four sections, got ' + quadrants.length)
        const cells = await Promise.all(quadrants.map(async (s, idx) => {
          const m = /^#{1,4}\s+(.*)\n?([\s\S]*)$/.exec(s)
          const head = m ? `<div class="mx-h"><span class="mx-i">0${idx + 1}</span>${await this.inline(m[1])}</div>` : ''
          const body = m ? await this.nestedBlocks(m[2]) : await this.nestedBlocks(s)
          return `<div class="mx-cell q${idx + 1}">${head}${body}</div>`
        }))
        return `<div class="matrix">${cells.join('')}</div>`
      }
      case 'table': {
        const src = attrs.src ?? attrs.file
        let rawText = inner
        let filename = src ?? ''
        if (src) {
          const resolved = this.resolveFile(src)
          if (!resolved) {
            this.warn(`table data file not found: ${src}`)
            return ''
          }
          rawText = fs.readFileSync(resolved, 'utf8')
          filename = resolved
        }
        let parsed
        try {
          parsed = parseDelimitedData(rawText, filename)
        } catch (err) {
          this.warn(`table data parse failed: ${err.message}`)
          return ''
        }
        let { headers, rows } = parsed
        if (headers.length === 0) return ''
        if (attrs.columns) {
          const wanted = attrs.columns.split(/[,|]/).map(s => s.trim()).filter(Boolean)
          const indices = wanted.map(w => headers.findIndex(h => h === w || h.toLowerCase() === w.toLowerCase())).filter(i => i >= 0)
          if (indices.length > 0) {
            headers = indices.map(i => headers[i])
            rows = rows.map(r => indices.map(i => r[i] ?? ''))
          }
        }
        if (attrs.sort) {
          const [colRaw, dirRaw] = String(attrs.sort).split(':')
          const idx = headers.findIndex(h => h === colRaw.trim() || h.toLowerCase() === colRaw.trim().toLowerCase())
          if (idx >= 0) {
            const desc = /^desc$/i.test(dirRaw ?? '')
            rows = [...rows].sort((a, b) => {
              const na = Number(String(a[idx] ?? '').replace(/[,%]/g, ''))
              const nb = Number(String(b[idx] ?? '').replace(/[,%]/g, ''))
              const cmp = Number.isFinite(na) && Number.isFinite(nb)
                ? na - nb
                : String(a[idx] ?? '').localeCompare(String(b[idx] ?? ''))
              return desc ? -cmp : cmp
            })
          }
        }
        const limit = Number(attrs.limit)
        if (Number.isInteger(limit) && limit > 0) rows = rows.slice(0, limit)
        this.counts.tables += 1
        const numeric = headers.map((_, col) => {
          const cells = rows.map(r => r[col] ?? '').filter(c => String(c).trim() !== '')
          const hits = cells.filter(c => /^[-+−~≈]?\s*[$¥€£]?\s*\d[\d,.]*\s*(%|‰|万|亿|k|m|b|x|倍|元|ms|s|mg|g|kg|ml|mm|cm|nm|°C|K)?$/i.test(String(c).trim()))
          return cells.length > 0 && hits.length / cells.length >= 0.7
        })
        const headHtml = await Promise.all(headers.map(async (h, i) => `<th${numeric[i] ? ' class="num"' : ''}>${await this.inline(h)}</th>`))
        const bodyRows = await Promise.all(rows.map(async r => {
          const tds = await Promise.all(headers.map(async (_, i) => `<td${numeric[i] ? ' class="num"' : ''}>${await this.inline(r[i] ?? '')}</td>`))
          return `<tr>${tds.join('')}</tr>`
        }))
        let footHtml = ''
        if (attrs.summary === 'true' || attrs.summary === '1' || rest.includes('summary')) {
          const mode = /^sum|total$/i.test(attrs.summary_mode ?? '') ? 'sum' : 'mean'
          const fCells = headers.map((_, i) => {
            if (i === 0) return `<td><strong>${esc(this.labels.summaryRow)}</strong></td>`
            if (!numeric[i]) return '<td></td>'
            const nums = rows.map(r => Number(String(r[i] ?? '').replace(/[,$¥€£%]/g, '').trim())).filter(Number.isFinite)
            if (!nums.length) return '<td class="num"></td>'
            const val = mode === 'sum' ? nums.reduce((a, b) => a + b, 0) : nums.reduce((a, b) => a + b, 0) / nums.length
            return `<td class="num"><strong>${Number.isInteger(val) ? val : +val.toFixed(2)}</strong></td>`
          })
          footHtml = `<tfoot><tr class="tbl-sum">${fCells.join('')}</tr></tfoot>`
        }
        const caption = (attrs.caption ?? rest.filter(w => w !== 'summary').join(' ')).trim()
        const refAttr = attrs.id ? ` data-ref="${esc(attrs.id)}"` : ''
        const capHtml = caption || attrs.id
          ? `<div class="tbl-cap"${refAttr}><span class="fig-n">${this.labels.table} ${TABLE_MARK}</span>${caption ? await this.inline(caption) : ''}</div>`
          : ''
        return `<div class="table-wrap${rows.length <= 14 ? ' keep' : ''}">${capHtml}<table><thead><tr>${headHtml.join('')}</tr></thead><tbody>${bodyRows.join('\n')}</tbody>${footHtml}</table></div>`
      }
      case 'hero':
      case 'banner': {
        const tone = ['deep', 'accent', 'panel'].includes(attrs.tone) ? attrs.tone : 'deep'
        const kicker = attrs.kicker ? `<div class="hero-k">${await this.inline(attrs.kicker)}</div>` : ''
        const title = (attrs.title ?? rest.join(' ')).trim()
        const head = title ? `<div class="hero-t">${await this.inline(title)}</div>` : ''
        const bodyHtml = inner.trim() ? `<div class="hero-b">${await this.nestedBlocks(inner)}</div>` : ''
        return `<section class="hero-box t-${tone}">${kicker}${head}${bodyHtml}</section>`
      }
      case 'kpi': {
        const rawRows = []
        for (const line of inner.split('\n')) {
          const m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line)
          if (m) rawRows.push(m[1].split(/\s+\|\s+/))
        }
        const cards = await Promise.all(rawRows.map(async r => {
          const val = await this.inline(r[0] ?? '')
          const lbl = await this.inline(r[1] ?? '')
          const deltaRaw = (r[2] ?? '').trim()
          let deltaHtml = ''
          if (deltaRaw) {
            const up = /^\+|↑|▲/.test(deltaRaw)
            const down = /^[-−]|↓|▼/.test(deltaRaw)
            deltaHtml = `<span class="kpi-d${up ? ' up' : down ? ' down' : ''}">${esc(deltaRaw)}</span>`
          }
          const sparkSvg = r[3] ? `<div class="kpi-sp">${renderSparklineSvg(r[3], this.tokens)}</div>` : ''
          return `<div class="kpi-card"><div class="kpi-top"><div class="kpi-l">${lbl}</div>${deltaHtml}</div><div class="kpi-v">${val}</div>${sparkSvg}</div>`
        }))
        const cols = Number(attrs.cols) || Math.min(4, Math.max(2, cards.length === 4 ? 2 : cards.length))
        return `<div class="kpi-grid n${Math.min(4, Math.max(1, cols))}">${cards.join('')}</div>`
      }
      case 'equation': {
        const lines = inner.split('\n')
        const mathLines = []
        const symLines = []
        let inLegend = false
        for (const l of lines) {
          if (/^\s*[-*+]\s+.+\s+\|\s+/.test(l)) { inLegend = true; symLines.push(l) }
          else if (inLegend && l.trim() !== '') symLines.push(l)
          else if (!inLegend) mathLines.push(l)
        }
        const tex = mathLines.join('\n').trim().replace(/^\$\$\s*|\s*\$\$$/g, '').trim()
        const svg = tex ? await this.mathSvg(tex, true) : ''
        const eqId = attrs.id ?? rest[0] ?? ''
        const dataAttr = eqId ? ` data-eq-ref="${esc(eqId)}"` : ''
        let legendHtml = ''
        if (symLines.length > 0) {
          const rows = await this.items(symLines.join('\n'))
          legendHtml = `<dl class="eq-legend">${rows.map(r => `<div><dt>${r[0] ?? ''}</dt><dd>${r[1] ?? ''}</dd></div>`).join('')}</dl>`
        }
        return `<div class="eq-box"><div class="eq eq-numbered"${dataAttr}><div class="eq-body">${svg}</div><span class="eq-num">(${EQ_MARK})</span></div>${legendHtml}</div>`
      }
      case 'diff': {
        const beforeTitle = attrs.before ?? this.labels.before
        const afterTitle = attrs.after ?? this.labels.after
        if (/^\s*(?:---|\+\+\+)\s*$/m.test(inner)) {
          const [left, right] = inner.split(/^\s*(?:---|\+\+\+)\s*$/m)
          const lHtml = await this.nestedBlocks(left ?? '')
          const rHtml = await this.nestedBlocks(right ?? '')
          return `<div class="diff-split"><div class="diff-col diff-del"><div class="diff-h">${await this.inline(beforeTitle)}</div>${lHtml}</div><div class="diff-col diff-add"><div class="diff-h">${await this.inline(afterTitle)}</div>${rHtml}</div></div>`
        }
        const rows = inner.split('\n').filter(l => l.trim() !== '').map(l => {
          if (/^\s*\+\s?/.test(l)) return `<div class="diff-ln add"><span class="diff-s">+</span><span>${esc(l.replace(/^\s*\+\s?/, ''))}</span></div>`
          if (/^\s*-\s?/.test(l)) return `<div class="diff-ln del"><span class="diff-s">−</span><span>${esc(l.replace(/^\s*-\s?/, ''))}</span></div>`
          return `<div class="diff-ln ctx"><span class="diff-s"> </span><span>${esc(l)}</span></div>`
        })
        return `<div class="diff-unified">${rows.join('')}</div>`
      }
      case 'api':
      case 'protocol': {
        const badge = (attrs.method ?? attrs.protocol ?? rest[0] ?? 'SPEC').toUpperCase()
        const endpoint = attrs.path ?? attrs.title ?? rest.slice(1).join(' ')
        const status = attrs.status ? `<span class="api-st">${esc(attrs.status)}</span>` : ''
        const rows = await this.items(inner)
        const table = rows.length > 0
          ? `<div class="api-rows">${rows.map(r => `<div class="api-row"><span class="api-k">${r[0] ?? ''}</span>${r[1] ? `<span class="api-type">${r[1]}</span>` : ''}<span class="api-d">${r[2] ?? (r[1] && r.length === 2 ? '' : '')}</span></div>`).join('')}</div>`
          : `<div class="api-body">${await this.nestedBlocks(inner)}</div>`
        // When only 2 columns (Key | Desc), place second cell in description slot cleanly.
        const body = rows.length > 0
          ? `<div class="api-rows">${rows.map(r => r.length >= 3
              ? `<div class="api-row"><span class="api-k">${r[0]}</span><span class="api-type">${r[1]}</span><span class="api-d">${r[2]}</span></div>`
              : `<div class="api-row two"><span class="api-k">${r[0] ?? ''}</span><span class="api-d">${r[1] ?? ''}</span></div>`).join('')}</div>`
          : table
        return `<div class="api-card"><div class="api-head"><span class="api-m">${esc(badge)}</span><span class="api-p">${esc(endpoint)}</span>${status}</div>${body}</div>`
      }
      case 'scorecard':
      case 'rubric': {
        const rawRows = []
        for (const line of inner.split('\n')) {
          const m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line)
          if (m) rawRows.push(m[1].split(/\s+\|\s+/))
        }
        let sumPct = 0
        let countPct = 0
        const items = await Promise.all(rawRows.map(async r => {
          const nameHtml = await this.inline(r[0] ?? '')
          const scoreRaw = (r[1] ?? '0').trim()
          let pct = 0
          const frac = /^([\d.]+)\s*\/\s*([\d.]+)$/.exec(scoreRaw)
          if (frac && +frac[2] > 0) pct = (+frac[1] / +frac[2]) * 100
          else pct = parseFloat(scoreRaw) || 0
          pct = Math.max(0, Math.min(100, pct))
          sumPct += pct
          countPct += 1
          const weight = r[3] ? r[2] : ''
          const note = r[3] ? r[3] : (r[2] ?? '')
          return `<div class="sc-row"><div class="sc-main"><span class="sc-name">${nameHtml}</span>${weight ? `<span class="sc-wt">${esc(weight)}</span>` : ''}<span class="sc-val">${esc(scoreRaw)}</span></div><div class="sc-track"><div class="sc-fill" style="width:${pct.toFixed(1)}%"></div></div>${note ? `<div class="sc-note">${await this.inline(note)}</div>` : ''}</div>`
        }))
        const title = (attrs.title ?? rest.join(' ')).trim()
        const avg = countPct > 0 ? `${(sumPct / countPct).toFixed(1)}%` : ''
        const head = title || avg
          ? `<div class="sc-head"><span>${title ? await this.inline(title) : ''}</span>${avg ? `<span class="sc-avg">${avg}</span>` : ''}</div>`
          : ''
        return `<div class="scorecard">${head}${items.join('')}</div>`
      }
      case 'panel':
      case 'subfigures': {
        const parts = inner.split(/^\s*(?:---|\+\+\+)\s*$/m).map(s => s.trim()).filter(Boolean)
        const cells = await Promise.all(parts.map(async (part, idx) => {
          const letter = String.fromCharCode(97 + idx)
          const rendered = await this.nestedBlocks(part)
          // Strip individual figure captions if author wants unified panel sub-labels, keep inner artwork clean.
          return `<div class="panel-cell"><span class="panel-tag">(${letter})</span>${rendered}</div>`
        }))
        const cols = Number(attrs.cols) || Math.min(3, Math.max(2, cells.length === 4 ? 2 : cells.length))
        const caption = (attrs.caption ?? rest.join(' ')).trim()
        const innerHtml = `<div class="fig-panel n${Math.min(3, Math.max(1, cols))}">${cells.join('')}</div>`
        return this.figureHtml(innerHtml, caption ? await this.inline(caption) : '', attrs.size, attrs.id)
      }
      case 'tldr':
      case 'takeaways': {
        const title = (attrs.title ?? rest.join(' ')).trim() || this.labels.tldr
        const verdict = attrs.verdict ? `<div class="tldr-v">${await this.inline(attrs.verdict)}</div>` : ''
        return `<aside class="tldr"><div class="tldr-h">${await this.inline(title)}</div>${verdict}<div class="tldr-b">${await this.nestedBlocks(inner)}</div></aside>`
      }
      case 'profile':
      case 'team': {
        const sections = inner.split(/^(?=#{1,4}\s)/m).filter(s => s.trim() !== '')
        const cards = await Promise.all(sections.map(async s => {
          const m = /^#{1,4}\s+(.*)\n?([\s\S]*)$/.exec(s)
          const headParts = (m ? m[1] : s).split(/\s*\|\s*/)
          const rawName = (headParts[0] ?? '').trim()
          const role = headParts[1] ? await this.inline(headParts[1]) : ''
          const org = headParts[2] ? await this.inline(headParts[2]) : ''
          const avatarPath = headParts[3] ? this.resolveImage(headParts[3].trim()) : null
          const initials = /[\u3400-\u9fff]/.test(rawName)
            ? [...rawName].slice(-2).join('')
            : rawName.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?'
          const avatar = avatarPath
            ? `<img class="prof-av-img" src="${esc(avatarPath)}" alt="">`
            : `<div class="prof-av">${esc(initials)}</div>`
          const bio = m && m[2].trim() ? `<div class="prof-bio">${await this.nestedBlocks(m[2])}</div>` : ''
          return `<div class="prof-card">${avatar}<div class="prof-info"><div class="prof-name">${await this.inline(rawName)}</div>${role || org ? `<div class="prof-meta">${[role, org].filter(Boolean).join(' · ')}</div>` : ''}${bio}</div></div>`
        }))
        const cols = Number(attrs.cols) || Math.min(3, Math.max(1, cards.length === 1 ? 1 : 2))
        return `<div class="profiles n${cols}">${cards.join('')}</div>`
      }
      case 'chat':
      case 'transcript': {
        const rows = await this.items(inner)
        const speakers = []
        const bubbles = rows.map(r => {
          const whoRaw = (r[0] ?? '').replace(/<[^>]+>/g, '').trim()
          const m = /^(.*?)(?:\s*[（(]([^）)]+)[）)])?$/.exec(whoRaw)
          const speaker = (m?.[1] ?? whoRaw).trim() || 'Speaker'
          const time = m?.[2] ? `<span class="ch-time">${esc(m[2])}</span>` : ''
          let sIdx = speakers.indexOf(speaker)
          if (sIdx === -1) { speakers.push(speaker); sIdx = speakers.length - 1 }
          const alt = sIdx % 2 === 1 ? ' alt' : ''
          return `<div class="ch-row${alt}"><div class="ch-who"><span class="ch-sp">${esc(speaker)}</span>${time}</div><div class="ch-msg">${r[1] ?? ''}</div></div>`
        })
        return `<div class="chat-log">${bubbles.join('')}</div>`
      }
      case 'part': {
        const title = attrs.title ?? rest.join(' ')
        this.parts.push(title)
        return `<!--atelier-part-${this.parts.length - 1}-->`
      }
      default:
        this.warn(`unknown component ":::${name}" rendered as plain text; known: callout, note, tip, warn, key, example, theorem, definition, proof, lemma, corollary, proposition, remark, abstract, summary, lead, quote, stats, timeline, steps, glossary, kv, checklist, bars, proscons, badges, flow, qa, cards, columns, compare, refs, pricing, signature, matrix, table, hero, kpi, equation, diff, api, protocol, scorecard, panel, tldr, profile, chat, aside, part, pagebreak`)
        return await this.nestedBlocks(inner)
    }
  }

  /** Expand [[include:...]] recursively before parsing lines (outside fenced code blocks). */
  expandIncludes(text, depth = 0, stack = new Set()) {
    if (depth > 6) {
      this.warn('maximum [[include:...]] nesting depth (6) exceeded')
      return text
    }
    let close = null
    const lines = String(text).split('\n')
    const out = []
    const prevDir = this.activeDir
    for (const line of lines) {
      const bm = BASEDIR_RE.exec(line.trim())
      if (bm) {
        const idx = Number(bm[1])
        if (this.baseDirs[idx]) this.activeDir = this.baseDirs[idx]
        out.push(line)
        continue
      }
      if (close) {
        if (close.test(line)) close = null
        out.push(line)
        continue
      }
      const fm = openFence.exec(line)
      if (fm) {
        close = closingFence(fm[1])
        out.push(line)
        continue
      }
      const inc = /^\s*\[\[include:([^\s\]]+)(?:\s+([^\]]*))?\]\]\s*$/.exec(line)
      if (inc) {
        const ref = inc[1]
        const { attrs } = parseAttrs(inc[2])
        const resolved = this.resolveFile(ref)
        if (!resolved) {
          this.warn(`include file not found: ${ref}`)
          continue
        }
        if (stack.has(resolved)) {
          this.warn(`circular [[include:${ref}]] skipped`)
          continue
        }
        const raw = fs.readFileSync(resolved, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
        // Strip YAML frontmatter from included Markdown files automatically.
        let body = parseFrontmatter(raw).body
        if (attrs.section) {
          const sec = extractSection(body, attrs.section)
          if (sec === null) {
            this.warn(`section "${attrs.section}" not found in ${ref}`)
            continue
          }
          body = sec
        }
        if (attrs.lines) body = sliceLines(body, attrs.lines).text
        if (attrs.shift) body = shiftHeadings(body, Number(attrs.shift))
        const dirIdx = this.registerDir(path.dirname(resolved))
        const restoreIdx = this.registerDir(this.activeDir)
        const nextStack = new Set(stack)
        nextStack.add(resolved)
        const saved = this.activeDir
        this.activeDir = path.dirname(resolved)
        const expanded = this.expandIncludes(body, depth + 1, nextStack)
        this.activeDir = saved
        out.push(`<!--atelier-basedir:${dirIdx}-->`, expanded, `<!--atelier-basedir:${restoreIdx}-->`)
        continue
      }
      out.push(line)
    }
    this.activeDir = prevDir
    return out.join('\n')
  }

  /** Walk lines; fences and directives become placeholders, the rest goes through math and Markdown. */
  async render(text) {
    const lines = text.split('\n')
    let out = ''
    let buffer = []
    const flush = async () => {
      if (buffer.length === 0) return
      out += await this.prepInline(buffer.join('\n'))
      buffer = []
    }
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      const bm = BASEDIR_RE.exec(line.trim())
      if (bm) {
        const idx = Number(bm[1])
        if (this.baseDirs[idx]) this.activeDir = this.baseDirs[idx]
        continue
      }
      const fence = /^(\s{0,3})(`{3,}|~{3,})\s*([\w+-]*)\s*(.*)$/.exec(line)
      if (fence) {
        const close = closingFence(fence[2])
        let j = i + 1
        while (j < lines.length && !close.test(lines[j])) j += 1
        if (j === lines.length) this.warn('unclosed code fence ' + fence[2] + fence[3] + ' on line ' + (i + 1))
        const content = lines.slice(i + 1, j).join('\n')
        const lang = fence[3].toLowerCase()
        await flush()
        if (lang === 'chart' || lang === 'figure' || lang === 'diagram') {
          const spec = this.parseJsonFence(content, lang)
          const { attrs } = parseAttrs(fence[4])
          if (spec) {
            const html = lang === 'chart' ? await this.chartBlock(spec, attrs)
              : lang === 'diagram' ? await this.diagramBlock(spec, attrs)
              : await this.figureBlock('(inline)', spec, attrs)
            out += this.stashBlock(html)
          }
        } else {
          const { attrs, rest } = parseAttrs(fence[4])
          const opts = {
            title: attrs.title,
            hl: attrs.hl ?? attrs.highlight,
            numbers: attrs.numbers ?? rest.includes('numbers'),
            startLine: attrs.start ?? attrs.start_line,
          }
          out += this.stashBlock(this.codeBlock(content, lang, opts))
        }
        i = j
        continue
      }
      const codeRef = /^\s*\[\[code:([^\s\]]+)(?:\s+([^\]]*))?\]\]\s*$/.exec(line)
      if (codeRef) {
        await flush()
        const fileRef = codeRef[1]
        const { attrs, rest } = parseAttrs(codeRef[2])
        const resolved = this.resolveFile(fileRef)
        if (!resolved) {
          this.warn(`code file not found: ${fileRef}`)
        } else {
          const raw = fs.readFileSync(resolved, 'utf8')
          const sliced = sliceLines(raw, attrs.lines)
          const ext = path.extname(resolved).slice(1).toLowerCase()
          const lang = attrs.lang ?? ({ js: 'javascript', mjs: 'javascript', ts: 'typescript', py: 'python', sh: 'bash', yml: 'yaml', md: 'markdown' }[ext] ?? ext)
          const html = this.codeBlock(sliced.text, lang, {
            title: attrs.title ?? path.basename(resolved),
            hl: attrs.hl ?? attrs.highlight,
            numbers: attrs.numbers ?? (rest.includes('numbers') || Boolean(attrs.lines)),
            startLine: attrs.start ?? sliced.startLine,
          })
          out += this.stashBlock(html)
        }
        continue
      }
      const bibMark = /^\s*\[\[bibliography(?:\s+([^\]]*))?\]\]\s*$/i.exec(line)
      if (bibMark) {
        await flush()
        this.hasExplicitBib = true
        const { attrs } = parseAttrs(bibMark[1])
        out += this.stashBlock(`<!--atelier-bibliography:${esc(attrs.title ?? '')}-->`)
        continue
      }
      const ref = /^\s*(?:\[\[|\{\{)(figure|chart|diagram):([\w-]+)(?:\s+([^\]}]*))?(?:\]\]|\}\})\s*$/.exec(line)
      if (ref) {
        await flush()
        const { attrs } = parseAttrs(ref[3])
        const source = ref[1] === 'figure' ? this.figures : ref[1] === 'diagram' ? this.diagrams : this.charts
        const spec = Object.hasOwn(source, ref[2]) ? source[ref[2]] : undefined
        if (spec === undefined) {
          this.warn(`[[${ref[1]}:${ref[2]}]] has no spec; provided: ${Object.keys(source).join(', ') || '(none)'}`)
        } else {
          this.usedFigures.add(`${ref[1]}:${ref[2]}`)
          const html = ref[1] === 'figure' ? await this.figureBlock(ref[2], spec, attrs)
            : ref[1] === 'diagram' ? await this.diagramBlock(spec, attrs)
            : await this.chartBlock(spec, attrs)
          out += this.stashBlock(html)
        }
        continue
      }
      const dir = /^\s{0,3}(:{3,})\s*([A-Za-z][\w-]*)\s*(.*)$/.exec(line)
      if (dir) {
        const name = dir[2].toLowerCase()
        await flush()
        if (name === 'pagebreak') {
          out += this.stashBlock('<div class="pagebreak"></div>')
          const next = lines[i + 1]
          if (next !== undefined && /^\s{0,3}:{3,}\s*$/.test(next)) i += 1
          continue
        }
        let depth = 1
        let j = i + 1
        let close
        for (; j < lines.length; j += 1) {
          if (close) {
            if (close.test(lines[j])) close = null
            continue
          }
          const marker = openFence.exec(lines[j])
          if (marker) {
            close = closingFence(marker[1])
            continue
          }
          if (/^\s{0,3}:{3,}\s*$/.test(lines[j])) {
            depth -= 1
            if (depth === 0) break
          } else if (/^\s{0,3}:{3,}\s*[A-Za-z]/.test(lines[j]) && !/^\s{0,3}:{3,}\s*pagebreak\b/i.test(lines[j])) depth += 1
        }
        if (depth > 0) this.warn(`unclosed component ":::${name}"; add a closing ":::" line`)
        const { attrs, rest } = parseAttrs(dir[3])
        const html = await this.component(name, rest, attrs, lines.slice(i + 1, j).join('\n'))
        out += html.startsWith('<!--atelier-part-') ? `\n\n${html}\n\n` : this.stashBlock(html)
        i = j
        continue
      }
      buffer.push(line)
    }
    await flush()
    return this.nested > 0 ? this.marked.parse(out) : out
  }

  buildBibliographyHtml(customTitle = '') {
    if (this.citations.size === 0) return ''
    const title = customTitle || this.labels.bibliography
    const rows = []
    for (const [key, num] of this.citations) {
      const entry = this.bib.get(key)
      if (!entry) continue
      const badge = this.citeStyle === 'numeric' ? `<span class="bib-n">[${num}]</span>` : ''
      rows.push(`<li id="bib-${esc(key)}">${badge}<span class="bib-entry">${formatBibEntryHtml(entry, this.lang)}</span></li>`)
    }
    return `<section class="bibliography${this.citeStyle === 'author-year' ? ' author-year' : ''}"><div class="bib-h">${esc(title)}</div><ol>${rows.join('')}</ol></section>`
  }

  /** Top level: includes, notes, then render, then Markdown. */
  async renderDocument(body) {
    const withIncludes = this.expandIncludes(body.replace(/\r\n?/g, '\n'))
    const defs = new Map()
    let previous = -2
    let lastId
    const text = mapProseLines(withIncludes, (line, i) => {
      const def = /^\[\^([^\]\s]+)\]:\s*(.+)/.exec(line)
      if (def) {
        lastId = def[1]
        if (defs.has(lastId)) this.warn('duplicate footnote [^' + lastId + ']')
        defs.set(lastId, def[2])
      } else if (i === previous + 1 && /^[ \t]+\S/.test(line)) {
        defs.set(lastId, defs.get(lastId) + ' ' + line.trim())
      } else return line
      previous = i
      return ''
    })
    this.notes = defs
    const noteRefs = new Map()
    this.noteRefs = noteRefs
    const prepared = await this.render(text)
    let html = this.marked.parse(prepared)
    let notes = ''
    if (noteRefs.size > 0) {
      const rows = []
      for (const [id, n] of noteRefs) rows.push(`<li id="fn${n}">${await this.inline(defs.get(id))}</li>`)
      notes = `<section class="notes"><div class="notes-h">${this.labels.notes}</div><ol>${rows.join('')}</ol></section>`
    }
    if (this.citations.size > 0 && !this.hasExplicitBib) {
      notes += this.buildBibliographyHtml()
    }
    for (const id of defs.keys()) if (!noteRefs.has(id)) this.warn('unused footnote [^' + id + ']')
    return { html, notes }
  }

  expand(html) {
    let out = html
    // Blocks can contain blocks, so substitute until stable.
    for (let pass = 0; pass < 8 && BLOCK_RE.test(out); pass += 1) {
      BLOCK_RE.lastIndex = 0
      out = out.replace(BLOCK_RE, (_, i) => this.blocks[+i])
    }
    BLOCK_RE.lastIndex = 0
    out = out.replace(/<p>\s*(?=<(?:div|figure|aside|ol|dl|blockquote|pre|section)\b)/g, '').replace(/(<\/(?:div|figure|aside|ol|dl|blockquote|pre|section)>)\s*<\/p>/g, '$1')
    return this.expandInline(out)
  }

  expandInline(html) {
    // An SVG is a break opportunity, so closing punctuation has to be tied to it by hand.
    return html
      .replace(/\uE000(\d+)\uE001([，。、；：！？）》」』”’,.;:!?)]+)/g, (_, i, punct) => `<span class="nb">${this.inlines[+i]}${punct}</span>`)
      .replace(INLINE_RE, (_, i) => this.inlines[+i])
  }

  /** Attach table captions, number figures/tables/equations, render bibliography, and resolve cross-refs. */
  finish(html) {
    let out = this.expand(html)
    out = out.replace(/<!--atelier-bibliography:([^>]*)-->/g, (_, title) => this.buildBibliographyHtml(title))
    out = out.replace(/<p>(?:表|Table)\s*[:：]\s*((?:(?!<\/p>)[\s\S])*)<\/p>\s*<div class="table-wrap( keep)?">/g, (_, capRaw, keep) => {
      let refId = ''
      const cap = capRaw.replace(/\s*\{#([\w:-]+)\}\s*$/, (__, id) => { refId = id; return '' })
      const refAttr = refId ? ` data-ref="${esc(refId)}"` : ''
      return `<div class="table-wrap${keep ?? ''}"><div class="tbl-cap"${refAttr}><span class="fig-n">${this.labels.table} ${TABLE_MARK}</span>${cap}</div>`
    })
    let fig = 0
    let tbl = 0
    let eq = 0
    this.figureList = []
    this.tableList = []
    this.equationList = []
    out = out.replace(/<figcaption(?:\s+data-ref="([^"]*)")?><span class="fig-n">([^<]*?)F<\/span>([\s\S]*?)<\/figcaption>/g, (_, refId, prefix, cap) => {
      fig += 1
      this.figureList.push({ n: fig, html: cap })
      if (refId) this.refTargets.set(refId, { anchor: `fig-${fig}`, label: `${this.labels.figure} ${fig}` })
      return `<figcaption id="fig-${fig}"><span class="fig-n">${prefix}${fig}</span>${cap}</figcaption>`
    })
    out = out.replace(/<div class="tbl-cap"(?:\s+data-ref="([^"]*)")?><span class="fig-n">([^<]*?)T<\/span>([\s\S]*?)<\/div>/g, (_, refId, prefix, cap) => {
      tbl += 1
      this.tableList.push({ n: tbl, html: cap })
      if (refId) this.refTargets.set(refId, { anchor: `tbl-${tbl}`, label: `${this.labels.table} ${tbl}` })
      return `<div class="tbl-cap" id="tbl-${tbl}"><span class="fig-n">${prefix}${tbl}</span>${cap}</div>`
    })
    out = out.replace(/<div class="eq eq-numbered"(?:\s+data-eq-ref="([^"]*)")?>([\s\S]*?)<span class="eq-num">\(E\)<\/span><\/div>/g, (_, refId, inner) => {
      eq += 1
      this.equationList.push({ n: eq, id: refId || `eq-${eq}` })
      if (refId) this.refTargets.set(refId, { anchor: `eq-${eq}`, label: `${this.labels.equation} (${eq})` })
      return `<div class="eq eq-numbered" id="eq-${eq}">${inner}<span class="eq-num">(${eq})</span></div>`
    })
    out = out.replaceAll(FIG_MARK, () => String(++fig)).replaceAll(TABLE_MARK, () => String(++tbl)).replaceAll(EQ_MARK, () => String(++eq))
    // Resolve cross-references ([[ref:id]] / @fig:id / @tbl:id / @eq:id / @sec:id).
    out = out.replace(/<!--atelier-ref:([^>]+)-->/g, (_, id) => {
      const target = this.refTargets.get(id)
      if (!target) {
        this.warn(`unresolved cross-reference: ${id}`)
        return `<span class="xref-miss">[?${esc(id)}]</span>`
      }
      return `<a class="xref" href="#${esc(target.anchor)}">${esc(target.label)}</a>`
    })
    return out
  }

  unusedSpecs() {
    const unused = []
    for (const n of Object.keys(this.figures)) if (!this.usedFigures.has(`figure:${n}`)) unused.push(`figure:${n}`)
    for (const n of Object.keys(this.charts)) if (!this.usedFigures.has(`chart:${n}`)) unused.push(`chart:${n}`)
    for (const n of Object.keys(this.diagrams)) if (!this.usedFigures.has(`diagram:${n}`)) unused.push(`diagram:${n}`)
    return unused
  }
}
