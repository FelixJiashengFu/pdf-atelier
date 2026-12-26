// Declarative charts drawn as inline SVG in the theme's colours. Text stays real
// text, so it is selectable and set in the document's label font.

import { inkOn, mix } from './color.js'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const f = n => {
  if (!Number.isFinite(n)) throw new Error('chart geometry exceeds numeric precision; rescale the input')
  return String(+n.toFixed(2))
}
const textWidth = (s, px = 10.5) => [...String(s)].reduce((w, ch) => w + (/[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? px * 1.02 : px * 0.58), 0)

function niceTicks(min, max, count = 5) {
  if (min === max) max = min + 1
  const span = max - min
  const raw = span / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag
  // At large offsets, v += step may round right back to v. Iterate over
  // bounded integer indices instead and reject ranges with no usable precision.
  const first = Math.floor(min / step)
  const last = Math.ceil(max / step)
  const lo = first * step
  const hi = last * step
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) ||
      last - first > count * 3 || !Number.isFinite(hi - lo) || !(hi > lo)) {
    throw new Error('chart axis exceeds numeric precision; rescale the input')
  }
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step)
  return { ticks, lo, hi }
}

function fmt(value, unit = '') {
  const abs = Math.abs(value)
  let text
  if (abs > 0 && abs < 0.001) text = String(+value.toPrecision(4))
  else if (abs >= 1e6) text = `${+(value / 1e6).toFixed(1)}M`
  else if (abs >= 1e4) text = `${+(value / 1e3).toFixed(1)}k`
  else if (Number.isInteger(value)) text = String(value)
  else text = String(+value.toFixed(abs < 1 ? 3 : 2))
  return text + unit
}

function checkLabels(labels, length, axis = 'x') {
  if (!Array.isArray(labels) || labels.length !== length ||
      labels.some(l => typeof l !== 'string' && !Number.isFinite(l))) {
    throw new Error(`chart ${axis} labels must contain ${length} strings or numbers`)
  }
}

function checkValues(values, name) {
  if (!Array.isArray(values) || !values.length || values.some(v => !Number.isFinite(v))) {
    throw new Error(`${name} needs a non-empty numeric "values" array`)
  }
}

function normalize(spec) {
  const labels = spec.x ?? spec.labels ?? spec.axes ?? (Array.isArray(spec.data) ? spec.data.map((d, i) => d?.label ?? d?.x ?? String(i + 1)) : undefined)
  let series = spec.series
  if (!series && Array.isArray(spec.data)) {
    series = [{ name: spec.name ?? '', values: spec.data.map(d => d?.value ?? d?.y) }]
  }
  if (!series && Array.isArray(spec.values)) series = [{ name: spec.name ?? '', values: spec.values }]
  if (!Array.isArray(series) || series.length === 0) throw new Error('chart needs "series" [{name, values}] or "data" [{label, value}]')
  if (series.length > 1 && ['hbar', 'donut', 'pie', 'waterfall', 'lollipop', 'funnel'].includes(spec.type)) {
    throw new Error(`${spec.type} chart accepts only one series`)
  }
  series = series.map((s, i) => {
    checkValues(s?.values, `chart series "${s?.name ?? i + 1}"`)
    if (s.values.length !== series[0].values.length) throw new Error('chart series must have the same length')
    return { ...s, name: s.name ?? (series.length > 1 ? String(i + 1) : '') }
  })
  if (labels !== undefined) checkLabels(labels, series[0].values.length)
  return { labels: labels ?? series[0].values.map((_, i) => String(i + 1)), series }
}

function legend(series, palette, x, y, width) {
  if (series.length < 2) return ''
  let cx = x
  let cy = y
  const out = []
  series.forEach((s, i) => {
    const w = 15 + textWidth(s.name)
    if (cx + w > x + width && cx > x) { cx = x; cy += 15 }
    out.push(`<rect x="${f(cx)}" y="${f(cy - 8)}" width="9" height="9" rx="2" fill="${palette[i % palette.length]}"/><text x="${f(cx + 13)}" y="${f(cy)}" class="ct">${esc(s.name)}</text>`)
    cx += w + 14
  })
  return out.join('')
}

function tickLabels(ticks, unit = '') {
  const labels = ticks.map(t => fmt(t, unit))
  if (new Set(labels).size === ticks.length) return labels
  // Avoid labels that collapse distinct values, especially near zero.
  const exact = ticks.map(t => String(+t.toPrecision(14)) + unit)
  if (new Set(exact).size < ticks.length) throw new Error('chart tick labels coincide; rescale the input')
  return exact
}

function yAxis(frame, scale, ticks, unit, tokens) {
  const labels = tickLabels(ticks, unit)
  return ticks.map((t, i) => {
    const y = scale(t)
    return `<line x1="${frame.l}" x2="${frame.r}" y1="${f(y)}" y2="${f(y)}" stroke="${t === 0 ? tokens.ink3 : tokens.rule}" stroke-width="${t === 0 ? 0.9 : 0.6}"/><text x="${frame.l - 7}" y="${f(y + 3.5)}" class="ct mu" text-anchor="end">${esc(labels[i])}</text>`
  }).join('')
}

function referenceLines(spec, frame, scale, tokens) {
  if (spec.reference === undefined || spec.reference === null) return ''
  const refs = Array.isArray(spec.reference) ? spec.reference : [spec.reference]
  const out = []
  for (const raw of refs) {
    const ref = typeof raw === 'number' ? { value: raw } : raw
    if (typeof ref?.value !== 'number' || !Number.isFinite(ref.value)) continue
    const y = scale(ref.value)
    if (y < frame.t - 4 || y > frame.b + 4) continue
    out.push(`<line x1="${frame.l}" x2="${frame.r}" y1="${f(y)}" y2="${f(y)}" stroke="${tokens.accent2}" stroke-width="1.1" stroke-dasharray="4 3"/>`)
    if (ref.label) {
      out.push(`<text x="${frame.r - 2}" y="${f(y - 4)}" class="ct" text-anchor="end" style="fill:${tokens.accent2}">${esc(ref.label)}</text>`)
    }
  }
  return out.join('')
}

function axisLabels(spec, frame, W, H) {
  const out = []
  if (spec.x_label) out.push(`<text x="${f(frame.r)}" y="${f(H - 2)}" class="ct mu" text-anchor="end">${esc(spec.x_label)}</text>`)
  if (spec.y_label) out.push(`<text x="${frame.l}" y="${f(Math.max(9, frame.t - 5))}" class="ct mu">${esc(spec.y_label)}</text>`)
  return out.join('')
}

/** Push closely packed vertical label positions apart within [lo, hi]. */
function deOverlap(items, minGap = 13, lo = 10, hi = 400) {
  const sorted = items.map((item, idx) => ({ ...item, idx, yPos: item.y })).sort((a, b) => a.yPos - b.yPos)
  for (let pass = 0; pass < 6; pass += 1) {
    for (let i = 1; i < sorted.length; i += 1) {
      const gap = sorted[i].yPos - sorted[i - 1].yPos
      if (gap < minGap) {
        const push = (minGap - gap) / 2
        sorted[i - 1].yPos -= push
        sorted[i].yPos += push
      }
    }
    if (sorted.length > 0 && sorted[0].yPos < lo) {
      const shift = lo - sorted[0].yPos
      for (const item of sorted) item.yPos += shift
    }
    if (sorted.length > 0 && sorted[sorted.length - 1].yPos > hi) {
      const shift = sorted[sorted.length - 1].yPos - hi
      for (const item of sorted) item.yPos -= shift
    }
  }
  return sorted
}

function smoothOpen(pts) {
  if (pts.length < 3) return 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d
}

function barChart(spec, tokens, W, H) {
  const { labels, series } = normalize(spec)
  const stacked = spec.type === 'stacked'
  const values = stacked
    ? labels.flatMap((_, i) => [
        series.reduce((sum, s) => sum + Math.max(0, s.values[i]), 0),
        series.reduce((sum, s) => sum + Math.min(0, s.values[i]), 0),
      ])
    : series.flatMap(s => s.values)
  const refVals = (Array.isArray(spec.reference) ? spec.reference : spec.reference ? [spec.reference] : [])
    .map(r => (typeof r === 'number' ? r : r?.value)).filter(Number.isFinite)
  const { ticks, lo, hi } = niceTicks(Math.min(0, ...values, ...refVals), Math.max(0, ...values, ...refVals))
  const legendH = series.length > 1 ? 22 : 0
  const yLblH = spec.y_label ? 24 : 0
  const xLblH = spec.x_label ? 12 : 0
  const frame = { l: 48, r: W - 8, t: 14 + legendH + yLblH, b: H - 24 - xLblH - (lo < 0 ? 14 : 0) }
  const scale = v => frame.b - ((v - lo) / (hi - lo)) * (frame.b - frame.t)
  const band = (frame.r - frame.l) / labels.length
  const palette = tokens.chart
  const out = [
    legend(series, palette, frame.l, 12, W - frame.l),
    yAxis(frame, scale, ticks, spec.unit ?? '', tokens),
    referenceLines(spec, frame, scale, tokens),
    axisLabels(spec, { ...frame, t: frame.t - 13 }, W, H),
  ]
  const peak = Math.max(...values)
  const showValues = spec.show_values ?? (series.length === 1 && labels.length <= 14)
  labels.forEach((label, i) => {
    const x0 = frame.l + i * band
    if (stacked) {
      let positive = 0
      let negative = 0
      series.forEach((s, k) => {
        const v = s.values[i]
        const start = v < 0 ? negative : positive
        const end = start + v
        out.push(`<rect x="${f(x0 + band * 0.18)}" y="${f(scale(Math.max(start, end)))}" width="${f(band * 0.64)}" height="${f(Math.abs(scale(start) - scale(end)))}" fill="${palette[k % palette.length]}"/>`)
        if (v < 0) negative = end
        else positive = end
      })
      if (spec.show_values !== false) {
        if (positive || !negative) out.push(`<text x="${f(x0 + band / 2)}" y="${f(scale(positive) - 4)}" class="ct" text-anchor="middle">${esc(fmt(positive, spec.unit ?? ''))}</text>`)
        if (negative) out.push(`<text x="${f(x0 + band / 2)}" y="${f(scale(negative) + 11)}" class="ct" text-anchor="middle">${esc(fmt(negative, spec.unit ?? ''))}</text>`)
      }
    } else {
      const inner = band * 0.72
      const w = inner / series.length
      series.forEach((s, k) => {
        const v = s.values[i] ?? 0
        const y = scale(Math.max(v, 0))
        const h = Math.abs(scale(v) - scale(0))
        const single = series.length === 1
        const fill = single
          ? (spec.highlight === label || spec.highlight === i || (spec.highlight === 'max' && v === peak) ? tokens.chart[1] : tokens.chart[0])
          : palette[k % palette.length]
        const bx = x0 + (band - inner) / 2 + k * w + 0.6
        out.push(`<rect x="${f(bx)}" y="${f(y)}" width="${f(Math.max(1, w - 1.2))}" height="${f(Math.max(h, 0.5))}" rx="${f(Math.min(1.6, w / 5))}" fill="${fill}"/>`)
        if (showValues && (single || labels.length * series.length <= 14)) {
          const ly = v >= 0 ? y - 4 : y + h + 11
          out.push(`<text x="${f(bx + (w - 1.2) / 2)}" y="${f(ly)}" class="ct" text-anchor="middle">${esc(fmt(v, spec.unit ?? ''))}</text>`)
        }
      })
    }
    out.push(`<text x="${f(x0 + band / 2)}" y="${f(H - 9 - xLblH)}" class="ct mu" text-anchor="middle">${esc(label)}</text>`)
  })
  return out.join('')
}

