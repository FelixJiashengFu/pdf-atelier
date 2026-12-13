// Render real covers and opening pages. Requires Chrome plus pdftoppm (Poppler) or PyMuPDF (fitz).
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { composePdf } from '../lib/compose.js'
import { EDITION_IDS, starter } from '../lib/starters.js'
import { THEMES } from '../lib/themes.js'

const repo = path.resolve(import.meta.dirname, '..')
const out = path.join(repo, 'media', 'editions')
const root = path.resolve(process.env.ATELIER_SAMPLES || path.join(repo, 'samples', 'gallery'))
const only = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
fs.mkdirSync(root, { recursive: true })

const hasPdftoppm = spawnSync('pdftoppm', ['-v'], { stdio: 'ignore' }).status === 0
function rasterizePages(pdfPath, prefix) {
  if (hasPdftoppm) {
    execFileSync('pdftoppm', ['-jpeg', '-jpegopt', 'quality=90', '-scale-to', '1080', '-l', '2', pdfPath, prefix])
    return
  }
  const py = [
    'import sys',
    'try:',
    '    import pymupdf as fitz',
    'except ImportError:',
    '    import fitz',
    'doc = fitz.open(sys.argv[1])',
    'prefix = sys.argv[2]',
    'for idx in range(min(2, len(doc))):',
    '    page = doc[idx]',
    '    zoom = 1080.0 / max(page.rect.width, page.rect.height)',
    '    pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)',
    '    pix.save(f"{prefix}-{idx+1}.jpg", jpg_quality=90)',
  ].join('\n')
  execFileSync('python3', ['-c', py, pdfPath, prefix], { stdio: 'inherit' })
}

const sections = {
  study: '学术与研读',
  arts: '艺术与人文',
  nature: '山水与自然',
  work: '商业与工程',
  life: '风物与生活',
}
const lines = ['# 新版模板册', '', '每张图片都来自插件实际生成的 PDF。展开样稿可以复制完整参数，修改输出路径和正文后交给 `atelier_pdf`。文中的故事和数据仅供排版演示。', '']
for (const [series, label] of Object.entries(sections)) {
  lines.push('## ' + label, '')
  for (const id of EDITION_IDS.filter(id => THEMES[id].collection === series)) {
    const t = THEMES[id]
    const sample = { ...starter(id), author: 'PDF Atelier', org: t.zh + '   /   ' + id }
    if (!only.length || only.includes(id)) {
      const report = await composePdf({ ...sample, path: id + '.pdf' }, { root })
      console.log(id, report.pages, report.warnings, report.review)
      if (report.pages !== 2 || report.warnings.length || report.review.length) {
        process.exitCode = 1
      }
      rasterizePages(report.host_path, path.join(out, id))
    }
    lines.push(`### ${id}`, '', `**${t.zh} · ${t.en}**　${t.mood}。`, '',
      `![${t.zh}封面](media/editions/${id}-1.jpg) | ![${t.zh}内页](media/editions/${id}-2.jpg)`,
      '--- | ---', `封面 \`${t.covers[0]}\` · 纹样 \`${t.motif}\` | 章节 \`${t.chapter}\``, '',
      '<details><summary>复制完整的 atelier_pdf 参数</summary>', '',
      '```json', JSON.stringify(sample, null, 2), '```', '', '</details>', '')
  }
}
fs.writeFileSync(path.join(repo, 'TEMPLATES.md'), lines.join('\n'))
