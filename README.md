# PDF 工坊 · PDF Atelier

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的 Markdown 排版插件。用同一份正文，可以排成带扉页的研究报告、藏书风格的长文，也可以做成一页讲义。

**31 套主题　·　10 种封面构图　·　7 种章节标题　·　[18 份可复制样稿](TEMPLATES.md)**

| [光谱蓝](TEMPLATES.md#spectrum) | [雾山](TEMPLATES.md#mist) | [鎏金乐章](TEMPLATES.md#sonata) |
| --- | --- | --- |
| [![光谱蓝封面](media/editions/spectrum-1.jpg)](TEMPLATES.md#spectrum) | [![雾山封面](media/editions/mist-1.jpg)](TEMPLATES.md#mist) | [![鎏金乐章封面](media/editions/sonata-1.jpg)](TEMPLATES.md#sonata) |
| ![谱图练习内页](media/editions/spectrum-2.jpg) | ![山行散记内页](media/editions/mist-2.jpg) | ![音乐会节目内页](media/editions/sonata-2.jpg) |

## 从模板开始

在 DeepSeek Harness 里可以直接说：

> 用「光谱蓝」把这份氢谱笔记排成 PDF，保留化学位移表和原始积分，单独做封面。

> 展示自然系列的模板。我想看「雾山」的样稿，再用它排我的游记。

> 用「牛津藏书」排版这篇英文综述，纸张用 Letter，封面换成我上传的图。

### 选择一本样稿

点开名字即可查看实际封面、内页和完整的工具参数。所有图案都在本地生成。

| 系列 | 学术与研读 · `study` | 艺术与人文 · `arts` | 山水与自然 · `nature` |
| --- | --- | --- | --- |
| 01 | [光谱蓝 · spectrum](TEMPLATES.md#spectrum) | [青花 · porcelain](TEMPLATES.md#porcelain) | [蕨叶标本 · fern](TEMPLATES.md#fern) |
| 02 | [紫晶切面 · crystal](TEMPLATES.md#crystal) | [绢扇 · silk](TEMPLATES.md#silk) | [雾山 · mist](TEMPLATES.md#mist) |
| 03 | [牛津藏书 · folio](TEMPLATES.md#folio) | [鎏金乐章 · sonata](TEMPLATES.md#sonata) | [沙丘日落 · dune](TEMPLATES.md#dune) |
| 04 | [蓝晒图纸 · blueprint](TEMPLATES.md#blueprint) | [银幕余晖 · cinema](TEMPLATES.md#cinema) | [航海图志 · atlas](TEMPLATES.md#atlas) |
| 05 | [松绿黑板 · chalk](TEMPLATES.md#chalk) | [白墙画廊 · gallery](TEMPLATES.md#gallery) | [极光 · aurora](TEMPLATES.md#aurora) |
| 06 | [羊皮纸札 · vellum](TEMPLATES.md#vellum) | [蔷薇笺 · rose](TEMPLATES.md#rose) | [芦汀 · reed](TEMPLATES.md#reed) |

### 工具调用

- 给 `atelier_themes` 传 `{"collection":"study","brief":"核磁共振谱图"}`，只看学术系列并按内容排序。用 `classic` 浏览原来的 13 套。
- 传 `{"theme":"光谱蓝"}` 查看选定主题。18 套新主题会返回可直接传给 `atelier_pdf` 的 `starter` 对象。请替换示例内容和输出路径。
- `atelier_pdf` 接受中文名、英文名或 ID。需要独立封面时请选择 `report` 或 `book`，短文自动模式会使用页首。下面的参数会生成封面和一个有编号的章节。

```json
{
  "path": "reports/field-notes.pdf",
  "theme": "雾山",
  "doc_type": "report",
  "number_chapters": true,
  "title": "山中半日",
  "subtitle": "沿溪而行的三次停留",
  "body": "# 石桥边\\n\\n雨停了。石桥下的水声越来越近。\\n\\n:::quote\\n我等了片刻，云里露出一截白墙。\\n:::"
}
```

可用 `cover_layout` 单独换构图。新版有 `horizon`（横向全幅）、`spine`（侧栏书脊）、`cameo`（圆形藏书纹）、`window`（方窗）、`arch`（拱门）、`bookplate`（双线书框）。原有的 `field`、`split`、`paper`、`scroll` 仍可使用。竖排 `scroll` 适合不超过 16 字的中文标题，其他标题会回退到横排 `paper`。

## 它做什么

装上之后，你只要说「把这些做成 PDF」。模型会调用 `atelier_pdf`，写一份带扩展语法的 Markdown，插件负责其余全部：

- **主题跟着内容走。** 插件读标题、简介和正文，在 31 套完整的设计方向里选一套。化学用试剂青配六元环分子纹样，数学用致敬 Byrne《几何原本》的三原色，古典文学用宣纸朱砂配竖排书名和印章，天文通篇深色配星轨，财报用墨绿配黄铜。
- **每份文档都有自己的封面。** 封面和章节页的矢量插图由标题生成，同一份文档每次相同，不同文档各不相同。也可以传入自己的图片。
- **版式是设计好的。** 真实页码的目录、章节页、带章名的页眉、分部页、自动编号的图表、不跨页的图注。中文排版按中文规矩来：中西文自动留白、全角引号、标点挤压。
- **读得出问题。** 生成后插件把 PDF 读回来，自动收紧版式以消除只剩几行的尾页，并把「这一章连续 1500 字没有任何图」这样的评审意见返回给模型，让它改完再交付。

它还包含 [`@jaxzhou/dsh-mathmatic-symbol`](https://github.com/jaxzhou/dsh-mathmatic-symbol) 的全部功能（MIT 协议，作为依赖使用），工具改了名，所以两个插件同时开启也不会冲突。

## 工具

| 工具 | 做什么 |
|---|---|
| `atelier_pdf` | 扩展 Markdown → 完整设计好的 PDF |
| `atelier_themes` | 按系列浏览、按内容推荐，按名称取样稿 |
| `atelier_formula` | LaTeX → 不依赖字体的 SVG / PNG |
| `atelier_figure` | 声明式几何图、函数图 → SVG / PNG |
| `atelier_convert` | 公式、SVG 或图片文件 → 可嵌入的图片，并清洗外来 SVG |
| `atelier_document` | 把公式和图形都插好，生成 Markdown / HTML / LaTeX 文档 |

## 正文语法

普通 Markdown（含表格和代码高亮）之外，还可以用：

````markdown
# 一级标题是一章，有专门的章节页

行内公式 $E=mc^2$，行间公式 $$\int_0^1 x\,dx$$

![图注会自动编号](photo.jpg "wide")

```chart
{"type":"bar","x":["甲","乙"],"series":[{"name":"","values":[3,5]}],"caption":"图表的颜色来自主题"}
```

```figure
{"elements":[{"type":"curve","y":"sin(x)"}],"caption":"函数和几何图"}
```

Table: 紧贴表格前的这一行是表注。

| 名称 | 数值 |
|---|---|
| 甲 | 12.5 |

:::key 三个结论
读者必须记住的那件事。
:::

:::stats
- 42% | 指标名 | 小字说明
:::
````

组件：`key`、`note`、`tip`、`warn`、`example`、`summary`、`theorem`、`definition`、`lemma`、`proof`、`lead`、`quote`、`stats`、`steps`、`timeline`、`glossary`、`cards`、`columns`、`compare`、`aside`、`part`、`pagebreak`。

## 经典系列 · `classic`

![经典系列的封面与内页](media/preview.png)

| id | 名称 | 适合 |
|---|---|---|
| `xuan` | 宣纸朱砂 | 文史、哲学、古典、散文 |
| `reagent` | 试剂青 | 化学、材料、实验报告 |
| `euclid` | 欧几里得 | 数学、几何、逻辑 |
| `nocturne` | 夜航 | 天文、宇宙、物理前沿（通篇深色） |
| `moss` | 苔原 | 生态、农业、地理、气候 |
| `ledger` | 账簿 | 金融、经济、咨询、年报 |
| `graphite` | 石墨 | 软件、工程、技术文档 |
| `synapse` | 突触 | 人工智能、机器学习、算法 |
| `tide` | 潮汐 | 医学、公共卫生、海洋、物理 |
| `chlorophyll` | 叶绿 | 生物、基因、神经科学 |
| `terra` | 赤陶 | 艺术、设计、建筑 |
| `plum` | 梅子 | 心理、教育、社会、人物 |
| `playground` | 游乐场 | 儿童、入门教程、科普 |

可以用 `theme` 指定，用 `palette` 覆盖颜色（如品牌色），用 `motif` 换插图。覆盖的颜色若对比度不足，插件会自动修正。

## 安装

在 DeepSeek Harness 里打开「插件 → 添加插件」，填：

```
github:FelixJiashengFu/dsh-pdf-atelier
```

也可以用命令行（桌面版的 profile 需要先完全退出应用）：

```bash
dsh plugin --profile desktop add github:FelixJiashengFu/dsh-pdf-atelier
```

需要本机有 Chrome、Edge 或 Chromium（Windows 自带 Edge）。如果装在特殊位置，在 profile 的 `cordis.patch.yml` 里配置：

```yaml
- id: pdf-atelier
  config:
    chromePath: 'C:\path\to\chrome.exe'
    outputDir: atelier-assets   # 公式和图形工具的产物目录
```

## 已知限制

- 打印要靠本机浏览器。找不到时工具会直接报错，不会悄悄降级成难看的 PDF。
- 字体为可变字体，Chrome 把它们以 Type 3 形式嵌入 PDF。屏幕和打印效果都正常，文字可搜索、可复制，但 Acrobat 里小字号下的渲染比普通嵌入字体略虚。
- 公式和 `atelier_figure` 的图是矢量轮廓，里面的文字不能选中。图表（`chart`）的文字可以选中。
- 不抓取远程图片，也不联网。图片要先存到工作区。
- 主题选择靠关键词。主题冷门时会退回到按标题选定的通用方向，这时传 `theme` 更好。

## 开发

```bash
npm install
npm test
npm run samples
npm run gallery
```

`npm run gallery` 用 Chrome 渲染 18 份样稿，再用 Poppler 的 `pdftoppm` 生成封面、内页和 `TEMPLATES.md`。也可以用 `npm run gallery -- mist silk` 只重绘指定主题。

`npm run fonts` 从开发依赖里挑出主题用到的字体文件，重新生成 `assets/fonts`。

字体均为 SIL OFL 协议：Noto Serif SC、Noto Sans SC、Fraunces、Source Serif 4、Inter、JetBrains Mono、Playfair Display、霞鹜文楷，许可证随字体文件一起分发。

## 许可证

MIT
