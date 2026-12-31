/**
 * v4.0 螺纹与全部 44 种编号槽精确几何 + 广数 GSK980TDc 刀路引擎
 *
 * 完整覆盖：
 *  - 15 个专题螺纹页
 *  - 44 个独立编号槽型（外圆槽 wyc1~25、内孔槽 nkc1~9、端面槽 dmc1~10）
 * 每个槽型拥有专属几何轮廓、包络防过切粗车（支持 G75/G74 循环与 B 类宏动态分层/圆弧包络）
 * 以及基于 2D 矢量叉积自动判向的精确切点圆角精车轮廓（自动兼容前后刀座、绝对/相对坐标与 G41/G42 刀补）。
 */
(function (root) {
  'use strict';

  var Gen = root.CGGen || (typeof require !== 'undefined' ? require('./cnc_generators.js') : null);

  function num(v, fallback) {
    var x = Number(v);
    return Number.isFinite(x) ? x : fallback;
  }
  function fmt(v, d) {
    var dec = d !== undefined ? d : 3;
    var scale = Math.pow(10, dec);
    var x = Math.round((Number(v) + (Number(v) >= 0 ? 1e-10 : -1e-10)) * scale) / scale;
    if (!Number.isFinite(x) || Math.abs(x) < 1e-12) return '0';
    var s = x.toFixed(dec);
    return s.replace(/\.?0+$/, '') || '0';
  }
  function r3(v, dec) {
    return Number(fmt(v, dec !== undefined ? dec : 3));
  }
  function has(tags, word) { return String(tags || '').indexOf(word) >= 0; }
  function deg2rad(a) { return a * Math.PI / 180; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // -------------------------------------------------------------------------
  // 页面目录（15 螺纹 + 44 独立编号槽）
  // -------------------------------------------------------------------------
  var THREAD_ROUTES = [
    { id: 'MeiZhiNPTF', title: '美制锥螺纹NPTF', tags: '干密封锥螺纹 · 60° · 1:16' },
    { id: 'LuoWenFenCeng', title: '螺纹分层', tags: '通用非标 · 单边进刀 · B宏分层' },
    { id: 'AiYaAiKeMu', title: '矮牙艾克母螺纹', tags: 'STUB-ACME · 29° · 牙高0.3P' },
    { id: 'AiYaAiKeMuFB', title: '非标矮牙艾克母螺纹', tags: 'STUB-ACME · 自定义大径/牙数' },
    { id: 'ShiYouZuanGan', title: '石油钻杆螺纹', tags: 'NC/REG/FH/IF · 锥螺纹宏' },
    { id: 'YHluowen', title: '凹螺纹（旧版）', tags: '圆心对刀 · 圆弧刀 · 凹圆弧' },
    { id: 'YuanHuLuoWen', title: '凹螺纹新版', tags: '外/内 · 退尾/封闭/反螺纹 · 圆弧刀分层' },
    { id: 'tuluowen', title: '凸圆弧螺纹', tags: '外/内 · 反螺纹 · 凸圆弧刀路' },
    { id: 'AoTuYuanHu', title: '凹凸圆弧螺纹', tags: '外/内 · 粗精车 · 中心对刀' },
    { id: 'Yuanhujuchi', title: '圆弧锯齿螺纹', tags: '外/内 · 锯齿圆弧 · 反螺纹' },
    { id: 'LuoWenDaoJiao', title: '圆弧角螺纹', tags: '带 R 角牙型 · 外/内' },
    { id: 'JuXingLuoWen', title: 'R角矩形螺纹', tags: '矩形牙 · R角 · 外/内' },
    { id: 'LuoWenXieJiao', title: '倒角螺纹', tags: '牙顶倒角 · 成型刀 · 外/内' },
    { id: 'RenYijiaoDu', title: '任意角度螺纹', tags: '非标牙型角 · 分层 · 中心对刀' },
    { id: 'QiTaXiTong', title: '其他宏车螺纹', tags: '新代 / 宝元 / 西门子 / 广数宏' }
  ];
  var THREAD_BY_ID = {};
  THREAD_ROUTES.forEach(function (r) { THREAD_BY_ID[r.id] = r; });

  var GROOVE_TAGS = {
    wyc1: '直壁矩形槽 · 上R下R · 动态分层 · 粗精车 · 刀尖补偿',
    wyc2: '槽口斜倒角直槽 · 多槽 · 下R · 粗精车 · 刀尖补偿',
    wyc3: '对称梯形槽 · 上R下R · 斜壁动态分层 · 粗精车 · 相对坐标',
    wyc4: '多梯形槽 · 上R下R · 斜壁动态分层 · 粗精车 · 刀尖补偿',
    wyc5: 'V形圆弧底槽 · 球刀/尖刀 · 动态分层 · 粗精车 · 相对坐标',
    wyc6: '多V形圆弧底槽 · 球刀/尖刀 · 动态分层 · 粗精车 · 相对坐标',
    wyc7: '非对称4R梯形槽 · 左右不等角 · 动态分层 · 粗精车 · 相对坐标',
    wyc8: '单凹圆弧槽 · 大R+口小R · 圆弧包络粗切 · 粗精车 · 相对坐标',
    wyc9: '多凹圆弧槽 · 大R+口小R · 圆弧包络粗切 · 粗精车 · 相对坐标',
    wyc10: '不等径非对称梯形槽 · 大径1≠大径2 · 4R · 粗精车',
    wyc11: '不等径非对称V形槽 · 大径1≠大径2 · 底弧R · 粗精车',
    wyc12: '轴肩径向越程槽(DIN509-E) · 清根弧R · 粗精车 · 相对坐标',
    wyc13: '凸弧底梯形槽 · 外凸拱底R · 斜壁 · 粗精车 · 相对坐标',
    wyc14: '宽平底双大R槽 · 两侧大R+口小R · 粗精车 · 相对坐标',
    wyc15: '轴肩双向清根槽(DIN509-F) · 径向+端面内凹R · 粗精车',
    wyc16: '端倒角凹弧槽 · 左右外圆倒角+大R凹弧 · 粗精车 · 相对坐标',
    wyc17: '不等径凹圆弧槽 · 大径1≠大径2 · 凹弧R · 粗精车 · 相对坐标',
    wyc18: '全长束腰凹弧槽 · 沙漏大弧R · 圆弧包络 · 粗精车 · 相对坐标',
    wyc19: '槽底凸鼓弧槽 · 腰鼓外凸弧R · 阶梯包络 · 粗精车 · 相对坐标',
    wyc20: '斜底锥形槽 · 直壁挡墙+倾斜底面 · 阶梯包络 · 粗精车',
    wyc21: '单侧阶梯斜壁槽 · 两级台阶+不等径 · 粗精车 · 相对坐标',
    wyc22: '双侧两级阶梯槽 · 双斜壁+两级台阶 · 粗精车 · 相对坐标',
    wyc23: '宽圆弧凸肩槽 · 大口弧Ra+斜壁+底弧R · 粗精车 · 相对坐标',
    wyc24: '双半圆弧凸环深槽 · 哑铃双圆头+直槽 · 粗精车 · 相对坐标',
    wyc25: '锯齿非对称多连斜槽 · 陡壁+缓坡 · 多槽 · 粗精车 · 相对坐标',
    nkc1: '内孔直壁矩形槽 · 上R下R · 多槽 · 粗精车 · 刀尖补偿',
    nkc2: '内孔槽口倒角槽 · 多槽 · 斜倒角+下R · 粗精车 · 刀尖补偿',
    nkc3: '内孔对称梯形槽 · 上R下R · 斜壁动态分层 · 粗精车 · 相对坐标',
    nkc4: '内孔多梯形槽 · 上R下R · 斜壁动态分层 · 粗精车 · 刀尖补偿',
    nkc5: '内孔V形圆弧底槽 · V槽包络分层 · 粗精车 · 相对坐标',
    nkc6: '内孔多V形圆弧槽 · 多槽 · V槽包络 · 粗精车 · 相对坐标',
    nkc7: '内孔非对称4R梯形槽 · 左右不等角 · 动态分层 · 粗精车 · 相对坐标',
    nkc8: '内孔大圆弧球底槽 · 圆弧包络分层 · 粗精车 · 相对坐标',
    nkc9: '内孔盲孔底越程清根槽 · 孔底清根弧R · 粗精车 · 相对坐标',
    dmc1: '端面直壁矩形槽 · 前R后R · 多环槽 · 粗精车 · 刀尖补偿',
    dmc2: '端面槽口倒角槽 · 倒角+后R · 多环槽 · 粗精车 · 刀尖补偿',
    dmc3: '端面对称梯形槽 · 斜壁动态分层 · 前R后R · 粗精车 · 相对坐标',
    dmc4: '端面V形圆弧底槽 · V槽分层包络 · 后R · 粗精车 · 相对坐标',
    dmc5: '端面O型圈半圆弧槽 · 圆心距+弧R+口小R · 粗精车 · 相对坐标',
    dmc6: '端面非对称梯形槽 · 角a≠角b · 4R · 粗精车 · 相对坐标',
    dmc7: '端面中心大凹球窝槽 · 碗形球面R至X0 · 粗精车',
    dmc8: '端面燕尾内扣槽 · 口窄底宽 · 直槽粗切+双向内扣精车 · 相对坐标',
    dmc9: '端面异形圆弧燕尾槽 · 非对称内扣+底角R · 粗精车 · 相对坐标',
    dmc10: '端面复合台阶斜槽 · 两级不等深+内外斜壁 · 粗精车 · 相对坐标'
  };
  var GROOVE_MISSING = {
    od: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25],
    id: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    face: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  };
  var GROOVE_ROUTES = [];
  Object.keys(GROOVE_MISSING).forEach(function (k) {
    GROOVE_MISSING[k].forEach(function (n) {
      var id = (k === 'od' ? 'wyc' : k === 'id' ? 'nkc' : 'dmc') + n;
      GROOVE_ROUTES.push({
        id: id, kind: k,
        title: (k === 'od' ? '外圆槽' : k === 'id' ? '内孔槽' : '端面槽') + n,
        tags: GROOVE_TAGS[id] || 'R圆弧'
      });
    });
  });
  var GROOVE_BY_ID = {};
  GROOVE_ROUTES.forEach(function (r) { GROOVE_BY_ID[r.id] = r; });

  // -------------------------------------------------------------------------
  // GSK980TDc & KND K1000T-Ci 程序构造器（无行号前缀，严格遵守双系统手册规则）
  // -------------------------------------------------------------------------
  function fmtDec(v, d) {
    var s = fmt(v, d);
    return s.indexOf('.') === -1 ? (s + '.0') : s;
  }
  function makeB(cfg, comment) {
    cfg = cfg || {};
    var isKnd = cfg.postMode === 'knd1000tci';
    var inc = cfg.incSystem === 'is-c' ? 'is-c' : 'is-b';
    var dec = inc === 'is-c' ? 4 : 3;
    var scale = inc === 'is-c' ? 10000 : 1000;
    var turret = cfg.turret === 'front' ? 'front' : 'rear';
    var progNo = cfg.progNo || 'O0001';
    var tool = (cfg.toolCode && /^T\d{4}$/.test(cfg.toolCode)) ? cfg.toolCode : 'T0404';
    if (isKnd) {
      var tn = parseInt(tool.slice(1, 3), 10);
      var on = parseInt(tool.slice(3, 5), 10);
      if (tn < 1 || tn > 12) tn = 4;
      if (on > 32) on = 4;
      tool = 'T' + String(tn).padStart(2, '0') + String(on).padStart(2, '0');
    }
    var cancel = tool.slice(0, 3) + '00';
    var sysTag = isKnd ? 'KND K1000T-Ci' : 'GSK980TDc';
    var lines = [progNo + ' ; (' + comment + ' ' + sysTag + ' ' + inc.toUpperCase() + ')'];
    function blk(s) { lines.push(s + ' ;'); }
    function f(v, d) { return isKnd ? fmtDec(v, d !== undefined ? d : dec) : fmt(v, d !== undefined ? d : dec); }
    function arc(cwInRear) { return turret === 'front' ? (cwInRear ? 'G03' : 'G02') : (cwInRear ? 'G02' : 'G03'); }
    return {
      isKnd: isKnd, inc: inc, dec: dec, scale: scale, turret: turret, tool: tool, cancel: cancel,
      absFn: isKnd ? 'FABS' : 'ABS', div2: isKnd ? '2.0' : '2',
      sysLabel: isKnd ? '凯恩帝K1000T-Ci' : '广数980TDc',
      lines: lines, blk: blk, f: f, arc: arc,
      finish: function () { lines.push('%'); return lines.join('\n'); }
    };
  }
  function head(b, rpm, homeX) {
    b.blk('G21 G18 G40 G97 G99');
    b.blk('G00 X' + b.f(homeX, 1) + ' Z100.0');
    b.blk(b.tool);
    b.blk('M03 S' + Math.max(40, Math.round(rpm)));
    b.blk('M08');
  }
  function tail(b, isID, homeX) {
    var hx = homeX || 80;
    if (isID) {
      b.blk('G00 Z5.0');
      b.blk('G00 Z100.0');
      b.blk('G00 X' + b.f(hx, 1));
    } else {
      b.blk('G00 X' + b.f(hx, 1));
      b.blk('G00 Z100.0');
    }
    b.blk(b.isKnd ? b.cancel : (b.cancel + ' U0 W0'));
    b.blk('M09');
    b.blk('M05');
    b.blk('M30');
  }

  // =========================================================================
  // 1. 15 个专题螺纹页（保持原逻辑与接口完整）
  // =========================================================================
  var TP_DEFAULTS = {
    MeiZhiNPTF: { large: '33.228', tpi: '11.5', long: '25', firstCut: '0.3', starts: '1', rpm: '350', method: 'G78' },
    LuoWenFenCeng: { large: '40', small: '36.75', pitch: '3.5', angle: '60', height: '2.165', step: '0.3', tipWidth: '1.5', bottomWidth: '2', zStart: '30', zOffset: '0', starts: '1', rpm: '280', leftHand: '0' },
    AiYaAiKeMu: { large: '25.4', tpi: '5', long: '30', firstCut: '0.2', starts: '1', rpm: '300', method: 'G78' },
    AiYaAiKeMuFB: { large: '40', tpi: '4', long: '35', firstCut: '0.2', starts: '1', rpm: '300', method: 'G78' },
    ShiYouZuanGan: { large: '168.275', pitch: '6.35', long: '80', taper: '6', height: '3.81', starts: '1', rpm: '220', method: 'G78' },
    YHluowen: { large: '40', height: '3', pitch: '6', long: '40', radius: '2', step: '0.25', angle: '30', starts: '1', rpm: '220' },
    YuanHuLuoWen: { large: '40', height: '3', pitch: '6', long: '40', radius: '2', step: '0.25', angle: '30', starts: '1', rpm: '220' },
    tuluowen: { large: '40', height: '3', pitch: '6', long: '40', radius: '2', step: '0.25', angle: '30', starts: '1', rpm: '220' },
    AoTuYuanHu: { large: '50', height: '4', pitch: '8', long: '48', radius: '2.5', step: '0.25', angle: '35', starts: '1', rpm: '200' },
    Yuanhujuchi: { large: '50', height: '4', pitch: '10', long: '50', radius: '2', step: '0.25', angle: '30', starts: '1', rpm: '200' },
    LuoWenDaoJiao: { large: '40', height: '2.2', pitch: '4', long: '30', radius: '0.8', step: '0.25', angle: '60', starts: '1', rpm: '350' },
    JuXingLuoWen: { large: '40', height: '2.5', pitch: '6', long: '35', radius: '0.6', step: '0.25', angle: '3', starts: '1', rpm: '300' },
    LuoWenXieJiao: { large: '40', height: '2.2', pitch: '4', long: '30', radius: '0.8', step: '0.25', angle: '60', starts: '1', rpm: '350', chamfer: '0.8', toolKind: '成型刀' },
    RenYijiaoDu: { large: '45', height: '3', pitch: '6', long: '40', radius: '0.5', step: '0.25', angle: '42', starts: '1', rpm: '260' },
    QiTaXiTong: { large: '40', height: '2.2', pitch: '4', long: '30', radius: '0.5', step: '0.25', angle: '60', starts: '1', rpm: '300', system: 'siemens', threadKind: '三角' }
  };
  function threadDefaults(id) {
    return Object.assign({ wn: 'W', retract: '0', closed: '0', reverse: '0', tail: '0' }, TP_DEFAULTS[id] || {});
  }
  var TP_FIELDS = {
    MeiZhiNPTF: [['large', '大端大径', 'mm'], ['tpi', '每英寸牙数', '牙/吋'], ['long', '有效螺纹长', 'mm'], ['firstCut', '首刀深', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    LuoWenFenCeng: [['large', '大径', 'mm'], ['small', '小径', 'mm'], ['pitch', '螺距', 'mm'], ['angle', '牙型角', '°'], ['step', '单边进刀', 'mm'], ['tipWidth', '刀尖宽', 'mm'], ['bottomWidth', '牙底宽', 'mm'], ['zStart', '螺纹起点Z', 'mm'], ['zOffset', 'Z偏移', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    AiYaAiKeMu: [['large', '公称大径', 'mm'], ['tpi', '每英寸牙数', '牙/吋'], ['long', '螺纹长', 'mm'], ['firstCut', '首刀深', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    AiYaAiKeMuFB: [['large', '自定义大径', 'mm'], ['tpi', '自定义牙数', '牙/吋'], ['long', '螺纹长', 'mm'], ['firstCut', '首刀深', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    ShiYouZuanGan: [['large', '基面中径', 'mm'], ['pitch', '螺距', 'mm'], ['long', '锥部长度', 'mm'], ['taper', '锥度 1:N', ''], ['height', '牙高', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    YHluowen: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '导程', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '刀尖圆弧R', 'mm'], ['step', '每层深度', 'mm'], ['angle', '进刀角度', '°'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    YuanHuLuoWen: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '导程', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '圆弧半径', 'mm'], ['step', '每层深度', 'mm'], ['angle', '进刀角度', '°'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    tuluowen: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '导程', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '圆弧半径', 'mm'], ['step', '每层深度', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    AoTuYuanHu: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '导程', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '圆弧半径', 'mm'], ['step', '每层深度', 'mm'], ['angle', '粗车角度', '°'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    Yuanhujuchi: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '螺距/导程', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '圆弧半径', 'mm'], ['step', '每层深度', 'mm'], ['angle', '锯齿角', '°'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    LuoWenDaoJiao: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '螺距', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '圆角R', 'mm'], ['step', '单边进刀', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    JuXingLuoWen: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '螺距', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '矩形槽R', 'mm'], ['step', '单边进刀', 'mm'], ['angle', '牙型半角', '°'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    LuoWenXieJiao: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '螺距', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '牙底R', 'mm'], ['chamfer', '倒角C', 'mm'], ['step', '单边进刀', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    RenYijiaoDu: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '导程', 'mm'], ['long', '螺纹长', 'mm'], ['angle', '非标牙型角', '°'], ['radius', '牙顶R', 'mm'], ['step', '每层进刀', 'mm'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']],
    QiTaXiTong: [['large', '大径', 'mm'], ['height', '牙高', 'mm'], ['pitch', '螺距', 'mm'], ['long', '螺纹长', 'mm'], ['radius', '牙底R', 'mm'], ['step', '单边进刀', 'mm'], ['angle', '牙型角', '°'], ['starts', '头数', ''], ['rpm', '转速', 'r/min']]
  };
  function threadFields(id) {
    var list = (TP_FIELDS[id] || TP_FIELDS.LuoWenFenCeng).map(function (f) { return { key: f[0], label: f[1], unit: f[2], type: 'number' }; });
    list.push({ key: 'wn', label: '螺纹位置', type: 'select', options: [['W', '外螺纹'], ['N', '内螺纹']] });
    if (!list.some(function (f) { return f.key === 'starts'; })) list.push({ key: 'starts', label: '头数', unit: '', type: 'number' });
    if (has(THREAD_BY_ID[id] && THREAD_BY_ID[id].tags, '反螺纹') || id === 'RenYijiaoDu') {
      list.push({ key: 'reverse', label: '反螺纹', type: 'select', options: [['0', '否'], ['1', '是']] });
    }
    if (id === 'LuoWenFenCeng') list.push({ key: 'leftHand', label: '旋向', type: 'select', options: [['0', '右旋'], ['1', '左旋']] });
    if (id === 'QiTaXiTong') list.push({ key: 'system', label: '系统方言', type: 'select', options: [['gsk', '广数 980TDc'], ['siemens', '西门子'], ['baoyuan', '宝元'], ['newday', '新代']] });
    if (id === 'LuoWenXieJiao') list.push({ key: 'toolKind', label: '刀具', type: 'select', options: [['成型刀', '成型刀'], ['尖刀', '尖刀']] });
    return list;
  }

  function cycleThread(cfg, o) {
    var b = makeB(cfg, o.title);
    var wn = o.wn === 'N' ? 'N' : 'W';
    var isN = wn === 'N';
    var D = o.D, d1 = o.d1, P = o.P, starts = o.starts, lead = P * starts;
    var rpm = Math.max(50, Math.min(2000, Math.round(o.rpm)));
    var firstCut = Math.max(0.03, o.firstCut);
    var h = Math.max(0.01, o.h);
    var leadIn = 3;
    var taperDrop = o.taperN ? (o.L / o.taperN) : 0;
    var smallEndD = D - taperDrop;
    var smallEndD1 = d1 - taperDrop;
    var safeX = isN ? Math.max(1, smallEndD1 - 2) : D + 2;
    var homeX = D + 50;
    head(b, rpm, homeX);
    b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(leadIn));
    var rStr = o.taperR ? (' R' + b.f(o.taperR)) : '';
    var lStr = starts > 1 ? (' L' + starts) : '';
    var pK = Math.max(2, Math.round(h * b.scale));
    var finR = 0.05;
    var rInt = Math.round(finR * b.scale);
    if (b.isKnd && pK <= rInt + 1) {
      finR = Number(fmt(Math.max(0, (pK - 2) / (2 * b.scale)), b.dec));
      rInt = Math.round(finR * b.scale);
    }
    var qFirst = Math.max(1, Math.round(firstCut * b.scale));
    if (b.isKnd && qFirst >= pK - rInt) qFirst = Math.max(1, pK - rInt - 1);
    var qMin = Math.max(1, Math.min(qFirst, Math.round(Math.min(firstCut, 0.05) * b.scale)));
    var endX = isN ? smallEndD : d1;
    var ang2 = String(Math.min(99, Math.round(o.angle))).padStart(2, '0');
    if (b.isKnd) {
      var eFlag = o.method === 'G76' ? '' : ' E01';
      b.blk('G76 P0200' + ang2 + ' Q' + qMin + ' R' + b.f(finR) + eFlag);
      b.blk('G76 X' + b.f(endX) + ' Z-' + b.f(o.L) + rStr + ' P' + pK + ' Q' + qFirst + ' F' + b.f(lead) + lStr);
    } else if (o.method === 'G76') {
      if (starts > 1) {
        for (var stC = 0; stC < starts; stC++) {
          var zStC = leadIn + stC * P;
          var rStC = o.taperN ? (' R' + fmt((isN ? 1 : -1) * (o.L + zStC) / (2 * o.taperN))) : rStr;
          if (stC > 0) b.blk('G00 X' + fmt(safeX) + ' Z' + fmt(zStC));
          b.blk('G76 P0200' + ang2 + ' Q' + qMin + ' R0.05');
          b.blk('G76 X' + fmt(endX) + ' Z-' + fmt(o.L) + rStC + ' P' + pK + ' Q' + qFirst + ' F' + fmt(lead));
        }
      } else {
        b.blk('G76 P0200' + ang2 + ' Q' + qMin + ' R0.05');
        b.blk('G76 X' + fmt(endX) + ' Z-' + fmt(o.L) + rStr + ' P' + pK + ' Q' + qFirst + ' F' + fmt(lead));
      }
    } else {
      b.blk('G78 P13' + ang2 + ' Q' + qMin + ' R0.05 D2' + lStr);
      b.blk('G78 X' + fmt(endX) + ' Z-' + fmt(o.L) + rStr + ' P' + pK + ' Q' + qFirst + ' F' + fmt(lead));
    }
    if (o.reverse === '1') b.lines.push('(反螺纹：将主轴改为 M04 后重新执行本程序)');
    tail(b, isN, homeX);
    return b.finish();
  }

  function genSpecialThread(page, params, cfg) {
    var route = THREAD_BY_ID[page];
    if (!route) return { code: '', geom: {}, messages: ['未知螺纹专题页：' + page] };
    var p = Object.assign(threadDefaults(page), params || {});
    var wn = p.wn === 'N' ? 'N' : 'W';
    var isN = wn === 'N';
    var D = num(p.large, 40), L = Math.max(1, num(p.long, 30));
    var starts = Math.max(1, parseInt(p.starts || '1', 10) || 1);
    var rpm = num(p.rpm, 300), firstCut = num(p.firstCut, 0.25);
    var P = num(p.pitch, 0), angle = num(p.angle, 60), h = num(p.height, 0);
    if (!(D > 0)) return { code: '', geom: {}, messages: ['大径必须大于 0'] };

    if (page === 'MeiZhiNPTF') {
      var tpi = num(p.tpi, 11.5);
      if (!(tpi > 0)) return { code: '', geom: {}, messages: ['每英寸牙数必须大于 0'] };
      var res = Gen.genExtraThread({
        kind: 'NPT', wn: wn, large: D, tpi: tpi, long: L,
        firstCut: firstCut, starts: starts, rpm: rpm, method: p.method || 'G78', leadIn: 3
      }, cfg);
      res.code = res.code.replace('(NPT D', '(NPTF D');
      res.geom = Object.assign({}, res.geom, { family: 'NPTF', tpi: tpi, threadHeight: 0.8 * 25.4 / tpi });
      res.messages = (res.messages || []).concat(['NPTF 为干密封锥螺纹，牙顶/牙底过盈量需按量规实测调整。']);
      return res;
    }
    if (page === 'AiYaAiKeMu' || page === 'AiYaAiKeMuFB') {
      var tpiS = num(p.tpi, page === 'AiYaAiKeMu' ? 5 : 4);
      P = 25.4 / tpiS; angle = 29; h = 0.3 * P;
      var codeS = cycleThread(cfg, {
        title: route.title, wn: wn, D: D, d1: D - 0.6 * P, P: P, h: h,
        angle: 29, L: L, starts: starts, rpm: rpm, firstCut: firstCut, method: p.method || 'G78'
      });
      return {
        code: codeS,
        geom: { family: 'STUB-ACME', D: D, P: P, h: h, d2: D - 0.3 * P, d1: D - 0.6 * P, angle: 29, lead: P * starts },
        messages: ['矮牙艾克母按 h=0.3P、29° 计算；首件请按通止规核对。']
      };
    }
    if (page === 'ShiYouZuanGan') {
      P = num(p.pitch, 6.35); h = num(p.height, 0.6 * P); angle = 60;
      var taperN = Math.max(2, num(p.taper, 6));
      if (D - 2 * h - L / taperN <= 1.0) {
        return { code: '', geom: {}, messages: ['钻杆锥螺纹长度过长，小端底径已 ≤ 1mm，请缩短长度或增大基面直径'] };
      }
      var taperR = (isN ? 1 : -1) * (L + 3) / (2 * taperN);
      var codeO = cycleThread(cfg, {
        title: route.title, wn: wn, D: D, d1: D - 2 * h, P: P, h: h,
        angle: angle, L: L, starts: starts, rpm: rpm, firstCut: firstCut, method: p.method || 'G78', taperR: taperR, taperN: taperN
      });
      return {
        code: codeO,
        geom: { family: '石油钻杆', D: D, P: P, h: h, d2: D - h, d1: D - 2 * h, angle: angle, taper: '1:' + taperN, lead: P * starts },
        messages: ['石油钻杆按给定基面中径、1:' + taperN + ' 锥度估算；具体规格请对照 API 标准表。']
      };
    }
    if (page === 'LuoWenFenCeng') {
      var small = num(p.small, D - 2 * Math.max(0.5, num(p.height, P || 3)));
      if (!(D > small)) return { code: '', geom: {}, messages: ['螺纹大径必须大于小径'] };
      if (!(P > 0)) P = 3.5;
      var step = Math.max(0.02, Math.abs(num(p.step, 0.3)));
      var zStart = num(p.zStart, L), zOff = num(p.zOffset, 0), leadL = P * starts;
      var tipW = Math.max(0.1, num(p.tipWidth, 1.5)), botW = Math.max(tipW, num(p.bottomWidth, 2.0));
      var halfAngL = Math.max(0, Math.min(45, num(p.angle, 60) / 2));
      var tanHL = Math.tan(halfAngL * Math.PI / 180);
      var zStepL = Math.max(0.15, tipW * 0.75);
      var bL = makeB(cfg, route.title + ' ' + wn);
      var g92PL = bL.isKnd ? ' P5' : '';
      head(bL, rpm, D + 50);
      var sDia = isN ? small : D, eDia = isN ? D : small;
      var sX = isN ? Math.max(1, small - 2) : D + 3;
      bL.blk('#1=' + bL.f(sDia) + ' (当前直径)');
      bL.blk('#2=' + bL.f(eDia) + ' (目标直径)');
      bL.blk('#3=' + bL.f(step * 2) + ' (每层直径进刀量)');
      bL.blk('#4=' + bL.f(4 + zOff) + ' (起刀Z)');
      bL.blk('#5=' + bL.f(leadL) + ' (导程)');
      bL.blk('#6=' + bL.f(tanHL, 4) + ' (tan半牙型角)');
      bL.blk('#7=' + bL.f((botW - tipW) / 2) + ' (半牙底余宽)');
      bL.lines.push('WHILE[' + (isN ? '#1 LT #2' : '#1 GT #2') + ']DO1 ;');
      bL.lines.push(isN ? '#1=#1+#3 ;' : '#1=#1-#3 ;');
      bL.lines.push(isN ? 'IF[#1 GT #2]THEN #1=#2 ;' : 'IF[#1 LT #2]THEN #1=#2 ;');
      bL.lines.push('#8=' + bL.absFn + '[#2-#1]/' + bL.div2 + '*#6+#7 ;');
      bL.lines.push('#9=-#8-' + bL.f(zStepL) + ' ;');
      bL.lines.push('WHILE[#9 LT #8]DO2 ;');
      bL.lines.push('#9=#9+' + bL.f(zStepL) + ' ;');
      bL.lines.push('IF[#9 GT #8]THEN #9=#8 ;');
      bL.lines.push('#10=#4+#9 ;');
      bL.blk('G00 X' + bL.f(sX) + ' Z#10');
      bL.blk('G92 X#1 Z-' + bL.f(zStart) + ' F#5' + g92PL + (starts > 1 ? (' L' + starts) : ''));
      bL.lines.push('END2 ;');
      bL.lines.push('END1 ;');
      tail(bL, isN, D + 50);
      return {
        code: bL.finish(),
        geom: { family: '螺纹分层', D: D, small: small, P: P, lead: leadL, angle: num(p.angle, 60), starts: starts },
        messages: ['按单边进刀量与牙型角左右分层，B 类宏循环；首件请空运行。']
      };
    }

    if (!(P > 0)) P = 6;
    if (!(h > 0)) h = 0.54 * P;
    var lead = P * starts;
    var layer = Math.max(0.02, Math.abs(num(p.step, 0.25)));
    var dMinor = num(p.small, 0) ? num(p.small, D - 2 * h) : (isN ? D + 2 * h : D - 2 * h);
    if (!isN && dMinor >= D) return { code: '', geom: {}, messages: ['外螺纹底径必须小于大径'] };
    if (isN && dMinor <= D) return { code: '', geom: {}, messages: ['内螺纹目标径必须大于底孔径'] };
    var b = makeB(cfg, route.title + ' ' + wn);
    var g92PB = b.isKnd ? ' P5' : '';
    var homeX = Math.max(D, dMinor) + 50;
    head(b, rpm, homeX);
    var safe = isN ? Math.max(1, D - 2) : D + 3;
    var startX = D;
    var targetX = dMinor;
    b.blk('G00 X' + b.f(safe) + ' Z4.0');
    b.blk('#1=' + b.f(startX) + ' (当前切削直径)');
    b.blk('#2=' + b.f(targetX) + ' (目标牙底直径)');
    b.blk('#3=' + b.f(layer * 2) + ' (每层直径进刀量)');
    b.blk('#4=' + b.f(lead) + ' (导程)');
    b.blk('#5=' + b.f(num(p.radius, 0)) + ' (牙型圆弧R)');
    b.lines.push('WHILE[' + (isN ? '#1 LT #2' : '#1 GT #2') + ']DO1 ;');
    b.lines.push(isN ? '#1=#1+#3 ;' : '#1=#1-#3 ;');
    b.lines.push(isN ? 'IF[#1 GT #2]THEN #1=#2 ;' : 'IF[#1 LT #2]THEN #1=#2 ;');
    b.blk('G00 X' + b.f(safe) + ' Z4.0');
    b.blk('G92 X#1 Z-' + b.f(L) + ' F#4' + g92PB + (starts > 1 ? (' L' + starts) : ''));
    b.lines.push('END1 ;');
    tail(b, isN, homeX);
    return {
      code: b.finish(),
      geom: { family: route.title, D: D, d1: targetX, P: P, h: h, angle: angle, radius: num(p.radius, 0), lead: lead, starts: starts, layer: layer },
      messages: ['异形牙型输出 B 类宏分层模板；请空运行并按首件实测微调 R/角度。']
    };
  }

  // =========================================================================
  // 2. 通用 2D 轮廓与切点圆角编译器 (Guaranteed tangent, zero bowtie, auto G02/G03!)
  // =========================================================================
  /**
   * 轮廓节点格式:
   *   { x, z, rapid: true }                 -> 快速定位 (G00)
   *   { x, z, r: filletR }                  -> 直线顶点，可选自动切点圆角 r > 0
   *   { x, z, arcR: R, cw: cwInRear }       -> 显式圆弧段 (从上一点到本点，半径 R，后刀座顺逆时针 cw)
   * 所有圆角方向由入向量 u1 与出向量 u2 在 (Z右, r上) 平面上的叉积自动判定：
   *   cross = u1.z * u2.r - u1.r * u2.z < 0  =>  后刀座顺时针 G02 (cw=true)
   *   cross > 0                              =>  后刀座逆时针 G03 (cw=false)
   */
  function emitProfile(b, pts, feed, opts) {
    opts = opts || {};
    var dec = b.dec;
    var isRel = opts.mode === 'rel';
    var compCode = opts.compCode || ''; // '' | 'G41' | 'G42'
    var compActive = false;

    // Split by rapid jumps into continuous sub-contours
    var subPaths = [];
    var curSub = [];
    for (var i = 0; i < pts.length; i++) {
      if (pts[i].rapid && curSub.length) {
        subPaths.push(curSub);
        curSub = [pts[i]];
      } else {
        curSub.push(pts[i]);
      }
    }
    if (curSub.length) subPaths.push(curSub);

    // Emit moves from compiled segment list
    var curX = null, curZ = null;
    var feedEmitted = false;

    function emitMove(cmd, tx, tz, arcR, isFirstFeed) {
      var rx = r3(tx, dec), rz = r3(tz, dec);
      if (curX !== null && curZ !== null && Math.abs(rx - curX) < 1e-4 && Math.abs(rz - curZ) < 1e-4) return;
      var words = [cmd];
      if (isRel && curX !== null && curZ !== null && cmd !== 'G00') {
        var dx = r3(rx - curX, dec), dz = r3(rz - curZ, dec);
        if (Math.abs(dx) > 1e-4) words.push('U' + b.f(dx, dec));
        if (Math.abs(dz) > 1e-4) words.push('W' + b.f(dz, dec));
      } else {
        if (curX === null || Math.abs(rx - curX) > 1e-4 || cmd === 'G00' || arcR !== undefined) {
          words.push('X' + b.f(rx, dec));
        }
        if (curZ === null || Math.abs(rz - curZ) > 1e-4 || cmd === 'G00' || arcR !== undefined) {
          words.push('Z' + b.f(rz, dec));
        }
      }
      if (arcR !== undefined) {
        // Ensure chord <= 2*R without distorting exact 180-degree semicircles!
        var chord = (curX !== null && curZ !== null) ? Math.hypot((rx - curX) / 2, rz - curZ) : 0;
        var absR = Math.abs(arcR);
        var safeR = absR < chord / 2 ? (chord / 2 + 0.001) : absR;
        words.push('R' + b.f(arcR < 0 ? -safeR : safeR, dec));
      }
      if (cmd !== 'G00' && (isFirstFeed || !feedEmitted)) {
        words.push('F' + b.f(feed, 3));
        feedEmitted = true;
      }
      b.blk(words.join(' '));
      curX = rx; curZ = rz;
    }

    for (var sp = 0; sp < subPaths.length; sp++) {
      var sub = subPaths[sp];
      if (!sub.length) continue;
      // Remove consecutive duplicate points
      var clean = [sub[0]];
      for (var ci = 1; ci < sub.length; ci++) {
        var prev = clean[clean.length - 1], cur = sub[ci];
        if (Math.hypot((cur.x - prev.x) / 2, cur.z - prev.z) > 1e-4 || cur.arcR !== undefined) {
          clean.push(cur);
        }
      }
      if (!clean.length) continue;

      // Rapid to start of sub-path
      var p0 = clean[0];
      if (compCode && !compActive && clean.length >= 2) {
        // Establish TNRC cleanly on linear rapid approach
        var rx0 = r3(p0.x, dec), rz0 = r3(p0.z, dec);
        b.blk('G00 ' + compCode + ' X' + b.f(rx0, dec) + ' Z' + b.f(rz0, dec));
        curX = rx0; curZ = rz0; compActive = true;
      } else {
        emitMove('G00', p0.x, p0.z);
      }
      feedEmitted = false;

      // Pre-compute effective tangent setbacks at every interior linear vertex with r > 0
      var n = clean.length;
      var fillets = new Array(n);
      for (var k = 1; k < n - 1; k++) {
        var vk = clean[k];
        if (!(vk.r > 0.02)) continue;
        if (vk.arcR !== undefined || clean[k + 1].arcR !== undefined) continue;
        var a = clean[k - 1], c = clean[k + 1];
        var v1z = vk.z - a.z, v1r = (vk.x - a.x) / 2;
        var v2z = c.z - vk.z, v2r = (c.x - vk.x) / 2;
        var l1 = Math.hypot(v1z, v1r), l2 = Math.hypot(v2z, v2r);
        if (l1 < 0.05 || l2 < 0.05) continue;
        var u1z = v1z / l1, u1r = v1r / l1;
        var u2z = v2z / l2, u2r = v2r / l2;
        var cross = u1z * u2r - u1r * u2z;
        var dot = clamp(u1z * u2z + u1r * u2r, -1, 1);
        var deflect = Math.acos(dot);
        if (Math.abs(cross) < 1e-4 || deflect < 0.03 || deflect > Math.PI - 0.03) continue;
        var tanH = Math.tan(deflect / 2);
        var tWant = vk.r * tanH;
        fillets[k] = { u1z: u1z, u1r: u1r, u2z: u2z, u2r: u2r, l1: l1, l2: l2, tanH: tanH, t: tWant, cw: cross < 0 };
      }
      // Clamp adjacent fillet setbacks on shared edges so T2(k) NEVER crosses T1(k+1)!
      for (var e = 0; e < n - 1; e++) {
        var segLen = Math.hypot(clean[e + 1].z - clean[e].z, (clean[e + 1].x - clean[e].x) / 2);
        var fA = fillets[e], fB = fillets[e + 1];
        var tA = fA ? fA.t : 0, tB = fB ? fB.t : 0;
        if (tA + tB > segLen * 0.92 && (tA + tB) > 1e-6) {
          var ratio = (segLen * 0.92) / (tA + tB);
          if (fA) fA.t *= ratio;
          if (fB) fB.t *= ratio;
        }
      }

      // Emit segments
      for (var m = 1; m < n; m++) {
        var vm = clean[m];
        var fm = fillets[m];
        if (vm.arcR !== undefined) {
          emitMove(b.arc(Boolean(vm.cw)), vm.x, vm.z, vm.arcR, m === 1);
        } else if (fm && fm.t / fm.tanH >= 0.03) {
          var t = fm.t;
          var rEff = t / fm.tanH;
          var t1x = vm.x - 2 * t * fm.u1r, t1z = vm.z - t * fm.u1z;
          var t2x = vm.x + 2 * t * fm.u2r, t2z = vm.z + t * fm.u2z;
          emitMove('G01', t1x, t1z, undefined, m === 1);
          emitMove(b.arc(fm.cw), t2x, t2z, rEff, false);
        } else {
          emitMove('G01', vm.x, vm.z, undefined, m === 1);
        }
      }

      // Cancel TNRC on a linear retract block if active and last sub-path
      if (compActive && opts.retractPt) {
        var rp = opts.retractPt;
        b.blk('G00 G40 X' + b.f(rp.x, dec) + ' Z' + b.f(rp.z, dec));
        curX = r3(rp.x, dec); curZ = r3(rp.z, dec); compActive = false;
      }
    }
    if (compActive) {
      b.blk(b.isKnd ? 'G00 G40 U0.0 W0.0' : 'G00 G40 U0 W0');
    }
  }

  // =========================================================================
  // 3. 通用包络粗切引擎（支持 G75/G74 循环 与 B类宏动态分层/圆弧包络）
  // =========================================================================

  // 3a. 矩形/核心区域直槽粗切 (OD / ID; bladeOff=toolW 表示左刀尖对刀, bladeOff=0 表示球刀/中心对刀)
  function roughRectRadial(b, codeMode, isID, safeX, mouthX, targetX, zRight, zLeft, toolW, peck, retract, feed, bladeOff) {
    if (isID ? (targetX <= mouthX + 0.05) : (targetX >= mouthX - 0.05)) return;
    var bOff = (bladeOff !== undefined) ? bladeOff : toolW;
    var zHi = Math.max(zLeft, zRight - bOff);
    var zLo = Math.min(zHi, zLeft);
    var stepZ = Math.max(0.2, toolW * 0.8);
    if (codeMode === 'MACRO_B') {
      var pkD = Math.max(0.2, peck * 2), rtD = Math.max(0.2, retract * 2);
      b.lines.push('(' + b.sysLabel + ' B类宏 切槽断屑粗切)');
      b.blk('#1=' + b.f(zHi + stepZ) + ' (Z起始基准+1步距)');
      b.blk('#2=' + b.f(zLo) + ' (槽左目标Z)');
      b.blk('#3=' + b.f(stepZ) + ' (Z向步进)');
      b.blk('#4=' + b.f(targetX) + ' (粗切目标X)');
      b.blk('#5=' + b.f(pkD) + ' (每次直径切深)');
      b.lines.push('WHILE[#1 GT #2]DO1 ;');
      b.lines.push('#1=#1-#3 ;');
      b.lines.push('IF[#1 LT #2]THEN #1=#2 ;');
      b.blk('G00 X' + b.f(safeX) + ' Z#1');
      b.lines.push('#6=' + b.f(mouthX) + ' ;');
      b.lines.push('WHILE[' + (isID ? '#6 LT #4' : '#6 GT #4') + ']DO2 ;');
      b.lines.push(isID ? '#6=#6+#5 ;' : '#6=#6-#5 ;');
      b.lines.push(isID ? 'IF[#6 GT #4]THEN #6=#4 ;' : 'IF[#6 LT #4]THEN #6=#4 ;');
      b.blk('G01 X#6 F' + b.f(feed, 3));
      b.lines.push(isID ? ('#7=#6-' + b.f(rtD) + ' ;') : ('#7=#6+' + b.f(rtD) + ' ;'));
      b.blk('G00 X#7');
      b.lines.push('END2 ;');
      b.blk('G00 X' + b.f(safeX));
      b.lines.push('END1 ;');
    } else {
      var pInt = Math.max(1, Math.round(peck * b.scale));
      var qInt = Math.max(1, Math.round(stepZ * b.scale));
      b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zHi));
      b.blk('G75 R' + b.f(retract));
      if (Math.abs(zHi - zLo) < 0.05) {
        b.blk('G75 X' + b.f(targetX) + ' P' + pInt + ' F' + b.f(feed, 3));
      } else {
        b.blk('G75 X' + b.f(targetX) + ' Z' + b.f(zLo) + ' P' + pInt + ' Q' + qInt + ' F' + b.f(feed, 3));
      }
    }
  }

  // 3b. 梯形 / V槽 动态分层粗切 (每层宽度沿左右斜壁自动收窄；bladeOff>0 自动扣除切槽刀宽防右刃过切！)
  function roughTrapezoidRadial(b, codeMode, isID, safeX, mouthX, targetX, zBotR, zBotL, tanR, tanL, toolW, peck, feed, bladeOff) {
    if (isID ? (targetX <= mouthX + 0.05) : (targetX >= mouthX - 0.05)) return;
    var bOff = Math.max(0, Number(bladeOff || 0));
    var stepX = Math.max(0.4, peck * 2);
    if (codeMode === 'MACRO_B') {
      b.lines.push('(' + b.sysLabel + ' B类宏 梯形/V槽 动态分层粗切)');
      b.blk('#1=' + b.f(mouthX) + ' (当前切削层直径)');
      b.blk('#2=' + b.f(targetX) + ' (粗切目标底径)');
      b.blk('#3=' + b.f(stepX) + ' (每层直径切深)');
      b.blk('#4=' + b.f(zBotR - bOff) + ' (槽底右基准Z' + (bOff > 0 ? '已扣刀宽' : '') + ')');
      b.blk('#5=' + b.f(zBotL) + ' (槽底左基准Z)');
      b.lines.push('WHILE[' + (isID ? '#1 LT #2' : '#1 GT #2') + ']DO1 ;');
      b.lines.push(isID ? '#1=#1+#3 ;' : '#1=#1-#3 ;');
      b.lines.push(isID ? 'IF[#1 GT #2]THEN #1=#2 ;' : 'IF[#1 LT #2]THEN #1=#2 ;');
      b.lines.push('#6=' + b.absFn + '[#2-#1]/' + b.div2 + ' ; (距槽底单边高度)');
      b.lines.push('#7=#4+#6*' + b.f(tanR, 4) + ' ; (本层右壁安全Z)');
      b.lines.push('#8=#5-#6*' + b.f(tanL, 4) + ' ; (本层左壁安全Z)');
      b.lines.push('IF[#7 LT #8]THEN #7=#8 ;');
      b.blk('G00 X' + b.f(safeX) + ' Z#7');
      b.blk('G01 X#1 F' + b.f(feed, 3));
      b.blk('G01 Z#8');
      b.blk('G00 X' + b.f(safeX));
      b.lines.push('END1 ;');
    } else {
      var curD = mouthX;
      var guard = 0;
      while ((isID ? curD < targetX - 1e-4 : curD > targetX + 1e-4) && guard++ < 30) {
        curD = isID ? Math.min(targetX, curD + stepX) : Math.max(targetX, curD - stepX);
        var hRem = Math.abs(targetX - curD) / 2;
        var zr = (zBotR - bOff) + hRem * tanR;
        var zl = zBotL - hRem * tanL;
        if (zr < zl) { zr = zl; }
        b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zr));
        b.blk('G01 X' + b.f(curD) + ' F' + b.f(feed, 3));
        if (Math.abs(zr - zl) > 0.05) b.blk('G01 Z' + b.f(zl));
        b.blk('G00 X' + b.f(safeX));
      }
    }
  }

  // 3c. 凹圆弧槽 动态包络分层粗切 (按弦长 SQRT[R^2 - (R-h)^2] 逐层切削，绝不过切圆弧壁！)
  function roughConcaveArcRadial(b, codeMode, isID, safeX, mouthX, targetX, zCenter, R, peck, feed) {
    var totalH = Math.abs(targetX - mouthX) / 2;
    if (totalH < 0.05) return;
    var rSafe = Math.max(R, totalH + 0.1);
    var stepH = Math.max(0.25, peck);
    if (codeMode === 'MACRO_B') {
      b.lines.push('(' + b.sysLabel + ' B类宏 凹圆弧槽 分层弦长包络粗切)');
      b.blk('#1=' + b.f(0) + ' (当前已切径向深度)');
      b.blk('#2=' + b.f(totalH) + ' (粗切总深度)');
      b.blk('#3=' + b.f(stepH) + ' (每层切深)');
      b.blk('#4=' + b.f(rSafe) + ' (圆弧半径R)');
      b.blk('#5=' + b.f(zCenter) + ' (圆弧中心Z)');
      b.lines.push('WHILE[#1 LT #2]DO1 ;');
      b.lines.push('#1=#1+#3 ;');
      b.lines.push('IF[#1 GT #2]THEN #1=#2 ;');
      b.lines.push('#6=#4-#2+#1 ; (当前圆心距)');
      b.lines.push('#7=SQRT[' + b.absFn + '[#4*#4-#6*#6]] ; (本层安全半弦长)');
      b.lines.push('#8=#5+#7 ; (右端点Z)');
      b.lines.push('#9=#5-#7 ; (左端点Z)');
      b.lines.push(isID ? ('#10=' + b.f(mouthX) + '+2.0*#1 ;') : ('#10=' + b.f(mouthX) + '-2.0*#1 ;'));
      b.blk('G00 X' + b.f(safeX) + ' Z#8');
      b.blk('G01 X#10 F' + b.f(feed, 3));
      b.blk('G01 Z#9');
      b.blk('G00 X' + b.f(safeX));
      b.lines.push('END1 ;');
    } else {
      var h = 0, guard = 0;
      while (h < totalH - 1e-4 && guard++ < 30) {
        h = Math.min(totalH, h + stepH);
        var dist = rSafe - totalH + h;
        var halfC = Math.sqrt(Math.max(0, rSafe * rSafe - dist * dist));
        var xLyr = isID ? (mouthX + 2 * h) : (mouthX - 2 * h);
        b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zCenter + halfC));
        b.blk('G01 X' + b.f(xLyr) + ' F' + b.f(feed, 3));
        if (halfC > 0.05) b.blk('G01 Z' + b.f(zCenter - halfC));
        b.blk('G00 X' + b.f(safeX));
      }
    }
  }

  // 3d. 变深包络切槽（适用于凸底弧 wyc13/19、斜底 wyc20、锯齿 wyc25、越程槽 wyc12/15/nkc9）
  function roughProfileFloorRadial(b, codeMode, isID, safeX, mouthX, zStartP, zEndP, floorDiaAtZ, toolW, peck, retract, feed) {
    var zHi = Math.max(zStartP, zEndP), zLo = Math.min(zStartP, zEndP);
    var span = zHi - zLo;
    var stepZ = Math.max(0.5, Math.min(toolW * 0.85, span > 0 ? span / Math.max(1, Math.min(12, Math.ceil(span / Math.max(0.8, toolW * 0.8)))) : 1));
    if (codeMode === 'MACRO_B' && span > 0.2) {
      var dRight = floorDiaAtZ(zHi), dLeft = floorDiaAtZ(zLo), dMid = floorDiaAtZ((zHi + zLo) / 2);
      var isLinear = Math.abs(dMid - (dRight + dLeft) / 2) < 0.08;
      if (isLinear) {
        var pkD = Math.max(0.2, peck * 2), rtD = Math.max(0.2, retract * 2);
        var slope = (dLeft - dRight) / Math.max(0.01, span);
        b.lines.push('(' + b.sysLabel + ' B类宏 斜底包络分层粗切)');
        b.blk('#1=' + b.f(zHi + stepZ) + ' (Z起始基准+1步距)');
        b.blk('#2=' + b.f(zLo) + ' (目标左Z)');
        b.blk('#3=' + b.f(stepZ) + ' (Z步进)');
        b.blk('#5=' + b.f(pkD) + ' (每次直径切深)');
        b.lines.push('WHILE[#1 GT #2]DO1 ;');
        b.lines.push('#1=#1-#3 ;');
        b.lines.push('IF[#1 LT #2]THEN #1=#2 ;');
        b.lines.push('#4=' + b.f(dRight) + '+[' + b.f(zHi) + '-#1]*' + b.f(slope, 5) + ' ; (当前位置底径)');
        b.blk('G00 X' + b.f(safeX) + ' Z#1');
        b.lines.push('#6=' + b.f(mouthX) + ' ;');
        b.lines.push('WHILE[' + (isID ? '#6 LT #4' : '#6 GT #4') + ']DO2 ;');
        b.lines.push(isID ? '#6=#6+#5 ;' : '#6=#6-#5 ;');
        b.lines.push(isID ? 'IF[#6 GT #4]THEN #6=#4 ;' : 'IF[#6 LT #4]THEN #6=#4 ;');
        b.blk('G01 X#6 F' + b.f(feed, 3));
        b.lines.push(isID ? ('#7=#6-' + b.f(rtD) + ' ;') : ('#7=#6+' + b.f(rtD) + ' ;'));
        b.blk('G00 X#7');
        b.lines.push('END2 ;');
        b.blk('G00 X' + b.f(safeX));
        b.lines.push('END1 ;');
        return;
      }
      var crown = Math.max(0, isID ? (dRight - dMid) : (dMid - dRight));
      var pkD2 = Math.max(0.2, peck * 2), rtD2 = Math.max(0.2, retract * 2);
      var zMid = (zHi + zLo) / 2, halfSpan = Math.max(0.1, span / 2);
      b.lines.push('(' + b.sysLabel + ' B类宏 凸底包络断屑粗切)');
      b.blk('#1=' + b.f(zHi + stepZ) + ' (Z起始基准+1步距)');
      b.blk('#2=' + b.f(zLo) + ' (目标左Z)');
      b.blk('#3=' + b.f(stepZ) + ' (Z步进)');
      b.blk('#5=' + b.f(pkD2) + ' (每次直径切深)');
      b.lines.push('WHILE[#1 GT #2]DO1 ;');
      b.lines.push('#1=#1-#3 ;');
      b.lines.push('IF[#1 LT #2]THEN #1=#2 ;');
      b.lines.push('#8=[#1-' + b.f(zMid) + ']/' + b.f(halfSpan) + ' ;');
      b.lines.push('#4=' + b.f(dRight) + (isID ? '-' : '+') + b.f(crown) + '*[1.0-#8*#8] ; (凸弧包络底径)');
      b.blk('G00 X' + b.f(safeX) + ' Z#1');
      b.lines.push('#6=' + b.f(mouthX) + ' ;');
      b.lines.push('WHILE[' + (isID ? '#6 LT #4' : '#6 GT #4') + ']DO2 ;');
      b.lines.push(isID ? '#6=#6+#5 ;' : '#6=#6-#5 ;');
      b.lines.push(isID ? 'IF[#6 GT #4]THEN #6=#4 ;' : 'IF[#6 LT #4]THEN #6=#4 ;');
      b.blk('G01 X#6 F' + b.f(feed, 3));
      b.lines.push(isID ? ('#7=#6-' + b.f(rtD2) + ' ;') : ('#7=#6+' + b.f(rtD2) + ' ;'));
      b.blk('G00 X#7');
      b.lines.push('END2 ;');
      b.blk('G00 X' + b.f(safeX));
      b.lines.push('END1 ;');
      return;
    }

    var pInt = Math.max(1, Math.round(peck * b.scale));
    var nSteps = Math.max(1, Math.min(12, Math.ceil(span / Math.max(0.5, stepZ))));
    b.blk('G75 R' + b.f(retract));
    for (var si = 0; si <= nSteps; si++) {
      var zp = nSteps === 0 ? zHi : (zHi - span * (si / nSteps));
      var flX = floorDiaAtZ(zp);
      if (isID ? (flX <= mouthX + 0.05) : (flX >= mouthX - 0.05)) continue;
      b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zp));
      b.blk('G75 X' + b.f(flX) + ' P' + pInt + ' F' + b.f(feed, 3));
    }
  }

  // 3e. 端面直槽粗切 (G74 / B类宏; bladeOff=toolW 表示外刀尖对刀, bladeOff=0 表示球刀中心对刀)
  function roughRectFace(b, codeMode, xOuter, xInner, depthZ, toolW, peck, retract, feed, bladeOff) {
    if (depthZ < 0.05 || xOuter < xInner) return;
    var bOff = (bladeOff !== undefined) ? bladeOff : toolW;
    var xStart = xOuter;
    var xEnd = Math.min(xStart, xInner + 2 * bOff);
    var stepX = Math.max(0.4, toolW * 1.6);
    if (codeMode === 'MACRO_B') {
      b.lines.push('(' + b.sysLabel + ' B类宏 端面槽断屑粗切)');
      b.blk('#1=' + b.f(xStart + stepX) + ' (径向起始X+1步距)');
      b.blk('#2=' + b.f(xEnd) + ' (目标内环X)');
      b.blk('#3=' + b.f(stepX) + ' (X向直径步进)');
      b.blk('#4=' + b.f(depthZ) + ' (粗切目标深度)');
      b.blk('#5=' + b.f(peck) + ' (每次Z切深)');
      b.lines.push('WHILE[#1 GT #2]DO1 ;');
      b.lines.push('#1=#1-#3 ;');
      b.lines.push('IF[#1 LT #2]THEN #1=#2 ;');
      b.blk('G00 X#1 Z2.0');
      b.lines.push('#6=' + b.f(0) + ' ;');
      b.lines.push('WHILE[#6 LT #4]DO2 ;');
      b.lines.push('#6=#6+#5 ;');
      b.lines.push('IF[#6 GT #4]THEN #6=#4 ;');
      b.lines.push('#7=-#6 ;');
      b.blk('G01 Z#7 F' + b.f(feed, 3));
      b.lines.push('#8=#7+' + b.f(retract) + ' ;');
      b.blk('G00 Z#8');
      b.lines.push('END2 ;');
      b.blk('G00 Z2.0');
      b.lines.push('END1 ;');
    } else {
      // GSK980TDc G74 P is DIAMETER increment; KND K1000T-Ci G74 P is RADIUS increment (Manual P157)!
      var pVal = b.isKnd
        ? Math.max(1, Math.round((stepX / 2) * b.scale))
        : Math.max(1, Math.round(stepX * b.scale));
      var qZ = Math.max(1, Math.round(peck * b.scale));
      b.blk('G00 X' + b.f(xStart) + ' Z2.0');
      b.blk('G74 R' + b.f(retract));
      if (Math.abs(xStart - xEnd) < 0.05) {
        b.blk('G74 Z-' + b.f(depthZ) + ' Q' + qZ + ' F' + b.f(feed, 3));
      } else {
        b.blk('G74 X' + b.f(xEnd) + ' Z-' + b.f(depthZ) + ' P' + pVal + ' Q' + qZ + ' F' + b.f(feed, 3));
      }
    }
  }

  // 3f. 端面梯形 / V槽 动态分层粗切 (bladeOff>0 自动加 2*bladeOff 保护内壁防内刃过切！)
  function roughTrapezoidFace(b, codeMode, xBotOut, xBotIn, depthZ, tanOut, tanIn, peck, feed, bladeOff) {
    if (depthZ < 0.05) return;
    var bOff = Math.max(0, Number(bladeOff || 0));
    var stepZ = Math.max(0.25, peck);
    if (codeMode === 'MACRO_B') {
      b.lines.push('(' + b.sysLabel + ' B类宏 端面梯形/V槽 动态分层粗切)');
      b.blk('#1=' + b.f(0) + ' (当前已切Z深度)');
      b.blk('#2=' + b.f(depthZ) + ' (粗切目标深度)');
      b.blk('#3=' + b.f(stepZ) + ' (每层Z切深)');
      b.lines.push('WHILE[#1 LT #2]DO1 ;');
      b.lines.push('#1=#1+#3 ;');
      b.lines.push('IF[#1 GT #2]THEN #1=#2 ;');
      b.lines.push('#4=#2-#1 ; (距槽底剩余深)');
      b.lines.push('#5=' + b.f(xBotOut) + '+2.0*#4*' + b.f(tanOut, 4) + ' ; (本层外径X)');
      b.lines.push('#6=' + b.f(xBotIn + 2 * bOff) + '-2.0*#4*' + b.f(tanIn, 4) + ' ; (本层内径X)');
      b.lines.push('IF[#6 GT #5]THEN #6=#5 ;');
      b.lines.push('#7=-#1 ;');
      b.blk('G00 X#5 Z2.0');
      b.blk('G01 Z#7 F' + b.f(feed, 3));
      b.blk('G01 X#6');
      b.blk('G00 Z2.0');
      b.lines.push('END1 ;');
    } else {
      var z = 0, guard = 0;
      while (z < depthZ - 1e-4 && guard++ < 30) {
        z = Math.min(depthZ, z + stepZ);
        var rem = depthZ - z;
        var xo = xBotOut + 2 * rem * tanOut;
        var xi = Math.min(xo, Math.max(0, (xBotIn + 2 * bOff) - 2 * rem * tanIn));
        b.blk('G00 X' + b.f(xo) + ' Z2.0');
        b.blk('G01 Z-' + b.f(z) + ' F' + b.f(feed, 3));
        if (xo - xi > 0.05) b.blk('G01 X' + b.f(xi));
        b.blk('G00 Z2.0');
      }
    }
  }

  // 3g. 端面圆弧 / 中心球窝 分层弦长包络粗切 (dmc5 / dmc7; 支持 zOffset 起始深度偏移)
  function roughArcFace(b, codeMode, centerD, depthZ, R, isCenterBowl, peck, feed, zOffset) {
    if (depthZ < 0.05) return;
    var zOff = Math.max(0, Number(zOffset || 0));
    var rSafe = Math.max(R, depthZ + 0.05);
    var stepZ = Math.max(0.25, peck);
    if (codeMode === 'MACRO_B') {
      b.lines.push('(' + b.sysLabel + ' B类宏 ' + (isCenterBowl ? '中心球窝' : '端面圆弧') + '分层包络粗切)');
      b.blk('#1=' + b.f(0) + ' (当前圆弧层深)');
      b.blk('#2=' + b.f(depthZ) + ' (圆弧段目标深)');
      b.blk('#3=' + b.f(stepZ) + ' (每层Z切深)');
      b.blk('#4=' + b.f(rSafe) + ' (圆弧半径R)');
      b.lines.push('WHILE[#1 LT #2]DO1 ;');
      b.lines.push('#1=#1+#3 ;');
      b.lines.push('IF[#1 GT #2]THEN #1=#2 ;');
      b.lines.push('#5=#4-#2+#1 ;');
      b.lines.push('#6=SQRT[' + b.absFn + '[#4*#4-#5*#5]] ; (本层半弦宽)');
      b.lines.push('#7=' + b.f(centerD) + '+2.0*#6 ; (外侧X)');
      b.lines.push(isCenterBowl ? ('#8=' + b.f(0) + ' ; (中心X0)') : ('#8=' + b.f(centerD) + '-2.0*#6 ; (内侧X)'));
      b.lines.push(zOff > 0 ? ('#9=-[' + b.f(zOff) + '+#1] ;') : '#9=-#1 ;');
      b.blk('G00 X#7 Z2.0');
      b.blk('G01 Z#9 F' + b.f(feed, 3));
      b.blk('G01 X#8');
      b.blk('G00 Z2.0');
      b.lines.push('END1 ;');
    } else {
      var z = 0, guard = 0;
      while (z < depthZ - 1e-4 && guard++ < 30) {
        z = Math.min(depthZ, z + stepZ);
        var dist = rSafe - depthZ + z;
        var halfC = Math.sqrt(Math.max(0, rSafe * rSafe - dist * dist));
        var xo = centerD + 2 * halfC;
        var xi = isCenterBowl ? 0 : Math.max(0, centerD - 2 * halfC);
        b.blk('G00 X' + b.f(xo) + ' Z2.0');
        b.blk('G01 Z-' + b.f(zOff + z) + ' F' + b.f(feed, 3));
        if (xo - xi > 0.05) b.blk('G01 X' + b.f(xi));
        b.blk('G00 Z2.0');
      }
    }
  }

  // =========================================================================
  // 4. 全部 44 种槽型专属默认参数与字段定义
  // =========================================================================
  var GROOVE_PRESETS = {
    // --- 外圆槽 1~25 ---
    wyc1:  { large: '50', small: '38', zStart: '18', width: '8', rTop: '1.5', R: '1.0' },
    wyc2:  { large: '50', small: '38', zStart: '18', width: '8', wallL: '45', chamLen: '1.5', R: '1.0', count: '1', pitch: '18' },
    wyc3:  { large: '50', small: '38', zStart: '18', width: '6', wallL: '20', rTop: '1.2', R: '1.0' },
    wyc4:  { large: '50', small: '38', zStart: '14', width: '5', wallL: '18', rTop: '1.0', R: '0.8', count: '2', pitch: '16' },
    wyc5:  { large: '50', small: '34', zStart: '18', wallL: '60', R: '2.0', rTop: '1.2' },
    wyc6:  { large: '50', small: '36', zStart: '14', wallL: '60', R: '1.5', rTop: '1.0', count: '2', pitch: '16' },
    wyc7:  { large: '54', small: '36', zStart: '18', width: '8', wallR: '28', wallL: '12', rTop: '1.5', R: '1.2' },
    wyc8:  { large: '50', small: '38', zStart: '18', R: '10', rTop: '1.2' },
    wyc9:  { large: '50', small: '40', zStart: '14', R: '8', rTop: '1.0', count: '2', pitch: '18' },
    wyc10: { large: '44', large2: '54', small: '32', zStart: '16', width: '7', wallR: '24', wallL: '14', rTop: '1.2', R: '1.0' },
    wyc11: { large: '44', large2: '54', small: '32', zStart: '18', wallR: '30', wallL: '20', R: '2.0', rTop: '1.2' },
    wyc12: { large: '40', large2: '56', small: '37.5', zStart: '22', width: '6', R: '2.5', peck: '0.8' },
    wyc13: { large: '56', small: '36', zStart: '16', width: '12', wallL: '20', R: '16', rTop: '1.5' },
    wyc14: { large: '50', small: '34', zStart: '14', width: '12', R: '4.5', rTop: '1.2' },
    wyc15: { large: '40', large2: '56', small: '37.5', zStart: '22', width: '6', axialUnder: '0.8', R: '2.5', peck: '0.8' },
    wyc16: { large: '50', small: '38', zStart: '14', R: '10', rTop: '1.2', chamLen: '2.0' },
    wyc17: { large: '44', large2: '54', small: '32', zStart: '16', R: '14', rTop: '1.2' },
    wyc18: { large: '50', small: '36', zStart: '0', width: '24', R: '13.786', rTop: '1.0' },
    wyc19: { large: '50', small: '34', midDia: '42', zStart: '8', width: '20', rTop: '1.0' },
    wyc20: { large: '50', small: '34', small2: '42', zStart: '10', width: '16', R: '1.2' },
    wyc21: { large: '46', large2: '54', midDia: '40', small: '32', zStart: '12', width: '7', outerWidth: '14', wallL: '30', R: '1.0' },
    wyc22: { large: '48', large2: '56', midDia: '40', small: '32', zStart: '12', width: '7', outerWidth: '14', wallR: '28', wallL: '28', R: '1.0' },
    wyc23: { large: '54', small: '34', zStart: '16', width: '6', wallL: '26', rTop: '3.2', R: '1.5' },
    wyc24: { large: '50', small: '34', zStart: '0', width: '10', R: '4.0' },
    wyc25: { large: '50', small: '38', zStart: '8', pitch: '9', wallR: '6', wallL: '42', R: '0.8', count: '3' },
    // --- 内孔槽 1~9 ---
    nkc1:  { large: '50', small: '38', zStart: '18', width: '8', rTop: '1.2', R: '1.0', count: '1', pitch: '16' },
    nkc2:  { large: '50', small: '38', zStart: '18', width: '8', wallL: '45', chamLen: '1.5', R: '1.0', count: '1', pitch: '16' },
    nkc3:  { large: '50', small: '38', zStart: '18', width: '6', wallL: '20', rTop: '1.2', R: '1.0' },
    nkc4:  { large: '50', small: '38', zStart: '14', width: '5', wallL: '18', rTop: '1.0', R: '0.8', count: '2', pitch: '16' },
    nkc5:  { large: '50', small: '34', zStart: '18', wallL: '60', R: '2.0', rTop: '1.0' },
    nkc6:  { large: '50', small: '36', zStart: '14', wallL: '60', R: '1.5', rTop: '1.0', count: '2', pitch: '16' },
    nkc7:  { large: '54', small: '36', zStart: '18', width: '8', wallR: '28', wallL: '12', rTop: '1.2', R: '1.0' },
    nkc8:  { large: '50', small: '38', zStart: '18', R: '10', rTop: '1.2' },
    nkc9:  { large: '39', small: '36', zStart: '22', width: '6', R: '2.5', peck: '0.8' },
    // --- 端面槽 1~10 ---
    dmc1:  { large: '60', small: '40', depth: '8', rTop: '1.2', R: '1.0', count: '1', pitch: '16' },
    dmc2:  { large: '60', small: '40', depth: '8', wallL: '45', chamLen: '1.5', R: '1.0', count: '1', pitch: '16' },
    dmc3:  { large: '62', small: '36', depth: '8', wallL: '16', rTop: '1.2', R: '1.0' },
    dmc4:  { large: '60', small: '38', depth: '8', R: '1.8', rTop: '1.0' },
    dmc5:  { large: '58', small: '42', depth: '4', R: '4.0', rTop: '1.0' },
    dmc6:  { large: '66', small: '36', depth: '9', wallR: '24', wallL: '10', rTop: '1.2', R: '1.0' },
    dmc7:  { large: '40', small: '0', depth: '10', R: '25', rTop: '1.5' },
    dmc8:  { large: '58', small: '42', depth: '8', wallL: '16', R: '1.0', rTop: '0.6' },
    dmc9:  { large: '58', small: '42', depth: '8', wallR: '20', wallL: '12', R: '1.5', rTop: '0.8' },
    dmc10: { large: '66', midDia: '48', small: '34', depth: '10', depth2: '5', wallR: '14', wallL: '10', R: '1.0' }
  };

  function grooveDefaults(page) {
    var r = GROOVE_BY_ID[page], tags = r ? r.tags : '';
    var preset = GROOVE_PRESETS[page] || {};
    return Object.assign({
      large: '50', large2: '54', midDia: '42', small: '38', small2: '42',
      zStart: '18', width: '8', outerWidth: '14', depth: '8', depth2: '4',
      axialUnder: '0.8', wallL: '15', wallR: '15', chamLen: '1.5',
      rTop: '1.2', R: '1.0', toolWidth: '2.5', peck: '1.5', retract: '0.5',
      feed: '0.08', finishFeed: '0.05', finishAllow: '0.2', rpm: '600',
      count: '1', pitch: '16', mode: 'abs', comp: '0',
      codeMode: 'CYCLE', toolNose: '0.4', dynamic: '1', roughFinish: '1',
      ballCenter: has(tags, '球刀') ? '1' : '0', cutTool: 'cut'
    }, preset);
  }

  function grooveFields(page) {
    var pr = GROOVE_PRESETS[page] || {};
    var r = GROOVE_BY_ID[page];
    var isFace = r && r.kind === 'face';
    var f = [];
    if (page === 'dmc7') {
      f.push({ key: 'large', label: '球窝口径 D', unit: 'mm' });
      f.push({ key: 'depth', label: '球窝深度 Z', unit: 'mm' });
      f.push({ key: 'R', label: '球面半径 R', unit: 'mm' });
      f.push({ key: 'rTop', label: '槽口圆角 Ra', unit: 'mm' });
    } else if (isFace) {
      f.push({ key: 'large', label: page === 'dmc10' ? '外大径 D1' : '外环大径 D', unit: 'mm' });
      if ('midDia' in pr) f.push({ key: 'midDia', label: '台阶中径 Dm', unit: 'mm' });
      f.push({ key: 'small', label: '内环小径 d', unit: 'mm' });
      f.push({ key: 'depth', label: page === 'dmc10' ? '外槽深长1' : '槽深 Z', unit: 'mm' });
      if ('depth2' in pr) f.push({ key: 'depth2', label: '内台阶深长2', unit: 'mm' });
      if ('wallR' in pr) {
        f.push({ key: 'wallR', label: '外侧壁角 a', unit: '°' });
        f.push({ key: 'wallL', label: '内侧壁角 b', unit: '°' });
      } else if ('wallL' in pr) {
        f.push({ key: 'wallL', label: page === 'dmc2' ? '槽口倒角°' : (page === 'dmc8' ? '燕尾内扣角' : '斜壁角'), unit: '°' });
      }
      if ('chamLen' in pr) f.push({ key: 'chamLen', label: '倒角长', unit: 'mm' });
      if ('rTop' in pr) f.push({ key: 'rTop', label: '槽口前 R', unit: 'mm' });
      if ('R' in pr) f.push({ key: 'R', label: page === 'dmc5' ? '槽底大弧 R' : '槽底后 R', unit: 'mm' });
      if ('count' in pr) { f.push({ key: 'count', label: '环槽数', unit: '个' }); f.push({ key: 'pitch', label: '径向节距', unit: 'mm' }); }
    } else {
      f.push({ key: 'large', label: ('large2' in pr) ? '右大径 D1' : (page === 'nkc9' ? '越程大径 D' : '大径 D'), unit: 'mm' });
      if ('large2' in pr) f.push({ key: 'large2', label: '左大径 D2', unit: 'mm' });
      if ('midDia' in pr) f.push({ key: 'midDia', label: page === 'wyc19' ? '鼓顶中径 Dm' : '台阶中径 Dm', unit: 'mm' });
      f.push({ key: 'small', label: ('small2' in pr) ? '右端底径 d1' : (page === 'nkc9' ? '孔径 d' : '小径 d'), unit: 'mm' });
      if ('small2' in pr) f.push({ key: 'small2', label: '左端底径 d2', unit: 'mm' });
      if ('zStart' in pr && page !== 'wyc18') f.push({ key: 'zStart', label: page === 'wyc12' || page === 'wyc15' || page === 'nkc9' ? '台阶/孔底Z' : '长度(距Z0)', unit: 'mm' });
      if ('width' in pr) f.push({ key: 'width', label: page === 'wyc18' ? '束腰全长' : (page === 'wyc20' ? '斜底长度' : '槽底宽 W'), unit: 'mm' });
      if ('outerWidth' in pr) f.push({ key: 'outerWidth', label: '上层台阶宽', unit: 'mm' });
      if ('axialUnder' in pr) f.push({ key: 'axialUnder', label: '端面清根深', unit: 'mm' });
      if ('wallR' in pr && 'wallL' in pr) {
        f.push({ key: 'wallR', label: page === 'wyc25' ? '陡壁角' : '右侧角', unit: '°' });
        f.push({ key: 'wallL', label: page === 'wyc25' ? '缓坡角' : '左侧角', unit: '°' });
      } else if ('wallL' in pr) {
        var wLbl = (page === 'wyc5' || page === 'wyc6' || page === 'nkc5' || page === 'nkc6') ? 'V槽全角' : (page === 'wyc2' || page === 'nkc2' ? '倒角角度' : '斜壁角');
        f.push({ key: 'wallL', label: wLbl, unit: '°' });
      }
      if ('chamLen' in pr) f.push({ key: 'chamLen', label: page === 'wyc16' ? '端面倒角 C' : '倒角长', unit: 'mm' });
      if ('rTop' in pr) f.push({ key: 'rTop', label: '槽口上 R', unit: 'mm' });
      if ('R' in pr) f.push({ key: 'R', label: (page === 'wyc8' || page === 'wyc9' || page === 'wyc16' || page === 'wyc17' || page === 'wyc18' || page === 'nkc8') ? '大圆弧 R' : (page === 'wyc13' ? '凸底弧 R' : '下R / 弧R'), unit: 'mm' });
      if ('count' in pr) { f.push({ key: 'count', label: '槽/齿数', unit: '个' }); f.push({ key: 'pitch', label: '间距/节距', unit: 'mm' }); }
    }
    f.push({ key: 'toolWidth', label: '切槽刀宽', unit: 'mm' });
    f.push({ key: 'peck', label: '每层切深', unit: 'mm' });
    f.push({ key: 'finishAllow', label: '精车留量', unit: 'mm' });
    f.push({ key: 'feed', label: '粗车进给', unit: 'mm/r' });
    f.push({ key: 'finishFeed', label: '精车进给', unit: 'mm/r' });
    f.push({ key: 'rpm', label: '转速 S', unit: 'r/min' });
    return f.map(function (x) { return Object.assign({ type: 'number' }, x); });
  }

  function grooveOptions(page) {
    var r = GROOVE_BY_ID[page];
    var isFace = r && r.kind === 'face';
    return [
      { key: 'codeMode', label: '编程方式', options: [['CYCLE', isFace ? 'G74 端面循环' : 'G75 切槽循环'], ['MACRO_B', 'B 类宏程序 (WHILE)']] },
      { key: 'roughFinish', label: '粗精车模式', options: [['1', '粗切+精确轮廓精车'], ['0', '仅精车轮廓']] },
      { key: 'mode', label: '坐标模式', options: [['abs', '绝对 X/Z'], ['rel', '相对 U/W']] },
      { key: 'comp', label: '刀尖半径补偿', options: [['0', '关闭'], ['1', isFace ? 'G41 补偿' : (r && r.kind === 'id' ? 'G41 补偿' : 'G42 补偿')]] }
    ];
  }

  // =========================================================================
  // 5. 全部 44 种编号槽专属几何与刀路生成器
  // =========================================================================
  function genSpecialGroove(page, params, cfg) {
    var route = GROOVE_BY_ID[page];
    if (!route) return { code: '', messages: ['未知槽专题页：' + page] };
    var p = Object.assign(grooveDefaults(page), params || {});
    var isFace = route.kind === 'face', isID = route.kind === 'id';
    var D = num(p.large, 50), d = num(p.small, 38);
    if (page === 'dmc7') {
      if (!(D > 2)) return { code: '', messages: ['球窝口径必须大于 2mm'] };
      d = 0;
    } else if (!(D > d) || d <= 0) {
      return { code: '', messages: ['大径必须大于小径，且小径必须大于 0'] };
    }

    var prMeta = GROOVE_PRESETS[page] || {};
    var D2 = ('large2' in prMeta) ? Math.max(d + 1, num(p.large2, D)) : D;
    var midD = num(p.midDia, (D + d) / 2);
    var d2 = ('small2' in prMeta) ? num(p.small2, d) : d;
    var toolW = Math.max(0.2, num(p.toolWidth, 2.5));
    var R = Math.max(0, num(p.R, 1.0));
    var rTop = Math.max(0, num(p.rTop, 1.0));
    var wallL = clamp(num(p.wallL, 15), 0, 75);
    var wallR = clamp(num(p.wallR, wallL), 0, 75);
    var chamLen = Math.max(0.2, num(p.chamLen, 1.5));
    var zStart = Math.max(0, num(p.zStart, 18));
    var width = Math.max(0.5, num(p.width, 8));
    var outerW = Math.max(width + 2, num(p.outerWidth, width + 6));
    var depth = Math.max(0.5, num(p.depth, 8));
    var depth2 = clamp(num(p.depth2, depth * 0.5), 0.3, depth - 0.3);
    var axialUnder = clamp(num(p.axialUnder, 0.8), 0.1, 4);
    var peck = Math.max(0.15, num(p.peck, 1.5));
    var retract = Math.max(0.1, num(p.retract, 0.5));
    var feed = Math.max(0.01, num(p.feed, 0.08));
    var finFeed = Math.max(0.01, num(p.finishFeed, 0.05));
    var allow = Math.max(0, num(p.finishAllow, 0.2));
    var rpm = Math.max(50, Math.round(num(p.rpm, 600)));
    var count = Math.max(1, Math.min(20, parseInt(p.count || '1', 10) || 1));
    var pitch = Math.max(1, num(p.pitch, 16));

    var isFlatRadial = ['wyc1','wyc2','wyc3','wyc4','wyc7','wyc10','wyc14','wyc21','wyc22','wyc23','nkc1','nkc2','nkc3','nkc4','nkc7'].indexOf(page) !== -1;
    var isFlatFace = ['dmc1','dmc2','dmc3','dmc6','dmc10'].indexOf(page) !== -1;

    // Narrow-groove toolWidth guard for flat-blade grooves
    if (isFlatRadial && width < toolW - 1e-6) {
      return { code: '', messages: ['槽底宽 (' + fmt(width) + 'mm) 不能小于切槽刀宽 (' + fmt(toolW) + 'mm)'] };
    }
    if (isFlatFace && (D - d) / 2 < toolW - 1e-6) {
      return { code: '', messages: ['端面槽单边宽度 (D-d)/2 (' + fmt((D - d) / 2) + 'mm) 不能小于端面刀宽 (' + fmt(toolW) + 'mm)'] };
    }

    var codeMode = p.codeMode === 'MACRO_B' ? 'MACRO_B' : 'CYCLE';
    var doRough = p.roughFinish !== '0';

    var maxD = Math.max(D, D2);
    var homeX = maxD + 50;
    var b = makeB(cfg, route.title + ' ' + (codeMode === 'MACRO_B' ? 'B类宏' : (isFace ? 'G74' : 'G75')));
    // TNRC direction:
    // - GSK980TDc: front turret flips G41 <-> G42
    // - KND K1000T-Ci (Manual P181 Note 1): ALWAYS program G41/G42 as rear-turret regardless of front/rear turret!
    function compFor(reversed) {
      if (p.comp !== '1') return '';
      var useG41 = isID;
      if (!b.isKnd && b.turret === 'front') useG41 = !useG41;
      if (reversed) useG41 = !useG41;
      return useG41 ? 'G41' : 'G42';
    }
    var profOpts = { mode: p.mode === 'rel' ? 'rel' : 'abs', compCode: compFor(false) };
    var profOptsRev = { mode: p.mode === 'rel' ? 'rel' : 'abs', compCode: compFor(true) };

    head(b, rpm, homeX);
    b.lines.push('(槽型：' + route.title + ' | ' + route.tags + ')');
    b.lines.push('(方式：' + (codeMode === 'MACRO_B' ? 'B类宏包络粗切+精确轮廓精车' : (isFace ? 'G74' : 'G75') + '粗切+精确轮廓精车') + ')');
    if (isFlatRadial) {
      b.lines.push('(对刀：切槽刀左刀尖对刀 刀宽W=' + fmt(toolW) + 'mm；两刀向下精车已自动补偿刀宽)');
    } else if (isFlatFace) {
      b.lines.push('(对刀：端面槽刀外刀尖对刀 刀宽W=' + fmt(toolW) + 'mm；两刀向底精车已自动补偿刀宽)');
    } else {
      b.lines.push('(对刀：圆弧/球刀或尖刀中心对刀；轮廓按图纸理论尺寸输出)');
    }

    // 2-pass downward radial finishing for flat-blade OD/ID grooves (Pass1: right wall -toolW, Pass2: left wall 0)
    function emitRadial2Pass(rightPts, leftPts) {
      var rShift = rightPts.map(function (pt) { return Object.assign({}, pt, { z: pt.z - toolW }); });
      var rRet = rShift[rShift.length - 1];
      emitProfile(b, rShift, finFeed, Object.assign({}, profOpts, { retractPt: { x: rRet.x, z: rRet.z } }));
      var lRet = leftPts[leftPts.length - 1];
      emitProfile(b, leftPts, finFeed, Object.assign({}, profOptsRev, { retractPt: { x: lRet.x, z: lRet.z } }));
    }
    // 2-pass inward face finishing for flat-blade face grooves (Pass1: outer wall 0, Pass2: inner wall +2*toolW)
    function emitFace2Pass(outerPts, innerPts) {
      var oRet = outerPts[outerPts.length - 1];
      emitProfile(b, outerPts, finFeed, Object.assign({}, profOpts, { retractPt: { x: oRet.x, z: oRet.z } }));
      var iShift = innerPts.map(function (pt) { return Object.assign({}, pt, { x: pt.x + 2 * toolW }); });
      var iRet = iShift[iShift.length - 1];
      emitProfile(b, iShift, finFeed, Object.assign({}, profOptsRev, { retractPt: { x: iRet.x, z: iRet.z } }));
    }

    // Helpers for OD / ID
    var topD = isID ? d : D;
    var botD = isID ? D : d;
    var signIn = isID ? 1 : -1; // +1 cuts outward (ID), -1 cuts inward (OD)
    var safeX = isID ? Math.max(1, d - 2.5) : (maxD + 2.5);
    var roughBot = isID ? Math.max(topD + 0.2, botD - 2 * allow) : Math.min(topD - 0.2, botD + 2 * allow);
    // Exact corner-fillet tangent inset so roughing never gouges bottom corner fillet R!
    function filInset(rVal, tanWall, span) {
      if (!(span > 0.2)) return 0;
      var t = Math.max(0, rVal) * Math.tan((Math.PI / 2 - Math.atan(Math.max(0, tanWall))) / 2) + allow;
      return Math.min(span * 0.42, t);
    }

    // =======================================================================
    // A. 外圆槽 wyc1~25 & 内孔槽 nkc1~9
    // =======================================================================
    if (!isFace) {
      var hRad = Math.abs(D - d) / 2;

      // 1) wyc1 / nkc1: 矩形直壁槽 + 上R/下R（切槽刀左刀尖对刀：两刀向下精车）
      if (page === 'wyc1' || page === 'nkc1') {
        var ins1 = filInset(R, 0, width);
        var lead1 = Math.max(2.0, rTop + 1.5);
        for (var i1 = 0; i1 < count; i1++) {
          var zR1 = -(zStart + i1 * pitch), zL1 = zR1 - width;
          var zMid1 = (zR1 - toolW + zL1) / 2;
          b.lines.push('(--- ' + route.title + ' #' + (i1 + 1) + ' Z=' + fmt(zR1) + '~' + fmt(zL1) + ' ---)');
          if (doRough) roughRectRadial(b, codeMode, isID, safeX, topD, roughBot, zR1 - ins1, zL1 + ins1, toolW, peck, retract, feed, toolW);
          emitRadial2Pass([
            { x: safeX, z: zR1 + lead1, rapid: true },
            { x: topD, z: zR1 + lead1 },
            { x: topD, z: zR1, r: rTop },
            { x: botD, z: zR1, r: R },
            { x: botD, z: zMid1 + toolW },
            { x: safeX, z: zMid1 + toolW, rapid: true }
          ], [
            { x: safeX, z: zL1 - lead1, rapid: true },
            { x: topD, z: zL1 - lead1 },
            { x: topD, z: zL1, r: rTop },
            { x: botD, z: zL1, r: R },
            { x: botD, z: zMid1 },
            { x: safeX, z: zMid1, rapid: true }
          ]);
        }
      }

      // 2) wyc2 / nkc2: 矩形槽 + 槽口斜倒角 + 下R（两刀向下精车）
      else if (page === 'wyc2' || page === 'nkc2') {
        var chAng = clamp(wallL || 45, 5, 75);
        var chH = Math.min(hRad * 0.6, chamLen * Math.tan(deg2rad(chAng)));
        var chX = topD + signIn * 2 * chH;
        var ins2 = filInset(R, 0, width);
        for (var i2 = 0; i2 < count; i2++) {
          var zR2 = -(zStart + i2 * pitch), zL2 = zR2 - width;
          var zMid2 = (zR2 - toolW + zL2) / 2;
          b.lines.push('(--- ' + route.title + ' #' + (i2 + 1) + ' 槽口倒角 ' + fmt(chAng) + '° ---)');
          if (doRough) roughRectRadial(b, codeMode, isID, safeX, topD, roughBot, zR2 - ins2, zL2 + ins2, toolW, peck, retract, feed, toolW);
          emitRadial2Pass([
            { x: safeX, z: zR2 + chamLen + 1.5, rapid: true },
            { x: topD, z: zR2 + chamLen + 1.5 },
            { x: topD, z: zR2 + chamLen },
            { x: chX, z: zR2 },
            { x: botD, z: zR2, r: R },
            { x: botD, z: zMid2 + toolW },
            { x: safeX, z: zMid2 + toolW, rapid: true }
          ], [
            { x: safeX, z: zL2 - chamLen - 1.5, rapid: true },
            { x: topD, z: zL2 - chamLen - 1.5 },
            { x: topD, z: zL2 - chamLen },
            { x: chX, z: zL2 },
            { x: botD, z: zL2, r: R },
            { x: botD, z: zMid2 },
            { x: safeX, z: zMid2, rapid: true }
          ]);
        }
      }

      // 3) wyc3 / wyc4 / wyc23 / nkc3 / nkc4: 对称梯形槽（两刀向下精车，自动扣刀宽）
      else if (page === 'wyc3' || page === 'wyc4' || page === 'wyc23' || page === 'nkc3' || page === 'nkc4') {
        var tanA = Math.tan(deg2rad(wallL));
        var flare = hRad * tanA;
        var lead3 = Math.max(2.0, rTop + 1.5);
        var ins3 = filInset(R, tanA, width);
        for (var i3 = 0; i3 < count; i3++) {
          var zR3 = -(zStart + i3 * pitch), zL3 = zR3 - width;
          var zMid3 = (zR3 - toolW + zL3) / 2;
          b.lines.push('(--- ' + route.title + ' #' + (i3 + 1) + ' 对称梯形 斜角' + fmt(wallL) + '° ---)');
          if (doRough) roughTrapezoidRadial(b, codeMode, isID, safeX, topD, roughBot, zR3 - ins3, zL3 + ins3, tanA, tanA, toolW, peck, feed, toolW);
          emitRadial2Pass([
            { x: safeX, z: zR3 + flare + lead3, rapid: true },
            { x: topD, z: zR3 + flare + lead3 },
            { x: topD, z: zR3 + flare, r: rTop },
            { x: botD, z: zR3, r: R },
            { x: botD, z: zMid3 + toolW },
            { x: safeX, z: zMid3 + toolW, rapid: true }
          ], [
            { x: safeX, z: zL3 - flare - lead3, rapid: true },
            { x: topD, z: zL3 - flare - lead3 },
            { x: topD, z: zL3 - flare, r: rTop },
            { x: botD, z: zL3, r: R },
            { x: botD, z: zMid3 },
            { x: safeX, z: zMid3, rapid: true }
          ]);
        }
      }

      // 4) wyc5 / wyc6 / nkc5 / nkc6: V形圆弧底槽（及多V槽）
      else if (page === 'wyc5' || page === 'wyc6' || page === 'nkc5' || page === 'nkc6') {
        var haV = clamp(wallL / 2, 5, 65);
        var tanV = Math.tan(deg2rad(haV)), sinV = Math.sin(deg2rad(haV)), cosV = Math.cos(deg2rad(haV));
        var rBotV = clamp(R, 0.2, Math.max(0.3, hRad * 0.7));
        // Circle tangent to both V-flanks with bottommost radius at botD/2
        var rTanV = botD / 2 - signIn * rBotV * (1 - sinV);
        var dzTanV = rBotV * cosV;
        var drFlankV = Math.abs(topD / 2 - rTanV);
        var dzTopV = dzTanV + drFlankV * tanV;
        var leadV = Math.min(2, rTop + 1);
        for (var i5 = 0; i5 < count; i5++) {
          var zC5 = -(zStart + i5 * pitch);
          b.lines.push('(--- ' + route.title + ' #' + (i5 + 1) + ' V槽全角' + fmt(haV * 2) + '° 底弧R' + fmt(rBotV) + ' ---)');
          if (doRough) roughTrapezoidRadial(b, codeMode, isID, safeX, topD, roughBot, zC5, zC5, tanV, tanV, toolW, peck, feed);
          emitProfile(b, [
            { x: safeX, z: zC5 + dzTopV + leadV, rapid: true },
            { x: topD, z: zC5 + dzTopV + leadV },
            { x: topD, z: zC5 + dzTopV, r: rTop },
            { x: rTanV * 2, z: zC5 + dzTanV },
            { x: rTanV * 2, z: zC5 - dzTanV, arcR: rBotV, cw: !isID },
            { x: topD, z: zC5 - dzTopV, r: rTop },
            { x: topD, z: zC5 - dzTopV - leadV },
            { x: safeX, z: zC5 - dzTopV - leadV, rapid: true }
          ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zC5 - dzTopV - leadV } }));
        }
      }

      // 5) wyc7 / nkc7: 非对称 4R 梯形槽（左角 ≠ 右角，两刀向下精车）
      else if (page === 'wyc7' || page === 'nkc7') {
        var tanR7 = Math.tan(deg2rad(wallR)), tanL7 = Math.tan(deg2rad(wallL));
        var flR7 = hRad * tanR7, flL7 = hRad * tanL7;
        var zR7 = -zStart, zL7 = zR7 - width, zMid7 = (zR7 - toolW + zL7) / 2;
        var lead7 = Math.max(2.0, rTop + 1.5);
        b.lines.push('(--- ' + route.title + ' 非对称梯形 右角' + fmt(wallR) + '° 左角' + fmt(wallL) + '° ---)');
        if (doRough) {
          var insR7 = filInset(R, tanR7, width), insL7 = filInset(R, tanL7, width);
          roughTrapezoidRadial(b, codeMode, isID, safeX, topD, roughBot, zR7 - insR7, zL7 + insL7, tanR7, tanL7, toolW, peck, feed, toolW);
        }
        emitRadial2Pass([
          { x: safeX, z: zR7 + flR7 + lead7, rapid: true },
          { x: topD, z: zR7 + flR7 + lead7 },
          { x: topD, z: zR7 + flR7, r: rTop },
          { x: botD, z: zR7, r: R },
          { x: botD, z: zMid7 + toolW },
          { x: safeX, z: zMid7 + toolW, rapid: true }
        ], [
          { x: safeX, z: zL7 - flL7 - lead7, rapid: true },
          { x: topD, z: zL7 - flL7 - lead7 },
          { x: topD, z: zL7 - flL7, r: rTop },
          { x: botD, z: zL7, r: R },
          { x: botD, z: zMid7 },
          { x: safeX, z: zMid7, rapid: true }
        ]);
      }

      // 6) wyc8 / wyc9 / nkc8: 单/多凹圆弧槽（大R凹弧 + 槽口小R）
      else if (page === 'wyc8' || page === 'wyc9' || page === 'nkc8') {
        var rArc8 = Math.max(R, hRad + 0.5);
        var halfC8 = Math.sqrt(Math.max(0.04, rArc8 * rArc8 - (rArc8 - hRad) * (rArc8 - hRad)));
        // Mouth tangent fillet rTop blending OD/ID wall into big concave arc
        var rf8 = Math.min(rTop, hRad * 0.4, halfC8 * 0.35);
        var rc8 = botD / 2 - signIn * rArc8; // center radial coord
        var rFilCenter = topD / 2 + signIn * rf8;
        var vertGap = Math.abs(rc8 - rFilCenter);
        var canBlend = rf8 >= 0.05 && (rArc8 + rf8) > vertGap + 0.02;
        var dzFil = canBlend ? Math.sqrt((rArc8 + rf8) * (rArc8 + rf8) - vertGap * vertGap) : halfC8;
        var ratio8 = canBlend ? (rArc8 / (rArc8 + rf8)) : 1;
        var dzTan8 = dzFil * ratio8;
        var xTan8 = (rc8 + (rFilCenter - rc8) * ratio8) * 2;
        for (var i8 = 0; i8 < count; i8++) {
          var zC8 = -(zStart + dzFil + i8 * pitch);
          b.lines.push('(--- ' + route.title + ' #' + (i8 + 1) + ' 凹圆弧 R' + fmt(rArc8) + ' 中心Z' + fmt(zC8) + ' ---)');
          if (doRough) roughConcaveArcRadial(b, codeMode, isID, safeX, topD, roughBot, zC8, rArc8, peck, feed);
          var pts8 = [
            { x: safeX, z: zC8 + dzFil + 1.5, rapid: true },
            { x: topD, z: zC8 + dzFil + 1.5 },
            { x: topD, z: zC8 + dzFil }
          ];
          if (canBlend) {
            pts8.push({ x: xTan8, z: zC8 + dzTan8, arcR: rf8, cw: isID });
            pts8.push({ x: xTan8, z: zC8 - dzTan8, arcR: rArc8, cw: !isID });
            pts8.push({ x: topD, z: zC8 - dzFil, arcR: rf8, cw: isID });
          } else {
            pts8.push({ x: topD, z: zC8 - halfC8, arcR: rArc8, cw: !isID });
          }
          pts8.push({ x: topD, z: zC8 - dzFil - 1.5 });
          pts8.push({ x: safeX, z: zC8 - dzFil - 1.5, rapid: true });
          emitProfile(b, pts8, finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zC8 - dzFil - 1.5 } }));
        }
      }

      // 7) wyc10: 不等径非对称梯形槽（右大径 D ≠ 左大径 D2，两刀向下精车）
      else if (page === 'wyc10') {
        var hR10 = (D - d) / 2, hL10 = (D2 - d) / 2;
        var tanR10 = Math.tan(deg2rad(wallR)), tanL10 = Math.tan(deg2rad(wallL));
        var flR10 = hR10 * tanR10, flL10 = hL10 * tanL10;
        var zR10 = -zStart, zL10 = zR10 - width, zMid10 = (zR10 - toolW + zL10) / 2;
        var lowTop10 = Math.min(D, D2);
        var lead10 = Math.max(2.0, rTop + 1.5);
        b.lines.push('(--- 外圆槽10 不等径梯形 右Ø' + fmt(D) + ' 左Ø' + fmt(D2) + ' 底Ø' + fmt(d) + ' ---)');
        if (doRough) {
          if (D2 > D + 0.3) {
            var zLeftAtD = zL10 - hR10 * tanL10;
            roughTrapezoidRadial(b, codeMode, false, safeX, D2, D + 2 * allow, zR10 + flR10, zLeftAtD + allow, 0, tanL10, toolW, peck, feed, toolW);
          }
          var insR10 = filInset(R, tanR10, width), insL10 = filInset(R, tanL10, width);
          roughTrapezoidRadial(b, codeMode, false, safeX, lowTop10, roughBot, zR10 - insR10, zL10 + insL10, tanR10, tanL10, toolW, peck, feed, toolW);
        }
        emitRadial2Pass([
          { x: safeX, z: zR10 + flR10 + lead10, rapid: true },
          { x: D, z: zR10 + flR10 + lead10 },
          { x: D, z: zR10 + flR10, r: rTop },
          { x: d, z: zR10, r: R },
          { x: d, z: zMid10 + toolW },
          { x: safeX, z: zMid10 + toolW, rapid: true }
        ], [
          { x: safeX, z: zL10 - flL10 - lead10, rapid: true },
          { x: D2, z: zL10 - flL10 - lead10 },
          { x: D2, z: zL10 - flL10, r: rTop },
          { x: d, z: zL10, r: R },
          { x: d, z: zMid10 },
          { x: safeX, z: zMid10, rapid: true }
        ]);
      }

      // 8) wyc11: 不等径非对称V形圆弧底槽（右大径 D ≠ 左大径 D2）
      else if (page === 'wyc11') {
        var aR11 = clamp(wallR, 5, 65), aL11 = clamp(wallL, 5, 65);
        var tanR11 = Math.tan(deg2rad(aR11)), tanL11 = Math.tan(deg2rad(aL11));
        var rB11 = clamp(R, 0.3, Math.min((D - d) / 2, (D2 - d) / 2) * 0.7);
        var rc11 = d / 2 + rB11;
        var rTanR = rc11 - rB11 * Math.sin(deg2rad(aR11)), dzTanR = rB11 * Math.cos(deg2rad(aR11));
        var rTanL = rc11 - rB11 * Math.sin(deg2rad(aL11)), dzTanL = rB11 * Math.cos(deg2rad(aL11));
        var zC11 = -zStart;
        var zTopR11 = zC11 + dzTanR + (D / 2 - rTanR) * tanR11;
        var zTopL11 = zC11 - dzTanL - (D2 / 2 - rTanL) * tanL11;
        b.lines.push('(--- 外圆槽11 不等径V槽 右Ø' + fmt(D) + ' 左Ø' + fmt(D2) + ' 底弧R' + fmt(rB11) + ' ---)');
        if (doRough) {
          if (D2 > D + 0.3) {
            var zLeftAtD11 = zC11 - dzTanL - (D / 2 - rTanL) * tanL11;
            roughTrapezoidRadial(b, codeMode, false, safeX, D2, D + 2 * allow, zTopR11, zLeftAtD11, 0, tanL11, toolW, peck, feed);
          }
          roughTrapezoidRadial(b, codeMode, false, safeX, Math.min(D, D2), roughBot, zC11, zC11, tanR11, tanL11, toolW, peck, feed);
        }
        emitProfile(b, [
          { x: safeX, z: zTopR11 + 2, rapid: true },
          { x: D, z: zTopR11 + 2 },
          { x: D, z: zTopR11, r: rTop },
          { x: rTanR * 2, z: zC11 + dzTanR },
          { x: rTanL * 2, z: zC11 - dzTanL, arcR: rB11, cw: true },
          { x: D2, z: zTopL11, r: rTop },
          { x: D2, z: zTopL11 - 2 },
          { x: safeX, z: zTopL11 - 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zTopL11 - 2 } }));
      }

      // 9) wyc12 & wyc15: 轴肩磨削越程槽 (DIN 509 Form E 径向 / Form F 径向+端面双向)
      else if (page === 'wyc12' || page === 'wyc15') {
        var zSh = -zStart;
        var depU = (D - d) / 2;
        var entrySlope = Math.min(width * 0.45, Math.max(1.2, depU * 2.2));
        var zEntry = zSh + width;
        var zBotR12 = zEntry - entrySlope;
        var rU = clamp(R, 0.4, Math.min(width * 0.45, (D2 - d) / 2 * 0.6));
        b.lines.push('(--- ' + route.title + ' 轴肩Z' + fmt(zSh) + ' 轴Ø' + fmt(D) + ' 越程Ø' + fmt(d) + ' 台阶Ø' + fmt(D2) + ' ---)');
        if (doRough) {
          roughProfileFloorRadial(b, codeMode, false, safeX, D, zEntry - 0.5, zSh + Math.min(width * 0.4, rU * 0.65), function (zp) {
            if (zp > zBotR12) {
              var t = clamp((zEntry - zp) / Math.max(0.1, entrySlope), 0, 1);
              return D - (D - roughBot) * t;
            }
            return roughBot;
          }, toolW, peck, retract, feed);
        }
        if (page === 'wyc12') {
          emitProfile(b, [
            { x: safeX, z: zEntry + 2, rapid: true },
            { x: D, z: zEntry + 2 },
            { x: D, z: zEntry, r: Math.min(1.0, depU) },
            { x: d, z: zBotR12, r: Math.min(rU, depU) },
            { x: d, z: zSh, r: rU },
            { x: D2, z: zSh, r: 0.5 },
            { x: D2, z: zSh - 2 },
            { x: safeX, z: zSh - 2, rapid: true }
          ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zSh - 2 } }));
        } else {
          // DIN 509 Form F: radial + axial face undercut into shoulder
          var zDeep = zSh - axialUnder;
          var xFaceMeet = Math.min(D2 - 1, D + 2 * Math.max(0.8, axialUnder));
          emitProfile(b, [
            { x: safeX, z: zEntry + 2, rapid: true },
            { x: D, z: zEntry + 2 },
            { x: D, z: zEntry, r: Math.min(1.0, depU) },
            { x: d, z: zBotR12, r: Math.min(rU, depU) },
            { x: d, z: zDeep, r: rU },
            { x: xFaceMeet, z: zSh, r: Math.min(1.0, rU * 0.5) },
            { x: D2, z: zSh },
            { x: safeX, z: zSh, rapid: true }
          ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zSh } }));
        }
      }

      // 10) wyc13: 槽底外凸拱弧的梯形槽
      else if (page === 'wyc13') {
        var tan13 = Math.tan(deg2rad(wallL));
        var fl13 = hRad * tan13;
        var zR13 = -zStart, zL13 = zR13 - width;
        var rConvex13 = Math.max(R, width * 0.85);
        var sagitta13 = rConvex13 - Math.sqrt(Math.max(0, rConvex13 * rConvex13 - (width / 2) * (width / 2)));
        sagitta13 = Math.min(sagitta13, hRad * 0.55);
        rConvex13 = (sagitta13 * sagitta13 + (width / 2) * (width / 2)) / (2 * Math.max(0.1, sagitta13));
        var zMid13 = (zR13 + zL13) / 2;
        b.lines.push('(--- 外圆槽13 凸弧底梯形槽 凸起高' + fmt(sagitta13) + ' 底弧R' + fmt(rConvex13) + ' ---)');
        if (doRough) {
          var ins13 = Math.min(width * 0.15, Math.max(0.3, allow));
          roughProfileFloorRadial(b, codeMode, false, safeX, D, zR13 - ins13, zL13 + ins13, function (zp) {
            var dz = zp - zMid13;
            var rise = Math.sqrt(Math.max(0, rConvex13 * rConvex13 - dz * dz)) - (rConvex13 - sagitta13);
            return Math.min(D - 0.3, d + 2 * Math.max(0, rise) + 2 * allow);
          }, toolW, peck, retract, feed);
        }
        emitProfile(b, [
          { x: safeX, z: zR13 + fl13 + 2, rapid: true },
          { x: D, z: zR13 + fl13 + 2 },
          { x: D, z: zR13 + fl13, r: rTop },
          { x: d, z: zR13 },
          { x: d, z: zL13, arcR: rConvex13, cw: false }, // Convex upward bulge in OD = CCW (G03) in rear!
          { x: D, z: zL13 - fl13, r: rTop },
          { x: D, z: zL13 - fl13 - 2 },
          { x: safeX, z: zL13 - fl13 - 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zL13 - fl13 - 2 } }));
      }

      // 11) wyc14: 宽平底 + 双端大R平滑过渡槽（两刀向下精车）
      else if (page === 'wyc14') {
        var bigR14 = clamp(R, 1.0, Math.min(hRad * 0.9, width * 0.45));
        var smR14 = Math.min(rTop, hRad * 0.35);
        var zR14 = -zStart, zL14 = zR14 - (width + 2 * bigR14), zMid14 = (zR14 - toolW + zL14) / 2;
        var lead14 = Math.max(2.0, smR14 + 1.5);
        b.lines.push('(--- 外圆槽14 双大R宽底槽 两侧大R' + fmt(bigR14) + ' 口小R' + fmt(smR14) + ' ---)');
        if (doRough) {
          var ins14 = filInset(bigR14, 0, width + 2 * bigR14);
          roughRectRadial(b, codeMode, false, safeX, D, roughBot, zR14 - ins14, zL14 + ins14, toolW, peck, retract, feed, toolW);
        }
        emitRadial2Pass([
          { x: safeX, z: zR14 + lead14, rapid: true },
          { x: D, z: zR14 + lead14 },
          { x: D, z: zR14, r: smR14 },
          { x: d, z: zR14, r: bigR14 },
          { x: d, z: zMid14 + toolW },
          { x: safeX, z: zMid14 + toolW, rapid: true }
        ], [
          { x: safeX, z: zL14 - lead14, rapid: true },
          { x: D, z: zL14 - lead14 },
          { x: D, z: zL14, r: smR14 },
          { x: d, z: zL14, r: bigR14 },
          { x: d, z: zMid14 },
          { x: safeX, z: zMid14, rapid: true }
        ]);
      }

      // 12) wyc16: 大凹圆弧槽 + 左右两端外圆倒角
      else if (page === 'wyc16') {
        var rArc16 = Math.max(R, hRad + 0.5);
        var halfC16 = Math.sqrt(Math.max(0.04, rArc16 * rArc16 - (rArc16 - hRad) * (rArc16 - hRad)));
        var zC16 = -(zStart + halfC16);
        var zEndL16 = zC16 - halfC16 - Math.max(4, zStart * 0.5);
        var ch16 = Math.min(chamLen, (D - d) / 2, Math.max(1, zStart - 1));
        b.lines.push('(--- 外圆槽16 端倒角C' + fmt(ch16) + ' + 凹弧R' + fmt(rArc16) + ' ---)');
        if (doRough) roughConcaveArcRadial(b, codeMode, false, safeX, D, roughBot, zC16, rArc16, peck, feed);
        emitProfile(b, [
          { x: safeX, z: 1, rapid: true },
          { x: D - 2 * ch16, z: 0 },
          { x: D, z: -ch16 },
          { x: D, z: zC16 + halfC16 },
          { x: D, z: zC16 - halfC16, arcR: rArc16, cw: true },
          { x: D, z: zEndL16 + ch16 },
          { x: D - 2 * ch16, z: zEndL16 },
          { x: safeX, z: zEndL16, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zEndL16 } }));
      }

      // 13) wyc17: 不等径单凹圆弧槽（左大径 D2 > 右大径 D）
      else if (page === 'wyc17') {
        var maxH17 = Math.max(D - d, D2 - d) / 2;
        var rArc17 = Math.max(R, maxH17 + 0.8);
        var rc17 = d / 2 + rArc17;
        var dzR17 = Math.sqrt(Math.max(0.04, rArc17 * rArc17 - Math.pow(rc17 - D / 2, 2)));
        var dzL17 = Math.sqrt(Math.max(0.04, rArc17 * rArc17 - Math.pow(rc17 - D2 / 2, 2)));
        var zC17 = -(zStart + dzR17);
        b.lines.push('(--- 外圆槽17 不等径凹弧 右Ø' + fmt(D) + ' 左Ø' + fmt(D2) + ' R' + fmt(rArc17) + ' ---)');
        if (doRough) {
          if (D2 > D + 0.3) {
            roughTrapezoidRadial(b, codeMode, false, safeX, D2, D + 2 * allow, zC17 + dzR17, zC17 - dzR17, 0, (dzL17 - dzR17) / Math.max(0.2, (D2 - D) / 2), toolW, peck, feed);
          }
          roughConcaveArcRadial(b, codeMode, false, safeX, Math.min(D, D2), roughBot, zC17, rArc17, peck, feed);
        }
        emitProfile(b, [
          { x: safeX, z: zC17 + dzR17 + 2, rapid: true },
          { x: D, z: zC17 + dzR17 + 2 },
          { x: D, z: zC17 + dzR17 },
          { x: D2, z: zC17 - dzL17, arcR: rArc17, cw: true },
          { x: D2, z: zC17 - dzL17 - 2 },
          { x: safeX, z: zC17 - dzL17 - 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zC17 - dzL17 - 2 } }));
      }

      // 14) wyc18: 全长束腰凹弧槽（沙漏形：严格经过两端大径D、全长W、中点小径d！）
      else if (page === 'wyc18') {
        var zStart18 = -zStart;
        var zC18 = zStart18 - width / 2;
        if (hRad <= width / 2 + 1e-4) {
          var rExact18 = (hRad * hRad + (width / 2) * (width / 2)) / (2 * Math.max(0.1, hRad));
          b.lines.push('(--- 外圆槽18 全长束腰凹弧 拟合弧R' + fmt(rExact18) + ' 全长' + fmt(width) + ' ---)');
          if (doRough) roughConcaveArcRadial(b, codeMode, false, safeX, D, roughBot, zC18, rExact18, peck, feed);
          emitProfile(b, [
            { x: safeX, z: zStart18 + 1, rapid: true },
            { x: D, z: zStart18 + 1 },
            { x: D, z: zStart18 },
            { x: D, z: zStart18 - width, arcR: rExact18, cw: true },
            { x: D, z: zStart18 - width - 1 },
            { x: safeX, z: zStart18 - width - 1, rapid: true }
          ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zStart18 - width - 1 } }));
        } else {
          // Deep narrow waist (hRad > W/2): vertical walls down to d+W + exact 180° semicircular bottom R=W/2
          var rSemi18 = width / 2;
          var xWall18 = d + width;
          b.lines.push('(--- 外圆槽18 深U形束腰槽 全长' + fmt(width) + ' 半圆底弧R' + fmt(rSemi18) + ' ---)');
          if (doRough) {
            roughRectRadial(b, codeMode, false, safeX, D, xWall18 + 2 * allow, zStart18, zStart18 - width, toolW, peck, retract, feed, 0);
            roughConcaveArcRadial(b, codeMode, false, safeX, xWall18, roughBot, zC18, rSemi18, peck, feed);
          }
          emitProfile(b, [
            { x: safeX, z: zStart18 + 1, rapid: true },
            { x: D, z: zStart18 + 1 },
            { x: D, z: zStart18 },
            { x: xWall18, z: zStart18 },
            { x: xWall18, z: zStart18 - width, arcR: rSemi18, cw: true },
            { x: D, z: zStart18 - width },
            { x: D, z: zStart18 - width - 1 },
            { x: safeX, z: zStart18 - width - 1, rapid: true }
          ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zStart18 - width - 1 } }));
        }
      }

      // 15) wyc19: 中间外凸鼓形大弧槽（腰鼓形）
      else if (page === 'wyc19') {
        var crownD = clamp(midD, d + 1, D - 1);
        var crownH = (crownD - d) / 2;
        var rDrum = (crownH * crownH + (width / 2) * (width / 2)) / (2 * Math.max(0.1, crownH));
        var zR19 = -zStart, zL19 = zR19 - width, zMid19 = (zR19 + zL19) / 2;
        b.lines.push('(--- 外圆槽19 腰鼓凸底弧 边径Ø' + fmt(d) + ' 鼓顶Ø' + fmt(crownD) + ' R' + fmt(rDrum) + ' ---)');
        if (doRough) {
          var ins19 = Math.min(width * 0.12, Math.max(0.3, allow));
          roughProfileFloorRadial(b, codeMode, false, safeX, D, zR19 - ins19, zL19 + ins19, function (zp) {
            var dz = zp - zMid19;
            var rise = Math.sqrt(Math.max(0, rDrum * rDrum - dz * dz)) - (rDrum - crownH);
            return Math.min(D - 0.3, d + 2 * Math.max(0, rise) + 2 * allow);
          }, toolW, peck, retract, feed);
        }
        emitProfile(b, [
          { x: safeX, z: zR19 + 2, rapid: true },
          { x: D, z: zR19 + 2 },
          { x: D, z: zR19, r: rTop },
          { x: d, z: zR19 },
          { x: d, z: zL19, arcR: rDrum, cw: false }, // Convex drum bulge upward = CCW (G03) in rear!
          { x: D, z: zL19, r: rTop },
          { x: D, z: zL19 - 2 },
          { x: safeX, z: zL19 - 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zL19 - 2 } }));
      }

      // 16) wyc20: 斜底锥形槽（直立挡墙 + 倾斜槽底）
      else if (page === 'wyc20') {
        var dLeft20 = clamp(d2, Math.min(d, D - 2), D - 1);
        var zR20 = -zStart, zL20 = zR20 - width;
        b.lines.push('(--- 外圆槽20 斜底锥形槽 右底Ø' + fmt(d) + ' → 左底Ø' + fmt(dLeft20) + ' ---)');
        if (doRough) {
          var ins20 = Math.min(width * 0.25, Math.max(0.6, R * 1.25));
          roughProfileFloorRadial(b, codeMode, false, safeX, D, zR20 - ins20, zL20 + ins20, function (zp) {
            var t = clamp((zR20 - zp) / Math.max(0.1, width), 0, 1);
            return Math.min(D - 0.3, (d + (dLeft20 - d) * t) + 2 * allow);
          }, toolW, peck, retract, feed);
        }
        emitProfile(b, [
          { x: safeX, z: zR20 + 2, rapid: true },
          { x: D, z: zR20 + 2 },
          { x: D, z: zR20, r: rTop },
          { x: d, z: zR20, r: R },
          { x: dLeft20, z: zL20, r: R },
          { x: D, z: zL20, r: rTop },
          { x: D, z: zL20 - 2 },
          { x: safeX, z: zL20 - 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zL20 - 2 } }));
      }

      // 17) wyc21 / wyc22: 单侧/双侧两级阶梯斜壁复合槽（两刀向下精车）
      else if (page === 'wyc21' || page === 'wyc22') {
        var mDia = clamp(midD, d + 2, Math.min(D, D2) - 1);
        var shelf = Math.max(1.5, (outerW - width) / 2);
        var zBotR = -(zStart + shelf), zBotL = zBotR - width, zMid21 = (zBotR - toolW + zBotL) / 2;
        var zShR = -zStart, zShL = zBotL - shelf;
        var flL = ((D2 - mDia) / 2) * Math.tan(deg2rad(wallL));
        var flR = page === 'wyc22' ? (((D - mDia) / 2) * Math.tan(deg2rad(wallR))) : 0;
        b.lines.push('(--- ' + route.title + ' 台阶Ø' + fmt(mDia) + ' 底层Ø' + fmt(d) + ' ---)');
        if (doRough) {
          var shSpan = Math.abs(zShR - zShL);
          var insShR = filInset(R, page === 'wyc22' ? Math.tan(deg2rad(wallR)) : 0, shSpan);
          var insShL = filInset(R, Math.tan(deg2rad(wallL)), shSpan);
          roughTrapezoidRadial(b, codeMode, false, safeX, Math.min(D, D2), mDia + 2 * allow, zShR - insShR, zShL + insShL, page === 'wyc22' ? Math.tan(deg2rad(wallR)) : 0, Math.tan(deg2rad(wallL)), toolW, peck, feed, toolW);
          var insBot21 = filInset(R, 0, width);
          roughRectRadial(b, codeMode, false, safeX, mDia, roughBot, zBotR - insBot21, zBotL + insBot21, toolW, peck, retract, feed, toolW);
        }
        emitRadial2Pass([
          { x: safeX, z: zShR + flR + 2.5, rapid: true },
          { x: D, z: zShR + flR + 2.5 },
          { x: D, z: zShR + flR, r: Math.min(1.0, R) },
          { x: mDia, z: zShR, r: R },
          { x: mDia, z: zBotR, r: Math.min(0.8, R) },
          { x: d, z: zBotR, r: R },
          { x: d, z: zMid21 + toolW },
          { x: safeX, z: zMid21 + toolW, rapid: true }
        ], [
          { x: safeX, z: zShL - flL - 2.5, rapid: true },
          { x: D2, z: zShL - flL - 2.5 },
          { x: D2, z: zShL - flL, r: Math.min(1.0, R) },
          { x: mDia, z: zShL, r: R },
          { x: mDia, z: zBotL, r: Math.min(0.8, R) },
          { x: d, z: zBotL, r: R },
          { x: d, z: zMid21 },
          { x: safeX, z: zMid21, rapid: true }
        ]);
      }

      // 18) wyc24: 双半圆弧凸环深直槽（球刀中心对刀，严格响应 zStart/D/d/W/R）
      else if (page === 'wyc24') {
        var ribR = clamp(R, 1.0, Math.min(hRad * 0.75, Math.max(2, width * 0.8)));
        var ribW = ribR * 2;
        var zRibR0 = -zStart, zRibR1 = zRibR0 - ribW;
        var zRibL0 = zRibR1 - width, zRibL1 = zRibL0 - ribW;
        var xRibBase = D - 2 * ribR;
        b.lines.push('(--- 外圆槽24 双半圆弧凸环深槽 凸环R' + fmt(ribR) + ' 槽宽' + fmt(width) + ' ---)');
        var r24b = Math.min(1.0, ribR * 0.3);
        var ins24 = filInset(r24b, 0, width);
        if (doRough) roughRectRadial(b, codeMode, false, safeX, xRibBase, roughBot, zRibR1 - ins24, zRibL0 + ins24, toolW, peck, retract, feed, 0);
        emitProfile(b, [
          { x: xRibBase, z: zRibR0 + 1, rapid: true },
          { x: xRibBase, z: zRibR0 },
          { x: xRibBase, z: zRibR1, arcR: ribR, cw: false }, // Right semicircular rib (CCW G03)
          { x: d, z: zRibR1, r: Math.min(1.0, ribR * 0.3) },
          { x: d, z: zRibL0, r: Math.min(1.0, ribR * 0.3) },
          { x: xRibBase, z: zRibL0 },
          { x: xRibBase, z: zRibL1, arcR: ribR, cw: false }, // Left semicircular rib (CCW G03)
          { x: safeX, z: zRibL1, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zRibL1 } }));
      }

      // 19) wyc25: 锯齿形非对称多连斜槽（精确底弧切点，粗切绝不穿透齿底弧！）
      else if (page === 'wyc25') {
        var aStp = clamp(wallR, 2, 40), aGnt = clamp(wallL, 15, 70);
        var tanSteep = Math.tan(deg2rad(aStp)), tanGentle = Math.tan(deg2rad(aGnt));
        var rB25 = clamp(R, 0.2, hRad * 0.45);
        var rc25 = d / 2 + rB25;
        var rTanG = rc25 - rB25 * Math.sin(deg2rad(aGnt)), dzTanG = rB25 * Math.cos(deg2rad(aGnt));
        var rTanS = rc25 - rB25 * Math.sin(deg2rad(aStp)), dzTanS = rB25 * Math.cos(deg2rad(aStp));
        var wGentle = dzTanG + (D / 2 - rTanG) * tanGentle;
        var wSteep = dzTanS + (D / 2 - rTanS) * tanSteep;
        var toothSpan = wSteep + wGentle;
        var effPitch = Math.max(pitch, toothSpan + 0.5);
        b.lines.push('(--- 外圆槽25 锯齿多连斜槽 ' + count + '齿 陡角' + fmt(aStp) + '° 缓角' + fmt(aGnt) + '° ---)');
        var pts25 = [{ x: safeX, z: -zStart + 1.5, rapid: true }, { x: D, z: -zStart + 1.5 }];
        for (var i25 = 0; i25 < count; i25++) {
          var zTopR = -(zStart + i25 * effPitch);
          var zBot = zTopR - wGentle;
          var zTopL = zBot - wSteep;
          if (doRough) roughTrapezoidRadial(b, codeMode, false, safeX, D, roughBot, zBot, zBot, tanGentle, tanSteep, toolW, peck, feed);
          pts25.push({ x: D, z: zTopR, r: Math.min(0.5, rB25) });
          pts25.push({ x: rTanG * 2, z: zBot + dzTanG });
          pts25.push({ x: rTanS * 2, z: zBot - dzTanS, arcR: rB25, cw: true });
          pts25.push({ x: D, z: zTopL, r: Math.min(0.5, rB25) });
        }
        var zEnd25 = -(zStart + (count - 1) * effPitch + toothSpan) - 1.5;
        pts25.push({ x: D, z: zEnd25 });
        pts25.push({ x: safeX, z: zEnd25, rapid: true });
        emitProfile(b, pts25, finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zEnd25 } }));
      }

      // 20) nkc9: 内孔盲孔底端越程清根槽
      else if (page === 'nkc9') {
        var zHoleEnd = -zStart;
        var depN9 = (D - d) / 2;
        var entryN9 = Math.min(width * 0.45, Math.max(1.2, depN9 * 2.2));
        var zEnt9 = zHoleEnd + width;
        var zBotR9 = zEnt9 - entryN9;
        var rN9 = clamp(R, 0.4, Math.min(width * 0.45, depN9 * 1.5));
        b.lines.push('(--- 内孔槽9 盲孔越程清根槽 孔Ø' + fmt(d) + ' 越程Ø' + fmt(D) + ' 孔底Z' + fmt(zHoleEnd) + ' ---)');
        if (doRough) {
          roughProfileFloorRadial(b, codeMode, true, safeX, d, zEnt9 - 0.5, zHoleEnd + Math.min(width * 0.4, rN9 * 0.65), function (zp) {
            if (zp > zBotR9) {
              var t = clamp((zEnt9 - zp) / Math.max(0.1, entryN9), 0, 1);
              return d + (roughBot - d) * t;
            }
            return roughBot;
          }, toolW, peck, retract, feed);
        }
        emitProfile(b, [
          { x: safeX, z: zEnt9 + 2, rapid: true },
          { x: d, z: zEnt9 + 2 },
          { x: d, z: zEnt9, r: Math.min(0.8, depN9) },
          { x: D, z: zBotR9, r: Math.min(rN9, depN9) },
          { x: D, z: zHoleEnd, r: rN9 },
          { x: Math.max(2, d - 4), z: zHoleEnd },
          { x: safeX, z: zHoleEnd + 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: safeX, z: zHoleEnd + 2 } }));
      }

      tail(b, isID, homeX);
      return { code: b.finish(), messages: [] };
    }

    // =======================================================================
    // B. 端面槽 dmc1 ~ dmc10
    // =======================================================================
    var rFaceRoughZ = Math.max(0.2, depth - allow);
    var fLeadD = 2 * Math.max(2.0, rTop + 1.5); // Diameter lead-in >= 2*(rTop+1.5) so rTop is NEVER shrunk!

    // 1) dmc1: 端面矩形直壁槽 + 前R/后R（外刀尖对刀：两刀向底精车）
    if (page === 'dmc1') {
      for (var f1 = 0; f1 < count; f1++) {
        var ro1 = D - f1 * pitch, ri1 = d - f1 * pitch;
        if (ri1 <= 0.5) return { code: '', messages: ['端面多槽内径已触及中心，请减小槽数或节距'] };
        var xMid1 = (ro1 + ri1 + 2 * toolW) / 2;
        b.lines.push('(--- 端面槽1 #' + (f1 + 1) + ' 外Ø' + fmt(ro1) + ' 内Ø' + fmt(ri1) + ' 深' + fmt(depth) + ' ---)');
        var insF1 = filInset(R, 0, (ro1 - ri1) / 2);
        if (doRough) roughRectFace(b, codeMode, ro1 - 2 * insF1, ri1 + 2 * insF1, rFaceRoughZ, toolW, peck, retract, feed, toolW);
        emitFace2Pass([
          { x: ro1 + fLeadD, z: 2, rapid: true },
          { x: ro1 + fLeadD, z: 0 },
          { x: ro1, z: 0, r: rTop },
          { x: ro1, z: -depth, r: R },
          { x: xMid1, z: -depth },
          { x: xMid1, z: 2, rapid: true }
        ], [
          { x: Math.max(0, ri1 - fLeadD), z: 2, rapid: true },
          { x: Math.max(0, ri1 - fLeadD), z: 0 },
          { x: ri1, z: 0, r: rTop },
          { x: ri1, z: -depth, r: R },
          { x: xMid1 - 2 * toolW, z: -depth },
          { x: xMid1 - 2 * toolW, z: 2, rapid: true }
        ]);
      }
    }

    // 2) dmc2: 端面矩形槽 + 槽口斜倒角 + 后R（两刀向底精车）
    else if (page === 'dmc2') {
      var chA2 = clamp(wallL || 45, 5, 75);
      var chRad2 = Math.min((D - d) / 6, chamLen * Math.tan(deg2rad(chA2)));
      var chZ2 = Math.min(depth * 0.45, chamLen);
      for (var f2 = 0; f2 < count; f2++) {
        var ro2 = D - f2 * pitch, ri2 = d - f2 * pitch;
        if (ri2 <= 0.5) return { code: '', messages: ['端面多槽内径已触及中心，请减小槽数或节距'] };
        var xMid2 = (ro2 + ri2 + 2 * toolW) / 2;
        b.lines.push('(--- 端面槽2 #' + (f2 + 1) + ' 槽口斜角' + fmt(chA2) + '° ---)');
        var insF2 = filInset(R, 0, (ro2 - ri2) / 2);
        if (doRough) roughRectFace(b, codeMode, ro2 - 2 * insF2, ri2 + 2 * insF2, rFaceRoughZ, toolW, peck, retract, feed, toolW);
        emitFace2Pass([
          { x: ro2 + 2 * chRad2 + 3, z: 2, rapid: true },
          { x: ro2 + 2 * chRad2 + 3, z: 0 },
          { x: ro2 + 2 * chRad2, z: 0 },
          { x: ro2, z: -chZ2 },
          { x: ro2, z: -depth, r: R },
          { x: xMid2, z: -depth },
          { x: xMid2, z: 2, rapid: true }
        ], [
          { x: Math.max(0, ri2 - 2 * chRad2 - 3), z: 2, rapid: true },
          { x: Math.max(0, ri2 - 2 * chRad2 - 3), z: 0 },
          { x: Math.max(0, ri2 - 2 * chRad2), z: 0 },
          { x: ri2, z: -chZ2 },
          { x: ri2, z: -depth, r: R },
          { x: xMid2 - 2 * toolW, z: -depth },
          { x: xMid2 - 2 * toolW, z: 2, rapid: true }
        ]);
      }
    }

    // 3) dmc3 / dmc6: 端面对称/非对称梯形槽（前R/后R，两刀向底精车，保证底宽 >= 刀宽）
    else if (page === 'dmc3' || page === 'dmc6') {
      var aOut = page === 'dmc6' ? wallR : wallL;
      var aIn = wallL;
      var tanOut = Math.tan(deg2rad(aOut)), tanIn = Math.tan(deg2rad(aIn));
      var maxShrink = Math.max(0, ((D - d) / 2 - toolW) * 0.45);
      var dOut = Math.min(maxShrink, depth * tanOut);
      var dIn = Math.min(maxShrink, depth * tanIn);
      var xBotOut = D - 2 * dOut, xBotIn = d + 2 * dIn;
      var xMid3 = (xBotOut + xBotIn + 2 * toolW) / 2;
      b.lines.push('(--- ' + route.title + ' 外壁角' + fmt(aOut) + '° 内壁角' + fmt(aIn) + '° 底Ø' + fmt(xBotIn) + '~Ø' + fmt(xBotOut) + ' ---)');
      if (doRough) {
        var botSpanF = (xBotOut - xBotIn) / 2;
        var insFO = filInset(R, dOut / depth, botSpanF), insFI = filInset(R, dIn / depth, botSpanF);
        roughTrapezoidFace(b, codeMode, xBotOut - 2 * insFO, xBotIn + 2 * insFI, rFaceRoughZ, dOut / depth, dIn / depth, peck, feed, toolW);
      }
      emitFace2Pass([
        { x: D + fLeadD, z: 2, rapid: true },
        { x: D + fLeadD, z: 0 },
        { x: D, z: 0, r: rTop },
        { x: xBotOut, z: -depth, r: R },
        { x: xMid3, z: -depth },
        { x: xMid3, z: 2, rapid: true }
      ], [
        { x: Math.max(0, d - fLeadD), z: 2, rapid: true },
        { x: Math.max(0, d - fLeadD), z: 0 },
        { x: d, z: 0, r: rTop },
        { x: xBotIn, z: -depth, r: R },
        { x: xMid3 - 2 * toolW, z: -depth },
        { x: xMid3 - 2 * toolW, z: 2, rapid: true }
      ]);
    }

    // 4) dmc4: 端面V形圆弧底槽（精确斜壁-圆弧 G1 相切！）
    else if (page === 'dmc4') {
      var mid4 = (D + d) / 2;
      var halfW4 = (D - d) / 4; // radial half-width at mouth
      var rB4 = clamp(R, 0.2, Math.min(depth * 0.65, halfW4 * 0.85));
      var zcDist4 = Math.max(0.1, depth - rB4);
      var lc4 = Math.hypot(halfW4, zcDist4);
      var ha4 = Math.max(0.05, Math.atan2(halfW4, zcDist4) - Math.asin(clamp(rB4 / lc4, 0, 0.99)));
      var tan4 = Math.tan(ha4);
      var zc4 = -zcDist4;
      var zTan4 = zc4 - rB4 * Math.sin(ha4);
      var drTan4 = rB4 * Math.cos(ha4);
      b.lines.push('(--- 端面槽4 V形圆弧底槽 中径Ø' + fmt(mid4) + ' 深' + fmt(depth) + ' 后R' + fmt(rB4) + ' ---)');
      if (doRough) roughTrapezoidFace(b, codeMode, mid4, mid4, rFaceRoughZ, tan4, tan4, peck, feed, 0);
      emitProfile(b, [
        { x: D + fLeadD, z: 2, rapid: true },
        { x: D + fLeadD, z: 0 },
        { x: D, z: 0, r: rTop },
        { x: mid4 + 2 * drTan4, z: zTan4 },
        { x: mid4 - 2 * drTan4, z: zTan4, arcR: rB4, cw: false },
        { x: d, z: 0, r: rTop },
        { x: Math.max(0, d - fLeadD), z: 0 },
        { x: Math.max(0, d - fLeadD), z: 2, rapid: true }
      ], finFeed, Object.assign({}, profOpts, { retractPt: { x: Math.max(0, d - fLeadD), z: 2 } }));
    }

    // 5) dmc5: 端面半圆弧 O 型圈槽（球刀中心对刀，严格匹配外径D、内径d与槽深depth！）
    else if (page === 'dmc5') {
      var mid5 = (D + d) / 2;
      var halfW5 = (D - d) / 4;
      if (depth <= halfW5 + 1e-4) {
        var rArc5 = (depth * depth + halfW5 * halfW5) / (2 * Math.max(0.1, depth));
        b.lines.push('(--- 端面槽5 O型圈圆弧槽 外Ø' + fmt(D) + ' 内Ø' + fmt(d) + ' 深' + fmt(depth) + ' 拟合弧R' + fmt(rArc5) + ' ---)');
        if (doRough) roughArcFace(b, codeMode, mid5, rFaceRoughZ, rArc5, false, peck, feed);
        emitProfile(b, [
          { x: D + fLeadD, z: 2, rapid: true },
          { x: D + fLeadD, z: 0 },
          { x: D, z: 0 },
          { x: d, z: 0, arcR: rArc5, cw: false },
          { x: Math.max(0, d - fLeadD), z: 0 },
          { x: Math.max(0, d - fLeadD), z: 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: Math.max(0, d - fLeadD), z: 2 } }));
      } else {
        var zStr5 = -(depth - halfW5);
        b.lines.push('(--- 端面槽5 U形深圆弧槽 外Ø' + fmt(D) + ' 内Ø' + fmt(d) + ' 深' + fmt(depth) + ' 底弧R' + fmt(halfW5) + ' ---)');
        if (doRough) {
          var straightZ5 = Math.max(0.2, Math.abs(zStr5));
          roughRectFace(b, codeMode, D - 2 * allow, d + 2 * allow, straightZ5, toolW, peck, retract, feed, 0);
          var arcDep5 = Math.max(0.1, rFaceRoughZ - straightZ5);
          roughArcFace(b, codeMode, mid5, arcDep5, Math.max(0.2, halfW5 - allow), false, peck, feed, straightZ5);
        }
        emitProfile(b, [
          { x: D + fLeadD, z: 2, rapid: true },
          { x: D + fLeadD, z: 0 },
          { x: D, z: 0, r: Math.min(rTop, Math.abs(zStr5) * 0.4) },
          { x: D, z: zStr5 },
          { x: d, z: zStr5, arcR: halfW5, cw: false },
          { x: d, z: 0, r: Math.min(rTop, Math.abs(zStr5) * 0.4) },
          { x: Math.max(0, d - fLeadD), z: 0 },
          { x: Math.max(0, d - fLeadD), z: 2, rapid: true }
        ], finFeed, Object.assign({}, profOpts, { retractPt: { x: Math.max(0, d - fLeadD), z: 2 } }));
      }
    }

    // 6) dmc7: 端面中心大凹球窝 / 碗形圆弧槽（到 X0！）
    else if (page === 'dmc7') {
      var rad7 = D / 2;
      var rMin7 = (depth * depth + rad7 * rad7) / (2 * depth);
      var rArc7 = Math.max(R, rMin7);
      var actualRad7 = Math.sqrt(Math.max(0.25, rArc7 * rArc7 - (rArc7 - depth) * (rArc7 - depth)));
      var xMouth7 = Math.min(D, actualRad7 * 2);
      if (Math.abs(xMouth7 - D) > 0.2) {
        rArc7 = rMin7;
        xMouth7 = D;
      }
      b.lines.push('(--- 端面槽7 中心球窝弧槽 口径Ø' + fmt(xMouth7) + ' 深度' + fmt(depth) + ' 球弧R' + fmt(rArc7) + ' ---)');
      if (doRough) roughArcFace(b, codeMode, 0, rFaceRoughZ, rArc7, true, peck, feed);
      emitProfile(b, [
        { x: xMouth7 + fLeadD, z: 2, rapid: true },
        { x: xMouth7 + fLeadD, z: 0 },
        { x: xMouth7, z: 0 },
        { x: 0, z: -depth, arcR: rArc7, cw: false },
        { x: 0, z: 2, rapid: true }
      ], finFeed, Object.assign({}, profOpts, { retractPt: { x: 0, z: 2 } }));
    }

    // 7) dmc8 & dmc9: 端面燕尾内扣槽（球刀中心对刀：先粗切窄口直槽，再分外侧/内侧两刀安全内扣精车）
    else if (page === 'dmc8' || page === 'dmc9') {
      var aO8 = page === 'dmc9' ? wallR : wallL;
      var aI8 = wallL;
      var flareO8 = depth * Math.tan(deg2rad(aO8));
      var flareI8 = depth * Math.tan(deg2rad(aI8));
      var xBotO8 = D + 2 * flareO8;
      var xBotI8 = Math.max(2, d - 2 * flareI8);
      var mid8 = (D + d) / 2;
      b.lines.push('(--- ' + route.title + ' 燕尾内扣 口Ø' + fmt(d) + '~Ø' + fmt(D) + ' 底Ø' + fmt(xBotI8) + '~Ø' + fmt(xBotO8) + ' ---)');
      if (doRough) roughRectFace(b, codeMode, D - 2 * allow, d + 2 * allow, rFaceRoughZ, toolW, peck, retract, feed, 0);
      emitProfile(b, [
        { x: mid8, z: 2, rapid: true },
        { x: mid8, z: -depth },
        { x: xBotO8, z: -depth, r: R },
        { x: D, z: 0, r: rTop },
        { x: D, z: 2, rapid: true },
        { x: mid8, z: 2, rapid: true },
        { x: mid8, z: -depth },
        { x: xBotI8, z: -depth, r: R },
        { x: d, z: 0, r: rTop },
        { x: d, z: 2, rapid: true }
      ], finFeed, Object.assign({}, profOpts, { retractPt: { x: d, z: 2 } }));
    }

    // 8) dmc10: 端面不等深复合台阶斜槽（外刀尖对刀：两刀向底精车）
    else {
      var mD10 = clamp(midD, d + 2 * toolW + 1, D - 2 * toolW - 1);
      if (!(mD10 > d + 1 && mD10 < D - 1)) mD10 = (D + d) / 2;
      var tanO10 = Math.tan(deg2rad(wallR)), tanI10 = Math.tan(deg2rad(wallL));
      var shO10 = Math.min(Math.max(0, (D - mD10) / 2 - toolW) * 0.45, depth * tanO10);
      var shI10 = Math.min(Math.max(0, (mD10 - d) / 2 - toolW) * 0.45, depth2 * tanI10);
      var xDeepO = D - 2 * shO10, xShalI = d + 2 * shI10;
      var xMidSlopeO = D - 2 * shO10 * (depth2 / depth);
      var xMidDeep10 = (xDeepO + mD10 + 2 * toolW) / 2;
      var xMidShal10 = (mD10 + xShalI + 2 * toolW) / 2;
      b.lines.push('(--- 端面槽10 复合台阶斜槽 外深' + fmt(depth) + ' 内台深' + fmt(depth2) + ' 台阶Ø' + fmt(mD10) + ' ---)');
      if (doRough) {
        var ins10I = filInset(R, shI10 / depth2, (xMidSlopeO - xShalI) / 2);
        var ins10O = filInset(R, shO10 / depth, (xDeepO - mD10) / 2);
        var ins10M = filInset(R, 0, (xDeepO - mD10) / 2);
        roughTrapezoidFace(b, codeMode, xMidSlopeO - 2 * allow, xShalI + 2 * ins10I, Math.max(0.2, depth2 - allow), shO10 / depth, shI10 / depth2, peck, feed, toolW);
        roughRectFace(b, codeMode, xDeepO - 2 * ins10O, mD10 + 2 * ins10M, rFaceRoughZ, toolW, peck, retract, feed, toolW);
      }
      emitFace2Pass([
        { x: D + fLeadD, z: 2, rapid: true },
        { x: D + fLeadD, z: 0 },
        { x: D, z: 0, r: Math.min(1.0, R) },
        { x: xDeepO, z: -depth, r: R },
        { x: Math.min(xDeepO, xMidDeep10), z: -depth },
        { x: Math.min(xDeepO, xMidDeep10), z: 2, rapid: true }
      ], [
        { x: Math.max(0, d - fLeadD), z: 2, rapid: true },
        { x: Math.max(0, d - fLeadD), z: 0 },
        { x: d, z: 0, r: Math.min(1.0, R) },
        { x: xShalI, z: -depth2, r: R },
        { x: mD10, z: -depth2, r: Math.min(0.8, R) },
        { x: mD10, z: -depth, r: R },
        { x: Math.max(mD10, xMidDeep10 - 2 * toolW), z: -depth },
        { x: Math.max(mD10, xMidDeep10 - 2 * toolW), z: 2, rapid: true }
      ]);
    }

    tail(b, false, homeX);
    return { code: b.finish(), messages: [] };
  }

  root.CGSpecial = {
    THREAD_ROUTES: THREAD_ROUTES, GROOVE_ROUTES: GROOVE_ROUTES,
    getThreadRoute: function (id) { return THREAD_BY_ID[id] || null; },
    getGrooveRoute: function (id) { return GROOVE_BY_ID[id] || null; },
    threadDefaults: threadDefaults, grooveDefaults: grooveDefaults,
    threadFields: threadFields, grooveFields: grooveFields, grooveOptions: grooveOptions,
    genSpecialThread: genSpecialThread, genSpecialGroove: genSpecialGroove
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CGSpecial;
})(typeof window !== 'undefined' ? window : globalThis);
