// Each collection ships with an editable specimen in starters.js. Keep the
// visual choices here so browsing, ranking and typesetting share one source.
export function editions(face) {
  const serif = face('sourceSerif', 'serif', 'serif')
  const classic = face('playfair', 'serif', 'serif')
  const soft = face('fraunces', 'serif', 'serif')
  const sans = face('inter', 'sans', 'sans-serif')
  const code = face('mono', 'sans', 'monospace')
  const pen = face('sourceSerif', 'kai', 'serif')
  const study = { collection: 'study', display: sans, body: serif, label: code, displayWeight: 660, radius: '0', labelCase: 'uppercase' }
  const research = { ...study, collection: 'research', displayWeight: 700 }
  const arts = { collection: 'arts', display: classic, body: serif, label: sans, displayWeight: 600, radius: '0', labelCase: 'uppercase' }
  const field = { collection: 'nature', display: soft, body: serif, label: sans, displayWeight: 600, radius: '1mm', labelCase: 'none' }
  const work = { collection: 'work', display: sans, body: sans, label: code, displayWeight: 720, radius: '1mm', labelCase: 'uppercase' }
  const life = { collection: 'life', display: soft, body: serif, label: sans, displayWeight: 620, radius: '1.5mm', labelCase: 'none' }
  const present = { collection: 'present', display: sans, body: sans, label: code, displayWeight: 720, radius: '1.2mm', labelCase: 'uppercase' }

  return {
    spectrum: {
      ...study, zh: '光谱蓝', en: 'Spectrum', mood: '午夜蓝与琥珀色谱线，适合核磁、光谱分析和仪器报告',
      paper: '#f4f6f7', ink: '#12213a', accent: '#1858a1', accent2: '#ae4b21', accent3: '#c28b40', deep: '#0c203c', onDeep: '#77d9dc',
      motif: 'peaks', covers: ['horizon'], chapter: 'index',
      keys: ['光谱分析', '氢谱', '碳谱', '红外光谱', '核磁共振', '质谱', '色谱', '谱图', '仪器分析', '拉曼', 'nmr spectroscopy', 'raman', 'mass spectrometry', 'hsqc', 'hmbc', 'uv-vis'],
    },
    crystal: {
      ...study, zh: '紫晶切面', en: 'Amethyst', mood: '烟紫纸与透明晶面，适合晶体学、矿物和材料表征',
      paper: '#f6f3f8', ink: '#251e36', accent: '#6c438c', accent2: '#a25265', accent3: '#7198a8', deep: '#30223f', onDeep: '#e1b0ec',
      display: soft, motif: 'facets', covers: ['spine'], chapter: 'specimen',
      keys: ['晶体学', '晶体结构', '衍射', '晶格', '矿物', '晶面', '材料表征', 'crystallogra', 'diffraction', 'lattice', 'xrd', 'mineralogy'],
    },
    folio: {
      ...study, zh: '牛津藏书', en: 'Oxford Folio', mood: '象牙纸、墨蓝与黄铜藏书纹，适合学位论文和文献综述',
      paper: '#faf7ee', ink: '#172735', accent: '#234969', accent2: '#986528', accent3: '#6f8783', deep: '#172d43', onDeep: '#d6b372',
      display: classic, label: sans, motif: 'guilloche', covers: ['cameo'], chapter: 'lyric',
      keys: ['学位论文', '文献综述', '毕业论文', '开题报告', '博士论文', '学术论文', 'literature review', 'dissertation', 'thesis', 'monograph'],
    },
    blueprint: {
      ...study, zh: '蓝晒图纸', en: 'Cyanotype', mood: '蓝晒线稿与尺寸格，适合建筑测绘、空间设计和工程图册',
      paper: '#f2f6f8', ink: '#112b41', accent: '#195d91', accent2: '#945232', accent3: '#4f8da0', deep: '#113f72', onDeep: '#bde7f7',
      body: sans, motif: 'pavilion', covers: ['window'], chapter: 'index',
      keys: ['建筑测绘', '建筑设计', '图纸', '城市规划', '轴测', '空间设计', '工程制图', 'blueprint', 'urban planning', 'architectural drawing', 'floor plan'],
    },
    chalk: {
      ...study, zh: '松绿黑板', en: 'Chalkboard', mood: '深松绿纸、白粉笔与柠檬黄曲线，适合数学讲义和复习提纲',
      paper: '#132e2a', ink: '#f3f3e4', accent: '#e8cf7c', accent2: '#85d7cf', accent3: '#eea386', deep: '#0a211f', onDeep: '#eed485',
      display: soft, dark: true, motif: 'envelope', covers: ['arch'], chapter: 'index',
      keys: ['复习提纲', '复习笔记', '期末复习', '数学讲义', '习题课', '解题笔记', '错题集', 'exam prep', 'revision notes', 'problem set', 'study guide'],
    },
    vellum: {
      ...study, zh: '羊皮纸札', en: 'Vellum', mood: '淡黄书纸、棕墨羽笔与窄双线，适合读书笔记、译注和校勘',
      paper: '#f7f0df', ink: '#3a291f', accent: '#895130', accent2: '#3b6260', accent3: '#b18a4f', deep: '#452f26', onDeep: '#edc582',
      display: serif, label: serif, indent: true, motif: 'quill', covers: ['bookplate'], chapter: 'margin',
      keys: ['译注', '校勘', '读书笔记', '读书报告', '手稿', '文献精读', 'annotation', 'manuscript', 'reading notes', 'book review'],
    },
    porcelain: {
      ...arts, zh: '青花', en: 'Porcelain', mood: '釉白底与钴蓝团花，适合陶瓷、工艺史和馆藏目录',
      paper: '#f7f8f4', ink: '#162849', accent: '#244889', accent2: '#387486', accent3: '#b88757', deep: '#152f59', onDeep: '#a7d5ea',
      motif: 'rosette', covers: ['cameo'], chapter: 'specimen',
      keys: ['青花瓷', '陶瓷', '瓷器', '馆藏', '工艺美术', '窑口', 'porcelain', 'ceramics', 'decorative arts', 'museum collection'],
    },
    silk: {
      ...arts, zh: '绢扇', en: 'Silk Fan', mood: '杏色绢面、朱红折扇与楷书，适合戏曲、诗集和东方美学',
      paper: '#faf0de', ink: '#37231f', accent: '#aa3c2c', accent2: '#527466', accent3: '#bf8e41', deep: '#49252a', onDeep: '#efbf78',
      display: pen, label: serif, indent: true, motif: 'fan', covers: ['bookplate'], chapter: 'lyric',
      keys: ['戏曲', '昆曲', '京剧', '诗集', '折扇', '宋词', '古典舞', 'chinese opera', 'anthology of poems', 'silk fan'],
    },
    sonata: {
      ...arts, zh: '鎏金乐章', en: 'Gilded Sonata', mood: '酒红丝绒与金色装饰线，适合音乐会节目册、歌剧和舞蹈',
      paper: '#faf4e9', ink: '#301d24', accent: '#78273c', accent2: '#92622d', accent3: '#816675', deep: '#361524', onDeep: '#e5bf78',
      motif: 'deco', covers: ['arch'], chapter: 'lyric',
      keys: ['音乐会', '奏鸣曲', '交响乐', '歌剧', '舞蹈', '钢琴', '乐谱', '室内乐', '芭蕾', 'sonata', 'concert', 'symphony', 'recital', 'ballet', 'opera house'],
    },
    cinema: {
      ...arts, zh: '银幕余晖', en: 'Afterimage', mood: '暖灰纸与橙红胶片，适合摄影集、电影节和分镜手册',
      paper: '#f6f1ea', ink: '#252326', accent: '#b13f21', accent2: '#42636e', accent3: '#ae8045', deep: '#222125', onDeep: '#ff8055',
      display: sans, displayWeight: 790, label: code, motif: 'film', covers: ['window'], chapter: 'margin',
      keys: ['摄影集', '电影', '影展', '分镜', '影像', '影评', '纪录片', 'cinema', 'film festival', 'storyboard', 'photo essay', 'documentary'],
    },
    gallery: {
      ...arts, zh: '白墙画廊', en: 'White Gallery', mood: '不对称裁纸、群青与朱橙，适合作品集、策展和视觉识别',
      paper: '#f8f6f0', ink: '#232223', accent: '#263fa2', accent2: '#cb4828', accent3: '#bb9226', deep: '#252437', onDeep: '#ffb56d',
      display: sans, body: sans, displayWeight: 760, motif: 'cutouts', covers: ['spine'], chapter: 'margin',
      keys: ['艺术作品集', '作品集', '策展', '画廊', '展览图录', '视觉识别', '平面设计', 'gallery', 'art portfolio', 'graphic design', 'exhibition catalogue'],
    },
    rose: {
      ...arts, zh: '蔷薇笺', en: 'Rose Letter', mood: '胭脂粉、细枝蔷薇与小楷，适合请柬、纪念册和书信',
      paper: '#fbf2ef', ink: '#402530', accent: '#a04261', accent2: '#567569', accent3: '#c48d66', deep: '#502237', onDeep: '#f5b9bf',
      label: pen, motif: 'roses', covers: ['bookplate'], chapter: 'lyric',
      keys: ['请柬', '请帖', '纪念册', '书信', '邀请函', '周年纪念', '婚礼手册', 'invitation', 'anniversary', 'love letter', 'wedding program'],
    },
    fern: {
      ...field, zh: '蕨叶标本', en: 'Herbarium', mood: '鼠尾草绿与植物版画，适合自然观察、植物图鉴和标本记录',
      paper: '#f2f3e6', ink: '#1d3025', accent: '#2f6040', accent2: '#9b5238', accent3: '#9d913e', deep: '#1b3b2c', onDeep: '#c9d389',
      label: code, motif: 'fronds', covers: ['spine'], chapter: 'specimen',
      keys: ['标本', '植物图鉴', '植物学', '自然观察', '蕨类', '草木志', 'herbarium', 'botany', 'botanical', 'plant guide', 'fern'],
    },
    mist: {
      ...field, zh: '雾山', en: 'Mist & Pine', mood: '灰青远山与一轮朱日，适合山水摄影、山居散文和游记',
      paper: '#f4f5f0', ink: '#1b3337', accent: '#3c6569', accent2: '#b45138', accent3: '#759484', deep: '#203d41', onDeep: '#e8a076',
      display: serif, label: pen, indent: true, motif: 'ridgelines', covers: ['window'], chapter: 'lyric',
      keys: ['山水摄影', '山居', '山水游记', '云海', '山行', '山中', '登山', 'mountain journal', 'mountain photography', 'misty mountain'],
    },
    dune: {
      ...field, zh: '沙丘日落', en: 'Ochre Dunes', mood: '赭红、日光黄与层叠沙脊，适合旅行手记和地貌考察',
      paper: '#faf0e2', ink: '#40271c', accent: '#a04428', accent2: '#996316', accent3: '#709085', deep: '#6c2b1e', onDeep: '#ffd188',
      motif: 'dunes', covers: ['horizon'], chapter: 'margin',
      keys: ['沙漠', '沙丘', '旅行手记', '旅行日记', '地貌', '戈壁', 'desert', 'dune', 'travel journal', 'travelogue', 'geomorphology'],
    },
    atlas: {
      ...field, zh: '航海图志', en: 'Mariner’s Atlas', mood: '黄铜罗盘、经纬线与海图蓝，适合航行日志和地图集',
      paper: '#f4f1e6', ink: '#172f37', accent: '#145362', accent2: '#a0532b', accent3: '#b39858', deep: '#0e3542', onDeep: '#edc585',
      display: classic, label: code, motif: 'compass', covers: ['cameo'], chapter: 'index',
      keys: ['航海', '航行', '海图', '地图集', '制图学', '航线', 'cartography', 'nautical', 'atlas', 'voyage', 'expedition log'],
    },
    aurora: {
      ...field, zh: '极光', en: 'Borealis', mood: '午夜靛蓝与青紫光幕，适合极地观测、夜景和天文摄影',
      paper: '#101b32', ink: '#eff6ff', accent: '#75e8d1', accent2: '#bcafff', accent3: '#ab9ffc', deep: '#0c1127', onDeep: '#73ebd0',
      display: sans, body: sans, dark: true, motif: 'curtains', covers: ['horizon'], chapter: 'specimen',
      keys: ['极光', '极地', '夜景', '天文摄影', '北极圈', 'aurora', 'borealis', 'astrophotography', 'polar night'],
    },
    reed: {
      ...field, zh: '芦汀', en: 'Reed Water', mood: '青瓷色水岸与芦苇剪影，适合湿地调查、观鸟和水边随笔',
      paper: '#eff5ef', ink: '#1f3636', accent: '#246560', accent2: '#99632a', accent3: '#7d8f56', deep: '#183e40', onDeep: '#e7cf92',
      display: serif, motif: 'reeds', covers: ['arch'], chapter: 'specimen',
      keys: ['湿地', '水鸟', '观鸟', '芦苇', '湖畔', '水岸', 'birdwatching', 'wetlands', 'waterfowl', 'lakeside', 'birding'],
    },
    monolith: {
      ...work, zh: '黑曜简报', en: 'Obsidian Deck', mood: '深石墨石碑与暖金切面，适合高层战略、发布简报与架构白皮书',
      paper: '#14171c', ink: '#ece8df', accent: '#d6a45b', accent2: '#7fa8c9', accent3: '#c77d63', deep: '#0c0e12', onDeep: '#e5b86f',
      dark: true, motif: 'slabs', covers: ['frame'], chapter: 'plaque',
      keys: ['战略简报', '高层汇报', '发布简报', '产品路线图', '董事会', 'executive brief', 'keynote deck', 'product roadmap', 'board memo', 'architecture review'],
    },
    meridian: {
      ...work, zh: '经纬年报', en: 'Meridian', mood: '象牙纸、普鲁士蓝与朱红经纬线，适合宏观研报、政策白皮书与咨询专刊',
      paper: '#f6f4ee', ink: '#132036', accent: '#183d6e', accent2: '#c03d2b', accent3: '#9a7b3b', deep: '#0f2340', onDeep: '#ef765c',
      display: classic, body: serif, motif: 'meridians', covers: ['ribbon'], chapter: 'index',
      keys: ['宏观研报', '政策白皮书', '行业白皮书', '季度展望', '全球视野', 'whitepaper', 'policy brief', 'macroeconomic', 'global outlook', 'quarterly review'],
    },
    foundry: {
      ...work, zh: '铸工手册', en: 'Foundry', mood: '工业灰卡纸与铁锈橙，适合硬件规格书、SOP 与工程运行手册',
      paper: '#f1eee7', ink: '#22211e', accent: '#b64926', accent2: '#2d5c6b', accent3: '#9c7d28', deep: '#242528', onDeep: '#f08d58',
      motif: 'caliper', covers: ['banderole'], chapter: 'tag',
      keys: ['操作规范', '硬件手册', '规格书', '工艺规程', '运维手册', 'runbook', 'datasheet', 'hardware manual', 'standard operating', 'technical spec'],
    },
    verdict: {
      ...work, zh: '律笺', en: 'Counsel', mood: '棉白纸、酒红列柱与严肃衬线，适合法律意见书、合规章程与治理提案',
      paper: '#f8f5ef', ink: '#201b22', accent: '#6f1d2e', accent2: '#324b63', accent3: '#95773c', deep: '#2b1420', onDeep: '#e6b788',
      display: classic, body: serif, label: sans, radius: '0', motif: 'portico', covers: ['bookplate'], chapter: 'rule',
      keys: ['法律意见', '合规审计', '公司章程', '合同条款', '法务', '司法', 'legal brief', 'compliance audit', 'governance charter', 'memorandum of law', 'contract'],
    },
    modula: {
      ...work, zh: '模数网格', en: 'Modula', mood: '瑞士国际主义网格、克莱因蓝与朱红块面，适合设计规范、品牌手册与产品 PRD',
      paper: '#f4f3ee', ink: '#16181e', accent: '#1f45b8', accent2: '#d94826', accent3: '#b89218', deep: '#151926', onDeep: '#7ba2ff',
      radius: '0', motif: 'swissgrid', covers: ['corner'], chapter: 'margin',
      keys: ['设计规范', '品牌手册', '产品需求', '设计系统', '交互规范', 'design system', 'brand guidelines', 'product spec', 'prd', 'ux audit'],
    },
    telemetry: {
      ...work, zh: '遥测', en: 'Telemetry', mood: '暗夜雷达屏、荧光薄荷与琥珀信标，适合安全审计、系统可观测性与机器人评测',
      paper: '#0f191f', ink: '#e4f0ef', accent: '#56d6b5', accent2: '#f0a657', accent3: '#7da8eb', deep: '#081016', onDeep: '#6be3c3',
      dark: true, motif: 'radar', covers: ['horizon'], chapter: 'tag',
      keys: ['安全审计', '可观测性', '遥测报告', '性能压测', '事故复盘', '渗透测试', 'observability', 'security audit', 'telemetry', 'postmortem', 'incident report', 'benchmark'],
    },
    kiln: {
      ...life, zh: '茶陶', en: 'Kiln & Tea', mood: '素坯青白纸、栗褐釉与茶青，适合茶志、咖啡风味卡、风物与料理笔记',
      paper: '#f4f2ea', ink: '#29241e', accent: '#6b472b', accent2: '#4b6b52', accent3: '#a6874b', deep: '#2e241b', onDeep: '#d8b47c',
      display: serif, label: pen, motif: 'vessel', covers: ['cameo'], chapter: 'lyric',
      keys: ['茶评', '茶志', '咖啡风味', '杯测', '品鉴笔记', '手作陶器', 'tea journal', 'tasting notes', 'coffee cupping', 'gastronomy', 'artisan tea'],
    },
    almanac: {
      ...life, zh: '节气历', en: 'Almanac', mood: '暖报纸底、松柏绿与月相轮，适合节气手札、年度规划、复盘历与自然农事',
      paper: '#f6f1e4', ink: '#1f2b22', accent: '#2c593d', accent2: '#a86523', accent3: '#5a7882', deep: '#193225', onDeep: '#e6c278',
      label: code, motif: 'phases', covers: ['arch'], chapter: 'specimen',
      keys: ['节气', '年历', '年度规划', '月相', '物候', '习惯追踪', 'almanac', 'seasonal guide', 'lunar calendar', 'annual planner', 'solstice'],
    },
    citrus: {
      ...life, zh: '柑橘手账', en: 'Citrus Press', mood: '日光暖纸、血橙与橄榄绿，适合食谱菜单、工作坊指南与城市漫游志',
      paper: '#faf3e4', ink: '#2b241a', accent: '#c2511e', accent2: '#3f6b3a', accent3: '#c2901f', deep: '#382517', onDeep: '#f7aa57',
      motif: 'citrus', covers: ['window'], chapter: 'plaque',
      keys: ['食谱', '菜单', '烘焙', '厨房笔记', '城市漫游', '美食指南', 'cookbook', 'recipe book', 'tasting menu', 'culinary', 'city guide'],
    },
    washi: {
      ...life, zh: '和纸樱墨', en: 'Washi', mood: '樱染和纸、黛蓝青海波与绯樱，适合东亚游记、工艺随笔与文化特辑',
      paper: '#f9f1ef', ink: '#26232d', accent: '#b83c4b', accent2: '#2d4b6e', accent3: '#a6834c', deep: '#272438', onDeep: '#f5a5ae',
      display: pen, label: serif, indent: true, motif: 'seigaiha', covers: ['bookplate'], chapter: 'lyric',
      keys: ['京都游记', '和纸', '樱花', '手工艺', '日本旅行', '民艺', 'washi', 'kyoto journal', 'sakura', 'craft essay', 'travel diary'],
    },
    vinyl: {
      ...life, zh: '黑胶夜话', en: 'Vinyl Sleeve', mood: '深焙黑胶封套与橘金纹路，适合专辑导聆、播客笔记、乐评与文化志',
      paper: '#1b1617', ink: '#f0e7dc', accent: '#e87e42', accent2: '#d8b76e', accent3: '#8eb2a8', deep: '#120e10', onDeep: '#f2955e',
      display: classic, body: sans, label: code, dark: true, motif: 'grooves', covers: ['frame'], chapter: 'margin',
      keys: ['黑胶', '专辑导聆', '播客笔记', '乐评', '唱片', '歌单', 'vinyl', 'liner notes', 'podcast notes', 'album review', 'music zine'],
    },
    timber: {
      ...life, zh: '木作志', en: 'Joinery', mood: '桦木原纸、胡桃棕与榫卯轴测，适合室内设计、家具目录与空间选材册',
      paper: '#f4ede2', ink: '#2a2018', accent: '#854626', accent2: '#466153', accent3: '#b0843c', deep: '#332319', onDeep: '#e5b278',
      display: serif, label: code, motif: 'joinery', covers: ['spine'], chapter: 'tag',
      keys: ['木作', '榫卯', '室内设计', '家具目录', '空间选材', '家居', 'woodworking', 'joinery', 'interior design', 'furniture catalogue', 'material board'],
    },
    slate: {
      ...present, zh: '石板演示', en: 'Slate Deck', mood: '深石板蓝底、冰蓝棱镜与暖琥珀，适合 16:9 演示简报、技术演讲与产品发布',
      paper: '#121a26', ink: '#eef3f9', accent: '#58b8f0', accent2: '#f2a65a', accent3: '#88d4ab', deep: '#0b111a', onDeep: '#74c8f8',
      dark: true, motif: 'prism', covers: ['frame'], chapter: 'plaque',
      keys: ['演示简报', '路演', '发布会', '幻灯片', 'pitch deck', 'slide deck', 'keynote slides', 'presentation deck', 'demo day'],
    },
    atelier: {
      ...present, zh: '画室专刊', en: 'Atelier Press', mood: '暖棉纸、普鲁士墨与朱红编织格，适合双栏专刊、深度特写与编辑杂志',
      paper: '#f7f3ea', ink: '#1a1f2b', accent: '#c0392b', accent2: '#1f4e78', accent3: '#b3892d', deep: '#172030', onDeep: '#f08070',
      display: classic, body: serif, label: sans, radius: '0', motif: 'weave', covers: ['ribbon'], chapter: 'index',
      keys: ['专刊', '深度特写', '编辑杂志', '双栏特刊', '期刊专号', 'editorial magazine', 'feature journal', 'special issue', 'broadsheet'],
    },
    ivory: {
      ...present, zh: '象牙简历', en: 'Ivory CV', mood: '象牙白纸、炭松绿与哑光黄铜，适合个人简历、高管履历与学术 CV',
      paper: '#f8f6f0', ink: '#1e2724', accent: '#245245', accent2: '#9a712c', accent3: '#5a6e7c', deep: '#18332c', onDeep: '#dfc07c',
      display: sans, body: serif, label: sans, radius: '0.8mm', motif: 'monogram', covers: ['bookplate'], chapter: 'rule',
      keys: ['个人简历', '求职简历', '高管履历', '学术简历', 'curriculum vitae', 'executive cv', 'resume template', 'career profile'],
    },
    manuscript: {
      ...present, zh: '公文信笺', en: 'Official Letter', mood: '素棉信笺、靛青与朱红印格，适合正式信函、推荐信、公文函件与行政备忘',
      paper: '#f8f5ee', ink: '#1c2230', accent: '#9e2a2b', accent2: '#223d66', accent3: '#8c7238', deep: '#1a2740', onDeep: '#eb968c',
      display: serif, body: serif, label: sans, radius: '0', indent: true, motif: 'sealgrid', covers: ['corner'], chapter: 'margin',
      keys: ['正式信函', '推荐信', '公文函件', '致股东信', 'cover letter', 'formal letter', 'recommendation letter', 'official correspondence', 'shareholder letter'],
    },
    orbital: {
      ...research, zh: '分子轨道', en: 'Orbital', mood: '青瓷纸上两色交错的轨道等值线，适合计算化学、构象比较与能量分析',
      paper: '#eff6f1', ink: '#152a30', accent: '#006961', accent2: '#b4402c', accent3: '#a08636', deep: '#143039', onDeep: '#78dbbf',
      motif: 'lobes', covers: ['cameo'], chapter: 'specimen',
      keys: ['计算化学', '构象搜索', '构象能量', '分子轨道', '密度泛函', '量子化学', '势能面', 'computational chemistry', 'molecular orbital', 'conformer', 'density functional', 'quantum chemistry'],
    },
    optics: {
      ...research, zh: '光路手记', en: 'Optical Bench', mood: '深靛纸、冰蓝透镜与金色焦点，适合几何光学、成像实验与焦距测量',
      paper: '#151831', ink: '#f2f4ff', accent: '#98d9ff', accent2: '#ffd287', accent3: '#ffa85c', deep: '#0d1026', onDeep: '#81d8fc',
      dark: true, body: sans, motif: 'lens', covers: ['horizon'], chapter: 'index',
      keys: ['几何光学', '成像实验', '薄透镜', '光路图', '焦距测量', '光学实验', 'geometrical optics', 'geometric optics', 'thin lens', 'focal length', 'optical bench'],
    },
    evidence: {
      ...research, zh: '证据索引', en: 'Evidence Index', mood: '浅杏纸与石榴红索引签，适合论文精读、组会导读与证据摘录',
      paper: '#faf4e9', ink: '#2d2026', accent: '#922b44', accent2: '#1d5766', accent3: '#ba8441', deep: '#3a1b2b', onDeep: '#f4bd87',
      display: classic, label: sans, motif: 'indexcards', covers: ['ribbon'], chapter: 'margin',
      keys: ['论文精读', '组会导读', '证据摘录', '证据表', '文献汇报', '文献笔记', 'journal club', 'paper discussion', 'evidence table', 'evidence synthesis', 'critical appraisal'],
    },
    redo: {
      ...research, zh: '错题回看', en: 'Second Attempt', mood: '奶油方格纸、孔雀蓝三角尺与朱墨批注，适合错题复盘和考前自测',
      paper: '#fbf6e8', ink: '#152a3b', accent: '#165d84', accent2: '#c04424', accent3: '#bd9436', deep: '#133551', onDeep: '#ffc46c',
      display: pen, label: pen, motif: 'setsquare', covers: ['bookplate'], chapter: 'plaque',
      keys: ['错题复盘', '错题本', '错因分析', '订正本', '考前自测', '单位换算', 'exam corrections', 'mistake notebook', 'practice retest', 'revision worksheet'],
    },
    residual: {
      ...research, zh: '残差方格', en: 'Residual Grid', mood: '灰紫坐标纸与杏黄偏差线，适合校准曲线、回归诊断和数据质控',
      paper: '#f5f3f9', ink: '#28203b', accent: '#593b95', accent2: '#a04228', accent3: '#e6aa59', deep: '#22193e', onDeep: '#c4b1ff',
      body: sans, motif: 'regression', covers: ['window'], chapter: 'tag',
      keys: ['校准曲线', '残差分析', '回归诊断', '数据质控', '标准曲线', '线性拟合', 'calibration curve', 'residual plot', 'regression diagnostics', 'least squares'],
    },
    replica: {
      ...research, zh: '复现档案', en: 'Replication Record', mood: '冷杉墨、铜色分支和归档印记，适合分析复现、版本记录与数据交接',
      paper: '#eef4f4', ink: '#172824', accent: '#1e6451', accent2: '#ac5328', accent3: '#df9e69', deep: '#0d2c29', onDeep: '#9ce5c4',
      motif: 'branches', covers: ['frame'], chapter: 'index',
      keys: ['分析复现', '版本记录', '复现清单', '可复现性', '复现实验', '数据交接', 'reproducibility', 'replication study', 'research handoff', 'replication package'],
    },
  }
}
