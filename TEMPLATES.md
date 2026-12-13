# 新版模板册

每张图片都来自插件实际生成的 PDF。展开样稿可以复制完整参数，修改输出路径和正文后交给 `atelier_pdf`。文中的故事和数据仅供排版演示。

## 学术与研读

### spectrum

**光谱蓝 · Spectrum**　午夜蓝与琥珀色谱线，适合核磁、光谱分析和仪器报告。

![光谱蓝封面](media/editions/spectrum-1.jpg) | ![光谱蓝内页](media/editions/spectrum-2.jpg)
--- | ---
封面 `horizon` · 纹样 `peaks` | 章节 `index`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "spectrum",
  "path": "samples/spectrum.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "分子的指纹",
  "subtitle": "从积分面积读懂一张氢谱",
  "kicker": "NMR   /   读谱练习",
  "body": "# 先看面积，再看峰形\n\n把三组信号的积分除以最小的一个。纸面上高低不齐的峰，换成面积以后，给出了一个很简单的整数比。\n\n:::stats\n- 3 | 信号 A | 三重峰\n- 2 | 信号 B | 四重峰\n- 3 | 信号 C | 单峰\n:::\n\n## 给每组信号一个位置\n\n表：练习谱的模拟读数，化学位移以 ppm 表示。\n\n| 信号 | 化学位移 | 原始积分 | 初步归属 |\n|---|---:|---:|---|\n| A | 1.25 | 9.0 | 乙基末端的甲基 |\n| B | 4.12 | 6.0 | 与氧相连的亚甲基 |\n| C | 2.05 | 9.0 | 另一组甲基 |\n\n把面积归一化，得到 $9:6:9 = 3:2:3$。A 与 B 的裂分方式提示它们可能相邻。下一步可以从原始谱图量出两组峰的间距。\n\n:::key 读谱自查\n峰高会随线宽变化。记录积分范围和基线，再用耦合常数检验乙基的归属。\n:::",
  "author": "PDF Atelier",
  "org": "光谱蓝   /   spectrum"
}
```

</details>

### crystal

**紫晶切面 · Amethyst**　烟紫纸与透明晶面，适合晶体学、矿物和材料表征。

![紫晶切面封面](media/editions/crystal-1.jpg) | ![紫晶切面内页](media/editions/crystal-2.jpg)
--- | ---
封面 `spine` · 纹样 `facets` | 章节 `specimen`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "crystal",
  "path": "samples/crystal.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "晶体的棱角",
  "subtitle": "一枚透明晶体的观察记录",
  "kicker": "Mineralogy   /   04",
  "body": "# 光从棱边折回来\n\n把标本放在一张灰卡上，缓慢转动底座。最亮的一面消失时，旁边那块很窄的晶面才显出轮廓。\n\n## 标本卡\n\n:::glossary\n- 编号 | Q–04，教学示例\n- 外观 | 浅紫、透明，晶体末端颜色较深\n- 比例 | 长轴约为最宽处的三倍\n- 光源 | 左侧窗光，背面加一张白卡\n:::\n\n## 两种观察尺度\n\n:::cards\n### 肉眼\n先按顺时针顺序给可见棱边编号，标出光泽变化最大的两面。\n### 放大镜下\n只画同一条棱边。把平行纹、微小缺口和反光区域分别标出。\n:::\n\n:::note 复核\n用侧视图核对正视图里看似相交的两条线，保留未能确认的遮挡关系。\n:::",
  "author": "PDF Atelier",
  "org": "紫晶切面   /   crystal"
}
```

</details>

### folio

**牛津藏书 · Oxford Folio**　象牙纸、墨蓝与黄铜藏书纹，适合学位论文和文献综述。

