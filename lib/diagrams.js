// Declarative diagrams drawn as crisp inline SVG in the theme's colours.
// Supports flowcharts / architecture graphs ("flow"), Gantt timelines ("gantt")
// and hierarchical trees ("tree"). Zero external dependencies, 100% offline.

import { inkOn, mix } from './color.js'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const f = n => (Math.round(n * 100) / 100).toString()
const textWidth = (s, px = 11) => [...String(s)].reduce((w, ch) => w + (/[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? px * 1.04 : px * 0.58), 0)

export const DIAGRAM_TYPES = ['flow', 'graph', 'gantt', 'tree', 'hierarchy']

function nodePalette(kind, tokens) {
  switch (kind) {
    case 'accent':
      return { fill: tokens.accent, stroke: tokens.accent, text: tokens.accentInk, sub: tokens.accentInk, dash: '' }
    case 'accent2':
      return { fill: tokens.accent2, stroke: tokens.accent2, text: inkOn(tokens.accent2, '#141418', '#fbf8f1'), sub: inkOn(tokens.accent2, '#141418', '#fbf8f1'), dash: '' }
    case 'deep':
      return { fill: tokens.deep, stroke: tokens.dark ? tokens.accent : tokens.deep, text: tokens.deepInk, sub: tokens.onDeepAccent, dash: '' }
    case 'muted':
      return { fill: tokens.panel2, stroke: tokens.rule, text: tokens.ink2, sub: tokens.ink3, dash: 'stroke-dasharray="3.5 2.5"' }
    default:
      return { fill: tokens.panel, stroke: tokens.accent, text: tokens.ink, sub: tokens.ink3, dash: '' }
  }
}

function arrowHead(x, y, angle, color, size = 6.5) {
  const a1 = angle + Math.PI * 0.82
  const a2 = angle - Math.PI * 0.82
  return `<polygon points="${f(x)},${f(y)} ${f(x + size * Math.cos(a1))},${f(y + size * Math.sin(a1))} ${f(x + size * Math.cos(a2))},${f(y + size * Math.sin(a2))}" fill="${color}"/>`
}

function drawNode(node, tokens) {
  const { x, y, w, h, label, sub, kind } = node
  const p = nodePalette(kind, tokens)
  const cx = x + w / 2
  const cy = y + h / 2
  let shape
  if (kind === 'diamond') {
    shape = `<polygon points="${f(cx)},${f(y)} ${f(x + w)},${f(cy)} ${f(cx)},${f(y + h)} ${f(x)},${f(cy)}" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.2"/>`
  } else {
    const rx = kind === 'pill' ? h / 2 : 4.5
    shape = `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.15" ${p.dash}/>`
  }
  const titleY = sub ? cy - 3.5 : cy + 3.8
  const title = `<text x="${f(cx)}" y="${f(titleY)}" class="dg-t" text-anchor="middle" style="fill:${p.text}">${esc(label)}</text>`
  const subtitle = sub ? `<text x="${f(cx)}" y="${f(cy + 11)}" class="dg-s" text-anchor="middle" style="fill:${p.sub};opacity:.88">${esc(sub)}</text>` : ''
  return shape + title + subtitle
}

function flowDiagram(spec, tokens) {
  const rawNodes = spec.nodes
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) throw new Error('flow diagram needs a non-empty "nodes" array')
  const rawEdges = Array.isArray(spec.edges) ? spec.edges : []
  const dir = (spec.direction ?? 'LR').toUpperCase() === 'TB' ? 'TB' : 'LR'
  const byId = new Map()
  const nodes = rawNodes.map((n, i) => {
    const id = String(n.id ?? i)
    const label = String(n.label ?? id)
    const sub = n.sub ? String(n.sub) : ''
    const kind = n.kind ?? 'default'
    const padX = kind === 'diamond' ? 28 : 20
    const w = Math.max(kind === 'diamond' ? 92 : 76, Math.min(180, Math.max(textWidth(label, 11.2), textWidth(sub, 9.2)) + padX))
    const h = sub ? (kind === 'diamond' ? 52 : 44) : (kind === 'diamond' ? 44 : 32)
    const obj = { id, label, sub, kind, w, h, order: i, rank: 0, x: 0, y: 0 }
    byId.set(id, obj)
    return obj
  })

  const edges = rawEdges
    .map(e => ({ from: String(e.from), to: String(e.to), label: e.label ? String(e.label) : '', dashed: !!e.dashed }))
    .filter(e => byId.has(e.from) && byId.has(e.to))

  // Longest-path layering with cycle guard.
  const outgoing = new Map(nodes.map(n => [n.id, []]))
  const incoming = new Map(nodes.map(n => [n.id, []]))
  for (const e of edges) {
    outgoing.get(e.from).push(e.to)
    incoming.get(e.to).push(e.from)
  }
  const indeg = new Map(nodes.map(n => [n.id, incoming.get(n.id).length]))
  const queue = nodes.filter(n => indeg.get(n.id) === 0).map(n => n.id)
  const visited = new Set()
  while (queue.length > 0) {
    const id = queue.shift()
    visited.add(id)
    const curRank = byId.get(id).rank
    for (const next of outgoing.get(id)) {
      byId.get(next).rank = Math.max(byId.get(next).rank, curRank + 1)
      indeg.set(next, indeg.get(next) - 1)
      if (indeg.get(next) === 0) queue.push(next)
    }
  }
  // Place any cycle nodes deterministically.
  for (const n of nodes) {
    if (!visited.has(n.id)) {
      const parentRanks = incoming.get(n.id).filter(p => visited.has(p)).map(p => byId.get(p).rank)
      n.rank = parentRanks.length ? Math.max(...parentRanks) + 1 : n.rank
    }
  }

  const maxRank = Math.max(0, ...nodes.map(n => n.rank))
  const layers = Array.from({ length: maxRank + 1 }, () => [])
  for (const n of nodes) layers[n.rank].push(n)

  // Simple barycenter ordering to reduce edge crossings.
  for (let r = 1; r < layers.length; r += 1) {
    const prevIdx = new Map(layers[r - 1].map((n, idx) => [n.id, idx]))
    layers[r].sort((a, b) => {
      const avg = node => {
        const ps = incoming.get(node.id).filter(id => prevIdx.has(id)).map(id => prevIdx.get(id))
        return ps.length ? ps.reduce((s, v) => s + v, 0) / ps.length : node.order
      }
      return avg(a) - avg(b)
    })
  }

  const hasGroups = Array.isArray(spec.groups) && spec.groups.length > 0
  const pad = hasGroups ? 28 : 16
  const maxEdgeLabelW = edges.reduce((m, e) => Math.max(m, e.label ? textWidth(e.label, 8.8) : 0), 0)
  const gapMain = dir === 'LR' ? Math.max(54, maxEdgeLabelW + 26) : 42
  const gapCross = dir === 'LR' ? 20 : 24

  if (dir === 'LR') {
    const layerWidths = layers.map(l => Math.max(...l.map(n => n.w)))
    const layerHeights = layers.map(l => l.reduce((s, n) => s + n.h, 0) + Math.max(0, l.length - 1) * gapCross)
    const maxH = Math.max(...layerHeights)
    let cx = pad
    layers.forEach((layer, r) => {
      const colW = layerWidths[r]
      let cy = pad + (maxH - layerHeights[r]) / 2
      for (const n of layer) {
        n.x = cx + (colW - n.w) / 2
        n.y = cy
        cy += n.h + gapCross
      }
      cx += colW + gapMain
    })
  } else {
    const layerHeights = layers.map(l => Math.max(...l.map(n => n.h)))
    const layerWidths = layers.map(l => l.reduce((s, n) => s + n.w, 0) + Math.max(0, l.length - 1) * gapCross)
    const maxW = Math.max(...layerWidths)
    let cy = pad
    layers.forEach((layer, r) => {
      const rowH = layerHeights[r]
      let cx = pad + (maxW - layerWidths[r]) / 2
      for (const n of layer) {
        n.x = cx
        n.y = cy + (rowH - n.h) / 2
        cx += n.w + gapCross
      }
      cy += rowH + gapMain
    })
  }

  const W = Math.max(...nodes.map(n => n.x + n.w)) + pad
  const H = Math.max(...nodes.map(n => n.y + n.h)) + pad
  const out = []

  if (hasGroups) {
    for (const g of spec.groups) {
      const members = (g.nodes ?? []).map(id => byId.get(String(id))).filter(Boolean)
      if (!members.length) continue
      const gx0 = Math.min(...members.map(n => n.x)) - 12
      const gy0 = Math.min(...members.map(n => n.y)) - 22
      const gx1 = Math.max(...members.map(n => n.x + n.w)) + 12
      const gy1 = Math.max(...members.map(n => n.y + n.h)) + 12
      out.push(`<rect x="${f(gx0)}" y="${f(gy0)}" width="${f(gx1 - gx0)}" height="${f(gy1 - gy0)}" rx="6" fill="${tokens.panel2}" fill-opacity="0.55" stroke="${tokens.rule}" stroke-width="0.9" stroke-dasharray="4 3"/>`)
      if (g.label) out.push(`<text x="${f(gx0 + 8)}" y="${f(gy0 + 13)}" class="dg-g" style="fill:${tokens.accentText}">${esc(g.label)}</text>`)
    }
  }

  // Edges drawn behind nodes.
  for (const e of edges) {
    const a = byId.get(e.from)
    const b = byId.get(e.to)
    const color = e.dashed ? tokens.ink3 : tokens.accent
    const dash = e.dashed ? 'stroke-dasharray="4 3"' : ''
    let d, ax, ay, angle, lx, ly
    if (dir === 'LR') {
      const back = b.rank <= a.rank
      if (!back) {
        const x1 = a.x + a.w
        const y1 = a.y + a.h / 2
        const x2 = b.x - 2
        const y2 = b.y + b.h / 2
        const mx = (x1 + x2) / 2
        d = `M${f(x1)} ${f(y1)}C${f(mx)} ${f(y1)} ${f(mx)} ${f(y2)} ${f(x2)} ${f(y2)}`
        ax = x2; ay = y2; angle = 0; lx = mx; ly = (y1 + y2) / 2
      } else {
        const x1 = a.x + a.w / 2
        const y1 = a.y + a.h
        const x2 = b.x + b.w / 2
        const y2 = b.y + b.h + 2
        const bend = Math.max(y1, y2) + 22
        d = `M${f(x1)} ${f(y1)}C${f(x1)} ${f(bend)} ${f(x2)} ${f(bend)} ${f(x2)} ${f(y2)}`
        ax = x2; ay = y2; angle = -Math.PI / 2; lx = (x1 + x2) / 2; ly = bend - 4
      }
    } else {
      const back = b.rank <= a.rank
      if (!back) {
        const x1 = a.x + a.w / 2
        const y1 = a.y + a.h
        const x2 = b.x + b.w / 2
        const y2 = b.y - 2
        const my = (y1 + y2) / 2
        d = `M${f(x1)} ${f(y1)}C${f(x1)} ${f(my)} ${f(x2)} ${f(my)} ${f(x2)} ${f(y2)}`
        ax = x2; ay = y2; angle = Math.PI / 2; lx = (x1 + x2) / 2; ly = my
      } else {
        const x1 = a.x + a.w
        const y1 = a.y + a.h / 2
        const x2 = b.x + b.w + 2
        const y2 = b.y + b.h / 2
        const bend = Math.max(x1, x2) + 24
        d = `M${f(x1)} ${f(y1)}C${f(bend)} ${f(y1)} ${f(bend)} ${f(y2)} ${f(x2)} ${f(y2)}`
        ax = x2; ay = y2; angle = Math.PI; lx = bend - 4; ly = (y1 + y2) / 2
      }
    }
    out.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="1.35" ${dash}/>`)
    out.push(arrowHead(ax, ay, angle, color))
    if (e.label) {
      const lw = textWidth(e.label, 8.8) + 8
      const straightH = dir === 'LR' && Math.abs((b.y + b.h / 2) - (a.y + a.h / 2)) < 8 && b.rank > a.rank
      const labelY = straightH ? ly - 10 : ly
      out.push(`<rect x="${f(lx - lw / 2)}" y="${f(labelY - 7.5)}" width="${f(lw)}" height="13.5" rx="3" fill="${tokens.paper}" opacity="0.92"/>`)
      out.push(`<text x="${f(lx)}" y="${f(labelY + 2)}" class="dg-e" text-anchor="middle" style="fill:${tokens.ink2}">${esc(e.label)}</text>`)
    }
  }

  for (const n of nodes) out.push(drawNode(n, tokens))
  return { markup: out.join(''), W, H }
}

function ganttDiagram(spec, tokens) {
  const items = spec.items
  if (!Array.isArray(items) || items.length === 0) throw new Error('gantt diagram needs a non-empty "items" array')
  const W = 520
  const starts = items.map(it => Number(it.start))
  const ends = items.map(it => Number(it.end ?? it.start))
  if ([...starts, ...ends].some(v => !Number.isFinite(v))) throw new Error('gantt items require numeric "start" and "end"')
  const minT = spec.min ?? Math.floor(Math.min(...starts))
  const maxT = spec.max ?? Math.ceil(Math.max(...ends))
  const span = Math.max(1, maxT - minT)
  const longest = Math.max(...items.map(it => textWidth(it.label ?? '', 10)))
  const left = Math.min(W * 0.36, Math.max(82, longest + 22))
  const right = W - 16
  const top = 26
  const rowH = 26
  const H = top + items.length * rowH + 14
  const sx = t => left + ((t - minT) / span) * (right - left)
  const out = []

  const groups = [...new Set(items.map(it => it.group).filter(Boolean))]
  const groupColor = g => {
    const idx = groups.indexOf(g)
    return tokens.chart[(idx >= 0 ? idx : 0) % tokens.chart.length]
  }

  // Column grid lines and headers.
  const cols = Array.isArray(spec.columns) ? spec.columns : null
  const steps = cols ? cols.length : Math.min(12, Math.max(4, Math.round(span)))
  for (let i = 0; i <= steps; i += 1) {
    const t = minT + (span * i) / steps
    const x = sx(t)
    out.push(`<line x1="${f(x)}" x2="${f(x)}" y1="${top - 4}" y2="${H - 8}" stroke="${tokens.rule}" stroke-width="${i === 0 ? 0.9 : 0.5}"/>`)
    const lbl = cols ? (cols[i] ?? '') : (Number.isInteger(t) ? `${t}${spec.unit ?? ''}` : `${+t.toFixed(1)}${spec.unit ?? ''}`)
    if (lbl) out.push(`<text x="${f(x)}" y="${top - 10}" class="dg-e" text-anchor="middle" style="fill:${tokens.ink3}">${esc(lbl)}</text>`)
  }

  items.forEach((it, i) => {
    const y = top + i * rowH
    if (i % 2 === 1) out.push(`<rect x="0" y="${y}" width="${W}" height="${rowH}" fill="${tokens.panel2}" opacity="0.48"/>`)
    const color = it.group ? groupColor(it.group) : tokens.chart[0]
    out.push(`<circle cx="8" cy="${f(y + rowH / 2)}" r="2.6" fill="${color}"/>`)
    out.push(`<text x="16" y="${f(y + rowH / 2 + 3.5)}" class="dg-t" style="font-size:10px;fill:${tokens.ink}">${esc(it.label ?? '')}</text>`)
    const s = Number(it.start)
    const e = Number(it.end ?? it.start)
    if (it.milestone || s === e) {
      const mx = sx(s)
      const my = y + rowH / 2
      out.push(`<polygon points="${f(mx)},${f(my - 6.5)} ${f(mx + 6.5)},${f(my)} ${f(mx)},${f(my + 6.5)} ${f(mx - 6.5)},${f(my)}" fill="${it.group ? color : tokens.accent2}"/>`)
    } else {
      const bx = sx(s)
      const bw = Math.max(4, sx(e) - bx)
      const by = y + 6
      const bh = rowH - 12
      const baseFill = mix(tokens.paper, color, tokens.dark ? 0.42 : 0.32)
      const prog = typeof it.progress === 'number' ? Math.min(1, Math.max(0, it.progress)) : 1
      const cid = `gb${i}x${Math.round(bx)}x${Math.round(bw)}`
      out.push(`<defs><clipPath id="${cid}"><rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" rx="3"/></clipPath></defs>`)
      out.push(`<g clip-path="url(#${cid})"><rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" fill="${baseFill}"/>${prog > 0 ? `<rect x="${f(bx)}" y="${f(by)}" width="${f(bw * prog)}" height="${f(bh)}" fill="${color}" opacity="0.92"/>` : ''}</g>`)
      out.push(`<rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" rx="3" fill="none" stroke="${color}" stroke-width="0.9"/>`)
    }
  })

  if (spec.marker && Number.isFinite(Number(spec.marker.at ?? spec.marker))) {
    const mv = Number(spec.marker.at ?? spec.marker)
    const mx = sx(mv)
    out.push(`<line x1="${f(mx)}" x2="${f(mx)}" y1="${top - 4}" y2="${H - 6}" stroke="${tokens.accent2}" stroke-width="1.2" stroke-dasharray="3.5 2.5"/>`)
    if (spec.marker.label) out.push(`<text x="${f(mx + 4)}" y="${top + 8}" class="dg-e" style="fill:${tokens.accent2}">${esc(spec.marker.label)}</text>`)
  }
  return { markup: out.join(''), W, H }
}

