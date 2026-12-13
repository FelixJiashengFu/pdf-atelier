// Ready-to-run atelier_pdf arguments. These short, self-contained examples
// use original text and illustrative data. No network or local images needed.
const samples = {
  spectrum: ['分子的指纹', '从积分面积读懂一张氢谱', 'NMR   /   读谱练习', String.raw`# 先看面积，再看峰形

把三组信号的积分除以最小的一个。纸面上高低不齐的峰，换成面积以后，给出了一个很简单的整数比。

:::stats
- 3 | 信号 A | 三重峰
- 2 | 信号 B | 四重峰
- 3 | 信号 C | 单峰
:::

## 给每组信号一个位置

表：练习谱的模拟读数，化学位移以 ppm 表示。

| 信号 | 化学位移 | 原始积分 | 初步归属 |
|---|---:|---:|---|
| A | 1.25 | 9.0 | 乙基末端的甲基 |
| B | 4.12 | 6.0 | 与氧相连的亚甲基 |
| C | 2.05 | 9.0 | 另一组甲基 |

把面积归一化，得到 $9:6:9 = 3:2:3$。A 与 B 的裂分方式提示它们可能相邻。下一步可以从原始谱图量出两组峰的间距。

:::key 读谱自查
峰高会随线宽变化。记录积分范围和基线，再用耦合常数检验乙基的归属。
:::`],
  crystal: ['晶体的棱角', '一枚透明晶体的观察记录', 'Mineralogy   /   04', `# 光从棱边折回来

把标本放在一张灰卡上，缓慢转动底座。最亮的一面消失时，旁边那块很窄的晶面才显出轮廓。

## 标本卡

:::glossary
- 编号 | Q–04，教学示例
- 外观 | 浅紫、透明，晶体末端颜色较深
- 比例 | 长轴约为最宽处的三倍
- 光源 | 左侧窗光，背面加一张白卡
:::

## 两种观察尺度

:::cards
### 肉眼
先按顺时针顺序给可见棱边编号，标出光泽变化最大的两面。
### 放大镜下
只画同一条棱边。把平行纹、微小缺口和反光区域分别标出。
:::

:::note 复核
用侧视图核对正视图里看似相交的两条线，保留未能确认的遮挡关系。
:::`],
  folio: ['The Reading Room', 'A short study of notes left in the margins', 'Essays on books   /   I', `# A second hand

A reader has drawn a small ladder beside the last paragraph. There are seven rungs, one for each line of the passage. The last reaches just past the final word.

## Evidence on the page

The book in this study is an imagined copy of a travel diary. Two readers have left marks in it. Pencil appears beside the descriptions of towns. Blue ink returns whenever the writer crosses water.

:::quote
A reader can draw a map of a journey without writing down a single place name.
:::

## A working catalogue

| Leaf | Mark | Position |
|---|---|---|
| 14 | Blue dash | Beside the river crossing |
| 27 | Pencil ladder | Outer edge of the last paragraph |
| 32 | Blue circle | Around a ferry fare |

The sequence suggests a question for the next reading. Does the blue pen follow every crossing, or only the ones that cost money?`],
  blueprint: ['光与中庭', '一座小型阅览室的空间研究', 'Studio   /   Section A', `# 走过一条明暗交界线

从街边进入阅览室，先经过一段低矮的门廊。读者转过书架，第一次看见天光落在中庭的白墙上。

:::stats
- 3.6 m | 柱距 | 概念方案
- 2.4 m | 入口净高
- 6.0 m | 中庭净高
:::

## 剖面上的三处停留

:::steps
- 门廊 | 以檐口为基准，标出站立时视线的高度。
- 转角 | 让矮书架的尽端与第一扇高窗对齐。
- 窗边 | 在长桌旁画出坐姿视线，检查窗框是否挡住庭院。
:::

## 下一张图

沿同一根轴线画出清晨和午后的两条阴影边界。用虚线保留最初的檐口位置，再叠加修改方案。`],
  chalk: ['曲线的边界', '切线、斜率与一次近似', 'Calculus   /   复习笔记', String.raw`# 把曲线放大

在 $x=1$ 附近看抛物线 $y=x^2$。选取一个足够小的窗口，曲线与切线看起来几乎重合。

## 从一个点出发

切点为 $(1,1)$，斜率为 $2$，切线方程为 $y=2x-1$。

~~~figure
{"width":440,"height":220,"xRange":[-0.5,2.2],"yRange":[-1.2,4.2],"aspect":"stretch","axes":true,"grid":true,"caption":"抛物线及其在横坐标为 1 处的切线。","elements":[{"type":"curve","y":"x^2"},{"type":"curve","y":"2*x-1","style":"dashed"}]}
~~~

:::key 留给下一页的问题
代入 $x=1+h$，把曲线与切线的高度相减。若把 $h$ 缩小一半，差值会怎样变化？
:::`],
  vellum: ['一页笺注', '旧书里的三处铅笔痕', 'Marginalia   /   读书札记', `# 页边的小路

在旧书店买到的这本小册子里，有一位读者一直带着铅笔。每遇到一个地名，他都在页边画一条短线。

:::quote author="巷口笔记"
街尽头有一条河，河对岸的人把这条街叫作渡口。
:::

## 重读时留下的问题

那行字下面有两个浅浅的凹点，斜着拿到窗前才看得见。我把书平放回桌上，用另一张纸记下它们的位置。

:::glossary
- 第七页 | “河”字右侧的短线在下一行折向左边。
- 第九页 | 渡口旁画着一只小船，船头朝向书脊。
- 第十页 | 一条线从页边延伸到下一段开头。
:::

:::note 校读
再读一遍时，试着把三个记号连起来。换一个人翻这本书，也许会找到另一条路。
:::`],

  porcelain: ['青花小史', '从口沿到圈足的纹样笔记', 'Ceramics   /   器物图录', `# 一圈缠枝纹

这只碗最耐看的地方在背面。细藤沿着碗壁绕行一周，在两片叶子之间收笔。只有把碗转到光下，才看得出接头的位置。

## 器物档案

表：示例藏品的外观记录。

| 部位 | 纹样 | 观察角度 |
|---|---|---|
| 口沿 | 两道细弦纹 | 平视 |
| 腹部 | 缠枝与卷叶 | 侧视并转动 |
| 碗心 | 六瓣团花 | 俯视 |

## 画一条展开线

:::steps
- 选定起点 | 用一片朝左的叶子标出纹样的接头。
- 找到重复 | 沿藤枝追踪到下一片同样朝向的叶子。
- 对照空白 | 把花瓣之间留出的白地也描进线稿。
:::

最窄的一段白地正好落在接头处。把这个细节留在图上，才读得出画笔走过的路径。`],
  silk: ['春庭曲', '一折小戏的唱词与身段', '戏曲小集   /   卷一', `# 帘外春深

帘子掀起一角，台上还没有人。笛声从幕后绕过来，先慢慢吹了两句。等到第三句，才有一把扇子探出来。

:::quote author="春庭曲 · 第一折"
昨夜阶前雨，今朝扇底风。隔帘人未见，先见一枝红。
:::

## 扇上的三次停顿

:::timeline
- 起 | 开扇 | 右手抬至眉间，扇面朝里，停一拍。
- 承 | 转身 | 笛声落下时，扇面随步子向外翻转。
- 收 | 回望 | 把扇子收拢，轻轻指向空着的门边。
:::

## 排演小记

第二遍排演时，扇子晚了一拍才收起来。观众因此多看了一眼空门，像是在等一个一直没有出现的人。`],
  sonata: ['夜色四重奏', '一场为小剧场写的室内乐', 'Chamber music   /   No. 3', `# 晚场曲目

灯光渐暗时，第一小提琴从观众身后奏出一个短句。台上的三件乐器接过这段旋律，音乐从走道移到了舞台中央。

:::timeline
- 19:30 | 玻璃廊 | 弦乐四重奏，三个短乐章
- 19:48 | 远处的钟 | 中提琴与大提琴二重奏
- 20:00 | 幕间 | 休息十五分钟
- 20:15 | 夜色 | 四件乐器依次回到开场的旋律
:::

## 听见旋律回来

开头的四个音在终曲里又出现了两次。第一次藏在低声部，第二次由两把小提琴轮流演奏，每人只拉两个音。

:::quote author="曲目札记"
最后一个音落下以后，台上的人仍保持着拉弓的姿势。听众也跟着静了一拍。
:::`],
  cinema: ['末班放映', '一个夜景短片的分镜手册', 'Short film   /   Sequence 03', `# 车站的三分钟

末班车已经开走。放映员把一只圆铁盒放在长椅上，车站的灯从右往左，一盏接着一盏熄灭。

## 镜头清单

| 镜号 | 景别 | 动作 | 时长 |
|---|---|---|---:|
| 03A | 远景 | 空站台与车尾灯 | 12 秒 |
| 03B | 近景 | 铁盒轻轻滚动 | 6 秒 |
| 03C | 特写 | 手掌按住盒盖 | 4 秒 |

:::cards
### 画面
把铁盒留在画面左下方，给右侧的灯光留出一整段距离。
### 声音
车轮声延续到第二个镜头。铁盒停下时，才听见放映机的转动声。
:::

## 剪辑点

保留手掌离开盒盖后的两秒。下一场从相同大小的圆形光斑开始，剪接处让声音先行。`],
  gallery: ['形与色', '纸上构成练习选集', 'Studio works   /   01–03', `# 从一张蓝纸开始

把一张蓝纸裁成两半。留下其中一半，把另一半转过九十度。两张纸之间露出的白色缝隙，成了这组作品的起点。

:::stats
- 03 | 作品数量
- A3 | 原作尺寸
- 02 | 印刷色数
:::

## 陈列顺序

:::steps
- 折角 | 折起纸张的一角，观察阴影如何改变蓝色的深浅。
- 错位 | 让两组线条偏离半个间距，用空白标出交叠的区域。
- 回声 | 把第一张作品裁下的边角，拼进最后一张画面。
:::

:::note 展签
《回声》，纸本拼贴。请从左侧靠近作品，边缘的阴影会先于色块出现。
:::`],
  rose: ['致春天', '写给花园里的老朋友', 'A garden letter   /   春日小聚', `# 等花开了就来

去年秋天，我们在石墙旁栽下两棵蔷薇。昨天清晨，靠近矮门的那一棵开了第一朵花。长椅已经擦干净，茶杯也都找齐了。

:::quote
这次来，带一本你愿意借给朋友的书。扉页上请留一句话。
:::

## 花园里的下午

:::timeline
- 14:00 | 矮门相见 | 进门右手边有一张长桌，书可以先放在那里。
- 14:30 | 树下读信 | 每个人挑一段喜欢的文字，读给身边的人听。
- 16:00 | 交换书签 | 把新写的卡片夹进借来的书里。
:::

如果那天下雨，我们就到玻璃房里去。窗边能坐六个人，剩下的朋友可以挤一挤钢琴凳。`],

  fern: ['林下手札', '一株蕨的野外观察卡', 'Field notes   /   林缘样地', `# 叶背的两行小点

石阶边有三株相似的蕨。最大的那株刚好垂到膝盖，叶片朝向林间的一小块亮处。翻到背面，才看见叶脉两边各有一排褐色小点。

## 现场记录

:::glossary
- 生境 | 背阴石壁，靠近雨后仍然湿润的裂隙。
- 叶形 | 羽状分裂，近基部的几对小叶略短。
- 叶背 | 小点沿侧脉排列，靠近叶缘的一侧较密。
:::

## 素描与照片

:::cards
### 正面
沿中轴标出小叶的先后次序，再补画叶柄与石壁的夹角。
### 背面
选取中段的一片小叶，画出小点和叶脉的相对位置。
:::

:::note 待确认
只有这次观察记录，暂时保留编号 F–03。下次回访时，补拍叶柄基部的细节。
:::`],
  mist: ['云深处', '山中雨后，沿旧驿道走了半日', '山行散记   /   其二', `# 雨停在半山腰

出门时雨还很细，走到石桥上，水声已经盖过了脚步。桥边卖茶的人把桌子搬到檐下，留了一条窄窄的路给过客。

## 山路向北

路转向北，松林忽然稀了。隔着一层雾，可以看见对面坡上有人晾一床蓝被子。风吹过来，被角翻起一次，山又看不见了。

:::quote
我在原地等了一会儿。第二次露出来的，是一截白墙。
:::

## 回程

下山时天色亮起来，卖茶的人已把桌子搬回桥头。桌面还有水，他用袖口擦出一小块干处，把杯子放在那里。

我问他，对面那户人家要走多久才能到。他指了指桥下。原来还有一条路，从刚才一直没有看见的地方绕过去。`],
  dune: ['沙海行记', '沿着沙脊追踪一天的光影', 'Travel journal   /   Day 04', `# 阴影移过沙脊

清晨从营地望出去，沙丘两侧的颜色相差很远。到了正午，同一条脊线变得很难辨认，只有脚印里的阴影还在。

## 同一机位，三次记录

:::timeline
- 06:20 | 侧光 | 脊线从画面左边斜穿过去，背光面仍带着冷色。
- 12:10 | 顶光 | 风纹只在近景可见，远处的坡面连成一片。
- 17:40 | 逆光 | 细沙被吹离地表，给脊线镶上一道亮边。
:::

## 画面取舍

:::compare
#### 横幅
把地平线放在上方，留下更多近处的风纹。
---
#### 竖幅
让沙脊从下方进入画面，顺着脚印走到坡顶。
:::

回看今天的照片，我选了正午那一张。近处有一枚不完整的脚印，可以猜出风从哪一边吹来。`],
  atlas: ['The Inner Sea', 'A notebook of bearings and small harbours', 'Voyage notes   /   Log 08', `# The last headland

From the water, the two headlands looked like a single dark ridge. We watched a white house drift past the nearer point. A thin stripe of open sea appeared behind it.

## A sketch in three passes

:::steps
- Outline | Draw the skyline first. Leave a gap where the water separates the two hills.
- Landmarks | Place the white house, the low pier and the pair of trees on the western slope.
- Sound | Add a mark where the bell first became audible, just beyond the outer point.
:::

## Notes in the margin

| Mark | First view | Second view |
|---|---|---|
| House | Below the ridge | Above the pier |
| Trees | One crown | Two separate crowns |
| Bell | Out of sight | Beside the steps |

:::note Sketchbook
This imagined coastal scene is a drawing exercise. The sketch has no navigational scale.
:::`],
  aurora: ['极夜追光', '从第一道弧线到满天光幕', 'Polar night   /   观测日记', `# 北方的光带

第一张照片里只见一道低低的弧线。二十分钟后，弧线的右端突然分出一条细带，向上折去，像窗帘被风掀起的一角。

## 一小时的影像记录

~~~chart
{"type":"line","x":["21:00","21:10","21:20","21:30","21:40","21:50","22:00"],"values":[2,3,5,8,7,4,3],"caption":"每个时点前十分钟内选出的清晰照片数，使用模拟数据。","height":215}
~~~

## 选择三张照片

:::cards
### 起点
保留地平线与树影，呈现第一道光弧的高度。
### 转折
选出两道光带刚分开的一帧，标出相机的朝向。
### 尾声
回到最初的机位，记录光带逐渐变淡的过程。
:::`],
  reed: ['芦苇荡', '湖岸清晨的观鸟记录', 'Wetlands   /   湖畔样线', `# 先听见翅膀

第一阵拍翅声从木栈道左边传来。芦苇在风里错开，水面上露出一条细长的白色倒影。等它走到浅滩，我才看清整只鸟。

## 分时记录

表：同一观察点的示例记录，各时段可能重复计数。

| 时间 | 生境 | 可见个体 | 行为 |
|---|---|---:|---|
| 06:10 | 芦苇边 | 1 | 缓步 |
| 06:25 | 浅滩 | 3 | 停留 |
| 06:40 | 水湾 | 2 | 飞离 |

## 下一次回访

:::steps
- 标定视野 | 用对岸的两棵树标出观察范围，画在记录页的上方。
- 记下遮挡 | 每当芦苇挡住视线，在相应时刻旁边画一道短线。
- 核对个体 | 比较前后两张照片里的羽色和相对位置。
:::

这次记录只写看见的数量。三次观察是否包含同一只鸟，留待照片核对。`],
}

export const STARTER_IDS = Object.keys(samples)

export function starter(id) {
  if (!Object.hasOwn(samples, id)) return null
  const [title, subtitle, kicker, body] = samples[id]
  return {
    theme: id, path: `samples/${id}.pdf`, doc_type: 'report', number_chapters: true,
    title, subtitle, kicker, body,
  }
}
