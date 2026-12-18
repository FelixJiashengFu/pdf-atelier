import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { composeHtml, DOC_TYPES } from '../lib/compose.js'
import { loadConfig, starterConfig } from '../lib/config.js'
import { MARGINS, PAGE_SIZES } from '../lib/layout.js'
import { parseFrontmatter } from '../lib/markdown.js'

const BIN = path.resolve(import.meta.dirname, '../bin/pdf-atelier.mjs')
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-v040-')))
test.after(() => fs.rmSync(root, { recursive: true, force: true }))

test('frontmatter parses v0.4.0 scalar, boolean, numeric and palette keys', () => {
  const src = [
    '---',
    'title: "Demo"',
    'doc_type: paper',
    'page_size: Letter-landscape',
    'chapter_style: plaque',
    'font_preset: technical',
    'margins: wide',
    'columns: 2',
    'running_head: false',
    'list_of_figures: true',
    'list_of_tables: true',
    'logo: brand.png',
    'palette:',
    '  accent: "#1d4ed8"',
    '  paper: "#faf9f6"',
    '---',
    '# Intro',
    'Body text.',
  ].join('\n')
  const { meta, body } = parseFrontmatter(src)
  assert.equal(meta.doc_type, 'paper')
  assert.equal(meta.page_size, 'Letter-landscape')
  assert.equal(meta.chapter_style, 'plaque')
  assert.equal(meta.font_preset, 'technical')
  assert.equal(meta.margins, 'wide')
  assert.equal(meta.columns, 2)
  assert.equal(meta.running_head, false)
  assert.equal(meta.list_of_figures, true)
  assert.equal(meta.list_of_tables, true)
  assert.equal(meta.logo, 'brand.png')
  assert.deepEqual(meta.palette, { accent: '#1d4ed8', paper: '#faf9f6' })
  assert.ok(body.startsWith('# Intro'))
})

