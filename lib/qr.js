// Zero-dependency ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level M,
// Versions 1–8 up to 152 UTF-8 bytes). Produces crisp flat vector <path> SVG in
// theme colours, 100% offline.

// Version table for ECC Level M: [totalCodewords, ecCodewordsPerBlock, group1Blocks, group1DataCw, group2Blocks, group2DataCw, alignCoords]
const VERSIONS_M = [
  null,
  [26, 10, 1, 16, 0, 0, []],
  [44, 16, 1, 28, 0, 0, [6, 18]],
  [70, 26, 1, 44, 0, 0, [6, 22]],
  [100, 18, 2, 32, 0, 0, [6, 26]],
  [134, 24, 2, 43, 0, 0, [6, 30]],
  [172, 16, 4, 27, 0, 0, [6, 34]],
  [196, 18, 4, 31, 0, 0, [6, 22, 38]],
  [242, 22, 2, 38, 2, 39, [6, 24, 42]],
]

// GF(256) with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGenerator(degree) {
  let poly = [1]
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0)
    const root = GF_EXP[i]
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], root)
    }
    poly = next
  }
  return poly
}

function rsEncode(data, ecCount) {
  const gen = rsGenerator(ecCount)
  const rem = new Uint8Array(ecCount)
  for (const byte of data) {
    const factor = byte ^ rem[0]
    rem.copyWithin(0, 1)
    rem[ecCount - 1] = 0
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) rem[j] ^= gfMul(gen[j + 1], factor)
    }
  }
  return rem
}

function bchFormatBits(mask) {
  // ECC Level M = 00 -> 5-bit data = (0 << 3) | mask
  const data = mask & 7
  let rem = data << 10
  for (let i = 4; i >= 0; i -= 1) {
    if (rem & (1 << (i + 10))) rem ^= 0x537 << i
  }
  return ((data << 10) | rem) ^ 0x5412
}

function bchVersionBits(ver) {
  let rem = ver << 12
  for (let i = 5; i >= 0; i -= 1) {
    if (rem & (1 << (i + 12))) rem ^= 0x1f25 << i
  }
  return (ver << 12) | rem
}

