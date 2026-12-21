#!/usr/bin/env node
// Standalone CLI for PDF Atelier: render Markdown (with optional YAML frontmatter)
// to art-directed PDFs (single, batch or --watch), browse themes, init config,
// or emit editable starters.

import fs from 'node:fs'
import path from 'node:path'
import pkg from '../package.json' with { type: 'json' }
import { resolveOutput, writeOutputs } from '../lib/output.js'
import { checkDocument, composeHtml, composePdf, DOC_TYPES, formatReport } from '../lib/compose.js'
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
  --check [--json]           Check every input without printing; exit 1 on warnings/errors
  --strict                   Refuse to write on warnings, including print-time failures
  --watch                    Watch input Markdown file(s) and re-render on save
  --chrome <path>            Explicit Chrome/Edge executable path
  -v, --version              Show installed version
  -h, --help                 Show this help
`

function parseFlags(argv) {
  const pos = []
  const flags = Object.create(null)
  const values = new Set([
    'theme', 'doc-type', 'cover', 'chapter-style', 'font-preset', 'cover-image', 'logo',
    'motif', 'palette', 'page-size', 'margins', 'columns', 'lang', 'title', 'subtitle',
    'kicker', 'author', 'org', 'date', 'brief', 'watermark', 'footer', 'page-numbers',
    'font-scale', 'custom-css', 'config', 'chrome', 'collection', 'out',
  ])
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '-h' || a === '--help') flags.help = true
    else if (a === '-v' || a === '--version') flags.version = true
    else if (a === '--check') flags.check = true
    else if (a === '--strict') flags.strict = true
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
    else if (a === '--') {
      pos.push(...argv.slice(i + 1))
      break
    } else if (a.startsWith('-')) {
      const key = a === '-o' ? 'out' : a.slice(2)
      if ((!a.startsWith('--') && a !== '-o') || !values.has(key)) throw new Error('unknown option: ' + a)
      const value = argv[++i]
      if (!value || value.startsWith('--') || value === '-o' || value === '-h') throw new Error('missing value for ' + a)
      flags[key === 'cover' ? 'cover_layout' : key] = value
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
    if (!['ink', 'paper', 'accent', 'accent2', 'accent3', 'deep'].includes(k) || !v || pair.split('=').length !== 2) {
      throw new Error('invalid --palette entry: ' + pair)
    }
    out[k] = v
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
        if (/\.(md|markdown)$/i.test(entry) && fs.statSync(path.join(full, entry)).isFile()) files.push(path.join(full, entry))
      }
    } else {
      if (!/\.(md|markdown|txt)$/i.test(full)) throw new Error('expected .md, .markdown or .txt input: ' + item)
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
    ...(flags.cover_layout ? { cover_layout: flags.cover_layout } : {}),
    ...(flags.strict ? { strict: true } : {}),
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

async function preflight(rawInputs, flags) {
  if (flags.watch || flags.out || flags.html_only || flags.keep_html || flags.force) {
    throw new Error('--check does not take output or watch options')
  }
  const root = process.cwd()
  const checks = []
  for (const item of rawInputs) {
    try {
      const inputs = collectInputs([item])
      if (!inputs.length) throw new Error('no Markdown files found: ' + item)
      for (const file of inputs) {
        const input = path.relative(root, file)
        try {
          const args = buildRenderArgs(file, '', root, flags)
          checks.push({ input, ...await checkDocument(args, { root }) })
        } catch (error) {
          checks.push({ input, ok: false, error: error.message })
        }
      }
    } catch (error) {
      checks.push({ input: item, ok: false, error: error.message })
    }
  }
  if (checks.some(r => !r.ok)) process.exitCode = 1
  if (flags.json) console.log(JSON.stringify(checks, null, 2))
  else for (const r of checks) {
    console.log([r.input + (r.ok ? ' OK' : r.error ? ' ERROR' : ' WARN'), ...(r.error ? [r.error] : r.warnings)].join('\n  '))
  }
}

async function main() {
  const { pos, flags } = parseFlags(process.argv.slice(2))
  if (flags.version) return console.log(pkg.version)
  if (flags.help || process.argv.length === 2) return console.log(HELP)
  const cmd = pos[0]
  if (flags.check && ['init', 'themes', 'starter'].includes(cmd)) throw new Error('--check expects Markdown inputs')
  if (cmd === 'init') {
    const target = resolveOutput(process.cwd(), 'atelier.config.json', '.json')
    if (fs.existsSync(target) && !flags.force) {
      throw new Error('atelier.config.json already exists (pass --force to overwrite)')
    }
    writeOutputs([[target, starterConfig()]])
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
    if (flags.check) return preflight(rawInputs, flags)
    const inputs = collectInputs(rawInputs)
    if (inputs.length === 0) throw new Error('no Markdown files found')
    const root = process.cwd()
    if (flags.json) throw new Error('use --check --json for a machine-readable report')
    const hasDirectory = rawInputs.some(item => fs.statSync(item).isDirectory())
    const batch = hasDirectory || inputs.length > 1 || (flags.out && fs.statSync(flags.out, { throwIfNoEntry: false })?.isDirectory())
    const ext = flags.html_only ? '.html' : '.pdf'
    const outputs = new Set()
    const jobs = inputs.map(input => {
      const stem = path.parse(input).name
      const directory = flags.out ? path.resolve(root, flags.out) : path.dirname(input)
      const name = batch ? path.join(directory, stem + ext) : flags.out ?? path.join(path.dirname(input), stem + ext)
      const output = resolveOutput(root, name, ext)
      const key = process.platform === 'linux' ? output : output.normalize('NFC').toLowerCase()
      if (outputs.has(key)) throw new Error('output collision: ' + output)
      outputs.add(key)
      return { input, output }
    })

    const renderOne = async ({ input, output }) => {
      const source = path.relative(root, input)
      try {
        const args = buildRenderArgs(input, output, root, flags)
        if (flags.html_only) {
          const res = await composeHtml(args, { root })
          writeOutputs([[output, res.html]])
          for (const warning of res.warnings) console.warn(source + ': ' + warning)
          console.log('html written: ' + path.relative(root, output) + ' (theme=' + res.theme + ', type=' + res.doc_type + ', size=' + res.page_size + ')')
        } else {
          console.log(formatReport(await composePdf(args, { root, chromePath: flags.chrome })))
        }
      } catch (error) {
        process.exitCode = 1
        console.error('pdf-atelier: ' + source + ': ' + error.message)
      }
    }

    for (const job of jobs) await renderOne(job)
    if (flags.watch) {
      console.log('Watching ' + jobs.length + ' file(s) for changes... (Ctrl+C to stop)')
      for (const job of jobs) {
        // Poll the path so editors replacing a file by rename don't break the watch.
        let active = false
        let dirty = false
        fs.watchFile(job.input, { interval: 250 }, async () => {
          dirty = true
          if (active) return
          active = true
          while (dirty) {
            dirty = false
            await renderOne(job)
          }
          active = false
        })
      }
    }
  }
}

try {
  await main()
} catch (error) {
  if (process.argv.includes('--check') && process.argv.includes('--json')) {
    console.log(JSON.stringify([{ input: null, ok: false, error: error.message }]))
  } else console.error('pdf-atelier: ' + error.message)
  process.exitCode = 1
}
