// Vector plates for the themed collections. Roundels and specimens use a
// centred 100-unit square. Panoramas span the available width at any ratio.
import { mix } from './color.js'

const f = n => +n.toFixed(2)
const rad = a => Math.PI * a / 180
const times = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const turn = (a, body) => `<g transform="rotate(${f(a)})">${body}</g>`
const at = (x, y, scale, body) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(scale)})">${body}</g>`
const centred = (w, h, body) => at(w / 2, h / 2, Math.min(w, h) / 100, body)
const path = (d, fill, opacity = 1) => `<path d="${d}" fill="${fill}" opacity="${f(opacity)}"/>`
const line = (d, ink, weight = 0.2, opacity = 1) => `<path d="${d}" stroke="${ink}" fill="none" stroke-width="${f(weight)}" opacity="${f(opacity)}"/>`
const dot = (x, y, r, fill, opacity = 1) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" opacity="${f(opacity)}"/>`
const ring = (r, ink, weight = .25) => `<circle r="${r}" stroke="${ink}" stroke-width="${weight}" fill="none"/>`
const polyline = (n, point) => 'M' + Array.from({ length: n }, (_, i) => point(i / (n - 1)).map(f).join(' ')).join('L')
const closed = (d, h) => d + `V${h}H0Z`
const birds = (rng, w, h, ink) => times(5, i => at(w * (.57 + i * .051), h * rng.range(.24, .4), rng.range(.3, .82),
  turn(rng.range(-16, 16), path('M-5 -2Q-1 -2 0 0Q2 -2 5 -1.8Q2 -1.5 0 1Q-2 -1.6 -5 -2', ink))))

