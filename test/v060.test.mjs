import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { parseBibtex } from '../lib/bib.js'
import { renderChart } from '../lib/charts.js'
import { composeBatch, composeHtml, composePdf } from '../lib/compose.js'
import { buildSubsetFontsCss } from '../lib/fonts.js'
import { parseDelimitedData } from '../lib/integrate.js'
import { renderQrSvg } from '../lib/qr.js'
import { acquireEngine, closeSharedEngines, releaseEngine } from '../lib/render.js'
import { buildPalette } from '../lib/themes.js'

const BIN = path.resolve(import.meta.dirname, '../bin/pdf-atelier.mjs')
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-v060-')))
test.after(async () => {
  await closeSharedEngines()
  fs.rmSync(root, { recursive: true, force: true })
})
const cli = (cwd, ...args) => spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8', timeout: 30000 })

test('BibTeX parser handles nested braces, @string macros, accents and citations in both styles', async () => {
  const bibRaw = `
@string{JACM = "Journal of the ACM"}
@article{knuth1984,
  author = {Knuth, Donald E.},
  title = {Literate {Programming} and {\\"{U}}ber-Typesetting},
  journal = JACM,
  year = {1984},
  volume = {27},
  number = {2},
  pages = {97--111},
  doi = {10.1093/comjnl/27.2.97}
}
@inproceedings{vaswani2017,
  author = {Vaswani, Ashish and Shazeer, Noam and Parmar, Niki},
  title = {Attention Is All You Need},
  booktitle = {NeurIPS},
  year = {2017}
}
`
  const entries = parseBibtex(bibRaw)
  assert.equal(entries.size, 2)
  assert.equal(entries.get('knuth1984').journal, 'Journal of the ACM')
  assert.match(entries.get('knuth1984').title, /Über-Typesetting/)

  const md = '# Citations\n\nFoundational work [@knuth1984; @vaswani2017].\n\n[[bibliography title="Selected References"]]'
  const numeric = await composeHtml({ title: 'Bib Demo', body: md, bib_text: bibRaw, cite_style: 'numeric' }, { root })
  assert.deepEqual(numeric.warnings, [])
  assert.equal(numeric.elements.citations, 2)
  assert.match(numeric.html, /href="#bib-knuth1984">1<\/a>/)
  assert.match(numeric.html, /Selected References/)

  const ay = await composeHtml({ title: 'Bib Demo', body: md, bib_text: bibRaw, cite_style: 'author-year' }, { root })
  assert.match(ay.html, /Knuth, 1984/)
  assert.match(ay.html, /Vaswani et al\., 2017/)

  const missing = await composeHtml({ title: 'Miss', body: 'Cite [@ghost2099].', bib_text: bibRaw }, { root })
  assert.match(missing.warnings.join('\n'), /citation not found: @ghost2099/)
})

