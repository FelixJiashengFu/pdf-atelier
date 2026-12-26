// Host half of dsh-pdf-atelier.
//
// Seven model-facing tools:
//   atelier_pdf       Markdown → an art-directed PDF, the plugin's reason to exist
//   atelier_check     source and configuration preflight without printing
//   atelier_themes    the art directions, ranked for a given subject
//   atelier_formula   LaTeX → font-free SVG/PNG
//   atelier_figure    declarative geometry/function figure → SVG/PNG
//   atelier_convert   formula, SVG or image file → embeddable image
//   atelier_document  Markdown/HTML/LaTeX document with those images inserted
//
// The last four are @jaxzhou/dsh-mathmatic-symbol (MIT) mounted under new names,
// so this plugin works next to that one without a tool-name collision.

import path from 'node:path'
import { apply as applyMathSymbol } from '@jaxzhou/dsh-mathmatic-symbol'
import { DOC_TYPES, checkDocument, composePdf, formatReport } from './compose.js'
import { closeSharedEngines } from './render.js'
import { starter } from './starters.js'
import { CHART_TYPES } from './charts.js'
import { DIAGRAM_TYPES } from './diagrams.js'
import { COVERS } from './bindings.js'
import { MARGINS, PAGE_SIZES } from './layout.js'
import { CHAPTER_STYLES, COLLECTIONS, FONT_PRESETS, MOTIFS, THEMES, recommendTheme, themeCatalog, themeId } from './themes.js'

export const name = 'pdf-atelier'
export const inject = ['tools']

const RENAMES = {
  math_formula: 'atelier_formula',
  math_figure: 'atelier_figure',
  math_convert: 'atelier_convert',
  math_document: 'atelier_document',
}

function renameTools(text) {
  return text.replace(/math_(formula|figure|convert|document)/g, 'atelier_$1')
}