test('new document types (deck, paper, resume, letter) render with tailored defaults and markup', async () => {
  assert.equal(DOC_TYPES.length, 9)
  assert.equal(Object.keys(PAGE_SIZES).length, 10)
  assert.equal(MARGINS.length, 3)

  const deck = await composeHtml({
    theme: 'slate',
    doc_type: 'deck',
    title: 'Q4 Strategy',
    subtitle: 'Product Roadmap',
    body: '# Market\n\nKey insight.\n\n# Execution\n\n:::stats\n- 99.9% | Uptime\n- 3x | Growth\n:::',
  }, { root })
  assert.equal(deck.doc_type, 'deck')
  assert.equal(deck.page_size, '16:9')
  assert.match(deck.html, /class="slide sheet"/)
  assert.match(deck.html, /@page slide/)

  const paper = await composeHtml({
    theme: 'euclid',
    doc_type: 'paper',
    title: 'Deterministic Layout Systems',
    author: 'Ada Lovelace',
    org: 'Institute of Typography',
    abstract: 'We formalize offline PDF composition.',
    body: '# Introduction\n\nFirst paragraph.\n\n# Method\n\n:::refs\n- [1] Knuth (1984). The TeXbook.\n:::',
  }, { root })
  assert.equal(paper.doc_type, 'paper')
  assert.equal(paper.columns, 2)
  assert.match(paper.html, /class="paper-head"/)
  assert.match(paper.html, /class="paper-body two-col"/)
  assert.match(paper.html, /class="refs"/)

  const resume = await composeHtml({
    theme: 'ivory',
    doc_type: 'resume',
    title: 'Lin Chen',
    subtitle: 'Staff Engineer',
    kicker: 'Shanghai · lin@example.com',
    body: '## Experience\n\nBuilt typography systems.\n\n## Skills\n\n:::badges\nNode.js · SVG · CSS\n:::',
  }, { root })
  assert.equal(resume.doc_type, 'resume')
  assert.match(resume.html, /class="resume-head"/)

  const letter = await composeHtml({
    theme: 'manuscript',
    doc_type: 'letter',
    title: 'Partnership Proposal',
    author: 'Jiasheng Fu',
    org: 'PDF Atelier',
    date: '2026-12-18',
    body: 'Dear Partner,\n\nWe are pleased to share our proposal.\n\n:::signature\n- Jiasheng Fu | Maintainer | 2026-12-18\n:::',
  }, { root })
  assert.equal(letter.doc_type, 'letter')
  assert.match(letter.html, /class="letter-head"/)
  assert.match(letter.html, /class="signature\b/)
})

test('new components (refs, pricing, signature, matrix), LOF/LOT, logo and custom_css render cleanly', async () => {
  const logoPath = path.join(root, 'logo.png')
  fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/demo.png'), logoPath)
  const body = [
    '# Overview',
    '',
    '```chart',
    '{"type":"funnel","stages":[{"label":"Visit","value":1000},{"label":"Paid","value":120}],"caption":"Conversion Funnel"}',
    '```',
    '',
    'Table: Quarterly Metrics',
    '',
    '| Quarter | Revenue |',
    '| --- | --- |',
    '| Q1 | 120 |',
    '| Q2 | 165 |',
    '',
    ':::pricing',
    '### Starter | $0 | Free',
    '- Up to 3 projects',
    '### Pro | $29/mo | Popular',
    '- Unlimited exports',
    ':::',
    '',
    ':::matrix',
    '### Strengths',
    'Offline and deterministic.',
    '---',
    '### Weaknesses',
    'Needs local browser for PDF.',
    '---',
    '### Opportunities',
    'Brand kits and decks.',
    '---',
    '### Threats',
    'Cloud-only tools.',
    ':::',
    '',
    ':::refs',
    '- [1] Bringhurst (2004). Elements of Typographic Style.',
    ':::',
    '',
    '# Sign-off',
    '',
    ':::signature',
    '- Reviewer | Lead | 2026-12-18',
    ':::',
  ].join('\n')

  const res = await composeHtml({
    theme: 'atelier',
    doc_type: 'report',
    title: 'Annual Brand Proposal',
    logo: 'logo.png',
    chapter_style: 'band',
    font_preset: 'editorial',
    margins: 'wide',
    running_head: false,
    list_of_figures: true,
    list_of_tables: true,
    custom_css: '.custom-hook { letter-spacing: 0.04em; }',
    body,
  }, { root })

  assert.deepEqual(res.warnings, [])
  assert.match(res.html, /class="cover-logo"/)
  assert.match(res.html, /class="pricing\b/)
  assert.match(res.html, /class="matrix\b/)
  assert.match(res.html, /class="refs\b/)
  assert.match(res.html, /class="signature\b/)
  assert.match(res.html, /class="lot-block"/)
  assert.match(res.html, /Conversion Funnel/)
  assert.match(res.html, /Quarterly Metrics/)
  assert.match(res.html, /\.custom-hook/)
  assert.match(res.html, /class="opener-band"/)
})

test('project config loads custom themes and respects precedence (args > frontmatter > config)', async () => {
  const projDir = path.join(root, 'brand-proj')
  fs.mkdirSync(projDir, { recursive: true })
  fs.writeFileSync(path.join(projDir, 'atelier.config.json'), JSON.stringify({
    defaults: {
      theme: 'acme-corp',
      margins: 'wide',
      footer_note: 'Config Footer',
      page_numbers: 'of_total',
    },
    themes: {
      'acme-corp': {
        extends: 'ledger',
        zh: '阿克米品牌',
        en: 'Acme Brand',
        accent: '#0f766e',
        chapter: 'plaque',
      },
    },
  }, null, 2))

  const loaded = loadConfig(projDir)
  assert.ok(loaded.path.endsWith('atelier.config.json'))
  assert.equal(loaded.defaults.theme, 'acme-corp')
  assert.ok(loaded.themes['acme-corp'])

  const md = '---\ntitle: Config Test\ndoc_type: report\nfooter_note: Frontmatter Footer\n---\n# Chapter One\n\nHello world.'
  const res = await composeHtml({ body: md, margins: 'compact', number_chapters: true }, { root: projDir })
  assert.equal(res.theme, 'acme-corp')
  assert.equal(res.margins, 'compact') // explicit arg beats config.defaults
  assert.match(res.html, /Frontmatter Footer/) // frontmatter beats config.defaults
  assert.match(res.html, /class="opener-plaque"/)

  const starter = JSON.parse(starterConfig())
  assert.ok(starter.defaults && starter.themes)
})

test('CLI supports init, themes, starter, --html-only and batch directory rendering', () => {
  const cliDir = path.join(root, 'cli-work')
  fs.mkdirSync(cliDir, { recursive: true })

  // init
  const initOut = execFileSync(process.execPath, [BIN, 'init'], { cwd: cliDir, encoding: 'utf8' })
  assert.match(initOut, /atelier\.config\.json/)
  assert.ok(fs.existsSync(path.join(cliDir, 'atelier.config.json')))

  // themes --collection present
  const themesOut = execFileSync(process.execPath, [BIN, 'themes', '--collection', 'present'], { cwd: cliDir, encoding: 'utf8' })
  assert.match(themesOut, /slate/)
  assert.match(themesOut, /atelier/)
  assert.match(themesOut, /ivory/)
  assert.match(themesOut, /manuscript/)

  // starter slate
  const starterOut = execFileSync(process.execPath, [BIN, 'starter', 'slate'], { cwd: cliDir, encoding: 'utf8' })
  assert.match(starterOut, /theme: slate/)
  assert.match(starterOut, /doc_type: deck/)

  // --html-only single file
  const docsDir = path.join(cliDir, 'docs')
  const outDir = path.join(cliDir, 'dist')
  fs.mkdirSync(docsDir, { recursive: true })
  fs.writeFileSync(path.join(docsDir, 'a.md'), starterOut)
  fs.writeFileSync(path.join(docsDir, 'b.md'), '---\ntitle: Note B\ntheme: ivory\ndoc_type: resume\n---\n## Summary\n\nShort bio.')

  const singleHtml = path.join(cliDir, 'single.html')
  execFileSync(process.execPath, [BIN, path.join(docsDir, 'a.md'), '--html-only', '-o', singleHtml], { cwd: cliDir, encoding: 'utf8' })
  assert.ok(fs.existsSync(singleHtml))
  assert.match(fs.readFileSync(singleHtml, 'utf8'), /class="slide sheet"/)

  // batch directory --html-only
  execFileSync(process.execPath, [BIN, docsDir, '--html-only', '-o', outDir], { cwd: cliDir, encoding: 'utf8' })
  assert.ok(fs.existsSync(path.join(outDir, 'a.html')))
  assert.ok(fs.existsSync(path.join(outDir, 'b.html')))
})