![牛津藏书封面](media/editions/folio-1.jpg) | ![牛津藏书内页](media/editions/folio-2.jpg)
--- | ---
封面 `cameo` · 纹样 `guilloche` | 章节 `lyric`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "folio",
  "path": "samples/folio.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "The Reading Room",
  "subtitle": "A short study of notes left in the margins",
  "kicker": "Essays on books   /   I",
  "body": "# A second hand\n\nA reader has drawn a small ladder beside the last paragraph. There are seven rungs, one for each line of the passage. The last reaches just past the final word.\n\n## Evidence on the page\n\nThe book in this study is an imagined copy of a travel diary. Two readers have left marks in it. Pencil appears beside the descriptions of towns. Blue ink returns whenever the writer crosses water.\n\n:::quote\nA reader can draw a map of a journey without writing down a single place name.\n:::\n\n## A working catalogue\n\n| Leaf | Mark | Position |\n|---|---|---|\n| 14 | Blue dash | Beside the river crossing |\n| 27 | Pencil ladder | Outer edge of the last paragraph |\n| 32 | Blue circle | Around a ferry fare |\n\nThe sequence suggests a question for the next reading. Does the blue pen follow every crossing, or only the ones that cost money?",
  "author": "PDF Atelier",
  "org": "牛津藏书   /   folio"
}
```

</details>

### blueprint

**蓝晒图纸 · Cyanotype**　蓝晒线稿与尺寸格，适合建筑测绘、空间设计和工程图册。

![蓝晒图纸封面](media/editions/blueprint-1.jpg) | ![蓝晒图纸内页](media/editions/blueprint-2.jpg)
--- | ---
封面 `window` · 纹样 `pavilion` | 章节 `index`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "blueprint",
  "path": "samples/blueprint.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "光与中庭",
  "subtitle": "一座小型阅览室的空间研究",
  "kicker": "Studio   /   Section A",
  "body": "# 走过一条明暗交界线\n\n从街边进入阅览室，先经过一段低矮的门廊。读者转过书架，第一次看见天光落在中庭的白墙上。\n\n:::stats\n- 3.6 m | 柱距 | 概念方案\n- 2.4 m | 入口净高\n- 6.0 m | 中庭净高\n:::\n\n## 剖面上的三处停留\n\n:::steps\n- 门廊 | 以檐口为基准，标出站立时视线的高度。\n- 转角 | 让矮书架的尽端与第一扇高窗对齐。\n- 窗边 | 在长桌旁画出坐姿视线，检查窗框是否挡住庭院。\n:::\n\n## 下一张图\n\n沿同一根轴线画出清晨和午后的两条阴影边界。用虚线保留最初的檐口位置，再叠加修改方案。",
  "author": "PDF Atelier",
  "org": "蓝晒图纸   /   blueprint"
}
```

</details>

### chalk

**松绿黑板 · Chalkboard**　深松绿纸、白粉笔与柠檬黄曲线，适合数学讲义和复习提纲。