function hbarChart(spec, tokens, W) {
  const { labels, series } = normalize(spec)
  const s = series[0]
  const longest = Math.max(...labels.map(l => textWidth(l)))
  const left = Math.min(W * 0.36, longest + 14)
  const rowH = 25
  const H = labels.length * rowH + (spec.x_label ? 20 : 8)
  const minVal = Math.min(0, ...s.values)
  const maxVal = Math.max(0, ...s.values)
  const span = W - left - 50
  const range = (maxVal - minVal) || 1
  const sx = v => left + ((v - minVal) / range) * span
  const zeroX = sx(0)
  const peak = Math.max(...s.values)
  const out = []
  if (minVal < 0) out.push(`<line x1="${f(zeroX)}" x2="${f(zeroX)}" y1="2" y2="${f(labels.length * rowH + 2)}" stroke="${tokens.ink3}" stroke-width="0.9"/>`)
  labels.forEach((label, i) => {
    const y = i * rowH + 3
    const v = s.values[i]
    const hit = spec.highlight === label || spec.highlight === i || (spec.highlight === 'max' && v === peak)
    const x1 = Math.min(zeroX, sx(v))
    const bw = Math.max(1, Math.abs(sx(v) - zeroX))
    const fill = hit ? tokens.chart[1] : (v < 0 ? tokens.chart[2] : tokens.chart[0])
    out.push(`<text x="${f(left - 8)}" y="${f(y + 13.5)}" class="ct" text-anchor="end">${esc(label)}</text>`)
    out.push(`<rect x="${f(x1)}" y="${f(y + 2)}" width="${f(bw)}" height="16" rx="1.6" fill="${fill}"/>`)
    const lx = v >= 0 ? x1 + bw + 6 : x1 - 5
    const anchor = v >= 0 ? 'start' : 'end'
    out.push(`<text x="${f(lx)}" y="${f(y + 13.5)}" class="ct" text-anchor="${anchor}">${esc(fmt(v, spec.unit ?? ''))}</text>`)
  })
  if (spec.x_label) out.push(`<text x="${f(W - 6)}" y="${f(H - 3)}" class="ct mu" text-anchor="end">${esc(spec.x_label)}</text>`)
  return { markup: out.join(''), H }
}

function linearRegression(pts) {
  const n = pts.length
  if (n < 2) return null
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0
  for (const [x, y] of pts) {
    sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y
  }
  const denom = n * sxx - sx * sx
  if (Math.abs(denom) < 1e-12) return null
  const slope = (n * sxy - sx * sy) / denom
  const intercept = (sy - slope * sx) / n
  const meanY = sy / n
  let ssTot = 0, ssRes = 0
  for (const [x, y] of pts) {
    ssTot += (y - meanY) ** 2
    ssRes += (y - (slope * x + intercept)) ** 2
  }
  const r2 = ssTot > 1e-12 ? Math.max(0, 1 - ssRes / ssTot) : 1
  return { slope, intercept, r2 }
}

function lineChart(spec, tokens, W, H) {
  const { labels, series } = normalize(spec)
  const bandVals = series.flatMap(s => [
    ...(Array.isArray(s.low) ? s.low.filter(Number.isFinite) : []),
    ...(Array.isArray(s.high) ? s.high.filter(Number.isFinite) : []),
  ])
  const all = [...series.flatMap(s => s.values), ...bandVals]
  const refVals = (Array.isArray(spec.reference) ? spec.reference : spec.reference ? [spec.reference] : [])
    .map(r => (typeof r === 'number' ? r : r?.value)).filter(Number.isFinite)
  const loRaw = spec.type === 'area' ? Math.min(0, ...all, ...refVals) : Math.min(...all, ...refVals)
  const hiRaw = spec.type === 'area' ? Math.max(0, ...all, ...refVals) : Math.max(...all, ...refVals)
  const { ticks, lo, hi } = niceTicks(loRaw, hiRaw)
  const rightLabelW = series.length > 1
    ? Math.min(108, Math.max(58, ...series.map(s => textWidth(s.name) + 12)))
    : Math.max(42, textWidth(fmt(series[0].values[series[0].values.length - 1], spec.unit ?? '')) + 14)
  const yLblH = spec.y_label ? 12 : 0
  const xLblH = spec.x_label ? 12 : 0
  const frame = { l: 48, r: W - rightLabelW, t: 12 + yLblH, b: H - 24 - xLblH }
  const scale = v => frame.b - ((v - lo) / (hi - lo)) * (frame.b - frame.t)
  const xs = i => frame.l + (labels.length === 1 ? 0 : (i / (labels.length - 1)) * (frame.r - frame.l))
  const out = [
    yAxis(frame, scale, ticks, spec.unit ?? '', tokens),
    referenceLines(spec, frame, scale, tokens),
    axisLabels(spec, frame, W, H),
  ]
  const every = Math.ceil(labels.length / 9)
  labels.forEach((label, i) => {
    if (i % every === 0 || i === labels.length - 1) {
      out.push(`<text x="${f(xs(i))}" y="${f(frame.b + 15)}" class="ct mu" text-anchor="middle">${esc(label)}</text>`)
    }
  })
  const endLabels = []
  series.forEach((s, k) => {
    const color = tokens.chart[k % tokens.chart.length]
    const coords = s.values.map((v, i) => [xs(i), scale(v)])
    // Optional confidence / uncertainty band (s.low and s.high arrays).
    if (Array.isArray(s.low) && Array.isArray(s.high) && s.low.length === s.values.length && s.high.length === s.values.length) {
      const upper = s.high.map((v, i) => `${f(xs(i))} ${f(scale(v))}`).join('L')
      const lower = [...s.low].reverse().map((v, idx) => `${f(xs(s.low.length - 1 - idx))} ${f(scale(v))}`).join('L')
      out.push(`<path d="M${upper}L${lower}Z" fill="${color}" opacity="0.16"/>`)
    }
    const pathD = spec.smooth ? smoothOpen(coords) : 'M' + coords.map(p => `${f(p[0])} ${f(p[1])}`).join('L')
    if (spec.type === 'area') {
      const baseY = scale(Math.max(lo, 0))
      out.push(`<path d="${pathD}L${f(coords[coords.length - 1][0])} ${f(baseY)}L${f(coords[0][0])} ${f(baseY)}Z" fill="${color}" opacity="${series.length > 1 ? 0.2 : 0.16}"/>`)
    }
    out.push(`<path d="${pathD}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`)
    if (spec.trendline && s.values.length >= 2) {
      const reg = linearRegression(s.values.map((v, i) => [i, v]))
      if (reg) {
        const y0 = Math.max(frame.t, Math.min(frame.b, scale(reg.intercept)))
        const y1 = Math.max(frame.t, Math.min(frame.b, scale(reg.slope * (s.values.length - 1) + reg.intercept)))
        out.push(`<line x1="${f(xs(0))}" y1="${f(y0)}" x2="${f(xs(s.values.length - 1))}" y2="${f(y1)}" stroke="${color}" stroke-width="1.15" stroke-dasharray="4 3" opacity="0.75"/>`)
        if (k === 0) {
          out.push(`<text x="${f(frame.r - 2)}" y="${f(frame.t + 10)}" class="ct mu" text-anchor="end">R² = ${reg.r2.toFixed(3)}</text>`)
        }
      }
    }
    if (spec.points) {
      for (const [px, py] of coords) out.push(`<circle cx="${f(px)}" cy="${f(py)}" r="2.2" fill="${tokens.paper}" stroke="${color}" stroke-width="1.4"/>`)
    }
    const last = coords[coords.length - 1]
    out.push(`<circle cx="${f(last[0])}" cy="${f(last[1])}" r="2.8" fill="${color}"/>`)
    endLabels.push({
      y: last[1],
      x: last[0],
      color,
      text: series.length > 1 ? s.name : fmt(s.values[s.values.length - 1], spec.unit ?? ''),
      colored: series.length > 1,
    })
  })
  for (const item of deOverlap(endLabels, 13, frame.t + 4, frame.b - 2)) {
    out.push(`<text x="${f(item.x + 6)}" y="${f(item.yPos + 3.5)}" class="ct"${item.colored ? ` fill="${item.color}" style="fill:${item.color}"` : ''}>${esc(item.text)}</text>`)
  }
  return out.join('')
}

function donutChart(spec, tokens, W, H) {
  const { labels, series } = normalize(spec)
  const values = series[0].values
  if (values.some(v => v < 0)) throw new Error(`${spec.type} chart requires non-negative values`)
  const total = values.reduce((a, b) => a + b, 0)
  if (!total || !Number.isFinite(total)) throw new Error(`${spec.type} chart needs a finite positive total`)
  const R = Math.min(H / 2 - 6, W * 0.22)
  const r = spec.type === 'pie' ? 0 : R * 0.62
  const cx = R + 12
  const cy = H / 2
  let angle = -Math.PI / 2
  const out = []
  const palette = tokens.chart
  values.forEach((v, i) => {
    const sweep = (v / total) * Math.PI * 2
    const end = angle + sweep - Math.min(sweep * 0.1, v === total ? 0.001 : 0.012)
    const large = end - angle > Math.PI ? 1 : 0
    const p = (a, rad) => `${f(cx + rad * Math.cos(a))} ${f(cy + rad * Math.sin(a))}`
    if (v > 0 && r === 0) {
      out.push(`<path d="M${f(cx)} ${f(cy)}L${p(angle, R)}A${f(R)} ${f(R)} 0 ${large} 1 ${p(end, R)}Z" fill="${palette[i % palette.length]}"/>`)
    } else if (v > 0) {
      out.push(`<path d="M${p(angle, R)}A${f(R)} ${f(R)} 0 ${large} 1 ${p(end, R)}L${p(end, r)}A${f(r)} ${f(r)} 0 ${large} 0 ${p(angle, r)}Z" fill="${palette[i % palette.length]}"/>`)
    }
    const ly = cy - (values.length * 21) / 2 + i * 21 + 13
    const lx = cx + R + 28
    out.push(`<rect x="${f(lx)}" y="${f(ly - 9)}" width="10" height="10" rx="2" fill="${palette[i % palette.length]}"/>`)
    out.push(`<text x="${f(lx + 16)}" y="${f(ly)}" class="ct">${esc(labels[i])}</text>`)
    out.push(`<text x="${f(W - 4)}" y="${f(ly)}" class="ct nm" text-anchor="end">${esc(`${+((v / total) * 100).toFixed(1)}%`)}</text>`)
    angle += sweep
  })
  if (spec.center && r > 0) out.push(`<text x="${f(cx)}" y="${f(cy + 5)}" class="ct big" text-anchor="middle">${esc(spec.center)}</text>`)
  return out.join('')
}

