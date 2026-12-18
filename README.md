# PDF 工坊 · PDF Atelier

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的 Markdown 排版插件与独立 CLI。用同一份正文，可以排成带扉页的研究报告、藏书风格的长文、16:9 演示幻灯片、双栏学术论文、个人简历、正式信函，也可以做成一页讲义或手账。

**47 套主题（7 大系列）　·　8 种文档形态　·　14 种封面构图　·　18 种数据图表　·　7 类原生矢量图　·　项目级配置与自定义品牌主题**

| [光谱蓝](TEMPLATES.md#spectrum) | [黑曜简报](TEMPLATES.md#monolith) | [经纬年报](TEMPLATES.md#meridian) |
| --- | --- | --- |
| [![光谱蓝封面](media/editions/spectrum-1.jpg)](TEMPLATES.md#spectrum) | [![黑曜简报封面](media/editions/monolith-1.jpg)](TEMPLATES.md#monolith) | [![经纬年报封面](media/editions/meridian-1.jpg)](TEMPLATES.md#meridian) |
| ![谱图练习内页](media/editions/spectrum-2.jpg) | ![架构简报内页](media/editions/monolith-2.jpg) | ![宏观研报内页](media/editions/meridian-2.jpg) |

| [雾山](TEMPLATES.md#mist) | [鎏金乐章](TEMPLATES.md#sonata) | [茶陶](TEMPLATES.md#kiln) |
| --- | --- | --- |
| [![雾山封面](media/editions/mist-1.jpg)](TEMPLATES.md#mist) | [![鎏金乐章封面](media/editions/sonata-1.jpg)](TEMPLATES.md#sonata) | [![茶陶封面](media/editions/kiln-1.jpg)](TEMPLATES.md#kiln) |
| ![山行散记内页](media/editions/mist-2.jpg) | ![音乐会节目内页](media/editions/sonata-2.jpg) | ![岩茶品鉴内页](media/editions/kiln-2.jpg) |

## 从模板开始

在 DeepSeek Harness 里可以直接说：

> 用「光谱蓝」把这份氢谱笔记排成 PDF，保留化学位移表和原始积分，单独做封面。

> 用「黑曜简报」排一份系统架构评审 PDF，用流程图画出接入链路，页码显示总页数，加上「内部审阅」水印。

> 用「牛津藏书」排版这篇英文综述，纸张用 B5，封面换成我上传的图。

### 选择一本样稿

点开名字即可查看实际封面、内页和完整的工具参数。所有矢量版画、图表和流程图都在本地离线生成。

| 序号 | 学术与研读 · `study` | 艺术与人文 · `arts` | 山水与自然 · `nature` | 商业与工程 · `work` | 风物与生活 · `life` |
| --- | --- | --- | --- | --- | --- |
| 01 | [光谱蓝 · spectrum](TEMPLATES.md#spectrum) | [青花 · porcelain](TEMPLATES.md#porcelain) | [蕨叶标本 · fern](TEMPLATES.md#fern) | [黑曜简报 · monolith](TEMPLATES.md#monolith) | [茶陶 · kiln](TEMPLATES.md#kiln) |
| 02 | [紫晶切面 · crystal](TEMPLATES.md#crystal) | [绢扇 · silk](TEMPLATES.md#silk) | [雾山 · mist](TEMPLATES.md#mist) | [经纬年报 · meridian](TEMPLATES.md#meridian) | [节气历 · almanac](TEMPLATES.md#almanac) |
| 03 | [牛津藏书 · folio](TEMPLATES.md#folio) | [鎏金乐章 · sonata](TEMPLATES.md#sonata) | [沙丘日落 · dune](TEMPLATES.md#dune) | [铸工手册 · foundry](TEMPLATES.md#foundry) | [柑橘手账 · citrus](TEMPLATES.md#citrus) |
| 04 | [蓝晒图纸 · blueprint](TEMPLATES.md#blueprint) | [银幕余晖 · cinema](TEMPLATES.md#cinema) | [航海图志 · atlas](TEMPLATES.md#atlas) | [律笺 · verdict](TEMPLATES.md#verdict) | [和纸樱墨 · washi](TEMPLATES.md#washi) |
| 05 | [松绿黑板 · chalk](TEMPLATES.md#chalk) | [白墙画廊 · gallery](TEMPLATES.md#gallery) | [极光 · aurora](TEMPLATES.md#aurora) | [模数网格 · modula](TEMPLATES.md#modula) | [黑胶夜话 · vinyl](TEMPLATES.md#vinyl) |
| 06 | [羊皮纸札 · vellum](TEMPLATES.md#vellum) | [蔷薇笺 · rose](TEMPLATES.md#rose) | [芦汀 · reed](TEMPLATES.md#reed) | [遥测 · telemetry](TEMPLATES.md#telemetry) | [木作志 · timber](TEMPLATES.md#timber) |

新增 **演示与公文 · `present`** 系列（4 套主题）：`slate`（石板演示 · 16:9 幻灯片）、`atelier`（工坊提案 · 品牌策划）、`ivory`（象牙履历 · 简历）、`manuscript`（笺牍 · 正式信函）。

### 工具调用

- 给 `atelier_themes` 传 `{"collection":"work","brief":"安全审计报告"}`，只看商业与工程系列并按内容排序。可选系列：`classic`、`study`、`arts`、`nature`、`work`、`life`、`present`。
- 传 `{"theme":"黑曜简报"}` 查看选定主题。**全部 47 套主题**均返回可直接传给 `atelier_pdf` 的 `starter` 对象。请替换示例内容和输出路径。
- `atelier_pdf` 接受中文名、英文名或 ID，支持项目级 `atelier.config.json`（含自定义品牌主题 `themes` 与默认参数）与 Markdown 顶部 **YAML Frontmatter**（优先级：显式参数 > Frontmatter > 项目配置）。

```json
{
  "path": "reports/architecture-review.pdf",
  "theme": "黑曜简报",
  "doc_type": "report",
  "page_size": "A4",
  "page_numbers": "of_total",
  "watermark": "内部审阅",
  "footer_note": "Architecture Board · Q4",
  "number_chapters": true,
  "title": "事件总线演进",
  "subtitle": "核心热链路隔离与延迟治理",
  "body": "# 链路设计\n\n:::stats\n- 38 ms | P99 延迟 | 下降 61%\n- 99.97% | 可用性\n:::"
}
```

可用 `cover_layout` 单独换封面构图（共 14 种）：
- 经典构图：`field`、`split`、`paper`、`scroll`（竖排，适合不超过 16 字中文标题）
- 藏书构图：`horizon`（横向全幅）、`spine`（侧栏书脊）、`cameo`（圆形藏书纹）、`window`（方窗）、`arch`（拱门）、`bookplate`（双线书框）
- 出版构图：`frame`（画廊内框）、`ribbon`（顶带横幅）、`banderole`（满版书腰）、`corner`（瑞士角标网格）

支持 **8 种文档形态**（`doc_type`）：`report`、`book`、`article`、`brief`、`deck`（16:9 幻灯片，每个 `#` 为一页）、`paper`（双栏学术论文）、`resume`（紧凑简历）、`letter`（正式信函）及 `auto`。

支持 **10 种纸张尺寸**：`A4`、`Letter`、`B5`、`A5`、`A4-landscape`、`Letter-landscape`、`B5-landscape`、`16:9`、`4:3`、`square`；并可自由组合 `chapter_style`（9 种章节头）、`font_preset`（7 套字族组合）、`margins`（`compact` / `normal` / `wide`）、`columns`（`1` / `2`）、`running_head`、`logo`、`custom_css`、`list_of_figures` / `list_of_tables`（自动图表目录）、`watermark`、`footer_note`、`page_numbers`（`simple` / `of_total` / `none`）、`font_scale`（0.8–1.25）与 `abstract`。

### 独立命令行（CLI）

除了作为 DeepSeek Harness 插件，也可以直接在终端调用：

```bash
# 初始化项目级配置（默认参数 + 自定义品牌主题示例）
npx pdf-atelier init

# 查看主题目录或按系列筛选
npx pdf-atelier themes --collection present

# 导出带 YAML Frontmatter 的可编辑样稿
npx pdf-atelier starter slate > pitch.md

# 渲染单文件、开启监听模式、批量渲染目录，或仅导出 HTML 预览
npx pdf-atelier pitch.md -o pitch.pdf --doc-type deck --page-size 16:9
npx pdf-atelier docs/ -o dist/ --watch
npx pdf-atelier tea-notes.md --html-only -o preview.html
```

## 它做什么

装上之后，你只要说「把这些做成 PDF」。模型会调用 `atelier_pdf`，写一份带扩展语法的 Markdown，插件负责其余全部：

- **主题跟着内容走，也支持企业品牌扩展。** 插件在 47 套内置设计方向（含 7 套通篇暗色主题）中智能推荐，也支持在 `atelier.config.json` 中基于任意内置主题继承并定制专属品牌主题；所有配色均经 OKLCH 与 WCAG 对比度校验。
- **每份文档都有自己的封面。** 47 套程序化矢量插图由标题种子生成，同一份文档每次相同，不同文档各不相同。也支持传入 `cover_image` 与 `logo`。
- **内置 18 种数据图表与 7 类原生矢量图。** `chart` 支持柱状、堆叠、条形、折线、面积、环/饼、散点、雷达、热力矩阵、瀑布、棒棒糖、坡度、**组合双轴（combo）、仪表盘（gauge）、子弹图（bullet）、气泡图（bubble）、漏斗图（funnel）**；`diagram` 离线绘制**流程图（flow）、甘特图（gantt）、层次树（tree）、时序图（sequence）、思维导图（mindmap）、四象限（quadrant）、架构分层（layers）**，全部自动沿用主题色且文字可选中复制。
- **版式是设计好的。** 真实页码的目录、自动图表目录、9 种章节扉页、带章名的页眉、分部页、自动编号的图表、不跨页的图注。中文排版按中文规矩来：中西文自动留白、全角引号、标点挤压。
- **读得出问题。** 生成后插件把 PDF 读回来，自动收紧版式以消除只剩几行的尾页，检查表格/图表/公式横向溢出与未闭合指令，并把评审意见返回给模型。

它还包含 [`@jaxzhou/dsh-mathmatic-symbol`](https://github.com/jaxzhou/dsh-mathmatic-symbol) 的全部功能（MIT 协议，作为依赖使用），工具改了名，所以两个插件同时开启也不会冲突。

## 工具

| 工具 | 做什么 |
|---|---|
| `atelier_pdf` | 扩展 Markdown → 完整设计好的 PDF |
| `atelier_themes` | 按系列浏览、按内容推荐，按名称取 47 套可编辑样稿 |
| `atelier_formula` | LaTeX → 不依赖字体的 SVG / PNG |
| `atelier_figure` | 声明式几何图、函数图 → SVG / PNG |
| `atelier_convert` | 公式、SVG 或图片文件 → 可嵌入的图片，并清洗外来 SVG |
| `atelier_document` | 把公式和图形都插好，生成 Markdown / HTML / LaTeX 文档 |

## 正文语法

普通 Markdown（含 GFM 表格、任务列表 `- [x]`、代码高亮、YAML Frontmatter、`==高亮==`、`[[kbd:Cmd+K]]`）之外，还可以用：

````markdown
# 一级标题是一章，有专门的章节页

行内公式 $E=mc^2$，行间公式 $$\int_0^1 x\,dx$$

![图注会自动编号](photo.jpg "wide")

```chart
{"type":"radar","x":["香气","厚度","回甘","耐泡","余韵"],"max":10,"series":[{"name":"初焙","values":[9,6.5,8,7.5,8]}],"caption":"12 种图表全部自动沿用主题色"}
```

```diagram
{"type":"flow","direction":"LR","nodes":[{"id":"a","label":"接入","kind":"deep"},{"id":"b","label":"处理","kind":"accent"},{"id":"c","label":"归档","kind":"muted"}],"edges":[{"from":"a","to":"b","label":"校验"},{"from":"b","to":"c"}],"caption":"零依赖离线矢量流程图（还支持 gantt 与 tree）"}
```

```figure
{"elements":[{"type":"curve","y":"sin(x)"}],"caption":"函数和几何图"}
```

Table: 紧贴表格前的这一行是表注。

| 名称 | 数值 |
|---|---|
| 甲 | 12.5 |

:::kv
- 规格 | SAC305 无铅焊膏
- 窗口 | 242 – 248 °C
:::

:::bars
- 单元测试覆盖率 | 94% | 核心模块
- 文档完成度 | 4.5/5 | 视觉复检通过
:::

:::proscons 优势 | 权衡
+ 完全离线、矢量清晰
---
- 依赖本机浏览器打印
:::
````

全部组件：
- **提示与学术**：`key`、`note`、`tip`、`warn`、`example`、`summary`、`abstract`、`theorem`、`definition`、`lemma`、`corollary`、`proposition`、`remark`、`proof`（末尾自动附 `∎`）、`refs` / `references`（文献列表）
- **信息与结构**：`lead`、`quote`、`stats`、`steps`、`timeline`、`glossary`、`kv`、`checklist`、`bars`、`proscons`、`badges`、`flow`、`qa`、`cards`、`columns`、`compare`、`pricing` / `tiers`（方案报价卡）、`signature`（正式签章区）、`matrix`（2×2 矩阵）、`aside`、`part`、`pagebreak`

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
github:FelixJiashengFu/pdf-atelier
```

也可以用命令行（桌面版的 profile 需要先完全退出应用）：

```bash
dsh plugin --profile desktop add github:FelixJiashengFu/pdf-atelier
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
- 公式和 `atelier_figure` 的图是矢量轮廓，里面的文字不能选中。图表（`chart`）和流程图（`diagram`）的文字可以选中。
- 不抓取远程图片，也不联网。图片要先存到工作区。
- 主题选择靠关键词。主题冷门时会退回到按标题选定的通用方向，这时传 `theme` 更好。

## 开发

```bash
npm install
npm test
npm run samples
npm run gallery
```

`npm run gallery` 用 Chrome 渲染 30 份图文样稿，再用 Poppler 的 `pdftoppm` 或 Python `pymupdf` 生成封面、内页和 `TEMPLATES.md`。也可以用 `npm run gallery -- monolith kiln` 只重绘指定主题。

`npm run fonts` 从开发依赖里挑出主题用到的字体文件，重新生成 `assets/fonts`。

字体均为 SIL OFL 协议：Noto Serif SC、Noto Sans SC、Fraunces、Source Serif 4、Inter、JetBrains Mono、Playfair Display、霞鹜文楷，许可证随字体文件一起分发。

## 许可证

MIT
