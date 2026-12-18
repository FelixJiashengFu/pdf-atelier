#!/usr/bin/env node
// Standalone CLI for PDF Atelier: render Markdown (with optional YAML frontmatter)
// to art-directed PDFs (single, batch or --watch), browse themes, init config,
// or emit editable starters.

import fs from 'node:fs'
import path from 'node:path'
import { composeHtml, composePdf, DOC_TYPES, formatReport } from '../lib/compose.js'
import { starterConfig } from '../lib/config.js'
import { starter } from '../lib/starters.js'
import { CHAPTER_STYLES, COLLECTIONS, FONT_PRESETS, THEMES, recommendTheme, themeCatalog, themeId } from '../lib/themes.js'

const HELP = `PDF Atelier CLI

Usage:
  pdf-atelier <input.md|dir...> [options]
  pdf-atelier themes [--collection <${COLLECTIONS.join('|')}>] [--brief <text>] [--theme <name>]
  pdf-atelier starter <theme> [--json]
  pdf-atelier init [--force]

Render options:
  -o, --out <file.pdf|dir>   Output PDF path (or output directory for batch rendering)
  --theme <id|name>          Theme id, Chinese name, English name, or custom config theme
  --doc-type <type>          ${DOC_TYPES.join(' | ')}
  --cover <layout>           Cover layout override (e.g. horizon, frame, banderole, corner)
  --chapter-style <style>    ${CHAPTER_STYLES.join(' | ')}
  --font-preset <preset>     ${Object.keys(FONT_PRESETS).join(' | ')}
  --cover-image <file>       Local image file for cover art
  --logo <file>              Local logo image (SVG/PNG/JPG) on cover / masthead
  --motif <name>             Generative vector motif override
  --palette <k=#hex,...>     Override palette tokens, e.g. accent=#1a4f8b,accent2=#c84b31
  --page-size <size>         A4 | Letter | B5 | A5 | A4-landscape | 16:9 | 4:3 | square
  --margins <mode>           compact | normal | wide
  --columns <1|2>            Body column count (1 or 2)
  --lang <zh|en>             Language override
  --title <text>             Document title
  --subtitle <text>          Document subtitle
  --kicker <text>            Small label above the title
  --author <text>            Author name
  --org <text>               Organisation / course
  --date <text>              Printed date
  --brief <text>             Subject summary for auto theme ranking
  --watermark <text>         Subtle diagonal watermark across interior pages
  --footer <text>            Bottom-left running footer text
  --no-running-head          Disable interior running headers
  --page-numbers <mode>      simple | of_total | none
  --font-scale <0.8-1.25>    Body font scale multiplier
  --toc / --no-toc           Enable or disable table of contents
  --lof / --lot              Include List of Figures / List of Tables
  --cover-page / --no-cover  Enable or disable cover page
  --back-cover               Include a back cover colophon
  --custom-css <file>        Append custom CSS file after theme styles
  --config <file>            Explicit atelier.config.json path
  --keep-html                Save intermediate HTML beside the PDF
  --html-only                Write rendered HTML without invoking Chrome
  --watch                    Watch input Markdown file(s) and re-render on save
  --chrome <path>            Explicit Chrome/Edge executable path
  -h, --help                 Show this help
`

function parseFlags(argv) {
  const pos = []
  const flags = {}
  const bools = new Set([
    '--help', '-h', '--json', '--toc', '--no-toc', '--cover-page', '--no-cover',
    '--back-cover', '--keep-html', '--html-only', '--watch', '--force',
    '--no-running-head', '--lof', '--lot',
  ])
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '-h' || a === '--help') flags.help = true
    else if (a === '--json') flags.json = true
    else if (a === '--toc') flags.toc = true
    else if (a === '--no-toc') flags.toc = false
    else if (a === '--cover-page') flags.cover = true
    else if (a === '--no-cover') flags.cover = false
    else if (a === '--back-cover') flags.back_cover = true
    else if (a === '--keep-html') flags.keep_html = true
    else if (a === '--html-only') flags.html_only = true
    else if (a === '--watch') flags.watch = true
    else if (a === '--force') flags.force = true
    else if (a === '--no-running-head') flags.running_head = false
    else if (a === '--lof') flags.list_of_figures = true
    else if (a === '--lot') flags.list_of_tables = true
    else if (a === '-o' || a === '--out') flags.out = argv[++i]
    else if (a.startsWith('--') && !bools.has(a)) {
      const key = a.slice(2)
      flags[key] = argv[++i]
    } else {
      pos.push(a)
    }
  }
  return { pos, flags }
}