function scatterChart(spec, tokens, W, H) {
  const groups = spec.series ?? [{ name: spec.name ?? '', points: spec.points }]
  if (!Array.isArray(groups) || !groups.length) throw new Error('scatter chart needs a non-empty series array')
  for (const g of groups) {
    if (!Array.isArray(g?.points) || !g.points.length || g.points.some(p =>
      !Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) {
      throw new Error('scatter chart needs non-empty numeric "points" [[x, y], …] per series')
    }
  }
  const xs = groups.flatMap(g => g.points.map(p => p[0]))
  const ys = groups.flatMap(g => g.points.map(p => p[1]))
  const X = niceTicks(Math.min(...xs), Math.max(...xs))
  const Y = niceTicks(Math.min(...ys), Math.max(...ys))
  const legendH = groups.length > 1 ? 22 : 0
  const yLblH = spec.y_label ? 12 : 0
  const xLblH = spec.x_label ? 12 : 0
  const frame = { l: 48, r: W - 12, t: 10 + legendH + yLblH, b: H - 24 - xLblH }
  const sx = v => frame.l + ((v - X.lo) / (X.hi - X.lo)) * (frame.r - frame.l)
  const sy = v => frame.b - ((v - Y.lo) / (Y.hi - Y.lo)) * (frame.b - frame.t)
  const out = [
    legend(groups, tokens.chart, frame.l, 12, W - frame.l),
    yAxis(frame, sy, Y.ticks, spec.unit ?? '', tokens),
    referenceLines(spec, frame, sy, tokens),
    axisLabels(spec, frame, W, H),
  ]
  const xTicks = tickLabels(X.ticks)
  X.ticks.forEach((t, i) => out.push(`<text x="${f(sx(t))}" y="${f(frame.b + 15)}" class="ct mu" text-anchor="middle">${esc(xTicks[i])}</text>`))
  groups.forEach((g, k) => {
    const color = tokens.chart[k % tokens.chart.length]
    if (spec.trendline) {
      const reg = linearRegression(g.points)
      if (reg) {
        const gxs = g.points.map(p => p[0])
        const x1 = Math.min(...gxs)
        const x2 = Math.max(...gxs)
        const y1 = reg.slope * x1 + reg.intercept
        const y2 = reg.slope * x2 + reg.intercept
        out.push(`<line x1="${f(sx(x1))}" y1="${f(Math.max(frame.t, Math.min(frame.b, sy(y1))))}" x2="${f(sx(x2))}" y2="${f(Math.max(frame.t, Math.min(frame.b, sy(y2))))}" stroke="${color}" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.85"/>`)
        const sign = reg.intercept >= 0 ? '+' : '−'
        const eq = `y = ${fmt(reg.slope)}x ${sign} ${fmt(Math.abs(reg.intercept))} (R²=${reg.r2.toFixed(3)})`
        out.push(`<text x="${f(frame.r - 4)}" y="${f(frame.t + 11 + k * 12)}" class="ct" text-anchor="end" style="fill:${color}">${esc(eq)}</text>`)
      }
    }
    g.points.forEach(p => {
      out.push(`<circle cx="${f(sx(p[0]))}" cy="${f(sy(p[1]))}" r="3" fill="${color}" opacity=".78"/>`)
    })
  })
  return out.join('')
}

function radarChart(spec, tokens, W, H) {
  const { labels, series } = normalize(spec)
  const n = labels.length
  if (n < 3) throw new Error('radar chart needs at least 3 axes in "x"')
  const all = series.flatMap(s => s.values)
  const maxVal = spec.max ?? niceTicks(0, Math.max(...all, 1), 4).hi
  if (!Number.isFinite(maxVal) || maxVal <= 0 || all.some(v => v < 0 || v > maxVal)) {
    throw new Error('radar chart needs a positive max and values from zero to max')
  }
  const legendH = series.length > 1 ? 22 : 0
  const cx = W / 2
  const cy = legendH + (H - legendH) / 2 + 2
  const R = Math.min(W * 0.34, (H - legendH) * 0.39)
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  const legendTotalW = series.reduce((sum, s) => sum + 15 + textWidth(s.name) + 14, -14)
  const legendX = Math.max(16, (W - legendTotalW) / 2)
  const out = [legend(series, tokens.chart, legendX, 12, W - 32)]
  const levels = 4
  for (let lv = 1; lv <= levels; lv += 1) {
    const r = (R * lv) / levels
    const poly = Array.from({ length: n }, (_, i) => pt(i, r).map(f).join(',')).join(' ')
    out.push(`<polygon points="${poly}" fill="none" stroke="${tokens.rule}" stroke-width="${lv === levels ? 0.9 : 0.55}"/>`)
  }
  for (let i = 0; i < n; i += 1) {
    const [ex, ey] = pt(i, R)
    out.push(`<line x1="${f(cx)}" y1="${f(cy)}" x2="${f(ex)}" y2="${f(ey)}" stroke="${tokens.rule}" stroke-width="0.6"/>`)
    const [lx, ly] = pt(i, R + 15)
    const cos = Math.cos(-Math.PI / 2 + (i / n) * Math.PI * 2)
    const anchor = Math.abs(cos) < 0.22 ? 'middle' : cos > 0 ? 'start' : 'end'
    out.push(`<text x="${f(lx)}" y="${f(ly + 3.5)}" class="ct" text-anchor="${anchor}">${esc(labels[i])}</text>`)
  }
  series.forEach((s, k) => {
    const color = tokens.chart[k % tokens.chart.length]
    const coords = s.values.slice(0, n).map((v, i) => pt(i, (Math.max(0, v) / (maxVal || 1)) * R))
    const poly = coords.map(p => p.map(f).join(',')).join(' ')
    out.push(`<polygon points="${poly}" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`)
    for (const [px, py] of coords) out.push(`<circle cx="${f(px)}" cy="${f(py)}" r="2.5" fill="${color}"/>`)
  })
  // Render scale labels on top with paper halo along a clean bisector.
  const tickA = -Math.PI / 2 + Math.PI / n
  for (let lv = 1; lv <= levels; lv += 1) {
    const r = (R * lv) / levels
    const tx = cx + r * Math.cos(tickA)
    const ty = cy + r * Math.sin(tickA)
    const val = (maxVal * lv) / levels
    out.push(`<text x="${f(tx)}" y="${f(ty + 3)}" class="ct mu" text-anchor="middle" style="font-size:8.5px;paint-order:stroke;stroke:${tokens.paper};stroke-width:3px">${esc(fmt(val, spec.unit ?? ''))}</text>`)
  }
  return out.join('')
}

function heatmapChart(spec, tokens, W, H) {
  const xLabels = spec.x ?? []
  const yLabels = spec.y ?? []
  const matrix = spec.values
  if (!Array.isArray(matrix) || matrix.length === 0 || !Array.isArray(matrix[0])) {
    throw new Error('heatmap needs a 2D numeric array in "values"')
  }
  const rows = matrix.length
  const cols = matrix[0].length
  if (!cols || matrix.some(row => !Array.isArray(row) || row.length !== cols)) {
    throw new Error('heatmap "values" must be a non-empty rectangular matrix')
  }
  if (spec.x != null) checkLabels(xLabels, cols)
  if (spec.y != null) checkLabels(yLabels, rows, 'y')
  const flat = matrix.flat()
  if (flat.some(v => typeof v !== 'number' || !Number.isFinite(v))) throw new Error('heatmap "values" must be numeric')
  const lo = spec.min ?? Math.min(...flat)
  const hi = spec.max ?? Math.max(...flat)
  if (!Number.isFinite(hi - lo) || !Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) {
    throw new Error('heatmap needs a finite range with min <= max')
  }
  const left = Math.min(W * 0.3, Math.max(44, ...(yLabels.length ? yLabels : ['Row 1']).map(l => textWidth(l) + 14)))
  const top = 24
  const bottom = 26
  const cellW = (W - left - 8) / cols
  const cellH = Math.max(22, (H - top - bottom) / rows)
  const realH = top + rows * cellH + bottom
  const out = []
  for (let c = 0; c < cols; c += 1) {
    const lbl = xLabels[c] ?? String(c + 1)
    out.push(`<text x="${f(left + (c + 0.5) * cellW)}" y="${f(top - 7)}" class="ct mu" text-anchor="middle">${esc(lbl)}</text>`)
  }
  const fmtCell = v => String(v) + (spec.unit ?? '')
  for (let r = 0; r < rows; r += 1) {
    const lbl = yLabels[r] ?? String(r + 1)
    out.push(`<text x="${f(left - 8)}" y="${f(top + (r + 0.5) * cellH + 3.5)}" class="ct" text-anchor="end">${esc(lbl)}</text>`)
    for (let c = 0; c < cols; c += 1) {
      const v = matrix[r][c]
      const t = hi === lo ? 0.5 : Math.max(0, Math.min(1, (v - lo) / (hi - lo)))
      const base = tokens.dark ? tokens.panel2 : tokens.paper
      const fill = mix(base, tokens.accent, 0.12 + t * 0.84)
      const textFill = inkOn(fill, '#15151a', '#faf7f0')
      const x = left + c * cellW + 1.2
      const y = top + r * cellH + 1.2
      out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(cellW - 2.4)}" height="${f(cellH - 2.4)}" rx="2" fill="${fill}"/>`)
      out.push(`<text x="${f(left + (c + 0.5) * cellW)}" y="${f(top + (r + 0.5) * cellH + 3.5)}" class="ct" text-anchor="middle" style="fill:${textFill};font-weight:560">${esc(fmtCell(v))}</text>`)
    }
  }
  // Compact gradient legend bar along bottom right.
  const barW = 92
  const bx = W - barW - 34
  const by = realH - 14
  for (let i = 0; i < 16; i += 1) {
    const base = tokens.dark ? tokens.panel2 : tokens.paper
    const seg = mix(base, tokens.accent, 0.12 + (i / 15) * 0.84)
    out.push(`<rect x="${f(bx + (i * barW) / 16)}" y="${f(by)}" width="${f(barW / 16 + 0.6)}" height="7" fill="${seg}"/>`)
  }
  out.push(`<text x="${f(bx - 5)}" y="${f(by + 6.5)}" class="ct mu" text-anchor="end" style="font-size:9px">${esc(fmt(lo, spec.unit ?? ''))}</text>`)
  out.push(`<text x="${f(bx + barW + 5)}" y="${f(by + 6.5)}" class="ct mu" style="font-size:9px">${esc(fmt(hi, spec.unit ?? ''))}</text>`)
  return { markup: out.join(''), H: realH }
}