function encodeMatrix(text) {
  const bytes = Buffer.from(String(text), 'utf8')
  let ver = 0
  for (let v = 1; v < VERSIONS_M.length; v += 1) {
    const [, , g1b, g1d, g2b, g2d] = VERSIONS_M[v]
    const cap = g1b * g1d + g2b * g2d
    // Byte mode header: 4 bits mode + 8 bits len (versions 1-9) = 12 bits -> 2 bytes overhead
    if (bytes.length + 2 <= cap) { ver = v; break }
  }
  if (!ver) throw new Error(`QR payload too long (${bytes.length} bytes; max 150 UTF-8 bytes)`)

  const [, ecPerBlock, g1b, g1d, g2b, g2d, aligns] = VERSIONS_M[ver]
  const totalData = g1b * g1d + g2b * g2d

  // Bit buffer: mode=0100 (4b), count (8b), bytes, terminator (<=4b), pad to byte, 0xEC/0x11 pad.
  const bits = []
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(bytes.length, 8)
  for (const b of bytes) pushBits(b, 8)
  const capBits = totalData * 8
  pushBits(0, Math.min(4, capBits - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  const cw = []
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0
    for (let k = 0; k < 8; k += 1) b = (b << 1) | bits[i + k]
    cw.push(b)
  }
  let padToggle = 0
  while (cw.length < totalData) {
    cw.push(padToggle ? 0x11 : 0xec)
    padToggle ^= 1
  }

  // Split blocks & compute RS ECC.
  const blocks = []
  let offset = 0
  for (let i = 0; i < g1b; i += 1) {
    const d = cw.slice(offset, offset + g1d)
    offset += g1d
    blocks.push({ d, e: rsEncode(d, ecPerBlock) })
  }
  for (let i = 0; i < g2b; i += 1) {
    const d = cw.slice(offset, offset + g2d)
    offset += g2d
    blocks.push({ d, e: rsEncode(d, ecPerBlock) })
  }

  // Interleave codewords.
  const finalCw = []
  const maxD = Math.max(g1d, g2d)
  for (let i = 0; i < maxD; i += 1) {
    for (const b of blocks) if (i < b.d.length) finalCw.push(b.d[i])
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const b of blocks) finalCw.push(b.e[i])
  }

  const size = ver * 4 + 17
  const modules = Array.from({ length: size }, () => new Uint8Array(size))
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size))

  const setFunc = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return
    modules[r][c] = dark ? 1 : 0
    isFunc[r][c] = 1
  }

  // Finder patterns + separators.
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = r0 + dr
        const c = c0 + dc
        if (r < 0 || r >= size || c < 0 || c >= size) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const dark = inOuter && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
        setFunc(r, c, dark)
      }
    }
  }
  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)

  // Timing patterns.
  for (let i = 8; i < size - 8; i += 1) {
    setFunc(6, i, i % 2 === 0)
    setFunc(i, 6, i % 2 === 0)
  }

  // Alignment patterns.
  for (const r of aligns) {
    for (const c of aligns) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc))
          setFunc(r + dr, c + dc, dist !== 1)
        }
      }
    }
  }

  // Reserve format info & dark module.
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunc(8, i, false)
      setFunc(i, 8, false)
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    setFunc(8, i, false)
    setFunc(i, 8, false)
  }
  setFunc(size - 8, 8, true)

  // Version info for v >= 7.
  if (ver >= 7) {
    const vbits = bchVersionBits(ver)
    for (let i = 0; i < 18; i += 1) {
      const bit = Boolean((vbits >>> i) & 1)
      const r = Math.floor(i / 3)
      const c = size - 11 + (i % 3)
      setFunc(r, c, bit)
      setFunc(c, r, bit)
    }
  }

  // Place data bits in upward/downward zigzag.
  let bitIdx = 0
  const totalBits = finalCw.length * 8
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    const upward = ((right + 1) & 2) === 0
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step
      for (let dx = 0; dx < 2; dx += 1) {
        const c = right - dx
        if (isFunc[r][c]) continue
        let dark = false
        if (bitIdx < totalBits) {
          dark = Boolean((finalCw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1)
          bitIdx += 1
        }
        modules[r][c] = dark ? 1 : 0
      }
    }
  }

  const maskPredicates = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ]

  const applyFormat = (grid, mask) => {
    const fbits = bchFormatBits(mask)
    for (let i = 0; i <= 5; i += 1) grid[8][i] = (fbits >>> i) & 1
    grid[8][7] = (fbits >>> 6) & 1
    grid[8][8] = (fbits >>> 7) & 1
    grid[7][8] = (fbits >>> 8) & 1
    for (let i = 9; i < 15; i += 1) grid[14 - i][8] = (fbits >>> i) & 1
    for (let i = 0; i < 8; i += 1) grid[size - 1 - i][8] = (fbits >>> i) & 1
    for (let i = 8; i < 15; i += 1) grid[8][size - 15 + i] = (fbits >>> i) & 1
    grid[size - 8][8] = 1
  }

  const scoreMask = grid => {
    let penalty = 0
    let darkCount = 0
    for (let r = 0; r < size; r += 1) {
      let runLen = 1
      let prev = grid[r][0]
      darkCount += prev
      for (let c = 1; c < size; c += 1) {
        const cur = grid[r][c]
        darkCount += cur
        if (cur === prev) runLen += 1
        else { if (runLen >= 5) penalty += runLen - 2; prev = cur; runLen = 1 }
      }
      if (runLen >= 5) penalty += runLen - 2
    }
    for (let c = 0; c < size; c += 1) {
      let runLen = 1
      let prev = grid[0][c]
      for (let r = 1; r < size; r += 1) {
        const cur = grid[r][c]
        if (cur === prev) runLen += 1
        else { if (runLen >= 5) penalty += runLen - 2; prev = cur; runLen = 1 }
      }
      if (runLen >= 5) penalty += runLen - 2
    }
    for (let r = 0; r < size - 1; r += 1) {
      for (let c = 0; c < size - 1; c += 1) {
        const v = grid[r][c]
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) penalty += 3
      }
    }
    const pct = (darkCount * 100) / (size * size)
    penalty += Math.floor(Math.abs(pct - 50) / 5) * 10
    return penalty
  }

  let bestGrid = null
  let bestPenalty = Infinity
  for (let m = 0; m < 8; m += 1) {
    const pred = maskPredicates[m]
    const grid = modules.map((row, r) => {
      const copy = new Uint8Array(row)
      for (let c = 0; c < size; c += 1) {
        if (!isFunc[r][c] && pred(r, c)) copy[c] ^= 1
      }
      return copy
    })
    applyFormat(grid, m)
    const p = scoreMask(grid)
    if (p < bestPenalty) {
      bestPenalty = p
      bestGrid = grid
    }
  }
  return { size, grid: bestGrid }
}

/**
 * Render a crisp offline SVG QR code.
 * @param {string} text - URL, DOI or short string (<= 150 UTF-8 bytes)
 * @param {{ fg?: string, bg?: string, quiet?: number, className?: string }} [opts]
 */
export function renderQrSvg(text, { fg = '#111111', bg = '#ffffff', quiet = 2, className = 'qr-svg' } = {}) {
  const { size, grid } = encodeMatrix(text)
  const total = size + quiet * 2
  const parts = []
  for (let r = 0; r < size; r += 1) {
    let c = 0
    while (c < size) {
      if (!grid[r][c]) { c += 1; continue }
      const start = c
      while (c < size && grid[r][c]) c += 1
      parts.push(`M${start + quiet},${r + quiet}h${c - start}v1h${start - c}z`)
    }
  }
  const safeLabel = String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  return `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR: ${safeLabel}"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${parts.join('')}" fill="${fg}"/></svg>`
}
