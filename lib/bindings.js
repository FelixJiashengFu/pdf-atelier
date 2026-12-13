// Flexible artwork tracks give way to the title and credits as they wrap.
// Ratios here describe the usual plate size, not a hard limit on the copy.
export const BINDINGS = {
  horizon: { w: 210, h: 148, on: 'deep' },
  cameo: { w: 108, h: 108, on: 'paper' },
  window: { w: 166, h: 165, on: 'deep' },
  spine: { w: 89, h: 254, on: 'paper' },
  arch: { w: 124, h: 135, on: 'deep' },
  bookplate: { w: 158, h: 105, on: 'paper' },
  frame: { w: 156, h: 148, on: 'deep' },
  ribbon: { w: 170, h: 118, on: 'paper' },
  banderole: { w: 210, h: 297, on: 'deep' },
  corner: { w: 104, h: 182, on: 'paper' },
}
export const COVERS = ['field', 'split', 'paper', 'scroll', ...Object.keys(BINDINGS)]

export function bindingCss(chapter) {
  return `
.bound{display:flex;flex-direction:column;gap:10mm;padding:22mm;overflow-wrap:anywhere;background:var(--paper)}
.bound .plate{position:relative;flex:1;min-height:0;overflow:hidden}
.bound .cover-meta{position:static;flex:none;line-height:1.55;border-color:var(--rule);font-size:8.4pt}
.bound .cover-meta span{min-width:0}
.bound .cover-meta span:last-child:not(:only-child){text-align:right}
.bound .cover-kicker{color:var(--accentText);margin-bottom:6mm;font-weight:580;letter-spacing:.17em}
.bound .cover-text{flex:none}
.bound .cover-sub{color:var(--ink2);text-wrap:pretty}
.bound .cover-title{line-height:1.17}
.cover-horizon,.cover-arch,.cover-frame{background:var(--deep);color:var(--deepInk)}
.cover-horizon .cover-kicker,.cover-arch .cover-kicker,.cover-frame .cover-kicker{color:var(--onDeep)}
.cover-horizon .cover-meta,.cover-arch .cover-meta,.cover-frame .cover-meta{border-color:color-mix(in srgb,var(--deepInk) 46%,transparent)}
.cover-horizon .cover-sub,.cover-arch .cover-sub,.cover-frame .cover-sub{color:inherit}
.cover-horizon .cover-text{order:-1;padding-top:6mm;border-top:.6pt solid var(--onDeep)}
.cover-horizon .cover-kicker{margin-bottom:12mm}
.cover-horizon .plate{margin-inline:-22mm}
.cover-horizon .cover-meta{border:0;padding-top:0}
.cover-cameo,.cover-bookplate,.cover-arch{text-align:center}
:is(.cover-cameo,.cover-bookplate,.cover-arch) .cover-sub{margin-inline:auto}
.cover-cameo{gap:13mm;padding-block:26mm}
.cover-cameo .plate{max-height:119mm;aspect-ratio:1;align-self:center;border-radius:50%}
.cover-cameo .cover-title::after{content:"";display:block;width:19mm;margin:7mm auto 0;border-bottom:1pt solid var(--accent2)}
.cover-cameo .cover-meta{margin-top:auto}
.cover-window{gap:9mm}
.cover-window .plate{background:var(--deep);margin-top:4mm;outline:.5pt solid var(--ink);outline-offset:2.2mm}
.cover-window.landscape .plate{background:var(--paper)}
.cover-window .cover-kicker{margin-bottom:4mm}
.cover-window .cover-text{padding-top:4mm}
.cover-spine{display:grid;grid-template-columns:minmax(0,1fr) 45%;grid-template-rows:1fr auto;column-gap:8mm;padding:18mm 13mm 18mm 20mm}
.cover-spine::before{content:"";position:absolute;left:8mm;top:0;bottom:0;width:1.4mm;background:var(--accent);border-right:1mm solid var(--paper);outline:.4pt solid var(--accent)}
.cover-spine .plate{grid-column:2;grid-row:1 / -1;background:var(--panel)}
.cover-spine .cover-text{grid-row:1;align-self:center}
.cover-spine .cover-title{line-height:1.21;hyphens:auto}
.cover-spine .cover-title::before{display:block;content:"";width:15mm;height:1mm;background:var(--accent);margin:7mm 0}
.cover-spine .cover-meta{display:grid;gap:1mm;align-self:end}
.cover-spine .cover-meta span:last-child:not(:only-child){text-align:left}
.cover-arch{padding-block:25mm 19mm;gap:12mm}
.cover-arch .plate{align-self:center;width:min(120mm,82%);border-radius:60mm 60mm 0 0;border:.5pt solid var(--onDeep);outline:1pt solid var(--onDeep);outline-offset:2.8mm}
.cover-arch .cover-meta{border:0;justify-content:center}
.cover-arch .cover-meta span+span{border-left:.5pt solid var(--onDeep);padding-left:9mm}
.cover-bookplate{padding:29mm 26mm 23mm;gap:8mm}
.cover-bookplate::before,.cover-bookplate::after{content:"";position:absolute;inset:10mm;border:1pt solid var(--accent)}
.cover-bookplate::after{inset:11.6mm;border:.4pt solid var(--accent)}
.cover-bookplate .cover-text{order:-1}
.cover-bookplate .cover-kicker{border-block:.5pt solid var(--accent);display:inline-block;padding:1.8mm 5mm;margin-bottom:11mm}
.cover-bookplate .cover-meta{border-color:var(--accent)}
.cover-bookplate .cover-title{letter-spacing:.045em}
.cover-frame{padding:20mm 22mm 18mm;gap:9mm}
.cover-frame::before{content:"";position:absolute;inset:9mm;border:.6pt solid color-mix(in srgb,var(--onDeep) 65%,transparent);pointer-events:none}
.cover-frame .cover-text{order:-1;padding-bottom:6mm;border-bottom:.5pt solid color-mix(in srgb,var(--deepInk) 38%,transparent)}
.cover-frame .cover-kicker{margin-bottom:5mm}
.cover-frame .plate{border:.6pt solid color-mix(in srgb,var(--onDeep) 55%,transparent);background:color-mix(in srgb,var(--deep) 82%,#000)}
.cover-frame .cover-meta{border-top:0;padding-top:1mm}
.cover-ribbon{padding:0 22mm 18mm;gap:9mm}
.cover-ribbon::before{content:"";order:-2;display:block;height:14mm;margin-inline:-22mm;background:var(--deep);border-bottom:1.6mm solid var(--accent);flex:none}
.cover-ribbon .cover-text{order:-1;padding-top:4mm}
.cover-ribbon .cover-kicker{margin-bottom:5mm}
.cover-ribbon .plate{background:var(--panel);border-top:.7pt solid var(--ink);border-bottom:.7pt solid var(--ink)}
.cover-ribbon .cover-meta{padding-top:2.5mm}
.cover-banderole{padding:0;gap:0;justify-content:flex-end;background:var(--deep)}
.cover-banderole .plate{position:absolute;inset:0;flex:none}
.cover-banderole .cover-text{position:relative;z-index:2;margin:0 0 28mm;padding:11mm 22mm 10mm;background:var(--paper);color:var(--ink);border-block:1.2pt solid var(--accent);box-shadow:0 6mm 18mm rgba(0,0,0,.22)}
.cover-banderole .cover-kicker{color:var(--accentText);margin-bottom:4mm}
.cover-banderole .cover-sub{color:var(--ink2);margin-top:4mm}
.cover-banderole .cover-meta{position:relative;inset:auto;z-index:2;margin:0 22mm 14mm;padding:3mm 0 0;color:var(--deepInk);border-top:.5pt solid color-mix(in srgb,var(--deepInk) 55%,transparent);background:color-mix(in srgb,var(--deep) 72%,transparent)}
.cover-corner{display:grid;grid-template-columns:1fr 62%;grid-template-rows:auto 1fr auto;gap:8mm 7mm;padding:20mm 18mm 18mm 22mm}
.cover-corner::before{content:"";position:absolute;left:22mm;right:18mm;top:14mm;height:.8pt;background:var(--ink)}
.cover-corner .cover-text{grid-column:1 / -1;grid-row:1;padding-top:2mm}
.cover-corner .cover-kicker{margin-bottom:4.5mm}
.cover-corner .plate{grid-column:2;grid-row:2;background:var(--panel);border:.6pt solid var(--rule);outline:.5pt solid var(--accent);outline-offset:2mm}
.cover-corner .cover-meta{grid-column:1 / -1;grid-row:3;border-top:.7pt solid var(--ink);padding-top:3mm}
.opener-index,.opener-margin,.opener-lyric,.opener-specimen,.opener-plaque,.opener-tag{margin:2mm 0 8mm;break-inside:avoid;break-after:avoid;overflow-wrap:anywhere}
:is(.opener-index,.opener-margin,.opener-lyric,.opener-specimen,.opener-plaque,.opener-tag) .chap-title{font-size:25pt;line-height:1.28}
:is(.opener-index,.opener-margin,.opener-lyric,.opener-specimen,.opener-plaque,.opener-tag) .chap-num{color:var(--accentText);font-size:9pt;line-height:1.4}
.opener-index{display:flex;align-items:center;gap:7mm;border-block:.7pt solid var(--accent);padding:6mm 0}
.opener-index .chap-num{font-size:29pt;font-weight:480;letter-spacing:-.07em;line-height:1.05;border-right:.6pt solid var(--rule);padding-right:7mm}
.opener-margin{border-left:1.6mm solid var(--accent);padding:2mm 0 2mm 6mm}
.opener-margin .chap-num,.opener-specimen .chap-num{margin-bottom:2mm}
.opener-lyric{text-align:center;padding:4mm 0 0}
.opener-lyric .chap-title{text-align:center}
.opener-lyric .chap-num{letter-spacing:.23em;margin-bottom:4mm}
.opener-lyric::after{content:"";display:block;width:18mm;margin:6mm auto 0;border-bottom:1pt solid var(--accent2)}
.opener-specimen{display:grid;grid-template-columns:1fr 39mm;gap:5mm;align-items:center;border-bottom:.5pt solid var(--rule);padding-bottom:4mm}
.opener-specimen .art{width:39mm;height:34mm}
.opener-plaque{background:var(--panel);border-top:1.4mm solid var(--accent);padding:6mm 7mm 5.5mm;border-radius:0 0 var(--radius) var(--radius)}
.opener-plaque .chap-num{display:inline-block;padding:.8mm 2.6mm;background:var(--accent);color:var(--accentInk);font-size:7.6pt;font-weight:640;margin-bottom:3.5mm;border-radius:calc(var(--radius) * .5)}
.opener-tag{padding:1mm 0 5mm;border-bottom:.8pt solid var(--ink)}
.opener-tag .chap-num{display:inline-flex;align-items:center;gap:2.5mm;font-size:8pt;font-weight:660;color:var(--accentText);border:.6pt solid var(--accent);padding:.7mm 2.8mm;margin-bottom:3.5mm}
.opener-tag .chap-num::before{content:"";width:1.8mm;height:1.8mm;border-radius:50%;background:var(--accent)}
.mast-plate{display:grid;grid-template-columns:minmax(0,1fr) 42mm;align-items:center;gap:6mm;border-block:.8pt solid var(--accent);padding:6mm 0;margin-bottom:8mm;break-inside:avoid;overflow-wrap:anywhere}
.mast-plate .art{width:42mm;height:36mm;grid-column:2;grid-row:1}
.mast-plate .mast-title,.mast-plate .mast-sub{max-width:none}
.mast-plate .mast-kicker{color:var(--accentText)}
.mast-plate .mast-meta{color:var(--ink2);margin-top:4mm}
${interior[chapter] ?? ''}
`
}