![松绿黑板封面](media/editions/chalk-1.jpg) | ![松绿黑板内页](media/editions/chalk-2.jpg)
--- | ---
封面 `arch` · 纹样 `envelope` | 章节 `index`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "chalk",
  "path": "samples/chalk.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "曲线的边界",
  "subtitle": "切线、斜率与一次近似",
  "kicker": "Calculus   /   复习笔记",
  "body": "# 把曲线放大\n\n在 $x=1$ 附近看抛物线 $y=x^2$。选取一个足够小的窗口，曲线与切线看起来几乎重合。\n\n## 从一个点出发\n\n切点为 $(1,1)$，斜率为 $2$，切线方程为 $y=2x-1$。\n\n~~~figure\n{\"width\":440,\"height\":220,\"xRange\":[-0.5,2.2],\"yRange\":[-1.2,4.2],\"aspect\":\"stretch\",\"axes\":true,\"grid\":true,\"caption\":\"抛物线及其在横坐标为 1 处的切线。\",\"elements\":[{\"type\":\"curve\",\"y\":\"x^2\"},{\"type\":\"curve\",\"y\":\"2*x-1\",\"style\":\"dashed\"}]}\n~~~\n\n:::key 留给下一页的问题\n代入 $x=1+h$，把曲线与切线的高度相减。若把 $h$ 缩小一半，差值会怎样变化？\n:::",
  "author": "PDF Atelier",
  "org": "松绿黑板   /   chalk"
}
```

</details>

### vellum

**羊皮纸札 · Vellum**　淡黄书纸、棕墨羽笔与窄双线，适合读书笔记、译注和校勘。

![羊皮纸札封面](media/editions/vellum-1.jpg) | ![羊皮纸札内页](media/editions/vellum-2.jpg)
--- | ---
封面 `bookplate` · 纹样 `quill` | 章节 `margin`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "vellum",
  "path": "samples/vellum.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "一页笺注",
  "subtitle": "旧书里的三处铅笔痕",
  "kicker": "Marginalia   /   读书札记",
  "body": "# 页边的小路\n\n在旧书店买到的这本小册子里，有一位读者一直带着铅笔。每遇到一个地名，他都在页边画一条短线。\n\n:::quote author=\"巷口笔记\"\n街尽头有一条河，河对岸的人把这条街叫作渡口。\n:::\n\n## 重读时留下的问题\n\n那行字下面有两个浅浅的凹点，斜着拿到窗前才看得见。我把书平放回桌上，用另一张纸记下它们的位置。\n\n:::glossary\n- 第七页 | “河”字右侧的短线在下一行折向左边。\n- 第九页 | 渡口旁画着一只小船，船头朝向书脊。\n- 第十页 | 一条线从页边延伸到下一段开头。\n:::\n\n:::note 校读\n再读一遍时，试着把三个记号连起来。换一个人翻这本书，也许会找到另一条路。\n:::",
  "author": "PDF Atelier",
  "org": "羊皮纸札   /   vellum"
}
```

</details>

## 艺术与人文

### porcelain

**青花 · Porcelain**　釉白底与钴蓝团花，适合陶瓷、工艺史和馆藏目录。

![青花封面](media/editions/porcelain-1.jpg) | ![青花内页](media/editions/porcelain-2.jpg)
--- | ---
封面 `cameo` · 纹样 `rosette` | 章节 `specimen`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "porcelain",
  "path": "samples/porcelain.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "青花小史",
  "subtitle": "从口沿到圈足的纹样笔记",
  "kicker": "Ceramics   /   器物图录",
  "body": "# 一圈缠枝纹\n\n这只碗最耐看的地方在背面。细藤沿着碗壁绕行一周，在两片叶子之间收笔。只有把碗转到光下，才看得出接头的位置。\n\n## 器物档案\n\n表：示例藏品的外观记录。\n\n| 部位 | 纹样 | 观察角度 |\n|---|---|---|\n| 口沿 | 两道细弦纹 | 平视 |\n| 腹部 | 缠枝与卷叶 | 侧视并转动 |\n| 碗心 | 六瓣团花 | 俯视 |\n\n## 画一条展开线\n\n:::steps\n- 选定起点 | 用一片朝左的叶子标出纹样的接头。\n- 找到重复 | 沿藤枝追踪到下一片同样朝向的叶子。\n- 对照空白 | 把花瓣之间留出的白地也描进线稿。\n:::\n\n最窄的一段白地正好落在接头处。把这个细节留在图上，才读得出画笔走过的路径。",
  "author": "PDF Atelier",
  "org": "青花   /   porcelain"
}
```

</details>

### silk

**绢扇 · Silk Fan**　杏色绢面、朱红折扇与楷书，适合戏曲、诗集和东方美学。

![绢扇封面](media/editions/silk-1.jpg) | ![绢扇内页](media/editions/silk-2.jpg)
--- | ---
封面 `bookplate` · 纹样 `fan` | 章节 `lyric`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "silk",
  "path": "samples/silk.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "春庭曲",
  "subtitle": "一折小戏的唱词与身段",
  "kicker": "戏曲小集   /   卷一",
  "body": "# 帘外春深\n\n帘子掀起一角，台上还没有人。笛声从幕后绕过来，先慢慢吹了两句。等到第三句，才有一把扇子探出来。\n\n:::quote author=\"春庭曲 · 第一折\"\n昨夜阶前雨，今朝扇底风。隔帘人未见，先见一枝红。\n:::\n\n## 扇上的三次停顿\n\n:::timeline\n- 起 | 开扇 | 右手抬至眉间，扇面朝里，停一拍。\n- 承 | 转身 | 笛声落下时，扇面随步子向外翻转。\n- 收 | 回望 | 把扇子收拢，轻轻指向空着的门边。\n:::\n\n## 排演小记\n\n第二遍排演时，扇子晚了一拍才收起来。观众因此多看了一眼空门，像是在等一个一直没有出现的人。",
  "author": "PDF Atelier",
  "org": "绢扇   /   silk"
}
```

