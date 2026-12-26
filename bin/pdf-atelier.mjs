#!/usr/bin/env node
// Standalone CLI for PDF Atelier: render Markdown (with optional YAML frontmatter)
// to art-directed PDFs (single, merged book, manifest build, parallel batch or warm
// --watch with incremental SHA-256 caching), browse themes, init config, or emit starters.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import pkg from '../package.json' with { type: 'json' }
import { resolveOutput, writeOutputs } from '../lib/output.js'
import { checkDocument, composeHtml, composePdf, DOC_TYPES, formatReport, prepareDocument } from '../lib/compose.js'
import { starterConfig } from '../lib/config.js'
import { computeBuildHash, loadBookManifest } from '../lib/integrate.js'
import { PdfEngine } from '../lib/render.js'
import { starter } from '../lib/starters.js'
import { CHAPTER_STYLES, COLLECTIONS, FONT_PRESETS, THEMES, recommendTheme, themeCatalog, themeId } from '../lib/themes.js'

const HELP = `PDF Atelier CLI

Usage:
  pdf-atelier <input.md|dir...> [options]
  pdf-atelier build [atelier.book.json] [options]
  pdf-atelier themes [--collection <${COLLECTIONS.join('|')}>] [--brief <text>] [--theme <name>]
  pdf-atelier starter <theme> [--json]
  pdf-atelier init [--force]

Integration & speed options:
  --merge                    Combine multiple Markdown files / directory into ONE PDF
  --bib <file>               BibTeX (.bib) or JSON bibliography file for [@citekey]
  --cite-style <mode>        numeric (default) | author-year
  --var <k=v,...>            Template variables for [[var:k]] interpolation
  --concurrency <N>          Parallel PDF tabs for batch rendering (default: auto, up to 4)
  --cache                    Skip unchanged outputs via SHA-256 incremental build cache
  --fast                     Fast draft mode (skip multi-density stub tightening)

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
  --version-label <text>     Document version label on cover (e.g. v2.0)
  --status <text>            Cover status badge (e.g. DRAFT, FINAL, RFC)
  --doi <text>               DOI printed on cover / paper header
  --url <text>               Canonical URL (paired with --cover-qr for offline QR code)
  --tags <a,b,c>             Cover subject tags
  --cover-qr                 Render an offline SVG QR code of --url on cover & back cover
  --reading-time             Print word count & estimated reading time on cover
  --brief <text>             Subject summary for auto theme ranking
  --watermark <text>         Subtle diagonal watermark across interior pages
  --footer <text>            Bottom-left running footer text (supports {title},{author},{date})
  --no-running-head          Disable interior running headers
  --page-numbers <mode>      simple | of_total | none
  --font-scale <0.8-1.25>    Body font scale multiplier
  --toc / --no-toc           Enable or disable table of contents
  --lof / --lot / --loe      Include List of Figures / List of Tables / List of Equations
  --cover-page / --no-cover  Enable or disable cover page
  --back-cover               Include a back cover colophon
  --custom-css <file>        Append custom CSS file after theme styles
  --config <file>            Explicit atelier.config.json path
  --keep-html                Save intermediate HTML beside the PDF
  --html-only                Write rendered HTML without invoking Chrome
  --check [--json]           Check every input without printing; exit 1 on warnings/errors
  --strict                   Refuse to write on warnings, including print-time failures
  --watch                    Keep Chrome warm and re-render automatically on file changes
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
    'bib', 'cite-style', 'var', 'concurrency', 'version-label', 'status', 'doi', 'url', 'tags',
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
    else if (a === '--merge' || a === '--combine') flags.merge = true
    else if (a === '--cache') flags.cache = true
    else if (a === '--fast') flags.fast = true
    else if (a === '--cover-qr') flags.cover_qr = true
    else if (a === '--reading-time') flags.reading_time = true
    else if (a === '--no-running-head') flags.running_head = false
    else if (a === '--lof') flags.list_of_figures = true
    else if (a === '--lot') flags.list_of_tables = true
    else if (a === '--loe') flags.list_of_equations = true
    else if (a === '--') {
      pos.push(...argv.slice(i + 1))
      break
    } else if (a.startsWith('-')) {
      const key = a === '-o' ? 'out' : a.slice(2)
      if ((!a.startsWith('--') && a !== '-o') || !values.has(key)) throw new Error('unknown option: ' + a)
      const value = argv[++i]
      if (!value || value.startsWith('--') || value === '-o' || value === '-h') throw new Error('missing value for ' + a)
      if (key === 'var') {
        flags.vars = flags.vars ?? []
        flags.vars.push(value)
      } else {
        flags[key === 'cover' ? 'cover_layout' : key] = value
      }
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

function parseVarsFlags(list) {
  if (!Array.isArray(list) || list.length === 0) return undefined
  const out = {}
  for (const raw of list) {
    for (const pair of String(raw).split(',')) {
      const idx = pair.indexOf('=')
      if (idx <= 0) throw new Error('invalid --var entry (expected key=value): ' + pair)
      out[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim()
    }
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

function buildRenderArgs(inputPath, outPath, root, flags, extra = {}) {
  const customCss = flags['custom-css'] ? fs.readFileSync(path.resolve(root, flags['custom-css']), 'utf8') : undefined
  const palette = parsePaletteFlag(flags.palette)
  const vars = parseVarsFlags(flags.vars)
  const tags = flags.tags ? String(flags.tags).split(/[,，|]/).map(s => s.trim()).filter(Boolean) : undefined
  const bodyPath = Array.isArray(inputPath)
    ? inputPath.map(p => (path.isAbsolute(p) ? path.relative(root, p) : p))
    : inputPath
      ? (path.isAbsolute(inputPath) ? path.relative(root, inputPath) : inputPath)
      : undefined
  return {
    path: outPath ? (path.isAbsolute(outPath) ? path.relative(root, outPath) : outPath) : '',
    ...(bodyPath !== undefined ? { body_path: bodyPath } : {}),
    ...(flags.theme ? { theme: flags.theme } : {}),
    ...(flags['doc-type'] ? { doc_type: flags['doc-type'] } : {}),
    ...(flags.cover_layout ? { cover_layout: flags.cover_layout } : {}),
    ...(flags.strict ? { strict: true } : {}),
    ...(flags.fast ? { fast: true } : {}),
    ...(typeof flags.cover === 'boolean' ? { cover: flags.cover } : {}),
    ...(flags['chapter-style'] ? { chapter_style: flags['chapter-style'] } : {}),
    ...(flags['font-preset'] ? { font_preset: flags['font-preset'] } : {}),
    ...(flags['cover-image'] ? { cover_image: flags['cover-image'] } : {}),
    ...(flags.logo ? { logo: flags.logo } : {}),
    ...(flags.motif ? { motif: flags.motif } : {}),
    ...(palette ? { palette } : {}),
    ...(vars ? { vars } : {}),
    ...(flags.bib ? { bib: flags.bib } : {}),
    ...(flags['cite-style'] ? { cite_style: flags['cite-style'] } : {}),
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
    ...(flags['version-label'] ? { version: flags['version-label'] } : {}),
    ...(flags.status ? { status: flags.status } : {}),
    ...(flags.doi ? { doi: flags.doi } : {}),
    ...(flags.url ? { url: flags.url } : {}),
    ...(tags?.length ? { tags } : {}),
    ...(flags.cover_qr ? { cover_qr: true } : {}),
    ...(flags.reading_time ? { reading_time: true } : {}),
    ...(flags.brief ? { brief: flags.brief } : {}),
    ...(flags.watermark ? { watermark: flags.watermark } : {}),
    ...(flags.footer ? { footer_note: flags.footer } : {}),
    ...(flags.running_head === false ? { running_head: false } : {}),
    ...(flags['page-numbers'] ? { page_numbers: flags['page-numbers'] } : {}),
    ...(flags['font-scale'] ? { font_scale: Number(flags['font-scale']) } : {}),
    ...(flags.toc !== undefined ? { toc: flags.toc } : {}),
    ...(flags.list_of_figures ? { list_of_figures: true } : {}),
    ...(flags.list_of_tables ? { list_of_tables: true } : {}),
    ...(flags.list_of_equations ? { list_of_equations: true } : {}),
    ...(flags.back_cover ? { back_cover: true } : {}),
    ...(flags.keep_html ? { keep_html: true } : {}),
    ...(flags.config ? { config_path: flags.config } : {}),
    ...(customCss ? { custom_css: customCss } : {}),
    ...extra,
  }
}

function loadCacheFile(cachePath) {
  try {
    if (fs.existsSync(cachePath)) return JSON.parse(fs.readFileSync(cachePath, 'utf8'))
  } catch { /* ignore corrupt cache */ }
  return {}
}

function saveCacheFile(cachePath, cacheObj) {
  try {
    fs.writeFileSync(cachePath, JSON.stringify(cacheObj, null, 2))
  } catch { /* non-fatal */ }
}

async function preflight(rawInputs, flags) {
  if (flags.watch || flags.out || flags.html_only || flags.keep_html || flags.force) {
    throw new Error('--check does not take output or watch options')
  }
  const root = process.cwd()
  const checks = []
  if (flags.merge) {
    try {
      const inputs = collectInputs(rawInputs)
      if (!inputs.length) throw new Error('no Markdown files found')
      const args = buildRenderArgs(inputs, '', root, flags)
      checks.push({ input: inputs.map(f => path.relative(root, f)).join('+'), ...await checkDocument(args, { root }) })
    } catch (error) {
      checks.push({ input: rawInputs.join('+'), ok: false, error: error.message })
    }
  } else {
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
  }
  if (checks.some(r => !r.ok)) process.exitCode = 1
  if (flags.json) console.log(JSON.stringify(checks, null, 2))
  else for (const r of checks) {
    console.log([r.input + (r.ok ? ' OK' : r.error ? ' ERROR' : ' WARN'), ...(r.error ? [r.error] : r.warnings)].join('\n  '))
  }
}

async function runBuildManifest(pos, flags) {
  const root = process.cwd()
  const manifestPath = pos[1] ?? 'atelier.book.json'
  const manifest = loadBookManifest(manifestPath, root)
  const ext = flags.html_only ? '.html' : '.pdf'
  const targetOut = flags.out ?? manifest.output ?? (path.parse(manifest.manifestPath).name + ext)
  const output = resolveOutput(root, targetOut, ext)
  const args = buildRenderArgs(null, output, root, flags, { manifest: path.relative(root, manifest.manifestPath) })
  if (flags.check) {
    const report = await checkDocument(args, { root })
    if (!report.ok) process.exitCode = 1
    if (flags.json) console.log(JSON.stringify([{ input: manifestPath, ...report }], null, 2))
    else console.log([manifestPath + (report.ok ? ' OK' : ' WARN'), ...report.warnings].join('\n  '))
    return
  }
  if (flags.html_only) {
    const res = await composeHtml(args, { root })
    writeOutputs([[output, res.html]])
    for (const warning of res.warnings) console.warn(manifestPath + ': ' + warning)
    console.log('html written: ' + path.relative(root, output) + ' (theme=' + res.theme + ', type=' + res.doc_type + ', size=' + res.page_size + ')')
  } else {
    console.log(formatReport(await composePdf(args, { root, chromePath: flags.chrome })))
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
  } else if (cmd === 'build') {
    await runBuildManifest(pos, flags)
  } else {
    const rawInputs = cmd === 'render' ? pos.slice(1) : pos
    if (rawInputs.length === 0) throw new Error('provide an input Markdown file or directory')
    if (flags.check) return preflight(rawInputs, flags)
    const inputs = collectInputs(rawInputs)
    if (inputs.length === 0) throw new Error('no Markdown files found')
    const root = process.cwd()
    if (flags.json) throw new Error('use --check --json for a machine-readable report')
    const ext = flags.html_only ? '.html' : '.pdf'

    let jobs
    if (flags.merge) {
      const defaultName = path.parse(inputs[0]).name + '-merged' + ext
      const output = resolveOutput(root, flags.out ?? path.join(path.dirname(inputs[0]), defaultName), ext)
      jobs = [{ input: inputs, label: inputs.map(f => path.relative(root, f)).join(' + '), output }]
    } else {
      const hasDirectory = rawInputs.some(item => fs.statSync(item).isDirectory())
      const batch = hasDirectory || inputs.length > 1 || (flags.out && fs.statSync(flags.out, { throwIfNoEntry: false })?.isDirectory())
      const outputs = new Set()
      jobs = inputs.map(input => {
        const stem = path.parse(input).name
        const directory = flags.out ? path.resolve(root, flags.out) : path.dirname(input)
        const name = batch ? path.join(directory, stem + ext) : flags.out ?? path.join(path.dirname(input), stem + ext)
        const output = resolveOutput(root, name, ext)
        const key = process.platform === 'linux' ? output : output.normalize('NFC').toLowerCase()
        if (outputs.has(key)) throw new Error('output collision: ' + output)
        outputs.add(key)
        return { input, label: path.relative(root, input), output }
      })
    }

    const cachePath = path.join(root, '.atelier-cache.json')
    const cache = flags.cache ? loadCacheFile(cachePath) : null
    let cacheDirty = false

    const requestedConcurrency = flags.concurrency ? Number(flags.concurrency) : Math.max(1, Math.min(4, os.cpus().length))
    if (!Number.isInteger(requestedConcurrency) || requestedConcurrency < 1) {
      throw new Error('--concurrency must be a positive integer')
    }

    let sharedEngine = null
    const ensureEngine = async () => {
      if (!sharedEngine || !sharedEngine.alive) {
        sharedEngine = await PdfEngine.start({ chromePath: flags.chrome })
      }
      return sharedEngine
    }

    const renderOne = async (job, engine = null) => {
      const source = job.label
      try {
        const args = buildRenderArgs(job.input, job.output, root, flags)
        if (cache && fs.existsSync(job.output)) {
          const prep = await prepareDocument(args, { root })
          const hash = computeBuildHash({
            args,
            configPath: prep.config.path,
            dependencies: [...prep.renderer.dependencies],
            version: pkg.version,
          })
          if (cache[job.output] === hash) {
            console.log(`cached (unchanged): ${path.relative(root, job.output)}`)
            return { dependencies: [...prep.renderer.dependencies] }
          }
          job._pendingHash = hash
        }
        if (flags.html_only) {
          const res = await composeHtml(args, { root })
          writeOutputs([[job.output, res.html]])
          for (const warning of res.warnings) console.warn(source + ': ' + warning)
          console.log('html written: ' + path.relative(root, job.output) + ' (theme=' + res.theme + ', type=' + res.doc_type + ', size=' + res.page_size + ')')
          if (cache) {
            cache[job.output] = job._pendingHash ?? computeBuildHash({ args, configPath: res.config_path, dependencies: res.dependencies, version: pkg.version })
            cacheDirty = true
          }
          return res
        } else {
          const eng = engine ?? (jobs.length > 1 || flags.watch ? await ensureEngine() : null)
          const res = await composePdf(args, { root, chromePath: flags.chrome, engine: eng })
          console.log(formatReport(res))
          if (cache) {
            cache[job.output] = job._pendingHash ?? computeBuildHash({ args, dependencies: res.dependencies, version: pkg.version })
            cacheDirty = true
          }
          return res
        }
      } catch (error) {
        process.exitCode = 1
        console.error('pdf-atelier: ' + source + ': ' + error.message)
        return null
      }
    }

    try {
      const results = []
      if (!flags.html_only && jobs.length > 1) {
        const eng = await ensureEngine()
        const workers = Math.min(requestedConcurrency, jobs.length)
        let cursor = 0
        await Promise.all(Array.from({ length: workers }, async () => {
          while (true) {
            const idx = cursor++
            if (idx >= jobs.length) break
            results[idx] = await renderOne(jobs[idx], eng)
          }
        }))
      } else {
        for (let i = 0; i < jobs.length; i += 1) {
          results[i] = await renderOne(jobs[i], sharedEngine)
        }
      }
      if (cache && cacheDirty) saveCacheFile(cachePath, cache)

      if (flags.watch) {
        const watched = new Map() // filePath -> Set<job>
        const attachWatch = (file, job) => {
          if (!watched.has(file)) {
            watched.set(file, new Set())
            let active = false
            let dirty = false
            fs.watchFile(file, { interval: 250 }, async () => {
              dirty = true
              if (active) return
              active = true
              while (dirty) {
                dirty = false
                for (const targetJob of watched.get(file)) {
                  const res = await renderOne(targetJob, sharedEngine)
                  if (res?.dependencies) for (const dep of res.dependencies) attachWatch(dep, targetJob)
                }
                if (cache && cacheDirty) { saveCacheFile(cachePath, cache); cacheDirty = false }
              }
              active = false
            })
          }
          watched.get(file).add(job)
        }
        jobs.forEach((job, idx) => {
          for (const f of [job.input].flat()) attachWatch(f, job)
          if (results[idx]?.dependencies) for (const dep of results[idx].dependencies) attachWatch(dep, job)
        })
        const shutdown = async () => {
          for (const f of watched.keys()) fs.unwatchFile(f)
          await sharedEngine?.close().catch(() => {})
          process.exit(0)
        }
        process.once('SIGINT', shutdown)
        process.once('SIGTERM', shutdown)
        console.log(`Watching ${watched.size} file(s) with warm engine... (Ctrl+C to stop)`)
      }
    } finally {
      if (!flags.watch) await sharedEngine?.close().catch(() => {})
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