function waterfallChart(spec, tokens, W, H) {
  const { labels, series } = normalize(spec)
  const vals = series[0].values
  const totals = new Set(spec.totals ?? [])
  if (Array.isArray(spec.data)) {
    spec.data.forEach((d, i) => { if (d.total) totals.add(i) })
  }
  const bars = []
  let running = 0
  vals.forEach((v, i) => {
    const isTotal = totals.has(i)
    if (isTotal) {
      bars.push({ y0: 0, y1: v, v, isTotal: true })
      running = v
    } else {
      const next = running + v
      bars.push({ y0: running, y1: next, v, isTotal: false })
      running = next
    }
  })
  const extent = bars.flatMap(b => [b.y0, b.y1, 0])
  const { ticks, lo, hi } = niceTicks(Math.min(...extent), Math.max(...extent))
  const frame = { l: 48, r: W - 8, t: 18, b: H - 24 }
  const scale = v => frame.b - ((v - lo) / (hi - lo)) * (frame.b - frame.t)
  const band = (frame.r - frame.l) / labels.length
  const out = [yAxis(frame, scale, ticks, spec.unit ?? '', tokens), axisLabels(spec, frame, W, H)]
  bars.forEach((b, i) => {
    const x0 = frame.l + i * band
    const bx = x0 + band * 0.2
    const bw = band * 0.6
    const top = Math.min(scale(b.y0), scale(b.y1))
    const bh = Math.max(1.5, Math.abs(scale(b.y1) - scale(b.y0)))
    const fill = b.isTotal ? tokens.chart[0] : (b.v >= 0 ? tokens.chart[2] : tokens.chart[1])
    out.push(`<rect x="${f(bx)}" y="${f(top)}" width="${f(bw)}" height="${f(bh)}" rx="1.6" fill="${fill}"/>`)
    if (i < bars.length - 1) {
      const cy = scale(b.y1)
      out.push(`<line x1="${f(bx + bw)}" x2="${f(x0 + band + band * 0.2)}" y1="${f(cy)}" y2="${f(cy)}" stroke="${tokens.ink3}" stroke-width="0.65" stroke-dasharray="2.5 2"/>`)
    }
    const prefix = !b.isTotal && b.v > 0 ? '+' : ''
    const ly = b.v >= 0 || b.isTotal ? top - 4 : top + bh + 11
    out.push(`<text x="${f(x0 + band / 2)}" y="${f(ly)}" class="ct" text-anchor="middle">${esc(prefix + fmt(b.v, spec.unit ?? ''))}</text>`)
    out.push(`<text x="${f(x0 + band / 2)}" y="${f(frame.b + 15)}" class="ct mu" text-anchor="middle">${esc(labels[i])}</text>`)
  })
  return out.join('')
}

function lollipopChart(spec, tokens, W) {
  const { labels, series } = normalize(spec)
  const s = series[0]
  const longest = Math.max(...labels.map(l => textWidth(l)))
  const left = Math.min(W * 0.36, longest + 14)
  const rowH = 24
  const H = labels.length * rowH + 14
  const minVal = spec.baseline ?? Math.min(0, ...s.values)
  const maxVal = Math.max(...s.values, minVal + 1)
  const maxValW = Math.max(...s.values.map(v => textWidth(fmt(v, spec.unit ?? ''))))
  const right = W - Math.max(58, maxValW + 18)
  const sx = v => left + ((v - minVal) / (maxVal - minVal)) * (right - left)
  const baseX = sx(Math.max(minVal, Math.min(maxVal, 0)))
  const peak = Math.max(...s.values)
  const out = [`<line x1="${f(baseX)}" x2="${f(baseX)}" y1="4" y2="${f(H - 8)}" stroke="${tokens.ink3}" stroke-width="0.8"/>`]
  labels.forEach((label, i) => {
    const y = i * rowH + 14
    const v = s.values[i]
    const vx = sx(v)
    const hit = spec.highlight === label || spec.highlight === i || (spec.highlight === 'max' && v === peak)
    const color = hit ? tokens.chart[1] : tokens.chart[0]
    out.push(`<line x1="${f(left)}" x2="${f(right)}" y1="${f(y)}" y2="${f(y)}" stroke="${tokens.rule}" stroke-width="0.45"/>`)
    out.push(`<text x="${f(left - 8)}" y="${f(y + 3.5)}" class="ct" text-anchor="end">${esc(label)}</text>`)
    out.push(`<line x1="${f(baseX)}" x2="${f(vx)}" y1="${f(y)}" y2="${f(y)}" stroke="${color}" stroke-width="2.1"/>`)
    out.push(`<circle cx="${f(vx)}" cy="${f(y)}" r="4.4" fill="${color}"/>`)
    out.push(`<circle cx="${f(vx)}" cy="${f(y)}" r="1.6" fill="${tokens.paper}"/>`)
    out.push(`<text x="${f(vx + (v >= 0 ? 9 : -9))}" y="${f(y + 3.5)}" class="ct nm" text-anchor="${v >= 0 ? 'start' : 'end'}" style="paint-order:stroke;stroke:${tokens.paper};stroke-width:4px">${esc(fmt(v, spec.unit ?? ''))}</text>`)
  })
  return { markup: out.join(''), H }
}

function slopeChart(spec, tokens, W, H) {
  const { labels, series } = normalize(spec)
  if (labels.length < 2) throw new Error('slope chart needs at least 2 column labels in "x"')
  const all = series.flatMap(s => s.values)
  const { lo, hi } = niceTicks(Math.min(...all), Math.max(...all), 4)
  const padX = 112
  const frame = { l: padX, r: W - padX, t: 26, b: H - 18 }
  const cols = labels.length
  const sx = i => frame.l + (i / (cols - 1)) * (frame.r - frame.l)
  const sy = v => frame.b - ((v - lo) / ((hi - lo) || 1)) * (frame.b - frame.t)
  const out = []
  labels.forEach((lbl, i) => {
    const x = sx(i)
    out.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${f(frame.t - 4)}" y2="${f(frame.b + 4)}" stroke="${tokens.rule}" stroke-width="0.8"/>`)
    out.push(`<text x="${f(x)}" y="${f(frame.t - 10)}" class="ct nm" text-anchor="middle">${esc(lbl)}</text>`)
  })
  const leftLabels = []
  const rightLabels = []
  series.forEach((s, k) => {
    const color = tokens.chart[k % tokens.chart.length]
    const coords = s.values.slice(0, cols).map((v, i) => [sx(i), sy(v)])
    out.push(`<path d="M${coords.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`)
    coords.forEach(([x, y]) => out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="3.2" fill="${color}"/>`))
    const first = s.values[0]
    const last = s.values[cols - 1]
    leftLabels.push({ y: coords[0][1], color, text: `${s.name}  ${fmt(first, spec.unit ?? '')}` })
    rightLabels.push({ y: coords[cols - 1][1], color, text: `${fmt(last, spec.unit ?? '')}  ${s.name}` })
  })
  for (const item of deOverlap(leftLabels, 14, frame.t, frame.b)) {
    out.push(`<text x="${f(frame.l - 10)}" y="${f(item.yPos + 3.5)}" class="ct" text-anchor="end" style="fill:${item.color}">${esc(item.text)}</text>`)
  }
  for (const item of deOverlap(rightLabels, 14, frame.t, frame.b)) {
    out.push(`<text x="${f(frame.r + 10)}" y="${f(item.yPos + 3.5)}" class="ct" text-anchor="start" style="fill:${item.color}">${esc(item.text)}</text>`)
  }
  return out.join('')
}

function comboChart(spec, tokens, W, H) {
  const { labels, series } = normalize(spec)
  const implicit = series.every(s => s.type == null)
  const plots = series.map((s, i) => {
    const type = s.type ?? (implicit && i ? 'line' : 'bar')
    const axis = s.axis ?? (type === 'line' && spec.unit2 !== undefined ? 'right' : 'left')
    if (!['bar', 'line'].includes(type) || !['left', 'right'].includes(axis)) {
      throw new Error('combo series must use type bar or line and axis left or right')
    }
    return { ...s, type, axis, color: tokens.chart[i % tokens.chart.length] }
  })
  const barSeries = plots.filter(s => s.type === 'bar')
  const lineSeries = plots.filter(s => s.type === 'line')
  const leftDomain = plots.filter(s => s.axis === 'left').flatMap(s => s.values)
  const rightDomain = plots.filter(s => s.axis === 'right').flatMap(s => s.values)
  const dual = rightDomain.length > 0
  if (barSeries.some(s => s.axis === 'right')) rightDomain.push(0)
  const L = niceTicks(Math.min(0, ...leftDomain), Math.max(0, ...leftDomain))
  const R = dual ? niceTicks(Math.min(...rightDomain), Math.max(...rightDomain)) : L
  const legendH = series.length > 1 ? 22 : 0
  const yLblH = spec.y_label ? 12 : 0
  const xLblH = spec.x_label ? 12 : 0
  const frame = { l: 48, r: dual ? W - 46 : W - 12, t: 12 + legendH + yLblH, b: H - 24 - xLblH }
  const sL = v => frame.b - ((v - L.lo) / ((L.hi - L.lo) || 1)) * (frame.b - frame.t)
  const sR = v => frame.b - ((v - R.lo) / ((R.hi - R.lo) || 1)) * (frame.b - frame.t)
  const band = (frame.r - frame.l) / labels.length
  const out = [
    legend(series, tokens.chart, frame.l, 12, W - frame.l - 12),
    yAxis(frame, sL, L.ticks, spec.unit ?? '', tokens),
    referenceLines(spec, frame, sL, tokens),
    axisLabels(spec, frame, W, H),
  ]
  if (dual) {
    const tickText = tickLabels(R.ticks, spec.unit2 ?? '')
    R.ticks.forEach((tk, i) => {
      out.push(`<text x="${f(frame.r + 7)}" y="${f(sR(tk) + 3.5)}" class="ct mu" text-anchor="start">${esc(tickText[i])}</text>`)
    })
  }
  const inner = band * 0.68
  const bw = inner / Math.max(1, barSeries.length)
  labels.forEach((lbl, i) => {
    const x0 = frame.l + i * band
    barSeries.forEach((s, k) => {
      const v = s.values[i]
      const sy = s.axis === 'right' ? sR : sL
      const y = sy(Math.max(v, 0))
      const h = Math.abs(sy(v) - sy(0))
      const bx = x0 + (band - inner) / 2 + k * bw + 0.6
      out.push(`<rect x="${f(bx)}" y="${f(y)}" width="${f(Math.max(1, bw - 1.2))}" height="${f(h)}" rx="1.5" fill="${s.color}" opacity="0.86"/>`)
    })
    out.push(`<text x="${f(x0 + band / 2)}" y="${f(frame.b + 15)}" class="ct mu" text-anchor="middle">${esc(lbl)}</text>`)
  })
  lineSeries.forEach(s => {
    const color = s.color
    const sy = s.axis === 'right' ? sR : sL
    const pts = s.values.map((v, i) => [frame.l + (i + 0.5) * band, sy(v)])
    const d = spec.smooth ? smoothOpen(pts) : 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')
    out.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`)
    for (const [px, py] of pts) {
      out.push(`<circle cx="${f(px)}" cy="${f(py)}" r="2.8" fill="${tokens.paper}" stroke="${color}" stroke-width="1.6"/>`)
    }
  })
  return out.join('')
}