test('multi-source integration: multi-file frontmatter, includes, live code, CSV tables & CSV-backed charts', async () => {
  const dir = path.join(root, 'multi')
  fs.mkdirSync(path.join(dir, 'ch1'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'ch2'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'data'), { recursive: true })
  fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/demo.png'), path.join(dir, 'ch1/pic1.png'))
  fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/demo.png'), path.join(dir, 'ch2/pic2.png'))
  fs.writeFileSync(path.join(dir, 'data/bench.csv'), 'Scenario,Before,After\nShort,713,173\nLong,2379,897\nBatch6,4262,1170\n')
  fs.writeFileSync(path.join(dir, 'data/snippet.py'), 'def fib(n):\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a\n')
  fs.writeFileSync(path.join(dir, 'ch1/shared.md'), '---\ntitle: Ignored\n---\n## Shared Methods\n\nReused methodology with version [[var:ver]].\n\n## Extra\n\nNot included.\n')
  fs.writeFileSync(path.join(dir, 'ch1/01.md'), `---
title: Integrated Dossier
theme: monolith
vars:
  ver: v0.6.0
---
# Architecture {#sec:arch}

See @fig:bench and @tbl:bench and @eq:speed and @sec:results.

![First Chapter Graphic](pic1.png "half #fig:pic1")

[[include:shared.md section="Shared Methods" shift=1]]

[[code:../data/snippet.py lines="1-5" hl="3-4" title="Fibonacci" numbers=true]]
`)
  fs.writeFileSync(path.join(dir, 'ch2/02.md'), `---
title: Benchmark Results
---

![Second Chapter Graphic](pic2.png)

:::table src="../data/bench.csv" caption="Measured timings" sort="After:asc" summary=true id="tbl:bench"
:::

\`\`\`chart id="fig:bench"
{"type":"dumbbell","src":"../data/bench.csv","x_col":"Scenario","y_cols":["Before","After"],"unit":" ms","caption":"Speedup across workloads"}
\`\`\`

$$S = \\frac{T_{\\text{old}}}{T_{\\text{new}}} \\label{eq:speed}$$

## Key Findings {#sec:results}

Performance improved significantly in [[var:ver]].
`)

  const res = await composeHtml({ body_path: ['ch1/01.md', 'ch2/02.md'], doc_type: 'report', list_of_equations: true }, { root: dir })
  assert.deepEqual(res.warnings, [])
  assert.equal(res.elements.images, 2)
  assert.equal(res.elements.tables, 1)
  assert.equal(res.elements.charts, 1)
  assert.equal(res.elements.code, 1)
  // No leaked frontmatter from ch2/02.md and auto-injected chapter title!
  assert.match(res.html, /Benchmark Results/)
  assert.doesNotMatch(res.html, /title: Benchmark Results/)
  // Included section shifted from ## to ### and excluded "## Extra"
  assert.match(res.html, /<h3[^>]*>Shared Methods<\/h3>/)
  assert.doesNotMatch(res.html, /Not included/)
  // Template var expanded
  assert.match(res.html, /v0\.6\.0/)
  // Cross-references resolved to clickable links
  assert.match(res.html, /<a class="xref" href="#fig-3">Figure 3<\/a>/)
  assert.match(res.html, /<a class="xref" href="#tbl-1">Table 1<\/a>/)
  assert.match(res.html, /<a class="xref" href="#eq-1">Eq\. \(1\)<\/a>/)
  assert.match(res.html, /<a class="xref" href="#s\d+">Key Findings<\/a>/)
  // Enhanced code block + table summary row + List of Equations
  assert.match(res.html, /class="code-frame"/)
  assert.match(res.html, /class="code-row hl"/)
  assert.match(res.html, /class="tbl-sum"/)
  assert.match(res.html, /List of Equations/)
  // Dependencies tracked for --watch / --cache
  assert.ok(res.dependencies.some(p => p.endsWith('bench.csv')))
  assert.ok(res.dependencies.some(p => p.endsWith('snippet.py')))
  assert.ok(res.dependencies.some(p => p.endsWith('shared.md')))
})

