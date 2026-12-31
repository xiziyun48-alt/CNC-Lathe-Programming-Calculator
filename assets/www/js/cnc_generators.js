/**
 * GSK980TDc Compliant Parametric CNC Program Generators
 * Strictly follows gsk980tdc-cnc-programming skill:
 *  - 4-digit tool codes TxxYY & Txx00 U0 W0 cancel
 *  - Explicit safety header: G21 G18 G40 G97 G99 (or G98)
 *  - Single M/S/T per block; no Grp 01 + Grp 00 co-block (Alarm 014)
 *  - Automatic IS-B (×1000) / IS-C (×10000) integer unit scaling
 *  - Front vs Rear turret G02/G03 direction flipping
 *  - Safe 2-step G00 retract (OD: X then Z; ID: Z then X)
 */
(function (root) {
  'use strict';

  var N = root.CGNum || (typeof require !== 'undefined' ? require('./numeric.js') : null);

  function fmtNum(v, decs, forceDec) {
    var r = N.wround(Number(v), decs);
    var s = String(r);
    if (forceDec && s.indexOf('.') === -1) s += '.0';
    return s;
  }

  function makeBuilder(cfg, comment) {
    cfg = cfg || {};
    var isKnd = cfg.postMode === 'knd1000tci';
    var incSys = cfg.incSystem === 'is-c' ? 'is-c' : 'is-b';
    var scale = incSys === 'is-c' ? 10000 : 1000;
    var decs = incSys === 'is-c' ? 4 : 3;
    var turret = cfg.turret === 'front' ? 'front' : 'rear';
    var progNo = cfg.progNo || 'O0001';
    var tool = (cfg.toolCode && /^T\d{4}$/.test(cfg.toolCode)) ? cfg.toolCode : 'T0101';
    if (isKnd) {
      var tn = parseInt(tool.slice(1, 3), 10);
      var on = parseInt(tool.slice(3, 5), 10);
      if (tn < 1 || tn > 12) tn = 1;
      if (on > 32) on = 1;
      tool = 'T' + String(tn).padStart(2, '0') + String(on).padStart(2, '0');
    }
    var toolCancel = tool.slice(0, 3) + '00';
    var sysTag = isKnd ? 'KND K1000T-Ci' : 'GSK980TDc';
    var lines = [progNo + ' ; (' + comment + ' ' + sysTag + ' ' + incSys.toUpperCase() + ')'];

    function blk(body) {
      lines.push(body + ' ;');
    }

    function blkLabeled(nNum, body) {
      lines.push('N' + String(nNum) + ' ' + body + ' ;');
    }

    function f(v, d) {
      return fmtNum(v, d !== undefined ? d : decs, isKnd);
    }

    // Arc helper that respects turret orientation (rear: G02=CW, G03=CCW; front: swapped!)
    function arcCode(cwInRear) {
      if (turret === 'front') return cwInRear ? 'G03' : 'G02';
      return cwInRear ? 'G02' : 'G03';
    }

    function cancelOffset() {
      blk(isKnd ? toolCancel : (toolCancel + ' U0 W0'));
    }

    return {
      isKnd: isKnd, incSys: incSys, scale: scale, decs: decs, turret: turret,
      tool: tool, toolCancel: toolCancel, lines: lines,
      blk: blk, blkLabeled: blkLabeled, arcCode: arcCode, f: f, cancelOffset: cancelOffset,
      finish: function () {
        lines.push('%');
        return lines.join('\n');
      }
    };
  }

  // =========================================================================
  // 1. 各种螺纹全系生成器 (英制 G / 英制锥 ZG / 美制 UN / 美制锥 NPT / 梯形 Tr / ACME / 蜗杆 ZA)
  // =========================================================================
  // [label, major_mm, tpi]
  var BSW_G_SPECS = [
    ['G1/8', 9.728, 28], ['G1/4', 13.157, 19], ['G3/8', 16.662, 19],
    ['G1/2', 20.955, 14], ['G5/8', 22.911, 14], ['G3/4', 26.441, 14],
    ['G7/8', 30.201, 14], ['G1', 33.249, 11], ['G1-1/4', 41.910, 11],
    ['G1-1/2', 47.803, 11], ['G2', 59.614, 11], ['G2-1/2', 75.184, 11], ['G3', 87.884, 11]
  ];
  var NPT_SPECS = [
    ['1/16 NPT', 7.895, 27], ['1/8 NPT', 10.242, 27], ['1/4 NPT', 13.616, 18],
    ['3/8 NPT', 17.055, 18], ['1/2 NPT', 21.223, 14], ['3/4 NPT', 26.568, 14],
    ['1 NPT', 33.228, 11.5], ['1-1/4 NPT', 41.985, 11.5], ['1-1/2 NPT', 48.054, 11.5],
    ['2 NPT', 60.092, 11.5]
  ];
  var UN_SPECS = [
    ['1/4-20 UNC', 6.350, 20], ['1/4-28 UNF', 6.350, 28], ['5/16-18 UNC', 7.938, 18],
    ['3/8-16 UNC', 9.525, 16], ['3/8-24 UNF', 9.525, 24], ['1/2-13 UNC', 12.700, 13],
    ['1/2-20 UNF', 12.700, 20], ['5/8-11 UNC', 15.875, 11], ['3/4-10 UNC', 19.050, 10],
    ['7/8-9 UNC', 22.225, 9], ['1-8 UNC', 25.400, 8], ['1-12 UNF', 25.400, 12],
    ['1-1/4-7 UNC', 31.750, 7], ['1-1/2-6 UNC', 38.100, 6]
  ];
  var ACME_SPECS = [
    ['1/4-16', 6.350, 16], ['5/16-14', 7.938, 14], ['3/8-12', 9.525, 12],
    ['1/2-10', 12.700, 10], ['5/8-8', 15.875, 8], ['3/4-6', 19.050, 6],
    ['7/8-6', 22.225, 6], ['1-5', 25.400, 5], ['1-1/4-5', 31.750, 5],
    ['1-1/2-4', 38.100, 4], ['2-4', 50.800, 4], ['2-1/2-3', 63.500, 3], ['3-2', 76.200, 2]
  ];

  function computeExtraThreadGeom(p) {
    var kind = p.kind || 'G'; // G, ZG, UN, NPT, TR, ACME, ZA
    var isInternal = p.wn === 'N';
    var D = Number(p.large || 20);
    var starts = Math.max(1, parseInt(p.starts || 1, 10) || 1);
    var P, angle, d2, d1, h, topW, botW, taperR = 0;
    var length = Number(p.long || 25);
    var leadIn = Math.max(2, Number(p.leadIn || 3));

    if (kind === 'G' || kind === 'ZG') {
      var tpiG = Number(p.tpi || 14);
      P = 25.4 / tpiG;
      angle = 55;
      h = 0.640327 * P;
      d2 = D - 0.640327 * P;
      d1 = D - 2 * h;
      topW = 0; botW = 0;
      if (kind === 'ZG') {
        // 1:16 diameter taper => radius taper over (length + leadIn) = -(length+leadIn)/32 for external
        taperR = (isInternal ? 1 : -1) * (length + leadIn) / 32;
      }
    } else if (kind === 'UN' || kind === 'NPT') {
      var tpiU = Number(p.tpi || 14);
      P = 25.4 / tpiU;
      angle = 60;
      h = (kind === 'NPT' ? 0.8 : 0.649519) * P;
      d2 = D - (kind === 'NPT' ? 0.8 : 0.649519) * P;
      d1 = D - 2 * h;
      topW = P / 8; botW = P / 4;
      if (kind === 'NPT') {
        taperR = (isInternal ? 1 : -1) * (length + leadIn) / 32;
      }
    } else if (kind === 'TR') {
      // GB/T 5796 & APK Tluowen exact formulas
      P = Number(p.pitch || 5);
      angle = 30;
      var ac = P <= 5 ? 0.25 : (P <= 12 ? 0.5 : 1.0);
      h = 0.5 * P + ac;
      d2 = D - 0.5 * P;
      d1 = D - P - 2 * ac;
      topW = 0.366 * P;
      botW = 0.366 * P - 0.536 * ac;
    } else if (kind === 'ACME') {
      var tpiA = Number(p.tpi || 6);
      P = 25.4 / tpiA;
      angle = 29;
      var acA = P <= 2.54 ? 0.127 : 0.254;
      h = 0.5 * P + acA;
      d2 = D - 0.5 * P;
      d1 = D - P - 2 * acA;
      topW = 0.3707 * P;
      botW = 0.3707 * P - 0.518 * acA;
    } else {
      // ZA Worm (APK gongzhiwogan exact formulas: m = module)
      var m = Number(p.module || 5);
      P = Math.PI * m;
      angle = 40;
      d2 = D - 2 * m;          // pitch diameter d1 = da - 2m
      h = 2.2 * m;             // tooth height = 2.2m
      d1 = d2 - 2.4 * m;       // root diameter = d1 - 2*1.2*m
      topW = 0.843 * m;
      botW = 0.697 * m;
    }

    var lead = P * starts;
    return {
      kind: kind, wn: isInternal ? 'N' : 'W',
      D: N.wround(D, 3), d2: N.wround(d2, 3), d1: N.wround(d1, 3),
      P: N.wround(P, 3), lead: N.wround(lead, 3), h: N.wround(h, 3),
      angle: angle, topW: N.wround(topW, 3), botW: N.wround(botW, 3),
      taperR: N.wround(taperR, 3), starts: starts
    };
  }

  function genExtraThread(params, cfg) {
    var g = computeExtraThreadGeom(params);
    var b = makeBuilder(cfg, g.kind + ' D' + g.D + ' P' + g.P + ' ' + g.wn);
    var isInternal = g.wn === 'N';
    var length = Math.max(1, Number(params.long || 25));
    var leadIn = Math.max(2, Number(params.leadIn || 3));
    var firstCut = Math.max(0.05, Number(params.firstCut || 0.3));
    var rpm = Math.max(50, Math.min(2000, Math.round(Number(params.rpm || (cfg && cfg.spindleRpm) || 350))));
    var method = params.method || 'G78'; // G76 | G78 | MACRO
    var toolW = Math.max(0.2, Number(params.toolWidth || 1.5));
    if (method === 'MACRO' && (g.kind === 'TR' || g.kind === 'ACME' || g.kind === 'ZA')) {
      var maxFlankZ = Number(g.h) * Math.tan((g.angle / 2) * Math.PI / 180) + Math.max(0.1, Number(g.botW) - toolW) / 2;
      if (leadIn < maxFlankZ + 2.5) leadIn = Number(N.wround(maxFlankZ + 3.0, 2));
    }

    var warnings = [];
    var fedMax = Number((cfg && cfg.fedMax) || (b.isKnd ? 48000 : 15000));
    if (rpm * Number(g.lead) > fedMax) {
      warnings.push('转速×导程超过切削上限 ' + fedMax + ' mm/min，请降低转速！');
    }

    var isTaperPipe = (g.kind === 'ZG' || g.kind === 'NPT');
    var taperDrop = isTaperPipe ? (length / 16) : 0;
    var smallEndD = Number(g.D) - taperDrop;
    var smallEndD1 = Number(g.d1) - taperDrop;
    if (isTaperPipe && smallEndD1 <= 1.0) {
      return { geom: g, code: '', messages: ['锥螺纹长度过长，小端底径已 ≤ 1mm，请缩短长度或增大口径'] };
    }
    var safeX = isInternal ? Math.max(1, smallEndD1 - 2) : (Number(g.D) + 2);
    var homeX = Number(g.D) + 50;
    // Internal taper ends at the SMALL end (Z=-length); external taper ends at the BIG end (Z=-length)
    var endX = isInternal ? smallEndD : Number(g.d1);

    b.blk('G21 G18 G40 G97 G99');
    b.blk('G00 X' + b.f(homeX, 1) + ' Z100.0');
    b.blk(b.tool);
    b.blk('M03 S' + rpm);
    b.blk('M08');
    b.blk('G04 X1.0');
    b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(leadIn));

    if (method === 'MACRO' && (g.kind === 'TR' || g.kind === 'ACME' || g.kind === 'ZA')) {
      // Macro B: Left-Right Flank Alternating Cutting (左右借刀分层车削)
      var halfAng = g.angle / 2;
      var startX = isInternal ? Number(g.d1) : Number(g.D);
      var div2 = b.isKnd ? '2.0' : '2';
      var g92P = b.isKnd ? ' P5' : '';
      b.lines.push('(--- ' + (b.isKnd ? '凯恩帝K1000T-Ci' : '广数980TDc') + ' B类宏 左右借刀分层车削 ---)');
      b.blk('#1=' + b.f(startX) + ' (当前切削直径)');
      b.blk('#2=' + b.f(endX) + ' (目标牙底直径)');
      b.blk('#3=' + b.f(firstCut * 2) + ' (每层直径进刀量)');
      b.blk('#4=' + b.f(Math.max(0.1, Number(g.botW) - toolW)) + ' (牙底净借刀余宽)');
      b.blk('#5=' + b.f(Math.tan(halfAng * Math.PI / 180), 4) + ' (tan半牙角)');
      var cond = isInternal ? '#1 LT #2' : '#1 GT #2';
      b.lines.push('WHILE[' + cond + ']DO1 ;');
      if (isInternal) {
        b.lines.push('#1=#1+#3 ;');
        b.lines.push('IF[#1 GT #2]THEN #1=#2 ;');
        b.lines.push('#6=[#2-#1]/' + div2 + '*#5+#4/' + div2 + ' ; (本层单侧Z向借刀量)');
      } else {
        b.lines.push('#1=#1-#3 ;');
        b.lines.push('IF[#1 LT #2]THEN #1=#2 ;');
        b.lines.push('#6=[#1-#2]/' + div2 + '*#5+#4/' + div2 + ' ; (本层单侧Z向借刀量)');
      }
      // Left, Center, Right passes via G92
      b.lines.push('#7=' + b.f(leadIn) + '+#6 ; (左借刀起刀Z)');
      b.lines.push('#8=' + b.f(leadIn) + '-#6 ; (右借刀起刀Z)');
      b.blk('G00 X' + b.f(safeX) + ' Z#7');
      b.blk('G92 X#1 Z-' + b.f(length) + ' F' + b.f(g.lead) + g92P + (g.starts > 1 ? (' L' + g.starts) : ''));
      b.blk('G00 Z#8');
      b.blk('G92 X#1 Z-' + b.f(length) + ' F' + b.f(g.lead) + g92P + (g.starts > 1 ? (' L' + g.starts) : ''));
      b.blk('G00 Z' + b.f(leadIn));
      b.blk('G92 X#1 Z-' + b.f(length) + ' F' + b.f(g.lead) + g92P + (g.starts > 1 ? (' L' + g.starts) : ''));
      b.lines.push('END1 ;');
    } else {
      var pK = Math.max(2, Math.round(Number(g.h) * b.scale));
      var finR = 0.05;
      var rInt = Math.round(finR * b.scale);
      if (b.isKnd && pK <= rInt + 1) {
        finR = Number(N.wround(Math.max(0, (pK - 2) / (2 * b.scale)), b.decs));
        rInt = Math.round(finR * b.scale);
      }
      var qFirst = Math.max(1, Math.round(firstCut * b.scale));
      if (b.isKnd && qFirst >= pK - rInt) qFirst = Math.max(1, pK - rInt - 1);
      var qMin = Math.max(1, Math.min(qFirst, Math.round(Math.min(firstCut, 0.05) * b.scale)));
      var ang2 = String(Math.min(99, Math.round(g.angle))).padStart(2, '0');
      var rTaperStr = Number(g.taperR) !== 0 ? (' R' + b.f(g.taperR)) : '';
      var lStr = g.starts > 1 ? (' L' + g.starts) : '';

      if (b.isKnd) {
        // KND K1000T-Ci: NO G78! Use G76 E01 (staggered flank) for enhanced mode, G76 for standard, native L multi-start!
        var eFlag = method === 'G78' ? ' E01' : '';
        b.blk('G76 P0205' + ang2 + ' Q' + qMin + ' R' + b.f(finR) + eFlag);
        b.blk('G76 X' + b.f(endX) + ' Z-' + b.f(length) + rTaperStr + ' P' + pK + ' Q' + qFirst + ' F' + b.f(g.lead) + lStr);
      } else if (method === 'G78') {
        b.blk('G78 P13' + ang2 + ' Q' + qMin + ' R0.05 D2' + lStr);
        b.blk('G78 X' + fmtNum(endX, b.decs) + ' Z-' + fmtNum(length, b.decs) + rTaperStr + ' P' + pK + ' Q' + qFirst + ' F' + g.lead);
      } else if (g.starts > 1) {
        for (var stE = 0; stE < g.starts; stE++) {
          var zStE = leadIn + stE * Number(g.P);
          var rStE = isTaperPipe ? (' R' + N.wround((isInternal ? 1 : -1) * (length + zStE) / 32, b.decs)) : rTaperStr;
          if (stE > 0) b.blk('G00 X' + fmtNum(safeX, b.decs) + ' Z' + fmtNum(zStE, b.decs));
          b.blk('G76 P0205' + ang2 + ' Q' + qMin + ' R0.05');
          b.blk('G76 X' + fmtNum(endX, b.decs) + ' Z-' + fmtNum(length, b.decs) + rStE + ' P' + pK + ' Q' + qFirst + ' F' + g.lead);
        }
      } else {
        b.blk('G76 P0205' + ang2 + ' Q' + qMin + ' R0.05');
        b.blk('G76 X' + fmtNum(endX, b.decs) + ' Z-' + fmtNum(length, b.decs) + rTaperStr + ' P' + pK + ' Q' + qFirst + ' F' + g.lead);
      }
    }

    if (isInternal) {
      b.blk('G00 Z' + b.f(leadIn));
      b.blk('G00 Z100.0');
      b.blk('G00 X' + b.f(homeX, 1));
    } else {
      b.blk('G00 X' + b.f(homeX, 1));
      b.blk('G00 Z100.0');
    }
    b.cancelOffset();
    b.blk('M09');
    b.blk('M05');
    b.blk('M30');
    return { geom: g, code: b.finish(), messages: warnings };
  }

  // =========================================================================
  // 2. 各种槽生成器 (外圆槽 G75 / 内孔槽 G75 / 端面槽 G74 + 梯形斜壁/倒角精修)
  // =========================================================================
  function genGroove(params, cfg) {
    var kind = params.kind || 'od'; // 'od' | 'id' | 'face'
    var D = Number(params.large || 50);
    var d = Number(params.small || 38);
    var zStart = Number(params.zStart || 18); // positive distance from Z0 (=> -zStart)
    var width = Number(params.width || 6);    // bottom width (or depth for face)
    var depth = Number(params.depth || 10);   // face groove depth
    var wallAng = Math.max(0, Math.min(60, Number(params.wallAngle || 0))); // single-side taper angle deg
    var chamfer = Math.max(0, Number(params.chamfer || 0));
    var toolW = Math.max(0.5, Number(params.toolWidth || 3));
    var peck = Math.max(0.2, Number(params.peck || 2));
    var retract = Math.max(0.1, Number(params.retract || 0.5));
    var feed = Math.max(0.01, Number(params.feed || 0.08));
    var rpm = Math.max(100, Math.round(Number(params.rpm || 600)));
    var count = Math.max(1, Math.min(20, parseInt(params.count || 1, 10) || 1));
    var pitch = Number(params.pitch || 15);

    if (D <= d) return { code: '', messages: ['大径必须大于小径'] };
    if (kind !== 'face' && width < toolW - 1e-6) return { code: '', messages: ['槽底宽度不能小于切槽刀宽'] };
    if (kind === 'face' && (D - d) / 2 < toolW - 1e-6) return { code: '', messages: ['端面槽单边宽度 (D-d)/2 不能小于刀宽'] };

    var b = makeBuilder(cfg, (kind === 'od' ? '外圆槽' : kind === 'id' ? '内孔槽' : '端面槽'));
    var homeX = D + 50;
    b.blk('G21 G18 G40 G97 G99');
    b.blk('G00 X' + b.f(homeX, 1) + ' Z100.0');
    b.blk(b.tool);
    b.blk('M03 S' + rpm);
    b.blk('M08');

    var pInt = Math.max(1, Math.round(peck * b.scale));
    var stepOver = Math.max(0.2, toolW * 0.8);
    var qInt = Math.max(1, Math.round(stepOver * b.scale));

    if (kind === 'od' || kind === 'id') {
      var isOD = kind === 'od';
      var safeX = isOD ? (D + 2) : Math.max(1, d - 2);
      var targetX = isOD ? d : D;
      var wallH = (D - d) / 2;
      var sideZ = wallAng > 0 ? wallH * Math.tan(wallAng * Math.PI / 180) : 0;

      for (var gi = 0; gi < count; gi++) {
        // Right wall Z (closer to Z0), Left wall Z (deeper -Z)
        var zRight = -(zStart + gi * pitch);
        var zLeft = zRight - width;
        // Assume tool touched off on LEFT/front edge => first cut at zRight - toolW
        var zCutStart = zRight - toolW;
        b.lines.push('(--- 第 ' + (gi + 1) + ' 个槽 Z=' + fmtNum(zRight, b.decs) + ' ~ ' + fmtNum(zLeft, b.decs) + ' ---)');
        b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zCutStart));
        b.blk('G75 R' + b.f(retract));
        if (Math.abs(width - toolW) < 1e-4) {
          // Single-slot groove (omit Z and Q, and omit R relief!)
          b.blk('G75 X' + b.f(targetX) + ' P' + pInt + ' F' + b.f(feed, 3));
        } else {
          b.blk('G75 X' + b.f(targetX) + ' Z' + b.f(zLeft) + ' P' + pInt + ' Q' + qInt + ' F' + b.f(feed, 3));
        }

        // Optional finishing pass for angled walls or top chamfers
        if (wallAng > 0 || chamfer > 0) {
          var finF = b.f(feed * 0.75, 3);
          var topDia = isOD ? D : d;
          var sign = isOD ? -1 : 1;
          // Right side wall / chamfer
          if (sideZ > 0 || chamfer > 0) {
            var zTopR = zRight + sideZ + chamfer - toolW;
            var xCham = topDia + sign * 2 * chamfer;
            b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zTopR));
            b.blk('G01 X' + b.f(topDia) + ' F' + finF);
            if (chamfer > 0) b.blk('G01 X' + b.f(xCham) + ' Z' + b.f(zRight + sideZ - toolW));
            b.blk('G01 X' + b.f(targetX) + ' Z' + b.f(zRight - toolW));
            b.blk('G01 Z' + b.f((zRight - toolW + zLeft) / 2));
            b.blk('G00 X' + b.f(safeX));
            // Left side wall / chamfer
            var zTopL = zLeft - sideZ - chamfer;
            b.blk('G00 Z' + b.f(zTopL));
            b.blk('G01 X' + b.f(topDia) + ' F' + finF);
            if (chamfer > 0) b.blk('G01 X' + b.f(xCham) + ' Z' + b.f(zLeft - sideZ));
            b.blk('G01 X' + b.f(targetX) + ' Z' + b.f(zLeft));
            b.blk('G01 Z' + b.f((zRight - toolW + zLeft) / 2));
            b.blk('G00 X' + b.f(safeX));
          }
        }
      }
      if (!isOD) {
        b.blk('G00 Z5.0');
        b.blk('G00 Z100.0');
        b.blk('G00 X' + b.f(homeX, 1));
      } else {
        b.blk('G00 X' + b.f(homeX, 1));
        b.blk('G00 Z100.0');
      }
    } else {
      // Face groove via G74: GSK980TDc P is DIAMETER increment; KND K1000T-Ci P is RADIUS increment (Manual P157)!
      var xEndFace = d + 2 * toolW;
      var pFaceVal = b.isKnd
        ? Math.max(1, Math.round(stepOver * b.scale))
        : Math.max(1, Math.round(stepOver * 2 * b.scale));
      var qFaceZ = Math.max(1, Math.round(peck * b.scale));
      b.blk('G00 X' + b.f(D) + ' Z2.0');
      b.blk('G74 R' + b.f(retract));
      if (Math.abs(D - xEndFace) < 1e-4) {
        b.blk('G74 Z-' + b.f(depth) + ' Q' + qFaceZ + ' F' + b.f(feed, 3));
      } else {
        b.blk('G74 X' + b.f(xEndFace) + ' Z-' + b.f(depth) + ' P' + pFaceVal + ' Q' + qFaceZ + ' F' + b.f(feed, 3));
      }
      b.blk('G00 Z100.0');
      b.blk('G00 X' + b.f(homeX, 1));
    }

    b.cancelOffset();
    b.blk('M09');
    b.blk('M05');
    b.blk('M30');
    return { code: b.finish(), messages: [] };
  }

  // =========================================================================
  // 3. 圆弧接点计算与编程 (球头 / 外圆台阶圆弧 / 斜线切圆弧 / 内孔圆弧)
  // =========================================================================
  function genArcJunction(params, cfg) {
    var kind = params.kind || 'ball'; // 'ball' | 'od_fillet' | 'taper_arc' | 'id_fillet'
    var b = makeBuilder(cfg, '圆弧接点-' + kind);
    var rpm = Math.max(100, Math.round(Number(params.rpm || 800)));
    var roughF = Number(params.roughF || 0.2);
    var finF = Number(params.finF || 0.1);
    var doc = Math.max(0.2, Number(params.doc || 1.5));
    var allowX = Number(params.allowX || 0.4);
    var useG71 = params.useG71 !== false;
    var nodes = [];
    var profileBlocks = [];
    var stockX = 50;
    var isType2 = false;
    var isID = kind === 'id_fillet';

    if (kind === 'ball') {
      // Spherical ball end: SR = sphere radius, neckD = neck diameter, flatD = optional front flat dia (0 = full tip)
      var SR = Number(params.R || 20);
      var neckD = Number(params.small || 24);
      var flatD = Math.max(0, Number(params.flatD || 0));
      var neckLen = Math.max(2, Number(params.long || 15));
      if (SR <= 0 || neckD >= 2 * SR) return { nodes: [], code: '', messages: ['球直径 (2×SR) 必须大于颈部直径'] };
      if (flatD >= 2 * SR) return { nodes: [], code: '', messages: ['前端平口直径必须小于球直径'] };

      var zFront = SR - Math.sqrt(SR * SR - (flatD / 2) * (flatD / 2));
      var zCenter = -(SR - zFront); // Z0 at front face of sphere
      var dzBack = Math.sqrt(SR * SR - (neckD / 2) * (neckD / 2));
      var zNeckStart = zCenter - dzBack;
      var zNeckEnd = zNeckStart - neckLen;
      stockX = 2 * SR + 2;
      isType2 = true; // Sphere increases then decreases in X => G71 Type II!

      nodes = [
        { label: '球前端起点 P1', x: fmtNum(flatD, b.decs), z: '0' },
        { label: '球赤道最大点', x: fmtNum(2 * SR, b.decs), z: fmtNum(zCenter, b.decs) },
        { label: '球与颈部交点 P2', x: fmtNum(neckD, b.decs), z: fmtNum(zNeckStart, b.decs) },
        { label: '颈部终点 P3', x: fmtNum(neckD, b.decs), z: fmtNum(zNeckEnd, b.decs) }
      ];
      // Note: arc > 90 deg from front to back neck! Split at equator to avoid >180° R ambiguity!
      var arcC = b.arcCode(false); // Rear turret OD convex ball from +Z to -Z is CCW (G03)!
      profileBlocks = [
        'G00 X' + b.f(flatD) + ' W' + b.f(0),
        'G01 Z' + b.f(0) + ' F' + b.f(finF, 3),
        arcC + ' X' + b.f(2 * SR) + ' Z' + b.f(zCenter) + ' R' + b.f(SR),
        arcC + ' X' + b.f(neckD) + ' Z' + b.f(zNeckStart) + ' R' + b.f(SR),
        'G01 Z' + b.f(zNeckEnd),
        'G01 X' + b.f(2 * SR)
      ];
    } else if (kind === 'od_fillet' || kind === 'id_fillet') {
      // Stepped cylinder with convex/concave fillet R between d (length L1) and D (length L2)
      var d = Number(params.small || 30);
      var D = Number(params.large || 50);
      var R = Number(params.R || 5);
      var L1 = Number(params.long || 20);
      var L2 = Number(params.long2 || 15);
      var stepH = (D - d) / 2;
      if (D <= d) return { nodes: [], code: '', messages: ['大径必须大于小径'] };
      if (R <= 0 || L1 <= 0 || L2 <= 0) return { nodes: [], code: '', messages: ['圆弧半径 R 与前后段长度 L1、L2 必须大于 0'] };
      if (R > stepH + 1e-6 || R > L1 + 1e-6) return { nodes: [], code: '', messages: ['圆弧半径 R 不能大于单边台阶高度 (D-d)/2 或前段长度'] };
      R = Math.min(R, stepH, L1);

      stockX = isID ? Math.max(2, d - 2) : (D + 2);
      var zArcStart = -(L1 - R);
      var xArcEnd = isID ? (D - 2 * R) : (d + 2 * R);
      var zEnd = -(L1 + L2);

      if (!isID) {
        nodes = [
          { label: '小径端面起点 P1', x: fmtNum(d, b.decs), z: '0' },
          { label: '圆弧切点 P2', x: fmtNum(d, b.decs), z: fmtNum(zArcStart, b.decs) },
          { label: '圆弧终点 P3', x: fmtNum(xArcEnd, b.decs), z: fmtNum(-L1, b.decs) },
          { label: '大径台阶点 P4', x: fmtNum(D, b.decs), z: fmtNum(-L1, b.decs) },
          { label: '大径终点 P5', x: fmtNum(D, b.decs), z: fmtNum(zEnd, b.decs) }
        ];
        // Rear turret OD concave shoulder fillet is CW (G02)
        profileBlocks = [
          'G00 X' + b.f(d),
          'G01 Z' + b.f(zArcStart) + ' F' + b.f(finF, 3),
          b.arcCode(true) + ' X' + b.f(xArcEnd) + ' Z-' + b.f(L1) + ' R' + b.f(R)
        ];
        if (Math.abs(xArcEnd - D) > 1e-4) profileBlocks.push('G01 X' + b.f(D));
        profileBlocks.push('G01 Z' + b.f(zEnd));
      } else {
        // ID bore: large D at front (Z0 -> -L1+R), fillet R down to small d at Z=-L1, then bore d to Z=-(L1+L2)
        nodes = [
          { label: '大孔端面起点 P1', x: fmtNum(D, b.decs), z: '0' },
          { label: '圆弧切点 P2', x: fmtNum(D, b.decs), z: fmtNum(zArcStart, b.decs) },
          { label: '圆弧终点 P3', x: fmtNum(xArcEnd, b.decs), z: fmtNum(-L1, b.decs) },
          { label: '小孔台阶点 P4', x: fmtNum(d, b.decs), z: fmtNum(-L1, b.decs) },
          { label: '小孔终点 P5', x: fmtNum(d, b.decs), z: fmtNum(zEnd, b.decs) }
        ];
        // Rear turret ID concave fillet (going -Z then -X) is CCW (G03)
        profileBlocks = [
          'G00 X' + b.f(D),
          'G01 Z' + b.f(zArcStart) + ' F' + b.f(finF, 3),
          b.arcCode(false) + ' X' + b.f(xArcEnd) + ' Z-' + b.f(L1) + ' R' + b.f(R)
        ];
        if (Math.abs(xArcEnd - d) > 1e-4) profileBlocks.push('G01 X' + b.f(d));
        profileBlocks.push('G01 Z' + b.f(zEnd));
      }
    } else {
      // Taper-to-cylinder tangent convex arc (斜线相切圆弧接外圆)
      var dT = Number(params.small || 20);
      var DT = Number(params.large || 40);
      var RT = Number(params.R || 8);
      var angT = Number(params.angle || 30); // half cone angle deg
      var Lcyl = Number(params.long || 15);
      if (DT <= dT || angT <= 0 || angT >= 85 || RT <= 0 || Lcyl <= 0) return { nodes: [], code: '', messages: ['大径须大于小径，半角在 0°~85° 之间，R 与圆柱长须大于 0'] };
      var rad = angT * Math.PI / 180;
      var zSharp = -((DT - dT) / 2) / Math.tan(rad); // sharp corner Z if no fillet
      var tLen = RT * Math.tan(rad / 2); // tangent distance from corner along both lines
      var zP2 = zSharp + tLen * Math.cos(rad);
      var xP2 = DT - 2 * tLen * Math.sin(rad);
      var zP3 = zSharp - tLen;
      if (zP2 > 0) return { nodes: [], code: '', messages: ['圆弧半径 R 过大，超出锥面起点！'] };

      stockX = DT + 2;
      nodes = [
        { label: '锥面起点 P1', x: fmtNum(dT, b.decs), z: '0' },
        { label: '斜线切圆弧点 P2', x: fmtNum(xP2, b.decs), z: fmtNum(zP2, b.decs) },
        { label: '圆弧切圆柱点 P3', x: fmtNum(DT, b.decs), z: fmtNum(zP3, b.decs) },
        { label: '圆柱终点 P4', x: fmtNum(DT, b.decs), z: fmtNum(zP3 - Lcyl, b.decs) }
      ];
      // Convex corner from taper to OD cylinder in rear turret: CCW (G03)
      profileBlocks = [
        'G00 X' + b.f(dT),
        'G01 Z' + b.f(0) + ' F' + b.f(finF, 3),
        'G01 X' + b.f(xP2) + ' Z' + b.f(zP2),
        b.arcCode(false) + ' X' + b.f(DT) + ' Z' + b.f(zP3) + ' R' + b.f(RT),
        'G01 Z' + b.f(zP3 - Lcyl)
      ];
    }

    var homeX = stockX + 50;
    b.blk('G21 G18 G40 G97 G99');
    b.blk('G00 X' + b.f(homeX, 1) + ' Z100.0');
    b.blk(b.tool);
    b.blk('M03 S' + rpm);
    b.blk('M08');
    b.blk('G00 X' + b.f(stockX) + ' Z2.0');

    if (useG71) {
      var uAllow = isID ? -Math.abs(allowX) : Math.abs(allowX);
      var wAllow = isType2 ? 0 : 0.1; // Type II MUST use W0!
      b.blk('G71 U' + b.f(doc) + ' R0.5');
      // GSK980TDc Type II uses J1; KND K1000T-Ci handles Type II natively WITHOUT J1 (Manual P142: F on line 2)!
      b.blk('G71 P10 Q20 U' + b.f(uAllow) + ' W' + b.f(wAllow) + ' F' + b.f(roughF, 3) + (isType2 && !b.isKnd ? ' J1' : ''));
      for (var pi = 0; pi < profileBlocks.length; pi++) {
        if (pi === 0) b.blkLabeled(10, profileBlocks[pi]);
        else if (pi === profileBlocks.length - 1) b.blkLabeled(20, profileBlocks[pi]);
        else b.blk(profileBlocks[pi]);
      }
      b.blk('G70 P10 Q20');
    } else {
      for (var pj = 0; pj < profileBlocks.length; pj++) {
        b.blk(profileBlocks[pj]);
      }
    }

    if (isID) {
      b.blk('G00 Z5.0');
      b.blk('G00 Z100.0');
      b.blk('G00 X' + b.f(homeX, 1));
    } else {
      b.blk('G00 X' + b.f(homeX, 1));
      b.blk('G00 Z100.0');
    }
    b.cancelOffset();
    b.blk('M09');
    b.blk('M05');
    b.blk('M30');

    return { nodes: nodes, code: b.finish(), messages: [] };
  }

  // =========================================================================
  // 4. 宏程序全集 (钻深孔 / 车网纹 / 油槽 / 去半扣 / 斜进刀车内锥 / 椭圆 / 抛物线)
  // =========================================================================
  function genMacro(params, cfg) {
    var kind = params.kind || 'ellipse'; // drill | knurl | oilgroove | halfthread | taperbore | ellipse | parabola
    var b = makeBuilder(cfg, '宏程序-' + kind);
    var rpm = Math.max(80, Math.round(Number(params.rpm || 600)));

    b.blk('G21 G18 G40 G97 G99');

    if (kind === 'drill') {
      var depth = Math.abs(Number(params.depth || 50));
      var peck = Math.max(0.5, Number(params.peck || 3));
      var feed = Math.max(0.02, Number(params.feed || 0.1));
      var mode = params.mode || 'MACRO'; // G74 | MACRO | G83 (K1000T-Ci native)
      b.blk('G00 X100.0 Z100.0');
      b.blk(b.tool);
      b.blk('M03 S' + rpm);
      b.blk('M08');
      b.blk('G00 X' + b.f(0) + ' Z3.0');
      if (mode === 'G83' && b.isKnd) {
        // KND K1000T-Ci Native Deep-Hole Peck Drilling Cycle (Manual P116-117, Q in mm with decimal!)
        b.blk('G83 Z-' + b.f(depth) + ' R2.0 Q' + b.f(peck) + ' F' + b.f(feed, 3));
        b.blk('G80');
      } else if (mode === 'G74') {
        b.blk('G74 R0.8');
        b.blk('G74 Z-' + b.f(depth) + ' Q' + Math.round(peck * b.scale) + ' F' + b.f(feed, 3));
      } else {
        b.blk('#1=' + b.f(0) + ' (当前钻深)');
        b.blk('#2=' + b.f(depth) + ' (总孔深)');
        b.blk('#3=' + b.f(peck) + ' (每次进刀)');
        b.blk('#4=2.0 (下次安全接近Z)');
        b.lines.push('WHILE[#1 LT #2]DO1 ;');
        b.blk('G00 Z#4');
        b.lines.push('#1=#1+#3 ;');
        b.lines.push('IF[#1 GT #2]THEN #1=#2 ;');
        b.blk('G01 Z-#1 F' + b.f(feed, 3));
        b.blk('G00 Z2.0 (完全退出排屑)');
        b.lines.push('#4=0.5-#1 ; (记录下次孔底前0.5mm接近位)');
        b.lines.push('END1 ;');
      }
      b.blk('G00 Z100.0');
      b.blk('G00 X100.0');
    } else if (kind === 'knurl') {
      // Cross knurling via G32 left+right multi-start
      var Dk = Number(params.large || 20);
      var Lk = Number(params.long || 30);
      var depthK = Number(params.depth || 0.25);
      var angK = Math.max(5, Math.min(85, Number(params.angle || 45)));
      var startsK = Math.max(2, parseInt(params.starts || 12, 10) || 12);
      var leadK = Number(N.wround((Math.PI * Dk) / Math.tan(angK * Math.PI / 180), 3));
      // GSK980TDc G32 Q unit = 0.001 deg (0..360000); KND K1000T-Ci G32 Q unit = degrees (0..360, Manual P37/P40 Note 2)!
      var stepAng = b.isKnd ? b.f(360.0 / startsK, 3) : String(Math.round(360000 / startsK));
      var fedMaxK = Number((cfg && cfg.fedMax) || (b.isKnd ? 48000 : 15000));
      var safeRpmK = Math.max(20, Math.min(rpm, 300, Math.floor((fedMaxK * 0.5) / Math.max(1, Number(leadK)))));
      b.blk('G00 X' + b.f(Dk + 50, 1) + ' Z100.0');
      b.blk(b.tool);
      b.blk('M03 S' + safeRpmK + ' (网纹低速防进给超程)');
      b.blk('M08');
      b.blk('#1=' + (b.isKnd ? '0.0 (起始分度角 度)' : '0 (起始分度角 0.001度)'));
      b.blk('#2=1 (当前头数)');
      b.lines.push('WHILE[#2 LE ' + startsK + ']DO1 ;');
      b.blk('G00 X' + b.f(Dk + 2) + ' Z3.0');
      b.blk('G00 X' + b.f(Dk - 2 * depthK));
      b.blk('G32 Z-' + b.f(Lk) + ' F' + b.f(leadK) + ' Q#1');
      b.blk('G32 Z3.0 F' + b.f(leadK) + ' Q#1 (反向交叉网纹)');
      b.blk('G00 X' + b.f(Dk + 2));
      b.lines.push('#1=#1+' + stepAng + ' ;');
      b.lines.push('#2=#2+1 ;');
      b.lines.push('END1 ;');
      b.blk('G00 X' + b.f(Dk + 50, 1));
      b.blk('G00 Z100.0');
    } else if (kind === 'oilgroove') {
      var Do = Number(params.large || 50);
      var isIn = params.wn === 'N';
      var depO = Number(params.depth || 0.5);
      var stepO = Math.max(0.05, Number(params.step || 0.1));
      var leadO = Number(params.lead || 30);
      var lenO = Number(params.long || 25);
      var safeO = isIn ? Math.max(2, Do - 3) : (Do + 3);
      var targetO = isIn ? (Do + 2 * depO) : (Do - 2 * depO);
      var fedMaxO = Number((cfg && cfg.fedMax) || (b.isKnd ? 48000 : 15000));
      var safeRpmO = Math.max(20, Math.min(rpm, 250, Math.floor((fedMaxO * 0.5) / Math.max(1, leadO))));
      b.blk('G00 X' + b.f(Do + 50, 1) + ' Z100.0');
      b.blk(b.tool);
      b.blk('M03 S' + safeRpmO);
      b.blk('M08');
      b.blk('#1=' + b.f(Do));
      var condO = isIn ? '#1 LT ' + b.f(targetO) : '#1 GT ' + b.f(targetO);
      b.lines.push('WHILE[' + condO + ']DO1 ;');
      b.lines.push(isIn ? ('#1=#1+' + b.f(stepO * 2) + ' ;') : ('#1=#1-' + b.f(stepO * 2) + ' ;'));
      b.lines.push(isIn ? ('IF[#1 GT ' + b.f(targetO) + ']THEN #1=' + b.f(targetO) + ' ;')
        : ('IF[#1 LT ' + b.f(targetO) + ']THEN #1=' + b.f(targetO) + ' ;'));
      b.blk('G00 X' + b.f(safeO) + ' Z-3.0');
      b.blk('G01 X#1 F0.1');
      b.blk('G32 Z-' + b.f(3 + lenO) + ' F' + b.f(leadO, 3));
      b.blk('G32 Z-3.0 F' + b.f(leadO, 3));
      b.blk('G00 X' + b.f(safeO));
      b.lines.push('END1 ;');
      if (isIn) { b.blk('G00 Z5.0'); b.blk('G00 Z100.0'); b.blk('G00 X' + b.f(Do + 50, 1)); }
      else { b.blk('G00 X' + b.f(Do + 50, 1)); b.blk('G00 Z100.0'); }
    } else if (kind === 'halfthread') {
      // Remove incomplete first half-thread (去半扣)
      var Dh = Number(params.large || 40);
      var dh = Number(params.small || 36);
      var Ph = Number(params.pitch || 3.5);
      if (Dh <= dh || Ph <= 0) return { code: '', messages: ['螺纹大径必须大于小径且螺距大于 0'] };
      var isInH = params.wn === 'N';
      var cutLen = b.f(Ph * 0.75);
      var safeH = isInH ? Math.max(2, dh - 2) : (Dh + 2);
      b.blk('G00 X' + b.f(Dh + 50, 1) + ' Z100.0');
      b.blk(b.tool);
      b.blk('M03 S' + Math.min(rpm, 350));
      b.blk('M08');
      b.blk('G00 X' + b.f(safeH) + ' Z' + b.f(Ph));
      b.blk('G01 X' + b.f(isInH ? Dh : dh) + ' F0.1');
      b.blk('G32 Z-' + cutLen + ' F' + b.f(Ph, 3));
      b.blk('G32 X' + b.f(safeH) + ' W-' + b.f(Ph * 0.5) + ' F' + b.f(Ph, 3));
      if (isInH) { b.blk('G00 Z100.0'); b.blk('G00 X' + b.f(Dh + 50, 1)); }
      else { b.blk('G00 X' + b.f(Dh + 50, 1)); b.blk('G00 Z100.0'); }
    } else if (kind === 'taperbore') {
      // Angled infeed internal taper (斜进刀车内锥)
      var Dt = Number(params.large || 50);
      var dt = Number(params.small || 30);
      var Lt = Number(params.long || 20);
      var stepT = Math.max(0.2, Number(params.step || 1.0));
      if (Dt <= dt || Lt <= 0) return { code: '', messages: ['大径须大于小径且长度大于 0'] };
      var kTan = ((Dt - dt) / 2) / Lt;
      var safeT = Math.max(0.5, dt - 2);
      var div2t = b.isKnd ? '2.0' : '2';
      b.blk('G00 X' + b.f(Dt + 40, 1) + ' Z100.0');
      b.blk(b.tool);
      b.blk('M03 S' + rpm);
      b.blk('M08');
      b.blk('G00 X' + b.f(safeT) + ' Z2.0');
      b.blk('#1=' + b.f(dt) + ' (当前孔口直径)');
      b.lines.push('WHILE[#1 LT ' + b.f(Dt) + ']DO1 ;');
      b.lines.push('#1=#1+' + b.f(stepT * 2) + ' ;');
      b.lines.push('IF[#1 GT ' + b.f(Dt) + ']THEN #1=' + b.f(Dt) + ' ;');
      b.lines.push('#2=[#1-' + b.f(dt) + ']/' + div2t + '/' + b.f(kTan, 5) + ' ; (当前切削深度Z)');
      b.lines.push('#3=#1+' + b.f(4 * kTan) + ' ; (Z2.0沿锥面延拓起刀X)');
      b.blk('G00 X#3 Z2.0');
      b.blk('G01 X' + b.f(dt) + ' Z-#2 F0.15');
      b.blk('G00 X' + b.f(safeT));
      b.blk('G00 Z2.0');
      b.lines.push('END1 ;');
      b.blk('G00 Z100.0');
      b.blk('G00 X' + b.f(Dt + 40, 1));
    } else if (kind === 'ellipse') {
      // Ellipse: semi-major A (along Z), semi-minor B (along X radius), Z start=0 to Z end=-L (<=A)
      var A = Number(params.A || 30);
      var B = Number(params.B || 15);
      var zSpan = Math.min(A, Math.max(1, Number(params.long || A)));
      // KND K1000T-Ci has NO G6.2/G6.3! Always use Macro B on K1000T-Ci!
      var modeE = b.isKnd ? 'MACRO' : (params.mode || 'NATIVE');
      var feedE = Number(params.feed || 0.12);
      var xEndE = 2 * B * Math.sqrt(Math.max(0, 1 - Math.pow((A - zSpan) / A, 2)));
      b.blk('G00 X' + b.f(2 * B + 50, 1) + ' Z100.0');
      b.blk(b.tool);
      b.blk('M03 S' + rpm);
      b.blk('M08');
      b.blk('G00 X' + b.f(0) + ' Z2.0');
      b.blk('G01 Z' + b.f(0) + ' F' + b.f(feedE, 3));
      if (modeE === 'NATIVE') {
        // GSK980TDc native G6.3 (rear CCW = convex OD ellipse) / G6.2 (front)
        var gEll = b.turret === 'front' ? 'G6.2' : 'G6.3';
        var aOut = B > A ? B : A;
        var bOut = B > A ? A : B;
        var qOut = B > A ? 90000 : 0;
        b.blk(gEll + ' X' + fmtNum(xEndE, b.decs) + ' Z-' + fmtNum(zSpan, b.decs) + ' A' + fmtNum(aOut, b.decs) + ' B' + fmtNum(bOut, b.decs) + ' Q' + qOut);
      } else {
        b.blk('#1=' + b.f(0) + ' (参数角 0..90度)');
        var maxDeg = b.f(Math.acos(Math.max(-1, Math.min(1, (A - zSpan) / A))) * 180 / Math.PI, 3);
        b.lines.push('WHILE[#1 LE ' + maxDeg + ']DO1 ;');
        b.lines.push('#2=' + b.f(2 * B) + '*SIN[#1] ; (X直径)');
        b.lines.push('#3=' + b.f(A) + '*[COS[#1]-1.0] ; (Z坐标)');
        b.blk('G01 X#2 Z#3 F' + b.f(feedE, 3));
        b.lines.push('#1=#1+1.0 ;');
        b.lines.push('END1 ;');
        b.blk('G01 X' + b.f(xEndE) + ' Z-' + b.f(zSpan) + ' F' + b.f(feedE, 3));
      }
      b.blk('G00 X' + b.f(2 * B + 50, 1));
      b.blk('G00 Z100.0');
    } else {
      // Parabola: X_rad^2 = 2 * P * (-Z) => X_dia = 2 * sqrt(2 * P * (-Z))
      var Pp = Math.max(0.5, Number(params.P || 6));
      var Lp = Math.max(1, Number(params.long || 25));
      // KND K1000T-Ci has NO G7.3 and G07.2 is digital spindle threading! Always use Macro B on K1000T-Ci!
      var modeP = b.isKnd ? 'MACRO' : (params.mode || 'NATIVE');
      var feedP = Number(params.feed || 0.12);
      var xEndP = 2 * Math.sqrt(2 * Pp * Lp);
      b.blk('G00 X' + b.f(xEndP + 50, 1) + ' Z100.0');
      b.blk(b.tool);
      b.blk('M03 S' + rpm);
      b.blk('M08');
      b.blk('G00 X' + b.f(0) + ' Z2.0');
      b.blk('G01 Z' + b.f(0) + ' F' + b.f(feedP, 3));
      if (modeP === 'NATIVE') {
        var gPar = b.turret === 'front' ? 'G7.2' : 'G7.3';
        var pScaled = Math.round(Pp * b.scale); // GSK980TDc G7.2/7.3 P is in least input increment!
        b.blk(gPar + ' X' + fmtNum(xEndP, b.decs) + ' Z-' + fmtNum(Lp, b.decs) + ' P' + pScaled + ' Q180000');
      } else {
        b.blk('#1=' + b.f(0) + ' (当前Z深度)');
        b.lines.push('WHILE[#1 LE ' + b.f(Lp) + ']DO1 ;');
        b.lines.push('#2=2.0*SQRT[2.0*' + b.f(Pp) + '*#1] ; (X直径)');
        b.blk('G01 X#2 Z-#1 F' + b.f(feedP, 3));
        b.lines.push('#1=#1+0.5 ;');
        b.lines.push('END1 ;');
        b.blk('G01 X' + b.f(xEndP) + ' Z-' + b.f(Lp) + ' F' + b.f(feedP, 3));
      }
      b.blk('G00 X' + b.f(xEndP + 50, 1));
      b.blk('G00 Z100.0');
    }

    b.cancelOffset();
    b.blk('M09');
    b.blk('M05');
    b.blk('M30');
    return { code: b.finish(), messages: [] };
  }

  var api = {
    BSW_G_SPECS: BSW_G_SPECS,
    NPT_SPECS: NPT_SPECS,
    UN_SPECS: UN_SPECS,
    ACME_SPECS: ACME_SPECS,
    computeExtraThreadGeom: computeExtraThreadGeom,
    genExtraThread: genExtraThread,
    genGroove: genGroove,
    genArcJunction: genArcJunction,
    genMacro: genMacro
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CGGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
