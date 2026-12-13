import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { getDocumentProxy } from 'unpdf'
import { composePdf } from '../lib/compose.js'
import { parseFrontmatter } from '../lib/markdown.js'

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-visuals-')))
test.after(() => fs.rmSync(root, { recursive: true, force: true }))
const CLI = path.resolve(import.meta.dirname, '../bin/pdf-atelier.mjs')

async function pdfText(file) {
  const doc = await getDocumentProxy(new Uint8Array(fs.readFileSync(file)), { verbosity: 0 })
  try {
    const pages = []
    for (let n = 1; n <= doc.numPages; n += 1) {
      const content = await (await doc.getPage(n)).getTextContent()
      pages.push(content.items.map(i => i.str).join(''))
    }
    return { count: doc.numPages, pages }
  } finally {
    await doc.loadingTask?.destroy?.()
  }
}

test('YAML frontmatter supplies defaults and explicit args take precedence', async () => {
  const md = `---
title: Frontmatter Title
subtitle: Sub from YAML
author: Alice
theme: foundry
page_size: B5
watermark: DRAFT
footer_note: Confidential 2026
page_numbers: of_total
font_scale: 0.95
toc: false
---

# First Section

Body with ==highlighted text== and [[kbd:Cmd+K]].
`
  const parsed = parseFrontmatter(md)
  assert.equal(parsed.meta.title, 'Frontmatter Title')
  assert.equal(parsed.meta.theme, 'foundry')
  assert.equal(parsed.meta.toc, false)
  assert.equal(parsed.meta.font_scale, 0.95)

  const report = await composePdf({
    path: 'fm.pdf',
    body: md,
    title: 'Explicit Override',
    doc_type: 'report',
    keep_html: true,
  }, { root })
  assert.deepEqual(report.warnings, [])
  assert.equal(report.theme, 'foundry')
  assert.equal(report.page_size, 'B5')
  assert.ok(report.words > 0 && report.reading_minutes >= 1)
  const html = fs.readFileSync(report.html_path, 'utf8')
  assert.match(html, /Explicit Override/)
  assert.match(html, /class="watermark".*DRAFT/)
  assert.match(html, /Confidential 2026/)
  assert.match(html, /counter\(page\) " \/ " counter\(pages\)/)
  assert.match(html, /<mark>highlighted text<\/mark>/)
  assert.match(html, /<kbd>Cmd\+K<\/kbd>/)
})

test('all new components, charts, diagrams and academic blocks render cleanly without overflow', async () => {
  const body = `# 组件与图表全检

- [x] 已完成任务
- [ ] 待办任务

:::kv cols=2
- 环境 | 生产集群 A
- 版本 | v0.3.0
:::

:::badges
Vector · Offline · Print · OKLCH
:::

:::bars
- 覆盖率 | 92% | 单元测试
- 评分 | 4.5/5 | 视觉核查
:::

:::checklist
- [x] 核查对比度 | WCAG AA
- [ ] 归档发布包 | 待打标签
:::

:::proscons 优点 | 权衡
+ 零外部网络请求
+ 原生矢量可复制文本
---
- 依赖本机浏览器打印
:::

:::flow
- 输入 | Markdown
- 解析 | 扩展语法
- 排版 | 主题令牌
- 交付 | 校检 PDF
:::

:::qa
- 问 | 是否支持离线运行？
- 答 | 完全离线，字体与图表均在本地生成。
:::

:::theorem 基础不等式
对任意实数 $x$，有 $x^2 \\ge 0$。
:::

:::proof
由实数乘法符号律直接得证。
:::

:::corollary 推论示例
若 $a^2 + b^2 = 0$，则 $a = b = 0$。
:::

~~~diagram
{"type":"tree","direction":"LR","caption":"模块化架构树。","root":{"label":"PDF Atelier","children":[{"label":"Themes","sub":"43 套"},{"label":"Visuals","children":[{"label":"Charts"},{"label":"Diagrams"}]}]}}
~~~

[[diagram:pipe caption="命名流程图测试"]]
`
  const report = await composePdf({
    path: 'all-new.pdf',
    title: '全功能检视',
    theme: 'modula',
    doc_type: 'report',
    abstract: '这是一段通过参数传入的独立摘要，包含公式 $E=mc^2$。',
    diagrams: {
      pipe: {
        type: 'flow',
        direction: 'LR',
        nodes: [{ id: 'a', label: '草案', kind: 'pill' }, { id: 'b', label: '审校', kind: 'diamond' }, { id: 'c', label: '发布', kind: 'accent' }],
        edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c', label: '通过' }],
      },
    },
    body,
    keep_html: true,
  }, { root })
  assert.deepEqual(report.warnings, [])
  assert.equal(report.elements.diagrams, 2)
  const html = fs.readFileSync(report.html_path, 'utf8')
  assert.match(html, /class="kv n2"/)
  assert.match(html, /class="badges"/)
  assert.match(html, /class="bars"/)
  assert.match(html, /class="checklist"/)
  assert.match(html, /class="proscons"/)
  assert.match(html, /class="flow-strip n4"/)
  assert.match(html, /class="qa"/)
  assert.match(html, /class="qed"/)
  assert.match(html, /class="callout k-abstract"/)
  assert.match(html, /class="callout k-corollary"/)
  assert.match(html, /class="diagram"/)
})

test('unclosed directive and unused diagram spec emit warnings', async () => {
  const report = await composePdf({
    path: 'warn-check.pdf',
    title: '告警检查',
    body: ':::note 未闭合\n这段忘记写关闭标记。',
    diagrams: { orphan: { type: 'flow', nodes: [{ id: 'a', label: 'A' }] } },
  }, { root })
  const all = report.warnings.join('\n')
  assert.match(all, /unclosed component ":::note"/)
  assert.match(all, /never referenced in the body: diagram:orphan/)
})

test('A5 and A4-landscape page sizes render valid PDFs', async () => {
  for (const page_size of ['A5', 'A4-landscape']) {
    const report = await composePdf({
      path: `size-${page_size}.pdf`,
      title: `纸张 ${page_size}`,
      theme: 'almanac',
      doc_type: 'report',
      page_size,
      page_numbers: 'none',
      body: '# 概览\n\n小尺寸与横版页面排版测试正文。',
    }, { root })
    assert.deepEqual(report.warnings, [])
    assert.equal(report.page_size, page_size)
    const { count } = await pdfText(report.host_path)
    assert.equal(count, 2)
  }
})

test('standalone CLI lists themes, outputs frontmatter starters, and renders PDFs', async () => {
  const listed = execFileSync('node', [CLI, 'themes', '--collection', 'work'], { encoding: 'utf8' })
  assert.match(listed, /monolith/)
  assert.match(listed, /telemetry/)

  const md = execFileSync('node', [CLI, 'starter', 'kiln'], { encoding: 'utf8' })
  assert.match(md, /^---\ntheme: kiln/)
  const src = path.join(root, 'cli-demo.md')
  fs.writeFileSync(src, md)
  const out = execFileSync('node', [CLI, 'cli-demo.md', '-o', 'cli-demo.pdf', '--page-numbers', 'of_total'], { cwd: root, encoding: 'utf8' })
  assert.match(out, /<pdf path="cli-demo\.pdf"/)
  assert.ok(fs.existsSync(path.join(root, 'cli-demo.pdf')))
})
