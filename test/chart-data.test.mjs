import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { CHART_TYPES, renderChart } from '../lib/charts.js'
import { buildPalette } from '../lib/themes.js'

const palette = buildPalette('tide', {}, 0)
function render(spec) {
  const svg = renderChart(spec, palette)
  assert.doesNotMatch(svg, /NaN|Infinity|undefined/)
  return svg
}

test('invalid chart data is rejected before plotting or silently truncating it', () => {
  const invalid = [
    [{ values: [] }, /non-empty/],
    [{ values: [1], x: ['a', 'b'] }, /labels/],
    [{ type: 'line', series: [{ values: [1, 2] }, { values: [2] }] }, /length/],
    [{ type: 'donut', series: [{ values: [1] }, { values: [2] }] }, /one series/],
    [{ type: 'pie', values: [1, -2] }, /non-negative/],
    [{ type: 'donut', values: [0, 0] }, /total/],
    [{ type: 'scatter', points: [] }, /points/],
    [{ type: 'scatter', points: [[1, null]] }, /points/],
    [{ type: 'scatter', series: [] }, /series/],
    [{ type: 'bubble', points: [[1, 1, -1]] }, /non-negative/],
    [{ type: 'heatmap', values: [[1, 2], [3]] }, /rectangular/],
    [{ type: 'heatmap', values: [[1]], y: ['a', 'b'] }, /labels/],
    [{ type: 'heatmap', values: [[1]], min: 2, max: 1 }, /min/],
    [{ type: 'radar', values: [3, 2, 1], max: 2 }, /max/],
    [{ type: 'gauge', items: [{ value: null }] }, /numeric/],
    [{ type: 'gauge', value: 1, min: 2, max: 2 }, /min/],
    [{ type: 'bullet', items: [{ value: 2, ranges: [1, 'bad'] }] }, /ranges/],
    [{ type: 'funnel', values: [0, 2] }, /positive/],
    [{ type: 'bar', values: [2], height: 'bad' }, /height/],
  ]
  for (const [spec, message] of invalid) assert.throws(() => renderChart(spec, palette), message, JSON.stringify(spec))
})