/** Mount the math plugin through a context that renames its tools and drops its prompt section. */
function mountMathTools(ctx, config) {
  const tools = new Proxy(ctx.tools, {
    get(target, key) {
      if (key === 'register') {
        return definition => target.register({
          ...definition,
          name: RENAMES[definition.name] ?? definition.name,
          description: renameTools(definition.description),
        })
      }
      const value = Reflect.get(target, key)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
  const wrapped = new Proxy(ctx, {
    get(target, key) {
      if (key === 'tools') return tools
      if (key === 'inject' || key === 'systemPrompt') return undefined
      const value = Reflect.get(target, key)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
  applyMathSymbol(wrapped, {
    outputDir: config.outputDir ?? 'atelier-assets',
    ...(config.scale !== undefined ? { scale: config.scale } : {}),
    ...(config.workspaceRoot !== undefined ? { workspaceRoot: config.workspaceRoot } : {}),
  })
}

const BODY_SYNTAX = [
  'Body is Markdown (GFM tables, task lists, lists, code fences with optional title="..." hl="2,5-7" numbers, optional YAML frontmatter, ==highlight==, [[kbd:Key]], [[pill:Text|accent]], [[spark:1,3,2,5]], [[qr:https://...]], [[var:key]], [@citekey], @fig:id/@tbl:id/@eq:id/@sec:id cross-refs) plus:',
  '- "# heading {#sec:id}" starts a chapter with a designed opener and new page; "##"/"###" are sections. Do not repeat the title as a heading.',
  '- $inline$ and $$display \\label{eq:id}$$ LaTeX, typeset as vector outlines (labeled equations auto-number as (1)).',
  '- Multi-source integration: [[include:file.md section="..." lines="1-40" shift=1]] embeds Markdown sections, [[code:file.py lines="10-30" title="..." hl="14" numbers]] pulls live code, :::table src="data.csv" columns="..." sort="col:desc" summary=true ::: builds formatted tables from CSV/TSV/JSON, and [[bibliography]] places BibTeX references.',
  '- ![caption](path "wide #fig:id") is a numbered figure; the optional title is wide, full, half, small or side plus optional #id. Two or three images on one line form a gallery. Remote URLs are not fetched: save the file in the workspace first.',
  '- ```chart fenced JSON: ' + CHART_TYPES.length + ' chart types — "' + CHART_TYPES.join('|') + '". Supports "src"/"data_file" CSV/TSV/JSON binding, x, series (with optional low/high confidence bands), trendline:true (OLS fit + R²), unit, highlight, reference, smooth, x_label, y_label, caption, id. Includes treemap, sankey, dumbbell, diverging, kde, calendar, boxplot, errorbar, histogram, combo, gauge, bullet, bubble, funnel. Colours come from the theme: never set them.',
  '- ```diagram fenced JSON: ' + DIAGRAM_TYPES.length + ' native vector diagram types — "' + DIAGRAM_TYPES.join('|') + '" (flow/graph, gantt, tree/hierarchy, sequence, mindmap, quadrant, layers, er/schema, state, roadmap, venn, cycle, fishbone). [[diagram:name]] uses the "diagrams" argument.',
  '- ```figure fenced JSON: the atelier_figure spec for geometry and function plots, plus "caption", "size", "id". Colours may be omitted or be accent, accent2, accent3, ink, muted, rule. [[figure:name caption="..." size=wide]] uses the "figures" argument; [[chart:name]] uses "charts".',
  '- "Table: caption {#tbl:id}" (or "表：标题 {#tbl:id}") in the paragraph right before a table captions and numbers it.',
  '- [^id] with a line "[^id]: text" adds a note collected at the end.',
  'Layout components, each opened by a ":::name" line and closed by a ":::" line:',
  '  :::key, :::note, :::tip, :::warn, :::example, :::summary, :::abstract, :::theorem, :::definition, :::lemma, :::corollary, :::proposition, :::remark, :::proof (optional title after the name, e.g. ":::key 三个结论"). Use :::key for the one thing a reader must keep.',
  '  :::lead  large opening paragraph. :::hero / :::banner  spotlight banner (tone="deep|accent|panel" kicker="..." title="..."). :::tldr / :::takeaways  executive verdict card.',
  '  :::quote author="Name"  pull quote. :::stats  "- 42% | label | note". :::kpi  "- 38 ms | P99 | -61% | 95,80,62,38" (trend badge + inline sparkline).',
  '  :::steps  "- Title | detail". :::timeline  "- 2019 | Title | detail". :::glossary  "- Term | meaning". :::equation id="eq:id"  numbered formula + symbol legend.',
  '  :::kv  metadata grid "- Key | Value" (cols=2|3|4). :::checklist  "- [x] Item | note". :::scorecard / :::rubric  "- Criterion | 4.5/5 | 30% | note".',
  '  :::bars  metric progress bars "- Label | 85% | note". :::proscons  pros/cons. :::diff  side-by-side ("---") or unified ("+"/"-") comparison.',
  '  :::badges  keyword pills. :::flow  horizontal stage strip. :::qa  FAQ. :::chat / :::transcript  multi-speaker dialogue "- Name (time) | text".',
  '  :::api / :::protocol  endpoint/method spec card (method="POST" path="/..." + "- param | type | desc"). :::table src="data.csv"  data-driven table.',
  '  :::panel / :::subfigures cols=2 caption="..."  scientific multi-panel (a)(b)(c) figure grid separated by "---". :::profile / :::team  author/member cards.',
  '  :::cards  "### Title" per card. :::columns and :::compare  columns separated by "---". :::refs  bibliography. :::pricing  tiers. :::signature  sign-off. :::matrix  2x2 grid.',
  '  :::aside title="..."  margin note. :::part Title  part divider. :::pagebreak  forces a new page.',
].join('\n')

const PDF_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['path'],
  properties: {
    path: { type: 'string', description: 'Workspace-relative output file ending in .pdf.' },
    title: { type: 'string', description: 'Document title. Keep it short; it is set very large on the cover. Taken from a lone "# heading" when omitted.' },
    subtitle: { type: 'string', description: 'One line under the title.' },
    kicker: { type: 'string', description: 'A small label above the title, such as "实验报告" or "Annual Report 2026".' },
    author: { type: 'string' },
    org: { type: 'string', description: 'Organisation, course or department.' },
    date: { type: 'string', description: 'Date as it should be printed. Omitted when not given; never guess it.' },
    brief: { type: 'string', description: 'What the document is about, who reads it and the tone wanted. Drives the art direction when theme is "auto".' },
    body: { type: 'string', description: 'The content as extended Markdown. For long documents write a file and use body_path.' },
    body_path: {
      description: 'Markdown file, or list of files concatenated in order, instead of "body". Relative image paths also resolve against each file\'s folder.',
      anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    },
    theme: { type: 'string', description: `"auto" (default) picks from the content; or use a Chinese or English theme name or an id: ${Object.keys(THEMES).join(', ')}. See atelier_themes.` },
    palette: {
      type: 'object',
      additionalProperties: false,
      description: 'Hex overrides on top of the theme, for a brand or a subject colour. Text contrast is corrected automatically.',
      properties: {
        accent: { type: 'string' }, accent2: { type: 'string' }, accent3: { type: 'string' },
        paper: { type: 'string' }, ink: { type: 'string' }, deep: { type: 'string' },
      },
    },
    motif: { type: 'string', enum: MOTIFS, description: 'The generative art on the cover and openers. Chosen from the subject when omitted.' },
    doc_type: { type: 'string', enum: DOC_TYPES, description: 'Document form: report/book (cover + chapters), article/brief (masthead + flow), deck (16:9 presentation slides), paper (two-column academic), resume (CV), letter (formal correspondence), or auto.' },
    cover_layout: { type: 'string', enum: COVERS, description: 'Override the default report or book cover. Includes classic (field, split, paper, scroll), edition bindings (horizon, cameo, window, spine, arch, bookplate) and editorial bindings (frame, ribbon, banderole, corner).' },
    cover_image: { type: 'string', description: 'Local image to use as the cover art instead of the generated motif.' },
    logo: { type: 'string', description: 'Workspace-relative logo image (PNG/SVG/JPG) placed on the cover or masthead.' },
    chapter_style: { type: 'string', enum: CHAPTER_STYLES, description: 'Override the chapter opener style (numeral, band, rule, specimen, lyric, margin, tag, index, plaque).' },
    font_preset: { type: 'string', enum: Object.keys(FONT_PRESETS), description: 'Override the typography preset (serif, sans, editorial, modern, technical, literary, classic).' },
    margins: { type: 'string', enum: MARGINS, description: 'Page margin preset: compact, normal (default), or wide.' },
    columns: { type: 'integer', enum: [1, 2], description: 'Body column count: 1 (default) or 2 (multi-column flow; default 2 for doc_type="paper").' },
    running_head: { type: 'boolean', description: 'Show running header on interior pages (default: true except deck, resume, letter).' },
    cover: { type: 'boolean' },
    back_cover: { type: 'boolean' },
    toc: { type: 'boolean', description: 'Contents page with real page numbers. Default: on when there are three or more chapters.' },
    list_of_figures: { type: 'boolean', description: 'Insert an auto-generated List of Figures after the contents.' },
    list_of_tables: { type: 'boolean', description: 'Insert an auto-generated List of Tables after the contents.' },
    list_of_equations: { type: 'boolean', description: 'Insert an auto-generated List of Equations after the contents.' },
    bib: {
      description: 'BibTeX (.bib) or JSON bibliography file (or array of files) for [@citekey] inline citations.',
      anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    },
    bib_text: { type: 'string', description: 'Inline BibTeX bibliography string for [@citekey] citations.' },
    references: {
      description: 'Structured JSON bibliography array or map keyed by cite id.',
      anyOf: [{ type: 'array', items: { type: 'object', additionalProperties: true } }, { type: 'object', additionalProperties: true }],
    },
    cite_style: { type: 'string', enum: ['numeric', 'author-year'], description: 'Inline citation style: "numeric" ([1, 2], default) or "author-year" ((Knuth, 1984)).' },
    vars: { type: 'object', additionalProperties: true, description: 'Template variables substituted for [[var:key]] across the document.' },
    manifest: { type: 'string', description: 'Workspace-relative atelier.book.json manifest to assemble multi-file books/dossiers.' },
    version: { type: 'string', description: 'Optional document version label on cover/header (e.g. "v2.0").' },
    status: { type: 'string', description: 'Optional status badge on cover (e.g. "DRAFT", "FINAL", "RFC").' },
    doi: { type: 'string', description: 'Optional DOI printed on cover or paper masthead.' },
    url: { type: 'string', description: 'Optional canonical URL (used with cover_qr for offline QR code).' },
    tags: { type: 'array', items: { type: 'string' }, description: 'Optional cover subject tags.' },
    reading_time: { type: 'boolean', description: 'Print word count and estimated reading time on cover/masthead.' },
    cover_qr: { type: 'boolean', description: 'Render an offline vector QR code of "url" on the cover and back cover.' },
    fast: { type: 'boolean', description: 'Fast draft mode: skip multi-density stub tightening for rapid preview.' },
    number_chapters: { type: 'boolean', description: 'Default: numbered unless the headings already carry numbers.' },
    seal: { type: 'string', description: 'Text of the red seal on the rice-paper cover, 1 to 4 characters.' },
    abstract: { type: 'string', description: 'Optional abstract / executive summary placed before the first chapter.' },
    watermark: { type: 'string', description: 'Optional subtle diagonal watermark printed across interior pages (e.g. "DRAFT", "内部资料").' },
    footer_note: { type: 'string', description: 'Optional short running footer note placed at the bottom-left of interior pages.' },
    page_numbers: { type: 'string', enum: ['simple', 'of_total', 'none'], description: 'Page number style: "simple" (default), "of_total" (e.g. 3 / 12), or "none".' },
    font_scale: { type: 'number', minimum: 0.8, maximum: 1.25, description: 'Optional global body font scale factor (0.8 to 1.25, default 1).' },
    page_size: { type: 'string', enum: Object.keys(PAGE_SIZES), description: 'Paper size: A4 (default), Letter, B5, A5, A4-landscape, Letter-landscape, B5-landscape, 16:9, 4:3, or square.' },
    custom_css: { type: 'string', description: 'Optional extra CSS rules appended after theme styles.' },
    config: { type: 'string', description: 'Optional path to an atelier.config.json file (auto-discovered in workspace when omitted).' },
    lang: { type: 'string', enum: ['zh', 'en'], description: 'Sets typography rules and label language. Detected when omitted.' },
    figures: { type: 'object', additionalProperties: true, description: 'Name → atelier_figure spec, for [[figure:name]].' },
    charts: { type: 'object', additionalProperties: true, description: 'Name → chart spec, for [[chart:name]].' },
    diagrams: { type: 'object', additionalProperties: true, description: 'Name → diagram spec (flow, gantt, tree, sequence, mindmap, quadrant, layers), for [[diagram:name]].' },
    strict: { type: 'boolean', description: 'If true, stop before writing any PDF or HTML when content or print warnings occur. Style suggestions are advisory.' },
    keep_html: { type: 'boolean', description: 'Also keep the intermediate HTML beside the PDF, for debugging.' },
  },
}

const PDF_OUTPUT = {
  type: 'object',
  additionalProperties: true,
  required: ['path', 'host_path', 'pages', 'theme', 'warnings', 'review'],
  properties: {
    path: { type: 'string' },
    host_path: { type: 'string' },
    pages: { type: 'integer' },
    theme: { type: 'string' },
    warnings: { type: 'array', items: { type: 'string' } },
    review: { type: 'array', items: { type: 'string' } },
  },
}

function workspaceRoot(config, exec) {
  if (config.workspaceRoot) return path.resolve(config.workspaceRoot)
  const fromSession = exec.agent?.session.header.cwd
  return fromSession ? path.resolve(fromSession) : process.cwd()
}

function pdfTool(config, shouldReuse) {
  return {
    name: 'atelier_pdf',
    description: 'Typeset a finished, beautifully designed PDF from extended Markdown. Palette, typography, cover art, chapter openers, contents with real page numbers and running heads are all chosen from the document\'s subject; pages are never black on white. Use this whenever the deliverable is a PDF, instead of writing your own HTML, CSS, LaTeX or a reportlab script. Returns the path, the art direction taken and a review listing anything worth improving.\n\n' + BODY_SYNTAX,
    parameters: PDF_PARAMETERS,
    output: {
      schema: PDF_OUTPUT,
      render(_args, value) {
        return [{ type: 'text', text: formatReport(value) }]
      },
    },
    execute: (args, exec) => composePdf(args, {
      root: workspaceRoot(config, exec),
      chromePath: config.chromePath,
      signal: exec.signal,
      reuseBrowser: shouldReuse(),
    }),
  }
}

function checkTool(config) {
  const properties = { ...PDF_PARAMETERS.properties }
  for (const key of ['path', 'keep_html', 'strict']) delete properties[key]
  return {
    name: 'atelier_check',
    description: 'Preflight the same Markdown, theme, local image paths and visual specs as atelier_pdf. No Chrome or output files. Returns resolved settings, counts and source warnings. Pagination, image decoding and layout require a real print.',
    parameters: { type: 'object', additionalProperties: false, properties },
    output: {
      schema: {
        type: 'object', additionalProperties: true, required: ['ok', 'warnings'],
        properties: { ok: { type: 'boolean' }, warnings: PDF_OUTPUT.properties.warnings },
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
    execute: (args, exec) => checkDocument(args, { root: workspaceRoot(config, exec), signal: exec.signal }),
  }
}

function themesTool() {
  return {
    name: 'atelier_themes',
    description: 'Browse PDF themes by collection or subject. Pass a theme name or id to inspect its layout, colours and editable atelier_pdf example when available.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        brief: { type: 'string', description: 'The document\'s subject, audience or title.' },
        collection: { type: 'string', enum: COLLECTIONS, description: 'Filter by classic (originals), study, arts, nature, work, life, present or research.' },
        theme: { type: 'string', description: 'Show one theme by id, Chinese name or English name. Includes editable starter arguments for all built-in themes.' },
      },
    },
    output: {
      schema: { type: 'object', additionalProperties: true, required: ['themes'], properties: { themes: { type: 'array', items: { type: 'object', additionalProperties: true } } } },
      render(_args, value) {
        const rows = value.themes.map(t => `- ${t.id} (${t.name} / ${t.english}): ${t.mood} · ${t.covers.join('/')} · ${t.motif}`)
        const head = value.recommended ? `Best fit: ${value.recommended}\n` : ''
        if (value.themes.length === 1) rows.push('Palette: ' + value.themes[0].colors.join(' · '), 'Chapter: ' + value.themes[0].chapter)
        if (value.starter) rows.push('Example atelier_pdf arguments (replace the sample content and path):', JSON.stringify(value.starter, null, 2))
        return [{ type: 'text', text: head + rows.join('\n') }]
      },
    },
    async execute(args) {
      const id = args?.theme ? themeId(args.theme) : null
      const themes = themeCatalog().filter(t => (!id || t.id === id) && (!args?.collection || args.collection === t.collection))
      if (!themes.length) throw new Error('No theme matches this collection and theme name')
      if (id) return { themes, starter: starter(id) }
      if (typeof args?.brief !== 'string' || args.brief.trim() === '') return { themes }
      const ranking = recommendTheme({ brief: args.brief })
      const order = new Map(ranking.map((r, i) => [r.theme, i]))
      themes.sort((a, b) => order.get(a.id) - order.get(b.id))
      return { themes, recommended: themes[0].id }
    },
  }
}

const GUIDANCE = [
  'PDF deliverables: whenever the user wants a PDF (report, handout, guide, proposal, 讲义, 报告, 文档…), produce it with `atelier_pdf`. Do not write your own HTML/CSS, LaTeX, reportlab or similar, and do not hand over a plain black-on-white document.',
  'The design is the tool\'s job; your job is content worth designing:',
  '- Pass "brief" (subject, reader, tone), a short "title", a "subtitle", and "kicker", "author", "date" only when actually known.',
  '- Respect a requested theme by id or Chinese name. Use atelier_themes with collection or theme to browse or retrieve a starter. Replace sample text and numbers with the user’s material. For a separate cover on a short document set doc_type to report.',
  '- Structure with "#" chapters and "##" sections. Short paragraphs. Vary the rhythm: every page or two should have a chart, diagram, figure, table, image, :::stats, :::steps, :::timeline, :::cards, :::kv, :::checklist, :::bars, :::proscons, :::flow, :::quote or :::key. Use components because they fit the content, and never more than one or two per page.',
  '- Put real data in ```chart, workflows/schedules/hierarchies in ```diagram, and geometry or functions in ```figure directly in the body, so they take the theme\'s colours. If you already made an image with atelier_figure, reference its .svg rather than the .png. Never invent numbers to decorate a page.',
  '- If an image-generation tool is available and the subject deserves a picture, generate one, save it in the workspace, and pass it as "cover_image" or as a figure.',
  '- Read the returned review. If it lists problems, fix the content and call again, two or three rounds at most. Deliver the file path to the user when it is clean or the remaining notes do not apply. Inspect rendered pages when visual fidelity matters. Automated checks cannot catch every layout problem.',
  'For a formula, figure, or converted image on its own, or for Markdown/HTML/LaTeX documents with those images inserted, use `atelier_formula`, `atelier_figure`, `atelier_convert` and `atelier_document`. Plain chat answers keep using LaTeX text.',
].join('\n')

export function apply(ctx, config = {}) {
  let hasLifecycle = false
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => {
      hasLifecycle = true
      return () => { closeSharedEngines().catch(() => {}) }
    })
  }
  const shouldReuse = () => (typeof config.reuseBrowser === 'boolean' ? config.reuseBrowser : hasLifecycle)
  ctx.tools.register(pdfTool(config, shouldReuse))
  ctx.tools.register(checkTool(config))
  ctx.tools.register(themesTool())
  mountMathTools(ctx, config)
  if (typeof ctx.inject === 'function') {
    ctx.inject(['systemPrompt'], promptCtx => {
      const prompt = promptCtx.systemPrompt
      prompt.section({
        name: 'tool:pdf-atelier',
        order: prompt.getSectionOrder('TOOL_REPORT'),
        text: ({ scope }) => (ctx.tools.get?.('atelier_pdf', scope) === undefined ? '' : GUIDANCE),
      })
    })
  }
}
