#!/usr/bin/env node
// Standalone CLI for PDF Atelier: render Markdown (with optional YAML frontmatter)
// to art-directed PDFs, browse themes, or emit editable starters.

import path from 'node:path'
import { composePdf, formatReport } from '../lib/compose.js'
import { starter } from '../lib/starters.js'
import { COLLECTIONS, THEMES, recommendTheme, themeCatalog, themeId } from '../lib/themes.js'

const HELP = `PDF Atelier CLI

Usage:
  pdf-atelier <input.md> [options]
  pdf-atelier themes [--collection <${COLLECTIONS.join('|')}>] [--brief <text>] [--theme <name>]
  pdf-atelier starter <theme> [--json]

Render options:
  -o, --out <file.pdf>       Output PDF path (default: input stem + .pdf)
  --theme <id|name>          Theme id, Chinese name, or English name (default: auto)
  --doc-type <type>          auto | report | book | article | brief
  --cover <layout>           Cover layout override (e.g. horizon, frame, banderole, corner)
  --cover-image <file>       Local image file for cover art
  --motif <name>             Generative vector motif override
  --page-size <size>         A4 | Letter | B5 | A5 | A4-landscape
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
  --page-numbers <mode>      simple | of_total | none
  --font-scale <0.8-1.25>    Body font scale multiplier
  --toc / --no-toc           Enable or disable table of contents
  --cover-page / --no-cover  Enable or disable cover page
  --back-cover               Include a back cover colophon
  --keep-html                Save intermediate HTML beside the PDF
  --chrome <path>            Explicit Chrome/Edge executable path
  -h, --help                 Show this help
`

function parseFlags(argv) {
  const pos = []
  const flags = {}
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
    else if (a === '-o' || a === '--out') flags.out = argv[++i]
    else if (a.startsWith('--')) {
      const key = a.slice(2)
      flags[key] = argv[++i]
    } else {
      pos.push(a)
    }
  }
  return { pos, flags }
}

const { pos, flags } = parseFlags(process.argv.slice(2))
if (flags.help || pos.length === 0) {
  console.log(HELP)
  process.exit(0)
}

const cmd = pos[0]
try {
  if (cmd === 'themes') {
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
    const inputPath = cmd === 'render' ? pos[1] : cmd
    if (!inputPath) throw new Error('provide an input Markdown file')
    const root = process.cwd()
    const outPath = flags.out ?? inputPath.replace(/\.(md|markdown|txt)$/i, '') + '.pdf'
    const args = {
      path: path.isAbsolute(outPath) ? path.relative(root, outPath) : outPath,
      body_path: path.isAbsolute(inputPath) ? path.relative(root, inputPath) : inputPath,
      ...(flags.theme ? { theme: flags.theme } : {}),
      ...(flags['doc-type'] ? { doc_type: flags['doc-type'] } : {}),
      ...(flags.cover && typeof flags.cover === 'string' ? { cover_layout: flags.cover } : {}),
      ...(typeof flags.cover === 'boolean' ? { cover: flags.cover } : {}),
      ...(flags['cover-image'] ? { cover_image: flags['cover-image'] } : {}),
      ...(flags.motif ? { motif: flags.motif } : {}),
      ...(flags['page-size'] ? { page_size: flags['page-size'] } : {}),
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
      ...(flags['page-numbers'] ? { page_numbers: flags['page-numbers'] } : {}),
      ...(flags['font-scale'] ? { font_scale: Number(flags['font-scale']) } : {}),
      ...(flags.toc !== undefined ? { toc: flags.toc } : {}),
      ...(flags.back_cover ? { back_cover: true } : {}),
      ...(flags.keep_html ? { keep_html: true } : {}),
    }
    const report = await composePdf(args, { root, chromePath: flags.chrome })
    console.log(formatReport(report))
  }
} catch (error) {
  console.error(`pdf-atelier: ${error.message}`)
  process.exit(1)
}