function gaugeChart(spec, tokens, W) {
  const items = Array.isArray(spec.items) && spec.items.length
    ? spec.items
    : (typeof spec.value === 'number' ? [spec] : [])
  if (!items.length) throw new Error('gauge chart needs "value" or non-empty "items" [{label, value, max}]')
  const cols = Math.min(4, items.length)
  const rows = Math.ceil(items.length / cols)
  const cellW = W / cols
  const cellH = cols === 1 ? 155 : 132
  const H = rows * cellH
  const out = []
  items.forEach((it, i) => {
    const val = it?.value
    if (!Number.isFinite(val)) throw new Error('gauge item requires numeric "value"')
    const min = it.min ?? spec.min ?? 0
    const max = it.max ?? spec.max ?? 100
    if (![min, max, max - min].every(Number.isFinite) || min >= max) throw new Error('gauge needs finite min < max')
    if (val < min || val > max || (it.target != null && (!Number.isFinite(it.target) || it.target < min || it.target > max))) {
      throw new Error('gauge value and target must be between min and max')
    }
    const angle = value => Math.PI * (1 + (value - min) / (max - min))
    const col = i % cols
    const row = Math.floor(i / cols)
    const cx = col * cellW + cellW / 2
    const cy = row * cellH + cellH * 0.7
    const R = Math.min(cellW * 0.37, cellH * 0.52)
    const strokeW = Math.max(8, Math.min(14, R * 0.24))
    const pt = (a, r = R) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
    const [sx, sy] = pt(Math.PI)
    const [ex, ey] = pt(0)
    const color = tokens.chart[i % tokens.chart.length]
    out.push(`<path d="M${f(sx)} ${f(sy)}A${f(R)} ${f(R)} 0 0 1 ${f(ex)} ${f(ey)}" fill="none" stroke="${tokens.panel2}" stroke-width="${f(strokeW)}" stroke-linecap="round"/>`)
    const zones = it.zones ?? spec.zones ?? []
    if (!Array.isArray(zones)) throw new Error('gauge zones must be an array')
    let start = min
    for (const zone of zones) {
      if (!Number.isFinite(zone?.to) || zone.to <= start || zone.to > max) {
        throw new Error('gauge zone endpoints must increase from min to max')
      }
      const radius = R + strokeW / 2 + 4
      const [x1, y1] = pt(angle(start), radius)
      const [x2, y2] = pt(angle(zone.to), radius)
      const stroke = ['accent', 'accent2', 'accent3'].includes(zone.kind) ? tokens[zone.kind] : tokens.ink3
      out.push(`<path d="M${f(x1)} ${f(y1)}A${f(radius)} ${f(radius)} 0 0 1 ${f(x2)} ${f(y2)}" fill="none" stroke="${stroke}" stroke-width="3"/>`)
      start = zone.to
    }
    if (val > min) {
      const [vx, vy] = pt(angle(val))
      out.push(`<path d="M${f(sx)} ${f(sy)}A${f(R)} ${f(R)} 0 0 1 ${f(vx)} ${f(vy)}" fill="none" stroke="${color}" stroke-width="${f(strokeW)}" stroke-linecap="round"/>`)
    }
    if (typeof it.target === 'number' && Number.isFinite(it.target)) {
      const ta = angle(it.target)
      const rIn = R - strokeW * 0.72
      const rOut = R + strokeW * 0.72
      out.push(`<line x1="${f(cx + rIn * Math.cos(ta))}" y1="${f(cy + rIn * Math.sin(ta))}" x2="${f(cx + rOut * Math.cos(ta))}" y2="${f(cy + rOut * Math.sin(ta))}" stroke="${tokens.ink}" stroke-width="1.6"/>`)
    }
    const unit = it.unit ?? spec.unit ?? '%'
    out.push(`<text x="${f(cx)}" y="${f(cy - 6)}" class="ct big" text-anchor="middle" style="font-size:${cols > 2 ? 16 : 20}px">${esc(fmt(val, unit))}</text>`)
    if (it.label) out.push(`<text x="${f(cx)}" y="${f(cy + 16)}" class="ct" text-anchor="middle">${esc(it.label)}</text>`)
  })
  return { markup: out.join(''), H }
}

function bulletChart(spec, tokens, W) {
  const items = spec.items
  if (!Array.isArray(items) || items.length === 0) throw new Error('bullet chart needs a non-empty "items" array')
  if (items.some(it => !Number.isFinite(it?.value) || it.value < 0 ||
      (it.target != null && (!Number.isFinite(it.target) || it.target < 0)))) {
    throw new Error('bullet items require non-negative numeric value and target')
  }
  const longest = Math.max(...items.map(it => textWidth(it.label ?? '')))
  const left = Math.min(W * 0.34, Math.max(76, longest + 14))
  const right = W - 48
  const rowH = 32
  const H = items.length * rowH + 14
  const out = []
  items.forEach((it, i) => {
    const val = it.value
    if (it.ranges != null && (!Array.isArray(it.ranges) || it.ranges.some(v => !Number.isFinite(v) || v < 0))) {
      throw new Error('bullet ranges must be an array of non-negative numbers')
    }
    const ranges = it.ranges?.length ? [...it.ranges].sort((a, b) => a - b) : null
    const extent = Math.max(val, it.target ?? 0, ranges?.at(-1) ?? 0)
    const max = it.max ?? ((ranges ? extent : extent * 1.2) || 100)
    if (!Number.isFinite(max) || max <= 0 || max < extent) throw new Error('bullet max must be positive and cover values, target and ranges')
    const sx = v => left + (Math.max(0, Math.min(max, v)) / max) * (right - left)
    const y = i * rowH + 6
    const bandH = 18
    out.push(`<text x="${f(left - 8)}" y="${f(y + 12.5)}" class="ct" text-anchor="end">${esc(it.label ?? '')}</text>`)
    const bands = ranges ?? [max * 0.5, max * 0.78, max]
    const shades = [0.22, 0.14, 0.08]
    for (let b = bands.length - 1; b >= 0; b -= 1) {
      const fill = mix(tokens.paper, tokens.ink, shades[Math.min(b, shades.length - 1)])
      out.push(`<rect x="${f(left)}" y="${f(y)}" width="${f(Math.max(1, sx(bands[b]) - left))}" height="${bandH}" rx="1.5" fill="${fill}"/>`)
    }
    out.push(`<rect x="${f(left)}" y="${f(y + 5)}" width="${f(Math.max(1.5, sx(val) - left))}" height="${bandH - 10}" rx="1.2" fill="${tokens.chart[0]}"/>`)
    if (typeof it.target === 'number' && Number.isFinite(it.target)) {
      const tx = sx(it.target)
      out.push(`<line x1="${f(tx)}" x2="${f(tx)}" y1="${f(y + 1.5)}" y2="${f(y + bandH - 1.5)}" stroke="${tokens.chart[1]}" stroke-width="2.2"/>`)
    }
    const unit = it.unit ?? spec.unit ?? ''
    out.push(`<text x="${f(right + 6)}" y="${f(y + 12.5)}" class="ct nm" text-anchor="start">${esc(fmt(val, unit))}</text>`)
  })
  return { markup: out.join(''), H }
}

function bubbleChart(spec, tokens, W, H) {
  const groups = spec.series ?? [{ name: spec.name ?? '', points: spec.points }]
  if (!Array.isArray(groups) || !groups.length) throw new Error('bubble chart needs a non-empty series array')
  const parsePt = p => Array.isArray(p) ? { x: p[0], y: p[1], r: p[2] ?? 10, label: p[3] ?? '' } : { x: p.x, y: p.y, r: p.r ?? p.size ?? 10, label: p.label ?? '' }
  const parsed = groups.map(g => {
    if (!Array.isArray(g?.points) || !g.points.length || g.points.some(p => p == null)) throw new Error('bubble chart needs "points" [{x, y, r, label}] or [[x, y, r]]')
    return { name: g.name ?? '', points: g.points.map(parsePt) }
  })
  const all = parsed.flatMap(g => g.points)
  if (all.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.r) || p.r < 0)) {
    throw new Error('bubble points require numeric x, y and non-negative r')
  }
  const X = niceTicks(Math.min(...all.map(p => p.x)), Math.max(...all.map(p => p.x)))
  const Y = niceTicks(Math.min(...all.map(p => p.y)), Math.max(...all.map(p => p.y)))
  const maxR = Math.max(...all.map(p => Math.abs(p.r)), 1)
  const legendH = parsed.length > 1 ? 22 : 0
  const yLblH = spec.y_label ? 12 : 0
  const xLblH = spec.x_label ? 12 : 0
  const sr = r => 5 + Math.sqrt(Math.max(0, r) / maxR) * 16
  const pad = sr(maxR) + 1
  const frame = { l: 48, r: W - 4, t: 10 + legendH + yLblH, b: H - 26 - xLblH }
  const sx = v => frame.l + pad + (v - X.lo) / (X.hi - X.lo) * (frame.r - frame.l - 2 * pad)
  const sy = v => frame.b - pad - (v - Y.lo) / (Y.hi - Y.lo) * (frame.b - frame.t - 2 * pad)
  const out = [
    legend(parsed, tokens.chart, frame.l, 12, W - frame.l),
    yAxis(frame, sy, Y.ticks, spec.unit ?? '', tokens),
    referenceLines(spec, frame, sy, tokens),
    axisLabels(spec, frame, W, H),
  ]
  const xTicks = tickLabels(X.ticks)
  X.ticks.forEach((t, i) => out.push(`<text x="${f(sx(t))}" y="${f(frame.b + 15)}" class="ct mu" text-anchor="middle">${esc(xTicks[i])}</text>`))
  parsed.forEach((g, k) => {
    const color = tokens.chart[k % tokens.chart.length]
    for (const p of g.points) {
      const cx = sx(p.x)
      const cy = sy(p.y)
      const r = sr(p.r)
      out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${color}" fill-opacity="0.34" stroke="${color}" stroke-width="1.4"/>`)
      if (p.label) {
        out.push(`<text x="${f(cx)}" y="${f(cy + 3.2)}" class="ct" text-anchor="middle" style="font-size:9px;paint-order:stroke;stroke:${tokens.paper};stroke-width:2.5px">${esc(p.label)}</text>`)
      }
    }
  })
  return out.join('')
}

function funnelChart(spec, tokens, W) {
  const { labels, series } = normalize(spec.stages && !spec.data && !spec.series ? { ...spec, data: spec.stages } : spec)
  const vals = series[0].values
  if (!vals[0] || vals.some(v => v < 0)) throw new Error('funnel needs non-negative values and a positive first stage')
  const maxVal = Math.max(...vals)
  const n = labels.length
  const rowH = 34
  const gap = 3
  const H = n * rowH + 10
  const maxBarW = W * 0.56
  const cx = W * 0.44
  const out = []
  vals.forEach((v, i) => {
    const wTop = Math.max(26, (Math.max(0, v) / maxVal) * maxBarW)
    const nextV = i < n - 1 ? Math.max(0, vals[i + 1]) : Math.max(0, v) * 0.82
    const wBot = Math.max(22, (nextV / maxVal) * maxBarW)
    const y0 = 4 + i * rowH
    const y1 = y0 + rowH - gap
    const fill = mix(tokens.accent, tokens.accent2, n > 1 ? (i / (n - 1)) * 0.72 : 0)
    const textFill = inkOn(fill, '#15151a', '#faf7f0')
    const poly = `${f(cx - wTop / 2)},${f(y0)} ${f(cx + wTop / 2)},${f(y0)} ${f(cx + wBot / 2)},${f(y1)} ${f(cx - wBot / 2)},${f(y1)}`
    out.push(`<polygon points="${poly}" fill="${fill}"/>`)
    out.push(`<text x="${f(cx)}" y="${f((y0 + y1) / 2 + 3.5)}" class="ct" text-anchor="middle" style="fill:${textFill};font-weight:600">${esc(labels[i])}</text>`)
    const rx = cx + Math.max(wTop, wBot) / 2 + 12
    const pct = i === 0 ? '100%' : `${+((v / (vals[0] || 1)) * 100).toFixed(1)}%`
    const stepPct = i > 0 && vals[i - 1] > 0 ? ` · ${+((v / vals[i - 1]) * 100).toFixed(0)}%` : ''
    out.push(`<text x="${f(rx)}" y="${f((y0 + y1) / 2 + 3.5)}" class="ct nm" text-anchor="start">${esc(fmt(v, spec.unit ?? ''))}<tspan class="mu" style="font-weight:400">  (${pct}${stepPct})</tspan></text>`)
  })
  return { markup: out.join(''), H }
}