test('all 10 new editorial components, micro-visuals, QR codes, trendlines, confidence bands, and extended cover print cleanly', async () => {
  const palette = buildPalette('spectrum', {}, 7)
  const scatterTrend = renderChart({ type: 'scatter', points: [[1, 2.1], [2, 3.9], [3, 6.2], [4, 7.9]], trendline: true }, palette)
  assert.match(scatterTrend, /R²=0\.99/)
  const lineBand = renderChart({ type: 'line', x: ['A', 'B', 'C'], series: [{ name: 'Mean', values: [10, 14, 18], low: [8, 12, 15], high: [12, 16, 21] }], trendline: true }, palette)
  assert.match(lineBand, /opacity="0\.16"/)
  assert.match(lineBand, /R² = 1\.000/)
  const qr = renderQrSvg('https://github.com/FelixJiashengFu/pdf-atelier')
  assert.match(qr, /^<svg class="qr-svg"/)

  const body = `# Executive Overview {#sec:exec}

Status [[pill:GA Ready|accent]] trend [[spark:12,18,16,28,39,52]] link [[qr:https://example.com/atelier]].

:::hero kicker="Release 0.6.0" title="Rich Multi-Source PDF Studio" tone="deep"
Assemble multi-chapter reports, datasets, citations, and vector graphics in under a second.
:::

:::tldr verdict="3.6x faster batch rendering with 27 charts and 13 diagrams."
- Shared headless Chrome session with in-place TOC and density updates
- Tree-shaken local font subsets and MathJax LRU caching
:::

:::kpi
- 173 ms | Warm Short PDF | -76% | 713,520,310,210,173
- 27 | Chart Types | +29% | 12,16,21,27
- 13 | Diagram Engines | +86% | 3,7,13
:::

:::equation id="eq:speedup"
S(n) = \\frac{T_1}{T_n}
- S(n) | Parallel speedup with $n$ tabs
- T_1 | Single-process baseline latency
:::

Refer to @eq:speedup and @fig:panel1.

:::panel cols=2 caption="Multi-panel comparison of distribution and flow." id="fig:panel1"
\`\`\`chart
{"type":"kde","series":[{"name":"v0.5","values":[50,55,60,65,70]},{"name":"v0.6","values":[18,20,22,24,26]}]}
\`\`\`
---
\`\`\`diagram
{"type":"cycle","center":"Pipeline","steps":[{"label":"Parse"},{"label":"Layout"},{"label":"Print"},{"label":"Verify"}]}
\`\`\`
:::

# Engineering Details

:::api method="POST" path="/v1/render" status="200 OK"
- body_path | string[] | Ordered Markdown chapter paths
- fast | boolean | Skip multi-density tightening
:::

:::diff before="v0.5.0" after="v0.6.0"
Cold Chrome boot per file; full 3102-line fonts.css reload per pass.
---
Shared browser pool; inline tree-shaken font subsets; in-place TOC patching.
:::

:::scorecard title="Quality Gate"
- Typography | 4.9/5 | 35% | WCAG AA contrast verified
- Speed | 96/100 | 35% | Sub-second warm renders
- Reliability | 5/5 | 30% | Zero warnings in strict mode
:::

:::profile
### Jiasheng Fu | Creator | PDF Atelier
Designed the visual system, statistical charts, and offline PDF pipeline.
### Editorial Bot | Reviewer | QA
Runs automated pagination, contrast, and overflow audits.
:::

:::chat
- Reviewer (09:10) | Does tree-shaking break any Chinese punctuation?
- Maintainer (09:11) | Never—Atelier Punct subsets and all used glyphs are always retained.
:::
`
  const report = await composePdf({
    path: 'showcase.pdf',
    title: 'PDF Atelier v0.6 Showcase',
    subtitle: 'Richer Content & Faster Rendering',
    author: 'Jiasheng Fu',
    version: 'v0.6.0',
    status: 'RELEASE',
    doi: '10.1234/atelier.060',
    url: 'https://github.com/FelixJiashengFu/pdf-atelier',
    tags: ['Typography', 'Offline', 'Fast'],
    cover_qr: true,
    reading_time: true,
    footer_note: '{title} · {version}',
    doc_type: 'report',
    theme: 'meridian',
    strict: true,
    keep_html: true,
    body,
  }, { root })

  assert.deepEqual(report.warnings, [])
  assert.ok(report.pages >= 3)
  const html = fs.readFileSync(report.html_path, 'utf8')
  for (const cls of ['hero-box', 'tldr', 'kpi-grid', 'eq-box', 'fig-panel', 'api-card', 'diff-split', 'scorecard', 'profiles', 'chat-log', 'cover-qr', 'cover-status', 'cover-tags']) {
    assert.ok(html.includes(cls), `missing ${cls}`)
  }
  assert.match(html, /PDF Atelier v0\.6 Showcase · v0\.6\.0/)
})

