/**
 * 车工计算 · 全离线安卓版 v2.0 (App Controller & Views)
 * 覆盖第 1~5 批全部黄金定稿算法 + 原 APK 中心孔/圆等分/新版测量表 + 广数 GSK980TDc 全系生成与 2D 模拟
 */
(function () {
  'use strict';

  var Calc = window.CGCalc;
  var Ext = window.CGExt;
  var Num = window.CGNum;
  var SVG = window.CGSchematics;
  var Ref = window.GSKRef;

  var DEFAULT_CFG = {
    postMode: 'gsk980tdc',
    incSystem: 'is-b',
    turret: 'rear',
    toolCode: 'T0202',
    spindleRpm: 500,
    progNo: 'O0001',
    fedMax: 15000
  };

  function loadCfg() {
    try {
      return Object.assign({}, DEFAULT_CFG, JSON.parse(localStorage.getItem('cg_machine_cfg') || '{}'));
    } catch (e) {
      return Object.assign({}, DEFAULT_CFG);
    }
  }
  function saveCfg(cfg) {
    try { localStorage.setItem('cg_machine_cfg', JSON.stringify(cfg)); } catch (e) {}
  }

  var state = {
    route: 'home',
    navStack: [],
    detailTitle: '',
    cfg: loadCfg(),
    metric: {
      large: '10', F: '1.5', long: '20', tail: '0', Xfeed: '0.1', second: '2',
      starts: '1', R: '0.217', iin: '9.026', high: '0.812', top: '0.188', bottom: '0.375',
      Slarge: '10', Ssmall: '8.161', type: 'W', type2: '7', chengxu: ''
    },
    angle: {
      large: '20', small: '10', long: '', angle: '45',
      angleMode: 'angle', angleKS: true, biliKS: false, dfmKS: false,
      bili0: '1', bili1: '5', dfm0: '45', dfm1: '0', dfm2: '0',
      Zhuanangle: '45', tipKS: false, tip: '0.4', XuanZeNW: 'W',
      Blarge: '', Bsmall: '', Blong: ''
    },
    morse: { xuhao: 0, bili: '1:19.212', angle: 1.4908, large: '9.045', small: '8', long: '' },
    tri: { type: 'z', a: '50', b: '', c: '', A: '30', B: '90', C: '' },
    trig: { angle: '30', tan: '', sin: '', cos: '' },
    measureMode: 'new', // 'new' | 'old'
    measureNew: {
      sanzhen: true, large: '24', luoju: '1.5', angle: '60', liangzhen: '0.866',
      Mzhi: '24.325', zhongjing: '', Tuijianliangzhen: '0.866', Zuidaliangzhen: '1.515', Zuixiaoliangzhen: '0.758'
    },
    measure: {
      daihao: 'gongzhi', angle: '60', large: '30', SJlarge: '30', F: '3.5', gangzhen: '2',
      sanzhen: '', danzhen: '', shijiin: '', _bestWire: ''
    },
    gongcha: { D: '30', isHole: false, code: 'h', it: '7', IT: '', ES: '', EI: '', large: '', small: '', bandRange: '' },
    g98: { zhuansu: '800', Gjiu: '0.15', Gba: '' },
    ydf: { D: '180', KongShu: '3', QiShi: '0', d: '5', X: '0', Y: '0', chord: '', edgeDist: '', chengxu: '' },
    duijiao: { type: 'S', gaodu: '20', kuandu: '30', zhijing: '', Ra: '1', RaXZ: false, Ca: '2', CaXZ: false, bianxing: '8', xianchang: '', dayuan: '30', xiaoyuan: '' },
    cailiao: { type: 'B', matIdx: 0, midu: 7.85, shu1: '40', shu1DW: 1000, shu2: '20', shu2DW: 1000, shu6: '3', shu6DW: 1000, long: '1', shu3DW: 1, qty: '1', jiage: '10', zhongliangDW: 1000, ibeamIdx: 0 },
    guangjiedu: { sudu: '0.2', tip: '0.8', B3: '', Rz: '' },
    hengxiansu: { zhuan: '888', large: '50', xian: '', maxRpm: '2000', gskCode: '' },
    zxkTab: 'A',
    xthread: {
      tab: 'std', // 'std' | 'special' | 'univ'
      specialPage: '', specialParams: {}, specialMessages: [],
      kind: 'G', wn: 'W', method: 'G78', large: '20.955', tpi: '14', pitch: '6', module: '5',
      taperRatio: '6', toothH: '3.095', long: '25', firstCut: '0.3', starts: '1', rpm: '350',
      toolWidth: '1.5', leadIn: '4',
      // Special / arc thread params
      spKind: 'CONCAVE_ARC', spD: '40', spP: '6', spLong: '40', spR: '2.5', spToolR: '1.0',
      spDepth: '2.0', spStep: '0.25', spAngL: '3', spAngR: '30', spBotW: '2.0', spToolW: '1.5',
      spChamfer: '1.0', spAngleStep: '6', spReverse: false, spSummary: null,
      // Universal / multi-CNC params
      uMode: 'LEFTRIGHT', uD: '40', ud: '33.5', uP: '6', uStarts: '1', uAng: '30',
      uBotW: '2.0', uToolW: '1.5', uZStart: '5', uZEnd: '-45', uStep: '0.25',
      uClosed: false, uReverse: false, uMacroType: 'B',
      code: ''
    },
    groove: {
      group: 'od', family: 'od_rect_multi', kind: 'od', codeMode: 'CYCLE',
      specialPage: '', specialParams: {},
      large: '50', small: '38', midDia: '44', zStart: '18', width: '8', outerWidth: '14', depth: '8',
      angR: '15', angL: '15', chamferR: '1', chamferL: '1', rTop: '1.5', rBot: '1.0', R: '4',
      toolWidth: '3', peck: '2', retract: '0.5', feed: '0.08', finFeed: '0.05', rpm: '600',
      count: '1', pitch: '15', roughFinish: true, allowX: '0.3', allowZ: '0.15',
      nodes: [], code: ''
    },
    arc: { kind: 'ball', large: '50', small: '24', R: '20', flatD: '0', angle: '30', long: '15', long2: '15', doc: '1.5', roughF: '0.2', finF: '0.1', useG71: true, nodes: [], code: '' },
    macro: { kind: 'ellipse', mode: 'NATIVE', wn: 'W', A: '30', B: '15', P: '6', large: '50', small: '30', long: '30', depth: '50', peck: '3', feed: '0.1', angle: '45', starts: '12', step: '0.1', lead: '30', pitch: '3.5', rpm: '600', code: '' },
    sim: {
      code: 'O0001 ; (示例轮廓)\nG21 G18 G40 G97 G99 ;\nG00 X60 Z5 ;\nG01 X20 Z0 F0.15 ;\nG01 Z-15 ;\nG02 X30 Z-20 R5 ;\nG01 X40 ;\nG01 Z-40 ;\nG00 X60 Z10 ;\nM30 ;'
    },
    refTab: 'g'
  };

  var toastTimer = null;
  function showToast(msg) {
    if (window.AndroidBridge && typeof window.AndroidBridge.showToast === 'function') {
      window.AndroidBridge.showToast(String(msg));
      return;
    }
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 2400);
  }

  function copyText(text) {
    if (!text) return showToast('没有可复制的内容');
    if (window.AndroidBridge && typeof window.AndroidBridge.copyText === 'function') {
      window.AndroidBridge.copyText(text);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast('已复制到剪贴板'); });
    } else showToast('已选中代码，请长按复制');
  }

  function saveCncFile(filename, content) {
    if (!content) return showToast('请先生成程序');
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      showToast(window.AndroidBridge.saveFile(filename, content) || ('已保存 ' + filename));
      return;
    }
    var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    showToast('已导出 ' + filename);
  }

  function shareText(title, content) {
    if (!content) return showToast('请先生成程序');
    if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
      window.AndroidBridge.shareText(title, content);
      return;
    }
    copyText(content);
  }

  function escHtml(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fieldHtml(id, label, val, opts) {
    opts = opts || {};
    var dis = opts.disabled ? ' disabled' : '';
    var mode = opts.inputmode || 'decimal';
    var ph = opts.placeholder ? (' placeholder="' + escHtml(opts.placeholder) + '"') : '';
    var unit = opts.unit ? ('<span class="unit">' + opts.unit + '</span>') : '';
    var clearBtn = opts.disabled ? '' : '<button type="button" class="clear-x" data-clear="' + id + '">×</button>';
    return (
      '<div class="field-group">' +
      '<label for="' + id + '"><span>' + label + '</span>' + unit + '</label>' +
      '<div class="input-wrap">' +
      '<input id="' + id + '" type="text" inputmode="' + mode + '" value="' + escHtml(val) + '"' + ph + dis + ' />' +
      clearBtn +
      '</div></div>'
    );
  }

  function bindClearButtons(container, onCleared) {
    container.querySelectorAll('.clear-x').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-clear');
        var inp = document.getElementById(id);
        if (inp && !inp.disabled) {
          inp.value = '';
          if (onCleared) onCleared(id);
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          inp.focus();
        }
      });
    });
  }

  function bindLiveSchematic(container, renderSvg) {
    var wrap = container.querySelector('.schematic-wrap');
    if (!wrap) return;
    function refresh() {
      var html = renderSvg();
      if (html) wrap.innerHTML = html;
    }
    container.querySelectorAll('input, select').forEach(function (el) {
      el.addEventListener('input', refresh);
      el.addEventListener('change', refresh);
    });
  }

  function openSimWithCode(code) {
    state.sim.code = code;
    navigate('sim');
  }

  function updateTopbarCfgPill() {
    var btn = document.getElementById('btn-settings');
    if (!btn) return;
    if (state.cfg.postMode === 'knd1000tci') btn.textContent = '⚙ K1000T-Ci';
    else if (state.cfg.postMode === 'legacy') btn.textContent = '⚙ 原版';
    else btn.textContent = '⚙ 980TDc';
  }

  function setPostMode(mode) {
    var prev = state.cfg.postMode;
    state.cfg.postMode = mode;
    if (mode === 'knd1000tci' && Number(state.cfg.fedMax) === 15000) state.cfg.fedMax = 48000;
    else if (mode === 'gsk980tdc' && Number(state.cfg.fedMax) === 48000) state.cfg.fedMax = 15000;
    if (prev !== mode) saveCfg(state.cfg);
    updateTopbarCfgPill();
  }

  var extViews = window.CGExtViews({
    state: state, escHtml: escHtml, fieldHtml: fieldHtml,
    bindClearButtons: bindClearButtons, bindLiveSchematic: bindLiveSchematic,
    showToast: showToast,
    copyText: copyText, saveCncFile: saveCncFile, shareText: shareText,
    openSimWithCode: openSimWithCode, navigate: navigate,
    setPostMode: setPostMode,
    setTopbarTitle: function (t) {
      state.detailTitle = t;
      document.getElementById('topbar-title').textContent = t;
    }
  });

  // Home Menu Sections
  var PROG_MODULES = [
    { id: 'metric', title: '公制螺纹编程', desc: 'M 螺纹几何 + G92/G76/G78/E01', icon: 'M', ic: 'ic-blue', tag: '980/K1000', tagCls: 'tag-gsk' },
    { id: 'xthread', title: '多种螺纹编程', desc: '22类全系：NPTF/石油/圆弧/借刀/多系统', icon: 'T', ic: 'ic-blue', tag: '22类双系统', tagCls: 'tag-gsk' },
    { id: 'groove', title: '各种槽编程', desc: '外圆槽1~25 · 内孔槽1~9 · 端面槽1~10', icon: '⊔', ic: 'ic-amber', tag: '44种双系统', tagCls: 'tag-gsk' },
    { id: 'arc', title: '圆弧接点编程', desc: '球头/台阶/斜线切圆弧 + G71Ⅱ', icon: '⌒', ic: 'ic-purple', tag: '980/K1000', tagCls: 'tag-gsk' },
    { id: 'macro', title: '宏程序全集', desc: '椭圆/抛物线/G83深孔/网纹/油槽/内锥', icon: '#', ic: 'ic-pink', tag: '双系统宏', tagCls: 'tag-gsk' },
    { id: 'sim', title: '2D 刀路模拟', desc: '离线 Canvas 仿真 980TDc / K1000T-Ci', icon: '▶', ic: 'ic-green', tag: '离线仿真', tagCls: 'tag-a' }
  ];

  var CALC_MODULES = [
    { id: 'gongcha', title: '公差等级查询', desc: '41 直径档 × 56 轴孔带 × IT1~18', icon: '±', ic: 'ic-green', tag: '41328全表', tagCls: 'tag-a' },
    { id: 'angle', title: '角度 / 锥度计算', desc: '度·比例·度分秒 + 外/内刀尖 R 补偿', icon: '∠', ic: 'ic-amber', tag: '源码等价', tagCls: 'tag-a' },
    { id: 'morse', title: '莫氏锥度', desc: 'MT0~MT6 规格与大径/小径/长度', icon: '△', ic: 'ic-amber', tag: '源码等价', tagCls: 'tag-a' },
    { id: 'tri', title: '解三角形', desc: '直角 / 一般三角形 64/64 实测一致', icon: '▲', ic: 'ic-purple', tag: '实测等价', tagCls: 'tag-a' },
    { id: 'ydf', title: '圆等分孔', desc: '孔距/孔边距/孔坐标 + 实时孔位图', icon: '◎', ic: 'ic-blue', tag: '第5批定稿', tagCls: 'tag-a' },
    { id: 'g98', title: 'G98 ↔ G99 换算', desc: '转速与每转/每分进给双向定稿', icon: 'F', ic: 'ic-amber', tag: '第4批定稿', tagCls: 'tag-a' },
    { id: 'measure', title: '螺纹三针/单针', desc: '新版量针推荐 + 旧版 5 类牙型表', icon: '⊙', ic: 'ic-pink', tag: '源码等价', tagCls: 'tag-a' },
    { id: 'duijiao', title: '对角计算', desc: '四方 / 六方 / 正多边形 + R/C 角', icon: '⬡', ic: 'ic-purple', tag: '第6批定稿', tagCls: 'tag-a' },
    { id: 'cailiao', title: '材料重量计算', desc: '棒/管/方/六方/方管/工字钢计价', icon: '⚖', ic: 'ic-green', tag: '国标密度', tagCls: 'tag-a' },
    { id: 'trig', title: '三角函数表', desc: '角度 / sin / cos / tan 四项反算', icon: 'ƒ', ic: 'ic-purple', tag: '源码等价', tagCls: 'tag-a' },
    { id: 'guangjiedu', title: '光洁度计算', desc: '走刀速度 / 刀尖 R / Ra·Rz 互求', icon: '≈', ic: 'ic-amber', tag: '理论公式', tagCls: 'tag-c' },
    { id: 'hengxiansu', title: '恒线速计算', desc: '转速 / 直径 / 线速 + G50/G96', icon: 'V', ic: 'ic-blue', tag: '工程公式', tagCls: 'tag-c' },
    { id: 'zxk', title: '中心孔样式', desc: 'GB/T 145 A/B/C/R 全套标准尺寸表', icon: '⌖', ic: 'ic-green', tag: 'APK原表', tagCls: 'tag-a' },
    { id: 'gskref', title: '数控系统速查', desc: '广数 980TDc / 凯恩帝 K1000T-Ci 对照', icon: 'G', ic: 'ic-blue', tag: '双系统手册', tagCls: 'tag-gsk' }
  ];

  function cardsHtml(list) {
    return '<div class="card-grid">' + list.map(function (m) {
      return (
        '<button class="mod-card" data-route="' + m.id + '">' +
        '<div class="mod-card-top"><div class="mod-icon ' + m.ic + '">' + m.icon + '</div>' +
        '<span class="tag ' + m.tagCls + '">' + m.tag + '</span></div>' +
        '<div class="mod-title">' + m.title + '</div>' +
        '<div class="mod-desc">' + m.desc + '</div></button>'
      );
    }).join('') + '</div>';
  }

  function renderHome(main) {
    var modeTxt = state.cfg.postMode === 'knd1000tci'
      ? ('KND K1000T-Ci · ' + state.cfg.incSystem.toUpperCase() + ' · ' + (state.cfg.turret === 'rear' ? '后刀座' : '前刀座'))
      : (state.cfg.postMode === 'gsk980tdc'
        ? ('GSK980TDc · ' + state.cfg.incSystem.toUpperCase() + ' · ' + (state.cfg.turret === 'rear' ? '后刀座' : '前刀座'))
        : '原版兼容输出模式');
    main.innerHTML =
      '<div class="hero-bar" id="hero-cfg-trigger">' +
      '<div><div class="hero-title">' + modeTxt + '</div>' +
      '<div class="hero-sub">支持广数980TDc + 凯恩帝K1000T-Ci · 全离线无广告 · 点击配置</div></div>' +
      '<div class="hero-badge">v5.0 离线</div></div>' +
      '<div class="section-label"><span>车削 CNC 程序生成与模拟</span><span>6 项</span></div>' +
      cardsHtml(PROG_MODULES) +
      '<div class="section-label"><span>独立车工计算器与手册速查</span><span>14 项</span></div>' +
      cardsHtml(CALC_MODULES);

    main.querySelectorAll('.mod-card').forEach(function (card) {
      card.addEventListener('click', function () { navigate(card.getAttribute('data-route')); });
    });
    document.getElementById('hero-cfg-trigger').addEventListener('click', openSettings);
  }

  // -------------------------------------------------------------------------
  // Core Views (Batch 1~4)
  // -------------------------------------------------------------------------
  function renderMetric(main) {
    var m = state.metric;
    var postMode = state.cfg.postMode || 'gsk980tdc';
    var isKnd = postMode === 'knd1000tci';
    var isModern = postMode === 'gsk980tdc' || isKnd;
    if (!isModern && m.type2 === '8') m.type2 = '7';
    var sysName = isKnd ? '凯恩帝 K1000T-Ci' : (postMode === 'gsk980tdc' ? '广数 GSK980TDc' : '原版');
    var html =
      '<div class="schematic-wrap">' + SVG.metricThread(m) + '</div>' +
      '<div class="panel">' +
      '<div class="seg-row" id="mt-sys">' +
      '<button class="seg-btn ' + (postMode === 'gsk980tdc' ? 'active' : '') + '" data-val="gsk980tdc">广数 980TDc</button>' +
      '<button class="seg-btn ' + (isKnd ? 'active' : '') + '" data-val="knd1000tci">凯恩帝 K1000T-Ci</button>' +
      '<button class="seg-btn ' + (postMode === 'legacy' ? 'active' : '') + '" data-val="legacy">原版</button>' +
      '</div>' +
      '<div class="seg-row" id="mt-wn">' +
      '<button class="seg-btn ' + (m.type === 'W' ? 'active' : '') + '" data-val="W">外螺纹 (W)</button>' +
      '<button class="seg-btn ' + (m.type === 'N' ? 'active' : '') + '" data-val="N">内螺纹 (N)</button>' +
      '</div>' +
      '<div class="seg-row" id="mt-cycle">' +
      '<button class="seg-btn ' + (m.type2 === '9' ? 'active' : '') + '" data-val="9">G92 循环</button>' +
      '<button class="seg-btn ' + (m.type2 === '7' ? 'active' : '') + '" data-val="7">G76 复合</button>' +
      (isModern ? '<button class="seg-btn ' + (m.type2 === '8' ? 'active' : '') + '" data-val="8">' + (isKnd ? 'G76 E01 错齿' : 'G78 广数增强') + '</button>' : '') +
      '</div>' +
      '<div class="two-col">' +
      fieldHtml('mt-large', '公称大径 M (改值查粗牙)', m.large, { unit: 'mm' }) +
      fieldHtml('mt-F', '螺距 P', m.F, { unit: 'mm' }) +
      '</div>' +
      '<div class="two-col">' +
      fieldHtml('mt-long', '螺纹长度 Z', m.long, { unit: 'mm' }) +
      fieldHtml('mt-Xfeed', isModern && m.type2 !== '9' ? '首刀半径切深' : '每刀 X 进给', m.Xfeed, { unit: 'mm' }) +
      '</div>' +
      '<div class="two-col">' +
      fieldHtml('mt-tail', '退尾长度', m.tail, { unit: 'mm' }) +
      fieldHtml('mt-second', '精车/光刀次数', m.second, { unit: '次', inputmode: 'numeric' }) +
      '</div>' +
      '<div class="two-col">' +
      fieldHtml('mt-R', '刀尖圆弧 R', m.R, { unit: 'mm' }) +
      (isModern ? fieldHtml('mt-starts', '螺纹头数 L', m.starts, { unit: '头', inputmode: 'numeric' }) : fieldHtml('mt-Ssmall', '计算小径', m.Ssmall, { unit: 'mm' })) +
      '</div>' +
      '<div class="res-grid">' +
      '<div class="res-item accent"><div class="rk">中径 d2</div><div class="rv">' + escHtml(m.iin) + '</div></div>' +
      '<div class="res-item amber"><div class="rk">牙高 h</div><div class="rv">' + escHtml(m.high) + '</div></div>' +
      '<div class="res-item"><div class="rk">起点/大径 Slarge</div><div class="rv">' + escHtml(m.Slarge) + '</div></div>' +
      '<div class="res-item"><div class="rk">终点/小径 Ssmall</div><div class="rv">' + escHtml(m.Ssmall) + '</div></div>' +
      '<div class="res-item"><div class="rk">牙顶宽 top</div><div class="rv">' + escHtml(m.top) + '</div></div>' +
      '<div class="res-item"><div class="rk">牙底宽 bottom</div><div class="rv">' + escHtml(m.bottom) + '</div></div>' +
      '</div>' +
      '<div class="btn-row">' +
      '<button id="mt-calc" class="btn btn-primary">生成 ' + sysName + ' 程序</button>' +
      '<button id="mt-lookup" class="btn btn-secondary">查粗牙表</button>' +
      '</div><div id="mt-warn"></div></div>';

    if (m.chengxu) {
      var fname = (state.cfg.progNo || 'O0001') + '.CNC';
      html +=
        '<div class="panel">' +
        '<div class="section-label" style="margin-top:0"><span>CNC 程序 (' + fname + ')</span><span>' + m.chengxu.split('\n').length + ' 行</span></div>' +
        '<div class="gcode-box">' + escHtml(m.chengxu) + '</div>' +
        '<div class="btn-row">' +
        '<button id="mt-copy" class="btn btn-amber">复制</button>' +
        '<button id="mt-save" class="btn btn-green">导出.CNC</button>' +
        '<button id="mt-sim" class="btn btn-primary" style="flex:1.2">▶ 模拟</button>' +
        '</div>' +
        '<div class="btn-row" style="margin-top:8px"><button id="mt-share" class="btn btn-secondary full">分享程序文本</button></div></div>';
    }
    main.innerHTML = html;

    function syncFromDom() {
      m.large = document.getElementById('mt-large').value.trim();
      m.F = document.getElementById('mt-F').value.trim();
      m.long = document.getElementById('mt-long').value.trim();
      m.Xfeed = document.getElementById('mt-Xfeed').value.trim();
      m.tail = document.getElementById('mt-tail').value.trim();
      m.second = document.getElementById('mt-second').value.trim();
      m.R = document.getElementById('mt-R').value.trim();
      var st = document.getElementById('mt-starts'); if (st) m.starts = st.value.trim() || '1';
      var ss = document.getElementById('mt-Ssmall'); if (ss) m.Ssmall = ss.value.trim();
    }
    function recomputeTable(lp, rr) {
      syncFromDom();
      Object.assign(m, Calc.metricThreadTable(m, { lookupPitch: lp, recomputeR: rr }).values);
      renderMetric(main);
    }
    document.querySelectorAll('#mt-sys .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        syncFromDom();
        setPostMode(b.getAttribute('data-val'));
        if (m.chengxu) {
          var isModNow = state.cfg.postMode === 'gsk980tdc' || state.cfg.postMode === 'knd1000tci';
          var res2 = isModNow ? Calc.metricThreadCalculateGSK(m, state.cfg) : Calc.metricThreadCalculateLegacy(m);
          Object.assign(m, res2.values);
        }
        renderMetric(main);
      });
    });
    document.querySelectorAll('#mt-wn .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { syncFromDom(); m.type = b.getAttribute('data-val'); recomputeTable(false, true); });
    });
    document.querySelectorAll('#mt-cycle .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { syncFromDom(); m.type2 = b.getAttribute('data-val'); renderMetric(main); });
    });
    document.getElementById('mt-large').addEventListener('change', function () { recomputeTable(true, true); });
    document.getElementById('mt-F').addEventListener('change', function () { recomputeTable(false, true); });
    document.getElementById('mt-R').addEventListener('change', function () { recomputeTable(false, false); });
    document.getElementById('mt-lookup').addEventListener('click', function () { recomputeTable(true, true); showToast(m.F ? ('粗牙螺距 P=' + m.F) : '未命中粗牙表'); });
    document.getElementById('mt-calc').addEventListener('click', function () {
      var prevL = m.large, prevF = m.F;
      syncFromDom();
      if (m.large !== prevL || m.F !== prevF) {
        Object.assign(m, Calc.metricThreadTable(m, { lookupPitch: m.large !== prevL && !m.F, recomputeR: true }).values);
      }
      var res = isModern ? Calc.metricThreadCalculateGSK(m, state.cfg) : Calc.metricThreadCalculateLegacy(m);
      Object.assign(m, res.values);
      renderMetric(main);
      if (res.messages.length) document.getElementById('mt-warn').innerHTML = '<div class="alert alert-warn">' + escHtml(res.messages.join('；')) + '</div>';
      else showToast('程序生成成功');
    });
    if (m.chengxu) {
      var fname2 = (state.cfg.progNo || 'O0001') + '.CNC';
      document.getElementById('mt-copy').addEventListener('click', function () { copyText(m.chengxu); });
      document.getElementById('mt-save').addEventListener('click', function () { saveCncFile(fname2, m.chengxu); });
      document.getElementById('mt-sim').addEventListener('click', function () { openSimWithCode(m.chengxu); });
      document.getElementById('mt-share').addEventListener('click', function () { shareText('公制螺纹 ' + fname2, m.chengxu); });
    }
    bindLiveSchematic(main, function () { syncFromDom(); return SVG.metricThread(m); });
    bindClearButtons(main);
  }

  function renderAngle(main) {
    var a = state.angle;
    var html =
      '<div class="schematic-wrap">' + SVG.taper(a) + '</div><div class="panel">' +
      '<div class="seg-row" id="ang-mode">' +
      '<button class="seg-btn ' + (a.angleMode === 'angle' ? 'active' : '') + '" data-val="angle">角度 (°)</button>' +
      '<button class="seg-btn ' + (a.angleMode === 'bili' ? 'active' : '') + '" data-val="bili">比例 (1:N)</button>' +
      '<button class="seg-btn ' + (a.angleMode === 'dfm' ? 'active' : '') + '" data-val="dfm">度分秒</button></div>';
    if (a.angleMode === 'angle') html += fieldHtml('ang-angle', '圆锥半角 α (留空则求角度)', a.angle, { unit: '度 °' });
    else if (a.angleMode === 'bili') html += '<div class="two-col">' + fieldHtml('ang-bili0', '比例分子', a.bili0) + fieldHtml('ang-bili1', '比例分母', a.bili1) + '</div><div class="hint" style="margin-bottom:8px">换算半角 α = ' + escHtml(a.angle) + '°</div>';
    else html += '<div class="three-col">' + fieldHtml('ang-dfm0', '度 °', a.dfm0, { inputmode: 'numeric' }) + fieldHtml('ang-dfm1', '分 ′', a.dfm1, { inputmode: 'numeric' }) + fieldHtml('ang-dfm2', '秒 ″', a.dfm2, { inputmode: 'numeric' }) + '</div><div class="hint" style="margin-bottom:8px">换算半角 α = ' + escHtml(a.angle) + '°</div>';
    html +=
      '<div class="two-col">' + fieldHtml('ang-large', '大径 D', a.large, { unit: 'mm' }) + fieldHtml('ang-small', '小径 d', a.small, { unit: 'mm' }) + '</div>' +
      fieldHtml('ang-long', '锥面长度 L (任留空1项求该项)', a.long, { unit: 'mm' }) +
      '<div class="switch-row"><span>启用刀尖圆弧 R 补偿</span><input id="ang-tipKS" type="checkbox" ' + (a.tipKS ? 'checked' : '') + ' /></div>';
    if (a.tipKS) {
      html += '<div class="seg-row" id="ang-nw"><button class="seg-btn ' + (a.XuanZeNW === 'W' ? 'active' : '') + '" data-val="W">外圆 (W)</button>' +
        '<button class="seg-btn ' + (a.XuanZeNW === 'N' ? 'active' : '') + '" data-val="N">内孔 (N)</button></div>' +
        fieldHtml('ang-tip', '刀尖圆弧半径 R', a.tip, { unit: 'mm' });
    }
    html += '<div class="btn-row"><button id="ang-calc" class="btn btn-primary">计算</button><button id="ang-clear" class="btn btn-secondary">清空</button></div><div id="ang-msg"></div>';
    if (a.tipKS && (a.Blarge !== '' || a.Bsmall !== '' || a.Blong !== '')) {
      html += '<div class="section-label"><span>刀尖补偿后尺寸</span></div><div class="res-grid">' +
        '<div class="res-item accent"><div class="rk">补偿大径</div><div class="rv">' + escHtml(a.Blarge) + '</div></div>' +
        '<div class="res-item accent"><div class="rk">补偿小径</div><div class="rv">' + escHtml(a.Bsmall) + '</div></div>' +
        '<div class="res-item amber"><div class="rk">补偿长度</div><div class="rv">' + escHtml(a.Blong) + '</div></div>' +
        '<div class="res-item"><div class="rk">回显角度</div><div class="rv">' + escHtml(a.Zhuanangle) + '</div></div></div>';
    }
    html += '</div>';
    main.innerHTML = html;

    function readA() {
      a.large = document.getElementById('ang-large').value.trim();
      a.small = document.getElementById('ang-small').value.trim();
      a.long = document.getElementById('ang-long').value.trim();
      if (a.angleMode === 'angle') a.angle = document.getElementById('ang-angle').value.trim();
      else if (a.angleMode === 'bili') {
        a.bili0 = document.getElementById('ang-bili0').value.trim();
        a.bili1 = document.getElementById('ang-bili1').value.trim();
        if (a.bili0 !== '' && a.bili1 !== '') Object.assign(a, Calc.angleModeSelect('bili', a).values); else a.angle = '';
      } else {
        a.dfm0 = document.getElementById('ang-dfm0').value.trim();
        a.dfm1 = document.getElementById('ang-dfm1').value.trim();
        a.dfm2 = document.getElementById('ang-dfm2').value.trim();
        if (a.dfm0 !== '' || a.dfm1 !== '' || a.dfm2 !== '') Object.assign(a, Calc.angleModeSelect('dfm', a).values); else a.angle = '';
      }
      if (document.getElementById('ang-tip')) a.tip = document.getElementById('ang-tip').value.trim();
    }
    document.querySelectorAll('#ang-mode .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { readA(); a.angleMode = b.getAttribute('data-val'); Object.assign(a, Calc.angleModeSelect(a.angleMode, a).values); renderAngle(main); });
    });
    document.getElementById('ang-tipKS').addEventListener('change', function (e) { readA(); a.tipKS = e.target.checked; a.Blarge = a.Bsmall = a.Blong = ''; renderAngle(main); });
    document.querySelectorAll('#ang-nw .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { readA(); a.XuanZeNW = b.getAttribute('data-val'); a.Blarge = a.Bsmall = a.Blong = ''; renderAngle(main); });
    });
    document.getElementById('ang-calc').addEventListener('click', function () {
      readA();
      var res = Calc.angleCalculator(a);
      Object.assign(a, res.values); renderAngle(main);
      if (res.messages.length) document.getElementById('ang-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
      else showToast('计算完成');
    });
    document.getElementById('ang-clear').addEventListener('click', function () { a.large = a.small = a.long = a.angle = a.Blarge = a.Bsmall = a.Blong = ''; renderAngle(main); });
    bindLiveSchematic(main, function () { readA(); return SVG.taper(a); });
    bindClearButtons(main);
  }

  function renderMorse(main) {
    var m = state.morse;
    var dispAng = Num.wround(m.angle, 4);
    var optsHtml = Calc.MORSE_TAPERS.map(function (t) {
      return '<option value="' + t.xuhao + '" ' + (Number(m.xuhao) === t.xuhao ? 'selected' : '') + '>' + t.label + ' (' + t.bili + ')</option>';
    }).join('');
    main.innerHTML =
      '<div class="schematic-wrap">' + SVG.taper({ large: m.large, small: m.small, long: m.long, angle: dispAng }) + '</div>' +
      '<div class="panel"><div class="field-group"><label><span>选择莫氏锥号</span><span class="unit">比例 ' + escHtml(m.bili) + ' · 半角 ' + escHtml(dispAng) + '°</span></label>' +
      '<select id="ms-select">' + optsHtml + '</select></div>' +
      '<div class="two-col">' + fieldHtml('ms-large', '大径 D', m.large, { unit: 'mm' }) + fieldHtml('ms-small', '小径 d', m.small, { unit: 'mm' }) + '</div>' +
      fieldHtml('ms-long', '锥度长度 L (三项留空一项求解)', m.long, { unit: 'mm' }) +
      '<div class="btn-row"><button id="ms-calc" class="btn btn-primary">计算</button><button id="ms-clear" class="btn btn-secondary">清空三项</button></div><div id="ms-msg"></div></div>';
    document.getElementById('ms-select').addEventListener('change', function (e) { Object.assign(m, Calc.morseTaperSelect(e.target.value)); m.small = ''; m.long = ''; renderMorse(main); });
    document.getElementById('ms-calc').addEventListener('click', function () {
      m.large = document.getElementById('ms-large').value.trim();
      m.small = document.getElementById('ms-small').value.trim();
      m.long = document.getElementById('ms-long').value.trim();
      var res = Calc.morseTaperCalculate(m); Object.assign(m, res.values); renderMorse(main);
      if (res.messages.length) document.getElementById('ms-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
      else showToast('计算完成');
    });
    document.getElementById('ms-clear').addEventListener('click', function () { m.large = m.small = m.long = ''; renderMorse(main); });
    bindLiveSchematic(main, function () {
      m.large = document.getElementById('ms-large').value.trim();
      m.small = document.getElementById('ms-small').value.trim();
      m.long = document.getElementById('ms-long').value.trim();
      return SVG.taper({ large: m.large, small: m.small, long: m.long, angle: dispAng });
    });
    bindClearButtons(main);
  }

  function renderTri(main) {
    var t = state.tri;
    var isRight = t.type === 'z';
    function cl(v) { return (v === '-5' || v === undefined || v === null) ? '' : v; }
    main.innerHTML =
      '<div class="schematic-wrap">' + SVG.triangle(t) + '</div><div class="panel">' +
      '<div class="seg-row" id="tri-type">' +
      '<button class="seg-btn ' + (isRight ? 'active' : '') + '" data-val="z">直角三角形 (B=90°)</button>' +
      '<button class="seg-btn ' + (!isRight ? 'active' : '') + '" data-val="q">一般三角形</button></div>' +
      '<div class="hint" style="margin-bottom:10px">' + (isRight ? '任填 2 条边或 1 边 + 1 锐角（A 对 b，B 对斜边 c，C 对 a）。' : '填三边(SSS)、两边夹一角(SAS)或两角夹一边(ASA)。') + '</div>' +
      '<div class="three-col">' + fieldHtml('tri-a', '边 a (对C)', cl(t.a)) + fieldHtml('tri-b', '边 b (对A)', cl(t.b)) + fieldHtml('tri-c', '边 c (对B)', cl(t.c)) + '</div>' +
      '<div class="three-col">' + fieldHtml('tri-A', '角 A (°)', cl(t.A)) + fieldHtml('tri-B', '角 B (°)', isRight ? '90' : cl(t.B), { disabled: isRight }) + fieldHtml('tri-C', '角 C (°)', cl(t.C)) + '</div>' +
      '<div class="btn-row"><button id="tri-calc" class="btn btn-primary">计算</button><button id="tri-clear" class="btn btn-secondary">清空</button></div><div id="tri-msg"></div></div>';
    document.querySelectorAll('#tri-type .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { t.type = b.getAttribute('data-val'); t.a = t.b = t.c = t.A = t.C = ''; t.B = t.type === 'z' ? '90' : ''; renderTri(main); });
    });
    document.getElementById('tri-calc').addEventListener('click', function () {
      var inp = {
        type: t.type, a: document.getElementById('tri-a').value.trim(), b: document.getElementById('tri-b').value.trim(),
        c: document.getElementById('tri-c').value.trim(), A: document.getElementById('tri-A').value.trim(),
        B: t.type === 'z' ? '90' : document.getElementById('tri-B').value.trim(), C: document.getElementById('tri-C').value.trim()
      };
      var res = Calc.triangleCalculate(inp); Object.assign(t, res.values); renderTri(main);
      if (res.messages.length) document.getElementById('tri-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
      else showToast('计算完成');
    });
    document.getElementById('tri-clear').addEventListener('click', function () { t.a = t.b = t.c = t.A = t.C = ''; t.B = t.type === 'z' ? '90' : ''; renderTri(main); });
    bindLiveSchematic(main, function () {
      t.a = document.getElementById('tri-a').value.trim();
      t.b = document.getElementById('tri-b').value.trim();
      t.c = document.getElementById('tri-c').value.trim();
      t.A = document.getElementById('tri-A').value.trim();
      if (t.type !== 'z') t.B = document.getElementById('tri-B').value.trim();
      t.C = document.getElementById('tri-C').value.trim();
      return SVG.triangle(t);
    });
    bindClearButtons(main);
  }

  function renderGongcha(main) {
    var g = state.gongcha;
    var codes = g.isHole ? Calc.HOLE_CODES : Calc.SHAFT_CODES;
    if (codes.indexOf(g.code) === -1) g.code = g.isHole ? 'H' : 'h';
    var codeOpts = codes.map(function (c) { return '<option value="' + c + '" ' + (g.code === c ? 'selected' : '') + '>' + c + '</option>'; }).join('');
    var itOpts = [];
    for (var i = 1; i <= 18; i++) itOpts.push('<option value="' + i + '" ' + (Number(g.it) === i ? 'selected' : '') + '>IT' + i + '</option>');

    var html =
      '<div class="schematic-wrap">' + SVG.gongcha(g, g.isHole) + '</div><div class="panel">' +
      '<div class="seg-row" id="gc-kind">' +
      '<button class="seg-btn ' + (!g.isHole ? 'active' : '') + '" data-val="shaft">轴公差 (a~zc)</button>' +
      '<button class="seg-btn ' + (g.isHole ? 'active' : '') + '" data-val="hole">孔公差 (A~ZC)</button></div>' +
      fieldHtml('gc-D', '公称直径 D (0 < D ≤ 3150 · 全 41 档精确)', g.D, { unit: 'mm' }) +
      '<div class="two-col">' +
      '<div class="field-group"><label><span>公差带代号</span></label><select id="gc-code">' + codeOpts + '</select></div>' +
      '<div class="field-group"><label><span>公差等级</span></label><select id="gc-it">' + itOpts.join('') + '</select></div></div>' +
      '<div class="btn-row"><button id="gc-calc" class="btn btn-primary">查询公差</button></div><div id="gc-msg"></div>';
    if (g.IT !== '') {
      html +=
        '<div class="section-label"><span>' + escHtml(g.D) + escHtml(g.code) + escHtml(g.it) + ' 查询结果</span><span>基本尺寸段 ' + escHtml(g.bandRange) + '</span></div>' +
        '<div class="res-grid">' +
        '<div class="res-item accent"><div class="rk">上偏差 ES</div><div class="rv">' + escHtml(g.ES) + '</div></div>' +
        '<div class="res-item accent"><div class="rk">下偏差 EI</div><div class="rv">' + escHtml(g.EI) + '</div></div>' +
        '<div class="res-item"><div class="rk">最大极限尺寸</div><div class="rv">' + escHtml(g.large) + '</div></div>' +
        '<div class="res-item"><div class="rk">最小极限尺寸</div><div class="rv">' + escHtml(g.small) + '</div></div>' +
        '<div class="res-item amber"><div class="rk">标准公差 IT' + escHtml(g.it) + '</div><div class="rv">' + escHtml(g.IT) + ' mm</div></div></div>';
    }
    html += '</div>';
    main.innerHTML = html;

    function runQuery() {
      g.D = document.getElementById('gc-D').value.trim();
      g.code = document.getElementById('gc-code').value;
      g.it = document.getElementById('gc-it').value;
      var res = Calc.gongchaCalculate(g);
      if (res.messages.length) {
        g.IT = g.ES = g.EI = g.large = g.small = '';
        renderGongcha(main);
        document.getElementById('gc-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
      } else { Object.assign(g, res.values); renderGongcha(main); }
    }
    document.querySelectorAll('#gc-kind .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        g.D = document.getElementById('gc-D').value.trim();
        g.isHole = b.getAttribute('data-val') === 'hole';
        g.code = g.isHole ? g.code.toUpperCase() : g.code.toLowerCase();
        g.IT = ''; renderGongcha(main);
      });
    });
    document.getElementById('gc-code').addEventListener('change', runQuery);
    document.getElementById('gc-it').addEventListener('change', runQuery);
    document.getElementById('gc-calc').addEventListener('click', runQuery);
    bindLiveSchematic(main, function () {
      g.D = document.getElementById('gc-D').value.trim();
      g.code = document.getElementById('gc-code').value;
      g.it = document.getElementById('gc-it').value;
      return SVG.gongcha(g, g.isHole);
    });
    bindClearButtons(main);
  }

  function renderMeasure(main) {
    var mode = state.measureMode;
    var modeTabs =
      '<div class="seg-row" id="lw-ver">' +
      '<button class="seg-btn ' + (mode === 'new' ? 'active' : '') + '" data-val="new">新版测量 (推荐量针+双向)</button>' +
      '<button class="seg-btn ' + (mode === 'old' ? 'active' : '') + '" data-val="old">旧版测量 (5类+英美表)</button></div>';

    if (mode === 'new') {
      var mn = state.measureNew;
      var bnd = Ext.threadWireBounds(mn.angle, mn.luoju);
      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.threadMeasure({ sanzhen: mn.Mzhi, shijiin: mn.zhongjing, gangzhen: mn.liangzhen, angle: mn.angle }) + '</div>' +
        '<div class="panel">' + modeTabs +
        '<div class="seg-row" id="lwn-kind">' +
        '<button class="seg-btn ' + (mn.sanzhen ? 'active' : '') + '" data-val="1">三针测量</button>' +
        '<button class="seg-btn ' + (!mn.sanzhen ? 'active' : '') + '" data-val="0">单针测量</button></div>' +
        '<div class="two-col">' +
        fieldHtml('lwn-D', mn.sanzhen ? '大径 (选填)' : '实测大径 (必填)', mn.large, { unit: 'mm' }) +
        fieldHtml('lwn-P', '螺距 P', mn.luoju, { unit: 'mm' }) +
        '</div><div class="two-col">' +
        fieldHtml('lwn-a', '牙型角 α', mn.angle, { unit: '°' }) +
        fieldHtml('lwn-w', '量针直径 d0', mn.liangzhen, { unit: 'mm' }) +
        '</div>' +
        '<div class="hint" style="margin-bottom:8px;color:#38bdf8">最佳量针 ≈ ' + escHtml(bnd.best) + ' mm' +
        (bnd.max ? (' · 可用范围 ' + escHtml(bnd.min) + ' ~ ' + escHtml(bnd.max) + ' mm') : '') + '</div>' +
        '<div class="two-col">' +
        fieldHtml('lwn-M', '实测 M 值 (任填一项)', mn.Mzhi, { unit: 'mm' }) +
        fieldHtml('lwn-d2', '实际中径 d2 (任填一项)', mn.zhongjing, { unit: 'mm' }) +
        '</div>' +
        '<div class="btn-row"><button id="lwn-calc" class="btn btn-primary">双向互算</button><button id="lwn-usebest" class="btn btn-secondary">填入最佳针</button></div>' +
        '<div id="lwn-msg"></div></div>';

      document.querySelectorAll('#lw-ver .seg-btn').forEach(function (b) { b.addEventListener('click', function () { state.measureMode = b.getAttribute('data-val'); renderMeasure(main); }); });
      document.querySelectorAll('#lwn-kind .seg-btn').forEach(function (b) { b.addEventListener('click', function () { mn.sanzhen = b.getAttribute('data-val') === '1'; renderMeasure(main); }); });
      document.getElementById('lwn-M').addEventListener('input', function () { document.getElementById('lwn-d2').value = ''; });
      document.getElementById('lwn-d2').addEventListener('input', function () { document.getElementById('lwn-M').value = ''; });
      document.getElementById('lwn-usebest').addEventListener('click', function () {
        mn.luoju = document.getElementById('lwn-P').value.trim();
        mn.angle = document.getElementById('lwn-a').value.trim();
        mn.liangzhen = String(Ext.threadWireBounds(mn.angle, mn.luoju).best);
        renderMeasure(main);
      });
      document.getElementById('lwn-calc').addEventListener('click', function () {
        mn.large = document.getElementById('lwn-D').value.trim();
        mn.luoju = document.getElementById('lwn-P').value.trim();
        mn.angle = document.getElementById('lwn-a').value.trim();
        mn.liangzhen = document.getElementById('lwn-w').value.trim();
        mn.Mzhi = document.getElementById('lwn-M').value.trim();
        mn.zhongjing = document.getElementById('lwn-d2').value.trim();
        var res = Ext.threadMeasureNewCalculate(mn);
        if (res.messages.length) document.getElementById('lwn-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        else { Object.assign(mn, res.values); renderMeasure(main); showToast('计算完成'); }
      });
      bindLiveSchematic(main, function () {
        mn.large = document.getElementById('lwn-D').value.trim();
        mn.luoju = document.getElementById('lwn-P').value.trim();
        mn.angle = document.getElementById('lwn-a').value.trim();
        mn.liangzhen = document.getElementById('lwn-w').value.trim();
        mn.Mzhi = document.getElementById('lwn-M').value.trim();
        mn.zhongjing = document.getElementById('lwn-d2').value.trim();
        return SVG.threadMeasure({ sanzhen: mn.Mzhi, shijiin: mn.zhongjing, gangzhen: mn.liangzhen, angle: mn.angle });
      });
      bindClearButtons(main);
      return;
    }

    var m = state.measure;
    var typeOpts = Calc.THREAD_MEASURE_TYPES.map(function (t) { return '<option value="' + t.id + '" ' + (m.daihao === t.id ? 'selected' : '') + '>' + t.name + '</option>'; }).join('');
    var specRow = '';
    if (m.daihao === 'yingzhi') specRow = '<div class="field-group"><label><span>英制规格快速代入</span></label><select id="lw-spec"><option value="">-- 选择英制规格 --</option>' + Calc.YINGZHI_SPECS.map(function (p) { return '<option value="' + p[1] + '">' + p[0] + ' (Ø' + p[1] + ')</option>'; }).join('') + '</select></div>';
    else if (m.daihao === 'meizhi') specRow = '<div class="field-group"><label><span>美制规格快速代入</span></label><select id="lw-spec"><option value="">-- 选择美制规格 --</option>' + Calc.MEIZHI_SPECS.map(function (p) { return '<option value="' + p[1] + '">' + p[0] + ' (Ø' + p[1] + ')</option>'; }).join('') + '</select></div>';

    var html =
      '<div class="schematic-wrap">' + SVG.threadMeasure(m) + '</div><div class="panel">' + modeTabs +
      '<div class="two-col"><div class="field-group"><label><span>螺纹类型</span></label><select id="lw-type">' + typeOpts + '</select></div>' +
      fieldHtml('lw-angle', '牙型角 α', m.angle, { unit: '°' }) + '</div>' + specRow +
      '<div class="two-col">' + fieldHtml('lw-large', '理论大径', m.large, { unit: 'mm' }) + fieldHtml('lw-SJlarge', '实测大径', m.SJlarge, { unit: 'mm' }) + '</div>' +
      '<div class="two-col">' + fieldHtml('lw-F', '螺距 P', m.F, { unit: 'mm' }) + fieldHtml('lw-gangzhen', '钢针直径 d0', m.gangzhen, { unit: 'mm' }) + '</div>' +
      '<div class="btn-row"><button id="lw-calc" class="btn btn-primary">计算测量值</button><button id="lw-clear" class="btn btn-secondary">清空</button></div><div id="lw-msg"></div>';
    if (m.sanzhen !== '') {
      html += '<div class="res-grid">' +
        '<div class="res-item accent"><div class="rk">三针测量值 M</div><div class="rv">' + escHtml(m.sanzhen) + '</div></div>' +
        '<div class="res-item accent"><div class="rk">单针测量值</div><div class="rv">' + escHtml(m.danzhen) + '</div></div>' +
        '<div class="res-item"><div class="rk">实际中径 d2</div><div class="rv">' + escHtml(m.shijiin) + '</div></div>' +
        '<div class="res-item amber"><div class="rk">参考最佳量针</div><div class="rv">≈ ' + escHtml(m._bestWire) + '</div></div></div>';
    }
    html += '</div>';
    main.innerHTML = html;

    document.querySelectorAll('#lw-ver .seg-btn').forEach(function (b) { b.addEventListener('click', function () { state.measureMode = b.getAttribute('data-val'); renderMeasure(main); }); });
    document.getElementById('lw-type').addEventListener('change', function (e) {
      m.daihao = e.target.value;
      var f = Calc.THREAD_MEASURE_TYPES.find(function (x) { return x.id === m.daihao; });
      if (f) m.angle = String(f.angle); m.sanzhen = m.danzhen = m.shijiin = ''; renderMeasure(main);
    });
    var sp = document.getElementById('lw-spec');
    if (sp) sp.addEventListener('change', function () { if (sp.value) { m.large = m.SJlarge = sp.value; renderMeasure(main); } });
    document.getElementById('lw-calc').addEventListener('click', function () {
      m.angle = document.getElementById('lw-angle').value.trim();
      m.large = document.getElementById('lw-large').value.trim();
      m.SJlarge = document.getElementById('lw-SJlarge').value.trim();
      m.F = document.getElementById('lw-F').value.trim();
      m.gangzhen = document.getElementById('lw-gangzhen').value.trim();
      var res = Calc.threadMeasureCalculate(m); Object.assign(m, res.values); renderMeasure(main);
      if (res.messages.length) document.getElementById('lw-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
      else showToast('计算完成');
    });
    document.getElementById('lw-clear').addEventListener('click', function () { m.large = m.SJlarge = m.F = m.gangzhen = m.sanzhen = m.danzhen = m.shijiin = ''; renderMeasure(main); });
    bindLiveSchematic(main, function () {
      m.angle = document.getElementById('lw-angle').value.trim();
      m.large = document.getElementById('lw-large').value.trim();
      m.SJlarge = document.getElementById('lw-SJlarge').value.trim();
      m.F = document.getElementById('lw-F').value.trim();
      m.gangzhen = document.getElementById('lw-gangzhen').value.trim();
      return SVG.threadMeasure(m);
    });
    bindClearButtons(main);
  }

  function renderTrig(main) {
    var t = state.trig;
    main.innerHTML =
      '<div class="schematic-wrap">' + SVG.trig(t) + '</div><div class="panel">' +
      '<div class="hint" style="margin-bottom:10px">任填一项反算其余三项（按原优先级：角度 → tan → sin → cos）。</div>' +
      '<div class="two-col">' + fieldHtml('tg-angle', '角度 α', t.angle, { unit: '度 °' }) + fieldHtml('tg-tan', '正切 tan(α)', t.tan) + '</div>' +
      '<div class="two-col">' + fieldHtml('tg-sin', '正弦 sin(α)', t.sin) + fieldHtml('tg-cos', '余弦 cos(α)', t.cos) + '</div>' +
      '<div class="btn-row"><button id="tg-calc" class="btn btn-primary">计算</button><button id="tg-clear" class="btn btn-secondary">全部清空</button></div><div id="tg-msg"></div></div>';
    ['tg-angle', 'tg-tan', 'tg-sin', 'tg-cos'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', function () {
        ['tg-angle', 'tg-tan', 'tg-sin', 'tg-cos'].forEach(function (o) { if (o !== id) document.getElementById(o).value = ''; });
      });
    });
    document.getElementById('tg-calc').addEventListener('click', function () {
      var res = Calc.triangleFromOneValue({
        angle: document.getElementById('tg-angle').value.trim(), tan: document.getElementById('tg-tan').value.trim(),
        sin: document.getElementById('tg-sin').value.trim(), cos: document.getElementById('tg-cos').value.trim()
      });
      Object.assign(t, res.values); renderTrig(main);
      if (res.messages.length) document.getElementById('tg-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
      else showToast('计算完成');
    });
    document.getElementById('tg-clear').addEventListener('click', function () { t.angle = t.tan = t.sin = t.cos = ''; renderTrig(main); });
    bindLiveSchematic(main, function () {
      return SVG.trig({
        angle: document.getElementById('tg-angle').value.trim(),
        tan: document.getElementById('tg-tan').value.trim(),
        sin: document.getElementById('tg-sin').value.trim(),
        cos: document.getElementById('tg-cos').value.trim()
      });
    });
    bindClearButtons(main);
  }

  function renderG98(main) {
    var g = state.g98;
    main.innerHTML =
      '<div class="panel">' +
      '<div class="hint" style="margin-bottom:10px">第 4 批定稿（72/72 边界一致）：转速必填，填 G99 每转进给正算 G98 整数进给，留空 G99 填 G98 反算 G99（保留最多 3 位小数）。</div>' +
      fieldHtml('g98-s', '主轴转速 S (必填)', g.zhuansu, { unit: 'r/min', inputmode: 'numeric' }) +
      '<div class="two-col">' + fieldHtml('g98-99', 'G99 每转进给', g.Gjiu, { unit: 'mm/r' }) + fieldHtml('g98-98', 'G98 每分进给', g.Gba, { unit: 'mm/min' }) + '</div>' +
      '<div class="btn-row"><button id="g98-calc" class="btn btn-primary">换算</button><button id="g98-clear" class="btn btn-secondary">清空进给</button></div><div id="g98-msg"></div>' +
      (g.Gba !== '' && g.Gjiu !== '' ? (
        '<div class="res-grid"><div class="res-item accent"><div class="rk">G98 指令</div><div class="rv">G98 F' + escHtml(g.Gba) + '</div></div>' +
        '<div class="res-item"><div class="rk">G99 指令</div><div class="rv">G99 F' + escHtml(g.Gjiu) + '</div></div></div>'
      ) : '') + '</div>';
    document.getElementById('g98-99').addEventListener('input', function () { document.getElementById('g98-98').value = ''; });
    document.getElementById('g98-98').addEventListener('input', function () { document.getElementById('g98-99').value = ''; });
    document.getElementById('g98-calc').addEventListener('click', function () {
      g.zhuansu = document.getElementById('g98-s').value;
      g.Gjiu = document.getElementById('g98-99').value;
      g.Gba = document.getElementById('g98-98').value;
      var res = Calc.g98g99Calculate(g);
      if (res.messages.length) document.getElementById('g98-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
      else { Object.assign(g, res.values); renderG98(main); showToast('换算完成'); }
    });
    document.getElementById('g98-clear').addEventListener('click', function () { g.Gjiu = ''; g.Gba = ''; renderG98(main); });
    bindClearButtons(main);
  }

  function renderGSKRef(main) {
    var tab = state.refTab;
    var listHtml = '';
    if (tab === 'g') listHtml = Ref.G_CODES.map(function (it) { return '<div class="ref-row"><div class="ref-head"><span class="ref-code">' + it.code + '</span><span class="tag tag-gsk">' + it.grp + ' 组</span></div><div class="ref-name" style="margin-top:2px">' + it.name + '</div><div class="ref-note">' + it.note + '</div></div>'; }).join('');
    else if (tab === 'm') listHtml = Ref.M_CODES.map(function (it) { return '<div class="ref-row"><div class="ref-head"><span class="ref-code">' + it.code + '</span><span class="ref-name">' + it.name + '</span></div><div class="ref-note">' + it.note + '</div></div>'; }).join('');
    else if (tab === 'knd') {
      listHtml = '<div class="alert alert-warn" style="margin-top:0;margin-bottom:8px">基于凯恩帝 K1000T-Ci 编程手册 (V3.1.13a G代码体系A) 与广数 980TDc 逐项比对整理：</div>' +
        (Ref.KND_DIFF || []).map(function (it) {
          return '<div class="ref-row"><div class="ref-head"><span class="ref-code">' + escHtml(it.item) + '</span></div>' +
            '<div class="ref-note"><b style="color:#38bdf8">广数 980TDc：</b>' + escHtml(it.gsk) + '</div>' +
            '<div class="ref-note" style="margin-top:3px"><b style="color:#fbbf24">凯恩帝 K1000T-Ci：</b>' + escHtml(it.knd) + '</div></div>';
        }).join('') +
        '<div class="section-label"><span>K1000T-Ci 常见关键报警</span></div>' +
        (Ref.KND_ALARMS || []).map(function (it) {
          return '<div class="ref-row"><div class="ref-head"><span class="ref-code" style="color:#fca5a5">' + escHtml(it.code) + '</span><span class="ref-name">' + escHtml(it.title) + '</span></div><div class="ref-note">排查：' + escHtml(it.fix) + '</div></div>';
        }).join('');
    } else if (tab === 'alm') listHtml = Ref.ALARMS.map(function (it) { return '<div class="ref-row"><div class="ref-head"><span class="ref-code" style="color:#fca5a5">报警 ' + it.code + '</span><span class="ref-name">' + it.title + '</span></div><div class="ref-note">排查：' + it.fix + '</div></div>'; }).join('');
    else listHtml = '<div class="alert alert-warn" style="margin-top:0;margin-bottom:8px">广数 980TDc 前/后刀座的 G41/G42 互反；凯恩帝 K1000T-Ci (手册P181) 规定 G41/G42 一律按后刀架方式编程！假想刀尖 T1~T8 偏移矢量一致。</div>' +
      Ref.TOOL_NOSE_DIR.map(function (it) { return '<div class="ref-row"><div class="ref-head"><span class="ref-code">' + it.t + '</span><span class="tag tag-a">ΔX=' + it.dx + ', ΔZ=' + it.dz + '</span></div><div class="ref-note">' + it.desc + '</div></div>'; }).join('');

    main.innerHTML =
      '<div class="seg-row" id="ref-tabs">' +
      '<button class="seg-btn ' + (tab === 'knd' ? 'active' : '') + '" data-val="knd">K1000T-Ci差异</button>' +
      '<button class="seg-btn ' + (tab === 'g' ? 'active' : '') + '" data-val="g">G代码</button>' +
      '<button class="seg-btn ' + (tab === 'm' ? 'active' : '') + '" data-val="m">M代码</button>' +
      '<button class="seg-btn ' + (tab === 't' ? 'active' : '') + '" data-val="t">刀尖T</button>' +
      '<button class="seg-btn ' + (tab === 'alm' ? 'active' : '') + '" data-val="alm">报警</button></div>' +
      '<div class="ref-list">' + listHtml + '</div>';
    document.querySelectorAll('#ref-tabs .seg-btn').forEach(function (b) { b.addEventListener('click', function () { state.refTab = b.getAttribute('data-val'); renderGSKRef(main); }); });
  }

  // Router with multi-level back stack (Home -> Level-2 Card Panel -> Level-3 Form -> 2D Sim)
  var TITLES = {
    home: '车工计算 · 离线版', metric: '公制螺纹编程',
    xthread: '多种螺纹编程', xthread_detail: '螺纹编程',
    groove: '各种槽编程', groove_detail: '切槽编程', groove_numbered: '全部 44 种编号槽型',
    arc: '圆弧接点编程', arc_detail: '圆弧接点',
    macro: '宏程序全集', macro_detail: '宏程序生成',
    sim: '2D 刀路模拟',
    angle: '角度 / 锥度计算', morse: '莫氏锥度', tri: '解三角形', gongcha: '公差等级查询',
    ydf: '圆等分孔', g98: 'G98 ↔ G99 换算', measure: '螺纹三针 / 单针测量',
    duijiao: '对角计算', cailiao: '材料重量计算', trig: '三角函数反算表',
    guangjiedu: '光洁度计算', hengxiansu: '恒线速计算', zxk: '中心孔样式 GB/T 145',
    gskref: '数控系统速查 (980TDc / K1000T-Ci)'
  };

  function navigate(route, opts) {
    opts = opts || {};
    extViews.stopSimAnim();
    if (route === 'home') {
      state.navStack = [];
    } else if (!opts.replace && state.route && state.route !== route) {
      state.navStack.push(state.route);
    }
    state.route = route;
    document.getElementById('topbar-title').textContent = opts.title || TITLES[route] || '车工计算';
    document.getElementById('btn-back').classList.toggle('hidden', route === 'home');
    var main = document.getElementById('main-content');
    window.scrollTo(0, 0);

    var routes = {
      home: renderHome, metric: renderMetric, angle: renderAngle, morse: renderMorse,
      tri: renderTri, gongcha: renderGongcha, measure: renderMeasure, trig: renderTrig,
      g98: renderG98, gskref: renderGSKRef,
      ydf: extViews.renderYdf, duijiao: extViews.renderDuijiao, cailiao: extViews.renderCailiao,
      guangjiedu: extViews.renderGuangjiedu, hengxiansu: extViews.renderHengxiansu, zxk: extViews.renderZxk,
      xthread: extViews.renderXThreadMenu, xthread_detail: extViews.renderXThreadDetail,
      groove: extViews.renderGrooveMenu, groove_detail: extViews.renderGrooveDetail,
      groove_numbered: extViews.renderGrooveNumberedMenu,
      arc: extViews.renderArcMenu, arc_detail: extViews.renderArcDetail,
      macro: extViews.renderMacroMenu, macro_detail: extViews.renderMacroDetail,
      sim: extViews.renderSim
    };
    (routes[route] || renderHome)(main);
  }

  function goBack() {
    if (state.navStack.length > 0) {
      var prev = state.navStack.pop();
      navigate(prev, { replace: true });
      return true;
    }
    if (state.route !== 'home') {
      navigate('home', { replace: true });
      return true;
    }
    return false;
  }

  function syncSettingsUI() {
    var c = state.cfg;
    ['postMode', 'incSystem', 'turret'].forEach(function (k) {
      document.querySelectorAll('#cfg-' + k + ' .seg-btn').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-val') === c[k]);
      });
    });
    document.getElementById('cfg-toolCode').value = c.toolCode;
    document.getElementById('cfg-spindleRpm').value = c.spindleRpm;
    document.getElementById('cfg-progNo').value = c.progNo;
    document.getElementById('cfg-fedMax').value = c.fedMax;
  }
  function openSettings() { syncSettingsUI(); document.getElementById('settings-modal').classList.remove('hidden'); }
  function closeSettings() { document.getElementById('settings-modal').classList.add('hidden'); }

  document.getElementById('btn-settings').addEventListener('click', openSettings);
  document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
  document.getElementById('btn-back').addEventListener('click', function () { goBack(); });

  ['cfg-postMode', 'cfg-incSystem', 'cfg-turret'].forEach(function (gid) {
    var key = gid.replace('cfg-', '');
    document.querySelectorAll('#' + gid + ' .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var val = b.getAttribute('data-val');
        state.cfg[key] = val;
        if (key === 'postMode') {
          var curFed = parseInt(document.getElementById('cfg-fedMax').value, 10);
          if (val === 'knd1000tci' && curFed === 15000) state.cfg.fedMax = 48000;
          else if (val === 'gsk980tdc' && curFed === 48000) state.cfg.fedMax = 15000;
        }
        syncSettingsUI();
      });
    });
  });

  document.getElementById('btn-save-settings').addEventListener('click', function () {
    var tCode = document.getElementById('cfg-toolCode').value.trim().toUpperCase();
    if (!/^T\d{4}$/.test(tCode)) return showToast('刀号格式须为 4 位如 T0202');
    var pNo = document.getElementById('cfg-progNo').value.trim().toUpperCase();
    if (!/^O\d{1,4}$/.test(pNo)) return showToast('程序号格式须为 O0001~O9999');
    state.cfg.toolCode = tCode;
    state.cfg.progNo = 'O' + pNo.slice(1).padStart(4, '0');
    state.cfg.spindleRpm = parseInt(document.getElementById('cfg-spindleRpm').value, 10) || 500;
    state.cfg.fedMax = parseInt(document.getElementById('cfg-fedMax').value, 10) || (state.cfg.postMode === 'knd1000tci' ? 48000 : 15000);
    saveCfg(state.cfg);
    updateTopbarCfgPill();
    closeSettings();
    showToast('机床配置已保存');
    navigate(state.route, { replace: true });
  });

  window.onAndroidBack = function () {
    if (!document.getElementById('settings-modal').classList.contains('hidden')) { closeSettings(); return true; }
    return goBack();
  };

  updateTopbarCfgPill();
  navigate('home', { replace: true });
})();
