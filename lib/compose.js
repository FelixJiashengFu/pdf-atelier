// The whole pipeline: read the content, choose the art direction, typeset, print,
// read the result back, tighten stub pages, fill in the contents, review.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { analysePdf, pageMap, reviewContent, stubPages } from './inspect.js'
import { buildHtml, buildTocEntries, hasOwnNumber, MARGINS, PAGE_SIZES, plain, splitChapters } from './layout.js'
import { BodyRenderer, parseFrontmatter } from './markdown.js'
import { COVERS } from './bindings.js'
import { loadConfig } from './config.js'
import { CHAPTER_STYLES, FONT_PRESETS, MOTIFS, buildPalette, hashSeed, recommendTheme, themeId as resolveTheme } from './themes.js'
import { PdfEngine } from './render.js'

export const DOC_TYPES = ['auto', 'report', 'book', 'article', 'brief', 'deck', 'paper', 'resume', 'letter']
const PAGE_NUMBERS = ['simple', 'of_total', 'none']
const DENSITIES = [1, 0.978, 0.955]

function detectLang(text) {
  const sample = text.slice(0, 20000)
  const cjk = (sample.match(/[㐀-鿿]/g) ?? []).length
  const latin = (sample.match(/[A-Za-z]+/g) ?? []).length
  return cjk > 0 && cjk >= latin * 0.6 ? 'zh' : 'en'
}

/** Resolve an output path, refusing anything that escapes the workspace through `..` or a symlink. */
function resolveOutput(root, requested) {
  const resolvedRoot = fs.realpathSync(root)
  let target = path.resolve(resolvedRoot, requested)
  if (!path.extname(target)) target += '.pdf'
  if (path.extname(target).toLowerCase() !== '.pdf') throw new Error(`"path" must end in .pdf, got "${requested}"`)
  let probe = path.dirname(target)
  while (!fs.existsSync(probe)) probe = path.dirname(probe)
  const real = fs.realpathSync(probe)
  const rel = path.relative(resolvedRoot, real)
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`"path" must stay inside the workspace (${resolvedRoot})`)
  return target
}

