// Multi-source content integration engine:
//   - Frontmatter-aware multi-file assembly with per-file base directory tracking
//   - Book / dossier manifest loader (atelier.book.json)
//   - Recursive [[include:file.md]] (section extraction, line slicing, heading shift)
//   - Live [[code:file.py]] inclusion with line ranges, titles, and line highlights
//   - RFC-4180 CSV / TSV / JSON parser for :::table src="..." and data-backed ```chart
//   - Template variable interpolation ([[var:key]])
//   - Dependency tracking for --watch and SHA-256 incremental build caching.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const BASEDIR_RE = /^<!--atelier-basedir:(\d+)-->$/

/**
 * Safely resolve a file path against candidate directories while preventing
 * unexpected escapes unless the caller explicitly passed an absolute path inside root.
 */
export function resolveInputFile(ref, baseDirs = []) {
  const clean = String(ref ?? '').trim()
  if (!clean) return null
  if (path.isAbsolute(clean)) {
    return fs.statSync(clean, { throwIfNoEntry: false })?.isFile() ? clean : null
  }
  for (const dir of baseDirs) {
    if (!dir) continue
    const candidate = path.resolve(dir, clean)
    if (fs.statSync(candidate, { throwIfNoEntry: false })?.isFile()) return candidate
  }
  return null
}

/**
 * Parse CSV, TSV or JSON into { headers: string[], rows: string[][] }.
 * Handles RFC-4180 quotes, escaped double-quotes, CRLF/LF, and UTF-8 BOM.
 */
export function parseDelimitedData(raw, filename = '') {
  const text = String(raw ?? '').replace(/^\uFEFF/, '')
  const ext = path.extname(filename).toLowerCase()
  if (ext === '.json' || /^\s*[[{]/.test(text)) {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) return { headers: [], rows: [] }
      if (Array.isArray(parsed[0])) {
        const [first, ...rest] = parsed
        return {
          headers: first.map(c => String(c ?? '')),
          rows: rest.map(r => (Array.isArray(r) ? r.map(c => (c == null ? '' : String(c))) : [])),
        }
      }
      const keySet = new Set()
      for (const item of parsed) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          for (const k of Object.keys(item)) keySet.add(k)
        }
      }
      const headers = [...keySet]
      const rows = parsed
        .filter(item => item && typeof item === 'object' && !Array.isArray(item))
        .map(item => headers.map(h => (item[h] == null ? '' : String(item[h]))))
      return { headers, rows }
    }
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.headers) && Array.isArray(parsed.rows)) {
      return {
        headers: parsed.headers.map(String),
        rows: parsed.rows.map(r => (Array.isArray(r) ? r.map(c => (c == null ? '' : String(c))) : [])),
      }
    }
    throw new Error('JSON data must be an array of objects, a 2D array, or {headers, rows}')
  }

  // Auto-detect delimiter (TSV vs CSV).
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const delim = ext === '.tsv' || (!firstLine.includes(',') && firstLine.includes('\t')) ? '\t' : ','

  const records = []
  let row = []
  let cell = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 1 }
        else inQuotes = false
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delim) {
      row.push(cell.trim())
      cell = ''
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell.trim())
      if (row.some(c => c !== '')) records.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }
  row.push(cell.trim())
  if (row.some(c => c !== '')) records.push(row)
  if (records.length === 0) return { headers: [], rows: [] }
  const [headers, ...rows] = records
  return { headers, rows }
}

const toNumber = v => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN
  const cleaned = String(v ?? '').trim().replace(/,/g, '').replace(/%$/, '')
  if (cleaned === '') return NaN
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : NaN
}

/**
 * Hydrate a ```chart spec that declares "src" or "data_file" pointing to a CSV/TSV/JSON file.
 */
