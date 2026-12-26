// Parses assets/fonts/fonts.css once and emits a minimal per-document @font-face
// stylesheet containing only the font families and unicode-range subsets actually
// needed for the document's characters. Keeps CJK punctuation & glyph coverage
// exact while cutting Chrome stylesheet parsing by ~10x.

import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const FONTS_DIR = path.resolve(import.meta.dirname, '..', 'assets', 'fonts')
const FONTS_CSS_PATH = path.join(FONTS_DIR, 'fonts.css')

let cachedIndex = null

function parseUnicodeRange(raw) {
  if (!raw) return null
  const ranges = []
  for (const part of raw.split(',')) {
    const token = part.trim()
    if (!token) continue
    const m = /^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i.exec(token)
    if (!m) continue
    if (m[1].includes('?')) {
      const lo = parseInt(m[1].replace(/\?/g, '0'), 16)
      const hi = parseInt(m[1].replace(/\?/g, 'f'), 16)
      ranges.push([lo, hi])
    } else {
      const lo = parseInt(m[1], 16)
      const hi = m[2] ? parseInt(m[2], 16) : lo
      ranges.push([lo, hi])
    }
  }
  return ranges.length ? ranges : null
}

function loadFontIndex() {
  if (cachedIndex) return cachedIndex
  const raw = fs.readFileSync(FONTS_CSS_PATH, 'utf8')
  const byFamily = new Map()
  const baseUrl = pathToFileURL(FONTS_DIR + path.sep).href
  const re = /@font-face\s*\{([^}]*)\}/g
  let m
  while ((m = re.exec(raw)) !== null) {
    const body = m[1]
    const famMatch = /font-family\s*:\s*['"]?([^'";}]+?)['"]?\s*(?:;|$)/i.exec(body)
    if (!famMatch) continue
    const family = famMatch[1].trim()
    const rangeMatch = /unicode-range\s*:\s*([^;]+)/i.exec(body)
    const ranges = parseUnicodeRange(rangeMatch?.[1])
    // Rewrite relative url(...) to absolute file:// URLs so inline <style> works from any temp folder.
    const absoluteBody = body
      .replace(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g, (_, rel) => {
        if (/^(?:file:|data:|https?:)/i.test(rel)) return `url(${rel})`
        return `url(${new URL(rel, baseUrl).href})`
      })
      .replace(/\s+/g, ' ')
      .trim()
    const entry = {
      family,
      css: `@font-face{${absoluteBody}}`,
      ranges,
      min: ranges ? Math.min(...ranges.map(r => r[0])) : 0,
      max: ranges ? Math.max(...ranges.map(r => r[1])) : 0x10ffff,
    }
    let list = byFamily.get(family)
    if (!list) {
      list = []
      byFamily.set(family, list)
    }
    list.push(entry)
  }
  cachedIndex = { byFamily, families: [...byFamily.keys()] }
  return cachedIndex
}

function extractFamilies(stack) {
  return String(stack ?? '')
    .split(',')
    .map(s => s.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean)
}

function matchesAnyCodePoint(entry, sortedPoints) {
  if (!entry.ranges) return true
  if (sortedPoints.length === 0) return false
  if (sortedPoints[sortedPoints.length - 1] < entry.min || sortedPoints[0] > entry.max) return false
  for (const [lo, hi] of entry.ranges) {
    // Binary search for first point >= lo.
    let l = 0
    let r = sortedPoints.length - 1
    while (l <= r) {
      const mid = (l + r) >>> 1
      const cp = sortedPoints[mid]
      if (cp < lo) l = mid + 1
      else if (cp > hi) r = mid - 1
      else return true
    }
  }
  return false
}

/**
 * Build a minimal inline @font-face stylesheet for the active theme and document text.
 * @param {{ families: string[], sampleText: string, customCss?: string }} opts
 * @returns {string}
 */
export function buildSubsetFontsCss({ families = [], sampleText = '', customCss = '' }) {
  const index = loadFontIndex()
  const active = new Set()
  for (const stack of families) {
    for (const fam of extractFamilies(stack)) {
      if (index.byFamily.has(fam)) active.add(fam)
    }
  }
  if (customCss) {
    for (const fam of index.families) {
      if (customCss.includes(fam)) active.add(fam)
    }
  }
  if (active.size === 0) return ''

  // Always include ASCII digits/punctuation and CJK punctuation needed for margin boxes,
  // page counters ("3 / 12"), TOC numbers, dividers ("— ✦ —"), and QED/badges.
  const alwaysChars = '0123456789/.,:;!?()[]{}-–—·•…‘’“”"\'✦✓∎°%+-×÷=<>|~^*#@&_ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
  const cpSet = new Set()
  for (const ch of alwaysChars) cpSet.add(ch.codePointAt(0))
  for (const ch of sampleText) cpSet.add(ch.codePointAt(0))
  const sortedPoints = [...cpSet].sort((a, b) => a - b)

  const rules = []
  for (const fam of active) {
    const entries = index.byFamily.get(fam)
    if (!entries) continue
    // Punctuation override families are tiny (~6 rules) and always kept intact.
    if (fam.startsWith('Atelier Punct')) {
      for (const e of entries) rules.push(e.css)
      continue
    }
    for (const e of entries) {
      if (matchesAnyCodePoint(e, sortedPoints)) rules.push(e.css)
    }
  }
  return rules.join('\n')
}

export const FULL_FONTS_HREF = pathToFileURL(FONTS_CSS_PATH).href