</details>

### sonata

**鎏金乐章 · Gilded Sonata**　酒红丝绒与金色装饰线，适合音乐会节目册、歌剧和舞蹈。

![鎏金乐章封面](media/editions/sonata-1.jpg) | ![鎏金乐章内页](media/editions/sonata-2.jpg)
--- | ---
封面 `arch` · 纹样 `deco` | 章节 `lyric`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "sonata",
  "path": "samples/sonata.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "夜色四重奏",
  "subtitle": "一场为小剧场写的室内乐",
  "kicker": "Chamber music   /   No. 3",
  "body": "# 晚场曲目\n\n灯光渐暗时，第一小提琴从观众身后奏出一个短句。台上的三件乐器接过这段旋律，音乐从走道移到了舞台中央。\n\n:::timeline\n- 19:30 | 玻璃廊 | 弦乐四重奏，三个短乐章\n- 19:48 | 远处的钟 | 中提琴与大提琴二重奏\n- 20:00 | 幕间 | 休息十五分钟\n- 20:15 | 夜色 | 四件乐器依次回到开场的旋律\n:::\n\n## 听见旋律回来\n\n开头的四个音在终曲里又出现了两次。第一次藏在低声部，第二次由两把小提琴轮流演奏，每人只拉两个音。\n\n:::quote author=\"曲目札记\"\n最后一个音落下以后，台上的人仍保持着拉弓的姿势。听众也跟着静了一拍。\n:::",
  "author": "PDF Atelier",
  "org": "鎏金乐章   /   sonata"
}
```

</details>

### cinema

**银幕余晖 · Afterimage**　暖灰纸与橙红胶片，适合摄影集、电影节和分镜手册。

![银幕余晖封面](media/editions/cinema-1.jpg) | ![银幕余晖内页](media/editions/cinema-2.jpg)
--- | ---
封面 `window` · 纹样 `film` | 章节 `margin`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "cinema",
  "path": "samples/cinema.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "末班放映",
  "subtitle": "一个夜景短片的分镜手册",
  "kicker": "Short film   /   Sequence 03",
  "body": "# 车站的三分钟\n\n末班车已经开走。放映员把一只圆铁盒放在长椅上，车站的灯从右往左，一盏接着一盏熄灭。\n\n## 镜头清单\n\n| 镜号 | 景别 | 动作 | 时长 |\n|---|---|---|---:|\n| 03A | 远景 | 空站台与车尾灯 | 12 秒 |\n| 03B | 近景 | 铁盒轻轻滚动 | 6 秒 |\n| 03C | 特写 | 手掌按住盒盖 | 4 秒 |\n\n:::cards\n### 画面\n把铁盒留在画面左下方，给右侧的灯光留出一整段距离。\n### 声音\n车轮声延续到第二个镜头。铁盒停下时，才听见放映机的转动声。\n:::\n\n## 剪辑点\n\n保留手掌离开盒盖后的两秒。下一场从相同大小的圆形光斑开始，剪接处让声音先行。",
  "author": "PDF Atelier",
  "org": "银幕余晖   /   cinema"
}
```

</details>

### gallery

**白墙画廊 · White Gallery**　不对称裁纸、群青与朱橙，适合作品集、策展和视觉识别。

