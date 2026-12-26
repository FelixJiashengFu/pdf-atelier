// Declarative diagrams drawn as crisp inline SVG in the theme's colours.
// Supports flowcharts / architecture graphs ("flow"), Gantt timelines ("gantt")
// and hierarchical trees ("tree"). Zero external dependencies, 100% offline.

import { inkOn, mix } from './color.js'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const f = n => (Math.round(n * 100) / 100).toString()
const textWidth = (s, px = 11) => [...String(s)].reduce((w, ch) => w + (/[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? px * 1.04 : px * 0.58), 0)

export const DIAGRAM_TYPES = ['flow', 'graph', 'gantt', 'tree', 'hierarchy', 'sequence', 'mindmap', 'quadrant', 'layers', 'er', 'schema', 'state', 'roadmap', 'venn', 'cycle', 'fishbone']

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

function sequenceDiagram(spec, tokens) {
  const rawActors = spec.actors ?? spec.participants
  if (!Array.isArray(rawActors) || rawActors.length < 2) throw new Error('sequence diagram needs at least 2 "actors"')
  const messages = Array.isArray(spec.messages) ? spec.messages : []
  const actors = rawActors.map((a, i) => {
    const obj = typeof a === 'string' ? { id: a, label: a } : a
    const id = String(obj.id ?? obj.label ?? i)
    const label = String(obj.label ?? id)
    const kind = obj.kind ?? (i === 0 ? 'deep' : 'default')
    const w = Math.max(76, Math.min(132, textWidth(label, 10.6) + 22))
    return { id, label, kind, w, h: 30, cx: 0 }
  })
  const byId = new Map(actors.map(a => [a.id, a]))
  const pad = 18
  const colGap = Math.max(96, Math.min(148, (500 - pad * 2) / Math.max(1, actors.length - 1)))
  actors.forEach((a, i) => { a.cx = pad + a.w / 2 + i * colGap })
  const W = Math.max(520, actors[actors.length - 1].cx + actors[actors.length - 1].w / 2 + pad)
  const topY = 14
  const stepH = 34
  const bodyStart = topY + 30 + 22
  const bodyEnd = bodyStart + Math.max(1, messages.length) * stepH + 14
  const botY = bodyEnd
  const H = botY + 30 + 14
  const out = []

  // Lifelines behind everything.
  for (const a of actors) {
    out.push(`<line x1="${f(a.cx)}" y1="${f(topY + a.h)}" x2="${f(a.cx)}" y2="${f(botY)}" stroke="${tokens.rule}" stroke-width="1.1" stroke-dasharray="4 3"/>`)
  }
  // Top and bottom actor boxes.
  for (const a of actors) {
    out.push(drawNode({ x: a.cx - a.w / 2, y: topY, w: a.w, h: a.h, label: a.label, sub: '', kind: a.kind }, tokens))
    out.push(drawNode({ x: a.cx - a.w / 2, y: botY, w: a.w, h: a.h, label: a.label, sub: '', kind: a.kind }, tokens))
  }
  // Messages.
  messages.forEach((m, idx) => {
    const y = bodyStart + idx * stepH
    const from = byId.get(String(m.from))
    const to = byId.get(String(m.to))
    if (!from || !to) return
    const color = m.dashed ? tokens.ink3 : tokens.accent
    const dash = m.dashed ? 'stroke-dasharray="4 3"' : ''
    if (from.id === to.id) {
      const loopW = 34
      const loopH = 16
      out.push(`<path d="M${f(from.cx)} ${f(y)}H${f(from.cx + loopW)}V${f(y + loopH)}H${f(from.cx + 3)}" fill="none" stroke="${color}" stroke-width="1.3" ${dash}/>`)
      out.push(arrowHead(from.cx + 1, y + loopH, Math.PI, color))
      if (m.label) {
        out.push(`<text x="${f(from.cx + loopW + 6)}" y="${f(y + loopH / 2 + 3)}" class="dg-e" text-anchor="start" style="fill:${tokens.ink2}">${esc(m.label)}</text>`)
      }
    } else {
      const right = to.cx > from.cx
      const x1 = from.cx
      const x2 = to.cx + (right ? -2 : 2)
      out.push(`<line x1="${f(x1)}" y1="${f(y)}" x2="${f(x2)}" y2="${f(y)}" stroke="${color}" stroke-width="1.35" ${dash}/>`)
      out.push(arrowHead(x2, y, right ? 0 : Math.PI, color))
      if (m.label) {
        const mx = (x1 + x2) / 2
        const lw = textWidth(m.label, 8.8) + 8
        out.push(`<rect x="${f(mx - lw / 2)}" y="${f(y - 16)}" width="${f(lw)}" height="13" rx="2.5" fill="${tokens.paper}" opacity="0.94"/>`)
        out.push(`<text x="${f(mx)}" y="${f(y - 6.5)}" class="dg-e" text-anchor="middle" style="fill:${tokens.ink2}">${esc(m.label)}</text>`)
      }
    }
  })
  return { markup: out.join(''), W, H }
}

function mindmapDiagram(spec, tokens) {
  const root = spec.root
  if (!root || !root.label) throw new Error('mindmap diagram needs "root" {label, children}')
  const kids = Array.isArray(root.children) ? root.children : []
  const split = Math.ceil(kids.length / 2)
  const rightKids = kids.slice(0, split)
  const leftKids = kids.slice(split)

  const build = (raw, depth, branchIdx) => {
    const label = String(raw.label ?? '')
    const w = Math.max(64, Math.min(132, textWidth(label, depth === 1 ? 10.4 : 9.4) + 18))
    const h = depth === 1 ? 28 : 22
    const children = (raw.children ?? []).map(c => build(c, depth + 1, branchIdx))
    return { label, depth, branchIdx, w, h, children, x: 0, y: 0, span: 0 }
  }
  const rightTree = rightKids.map((c, i) => build(c, 1, i))
  const leftTree = leftKids.map((c, i) => build(c, 1, split + i))
  const gapY = 10
  const gapX = 34
  const measure = n => {
    if (!n.children.length) return (n.span = n.h)
    const sum = n.children.reduce((s, c) => s + measure(c), 0) + (n.children.length - 1) * gapY
    return (n.span = Math.max(n.h, sum))
  }
  const rightH = rightTree.reduce((s, c) => s + measure(c), 0) + Math.max(0, rightTree.length - 1) * (gapY + 6)
  const leftH = leftTree.reduce((s, c) => s + measure(c), 0) + Math.max(0, leftTree.length - 1) * (gapY + 6)
  const maxDepthW = (list, dir) => {
    const widths = []
    const walk = n => { widths[n.depth - 1] = Math.max(widths[n.depth - 1] ?? 0, n.w); n.children.forEach(walk) }
    list.forEach(walk)
    return widths
  }
  const rWidths = maxDepthW(rightTree)
  const lWidths = maxDepthW(leftTree)
  const rootW = Math.max(96, Math.min(156, textWidth(root.label, 11.5) + 26))
  const rootH = 36
  const pad = 16
  const leftSpan = lWidths.reduce((s, w) => s + w + gapX, 0)
  const rightSpan = rWidths.reduce((s, w) => s + w + gapX, 0)
  const W = Math.max(500, pad * 2 + leftSpan + rootW + rightSpan)
  const H = Math.max(180, pad * 2 + Math.max(rightH, leftH, rootH))
  const rootX = pad + leftSpan
  const rootY = (H - rootH) / 2
  const out = []

  const placeSide = (list, side) => {
    const totalH = list.reduce((s, c) => s + c.span, 0) + Math.max(0, list.length - 1) * (gapY + 6)
    let cy = (H - totalH) / 2
    const placeNode = (n, parentX, parentY) => {
      const color = tokens.chart[n.branchIdx % tokens.chart.length]
      const nx = side === 1 ? parentX + gapX : parentX - gapX - n.w
      const ny = cy + (n.span - n.h) / 2
      n.x = nx; n.y = ny
      const x1 = parentX
      const y1 = parentY
      const x2 = side === 1 ? nx : nx + n.w
      const y2 = ny + n.h / 2
      const mx = (x1 + x2) / 2
      out.push(`<path d="M${f(x1)} ${f(y1)}C${f(mx)} ${f(y1)} ${f(mx)} ${f(y2)} ${f(x2)} ${f(y2)}" fill="none" stroke="${color}" stroke-width="${n.depth === 1 ? 1.8 : 1.2}" opacity="0.9"/>`)
      const fill = n.depth === 1 ? mix(tokens.paper, color, tokens.dark ? 0.28 : 0.14) : tokens.panel2
      out.push(`<rect x="${f(nx)}" y="${f(ny)}" width="${f(n.w)}" height="${f(n.h)}" rx="${n.depth === 1 ? 14 : 4}" fill="${fill}" stroke="${color}" stroke-width="${n.depth === 1 ? 1.2 : 0.85}"/>`)
      out.push(`<text x="${f(nx + n.w / 2)}" y="${f(ny + n.h / 2 + 3.4)}" class="${n.depth === 1 ? 'dg-t' : 'dg-s'}" text-anchor="middle" style="fill:${tokens.ink}">${esc(n.label)}</text>`)
      if (n.children.length) {
        const kidsH = n.children.reduce((s, c) => s + c.span, 0) + (n.children.length - 1) * gapY
        let savedCy = cy
        cy = ny + n.h / 2 - kidsH / 2
        for (const c of n.children) {
          placeNode(c, side === 1 ? nx + n.w : nx, ny + n.h / 2)
          cy += c.span + gapY
        }
        cy = savedCy
      }
    }
    for (const item of list) {
      placeNode(item, side === 1 ? rootX + rootW : rootX, rootY + rootH / 2)
      cy += item.span + gapY + 6
    }
  }
  placeSide(rightTree, 1)
  placeSide(leftTree, -1)
  out.push(drawNode({ x: rootX, y: rootY, w: rootW, h: rootH, label: root.label, sub: '', kind: 'deep' }, tokens))
  return { markup: out.join(''), W, H }
}

function quadrantDiagram(spec, tokens) {
  const items = spec.items
  if (!Array.isArray(items) || items.length === 0) throw new Error('quadrant diagram needs a non-empty "items" array')
  const W = 520
  const H = 310
  const frame = { l: 42, r: W - 26, t: 26, b: H - 32 }
  const mx = (frame.l + frame.r) / 2
  const my = (frame.t + frame.b) / 2
  const quads = Array.isArray(spec.quadrants) && spec.quadrants.length === 4
    ? spec.quadrants
    : ['Q2', 'Q1', 'Q3', 'Q4']
  const xs = items.map(it => Number(it.x))
  const ys = items.map(it => Number(it.y))
  if ([...xs, ...ys].some(v => !Number.isFinite(v))) throw new Error('quadrant items require numeric "x" and "y"')
  const xMin = spec.x_min ?? (Math.min(...xs) >= 0 && Math.max(...xs) <= 1 ? 0 : Math.min(...xs) - 0.1)
  const xMax = spec.x_max ?? (Math.min(...xs) >= 0 && Math.max(...xs) <= 1 ? 1 : Math.max(...xs) + 0.1)
  const yMin = spec.y_min ?? (Math.min(...ys) >= 0 && Math.max(...ys) <= 1 ? 0 : Math.min(...ys) - 0.1)
  const yMax = spec.y_max ?? (Math.min(...ys) >= 0 && Math.max(...ys) <= 1 ? 1 : Math.max(...ys) + 0.1)
  const sx = v => frame.l + ((v - xMin) / ((xMax - xMin) || 1)) * (frame.r - frame.l)
  const sy = v => frame.b - ((v - yMin) / ((yMax - yMin) || 1)) * (frame.b - frame.t)
  const out = []

  // Softly tinted 2x2 quadrants: [top-left, top-right, bottom-left, bottom-right].
  const qBoxes = [
    [frame.l, frame.t, mx - frame.l, my - frame.t, tokens.panel2, 0.55],
    [mx, frame.t, frame.r - mx, my - frame.t, mix(tokens.paper, tokens.accent, tokens.dark ? 0.16 : 0.1), 0.9],
    [frame.l, my, mx - frame.l, frame.b - my, tokens.panel2, 0.25],
    [mx, my, frame.r - mx, frame.b - my, tokens.panel, 0.55],
  ]
  qBoxes.forEach(([x, y, w, h, fill, op]) => {
    out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" opacity="${op}"/>`)
  })
  out.push(`<rect x="${frame.l}" y="${frame.t}" width="${f(frame.r - frame.l)}" height="${f(frame.b - frame.t)}" fill="none" stroke="${tokens.rule}" stroke-width="1"/>`)
  out.push(`<line x1="${f(mx)}" y1="${frame.t}" x2="${f(mx)}" y2="${frame.b}" stroke="${tokens.ink3}" stroke-width="0.9" stroke-dasharray="3.5 2.5"/>`)
  out.push(`<line x1="${frame.l}" y1="${f(my)}" x2="${frame.r}" y2="${f(my)}" stroke="${tokens.ink3}" stroke-width="0.9" stroke-dasharray="3.5 2.5"/>`)

  // Quadrant corner labels.
  out.push(`<text x="${frame.l + 8}" y="${frame.t + 14}" class="dg-g" style="fill:${tokens.ink3}">${esc(quads[0])}</text>`)
  out.push(`<text x="${frame.r - 8}" y="${frame.t + 14}" class="dg-g" text-anchor="end" style="fill:${tokens.accentText}">${esc(quads[1])}</text>`)
  out.push(`<text x="${frame.l + 8}" y="${frame.b - 7}" class="dg-g" style="fill:${tokens.ink3}">${esc(quads[2])}</text>`)
  out.push(`<text x="${frame.r - 8}" y="${frame.b - 7}" class="dg-g" text-anchor="end" style="fill:${tokens.ink3}">${esc(quads[3])}</text>`)

  if (spec.x_label) out.push(`<text x="${f(mx)}" y="${H - 8}" class="dg-e" text-anchor="middle" style="fill:${tokens.ink2};font-weight:600">${esc(spec.x_label)} →</text>`)
  if (spec.y_label) out.push(`<text x="14" y="${f(my)}" class="dg-e" text-anchor="middle" transform="rotate(-90 14 ${f(my)})" style="fill:${tokens.ink2};font-weight:600">${esc(spec.y_label)} →</text>`)

  const groups = [...new Set(items.map(it => it.group).filter(Boolean))]
  items.forEach((it, i) => {
    const x = sx(Number(it.x))
    const y = sy(Number(it.y))
    const gIdx = it.group ? groups.indexOf(it.group) : i
    const color = tokens.chart[(gIdx >= 0 ? gIdx : 0) % tokens.chart.length]
    const r = Math.max(4, Math.min(11, 5.5 * (Number(it.size) || 1)))
    out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${color}" fill-opacity="0.88" stroke="${tokens.paper}" stroke-width="1.3"/>`)
    if (it.label) {
      const anchor = x > frame.r - 68 ? 'end' : 'start'
      const lx = anchor === 'end' ? x - r - 4 : x + r + 4
      out.push(`<text x="${f(lx)}" y="${f(y + 3)}" class="dg-s" text-anchor="${anchor}" style="fill:${tokens.ink};font-weight:560;paint-order:stroke;stroke:${tokens.paper};stroke-width:2.5px">${esc(it.label)}</text>`)
    }
  })
  return { markup: out.join(''), W, H }
}

function layersDiagram(spec, tokens) {
  const layers = spec.layers
  if (!Array.isArray(layers) || layers.length === 0) throw new Error('layers diagram needs a non-empty "layers" array')
  const W = 520
  const pad = 14
  const rowH = 44
  const gap = 12
  const labelW = 92
  const H = pad * 2 + layers.length * rowH + Math.max(0, layers.length - 1) * gap
  const out = []

  layers.forEach((layer, i) => {
    const y = pad + i * (rowH + gap)
    const kind = layer.kind ?? (i === 0 ? 'deep' : i === 1 ? 'accent' : i === layers.length - 1 ? 'muted' : 'default')
    const p = nodePalette(kind, tokens)
    // Outer tier band.
    out.push(`<rect x="${pad}" y="${f(y)}" width="${W - pad * 2}" height="${rowH}" rx="5" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.1" ${p.dash}/>`)
    out.push(`<text x="${pad + 12}" y="${f(y + rowH / 2 + 3.5)}" class="dg-t" style="fill:${p.text};font-size:10.4px">${esc(layer.label ?? `Layer ${i + 1}`)}</text>`)
    const items = Array.isArray(layer.items) ? layer.items : []
    if (items.length > 0) {
      const areaX = pad + labelW
      const areaW = W - pad * 2 - labelW - 10
      const itemGap = 7
      const iw = (areaW - (items.length - 1) * itemGap) / items.length
      const chipFill = kind === 'deep' || kind === 'accent' || kind === 'accent2'
        ? mix(p.fill, tokens.paper, 0.16)
        : tokens.paper
      const chipStroke = kind === 'deep' || kind === 'accent' || kind === 'accent2' ? p.text : tokens.rule
      items.forEach((item, k) => {
        const ix = areaX + k * (iw + itemGap)
        const iy = y + 8
        const ih = rowH - 16
        const txt = typeof item === 'string' ? item : String(item.label ?? '')
        out.push(`<rect x="${f(ix)}" y="${f(iy)}" width="${f(iw)}" height="${ih}" rx="3.5" fill="${chipFill}" stroke="${chipStroke}" stroke-width="0.7" stroke-opacity="0.45"/>`)
        out.push(`<text x="${f(ix + iw / 2)}" y="${f(iy + ih / 2 + 3.2)}" class="dg-s" text-anchor="middle" style="fill:${p.text};font-weight:560">${esc(txt)}</text>`)
      })
    }
    if (i < layers.length - 1) {
      const ax = pad + labelW / 2
      out.push(`<line x1="${f(ax)}" y1="${f(y + rowH)}" x2="${f(ax)}" y2="${f(y + rowH + gap - 2)}" stroke="${tokens.ink3}" stroke-width="1"/>`)
      out.push(arrowHead(ax, y + rowH + gap - 1, Math.PI / 2, tokens.ink3, 4.8))
    }
  })
  return { markup: out.join(''), W, H }
}

function erDiagram(spec, tokens) {
  const rawEntities = spec.entities
  if (!Array.isArray(rawEntities) || rawEntities.length === 0) throw new Error('er diagram needs a non-empty "entities" array')
  const relations = Array.isArray(spec.relations) ? spec.relations : Array.isArray(spec.edges) ? spec.edges : []
  const cols = Math.min(3, Math.max(1, spec.columns ?? (rawEntities.length <= 2 ? rawEntities.length : rawEntities.length === 4 ? 2 : 3)))
  const pad = 16
  const gapX = 28
  const gapY = 26
  const headerH = 26
  const rowH = 19
  const colW = Math.floor((520 - pad * 2 - (cols - 1) * gapX) / cols)
  const entities = rawEntities.map((e, i) => {
    const id = String(e.id ?? e.name ?? i)
    const name = String(e.label ?? e.name ?? id)
    const fields = Array.isArray(e.fields) ? e.fields.map(fld => (
      typeof fld === 'string'
        ? { name: fld, type: '', key: '' }
        : { name: String(fld.name ?? ''), type: String(fld.type ?? ''), key: String(fld.key ?? (fld.pk ? 'PK' : fld.fk ? 'FK' : '')).toUpperCase() }
    )) : []
    const h = headerH + Math.max(1, fields.length) * rowH + 6
    return { id, name, fields, col: i % cols, row: Math.floor(i / cols), w: colW, h, x: 0, y: 0, kind: e.kind ?? (i === 0 ? 'deep' : 'accent') }
  })
  const rowHeights = []
  for (const e of entities) rowHeights[e.row] = Math.max(rowHeights[e.row] ?? 0, e.h)
  const rowY = []
  let curY = pad
  for (let r = 0; r < rowHeights.length; r += 1) {
    rowY[r] = curY
    curY += rowHeights[r] + gapY
  }
  const byId = new Map()
  for (const e of entities) {
    e.x = pad + e.col * (colW + gapX)
    e.y = rowY[e.row]
    byId.set(e.id, e)
  }
  const W = 520
  const H = Math.max(120, curY - gapY + pad)
  const out = []

  // Relations behind entity cards.
  for (const rel of relations) {
    const a = byId.get(String(rel.from))
    const b = byId.get(String(rel.to))
    if (!a || !b) continue
    const sameRow = a.row === b.row
    let x1, y1, x2, y2, pathD
    if (sameRow) {
      const right = a.x < b.x
      x1 = right ? a.x + a.w : a.x
      x2 = right ? b.x : b.x + b.w
      y1 = a.y + headerH / 2 + 6
      y2 = b.y + headerH / 2 + 6
      const mx = (x1 + x2) / 2
      pathD = `M${f(x1)} ${f(y1)}C${f(mx)} ${f(y1)} ${f(mx)} ${f(y2)} ${f(x2)} ${f(y2)}`
    } else {
      const below = a.y < b.y
      x1 = a.x + a.w / 2
      y1 = below ? a.y + a.h : a.y
      x2 = b.x + b.w / 2
      y2 = below ? b.y : b.y + b.h
      const my = (y1 + y2) / 2
      pathD = `M${f(x1)} ${f(y1)}C${f(x1)} ${f(my)} ${f(x2)} ${f(my)} ${f(x2)} ${f(y2)}`
    }
    out.push(`<path d="${pathD}" fill="none" stroke="${tokens.ink3}" stroke-width="1.2" ${rel.dashed ? 'stroke-dasharray="4 3"' : ''}/>`)
    out.push(`<circle cx="${f(x1)}" cy="${f(y1)}" r="2.6" fill="${tokens.accent}"/>`)
    out.push(`<circle cx="${f(x2)}" cy="${f(y2)}" r="2.6" fill="${tokens.accent2}"/>`)
    const label = [rel.cardinality, rel.label].filter(Boolean).join(' ')
    if (label) {
      const lx = (x1 + x2) / 2
      const ly = (y1 + y2) / 2 - 4
      const tw = textWidth(label, 8.8) + 8
      out.push(`<rect x="${f(lx - tw / 2)}" y="${f(ly - 8.5)}" width="${f(tw)}" height="12.5" rx="3" fill="${tokens.paper}" stroke="${tokens.rule}" stroke-width="0.6"/>`)
      out.push(`<text x="${f(lx)}" y="${f(ly + 0.5)}" class="dg-e" text-anchor="middle" style="fill:${tokens.accentText};font-size:8.4px">${esc(label)}</text>`)
    }
  }

  for (const e of entities) {
    const p = nodePalette(e.kind, tokens)
    out.push(`<rect x="${f(e.x)}" y="${f(e.y)}" width="${f(e.w)}" height="${f(e.h)}" rx="5" fill="${tokens.paper}" stroke="${p.stroke}" stroke-width="1.15"/>`)
    out.push(`<path d="M${f(e.x)} ${f(e.y + headerH)}V${f(e.y + 5)}A5 5 0 0 1 ${f(e.x + 5)} ${f(e.y)}H${f(e.x + e.w - 5)}A5 5 0 0 1 ${f(e.x + e.w)} ${f(e.y + 5)}V${f(e.y + headerH)}Z" fill="${p.fill}"/>`)
    out.push(`<text x="${f(e.x + 9)}" y="${f(e.y + 16.5)}" class="dg-t" style="fill:${p.text};font-size:10.4px">${esc(e.name)}</text>`)
    e.fields.forEach((fld, idx) => {
      const fy = e.y + headerH + idx * rowH + 14
      if (idx > 0) out.push(`<line x1="${f(e.x + 1)}" x2="${f(e.x + e.w - 1)}" y1="${f(fy - 11.5)}" y2="${f(fy - 11.5)}" stroke="${tokens.rule}" stroke-width="0.45"/>`)
      let nameX = e.x + 9
      if (fld.key) {
        const kFill = fld.key === 'PK' ? tokens.accent : tokens.accent2
        const kFg = inkOn(kFill, '#141418', '#fdfaf3')
        out.push(`<rect x="${f(nameX)}" y="${f(fy - 8.5)}" width="17" height="10.5" rx="2" fill="${kFill}"/>`)
        out.push(`<text x="${f(nameX + 8.5)}" y="${f(fy - 0.5)}" class="dg-s" text-anchor="middle" style="fill:${kFg};font-size:7.2px;font-weight:700">${esc(fld.key)}</text>`)
        nameX += 21
      }
      out.push(`<text x="${f(nameX)}" y="${f(fy)}" class="dg-s" style="fill:${tokens.ink};font-weight:${fld.key === 'PK' ? 650 : 450}">${esc(fld.name)}</text>`)
      if (fld.type) {
        out.push(`<text x="${f(e.x + e.w - 8)}" y="${f(fy)}" class="dg-s" text-anchor="end" style="fill:${tokens.ink3};font-size:8.4px">${esc(fld.type)}</text>`)
      }
    })
  }
  return { markup: out.join(''), W, H }
}

function stateDiagram(spec, tokens) {
  const rawStates = spec.states
  if (!Array.isArray(rawStates) || rawStates.length === 0) throw new Error('state diagram needs a non-empty "states" array')
  const transitions = Array.isArray(spec.transitions) ? spec.transitions : Array.isArray(spec.edges) ? spec.edges : []
  const byId = new Map()
  const states = rawStates.map((s, i) => {
    const obj = typeof s === 'string' ? { id: s, label: s } : s
    const id = String(obj.id ?? obj.label ?? i)
    const label = String(obj.label ?? id)
    const w = Math.max(72, Math.min(132, textWidth(label, 10.6) + 24))
    const h = 34
    const st = {
      id, label, w, h,
      initial: Boolean(obj.initial),
      final: Boolean(obj.final || obj.accept),
      kind: obj.kind ?? (obj.initial ? 'accent' : obj.final ? 'deep' : 'default'),
      x: 0, y: 0,
    }
    byId.set(id, st)
    return st
  })

  // Arrange states along a clean horizontal flow or 2-row serpentine layout if > 4.
  const perRow = states.length <= 4 ? states.length : Math.ceil(states.length / 2)
  const padX = 28
  const padY = 32
  const gapX = 36
  const gapY = 58
  const rowWidths = []
  states.forEach((st, idx) => {
    const row = Math.floor(idx / perRow)
    rowWidths[row] = (rowWidths[row] ?? 0) + st.w + (idx % perRow > 0 ? gapX : 0)
  })
  const W = Math.max(460, ...rowWidths.map(rw => rw + padX * 2 + 24))
  const rows = Math.ceil(states.length / perRow)
  const H = padY * 2 + rows * 34 + Math.max(0, rows - 1) * gapY + 18

  for (let r = 0; r < rows; r += 1) {
    const slice = states.slice(r * perRow, (r + 1) * perRow)
    const totalW = slice.reduce((s, st) => s + st.w, 0) + Math.max(0, slice.length - 1) * gapX
    let x = (W - totalW) / 2
    const y = padY + r * (34 + gapY)
    for (const st of slice) {
      st.x = x
      st.y = y
      x += st.w + gapX
    }
  }

  const out = []
  // Initial entry dot.
  const init = states.find(s => s.initial) ?? states[0]
  if (init && init.x > 22) {
    const dx = init.x - 20
    const dy = init.y + init.h / 2
    out.push(`<circle cx="${f(dx)}" cy="${f(dy)}" r="5" fill="${tokens.accent}"/>`)
    out.push(`<line x1="${f(dx + 5)}" y1="${f(dy)}" x2="${f(init.x - 3)}" y2="${f(dy)}" stroke="${tokens.ink}" stroke-width="1.3"/>`)
    out.push(arrowHead(init.x - 1, dy, 0, tokens.ink, 5.5))
  }

  for (const tr of transitions) {
    const a = byId.get(String(tr.from))
    const b = byId.get(String(tr.to))
    if (!a || !b) continue
    const color = tr.dashed ? tokens.ink3 : tokens.accentText
    if (a.id === b.id) {
      // Self-loop above state.
      const cx = a.x + a.w / 2
      const top = a.y
      out.push(`<path d="M${f(cx - 10)} ${f(top)}C${f(cx - 22)} ${f(top - 26)} ${f(cx + 22)} ${f(top - 26)} ${f(cx + 10)} ${f(top - 1)}" fill="none" stroke="${color}" stroke-width="1.2" ${tr.dashed ? 'stroke-dasharray="3.5 2.5"' : ''}/>`)
      out.push(arrowHead(cx + 10, top - 1, Math.PI * 0.65, color, 5.5))
      if (tr.label) out.push(`<text x="${f(cx)}" y="${f(top - 22)}" class="dg-e" text-anchor="middle" style="fill:${color}">${esc(tr.label)}</text>`)
      continue
    }
    const ax = a.x + a.w / 2
    const ay = a.y + a.h / 2
    const bx = b.x + b.w / 2
    const by = b.y + b.h / 2
    const sameRow = Math.abs(ay - by) < 5
    let sx, sy, ex, ey, cx, cy
    if (sameRow && bx > ax) {
      sx = a.x + a.w; sy = ay; ex = b.x; ey = by
      cx = (sx + ex) / 2; cy = ay - (Math.abs(bx - ax) > 180 ? 28 : 8)
    } else if (sameRow) {
      sx = a.x; sy = ay + 6; ex = b.x + b.w; ey = by + 6
      cx = (sx + ex) / 2; cy = ay + 30
    } else {
      const down = by > ay
      sx = ax; sy = down ? a.y + a.h : a.y
      ex = bx; ey = down ? b.y : b.y + b.h
      cx = (sx + ex) / 2 + (down ? 16 : -16); cy = (sy + ey) / 2
    }
    out.push(`<path d="M${f(sx)} ${f(sy)}Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}" fill="none" stroke="${color}" stroke-width="1.25" ${tr.dashed ? 'stroke-dasharray="4 3"' : ''}/>`)
    const angle = Math.atan2(ey - cy, ex - cx)
    out.push(arrowHead(ex, ey, angle, color, 5.8))
    if (tr.label) {
      const lx = 0.25 * sx + 0.5 * cx + 0.25 * ex
      const ly = 0.25 * sy + 0.5 * cy + 0.25 * ey - 4
      const tw = textWidth(tr.label, 8.8) + 8
      out.push(`<rect x="${f(lx - tw / 2)}" y="${f(ly - 8)}" width="${f(tw)}" height="12" rx="3" fill="${tokens.paper}" opacity="0.92"/>`)
      out.push(`<text x="${f(lx)}" y="${f(ly + 1)}" class="dg-e" text-anchor="middle" style="fill:${color}">${esc(tr.label)}</text>`)
    }
  }

  for (const st of states) {
    const p = nodePalette(st.kind, tokens)
    out.push(`<rect x="${f(st.x)}" y="${f(st.y)}" width="${f(st.w)}" height="${f(st.h)}" rx="12" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.3"/>`)
    if (st.final) {
      out.push(`<rect x="${f(st.x + 3)}" y="${f(st.y + 3)}" width="${f(st.w - 6)}" height="${f(st.h - 6)}" rx="9" fill="none" stroke="${p.text}" stroke-width="0.9" opacity="0.75"/>`)
    }
    out.push(`<text x="${f(st.x + st.w / 2)}" y="${f(st.y + st.h / 2 + 3.6)}" class="dg-t" text-anchor="middle" style="fill:${p.text}">${esc(st.label)}</text>`)
  }
  return { markup: out.join(''), W, H }
}

function roadmapDiagram(spec, tokens) {
  const lanes = spec.lanes
  if (!Array.isArray(lanes) || lanes.length === 0) throw new Error('roadmap diagram needs a non-empty "lanes" array')
  const columns = Array.isArray(spec.columns) && spec.columns.length > 0 ? spec.columns : ['Q1', 'Q2', 'Q3', 'Q4']
  const W = 520
  const leftW = Math.min(110, Math.max(72, ...lanes.map(l => textWidth(l.label ?? '', 10) + 18)))
  const headerH = 26
  const laneH = 44
  const pad = 10
  const H = headerH + lanes.length * laneH + pad
  const colW = (W - leftW - pad) / columns.length
  const out = []

  // Header & column dividers.
  out.push(`<rect x="${leftW}" y="0" width="${f(W - leftW - pad)}" height="${headerH}" rx="4" fill="${tokens.panel}"/>`)
  columns.forEach((col, i) => {
    const x = leftW + i * colW
    if (i > 0) out.push(`<line x1="${f(x)}" x2="${f(x)}" y1="0" y2="${f(H - pad)}" stroke="${tokens.rule}" stroke-width="0.6" stroke-dasharray="3 3"/>`)
    out.push(`<text x="${f(x + colW / 2)}" y="16.5" class="dg-g" text-anchor="middle" style="fill:${tokens.accentText}">${esc(col)}</text>`)
  })

  lanes.forEach((lane, r) => {
    const y = headerH + r * laneH
    const color = tokens.chart[r % tokens.chart.length]
    if (r % 2 === 1) out.push(`<rect x="0" y="${f(y)}" width="${f(W - pad)}" height="${laneH}" fill="${tokens.panel2}" opacity="0.45"/>`)
    out.push(`<line x1="0" x2="${f(W - pad)}" y1="${f(y)}" y2="${f(y)}" stroke="${tokens.rule}" stroke-width="0.6"/>`)
    out.push(`<rect x="0" y="${f(y + 8)}" width="3" height="${laneH - 16}" rx="1.5" fill="${color}"/>`)
    out.push(`<text x="10" y="${f(y + laneH / 2 + 3.5)}" class="dg-t" style="fill:${tokens.ink};font-size:10px">${esc(lane.label ?? `Track ${r + 1}`)}</text>`)

    const items = Array.isArray(lane.items) ? lane.items : []
    for (const it of items) {
      const sIdx = Math.max(0, Math.min(columns.length - 0.1, Number(it.start ?? 0)))
      const span = Math.max(0.25, Number(it.span ?? (it.end !== undefined ? Number(it.end) - sIdx : 1)))
      const x = leftW + sIdx * colW + 3
      const bw = Math.min(W - pad - x - 2, Math.max(14, span * colW - 6))
      const by = y + 10
      const bh = laneH - 20
      if (it.milestone) {
        const mx = leftW + sIdx * colW + colW / 2
        const my = y + laneH / 2
        out.push(`<polygon points="${f(mx)},${f(my - 7)} ${f(mx + 7)},${f(my)} ${f(mx)},${f(my + 7)} ${f(mx - 7)},${f(my)}" fill="${tokens.accent2}" stroke="${tokens.paper}" stroke-width="1"/>`)
        if (it.label) out.push(`<text x="${f(mx + 10)}" y="${f(my + 3.2)}" class="dg-s" style="fill:${tokens.ink}">${esc(it.label)}</text>`)
      } else {
        const fg = inkOn(color, '#141418', '#fdfaf3')
        out.push(`<rect x="${f(x)}" y="${f(by)}" width="${f(bw)}" height="${bh}" rx="4" fill="${color}" opacity="0.88"/>`)
        if (typeof it.progress === 'number' && it.progress > 0 && it.progress < 1) {
          out.push(`<rect x="${f(x)}" y="${f(by)}" width="${f(bw * it.progress)}" height="${bh}" rx="4" fill="${color}"/>`)
        }
        const lbl = String(it.label ?? '')
        if (lbl && bw > 26) {
          out.push(`<text x="${f(x + 7)}" y="${f(by + bh / 2 + 3.2)}" class="dg-s" style="fill:${fg};font-weight:580">${esc(lbl)}</text>`)
        }
      }
    }
  })
  return { markup: out.join(''), W, H }
}

function vennDiagram(spec, tokens) {
  const sets = spec.sets
  if (!Array.isArray(sets) || sets.length < 2 || sets.length > 3) {
    throw new Error('venn diagram needs 2 or 3 entries in "sets"')
  }
  const W = 500
  const H = sets.length === 3 ? 270 : 220
  const cx = W / 2
  const cy = sets.length === 3 ? H / 2 + 12 : H / 2
  const R = sets.length === 3 ? 74 : 82
  const centers = sets.length === 2
    ? [[cx - 50, cy], [cx + 50, cy]]
    : [[cx - 48, cy + 28], [cx + 48, cy + 28], [cx, cy - 48]]
  const out = []

  sets.forEach((s, i) => {
    const [x, y] = centers[i]
    const color = tokens.chart[i % tokens.chart.length]
    out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${R}" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.6"/>`)
  })
  sets.forEach((s, i) => {
    const [x, y] = centers[i]
    const color = tokens.chart[i % tokens.chart.length]
    const offX = sets.length === 2 ? (i === 0 ? -24 : 24) : (i === 0 ? -26 : i === 1 ? 26 : 0)
    const offY = sets.length === 3 ? (i === 2 ? -24 : 18) : -12
    const label = typeof s === 'string' ? s : String(s.label ?? `Set ${i + 1}`)
    out.push(`<text x="${f(x + offX)}" y="${f(y + offY)}" class="dg-t" text-anchor="middle" style="fill:${color};font-weight:700">${esc(label)}</text>`)
    const items = typeof s === 'object' && Array.isArray(s.items) ? s.items : []
    items.slice(0, 3).forEach((it, k) => {
      out.push(`<text x="${f(x + offX)}" y="${f(y + offY + 15 + k * 13)}" class="dg-s" text-anchor="middle" style="fill:${tokens.ink2}">${esc(it)}</text>`)
    })
  })
  if (spec.overlap || spec.intersection) {
    const txt = String(spec.overlap ?? spec.intersection)
    const iy = sets.length === 3 ? cy + 4 : cy + 4
    out.push(`<text x="${f(cx)}" y="${f(iy)}" class="dg-t" text-anchor="middle" style="fill:${tokens.ink};font-size:10.5px;paint-order:stroke;stroke:${tokens.paper};stroke-width:3px">${esc(txt)}</text>`)
  }
  return { markup: out.join(''), W, H }
}

function cycleDiagram(spec, tokens) {
  const steps = spec.steps ?? spec.stages ?? spec.nodes
  if (!Array.isArray(steps) || steps.length < 3 || steps.length > 8) {
    throw new Error('cycle diagram needs 3 to 8 entries in "steps"')
  }
  const W = 520
  const H = 290
  const cx = W / 2
  const cy = H / 2
  const rx = 170
  const ry = 96
  const n = steps.length
  const out = []

  // Faint elliptical guide ring + directional arrows between consecutive stages.
  out.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${tokens.rule}" stroke-width="1" stroke-dasharray="3 3"/>`)
  const pos = steps.map((_, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2
    return { a, x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }
  })
  for (let i = 0; i < n; i += 1) {
    const a1 = pos[i].a + (Math.PI * 2 / n) * 0.24
    const a2 = pos[(i + 1) % n].a - (Math.PI * 2 / n) * 0.24
    const sx = cx + rx * Math.cos(a1)
    const sy = cy + ry * Math.sin(a1)
    const ex = cx + rx * Math.cos(a2)
    const ey = cy + ry * Math.sin(a2)
    const am = (a1 + a2) / 2
    const mx = cx + rx * 1.05 * Math.cos(am)
    const my = cy + ry * 1.05 * Math.sin(am)
    const color = tokens.chart[i % tokens.chart.length]
    out.push(`<path d="M${f(sx)} ${f(sy)}Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}" fill="none" stroke="${color}" stroke-width="1.6"/>`)
    out.push(arrowHead(ex, ey, Math.atan2(ey - my, ex - mx), color, 6))
  }

  if (spec.center) {
    out.push(`<circle cx="${cx}" cy="${cy}" r="42" fill="${tokens.panel}" stroke="${tokens.accent}" stroke-width="1.1"/>`)
    out.push(`<text x="${cx}" y="${cy + 4}" class="dg-t" text-anchor="middle" style="fill:${tokens.accentText}">${esc(spec.center)}</text>`)
  }

  steps.forEach((s, i) => {
    const obj = typeof s === 'string' ? { label: s } : s
    const label = String(obj.label ?? `Step ${i + 1}`)
    const sub = obj.sub ? String(obj.sub) : ''
    const w = Math.max(84, Math.min(124, Math.max(textWidth(label, 10.5), textWidth(sub, 8.6)) + 22))
    const h = sub ? 40 : 30
    const x = pos[i].x - w / 2
    const y = pos[i].y - h / 2
    const color = tokens.chart[i % tokens.chart.length]
    out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="6" fill="${tokens.paper}" stroke="${color}" stroke-width="1.4"/>`)
    out.push(`<circle cx="${f(x + 12)}" cy="${f(y + h / 2)}" r="7.5" fill="${color}"/>`)
    out.push(`<text x="${f(x + 12)}" y="${f(y + h / 2 + 3)}" class="dg-s" text-anchor="middle" style="fill:${inkOn(color, '#141418', '#fdfaf3')};font-weight:700;font-size:8.4px">${i + 1}</text>`)
    out.push(`<text x="${f(x + 25)}" y="${f(sub ? y + 16.5 : y + h / 2 + 3.5)}" class="dg-t" style="fill:${tokens.ink};font-size:10px">${esc(label)}</text>`)
    if (sub) out.push(`<text x="${f(x + 25)}" y="${f(y + 30)}" class="dg-s" style="fill:${tokens.ink3};font-size:8.4px">${esc(sub)}</text>`)
  })
  return { markup: out.join(''), W, H }
}

function fishboneDiagram(spec, tokens) {
  const categories = spec.categories ?? spec.causes
  if (!Array.isArray(categories) || categories.length === 0) throw new Error('fishbone diagram needs a non-empty "categories" array')
  const effect = String(spec.effect ?? spec.label ?? 'Effect')
  const W = 520
  const maxItems = Math.max(2, ...categories.map(c => (Array.isArray(c.items) ? c.items.length : 0)))
  const ribH = Math.max(76, 30 + maxItems * 18)
  const H = ribH * 2 + 28
  const cy = H / 2
  const headW = Math.max(78, Math.min(118, textWidth(effect, 10.5) + 20))
  const headX = W - headW - 10
  const spineStart = 20
  const out = []

  // Central spine & effect head.
  out.push(`<line x1="${spineStart}" y1="${f(cy)}" x2="${f(headX - 4)}" y2="${f(cy)}" stroke="${tokens.ink}" stroke-width="2"/>`)
  out.push(arrowHead(headX, cy, 0, tokens.ink, 7.5))
  const hp = nodePalette('deep', tokens)
  out.push(`<rect x="${f(headX)}" y="${f(cy - 20)}" width="${f(headW)}" height="40" rx="6" fill="${hp.fill}" stroke="${hp.stroke}" stroke-width="1.2"/>`)
  out.push(`<text x="${f(headX + headW / 2)}" y="${f(cy + 4)}" class="dg-t" text-anchor="middle" style="fill:${hp.text}">${esc(effect)}</text>`)

  const pairs = Math.ceil(categories.length / 2)
  const usable = headX - spineStart - 46
  const stepX = usable / Math.max(1, pairs)

  categories.forEach((cat, idx) => {
    const top = idx % 2 === 0
    const col = Math.floor(idx / 2)
    const joinX = spineStart + 36 + col * stepX + (top ? 16 : 0)
    const tipX = Math.max(24, joinX - 40)
    const tipY = top ? 22 : H - 22
    const color = tokens.chart[idx % tokens.chart.length]
    out.push(`<line x1="${f(tipX)}" y1="${f(tipY)}" x2="${f(joinX)}" y2="${f(cy)}" stroke="${color}" stroke-width="1.5"/>`)
    const lbl = String(cat.label ?? `Cause ${idx + 1}`)
    const tw = textWidth(lbl, 9.6) + 14
    const bx = Math.max(6, Math.min(headX - tw - 6, tipX - tw / 2))
    const by = top ? 4 : H - 22
    out.push(`<rect x="${f(bx)}" y="${f(by)}" width="${f(tw)}" height="18" rx="3.5" fill="${color}"/>`)
    out.push(`<text x="${f(bx + tw / 2)}" y="${f(by + 12.2)}" class="dg-s" text-anchor="middle" style="fill:${inkOn(color, '#141418', '#fdfaf3')};font-weight:650">${esc(lbl)}</text>`)

    const items = Array.isArray(cat.items) ? cat.items : []
    items.forEach((item, k) => {
      const frac = (k + 1) / (items.length + 1)
      const rx = tipX + (joinX - tipX) * frac
      const ry = tipY + (cy - tipY) * frac
      const subLen = 22
      out.push(`<line x1="${f(rx - subLen)}" y1="${f(ry)}" x2="${f(rx)}" y2="${f(ry)}" stroke="${tokens.ink3}" stroke-width="0.9"/>`)
      out.push(`<text x="${f(rx - subLen - 3)}" y="${f(ry + 3)}" class="dg-s" text-anchor="end" style="fill:${tokens.ink2};font-size:8.6px">${esc(item)}</text>`)
    })
  })
  return { markup: out.join(''), W, H }
}

/**
 * Render a declarative diagram spec to inline SVG.
 * @param spec - { type: flow|graph|gantt|tree|hierarchy|sequence|mindmap|quadrant|layers|er|schema|state|roadmap|venn|cycle|fishbone, ... }
 * @param tokens - the theme palette.
 */
export function renderDiagram(spec, tokens) {
  if (typeof spec !== 'object' || spec === null) throw new Error('diagram spec must be a JSON object')
  const type = spec.type ?? 'flow'
  let res
  if (type === 'flow' || type === 'graph') res = flowDiagram(spec, tokens)
  else if (type === 'gantt') res = ganttDiagram(spec, tokens)
  else if (type === 'tree' || type === 'hierarchy') res = treeDiagram(spec, tokens)
  else if (type === 'sequence') res = sequenceDiagram(spec, tokens)
  else if (type === 'mindmap') res = mindmapDiagram(spec, tokens)
  else if (type === 'quadrant') res = quadrantDiagram(spec, tokens)
  else if (type === 'layers') res = layersDiagram(spec, tokens)
  else if (type === 'er' || type === 'schema') res = erDiagram(spec, tokens)
  else if (type === 'state') res = stateDiagram(spec, tokens)
  else if (type === 'roadmap') res = roadmapDiagram(spec, tokens)
  else if (type === 'venn') res = vennDiagram(spec, tokens)
  else if (type === 'cycle') res = cycleDiagram(spec, tokens)
  else if (type === 'fishbone') res = fishboneDiagram(spec, tokens)
  else throw new Error(`unknown diagram type "${type}"; use ${DIAGRAM_TYPES.join(', ')}`)
  return `<svg class="diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(res.W)} ${f(res.H)}" role="img">${res.markup}</svg>`
}
