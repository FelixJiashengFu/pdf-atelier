# 图表手册

把下面任一 JSON 放进 Markdown 的 `chart` 代码块。所有数据均为演示数据。正式使用时请替换数值、标签、单位和图注。

````markdown
```chart
{"type":"bar","x":["甲","乙","丙"],"values":[9,7,12],"caption":"三个小组的样本数"}
```
````

| 想看什么 | 适合的图表 |
| --- | --- |
| 一组数值如何分布 | [箱线图、误差棒图、直方图](#分布与区间) |
| 类别之间的差距或组成 | [柱状、堆叠、条形、棒棒糖、环形、饼图](#类别与占比) |
| 变化与趋势 | [折线、面积、坡度、瀑布、组合图](#变化与趋势) |
| 变量之间的关系 | [散点、气泡、热力、雷达图](#变量与关系) |
| 目标完成情况 | [仪表盘、子弹图、漏斗图](#进度与转化) |

## 分布与区间

### 箱线图 · boxplot

每组给出五数概括，满足 `min ≤ q1 ≤ median ≤ q3 ≤ max`。箱体覆盖中间 50% 的数据，粗线表示中位数，须线延伸到最小值和最大值。此图采用全距画法，离群点不会另行标出。请先用一致的四分位数算法计算每组统计量。

```chart
{
  "type":"boxplot",
  "items":[
    {"label":"甲组","min":9,"q1":11,"median":14,"q3":17,"max":24},
    {"label":"乙组","min":10,"q1":14,"median":15,"q3":16,"max":19},
    {"label":"丙组","min":13,"q1":15,"median":19,"q3":22,"max":26}
  ],
  "y_label":"完成时间 (min)",
  "highlight":"乙组",
  "caption":"各组完成时间分布。乙组中间一半的记录集中在 14 到 16 分钟。"
}
```

### 误差棒图 · errorbar

每组给出下限 `low`、点估计 `value` 和上限 `high`，按数值递增排列，可以相等。上下限是坐标轴上的实际位置。例如 10 ± 0.2 对应 9.8、10、10.2。也可以传入非对称区间。图注应说明区间代表什么。

```chart
{
  "type":"errorbar",
  "items":[
    {"label":"甲","low":9.8,"value":10,"high":10.2},
    {"label":"乙","low":10,"value":10.1,"high":10.4},
    {"label":"丙","low":9.7,"value":9.9,"high":10}
  ],
  "y_label":"长度 (cm)",
  "caption":"各批次零件的长度。圆点表示均值，两端表示该批次最小值和最大值。"
}
```

### 频数直方图 · histogram

`values` 填原始观测值。等宽分箱覆盖从最小值到最大值的区间。每箱含左端点，只有最后一箱包含右端点。下面 4 个箱的频数依次为 1、2、0、2，空箱也会保留。

```chart
{
  "type":"histogram",
  "values":[0,1,1,3,4],
  "bins":4,
  "highlight":"max",
  "x_label":"等待时间 (min)",
  "y_label":"次数",
  "caption":"五次等待记录的频数分布。两次记录落在 [1, 2) 分钟内。"
}
```

`bins` 可设为 1 至 40 的整数。默认取样本量平方根向上取整，最多 40 箱。若数值全相同，默认画一箱，左右各扩展 0.5 个单位。可用 `show_values: false` 隐藏柱顶频数。箱界按浮点数计算，内部边界保留 15 位有效数字。若数值过大而间距极小，请先减去共同基准值，并在横轴注明基准。

## 类别与占比

分类图可用一组 `values`，也可按下例传入 `series`。各组长度必须一致。给出 `x` 时，每个数据点都应有对应的标签。没有标签时按顺序编号。

### 分组柱状图 · bar

```chart
{"type":"bar","x":["甲","乙","丙"],"series":[{"name":"初次","values":[12,18,15]},{"name":"复测","values":[13,16,15]}],"y_label":"得分"}
```

### 堆叠柱状图 · stacked

正值从零向上累加，负值从零向下累加，两侧分别标出小计。

```chart
{"type":"stacked","x":["周一","周二","周三"],"series":[{"name":"入库","values":[12,10,13]},{"name":"退回","values":[3,1,2]},{"name":"领用","values":[-7,-12,-5]}],"y_label":"库存增减 (件)"}
```

### 水平条形图 · hbar

```chart
{"type":"hbar","data":[{"label":"文献阅读","value":6},{"label":"数据分析","value":9},{"label":"撰写报告","value":4}],"unit":" h","highlight":"max"}
```

### 棒棒糖图 · lollipop

```chart
{"type":"lollipop","x":["甲","乙","丙","丁"],"values":[14,20,9,17],"unit":" ms","highlight":"丙"}
```

### 环形图 · donut

环形图与饼图各接受一组非负值，合计须大于零。图例自动显示百分比。中心文字 `center` 由作者填写。

```chart
{"type":"donut","x":["计算","实验","写作"],"values":[10,6,4],"center":"20 h"}
```

### 饼图 · pie

```chart
{"type":"pie","x":["完成","进行中","待开始"],"values":[14,5,1]}
```

## 变化与趋势

### 折线图 · line

横轴标签等距排列。对间隔不规则的数值坐标，适合改用散点图。`reference` 可给出一条或多条水平参考线。

```chart
{"type":"line","x":["09:00","10:00","11:00","12:00"],"values":[18,20,21,19],"points":true,"unit":"°C","reference":{"value":22,"label":"上限"}}
```

### 面积图 · area

```chart
{"type":"area","x":["周一","周二","周三","周四"],"values":[1,-3,4,2],"y_label":"与基准的差值"}
```

### 坡度图 · slope

```chart
{"type":"slope","x":["初稿","终稿"],"series":[{"name":"甲组","values":[60,82]},{"name":"乙组","values":[78,74]}],"unit":"%"}
```

### 瀑布图 · waterfall

`totals` 指定从 0 开始编号的总量列。总量列把累计值重设为指定数值，其他列按增减量绘制。

```chart
{"type":"waterfall","x":["起点","新增","取消","终点"],"values":[20,7,-3,24],"totals":[0,3]}
```

### 双轴组合图 · combo

显式填写 `type` 与 `axis` 可以避免读错坐标。左轴使用 `unit`，右轴使用 `unit2`。在图注中说明每组数据对应的轴。

```chart
{"type":"combo","x":["第一周","第二周","第三周"],"series":[{"type":"bar","axis":"left","name":"任务数","values":[20,25,30]},{"type":"line","axis":"right","name":"完成率","values":[70,80,90]}],"unit":"项","unit2":"%","caption":"柱形表示任务总数（左轴），折线表示完成率（右轴）。"}
```

## 变量与关系

### 散点图 · scatter

```chart
{"type":"scatter","points":[[1,2.1],[2,3.7],[4,7.9],[8,16.2]],"x_label":"输入量","y_label":"读数"}
```

### 气泡图 · bubble

点的格式为 `[x,y,r,label]`。非负的 `r` 控制相对大小。气泡有最小可见半径，精确数值请同时附表。

```chart
{"type":"bubble","points":[[2,5,8,"甲"],[4,12,5,"乙"],[7,9,15,"丙"]],"x_label":"工时","y_label":"得分"}
```

### 热力图 · heatmap

每个内层数组代表一行。`x` 对应列，`y` 对应行。超出自定义色阶的数值沿用端点色。

```chart
{"type":"heatmap","x":["清晰度","完整度","一致性"],"y":["甲","乙"],"values":[[8,9,8],[7,8,10]],"min":0,"max":10}
```

### 雷达图 · radar

```chart
{"type":"radar","x":["清晰度","完整度","一致性","新颖度"],"values":[8,9,8,6],"max":10}
```

## 进度与转化

### 仪表盘 · gauge

`value` 与 `target` 必须落在量程内。`zones` 按上限递增排列，各区可选 `muted`、`accent`、`accent2`、`accent3`。

```chart
{"type":"gauge","value":75,"min":0,"max":100,"target":80,"label":"审核进度","zones":[{"to":60,"kind":"muted"},{"to":80,"kind":"accent2"},{"to":100,"kind":"accent"}]}
```

### 子弹图 · bullet

```chart
{"type":"bullet","items":[{"label":"文稿","value":85,"target":90,"max":100,"ranges":[60,80,100]},{"label":"配图","value":78,"target":80,"max":100,"ranges":[60,80,100]}],"unit":"%"}
```

### 漏斗图 · funnel

第一阶段人数须大于零。括号里先给出相对于第一阶段的比例，再给出相对于上一阶段的比例。

```chart
{"type":"funnel","stages":[{"label":"邀请","value":100},{"label":"报名","value":70},{"label":"出席","value":56}]}
```

## 结构、流向与高级对比

### 矩形树图 · treemap

按面积比例展示组成与层级归属，支持可选 `group` 分组着色。

```chart
{"type":"treemap","items":[{"label":"计算集群","value":42,"group":"算力"},{"label":"存储","value":18,"group":"算力"},{"label":"研发人力","value":26,"group":"团队"},{"label":"安全合规","value":14,"group":"运维"}],"unit":" 万"}
```

### 桑基流向图 · sankey

按流量宽度展示多阶段转化或预算分配，传入 `links: [{from, to, value}]`。

```chart
{"type":"sankey","links":[{"from":"预算总额","to":"研发","value":60},{"from":"预算总额","to":"基础设施","value":40},{"from":"研发","to":"核心引擎","value":38},{"from":"研发","to":"测试验证","value":22},{"from":"基础设施","to":"算力","value":40}],"unit":" 万"}
```

### 哑铃对比图 · dumbbell

直观对比同一类别的前后变化或双方案差距，自动标注差值。

```chart
{"type":"dumbbell","names":["v0.5","v0.6"],"items":[{"label":"单页简报","start":713,"end":173},{"label":"长文档","start":2379,"end":897},{"label":"六篇批处理","start":4262,"end":1170}],"unit":" ms"}
```

### 双向对比条形图 · diverging

以零线为中轴向两侧延展，适合满意度调查、净增减与正负偏差对比。

```chart
{"type":"diverging","x":["排版美观","编译速度","多源整合"],"series":[{"name":"不满意","values":[-8,-15,-12]},{"name":"满意","values":[92,85,88]}],"unit":"%"}
```

### 核密度分布图 · kde

基于高斯核与 Silverman 带宽准则绘制连续概率密度曲线与中位数虚线，支持单组或多组对比。

```chart
{"type":"kde","series":[{"name":"基线","values":[48,51,53,55,58,61,64,68]},{"name":"优化后","values":[18,21,22,24,25,27,29,31]}],"x_label":"延迟 (ms)"}
```

### 日历热力图 · calendar

按周与星期排列每日数值强度，适合提交记录、实验频次与打卡日志。

```chart
{"type":"calendar","data":[{"date":"2026-01-05","value":3},{"date":"2026-01-06","value":7},{"date":"2026-01-08","value":2},{"date":"2026-01-12","value":9},{"date":"2026-01-15","value":5},{"date":"2026-01-20","value":8}]}
```