// A five-number summary and an asymmetric error interval share the same
// capped whiskers. The author supplies the statistics and defines their meaning.
function intervalChart(spec, tokens, W, H) {
  const box = spec.type === 'boxplot'
  const fields = box ? ['min', 'q1', 'median', 'q3', 'max'] : ['low', 'value', 'high']
  const items = spec.items
  if (!Array.isArray(items) || !items.length) throw new Error(`${spec.type} needs non-empty "items" with ${fields.join(', ')}`)
  const labels = items.map((it, i) => it?.label ?? String(i + 1))
  checkLabels(labels, items.length)
  let min = Infinity
  let max = -Infinity
  for (const [i, item] of items.entries()) {
    const values = fields.map(key => item?.[key])
    checkValues(values, `${spec.type} item ${i + 1} (${fields.join(', ')})`)
    if (values.some((v, j) => j && v < values[j - 1])) {
      throw new Error(`${spec.type} item ${i + 1} must be in order: ${fields.join(' <= ')}`)
    }
    min = Math.min(min, values[0])
    max = Math.max(max, values.at(-1))
  }
  const { lo, hi, ticks } = niceTicks(min, max)
  const unit = spec.unit ?? ''
  const left = Math.max(48, ...tickLabels(ticks, unit).map(v => textWidth(v) + 12))
  const frame = { l: left, r: W - 8, t: spec.y_label ? 30 : 12, b: H - (spec.x_label ? 36 : 24) }
  const sy = v => frame.b - (v - lo) / (hi - lo) * (frame.b - frame.t)
  const band = (frame.r - frame.l) / items.length
  if (band < 12 || labels.some(l => textWidth(l) > band - 2)) {
    throw new Error(`${spec.type} labels do not fit; shorten labels or use fewer items`)
  }
  const width = Math.min(60, band * 0.54)
  const cap = Math.min(14, width / 3)
  const out = [yAxis(frame, sy, ticks, unit, tokens), referenceLines(spec, frame, sy, tokens), axisLabels(spec, frame, W, H)]
  items.forEach((item, i) => {
    const x = frame.l + (i + 0.5) * band
    const top = sy(box ? item.max : item.high)
    const bottom = sy(box ? item.min : item.low)
    const center = sy(box ? item.median : item.value)
    const color = tokens.chart[spec.highlight === labels[i] || spec.highlight === i ? 1 : 0]
    const title = fields.map(key => key + '=' + item[key] + unit).join(', ')
    out.push(`<g><title>${esc(labels[i])}: ${esc(title)}</title>`)
    const whiskers = `M${f(x)} ${f(top)}V${f(box ? sy(item.q3) : center)}M${f(x)} ${f(bottom)}V${f(box ? sy(item.q1) : center)}`
    const caps = [top, bottom].map(y => `M${f(x - cap)} ${f(y)}H${f(x + cap)}`).join('')
    out.push(`<path d="${whiskers}${caps}" stroke="${color}" stroke-width="1.6" fill="none"/>`)
    if (box) {
      out.push(`<rect x="${f(x - width / 2)}" y="${f(sy(item.q3))}" width="${f(width)}" height="${f(sy(item.q1) - sy(item.q3))}" fill="${color}" fill-opacity=".18" stroke="${color}" stroke-width="1.5"/>`)
      out.push(`<path d="M${f(x - width / 2)} ${f(center)}H${f(x + width / 2)}" stroke="${tokens.ink}" stroke-width="2.5"/>`)
    } else {
      out.push(`<circle cx="${f(x)}" cy="${f(center)}" r="4.5" fill="${color}" stroke="${tokens.paper}" stroke-width="1.2"/>`)
    }
    out.push(`<text x="${f(x)}" y="${f(frame.b + 15)}" class="ct mu" text-anchor="middle">${esc(labels[i])}</text></g>`)
  })
  return out.join('')
}

function histogramChart(spec, tokens, W, H) {
  const values = spec.values
  checkValues(values, 'histogram')
  // Avoid spreading arbitrarily many samples into a function call.
  let min = Infinity
  let max = -Infinity
  for (const v of values) {
    min = Math.min(min, v)
    max = Math.max(max, v)
  }
  const bins = spec.bins ?? (min === max ? 1 : Math.min(40, Math.ceil(Math.sqrt(values.length))))
  if (!Number.isInteger(bins) || bins < 1 || bins > 40) throw new Error('histogram bins must be an integer from 1 to 40')
  if (min === max) { min -= 0.5; max += 0.5 }
  // Round internal boundaries to avoid e.g. 0.30000000000000004
  // moving a sample of 0.3 into the bin to its left.
  const edges = Array.from({ length: bins + 1 }, (_, i) =>
    i === 0 ? min : i === bins ? max : +(min + (max - min) * (i / bins)).toPrecision(15))
  if (!Number.isFinite(max - min) || edges.some((edge, i) => i && edge <= edges[i - 1])) {
    throw new Error('histogram bin edges exceed numeric precision; rescale the input')
  }
  const counts = Array(bins).fill(0)
  for (const v of values) {
    let i = 0
    while (i + 1 < bins && v >= edges[i + 1]) i++
    counts[i]++
  }
  const peak = Math.max(...counts)
  const { ticks, hi } = peak <= 5 ? { ticks: Array.from({ length: peak + 1 }, (_, i) => i), hi: peak } : niceTicks(0, peak)
  const frame = { l: 48, r: W - 28, t: spec.y_label ? 34 : 16, b: H - (spec.x_label ? 36 : 24) }
  const sy = v => frame.b - (v / hi) * (frame.b - frame.t)
  const band = (frame.r - frame.l) / bins
  const out = [yAxis(frame, sy, ticks, '', tokens), axisLabels(spec, frame, W, H)]
  counts.forEach((count, i) => {
    const x = frame.l + i * band
    const y = sy(count)
    const fill = tokens.chart[spec.highlight === i || (spec.highlight === 'max' && count === peak) ? 1 : 0]
    out.push(`<g><title>[${edges[i]}, ${edges[i + 1]}${i + 1 === bins ? ']' : ')'}: ${count}</title>`)
    out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(band)}" height="${f(frame.b - y)}" fill="${fill}" stroke="${tokens.paper}" stroke-width="0.7"/>`)
    if (spec.show_values !== false && band > textWidth(peak) + 4) {
      out.push(`<text x="${f(x + band / 2)}" y="${f(y - 4)}" class="ct nm" text-anchor="middle">${count}</text>`)
    }
    out.push('</g>')
  })
  const labels = tickLabels(edges)
  const stride = Math.ceil((Math.max(...labels.map(label => textWidth(label))) + 12) / band)
  labels.forEach((label, i) => {
    const x = frame.l + i * band
    if (i === bins || (i % stride === 0 && bins - i >= stride) || i === 0) {
      out.push(`<text class="ct mu" text-anchor="middle" x="${f(x)}" y="${f(frame.b + 15)}">${esc(label)}</text>`)
    }
  })
  return out.join('')
}

function treemapChart(spec, tokens, W, H) {
  const raw = Array.isArray(spec.items)
    ? spec.items
    : Array.isArray(spec.data)
      ? spec.data
      : Array.isArray(spec.values)
        ? spec.values.map((v, i) => ({ label: spec.x?.[i] ?? String(i + 1), value: v }))
        : null
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('treemap chart needs non-empty "items" [{label, value}]')
  const items = raw.map((it, i) => {
    const val = Number(it?.value)
    if (!Number.isFinite(val) || val <= 0) throw new Error('treemap items require positive numeric "value"')
    return { label: String(it.label ?? i + 1), value: val, group: it.group ? String(it.group) : null }
  }).sort((a, b) => b.value - a.value)
  const total = items.reduce((s, it) => s + it.value, 0)
  const groups = [...new Set(items.map(it => it.group).filter(Boolean))]
  const pad = 6
  const rects = []

  // Binary slice-and-dice balanced subdivision (clean, deterministic aspect ratios).
  const split = (list, x, y, w, h) => {
    if (list.length === 0 || w <= 0 || h <= 0) return
    if (list.length === 1) {
      rects.push({ item: list[0], x, y, w, h })
      return
    }
    const sum = list.reduce((s, it) => s + it.value, 0)
    let acc = 0
    let cut = 1
    for (let i = 0; i < list.length - 1; i += 1) {
      acc += list[i].value
      if (acc >= sum / 2) { cut = i + 1; break }
    }
    const left = list.slice(0, cut)
    const right = list.slice(cut)
    const ratio = left.reduce((s, it) => s + it.value, 0) / sum
    if (w >= h) {
      const lw = w * ratio
      split(left, x, y, lw, h)
      split(right, x + lw, y, w - lw, h)
    } else {
      const lh = h * ratio
      split(left, x, y, w, lh)
      split(right, x, y + lh, w, h - lh)
    }
  }
  split(items, pad, pad, W - pad * 2, H - pad * 2)

  const out = []
  rects.forEach(({ item, x, y, w, h }, i) => {
    const colorIdx = item.group ? groups.indexOf(item.group) : i
    const baseColor = tokens.chart[(colorIdx >= 0 ? colorIdx : i) % tokens.chart.length]
    const fill = item.group ? mix(baseColor, tokens.paper, (i % 3) * 0.14) : baseColor
    const fg = inkOn(fill, '#141418', '#fdfaf3')
    const pct = `${+((item.value / total) * 100).toFixed(1)}%`
    const valStr = fmt(item.value, spec.unit ?? '')
    out.push(`<g><title>${esc(item.label)}: ${esc(valStr)} (${pct})</title>`)
    out.push(`<rect x="${f(x + 1)}" y="${f(y + 1)}" width="${f(Math.max(1, w - 2))}" height="${f(Math.max(1, h - 2))}" rx="3" fill="${fill}"/>`)
    if (w > 44 && h > 22) {
      const maxChars = Math.max(3, Math.floor((w - 12) / 6.5))
      const lbl = [...item.label].length > maxChars ? [...item.label].slice(0, maxChars - 1).join('') + '…' : item.label
      out.push(`<text x="${f(x + 7)}" y="${f(y + 15)}" class="ct" style="fill:${fg};font-weight:620">${esc(lbl)}</text>`)
      if (h > 34) {
        out.push(`<text x="${f(x + 7)}" y="${f(y + 28)}" class="ct" style="fill:${fg};opacity:.86;font-size:8.6px">${esc(valStr)} · ${pct}</text>`)
      }
    }
    out.push('</g>')
  })
  return out.join('')
}