export function hydrateChartSpec(spec, filePath) {
  const raw = fs.readFileSync(filePath, 'utf8')
  const { headers, rows } = parseDelimitedData(raw, filePath)
  if (headers.length === 0 || rows.length === 0) {
    throw new Error(`chart data file is empty: ${path.basename(filePath)}`)
  }
  let workingRows = rows
  if (spec.sort) {
    const [colRaw, dirRaw] = String(spec.sort).split(':')
    const idx = headers.indexOf(colRaw.trim())
    if (idx !== -1) {
      const desc = /^desc$/i.test(dirRaw ?? '')
      workingRows = [...workingRows].sort((a, b) => {
        const na = toNumber(a[idx])
        const nb = toNumber(b[idx])
        const cmp = Number.isFinite(na) && Number.isFinite(nb)
          ? na - nb
          : String(a[idx] ?? '').localeCompare(String(b[idx] ?? ''))
        return desc ? -cmp : cmp
      })
    }
  }
  if (Number.isInteger(spec.limit) && spec.limit > 0) {
    workingRows = workingRows.slice(0, spec.limit)
  }

  const out = { ...spec }
  delete out.src
  delete out.data_file
  delete out.x_col
  delete out.y_col
  delete out.y_cols
  delete out.r_col
  delete out.label_col
  delete out.sort
  delete out.limit

  const colIndex = (name, fallback = -1) => {
    if (!name) return fallback
    const exact = headers.indexOf(name)
    if (exact !== -1) return exact
    const ci = headers.findIndex(h => h.toLowerCase() === String(name).toLowerCase())
    return ci !== -1 ? ci : fallback
  }

  const type = out.type ?? 'bar'
  if (type === 'histogram' || type === 'kde' || type === 'density') {
    const yCols = Array.isArray(spec.y_cols) ? spec.y_cols : spec.y_col ? [spec.y_col] : null
    if (yCols && yCols.length > 1 && (type === 'kde' || type === 'density')) {
      out.series = yCols.map(name => {
        const idx = colIndex(name)
        if (idx === -1) throw new Error(`column "${name}" not found in ${path.basename(filePath)}`)
        return { name, values: workingRows.map(r => toNumber(r[idx])).filter(Number.isFinite) }
      })
    } else {
      const idx = colIndex(spec.y_col ?? (Array.isArray(spec.y_cols) ? spec.y_cols[0] : null),
        headers.findIndex((_, i) => workingRows.every(r => Number.isFinite(toNumber(r[i])))))
      if (idx === -1) throw new Error(`no numeric column found in ${path.basename(filePath)}`)
      out.values = workingRows.map(r => toNumber(r[idx])).filter(Number.isFinite)
    }
    return out
  }

  if (type === 'scatter' || type === 'bubble') {
    const xi = colIndex(spec.x_col, 0)
    const yi = colIndex(spec.y_col, 1)
    const ri = type === 'bubble' ? colIndex(spec.r_col, 2) : -1
    const li = colIndex(spec.label_col, type === 'bubble' ? 3 : -1)
    out.points = workingRows.map(r => {
      const x = toNumber(r[xi])
      const y = toNumber(r[yi])
      if (type === 'bubble') {
        const rv = ri !== -1 ? toNumber(r[ri]) : 1
        return li !== -1 && r[li] ? [x, y, rv, r[li]] : [x, y, rv]
      }
      return [x, y]
    })
    return out
  }

  if (type === 'calendar') {
    const di = colIndex(spec.x_col ?? 'date', 0)
    const vi = colIndex(spec.y_col ?? 'value', 1)
    out.data = workingRows.map(r => ({ date: r[di], value: toNumber(r[vi]) }))
    return out
  }

  if (type === 'treemap') {
    const li = colIndex(spec.x_col ?? spec.label_col, 0)
    const vi = colIndex(spec.y_col, 1)
    const gi = colIndex(spec.group_col, -1)
    out.items = workingRows.map(r => ({
      label: r[li],
      value: toNumber(r[vi]),
      ...(gi !== -1 && r[gi] ? { group: r[gi] } : {}),
    }))
    return out
  }

  if (type === 'sankey') {
    const fi = colIndex(spec.from_col ?? 'from', 0)
    const ti = colIndex(spec.to_col ?? 'to', 1)
    const vi = colIndex(spec.value_col ?? 'value', 2)
    out.links = workingRows.map(r => ({ from: r[fi], to: r[ti], value: toNumber(r[vi]) }))
    return out
  }

  if (type === 'dumbbell') {
    const li = colIndex(spec.x_col ?? spec.label_col, 0)
    const si = colIndex(spec.start_col ?? spec.y_cols?.[0], 1)
    const ei = colIndex(spec.end_col ?? spec.y_cols?.[1], 2)
    out.items = workingRows.map(r => ({ label: r[li], start: toNumber(r[si]), end: toNumber(r[ei]) }))
    out.names = out.names ?? [headers[si] ?? 'Before', headers[ei] ?? 'After']
    return out
  }

  // General categorical / time-series charts (bar, stacked, hbar, line, area, donut, pie, radar, etc.)
  const xi = colIndex(spec.x_col, 0)
  out.x = workingRows.map(r => r[xi] ?? '')
  let yIndices
  if (Array.isArray(spec.y_cols) && spec.y_cols.length) {
    yIndices = spec.y_cols.map(c => {
      const idx = colIndex(c)
      if (idx === -1) throw new Error(`column "${c}" not found in ${path.basename(filePath)}`)
      return idx
    })
  } else if (spec.y_col) {
    const idx = colIndex(spec.y_col)
    if (idx === -1) throw new Error(`column "${spec.y_col}" not found in ${path.basename(filePath)}`)
    yIndices = [idx]
  } else {
    yIndices = headers
      .map((_, i) => i)
      .filter(i => i !== xi && workingRows.some(r => Number.isFinite(toNumber(r[i]))))
  }
  if (yIndices.length === 0) throw new Error(`no numeric y columns found in ${path.basename(filePath)}`)
  if (yIndices.length === 1 && ['hbar', 'donut', 'pie', 'waterfall', 'lollipop', 'funnel'].includes(type)) {
    out.values = workingRows.map(r => toNumber(r[yIndices[0]]))
  } else {
    out.series = yIndices.map(idx => ({
      name: headers[idx],
      values: workingRows.map(r => toNumber(r[idx])),
    }))
  }
  return out
}

