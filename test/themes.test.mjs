import assert from 'node:assert/strict'
import test from 'node:test'
import { contrast } from '../lib/color.js'
import { MOTIFS, THEMES, buildPalette, recommendTheme } from '../lib/themes.js'
import { motifSvg } from '../lib/motifs.js'
import { renderChart } from '../lib/charts.js'
import { renderDiagram } from '../lib/diagrams.js'

test('no theme is black on white, and all text meets contrast', () => {
  for (const id of Object.keys(THEMES)) {
    for (const seed of [0, 3, 8, 1234567]) {
      const t = buildPalette(id, {}, seed)
      assert.notEqual(t.paper.toLowerCase(), '#ffffff', id)
      assert.ok(contrast(t.ink, t.paper) >= 10, `${id} ink`)
      assert.ok(contrast(t.ink3, t.paper) >= 4.5, `${id} captions`)
      assert.ok(contrast(t.accentText, t.paper) >= 4.5, `${id} accent text`)
      assert.ok(contrast(t.deepInk, t.deep) >= 4.5, `${id} text on deep`)
      assert.ok(contrast(t.onDeepAccent, t.deep) >= 4, `${id} accent on deep`)
    }
  }
})

test('a bad override is corrected rather than shipped unreadable', () => {
  const t = buildPalette('moss', { accent: '#f7f4e0', ink: '#d9d6c8' }, 1)
  assert.ok(contrast(t.ink, t.paper) >= 10)
  assert.ok(contrast(t.accentText, t.paper) >= 4.5)
  assert.throws(() => buildPalette('moss', { accent: 'red' }), /hex colour/)
  assert.throws(() => buildPalette('nope'), /unknown theme/)
})

test('the subject picks the art direction', () => {
  const cases = [
    ['有机化学反应机理', '', 'reagent'],
    ['Linear Algebra Notes', 'matrix and theorem proofs', 'euclid'],
    ['2025 年度财务报告', '投资 营收', 'ledger'],
    ['唐诗三百首读书札记', '诗 文学', 'xuan'],
    ['黑洞与星系演化', '天文', 'nocturne'],
    ['Kubernetes API design', 'backend software', 'graphite'],
    ['九九乘法表', '给二年级小朋友的趣味启蒙', 'playground'],
    ['CRISPR gene editing', 'biology', 'chlorophyll'],
    ['Transformer 与大模型', '深度学习', 'synapse'],
  ]
  for (const [title, brief, expected] of cases) {
    assert.equal(recommendTheme({ title, brief })[0].theme, expected, title)
  }
})

test('English keys match whole-word starts, and code fences do not vote', () => {
  const body = '```chart\n{"type":"bar"}\n```\n\nThe chart of the party started apart.'
  const art = recommendTheme({ title: 'x', body }).find(r => r.theme === 'terra')
  assert.equal(art.score, 0)
})

test('motifs are deterministic and differ by seed', () => {
  const colors = { fg: '#111111', fg2: '#222222', fg3: '#333333', fg4: '#444444', bg: '#eeeeee' }
  for (const name of MOTIFS) {
    const a = motifSvg(name, { seed: 42, width: 210, height: 160, colors })
    assert.equal(a, motifSvg(name, { seed: 42, width: 210, height: 160, colors }), name)
    assert.notEqual(a, motifSvg(name, { seed: 43, width: 210, height: 160, colors }), name)
    assert.ok(!/NaN|undefined/.test(a), `${name} drew a bad value`)
  }
})

test('every chart type renders and bad data is refused', () => {
  const t = buildPalette('tide', {}, 0)
  const series = [{ name: 'Alpha', values: [1, 2, 3] }, { name: 'Beta', values: [2, 1, 4] }]
  for (const type of ['bar', 'stacked', 'line', 'area']) {
    const svg = renderChart({ type, x: ['x', 'y', 'z'], series, smooth: true, reference: { value: 2.5, label: '目标' }, x_label: 'X', y_label: 'Y' }, t)
    assert.ok(svg.startsWith('<svg') && !/NaN|undefined/.test(svg), type)
  }
  assert.ok(!/NaN/.test(renderChart({ type: 'hbar', data: [{ label: 'x', value: 2 }, { label: 'y', value: -1 }] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'donut', x: ['x', 'y'], series: [series[0]], center: 'Total' }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'pie', x: ['x', 'y'], series: [series[0]] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'scatter', points: [[1, 2], [3, 4]], reference: 3 }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'radar', x: ['A', 'B', 'C', 'D'], series: [{ name: 'S1', values: [4, 7, 5, 8] }] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'heatmap', x: ['C1', 'C2'], y: ['R1', 'R2'], values: [[1.2, 3.4], [2.5, 4.0]] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'waterfall', x: ['Start', 'Up', 'Down', 'End'], values: [10, 5, -3, 12], totals: [0, 3] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'lollipop', x: ['A', 'B', 'C'], values: [12, 28, 19], highlight: 'max', unit: 'ms' }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'slope', x: ['2024', '2026'], series: [{ name: 'A', values: [20, 45] }, { name: 'B', values: [35, 44] }] }, t)))
  assert.throws(() => renderChart({ type: 'bar', series: [{ values: ['a'] }] }, t), /numeric/)
  assert.throws(() => renderChart({ type: 'heatmap', values: [] }, t), /2D/)
  assert.throws(() => renderChart({ type: 'pie3d', series }, t), /unknown chart type/)
})

test('every diagram type renders and bad specs are refused', () => {
  const t = buildPalette('monolith', {}, 1)
  const flowLR = renderDiagram({
    type: 'flow', direction: 'LR',
    nodes: [{ id: 'a', label: 'Start', kind: 'pill' }, { id: 'b', label: 'Check', kind: 'diamond' }, { id: 'c', label: 'Done', kind: 'accent' }],
    edges: [{ from: 'a', to: 'b', label: 'ok' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a', dashed: true }],
    groups: [{ label: 'Pipeline', nodes: ['a', 'b'] }],
  }, t)
  assert.ok(flowLR.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(flowLR))
  const flowTB = renderDiagram({ type: 'graph', direction: 'TB', nodes: [{ id: '1', label: 'Top', kind: 'deep' }, { id: '2', label: 'Bottom', kind: 'muted' }], edges: [{ from: '1', to: '2' }] }, t)
  assert.ok(!/NaN|undefined/.test(flowTB))
  const gantt = renderDiagram({ type: 'gantt', unit: 'w', marker: { at: 2, label: 'Now' }, items: [{ label: 'Design', start: 0, end: 2, group: 'A', progress: 0.5 }, { label: 'Ship', start: 3, end: 3, milestone: true, group: 'B' }] }, t)
  assert.ok(!/NaN|undefined/.test(gantt))
  const treeTB = renderDiagram({ type: 'tree', direction: 'TB', root: { label: 'Root', children: [{ label: 'Left' }, { label: 'Right', sub: 'leaf' }] } }, t)
  assert.ok(!/NaN|undefined/.test(treeTB))
  const treeFlat = renderDiagram({ type: 'hierarchy', direction: 'LR', nodes: [{ id: 'r', label: 'Root' }, { id: 'c1', parent: 'r', label: 'Child' }] }, t)
  assert.ok(!/NaN|undefined/.test(treeFlat))
  assert.throws(() => renderDiagram({ type: 'flow', nodes: [] }, t), /non-empty/)
  assert.throws(() => renderDiagram({ type: 'gantt', items: [] }, t), /non-empty/)
  assert.throws(() => renderDiagram({ type: 'sequence' }, t), /unknown diagram type/)
})