function sankeyChart(spec, tokens, W, H) {
  const rawLinks = spec.links
  if (!Array.isArray(rawLinks) || rawLinks.length === 0) throw new Error('sankey chart needs non-empty "links" [{from, to, value}]')
  const nodeMap = new Map()
  const ensureNode = id => {
    const key = String(id)
    if (!nodeMap.has(key)) nodeMap.set(key, { id: key, label: key, inSum: 0, outSum: 0, col: 0, inLinks: [], outLinks: [] })
    return nodeMap.get(key)
  }
  if (Array.isArray(spec.nodes)) {
    for (const n of spec.nodes) {
      const obj = ensureNode(typeof n === 'string' ? n : n.id)
      if (typeof n === 'object' && n.label) obj.label = String(n.label)
    }
  }
  const links = rawLinks.map(l => {
    const value = Number(l?.value)
    if (!Number.isFinite(value) || value <= 0) throw new Error('sankey links require positive numeric "value"')
    const src = ensureNode(l.from)
    const dst = ensureNode(l.to)
    const link = { from: src.id, to: dst.id, value }
    src.outSum += value
    dst.inSum += value
    src.outLinks.push(link)
    dst.inLinks.push(link)
    return link
  })
  const nodes = [...nodeMap.values()]
  // Longest-path column assignment with cycle guard.
  const indeg = new Map(nodes.map(n => [n.id, n.inLinks.length]))
  const q = nodes.filter(n => indeg.get(n.id) === 0).map(n => n.id)
  const seen = new Set()
  while (q.length > 0) {
    const id = q.shift()
    seen.add(id)
    const cur = nodeMap.get(id)
    for (const l of cur.outLinks) {
      const nxt = nodeMap.get(l.to)
      nxt.col = Math.max(nxt.col, cur.col + 1)
      indeg.set(nxt.id, indeg.get(nxt.id) - 1)
      if (indeg.get(nxt.id) === 0) q.push(nxt.id)
    }
  }
  const maxCol = Math.max(1, ...nodes.map(n => n.col))
  const cols = Array.from({ length: maxCol + 1 }, () => [])
  for (const n of nodes) {
    n.total = Math.max(n.inSum, n.outSum)
    cols[n.col].push(n)
  }
  const padX = 14
  const padY = 16
  const nodeW = 12
  const nodeGap = 12
  const availH = H - padY * 2
  const maxColSum = Math.max(...cols.map(c => c.reduce((s, n) => s + n.total, 0)))
  const maxColNodes = Math.max(...cols.map(c => c.length))
  const pxPerUnit = Math.max(0.01, (availH - Math.max(0, maxColNodes - 1) * nodeGap) / (maxColSum || 1))
  const colSpan = (W - padX * 2 - nodeW) / maxCol

  cols.forEach((col, cIdx) => {
    const colH = col.reduce((s, n) => s + Math.max(8, n.total * pxPerUnit), 0) + Math.max(0, col.length - 1) * nodeGap
    let y = padY + Math.max(0, (availH - colH) / 2)
    col.forEach((n, idx) => {
      n.x = padX + cIdx * colSpan
      n.y = y
      n.h = Math.max(8, n.total * pxPerUnit)
      n.outOff = 0
      n.inOff = 0
      n.color = tokens.chart[(cIdx * 2 + idx) % tokens.chart.length]
      y += n.h + nodeGap
    })
  })

  const out = []
  for (const l of links) {
    const src = nodeMap.get(l.from)
    const dst = nodeMap.get(l.to)
    const h = Math.max(1.5, l.value * pxPerUnit)
    const y0 = src.y + src.outOff + h / 2
    const y1 = dst.y + dst.inOff + h / 2
    src.outOff += h
    dst.inOff += h
    const x0 = src.x + nodeW
    const x1 = dst.x
    const mx = (x0 + x1) / 2
    out.push(`<path d="M${f(x0)} ${f(y0)}C${f(mx)} ${f(y0)} ${f(mx)} ${f(y1)} ${f(x1)} ${f(y1)}" fill="none" stroke="${src.color}" stroke-width="${f(h)}" opacity="0.34"><title>${esc(src.label)} → ${esc(dst.label)}: ${esc(fmt(l.value, spec.unit ?? ''))}</title></path>`)
  }
  for (const n of nodes) {
    out.push(`<rect x="${f(n.x)}" y="${f(n.y)}" width="${nodeW}" height="${f(n.h)}" rx="2" fill="${n.color}"/>`)
    const onRight = n.col < maxCol
    const lx = onRight ? n.x + nodeW + 5 : n.x - 5
    const anchor = onRight ? 'start' : 'end'
    out.push(`<text x="${f(lx)}" y="${f(n.y + n.h / 2 + 3)}" class="ct" text-anchor="${anchor}" style="paint-order:stroke;stroke:${tokens.paper};stroke-width:3px">${esc(n.label)} <tspan class="mu">${esc(fmt(n.total, spec.unit ?? ''))}</tspan></text>`)
  }
  return out.join('')
}

function dumbbellChart(spec, tokens, W) {
  let items = spec.items
  let names = Array.isArray(spec.names) && spec.names.length >= 2 ? spec.names : ['Start', 'End']
  if (!items && Array.isArray(spec.series) && spec.series.length >= 2) {
    const labels = spec.x ?? spec.series[0].values.map((_, i) => String(i + 1))
    items = labels.map((label, i) => ({ label, start: spec.series[0].values[i], end: spec.series[1].values[i] }))
    names = [spec.series[0].name || 'Start', spec.series[1].name || 'End']
  }
  if (!Array.isArray(items) || items.length === 0) throw new Error('dumbbell chart needs non-empty "items" [{label, start, end}]')
  for (const it of items) {
    if (!Number.isFinite(it?.start) || !Number.isFinite(it?.end)) throw new Error('dumbbell items require numeric "start" and "end"')
  }
  const labels = items.map((it, i) => String(it.label ?? i + 1))
  const left = Math.min(W * 0.34, Math.max(...labels.map(l => textWidth(l))) + 14)
  const right = W - 56
  const top = 26
  const rowH = 26
  const H = top + items.length * rowH + 24
  const vals = items.flatMap(it => [it.start, it.end])
  const { ticks, lo, hi } = niceTicks(Math.min(...vals), Math.max(...vals), 4)
  const sx = v => left + ((v - lo) / (hi - lo)) * (right - left)
  const unit = spec.unit ?? ''
  const out = [
    `<circle cx="${f(left + 5)}" cy="10" r="4" fill="${tokens.paper}" stroke="${tokens.chart[2]}" stroke-width="1.8"/><text x="${f(left + 14)}" y="13.5" class="ct">${esc(names[0])}</text>`,
    `<circle cx="${f(left + 26 + textWidth(names[0]))}" cy="10" r="4" fill="${tokens.chart[0]}"/><text x="${f(left + 35 + textWidth(names[0]))}" y="13.5" class="ct">${esc(names[1])}</text>`,
  ]
  const tLabels = tickLabels(ticks, unit)
  ticks.forEach((t, i) => {
    const x = sx(t)
    out.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${top}" y2="${f(H - 22)}" stroke="${tokens.rule}" stroke-width="0.6"/>`)
    out.push(`<text x="${f(x)}" y="${f(H - 8)}" class="ct mu" text-anchor="middle">${esc(tLabels[i])}</text>`)
  })
  items.forEach((it, i) => {
    const y = top + i * rowH + rowH / 2
    const x1 = sx(it.start)
    const x2 = sx(it.end)
    const diff = it.end - it.start
    const color = diff >= 0 ? tokens.chart[0] : tokens.chart[1]
    out.push(`<text x="${f(left - 8)}" y="${f(y + 3.5)}" class="ct" text-anchor="end">${esc(labels[i])}</text>`)
    out.push(`<line x1="${f(x1)}" y1="${f(y)}" x2="${f(x2)}" y2="${f(y)}" stroke="${color}" stroke-width="2.2" opacity="0.72"/>`)
    out.push(`<circle cx="${f(x1)}" cy="${f(y)}" r="4.2" fill="${tokens.paper}" stroke="${tokens.chart[2]}" stroke-width="1.8"/>`)
    out.push(`<circle cx="${f(x2)}" cy="${f(y)}" r="4.5" fill="${color}"/>`)
    const deltaText = `${diff >= 0 ? '+' : ''}${fmt(diff, unit)}`
    out.push(`<text x="${f(W - 4)}" y="${f(y + 3.5)}" class="ct nm" text-anchor="end" style="fill:${color}">${esc(deltaText)}</text>`)
  })
  return { markup: out.join(''), H }
}

function divergingChart(spec, tokens, W) {
  const { labels, series } = normalize(spec)
  const left = Math.min(W * 0.34, Math.max(...labels.map(l => textWidth(l))) + 14)
  const right = W - 18
  const top = series.length > 1 ? 26 : 10
  const rowH = 26
  const H = top + labels.length * rowH + 24
  const negTotals = labels.map((_, i) => series.reduce((s, sr) => s + Math.min(0, sr.values[i]), 0))
  const posTotals = labels.map((_, i) => series.reduce((s, sr) => s + Math.max(0, sr.values[i]), 0))
  const { ticks, lo, hi } = niceTicks(Math.min(0, ...negTotals), Math.max(0, ...posTotals), 4)
  const sx = v => left + ((v - lo) / (hi - lo)) * (right - left)
  const zeroX = sx(0)
  const unit = spec.unit ?? ''
  const out = [legend(series, tokens.chart, left, 12, W - left)]
  const tLabels = tickLabels(ticks, unit)
  ticks.forEach((t, i) => {
    const x = sx(t)
    out.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${top}" y2="${f(H - 22)}" stroke="${t === 0 ? tokens.ink3 : tokens.rule}" stroke-width="${t === 0 ? 1 : 0.6}"/>`)
    out.push(`<text x="${f(x)}" y="${f(H - 8)}" class="ct mu" text-anchor="middle">${esc(tLabels[i])}</text>`)
  })
  labels.forEach((label, i) => {
    const y = top + i * rowH + 4
    out.push(`<text x="${f(left - 8)}" y="${f(y + 12)}" class="ct" text-anchor="end">${esc(label)}</text>`)
    let posAcc = 0
    let negAcc = 0
    series.forEach((sr, k) => {
      const v = sr.values[i]
      if (v === 0) return
      const start = v > 0 ? posAcc : negAcc
      const end = start + v
      const x1 = sx(Math.min(start, end))
      const x2 = sx(Math.max(start, end))
      out.push(`<rect x="${f(x1)}" y="${f(y)}" width="${f(Math.max(1, x2 - x1))}" height="16" rx="1.5" fill="${tokens.chart[k % tokens.chart.length]}"/>`)
      if (v > 0) posAcc = end
      else negAcc = end
    })
  })
  return { markup: out.join(''), H }
}

