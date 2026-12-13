// Each collection ships with an editable specimen in starters.js. Keep the
// visual choices here so browsing, ranking and typesetting share one source.
export function editions(face) {
  const serif = face('sourceSerif', 'serif', 'serif')
  const classic = face('playfair', 'serif', 'serif')
  const soft = face('fraunces', 'serif', 'serif')
  const sans = face('inter', 'sans', 'sans-serif')
  const code = face('mono', 'sans', 'monospace')
  const pen = face('sourceSerif', 'kai', 'serif')
  const research = { collection: 'study', display: sans, body: serif, label: code, displayWeight: 660, radius: '0', labelCase: 'uppercase' }
  const arts = { collection: 'arts', display: classic, body: serif, label: sans, displayWeight: 600, radius: '0', labelCase: 'uppercase' }
  const field = { collection: 'nature', display: soft, body: serif, label: sans, displayWeight: 600, radius: '1mm', labelCase: 'none' }

  return {
    spectrum: {
      ...research, zh: '光谱蓝', en: 'Spectrum', mood: '午夜蓝与琥珀色谱线，适合核磁、光谱分析和仪器报告',
      paper: '#f4f6f7', ink: '#12213a', accent: '#1858a1', accent2: '#ae4b21', accent3: '#c28b40', deep: '#0c203c', onDeep: '#77d9dc',
      motif: 'peaks', covers: ['horizon'], chapter: 'index',
      keys: ['光谱分析', '氢谱', '碳谱', '红外光谱', '核磁共振', '质谱', '色谱', '谱图', '仪器分析', '拉曼', 'nmr spectroscopy', 'raman', 'mass spectrometry', 'hsqc', 'hmbc', 'uv-vis'],
    },
    crystal: {
      ...research, zh: '紫晶切面', en: 'Amethyst', mood: '烟紫纸与透明晶面，适合晶体学、矿物和材料表征',
      paper: '#f6f3f8', ink: '#251e36', accent: '#6c438c', accent2: '#a25265', accent3: '#7198a8', deep: '#30223f', onDeep: '#e1b0ec',
      display: soft, motif: 'facets', covers: ['spine'], chapter: 'specimen',
      keys: ['晶体学', '晶体结构', '衍射', '晶格', '矿物', '晶面', '材料表征', 'crystallogra', 'diffraction', 'lattice', 'xrd', 'mineralogy'],
    },
    folio: {
      ...research, zh: '牛津藏书', en: 'Oxford Folio', mood: '象牙纸、墨蓝与黄铜藏书纹，适合学位论文和文献综述',
      paper: '#faf7ee', ink: '#172735', accent: '#234969', accent2: '#986528', accent3: '#6f8783', deep: '#172d43', onDeep: '#d6b372',
      display: classic, label: sans, motif: 'guilloche', covers: ['cameo'], chapter: 'lyric',
      keys: ['学位论文', '文献综述', '毕业论文', '开题报告', '博士论文', '学术论文', 'literature review', 'dissertation', 'thesis', 'monograph'],
    },
    blueprint: {
      ...research, zh: '蓝晒图纸', en: 'Cyanotype', mood: '蓝晒线稿与尺寸格，适合建筑测绘、空间设计和工程图册',
      paper: '#f2f6f8', ink: '#112b41', accent: '#195d91', accent2: '#945232', accent3: '#4f8da0', deep: '#113f72', onDeep: '#bde7f7',
      body: sans, motif: 'pavilion', covers: ['window'], chapter: 'index',
      keys: ['建筑测绘', '建筑设计', '图纸', '城市规划', '轴测', '空间设计', '工程制图', 'blueprint', 'urban planning', 'architectural drawing', 'floor plan'],
    },
    chalk: {
      ...research, zh: '松绿黑板', en: 'Chalkboard', mood: '深松绿纸、白粉笔与柠檬黄曲线，适合数学讲义和复习提纲',
      paper: '#132e2a', ink: '#f3f3e4', accent: '#e8cf7c', accent2: '#85d7cf', accent3: '#eea386', deep: '#0a211f', onDeep: '#eed485',
      display: soft, dark: true, motif: 'envelope', covers: ['arch'], chapter: 'index',
      keys: ['复习提纲', '复习笔记', '期末复习', '数学讲义', '习题课', '解题笔记', '错题集', 'exam prep', 'revision notes', 'problem set', 'study guide'],
    },
    vellum: {
      ...research, zh: '羊皮纸札', en: 'Vellum', mood: '淡黄书纸、棕墨羽笔与窄双线，适合读书笔记、译注和校勘',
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
  }
}