function parsePaletteFlag(raw) {
  if (!raw) return undefined
  const out = {}
  for (const pair of String(raw).split(',')) {
    const [k, v] = pair.split('=').map(s => s?.trim())
    if (k && v) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

function collectInputs(rawArgs) {
  const files = []
  for (const item of rawArgs) {
    const full = path.resolve(item)
    if (!fs.existsSync(full)) throw new Error(`input not found: ${item}`)
    if (fs.statSync(full).isDirectory()) {
      for (const entry of fs.readdirSync(full).sort()) {
        if (/\.(md|markdown)$/i.test(entry)) files.push(path.join(full, entry))
      }
    } else {
      files.push(full)
    }
  }
  return files
}

function buildRenderArgs(inputPath, outPath, root, flags) {
  const customCss = flags['custom-css'] ? fs.readFileSync(path.resolve(root, flags['custom-css']), 'utf8') : undefined
  const palette = parsePaletteFlag(flags.palette)
  return {
    path: path.isAbsolute(outPath) ? path.relative(root, outPath) : outPath,
    body_path: path.isAbsolute(inputPath) ? path.relative(root, inputPath) : inputPath,
    ...(flags.theme ? { theme: flags.theme } : {}),
    ...(flags['doc-type'] ? { doc_type: flags['doc-type'] } : {}),
    ...(flags.cover && typeof flags.cover === 'string' ? { cover_layout: flags.cover } : {}),
    ...(typeof flags.cover === 'boolean' ? { cover: flags.cover } : {}),
    ...(flags['chapter-style'] ? { chapter_style: flags['chapter-style'] } : {}),
    ...(flags['font-preset'] ? { font_preset: flags['font-preset'] } : {}),
    ...(flags['cover-image'] ? { cover_image: flags['cover-image'] } : {}),
    ...(flags.logo ? { logo: flags.logo } : {}),
    ...(flags.motif ? { motif: flags.motif } : {}),
    ...(palette ? { palette } : {}),
    ...(flags['page-size'] ? { page_size: flags['page-size'] } : {}),
    ...(flags.margins ? { margins: flags.margins } : {}),
    ...(flags.columns ? { columns: Number(flags.columns) } : {}),
    ...(flags.lang ? { lang: flags.lang } : {}),
    ...(flags.title ? { title: flags.title } : {}),
    ...(flags.subtitle ? { subtitle: flags.subtitle } : {}),
    ...(flags.kicker ? { kicker: flags.kicker } : {}),
    ...(flags.author ? { author: flags.author } : {}),
    ...(flags.org ? { org: flags.org } : {}),
    ...(flags.date ? { date: flags.date } : {}),
    ...(flags.brief ? { brief: flags.brief } : {}),
    ...(flags.watermark ? { watermark: flags.watermark } : {}),
    ...(flags.footer ? { footer_note: flags.footer } : {}),
    ...(flags.running_head === false ? { running_head: false } : {}),
    ...(flags['page-numbers'] ? { page_numbers: flags['page-numbers'] } : {}),
    ...(flags['font-scale'] ? { font_scale: Number(flags['font-scale']) } : {}),
    ...(flags.toc !== undefined ? { toc: flags.toc } : {}),
    ...(flags.list_of_figures ? { list_of_figures: true } : {}),
    ...(flags.list_of_tables ? { list_of_tables: true } : {}),
    ...(flags.back_cover ? { back_cover: true } : {}),
    ...(flags.keep_html ? { keep_html: true } : {}),
    ...(flags.config ? { config_path: flags.config } : {}),
    ...(customCss ? { custom_css: customCss } : {}),
  }
}

const { pos, flags } = parseFlags(process.argv.slice(2))
if (flags.help || pos.length === 0) {
  console.log(HELP)
  process.exit(0)
}

const cmd = pos[0]
try {
  if (cmd === 'init') {
    const target = path.resolve(process.cwd(), 'atelier.config.json')
    if (fs.existsSync(target) && !flags.force) {
      throw new Error('atelier.config.json already exists (pass --force to overwrite)')
    }
    fs.writeFileSync(target, starterConfig(), 'utf8')
    console.log(`Created ${target}`)
  } else if (cmd === 'themes') {
    const id = flags.theme ? themeId(flags.theme) : null
    const list = themeCatalog().filter(t => (!id || t.id === id) && (!flags.collection || t.collection === flags.collection))
    if (!list.length) throw new Error('No themes match the filter')
    if (!id && flags.brief) {
      const rank = new Map(recommendTheme({ brief: flags.brief }).map((r, i) => [r.theme, i]))
      list.sort((a, b) => rank.get(a.id) - rank.get(b.id))
    }
    if (flags.json) {
      console.log(JSON.stringify(id ? { theme: list[0], starter: starter(id) } : list, null, 2))
    } else {
      for (const t of list) {
        console.log(`${t.id.padEnd(13)} [${t.collection.padEnd(7)}] ${t.name} (${t.english}) — ${t.mood}`)
      }
    }
  } else if (cmd === 'starter') {
    const raw = pos[1]
    if (!raw) throw new Error('specify a theme id or name, e.g. pdf-atelier starter monolith')
    const id = themeId(raw)
    const sample = starter(id)
    if (flags.json) {
      console.log(JSON.stringify(sample, null, 2))
    } else {
      const meta = [
        '---',
        `theme: ${sample.theme}`,
        `doc_type: ${sample.doc_type}`,
        `number_chapters: ${sample.number_chapters}`,
        `title: "${sample.title}"`,
        `subtitle: "${sample.subtitle}"`,
        `kicker: "${sample.kicker}"`,
        `org: "${THEMES[id].zh} / ${id}"`,
        '---',
        '',
        sample.body,
      ].join('\n')
      console.log(meta)
    }
  } else {
    const rawInputs = cmd === 'render' ? pos.slice(1) : pos
    if (rawInputs.length === 0) throw new Error('provide an input Markdown file or directory')
    const inputs = collectInputs(rawInputs)
    if (inputs.length === 0) throw new Error('no Markdown files found')
    const root = process.cwd()
    const batch = inputs.length > 1 || (flags.out && fs.existsSync(flags.out) && fs.statSync(flags.out).isDirectory())

    const renderOne = async inputPath => {
      const stem = path.basename(inputPath).replace(/\.(md|markdown|txt)$/i, '')
      const ext = flags.html_only ? '.html' : '.pdf'
      const outPath = batch
        ? path.join(flags.out ? path.resolve(root, flags.out) : path.dirname(inputPath), stem + ext)
        : (flags.out ?? inputPath.replace(/\.(md|markdown|txt)$/i, '') + ext)
      const args = buildRenderArgs(inputPath, outPath, root, flags)
      if (flags.html_only) {
        const res = await composeHtml(args, { root })
        const absOut = path.resolve(root, outPath)
        fs.mkdirSync(path.dirname(absOut), { recursive: true })
        fs.writeFileSync(absOut, res.html, 'utf8')
        console.log(`html written: ${path.relative(root, absOut)} (theme=${res.theme}, type=${res.doc_type}, size=${res.page_size})`)
      } else {
        const report = await composePdf(args, { root, chromePath: flags.chrome })
        console.log(formatReport(report))
      }
    }

    for (const file of inputs) await renderOne(file)

    if (flags.watch) {
      console.log(`Watching ${inputs.length} file(s) for changes... (Ctrl+C to stop)`)
      const timers = new Map()
      for (const file of inputs) {
        fs.watch(file, () => {
          clearTimeout(timers.get(file))
          timers.set(file, setTimeout(async () => {
            try {
              await renderOne(file)
            } catch (err) {
              console.error(`pdf-atelier: ${err.message}`)
            }
          }, 180))
        })
      }
    }
  }
} catch (error) {
  console.error(`pdf-atelier: ${error.message}`)
  process.exit(1)
}