![白墙画廊封面](media/editions/gallery-1.jpg) | ![白墙画廊内页](media/editions/gallery-2.jpg)
--- | ---
封面 `spine` · 纹样 `cutouts` | 章节 `margin`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "gallery",
  "path": "samples/gallery.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "形与色",
  "subtitle": "纸上构成练习选集",
  "kicker": "Studio works   /   01–03",
  "body": "# 从一张蓝纸开始\n\n把一张蓝纸裁成两半。留下其中一半，把另一半转过九十度。两张纸之间露出的白色缝隙，成了这组作品的起点。\n\n:::stats\n- 03 | 作品数量\n- A3 | 原作尺寸\n- 02 | 印刷色数\n:::\n\n## 陈列顺序\n\n:::steps\n- 折角 | 折起纸张的一角，观察阴影如何改变蓝色的深浅。\n- 错位 | 让两组线条偏离半个间距，用空白标出交叠的区域。\n- 回声 | 把第一张作品裁下的边角，拼进最后一张画面。\n:::\n\n:::note 展签\n《回声》，纸本拼贴。请从左侧靠近作品，边缘的阴影会先于色块出现。\n:::",
  "author": "PDF Atelier",
  "org": "白墙画廊   /   gallery"
}
```

</details>

### rose

**蔷薇笺 · Rose Letter**　胭脂粉、细枝蔷薇与小楷，适合请柬、纪念册和书信。

![蔷薇笺封面](media/editions/rose-1.jpg) | ![蔷薇笺内页](media/editions/rose-2.jpg)
--- | ---
封面 `bookplate` · 纹样 `roses` | 章节 `lyric`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "rose",
  "path": "samples/rose.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "致春天",
  "subtitle": "写给花园里的老朋友",
  "kicker": "A garden letter   /   春日小聚",
  "body": "# 等花开了就来\n\n去年秋天，我们在石墙旁栽下两棵蔷薇。昨天清晨，靠近矮门的那一棵开了第一朵花。长椅已经擦干净，茶杯也都找齐了。\n\n:::quote\n这次来，带一本你愿意借给朋友的书。扉页上请留一句话。\n:::\n\n## 花园里的下午\n\n:::timeline\n- 14:00 | 矮门相见 | 进门右手边有一张长桌，书可以先放在那里。\n- 14:30 | 树下读信 | 每个人挑一段喜欢的文字，读给身边的人听。\n- 16:00 | 交换书签 | 把新写的卡片夹进借来的书里。\n:::\n\n如果那天下雨，我们就到玻璃房里去。窗边能坐六个人，剩下的朋友可以挤一挤钢琴凳。",
  "author": "PDF Atelier",
  "org": "蔷薇笺   /   rose"
}
```

</details>

## 山水与自然

### fern

**蕨叶标本 · Herbarium**　鼠尾草绿与植物版画，适合自然观察、植物图鉴和标本记录。

