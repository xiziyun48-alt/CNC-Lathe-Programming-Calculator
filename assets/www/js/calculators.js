/**
 * Offline Calculation Engines for 车工计算 (Android Edition)
 * Covers all verified Batch 1 + Batch 2 formulas, complete GongCha table,
 * G98/G99 candidate conversion, and GSK980TDc enhanced CNC post-processing.
 */
(function (root) {
  'use strict';

  var N = root.CGNum || (typeof require !== 'undefined' ? require('./numeric.js') : null);

  // =========================================================================
  // 1. 三角函数反算 (pages/SanJiaoHanShu/SanJiaoHanShu) — Grade A
  // =========================================================================
  function triangleFromOneValue(values) {
    var out = Object.assign({}, values);
    var messages = [];

    if (!N.isEmpty(out.angle)) {
      var a = Number(out.angle);
      out.tan = N.wround(N.degTan(a), 4);
      out.sin = N.wround(N.degSin(a), 4);
      out.cos = N.wround(N.degCos(a), 4);
    } else if (!N.isEmpty(out.tan)) {
      out.angle = N.wround(N.degAtan(Number(out.tan)), 4);
      var a1 = Number(out.angle);
      out.sin = N.wround(N.degSin(a1), 4);
      out.cos = N.wround(N.degCos(a1), 4);
    } else if (!N.isEmpty(out.sin)) {
      out.angle = N.wround(N.degAsin(Number(out.sin)), 4);
      var a2 = Number(out.angle);
      out.tan = N.wround(N.degTan(a2), 4);
      out.cos = N.wround(N.degCos(a2), 4);
    } else if (!N.isEmpty(out.cos)) {
      out.angle = N.wround(N.degAcos(Number(out.cos)), 4);
      var a3 = Number(out.angle);
      out.tan = N.wround(N.degTan(a3), 4);
      out.sin = N.wround(N.degSin(a3), 4);
    } else {
      messages.push('任填一项数据可以计算其他数据');
    }
    return { values: out, messages: messages };
  }

  // =========================================================================
  // 2. 莫氏锥度 (pages/JiaoDuJiSuan/moshizhui) — Grade A
  // =========================================================================
  var MORSE_TAPERS = [
    { xuhao: 0, label: '莫氏 0 号 (MT0)', bili: '1:19.212', large: '9.045', ratio: 19.212 },
    { xuhao: 1, label: '莫氏 1 号 (MT1)', bili: '1:20.047', large: '12.065', ratio: 20.047 },
    { xuhao: 2, label: '莫氏 2 号 (MT2)', bili: '1:20.020', large: '17.78', ratio: 20.02 },
    { xuhao: 3, label: '莫氏 3 号 (MT3)', bili: '1:19.922', large: '23.825', ratio: 19.922 },
    { xuhao: 4, label: '莫氏 4 号 (MT4)', bili: '1:19.254', large: '31.267', ratio: 19.254 },
    { xuhao: 5, label: '莫氏 5 号 (MT5)', bili: '1:19.002', large: '44.399', ratio: 19.002 },
    { xuhao: 6, label: '莫氏 6 号 (MT6)', bili: '1:19.180', large: '63.348', ratio: 19.18 }
  ];

  function morseTaperSelect(index) {
    var m = MORSE_TAPERS[Number(index)] || MORSE_TAPERS[0];
    return {
      xuhao: m.xuhao,
      bili: m.bili,
      angle: N.degAtan(1 / m.ratio / 2),
      large: m.large
    };
  }

  function morseTaperCalculate(values) {
    var out = Object.assign({}, values);
    var messages = [];
    var angle = Number(out.angle);

    if (N.isEmpty(out.small)) {
      if (!N.isEmpty(out.long) && !N.isEmpty(out.large)) {
        out.small = N.wround(Number(out.large) - Number(out.long) * N.degTan(angle) * 2, 3);
      } else {
        messages.push('计算小径需要填写 大径  长度');
      }
    }
    if (N.isEmpty(out.long)) {
      if (!N.isEmpty(out.small) && !N.isEmpty(out.large)) {
        out.long = N.wround((Number(out.large) - Number(out.small)) / 2 / N.degTan(angle), 3);
      } else {
        messages.push('计算长度需要填写 大径  小径');
      }
    }
    if (N.isEmpty(out.large)) {
      if (!N.isEmpty(out.small) && !N.isEmpty(out.long)) {
        out.large = N.wround(Number(out.small) + Number(Number(out.long) * N.degTan(angle) * 2), 3);
      } else {
        messages.push('计算长度需要填写 长度 小径');
      }
    }
    return { values: out, messages: messages };
  }

  // =========================================================================
  // 3. 螺纹三针/单针测量 (pages/qita/LuoWenCeLiangJ) — Grade A
  // =========================================================================
  var YINGZHI_SPECS = [
    ['1/16', 7.723], ['1/8', 9.728], ['1/4', 13.157], ['3/8', 16.662],
    ['1/2', 20.955], ['5/8', 22.911], ['3/4', 26.441], ['7/8', 30.201],
    ['1', 33.249], ['1 1/8', 37.897], ['1 1/4', 41.91], ['1 1/2', 47.803],
    ['1 3/4', 53.746], ['2', 59.614], ['2 1/4', 65.71], ['2 1/2', 75.184],
    ['2 3/4', 81.534], ['3', 87.884], ['3 1/2', 100.33], ['4', 113.03],
    ['4 1/2', 125.73], ['5', 138.43], ['5 1/2', 151.13], ['6', 163.83]
  ];

  var MEIZHI_SPECS = [
    ['#0', 1.524], ['#1', 1.854], ['#2', 2.184], ['#3', 2.515],
    ['#4', 2.845], ['#5', 3.175], ['#6', 3.505], ['#8', 4.166],
    ['#10', 4.826], ['#12', 5.486], ['1/4', 6.35], ['5/16', 7.938],
    ['3/8', 9.525], ['7/16', 11.113], ['1/2', 12.7], ['9/16', 14.288],
    ['5/8', 15.875], ['3/4', 19.05], ['7/8', 22.225], ['1', 25.4],
    ['1 1/8', 28.575], ['1 1/4', 31.75], ['1 3/8', 34.925], ['1 1/2', 38.1],
    ['1 3/4', 44.45], ['2', 50.8]
  ];

  var THREAD_MEASURE_TYPES = [
    { id: 'gongzhi', name: '公制 M (60°)', angle: 60 },
    { id: 'yingzhi', name: '英制 (55°)', angle: 55 },
    { id: 'tixing', name: '梯形 Tr (30°)', angle: 30 },
    { id: 'meizhi', name: '美制 UN (60°)', angle: 60 },
    { id: 'wogan', name: '蜗杆 ZA (40°)', angle: 40 }
  ];

  function threadMeasureCalculate(values) {
    var out = Object.assign({
      sanzhen: '', danzhen: '', shijiin: '',
      daihao: 'gongzhi', large: 30, F: 3.5, SJlarge: 30, angle: 60, gangzhen: 2
    }, values);

    var e = out.large, n = out.SJlarge, a = out.F, i = out.gangzhen;
    if (N.isEmpty(e) || N.isEmpty(n) || N.isEmpty(a) || N.isEmpty(i)) {
      return { values: out, messages: ['必须填写所有数据'] };
    }

    var angle = Number(out.angle);
    var o = N.degSin(angle / 2);
    var l = 1 / N.degTan(angle / 2);
    var kind = out.daihao;

    if (kind === 'wogan') {
      var s = N.wround(Number(e) - Number(a) / 3.1415926 * 2, 3);
      out.shijiin = N.wround(s, 3);
      var h = Number(a) / 3.1415926;
      out.sanzhen = N.wround(
        Number(e) - 2 * (
          Number((Number(a) - 0.843 * h) / (2 * N.degTan(angle / 2)))
          + Number(Number(i) / 2)
          - Number(i) / 2 / o
        ) + Number(2 * Number(i)),
        3
      );
      out.danzhen = N.isEmpty(n) ? '' : N.wround((Number(out.sanzhen) - Number(n)) / 2 + Number(n), 3);
    } else {
      var s2;
      if (kind === 'yingzhi') s2 = Number(e) - 0.64 * Number(a);
      else if (kind === 'tixing') s2 = Number(e) - 0.5 * Number(a);
      else s2 = Number(e) - 0.6495 * Number(a);
      out.shijiin = N.wround(s2, 3);
      out.sanzhen = N.wround(
        Number(s2) + Number(i) * (1 + 1 / o) - Number(a) / 2 * l,
        3
      );
      out.danzhen = N.isEmpty(n) ? '' : N.wround((Number(out.sanzhen) + Number(n)) / 2, 3);
    }

    // Helpful best-wire recommendation (engineering aid, non-intrusive)
    var bestWire = N.wround(Number(a) / (2 * N.degCos(angle / 2)), 3);
    out._bestWire = bestWire;
    return { values: out, messages: [] };
  }

  // =========================================================================
  // 4. 角度/锥度计算 + 刀尖补偿 (pages/JiaoDuJiSuan/JiaoDuJiSuan) — Grade A
  // =========================================================================
  function angleModeSelect(mode, values) {
    var out = Object.assign({}, values);
    if (mode === 'angle') {
      out.angleKS = true; out.biliKS = false; out.dfmKS = false;
      out.Zhuanangle = out.angle;
    } else if (mode === 'bili') {
      out.angleKS = false; out.biliKS = true; out.dfmKS = false;
      out.Zhuanangle = String(out.bili0) + ':' + String(out.bili1);
      out.angle = N.wround(N.degAtan(Number(out.bili0) / (2 * Number(out.bili1))), 3);
    } else {
      out.angleKS = false; out.biliKS = false; out.dfmKS = true;
      out.Zhuanangle = String(out.dfm0) + '°' + String(out.dfm1) + "'" + String(out.dfm2) + '"';
      out.angle = N.wround(Number(out.dfm0) + Number(Number(out.dfm1) / 60) + Number(Number(out.dfm2) / 3600), 4);
    }
    return { values: out, messages: [] };
  }

  function angleCalculator(values) {
    var out = Object.assign({}, values);
    var messages = [];
    out.Blarge = '';
    out.Blong = '';
    out.Bsmall = '';

    var e = N.appAdd(out.large);
    var n = N.appAdd(out.small);
    var a = N.appAdd(out.long);
    var i = N.appAdd(out.angle);
    var o = '1';

    if (String(i) === '-5') {
      if (String(a) !== '-5' && String(e) !== '-5' && String(n) !== '-5') {
        out.angle = N.wround(N.degAtan((Number(e) - Number(n)) / 2 / Number(a)), 3);
        o = '2';
        if (out.angleKS === true) {
          out.Zhuanangle = out.angle;
        } else if (out.biliKS === true) {
          out.bili1 = N.wround(1 / N.degTan(Number(out.angle)) / 2, 3);
          out.bili0 = 1;
          out.Zhuanangle = String(out.bili0) + ':' + String(out.bili1);
        } else {
          var ang = Number(out.angle);
          out.dfm0 = parseInt(ang, 10);
          out.dfm1 = parseInt(60 * (ang - out.dfm0), 10);
          out.dfm2 = parseInt(60 * (60 * (ang - out.dfm0) - out.dfm1), 10);
          out.Zhuanangle = String(out.dfm0) + '°' + String(out.dfm1) + "'" + String(out.dfm2) + '"';
        }
      } else {
        messages.push('计算角度需要填写 大径 小径 长度');
      }
    } else if (String(e) === '-5') {
      if (String(a) !== '-5' && String(i) !== '-5' && String(n) !== '-5') {
        out.large = N.wround(Number(n) + Number(N.degTan(Number(i)) * Number(a) * 2), 3);
        o = '2';
      } else {
        messages.push('计算大径需要填写 小径 角度 长度');
      }
    } else if (String(n) === '-5') {
      if (String(a) !== '-5' && String(i) !== '-5' && String(e) !== '-5') {
        out.small = N.wround(Number(e) - N.degTan(Number(i)) * Number(a) * 2, 3);
        o = '2';
      } else {
        messages.push('计算小径需要填写 大径 角度 长度');
      }
    } else if (String(a) === '-5') {
      if (String(n) !== '-5' && String(i) !== '-5' && String(e) !== '-5') {
        out.long = N.wround((Number(e) - Number(n)) / 2 / N.degTan(Number(i)), 3);
        o = '2';
      } else {
        messages.push('计算长度需要填写 大径 角度 角度');
      }
    } else {
      out.long = N.wround((Number(e) - Number(n)) / 2 / N.degTan(Number(i)), 3);
      o = '2';
    }

    if (o === '2' && Boolean(out.tipKS)) {
      var ang2 = Number(out.angle);
      var tip = Number(out.tip);
      var common = tip - tip * N.degTan(ang2 / 2);
      if (out.XuanZeNW === 'W') {
        out.Bsmall = N.wround(Number(out.large) - (Number(out.long) + tip - tip * N.degTan(ang2 / 2)) * N.degTan(ang2) * 2, 3);
        out.Blong = N.wround(Number(out.long) + common, 3);
        out.Blarge = out.large;
      } else {
        out.Blarge = N.wround(Number(out.small) + (Number(out.long) + tip - tip * N.degTan(ang2 / 2)) * N.degTan(ang2) * 2, 3);
        out.Blong = N.wround(Number(out.long) + common, 3);
        out.Bsmall = out.small;
      }
    }
    return { values: out, messages: messages };
  }

  // =========================================================================
  // 5. 公制螺纹 + 双后置生成器 (pages/thread/gongzhi + GSK980TDc Skill)
  // =========================================================================
  var METRIC_COARSE_PITCH = {
    '1': 0.25, '1.2': 0.25, '1.6': 0.35, '2': 0.4, '2.5': 0.45,
    '3': 0.5, '4': 0.7, '5': 0.8, '6': 1, '8': 1.25,
    '10': 1.5, '26': 1.5, '12': 1.75, '14': 2, '16': 2, '28': 2,
    '18': 2.5, '20': 2.5, '22': 2.5, '24': 3, '27': 3,
    '30': 3.5, '33': 3.5, '36': 4, '39': 4, '42': 4.5, '45': 4.5,
    '48': 5, '52': 5, '56': 5.5, '60': 5.5, '64': 6, '68': 6
  };

  function metricThreadTable(values, opts) {
    opts = opts || {};
    var out = Object.assign({}, values);
    if (opts.lookupPitch) {
      var key = String(Number(out.large));
      out.F = Object.prototype.hasOwnProperty.call(METRIC_COARSE_PITCH, key)
        ? METRIC_COARSE_PITCH[key]
        : '';
    }
    var large = Number(out.large);
    var f = Number(out.F);
    out.iin = N.wround(large - 0.649518 * f, 3);
    out.high = N.wround(0.866025 * f * 5 / 8, 3);
    var isInternal = out.type === 'N';
    if (isInternal) {
      if (opts.recomputeR !== false) out.R = N.wround(0.0625 * f, 3);
      var rN = Number(out.R);
      out.bottom = N.wround(f / 8, 3);
      out.top = N.wround(f / 4, 3);
      out.Ssmall = N.wround(large - f, 3);
      out.Slarge = N.wround(large + 2 * (0.10825 * f - rN), 3);
    } else {
      if (opts.recomputeR !== false) out.R = N.wround(0.125 * f, 3);
      var rW = Number(out.R);
      out.bottom = N.wround(f / 4, 3);
      out.top = N.wround(f / 8, 3);
      out.Ssmall = N.wround(large - 2 * (0.5413 * f + 0.2165 * f - rW), 3);
      out.Slarge = out.large;
    }
    return { values: out, messages: [] };
  }

  /**
   * Original byte-exact generator (Grade A).
   */
  function metricThreadCalculateLegacy(values) {
    var out = Object.assign({}, values);
    var e = N.appAdd(out.Slarge);
    var n = N.appAdd(out.F);
    var i = N.appAdd(out.long);
    var o = N.appAdd(out.tail);
    var l = N.appAdd(out.Xfeed);
    var s = N.appAdd(out.second);

    if ([e, n, i, o, l, s].some(function (x) { return String(x) === '-5'; })) {
      return { values: out, messages: ['必须填写全部数据'] };
    }
    if (Number(out.Xfeed) <= 0) {
      return { values: out, messages: ['每刀 X 进给量必须大于 0'] };
    }

    out.adapt = true;
    if (Number(out.second) < 10) s = '0' + String(s);
    if (Number(out.tail) < 10) o = '0' + String(o);

    var lines;
    if (out.type === 'W') {
      if (String(out.type2) === '9') {
        lines = [
          'T202 M3 S500',
          'G0 X' + String(N.wround(Number(out.large) + 1, 3)) + ' Z2',
          'G92 X' + String(out.large) + ' Z-' + String(out.long) + ' F' + String(out.F) + ' J' + String(out.tail)
        ];
        var r = out.Slarge;
        var guard = 0;
        while (Number(r) !== Number(out.Ssmall) && guard++ < 10000) {
          r = N.wround(Number(r) - Number(out.Xfeed), 3);
          if (Number(r) < Number(out.Ssmall)) r = out.Ssmall;
          lines.push('X' + String(r));
        }
        lines.push('G0 Z100', 'M30');
        out.chengxu = lines.join('\n');
      } else {
        var g = Math.round(Number(out.tail) / (0.1 * Number(out.F)));
        var gStr = g < 10 ? ('0' + g) : (g > 99 ? '00' : String(g));
        var q = Math.round(1000 * Number(out.Xfeed));
        var p = Math.round((Number(e) - Number(out.Ssmall)) / 2 * 1000);
        out.chengxu = [
          'T202 M3 S500',
          'G0 X' + String(N.wround(Number(out.large) + 1, 3)) + ' Z2',
          'G76 P' + String(s) + gStr + '60 Q' + q + ' R0.02',
          'G76 X' + String(out.Ssmall) + ' Z-' + String(out.long) + ' P' + p + ' Q' + q + ' F' + String(n),
          'G0 Z100',
          'M30'
        ].join('\n');
      }
    } else if (String(out.type2) === '9') {
      lines = [
        'T202 M3 S500',
        'G0 X' + String(N.wround(Number(out.Ssmall) - 1, 3)) + ' Z2',
        'G92 X' + String(out.Ssmall) + ' Z-' + String(out.long) + ' F' + String(out.F) + ' J' + String(out.tail)
      ];
      var rN = out.Ssmall;
      var guardN = 0;
      while (Number(rN) !== Number(out.Slarge) && guardN++ < 10000) {
        rN = N.wround(Number(rN) + Number(out.Xfeed), 3);
        if (Number(rN) > Number(out.Slarge)) rN = out.Slarge;
        lines.push('X' + String(rN));
      }
      lines.push('G0 Z100', 'M30');
      out.chengxu = lines.join('\n');
    } else {
      var g2 = Math.round(Number(out.tail) / (0.1 * Number(out.F)));
      var g2Str = g2 < 10 ? ('0' + g2) : (g2 > 99 ? '00' : String(g2));
      var q2 = Math.round(1000 * Number(out.Xfeed));
      var p2 = Math.round((Number(e) - Number(out.Ssmall)) / 2 * 1000);
      out.chengxu = [
        'T202 M3 S500',
        'G0 X' + String(N.wround(Number(out.Ssmall) - 1, 3)) + ' Z2',
        'G76 P' + String(s) + g2Str + '60 Q' + q2 + ' R0.02',
        'G76 X' + String(e) + ' Z-' + String(i) + ' P' + p2 + ' Q' + q2 + ' F' + String(n),
        'G0 Z100',
        'M30'
      ].join('\n');
    }
    return { values: out, messages: [] };
  }

  /**
   * GSK980TDc & KND K1000T-Ci Compliant Post-Processor.
   * - GSK980TDc: G92 (J/K runout, L starts), G76 (single-start / Z-shift multi-start),
   *              G78 (enhanced alternating-flank + L starts), Txx00 U0 W0, fedMax 15000.
   * - KND K1000T-Ci (G-code System A):
   *              G92 (P00~99 runout in 0.1L, NO J0!), G76 E01 (enhanced staggered-flank + native L starts),
   *              strict PS0514 guard (k > d + Δd), mandatory decimals on coords/R/F (POD=1 safe),
   *              Txx00 cancel, T01~T12/01~32, fedMax 48000.
   */
  function metricThreadCalculateGSK(values, cfg) {
    cfg = cfg || {};
    var isKnd = cfg.postMode === 'knd1000tci';
    var out = Object.assign({}, values);
    var e = N.appAdd(out.Slarge);
    var n = N.appAdd(out.F);
    var i = N.appAdd(out.long);
    var o = N.appAdd(out.tail);
    var l = N.appAdd(out.Xfeed);
    var s = N.appAdd(out.second);

    if ([e, n, i, o, l, s].some(function (x) { return String(x) === '-5'; })) {
      return { values: out, messages: ['必须填写全部数据'] };
    }
    if (Number(out.Xfeed) <= 0 || Number(out.F) <= 0) {
      return { values: out, messages: ['螺距与进刀量必须大于 0'] };
    }

    var incSys = cfg.incSystem === 'is-c' ? 'is-c' : 'is-b';
    var scale = incSys === 'is-c' ? 10000 : 1000;
    var decs = incSys === 'is-c' ? 4 : 3;
    function fCoord(v, d) {
      var str = String(N.wround(Number(v), d !== undefined ? d : decs));
      if (isKnd && str.indexOf('.') === -1) str += '.0';
      return str;
    }
    var toolStr = cfg.toolCode || 'T0202';
    if (!/^T\d{4}$/.test(toolStr)) toolStr = 'T0202';
    if (isKnd) {
      var tNum = parseInt(toolStr.slice(1, 3), 10);
      var oNum = parseInt(toolStr.slice(3, 5), 10);
      if (tNum < 1 || tNum > 12) tNum = 2;
      if (oNum > 32) oNum = 2;
      toolStr = 'T' + String(tNum).padStart(2, '0') + String(oNum).padStart(2, '0');
    }
    var toolCancel = toolStr.slice(0, 3) + '00';
    var rpm = Math.max(50, Math.min(3000, Math.round(Number(cfg.spindleRpm || 500))));
    var progNo = cfg.progNo || 'O0001';
    var pitch = Number(out.F);
    var starts = Math.max(1, Math.min(99, parseInt(out.starts || 1, 10) || 1));
    var lead = Number(N.wround(pitch * starts, decs));
    var leadIn = Number(N.wround(Math.max(2, pitch * 2), decs));
    var safeX = out.type === 'W'
      ? Number(N.wround(Number(out.large) + 2, decs))
      : Number(N.wround(Math.max(1, Number(out.Ssmall) - 2), decs));
    var homeX = out.type === 'W'
      ? Number(N.wround(Number(out.large) + 50, 1))
      : Number(N.wround(Number(out.large) + 40, 1));

    var warnings = [];
    var maxFeed = Number(cfg.fedMax || (isKnd ? 48000 : 15000));
    if (rpm * lead > maxFeed) {
      warnings.push('警告：转速×导程 (' + (rpm * lead) + ') 超过切削上限 ' + maxFeed + ' mm/min，' + (isKnd ? '凯恩帝将报进给超限报警！' : '广数将报 406 报警！'));
    }

    var springNum = Math.max(0, Math.min(99, parseInt(out.second, 10) || 2));
    var spring2 = (springNum < 10 ? '0' : '') + springNum;
    var tailVal = Math.max(0, Number(out.tail) || 0);
    var runoutUnit = Math.min(99, Math.max(0, Math.round(tailVal / (0.1 * lead))));
    var runout2 = runoutUnit < 10 ? ('0' + runoutUnit) : String(runoutUnit);

    var kRad = Math.abs(Number(out.Slarge) - Number(out.Ssmall)) / 2;
    var pK = Math.max(2, Math.round(kRad * scale));
    var firstCut = Math.max(0.02, Number(out.Xfeed));
    var finishR = 0.02;
    var rInt = Math.round(finishR * scale);
    if (isKnd && pK <= rInt + 1) {
      finishR = Number(N.wround(Math.max(0, (pK - 2) / (2 * scale)), decs));
      rInt = Math.round(finishR * scale);
    }
    var qFirst = Math.max(1, Math.round(firstCut * scale));
    if (isKnd && qFirst >= pK - rInt) {
      // KND K1000T-Ci Manual P165 Note 6 (PS0514): k > d + Δd must hold strictly!
      qFirst = Math.max(1, pK - rInt - 1);
    }
    var qMin = Math.max(1, Math.min(qFirst, Math.round(Math.min(firstCut, 0.05) * scale)));

    var sysTag = isKnd ? ('KND K1000T-Ci ' + incSys.toUpperCase()) : ('GSK980TDc ' + incSys.toUpperCase());
    var lines = [
      progNo + ' ; (M' + out.large + 'x' + pitch + (starts > 1 ? (' ' + starts + '头') : '') + ' ' + (out.type === 'W' ? '外螺纹' : '内螺纹') + ' ' + sysTag + ')',
      'G21 G18 G40 G97 G99 ;',
      'G00 X' + fCoord(homeX, 1) + ' Z100.0 ;',
      toolStr + ' ;',
      'M03 S' + rpm + ' ;',
      'M08 ;',
      'G04 X1.0 ;',
      'G00 X' + fCoord(safeX, decs) + ' Z' + fCoord(leadIn, decs) + ' ;'
    ];

    var cycleMode = String(out.type2 || '9'); // '9'=G92, '7'=G76, '8'=G78(GSK) / G76 E01(KND)
    function addBlk(body) {
      lines.push(body + ' ;');
    }

    if (cycleMode === '9') {
      // G92: GSK980TDc uses J/K mm runout; KND K1000T-Ci uses P(0..99, 0.1L) and NEVER J0!
      var runoutStr = isKnd
        ? (' P' + runoutUnit)
        : (tailVal > 0 ? (' J' + tailVal + ' K' + tailVal) : ' J0');
      var lStr = starts > 1 ? (' L' + starts) : '';
      if (out.type === 'W') {
        var rW = Number(out.Slarge);
        var targetW = Number(out.Ssmall);
        var firstX = Number(N.wround(Math.max(targetW, rW - firstCut), decs));
        addBlk('G92 X' + fCoord(firstX, decs) + ' Z-' + fCoord(out.long, decs) + ' F' + fCoord(lead, decs) + runoutStr + lStr);
        var curW = firstX;
        var g1 = 0;
        while (curW > targetW && g1++ < 500) {
          curW = Number(N.wround(curW - firstCut, decs));
          if (curW < targetW) curW = targetW;
          addBlk('X' + fCoord(curW, decs));
        }
        for (var sp1 = 1; sp1 < springNum; sp1++) addBlk('X' + fCoord(targetW, decs));
      } else {
        var rI = Number(out.Ssmall);
        var targetI = Number(out.Slarge);
        var firstXI = Number(N.wround(Math.min(targetI, rI + firstCut), decs));
        addBlk('G92 X' + fCoord(firstXI, decs) + ' Z-' + fCoord(out.long, decs) + ' F' + fCoord(lead, decs) + runoutStr + lStr);
        var curI = firstXI;
        var g2 = 0;
        while (curI < targetI && g2++ < 500) {
          curI = Number(N.wround(curI + firstCut, decs));
          if (curI > targetI) curI = targetI;
          addBlk('X' + fCoord(curI, decs));
        }
        for (var sp2 = 1; sp2 < springNum; sp2++) addBlk('X' + fCoord(targetI, decs));
      }
    } else if (cycleMode === '8') {
      var endX8 = out.type === 'W' ? out.Ssmall : out.Slarge;
      var g78L = starts > 1 ? (' L' + starts) : '';
      if (isKnd) {
        // KND K1000T-Ci Enhanced G76 (Manual P159-166): E01 = offset start + constant-area staggered flank, native L multi-start!
        addBlk('G76 P' + spring2 + runout2 + '60 Q' + qMin + ' R' + fCoord(finishR, decs) + ' E01');
        addBlk('G76 X' + fCoord(endX8, decs) + ' Z-' + fCoord(out.long, decs) + ' P' + pK + ' Q' + qFirst + ' F' + fCoord(lead, decs) + g78L);
      } else {
        // GSK980TDc Native G78 (Enhanced Threading Cycle: decreasing depth P1 + alternating flank 3 + 60deg)
        var g78P1 = '1360';
        var g78Tail = tailVal > 0 ? (' J' + tailVal + ' K' + tailVal) : '';
        addBlk('G78 P' + g78P1 + ' Q' + qMin + ' R' + finishR + g78Tail + ' D' + springNum + g78L);
        addBlk('G78 X' + endX8 + ' Z-' + out.long + ' P' + pK + ' Q' + qFirst + ' F' + lead);
      }
    } else {
      var endX7 = out.type === 'W' ? out.Ssmall : out.Slarge;
      if (isKnd) {
        // KND K1000T-Ci G76 natively supports L multi-start on line 2!
        var lStr7 = starts > 1 ? (' L' + starts) : '';
        addBlk('G76 P' + spring2 + runout2 + '60 Q' + qMin + ' R' + fCoord(finishR, decs));
        addBlk('G76 X' + fCoord(endX7, decs) + ' Z-' + fCoord(out.long, decs) + ' P' + pK + ' Q' + qFirst + ' F' + fCoord(lead, decs) + lStr7);
      } else if (starts > 1) {
        // GSK980TDc G76 is single-start native; index Z by k*pitch per start
        for (var st7 = 0; st7 < starts; st7++) {
          var zSt7 = N.wround(leadIn + st7 * pitch, decs);
          if (st7 > 0) addBlk('G00 X' + safeX + ' Z' + zSt7);
          addBlk('G76 P' + spring2 + runout2 + '60 Q' + qMin + ' R' + finishR);
          addBlk('G76 X' + endX7 + ' Z-' + out.long + ' P' + pK + ' Q' + qFirst + ' F' + lead);
        }
      } else {
        addBlk('G76 P' + spring2 + runout2 + '60 Q' + qMin + ' R' + finishR);
        addBlk('G76 X' + endX7 + ' Z-' + out.long + ' P' + pK + ' Q' + qFirst + ' F' + lead);
      }
    }

    // Safe two-step retract (OD: X first then Z; ID: Z out of bore first then X!)
    if (out.type === 'W') {
      addBlk('G00 X' + fCoord(homeX, 1));
      addBlk('G00 Z100.0');
    } else {
      addBlk('G00 Z' + fCoord(leadIn, decs));
      addBlk('G00 Z100.0');
      addBlk('G00 X' + fCoord(homeX, 1));
    }
    addBlk(isKnd ? toolCancel : (toolCancel + ' U0 W0'));
    addBlk('M09');
    addBlk('M05');
    addBlk('M30');
    lines.push('%');

    out.chengxu = lines.join('\n');
    out.adapt = true;
    return { values: out, messages: warnings };
  }

  // =========================================================================
  // 6. 解三角形 (pages/JieSanJiaoXing/JieSanJiaoXing) — Verified 64/64
  //    Original cyclic naming: A <-> b, B <-> c, C <-> a (Right triangle: B=90)
  // =========================================================================
  var RIGHT_INVALID = '任填一项角度和一条边或者任填两条边即可计算其他尺寸';
  var GENERAL_INVALID = '填写三条边,或者填写一个角度和这个角度的两条边或者填写两个角度和两个角度中间的一条边才可计算';

  function lawCosAngle(opposite, x, y) {
    var val = (x * x + y * y - opposite * opposite) / (2 * x * y);
    if (val > 1) val = 1;
    if (val < -1) val = -1;
    return N.degAcos(val);
  }

  function triangleCalculate(values) {
    var out = {};
    Object.keys(values || {}).forEach(function (k) {
      out[k] = values[k] === null || values[k] === undefined ? '' : values[k];
    });
    ['a', 'b', 'c', 'A', 'B', 'C'].forEach(function (k) {
      if (out[k] === undefined || out[k] === '') out[k] = (k === 'B' ? '90' : '-5');
    });

    var mode = String(out.type || 'z');
    var messages = [];

    if (mode === 'z') {
      if (N.isMissing(out.B) || String(out.B) === '90') out.B = '90';
      var have = {
        a: !N.isMissing(out.a), b: !N.isMissing(out.b), c: !N.isMissing(out.c),
        A: !N.isMissing(out.A), C: !N.isMissing(out.C)
      };
      var a = have.a ? Number(out.a) : 0;
      var b = have.b ? Number(out.b) : 0;
      var c = have.c ? Number(out.c) : 0;
      var A = have.A ? Number(out.A) : 0;
      var C = have.C ? Number(out.C) : 0;

      if (have.a && have.b) {
        if (a <= 0 || b <= 0) { messages.push('边长必须大于 0'); }
        else {
          out.c = N.fmt3(Math.sqrt(a * a + b * b));
          out.A = N.fmt3(N.degAtan(b / a));
          out.C = N.fmt3(N.degAtan(a / b));
        }
      } else if (have.b && have.c) {
        if (b <= 0 || c <= b) { messages.push('直角三角形斜边 c 必须大于直角边 b'); }
        else {
          out.a = N.fmt3(Math.sqrt(c * c - b * b));
          var aa = Number(out.a);
          out.A = N.fmt3(N.degAtan(b / aa));
          out.C = N.fmt3(N.degAtan(aa / b));
        }
      } else if (have.a && have.c) {
        if (a <= 0 || c <= a) { messages.push('直角三角形斜边 c 必须大于直角边 a'); }
        else {
          out.b = N.fmt3(Math.sqrt(c * c - a * a));
          var bb = Number(out.b);
          out.A = N.fmt3(N.degAtan(bb / a));
          out.C = N.fmt3(N.degAtan(a / bb));
        }
      } else if (have.a && have.A) {
        if (a <= 0 || Math.abs(N.degSin(A)) < 1e-9 || Math.abs(N.degCos(A)) < 1e-9) { messages.push('边长须大于 0，角度不能为 0° 或 90°'); }
        else {
          out.b = N.fmt3(a * N.degTan(A));
          var bb2 = Number(out.b);
          out.c = N.fmt3(bb2 / N.degSin(A));
          out.C = N.fmt3(90 - A);
        }
      } else if (have.a && have.C) {
        if (a <= 0 || Math.abs(N.degSin(C)) < 1e-9 || Math.abs(N.degCos(C)) < 1e-9) { messages.push('边长须大于 0，角度不能为 0° 或 90°'); }
        else {
          out.A = N.fmt3(90 - C);
          out.b = N.fmt3(a / N.degTan(C));
          out.c = N.fmt3(Number(out.b) / N.degSin(Number(out.A)));
        }
      } else if (have.b && have.A) {
        if (b <= 0 || Math.abs(N.degSin(A)) < 1e-9 || Math.abs(N.degCos(A)) < 1e-9) { messages.push('边长须大于 0，角度不能为 0° 或 90°'); }
        else {
          out.a = N.fmt3(b / N.degTan(A));
          out.c = N.fmt3(b / N.degSin(A));
          out.C = N.fmt3(90 - A);
        }
      } else if (have.b && have.C) {
        if (b <= 0 || Math.abs(N.degSin(C)) < 1e-9 || Math.abs(N.degCos(C)) < 1e-9) { messages.push('边长须大于 0，角度不能为 0° 或 90°'); }
        else {
          out.a = N.fmt3(b * N.degTan(C));
          out.c = N.fmt3(b / N.degCos(C));
          out.A = N.fmt3(90 - C);
        }
      } else if (have.c && have.A) {
        if (c <= 0 || Math.abs(N.degSin(A)) < 1e-9 || Math.abs(N.degCos(A)) < 1e-9) { messages.push('边长须大于 0，角度不能为 0° 或 90°'); }
        else {
          out.a = N.fmt3(c * N.degCos(A));
          out.b = N.fmt3(c * N.degSin(A));
          out.C = N.fmt3(90 - A);
        }
      } else if (have.c && have.C) {
        if (c <= 0 || Math.abs(N.degSin(C)) < 1e-9 || Math.abs(N.degCos(C)) < 1e-9) { messages.push('边长须大于 0，角度不能为 0° 或 90°'); }
        else {
          out.a = N.fmt3(c * N.degSin(C));
          out.b = N.fmt3(c * N.degCos(C));
          out.A = N.fmt3(90 - C);
        }
      } else {
        messages.push(RIGHT_INVALID);
      }
    } else {
      var hq = {
        a: !N.isMissing(out.a), b: !N.isMissing(out.b), c: !N.isMissing(out.c),
        A: !N.isMissing(out.A), B: !N.isMissing(out.B), C: !N.isMissing(out.C)
      };
      var v = {
        a: hq.a ? Number(out.a) : 0, b: hq.b ? Number(out.b) : 0, c: hq.c ? Number(out.c) : 0,
        A: hq.A ? Number(out.A) : 0, B: hq.B ? Number(out.B) : 0, C: hq.C ? Number(out.C) : 0
      };

      if (hq.B && hq.a && hq.b) {
        if (v.a <= 0 || v.b <= 0 || v.B <= 0 || v.B >= 180) { messages.push('边长须大于 0，角度须在 0°~180° 之间'); }
        else {
          out.c = N.fmt3(Math.sqrt(Math.max(0, v.a * v.a + v.b * v.b - 2 * v.a * v.b * N.degCos(v.B))));
          var c1 = Number(out.c);
          var A1 = lawCosAngle(v.b, v.a, c1);
          out.A = N.fmt3(A1);
          out.C = N.fmt3(180 - A1 - v.B);
        }
      } else if (hq.C && hq.b && hq.c) {
        if (v.b <= 0 || v.c <= 0 || v.C <= 0 || v.C >= 180) { messages.push('边长须大于 0，角度须在 0°~180° 之间'); }
        else {
          out.a = N.fmt3(Math.sqrt(Math.max(0, v.b * v.b + v.c * v.c - 2 * v.b * v.c * N.degCos(v.C))));
          var a1 = Number(out.a);
          var A2 = lawCosAngle(v.b, a1, v.c);
          out.A = N.fmt3(A2);
          out.B = N.fmt3(180 - A2 - v.C);
        }
      } else if (hq.A && hq.a && hq.c) {
        if (v.a <= 0 || v.c <= 0 || v.A <= 0 || v.A >= 180) { messages.push('边长须大于 0，角度须在 0°~180° 之间'); }
        else {
          out.b = N.fmt3(Math.sqrt(Math.max(0, v.a * v.a + v.c * v.c - 2 * v.a * v.c * N.degCos(v.A))));
          var b1 = Number(out.b);
          var C1 = lawCosAngle(v.a, b1, v.c);
          out.C = N.fmt3(C1);
          out.B = N.fmt3(180 - v.A - C1);
        }
      } else if (hq.a && hq.b && hq.c) {
        if (v.a <= 0 || v.b <= 0 || v.c <= 0 || v.a + v.b < v.c || v.a + v.c < v.b || v.b + v.c < v.a) {
          messages.push('三边不满足三角形两边之和大于第三边');
        } else {
          out.A = N.fmt3(lawCosAngle(v.b, v.a, v.c));
          out.B = N.fmt3(lawCosAngle(v.c, v.a, v.b));
          out.C = N.fmt3(lawCosAngle(v.a, v.b, v.c));
        }
      } else if (hq.A && hq.B && hq.a) {
        var C2 = 180 - v.A - v.B;
        if (v.a <= 0 || v.A <= 0 || v.B <= 0 || C2 <= 0) { messages.push('两角之和必须小于 180° 且边长大于 0'); }
        else {
          out.C = N.fmt3(C2);
          var k1 = v.a / N.degSin(C2);
          out.b = N.fmt3(k1 * N.degSin(v.A));
          out.c = N.fmt3(k1 * N.degSin(v.B));
        }
      } else if (hq.A && hq.C && hq.c) {
        var B2 = 180 - v.A - v.C;
        if (v.c <= 0 || v.A <= 0 || v.C <= 0 || B2 <= 0) { messages.push('两角之和必须小于 180° 且边长大于 0'); }
        else {
          out.B = N.fmt3(B2);
          var k2 = v.c / N.degSin(B2);
          out.a = N.fmt3(k2 * N.degSin(v.C));
          out.b = N.fmt3(k2 * N.degSin(v.A));
        }
      } else if (hq.B && hq.C && hq.b) {
        var A3 = 180 - v.B - v.C;
        if (v.b <= 0 || v.B <= 0 || v.C <= 0 || A3 <= 0) { messages.push('两角之和必须小于 180° 且边长大于 0'); }
        else {
          out.A = N.fmt3(A3);
          var k3 = v.b / N.degSin(A3);
          out.a = N.fmt3(k3 * N.degSin(v.C));
          out.c = N.fmt3(k3 * N.degSin(v.B));
        }
      } else {
        messages.push(GENERAL_INVALID);
      }
    }

    return { values: out, messages: messages };
  }

  // =========================================================================
  // 7. 轴/孔公差等级查询 (Batch 3 Final: 41 basic size bands × 56 codes × 18 IT = 41,328)
  // =========================================================================
  var SHAFT_CODES = ['a','b','c','cd','d','e','ef','f','fg','g','h','js','j','k','m','n','p','r','s','t','u','v','x','y','z','za','ab','zc'];
  var HOLE_CODES = SHAFT_CODES.map(function (c) { return c.toUpperCase(); });

  // Exact integer nanometre arithmetic (max 3150 * 1e6 = 3.15e9 << Number.MAX_SAFE_INTEGER)
  // Avoids BigInt so Android 6-8 WebView (API 23+) works identically to modern Chrome.
  function parseMicrons(str) {
    var s = String(str).trim().replace(/^\+/, '');
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var parts = s.split('.');
    var intPart = parseInt(parts[0] || '0', 10) || 0;
    var frac = (parts[1] || '');
    var frac6 = parseInt((frac + '000000').slice(0, 6), 10) || 0;
    var val = intPart * 1000000 + frac6;
    return neg ? -val : val;
  }

  function formatLimitFromNano(nano) {
    var neg = nano < 0;
    var abs = neg ? -nano : nano;
    // Round half away from zero from 10^-6 to 10^-3 (divide by 1000)
    var q = Math.floor((abs + 500) / 1000);
    if (q === 0) return '0.0';
    var intP = Math.floor(q / 1000);
    var fracP = String(q % 1000);
    while (fracP.length < 3) fracP = '0' + fracP;
    fracP = fracP.replace(/0+$/, '');
    if (fracP === '') fracP = '0';
    return (neg ? '-' : '') + String(intP) + '.' + fracP;
  }

  function gongchaCalculate(values, dataOverride) {
    var GD = dataOverride || root.GONGCHA_DATA;
    var out = Object.assign({}, values);
    var dStr = (out.D === undefined || out.D === null) ? '' : String(out.D).trim();
    if (dStr === '') {
      return { values: out, messages: ['请填写直径'] };
    }
    var D = Number(dStr);
    if (!isFinite(D) || D <= 0 || D > 3150) {
      return { values: out, messages: ['公称直径范围应为 0 < D ≤ 3150 mm'] };
    }
    var grade = parseInt(String(out.it || out.IT || '7').replace(/^IT/i, ''), 10);
    if (!grade || grade < 1 || grade > 18) {
      return { values: out, messages: ['公差等级应为 IT1 ~ IT18'] };
    }
    var code = String(out.code || 'h');
    if (out.shaft === true) code = code.toLowerCase();
    else if (out.shaft === false) code = code.toUpperCase();

    var si = -1;
    for (var idx = 0; idx < GD.u.length; idx++) {
      if (D <= GD.u[idx]) { si = idx; break; }
    }
    if (si < 0) return { values: out, messages: ['公称尺寸超出范围 (0 < D ≤ 3150 mm)'] };

    var codeTable = GD.d && GD.d[code];
    if (!codeTable) return { values: out, messages: ['没有此项公差'] };
    var bandRow = codeTable[si];
    if (!bandRow || bandRow === 0) return { values: out, messages: ['没有此项公差'] };
    var cell = bandRow[grade - 1];
    if (!cell) return { values: out, messages: ['没有此项公差'] };

    var esStr = cell[0];
    var eiStr = cell[1];
    var itStr = GD.it[si][grade - 1];
    var dNano = parseMicrons(dStr);
    var esNano = parseMicrons(esStr);
    var eiNano = parseMicrons(eiStr);

    out.IT = itStr;
    out.ES = esStr;
    out.EI = eiStr;
    out.large = formatLimitFromNano(dNano + esNano);
    out.small = formatLimitFromNano(dNano + eiNano);
    out.bandRange = (si === 0 ? '0' : String(GD.u[si - 1])) + ' ~ ' + GD.u[si] + ' mm';
    out.subbandNote = false;
    return { values: out, messages: [] };
  }

  // =========================================================================
  // 8. G98 ↔ G99 进给换算 (Batch 4 Finalized — 72/72 probes exact!)
  // =========================================================================
  var G98_PROMPT = '转速必填,其他任填一项';

  function phpParseNum(raw) {
    var m = String(raw).match(/^[\s]*[+-]?(?:(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/);
    if (!m) return 0;
    var v = Number(m[0].trim());
    return isFinite(v) ? v : 0;
  }

  // Exact decimal half-away-from-zero rounding (PHP round semantics)
  function phpRoundHalfAway(val, places) {
    if (!isFinite(val)) return String(val);
    var neg = val < 0 || Object.is(val, -0);
    var factor = Math.pow(10, places);
    // Avoid binary ulp drift like 1.005*100 = 100.49999999999999 using exponential notation
    var abs = Math.abs(val);
    var scaled = Number(abs.toPrecision(15)) * factor;
    var rounded = Math.floor(scaled + 0.5);
    if (places === 0) {
      return (neg ? '-' : '') + String(rounded);
    }
    var intP = Math.floor(rounded / factor);
    var fracP = String(rounded % factor).padStart(places, '0').replace(/0+$/, '');
    if (fracP === '') fracP = '0';
    return (neg ? '-' : '') + intP + '.' + fracP;
  }

  function g98g99Calculate(values) {
    var out = Object.assign({}, values);
    var zRaw = (out.zhuansu === undefined || out.zhuansu === null) ? '' : String(out.zhuansu);
    if (zRaw.trim() === '') {
      return { values: out, messages: [G98_PROMPT] };
    }
    var gRaw = (out.Gjiu === undefined || out.Gjiu === null) ? '' : String(out.Gjiu);
    var bRaw = (out.Gba === undefined || out.Gba === null) ? '' : String(out.Gba);
    var z = phpParseNum(zRaw);

    if (gRaw !== '') {
      var g = phpParseNum(gRaw);
      var prod = z * g;
      // Exact product sign: preserve "-0" when negative tiny product rounds to 0
      var prodStr = phpRoundHalfAway(prod, 0);
      out.zhuansu = zRaw;
      out.Gjiu = gRaw;
      out.Gba = prodStr;
      return { values: out, messages: [] };
    }
    if (bRaw === '') {
      return { values: out, messages: [G98_PROMPT] };
    }
    if (z === 0) {
      return { values: out, messages: ['转速为 0 时无法由 G98 反算 G99'] };
    }
    var b = phpParseNum(bRaw);
    out.zhuansu = zRaw;
    out.Gba = bRaw;
    out.Gjiu = phpRoundHalfAway(b / z, 3);
    return { values: out, messages: [] };
  }

  var api = {
    MORSE_TAPERS: MORSE_TAPERS,
    YINGZHI_SPECS: YINGZHI_SPECS,
    MEIZHI_SPECS: MEIZHI_SPECS,
    THREAD_MEASURE_TYPES: THREAD_MEASURE_TYPES,
    METRIC_COARSE_PITCH: METRIC_COARSE_PITCH,
    SHAFT_CODES: SHAFT_CODES,
    HOLE_CODES: HOLE_CODES,
    triangleFromOneValue: triangleFromOneValue,
    morseTaperSelect: morseTaperSelect,
    morseTaperCalculate: morseTaperCalculate,
    threadMeasureCalculate: threadMeasureCalculate,
    angleModeSelect: angleModeSelect,
    angleCalculator: angleCalculator,
    metricThreadTable: metricThreadTable,
    metricThreadCalculateLegacy: metricThreadCalculateLegacy,
    metricThreadCalculateGSK: metricThreadCalculateGSK,
    triangleCalculate: triangleCalculate,
    gongchaCalculate: gongchaCalculate,
    g98g99Calculate: g98g99Calculate
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.CGCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