function kdeChart(spec, tokens, W, H) {
  const groups = Array.isArray(spec.series) && spec.series.length > 0
    ? spec.series.map((s, i) => ({ name: s.name ?? String(i + 1), values: s.values }))
    : [{ name: spec.name ?? '', values: spec.values }]
  for (const g of groups) checkValues(g.values, `kde series "${g.name}"`)
  const all = groups.flatMap(g => g.values)
  let min = Infinity
  let max = -Infinity
  for (const v of all) { min = Math.min(min, v); max = Math.max(max, v) }
  if (min === max) { min -= 1; max += 1 }
  const span = max - min
  const lo = min - span * 0.14
  const hi = max + span * 0.14
  const steps = 80
  const xs = Array.from({ length: steps + 1 }, (_, i) => lo + ((hi - lo) * i) / steps)

  const curves = groups.map(g => {
    const sorted = [...g.values].sort((a, b) => a - b)
    const n = sorted.length
    const mean = sorted.reduce((s, v) => s + v, 0) / n
    const variance = sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, n - 1)
    const std = Math.sqrt(variance)
    const q1 = sorted[Math.floor((n - 1) * 0.25)]
    const q3 = sorted[Math.floor((n - 1) * 0.75)]
    const iqr = q3 - q1
    const sigma = iqr > 0 ? Math.min(std || iqr / 1.34, iqr / 1.34) : (std || span * 0.1)
    const bw = spec.bandwidth && spec.bandwidth > 0 ? spec.bandwidth : Math.max(span * 0.02, 0.9 * sigma * Math.pow(n, -0.2))
    const invNorm = 1 / (n * bw * Math.sqrt(2 * Math.PI))
    const ys = xs.map(x => {
      let sum = 0
      for (const v of sorted) {
        const u = (x - v) / bw
        sum += Math.exp(-0.5 * u * u)
      }
      return sum * invNorm
    })
    const median = sorted[Math.floor(n / 2)]
    return { name: g.name, ys, median }
  })
  const peak = Math.max(...curves.flatMap(c => c.ys), 1e-9)
  const legendH = groups.length > 1 ? 22 : 0
  const frame = { l: 48, r: W - 16, t: 14 + legendH + (spec.y_label ? 12 : 0), b: H - (spec.x_label ? 36 : 24) }
  const sx = v => frame.l + ((v - lo) / (hi - lo)) * (frame.r - frame.l)
  const sy = v => frame.b - (v / (peak * 1.12)) * (frame.b - frame.t)
  const X = niceTicks(lo, hi, 5)
  const out = [
    legend(groups, tokens.chart, frame.l, 12, W - frame.l),
    `<line x1="${frame.l}" x2="${frame.r}" y1="${frame.b}" y2="${frame.b}" stroke="${tokens.ink3}" stroke-width="0.9"/>`,
    axisLabels(spec, frame, W, H),
  ]
  const xLabels = tickLabels(X.ticks, spec.unit ?? '')
  X.ticks.forEach((t, i) => {
    const x = sx(t)
    if (x >= frame.l - 2 && x <= frame.r + 2) {
      out.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${frame.t}" y2="${frame.b}" stroke="${tokens.rule}" stroke-width="0.5"/>`)
      out.push(`<text x="${f(x)}" y="${f(frame.b + 15)}" class="ct mu" text-anchor="middle">${esc(xLabels[i])}</text>`)
    }
  })
  curves.forEach((c, k) => {
    const color = tokens.chart[k % tokens.chart.length]
    const pts = xs.map((x, i) => `${f(sx(x))} ${f(sy(c.ys[i]))}`).join('L')
    out.push(`<path d="M${pts}L${f(frame.r)} ${f(frame.b)}L${f(frame.l)} ${f(frame.b)}Z" fill="${color}" opacity="0.22"/>`)
    out.push(`<path d="M${pts}" fill="none" stroke="${color}" stroke-width="1.8"/>`)
    const mx = sx(c.median)
    out.push(`<line x1="${f(mx)}" x2="${f(mx)}" y1="${frame.t + 4}" y2="${frame.b}" stroke="${color}" stroke-width="1" stroke-dasharray="3 2.5" opacity="0.8"/>`)
  })
  return out.join('')
}

function calendarChart(spec, tokens, W) {
  const raw = Array.isArray(spec.data) ? spec.data : Array.isArray(spec.items) ? spec.items : null
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('calendar chart needs non-empty "data" [{date, value}]')
  const entries = raw.map(d => {
    const ts = Date.parse(String(d?.date ?? ''))
    const val = Number(d?.value)
    if (!Number.isFinite(ts) || !Number.isFinite(val)) throw new Error('calendar entries require valid ISO "date" and numeric "value"')
    return { date: new Date(ts), value: val, raw: String(d.date) }
  }).sort((a, b) => a.date - b.date)

  const first = entries[0].date
  const last = entries[entries.length - 1].date
  const start = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate() - first.getUTCDay()))
  const dayMs = 86400000
  const totalDays = Math.max(7, Math.ceil((last - start) / dayMs) + 1)
  const weeks = Math.max(1, Math.min(54, Math.ceil(totalDays / 7)))
  const byDay = new Map(entries.map(e => [e.date.toISOString().slice(0, 10), e.value]))
  const vals = entries.map(e => e.value)
  const minVal = spec.min ?? Math.min(0, ...vals)
  const maxVal = spec.max ?? Math.max(...vals, 1)
  const span = (maxVal - minVal) || 1

  const left = 26
  const top = 22
  const gap = 2
  const cell = Math.max(5.5, Math.min(13, (W - left - 12 - (weeks - 1) * gap) / weeks))
  const H = Math.round(top + 7 * (cell + gap) + 22)
  const out = []
  const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  ;[1, 3, 5].forEach(d => {
    out.push(`<text x="${left - 5}" y="${f(top + d * (cell + gap) + cell * 0.78)}" class="ct mu" text-anchor="end" style="font-size:8px">${weekdays[d]}</text>`)
  })
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  let lastMonth = -1
  for (let w = 0; w < weeks; w += 1) {
    const colStart = new Date(start.getTime() + w * 7 * dayMs)
    const m = colStart.getUTCMonth()
    if (m !== lastMonth) {
      out.push(`<text x="${f(left + w * (cell + gap))}" y="${top - 6}" class="ct mu" style="font-size:8.5px">${months[m]}</text>`)
      lastMonth = m
    }
    for (let d = 0; d < 7; d += 1) {
      const cur = new Date(start.getTime() + (w * 7 + d) * dayMs)
      const iso = cur.toISOString().slice(0, 10)
      const v = byDay.get(iso)
      const ratio = v === undefined ? 0 : Math.max(0, Math.min(1, (v - minVal) / span))
      const fill = v === undefined || ratio <= 0.001
        ? tokens.panel2
        : mix(tokens.panel, tokens.accent, 0.22 + ratio * 0.78)
      const x = left + w * (cell + gap)
      const y = top + d * (cell + gap)
      out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(cell)}" height="${f(cell)}" rx="1.6" fill="${fill}"><title>${iso}: ${v ?? 0}</title></rect>`)
    }
  }
  // Mini legend ramp bottom-right.
  const lx = W - 92
  const ly = H - 12
  out.push(`<text x="${lx - 4}" y="${ly + 7}" class="ct mu" text-anchor="end" style="font-size:8px">Low</text>`)
  for (let s = 0; s < 5; s += 1) {
    const fill = s === 0 ? tokens.panel2 : mix(tokens.panel, tokens.accent, 0.22 + (s / 4) * 0.78)
    out.push(`<rect x="${lx + s * 11}" y="${ly}" width="8.5" height="8.5" rx="1.5" fill="${fill}"/>`)
  }
  out.push(`<text x="${lx + 58}" y="${ly + 7}" class="ct mu" style="font-size:8px">High</text>`)
  return { markup: out.join(''), H }
}

export const CHART_TYPES = ['bar', 'stacked', 'hbar', 'line', 'area', 'donut', 'pie', 'scatter', 'radar', 'heatmap', 'waterfall', 'lollipop', 'slope', 'combo', 'gauge', 'bullet', 'bubble', 'funnel', 'boxplot', 'errorbar', 'histogram', 'treemap', 'sankey', 'dumbbell', 'diverging', 'kde', 'calendar']

/**
 * Render a chart spec to inline SVG.
 * @param spec - { type, x, y, series, data, values, unit, highlight, reference, smooth, trendline, x_label, y_label, height }
 * @param tokens - the theme palette.
 */
export function renderChart(spec, tokens) {
  if (typeof spec !== 'object' || spec === null || Array.isArray(spec)) throw new Error('chart spec must be a JSON object')
  if (spec.height != null && !Number.isFinite(spec.height)) throw new Error('chart height must be numeric')
  const type = spec.type ?? 'bar'
  const W = 520
  let H = Math.min(440, Math.max(type === 'bubble' ? 175 : 120, spec.height ?? (type === 'donut' || type === 'pie' ? 190 : 250)))
  let markup
  if (type === 'bar' || type === 'stacked') markup = barChart(spec, tokens, W, H)
  else if (type === 'hbar') ({ markup, H } = hbarChart(spec, tokens, W))
  else if (type === 'line' || type === 'area') markup = lineChart(spec, tokens, W, H)
  else if (type === 'donut' || type === 'pie') markup = donutChart(spec, tokens, W, H)
  else if (type === 'scatter') markup = scatterChart(spec, tokens, W, H)
  else if (type === 'radar') markup = radarChart(spec, tokens, W, H)
  else if (type === 'heatmap') ({ markup, H } = heatmapChart(spec, tokens, W, H))
  else if (type === 'waterfall') markup = waterfallChart(spec, tokens, W, H)
  else if (type === 'lollipop') ({ markup, H } = lollipopChart(spec, tokens, W))
  else if (type === 'slope') markup = slopeChart(spec, tokens, W, H)
  else if (type === 'combo') markup = comboChart(spec, tokens, W, H)
  else if (type === 'gauge') ({ markup, H } = gaugeChart(spec, tokens, W))
  else if (type === 'bullet') ({ markup, H } = bulletChart(spec, tokens, W))
  else if (type === 'bubble') markup = bubbleChart(spec, tokens, W, H)
  else if (type === 'funnel') ({ markup, H } = funnelChart(spec, tokens, W))
  else if (type === 'boxplot' || type === 'errorbar') markup = intervalChart(spec, tokens, W, H)
  else if (type === 'histogram') markup = histogramChart(spec, tokens, W, H)
  else if (type === 'treemap') markup = treemapChart(spec, tokens, W, H)
  else if (type === 'sankey') markup = sankeyChart(spec, tokens, W, H)
  else if (type === 'dumbbell') ({ markup, H } = dumbbellChart(spec, tokens, W))
  else if (type === 'diverging') ({ markup, H } = divergingChart(spec, tokens, W))
  else if (type === 'kde' || type === 'density') markup = kdeChart(spec, tokens, W, H)
  else if (type === 'calendar') ({ markup, H } = calendarChart(spec, tokens, W))
  else throw new Error(`unknown chart type "${type}"; use ${CHART_TYPES.join(', ')}`)
  return `<svg class="chart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img">${markup}</svg>`
}
