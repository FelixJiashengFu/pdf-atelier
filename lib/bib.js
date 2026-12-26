// Zero-dependency BibTeX & JSON bibliography parser and citation formatter.
// Supports @article, @inproceedings, @book, @incollection, @phdthesis,
// @mastersthesis, @techreport, @misc, @online, @string macros, nested braces,
// LaTeX diacritics, and both numeric ([1, 2]) and author-year ((Knuth, 1984)) styles.

import { esc } from './markdown.js'

const LATEX_ACCENTS = {
  '"': { a: 'ä', e: 'ë', i: 'ï', o: 'ö', u: 'ü', y: 'ÿ', A: 'Ä', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Ü' },
  "'": { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý', c: 'ć', n: 'ń', s: 'ś', z: 'ź', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú' },
  '`': { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', A: 'À', E: 'È', I: 'Ì', O: 'Ò', U: 'Ù' },
  '^': { a: 'â', e: 'ê', i: 'î', o: 'ô', u: 'û', A: 'Â', E: 'Ê', I: 'Î', O: 'Ô', U: 'Û' },
  '~': { a: 'ã', n: 'ñ', o: 'õ', A: 'Ã', N: 'Ñ', O: 'Õ' },
  'c': { c: 'ç', C: 'Ç', s: 'ş', S: 'Ş' },
  'v': { c: 'č', s: 'š', z: 'ž', r: 'ř', C: 'Č', S: 'Š', Z: 'Ž' },
  'u': { a: 'ă', g: 'ğ', u: 'ŭ' },
  '=': { a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū' },
}

export function cleanTexText(raw) {
  if (!raw) return ''
  let s = String(raw).replace(/\s+/g, ' ').trim()
  // Common accent macros like {\"o}, \'e, \c{c}
  s = s.replace(/\\(["'`^~])\{?([A-Za-z])\}?/g, (m, acc, ch) => LATEX_ACCENTS[acc]?.[ch] ?? ch)
  s = s.replace(/\\([cvu=])\{([A-Za-z])\}/g, (m, acc, ch) => LATEX_ACCENTS[acc]?.[ch] ?? ch)
  s = s.replace(/\\(?:o|O|l|L|ae|AE|oe|OE|aa|AA|ss)\b\s*/g, m => {
    const k = m.slice(1).trim()
    return ({ o: 'ø', O: 'Ø', l: 'ł', L: 'Ł', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', aa: 'å', AA: 'Å', ss: 'ß' })[k] ?? m
  })
  s = s.replace(/\\([&%$#_])/g, '$1')
  s = s.replace(/\\(?:emph|textit|textbf|textsc|texttt)\{([^{}]*)\}/g, '$1')
  s = s.replace(/---/g, '—').replace(/--/g, '–').replace(/~/g, ' ')
  // Strip remaining grouping braces.
  for (let i = 0; i < 4 && /[{}]/.test(s); i += 1) {
    s = s.replace(/\{([^{}]*)\}/g, '$1')
  }
  return s.replace(/\s+/g, ' ').trim()
}

function parseAuthors(raw) {
  if (!raw) return []
  const cleaned = cleanTexText(raw)
  return cleaned.split(/\s+and\s+/i).map(part => {
    const p = part.trim()
    if (!p) return null
    if (p.includes(',')) {
      const [family, ...rest] = p.split(',').map(x => x.trim())
      return { family, given: rest.join(' ').trim(), raw: p }
    }
    // Check CJK full name (keep intact as family for display).
    if (/[\u3400-\u9fff]/.test(p) && !/\s/.test(p)) {
      return { family: p, given: '', raw: p, cjk: true }
    }
    const tokens = p.split(/\s+/)
    const family = tokens.pop() ?? p
    return { family, given: tokens.join(' '), raw: p }
  }).filter(Boolean)
}

function readBalanced(str, start, openCh, closeCh) {
  let depth = 0
  let i = start
  let out = ''
  while (i < str.length) {
    const ch = str[i]
    if (openCh === '"') {
      if (ch === '\\' && i + 1 < str.length) {
        out += ch + str[i + 1]
        i += 2
        continue
      }
      if (ch === '{') depth += 1
      else if (ch === '}' && depth > 0) depth -= 1
      else if (ch === '"' && depth === 0) return { value: out, next: i + 1 }
      out += ch
      i += 1
    } else {
      if (ch === openCh) {
        if (depth > 0) out += ch
        depth += 1
      } else if (ch === closeCh) {
        depth -= 1
        if (depth === 0) return { value: out, next: i + 1 }
        out += ch
      } else {
        out += ch
      }
      i += 1
    }
  }
  return { value: out, next: i }
}

function skipWsAndComments(str, i) {
  while (i < str.length) {
    if (/\s/.test(str[i])) i += 1
    else if (str[i] === '%') {
      while (i < str.length && str[i] !== '\n') i += 1
    } else break
  }
  return i
}

/**
 * Parse a BibTeX string into a Map of citeKey -> normalized entry.
 * @param {string} raw
 * @returns {Map<string, object>}
 */
export function parseBibtex(raw) {
  const str = String(raw ?? '').replace(/^\uFEFF/, '')
  const strings = new Map([
    ['jan', 'January'], ['feb', 'February'], ['mar', 'March'], ['apr', 'April'],
    ['may', 'May'], ['jun', 'June'], ['jul', 'July'], ['aug', 'August'],
    ['sep', 'September'], ['oct', 'October'], ['nov', 'November'], ['dec', 'December'],
  ])
  const entries = new Map()
  let i = 0
  while (i < str.length) {
    const at = str.indexOf('@', i)
    if (at === -1) break
    i = at + 1
    const typeMatch = /^([A-Za-z]+)\s*([{(])/.exec(str.slice(i))
    if (!typeMatch) continue
    const type = typeMatch[1].toLowerCase()
    const open = typeMatch[2]
    const close = open === '{' ? '}' : ')'
    i += typeMatch[0].length - 1
    const block = readBalanced(str, i, open, close)
    i = block.next
    if (type === 'comment' || type === 'preamble') continue
    const body = block.value.trim()
    if (type === 'string') {
      const m = /^([A-Za-z_][\w-]*)\s*=\s*([\s\S]+)$/.exec(body)
      if (m) {
        const val = m[2].trim().replace(/^[{"]([\s\S]*)[}"]$/, '$1')
        strings.set(m[1].toLowerCase(), val)
      }
      continue
    }
    const commaIdx = body.indexOf(',')
    if (commaIdx === -1) continue
    const key = body.slice(0, commaIdx).trim()
    if (!key) continue
    const fields = {}
    let pos = commaIdx + 1
    while (pos < body.length) {
      pos = skipWsAndComments(body, pos)
      if (pos >= body.length) break
      const fm = /^([A-Za-z_][\w-]*)\s*=\s*/.exec(body.slice(pos))
      if (!fm) {
        const nextComma = body.indexOf(',', pos)
        if (nextComma === -1) break
        pos = nextComma + 1
        continue
      }
      const fieldName = fm[1].toLowerCase()
      pos += fm[0].length
      const parts = []
      while (pos < body.length) {
        pos = skipWsAndComments(body, pos)
        if (body[pos] === '{') {
          const r = readBalanced(body, pos, '{', '}')
          parts.push(r.value)
          pos = r.next
        } else if (body[pos] === '"') {
          const r = readBalanced(body, pos + 1, '"', '"')
          parts.push(r.value)
          pos = r.next
        } else {
          const bm = /^([^,#}\s]+)/.exec(body.slice(pos))
          if (!bm) break
          const tok = bm[1].trim()
          parts.push(strings.get(tok.toLowerCase()) ?? tok)
          pos += bm[0].length
        }
        pos = skipWsAndComments(body, pos)
        if (body[pos] === '#') {
          pos += 1
          continue
        }
        break
      }
      fields[fieldName] = cleanTexText(parts.join(''))
      pos = skipWsAndComments(body, pos)
      if (body[pos] === ',') pos += 1
    }
    const authors = parseAuthors(fields.author ?? fields.editor ?? '')
    entries.set(key, {
      id: key,
      type,
      authors,
      authorRaw: fields.author ?? fields.editor ?? '',
      year: fields.year ?? fields.date?.slice(0, 4) ?? '',
      title: fields.title ?? '',
      journal: fields.journal ?? fields.journaltitle ?? '',
      booktitle: fields.booktitle ?? '',
      publisher: fields.publisher ?? fields.school ?? fields.institution ?? '',
      volume: fields.volume ?? '',
      number: fields.number ?? fields.issue ?? '',
      pages: fields.pages ?? '',
      doi: fields.doi ?? '',
      url: fields.url ?? '',
      note: fields.note ?? '',
    })
  }
  return entries
}

/** Parse a JSON bibliography array or object map into the same Map<string, entry> shape. */
export function parseJsonBibliography(raw) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw
  const list = Array.isArray(data)
    ? data
    : (data && typeof data === 'object' ? Object.entries(data).map(([id, v]) => ({ id, ...v })) : [])
  const entries = new Map()
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const id = String(item.id ?? item.key ?? '').trim()
    if (!id) continue
    const authorRaw = Array.isArray(item.author)
      ? item.author.map(a => (typeof a === 'string' ? a : `${a.family ?? ''}${a.given ? ', ' + a.given : ''}`)).join(' and ')
      : String(item.author ?? '')
    entries.set(id, {
      id,
      type: String(item.type ?? 'misc').toLowerCase(),
      authors: parseAuthors(authorRaw),
      authorRaw,
      year: String(item.year ?? item.issued?.['date-parts']?.[0]?.[0] ?? ''),
      title: String(item.title ?? ''),
      journal: String(item.journal ?? item['container-title'] ?? item.venue ?? ''),
      booktitle: String(item.booktitle ?? ''),
      publisher: String(item.publisher ?? ''),
      volume: String(item.volume ?? ''),
      number: String(item.number ?? item.issue ?? ''),
      pages: String(item.pages ?? item.page ?? ''),
      doi: String(item.doi ?? ''),
      url: String(item.url ?? ''),
      note: String(item.note ?? ''),
    })
  }
  return entries
}

/** Short inline author-year label, e.g. "Knuth, 1984" or "Vaswani et al., 2017". */
export function formatShortCite(entry, lang = 'en') {
  const authors = entry.authors ?? []
  let who = ''
  if (authors.length === 1) who = authors[0].family
  else if (authors.length === 2) who = lang === 'zh' ? `${authors[0].family}与${authors[1].family}` : `${authors[0].family} & ${authors[1].family}`
  else if (authors.length > 2) who = lang === 'zh' ? `${authors[0].family}等` : `${authors[0].family} et al.`
  else who = entry.id
  return entry.year ? `${who}, ${entry.year}` : who
}

function formatAuthorList(authors, lang) {
  if (!authors || authors.length === 0) return ''
  const fmtOne = a => {
    if (a.cjk) return a.family
    if (!a.given) return a.family
    const initials = a.given.split(/[\s.-]+/).filter(Boolean).map(w => w[0].toUpperCase() + '.').join(' ')
    return `${a.family}, ${initials}`
  }
  if (authors.length <= 5) return authors.map(fmtOne).join(lang === 'zh' && authors.every(a => a.cjk) ? '、' : ', ')
  const head = authors.slice(0, 3).map(fmtOne).join(', ')
  return lang === 'zh' ? `${head} 等` : `${head}, et al.`
}

/** Render one formatted HTML bibliography entry. */
export function formatBibEntryHtml(entry, lang = 'en') {
  const parts = []
  const auth = formatAuthorList(entry.authors, lang)
  if (auth) parts.push(`<span class="bib-au">${esc(auth)}</span>`)
  if (entry.year) parts.push(`<span class="bib-yr">(${esc(entry.year)})</span>`)
  if (entry.title) parts.push(`<span class="bib-ti">${esc(entry.title)}.</span>`)
  const venue = entry.journal || entry.booktitle
  if (venue) {
    let v = `<em>${esc(venue)}</em>`
    if (entry.volume) v += `, <strong>${esc(entry.volume)}</strong>${entry.number ? `(${esc(entry.number)})` : ''}`
    if (entry.pages) v += `, ${esc(entry.pages)}`
    parts.push(v + '.')
  } else if (entry.publisher) {
    parts.push(`${esc(entry.publisher)}.`)
  }
  if (entry.doi) {
    const cleanDoi = entry.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    parts.push(`<a class="bib-doi" href="https://doi.org/${esc(cleanDoi)}">doi:${esc(cleanDoi)}</a>`)
  } else if (entry.url) {
    parts.push(`<a class="bib-url" href="${esc(entry.url)}">${esc(entry.url)}</a>`)
  }
  if (entry.note) parts.push(`<span class="bib-note">${esc(entry.note)}</span>`)
  return parts.join(' ')
}