const interior = {
  index: `
  h2{border-bottom:.5pt solid var(--rule);padding-bottom:2.2mm}
  thead{background:var(--panel)}
  th{padding-block:2mm}td:first-child,th:first-child{padding-left:2mm}
  .k-note,.k-example{border-left:.8mm solid var(--accent);background:var(--panel)}`,
  lyric: `
  h2{text-align:center;color:var(--accentText);letter-spacing:.045em}
  blockquote.pull,.pull-text p{text-align:center}
  blockquote.pull{margin-inline:8mm}
  .k-note,.k-summary{background:transparent;border-block:.6pt solid var(--accent);padding-inline:0}
  .stat{text-align:center}`,
  margin: `
  h2::before{content:"";display:inline-block;vertical-align:.12em;width:6mm;height:.18em;background:var(--accent);margin-right:3mm}
  .card{background:transparent;border-top:1pt solid var(--accent);border-radius:0;padding-inline:0}
  .k-note{background:none;border-left:1pt solid var(--accent);padding-block:1mm}`,
  specimen: `
  h2{color:var(--accentText)}
  .card{background:var(--panel);border-top:.7pt solid var(--accent);border-radius:0}
  .stats{border-color:var(--accent)}
  .k-note,.k-summary{background:none;border:.65pt solid var(--accent);border-radius:0}`,
  plaque: `
  h2{padding-left:3.5mm;border-left:1.2mm solid var(--accent)}
  .card{background:var(--panel);border:none;border-left:.8mm solid var(--accent2);border-radius:0 var(--radius) var(--radius) 0}
  .k-note,.k-tip{border-top:.8pt solid var(--accent);background:var(--panel);border-radius:0 0 var(--radius) var(--radius)}`,
  tag: `
  h2{display:flex;align-items:baseline;gap:3mm;border-bottom:.5pt solid var(--rule);padding-bottom:1.8mm}
  h2::before{content:"//";font-family:var(--mono);font-size:.74em;color:var(--accentText);font-weight:600}
  thead{background:var(--panel2)}
  th{padding-block:2mm}td:first-child,th:first-child{padding-left:2mm}
  .card{background:var(--panel);border:.5pt solid var(--rule)}`,
}
