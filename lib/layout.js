// Assembles the HTML: cover, contents, chapter openers, parts, running heads.
// Layout decisions live here so a model only has to write the content.

import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { mix } from './color.js'
import { motifSvg } from './motifs.js'
import { esc } from './markdown.js'
import { BINDINGS } from './bindings.js'
import { buildSubsetFontsCss } from './fonts.js'
import { renderQrSvg } from './qr.js'
import { buildCss, fontStack } from './style.js'

const ASSETS = path.resolve(import.meta.dirname, '..', 'assets')
export const PAGE_SIZES = {
  A4: { w: 210, h: 297 },
  Letter: { w: 215.9, h: 279.4 },
  B5: { w: 176, h: 250 },
  A5: { w: 148, h: 210 },
  'A4-landscape': { w: 297, h: 210 },
  'Letter-landscape': { w: 279.4, h: 215.9 },
  'B5-landscape': { w: 250, h: 176 },
  '16:9': { w: 254, h: 142.875 },
  '4:3': { w: 254, h: 190.5 },
  square: { w: 210, h: 210 },
}
export const MARGINS = ['compact', 'normal', 'wide']

const ZH_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
function zhNumber(n) {
  if (n <= 10) return ZH_NUM[n]
  if (n < 20) return `十${ZH_NUM[n - 10]}`
  return `${ZH_NUM[Math.floor(n / 10)]}十${n % 10 ? ZH_NUM[n % 10] : ''}`
}

// Running heads are plain strings, so a formula is reduced to its visible letters.
const texToText = tex => tex.replace(/\\[a-zA-Z]+/g, '').replace(/[{}_^$~\\]/g, '')

export const plain = html => html
  .replace(/<svg[^>]*aria-label="([^"]*)"[\s\S]*?<\/svg>/g, (_, tex) => texToText(tex))
  .replace(/<svg[\s\S]*?<\/svg>/g, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ')
  .trim()

const hasOwnNumber = title => /^(第\s*[\d一二三四五六七八九十百]+\s*[章节篇部讲回]|chapter\s+\d|part\s+\d|\d+(\.\d+)*[.\s、)]|[一二三四五六七八九十]+、)/i.test(title)

/** Colours for art on the deep field, on the paper and at quiet strength. */
function artColors(t, on) {
  if (on === 'deep') {
    return {
      fg: mix(t.deepInk, t.deep, 0.42),
      fg2: t.onDeepAccent,
      fg3: mix(t.accent3, t.deepInk, 0.15),
      fg4: mix(t.deep, t.accent, 0.42),
      bg: t.deep,
    }
  }
  return { fg: mix(t.ink, t.paper, 0.2), fg2: t.accent, fg3: t.accent2, fg4: t.accent3, bg: t.paper }
}

function titleSize(title, zh, pageW = 210) {
  const units = [...title].reduce((sum, ch) => sum + (/[㐀-鿿]/.test(ch) ? 1 : 0.55), 0)
  let base
  if (units <= 7) base = zh ? 58 : 66
  else if (units <= 12) base = 50
  else if (units <= 18) base = 42
  else if (units <= 28) base = 35
  else if (units <= 44) base = 29
  else base = 24
  const factor = pageW < 165 ? 0.78 : pageW < 190 ? 0.9 : 1
  return Math.round(base * factor)
}