![蕨叶标本封面](media/editions/fern-1.jpg) | ![蕨叶标本内页](media/editions/fern-2.jpg)
--- | ---
封面 `spine` · 纹样 `fronds` | 章节 `specimen`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "fern",
  "path": "samples/fern.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "林下手札",
  "subtitle": "一株蕨的野外观察卡",
  "kicker": "Field notes   /   林缘样地",
  "body": "# 叶背的两行小点\n\n石阶边有三株相似的蕨。最大的那株刚好垂到膝盖，叶片朝向林间的一小块亮处。翻到背面，才看见叶脉两边各有一排褐色小点。\n\n## 现场记录\n\n:::glossary\n- 生境 | 背阴石壁，靠近雨后仍然湿润的裂隙。\n- 叶形 | 羽状分裂，近基部的几对小叶略短。\n- 叶背 | 小点沿侧脉排列，靠近叶缘的一侧较密。\n:::\n\n## 素描与照片\n\n:::cards\n### 正面\n沿中轴标出小叶的先后次序，再补画叶柄与石壁的夹角。\n### 背面\n选取中段的一片小叶，画出小点和叶脉的相对位置。\n:::\n\n:::note 待确认\n只有这次观察记录，暂时保留编号 F–03。下次回访时，补拍叶柄基部的细节。\n:::",
  "author": "PDF Atelier",
  "org": "蕨叶标本   /   fern"
}
```

</details>

### mist

**雾山 · Mist & Pine**　灰青远山与一轮朱日，适合山水摄影、山居散文和游记。

![雾山封面](media/editions/mist-1.jpg) | ![雾山内页](media/editions/mist-2.jpg)
--- | ---
封面 `window` · 纹样 `ridgelines` | 章节 `lyric`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "mist",
  "path": "samples/mist.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "云深处",
  "subtitle": "山中雨后，沿旧驿道走了半日",
  "kicker": "山行散记   /   其二",
  "body": "# 雨停在半山腰\n\n出门时雨还很细，走到石桥上，水声已经盖过了脚步。桥边卖茶的人把桌子搬到檐下，留了一条窄窄的路给过客。\n\n## 山路向北\n\n路转向北，松林忽然稀了。隔着一层雾，可以看见对面坡上有人晾一床蓝被子。风吹过来，被角翻起一次，山又看不见了。\n\n:::quote\n我在原地等了一会儿。第二次露出来的，是一截白墙。\n:::\n\n## 回程\n\n下山时天色亮起来，卖茶的人已把桌子搬回桥头。桌面还有水，他用袖口擦出一小块干处，把杯子放在那里。\n\n我问他，对面那户人家要走多久才能到。他指了指桥下。原来还有一条路，从刚才一直没有看见的地方绕过去。",
  "author": "PDF Atelier",
  "org": "雾山   /   mist"
}
```

</details>

### dune

**沙丘日落 · Ochre Dunes**　赭红、日光黄与层叠沙脊，适合旅行手记和地貌考察。

![沙丘日落封面](media/editions/dune-1.jpg) | ![沙丘日落内页](media/editions/dune-2.jpg)
--- | ---
封面 `horizon` · 纹样 `dunes` | 章节 `margin`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "dune",
  "path": "samples/dune.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "沙海行记",
  "subtitle": "沿着沙脊追踪一天的光影",
  "kicker": "Travel journal   /   Day 04",
  "body": "# 阴影移过沙脊\n\n清晨从营地望出去，沙丘两侧的颜色相差很远。到了正午，同一条脊线变得很难辨认，只有脚印里的阴影还在。\n\n## 同一机位，三次记录\n\n:::timeline\n- 06:20 | 侧光 | 脊线从画面左边斜穿过去，背光面仍带着冷色。\n- 12:10 | 顶光 | 风纹只在近景可见，远处的坡面连成一片。\n- 17:40 | 逆光 | 细沙被吹离地表，给脊线镶上一道亮边。\n:::\n\n## 画面取舍\n\n:::compare\n#### 横幅\n把地平线放在上方，留下更多近处的风纹。\n---\n#### 竖幅\n让沙脊从下方进入画面，顺着脚印走到坡顶。\n:::\n\n回看今天的照片，我选了正午那一张。近处有一枚不完整的脚印，可以猜出风从哪一边吹来。",
  "author": "PDF Atelier",
  "org": "沙丘日落   /   dune"
}
```

</details>

### atlas

**航海图志 · Mariner’s Atlas**　黄铜罗盘、经纬线与海图蓝，适合航行日志和地图集。

![航海图志封面](media/editions/atlas-1.jpg) | ![航海图志内页](media/editions/atlas-2.jpg)
--- | ---
封面 `cameo` · 纹样 `compass` | 章节 `index`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "atlas",
  "path": "samples/atlas.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "The Inner Sea",
  "subtitle": "A notebook of bearings and small harbours",
  "kicker": "Voyage notes   /   Log 08",
  "body": "# The last headland\n\nFrom the water, the two headlands looked like a single dark ridge. We watched a white house drift past the nearer point. A thin stripe of open sea appeared behind it.\n\n## A sketch in three passes\n\n:::steps\n- Outline | Draw the skyline first. Leave a gap where the water separates the two hills.\n- Landmarks | Place the white house, the low pier and the pair of trees on the western slope.\n- Sound | Add a mark where the bell first became audible, just beyond the outer point.\n:::\n\n## Notes in the margin\n\n| Mark | First view | Second view |\n|---|---|---|\n| House | Below the ridge | Above the pier |\n| Trees | One crown | Two separate crowns |\n| Bell | Out of sight | Beside the steps |\n\n:::note Sketchbook\nThis imagined coastal scene is a drawing exercise. The sketch has no navigational scale.\n:::",
  "author": "PDF Atelier",
  "org": "航海图志   /   atlas"
}
```