test('an axis step smaller than the floating point spacing cannot hang the renderer', () => {
  // Exercise this in a subprocess so an accidental regression cannot hang the test runner.
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { renderChart } from './lib/charts.js'
    import { buildPalette } from './lib/themes.js'
    import assert from 'node:assert/strict'
    assert.throws(() => renderChart({type:'line', values:[1e16, 1e16 + 2]}, buildPalette('tide', {}, 0)), /rescale/)
  `], { cwd: new URL('../', import.meta.url), timeout: 2000 })
  assert.equal(child.status, 0, child.error?.message ?? child.stderr.toString())
  assert.throws(() => render({ type: 'bar', values: [1e308, -1e308] }), /rescale/)
  assert.match(render({ type: 'line', values: [0.00001, 0.00002] }), />0.00001</)
})

test('signed stacked bars extend in opposite directions from the zero line', () => {
  const svg = render({ type: 'stacked', series: [{name: 'up', values: [2]}, {name: 'down', values: [-2]}] })
  const zero = Number(svg.match(/y1="([^"]+)"[^>]+stroke-width="0.9"/)[1])
  const bars = [...svg.matchAll(/<rect [^>]*y="([^"]+)" width="[^"]+" height="([^"]+)"/g)].slice(-2)
  assert.equal(+bars[0][1] + +bars[0][2], zero)
  assert.equal(+bars[1][1], zero)
  assert.ok(+bars[1][2] > 0)
  assert.ok(+bars[1][1] + +bars[1][2] < 250)
})

test('a zero-sized pie slice keeps its label but draws no sector', () => {
  const svg = render({ type: 'pie', x: ['none', 'all'], values: [0, 1] })
  assert.match(svg, />none</)
  assert.equal(svg.match(/<path /g).length, 1)
})

test('combination chart respects series order, types and individual axes', () => {
  const svg = render({ type: 'combo', series: [
    { type: 'line', axis: 'right', name: 'ratio', values: [0, 1] },
    { type: 'bar', name: 'quantity', values: [100, 150] },
    { type: 'line', axis: 'left', name: 'other', values: [0, 150] },
  ] })
  assert.match(svg, new RegExp('<path [^>]+stroke="' + palette.chart[0] + '"'))
  assert.match(svg, new RegExp('<rect [^>]+fill="' + palette.chart[1] + '" opacity='))
  assert.doesNotMatch(svg, /cy="-/)
  assert.doesNotMatch(render({type: 'combo', series: [{type: 'bar', name: 'A', values:[1]}, {type: 'bar', name:'B', values:[2]}]}), /<path /)
})

test('gauge minimum, colour zones and target all use the upper semicircle', () => {
  const svg = render({ type: 'gauge', min: 10, max: 30, value: 20, target: 20,
    zones: [{to: 20, kind:'muted'}, {to:30, kind:'accent'}] })
  assert.match(svg, /<line x1="260" y1="([1-9]\d?\.?\d*)" x2="260"/)
  assert.match(svg, new RegExp('stroke="' + palette.accent + '"'))
  assert.match(svg, / 1 260 27.9"/)
})

test('boxplot and errorbar preserve exact bounds, use escaped labels and reject unordered summaries', () => {
  const box = {label: 'A & B', min: -2, q1: -1, median: 0, q3: 1, max: 2}
  const point = {label: 'C < D', low: -1, value: 0, high: 3}
  for (const [type, item, label, invalid] of [
    ['boxplot', box, 'A &amp; B', { ...box, median: 3 }],
    ['errorbar', point, 'C &lt; D', { ...point, low: 1 }],
  ]) {
    assert.ok(CHART_TYPES.includes(type))
    const svg = render({ type, items: [item], y_label: 'Signal', x_label: 'Channel', unit: 'μm' })
    assert.ok(svg.includes(label))
    assert.match(svg, /<title>[^<]*0μm/)
    assert.match(svg, />Signal</)
    assert.match(svg, />Channel</)
    assert.throws(() => render({type, items: [invalid]}), /order/)
    assert.throws(() => render({type, items: [{ ...item, [type === 'boxplot' ? 'q1' : 'high']: null }]}), /numeric/)
  }
  assert.match(render({type:'errorbar',items:[point]}), /<circle /)
  assert.match(render({type:'boxplot',items:[box]}), /<rect /)
  render({type:'errorbar',items:[{low:0,value:0,high:0}]})
})

test('histograms keep empty bins, include the maximum and place boundary values on the right', () => {
  assert.ok(CHART_TYPES.includes('histogram'))
  function counts(values, bins) {
    const svg = render({type: 'histogram', values, bins})
    return [...svg.matchAll(/<title>[^<]+: (\d+)<\/title>/g)].map(match => Number(match[1]))
  }
  assert.deepEqual(counts([0, 1, 1, 3, 4], 4), [1, 2, 0, 2])
  assert.deepEqual(counts([0.1, 0.2, 0.3, 0.4], 3), [1, 1, 2])
  assert.deepEqual(counts([7, 7, 7]), [3])
  assert.deepEqual(counts(Array(150000).fill(0).concat(5), 2), [150000, 1])
  for (const bins of [-1, 0, 1.2, 1e7]) assert.throws(() => render({ type:'histogram', values:[1, 2], bins }), /bins/)
  assert.throws(() => render({ type:'histogram', values:[NaN] }), /numeric/)
})

test('the chart guide has a runnable JSON example for every registered type', async () => {
  const {readFile} = await import('node:fs/promises')
  const guide = await readFile(new URL('../docs/charts.md', import.meta.url), 'utf8')
  const examples = [...guide.matchAll(/^```chart\n([\s\S]+?)\n```$/gm)].map(match => JSON.parse(match[1]))
  for (const spec of examples) render(spec)
  assert.deepEqual(new Set(examples.map(spec => spec.type)), new Set(CHART_TYPES))
})

test('bubble radii clear edge labels and small scatter axis steps stay distinct', () => {
  const svg = render({type:'bubble', points:[[2,5,8],[4,12,5],[7,9,15]]})
  const point = svg.match(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/)
  const xTick = Number(svg.match(/<text x="[^"]+" y="([^"]+)" [^>]+>2<\/text>/)[1])
  assert.ok(+point[2] + +point[3] + 9 < xTick)
  const scatter = render({type:'scatter', points:[[1,2],[1.001,3]]})
  assert.match(scatter, />1.0002</)
})