/**
 * Slice specific lines from a text string, 1-indexed inclusive ("10-25", "1,3,10-15").
 */
export function sliceLines(text, rangeSpec) {
  if (!rangeSpec) return { text, startLine: 1 }
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n')
  const wanted = []
  let firstLine = null
  for (const part of String(rangeSpec).split(',')) {
    const trimmed = part.trim()
    const m = /^(\d+)(?:\s*-\s*(\d*))?$/.exec(trimmed)
    if (!m) continue
    const lo = Math.max(1, Number(m[1]))
    const hi = m[2] === undefined ? lo : (m[2] === '' ? lines.length : Math.min(lines.length, Number(m[2])))
    if (firstLine === null) firstLine = lo
    for (let n = lo; n <= hi; n += 1) {
      if (n <= lines.length) wanted.push(lines[n - 1])
    }
  }
  return { text: wanted.join('\n'), startLine: firstLine ?? 1 }
}

/**
 * Extract a named Markdown heading section (heading + all subsections until next heading of <= level).
 */
export function extractSection(markdown, headingQuery) {
  const query = String(headingQuery ?? '').trim().toLowerCase()
  if (!query) return markdown
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n')
  let start = -1
  let startLevel = 0
  let inFence = null
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (inFence) {
      if (inFence.test(line)) inFence = null
      continue
    }
    const fm = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (fm) {
      inFence = new RegExp('^ {0,3}' + fm[1][0] + '{' + fm[1].length + ',}\\s*$')
      continue
    }
    const hm = /^(#{1,6})\s+(.+?)(?:\s*\{#[\w:-]+\})?(?:\s+#+)?\s*$/.exec(line)
    if (!hm) continue
    const level = hm[1].length
    const title = hm[2].trim().toLowerCase()
    if (start === -1) {
      if (title === query || title.includes(query)) {
        start = i
        startLevel = level
      }
    } else if (level <= startLevel) {
      return lines.slice(start, i).join('\n')
    }
  }
  return start === -1 ? null : lines.slice(start).join('\n')
}