</details>

### aurora

**极光 · Borealis**　午夜靛蓝与青紫光幕，适合极地观测、夜景和天文摄影。

![极光封面](media/editions/aurora-1.jpg) | ![极光内页](media/editions/aurora-2.jpg)
--- | ---
封面 `horizon` · 纹样 `curtains` | 章节 `specimen`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "aurora",
  "path": "samples/aurora.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "极夜追光",
  "subtitle": "从第一道弧线到满天光幕",
  "kicker": "Polar night   /   观测日记",
  "body": "# 北方的光带\n\n第一张照片里只见一道低低的弧线。二十分钟后，弧线的右端突然分出一条细带，向上折去，像窗帘被风掀起的一角。\n\n## 一小时的影像记录\n\n~~~chart\n{\"type\":\"line\",\"x\":[\"21:00\",\"21:10\",\"21:20\",\"21:30\",\"21:40\",\"21:50\",\"22:00\"],\"values\":[2,3,5,8,7,4,3],\"caption\":\"每个时点前十分钟内选出的清晰照片数，使用模拟数据。\",\"height\":215}\n~~~\n\n## 选择三张照片\n\n:::cards\n### 起点\n保留地平线与树影，呈现第一道光弧的高度。\n### 转折\n选出两道光带刚分开的一帧，标出相机的朝向。\n### 尾声\n回到最初的机位，记录光带逐渐变淡的过程。\n:::",
  "author": "PDF Atelier",
  "org": "极光   /   aurora"
}
```

</details>

### reed

**芦汀 · Reed Water**　青瓷色水岸与芦苇剪影，适合湿地调查、观鸟和水边随笔。

![芦汀封面](media/editions/reed-1.jpg) | ![芦汀内页](media/editions/reed-2.jpg)
--- | ---
封面 `arch` · 纹样 `reeds` | 章节 `specimen`

<details><summary>复制完整的 atelier_pdf 参数</summary>

```json
{
  "theme": "reed",
  "path": "samples/reed.pdf",
  "doc_type": "report",
  "number_chapters": true,
  "title": "芦苇荡",
  "subtitle": "湖岸清晨的观鸟记录",
  "kicker": "Wetlands   /   湖畔样线",
  "body": "# 先听见翅膀\n\n第一阵拍翅声从木栈道左边传来。芦苇在风里错开，水面上露出一条细长的白色倒影。等它走到浅滩，我才看清整只鸟。\n\n## 分时记录\n\n表：同一观察点的示例记录，各时段可能重复计数。\n\n| 时间 | 生境 | 可见个体 | 行为 |\n|---|---|---:|---|\n| 06:10 | 芦苇边 | 1 | 缓步 |\n| 06:25 | 浅滩 | 3 | 停留 |\n| 06:40 | 水湾 | 2 | 飞离 |\n\n## 下一次回访\n\n:::steps\n- 标定视野 | 用对岸的两棵树标出观察范围，画在记录页的上方。\n- 记下遮挡 | 每当芦苇挡住视线，在相应时刻旁边画一道短线。\n- 核对个体 | 比较前后两张照片里的羽色和相对位置。\n:::\n\n这次记录只写看见的数量。三次观察是否包含同一只鸟，留待照片核对。",
  "author": "PDF Atelier",
  "org": "芦汀   /   reed"
}
```

</details>
