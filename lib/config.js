// Project-level configuration discovery and custom theme resolution.
// Searches upward from the workspace root for `atelier.config.json` or `.atelierrc.json`.

import fs from 'node:fs'
import path from 'node:path'

const CONFIG_NAMES = ['atelier.config.json', '.atelierrc.json']

const ALLOWED_DEFAULTS = new Set([
  'theme', 'palette', 'motif', 'doc_type', 'cover_layout', 'cover_image', 'logo',
  'page_size', 'lang', 'seal', 'author', 'org', 'kicker', 'watermark', 'footer_note',
  'page_numbers', 'font_scale', 'chapter_style', 'font_preset', 'margins', 'columns',
  'running_head', 'cover', 'back_cover', 'toc', 'number_chapters',
  'list_of_figures', 'list_of_tables', 'custom_css',
])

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

  const defaults = {}
  const srcDefaults = typeof raw.defaults === 'object' && raw.defaults !== null ? raw.defaults : raw
  for (const [k, v] of Object.entries(srcDefaults)) {
    if (k === 'themes' || k === 'defaults') continue
    if (ALLOWED_DEFAULTS.has(k) && v !== undefined) defaults[k] = v
  }
  const themes = {}
  if (typeof raw.themes === 'object' && raw.themes !== null && !Array.isArray(raw.themes)) {
    for (const [id, spec] of Object.entries(raw.themes)) {
      if (typeof spec !== 'object' || spec === null) continue
      const cleanId = id.trim().toLowerCase()
      if (!/^[a-z][a-z0-9_-]*$/.test(cleanId)) {
        throw new Error(`custom theme id "${id}" must match /^[a-z][a-z0-9_-]*$/`)
      }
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
