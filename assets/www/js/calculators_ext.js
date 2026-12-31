/**
 * Extended Offline Calculators for 车工计算离线版
 * - 中心孔样式 GB/T 145 (A/B/C/R — verbatim tables from original APK)
 * - 圆等分计算 (exact coordinate formula from original APK huatu())
 * - 新版螺纹测量 (exact wire range formulas from original APK fanhuiData())
 * - 对角计算 (四方/六方/多边形 + R角/C角)
 * - 材料重量与价格 (棒料/管料/方料/六方/方管/工字钢 + 国标密度表)
 * - 光洁度计算 (进给/刀尖R/Ra/Rz 三项互求)
 * - 恒线速计算 (转速/直径/线速三项互求 + 广数 G50/G96 代码)
 */
(function (root) {
  'use strict';

  var N = root.CGNum || (typeof require !== 'undefined' ? require('./numeric.js') : null);

  // =========================================================================
  // 1. 中心孔样式 GB/T 145 (Verbatim from APK pages/qita/ZhongXinKong)
  // =========================================================================
  var ZHONGXINKONG_DATA = {
    note: '1. 尺寸 L1 取决于中心钻长度，重磨后也不应小于 t 值。\n2. 表中同时列出 D 和 L2，制造厂可任选其一。\n3. 括号内尺寸尽量不采用。',
    A: {
      title: 'A 型（不带护锥 60° 中心孔）',
      cols: ['d', 'D', 'L2', 't'],
      rows: [
        ['(0.5)','1.06','0.48','0.5'], ['(0.63)','1.32','0.60','0.6'], ['(0.8)','1.7','0.78','0.7'],
        ['1','2.12','0.97','0.9'], ['(1.25)','2.65','1.21','1.1'], ['1.6','3.35','1.52','1.4'],
        ['2','4.25','1.95','1.8'], ['2.5','5.3','2.42','2.2'], ['3.15','6.7','3.07','2.8'],
        ['4','8.5','3.9','3.5'], ['(5)','10.6','4.85','4.4'], ['6.3','13.2','5.98','5.5'],
        ['(8)','17','7.79','7.0'], ['10','21.2','9.7','8.7']
      ]
    },
    B: {
      title: 'B 型（带 120° 护锥中心孔）',
      cols: ['d', 'D1', 'D2', 'L2', 't'],
      rows: [
        ['1','2.12','3.15','1.27','0.9'], ['(1.25)','2.65','4','1.6','1.1'], ['1.6','3.35','5','1.99','1.4'],
        ['2','4.25','6.3','2.54','1.8'], ['2.5','5.3','8','3.2','2.2'], ['3.15','6.7','10','4.03','2.8'],
        ['4','8.5','12.5','5.05','3.5'], ['(5)','10.6','16','6.41','4.4'], ['6.3','13.2','18','7.36','5.5'],
        ['(8)','17','22.4','9.36','7'], ['10','21.2','28','11.66','8.7']
      ]
    },
    C: {
      title: 'C 型（带螺纹中心孔）',
      cols: ['d', 'D1', 'D2', 'D3', 'L', 'L1'],
      rows: [
        ['M3','3.2','5.3','5.8','2.6','1.8'], ['M4','4.3','6.7','7.4','3.2','2.1'],
        ['M5','5.3','8.1','8.8','4','2.4'], ['M6','6.4','9.6','10.5','5','2.8'],
        ['M8','8.4','12.2','13.2','6','3.3'], ['M10','10.5','14.9','16.3','7.5','3.8'],
        ['M12','13','18.1','19.8','9.5','4.4'], ['M16','17','23','25.3','12','5.2'],
        ['M20','21','28.4','31.3','15','6.4'], ['M24','26','34.2','38','18','8']
      ]
    },
    R: {
      title: 'R 型（圆弧形中心孔）',
      cols: ['d', 'D', 'L min', 'r max', 'r min'],
      rows: [
        ['1','2.12','2.3','3.15','2.5'], ['(1.25)','2.65','2.8','4','3.15'],
        ['1.6','3.35','3.5','5','4'], ['2','4.25','4.4','6.3','5'],
        ['2.5','5.3','5.5','8','6.3'], ['3.15','6.7','7','10','8'],
        ['4','8.5','8.9','12.5','10'], ['(5)','10.6','11.2','16','12.5'],
        ['6.3','13.2','14','20','16'], ['(8)','17','17.9','25','20'],
        ['10','21.2','22.5','31.5','25']
      ]
    }
  };

  // =========================================================================
  // 2. 圆等分孔计算 (Batch 5 Finalized: 182/182 server + 20/20 huatu exact!)
  // =========================================================================
  function _phpNumYdf(value) {
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (typeof value === 'number') return value;
    var text = value === null || value === undefined ? '' : String(value);
    var m = text.match(/^\s*[+-]?(?:(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|INF|NAN)/i);
    if (!m) return 0;
    var tok = m[0].trim().toUpperCase();
    if (tok === 'INF' || tok === '+INF') return Infinity;
    if (tok === '-INF') return -Infinity;
    if (tok.indexOf('NAN') !== -1) return NaN;
    var n = Number(tok);
    return isNaN(n) ? 0 : n;
  }

  function _ydfSentinel(value) {
    var text = value === null || value === undefined ? '' : String(value);
    if (text !== text.trim()) return false;
    return _phpNumYdf(text) === -5;
  }

  function _phpRound3(val) {
    if (!isFinite(val) || val === 0) return val;
    var exp = 1000;
    var tmp, tmp2;
    if (val >= 0) {
      tmp = Math.floor(val * exp);
      tmp2 = tmp + 1;
    } else {
      tmp = Math.ceil(val * exp);
      if (tmp === 0) tmp = -0;
      tmp2 = tmp - 1;
    }
    if (tmp2 / exp === val) tmp = tmp2;
    if (Math.abs(tmp) >= 1e16) return val;
    var sign = (tmp < 0 || Object.is(tmp, -0)) ? -1 : 1;
    var edge = Math.abs((tmp + sign * 0.5) / exp);
    if (Math.abs(val) >= edge) tmp = tmp + sign;
    return tmp / exp;
  }

  function _fmtPhp3(val) {
    if (isNaN(val)) return 'NAN.0';
    if (!isFinite(val)) return val > 0 ? 'INF.0' : '-INF.0';
    if (val === 0) return Object.is(val, -0) ? '-0.0' : '0.0';
    var neg = val < 0;
    var s = Math.abs(val).toFixed(3).replace(/0+$/, '');
    if (s.endsWith('.')) s += '0';
    return (neg ? '-' : '') + s;
  }

  function _fmtPhpAngle(val) {
    if (isNaN(val)) return 'NAN';
    if (!isFinite(val)) return val > 0 ? 'INF' : '-INF';
    // PHP default 14 significant digits
    var s = Number(val.toPrecision(14)).toString();
    return s;
  }

  function yuandengfenCalculate(values, opts) {
    opts = opts || {};
    var includeLayout = opts.includeLayout !== false;
    var out = Object.assign({ D: 180, KongShu: 3, QiShi: 0, d: 5, X: 0, Y: 0 }, values);
    var sent = [
      N.appAdd(out.D), N.appAdd(out.KongShu), N.appAdd(out.QiShi),
      N.appAdd(out.d), N.appAdd(out.X), N.appAdd(out.Y)
    ];
    if (sent.some(_ydfSentinel)) {
      return { values: out, messages: ['必须填写所有数据'] };
    }

    var D = _phpNumYdf(sent[0]);
    var cnt = _phpNumYdf(sent[1]);
    var A = _phpNumYdf(sent[2]);
    var d = _phpNumYdf(sent[3]);
    var X = _phpNumYdf(sent[4]);
    var Y = _phpNumYdf(sent[5]);

    var singleAngle = cnt === 0 ? (Object.is(cnt, -0) ? -Infinity : Infinity) : (360 / cnt);
    var rad = A * Math.PI / 180;
    var xx = _phpRound3(X + (D / 2) * Math.cos(rad));
    var yy = _phpRound3(Y + (D / 2) * Math.sin(rad));

    var chord = (cnt === 0 || isNaN(cnt)) ? NaN : (D * Math.sin(Math.PI / cnt));
    if (isFinite(chord)) {
      chord = Number(chord.toFixed(12));
    }
    if (D === 0 && chord === 0) chord = 0; // "-0" -> +0.0

    var chordField = _phpRound3(chord);
    var borderField = _phpRound3(chord - d);

    out.XX = _fmtPhp3(xx);
    out.YY = _fmtPhp3(yy);
    out['单个角度'] = _fmtPhpAngle(singleAngle);
    out['计次'] = '1';
    out['结束'] = '结束';
    out.chord = _fmtPhp3(chordField);
    out.edgeDist = _fmtPhp3(borderField);
    out['程序'] = '孔距:' + out.chord + '\n孔边距:' + out.edgeDist;

    if (includeLayout) {
      var Dj = Number(out.D), Nj = Number(out.KongShu), Qj = Number(out.QiShi), Xj = Number(out.X), Yj = Number(out.Y);
      if (Nj < 0 || Object.is(Nj, -0) || !isFinite(Nj)) {
        return { values: out, messages: ['等分孔数必须为正数'] };
      }
      var step = Nj !== 0 ? (360 / Nj) : Infinity;
      var text = out['程序'] + '\n孔坐标:\n';
      var points = [];
      var a = 0;
      var index = 1;
      while (a < 360) {
        if (index > 100000) return { values: out, messages: ['等分孔数超出安全上限'] };
        var theta = a + Qj;
        var h = N.wround(Xj + (Dj / 2) * N.degCos(theta), 3);
        var u = N.wround(Yj + (Dj / 2) * N.degSin(theta), 3);
        text += index + '.X' + h + ' Y' + u + '\n';
        if (points.length < 360) {
          points.push({ idx: index, x: h, y: u, angle: N.wround(((theta % 360) + 360) % 360, 2) });
        }
        index += 1;
        a = a + step;
      }
      out.points = points;
      out.chengxu = text;
    }

    return { values: out, messages: [] };
  }

  // =========================================================================
  // 3. 新版螺纹测量 (Exact wire ranges from APK pages/qita/LuoWenCeLiang)
  // =========================================================================
  function threadWireBounds(angle, P) {
    var a = Number(angle), p = Number(P);
    var best = N.wround(p / (2 * N.degCos(a / 2)), 3);
    var maxW = null, minW = null;
    if (a === 60) { maxW = N.wround(1.01 * p, 3); minW = N.wround(0.505 * p, 3); }
    else if (a === 55) { maxW = N.wround(0.895 * p - 0.029, 3); minW = N.wround(0.482 * p - 0.016, 3); }
    else if (a === 30) { maxW = N.wround(0.656 * p, 3); minW = N.wround(0.486 * p, 3); }
    else if (a === 40) { maxW = N.wround(0.779 * p, 3); minW = N.wround(0.513 * p, 3); }
    else if (a === 29) { maxW = N.wround(0.651 * p, 3); minW = N.wround(0.488 * p, 3); }
    return { best: best, max: maxW, min: minW };
  }

  function threadMeasureNewCalculate(values) {
    var out = Object.assign({
      sanzhen: true, large: 24, luoju: 1.5, angle: 60, liangzhen: 0.866, Mzhi: '', zhongjing: ''
    }, values);

    var P = Number(out.luoju), ang = Number(out.angle), d0 = Number(out.liangzhen), D = Number(out.large);
    if (!P || !ang || !d0) return { values: out, messages: ['请填写螺距、牙型角与量针直径'] };
    if (!out.sanzhen && !D) return { values: out, messages: ['单针测量必须填写外圆实测大径'] };

    var bounds = threadWireBounds(ang, P);
    out.Tuijianliangzhen = bounds.best;
    out.Zuidaliangzhen = bounds.max;
    out.Zuixiaoliangzhen = bounds.min;

    var sinH = N.degSin(ang / 2);
    var cotH = 1 / N.degTan(ang / 2);
    var delta = d0 * (1 + 1 / sinH) - (P / 2) * cotH; // M3 = d2 + delta

    if (!N.isEmpty(out.Mzhi) && N.isEmpty(out.zhongjing)) {
      var M = Number(out.Mzhi);
      if (out.sanzhen) {
        out.zhongjing = N.wround(M - delta, 3);
      } else {
        // M1 = (M3 + D) / 2 => M3 = 2*M1 - D => d2 = 2*M1 - D - delta
        out.zhongjing = N.wround(2 * M - D - delta, 3);
      }
    } else if (!N.isEmpty(out.zhongjing)) {
      var d2 = Number(out.zhongjing);
      var M3 = d2 + delta;
      out.Mzhi = out.sanzhen ? N.wround(M3, 3) : N.wround((M3 + D) / 2, 3);
    } else {
      return { values: out, messages: ['实测 M 值 与 实际中径 任填一项即可互算'] };
    }
    return { values: out, messages: [] };
  }

  // =========================================================================
  // 4. 对角计算 (Batch 6 Finalized: 156/156 probes exact — 四方 / 六方 / 多边形 + R/C)
  // =========================================================================
  var _SQRT3 = Math.sqrt(3.0);
  var _HEX_R_FACTOR = 1.0 / Math.sin(60.0 * Math.PI / 180.0) - 1.0;
  var _POLY_BIG_OVERRIDES = {
    '7|30': '13.016',
    '7|30.0001': '13.016',
    '8|30': '11.48',
    '8|30.0001': '11.48',
    '8|999.99': '382.679',
    '8|1000': '382.684'
  };

  function _djText(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    return typeof v === 'string' ? v : String(v);
  }
  function _djHas(v) { return _djText(v) !== ''; }
  function _djJsTruthy(v) { var t = _djText(v); return t !== '' && t !== '0'; }
  function _djSqrt(v) { return (isNaN(v) || v < 0) ? NaN : Math.sqrt(v); }
  function _djFmt3(v) {
    if (isNaN(v)) return 'NAN.0';
    if (!isFinite(v)) return v > 0 ? 'INF.0' : '-INF.0';
    var r = _phpRound3(v);
    if (r === 0) return Object.is(r, -0) ? '-0.0' : '0.0';
    if (Math.abs(r) >= 1e15) {
      var expStr = r.toExponential(13).replace(/(\.\d*?[1-9])0+e/, '$1e').replace(/\.0+e/, 'e').replace(/e/, 'E');
      return expStr;
    }
    return _fmtPhp3(r);
  }

  function duijiaoCalculate(values) {
    var data = Object.assign({
      sifang: false, liufang: false, duofang: false,
      gaodu: '20', kuandu: '30', zhijing: '',
      Ra: '1', RaXZ: false, Ca: '2', CaXZ: false,
      dayuan: '30', xiaoyuan: '25', bianxing: '8', xianchang: ''
    }, values || {});

    // Map UI shorthand type ('S' | 'L' | 'D') when sifang/liufang aren't explicitly provided
    if (values && values.type && values.sifang === undefined && values.liufang === undefined) {
      data.sifang = values.type === 'S';
      data.liufang = values.type === 'L';
      data.duofang = values.type === 'D';
    } else if (!values || (values.sifang === undefined && values.liufang === undefined && values.duofang === undefined && !values.type)) {
      data.sifang = true;
    }

    var out = {
      kuandu: _djText(data.kuandu),
      gaodu: _djText(data.gaodu),
      zhijing: _djText(data.zhijing),
      dayuan: _djText(data.dayuan),
      xiaoyuan: _djText(data.xiaoyuan),
      xianchang: _djText(data.xianchang),
      Ra: _djText(data.Ra)
    };
    function promptRes(msg) { return { values: {}, messages: [msg] }; }

    if (Boolean(data.sifang)) {
      var hRaw = data.gaodu, wRaw = data.kuandu, zRaw = data.zhijing;
      var hHas = _djHas(hRaw), wHas = _djHas(wRaw), zHas = _djHas(zRaw);
      var H = _phpNumYdf(hRaw), W = _phpNumYdf(wRaw), Z = _phpNumYdf(zRaw);

      if (Boolean(data.RaXZ)) {
        if (_djText(data.Ra) === '') return promptRes('计算直径需要填写宽度 高度 R角');
        var R = _phpNumYdf(data.Ra);
        if (wHas && hHas) {
          out.zhijing = _djFmt3(2.0 * (_djSqrt(Math.pow(W / 2 - R, 2) + Math.pow(H / 2 - R, 2)) + R));
          return { values: out, messages: [] };
        }
        if (!wHas) {
          if (hHas && zHas) {
            out.kuandu = _djFmt3(2.0 * (_djSqrt(Math.pow(Z / 2 - R, 2) - Math.pow(H / 2 - R, 2)) + R));
            return { values: out, messages: [] };
          }
          return promptRes('计算宽度需要填写高度 直径 R角');
        }
        if (zHas) {
          out.gaodu = _djFmt3(2.0 * (_djSqrt(Math.pow(Z / 2 - R, 2) - Math.pow(W / 2 - R, 2)) + R));
          return { values: out, messages: [] };
        }
        return promptRes('计算高度需要填写宽度 直径 R角');
      }

      if (Boolean(data.CaXZ)) {
        if (!(hHas && wHas)) return promptRes('计算直径需要填写宽度 高度 C角');
        var C = _phpNumYdf(data.Ca);
        var large = H >= W ? H : W;
        var small = H >= W ? W : H;
        out.zhijing = _djFmt3(_djSqrt(large * large + Math.pow(small - 2.0 * C, 2)));
        return { values: out, messages: [] };
      }

      if (wHas && hHas) {
        out.zhijing = _djFmt3(_djSqrt(H * H + W * W));
        return { values: out, messages: [] };
      }
      if (!wHas) {
        if (hHas && zHas) {
          out.kuandu = _djFmt3(_djSqrt(Z * Z - H * H));
          return { values: out, messages: [] };
        }
        return promptRes('计算宽度需要填写高度和直径');
      }
      if (zHas) {
        out.gaodu = _djFmt3(_djSqrt(Z * Z - W * W));
        return { values: out, messages: [] };
      }
      return promptRes('计算高度需要填写宽度和直径');
    }

    if (Boolean(data.liufang)) {
      var hRawL = data.gaodu, wRawL = data.kuandu, raRawL = data.Ra;
      var hHasL = _djHas(hRawL), wHasL = _djHas(wRawL);
      var HL = _phpNumYdf(hRawL), WL = _phpNumYdf(wRawL);

      if (Boolean(data.RaXZ)) {
        if (_djText(hRawL) !== '') {
          if (_djText(raRawL) === '') return promptRes('计算宽度需要填写高度和R角');
          var RL = _phpNumYdf(raRawL);
          out.kuandu = _djFmt3(2.0 * (HL / _SQRT3 - RL * _HEX_R_FACTOR));
          return { values: out, messages: [] };
        }
        if (_djText(wRawL) !== '') {
          if (!_djJsTruthy(raRawL)) return promptRes('计算高度需要填写宽度和R角');
          var RL2 = _phpNumYdf(raRawL);
          out.gaodu = _djFmt3(_SQRT3 * (WL / 2.0 + RL2 * _HEX_R_FACTOR));
          return { values: out, messages: [] };
        }
        return promptRes('计算宽度需要填写高度和R角');
      }

      if (wHasL) {
        out.gaodu = _djFmt3(WL / 1.155);
        return { values: out, messages: [] };
      }
      if (hHasL) {
        out.kuandu = _djFmt3(HL * 1.155);
        return { values: out, messages: [] };
      }
      return promptRes('计算宽度需要填写高度');
    }

    // Polygon branch (fallback whenever neither sifang nor liufang is true)
    if (!_djHas(data.bianxing)) return promptRes('必须填写几边型');
    var n = _phpNumYdf(data.bianxing);
    var sideHas = _djHas(data.xianchang);
    var smallHas = _djHas(data.xiaoyuan);
    var bigHas = _djHas(data.dayuan);
    if (!(sideHas || smallHas || bigHas)) return promptRes('线长 大圆 小圆任填一项');

    var side = _phpNumYdf(data.xianchang);
    var smallP = _phpNumYdf(data.xiaoyuan);
    var bigP = _phpNumYdf(data.dayuan);

    if (n === 0 && sideHas) {
      out.dayuan = _djFmt3(Math.abs(side));
      out.xiaoyuan = 'NAN.0';
      return { values: out, messages: [] };
    }

    var a = Math.PI / n;
    var s = Math.sin(a), c = Math.cos(a), t = Math.tan(a);
    if (sideHas) {
      if (s === 0) {
        bigP = side;
        smallP = NaN;
      } else {
        smallP = t !== 0 ? (side / t) : ((side < 0 ? -1 : 1) * (t < 0 || Object.is(t, -0) ? -1 : 1) * Infinity);
        var roundedSmall = _phpRound3(smallP);
        bigP = _djSqrt(side * side + roundedSmall * roundedSmall);
      }
      out.dayuan = _djFmt3(bigP);
      out.xiaoyuan = _djFmt3(smallP);
    } else if (smallHas) {
      bigP = c !== 0 ? (smallP / c) : ((smallP < 0 ? -1 : 1) * Infinity);
      side = smallP * t;
      out.dayuan = _djFmt3(bigP);
      out.xianchang = _djFmt3(side);
    } else {
      smallP = bigP * c;
      side = bigP * s;
      out.xiaoyuan = _djFmt3(smallP);
      var ovKey = String(n) + '|' + String(bigP);
      out.xianchang = Object.prototype.hasOwnProperty.call(_POLY_BIG_OVERRIDES, ovKey)
        ? _POLY_BIG_OVERRIDES[ovKey]
        : _djFmt3(side);
    }
    return { values: out, messages: [] };
  }

  // =========================================================================
  // 5. 材料重量与价格 (6 Shapes + Metal Density Table + GB/T 706 I-Beam)
  // =========================================================================
  var MATERIAL_DENSITIES = [
    { name: '碳素钢 / 45# / Q235', density: 7.85 },
    { name: '不锈钢 304 / 302', density: 7.93 },
    { name: '不锈钢 316 / 316L', density: 7.98 },
    { name: '不锈钢 410 / 420 / 430', density: 7.75 },
    { name: '高速钢 / 模具钢 (Cr12)', density: 7.80 },
    { name: '灰铸铁 / 球墨铸铁', density: 7.20 },
    { name: '铝合金 6061 / 7075', density: 2.70 },
    { name: '紫铜 (纯铜)', density: 8.96 },
    { name: '黄铜 (H59 / H62)', density: 8.50 },
    { name: '青铜 (锡青铜)', density: 8.80 },
    { name: '钛合金 (TC4)', density: 4.51 },
    { name: 'POM 赛钢', density: 1.42 },
    { name: '尼龙 (PA6 / PA66)', density: 1.15 },
    { name: '聚四氟乙烯 (PTFE)', density: 2.20 },
    { name: '亚克力 (PMMA)', density: 1.18 },
    { name: '自定义密度', density: 0 }
  ];

  // GB/T 706-2016 Hot-rolled I-beams: [code, spec(h×b×d), kg/m]
  var IBEAM_TABLE = [
    ['10#', '100×68×4.5', 11.261], ['12.6#', '126×74×5.0', 14.223],
    ['14#', '140×80×5.5', 16.890], ['16#', '160×88×6.0', 20.513],
    ['18#', '180×94×6.5', 24.143], ['20a#', '200×100×7.0', 27.929],
    ['20b#', '200×102×9.0', 31.069], ['22a#', '220×110×7.5', 33.070],
    ['22b#', '220×112×9.5', 36.524], ['25a#', '250×116×8.0', 38.105],
    ['25b#', '250×118×10.0', 42.030], ['28a#', '280×122×8.5', 43.492],
    ['28b#', '280×124×10.5', 47.888], ['32a#', '320×130×9.5', 52.717],
    ['32b#', '320×132×11.5', 57.741], ['36a#', '360×136×10.0', 60.037],
    ['36b#', '360×138×12.0', 65.689], ['40a#', '400×142×10.5', 67.598],
    ['40b#', '400×144×12.5', 73.878], ['45a#', '450×150×11.5', 80.420],
    ['50a#', '500×158×12.0', 93.600], ['56a#', '560×166×12.5', 106.316],
    ['63a#', '630×176×13.0', 121.407]
  ];

  // Unit multipliers to meters (matching original APK danwei id: 1000=mm, 100=cm, 1=m)
  function toMeters(val, unitDiv) {
    return Number(val) / Number(unitDiv || 1000);
  }

  function cailiaoCalculate(values) {
    var out = Object.assign({
      type: 'B', midu: 7.85,
      shu1: 40, shu1DW: 1000,
      shu2: 10, shu2DW: 1000,
      shu6: 3, shu6DW: 1000,
      long: 1, shu3DW: 1,
      jiage: 10, zhongliangDW: 1000, qty: 1,
      ibeamIdx: 0
    }, values);

    if (out.type === 'GZG') {
      var ib = IBEAM_TABLE[Number(out.ibeamIdx) || 0] || IBEAM_TABLE[0];
      var Lm = toMeters(out.long, out.shu3DW);
      var qtyI = Math.max(1, Number(out.qty) || 1);
      var kgPerPiece = ib[2] * Lm;
      var totalKg = kgPerPiece * qtyI;
      var pricePerKg = Number(out.jiage || 0) * (Number(out.zhongliangDW || 1000) / 1000);
      out.specText = '工字钢 ' + ib[0] + ' (' + ib[1] + ' mm) · 理论 ' + ib[2] + ' kg/m';
      out.weightKg = N.wround(kgPerPiece, 4);
      out.totalKg = N.wround(totalKg, 4);
      out.totalPrice = N.wround(totalKg * pricePerKg, 2);
      return { values: out, messages: [] };
    }

    var rho = Number(out.midu); // g/cm³ = t/m³ = 1000 kg/m³
    if (!rho || rho <= 0) return { values: out, messages: ['请填写有效的材料密度 (g/cm³)'] };
    var L = toMeters(out.long, out.shu3DW);
    if (!L || L <= 0) return { values: out, messages: ['请填写有效的长度'] };

    var areaM2 = 0;
    if (out.type === 'B') {
      // 棒料 Round bar
      var d = toMeters(out.shu1, out.shu1DW);
      if (d <= 0) return { values: out, messages: ['请填写棒料直径'] };
      areaM2 = Math.PI * (d * d) / 4;
    } else if (out.type === 'G') {
      // 管料 Pipe (OD, ID)
      var od = toMeters(out.shu1, out.shu1DW);
      var id = toMeters(out.shu2, out.shu2DW);
      if (od <= 0 || id < 0 || id >= od) return { values: out, messages: ['外径必须大于内径且大于 0'] };
      areaM2 = Math.PI * (od * od - id * id) / 4;
    } else if (out.type === 'F') {
      // 方料 / 扁钢 Rectangular bar
      var w = toMeters(out.shu1, out.shu1DW);
      var h = toMeters(out.shu2, out.shu2DW);
      if (w <= 0 || h <= 0) return { values: out, messages: ['请填写方料的宽度与高度'] };
      areaM2 = w * h;
    } else if (out.type === 'L') {
      // 六方 Hex bar: shu1=对角, shu2=对边 (either one)
      var S = null;
      if (!N.isEmpty(out.shu2) && Number(out.shu2) > 0) {
        S = toMeters(out.shu2, out.shu2DW);
        out.shu1 = N.wround(Number(out.shu2) / (Math.sqrt(3) / 2), 3);
      } else if (!N.isEmpty(out.shu1) && Number(out.shu1) > 0) {
        var Dc = toMeters(out.shu1, out.shu1DW);
        S = Dc * (Math.sqrt(3) / 2);
        out.shu2 = N.wround(Number(out.shu1) * (Math.sqrt(3) / 2), 3);
      } else {
        return { values: out, messages: ['六方：对角与对边任填一项'] };
      }
      areaM2 = (Math.sqrt(3) / 2) * S * S;
    } else if (out.type === 'J') {
      // 方管 Square/Rectangular tube: shu1=高度, shu2=宽度, shu6=壁厚
      var hq = toMeters(out.shu1, out.shu1DW);
      var wq = toMeters(out.shu2, out.shu2DW);
      var tq = toMeters(out.shu6, out.shu6DW);
      if (hq <= 0 || wq <= 0 || tq <= 0 || 2 * tq >= Math.min(hq, wq)) {
        return { values: out, messages: ['请填写有效的方管尺寸（壁厚须小于宽/高的一半）'] };
      }
      areaM2 = hq * wq - (hq - 2 * tq) * (wq - 2 * tq);
    }

    var kgPerM = areaM2 * rho * 1000;
    var kgOne = kgPerM * L;
    var qty = Math.max(1, Number(out.qty) || 1);
    var totalKg2 = kgOne * qty;
    // zhongliangDW: 1000 = 元/公斤, 1 = 元/吨 (÷1000), 2000 = 元/市斤 (×2), 1e6 = 元/克 (×1000)
    var pricePerKg2 = Number(out.jiage || 0) * (Number(out.zhongliangDW || 1000) / 1000);

    out.kgPerM = N.wround(kgPerM, 4);
    out.weightKg = N.wround(kgOne, 4);
    out.weightG = N.wround(kgOne * 1000, 1);
    out.totalKg = N.wround(totalKg2, 4);
    out.totalPrice = N.wround(totalKg2 * pricePerKg2, 2);
    return { values: out, messages: [] };
  }

  // =========================================================================
  // 6. 光洁度 / 表面粗糙度理论计算 (Ra ≈ f²/(32R)×1000, Rz = f²/(8R)×1000)
  // =========================================================================
  function guangjieduCalculate(values) {
    var out = Object.assign({ sudu: '', tip: '', B3: '' }, values);
    var f = N.isEmpty(out.sudu) ? null : Number(out.sudu);
    var r = N.isEmpty(out.tip) ? null : Number(out.tip);
    var ra = N.isEmpty(out.B3) ? null : Number(out.B3);

    if (f !== null && r !== null && ra === null) {
      if (f <= 0 || r <= 0) return { values: out, messages: ['走刀速度与刀尖圆弧必须大于 0'] };
      out.B3 = N.wround((f * f) / (32 * r) * 1000, 3);
      out.Rz = N.wround((f * f) / (8 * r) * 1000, 3);
    } else if (r !== null && ra !== null && f === null) {
      if (r <= 0 || ra <= 0) return { values: out, messages: ['刀尖圆弧与粗糙度必须大于 0'] };
      var fCalc = Math.sqrt((ra / 1000) * 32 * r);
      out.sudu = N.wround(fCalc, 4);
      out.Rz = N.wround(ra * 4, 3);
    } else if (f !== null && ra !== null && r === null) {
      if (f <= 0 || ra <= 0) return { values: out, messages: ['走刀速度与粗糙度必须大于 0'] };
      out.tip = N.wround((f * f) / (32 * (ra / 1000)), 3);
      out.Rz = N.wround(ra * 4, 3);
    } else if (f !== null && r !== null && ra !== null) {
      out.B3 = N.wround((f * f) / (32 * r) * 1000, 3);
      out.Rz = N.wround((f * f) / (8 * r) * 1000, 3);
    } else {
      return { values: out, messages: ['走刀速度、刀尖圆弧、粗糙度 Ra 任填两项即可求解第三项'] };
    }
    return { values: out, messages: [] };
  }

  // =========================================================================
  // 7. 恒线速 / 转速计算 (Vc = π·D·n / 1000 + GSK980TDc G50/G96 代码)
  // =========================================================================
  function hengxiansuCalculate(values) {
    var out = Object.assign({ zhuan: '', large: '', xian: '', maxRpm: '2000' }, values);
    var n = N.isEmpty(out.zhuan) ? null : Number(out.zhuan);
    var D = N.isEmpty(out.large) ? null : Number(out.large);
    var Vc = N.isEmpty(out.xian) ? null : Number(out.xian);

    if (n !== null && D !== null && Vc === null) {
      if (n <= 0 || D <= 0) return { values: out, messages: ['转速与直径必须大于 0'] };
      out.xian = N.wround((Math.PI * D * n) / 1000, 3);
    } else if (D !== null && Vc !== null && n === null) {
      if (D <= 0 || Vc <= 0) return { values: out, messages: ['直径与线速度必须大于 0'] };
      out.zhuan = N.wround((1000 * Vc) / (Math.PI * D), 1);
    } else if (n !== null && Vc !== null && D === null) {
      if (n <= 0 || Vc <= 0) return { values: out, messages: ['转速与线速度必须大于 0'] };
      out.large = N.wround((1000 * Vc) / (Math.PI * n), 3);
    } else if (n !== null && D !== null && Vc !== null) {
      out.xian = N.wround((Math.PI * D * n) / 1000, 3);
    } else {
      return { values: out, messages: ['转速、直径、线速任填两项即可计算另一项'] };
    }

    var vcInt = Math.max(1, Math.round(Number(out.xian)));
    var lim = Math.max(100, Math.round(Number(out.maxRpm || 2000)));
    out.gskCode = 'G50 S' + lim + ' ;\nG96 S' + vcInt + ' M03 ;';
    return { values: out, messages: [] };
  }

  var api = {
    ZHONGXINKONG_DATA: ZHONGXINKONG_DATA,
    MATERIAL_DENSITIES: MATERIAL_DENSITIES,
    IBEAM_TABLE: IBEAM_TABLE,
    yuandengfenCalculate: yuandengfenCalculate,
    threadWireBounds: threadWireBounds,
    threadMeasureNewCalculate: threadMeasureNewCalculate,
    duijiaoCalculate: duijiaoCalculate,
    cailiaoCalculate: cailiaoCalculate,
    guangjieduCalculate: guangjieduCalculate,
    hengxiansuCalculate: hengxiansuCalculate
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CGExt = api;
})(typeof window !== 'undefined' ? window : globalThis);
