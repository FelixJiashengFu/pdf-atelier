// The whole pipeline: read the content, choose the art direction, typeset, print,
// read the result back, tighten stub pages, fill in the contents, review.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { analysePdf, pageMap, reviewContent, stubPages } from './inspect.js'
import { buildHtml, buildTocEntries, hasOwnNumber, MARGINS, PAGE_SIZES, plain, splitChapters } from './layout.js'
import { BodyRenderer, parseFrontmatter, mapProseLines } from './markdown.js'
import { COVERS } from './bindings.js'
import { parseBibtex, parseJsonBibliography } from './bib.js'
import { loadConfig } from './config.js'
import { extractSection, loadBookManifest, resolveInputFile, shiftHeadings, sliceLines } from './integrate.js'
import { CHAPTER_STYLES, FONT_PRESETS, MOTIFS, buildPalette, hashSeed, recommendTheme, themeId as resolveTheme } from './themes.js'
import { resolveOutput, writeOutputs } from './output.js'
import { PdfEngine, acquireEngine, releaseEngine } from './render.js'

export const DOC_TYPES = ['auto', 'report', 'book', 'article', 'brief', 'deck', 'paper', 'resume', 'letter']
const PAGE_NUMBERS = ['simple', 'of_total', 'none']
const DENSITIES = [1, 0.978, 0.955]

function detectLang(text) {
  const sample = text.slice(0, 20000)
  const cjk = (sample.match(/[㐀-鿿]/g) ?? []).length
  const latin = (sample.match(/[A-Za-z]+/g) ?? []).length
  return cjk > 0 && cjk >= latin * 0.6 ? 'zh' : 'en'
}

/**
 * A document written as one `# Title` over `##` sections is really a titled
 * document with chapters: lift the title out and promote the headings.
 */
