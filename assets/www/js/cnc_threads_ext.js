/**
 * Complete Offline Threading Suite (Plan A: Standards + GSK980TDc Compliant)
 * Covers all 22 distinct thread types / strategies (mapping all 29 original thread sub-pages):
 *  - Standard (10): G, ZG, UN, NPT, NPTF, TR, ACME, STUB_ACME, ZA, API_DRILL
 *  - Special / Arc / Profile (8): CONCAVE_ARC, CONVEX_ARC, CONCAVE_CONVEX, ARC_BUTTRESS,
 *                                 FILLET_ANGLE, RECT_FILLET, CHAMFER_THREAD, CUSTOM_ANGLE
 *  - Universal & Multi-CNC (3): LEFTRIGHT_MACRO (B/A macro), LAYERED_MACRO, OTHER_CNC (Syntec/LNC/Siemens)
 *  (+ Metric M already verified byte-exact in calculators.js)
 *
 * Modular design: each thread family is cleanly isolated so future local exact specs can drop in effortlessly.
 */
(function (root) {
  'use strict';

  var N = root.CGNum || (typeof require !== 'undefined' ? require('./numeric.js') : null);
  var BaseGen = root.CGGen || (typeof require !== 'undefined' ? require('./cnc_generators.js') : null);

  function fmt(v, decs, forceDec) {
    var s = String(N.wround(Number(v), decs));
    if (forceDec && s.indexOf('.') === -1) s += '.0';
    return s;
  }

  function makeGskBuilder(cfg, comment) {
    cfg = cfg || {};
    var isKnd = cfg.postMode === 'knd1000tci';
    var incSys = cfg.incSystem === 'is-c' ? 'is-c' : 'is-b';
    var scale = incSys === 'is-c' ? 10000 : 1000;
    var decs = incSys === 'is-c' ? 4 : 3;
    var turret = cfg.turret === 'front' ? 'front' : 'rear';
    var progNo = cfg.progNo || 'O0021';
    var tool = (cfg.toolCode && /^T\d{4}$/.test(cfg.toolCode)) ? cfg.toolCode : 'T0202';
    if (isKnd) {
      var tn = parseInt(tool.slice(1, 3), 10);
      var on = parseInt(tool.slice(3, 5), 10);
      if (tn < 1 || tn > 12) tn = 2;
      if (on > 32) on = 2;
      tool = 'T' + String(tn).padStart(2, '0') + String(on).padStart(2, '0');
    }
    var toolCancel = tool.slice(0, 3) + '00';
    var sysTag = isKnd ? 'KND K1000T-Ci' : 'GSK980TDc';
    var lines = [progNo + ' ; (' + comment + ' ' + sysTag + ' ' + incSys.toUpperCase() + ')'];

    function blk(body) {
      lines.push(body + ' ;');
    }

    function raw(line) {
      lines.push(line);
    }

    function f(v, d) {
      return fmt(v, d !== undefined ? d : decs, isKnd);
    }

    function header(rpm, homeX, safeX, startZ) {
      blk('G21 G18 G40 G97 G99');
      blk('G00 X' + f(homeX, 1) + ' Z100.0');
      blk(tool);
      blk('M03 S' + rpm);
      blk('M08');
      blk('G04 X1.0');
      blk('G00 X' + f(safeX) + ' Z' + f(startZ));
    }

    function footer(isInternal, homeX, clearZ) {
      if (isInternal) {
        blk('G00 Z' + f(clearZ));
        blk('G00 Z100.0');
        blk('G00 X' + f(homeX, 1));
      } else {
        blk('G00 X' + f(homeX, 1));
        blk('G00 Z100.0');
      }
      blk(isKnd ? toolCancel : (toolCancel + ' U0 W0'));
      blk('M09');
      blk('M05');
      blk('M30');
      lines.push('%');
      return lines.join('\n');
    }

    return {
      isKnd: isKnd, incSys: incSys, scale: scale, decs: decs, turret: turret,
      tool: tool, toolCancel: toolCancel, lines: lines,
      absFn: isKnd ? 'FABS' : 'ABS', div2: isKnd ? '2.0' : '2',
      f: f, blk: blk, raw: raw, header: header, footer: footer
    };
  }

  // =========================================================================
  // Standard Specification Tables (ASME B1.20.3 NPTF, ASME B1.8 STUB-ACME, API Spec 7-2)
  // =========================================================================
  // [label, majorD_mm, tpi, L2_effective_mm]
  var NPTF_SPECS = [
    ['1/16-27 NPTF', 7.895, 27, 6.632],
    ['1/8-27 NPTF', 10.242, 27, 6.703],
    ['1/4-18 NPTF', 13.616, 18, 10.206],
    ['3/8-18 NPTF', 17.055, 18, 10.358],
    ['1/2-14 NPTF', 21.223, 14, 13.556],
    ['3/4-14 NPTF', 26.568, 14, 13.861],
    ['1-11.5 NPTF', 33.228, 11.5, 17.343],
    ['1-1/4-11.5 NPTF', 41.985, 11.5, 17.953],
    ['1-1/2-11.5 NPTF', 48.054, 11.5, 18.377],
    ['2-11.5 NPTF', 60.092, 11.5, 19.215],
    ['2-1/2-8 NPTF', 72.699, 8, 28.893],
    ['3-8 NPTF', 88.608, 8, 30.480]
  ];

  // [label, majorD_mm, tpi]
  var STUB_ACME_SPECS = [
    ['1/4-16 STUB', 6.350, 16],
    ['5/16-14 STUB', 7.938, 14],
    ['3/8-12 STUB', 9.525, 12],
    ['1/2-10 STUB', 12.700, 10],
    ['5/8-8 STUB', 15.875, 8],
    ['3/4-6 STUB', 19.050, 6],
    ['7/8-6 STUB', 22.225, 6],
    ['1-5 STUB', 25.400, 5],
    ['1-1/4-5 STUB', 31.750, 5],
    ['1-1/2-4 STUB', 38.100, 4],
    ['2-4 STUB', 50.800, 4],
    ['2-1/2-3 STUB', 63.500, 3],
    ['3-2 STUB', 76.200, 2]
  ];

  // API Spec 7-2 Rotary Shoulder Connections:
  // [code, gaugePitchD_mm, tpi, taperPerFt_in (2 => 1:6, 3 => 1:4), pinLen_mm, formHeight_mm]
  var API_DRILL_SPECS = [
    ['NC23 (2-3/8)', 59.817, 4, 2, 76.20, 3.095],
    ['NC26 (2-3/8 IF)', 67.767, 4, 2, 76.20, 3.095],
    ['NC31 (2-7/8 IF)', 80.848, 4, 2, 88.90, 3.095],
    ['NC35', 89.687, 4, 2, 95.25, 3.095],
    ['NC38 (3-1/2 IF)', 96.723, 4, 2, 101.60, 3.095],
    ['NC40 (4 FH)', 103.429, 4, 2, 114.30, 3.095],
    ['NC44', 112.192, 4, 2, 114.30, 3.095],
    ['NC46 (4 IF)', 117.500, 4, 2, 114.30, 3.095],
    ['NC50 (4-1/2 IF)', 128.059, 4, 2, 114.30, 3.095],
    ['NC56', 142.646, 4, 3, 127.00, 3.095],
    ['NC61', 156.921, 4, 3, 139.70, 3.095],
    ['2-3/8 REG', 60.071, 5, 3, 76.20, 2.982],
    ['2-7/8 REG', 69.596, 5, 3, 88.90, 2.982],
    ['3-1/2 REG', 82.296, 5, 3, 95.25, 2.982],
    ['4-1/2 REG', 110.871, 5, 3, 107.95, 2.982],
    ['5-1/2 REG', 132.944, 4, 3, 120.65, 3.742],
    ['6-5/8 REG', 146.253, 4, 2, 127.00, 3.742],
    ['3-1/2 FH', 94.844, 5, 3, 95.25, 2.982],
    ['4-1/2 FH', 115.113, 5, 3, 101.60, 2.982],
    ['5-1/2 FH', 141.986, 4, 2, 127.00, 3.095]
  ];

  // =========================================================================
  // 1. Extended Standard Threads: NPTF, STUB_ACME, API_DRILL (plus delegates G/ZG/UN/NPT/TR/ACME/ZA)
  // =========================================================================
  function computeFullThreadGeom(p) {
    var kind = p.kind || 'G';
    if (['G', 'ZG', 'UN', 'NPT', 'TR', 'ACME', 'ZA'].indexOf(kind) !== -1 && BaseGen) {
      return BaseGen.computeExtraThreadGeom(p);
    }

    var isInternal = p.wn === 'N';
    var starts = Math.max(1, parseInt(p.starts || 1, 10) || 1);
    var length = Math.max(1, Number(p.long || 25));
    var leadIn = Math.max(2, Number(p.leadIn || 4));
    var D = Number(p.large || 25.4);
    var P, angle, d2, d1, h, topW, botW, taperR = 0, extraInfo = '';

    if (kind === 'NPTF') {
      // ASME B1.20.3 Dryseal NPTF: 60 deg, 1:16 diameter taper, H = 0.866025*P, crest/root truncation tighter => h ≈ 0.8*P
      var tpiN = Number(p.tpi || 14);
      P = 25.4 / tpiN;
      angle = 60;
      h = 0.8 * P;
      d2 = D - 0.8 * P;
      d1 = D - 2 * h;
      topW = 0.04 * P;
      botW = 0.06 * P;
      var smallEndN = D - length / 16;
      taperR = (isInternal ? 1 : -1) * (length + leadIn) / 32;
      extraInfo = '小端Ø' + N.wround(smallEndN, 3) + ' → 大端Ø' + N.wround(D, 3) + ' (1:16干密封)';
    } else if (kind === 'STUB_ACME') {
      // ASME B1.8 Stub ACME: 29 deg, h = 0.3P + ac, d2 = D - 0.3P, d1 = D - 0.6P - 2*ac
      var tpiS = Number(p.tpi || 6);
      P = 25.4 / tpiS;
      angle = 29;
      var acS = P <= 2.54 ? 0.127 : 0.254;
      h = 0.3 * P + acS;
      d2 = D - 0.3 * P;
      d1 = D - 0.6 * P - 2 * acS;
      topW = 0.4224 * P;
      botW = 0.4224 * P - 0.517 * acS;
      extraInfo = '矮牙高 0.3P+ac';
    } else if (kind === 'API_DRILL') {
      // API Spec 7-2 Rotary Shoulder: 60 deg, taper = 1:6 (2 in/ft) or 1:4 (3 in/ft)
      var tpiApi = Number(p.tpi || 4);
      var taperRatio = Number(p.taperRatio || 6); // 6 => 1:6, 4 => 1:4
      P = 25.4 / tpiApi;
      angle = 60;
      h = Number(p.toothH || (0.5 * P));
      var bigD = Number(p.large || 100);
      var smallEndD = bigD - length / taperRatio;
      D = bigD;
      d2 = bigD - h;
      d1 = bigD - 2 * h;
      topW = 0.15 * P;
      botW = 0.15 * P;
      // Radius taper over (length + leadIn)
      taperR = (isInternal ? 1 : -1) * (length + leadIn) / (2 * taperRatio);
      extraInfo = '锥度 1:' + taperRatio + ' · 小端Ø' + N.wround(smallEndD, 3) + ' → 大端Ø' + N.wround(bigD, 3);
    } else {
      P = Number(p.pitch || 4);
      angle = Number(p.angle || 60);
      h = Number(p.toothH || (0.5 * P));
      d2 = D - h;
      d1 = D - 2 * h;
      topW = 0.2 * P;
      botW = 0.2 * P;
    }

    var lead = P * starts;
    return {
      kind: kind, wn: isInternal ? 'N' : 'W',
      D: N.wround(D, 3), d2: N.wround(d2, 3), d1: N.wround(d1, 3),
      P: N.wround(P, 3), lead: N.wround(lead, 3), h: N.wround(h, 3),
      angle: angle, topW: N.wround(topW, 3), botW: N.wround(botW, 3),
      taperR: N.wround(taperR, 3), starts: starts, extraInfo: extraInfo
    };
  }

  function genExtendedStandardThread(params, cfg) {
    var kind = params.kind || 'NPTF';
    if (['G', 'ZG', 'UN', 'NPT', 'TR', 'ACME', 'ZA'].indexOf(kind) !== -1 && BaseGen) {
      return BaseGen.genExtraThread(params, cfg);
    }

    var g = computeFullThreadGeom(params);
    var b = makeGskBuilder(cfg, g.kind + ' D' + g.D + ' P' + g.P + ' ' + g.wn);
    var isInternal = g.wn === 'N';
    var length = Math.max(1, Number(params.long || 25));
    var leadIn = Math.max(2, Number(params.leadIn || 4));
    var firstCut = Math.max(0.05, Number(params.firstCut || 0.3));
    var rpm = Math.max(50, Math.min(2000, Math.round(Number(params.rpm || (cfg && cfg.spindleRpm) || 350))));
    var method = params.method || 'G78';
    var toolW = Math.max(0.2, Number(params.toolWidth || 1.2));

    var warnings = [];
    var fedMax = Number((cfg && cfg.fedMax) || (b.isKnd ? 48000 : 15000));
    if (rpm * Number(g.lead) > fedMax) {
      warnings.push('警告：转速×导程超过切削上限 ' + fedMax + ' mm/min，请降低转速！');
    }

    var taperRatioEff = kind === 'NPTF' ? 16 : (kind === 'API_DRILL' ? Number(params.taperRatio || 6) : 0);
    var taperDrop = taperRatioEff > 0 ? (length / taperRatioEff) : 0;
    var smallEndD = Number(g.D) - taperDrop;
    var smallEndD1 = Number(g.d1) - taperDrop;
    if (taperRatioEff > 0 && smallEndD1 <= 1.0) {
      return { geom: g, code: '', messages: ['锥螺纹长度过长，小端底径已 ≤ 1mm，请缩短长度或增大口径'] };
    }
    var safeX = isInternal ? Math.max(1, smallEndD1 - 2.5) : (Number(g.D) + 3);
    var homeX = Number(g.D) + 50;
    // Internal taper ends at small end (Z=-length); external taper ends at big end (Z=-length)
    var endX = isInternal ? smallEndD : Number(g.d1);

    b.header(rpm, homeX, safeX, leadIn);

    if (method === 'MACRO' && (kind === 'STUB_ACME' || kind === 'API_DRILL')) {
      var halfAng = g.angle / 2;
      var startX = isInternal ? smallEndD1 : Number(g.D);
      var rTapStr = Number(g.taperR) !== 0 ? (' R' + b.f(g.taperR)) : '';
      var g92P = b.isKnd ? ' P5' : '';
      b.raw('(--- ' + (b.isKnd ? '凯恩帝K1000T-Ci' : '广数980TDc') + ' B类宏 左右借刀分层 ---)');
      b.blk('#1=' + b.f(startX) + ' (当前切削直径)');
      b.blk('#2=' + b.f(endX) + ' (目标牙底直径)');
      b.blk('#3=' + b.f(firstCut * 2) + ' (每层直径进刀量)');
      b.blk('#4=' + b.f(Math.max(0.05, Number(g.botW) - toolW)) + ' (牙底净借刀余宽)');
      b.blk('#5=' + b.f(Math.tan(halfAng * Math.PI / 180), 4) + ' (tan半牙角)');
      var cond = isInternal ? '#1 LT #2' : '#1 GT #2';
      b.raw('WHILE[' + cond + ']DO1 ;');
      if (isInternal) {
        b.raw('#1=#1+#3 ;');
        b.raw('IF[#1 GT #2]THEN #1=#2 ;');
        b.raw('#6=[#2-#1]/' + b.div2 + '*#5+#4/' + b.div2 + ' ;');
      } else {
        b.raw('#1=#1-#3 ;');
        b.raw('IF[#1 LT #2]THEN #1=#2 ;');
        b.raw('#6=[#1-#2]/' + b.div2 + '*#5+#4/' + b.div2 + ' ;');
      }
      b.raw('#7=' + b.f(leadIn) + '+#6 ;');
      b.raw('#8=' + b.f(leadIn) + '-#6 ;');
      b.blk('G00 X' + b.f(safeX) + ' Z#7');
      b.blk('G92 X#1 Z-' + b.f(length) + rTapStr + ' F' + b.f(g.lead) + g92P + (g.starts > 1 ? (' L' + g.starts) : ''));
      b.blk('G00 Z#8');
      b.blk('G92 X#1 Z-' + b.f(length) + rTapStr + ' F' + b.f(g.lead) + g92P + (g.starts > 1 ? (' L' + g.starts) : ''));
      b.blk('G00 Z' + b.f(leadIn));
      b.blk('G92 X#1 Z-' + b.f(length) + rTapStr + ' F' + b.f(g.lead) + g92P + (g.starts > 1 ? (' L' + g.starts) : ''));
      b.raw('END1 ;');
    } else {
      var pK = Math.max(2, Math.round(Number(g.h) * b.scale));
      var finR = 0.04;
      var rInt = Math.round(finR * b.scale);
      if (b.isKnd && pK <= rInt + 1) {
        finR = Number(N.wround(Math.max(0, (pK - 2) / (2 * b.scale)), b.decs));
        rInt = Math.round(finR * b.scale);
      }
      var qFirst = Math.max(1, Math.round(firstCut * b.scale));
      if (b.isKnd && qFirst >= pK - rInt) qFirst = Math.max(1, pK - rInt - 1);
      var qMin = Math.max(1, Math.min(qFirst, Math.round(Math.min(firstCut, 0.05) * b.scale)));
      var ang2 = String(Math.min(99, Math.round(g.angle))).padStart(2, '0');
      var rTap = Number(g.taperR) !== 0 ? (' R' + b.f(g.taperR)) : '';
      var lStr = g.starts > 1 ? (' L' + g.starts) : '';
      if (b.isKnd) {
        var eFlag = method === 'G78' ? ' E01' : '';
        b.blk('G76 P0205' + ang2 + ' Q' + qMin + ' R' + b.f(finR) + eFlag);
        b.blk('G76 X' + b.f(endX) + ' Z-' + b.f(length) + rTap + ' P' + pK + ' Q' + qFirst + ' F' + b.f(g.lead) + lStr);
      } else if (method === 'G78') {
        b.blk('G78 P13' + ang2 + ' Q' + qMin + ' R0.04 D2' + lStr);
        b.blk('G78 X' + fmt(endX, b.decs) + ' Z-' + fmt(length, b.decs) + rTap + ' P' + pK + ' Q' + qFirst + ' F' + g.lead);
      } else if (g.starts > 1) {
        for (var stX = 0; stX < g.starts; stX++) {
          var zStX = leadIn + stX * Number(g.P);
          var rStX = taperRatioEff > 0 ? (' R' + N.wround((isInternal ? 1 : -1) * (length + zStX) / (2 * taperRatioEff), b.decs)) : rTap;
          if (stX > 0) b.blk('G00 X' + fmt(safeX, b.decs) + ' Z' + fmt(zStX, b.decs));
          b.blk('G76 P0205' + ang2 + ' Q' + qMin + ' R0.04');
          b.blk('G76 X' + fmt(endX, b.decs) + ' Z-' + fmt(length, b.decs) + rStX + ' P' + pK + ' Q' + qFirst + ' F' + g.lead);
        }
      } else {
        b.blk('G76 P0205' + ang2 + ' Q' + qMin + ' R0.04');
        b.blk('G76 X' + fmt(endX, b.decs) + ' Z-' + fmt(length, b.decs) + rTap + ' P' + pK + ' Q' + qFirst + ' F' + g.lead);
      }
    }

    return { geom: g, code: b.footer(isInternal, homeX, leadIn), messages: warnings };
  }

  // =========================================================================
  // 2. Special / Arc / Custom Profile Threads (8 Types)
  //    CONCAVE_ARC | CONVEX_ARC | CONCAVE_CONVEX | ARC_BUTTRESS |
  //    FILLET_ANGLE | RECT_FILLET | CHAMFER_THREAD | CUSTOM_ANGLE
  // =========================================================================
  function genSpecialThread(params, cfg) {
    var kind = params.kind || 'CONCAVE_ARC';
    var isInternal = params.wn === 'N';
    var D = Number(params.large || 40);
    var P = Math.max(0.5, Number(params.pitch || 6));
    var starts = Math.max(1, parseInt(params.starts || 1, 10) || 1);
    var lead = Number(N.wround(P * starts, 3));
    var length = Math.max(2, Number(params.long || 40));
    var leadIn = Math.max(2, Number(params.leadIn || Math.max(4, lead)));
    var depthStep = Math.max(0.05, Number(params.depthStep || 0.25));
    var rpm = Math.max(50, Math.min(1800, Math.round(Number(params.rpm || 300))));
    var R = Math.max(0.3, Number(params.R || 2.5));
    var rTool = Math.max(0.1, Number(params.toolR || 1.0));
    var toolW = Math.max(0.2, Number(params.toolWidth || 1.5));
    var depth = Math.max(0.2, Number(params.depth || (kind === 'CONCAVE_ARC' ? R * 0.8 : P * 0.5)));
    var angL = Math.max(0, Math.min(60, Number(params.angL !== undefined ? params.angL : (kind === 'ARC_BUTTRESS' ? 3 : 15))));
    var angR = Math.max(0, Math.min(60, Number(params.angR !== undefined ? params.angR : (kind === 'ARC_BUTTRESS' ? 30 : 15))));
    var botW = Math.max(0.2, Number(params.botW || (P * 0.35)));
    var chamfer = Math.max(0.2, Number(params.chamfer || 1.0));
    var angleStep = Math.max(2, Math.min(30, Number(params.angleStep || 6)));
    var reverse = Boolean(params.reverse);
    var lFlag = starts > 1 ? (' L' + starts) : '';

    var warnings = [];
    if ((kind === 'CONCAVE_ARC' || kind === 'CONCAVE_CONVEX') && rTool >= R) {
      return { code: '', summary: null, messages: ['圆弧刀半径 r 必须小于螺纹牙槽圆弧半径 R'] };
    }
    if (kind === 'CONCAVE_ARC' && depth > R + 1e-4) {
      return { code: '', summary: null, messages: ['凹圆弧槽深 (' + depth + 'mm) 不能大于圆弧半径 R (' + R + 'mm)'] };
    }
    if ((kind === 'RECT_FILLET' || kind === 'CUSTOM_ANGLE' || kind === 'ARC_BUTTRESS' || kind === 'FILLET_ANGLE') && toolW > botW) {
      return { code: '', summary: null, messages: ['车刀宽度 (' + toolW + 'mm) 不能大于螺纹牙底宽 (' + botW + 'mm)'] };
    }
    if (D - 2 * depth <= 1.0) {
      return { code: '', summary: null, messages: ['螺纹小径 (D - 2×牙深) 必须大于 1.0 mm'] };
    }
    // Auto-ensure leadIn clears maximum flank Z-offset so rapid Z never hits Z<0!
    var maxFlankOff = Math.max(P / 2, R, depth * Math.tan(Math.max(angL, angR) * Math.PI / 180) + Math.max(0, botW - toolW) / 2);
    if (!reverse && leadIn < maxFlankOff + 2.0) {
      leadIn = Number(N.wround(maxFlankOff + 2.5, 2));
    }
    var isKndSp = Boolean(cfg && cfg.postMode === 'knd1000tci');
    if (rpm * Number(lead) > Number((cfg && cfg.fedMax) || (isKndSp ? 48000 : 15000))) {
      warnings.push('警告：转速×导程超过切削上限，请降低转速！');
    }

    var zFrom = reverse ? -length : leadIn;
    var zTo = reverse ? leadIn : -length;
    var safeX = isInternal ? Math.max(2, D - 2 * depth - 3) : (D + 3);
    var homeX = D + 50;
    var startDia = isInternal ? (D - 2 * depth) : D;
    var endDia = isInternal ? D : (D - 2 * depth);

    var b = makeGskBuilder(cfg, '异形螺纹-' + kind + ' D' + D + ' P' + P);
    var g92P = b.isKnd ? ' P5' : '';
    var leadStr = b.f(lead);
    b.header(rpm, homeX, safeX, zFrom);

    var summary = {
      kind: kind, D: D, rootD: N.wround(endDia, 3), P: P, lead: lead,
      depth: N.wround(depth, 3), R: R, info: ''
    };

    if (kind === 'CONCAVE_ARC') {
      // Concave circular thread groove: ball/round tool center moves on concentric circle radius Rc = R - rTool
      var Rc = Number(N.wround(R - rTool, 4));
      var effArcH = Math.min(depth, Rc);
      var maxAng = effArcH >= Rc - 1e-4 ? 90 : (Math.acos(Math.max(-1, Math.min(1, (Rc - effArcH) / Math.max(0.05, Rc)))) * 180 / Math.PI);
      if (!isFinite(maxAng) || maxAng < 10) maxAng = 75;
      // Pick exact step dividing maxAng evenly so -maxAng, 0° (exact root!), and +maxAng are ALL hit!
      var nHalfSteps = Math.max(2, Math.round(maxAng / angleStep));
      var exactStep = Number(N.wround(maxAng / nHalfSteps, 3));
      var exactMax = Number(N.wround(exactStep * nHalfSteps, 3));
      summary.info = '圆心对刀 · 刀心轨迹半径 Rc=' + Rc + ' mm · 角度 ±' + N.wround(exactMax, 1) + '° (步距' + exactStep + '°)';

      b.raw('(--- 凹圆弧螺纹 B类宏：分层+对称圆弧角度插补，严格经过0°牙底 ---)');
      b.blk('#1=' + b.f(0) + ' (当前切削总深度)');
      b.blk('#2=' + b.f(depth) + ' (目标槽深)');
      b.blk('#3=' + b.f(Rc) + ' (等效圆弧半径 R-r)');
      b.raw('WHILE[#1 LT #2]DO1 ;');
      b.raw('#1=#1+' + b.f(depthStep) + ' ;');
      b.raw('IF[#1 GT #2]THEN #1=#2 ;');
      b.raw('#4=-' + b.f(exactMax, 3) + ' ; (圆弧起始角)');
      b.raw('WHILE[#4 LE ' + b.f(exactMax + 0.01, 3) + ']DO2 ;');
      b.raw('#5=#3*SIN[#4] ; (Z向偏移)');
      b.raw('#6=#1-#3*[1.0-COS[#4]] ; (当前角度实际切深)');
      b.raw('IF[#6 LE 0]GOTO 900 ;');
      b.raw('#10=' + b.f(zFrom) + '+#5 ;');
      b.raw(isInternal ? ('#11=' + b.f(startDia) + '+2.0*#6 ;') : ('#11=' + b.f(startDia) + '-2.0*#6 ;'));
      b.blk('G00 X' + b.f(safeX) + ' Z#10');
      b.blk('G92 X#11 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.raw('N900 #4=#4+' + b.f(exactStep, 3) + ' ;');
      b.raw('END2 ;');
      b.raw('END1 ;');
    } else if (kind === 'CONVEX_ARC') {
      // Convex circular crest thread: cut recessed trough between circular crests of radius R
      var Rc2 = Number(N.wround(R + rTool, 4));
      var maxAng2 = Math.min(82, Math.asin(Math.min(0.98, (P / 2) / Math.max(0.1, Rc2))) * 180 / Math.PI);
      summary.info = '凸圆弧牙顶 R=' + R + ' · 圆心轨迹 Rc=' + Rc2 + ' mm · 半角 ' + N.wround(maxAng2, 1) + '°';

      b.raw('(--- 凸圆弧螺纹 B类宏：分层包络凸圆弧牙顶 ---)');
      b.blk('#1=' + b.f(0) + ' (当前深度)');
      b.blk('#2=' + b.f(depth) + ' (目标深度)');
      b.blk('#3=' + b.f(Rc2) + ' (包络半径 R+r)');
      b.raw('WHILE[#1 LT #2]DO1 ;');
      b.raw('#1=#1+' + b.f(depthStep) + ' ;');
      b.raw('IF[#1 GT #2]THEN #1=#2 ;');
      b.raw('#4=' + b.f(0) + ' ; (半圆弧角 0..maxAng，步进后严格包络到全深)');
      b.raw('WHILE[#4 LT ' + b.f(maxAng2, 2) + ']DO2 ;');
      b.raw('#4=#4+' + b.f(angleStep, 2) + ' ;');
      b.raw('IF[#4 GT ' + b.f(maxAng2, 2) + ']THEN #4=' + b.f(maxAng2, 2) + ' ;');
      b.raw('#5=' + b.f(P / 2) + '-#3*SIN[#4] ; (槽中心相对Z偏移)');
      b.raw('#6=#3*[1.0-COS[#4]] ; (圆弧处切深)');
      b.raw('IF[#6 GT #1]THEN #6=#1 ;');
      b.raw('#7=' + b.f(zFrom) + '+#5 ;');
      b.raw('#8=' + b.f(zFrom) + '-#5 ;');
      b.raw(isInternal ? ('#9=' + b.f(startDia) + '+2.0*#6 ;') : ('#9=' + b.f(startDia) + '-2.0*#6 ;'));
      b.blk('G00 X' + b.f(safeX) + ' Z#7');
      b.blk('G92 X#9 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.blk('G00 Z#8');
      b.blk('G92 X#9 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.raw('END2 ;');
      b.raw(isInternal ? ('#9=' + b.f(startDia) + '+2.0*#1 ;') : ('#9=' + b.f(startDia) + '-2.0*#1 ;'));
      b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zFrom));
      b.blk('G92 X#9 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.raw('END1 ;');
    } else if (kind === 'CONCAVE_CONVEX') {
      // Knuckle / wave thread (DIN 405 style): cosine-wave profile of depth = h, period = P
      var nWave = Math.max(4, Math.round(180 / Math.max(10, angleStep * 2)));
      var stepWave = Number(N.wround(180 / nWave, 3));
      summary.info = '凹凸圆弧波形螺纹 · 周期 P=' + P + ' · 牙高 h=' + fmt(depth, 3) + ' mm';
      b.raw('(--- 凹凸圆弧螺纹 B类宏：波形轮廓分层精车，严格过180°槽底 ---)');
      b.blk('#1=' + b.f(0) + ' (当前层深)');
      b.blk('#2=' + b.f(depth) + ' (总牙高)');
      b.raw('WHILE[#1 LT #2]DO1 ;');
      b.raw('#1=#1+' + b.f(depthStep) + ' ;');
      b.raw('IF[#1 GT #2]THEN #1=#2 ;');
      b.raw('#4=' + b.f(0) + ' ; (相位角 0..360度)');
      b.raw('WHILE[#4 LE 360.01]DO2 ;');
      b.raw('#5=' + b.f(P) + '*[#4/' + (b.isKnd ? '360.0' : '360') + '-0.5] ; (Z向波形位置)');
      b.raw('#6=' + b.f(depth / 2) + '*[1.0-COS[#4]] ; (理论波形深度)');
      b.raw('IF[#6 GT #1]THEN #6=#1 ;');
      b.raw('#7=' + b.f(zFrom) + '+#5 ;');
      b.raw(isInternal ? ('#8=' + b.f(startDia) + '+2.0*#6 ;') : ('#8=' + b.f(startDia) + '-2.0*#6 ;'));
      b.blk('G00 X' + b.f(safeX) + ' Z#7');
      b.blk('G92 X#8 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.raw('#4=#4+' + b.f(stepWave, 3) + ' ;');
      b.raw('END2 ;');
      b.raw('END1 ;');
    } else if (kind === 'ARC_BUTTRESS' || kind === 'FILLET_ANGLE' || kind === 'CUSTOM_ANGLE') {
      // Asymmetric or symmetric angled thread with real root fillet R transition!
      var tanL = Number(N.wround(Math.tan(angL * Math.PI / 180), 5));
      var tanR = Number(N.wround(Math.tan(angR * Math.PI / 180), 5));
      var netBot = Math.max(0.05, botW - toolW);
      var useRootFil = (kind !== 'CUSTOM_ANGLE' && R > 0.05);
      var rFilEff = useRootFil ? Math.min(R, depth * 0.45) : 0;
      var tag = kind === 'ARC_BUTTRESS' ? '圆弧锯齿螺纹' : (kind === 'FILLET_ANGLE' ? '带R角任意角度螺纹' : '任意角度螺纹');
      summary.info = tag + ' · 左角 ' + angL + '° / 右角 ' + angR + '° · 牙底宽 ' + botW + (useRootFil ? (' · 牙底R' + fmt(rFilEff, 2)) : '');

      b.raw('(--- ' + tag + ' B类宏：非对称左右借刀' + (useRootFil ? '+牙底R圆弧过渡' : '分层') + ' ---)');
      b.blk('#1=' + b.f(0) + ' (当前切深)');
      b.blk('#2=' + b.f(depth) + ' (总牙深)');
      b.blk('#3=' + b.f(tanL, 5) + ' (左壁tan)');
      b.blk('#4=' + b.f(tanR, 5) + ' (右壁tan)');
      if (useRootFil) b.blk('#11=' + b.f(rFilEff) + ' (牙底圆弧半径R)');
      b.raw('WHILE[#1 LT #2]DO1 ;');
      b.raw('#1=#1+' + b.f(depthStep) + ' ;');
      b.raw('IF[#1 GT #2]THEN #1=#2 ;');
      b.raw('#5=#2-#1 ; (距牙底剩余高度)');
      if (useRootFil) {
        // Near root (#5 < R), shrink Z offset along circular root fillet R!
        b.raw('#12=' + b.f(0) + ' ; (牙底圆弧Z向收窄量)');
        b.raw('IF[#5 LT #11]THEN #12=#11-SQRT[' + b.absFn + '[#11*#11-[#11-#5]*[#11-#5]]] ;');
        b.raw('#6=#5*#3+' + b.f(netBot / 2) + '-#12 ; (左侧Z偏移)');
        b.raw('#7=#5*#4+' + b.f(netBot / 2) + '-#12 ; (右侧Z偏移)');
        b.raw('IF[#6 LT 0]THEN #6=' + b.f(0) + ' ;');
        b.raw('IF[#7 LT 0]THEN #7=' + b.f(0) + ' ;');
      } else {
        b.raw('#6=#5*#3+' + b.f(netBot / 2) + ' ; (左侧Z偏移)');
        b.raw('#7=#5*#4+' + b.f(netBot / 2) + ' ; (右侧Z偏移)');
      }
      b.raw('#8=' + b.f(zFrom) + '+#7 ; (右借刀Z)');
      b.raw('#9=' + b.f(zFrom) + '-#6 ; (左借刀Z)');
      b.raw(isInternal ? ('#10=' + b.f(startDia) + '+2.0*#1 ;') : ('#10=' + b.f(startDia) + '-2.0*#1 ;'));
      b.blk('G00 X' + b.f(safeX) + ' Z#8');
      b.blk('G92 X#10 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.blk('G00 Z#9');
      b.blk('G92 X#10 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.blk('G00 Z' + b.f(zFrom));
      b.blk('G92 X#10 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.raw('END1 ;');
    } else if (kind === 'RECT_FILLET') {
      // Rectangular thread with root corner fillets R
      var netW = Math.max(0.05, botW - toolW);
      var zStep = Math.max(0.1, toolW * 0.75);
      summary.info = '带R角矩形螺纹 · 槽宽 ' + botW + ' · 刀宽 ' + toolW + ' · 牙底R' + R;

      b.raw('(--- 带R角矩形螺纹 B类宏：分层槽宽借刀+底角R过渡 ---)');
      b.blk('#1=' + b.f(0) + ' (当前切深)');
      b.blk('#2=' + b.f(depth) + ' (总牙深)');
      b.blk('#3=' + b.f(R) + ' (牙底圆角R)');
      b.raw('WHILE[#1 LT #2]DO1 ;');
      b.raw('#1=#1+' + b.f(depthStep) + ' ;');
      b.raw('IF[#1 GT #2]THEN #1=#2 ;');
      // Corner fillet reduces usable width near bottom (#1 > #2 - R)
      b.raw('#4=' + b.f(0) + ' ; (圆角收窄量)');
      b.raw('IF[#1 GT [#2-#3]]THEN #4=#3-SQRT[' + b.absFn + '[#3*#3-[#1-[#2-#3]]*[#1-[#2-#3]]]] ;');
      b.raw('#5=' + b.f(netW / 2) + '-#4 ; (半借刀行程)');
      b.raw('IF[#5 LT 0]THEN #5=' + b.f(0) + ' ;');
      b.raw('#6=-#5-' + b.f(zStep) + ' ;');
      b.raw('WHILE[#6 LT #5]DO2 ;');
      b.raw('#6=#6+' + b.f(zStep) + ' ;');
      b.raw('IF[#6 GT #5]THEN #6=#5 ;');
      b.raw('#7=' + b.f(zFrom) + '+#6 ;');
      b.raw(isInternal ? ('#8=' + b.f(startDia) + '+2.0*#1 ;') : ('#8=' + b.f(startDia) + '-2.0*#1 ;'));
      b.blk('G00 X' + b.f(safeX) + ' Z#7');
      b.blk('G92 X#8 Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.raw('END2 ;');
      b.raw('END1 ;');
    } else {
      // CHAMFER_THREAD: Standard 60/55/custom thread + automatic 45° crest chamfering pass
      var chAng = Number(params.angL || 30) * 2;
      var pK = Math.max(2, Math.round(depth * b.scale));
      var finRC = 0.03;
      var rIntC = Math.round(finRC * b.scale);
      if (b.isKnd && pK <= rIntC + 1) {
        finRC = Number(N.wround(Math.max(0, (pK - 2) / (2 * b.scale)), b.decs));
        rIntC = Math.round(finRC * b.scale);
      }
      var qFirst = Math.max(1, Math.round(depthStep * b.scale));
      if (b.isKnd && qFirst >= pK - rIntC) qFirst = Math.max(1, pK - rIntC - 1);
      var qMin = Math.max(1, Math.min(qFirst, Math.round(Math.min(depthStep, 0.05) * b.scale)));
      var ang2 = String(Math.min(99, Math.round(chAng))).padStart(2, '0');
      summary.info = '带倒角螺纹 · 牙型角 ' + chAng + '° · 牙顶/前端倒角 C' + chamfer;

      if (b.isKnd) {
        b.raw('(--- 第1步：凯恩帝 G76 E01 主体螺纹车削 ---)');
        b.blk('G76 P0205' + ang2 + ' Q' + qMin + ' R' + b.f(finRC) + ' E01');
        b.blk('G76 X' + b.f(endDia) + ' Z' + b.f(zTo) + ' P' + pK + ' Q' + qFirst + ' F' + leadStr + lFlag);
      } else {
        b.raw('(--- 第1步：广数 G78 主体螺纹车削 ---)');
        b.blk('G78 P13' + ang2 + ' Q' + qMin + ' R0.03 D2' + lFlag);
        b.blk('G78 X' + fmt(endDia, b.decs) + ' Z' + fmt(zTo, b.decs) + ' P' + pK + ' Q' + qFirst + ' F' + lead);
      }
      b.raw('(--- 第2步：螺纹牙顶两侧倒角修光 ---)');
      var effCham = Math.min(chamfer, depth * 0.7);
      var chX = isInternal ? (startDia + 2 * effCham) : (startDia - 2 * effCham);
      b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zFrom + effCham));
      b.blk('G92 X' + b.f(chX) + ' Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.blk('G00 Z' + b.f(zFrom - effCham));
      b.blk('G92 X' + b.f(chX) + ' Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
      b.blk('G00 Z' + b.f(zFrom));
      b.blk('G92 X' + b.f(endDia) + ' Z' + b.f(zTo) + ' F' + leadStr + g92P + lFlag);
    }

    return { code: b.footer(isInternal, homeX, leadIn), summary: summary, messages: warnings };
  }

  // =========================================================================
  // 3. Universal Left-Right Flank Macro (独立左右借刀: 支持封闭/反螺纹/B宏/A宏)
  //    + Layered Threading Macro (螺纹分层车削)
  //    + Multi-Controller Dialect (新代 SYNTEC / 宝元 LNC / 西门子 SIEMENS)
  // =========================================================================
  function genUniversalThread(params, cfg) {
    var mode = params.mode || 'LEFTRIGHT'; // LEFTRIGHT | LAYERED | SYNTEC | LNC | SIEMENS
    var isInternal = params.wn === 'N';
    var D = Number(params.large || 40);
    var d = Number(params.small || 33.5);
    var P = Math.max(0.5, Number(params.pitch || 6));
    var starts = Math.max(1, parseInt(params.starts || 1, 10) || 1);
    var lead = Number(N.wround(P * starts, 3));
    var angle = Math.max(0, Math.min(90, Number(params.angle || 30)));
    var botW = Math.max(0.2, Number(params.botW || 2.0));
    var toolW = Math.max(0.2, Number(params.toolWidth || 1.5));
    var zStart = Number(params.zStart !== undefined ? params.zStart : 5);
    var zEnd = Number(params.zEnd !== undefined ? params.zEnd : -45);
    var cutStep = Math.max(0.05, Number(params.cutStep || 0.25)); // radius per pass
    var rpm = Math.max(50, Math.min(1800, Math.round(Number(params.rpm || 300))));
    var closedSlot = Boolean(params.closedSlot);
    var reverse = Boolean(params.reverse);
    var macroType = params.macroType || 'B'; // 'B' | 'A' (for GSK980TDc)
    var lFlag = starts > 1 ? (' L' + starts) : '';

    if (D <= d) return { code: '', messages: ['螺纹大径必须大于小径'] };
    if (toolW > botW) return { code: '', messages: ['刀宽不能大于牙底宽'] };

    var zFrom = reverse ? zEnd : zStart;
    var zTo = reverse ? zStart : zEnd;
    var safeX = isInternal ? Math.max(2, d - 3) : (D + 3);
    var homeX = D + 50;
    var startDia = isInternal ? d : D;
    var endDia = isInternal ? D : d;
    var tanH = Number(N.wround(Math.tan((angle / 2) * Math.PI / 180), 5));
    var netBot = Number(N.wround(botW - toolW, 4));
    // Ensure non-reverse zStart clears max flank offset so Z#8 never plunges into Z<0!
    var maxUOff = ((D - d) / 2) * tanH + netBot / 2;
    if (!reverse && zStart < maxUOff + 2.0) {
      zStart = Number(N.wround(maxUOff + 2.5, 2));
      zFrom = zStart;
    }
    var runoutStr = closedSlot ? ' J0' : '';

    // Multi-controller non-GSK dialects (SYNTEC / LNC / SIEMENS)
    if (mode === 'SIEMENS') {
      var sfStep = Number(N.wround(360 / starts, 3));
      var sLines = [
        '; SIEMENS 808D/828D 左右借刀螺纹宏程序' + (starts > 1 ? (' (' + starts + '头)') : ''),
        'G90 G95 G18 G40 G71',
        'T1 D1',
        'M03 S' + rpm + ' M08',
        'G00 X' + fmt(safeX, 3) + ' Z' + fmt(zFrom, 3),
        'R2=' + fmt(endDia, 3) + ' ; 目标直径',
        'R3=' + fmt(cutStep * 2, 3) + ' ; 每层直径进刀量',
        'R4=' + fmt(tanH, 5) + ' ; tan半牙角',
        'R5=' + fmt(netBot / 2, 3) + ' ; 半牙底余宽'
      ];
      if (starts > 1) {
        sLines.push('R10=0 ; 头数索引 0..' + (starts - 1));
        sLines.push('WHILE R10 < ' + starts);
        sLines.push('  R11=R10*' + sfStep + ' ; 当前头起始角 SF');
      }
      var sfExpr = starts > 1 ? ' SF=R11' : '';
      sLines.push(
        'R1=' + fmt(startDia, 3) + ' ; 当前直径',
        'WHILE ' + (isInternal ? 'R1 < R2' : 'R1 > R2'),
        isInternal ? '  R1 = R1 + R3' : '  R1 = R1 - R3',
        isInternal ? '  IF R1 > R2' : '  IF R1 < R2',
        '    R1 = R2',
        '  ENDIF',
        '  R6 = ABS(R2 - R1) / 2 * R4 + R5',
        '  G00 X' + fmt(safeX, 3) + ' Z=' + fmt(zFrom, 3) + '+R6',
        '  G33 X=R1 Z' + fmt(zTo, 3) + ' K' + lead + sfExpr,
        '  G00 X' + fmt(safeX, 3),
        '  G00 Z=' + fmt(zFrom, 3) + '-R6',
        '  G33 X=R1 Z' + fmt(zTo, 3) + ' K' + lead + sfExpr,
        '  G00 X' + fmt(safeX, 3),
        '  G00 Z' + fmt(zFrom, 3),
        '  G33 X=R1 Z' + fmt(zTo, 3) + ' K' + lead + sfExpr,
        '  G00 X' + fmt(safeX, 3),
        'ENDWHILE'
      );
      if (starts > 1) {
        sLines.push('  R10 = R10 + 1');
        sLines.push('ENDWHILE');
      }
      if (isInternal) {
        sLines.push('G00 Z100', 'G00 X' + fmt(homeX, 1), 'M09', 'M05', 'M30');
      } else {
        sLines.push('G00 X' + fmt(homeX, 1), 'G00 Z100', 'M09', 'M05', 'M30');
      }
      return { code: sLines.join('\n'), messages: [] };
    }

    if (mode === 'SYNTEC' || mode === 'LNC') {
      var ctlName = mode === 'SYNTEC' ? '新代 SYNTEC' : '宝元 LNC';
      var oLines = [
        'O0088 (' + ctlName + ' 左右借刀螺纹宏)',
        'G99 G97 G40 G21;',
        'T0202;',
        'M03 S' + rpm + ';',
        'M08;',
        'G00 X' + fmt(safeX, 3) + ' Z' + fmt(zFrom, 3) + ';',
        '#1=' + fmt(startDia, 3) + ';',
        '#2=' + fmt(endDia, 3) + ';',
        '#3=' + fmt(cutStep * 2, 3) + ';',
        '#4=' + fmt(tanH, 5) + ';',
        '#5=' + fmt(netBot / 2, 3) + ';',
        'WHILE[' + (isInternal ? '#1 LT #2' : '#1 GT #2') + ']DO1;',
        isInternal ? '#1=#1+#3;' : '#1=#1-#3;',
        isInternal ? 'IF[#1 GT #2]THEN #1=#2;' : 'IF[#1 LT #2]THEN #1=#2;',
        '#6=ABS[#2-#1]/2*#4+#5;',
        '#7=' + fmt(zFrom, 3) + '+#6;',
        '#8=' + fmt(zFrom, 3) + '-#6;',
        'G00 X' + fmt(safeX, 3) + ' Z#7;',
        'G92 X#1 Z' + fmt(zTo, 3) + ' F' + lead + runoutStr + lFlag + ';',
        'G00 Z#8;',
        'G92 X#1 Z' + fmt(zTo, 3) + ' F' + lead + runoutStr + lFlag + ';',
        'G00 Z' + fmt(zFrom, 3) + ';',
        'G92 X#1 Z' + fmt(zTo, 3) + ' F' + lead + runoutStr + lFlag + ';',
        'END1;',
        isInternal ? 'G00 Z100.0;' : ('G00 X' + fmt(homeX, 1) + ';'),
        isInternal ? ('G00 X' + fmt(homeX, 1) + ';') : 'G00 Z100.0;',
        'M09;',
        'M05;',
        'M30;',
        '%'
      ];
      return { code: oLines.join('\n'), messages: [] };
    }

    // GSK980TDc / KND K1000T-Ci LEFTRIGHT (B or A macro) or LAYERED
    var b = makeGskBuilder(cfg, (mode === 'LAYERED' ? '螺纹分层' : '左右借刀') + (reverse ? '-反螺纹' : ''));
    // KND K1000T-Ci: G92 closed slot uses P0 (NEVER J0!), open uses P5; NO GSK Macro A (G65 Hxx)!
    var runoutGskKnd = b.isKnd ? (closedSlot ? ' P0' : ' P5') : runoutStr;
    var leadStrU = b.f(lead);
    b.header(rpm, homeX, safeX, zFrom);

    if (mode === 'LEFTRIGHT' && macroType === 'A' && !b.isKnd) {
      // GSK980TDc Macro A (G65 Hxx)
      b.raw('(--- 广数980TDc A类宏 G65 Hxx 左右借刀 ---)');
      b.blk('G65 H01 P#101 Q' + fmt(startDia, b.decs) + ' (当前直径)');
      b.blk('G65 H01 P#102 Q' + fmt(endDia, b.decs) + ' (目标直径)');
      b.blk('G65 H01 P#103 Q' + fmt(cutStep * 2, b.decs) + ' (每层直径切深)');
      b.blk('G65 H01 P#104 Q' + fmt(tanH, 5) + ' (tan半角)');
      b.blk('G65 H01 P#105 Q' + fmt(netBot / 2, b.decs) + ' (半牙底余宽)');
      b.raw('N1000 G65 ' + (isInternal ? 'H02' : 'H03') + ' P#101 Q#101 R#103 ;');
      b.raw('G65 ' + (isInternal ? 'H86' : 'H85') + ' P1020 Q#101 R#102 ;');
      b.raw('G65 H01 P#101 Q#102 ;');
      b.raw('N1020 G65 H03 P#106 ' + (isInternal ? 'Q#102 R#101' : 'Q#101 R#102') + ' ;');
      b.raw('G65 H05 P#106 Q#106 R2 ;');
      b.raw('G65 H04 P#106 Q#106 R#104 ;');
      b.raw('G65 H02 P#106 Q#106 R#105 ;');
      b.raw('G65 H02 P#107 Q' + fmt(zFrom, b.decs) + ' R#106 ;');
      b.raw('G65 H03 P#108 Q' + fmt(zFrom, b.decs) + ' R#106 ;');
      b.blk('G00 X' + fmt(safeX, b.decs) + ' Z#107');
      b.blk('G92 X#101 Z' + fmt(zTo, b.decs) + ' F' + lead + runoutStr + lFlag);
      b.blk('G00 Z#108');
      b.blk('G92 X#101 Z' + fmt(zTo, b.decs) + ' F' + lead + runoutStr + lFlag);
      b.blk('G00 Z' + fmt(zFrom, b.decs));
      b.blk('G92 X#101 Z' + fmt(zTo, b.decs) + ' F' + lead + runoutStr + lFlag);
      b.raw('G65 H82 P1000 Q#101 R#102 ;');
    } else if (mode === 'LAYERED') {
      // Multi-pass Z-stepping across full trough width on every radial layer
      var zStep = Math.max(0.15, toolW * 0.75);
      b.raw('(--- ' + (b.isKnd ? '凯恩帝K1000T-Ci' : '广数980TDc') + ' B类宏 螺纹分层宽槽车削 ---)');
      b.blk('#1=' + b.f(startDia) + ' (当前直径)');
      b.blk('#2=' + b.f(endDia) + ' (目标直径)');
      b.blk('#3=' + b.f(cutStep * 2) + ' (每层直径切深)');
      b.blk('#4=' + b.f(tanH, 5) + ' (tan半角)');
      b.blk('#5=' + b.f(netBot / 2) + ' (半牙底余宽)');
      b.raw('WHILE[' + (isInternal ? '#1 LT #2' : '#1 GT #2') + ']DO1 ;');
      b.raw(isInternal ? '#1=#1+#3 ;' : '#1=#1-#3 ;');
      b.raw(isInternal ? 'IF[#1 GT #2]THEN #1=#2 ;' : 'IF[#1 LT #2]THEN #1=#2 ;');
      b.raw('#6=' + b.absFn + '[#2-#1]/' + b.div2 + '*#4+#5 ; (本层单侧Z总宽)');
      b.raw('#7=-#6-' + b.f(zStep) + ' ;');
      b.raw('WHILE[#7 LT #6]DO2 ;');
      b.raw('#7=#7+' + b.f(zStep) + ' ;');
      b.raw('IF[#7 GT #6]THEN #7=#6 ;');
      b.raw('#8=' + b.f(zFrom) + '+#7 ;');
      b.blk('G00 X' + b.f(safeX) + ' Z#8');
      b.blk('G92 X#1 Z' + b.f(zTo) + ' F' + leadStrU + runoutGskKnd + lFlag);
      b.raw('END2 ;');
      b.raw('END1 ;');
    } else {
      // B-Macro Left-Right Flank Alternating
      b.raw('(--- ' + (b.isKnd ? '凯恩帝K1000T-Ci' : '广数980TDc') + ' B类宏 独立左右借刀' + (closedSlot ? '[封闭槽无退尾]' : '') + (reverse ? '[反螺纹]' : '') + ' ---)');
      b.blk('#1=' + b.f(startDia) + ' (当前直径)');
      b.blk('#2=' + b.f(endDia) + ' (目标直径)');
      b.blk('#3=' + b.f(cutStep * 2) + ' (每层直径切深)');
      b.blk('#4=' + b.f(tanH, 5) + ' (tan半角)');
      b.blk('#5=' + b.f(netBot / 2) + ' (半牙底余宽)');
      b.raw('WHILE[' + (isInternal ? '#1 LT #2' : '#1 GT #2') + ']DO1 ;');
      b.raw(isInternal ? '#1=#1+#3 ;' : '#1=#1-#3 ;');
      b.raw(isInternal ? 'IF[#1 GT #2]THEN #1=#2 ;' : 'IF[#1 LT #2]THEN #1=#2 ;');
      b.raw('#6=' + b.absFn + '[#2-#1]/' + b.div2 + '*#4+#5 ; (本层单侧借刀量)');
      b.raw('#7=' + b.f(zFrom) + '+#6 ;');
      b.raw('#8=' + b.f(zFrom) + '-#6 ;');
      b.blk('G00 X' + b.f(safeX) + ' Z#7');
      b.blk('G92 X#1 Z' + b.f(zTo) + ' F' + leadStrU + runoutGskKnd + lFlag);
      b.blk('G00 Z#8');
      b.blk('G92 X#1 Z' + b.f(zTo) + ' F' + leadStrU + runoutGskKnd + lFlag);
      b.blk('G00 Z' + b.f(zFrom));
      b.blk('G92 X#1 Z' + b.f(zTo) + ' F' + leadStrU + runoutGskKnd + lFlag);
      b.raw('END1 ;');
    }

    return { code: b.footer(isInternal, homeX, Math.max(2, Math.abs(zStart))), messages: [] };
  }

  var api = {
    NPTF_SPECS: NPTF_SPECS,
    STUB_ACME_SPECS: STUB_ACME_SPECS,
    API_DRILL_SPECS: API_DRILL_SPECS,
    computeFullThreadGeom: computeFullThreadGeom,
    genExtendedStandardThread: genExtendedStandardThread,
    genSpecialThread: genSpecialThread,
    genUniversalThread: genUniversalThread
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CGThreadExt = api;
})(typeof window !== 'undefined' ? window : globalThis);