test('font subsetting dramatically shrinks CSS while keeping full CJK and Latin coverage', () => {
  const fullSize = fs.statSync(path.resolve(import.meta.dirname, '../assets/fonts/fonts.css')).size
  const subset = buildSubsetFontsCss({
    families: ["'Atelier Punct Serif','Source Serif 4 Variable','Noto Serif SC Variable',serif"],
    sampleText: '这是一段中文测试与 English 123。',
  })
  assert.ok(subset.length > 500 && subset.length < fullSize * 0.2, `subset size ${subset.length} vs full ${fullSize}`)
  assert.match(subset, /Atelier Punct Serif/)
  assert.match(subset, /Source Serif 4 Variable/)
  assert.match(subset, /Noto Serif SC Variable/)
  assert.doesNotMatch(subset, /LXGW WenKai/)
})

test('composeBatch, pooled engine, CLI --merge, build manifest, --fast and --cache work end-to-end', async () => {
  // Pooled engine reuse
  const a = await acquireEngine({ idleMs: 5000 })
  const b = await acquireEngine({ idleMs: 5000 })
  assert.equal(a.engine, b.engine)
  releaseEngine(a.key)
  releaseEngine(b.key)
  await closeSharedEngines()

  // composeBatch parallel rendering
  const batchDir = path.join(root, 'batch-fast')
  fs.mkdirSync(batchDir, { recursive: true })
  const batchReports = await composeBatch([
    { path: 'one.pdf', title: 'Doc One', body: '# One\n\nFast parallel doc 1.', fast: true },
    { path: 'two.pdf', title: 'Doc Two', body: '# Two\n\nFast parallel doc 2.', fast: true },
    { path: 'three.pdf', title: 'Doc Three', body: '# Three\n\nFast parallel doc 3.', fast: true },
  ], { root: batchDir, concurrency: 3 })
  assert.equal(batchReports.length, 3)
  assert.ok(batchReports.every(r => r.pages >= 1 && fs.existsSync(r.host_path)))

  // CLI --merge + --cache + book manifest build
  const cliDir = path.join(root, 'cli-v060')
  fs.mkdirSync(cliDir, { recursive: true })
  fs.writeFileSync(path.join(cliDir, '01-intro.md'), '---\ntitle: Merged Book\ntheme: slate\n---\n# Intro\n\nFirst chapter.\n')
  fs.writeFileSync(path.join(cliDir, '02-body.md'), '# Details\n\nSecond chapter.\n')
  fs.writeFileSync(path.join(cliDir, 'atelier.book.json'), JSON.stringify({
    title: 'Manifest Book',
    theme: 'foundry',
    doc_type: 'report',
    output: 'manifest-out.pdf',
    chapters: ['01-intro.md', { path: '02-body.md', part: 'Part II' }],
  }))

  const merged = cli(cliDir, '01-intro.md', '02-body.md', '--merge', '--fast', '--cache', '-o', 'merged.pdf')
  assert.equal(merged.status, 0, merged.stderr)
  assert.ok(fs.existsSync(path.join(cliDir, 'merged.pdf')))

  // Second run with --cache hits incremental cache immediately!
  const cached = cli(cliDir, '01-intro.md', '02-body.md', '--merge', '--fast', '--cache', '-o', 'merged.pdf')
  assert.equal(cached.status, 0, cached.stderr)
  assert.match(cached.stdout, /cached \(unchanged\)/)

  // Book manifest build
  const built = cli(cliDir, 'build', 'atelier.book.json', '--fast')
  assert.equal(built.status, 0, built.stderr)
  assert.ok(fs.existsSync(path.join(cliDir, 'manifest-out.pdf')))

  // CSV / TSV / JSON parser edge cases
  const csv = parseDelimitedData('"Name","Note"\n"Alpha, 1","He said ""hi"""\n"Beta","Ok"', 'a.csv')
  assert.deepEqual(csv.headers, ['Name', 'Note'])
  assert.equal(csv.rows[0][0], 'Alpha, 1')
  assert.equal(csv.rows[0][1], 'He said "hi"')
})