function normalizeHeadings(body, title) {
  const h1 = []
  let h2 = 0
  mapProseLines(body, line => {
    const m = /^#\s+(.+?)(?:\s+#+)?\s*$/.exec(line)
    if (m) h1.push(m[1])
    if (/^##\s/.test(line)) h2 += 1
    return line
  })
  let text = body
  let found = title
  // A distinct chapter name must survive even on an unnumbered page.
  if (h1.length === 1 && (!title || h1[0] === title)) {
    found = title ?? h1[0]
    let removed = false
    text = mapProseLines(text, line => {
      if (!removed && /^#\s/.test(line)) {
        removed = true
        return ''
      }
      return line
    })
    if (h2 >= 2) text = mapProseLines(text, line => line.replace(/^(#{2,6})(\s)/, (_, hashes, sp) => hashes.slice(1) + sp))
  } else if (h1.length === 0 && h2 >= 3) {
    text = mapProseLines(text, line => line.replace(/^(#{2,6})(\s)/, (_, hashes, sp) => hashes.slice(1) + sp))
  }
  return { body: text, title: found }
}

function readBody(args, root) {
  if (typeof args.body === 'string' && args.body.trim() !== '') {
    const { meta, body } = parseFrontmatter(args.body)
    return { text: body, meta, dirs: [root], sourceFiles: [] }
  }
  const sources = args.body_path === undefined ? [] : [args.body_path].flat()
  if (sources.length === 0) throw new Error('provide "body" (Markdown text) or "body_path" (Markdown file or list of files)')
  const dirs = [root]
  const dirIndex = d => {
    const existing = dirs.indexOf(d)
    if (existing !== -1) return existing
    dirs.push(d)
    return dirs.length - 1
  }
  const sourceFiles = []
  let primaryMeta = {}
  const parts = sources.map((entry, idx) => {
    const item = typeof entry === 'string' ? { path: entry } : entry
    const full = path.resolve(root, item.path)
    if (!fs.existsSync(full)) throw new Error(`body_path not found: ${item.path}`)
    if (!fs.statSync(full).isFile()) throw new Error('body_path is not a file: ' + item.path)
    sourceFiles.push(full)
    const raw = fs.readFileSync(full, 'utf8')
    if (!raw.trim()) throw new Error('empty Markdown file: ' + item.path)
    const parsed = parseFrontmatter(raw)
    if (idx === 0) primaryMeta = parsed.meta
    let content = parsed.body
    if (item.section) {
      const sec = extractSection(content, item.section)
      if (sec === null) throw new Error(`section "${item.section}" not found in ${item.path}`)
      content = sec
    }
    if (item.lines) content = sliceLines(content, item.lines).text
    if (item.shift) content = shiftHeadings(content, item.shift)
    const injectedTitle = item.title ?? (idx > 0 ? parsed.meta.title : null)
    if (injectedTitle && !/^\s*#\s+/m.test(content)) {
      content = `# ${injectedTitle}\n\n${content}`
    }
    const prefix = []
    if (item.part) prefix.push(`:::part ${item.part}\n:::`)
    if (item.pagebreak) prefix.push(':::pagebreak')
    const dIdx = dirIndex(path.dirname(full))
    return `<!--atelier-basedir:${dIdx}-->\n${prefix.length ? prefix.join('\n\n') + '\n\n' : ''}${content}`
  })
  return { text: parts.join('\n\n'), meta: primaryMeta, dirs, sourceFiles }
}

function loadBibliography(args, dirs, warnings, dependencies) {
  const map = new Map()
  const mergeInto = extra => {
    for (const [k, v] of extra) map.set(k, v)
  }
  if (args.bib) {
    const files = [args.bib].flat()
    for (const ref of files) {
      const resolved = resolveInputFile(ref, dirs)
      if (!resolved) {
        warnings.push(`bibliography file not found: ${ref}`)
        continue
      }
      dependencies.add(resolved)
      const raw = fs.readFileSync(resolved, 'utf8')
      try {
        if (/\.json$/i.test(resolved)) mergeInto(parseJsonBibliography(raw))
        else mergeInto(parseBibtex(raw))
      } catch (err) {
        warnings.push(`bibliography parse failed (${ref}): ${err.message}`)
      }
    }
  }
  if (typeof args.bib_text === 'string' && args.bib_text.trim()) {
    try { mergeInto(parseBibtex(args.bib_text)) }
    catch (err) { warnings.push(`bib_text parse failed: ${err.message}`) }
  }
  if (args.references && (Array.isArray(args.references) || typeof args.references === 'object')) {
    try { mergeInto(parseJsonBibliography(args.references)) }
    catch (err) { warnings.push(`references parse failed: ${err.message}`) }
  }
  return map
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
  env.signal?.throwIfAborted()
  const { root } = env
  let effectiveRaw = rawArgs
  let manifestDeps = []
  if (rawArgs.manifest) {
    const manifest = loadBookManifest(rawArgs.manifest, root)
    manifestDeps = [manifest.manifestPath]
    effectiveRaw = {
      ...manifest.meta,
      body_path: manifest.entries,
      ...Object.fromEntries(Object.entries(rawArgs).filter(([, v]) => v !== undefined)),
    }
  }
  const { text: strippedBody, meta: fm, dirs, sourceFiles } = readBody(effectiveRaw, root)
  const defined = Object.fromEntries(Object.entries(effectiveRaw).filter(([, v]) => v !== undefined))
  const config = loadConfig(root, defined.config ?? defined.config_path ?? fm.config_path)
  const mergedPalette = {
    ...(config.defaults.palette ?? {}),
    ...(fm.palette ?? {}),
    ...(defined.palette ?? {}),
  }
  const mergedVars = {
    ...(config.defaults.vars ?? {}),
    ...(fm.vars ?? {}),
    ...(defined.vars ?? {}),
  }
  const args = {
    ...config.defaults,
    ...fm,
    ...defined,
    ...(Object.keys(mergedPalette).length ? { palette: mergedPalette } : {}),
    ...(Object.keys(mergedVars).length ? { vars: mergedVars } : {}),
  }

  for (const key of ['strict', 'cover', 'back_cover', 'toc', 'number_chapters', 'list_of_figures', 'list_of_tables', 'list_of_equations', 'keep_html', 'fast', 'reading_time', 'cover_qr']) {
    if (args[key] !== undefined && typeof args[key] !== 'boolean') throw new Error('"' + key + '" must be a boolean')
  }
  if (args.cite_style !== undefined && !['numeric', 'author-year'].includes(args.cite_style)) {
    throw new Error('"cite_style" must be numeric or author-year')
  }
  if (args.lang !== undefined && !['zh', 'en'].includes(args.lang)) throw new Error('"lang" must be zh or en')
  if (args.title !== undefined && (typeof args.title !== 'string' || !args.title.trim())) throw new Error('"title" must be a nonempty string')
  if (args.doc_type !== undefined && !DOC_TYPES.includes(args.doc_type)) throw new Error(`"doc_type" must be one of ${DOC_TYPES.join(', ')}`)
  if (args.cover_layout !== undefined && !COVERS.includes(args.cover_layout)) throw new Error(`"cover_layout" must be one of ${COVERS.join(', ')}`)
  if (args.motif !== undefined && !MOTIFS.includes(args.motif)) throw new Error(`"motif" must be one of ${MOTIFS.join(', ')}`)
  if (args.page_numbers !== undefined && !PAGE_NUMBERS.includes(args.page_numbers)) throw new Error(`"page_numbers" must be one of ${PAGE_NUMBERS.join(', ')}`)
  if (args.chapter_style !== undefined && !CHAPTER_STYLES.includes(args.chapter_style)) throw new Error(`"chapter_style" must be one of ${CHAPTER_STYLES.join(', ')}`)
  if (args.font_preset !== undefined && !Object.hasOwn(FONT_PRESETS, args.font_preset)) throw new Error(`"font_preset" must be one of ${Object.keys(FONT_PRESETS).join(', ')}`)
  if (args.margins !== undefined && !MARGINS.includes(args.margins) && (
    !args.margins || typeof args.margins !== 'object' || Array.isArray(args.margins) ||
    Object.entries(args.margins).some(([k, v]) => !['left', 'right', 'top', 'bottom'].includes(k) || !Number.isFinite(v) || v < 0)
  )) {
    throw new Error(`"margins" must be one of ${MARGINS.join(', ')} or an object {top, right, bottom, left}`)
  }
  if (args.columns !== undefined && args.columns !== 1 && args.columns !== 2) {
    throw new Error('"columns" must be 1 or 2')
  }
  if (args.font_scale !== undefined && (typeof args.font_scale !== 'number' || !Number.isFinite(args.font_scale) || args.font_scale < 0.8 || args.font_scale > 1.25)) {
    throw new Error('"font_scale" must be a number between 0.8 and 1.25')
  }

  const { body, title } = normalizeHeadings(strippedBody, args.title)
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
  const preWarnings = []
  const preDeps = new Set([...sourceFiles, ...manifestDeps])
  const bib = loadBibliography(args, dirs, preWarnings, preDeps)
  const renderer = new BodyRenderer({
    tokens: t,
    lang,
    figures: args.figures ?? {},
    charts: args.charts ?? {},
    diagrams: args.diagrams ?? {},
    baseDirs: dirs,
    vars: args.vars ?? {},
    bib,
    citeStyle: args.cite_style ?? 'numeric',
  })
  for (const w of preWarnings) renderer.warn(w)
  for (const d of preDeps) renderer.dependencies.add(d)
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
  if (!Object.hasOwn(PAGE_SIZES, pageSizeKey)) throw new Error(`"page_size" must be one of ${Object.keys(PAGE_SIZES).join(', ')}`)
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

  const unused = renderer.unusedSpecs()
  if (unused.length) renderer.warn('specs never referenced in the body: ' + unused.join(', '))
  if (toc && !flowing && !isDeck && !tocEntries.length) renderer.warn('empty contents omitted: no chapter headings')
  if ((flowing || isDeck) && (args.list_of_figures || args.list_of_tables || args.list_of_equations)) renderer.warn('figure, table and equation lists require report or book')
  env.signal?.throwIfAborted()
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
      version: args.version,
      status: args.status,
      doi: args.doi,
      url: args.url,
      tags: Array.isArray(args.tags) ? args.tags : undefined,
    },
    t, motif, seed, page: pageSize, lang, docType,
    cover: !flowing && (args.cover ?? true),
    toc: tocEntries.length > 0,
    backCover: !flowing && (args.back_cover ?? (docType === 'book' || isDeck)),
    coverLayout: layout === 'scroll' && (!zh || [...title].length > 16) ? 'paper' : layout,
    numbered, intro, chapters, partTitles: renderer.parts, notes, heroUrl, logoUrl, tocEntries,
    abstractHtml, fontScale, watermark: args.watermark ?? '', footerNote: args.footer_note ?? '',
    pageNumbers, margins, columns,
    runningHead: args.running_head ?? true,
    listOfFigures: !!args.list_of_figures,
    listOfTables: !!args.list_of_tables,
    listOfEquations: !!args.list_of_equations,
    figureList: renderer.figureList,
    tableList: renderer.tableList,
    equationList: renderer.equationList,
    readingTime: !!args.reading_time,
    coverQr: !!args.cover_qr,
    words,
    readingMinutes,
    customCss: typeof args.custom_css === 'string' ? args.custom_css : '',
    density: 1,
  }
  if (!flowing && !doc.cover && !doc.backCover && !intro.trim() && !chapters.length && !abstractHtml && !notes) {
    renderer.warn('empty document: add body content or enable a cover')
  }
  if (args.strict) enforceStrict(renderer.warnings)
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
    dependencies: [...prep.renderer.dependencies],
  }
}

// Preflight collects all source warnings without touching the browser or disk outputs.
export async function checkDocument(args, env) {
  const { html, ...report } = await composeHtml({ ...args, strict: false }, env)
  return { ok: report.warnings.length === 0, ...report }
}

function enforceStrict(warnings) {
  if (warnings.length) throw new Error('strict mode blocked output:\n- ' + warnings.join('\n- '))
}

export async function composePdf(rawArgs, env) {
  const { root, chromePath, signal, engine: injectedEngine, reuseBrowser = false } = env
  if (!rawArgs.path) throw new Error('"path" is required, e.g. "reports/my-report.pdf"')
  const output = resolveOutput(root, rawArgs.path)
  const {
    args, doc, renderer, partsInOrder, pageSizeKey, words, readingMinutes, docType, lang, zh, themeId, t, motif, rationale,
  } = await prepareDocument(rawArgs, env)
  const { intro, chapters } = doc

  const htmlOut = args.keep_html ? resolveOutput(root, output.replace(/\.pdf$/i, '.html'), '.html') : null
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-doc-'))
  const htmlPath = path.join(work, 'document.html')
  let engine = injectedEngine ?? null
  let ownedEngine = false
  let pooledKey = null
  let session = null
  try {
    if (!engine) {
      if (reuseBrowser) {
        const leased = await acquireEngine({ chromePath, signal })
        engine = leased.engine
        pooledKey = leased.key
      } else {
        engine = await PdfEngine.start({ chromePath, signal })
        ownedEngine = true
      }
    }

    const baseHtml = buildHtml(doc, null)
    const ids = [...baseHtml.matchAll(/<h[1-6]\b[^>]*\bid="([^"]+)"/g)].map(m => m[1])
    fs.writeFileSync(htmlPath, baseHtml)

    session = await engine.openSession({ pageWidthMm: doc.page.w })
    signal?.throwIfAborted()
    await session.load(htmlPath)

    const calcLineHeight = d => (zh ? 1.86 : 1.52) * d
    const calcParaEm = d => (zh ? 0.72 : 0.68) * d

    const typeset = async (density, isInitial) => {
      signal?.throwIfAborted()
      doc.density = density
      if (!isInitial) {
        await session.patchDensity(calcLineHeight(density), calcParaEm(density), null)
      }
      // First print: if TOC is enabled, this is a probe pass so skip page-text scan (outlineOnly).
      // Note: Chromium derives PDF outlines from the tagged PDF structure tree, so tagged stays true.
      let printed = await session.printPdf({ tagged: true })
      let analysis = await analysePdf(printed.bytes, { signal, outlineOnly: doc.toc })
      let pages = pageMap(analysis.outline, ids)
      if (doc.toc && pages) {
        // The contents length is fixed by the entries, so a second pass settles it;
        // a third covers a page number that changed the wrapping.
        for (let pass = 0; pass < 2; pass += 1) {
          await session.patchPageNumbers(pages)
          printed = await session.printPdf({ tagged: true })
          analysis = await analysePdf(printed.bytes, { signal })
          const again = pageMap(analysis.outline, ids)
          if (again && JSON.stringify(again) === JSON.stringify(pages)) break
          if (!again || pass === 1) {
            // Never publish numbers from an unstable or incomplete outline.
            pages = null
            await session.patchPageNumbers(null)
            printed = await session.printPdf({ tagged: true })
            analysis = await analysePdf(printed.bytes, { signal })
            break
          }
          pages = again
        }
      } else if (doc.toc && !pages) {
        // Outline could not resolve; produce the final tagged PDF without TOC numbers.
        printed = await session.printPdf({ tagged: true })
        analysis = await analysePdf(printed.bytes, { signal })
      }
      const starts = chapters.map(c => pages?.[c.id]).filter(Boolean).sort((a, b) => a - b)
      const lastPages = new Set(starts.map(s => s - 1).filter(p => p >= 1))
      const end = analysis.pageCount - (doc.backCover ? 1 : 0)
      lastPages.add(end)
      return { printed, analysis, pages, lastPages, stubs: stubPages(analysis, lastPages), density }
    }

    let best = await typeset(DENSITIES[0], true)
    if (!args.fast) {
      for (const density of DENSITIES.slice(1)) {
        if (best.stubs.length === 0) break
        const attempt = await typeset(density, false)
        if (attempt.stubs.length < best.stubs.length) best = attempt
      }
    }
    doc.density = best.density
    const { printed, analysis, lastPages, pages } = best

    const warnings = [...renderer.warnings]
    if (!pages && doc.toc) warnings.push('page numbers for the contents could not be resolved; the contents list has no numbers')
    for (const src of printed.missing) warnings.push(`image failed to load: ${src}`)
    for (const what of printed.overflow) warnings.push(`too wide for the page, shorten or break it: ${what}`)

    if (docType === 'deck') {
      const expected = chapters.length + Number(doc.cover) + Number(doc.backCover) + Number(Boolean(doc.abstractHtml || intro.trim()))
      if (analysis.pageCount > expected) {
        warnings.push('slide overflow: expected ' + expected + ' pages, printed ' + analysis.pageCount + '. Shorten or split long slides.')
      }
    }
    const coverPages = new Set()
    if (doc.cover) coverPages.add(1)
    if (doc.backCover) coverPages.add(analysis.pageCount)
    for (const p of partsInOrder) if (pages?.[p.id]) coverPages.add(pages[p.id])
    const review = reviewContent({
      chapters, intro, renderer, zh, pageCount: analysis.pageCount, analysis, coverPages, lastPages,
    })

    signal?.throwIfAborted()
    if (args.strict) enforceStrict(warnings)
    const files = htmlOut ? [[htmlOut, buildHtml(doc, pages)]] : []
    writeOutputs([...files, [output, printed.bytes]])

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
      dependencies: [...renderer.dependencies],
      browser: path.basename(engine.executable),
      preview_url: pathToFileURL(output).href,
    }
  } finally {
    try {
      await session?.close()
      if (ownedEngine) await engine?.close()
      else if (pooledKey) releaseEngine(pooledKey)
    } finally {
      fs.rmSync(work, { recursive: true, force: true })
    }
  }
}

/**
 * Render multiple PDF jobs sharing a single headless Chrome instance across parallel tabs.
 * @param {Array<object>} jobs - list of atelier_pdf argument objects
 * @param {{ root: string, chromePath?: string, signal?: AbortSignal, concurrency?: number }} env
 */
export async function composeBatch(jobs, env) {
  const { root, chromePath, signal, concurrency = Math.max(1, Math.min(4, os.cpus().length)) } = env
  if (!Array.isArray(jobs) || jobs.length === 0) return []
  signal?.throwIfAborted()
  const engine = await PdfEngine.start({ chromePath, signal })
  const results = new Array(jobs.length)
  let next = 0
  try {
    const workers = Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
      while (true) {
        const idx = next++
        if (idx >= jobs.length) break
        signal?.throwIfAborted()
        results[idx] = await composePdf(jobs[idx], { ...env, root, engine })
      }
    })
    await Promise.all(workers)
    return results
  } finally {
    await engine.close()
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
