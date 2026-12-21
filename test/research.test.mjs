import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { composePdf } from '../lib/compose.js'
import { starter } from '../lib/starters.js'
import { recommendTheme, themeCatalog } from '../lib/themes.js'

const topics = {
  orbital: ['计算化学中的构象搜索', 'Conformer energy comparison'],
  optics: ['薄透镜成像实验', 'Geometrical optics'],
  evidence: ['论文精读与证据摘录', 'Journal club'],
  redo: ['错题复盘与单位换算', 'Error log for exam corrections'],
  residual: ['校准曲线与残差分析', 'Calibration curve'],
  replica: ['分析复现与版本记录', 'Reproducibility checklist'],
}

test('research editions match specific Chinese and English topics', () => {
  const research = themeCatalog().filter(t => t.collection === 'research')
  assert.deepEqual(research.map(t => t.id).sort(), Object.keys(topics).sort())
  for (const [id, titles] of Object.entries(topics)) {
    for (const title of titles) assert.equal(recommendTheme({ title })[0].theme, id, title)
  }
})

test('each research starter prints a cover and one clean worksheet', async t => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-research-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  for (const id of Object.keys(topics)) {
    const sample = starter(id)
    assert.ok(sample, id)
    assert.match(sample.body, /示例|模拟|虚构/, id)
    const report = await composePdf(sample, { root })
    assert.deepEqual(report.warnings, [], id)
    assert.deepEqual(report.review, [], id)
    assert.equal(report.pages, 2, id)
    assert.ok(report.elements.components > 0, id)
    if (['optics', 'residual', 'orbital'].includes(id)) assert.equal(report.elements.charts, 1, id)
  }
})

test('starter formulas preserve TeX commands without JS string escapes', () => {
  assert.ok(starter('terra').body.includes(String.raw`$1:\sqrt{2}$`))
  assert.ok(starter('orbital').body.includes(String.raw`$\Delta E_i=E_i-E_B$`))
  assert.ok(starter('redo').body.includes(String.raw`$8\times10^{-4}\,\mathrm{m}^2$`))
  assert.ok(starter('residual').body.includes(String.raw`$\hat y=10x+4$`))
})