export const PLATES = {
  peaks(rng, w, h, c) {
    const bands = Array.from({ length: 7 }, (_, i) => [(.08 + i * .139) + rng.range(-.035, .035), rng.range(.23, .68), rng.range(.004, .016)])
    const trace = t => bands.reduce((s, [x, a, b]) => s + a / (1 + ((t - x) / b) ** 2), 0)
    const base = h * .95
    const traces = times(21, i => {
      const d = polyline(360, t => [t * w, base - h * (i * .012 + trace(t + i * .003) * (.65 + i * .014))])
      return line(d, mix(c.fg2, c.fg3, i / 20), i === 0 ? .62 : .24, .96 - i * .023)
    })
    return times(41, i => line(`M${f(w * i / 40)} ${f(base)}v${i % 5 ? 1.2 : 3}`, c.fg, .18))
      + times(5, i => line(`M0 ${f(base - h * .15 * i)}H${w}`, c.fg, .12, .4)) + traces
      + bands.map(([x, a]) => dot(w * x, base - h * a * .65, .78, c.fg2)).join('')
  },

  facets(rng, w, h, c) {
    const shard = (x, y, size, angle, ink) => at(x, y, size, turn(angle,
      path('M-13 8L-13 -22L-4 -39L12 -26L12 7L0 17Z', ink, .22)
      + path('M-13 -22L-4 -39L0 -16L-13 8Z', ink, .42)
      + path('M0 -16L12 -26L12 7L0 17Z', ink, .65)
      + path('M0 -16L-4 -39L12 -26Z', c.bg, .56)
      + line('M-13 8L-13 -22L-4 -39L12 -26V7L0 17ZM-13 -22L0 -16L12 -26M-4 -39L0 -16V17', ink, .26)
      + times(6, i => line(`M-12 ${-16 + i * 3}l10 6`, ink, .22, .5))))
    const axis = line(`M${f(w / 2)} 0V${h}`, c.fg2, .12, .5)
    const marks = [1, -1].map(side => times(3, i => dot(w / 2, h / 2 + side * (.62 + i * .085) * w, .95 - .25 * i, c.fg2))).join('')
    return (h > 1.8 * w ? axis + marks : '') + centred(w, h, ring(42, c.fg3, .15) + line('M-48 0H48M0 -49V49', c.fg, .16, .4)
      + shard(-12, 9, .92, rng.range(-36, -21), c.fg3) + shard(4, 0, 1.19, rng.range(4, 19), c.fg2)
      + shard(15, 21, .78, 44, c.fg4) + shard(-4, 26, .82, -10, c.fg2)
      + times(14, i => turn(i * 360 / 14, dot(0, -46, rng.range(.16, .7), c.fg2))))
  },

  guilloche(rng, w, h, c) {
    const n = rng.int(11, 17)
    const lace = times(14, i => line(polyline(421, t => {
      const a = t * Math.PI * 2
      const r = 33 + 5 * Math.sin(a * n + i * .32) + i * .36
      return [r * Math.cos(a), r * Math.sin(a)]
    }), i % 3 ? c.fg2 : c.fg3, .19))
    return centred(w, h, ring(47, c.fg2, .55) + ring(45.7, c.fg3) + lace + ring(25, c.fg3, .5)
      + times(72, i => turn(i * 5, line(`M0 -23v${i % 6 ? 1.3 : 3.6}`, c.fg2, .35)))
      + times(8, i => turn(i * 45, path('M0 -18Q9 -9 0 -2Q-9 -9 0 -18', i % 2 ? c.fg3 : c.fg2, .84)
        + line('M0 -16V-5', c.bg, .25))) + dot(0, 0, 2, c.fg3))
  },

  pavilion(rng, w, h, c) {
    const grid = times(25, i => line(`M${i * 10} 0V${h}M0 ${i * 10}H${w}`, c.fg, .12, .36))
    const floors = rng.int(3, 5)
    const deck = 'M-53 0L11 -27L53 -8L-11 19Z'
    return grid + centred(w, h, at(0, 10, .77, times(floors, i => at(0, 16 - i * 11, 1,
      path(deck, c.bg) + path(deck, c.fg2, .1) + line(deck, c.fg2, .45)
      + line('M-53 0v2l42 19L53 -6v-2M-11 19v2', c.fg2, .4)
      + (i === floors - 1 ? times(16, j => line(`M${-53 + j * 4} ${f(-j * 27 / 16)}l42 19`, c.fg2, .15))
        : times(9, j => line(`M${-11 + j * 7} ${f(15 - j * 2.95)}v-10M${-11 - j * 4.5} ${f(15 - j * 2.04)}v-10`, c.fg2, .55)))
    )) + line('M-53 -52V12M53 -52V9M-60 3L21 -31M-18 22L62 -12', c.fg, .18)))
  },

  envelope(rng, w, h, c) {
    const skew = rng.range(-18, 18)
    return centred(w, h, turn(skew, ring(43, c.fg, .18)
      + times(100, i => {
        const t = i * Math.PI / 50
        const p = a => [f(43 * Math.cos(a)), f(43 * Math.sin(a))].join(' ')
        return line(`M${p(t)}L${p(2 * t)}`, i % 5 ? c.fg2 : c.fg3, i % 5 ? .19 : .38, .86)
      }) + times(10, i => turn(i * 36, dot(43, 0, .87, c.fg2)))))
  },

  quill(rng, w, h, c) {
    const feather = times(53, i => {
      const y = -42 + i * 1.24
      const length = Math.sin(Math.PI * (i + 1) / 54) ** .67 * rng.range(12, 16)
      const x = .004 * y * y
      return [-1, 1].map(side => {
        const dx = side * length * (side > 0 ? .62 : 1)
        return path(`M${f(x)} ${f(y)}q${f(dx)} -6 ${f(dx)} -15q1 10 ${f(-dx)} 17`, i % 7 === 0 ? c.fg3 : c.fg2, rng.range(.52, 1))
      }).join('')
    })
    return centred(w, h, turn(rng.range(30, 44), at(0, 6, .9, feather
      + path('M8 -45Q-4 4 7 49Q-7 8 8 -45', c.fg))) + line('M-44 40Q-8 36 39 40M-30 42H27', c.fg3, .4))
  },

  rosette(rng, w, h, c) {
    const petals = rng.int(10, 13)
    return centred(w, h, ring(48, c.fg2, .65) + ring(46.6, c.fg2) + ring(40, c.fg2, .5)
      + times(36, i => turn(i * 10, path('M0 -46Q5 -43 0 -41Q-5 -43 0 -46', c.fg2, .85) + dot(0, -43.3, .72, c.bg)))
      + times(petals, i => turn(i * 360 / petals,
        path('M0 -39C0 -34 11 -33 5 -24Q0 -22 0 -17Q0 -22 -5 -24C-11 -33 0 -34 0 -39', c.fg2, .9)
        + line('M0 -35V-22M0 -25Q-6 -28 -3 -31M0 -25Q6 -28 3 -31', c.bg, .57)
        + turn(180 / petals, path('M0 -36Q8 -28 0 -24Q-8 -28 0 -36', c.fg3, .55))))
      + ring(17, c.fg2, .65) + times(8, i => turn(i * 45, path('M0 -16Q8 -12 0 -2Q-8 -12 0 -16', c.fg2)))
      + dot(0, 0, 3, c.bg) + dot(0, 0, 2, c.fg2))
  },

  fan(rng, w, h, c) {
    const n = rng.int(12, 16) * 2
    const point = (i, r) => [f(r * Math.sin(rad(i * 136 / n - 68))), f(-r * Math.cos(rad(i * 136 / n - 68)))].join(' ')
    return centred(w, h, at(0, 35, 1, times(n, i => {
      const shade = mix(c.fg2, c.fg4, i / n * .62)
      return path(`M${point(i, 32)}L${point(i, 71)}L${point(i + 1, 71)}L${point(i + 1, 32)}Z`, shade, i % 2 ? .95 : .68)
        + line(`M0 0L${point(i, 32)}M${point(i, 68)}L${point(i + 1, 68)}`, c.fg, .41)
    }) + line(`M${point(0, 72)}L0 0L${point(n, 72)}`, c.fg, 1.5)
      + dot(0, 0, 2.2, c.fg4) + dot(0, 0, .9, c.fg)
      + dot(20, -49, 8.4, c.bg, .88) + line('M-61 -27Q-35 -52 -14 -41T27 -37T61 -27', c.bg, .5)))
  },

  deco(rng, w, h, c) {
    const n = rng.int(7, 10)
    return centred(w, h, times(n, i => {
      const r = 5 + i * 37 / n
      return line(`M${f(-r)} 52V-5a${f(r)} ${f(r)} 0 0 1 ${f(2 * r)} 0V52`, c.fg2, i % 3 ? .27 : .72, .95)
    }) + dot(0, -6, 8, c.fg2) + ring(46, c.fg2, .4)
      + path('M-48 3L0 40L48 3V54H-48Z', c.bg)
      + times(10, i => line(`M-48 ${i * 3 + 2}l48 37l48 -37`, c.fg2, i % 3 ? .23 : .75))
      + path('M0 8L3 24L0 35L-3 24Z', c.fg2))
  },

  film(rng, w, h, c) {
    const sun = rng.range(.34, .68)
    const hills = times(4, i => {
      const d = polyline(90, t => [w * t, h * (.56 + i * .095 + .09 * Math.cos(6 * t + i * 2) + .02 * Math.sin(24 * t + i))])
      return path(closed(d, h), mix(c.fg2, c.bg, .32 + i * .22))
    })
    return path(`M0 0H${w}V${h}H0Z`, c.fg2) + dot(sun * w, .44 * h, .23 * Math.min(w, h), c.bg, .9)
      + times(32, i => line(`M0 ${f((.34 + i * .019) * h)}H${w}`, c.fg2, .15 + .028 * i)) + hills
      + [0, .91 * h].map(y => at(0, y, 1, path(`M0 0H${w}V${h * .09}H0Z`, c.bg)
        + times(20, i => `<rect x="${f((i + .28) * w / 20)}" y="${f(h * .024)}" width="${f(w * .022)}" height="${f(h * .042)}" rx=".55" fill="${c.fg}"/>`))).join('')
  },

  cutouts(rng, w, h, c) {
    const tilt = rng.range(-24, -8)
    const r = Math.min(w, h)
    return at(w / 2, h / 2, r / 100,
      turn(tilt, path('M-59 -155H13V22H-59Z', c.fg2) + path('M-8 -25H74V154H-8Z', c.fg3))
      + dot(-24, 29, 34, c.fg4) + dot(32, -44, 35, c.bg)
      + turn(-tilt * 2, times(14, i => line(`M${i * 3 - 23} -73v145`, c.fg, 1.5)))
      + path('M-55 111Q-25 38 88 73V180H-55Z', c.fg2))
  },

  roses(rng, w, h, c) {
    const bloom = size => at(0, 0, size, times(4, j => times(6, i => turn(i * 60 + j * 27 + rng.range(-8, 8),
      at(0, 0, 1 - .21 * j, path('M0 0C-20 -7 -12 -20 -4 -17Q0 -21 6 -18C16 -18 17 -6 0 0', mix(c.bg, c.fg2, .34 + j * .2))
        + line('M-8 -11Q0 -19 9 -12', c.bg, .45, .65))))) + dot(0, 0, 1.9, c.fg4))
    return centred(w, h, line('M-9 47Q-13 13 5 -30M-11 36Q-18 4 -44 -2M-8 23Q10 1 55 -2', c.fg3, .7)
      + [[-11, 36, -64], [-10, 44, 60], [7, 11, 96], [29, 2, 58], [-29, 4, -83], [0, -16, 44], [-3, -10, -42]]
        .map(([x, y, a]) => at(x, y, 1, turn(a, path('M0 0Q-12 -17 1 -28Q12 -12 0 0', c.fg3, rng.range(.52, .86))
          + line('M0 0Q-2 -10 1 -26', c.bg, .38)))).join('')
      + at(-35, -8, 1, bloom(.7)) + at(34, -5, 1, bloom(.82)) + at(0, -26, 1, bloom(1.18)))
  },

  fronds(rng, w, h, c) {
    const fern = (a, scale, ink) => turn(a, at(0, 0, scale,
      line('M0 0Q-8 -43 2 -99', ink, .83) + times(29, i => {
        const t = i / 29
        const x = -16 * t * (1 - t) + 2 * t * t
        const y = -86 * t - 13 * t * t
        const width = 22 * Math.sin((.15 + t * .85) * Math.PI) ** .78
        return [-1, 1].map(s => at(x, y, 1, turn(s * rng.range(41, 61),
          `<g transform="scale(1 ${f(width / 22)})">` + path('M0 0Q-4 -12 0 -22Q4 -12 0 0', ink, rng.range(.69, .95))
          + line('M0 0V-19', c.bg, .19, .62) + '</g>'))).join('')
      })))
    return centred(w, h, at(0, Math.min(h / w * 41, 99), Math.min(h / w, 2),
      fern(-28, .74, c.fg4) + fern(22, .75, c.fg3) + fern(1, .93, c.fg2)))
  },

  ridgelines(rng, w, h, c) {
    const sun = dot(w * rng.range(.24, .48), .29 * h, .104 * Math.min(w, h), c.fg3, .88)
    return sun + times(7, i => {
      const phase = rng.range(0, 6)
      const height = t => h * (.46 + i * .086 + .127 * Math.sin(t * 6 + phase)
        + .042 * Math.cos(14 * t + i) + .019 * Math.sin(29 * t + phase) + rng.range(-.012, .012))
      const shade = mix(c.bg, c.fg2, (i + 1) / 7)
      const mountain = path(closed(polyline(150, t => [t * w, height(t)]), h), shade)
      const forest = i < 4 ? '' : times(87, () => {
        const t = rng()
        return at(t * w, height(t) + 2, rng.range(.28, .84), path('M0 -10L-1 -7H-.5L-2 -4H-1L-2.5 0H2.5L1 -4H2L.5 -7H1Z', shade))
      })
      return mountain + forest
    }) + birds(rng, w, h, c.fg)
  },

  dunes(rng, w, h, c) {
    const sun = dot(w * rng.range(.56, .8), h * .26, Math.min(w, h) * .18, c.fg2)
    return sun + times(5, i => {
      const y = h * (.47 + .128 * i)
      const x = w * (i % 2 ? rng.range(.57, .8) : rng.range(.13, .42))
      const ink = mix(c.fg2, c.bg, .23 + i * .175)
      const d = `M0 ${f(y + .13 * h)}Q${f(x * .58)} ${f(y)} ${f(x)} ${f(y - .09 * h)}C${f(x + .18 * w)} ${f(y - .08 * h)} ${f(w * .77)} ${f(y + .13 * h)} ${w} ${f(y)}`
      return path(closed(d, h), ink) + line(d, c.fg2, .28, .54)
        + path(`M${f(x)} ${f(y - .09 * h)}q${f(w * -.11)} ${f(h * .075)} ${f(w * .18)} ${f(h * .29)}L0 ${f(y + .28 * h)}V${f(y + .13 * h)}Q${f(x * .58)} ${f(y)} ${f(x)} ${f(y - .09 * h)}Z`, c.bg, .36)
    })
  },

  compass(rng, w, h, c) {
    const rose = times(16, i => {
      const r = i % 2 ? 19 : i % 4 ? 29 : 39
      return turn(i * 22.5, path(`M0 -${r}L4 -4L0 0L-4 -4Z`, i % 2 ? c.fg4 : c.fg2)
        + path(`M0 -${r - 2}L3 -4L0 0Z`, c.bg))
    })
    return centred(w, h, turn(rng.range(-15, 15),
      times(12, i => turn(i * 30, line('M-40 -23L40 23M-40 -23L40 -23', c.fg3, .15, .51)))
      + [28, 39, 44, 47].map(r => ring(r, c.fg2, r === 44 ? .62 : .26)).join('')
      + times(120, i => turn(i * 3, line(`M0 -44v${i % 5 ? 2 : 5}`, c.fg, i % 5 ? .19 : .46)))
      + rose + dot(0, 0, 4, c.fg3) + dot(0, 0, 2, c.bg)))
  },

  curtains(rng, w, h, c) {
    const phase = rng.range(-1.1, 1.1)
    const stars = times(140, () => dot(rng() * w, rng() * h, rng.range(.07, .47), c.fg, rng.range(.5, 1)))
    const glow = times(63, i => {
      const u = i / 62
      const d = polyline(96, t => [w * t, h * (.28 + u * .38 + .16 * Math.sin(5.8 * t + u * 1.9 + phase) + .065 * Math.cos(13 * t + u * 3))])
      return line(d, mix(c.fg3, c.fg2, u), h / 90, .04 + .67 * u ** 4)
    })
    const silhouette = polyline(126, t => [w * t, h * (.88 + .076 * Math.sin(7 * t + 4) + rng.range(-.018, .018))])
    return stars + glow + path(closed(silhouette, h), c.bg) + line(silhouette, c.fg2, .21, .45)
  },

  reeds(rng, w, h, c) {
    const sun = dot(w * .46, h * .38, .15 * Math.min(w, h), c.fg2)
    return sun + birds(rng, w, h * .64, c.fg) + times(58, () => {
      const x = rng() * w
      const y = h * rng.range(.55, 1)
      return line(`M${f(x)} ${f(y)}h${f(rng.range(2, 23))}`, c.fg2, rng.range(.08, .42), .52)
    }) + times(30, i => {
      const x = (i % 2 ? rng.range(.72, 1.02) : rng.range(0, .24)) * w
      const scale = (h / 100) * rng.range(.32, 1.21)
      const ink = i % 3 ? c.fg : c.fg2
      return at(x, h + 2, scale, turn(rng.range(-19, 11), line('M0 0Q-2 -23 4 -53', ink, .42)
        + path('M0 0Q-3 -23 -13 -33Q-2 -27 0 0M0 -5Q4 -34 13 -41Q4 -28 0 -5M4 -53Q1 -63 8 -69Q9 -62 4 -53', ink)))
    })
  },

  slabs(rng, w, h, c) {
    const skew = rng.range(-7, 7)
    const count = rng.int(5, 7)
    const beam = path(`M${f(w * rng.range(.52, .72))} 0L${f(w * .98)} 0L${f(w * .42)} ${h}L${f(w * .2)} ${h}Z`, c.fg2, .12)
    const blocks = times(count, i => {
      const u = i / count
      const bw = w * rng.range(.08, .15)
      const bh = h * rng.range(.38, .84)
      const x = w * (.1 + u * .78) + rng.range(-w * .02, w * .02)
      const y = h - bh + h * .04
      const side = bw * .28
      const lift = side * .45
      const shade = mix(c.bg, c.fg, .18 + u * .32)
      return path(`M${f(x)} ${f(y)}H${f(x + bw)}V${h}H${f(x)}Z`, shade, .9)
        + path(`M${f(x + bw)} ${f(y)}L${f(x + bw + side)} ${f(y - lift)}V${h}H${f(x + bw)}Z`, i % 2 ? c.fg2 : c.fg4, .55)
        + path(`M${f(x)} ${f(y)}L${f(x + side)} ${f(y - lift)}H${f(x + bw + side)}L${f(x + bw)} ${f(y)}Z`, c.fg2, i === count - 2 ? .95 : .32)
        + line(`M${f(x)} ${f(y)}H${f(x + bw)}V${h}M${f(x)} ${f(y)}L${f(x + side)} ${f(y - lift)}H${f(x + bw + side)}`, c.fg2, .26, .85)
    })
    const rule = times(5, i => line(`M0 ${f(h * (.18 + i * .18))}H${w}`, c.fg, .12, .28))
    return rule + `<g transform="skewX(${f(skew * .25)})">${beam}</g>` + blocks
      + line(`M${f(w * .08)} ${f(h * .16)}H${f(w * .92)}`, c.fg2, .35, .7)
      + dot(w * rng.range(.72, .88), h * .16, 1.8, c.fg2)
  },

  meridians(rng, w, h, c) {
    const tilt = rng.range(-24, -12)
    const R = 42
    const lons = [-3, -2, -1, 0, 1, 2, 3].map((k, idx) => {
      const rx = Math.max(2, R * Math.sin((Math.abs(k) + 0.5) / 4 * Math.PI * .5))
      const hot = idx === 4
      return `<ellipse rx="${f(rx)}" ry="${R}" fill="none" stroke="${hot ? c.fg2 : c.fg}" stroke-width="${hot ? .62 : .2}" opacity="${hot ? 1 : .58}"/>`
    }).join('')
    const lats = [-30, -18, -6, 6, 18, 30].map(y => {
      const half = Math.sqrt(Math.max(0, R * R - y * y))
      return line(`M${f(-half)} ${y}Q0 ${f(y + y * .16)} ${f(half)} ${y}`, y === 6 ? c.fg3 : c.fg, y === 6 ? .45 : .18, y === 6 ? .9 : .5)
    }).join('')
    const ticks = times(72, i => turn(i * 5, line(`M0 -45v${i % 6 ? 1.2 : 2.8}`, c.fg, i % 6 ? .16 : .34, .7)))
    return centred(w, h, ticks + ring(46.5, c.fg, .18) + turn(tilt,
      ring(R, c.fg2, .55) + lons + lats
      + line(`M0 ${-R - 5}V${R + 5}`, c.fg2, .28, .75)
      + dot(0, -R, 1.5, c.fg2) + dot(14, -12, 2.2, c.fg3) + ring(12, c.fg2, .16)))
  },

  caliper(rng, w, h, c) {
    const rot = rng.range(-22, 22)
    const grid = times(18, i => line(`M${f(w * i / 17)} 0V${h}`, c.fg, .08, .22))
      + times(14, i => line(`M0 ${f(h * i / 13)}H${w}`, c.fg, .08, .22))
    const teeth = times(36, i => turn(i * 10, path('M-1.2 -34L-.8 -38.5H.8L1.2 -34Z', i % 3 ? c.fg : c.fg2, .75)))
    const vernier = times(60, i => turn(i * 6, line(`M0 -44v${i % 5 ? 1.6 : 3.6}`, i % 15 === 0 ? c.fg2 : c.fg, i % 5 ? .2 : .42)))
    return grid + centred(w, h, vernier + ring(45, c.fg, .28) + ring(34, c.fg2, .55) + ring(24, c.fg3, .3) + ring(11, c.fg2, .45)
      + turn(rot, teeth
        + line('M-47 0H47M0 -47V47', c.fg, .2, .5)
        + path('M-38 -22L28 -22L36 -14L28 -14L20 -18H-38Z', c.fg2, .82)
        + path('M-24 18H38V24H-30Z', c.fg3, .65)
        + dot(0, 0, 4.2, c.bg) + dot(0, 0, 2.2, c.fg2)))
  },

  portico(rng, w, h, c) {
    const cols = rng.int(4, 6)
    const span = 72
    const step = span / (cols - 1)
    const pillars = times(cols, i => {
      const x = -span / 2 + i * step
      return path(`M${f(x - 3.6)} -14H${f(x + 3.6)}V32H${f(x - 3.6)}Z`, c.fg, .14)
        + line(`M${f(x - 3.6)} -14V32M${f(x + 3.6)} -14V32M${f(x - 1.2)} -12V30M${f(x + 1.2)} -12V30`, c.fg, .24, .75)
        + path(`M${f(x - 5)} -16H${f(x + 5)}V-13.5H${f(x - 5)}Z`, c.fg2, .85)
        + path(`M${f(x - 4.8)} 31.5H${f(x + 4.8)}V34H${f(x - 4.8)}Z`, c.fg2, .85)
    })
    const pediment = path('M-44 -19L0 -42L44 -19Z', c.fg2, .18)
      + line('M-45 -19L0 -43L45 -19ZM-37 -21L0 -39L37 -21Z', c.fg2, .48)
      + path('M-44 -19H44V-16H-44Z', c.fg, .85)
    const steps = path('M-45 34H45V37H-45Z', c.fg, .55) + path('M-48 37H48V40.5H-48Z', c.fg2, .75)
    const seal = at(0, -28, 1, dot(0, 0, 3.4, c.fg3, .92) + ring(5.4, c.fg2, .3))
    return centred(w, h, pediment + pillars + steps + seal
      + line('M-48 -46H48M-48 44H48', c.fg3, .22, .65))
  },

  swissgrid(rng, w, h, c) {
    const cols = 4
    const rows = 7
    const cw = w / cols
    const rh = h / rows
    const grid = times(cols + 1, i => line(`M${f(i * cw)} 0V${h}`, c.fg, .12, .32))
      + times(rows + 1, j => line(`M0 ${f(j * rh)}H${w}`, c.fg, .12, .32))
    const aCol = rng.int(0, 1)
    const aRow = rng.int(0, 1)
    const bCol = aCol === 0 ? 2 : 0
    const bRow = rng.int(4, 5)
    const r = Math.min(cw, rh) * rng.range(1.7, 1.92)
    const qRot = rng.int(0, 3) * 90
    const cx = cw * 2
    const cy = rh * 3
    return grid
      + `<rect x="${f(aCol * cw)}" y="${f(aRow * rh)}" width="${f(cw * 2)}" height="${f(rh * 2)}" fill="${c.fg2}"/>`
      + `<rect x="${f(bCol * cw)}" y="${f(bRow * rh)}" width="${f(cw * 2)}" height="${f(rh * 2)}" fill="${c.fg3}"/>`
      + `<rect x="${f((2 - bCol) * cw)}" y="${f(bRow * rh)}" width="${f(cw * 2)}" height="${f(rh)}" fill="${c.fg4}"/>`
      + `<path transform="rotate(${qRot} ${f(cx)} ${f(cy)})" d="M${f(cx)} ${f(cy - r)}A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(cy)}L${f(cx)} ${f(cy)}Z" fill="${c.fg}"/>`
      + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .46)}" fill="${c.bg}"/>`
      + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .18)}" fill="${c.fg2}"/>`
      + line(`M0 ${f(cy)}H${w}M${f(cx)} 0V${h}`, c.fg, .34, .75)
  },

  radar(rng, w, h, c) {
    const sweep = rng.range(15, 320)
    const rings = [10, 20, 30, 40, 46].map((r, i) =>
      `<circle r="${r}" fill="none" stroke="${i === 4 ? c.fg2 : c.fg}" stroke-width="${i === 4 ? .45 : .18}" ${i % 2 ? 'stroke-dasharray="1.4 1.6"' : ''} opacity="${i === 4 ? .88 : .45}"/>`
    ).join('')
    const spokes = times(12, i => turn(i * 30, line('M0 -46V46', c.fg, .14, .34)))
    const a0 = rad(sweep)
    const a1 = rad(sweep - 54)
    const sr = 45.5
    const x0 = sr * Math.cos(a0), y0 = sr * Math.sin(a0)
    const x1 = sr * Math.cos(a1), y1 = sr * Math.sin(a1)
    const defs = `<defs><linearGradient id="sw" gradientUnits="userSpaceOnUse" x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}"><stop offset="0" stop-color="${c.fg2}" stop-opacity=".36"/><stop offset="1" stop-color="${c.fg2}" stop-opacity="0"/></linearGradient></defs>`
    const sector = `<path d="M0 0L${f(x0)} ${f(y0)}A${sr} ${sr} 0 0 0 ${f(x1)} ${f(y1)}Z" fill="url(#sw)"/>`
    const beam = line(`M0 0L${f(x0)} ${f(y0)}`, c.fg2, .7)
    const placed = []
    const blips = times(9, i => {
      let x = 0, y = 0
      for (let tries = 0; tries < 24; tries += 1) {
        const a = rad(sweep - rng.range(5, 130))
        const r = rng.range(10, 41)
        x = r * Math.cos(a)
        y = r * Math.sin(a)
        if (placed.every(([px, py]) => Math.hypot(x - px, y - py) > 7.5)) break
      }
      placed.push([x, y])
      const hot = i < 3
      return dot(x, y, hot ? 1.5 : .9, hot ? c.fg3 : c.fg2, hot ? .95 : .7)
        + (hot ? `<circle cx="${f(x)}" cy="${f(y)}" r="3.8" fill="none" stroke="${c.fg3}" stroke-width=".25" opacity=".7"/>` : '')
    })
    return defs + centred(w, h, rings + spokes + sector + beam + blips + dot(0, 0, 1.5, c.fg2))
  },

  vessel(rng, w, h, c) {
    const tilt = rng.range(-3, 3)
    const bowlD = 'M-32 -8C-33 6 -26 23 -13 28H13C26 23 33 6 32 -8Z'
    const steam = times(3, i => {
      const sx = -13 + i * 13 + rng.range(-2.5, 2.5)
      return line(`M${f(sx)} -15Q${f(sx - 4.5)} -25 ${f(sx + 2.5)} -32T${f(sx - 2)} -43`, c.fg3, .38, .72 - i * .12)
    })
    const defs = `<defs><clipPath id="bowl"><path d="${bowlD}"/></clipPath></defs>`
    const glaze = path(bowlD, c.fg2, .88)
      + `<g clip-path="url(#bowl)">${path('M-36 9C-25 16 -14 19 0 19C14 19 25 16 36 9V32H-36Z', c.fg4, .58)}</g>`
      + path('M-13 28H13L11.2 33.5H-11.2Z', c.fg, .88)
    const rim = `<ellipse cx="0" cy="-8" rx="32" ry="8" fill="${c.bg}" stroke="${c.fg2}" stroke-width=".55"/>`
      + `<ellipse cx="0" cy="-8" rx="26.5" ry="5.8" fill="${c.fg3}" opacity=".26"/>`
      + `<ellipse cx="0" cy="-8" rx="19" ry="3.8" fill="none" stroke="${c.fg2}" stroke-width=".24" opacity=".68"/>`
    const ripples = [1, 2, 3].map(i => `<ellipse cx="0" cy="34.5" rx="${15 + i * 6.5}" ry="${2.4 + i * 1.4}" fill="none" stroke="${c.fg}" stroke-width=".22" opacity="${f(.55 - i * .14)}"/>`).join('')
    return defs + centred(w, h, at(0, -3, .96, turn(tilt, ripples + glaze + rim + steam)))
  },

  phases(rng, w, h, c) {
    const rot = rng.range(-12, 12)
    const ticks = times(24, i => turn(i * 15, line(`M0 -46v${i % 6 ? 1.8 : 4.2}`, i % 6 ? c.fg : c.fg2, i % 6 ? .2 : .48)))
    const moons = times(8, i => {
      const a = rad(i * 45 - 90)
      const cx = 33 * Math.cos(a)
      const cy = 33 * Math.sin(a)
      const r = 6.6
      let body = `<circle cx="${f(cx)}" cy="${f(cy)}" r="${r}" fill="${c.bg}" stroke="${c.fg2}" stroke-width=".45"/>`
      if (i === 0) body = `<circle cx="${f(cx)}" cy="${f(cy)}" r="${r}" fill="${c.fg2}"/>`
      else if (i === 4) body = `<circle cx="${f(cx)}" cy="${f(cy)}" r="${r}" fill="${c.fg3}" stroke="${c.fg2}" stroke-width=".45"/>`
      else {
        const right = i < 4
        const sweep = right ? 1 : 0
        const innerRx = (i === 2 || i === 6) ? 0.01 : r * .54
        const innerSweep = (i === 1 || i === 7) ? sweep : 1 - sweep
        body += path(`M${f(cx)} ${f(cy - r)}A${r} ${r} 0 0 ${sweep} ${f(cx)} ${f(cy + r)}A${f(innerRx)} ${r} 0 0 ${innerSweep} ${f(cx)} ${f(cy - r)}Z`, c.fg2, .9)
      }
      return body
    })
    return centred(w, h, turn(rot, ring(46, c.fg, .26) + ring(33, c.fg3, .24) + ring(18, c.fg2, .38) + ticks
      + line('M-46 0H46M0 -46V46', c.fg, .14, .4)
      + moons + dot(0, 0, 7.5, c.fg2) + dot(0, 0, 3.2, c.bg)))
  },

  citrus(rng, w, h, c) {
    const fleshB = mix(c.fg2, c.fg3, .38)
    const slice = (x, y, s, rot) => at(x, y, s, turn(rot,
      dot(0, 0, 25.5, c.fg2) + dot(0, 0, 22.6, c.bg)
      + times(10, i => turn(i * 36,
        path('M4.2 -1.0L19.6 -4.5A20.1 20.1 0 0 1 19.6 4.5L4.2 1.0Z', i % 2 ? c.fg2 : fleshB, .94)
        + (i % 2 === 0 ? dot(8.8, 0, 1.0, c.bg, .92) : '')))
      + dot(0, 0, 2.4, c.bg)))
    const leaf = (x, y, a, s) => at(x, y, s, turn(a,
      path('M0 0Q-11 -14 0 -28Q11 -14 0 0', c.fg3, .92)
      + line('M0 0V-25M0 -8L-4.5 -13M0 -14L4.5 -19M0 -18L-4 -22', c.bg, .34, .8)))
    const dots = times(16, () => dot(rng.range(-40, 40), rng.range(-40, 40), rng.range(.5, 1.3), c.fg2, .42))
    return centred(w, h, dots
      + leaf(-24, -14, rng.range(-56, -38), .95)
      + leaf(18, 17, rng.range(122, 142), .82)
      + leaf(24, -3, rng.range(48, 62), .74)
      + slice(-10, 4, 1.04, rng.range(0, 36))
      + slice(20, -20, .66, rng.range(0, 36)))
  },

  seigaiha(rng, w, h, c) {
    const R = Math.min(w, h) * .12
    const startY = h * .57
    const rows = Math.ceil((h - startY) / (R * .56)) + 2
    const cols = Math.ceil(w / (R * 1.8)) + 2
    const waves = []
    for (let r = 0; r < rows; r += 1) {
      const y = startY + r * (R * .56)
      const shift = (r % 2) * (R * .95)
      for (let col = -1; col < cols; col += 1) {
        const cx = col * (R * 1.9) + shift
        waves.push(`<circle cx="${f(cx)}" cy="${f(y)}" r="${f(R)}" fill="${c.bg}" stroke="${c.fg3}" stroke-width=".34"/>`)
        for (const k of [.76, .52, .28]) {
          waves.push(`<circle cx="${f(cx)}" cy="${f(y)}" r="${f(R * k)}" fill="none" stroke="${c.fg3}" stroke-width=".26" opacity=".82"/>`)
        }
      }
    }
    const defs = `<defs><clipPath id="sea"><rect x="0" y="0" width="${f(w)}" height="${f(h)}"/></clipPath></defs>`
    const blossom = (x, y, s, rot) => at(x, y, s, turn(rot,
      times(5, i => turn(i * 72, path('M0 -1.5C3.4 -4.5 4.8 -9.5 1.4 -11.5L0 -9.5L-1.4 -11.5C-4.8 -9.5 -3.4 -4.5 0 -1.5Z', c.fg2, .86)))
      + dot(0, 0, 1.6, c.fg4)))
    const moonX = w * rng.range(.68, .8)
    const moonY = h * .24
    const slots = [
      [.14, .18], [.27, .34], [.40, .16], [.53, .31], [.60, .14], [.86, .35], [.22, .45],
    ]
    const petals = slots.map(([ux, uy]) => {
      const px = w * (ux + rng.range(-.035, .035))
      const py = h * (uy + rng.range(-.035, .035))
      return blossom(px, py, rng.range(.62, 1.05), rng.range(0, 72))
    }).join('')
    const moon = dot(moonX, moonY, Math.min(w, h) * .11, c.fg2, .22)
    return defs + `<g clip-path="url(#sea)">${moon}${petals}${waves.join('')}</g>`
  },

  grooves(rng, w, h, c) {
    const armAngle = rng.range(7, 13)
    const disc = dot(0, 0, 44, c.fg, .18) + ring(44, c.fg, .5)
      + times(22, i => ring(17 + i * 1.22, c.fg, i % 6 === 0 ? .28 : .14))
      + path('M0 0L22 -38A44 44 0 0 1 38 -22Z', c.fg2, .16)
      + path('M0 0L-22 38A44 44 0 0 1 -38 22Z', c.fg2, .14)
      + dot(0, 0, 14.5, c.fg2) + ring(11.5, c.bg, .3) + ring(8.5, c.bg, .2)
      + dot(0, 0, 2.2, c.bg)
    const arm = at(38, -36, 1, turn(armAngle,
      dot(0, 0, 5.2, c.fg3) + dot(0, 0, 2.4, c.bg)
      + line('M0 4V35L-7 45', c.fg3, 1.15)
      + path('M-10.2 43.2L-5.2 41.2L-3.2 47.6L-8.2 49.6Z', c.fg)
      + dot(-6.8, 46.8, 1.1, c.fg2)))
    return centred(w, h, disc + arm)
  },

  joinery(rng, w, h, c) {
    const iso = (x, y, z) => [(x - y) * .866, (x + y) * .5 - z]
    const poly = pts => 'M' + pts.map(p => iso(...p).map(f).join(' ')).join('L') + 'Z'
    const box = (x, y, z, dx, dy, dz, top, left, right) => {
      const pTop = poly([[x, y, z + dz], [x + dx, y, z + dz], [x + dx, y + dy, z + dz], [x, y + dy, z + dz]])
      const pLeft = poly([[x, y + dy, z], [x + dx, y + dy, z], [x + dx, y + dy, z + dz], [x, y + dy, z + dz]])
      const pRight = poly([[x + dx, y, z], [x + dx, y + dy, z], [x + dx, y + dy, z + dz], [x + dx, y, z + dz]])
      return path(pTop, top, 1) + path(pLeft, left, 1) + path(pRight, right, 1)
        + line(pTop, c.fg, .24, .75) + line(pLeft, c.fg, .24, .75) + line(pRight, c.fg, .24, .75)
    }
    const shift = rng.range(-3, 3)
    const wTop = mix(c.bg, c.fg2, .36)
    const wLeft = mix(c.bg, c.fg2, .68)
    const wRight = mix(c.fg, c.fg2, .45)
    const gTop = mix(c.bg, c.fg3, .38)
    const gLeft = mix(c.bg, c.fg3, .72)
    const gRight = c.fg3
    const grain = times(9, i => line(`M-44 ${-36 + i * 9}Q${f(shift * 2)} ${-38 + i * 9} 44 ${-34 + i * 9}`, c.fg4, .16, .42))
    return centred(w, h, grain
      + at(0, 8, 1.02,
        // Strict back-to-front painter's order in isometric (increasing x + y, then z).
        box(-32, -8, -8, 24, 16, 16, wTop, wLeft, wRight)
        + box(-8, -32, -8, 16, 24, 16, gTop, gLeft, gRight)
        + box(-8, -8, -8, 16, 16, 16, wTop, wLeft, wRight)
        + box(-8, 8, -8, 16, 24, 16, gTop, gLeft, gRight)
        + box(8, -8, -8, 24, 16, 16, wTop, wLeft, wRight)
        + box(-7, -7, 8 + shift * .25, 14, 14, 24, wTop, wLeft, wRight)))
  },

  prism(rng, w, h, c) {
    const shift = rng.range(-8, 8)
    const cx = w * rng.range(.44, .58)
    const cy = h * .5
    const rays = times(9, i => {
      const spread = (i - 4) * 5.2
      const ink = i % 3 === 0 ? c.fg2 : i % 3 === 1 ? c.fg3 : c.fg4
      return line(`M${f(cx + 8)} ${f(cy)}L${w} ${f(cy + spread * (h / 55) + shift)}`, ink, i === 4 ? .85 : .42, .85 - Math.abs(i - 4) * .09)
    })
    const beamIn = line(`M0 ${f(cy - h * .08)}L${f(cx - 10)} ${f(cy)}`, c.fg, .9, .85)
    const r = Math.min(w, h) * .28
    const p1 = [cx, cy - r]
    const p2 = [cx + r * .92, cy + r * .72]
    const p3 = [cx - r * .92, cy + r * .72]
    const tri = `M${p1.map(f).join(' ')}L${p2.map(f).join(' ')}L${p3.map(f).join(' ')}Z`
    const facetA = `M${p1.map(f).join(' ')}L${f(cx + r * .08)} ${f(cy + r * .15)}L${p3.map(f).join(' ')}Z`
    const facetB = `M${p1.map(f).join(' ')}L${p2.map(f).join(' ')}L${f(cx + r * .08)} ${f(cy + r * .15)}Z`
    const grid = times(6, i => line(`M0 ${f(h * (i + 1) / 7)}H${w}`, c.fg, .12, .22))
    return grid + beamIn + rays
      + path(tri, c.bg, .72) + path(facetA, c.fg2, .24) + path(facetB, c.fg3, .36)
      + line(tri, c.fg2, .62) + line(`M${p1.map(f).join(' ')}L${f(cx + r * .08)} ${f(cy + r * .15)}`, c.fg, .28, .7)
      + dot(cx, cy - r, 1.5, c.fg2)
  },

  weave(rng, w, h, c) {
    const step = Math.min(w, h) / 9
    const offset = rng.range(0, step * .4)
    const cols = Math.ceil(w / step) + 1
    const rows = Math.ceil(h / step) + 1
    const out = []
    for (let r = 0; r < rows; r += 1) {
      const y = r * step + offset
      out.push(line(`M0 ${f(y)}H${w}`, r % 3 === 0 ? c.fg2 : c.fg, r % 3 === 0 ? .55 : .18, r % 3 === 0 ? .78 : .35))
    }
    for (let col = 0; col < cols; col += 1) {
      const x = col * step + offset
      out.push(line(`M${f(x)} 0V${h}`, col % 4 === 0 ? c.fg3 : c.fg, col % 4 === 0 ? .52 : .18, col % 4 === 0 ? .72 : .35))
    }
    for (let r = 0; r < rows - 1; r += 1) {
      for (let col = 0; col < cols - 1; col += 1) {
        if ((r + col) % 5 === 0 && rng() > 0.35) {
          out.push(`<rect x="${f(col * step + offset + 1.2)}" y="${f(r * step + offset + 1.2)}" width="${f(step - 2.4)}" height="${f(step - 2.4)}" fill="${(r * 3 + col) % 2 ? c.fg2 : c.fg3}" opacity="${f(rng.range(.22, .68))}"/>`)
        }
      }
    }
    return out.join('')
  },

  monogram(rng, w, h, c) {
    const rot = rng.range(-6, 6)
    const corner = (sx, sy) => `<g transform="scale(${sx} ${sy})">${line('M-42 -42H-26M-42 -42V-26', c.fg2, .75)}</g>`
    const frame = corner(1, 1) + corner(-1, 1) + corner(1, -1) + corner(-1, -1)
    const dia = 'M0 -30L30 0L0 30L-30 0Z'
    const inner = 'M0 -21L21 0L0 21L-21 0Z'
    return centred(w, h, frame + ring(38, c.fg, .2)
      + turn(rot, path(dia, c.fg2, .12) + line(dia, c.fg2, .52) + line(inner, c.fg3, .38)
        + line('M-34 0H34M0 -34V34', c.fg, .16, .48)
        + dot(0, 0, 3.2, c.fg2) + dot(0, -30, 1.3, c.fg3) + dot(0, 30, 1.3, c.fg3)))
  },

  sealgrid(rng, w, h, c) {
    const cols = 6
    const rows = 5
    const cw = w / cols
    const rh = h / rows
    const lines = times(cols + 1, i => line(`M${f(i * cw)} 0V${h}`, c.fg, i === 0 || i === cols ? .45 : .14, .48))
      + times(rows + 1, j => line(`M0 ${f(j * rh)}H${w}`, c.fg, j === 0 || j === rows ? .45 : .14, .48))
    const sc = rng.int(3, 4)
    const sr = rng.int(1, 2)
    const sx = sc * cw + cw * rng.range(.12, .26)
    const sy = sr * rh + rh * rng.range(.12, .26)
    const sw = Math.min(cw, rh) * rng.range(.58, .68)
    const seal = `<rect x="${f(sx)}" y="${f(sy)}" width="${f(sw)}" height="${f(sw)}" rx="1.2" fill="${c.fg2}" opacity=".88"/>`
      + `<rect x="${f(sx + 1.8)}" y="${f(sy + 1.8)}" width="${f(sw - 3.6)}" height="${f(sw - 3.6)}" fill="none" stroke="${c.bg}" stroke-width=".42"/>`
      + line(`M${f(sx + sw / 2)} ${f(sy + 3)}V${f(sy + sw - 3)}M${f(sx + 3)} ${f(sy + sw / 2)}H${f(sx + sw - 3)}`, c.bg, .38)
    const ruleAccent = line(`M0 ${f(rh * 1)}H${w}M0 ${f(rh * 4)}H${w}`, c.fg2, .35, .65)
    return lines + ruleAccent + seal
  },

  lobes(rng, w, h, c) {
    const lobe = 'M0 -3C-6 -7 -22 -21 -12 -34C-7 -41 7 -41 12 -34C22 -21 6 -7 0 -3Z'
    const angle = rng.range(24, 66)
    return centred(w, h, ring(48, c.fg2, .25) + ring(44, c.fg4, .2)
      + times(120, i => turn(i * 3, line(`M0 -48v${i % 10 ? 1.3 : 4}`, c.fg, .24)))
      + turn(angle, times(4, i => {
        const color = i % 2 ? c.fg2 : c.fg3
        return turn(i * 90, line('M-31 -31L0 0', c.fg, .18, .5)
          + path(lobe, color, .12)
          + times(13, j => at(0, -1.95 * j, 1 - j * .075, line(lobe, color, .33 + j * .065)))
          + dot(0, -25.4, 1.5, color))
      })) + dot(0, 0, 1.3, c.fg))
  },

  lens(rng, w, h, c) {
    const x = w * rng.range(.35, .43)
    const y = h * .5
    const focus = w * rng.range(.7, .77)
    const r = Math.min(w * .28, h * .38)
    const lens = 'M0 -40Q19 0 0 40Q-19 0 0 -40Z'
    const rays = times(21, i => {
      const dy = (i - 10) * r * .083
      const last = y - dy * (w - focus) / (focus - x)
      return line(`M0 ${f(y + dy)}H${f(x)}L${w} ${f(last)}`, i % 2 ? c.fg2 : c.fg3, i % 5 ? .24 : .46, .83)
    })
    return times(11, i => line(`M${f(w * i / 10)} ${f(.15 * h)}v${f(.7 * h)}`, c.fg, .12, .28))
      + at(x, y, r / 40, path(lens, c.fg2, .24) + line(lens, c.fg2, .65)
        + times(7, i => line(`M0 -40Q${i * 5 - 15} 0 0 40`, c.fg2, .23, .6)))
      + rays + at(focus, y, r / 40, ring(9, c.fg3) + ring(12, c.fg3, .14) + dot(0, 0, 2, c.fg3))
      + times(81, i => line(`M${f(i * w / 80)} ${f(h * .9)}v${i % 5 ? 1 : 3}`, c.fg2, .25))
  },

  indexcards(rng, w, h, c) {
    const paper = 'M-35 -21H35V21H-35Z'
    const tab = 'M19 -21H28V-4L23.5 -8L19 -4Z'
    const card = color => path(paper, c.bg) + line(paper, color, .5)
      + path(tab, color) + line('M-28 -12H-3', color, 2.8)
      + times(5, i => line(`M-28 ${-5 + i * 4.5}H${f(rng.range(i ? 16 : 3, i ? 28 : 12))}`, c.fg, .42, .68))
      + line('M-35 17H35', color, .4)
    return centred(w, h, ring(42, c.fg4)
      + times(32, i => turn(11.25 * i, dot(0, 45, .35, c.fg)))
      + at(-19, -11, 1, turn(-20, card(c.fg4)))
      + at(18, -6, 1, turn(18, card(c.fg3)))
      + at(0, 15, 1, turn(rng.range(-6, 1), card(c.fg2)
        + line('M-29 4H11', c.fg4, 3.7, .54)
        + line('M-28 7H11', c.fg2, .55))))
  },

  setsquare(rng, w, h, c) {
    const triangle = 'M-39 -32V31H43ZM-29 -12L14 21H-29Z'
    const grid = times(15, i => line(`M-49 ${-49 + i * 7}h98M${-49 + i * 7} -49v98`, c.fg, .16, .35))
    return centred(w, h, grid + ring(39, c.fg4, .45)
      + turn(rng.range(-10, -3), path(triangle, c.fg2, .84) + line(triangle, c.fg2, .6)
        + times(39, i => line(`M${-37 + i * 2} 31v${i % 5 ? -2 : -5}`, c.bg, .36))
        + times(30, i => line(`M-39 ${-29 + i * 2}h${i % 5 ? 2 : 5}`, c.bg, .36)))
      + turn(-9, line('M4 -19L15 -7L41 -33', c.fg3, 3.6)
        + line('M-42 37Q-5 34 38 37M-25 40Q-2 38 20 39', c.fg3, .9)))
  },

  regression(rng, w, h, c) {
    const grid = times(21, i => line(`M0 ${f(i * h / 20)}H${w}M${f(i * w / 20)} 0V${h}`, c.fg, i % 5 ? .13 : .33, .3))
    const dx = w / 20
    const band = `M0 ${f(.68 * h)}L${w} ${f(.08 * h)}V${f(.32 * h)}L0 ${f(.92 * h)}Z`
    return grid + path(band, c.fg2, .11)
      + line(`M0 ${f(.8 * h)}L${w} ${f(.2 * h)}`, c.fg2, .63)
      + times(19, i => {
        const x = (i + 1) * dx
        const y = h * (.8 - (i + 1) * .03)
        const err = h * rng.range(.025, .21) * (rng() < .5 ? -1 : 1)
        const color = err > 0 ? c.fg2 : c.fg3
        return line(`M${f(x)} ${f(y)}v${f(err)}`, color, .52)
          + dot(x, y, dx * .085, c.fg) + dot(x, y + err, dx * .24, color)
          + dot(x, y + err, dx * .12, c.bg)
      })
  },

  branches(rng, w, h, c) {
    const branch = 'M-41 0H-31C-15 0 -25 -28 -8 -28H8C25 -28 15 0 31 0H41'
    const node = color => dot(0, 0, 5.6, c.bg) + ring(5.6, color, .5) + dot(0, 0, 2.8, color)
    return centred(w, h, times(11, i => line(`M-45 ${i * 8 - 40}H45`, c.fg, .14, .36))
      + times(2, i => turn(180 * i, times(7, j => at(0, j - 3, 1,
        line(branch, i ? c.fg3 : c.fg2, .42, .83)))
        + at(0, -28, 1, node(i ? c.fg3 : c.fg2))))
      + at(-41, 0, 1, node(c.fg)) + at(41, 0, 1, node(c.fg))
      + line('M-35 0H35', c.fg, .34)
      + times(9, i => dot((i - 4) * 5, 0, rng.range(.4, 1.4), c.fg)))
  },
}
