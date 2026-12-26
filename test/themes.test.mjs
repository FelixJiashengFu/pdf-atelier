import assert from 'node:assert/strict'
import test from 'node:test'
import { contrast } from '../lib/color.js'
import { CHAPTER_STYLES, FONT_PRESETS, MOTIFS, THEMES, buildPalette, recommendTheme } from '../lib/themes.js'
import { motifSvg } from '../lib/motifs.js'
import { CHART_TYPES, renderChart } from '../lib/charts.js'
import { DIAGRAM_TYPES, renderDiagram } from '../lib/diagrams.js'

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
  const custom = buildPalette('brand-acme', {}, 2, {
    customThemes: { 'brand-acme': { extends: 'ledger', accent: '#f5f2e6', zh: '品牌主题' } },
    fontPreset: 'modern',
    chapterStyle: 'plaque',
  })
  assert.ok(contrast(custom.accentText, custom.paper) >= 4.5)
  assert.equal(custom.chapter, 'plaque')
  assert.deepEqual(custom.body, FONT_PRESETS.modern.body)
  assert.equal(CHAPTER_STYLES.length, 9)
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
  assert.ok(!/NaN/.test(renderChart({ type: 'donut', x: ['x', 'y', 'z'], series: [series[0]], center: 'Total' }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'pie', x: ['x', 'y', 'z'], series: [series[0]] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'scatter', points: [[1, 2], [3, 4]], reference: 3 }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'radar', x: ['A', 'B', 'C', 'D'], series: [{ name: 'S1', values: [4, 7, 5, 8] }] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'heatmap', x: ['C1', 'C2'], y: ['R1', 'R2'], values: [[1.2, 3.4], [2.5, 4.0]] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'waterfall', x: ['Start', 'Up', 'Down', 'End'], values: [10, 5, -3, 12], totals: [0, 3] }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'lollipop', x: ['A', 'B', 'C'], values: [12, 28, 19], highlight: 'max', unit: 'ms' }, t)))
  assert.ok(!/NaN/.test(renderChart({ type: 'slope', x: ['2024', '2026'], series: [{ name: 'A', values: [20, 45] }, { name: 'B', values: [35, 44] }] }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'combo', x: ['Q1', 'Q2', 'Q3'], series: [{ name: 'Rev', type: 'bar', values: [10, 14, 19] }, { name: 'Margin', type: 'line', axis: 'right', values: [22, 25, 29] }], unit: 'M', unit2: '%' }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'gauge', value: 78, min: 0, max: 100, target: 85, label: 'SLA', unit: '%', zones: [{ to: 60, kind: 'muted' }, { to: 85, kind: 'accent2' }, { to: 100, kind: 'accent' }] }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'bullet', items: [{ label: 'Latency', value: 42, target: 50, max: 80, ranges: [30, 55, 80], unit: 'ms' }, { label: 'Throughput', value: 91, target: 85, max: 100, unit: '%' }] }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'bubble', points: [{ x: 10, y: 20, r: 8, label: 'Alpha' }, { x: 25, y: 38, r: 16, label: 'Beta' }, { x: 40, y: 15, r: 12, label: 'Gamma' }], x_label: 'Effort', y_label: 'Impact' }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'funnel', stages: [{ label: 'Visit', value: 10000 }, { label: 'Signup', value: 2400 }, { label: 'Active', value: 920 }, { label: 'Paid', value: 210 }] }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'treemap', items: [{ label: 'Compute', value: 45, group: 'Infra' }, { label: 'Storage', value: 20, group: 'Infra' }, { label: 'Team', value: 35, group: 'Ops' }] }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'sankey', links: [{ from: 'A', to: 'B', value: 30 }, { from: 'A', to: 'C', value: 20 }, { from: 'B', to: 'D', value: 30 }] }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'dumbbell', names: ['v1', 'v2'], items: [{ label: 'P99', start: 90, end: 32 }, { label: 'P50', start: 40, end: 18 }], unit: 'ms' }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'diverging', x: ['Speed', 'Quality'], series: [{ name: 'Neg', values: [-15, -8] }, { name: 'Pos', values: [85, 92] }], unit: '%' }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'kde', series: [{ name: 'A', values: [1, 2, 2.5, 3, 4, 5] }, { name: 'B', values: [4, 5, 5.5, 6, 7, 8] }] }, t)))
  assert.ok(!/NaN|undefined/.test(renderChart({ type: 'calendar', data: [{ date: '2026-01-01', value: 2 }, { date: '2026-01-08', value: 7 }, { date: '2026-01-15', value: 4 }] }, t)))
  assert.equal(CHART_TYPES.length, 27)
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
  const seq = renderDiagram({ type: 'sequence', actors: [{ id: 'u', label: 'Client' }, { id: 'g', label: 'Gateway' }, { id: 'd', label: 'DB' }], messages: [{ from: 'u', to: 'g', label: 'POST /render' }, { from: 'g', to: 'd', label: 'query' }, { from: 'd', to: 'g', label: 'rows', dashed: true }, { from: 'g', to: 'u', label: '200 OK', dashed: true }] }, t)
  assert.ok(seq.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(seq))
  const mind = renderDiagram({ type: 'mindmap', root: { label: 'PDF Atelier', children: [{ label: 'Themes', children: [{ label: '53 built-in' }, { label: 'Custom' }] }, { label: 'Charts', children: [{ label: '21 types' }] }, { label: 'Diagrams' }] } }, t)
  assert.ok(mind.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(mind))
  const quad = renderDiagram({ type: 'quadrant', x_axis: ['Low Effort', 'High Effort'], y_axis: ['Low Impact', 'High Impact'], quadrants: ['Quick Wins', 'Major Bets', 'Fill-ins', 'Reconsider'], items: [{ label: 'CLI Watch', x: 0.2, y: 0.85 }, { label: 'Themes', x: 0.75, y: 0.9 }] }, t)
  assert.ok(quad.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(quad))
  const layers = renderDiagram({ type: 'layers', layers: [{ label: 'Presentation', kind: 'deep', items: ['CLI', 'MCP Tools'] }, { label: 'Layout Engine', kind: 'accent', items: ['Markdown', 'CSS', 'SVG'] }, { label: 'Output', kind: 'muted', items: ['HTML', 'PDF'] }] }, t)
  assert.ok(layers.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(layers))
  const er = renderDiagram({ type: 'er', entities: [{ id: 'u', label: 'User', fields: [{ name: 'id', type: 'uuid', key: 'PK' }, { name: 'email', type: 'text' }] }, { id: 'd', label: 'Doc', fields: [{ name: 'id', type: 'uuid', key: 'PK' }, { name: 'user_id', type: 'uuid', key: 'FK' }] }], relations: [{ from: 'u', to: 'd', cardinality: '1:N', label: 'owns' }] }, t)
  assert.ok(er.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(er))
  const state = renderDiagram({ type: 'state', states: [{ id: 'draft', label: 'Draft', initial: true }, { id: 'review', label: 'Review' }, { id: 'done', label: 'Published', final: true }], transitions: [{ from: 'draft', to: 'review', label: 'submit' }, { from: 'review', to: 'review', label: 'revise' }, { from: 'review', to: 'done', label: 'approve' }] }, t)
  assert.ok(state.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(state))
  const roadmap = renderDiagram({ type: 'roadmap', columns: ['Q1', 'Q2', 'Q3', 'Q4'], lanes: [{ label: 'Engine', items: [{ label: 'Pool', start: 0, span: 1.5, progress: 0.8 }, { label: 'GA', start: 2, milestone: true }] }] }, t)
  assert.ok(roadmap.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(roadmap))
  const venn = renderDiagram({ type: 'venn', sets: [{ label: 'Speed', items: ['Pool', 'Cache'] }, { label: 'Design', items: ['53 Themes'] }, { label: 'Data', items: ['CSV', 'BibTeX'] }], overlap: 'Atelier' }, t)
  assert.ok(venn.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(venn))
  const cycle = renderDiagram({ type: 'cycle', center: 'Loop', steps: [{ label: 'Write', sub: 'MD' }, { label: 'Check', sub: 'Lint' }, { label: 'Print', sub: 'PDF' }, { label: 'Refine', sub: 'Review' }] }, t)
  assert.ok(cycle.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(cycle))
  const fishbone = renderDiagram({ type: 'fishbone', effect: 'Slow Build', categories: [{ label: 'Browser', items: ['Cold Boot', 'Reload'] }, { label: 'Fonts', items: ['Full CSS'] }, { label: 'Inspect', items: ['All Ops'] }] }, t)
  assert.ok(fishbone.startsWith('<svg class="diagram"') && !/NaN|undefined/.test(fishbone))
  assert.equal(DIAGRAM_TYPES.length, 16)
  assert.throws(() => renderDiagram({ type: 'flow', nodes: [] }, t), /non-empty/)
  assert.throws(() => renderDiagram({ type: 'gantt', items: [] }, t), /non-empty/)
  assert.throws(() => renderDiagram({ type: 'unknown3d' }, t), /unknown diagram type/)
})
