// The master stylesheet. All spacing comes from a small scale, all colour from the
// theme tokens, and values inside @page rules are literals because custom
// properties do not reach margin boxes.

import { bindingCss } from './bindings.js'

export function fontStack(face, lang) {
  const punct = lang === 'zh'
    ? (face.cjk.includes('Sans') ? "'Atelier Punct Sans'," : "'Atelier Punct Serif',")
    : ''
  return `${punct}${face.latin},${face.cjk},${face.generic}`
}

export function buildCss({ t, lang, page, gutter, density, title, chapters, single, fontScale = 1, footerNote = '', pageNumbers = 'simple', margins = 'normal', columns = 1, runningHead = true, docType = 'report', customCss = '' }) {
  const display = fontStack(t.display, lang)
  const body = fontStack(t.body, lang)
  const label = fontStack(t.label, lang)
  const mono = `'JetBrains Mono Variable',${t.body.cjk},monospace`
  const zh = lang === 'zh'
  const compact = page.w < 165 ? 0.91 : page.w < 190 ? 0.96 : 1
  const scale = compact * fontScale
  const bodySize = +(zh ? 10.4 * scale : 11 * scale).toFixed(2)
  const lineHeight = (zh ? 1.86 : 1.52) * density
  const track = t.labelCase === 'uppercase' ? '.09em' : '.04em'
  const quoted = s => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`
  const baseTop = page.h < 180 ? 12 : page.h < 225 ? 16 : page.h < 260 ? 18 : 21
  const baseBot = page.h < 180 ? 11 : page.h < 225 ? 15 : page.h < 260 ? 17 : 19
  const topM = typeof margins === 'object' && margins !== null && Number.isFinite(margins.top)
    ? margins.top
    : margins === 'compact' ? Math.max(10, Math.round(baseTop * 0.68))
      : margins === 'wide' ? Math.round(baseTop * 1.28) : baseTop
  const botM = typeof margins === 'object' && margins !== null && Number.isFinite(margins.bottom)
    ? margins.bottom
    : margins === 'compact' ? Math.max(10, Math.round(baseBot * 0.68))
      : margins === 'wide' ? Math.round(baseBot * 1.28) : baseBot
  const pageNumContent = pageNumbers === 'none'
    ? 'none'
    : pageNumbers === 'of_total'
      ? 'counter(page) " / " counter(pages)'
      : 'counter(page)'
  const showRunningHead = runningHead !== false
  const leftHeadText = !showRunningHead ? '' : typeof runningHead === 'string' ? runningHead.slice(0, 48) : (single ? '' : title.slice(0, 40))

  const marginBox = `font-family:${label};font-size:7.4pt;color:${t.ink3};letter-spacing:${track};`
  const chapterPages = showRunningHead
    ? chapters.map((c, i) => `@page ch${i}{@top-right{content:${quoted(c.plain.slice(0, 44))};${marginBox}padding-right:${gutter}mm;vertical-align:bottom;padding-bottom:5mm}}`).join('\n')
    : ''

  return `
@page{size:${page.w}mm ${page.h}mm;margin:${topM}mm 0 ${botM}mm;background:${t.paper};
  @top-left{content:${quoted(leftHeadText)};${marginBox}padding-left:${gutter}mm;vertical-align:bottom;padding-bottom:5mm}
  @bottom-right{content:${pageNumContent};font-family:${label};font-size:8pt;color:${t.accentText};padding-right:${gutter}mm;vertical-align:top;padding-top:5.5mm;font-variant-numeric:tabular-nums}
  @bottom-left{content:${quoted(footerNote.slice(0, 64))};${marginBox}padding-left:${gutter}mm;vertical-align:top;padding-top:5.5mm}
}
@page cover{margin:0;background:${t.paper};@top-left{content:none}@top-right{content:none}@bottom-left{content:none}@bottom-right{content:none}}
@page bare{@top-left{content:none}@top-right{content:none}}
@page tocfull{margin-bottom:0;@top-left{content:none}@top-right{content:none}@bottom-left{content:none}@bottom-right{content:none}}
@page slide{margin:11mm 0 11mm;background:${t.paper};@top-left{content:none}@top-right{content:none}}
${chapterPages}
:root{
  --paper:${t.paper};--ink:${t.ink};--ink2:${t.ink2};--ink3:${t.ink3};--rule:${t.rule};--panel:${t.panel};--panel2:${t.panel2};
  --accent:${t.accent};--accentText:${t.accentText};--accent2:${t.accent2};--accent3:${t.accent3};--accentInk:${t.accentInk};
  --deep:${t.deep};--deepInk:${t.deepInk};--onDeep:${t.onDeepAccent};--codeBg:${t.codeBg};
  --radius:${t.radius};--g:${gutter}mm;--wide:${Math.max(4, gutter - 9)}mm;
  --lh:${lineHeight};--para:${(zh ? 0.72 : 0.68) * density}em;
  --display:${display};--body:${body};--label:${label};--mono:${mono};
}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html{background:${t.paper}}
body{margin:0;background:${t.paper};color:var(--ink);font-family:var(--body);font-size:${bodySize}pt;line-height:var(--lh);
  font-weight:${t.dark ? 380 : 400};font-kerning:normal;text-autospace:normal;text-spacing-trim:normal;line-break:strict;
  font-feature-settings:"kern","liga";orphans:3;widows:3}
.sheet{padding-inline:var(--g)}
p{margin:0 0 var(--para);text-wrap:pretty;${zh ? 'text-align:justify;text-justify:inter-character;' : 'text-align:left;'}${t.indent ? 'text-indent:2em;margin-bottom:.18em;' : ''}}
${t.indent ? '.callout p,.card p,.col p,li p,.lead p,.pull p,.notes p{text-indent:0;margin-bottom:.5em}' : ''}
a{color:var(--accentText);text-decoration:underline;text-decoration-thickness:.4pt;text-underline-offset:.16em}
strong{font-weight:${t.dark ? 620 : 680}}
em{${zh ? 'font-style:normal;color:var(--accentText)' : 'font-style:italic'}}
mark{background:color-mix(in oklab,var(--paper) 74%,var(--accent));color:var(--ink);padding:.04em .26em;border-radius:.18em}
kbd{font-family:var(--mono);font-size:.78em;padding:.08em .4em;border:.5pt solid var(--rule);border-bottom-width:1.1pt;border-radius:.28em;background:var(--panel);color:var(--ink);white-space:nowrap}
.chk{display:inline-flex;align-items:center;justify-content:center;width:3.6mm;height:3.6mm;border:.7pt solid var(--accent);border-radius:.6mm;margin-right:2mm;vertical-align:-.45mm;font-family:var(--label);font-size:7pt;font-weight:700;line-height:1;color:var(--accentInk);background:transparent;flex:none}
.chk.on{background:var(--accent)}
li:has(>.chk){list-style:none;margin-left:-1.2em}
sup.fnref{line-height:0;font-size:.72em}sup.fnref a{text-decoration:none;font-family:var(--label);font-weight:600}
.nb{white-space:nowrap}
svg.m{display:inline-block;overflow:visible;fill:currentColor;stroke:currentColor;stroke-width:0;margin-right:-.03em}
ul,ol{margin:0 0 var(--para);padding-left:1.45em}
li{margin:.22em 0;padding-left:.15em}
li>p{margin:0 0 .3em;text-align:left}
ul>li::marker{color:var(--accent);font-size:.92em}
ol>li::marker{color:var(--accentText);font-family:var(--label);font-size:.88em;font-weight:600;font-variant-numeric:tabular-nums}
hr{border:0;margin:8mm 0;text-align:center;line-height:1;height:auto}
hr::after{content:"\\2014\\2003\\2726\\2003\\2014";color:var(--accent);font-size:8pt}

/* headings */
h1,h2,h3,h4,h5,h6{font-family:var(--display);break-after:avoid;text-align:left;text-wrap:balance}
h2{font-size:${zh ? 15.2 : 16}pt;line-height:1.32;font-weight:${t.displayWeight};margin:9.5mm 0 3.2mm;letter-spacing:${zh ? '.01em' : '-.006em'};color:var(--ink)}
h3{font-size:${zh ? 11.4 : 11.8}pt;line-height:1.42;font-weight:${Math.min(t.displayWeight, 700)};margin:6.5mm 0 1.8mm;color:var(--accentText)}
h4,h5,h6{font-family:var(--body);font-size:1em;line-height:1.5;font-weight:680;margin:4.5mm 0 1mm;color:var(--ink)}
h1.plain{font-size:21pt;line-height:1.2;margin:11mm 0 4mm;font-weight:${t.displayWeight};padding-top:4mm;border-top:.7pt solid var(--ink)}
h2+h3{margin-top:2mm}

/* chapter openers */
.chapter{break-before:page}
.chapter.first-in-flow{break-before:auto}
.chap-num{font-family:var(--label);letter-spacing:${track};${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.chap-title{font-family:var(--display);font-weight:${t.displayWeight};margin:0;letter-spacing:${zh ? '.015em' : '-.012em'};text-wrap:balance}
.opener-band{position:relative;margin:0 calc(var(--g) * -1) 9mm;padding:13mm var(--g) 11mm;background:var(--deep);color:var(--deepInk);overflow:hidden;min-height:58mm;display:flex;flex-direction:column;justify-content:flex-end}
.opener-band .art{position:absolute;inset:0 0 0 auto;width:62%;height:100%;opacity:.9}
.opener-band .scrim{position:absolute;inset:0;background:linear-gradient(90deg,var(--deep) 36%,transparent 86%)}
.opener-band .chap-num{position:relative;font-size:8.4pt;color:var(--onDeep);margin-bottom:3mm}
.opener-band .chap-title{position:relative;font-size:27pt;line-height:1.2;max-width:74%}
.opener-rule{margin:0 0 9mm;padding:8mm 0 5mm;border-bottom:.8pt solid var(--ink);position:relative}
.opener-rule .chap-num{display:block;font-family:var(--display);font-size:46pt;line-height:1;color:var(--accent);font-weight:${t.displayWeight};letter-spacing:-.02em;margin-bottom:5mm;font-variant-numeric:lining-nums}
.opener-rule .chap-title{font-size:27pt;line-height:1.22}
.opener-numeral{position:relative;margin:0 0 11mm;padding:7mm 0 7mm;min-height:50mm;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden}
.op-art{position:absolute;right:0;top:0;width:66mm;height:100%}
.op-art .art{width:100%;height:100%}
.op-art::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,var(--paper) 4%,transparent 70%),linear-gradient(to top,var(--paper),transparent 44%)}
.opener-numeral .chap-num{font-size:10.5pt;color:var(--accentText);margin-bottom:3mm}
.opener-numeral .chap-title{font-size:30pt;line-height:1.2;max-width:78%;position:relative}
.opener-numeral::after{content:"";display:block;width:16mm;height:1.6pt;background:var(--accent);margin-top:6mm}
.lead>p,p.lead{font-size:${zh ? 12 : 12.6}pt;line-height:${zh ? 1.78 : 1.46};color:var(--ink2);margin-bottom:1.1em;text-align:left;text-indent:0;text-wrap:pretty}
${t.dropcap ? `.chapter>p.lead::first-letter{font-family:var(--display);font-size:3.25em;line-height:.84;float:left;padding:.08em .1em 0 0;color:var(--accent);font-weight:${t.displayWeight}}` : ''}

/* part pages */
.part{page:cover;position:relative;z-index:5;width:${page.w}mm;height:${page.h - 0.3}mm;background:var(--deep);color:var(--deepInk);overflow:hidden;break-before:page;break-after:page;margin-inline:calc(var(--g) * -1)}
.part .art{position:absolute;inset:0;width:100%;height:100%;opacity:.9}
.part-inner{position:absolute;left:24mm;right:24mm;bottom:34mm}
.part-num{font-family:var(--label);font-size:9pt;color:var(--onDeep);letter-spacing:${track};margin-bottom:4mm}
.part h1{font-family:var(--display);font-weight:${t.displayWeight};font-size:42pt;line-height:1.14;margin:0}

/* figures */
.fig{margin:7mm 0 7.5mm;break-inside:avoid}
.fig img{display:block;width:100%;border-radius:var(--radius)}
.fig svg.chart,.fig svg.diagram{display:block;width:100%;height:auto;overflow:visible}
.fig-svg{margin-inline:auto;width:min(100%,calc(var(--w) * .96px))}
.fig-svg svg{display:block;width:100%;height:auto}
.size-wide{margin-inline:calc(var(--wide) * -1)}
.size-full{margin-inline:calc(var(--g) * -1)}
.size-full img{border-radius:0}
.size-full figcaption{padding-inline:var(--g)}
.size-half{width:62%;margin-inline:auto}
.size-small{width:44%;margin-inline:auto}
.size-side{float:right;width:46%;margin:1mm 0 3mm 6mm}
figcaption,.tbl-cap,.gal-cap{font-family:var(--label);font-size:8pt;line-height:1.55;color:var(--ink3);margin-top:2.4mm;text-align:left}
.fig-n{color:var(--accentText);font-weight:640;margin-right:.75em;letter-spacing:.02em}
.gallery{display:grid;gap:4mm;margin:6mm 0;break-inside:avoid}
.gallery.n2{grid-template-columns:1fr 1fr}.gallery.n3{grid-template-columns:1fr 1fr 1fr}
.gallery img{width:100%;display:block;border-radius:var(--radius)}
img.inline{max-width:100%;height:1.2em;vertical-align:-.2em}
.chart text.ct,.chart .ct{font-family:var(--label);font-size:10.5px;fill:var(--ink2)}
.chart .mu{fill:var(--ink3)}
.chart .nm{font-weight:640;fill:var(--ink)}
.chart .big{font-family:var(--display);font-size:20px;fill:var(--ink);font-weight:${t.displayWeight}}
.diagram .dg-t{font-family:var(--label);font-size:11px;font-weight:600;fill:var(--ink)}
.diagram .dg-s{font-family:var(--label);font-size:9px;fill:var(--ink3)}
.diagram .dg-e{font-family:var(--label);font-size:8.8px;fill:var(--ink2)}
.diagram .dg-g{font-family:var(--label);font-size:8.6px;font-weight:660;letter-spacing:.04em}
.eq{margin:4.6mm 0 5mm;text-align:center;font-size:1.06em;break-inside:avoid;line-height:1;text-indent:0}
.eq svg.m{max-width:100%;vertical-align:middle}

/* tables */
.table-wrap{margin:6mm 0 7mm}
.table-wrap.keep{break-inside:avoid}
.tbl-cap{margin:0 0 2.6mm}
table{width:100%;border-collapse:collapse;font-family:var(--label);font-size:${zh ? 8.7 : 8.6}pt;line-height:1.5}
thead{display:table-header-group}
tr{break-inside:avoid}
th{text-align:left;font-size:7.5pt;font-weight:640;color:var(--accentText);letter-spacing:.02em;padding:0 3mm 2mm 0;border-bottom:.9pt solid var(--ink);vertical-align:bottom}
td{padding:2mm 3mm 2mm 0;border-bottom:.4pt solid var(--rule);vertical-align:top;color:var(--ink)}
tbody tr:last-child td{border-bottom:.9pt solid var(--ink)}
td:last-child,th:last-child{padding-right:0}
td:first-child{font-weight:560}
.num{text-align:right;font-variant-numeric:tabular-nums lining-nums}
.ctr{text-align:center}
td p{margin:0;text-align:left;text-indent:0}

/* code */
pre.code{position:relative;margin:5mm 0 6mm;padding:4.6mm 5.4mm;background:var(--codeBg);border-radius:var(--radius);font-family:var(--mono);font-size:8.3pt;line-height:1.62;white-space:pre-wrap;word-break:break-word;color:var(--ink);break-inside:avoid-page}
pre.code code{font:inherit;background:none;padding:0;color:inherit}
.code-lang{float:right;font-size:6.8pt;color:var(--ink3);letter-spacing:.06em;margin:-1mm -1.6mm 0 2mm}
code{font-family:var(--mono);font-size:.84em;padding:.08em .32em;border-radius:.22em;background:var(--panel2)}
.hljs-comment,.hljs-quote{color:var(--ink3);font-style:italic}
.hljs-keyword,.hljs-selector-tag,.hljs-literal,.hljs-built_in,.hljs-type{color:var(--accentText);font-weight:560}
.hljs-string,.hljs-regexp,.hljs-attr,.hljs-symbol{color:var(--accent2)}
.hljs-number,.hljs-meta{color:var(--accent3)}
.hljs-title,.hljs-section,.hljs-name{font-weight:640}

/* quiet components */
blockquote{margin:5mm 0;padding:0 0 0 7mm;color:var(--ink2);position:relative}
blockquote::before{content:"\\201C";position:absolute;left:0;top:-1.6mm;font-family:${t.display.latin},Georgia,serif;font-size:22pt;color:var(--accent);line-height:1}
blockquote p{text-indent:0}
blockquote.pull{margin:9mm 0;padding:0;break-inside:avoid;text-align:left}
blockquote.pull::before{position:static;display:block;font-size:40pt;line-height:.72;margin-bottom:-1mm}
.pull-text p{font-family:var(--display);font-size:${zh ? 14.6 : 16}pt;line-height:1.56;color:var(--ink);text-align:left;font-weight:${Math.min(t.displayWeight, 560)};${zh ? '' : 'font-style:italic;'}text-indent:0;text-wrap:balance;margin:0 0 .4em}
.pull-by{font-family:var(--label);font-size:8.2pt;color:var(--ink3);margin-top:2mm;letter-spacing:.03em}
.pull-by::before{content:"\\2014\\2009"}
.callout{margin:6mm 0;padding:4.8mm 5.6mm 3.4mm;background:var(--panel);border-radius:var(--radius);break-inside:avoid}
.callout p:last-child,.card p:last-child,.col p:last-child{margin-bottom:.3em}
.callout p{text-align:left;font-size:.975em}
.c-label{font-family:var(--label);font-size:7.6pt;font-weight:640;letter-spacing:${track};color:var(--accentText);margin-bottom:1.6mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.k-key{background:var(--deep);color:var(--deepInk)${t.dark ? ';border:.6pt solid var(--rule);border-left:1mm solid var(--accent)' : ''}}
.k-key .c-label{color:var(--onDeep)}
.k-key em,.k-key a{color:var(--onDeep)}
.k-key code{background:rgba(255,255,255,.14);color:inherit}
.k-warn{background:color-mix(in oklab,var(--paper) 87%,var(--accent2));border-left:.9mm solid var(--accent2)}
.k-warn .c-label{color:color-mix(in oklab,var(--accent2) 86%,var(--ink))}
.k-example,.k-note,.k-remark{background:var(--panel2)}
.k-theorem,.k-definition,.k-lemma,.k-corollary,.k-proposition,.k-proof{background:none;border-radius:0;padding:3.6mm 0 2.4mm;border-block:.7pt solid var(--ink)}
.k-proof{border-block:.4pt solid var(--rule)}
.k-proof .qed{text-align:right;font-size:9.5pt;line-height:1;color:var(--accentText);margin-top:-1mm}
.k-abstract{background:var(--panel);border-block:.8pt solid var(--accent);border-radius:0;padding:4.6mm 6mm 3.8mm}
.k-abstract p{font-size:.94em;line-height:${zh ? 1.76 : 1.52};color:var(--ink2)}
.kv{display:grid;gap:0;margin:5.5mm 0 6.5mm;border-block:.7pt solid var(--ink);break-inside:avoid}
.kv.n1{grid-template-columns:1fr}.kv.n2{grid-template-columns:1fr 1fr}.kv.n3{grid-template-columns:repeat(3,1fr)}.kv.n4{grid-template-columns:repeat(4,1fr)}
.kv>div{padding:2.8mm 4mm 2.8mm 0;border-top:.4pt solid var(--rule)}
.kv.n1>div:first-child,.kv.n2>div:nth-child(-n+2),.kv.n3>div:nth-child(-n+3),.kv.n4>div:nth-child(-n+4){border-top:0}
.kv.n2>div:nth-child(2n),.kv.n3>div:nth-child(3n+2),.kv.n3>div:nth-child(3n),.kv.n4>div:not(:nth-child(4n+1)){padding-left:4mm;border-left:.4pt solid var(--rule)}
.kv dt{font-family:var(--label);font-size:7.4pt;font-weight:640;color:var(--accentText);letter-spacing:${track};${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}margin-bottom:.7mm}
.kv dd{margin:0;font-size:.94em;color:var(--ink);font-weight:500}
.checklist{list-style:none;margin:5.5mm 0 6.5mm;padding:0;border-block:.7pt solid var(--ink)}
.checklist li{display:flex;align-items:flex-start;gap:2.6mm;margin:0;padding:2.6mm 0;border-bottom:.4pt solid var(--rule);break-inside:avoid}
.checklist li:last-child{border-bottom:0}
.checklist .chk{margin:1mm 0 0}
.cl-b{min-width:0;flex:1}
.cl-h{font-weight:540;color:var(--ink);line-height:1.5}
.checklist li.done .cl-h{color:var(--ink2)}
.cl-d{font-family:var(--label);font-size:8pt;color:var(--ink3);line-height:1.5;margin-top:.4mm}
.bars{margin:5.5mm 0 6.5mm;break-inside:avoid}
.bar-row{margin:0 0 3.2mm}
.bar-row:last-child{margin-bottom:0}
.bar-head{display:flex;justify-content:space-between;align-items:baseline;gap:4mm;font-family:var(--label);font-size:8.4pt;margin-bottom:1.1mm}
.bar-l{font-weight:560;color:var(--ink)}
.bar-v{font-weight:660;color:var(--accentText);font-variant-numeric:tabular-nums}
.bar-track{height:2.4mm;background:var(--panel2);border-radius:99px;overflow:hidden}
.bar-fill{height:100%;background:var(--accent);border-radius:99px}
.bar-n{font-family:var(--label);font-size:7.6pt;color:var(--ink3);margin-top:.7mm}
.proscons{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;margin:6mm 0 7mm;break-inside:avoid}
.pc-col{background:var(--panel);border-radius:var(--radius);padding:4.2mm 4.8mm 3.4mm;border-top:1.1pt solid var(--accent)}
.pc-con{background:var(--panel2);border-top-color:var(--accent2)}
.pc-h{font-family:var(--label);font-size:7.8pt;font-weight:680;letter-spacing:${track};color:var(--accentText);margin-bottom:2.2mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.pc-con .pc-h{color:var(--accent2)}
.proscons ul{list-style:none;margin:0;padding:0}
.proscons li{position:relative;padding-left:4.6mm;margin:.28em 0;font-size:.93em;line-height:${zh ? 1.7 : 1.48}}
.pc-pro li::before{content:"+";position:absolute;left:0;color:var(--accentText);font-weight:700;font-family:var(--mono)}
.pc-con li::before{content:"−";position:absolute;left:0;color:var(--accent2);font-weight:700;font-family:var(--mono)}
.badges{display:flex;flex-wrap:wrap;gap:2.2mm;margin:4.5mm 0 5.5mm;break-inside:avoid}
.badge{display:inline-block;font-family:var(--label);font-size:7.6pt;font-weight:600;letter-spacing:.03em;padding:1mm 3mm;border:.55pt solid var(--accent);border-radius:99px;color:var(--accentText);background:var(--panel)}
.flow-strip{display:grid;gap:4.4mm;margin:6mm 0 7mm;break-inside:avoid}
.flow-strip.n2{grid-template-columns:repeat(2,1fr)}.flow-strip.n3{grid-template-columns:repeat(3,1fr)}.flow-strip.n4{grid-template-columns:repeat(4,1fr);gap:3.6mm}.flow-strip.n5{grid-template-columns:repeat(5,1fr);gap:3mm}
.fl-step{position:relative;background:var(--panel);border-top:1pt solid var(--accent);border-radius:0 0 var(--radius) var(--radius);padding:3.2mm 3mm 2.8mm}
.flow-strip.n4 .fl-step,.flow-strip.n5 .fl-step{padding:2.8mm 2.4mm 2.6mm}
.fl-step:not(:last-child)::after{content:"→";position:absolute;right:-3.6mm;top:50%;transform:translateY(-50%);font-family:var(--label);font-size:8.6pt;color:var(--accentText);font-weight:700}
.flow-strip.n4 .fl-step:not(:last-child)::after,.flow-strip.n5 .fl-step:not(:last-child)::after{right:-3.1mm;font-size:8pt}
.fl-n{font-family:var(--mono);font-size:7.4pt;color:var(--accentText);font-weight:640;margin-bottom:1mm}
.fl-h{font-family:var(--display);font-size:9.6pt;font-weight:660;line-height:1.35;color:var(--ink)}
.fl-d{font-size:.82em;line-height:1.5;color:var(--ink2);margin-top:1mm;text-wrap:balance}
.qa{margin:5.5mm 0 6.5mm;border-top:.7pt solid var(--ink)}
.qa-row{display:grid;grid-template-columns:12mm 1fr;gap:3mm;padding:2.6mm 0;border-bottom:.4pt solid var(--rule);break-inside:avoid}
.qa-row:last-child{border-bottom:.7pt solid var(--ink)}
.qa-tag{font-family:var(--label);font-size:7.8pt;font-weight:700;letter-spacing:.04em;padding-top:.3mm}
.qa-q .qa-tag{color:var(--accentText)}
.qa-a .qa-tag{color:var(--ink3)}
.qa-q .qa-body{font-weight:600;color:var(--ink)}
.qa-a .qa-body{color:var(--ink2)}
.watermark{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:1;overflow:hidden}
.watermark span{font-family:var(--display);font-size:${page.w < 170 ? 44 : 62}pt;font-weight:700;letter-spacing:.18em;color:var(--ink);opacity:${t.dark ? '.065' : '.048'};transform:rotate(-32deg);white-space:nowrap}
.stats{display:grid;gap:0;margin:7mm 0 8mm;break-inside:avoid;border-block:.7pt solid var(--ink)}
.stats.n1{grid-template-columns:1fr}.stats.n2{grid-template-columns:1fr 1fr}.stats.n3{grid-template-columns:repeat(3,1fr)}.stats.n4{grid-template-columns:repeat(4,1fr)}
.stat{padding:4.4mm 4mm 4mm 0}
.stat+.stat{padding-left:4mm;border-left:.4pt solid var(--rule)}
.stats.n4 .stat:nth-child(4n+1){padding-left:0;border-left:0}
.stat-v{font-family:var(--display);font-weight:${t.displayWeight};font-size:var(--stat,25pt);line-height:1.08;white-space:nowrap;color:var(--accentText);letter-spacing:-.01em;font-variant-numeric:lining-nums}
.stat-l{font-family:var(--label);font-size:8.2pt;line-height:1.45;margin-top:1.8mm;color:var(--ink);font-weight:560}
.stat-n{font-family:var(--label);font-size:7.5pt;line-height:1.45;margin-top:.6mm;color:var(--ink3)}
.cards{display:grid;gap:4mm;margin:6mm 0 7mm}
.cards.n1{grid-template-columns:1fr}.cards.n2{grid-template-columns:1fr 1fr}.cards.n3{grid-template-columns:repeat(3,1fr)}
.card{background:var(--panel2);border-radius:var(--radius);padding:4.6mm 5mm 3.4mm;break-inside:avoid}
.card p{text-align:left;font-size:.94em;line-height:${(zh ? 1.72 : 1.5)};text-indent:0;hyphens:manual}
.card ul,.card ol{font-size:.94em}
.card-h{font-family:var(--display);font-weight:${Math.min(t.displayWeight, 700)};font-size:11pt;line-height:1.35;color:var(--accentText);margin-bottom:1.7mm}
.columns,.compare{display:grid;gap:7mm;margin:5mm 0 6mm}
.columns.n2,.compare.n2{grid-template-columns:1fr 1fr}.columns.n3,.compare.n3{grid-template-columns:repeat(3,1fr)}
.columns p,.compare p{text-align:left;hyphens:manual;text-indent:0}
.compare{gap:0;border-block:.7pt solid var(--ink);break-inside:avoid}
.compare .col{padding:4mm 5mm 2mm}
.compare .col:first-child{padding-left:0}
.compare .col+.col{border-left:.4pt solid var(--rule)}
.compare .col:last-child{padding-right:0}
.compare h5,.compare h6,.compare h4{margin-top:0;color:var(--accentText);font-family:var(--display)}
.timeline,.steps{list-style:none;margin:6mm 0 7mm;padding:0}
.timeline li{display:grid;grid-template-columns:27mm 1fr;margin:0;padding:0;break-inside:avoid}
.tl-t{font-family:var(--label);font-size:8.6pt;font-weight:640;color:var(--accentText);padding:.45mm 4mm 0 0;font-variant-numeric:tabular-nums;line-height:1.5}
.tl-b{position:relative;border-left:.7pt solid var(--rule);padding:0 0 4.4mm 5.6mm}
.tl-b::before{content:"";position:absolute;left:-1.25mm;top:1.25mm;width:2.2mm;height:2.2mm;border-radius:50%;background:var(--accent);box-shadow:0 0 0 .8mm var(--paper)}
.timeline li:last-child .tl-b{border-left-color:transparent;padding-bottom:0}
.tl-h{font-family:var(--display);font-weight:640;line-height:1.5}
.tl-d{color:var(--ink2);font-size:.95em;line-height:${zh ? 1.72 : 1.5};margin-top:.5mm}
.steps li{display:grid;grid-template-columns:15mm 1fr;margin:0;padding:3.4mm 0;border-top:.4pt solid var(--rule);break-inside:avoid}
.steps li:first-child{border-top:.7pt solid var(--ink)}
.steps li:last-child{border-bottom:.7pt solid var(--ink)}
.st-n{font-family:var(--display);font-size:17pt;line-height:1.1;color:var(--accent);font-weight:${t.displayWeight};font-variant-numeric:lining-nums}
.st-h{font-family:var(--display);font-weight:640;line-height:1.5}
.st-d{color:var(--ink2);font-size:.95em;line-height:${zh ? 1.72 : 1.5};margin-top:.4mm}
.glossary{margin:5mm 0 6mm}
.glossary>div{display:grid;grid-template-columns:34mm 1fr;gap:4mm;padding:2.2mm 0;border-bottom:.4pt solid var(--rule);break-inside:avoid}
.glossary>div:first-child{border-top:.7pt solid var(--ink)}
.glossary>div:last-child{border-bottom:.7pt solid var(--ink)}
dt{font-weight:660;color:var(--accentText);font-size:.96em}
dd{margin:0;font-size:.95em;line-height:${zh ? 1.72 : 1.5}}
aside.margin{float:right;width:47mm;margin:1mm calc(var(--wide) * -1) 3mm 6mm;font-family:var(--label);font-size:8pt;line-height:1.6;color:var(--ink2)}
aside.margin p{text-align:left;text-indent:0;hyphens:manual}
.pagebreak{break-after:page}
.notes{margin-top:10mm;padding-top:3mm;border-top:.7pt solid var(--ink);font-size:8.6pt;line-height:1.6;color:var(--ink2);break-inside:avoid-page}
.notes-h{font-family:var(--label);font-weight:640;color:var(--accentText);letter-spacing:${track};margin-bottom:2mm}
.notes ol{margin:0}

/* cover */
.cover{page:cover;position:relative;z-index:5;width:${page.w}mm;height:${page.h - 0.3}mm;overflow:hidden;break-after:page;color:var(--ink)}
.cover .art,.cover .hero{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cover-kicker{font-family:var(--label);font-size:9pt;letter-spacing:${t.labelCase === 'uppercase' ? '.14em' : '.08em'};${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.cover-title{font-family:var(--display);font-weight:${t.displayWeight};margin:0;letter-spacing:${zh ? '.015em' : '-.02em'};text-wrap:balance}
.cover-sub{font-family:var(--body);font-size:13pt;line-height:1.55;margin-top:6mm;max-width:132mm;font-weight:${t.dark ? 340 : 400}}
.cover-meta{position:absolute;left:22mm;right:22mm;bottom:18mm;display:flex;justify-content:space-between;gap:10mm;font-family:var(--label);font-size:8.6pt;letter-spacing:.03em;padding-top:3mm;border-top:.5pt solid currentColor}
.cover-field{background:var(--deep);color:var(--deepInk)}
.cover-field .scrim{position:absolute;inset:0;background:linear-gradient(to top,var(--deep) 26%,color-mix(in srgb,var(--deep) 62%,transparent) 50%,transparent 74%)}
.cover-field .cover-text{position:absolute;left:22mm;right:22mm;bottom:40mm}
.cover-field .cover-kicker{color:var(--onDeep);margin-bottom:6mm}
.cover-split{background:var(--paper)}
.cover-split .top{position:absolute;left:0;right:0;top:0;height:56%;background:var(--deep);overflow:hidden}
.cover-split .cover-text{position:absolute;left:22mm;right:22mm;top:calc(56% + 11mm)}
.cover-split .cover-kicker{color:var(--accentText);margin-bottom:5mm}
.cover-split .cover-meta{color:var(--ink2)}
.cover-paper{background:var(--paper)}
.cover-paper .plate{position:absolute;right:0;top:0;width:100%;height:58%;overflow:hidden}
.cover-paper .cover-text{position:absolute;left:22mm;right:22mm;bottom:42mm}
.cover-paper .cover-kicker{color:var(--accentText);margin-bottom:5mm}
.cover-paper .cover-meta{color:var(--ink2)}
.cover-scroll{background:var(--paper)}
.cover-scroll .plate{position:absolute;left:0;right:0;bottom:0;height:58%}
.cover-scroll .v-title{position:absolute;right:30mm;top:26mm;writing-mode:vertical-rl;font-family:var(--display);font-weight:${t.displayWeight};letter-spacing:.2em;line-height:1.3;color:var(--ink);max-height:188mm}
.cover-scroll .v-sub{position:absolute;right:62mm;top:30mm;writing-mode:vertical-rl;font-family:${label};font-size:12pt;letter-spacing:.14em;color:var(--ink2);max-height:150mm;line-height:1.7}
.cover-scroll .cover-meta{left:22mm;right:auto;top:30mm;bottom:auto;display:block;writing-mode:vertical-rl;border:0;padding:0;color:var(--ink2);letter-spacing:.12em;line-height:1.9}
.cover-scroll .cover-meta span{margin-left:3mm}
.seal{display:inline-flex;align-items:center;justify-content:center;background:var(--accent);color:var(--paper);font-family:var(--display);font-weight:800;border-radius:.7mm;writing-mode:vertical-rl;line-height:1.05;letter-spacing:.04em}
.cover-scroll .seal{position:absolute;right:22mm;width:13mm;height:13mm;font-size:12pt;top:214mm}

/* table of contents */
.toc{page:bare;break-after:page;position:relative}
.toc.single{display:flow-root;page:tocfull;min-height:${page.h - topM - 0.3}mm;break-after:auto}
.toc.single>ol{position:relative}
.toc-title{font-family:var(--display);font-weight:${t.displayWeight};font-size:31pt;line-height:1.1;margin:5mm 0 13mm;letter-spacing:${zh ? '.08em' : '-.015em'}}
.toc-art{position:absolute;left:0;right:0;bottom:0;height:92mm;overflow:hidden}
.toc-art::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,var(--paper),transparent 62%)}
.toc-art .art{width:100%;height:100%}
.toc ol{list-style:none;margin:0;padding:0}
.toc li{margin:0;padding:0}
.toc a{color:inherit;text-decoration:none;display:grid;align-items:baseline;break-inside:avoid;overflow-wrap:anywhere}
.toc .l1>a{grid-template-columns:12mm 1fr auto;font-family:var(--display);font-size:12.2pt;font-weight:${Math.min(t.displayWeight, 680)};line-height:1.4;padding:3mm 0 2.4mm;border-top:.5pt solid var(--rule)}
.toc .l1:first-child>a{border-top:.8pt solid var(--ink)}
.toc .t-n{font-family:var(--label);font-size:8.6pt;color:var(--accentText);font-weight:600;font-variant-numeric:tabular-nums}
.toc .t-p{font-family:var(--label);font-size:9pt;color:var(--accentText);font-variant-numeric:tabular-nums;padding-left:6mm;font-weight:560}
.toc .l2>a{grid-template-columns:12mm 1fr auto;font-size:9.4pt;line-height:1.5;color:var(--ink2);padding:.5mm 0}
.toc .l2 .t-p{color:var(--ink3);font-weight:400;font-size:8.2pt}
.toc .l2:last-child>a{padding-bottom:2.6mm}
.toc.flat .l1>a{grid-template-columns:1fr auto}
.toc.flat .l2>a{grid-template-columns:5mm 1fr auto}
.toc .l0>a{grid-template-columns:1fr auto;font-family:var(--label);font-size:8pt;color:var(--accentText);padding:6mm 0 1.6mm;font-weight:640;letter-spacing:${track};${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}

/* masthead (article, brief) */
.masthead{position:relative;margin:0 calc(var(--g) * -1) 9mm;padding:15mm var(--g) 10mm;background:var(--deep);color:var(--deepInk);overflow:hidden}
.masthead .art{position:absolute;inset:0;width:100%;height:100%;opacity:.5}
.masthead .scrim{position:absolute;inset:0;background:linear-gradient(90deg,var(--deep) 30%,transparent 92%)}
.masthead>div{position:relative}
.mast-kicker{font-family:var(--label);font-size:8.2pt;color:var(--onDeep);letter-spacing:${track};margin-bottom:3.4mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.mast-title{font-family:var(--display);font-weight:${t.displayWeight};font-size:28pt;line-height:1.18;margin:0;max-width:86%;letter-spacing:${zh ? '.012em' : '-.016em'};text-wrap:balance}
.mast-sub{font-size:11.6pt;line-height:1.55;margin-top:3.4mm;max-width:80%;opacity:.92}
.mast-meta{font-family:var(--label);font-size:8pt;margin-top:6mm;opacity:.86;letter-spacing:.03em}
.backcover{page:cover;position:relative;z-index:5;width:${page.w}mm;height:${page.h - 0.3}mm;overflow:hidden;break-before:page;margin-inline:calc(var(--g) * -1);background:var(--deep);color:var(--deepInk)}
.backcover .art{position:absolute;inset:0;width:100%;height:100%;opacity:.55}
.backcover .scrim{position:absolute;inset:0;background:linear-gradient(to bottom,var(--deep) 20%,transparent 78%)}
.colophon{position:absolute;left:24mm;top:30mm;right:40mm;font-family:var(--label);font-size:8.6pt;line-height:1.7}
.colophon b{display:block;font-family:var(--display);font-weight:${t.displayWeight};font-size:14pt;margin-bottom:2mm}
.cover-logo{position:absolute;top:14mm;right:18mm;max-height:14mm;max-width:42mm;object-fit:contain;z-index:6}
.mast-logo{max-height:12mm;max-width:38mm;object-fit:contain;display:block;margin-bottom:3mm}

/* new components: refs, pricing, signature, matrix, list of figures/tables */
.refs{margin:5.5mm 0 6.5mm;font-size:.9em;line-height:${zh ? 1.72 : 1.5}}
.refs-h{font-family:var(--label);font-size:8pt;font-weight:660;color:var(--accentText);letter-spacing:${track};margin-bottom:2.4mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.refs ol{list-style:none;counter-reset:refc;margin:0;padding:0;border-top:.7pt solid var(--ink)}
.refs li{counter-increment:refc;position:relative;padding:2mm 0 2mm 9mm;margin:0;border-bottom:.4pt solid var(--rule);break-inside:avoid;color:var(--ink2)}
.refs li::before{content:"[" counter(refc) "]";position:absolute;left:0;top:2mm;font-family:var(--mono);font-size:.82em;font-weight:620;color:var(--accentText)}
.pricing{display:grid;gap:4mm;margin:6mm 0 7mm;break-inside:avoid}
.pricing.n2{grid-template-columns:1fr 1fr}.pricing.n3{grid-template-columns:repeat(3,1fr)}.pricing.n4{grid-template-columns:repeat(4,1fr)}
.tier{position:relative;background:var(--panel2);border:.5pt solid var(--rule);border-top:1.4pt solid var(--rule);border-radius:var(--radius);padding:4.6mm 4.6mm 3.8mm;display:flex;flex-direction:column}
.tier.featured{background:var(--panel);border-color:var(--accent);border-top:2.2pt solid var(--accent)}
.tier-tag{align-self:flex-start;font-family:var(--label);font-size:6.9pt;font-weight:680;letter-spacing:.06em;text-transform:uppercase;padding:.6mm 2.2mm;border-radius:99px;background:var(--accent);color:var(--accentInk);margin-bottom:2mm}
.tier-name{font-family:var(--display);font-size:11.6pt;font-weight:${Math.min(t.displayWeight, 720)};color:var(--ink);line-height:1.3}
.tier-price{font-family:var(--display);font-size:16.5pt;font-weight:${t.displayWeight};color:var(--accentText);margin:1.6mm 0 3mm;font-variant-numeric:lining-nums}
.tier-body{font-size:.9em;line-height:1.55;color:var(--ink2)}
.tier-body ul{padding-left:1.15em;margin:0}
.tier-body li{margin:.24em 0}
.signature{display:grid;gap:8mm;margin:9mm 0 6mm;break-inside:avoid}
.signature.n1{grid-template-columns:1fr;max-width:72mm}.signature.n2{grid-template-columns:1fr 1fr}.signature.n3{grid-template-columns:repeat(3,1fr)}
.sig-cell{padding-top:2mm}
.sig-role{font-family:var(--label);font-size:7.6pt;font-weight:640;color:var(--accentText);letter-spacing:${track};${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.sig-line{height:11mm;border-bottom:.7pt solid var(--ink);margin-bottom:2mm}
.sig-name{font-family:var(--display);font-size:10.4pt;font-weight:620;color:var(--ink)}
.sig-date{font-family:var(--label);font-size:7.8pt;color:var(--ink3);margin-top:.6mm}
.matrix{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm;margin:6mm 0 7mm;break-inside:avoid}
.mx-cell{background:var(--panel2);border-radius:var(--radius);padding:4.2mm 4.6mm 3.4mm;border-top:1.2pt solid var(--rule)}
.mx-cell.q1{background:var(--panel);border-top-color:var(--accent)}
.mx-cell.q2{border-top-color:var(--accent2)}
.mx-cell.q3{border-top-color:var(--accent3)}
.mx-cell.q4{border-top-color:var(--ink3)}
.mx-h{font-family:var(--display);font-size:10.5pt;font-weight:680;color:var(--ink);margin-bottom:1.6mm;display:flex;align-items:baseline;gap:2mm}
.mx-i{font-family:var(--mono);font-size:7.6pt;color:var(--accentText);font-weight:700}
.mx-cell p{font-size:.92em;line-height:1.58;margin:0 0 .35em;text-indent:0;text-align:left}
.lot-sheet{break-after:page}
.lot-block{margin:4mm 0 9mm}
.lot-title{font-family:var(--display);font-weight:${t.displayWeight};font-size:20pt;margin:0 0 5mm;padding-bottom:2.4mm;border-bottom:.8pt solid var(--ink)}
.lot-block ol{list-style:none;margin:0;padding:0}
.lot-block li{border-bottom:.4pt solid var(--rule);padding:2.2mm 0}
.lot-block a{display:grid;grid-template-columns:18mm 1fr;gap:3mm;text-decoration:none;color:inherit;align-items:baseline}
.idx-n{font-family:var(--label);font-size:8.4pt;font-weight:640;color:var(--accentText)}
.idx-c{font-size:.94em;color:var(--ink2)}

/* multi-column flow */
.two-col{column-count:2;column-gap:7.5mm;column-fill:balance}
.two-col h1,.two-col .paper-head,.two-col .fig.size-wide,.two-col .fig.size-full,.two-col .stats,.two-col .pricing,.two-col .matrix,.two-col .k-abstract{column-span:all}
.two-col .fig,.two-col .callout,.two-col .table-wrap,.two-col .cards{break-inside:avoid}

/* doc_type: deck (16:9 presentation slides) */
.slide{break-before:page;min-height:${Math.max(90, page.h - 24)}mm;display:flex;flex-direction:column;justify-content:flex-start}
.slide-head{display:flex;align-items:baseline;gap:4mm;padding-bottom:3mm;margin-bottom:5mm;border-bottom:.9pt solid var(--accent)}
.slide-num{font-family:var(--mono);font-size:11pt;font-weight:700;color:var(--accentText)}
.slide-title{font-family:var(--display);font-size:21pt;line-height:1.2;font-weight:${t.displayWeight};margin:0;color:var(--ink)}
.slide-body{flex:1}
.slide-body h2{margin:4.5mm 0 2mm;font-size:13.5pt}
.slide-body .fig{margin-block:4mm}
.slide .fig svg.chart,.slide .fig svg.diagram,.slide .fig-svg svg,.slide .fig img{max-height:${Math.max(30, page.h - 66)}mm;object-fit:contain}

/* doc_type: paper (academic two-column) */
.paper-head{text-align:center;margin:0 0 6mm;padding-bottom:5mm;border-bottom:.8pt solid var(--ink)}
.paper-head .mast-logo{margin-inline:auto}
.paper-kicker{font-family:var(--label);font-size:7.6pt;letter-spacing:${track};color:var(--accentText);margin-bottom:2mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.paper-title{font-family:var(--display);font-size:20pt;line-height:1.24;font-weight:${t.displayWeight};margin:0 auto;max-width:90%;text-align:center}
.paper-sub{font-size:10.5pt;color:var(--ink2);margin-top:2mm}
.paper-meta{font-family:var(--label);font-size:8.2pt;color:var(--ink3);margin-top:3mm}

/* doc_type: resume (CV) */
.resume-head{display:flex;justify-content:space-between;align-items:flex-start;gap:6mm;padding-bottom:4.5mm;margin-bottom:5mm;border-bottom:1.4pt solid var(--accent)}
.resume-title{font-family:var(--display);font-size:22pt;line-height:1.15;font-weight:${t.displayWeight};color:var(--ink)}
.resume-sub{font-size:10.2pt;color:var(--accentText);font-weight:560;margin-top:1.4mm}
.resume-meta{display:flex;flex-wrap:wrap;gap:3.5mm;font-family:var(--label);font-size:7.8pt;color:var(--ink3);margin-top:2.2mm}
.resume-sec{font-family:var(--label);font-size:9.2pt;font-weight:700;letter-spacing:${track};color:var(--accentText);margin:5.5mm 0 2.6mm;padding-bottom:1.2mm;border-bottom:.6pt solid var(--rule);${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.doc-resume .timeline li{grid-template-columns:24mm 1fr}
.doc-resume .tl-b{padding-bottom:3mm}

/* doc_type: letter (formal correspondence) */
.letter-head{margin:0 0 7mm;padding-bottom:4.5mm;border-bottom:.9pt solid var(--ink)}
.letter-top{display:flex;justify-content:space-between;align-items:flex-start;gap:6mm}
.letter-org{font-family:var(--display);font-size:14pt;font-weight:${t.displayWeight};color:var(--accentText)}
.letter-ref{font-family:var(--label);font-size:7.8pt;color:var(--ink3);margin-top:.8mm;letter-spacing:.04em}
.letter-meta{display:flex;justify-content:space-between;font-family:var(--label);font-size:8.2pt;color:var(--ink2);margin-top:3.5mm}
.letter-subject{font-family:var(--display);font-size:17pt;font-weight:${t.displayWeight};color:var(--ink);margin-top:5mm;line-height:1.28}
.letter-to{font-size:10pt;color:var(--ink2);margin-top:1.6mm}
/* v0.6.0 rich content components, code frames, cross-refs, citations & micro-visuals */
.pill{display:inline-block;font-family:var(--label);font-size:.76em;font-weight:620;line-height:1.25;padding:.14em .52em;border-radius:99px;background:var(--panel);color:var(--accentText);border:.5pt solid color-mix(in srgb,var(--accent) 42%,var(--rule));vertical-align:.04em;white-space:nowrap}
.pill.p-accent{background:var(--accent);color:var(--accentInk);border-color:var(--accent)}
.pill.p-accent2{background:var(--accent2);color:var(--paper);border-color:var(--accent2)}
.pill.p-accent3{background:var(--accent3);color:var(--ink);border-color:var(--accent3)}
.pill.p-deep{background:var(--deep);color:var(--deepInk);border-color:var(--deep)}
.pill.p-muted{background:var(--panel2);color:var(--ink3);border-color:var(--rule)}
svg.spark{display:inline-block;vertical-align:-.18em;margin-inline:.18em}
svg.qr-inline{display:inline-block;width:22mm;height:22mm;border:.5pt solid var(--rule);border-radius:var(--radius);vertical-align:middle}
.cover-tags{display:flex;flex-wrap:wrap;gap:2mm;margin-top:4.5mm}
.cover-tag{font-family:var(--label);font-size:7.2pt;font-weight:600;letter-spacing:.04em;padding:.7mm 2.4mm;border-radius:99px;border:.5pt solid currentColor;opacity:.84}
.cover-status{display:inline-block;font-family:var(--mono);font-size:7.2pt;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:.5mm 2.2mm;margin-left:2.4mm;border-radius:1mm;background:var(--accent);color:var(--accentInk);vertical-align:.1em}
.cover-qr{position:absolute;right:18mm;bottom:22mm;z-index:6;display:flex;flex-direction:column;align-items:center;gap:1.4mm;background:var(--paper);padding:2.2mm;border-radius:var(--radius);border:.5pt solid var(--rule)}
.cover-qr svg{width:19mm;height:19mm;display:block}
.cover-qr span{font-family:var(--mono);font-size:6.2pt;color:var(--ink3);max-width:22mm;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.colophon-qr{margin-top:6mm;display:inline-flex;align-items:center;gap:3.5mm;background:var(--paper);color:var(--ink);padding:2.4mm 3.6mm 2.4mm 2.4mm;border-radius:var(--radius)}
.colophon-qr svg{width:17mm;height:17mm;display:block;flex:none}
.colophon-qr span{font-family:var(--mono);font-size:7pt;color:var(--ink2);word-break:break-all}

/* enhanced code frame */
.code-frame{margin:4.5mm 0 5.5mm;border:.5pt solid var(--rule);border-radius:var(--radius);overflow:hidden;break-inside:avoid}
.code-bar{display:flex;justify-content:space-between;align-items:center;padding:1.8mm 3.8mm;background:var(--panel2);border-bottom:.5pt solid var(--rule);font-family:var(--mono);font-size:7.6pt;color:var(--ink2)}
.code-title{font-weight:640;color:var(--ink)}
.code-badge{font-size:6.8pt;text-transform:uppercase;letter-spacing:.06em;color:var(--accentText);font-weight:680}
.code-frame pre.code{margin:0;border:0;border-radius:0;padding:3mm 0}
.code-enhanced code{display:block}
.code-row{display:flex;padding:0 3.8mm;line-height:1.52}
.code-row.hl{background:color-mix(in srgb,var(--accent) 13%,transparent);border-left:1.6pt solid var(--accent);padding-left:calc(3.8mm - 1.6pt)}
.code-ln{flex:none;width:7.5mm;text-align:right;margin-right:3.5mm;color:var(--ink3);opacity:.72;user-select:none;font-variant-numeric:tabular-nums}
.code-tx{flex:1;white-space:pre-wrap;word-break:break-word}

/* numbered equations & legend */
.eq-numbered{display:grid;grid-template-columns:1fr auto;align-items:center;gap:4mm}
.eq-numbered .eq-body{text-align:center}
.eq-num{font-family:var(--label);font-size:8.8pt;color:var(--ink3);font-variant-numeric:tabular-nums;white-space:nowrap}
.eq-box{margin:5mm 0 6mm;padding:4mm 5mm;background:var(--panel2);border-left:1.6pt solid var(--accent);border-radius:var(--radius);break-inside:avoid}
.eq-box .eq{margin:0}
.eq-legend{display:grid;grid-template-columns:1fr 1fr;gap:1.6mm 6mm;margin:3.5mm 0 0;padding-top:3mm;border-top:.4pt solid var(--rule);font-size:.86em}
.eq-legend>div{display:flex;gap:2.5mm;align-items:baseline}
.eq-legend dt{font-family:var(--mono);font-weight:650;color:var(--accentText);white-space:nowrap}
.eq-legend dd{margin:0;color:var(--ink2)}

/* citations, cross-refs & bibliography */
.cite a,.xref{text-decoration:none;font-weight:580;color:var(--accentText)}
.cite-miss,.xref-miss{font-family:var(--mono);font-size:.84em;color:var(--accent2);font-weight:700}
.bibliography{margin-top:8mm;padding-top:4mm;border-top:.8pt solid var(--ink);font-size:.88em;line-height:${zh ? 1.68 : 1.48}}
.bib-h{font-family:var(--label);font-size:8.4pt;font-weight:680;color:var(--accentText);letter-spacing:${track};margin-bottom:3mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.bibliography ol{list-style:none;margin:0;padding:0}
.bibliography li{display:flex;gap:2.8mm;padding:1.8mm 0;border-bottom:.4pt solid var(--rule);break-inside:avoid;color:var(--ink2)}
.bibliography.author-year li{padding-left:5mm;text-indent:-5mm;display:block}
.bib-n{flex:none;font-family:var(--mono);font-size:.84em;font-weight:640;color:var(--accentText);min-width:7mm}
.bib-au{font-weight:600;color:var(--ink)}
.bib-doi,.bib-url{font-family:var(--mono);font-size:.84em;word-break:break-all}

/* data table summary row */
tfoot tr.tbl-sum td{border-top:1pt solid var(--ink);background:var(--panel);font-weight:640;color:var(--ink)}

/* hero / banner */
.hero-box{margin:5.5mm 0 6.5mm;padding:6.5mm 7.5mm;border-radius:var(--radius);break-inside:avoid}
.hero-box.t-deep{background:var(--deep);color:var(--deepInk)}
.hero-box.t-deep .hero-k{color:var(--onDeep)}
.hero-box.t-accent{background:var(--accent);color:var(--accentInk)}
.hero-box.t-accent .hero-k{color:var(--accentInk);opacity:.86}
.hero-box.t-panel{background:var(--panel);color:var(--ink);border:1pt solid var(--accent)}
.hero-box.t-panel .hero-k{color:var(--accentText)}
.hero-k{font-family:var(--label);font-size:7.6pt;font-weight:660;letter-spacing:${track};margin-bottom:2mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.hero-t{font-family:var(--display);font-size:17pt;line-height:1.25;font-weight:${t.displayWeight};margin-bottom:2.2mm}
.hero-b{font-size:.94em;opacity:.94}
.hero-b p:last-child{margin-bottom:0}

/* KPI cards with sparklines */
.kpi-grid{display:grid;gap:3.5mm;margin:5.5mm 0 6.5mm;break-inside:avoid}
.kpi-grid.n1{grid-template-columns:1fr}.kpi-grid.n2{grid-template-columns:1fr 1fr}.kpi-grid.n3{grid-template-columns:repeat(3,1fr)}.kpi-grid.n4{grid-template-columns:repeat(4,1fr)}
.kpi-card{background:var(--panel2);border:.5pt solid var(--rule);border-top:1.6pt solid var(--accent);border-radius:var(--radius);padding:3.8mm 4.2mm}
.kpi-top{display:flex;justify-content:space-between;align-items:center;gap:2mm;margin-bottom:1.6mm}
.kpi-l{font-family:var(--label);font-size:7.6pt;color:var(--ink3);font-weight:600}
.kpi-d{font-family:var(--mono);font-size:7.2pt;font-weight:700;padding:.4mm 1.6mm;border-radius:99px;background:var(--panel);color:var(--accentText);white-space:nowrap}
.kpi-d.up{background:color-mix(in srgb,var(--accent) 16%,var(--paper));color:var(--accentText)}
.kpi-d.down{background:color-mix(in srgb,var(--accent2) 16%,var(--paper));color:var(--accent2)}
.kpi-v{font-family:var(--display);font-size:18pt;font-weight:${t.displayWeight};line-height:1.15;color:var(--ink);font-variant-numeric:lining-nums}
.kpi-sp{margin-top:2.2mm}
.kpi-sp svg.spark{width:100%;height:18px;margin:0}

/* diff blocks */
.diff-split{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm;margin:5.5mm 0 6.5mm;break-inside:avoid}
.diff-col{border-radius:var(--radius);padding:4mm 4.6mm;border:.5pt solid var(--rule)}
.diff-del{background:color-mix(in srgb,var(--accent2) 8%,var(--paper));border-top:1.5pt solid var(--accent2)}
.diff-add{background:color-mix(in srgb,var(--accent) 9%,var(--paper));border-top:1.5pt solid var(--accent)}
.diff-h{font-family:var(--label);font-size:7.6pt;font-weight:700;letter-spacing:${track};margin-bottom:2mm;color:var(--ink2);${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.diff-unified{margin:5mm 0 6mm;border:.5pt solid var(--rule);border-radius:var(--radius);overflow:hidden;font-family:var(--mono);font-size:.82em;break-inside:avoid}
.diff-ln{display:flex;gap:2.5mm;padding:1mm 3.5mm;line-height:1.5}
.diff-ln.add{background:color-mix(in srgb,var(--accent) 13%,var(--paper));color:var(--ink)}
.diff-ln.del{background:color-mix(in srgb,var(--accent2) 13%,var(--paper));color:var(--ink)}
.diff-ln.ctx{background:var(--codeBg);color:var(--ink2)}
.diff-s{flex:none;width:3mm;font-weight:700}

/* api / protocol card */
.api-card{margin:5.5mm 0 6.5mm;border:.6pt solid var(--rule);border-radius:var(--radius);overflow:hidden;break-inside:avoid}
.api-head{display:flex;align-items:center;gap:3mm;padding:2.8mm 4.5mm;background:var(--deep);color:var(--deepInk);font-family:var(--mono);font-size:8.6pt}
.api-m{padding:.5mm 2.2mm;border-radius:1mm;background:var(--accent);color:var(--accentInk);font-weight:700;font-size:7.4pt;letter-spacing:.05em}
.api-p{font-weight:600;flex:1}
.api-st{font-size:7.4pt;color:var(--onDeep);font-weight:620}
.api-rows{background:var(--paper)}
.api-row{display:grid;grid-template-columns:28mm 24mm 1fr;gap:3mm;padding:2.2mm 4.5mm;border-top:.4pt solid var(--rule);font-size:.88em;align-items:baseline}
.api-row.two{grid-template-columns:34mm 1fr}
.api-k{font-family:var(--mono);font-weight:640;color:var(--ink)}
.api-type{font-family:var(--mono);font-size:.86em;color:var(--accentText)}
.api-d{color:var(--ink2)}
.api-body{padding:3.5mm 4.5mm}

/* scorecard / rubric */
.scorecard{margin:5.5mm 0 6.5mm;border:.5pt solid var(--rule);border-radius:var(--radius);padding:4.2mm 5mm;background:var(--panel2);break-inside:avoid}
.sc-head{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:2.4mm;margin-bottom:3mm;border-bottom:.7pt solid var(--ink);font-family:var(--display);font-weight:700;font-size:10.8pt}
.sc-avg{font-family:var(--mono);color:var(--accentText);font-size:10pt}
.sc-row{margin-bottom:3mm}
.sc-row:last-child{margin-bottom:0}
.sc-main{display:flex;align-items:baseline;gap:2.5mm;margin-bottom:1.1mm;font-size:.9em}
.sc-name{font-weight:640;color:var(--ink);flex:1}
.sc-wt{font-family:var(--mono);font-size:7.4pt;color:var(--ink3);background:var(--paper);padding:.3mm 1.6mm;border-radius:99px;border:.4pt solid var(--rule)}
.sc-val{font-family:var(--mono);font-weight:700;color:var(--accentText);font-variant-numeric:tabular-nums}
.sc-track{height:2mm;background:var(--rule);border-radius:99px;overflow:hidden}
.sc-fill{height:100%;background:var(--accent);border-radius:99px}
.sc-note{font-size:.82em;color:var(--ink3);margin-top:.8mm}

/* multi-panel scientific subfigures */
.fig-panel{display:grid;gap:4mm;align-items:start}
.fig-panel.n1{grid-template-columns:1fr}.fig-panel.n2{grid-template-columns:1fr 1fr}.fig-panel.n3{grid-template-columns:repeat(3,1fr)}
.panel-cell{position:relative;background:var(--panel2);border:.4pt solid var(--rule);border-radius:var(--radius);padding:4mm 3mm 2.5mm}
.panel-cell .fig{margin:0}
.panel-tag{position:absolute;left:2.4mm;top:1.8mm;font-family:var(--label);font-size:8.4pt;font-weight:720;color:var(--accentText);background:var(--paper);padding:.2mm 1.4mm;border-radius:1mm;z-index:2}

/* TL;DR / takeaways */
.tldr{margin:5.5mm 0 6.5mm;padding:4.8mm 5.6mm;background:var(--panel);border:.6pt solid var(--accent);border-left:2.4mm solid var(--accent);border-radius:var(--radius);break-inside:avoid}
.tldr-h{font-family:var(--label);font-size:8.2pt;font-weight:720;color:var(--accentText);letter-spacing:${track};margin-bottom:2mm;${t.labelCase === 'uppercase' ? 'text-transform:uppercase;' : ''}}
.tldr-v{font-family:var(--display);font-size:11.6pt;font-weight:680;color:var(--ink);margin-bottom:2.4mm;line-height:1.4}
.tldr-b p:last-child,.tldr-b ul:last-child{margin-bottom:0}

/* profile / team cards */
.profiles{display:grid;gap:4mm;margin:5.5mm 0 6.5mm;break-inside:avoid}
.profiles.n1{grid-template-columns:1fr}.profiles.n2{grid-template-columns:1fr 1fr}.profiles.n3{grid-template-columns:repeat(3,1fr)}
.prof-card{display:flex;gap:3.8mm;align-items:flex-start;background:var(--panel2);border:.5pt solid var(--rule);border-radius:var(--radius);padding:4mm}
.prof-av{flex:none;width:11mm;height:11mm;border-radius:50%;background:var(--deep);color:var(--deepInk);display:flex;align-items:center;justify-content:center;font-family:var(--display);font-weight:700;font-size:10pt}
.prof-av-img{flex:none;width:11mm;height:11mm;border-radius:50%;object-fit:cover;border:.5pt solid var(--rule)}
.prof-name{font-family:var(--display);font-weight:700;font-size:10.6pt;color:var(--ink);line-height:1.25}
.prof-meta{font-family:var(--label);font-size:7.8pt;color:var(--accentText);margin-top:.6mm}
.prof-bio{font-size:.86em;color:var(--ink2);margin-top:1.6mm;line-height:1.52}
.prof-bio p:last-child{margin-bottom:0}

/* chat / interview transcript */
.chat-log{display:flex;flex-direction:column;gap:2.6mm;margin:5.5mm 0 6.5mm}
.ch-row{padding:3.2mm 4.2mm;background:var(--panel2);border-left:1.6pt solid var(--accent);border-radius:var(--radius);break-inside:avoid}
.ch-row.alt{background:var(--panel);border-left-color:var(--accent2)}
.ch-who{display:flex;align-items:baseline;gap:2.5mm;margin-bottom:1mm}
.ch-sp{font-family:var(--label);font-size:8pt;font-weight:700;color:var(--accentText)}
.ch-row.alt .ch-sp{color:var(--accent2)}
.ch-time{font-family:var(--mono);font-size:7pt;color:var(--ink3)}
.ch-msg{font-size:.93em;line-height:1.58;color:var(--ink)}

${bindingCss(t.chapter)}
${customCss ? `/* custom_css */
${customCss}` : ''}
`
}