function treeDiagram(spec, tokens) {
  let root = spec.root
  if (!root && Array.isArray(spec.nodes)) {
    const map = new Map(spec.nodes.map(n => [String(n.id), { ...n, children: [] }]))
    for (const n of map.values()) {
      if (n.parent !== undefined && map.has(String(n.parent))) map.get(String(n.parent)).children.push(n)
      else if (!root) root = n
    }
  }
  if (!root) throw new Error('tree diagram needs "root" {label, children} or "nodes" with "parent"')
  const dir = (spec.direction ?? 'TB').toUpperCase() === 'LR' ? 'LR' : 'TB'

  function build(raw, depth = 0) {
    const label = String(raw.label ?? '')
    const sub = raw.sub ? String(raw.sub) : ''
    const kind = raw.kind ?? (depth === 0 ? 'deep' : depth === 1 ? 'default' : 'muted')
    const w = Math.max(72, Math.min(156, Math.max(textWidth(label, 10.8), textWidth(sub, 9)) + 20))
    const h = sub ? 40 : 30
    const children = (raw.children ?? []).map(c => build(c, depth + 1))
    return { label, sub, kind, w, h, depth, children, x: 0, y: 0, span: 0 }
  }
  const tree = build(root)
  const pad = 16
  const gapCross = 16
  const gapMain = 36

  if (dir === 'TB') {
    const measure = n => {
      if (!n.children.length) return (n.span = n.w)
      const kids = n.children.reduce((s, c) => s + measure(c), 0) + (n.children.length - 1) * gapCross
      return (n.span = Math.max(n.w, kids))
    }
    measure(tree)
    const depthH = []
    const collectH = n => {
      depthH[n.depth] = Math.max(depthH[n.depth] ?? 0, n.h)
      n.children.forEach(collectH)
    }
    collectH(tree)
    const depthY = depthH.reduce((acc, h, i) => {
      acc.push(i === 0 ? pad : acc[i - 1] + depthH[i - 1] + gapMain)
      return acc
    }, [])
    const place = (n, x0) => {
      n.x = x0 + (n.span - n.w) / 2
      n.y = depthY[n.depth]
      const kidsW = n.children.reduce((s, c) => s + c.span, 0) + Math.max(0, n.children.length - 1) * gapCross
      let cx = x0 + (n.span - kidsW) / 2
      for (const c of n.children) { place(c, cx); cx += c.span + gapCross }
    }
    place(tree, pad)
  } else {
    const measure = n => {
      if (!n.children.length) return (n.span = n.h)
      const kids = n.children.reduce((s, c) => s + measure(c), 0) + (n.children.length - 1) * gapCross
      return (n.span = Math.max(n.h, kids))
    }
    measure(tree)
    const depthW = []
    const collectW = n => {
      depthW[n.depth] = Math.max(depthW[n.depth] ?? 0, n.w)
      n.children.forEach(collectW)
    }
    collectW(tree)
    const depthX = depthW.reduce((acc, w, i) => {
      acc.push(i === 0 ? pad : acc[i - 1] + depthW[i - 1] + gapMain)
      return acc
    }, [])
    const place = (n, y0) => {
      n.x = depthX[n.depth]
      n.y = y0 + (n.span - n.h) / 2
      const kidsH = n.children.reduce((s, c) => s + c.span, 0) + Math.max(0, n.children.length - 1) * gapCross
      let cy = y0 + (n.span - kidsH) / 2
      for (const c of n.children) { place(c, cy); cy += c.span + gapCross }
    }
    place(tree, pad)
  }

  const all = []
  const walk = n => { all.push(n); n.children.forEach(walk) }
  walk(tree)
  const W = Math.max(...all.map(n => n.x + n.w)) + pad
  const H = Math.max(...all.map(n => n.y + n.h)) + pad
  const out = []
  for (const n of all) {
    for (const c of n.children) {
      if (dir === 'TB') {
        const x1 = n.x + n.w / 2
        const y1 = n.y + n.h
        const x2 = c.x + c.w / 2
        const y2 = c.y
        const mid = (y1 + y2) / 2
        out.push(`<path d="M${f(x1)} ${f(y1)}V${f(mid)}H${f(x2)}V${f(y2)}" fill="none" stroke="${tokens.accent}" stroke-width="1.2"/>`)
      } else {
        const x1 = n.x + n.w
        const y1 = n.y + n.h / 2
        const x2 = c.x
        const y2 = c.y + c.h / 2
        const mid = (x1 + x2) / 2
        out.push(`<path d="M${f(x1)} ${f(y1)}H${f(mid)}V${f(y2)}H${f(x2)}" fill="none" stroke="${tokens.accent}" stroke-width="1.2"/>`)
      }
    }
  }
  for (const n of all) out.push(drawNode(n, tokens))
  return { markup: out.join(''), W, H }
}

/**
 * Render a declarative diagram spec to inline SVG.
 * @param spec - { type: flow|graph|gantt|tree|hierarchy, ... }
 * @param tokens - the theme palette.
 */
export function renderDiagram(spec, tokens) {
  if (typeof spec !== 'object' || spec === null) throw new Error('diagram spec must be a JSON object')
  const type = spec.type ?? 'flow'
  let res
  if (type === 'flow' || type === 'graph') res = flowDiagram(spec, tokens)
  else if (type === 'gantt') res = ganttDiagram(spec, tokens)
  else if (type === 'tree' || type === 'hierarchy') res = treeDiagram(spec, tokens)
  else throw new Error(`unknown diagram type "${type}"; use ${DIAGRAM_TYPES.join(', ')}`)
  return `<svg class="diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(res.W)} ${f(res.H)}" role="img">${res.markup}</svg>`
}