function coverHtml({ meta, t, motif, seed, page, layout, heroUrl, logoUrl, zh, readingMeta, qrSvg }) {
  const metaBits = [meta.author, meta.org, meta.date, meta.version, meta.doi ? `DOI: ${meta.doi}` : '', readingMeta].filter(Boolean).map(s => `<span>${esc(s)}</span>`)
  const statusEl = meta.status ? `<span class="cover-status">${esc(meta.status)}</span>` : ''
  const kicker = (meta.kicker || meta.status) ? `<div class="cover-kicker">${meta.kicker ? esc(meta.kicker) : ''}${statusEl}</div>` : ''
  const logo = logoUrl ? `<img class="cover-logo" src="${esc(logoUrl)}" alt="">` : ''
  const tagsEl = Array.isArray(meta.tags) && meta.tags.length > 0
    ? `<div class="cover-tags">${meta.tags.map(tag => `<span class="cover-tag">${esc(tag)}</span>`).join('')}</div>`
    : ''
  const qrEl = qrSvg
    ? `<div class="cover-qr">${qrSvg}${meta.url ? `<span>${esc(meta.url.replace(/^https?:\/\//i, ''))}</span>` : ''}</div>`
    : ''
  const size = titleSize(meta.title, zh, page.w)
  const title = `<div class="cover-title" style="font-size:${size}pt;line-height:${size > 44 ? 1.08 : 1.16}">${esc(meta.title)}</div>`
  const sub = meta.subtitle ? `<div class="cover-sub">${esc(meta.subtitle)}</div>` : ''
  const metaRow = metaBits.length ? `<div class="cover-meta">${metaBits.join('')}</div>` : ''
  const hero = heroUrl ? `<img class="hero" src="${esc(heroUrl)}" alt="">` : null
  if (Object.hasOwn(BINDINGS, layout)) {
    const { w, h, on } = BINDINGS[layout]
    const landscape = layout === 'window' && motif === 'ridgelines'
    const fullBleedMotif = ['spine', 'horizon', 'window', 'banderole', 'corner'].includes(layout)
      || (layout === 'arch' && motif === 'reeds')
      || (layout === 'frame' && ['slabs', 'dunes', 'curtains', 'peaks', 'ridgelines', 'prism'].includes(motif))
    const art = hero ?? motifSvg(motif, {
      seed, width: w, height: h, colors: artColors(t, landscape ? 'paper' : on),
      slice: fullBleedMotif,
    })
    const pts = layout === 'spine' ? Math.round(size * .7) : layout === 'banderole' ? Math.round(size * .86) : size
    const heading = `<div class="cover-title" style="font-size:${pts}pt">${esc(meta.title)}</div>`
    return `<section class="cover bound cover-${layout}${landscape ? ' landscape' : ''}">${logo}${qrEl}<div class="plate">${art}</div><div class="cover-text">${kicker}${heading}${sub}${tagsEl}</div>${metaRow}</section>`
  }
  if (layout === 'field') {
    const art = hero ?? motifSvg(motif, { seed, width: page.w, height: page.h, colors: artColors(t, 'deep') })
    return `<section class="cover cover-field">${art}<div class="scrim"></div>${logo}${qrEl}<div class="cover-text">${kicker}${title}${sub}${tagsEl}</div>${metaRow}</section>`
  }
  if (layout === 'split') {
    const art = hero ?? motifSvg(motif, { seed, width: page.w, height: page.h * 0.56, colors: artColors(t, 'deep') })
    return `<section class="cover cover-split"><div class="top">${art}</div>${logo}${qrEl}<div class="cover-text">${kicker}${title}${sub}${tagsEl}</div>${metaRow}</section>`
  }
  if (layout === 'scroll' && zh && [...meta.title].length <= 16) {
    const vsize = Math.min(56, Math.floor(180 / Math.max(4, [...meta.title].length) * 2.1))
    const art = hero ?? motifSvg(motif, { seed, width: page.w, height: page.h * 0.58, colors: artColors(t, 'paper') })
    const seal = t.seal ? `<div class="seal">${esc(([...(meta.seal ?? meta.title)].slice(0, 4)).join(''))}</div>` : ''
    return `<section class="cover cover-scroll"><div class="plate">${art}</div>${logo}${qrEl}<div class="v-title" style="font-size:${vsize}pt">${esc(meta.title)}</div>${meta.subtitle ? `<div class="v-sub">${esc(meta.subtitle)}</div>` : ''}${seal}${metaRow}</section>`
  }
  const art = hero ?? motifSvg(motif, { seed, width: page.w, height: page.h * 0.58, colors: artColors(t, 'paper') })
  return `<section class="cover cover-paper"><div class="plate">${art}</div>${logo}${qrEl}<div class="cover-text">${kicker}${title}${sub}${tagsEl}</div>${metaRow}</section>`
}

function tocHtml({ entries, pages, t, motif, seed, labels, page }) {
  // With room to spare the page ends in an echo of the cover; a long list gets the whole page.
  const single = entries.length <= 17
  const art = single ? `<div class="toc-art">${motifSvg(motif, { seed: seed + 11, width: page.w, height: 92, colors: artColors(t, 'paper') })}</div>` : ''
  const numbered = entries.some(e => e.num)
  const rows = []
  let i = 0
  while (i < entries.length) {
    const e = entries[i]
    const p = pages?.[e.id] ?? ''
    if (e.level === 0) {
      rows.push(`<li class="l0"><a href="#${e.id}"><span>${e.html}</span><span class="t-p">${p}</span></a></li>`)
      i += 1
      continue
    }
    if (e.level === 1) {
      rows.push(`<li class="l1"><a href="#${e.id}">${numbered ? `<span class="t-n">${e.num ?? ''}</span>` : ''}<span>${e.html}</span><span class="t-p">${p}</span></a>`)
      i += 1
      const subs = []
      while (i < entries.length && entries[i].level === 2) {
        const s = entries[i]
        subs.push(`<li class="l2"><a href="#${s.id}"><span></span><span>${s.html}</span><span class="t-p">${pages?.[s.id] ?? ''}</span></a></li>`)
        i += 1
      }
      rows.push(subs.length ? `<ol>${subs.join('')}</ol></li>` : '</li>')
      continue
    }
    i += 1
  }
  return `<section class="toc sheet${single ? ' single' : ''}${numbered ? '' : ' flat'}">${art}<div class="toc-title">${labels.contents}</div><ol>${rows.join('')}</ol></section>`
}

function chapterOpener({ ch, t, motif, seed, labels, lang, numbered }) {
  const num = numbered
    ? (['rule', 'index'].includes(t.chapter) ? String(ch.n).padStart(2, '0')
      : t.chapter === 'tag'
        ? (lang === 'zh' ? `第${zhNumber(ch.n)}章` : `CH ${String(ch.n).padStart(2, '0')}`)
        : (lang === 'zh' ? `第${zhNumber(ch.n)}章` : `${labels.chapter} ${String(ch.n).padStart(2, '0')}`))
    : ''
  const numEl = num ? `<div class="chap-num">${esc(num)}</div>` : ''
  const h1 = `<h1 class="chap-title" id="${ch.id}">${ch.html}</h1>`
  if (t.chapter === 'specimen') {
    const art = motifSvg(motif, { seed: seed + ch.n * 97, width: 39, height: 34, colors: artColors(t, 'paper') })
    return `<header class="opener-specimen"><div>${numEl}${h1}</div>${art}</header>`
  }
  if (t.chapter === 'band') {
    const art = motifSvg(motif, { seed: seed + ch.n * 97, width: 130, height: 60, colors: artColors(t, 'deep') })
    return `<header class="opener-band">${art}<div class="scrim"></div>${numEl}${h1}</header>`
  }
  if (t.chapter === 'numeral') {
    const art = motifSvg(motif, { seed: seed + ch.n * 97, width: 66, height: 52, colors: artColors(t, 'paper') })
    return `<header class="opener-numeral"><div class="op-art">${art}</div>${numEl}${h1}</header>`
  }
  return `<header class="opener-${t.chapter}">${numEl}${h1}</header>`
}

function firstParagraphLead(html) {
  return html.replace(/^(\s*)<p>(?!\s*<img)/, (m, ws) => `${ws}<p class="lead">`)
}

/** Split the rendered body at chapter marks into structured sections. */
export function splitChapters(html, renderer) {
  const parts = html.split(/<!--atelier-chapter-(\d+)-->/)
  const intro = parts[0]
  const chapters = []
  for (let i = 1; i < parts.length; i += 2) {
    const idx = +parts[i]
    const title = renderer.expandInline(renderer.chapters[idx].html)
    chapters.push({ id: `c${idx}`, html: title, plain: plain(title), body: parts[i + 1] ?? '', n: chapters.length + 1 })
  }
  return { intro, chapters }
}

function partHtml(title, index, ctx) {
  const art = motifSvg(ctx.motif, { seed: ctx.seed + 500 + index, width: ctx.page.w, height: ctx.page.h, colors: artColors(ctx.t, 'deep') })
  const label = ctx.lang === 'zh' ? `第${zhNumber(index + 1)}部分` : `Part ${index + 1}`
  return `<section class="part">${art}<div class="part-inner"><div class="part-num">${label}</div><h1 id="p${index}">${esc(title)}</h1></div></section>`
}

/**
 * Build the page-ready HTML.
 * @param doc - resolved document: { meta, t, motif, seed, page, lang, docType, cover, toc, numbered,
 *              intro, chapters, partTitles, notes, heroUrl, density, coverLayout }
 * @param pages - map of heading id → page number, or null on the first pass.
 */
function indexListHtml(items, title, prefix, idPrefix) {
  if (!items || items.length === 0) return ''
  const rows = items.map(it => `<li><a href="#${idPrefix}-${it.n}"><span class="idx-n">${esc(prefix)} ${it.n}</span><span class="idx-c">${it.html}</span></a></li>`).join('')
  return `<section class="lot-block"><div class="lot-title">${esc(title)}</div><ol>${rows}</ol></section>`
}

export function buildHtml(doc, pages) {
  const { meta, t, motif, seed, page, lang, docType, intro, chapters, partTitles, notes } = doc
  const zh = lang === 'zh'
  const labels = zh
    ? { contents: '目录', chapter: '第', lof: '插图目录', lot: '表格目录', loe: '公式目录', fig: '图', tbl: '表', eq: '式' }
    : { contents: 'Contents', chapter: 'Chapter', lof: 'List of Figures', lot: 'List of Tables', loe: 'List of Equations', fig: 'Figure', tbl: 'Table', eq: 'Eq.' }
  const readingMeta = doc.readingTime
    ? (zh ? `约 ${doc.words} 字 · ${doc.readingMinutes} 分钟阅读` : `${doc.words} words · ${doc.readingMinutes} min read`)
    : ''
  let qrSvg = ''
  if (doc.coverQr && meta.url) {
    try { qrSvg = renderQrSvg(meta.url, { fg: t.ink, bg: t.paper, className: 'qr-svg' }) } catch { /* ignore oversized url */ }
  }
  const expandTemplate = str => typeof str === 'string'
    ? str
      .replace(/\{title\}/g, meta.title ?? '')
      .replace(/\{author\}/g, meta.author ?? '')
      .replace(/\{org\}/g, meta.org ?? '')
      .replace(/\{date\}/g, meta.date ?? '')
      .replace(/\{version\}/g, meta.version ?? '')
    : str
  const baseGutter = page.w < 165 ? (zh ? 16 : 18) : page.w < 190 ? (zh ? 22 : 25) : page.w > 250 ? (zh ? 26 : 30) : (zh ? 27 : 33)
  const marginPreset = doc.margins ?? 'normal'
  const gutter = typeof marginPreset === 'object' && marginPreset !== null && Number.isFinite(marginPreset.left)
    ? marginPreset.left
    : marginPreset === 'compact' ? Math.max(12, Math.round(baseGutter * 0.62))
      : marginPreset === 'wide' ? Math.round(baseGutter * 1.28)
        : docType === 'deck' ? 18 : docType === 'resume' ? 16 : baseGutter
  const flowing = ['article', 'brief', 'paper', 'resume', 'letter'].includes(docType)
  const cols = doc.columns ?? (docType === 'paper' ? 2 : 1)
  const colClass = cols === 2 ? ' two-col' : ''
  const css = buildCss({
    t, lang, page, gutter, density: doc.density, title: meta.title,
    chapters: flowing || docType === 'deck' ? [] : chapters, single: flowing,
    fontScale: doc.fontScale ?? (docType === 'deck' ? 1.12 : docType === 'resume' ? 0.92 : 1),
    footerNote: expandTemplate(doc.footerNote ?? ''),
    pageNumbers: doc.pageNumbers ?? 'simple',
    margins: marginPreset,
    columns: cols,
    runningHead: expandTemplate(doc.runningHead ?? true),
    docType,
    customCss: doc.customCss ?? '',
  })
  const ctx = { t, motif, seed, page, lang }
  const expandParts = html => html.replace(/<!--atelier-part-(\d+)-->/g, (_, i) => partHtml(partTitles[+i], +i, ctx))
  const watermark = doc.watermark ? `<div class="watermark" aria-hidden="true"><span>${esc(doc.watermark)}</span></div>` : ''
  const abstractBlock = doc.abstractHtml ?? ''
  const logoEl = doc.logoUrl ? `<img class="mast-logo" src="${esc(doc.logoUrl)}" alt="">` : ''
  const lofHtml = doc.listOfFigures ? indexListHtml(doc.figureList, labels.lof, labels.fig, 'fig') : ''
  const lotHtml = doc.listOfTables ? indexListHtml(doc.tableList, labels.lot, labels.tbl, 'tbl') : ''
  const loeItems = (doc.equationList ?? []).map(it => ({ n: it.n, html: esc(it.id) }))
  const loeHtml = doc.listOfEquations ? indexListHtml(loeItems, labels.loe, labels.eq, 'eq') : ''
  const frontIndexes = (lofHtml || lotHtml || loeHtml) ? `<section class="sheet lot-sheet" style="page:bare">${lofHtml}${lotHtml}${loeHtml}</section>` : ''
  const colophonQr = qrSvg && meta.url ? `<div class="colophon-qr">${qrSvg}<span>${esc(meta.url)}</span></div>` : ''

  let content = ''
  if (docType === 'deck') {
    if (doc.cover) content += coverHtml({ meta, t, motif, seed, page, layout: doc.coverLayout, heroUrl: doc.heroUrl, logoUrl: doc.logoUrl, zh, readingMeta, qrSvg })
    if (abstractBlock || intro.trim() !== '') {
      content += `<section class="slide sheet${colClass}" style="page:slide">${abstractBlock}${firstParagraphLead(expandParts(intro))}${chapters.length ? '' : notes}</section>`
    }
    chapters.forEach((ch, i) => {
      const num = doc.numbered ? `<span class="slide-num">${String(i + 1).padStart(2, '0')}</span>` : ''
      const tail = i === chapters.length - 1 ? notes : ''
      content += `<section class="slide sheet${colClass}" style="page:slide"><header class="slide-head">${num}<h1 class="slide-title" id="${ch.id}">${ch.html}</h1></header><div class="slide-body">${expandParts(ch.body)}${tail}</div></section>`
    })
    if (doc.backCover) {
      const art = motifSvg(motif, { seed: seed + 3, width: page.w, height: page.h, colors: artColors(t, 'deep') })
      content += `<div class="sheet"><section class="backcover">${art}<div class="scrim"></div><div class="colophon"><b>${esc(meta.title)}</b>${[meta.author, meta.org, meta.date, meta.version].filter(Boolean).map(esc).join('<br>')}${colophonQr}</div></section></div>`
    }
  } else if (docType === 'paper') {
    const metaLine = [meta.author, meta.org, meta.date, meta.doi ? `DOI: ${meta.doi}` : '', readingMeta].filter(Boolean).map(esc).join(' · ')
    content += `<div class="sheet doc-paper"><header class="paper-head">${logoEl}${meta.kicker ? `<div class="paper-kicker">${esc(meta.kicker)}</div>` : ''}<h1 class="paper-title">${esc(meta.title)}</h1>${meta.subtitle ? `<div class="paper-sub">${esc(meta.subtitle)}</div>` : ''}${metaLine ? `<div class="paper-meta">${metaLine}</div>` : ''}</header>${abstractBlock}<div class="paper-body${colClass}">${firstParagraphLead(intro)}` 
    for (const ch of chapters) content += `<h1 class="plain" id="${ch.id}">${ch.html}</h1>${ch.body}`
    content += `${notes}</div></div>`
  } else if (docType === 'resume') {
    const metaBits = [meta.kicker, meta.author, meta.org, meta.date].filter(Boolean).map(s => `<span>${esc(s)}</span>`).join('')
    content += `<div class="sheet doc-resume"><header class="resume-head"><div class="resume-main"><div class="resume-title">${esc(meta.title)}</div>${meta.subtitle ? `<div class="resume-sub">${esc(meta.subtitle)}</div>` : ''}${metaBits ? `<div class="resume-meta">${metaBits}</div>` : ''}</div>${logoEl}</header><div class="resume-body${colClass}">${abstractBlock}${intro}`
    for (const ch of chapters) content += `<h1 class="resume-sec" id="${ch.id}">${ch.html}</h1>${ch.body}`
    content += `${notes}</div></div>`
  } else if (docType === 'letter') {
    content += `<div class="sheet doc-letter"><header class="letter-head"><div class="letter-top"><div>${meta.org ? `<div class="letter-org">${esc(meta.org)}</div>` : ''}${meta.kicker ? `<div class="letter-ref">${esc(meta.kicker)}</div>` : ''}</div>${logoEl}</div><div class="letter-meta">${meta.date ? `<span>${esc(meta.date)}</span>` : ''}${meta.author ? `<span>${esc(meta.author)}</span>` : ''}</div><div class="letter-subject">${esc(meta.title)}</div>${meta.subtitle ? `<div class="letter-to">${esc(meta.subtitle)}</div>` : ''}</header><div class="letter-body${colClass}">${abstractBlock}${intro}`
    for (const ch of chapters) content += `<h1 class="plain" id="${ch.id}">${ch.html}</h1>${ch.body}`
    content += `${notes}</div></div>`
  } else if (flowing) {
    const metaLine = [meta.author, meta.org, meta.date, meta.version, readingMeta].filter(Boolean).map(esc).join(' · ')
    const inset = ['specimen', 'lyric', 'margin', 'tag'].includes(t.chapter)
    const art = inset
      ? motifSvg(motif, { seed, width: 42, height: 36, colors: artColors(t, 'paper') })
      : motifSvg(motif, { seed, width: page.w, height: docType === 'brief' ? 46 : 66, colors: artColors(t, 'deep') })
    content += `<div class="sheet"><header class="${inset ? 'mast-plate' : 'masthead'}">${art}${inset ? '' : '<div class="scrim"></div>'}<div>${logoEl}${meta.kicker ? `<div class="mast-kicker">${esc(meta.kicker)}</div>` : ''}<div class="mast-title">${esc(meta.title)}</div>${meta.subtitle ? `<div class="mast-sub">${esc(meta.subtitle)}</div>` : ''}${metaLine ? `<div class="mast-meta">${metaLine}</div>` : ''}</div></header><div class="flow-body${colClass}">` 
    content += abstractBlock + firstParagraphLead(intro)
    for (const ch of chapters) content += `<h1 class="plain" id="${ch.id}">${ch.html}</h1>${ch.body}`
    content += `${notes}</div></div>`
  } else {
    if (doc.cover) content += coverHtml({ meta, t, motif, seed, page, layout: doc.coverLayout, heroUrl: doc.heroUrl, logoUrl: doc.logoUrl, zh, readingMeta, qrSvg })
    if (doc.toc) content += tocHtml({ entries: doc.tocEntries, pages, t, motif, seed, labels, page })
    if (frontIndexes) content += frontIndexes
    if (abstractBlock || intro.trim() !== '') content += `<section class="chapter sheet${colClass}" style="page:bare">${abstractBlock}${firstParagraphLead(expandParts(intro))}</section>`
    chapters.forEach((ch, i) => {
      const opener = chapterOpener({ ch, t, motif, seed, labels, lang, numbered: doc.numbered })
      const tail = i === chapters.length - 1 ? notes : ''
      content += `<section class="chapter sheet" style="page:ch${i}">${opener}<div class="ch-body${colClass}">${firstParagraphLead(expandParts(ch.body))}${tail}</div></section>`
    })
    if (notes && chapters.length === 0) content += `<section class="sheet" style="page:bare">${notes}</section>`
    if (doc.backCover) {
      const art = motifSvg(motif, { seed: seed + 3, width: page.w, height: page.h, colors: artColors(t, 'deep') })
      content += `<div class="sheet"><section class="backcover">${art}<div class="scrim"></div><div class="colophon"><b>${esc(meta.title)}</b>${[meta.author, meta.org, meta.date, meta.version].filter(Boolean).map(esc).join('<br>')}${colophonQr}</div></section></div>`
    }
  }

  const displayStack = fontStack(t.display, lang)
  const bodyStack = fontStack(t.body, lang)
  const labelStack = fontStack(t.label, lang)
  const monoStack = `'JetBrains Mono Variable',${t.body.cjk},monospace`
  const visibleSample = [
    meta.title, meta.subtitle, meta.author, meta.org, meta.date, meta.kicker, meta.seal,
    doc.watermark, doc.footerNote, typeof doc.runningHead === 'string' ? doc.runningHead : '',
    zh ? '第零一二三四五六七八九十百章节篇部目录插图表格公式注释摘要参考文献' : '',
    content.replace(/<[^>]+>/g, ' '),
  ].filter(Boolean).join('')
  const subsetFontsCss = buildSubsetFontsCss({
    families: [displayStack, bodyStack, labelStack, monoStack],
    sampleText: visibleSample,
    customCss: doc.customCss ?? '',
  })
  return `<!doctype html>
<html lang="${zh ? 'zh-CN' : 'en'}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' file:; font-src file: data:; img-src file: data:">
<title>${esc(meta.title)}</title>
<style>${subsetFontsCss}</style>
<style>${css}</style></head><body>${watermark}${content}</body></html>`
}

/** Decide the contents entries; subsection lines are kept only when they fit. */
export function buildTocEntries({ chapters, partsInOrder, h2ByChapter, showSubs }) {
  const entries = []
  chapters.forEach((ch, i) => {
    for (const part of partsInOrder.filter(p => p.before === i)) entries.push({ id: part.id, level: 0, html: esc(part.title) })
    entries.push({ id: ch.id, level: 1, html: ch.html, num: ch.tocNum ?? '' })
    if (showSubs) for (const s of h2ByChapter[i] ?? []) entries.push({ id: s.id, level: 2, html: s.html })
  })
  return entries
}

export { hasOwnNumber }