function eachLineOutsideFences(text, visit) {
  let inFence = false
  return text.split('\n').map(line => {
    if (/^\s{0,3}(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence
      return line
    }
    return inFence ? line : visit(line)
  }).join('\n')
}

/**
 * A document written as one `# Title` over `##` sections is really a titled
 * document with chapters: lift the title out and promote the headings.
 */
function normalizeHeadings(body, title, numbered) {
  const h1 = []
  let h2 = 0
  eachLineOutsideFences(body, line => {
    const m = /^#\s+(.+?)\s*#*\s*$/.exec(line)
    if (m) h1.push(m[1])
    if (/^##\s/.test(line)) h2 += 1
    return line
  })
  let text = body
  let found = title
  // Explicit chapter numbering preserves a lone chapter under a distinct cover title.
  if (numbered && title && h1.length === 1 && h1[0] !== title) return { body, title }
  if (h1.length === 1 && (!title || h1[0] === title || /^\s*#\s/.test(body.trimStart().split('\n')[0]))) {
    found = title ?? h1[0]
    let removed = false
    text = eachLineOutsideFences(text, line => {
      if (!removed && /^#\s/.test(line)) {
        removed = true
        return ''
      }
      return line
    })
    if (h2 >= 2) text = eachLineOutsideFences(text, line => line.replace(/^(#{2,6})(\s)/, (_, hashes, sp) => hashes.slice(1) + sp))
  } else if (h1.length === 0 && h2 >= 3) {
    text = eachLineOutsideFences(text, line => line.replace(/^(#{2,6})(\s)/, (_, hashes, sp) => hashes.slice(1) + sp))
  }
  return { body: text, title: found }
}

function readBody(args, root) {
  if (typeof args.body === 'string' && args.body.trim() !== '') return { text: args.body, dirs: [root] }
  const sources = args.body_path === undefined ? [] : [args.body_path].flat()
  if (sources.length === 0) throw new Error('provide "body" (Markdown text) or "body_path" (Markdown file or list of files)')
  const dirs = new Set([root])
  const parts = sources.map(file => {
    const full = path.resolve(root, file)
    if (!fs.existsSync(full)) throw new Error(`body_path not found: ${file}`)
    dirs.add(path.dirname(full))
    return fs.readFileSync(full, 'utf8')
  })
  return { text: parts.join('\n\n'), dirs: [...dirs] }
}

function chooseDocType(requested, size, chapterCount, parts) {
  if (requested && requested !== 'auto') return requested
  if (parts > 0 || size > 22000) return 'book'
  if (chapterCount >= 3 || size > 3600) return 'report'
  return size < 1100 ? 'brief' : 'article'
}

/**
 * @param args - the tool arguments (see the schema in index.js).
 * @param env - { root, chromePath, signal, assetsDir }
 * @returns the delivery report.
 */
/** Prepare the resolved document model and rendered HTML without invoking Chrome. */
export async function prepareDocument(rawArgs, env) {
  const { root } = env
  const { text: loadedBody, dirs } = readBody(rawArgs, root)
  const { meta: fm, body: strippedBody } = parseFrontmatter(loadedBody)
  const defined = Object.fromEntries(Object.entries(rawArgs).filter(([, v]) => v !== undefined))
  const config = loadConfig(root, defined.config_path ?? fm.config_path)
  const mergedPalette = {
    ...(config.defaults.palette ?? {}),
    ...(fm.palette ?? {}),
    ...(defined.palette ?? {}),
  }
  const args = {
    ...config.defaults,
    ...fm,
    ...defined,
    ...(Object.keys(mergedPalette).length ? { palette: mergedPalette } : {}),
  }

  if (args.doc_type !== undefined && !DOC_TYPES.includes(args.doc_type)) throw new Error(`"doc_type" must be one of ${DOC_TYPES.join(', ')}`)
  if (args.cover_layout !== undefined && !COVERS.includes(args.cover_layout)) throw new Error(`"cover_layout" must be one of ${COVERS.join(', ')}`)
  if (args.motif !== undefined && !MOTIFS.includes(args.motif)) throw new Error(`"motif" must be one of ${MOTIFS.join(', ')}`)
  if (args.page_numbers !== undefined && !PAGE_NUMBERS.includes(args.page_numbers)) throw new Error(`"page_numbers" must be one of ${PAGE_NUMBERS.join(', ')}`)
  if (args.chapter_style !== undefined && !CHAPTER_STYLES.includes(args.chapter_style)) throw new Error(`"chapter_style" must be one of ${CHAPTER_STYLES.join(', ')}`)
  if (args.font_preset !== undefined && !Object.hasOwn(FONT_PRESETS, args.font_preset)) throw new Error(`"font_preset" must be one of ${Object.keys(FONT_PRESETS).join(', ')}`)
  if (args.margins !== undefined && typeof args.margins === 'string' && !MARGINS.includes(args.margins)) {
    throw new Error(`"margins" must be one of ${MARGINS.join(', ')} or an object {top, right, bottom, left}`)
  }
  if (args.columns !== undefined && args.columns !== 1 && args.columns !== 2) {
    throw new Error('"columns" must be 1 or 2')
  }
  if (args.font_scale !== undefined && (typeof args.font_scale !== 'number' || !Number.isFinite(args.font_scale) || args.font_scale < 0.8 || args.font_scale > 1.25)) {
    throw new Error('"font_scale" must be a number between 0.8 and 1.25')
  }

  const { body, title } = normalizeHeadings(strippedBody, args.title, args.number_chapters)
  if (!title) throw new Error('"title" is required when the body has no single top-level "# heading"')
  const lang = args.lang ?? detectLang(`${title}\n${body}`)
  const zh = lang === 'zh'

  // Art direction.
  const ranking = recommendTheme({ title, brief: args.brief ?? '', body })
  const top = ranking[0]
  const requested = args.theme && args.theme !== 'auto' ? args.theme : null
  const themeId = requested ? resolveTheme(requested, config.themes) : top.theme
  const seed = hashSeed(`${title}|${args.subtitle ?? ''}`)
  const t = buildPalette(themeId, args.palette ?? {}, seed, {
    customThemes: config.themes,
    fontPreset: args.font_preset,
    chapterStyle: args.chapter_style,
  })
  const fromTopic = ranking.find(r => r.theme === themeId)
  const motif = args.motif ?? (fromTopic && fromTopic.score > 0 ? fromTopic.motif : t.motif)
  const rationale = requested
    ? `theme "${themeId}" was requested${top.theme !== themeId ? ` (content analysis would have chosen "${top.theme}")` : ''}`
    : top.matched.length > 0
      ? `chosen from the content: ${top.matched.slice(0, 6).join(', ')}`
      : 'no strong subject signal; chosen from the title'

  // Content.
  const renderer = new BodyRenderer({
    tokens: t,
    lang,
    figures: args.figures ?? {},
    charts: args.charts ?? {},
    diagrams: args.diagrams ?? {},
    baseDirs: dirs,
  })
  const rendered = await renderer.renderDocument(body)
  const finished = renderer.finish(rendered.html)
  const notes = rendered.notes ? renderer.expand(rendered.notes) : ''
  const abstractHtml = typeof args.abstract === 'string' && args.abstract.trim() !== ''
    ? renderer.expand(await renderer.component('abstract', [], {}, args.abstract))
    : ''
  const { intro, chapters } = splitChapters(finished, renderer)
  const plainText = plain(finished)
  const size = plainText.replace(zh ? /\s/g : /$^/, '').length
  const words = zh ? plainText.replace(/\s/g, '').length : (plainText.match(/\S+/g) ?? []).length
  const readingMinutes = Math.max(1, Math.round(words / (zh ? 420 : 230)))
  const docType = chooseDocType(args.doc_type, size, chapters.length, renderer.parts.length)
  const flowing = ['article', 'brief', 'paper', 'resume', 'letter'].includes(docType)
  const isDeck = docType === 'deck'

  const pageSizeKey = args.page_size ?? (isDeck ? '16:9' : 'A4')
  const pageSize = PAGE_SIZES[pageSizeKey]
  if (!pageSize) throw new Error(`"page_size" must be one of ${Object.keys(PAGE_SIZES).join(', ')}`)
  const fontScale = args.font_scale ?? (isDeck ? 1.12 : docType === 'resume' ? 0.92 : 1)
  const margins = args.margins ?? (docType === 'resume' ? 'compact' : 'normal')
  const columns = args.columns ?? (docType === 'paper' ? 2 : 1)
  const pageNumbers = args.page_numbers ?? (isDeck ? 'of_total' : docType === 'resume' ? 'none' : 'simple')

  const numbered = args.number_chapters ?? (chapters.length >= 2 && !chapters.some(c => hasOwnNumber(c.plain)))
  chapters.forEach(c => { c.tocNum = numbered ? String(c.n).padStart(2, '0') : '' })

  // Parts sit at the end of the section before them, so find which chapter they precede.
  const partsInOrder = []
  const scanParts = (html, before) => {
    for (const m of html.matchAll(/<!--atelier-part-(\d+)-->/g)) {
      partsInOrder.push({ id: `p${m[1]}`, title: renderer.parts[+m[1]], before })
    }
  }
  scanParts(intro, 0)
  chapters.forEach((c, i) => scanParts(c.body, i + 1))
  const h2ByChapter = chapters.map(c => [...c.body.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map(m => ({ id: m[1], html: m[2] })))
  const h2Total = h2ByChapter.reduce((sum, list) => sum + list.length, 0)
  const toc = args.toc ?? (!flowing && !isDeck && chapters.length >= 3)
  const tocEntries = toc && !flowing && !isDeck
    ? buildTocEntries({ chapters, partsInOrder, h2ByChapter, showSubs: chapters.length + h2Total <= 30 })
    : []

  const heroUrl = args.cover_image ? renderer.resolveImage(args.cover_image) : null
  const logoUrl = args.logo ? renderer.resolveImage(args.logo) : null

  const layout = args.cover_layout ?? t.covers[seed % t.covers.length]
  const doc = {
    meta: {
      title,
      subtitle: args.subtitle,
      author: args.author,
      org: args.org,
      date: args.date,
      kicker: args.kicker,
      seal: args.seal,
    },
    t, motif, seed, page: pageSize, lang, docType,
    cover: !flowing && (args.cover ?? true),
    toc: toc && !flowing && !isDeck,
    backCover: !flowing && (args.back_cover ?? (docType === 'book' || isDeck)),
    coverLayout: layout === 'scroll' && (!zh || [...title].length > 16) ? 'paper' : layout,
    numbered, intro, chapters, partTitles: renderer.parts, notes, heroUrl, logoUrl, tocEntries,
    abstractHtml, fontScale, watermark: args.watermark ?? '', footerNote: args.footer_note ?? '',
    pageNumbers, margins, columns,
    runningHead: args.running_head ?? true,
    listOfFigures: !!args.list_of_figures,
    listOfTables: !!args.list_of_tables,
    figureList: renderer.figureList,
    tableList: renderer.tableList,
    customCss: typeof args.custom_css === 'string' ? args.custom_css : '',
    density: 1,
  }
  return { args, doc, renderer, partsInOrder, pageSizeKey, words, readingMinutes, docType, lang, zh, themeId, t, motif, rationale, config }
}

/** Build the standalone HTML document without invoking Chrome (useful for previews and offline checks). */
export async function composeHtml(rawArgs, env) {
  const prep = await prepareDocument(rawArgs, env)
  const html = buildHtml(prep.doc, null)
  return {
    html,
    theme: prep.themeId,
    theme_name: prep.zh ? prep.t.zh : prep.t.en,
    motif: prep.motif,
    doc_type: prep.docType,
    page_size: prep.pageSizeKey,
    margins: prep.doc.margins,
    columns: prep.doc.columns,
    cover_layout: prep.doc.cover ? prep.doc.coverLayout : 'masthead',
    words: prep.words,
    reading_minutes: prep.readingMinutes,
    elements: prep.renderer.counts,
    warnings: [...prep.renderer.warnings],
    config_path: prep.config.path,
  }
}

export async function composePdf(rawArgs, env) {
  const { root, chromePath, signal } = env
  if (!rawArgs.path) throw new Error('"path" is required, e.g. "reports/my-report.pdf"')
  const output = resolveOutput(root, rawArgs.path)
  const {
    args, doc, renderer, partsInOrder, pageSizeKey, words, readingMinutes, docType, lang, zh, themeId, t, motif, rationale,
  } = await prepareDocument(rawArgs, env)
  const { intro, chapters } = doc

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-doc-'))
  const htmlPath = path.join(work, 'document.html')
  const engine = await PdfEngine.start({ chromePath, signal })
  try {
    const printOnce = async pages => {
      fs.writeFileSync(htmlPath, buildHtml(doc, pages))
      return engine.print(htmlPath)
    }
    const headingIds = html => [...html.matchAll(/<h[1-6]\b[^>]*\bid="([^"]+)"/g)].map(m => m[1])
    const ids = headingIds(buildHtml(doc, null))

    const typeset = async density => {
      doc.density = density
      let printed = await printOnce(null)
      let analysis = await analysePdf(printed.bytes)
      let pages = pageMap(analysis.outline, ids)
      if (doc.toc && pages) {
        // The contents length is fixed by the entries, so a second pass settles it;
        // a third covers a page number that changed the wrapping.
        for (let pass = 0; pass < 2; pass += 1) {
          printed = await printOnce(pages)
          analysis = await analysePdf(printed.bytes)
          const again = pageMap(analysis.outline, ids)
          if (!again || JSON.stringify(again) === JSON.stringify(pages)) break
          pages = again
        }
      }
      const starts = chapters.map(c => pages?.[c.id]).filter(Boolean).sort((a, b) => a - b)
      const lastPages = new Set(starts.map(s => s - 1).filter(p => p >= 1))
      const end = analysis.pageCount - (doc.backCover ? 1 : 0)
      lastPages.add(end)
      return { printed, analysis, pages, lastPages, stubs: stubPages(analysis, lastPages), density }
    }

    let best = await typeset(DENSITIES[0])
    for (const density of DENSITIES.slice(1)) {
      if (best.stubs.length === 0) break
      const attempt = await typeset(density)
      if (attempt.stubs.length < best.stubs.length) best = attempt
    }
    if (best.density !== doc.density) {
      best = await typeset(best.density)
    }
    const { printed, analysis, lastPages, pages } = best

    const warnings = [...renderer.warnings]
    const unused = renderer.unusedSpecs()
    if (unused.length > 0) warnings.push(`specs never referenced in the body: ${unused.join(', ')}`)
    if (!pages && doc.toc) warnings.push('page numbers for the contents could not be resolved; the contents list has no numbers')
    for (const src of printed.missing) warnings.push(`image failed to load: ${src}`)
    for (const what of printed.overflow) warnings.push(`too wide for the page, shorten or break it: ${what}`)

    const coverPages = new Set()
    if (doc.cover) coverPages.add(1)
    if (doc.backCover) coverPages.add(analysis.pageCount)
    for (const p of partsInOrder) if (pages?.[p.id]) coverPages.add(pages[p.id])
    const review = reviewContent({
      chapters, intro, renderer, zh, pageCount: analysis.pageCount, analysis, coverPages, lastPages,
    })

    fs.mkdirSync(path.dirname(output), { recursive: true })
    const temp = `${output}.${process.pid}.tmp`
    fs.writeFileSync(temp, printed.bytes)
    fs.renameSync(temp, output)
    let htmlOut = null
    if (args.keep_html) {
      htmlOut = output.replace(/\.pdf$/i, '.html')
      fs.copyFileSync(htmlPath, htmlOut)
    }

    return {
      path: path.relative(fs.realpathSync(root), output).replaceAll('\\', '/'),
      host_path: output,
      html_path: htmlOut ?? '',
      pages: analysis.pageCount,
      bytes: printed.bytes.length,
      page_size: pageSizeKey,
      words,
      reading_minutes: readingMinutes,
      doc_type: docType,
      language: lang,
      theme: themeId,
      theme_name: zh ? t.zh : t.en,
      motif,
      cover_layout: doc.cover ? doc.coverLayout : 'masthead',
      rationale,
      palette: { paper: t.paper, ink: t.ink, accent: t.accent, accent2: t.accent2, accent3: t.accent3, deep: t.deep },
      contents_pages: doc.toc,
      density: best.density,
      elements: renderer.counts,
      warnings,
      review,
      browser: path.basename(engine.executable),
      preview_url: pathToFileURL(output).href,
    }
  } finally {
    await engine.close()
    fs.rmSync(work, { recursive: true, force: true })
  }
}

export function formatReport(v) {
  const lines = [
    `<pdf path="${v.path}" pages="${v.pages}" size="${(v.bytes / 1024).toFixed(0)} KB" type="${v.doc_type}" lang="${v.language}">`,
    `absolute path: ${v.host_path}`,
    `art direction: ${v.theme} (${v.theme_name}), motif ${v.motif}, cover ${v.cover_layout}; ${v.rationale}`,
    `palette: paper ${v.palette.paper}, ink ${v.palette.ink}, accent ${v.palette.accent}, ${v.palette.accent2}, ${v.palette.accent3}, deep ${v.palette.deep}`,
    `contains: ${Object.entries(v.elements).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', ') || 'text only'}`,
  ]
  if (v.warnings.length > 0) lines.push('problems to fix:', ...v.warnings.map(w => `- ${w}`))
  if (v.review.length > 0) lines.push('art director review (act on these, then call the tool again):', ...v.review.map(r => `- ${r}`))
  if (v.warnings.length === 0 && v.review.length === 0) lines.push('review: clean, ready to deliver')
  lines.push('</pdf>')
  return lines.join('\n')
}