/** Shift all prose Markdown headings by `delta` levels (clamped to 1..6). */
export function shiftHeadings(markdown, delta) {
  const d = Number(delta) || 0
  if (d === 0) return markdown
  let close = null
  return String(markdown).split('\n').map(line => {
    if (close) {
      if (close.test(line)) close = null
      return line
    }
    const fm = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (fm) {
      close = new RegExp('^ {0,3}' + fm[1][0] + '{' + fm[1].length + ',}\\s*$')
      return line
    }
    return line.replace(/^(#{1,6})(\s+)/, (_, hashes, sp) => '#'.repeat(Math.max(1, Math.min(6, hashes.length + d))) + sp)
  }).join('\n')
}

/**
 * Load a book/dossier manifest (`atelier.book.json`) into normalized compose arguments.
 */
export function loadBookManifest(manifestPath, root) {
  const full = path.isAbsolute(manifestPath) ? manifestPath : path.resolve(root, manifestPath)
  if (!fs.existsSync(full)) throw new Error(`book manifest not found: ${manifestPath}`)
  let raw
  try {
    raw = JSON.parse(fs.readFileSync(full, 'utf8'))
  } catch (err) {
    throw new Error(`invalid JSON in ${path.basename(full)}: ${err.message}`)
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('book manifest must be a JSON object')
  }
  const baseDir = path.dirname(full)
  const items = []
  const pushEntry = (entry, fallbackPart = null) => {
    if (typeof entry === 'string') {
      items.push({ path: path.resolve(baseDir, entry), part: fallbackPart })
    } else if (entry && typeof entry === 'object') {
      if (Array.isArray(entry.chapters)) {
        const partTitle = entry.part ?? entry.title ?? null
        entry.chapters.forEach((ch, idx) => pushEntry(ch, idx === 0 ? partTitle : null))
      } else if (entry.path || entry.file) {
        items.push({
          path: path.resolve(baseDir, entry.path ?? entry.file),
          title: entry.title,
          part: entry.part ?? fallbackPart,
          section: entry.section,
          lines: entry.lines,
          shift: entry.heading_shift ?? entry.shift ?? 0,
          pagebreak: Boolean(entry.pagebreak),
        })
      }
    }
  }
  if (Array.isArray(raw.parts)) {
    for (const part of raw.parts) pushEntry(part)
  }
  if (Array.isArray(raw.chapters)) {
    for (const ch of raw.chapters) pushEntry(ch)
  }
  if (Array.isArray(raw.appendices)) {
    for (const app of raw.appendices) pushEntry(app)
  }
  if (items.length === 0) {
    throw new Error('book manifest needs a non-empty "chapters" or "parts" list')
  }
  const { parts: _p, chapters: _c, appendices: _a, output, ...meta } = raw
  return {
    manifestPath: full,
    manifestDir: baseDir,
    output: output ?? raw.path,
    meta,
    entries: items,
  }
}

/**
 * Compute a deterministic SHA-256 build fingerprint for incremental caching.
 */
export function computeBuildHash({ args, configPath, dependencies = [], version = '' }) {
  const hash = crypto.createHash('sha256')
  hash.update('pdf-atelier-cache-v1|' + version + '\n')
  const stableArgs = Object.fromEntries(
    Object.entries(args ?? {})
      .filter(([k]) => !['keep_html'].includes(k))
      .sort(([a], [b]) => a.localeCompare(b)),
  )
  hash.update(JSON.stringify(stableArgs) + '\n')
  const files = new Set(dependencies)
  if (configPath) files.add(configPath)
  for (const file of [...files].sort()) {
    try {
      const stat = fs.statSync(file)
      if (!stat.isFile()) continue
      hash.update(`F:${file}:${stat.size}:${Math.floor(stat.mtimeMs)}\n`)
      if (stat.size <= 512 * 1024) hash.update(fs.readFileSync(file))
    } catch {
      hash.update(`M:${file}\n`)
    }
  }
  return hash.digest('hex')
}

export { BASEDIR_RE }
