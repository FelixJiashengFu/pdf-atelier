// Vector plates for the three collections. Roundels and specimens use a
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
}
