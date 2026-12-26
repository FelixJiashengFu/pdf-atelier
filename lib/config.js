// Project-level configuration discovery and custom theme resolution.
// Searches upward from the workspace root for `atelier.config.json` or `.atelierrc.json`.

import fs from 'node:fs'
import path from 'node:path'
import { COVERS } from './bindings.js'
import { isHex } from './color.js'
import { CHAPTER_STYLES, FONT_PRESETS, MOTIFS, THEMES } from './themes.js'

const CONFIG_NAMES = ['atelier.config.json', '.atelierrc.json']

const ALLOWED_DEFAULTS = new Set([
  'theme', 'palette', 'motif', 'doc_type', 'cover_layout', 'cover_image', 'logo',
  'page_size', 'lang', 'seal', 'author', 'org', 'kicker', 'watermark', 'footer_note',
  'page_numbers', 'font_scale', 'chapter_style', 'font_preset', 'margins', 'columns',
  'running_head', 'cover', 'back_cover', 'toc', 'number_chapters',
  'list_of_figures', 'list_of_tables', 'list_of_equations', 'custom_css', 'strict',
  'bib', 'cite_style', 'vars', 'version', 'status', 'doi', 'url', 'tags',
  'reading_time', 'cover_qr', 'fast',
])

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const colors = ['paper', 'ink', 'accent', 'accent2', 'accent3', 'deep']

function validateTheme(id, spec) {
  const invalid = key => { throw new Error('invalid themes.' + id + '.' + key) }
  if (!isObject(spec)) throw new Error('themes.' + id + ' must be an object')
  if ('extends' in spec && !Object.hasOwn(THEMES, spec.extends)) invalid('extends')
  if ('font_preset' in spec && !Object.hasOwn(FONT_PRESETS, spec.font_preset)) invalid('font_preset')
  if ('motif' in spec && !MOTIFS.includes(spec.motif)) invalid('motif')
  if ('covers' in spec && (!Array.isArray(spec.covers) || !spec.covers.length || spec.covers.some(c => !COVERS.includes(c)))) invalid('covers')
  for (const key of ['chapter', 'chapter_style']) if (key in spec && !CHAPTER_STYLES.includes(spec[key])) invalid(key)
  for (const key of ['zh', 'en', 'name']) if (key in spec && typeof spec[key] !== 'string') invalid(key)
  for (const key of [...colors, 'onDeep']) if (key in spec && !isHex(spec[key])) invalid(key)
}

function findConfigFile(startDir) {
  let dir = path.resolve(startDir)
  for (let depth = 0; depth < 8; depth += 1) {
    for (const name of CONFIG_NAMES) {
      const candidate = path.join(dir, name)
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
    }
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return null
}

/**
 * Load project-level atelier config if present (or explicitly requested).
 * @param {string} root - workspace root directory
 * @param {string} [explicitPath] - optional explicit config path
 * @returns {{ path: string|null, defaults: object, themes: Record<string, object> }}
 */
export function loadConfig(root, explicitPath) {
  let file = null
  if (explicitPath) {
    file = path.isAbsolute(explicitPath) ? explicitPath : path.resolve(root, explicitPath)
    if (!fs.existsSync(file)) throw new Error(`config file not found: ${explicitPath}`)
  } else if (root) {
    file = findConfigFile(root)
  }
  if (!file) return { path: null, defaults: {}, themes: {} }

  let raw
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    throw new Error(`invalid JSON in ${path.basename(file)}: ${error.message}`)
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`${path.basename(file)} must contain a JSON object`)
  }

  for (const key of ['themes', 'defaults']) {
    if (key in raw && !isObject(raw[key])) throw new Error(key + ' must be a JSON object')
  }
  const defaults = {}
  const srcDefaults = raw.defaults ?? raw
  for (const [k, v] of Object.entries(srcDefaults)) {
    if (k === 'themes' || k === 'defaults') continue
    if (ALLOWED_DEFAULTS.has(k) && v !== undefined) defaults[k] = v
  }
  const themes = {}
  if (defaults.palette !== undefined) {
    if (!isObject(defaults.palette)) throw new Error('defaults.palette must be an object')
    for (const [key, value] of Object.entries(defaults.palette)) {
      if (!colors.includes(key) || !isHex(value)) throw new Error('invalid defaults.palette.' + key)
    }
  }
  if (raw.themes) {
    for (const [id, spec] of Object.entries(raw.themes)) {
      validateTheme(id, spec)
      const cleanId = id.trim().toLowerCase()
      if (!/^[a-z][a-z0-9_-]*$/.test(cleanId)) {
        throw new Error(`custom theme id "${id}" must match /^[a-z][a-z0-9_-]*$/`)
      }
      if (Object.hasOwn(themes, cleanId)) throw new Error('duplicate theme id ' + cleanId)
      themes[cleanId] = spec
    }
  }
  return { path: file, defaults, themes }
}

export function starterConfig() {
  return JSON.stringify({
    defaults: {
      theme: 'monolith',
      page_size: 'A4',
      page_numbers: 'of_total',
      margins: 'normal',
      footer_note: 'My Organisation · Internal',
    },
    themes: {
      brand: {
        extends: 'meridian',
        zh: '品牌专刊',
        en: 'Brand Edition',
        mood: '自定义品牌主题示例，自动通过 WCAG 对比度校验',
        accent: '#1a4f8b',
        accent2: '#c84b31',
        chapter: 'index',
        font_preset: 'editorial',
      },
    },
  }, null, 2) + '\n'
}
