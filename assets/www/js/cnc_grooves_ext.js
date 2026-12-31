/**
 * Complete Offline 12-Family Parametric Groove Suite (Plan A: Standards + GSK980TDc Compliant)
 * Covers all 42 new groove templates (wyc1~25, nkc1~9, dmc1~10):
 *  OD (5 families):
 *    - od_rect_multi      (wyc1, wyc24, wyc25): Straight/wide/multi-groove + L/R chamfers + rough/finish
 *    - od_trapezoid       (wyc2, wyc3, wyc7, wyc11~15): Asymmetric L/R wall angles + chamfers + rough/finish
 *    - od_fillet_rect     (wyc1 R, wyc5, wyc6, wyc8~10): Top & bottom corner R fillets + contour finish
 *    - od_full_arc        (wyc16~23): Concave full-arc / R-groove / O-ring arc groove (G02/G03 + layered rough)
 *    - od_step_undercut   (wyc4 / DIN 509): 2-tier stepped groove or DIN 509 grinding undercut
 *  ID (4 families):
 *    - id_rect_multi      (nkc1, nkc7)
 *    - id_trapezoid       (nkc2, nkc3, nkc8)
 *    - id_fillet_rect     (nkc3 R, nkc5, nkc6)
 *    - id_full_arc        (nkc9)
 *  Face (3 families):
 *    - face_rect_multi    (dmc1, dmc8): G74 straight/wide/multi-ring + outer/inner chamfers + finish
 *    - face_trapezoid_fillet (dmc2~5): Asymmetric outer/inner wall angles + front/back R fillets
 *    - face_full_arc      (dmc6, dmc7, dmc9, dmc10): Circular-bottom face groove (G74 rough + G02/G03 arc)
 *
 * Strictly enforces GSK980TDc rules: IS-B/IS-C integer scaling, turret-aware G02/G03, safe 2-step ID retract.
 */
(function (root) {
  'use strict';

  var N = root.CGNum || (typeof require !== 'undefined' ? require('./numeric.js') : null);

  function fmt(v, decs, forceDec) {
    var s = String(N.wround(Number(v), decs));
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
    var progNo = cfg.progNo || 'O0031';
    var tool = (cfg.toolCode && /^T\d{4}$/.test(cfg.toolCode)) ? cfg.toolCode : 'T0404';
    if (isKnd) {
      var tn = parseInt(tool.slice(1, 3), 10);
      var on = parseInt(tool.slice(3, 5), 10);
      if (tn < 1 || tn > 12) tn = 4;
      if (on > 32) on = 4;
      tool = 'T' + String(tn).padStart(2, '0') + String(on).padStart(2, '0');
    }
    var toolCancel = tool.slice(0, 3) + '00';
    var sysTag = isKnd ? 'KND K1000T-Ci' : 'GSK980TDc';
    var lines = [progNo + ' ; (' + comment + ' ' + sysTag + ' ' + incSys.toUpperCase() + ')'];
    var lblSeq = 700;

    function blk(body) {
      lines.push(body + ' ;');
    }
    function nextLbl() { return ++lblSeq; }
    function raw(line) { lines.push(line); }
    function f(v, d) { return fmt(v, d !== undefined ? d : decs, isKnd); }
    function arcCode(cwInRear) {
      if (turret === 'front') return cwInRear ? 'G03' : 'G02';
      return cwInRear ? 'G02' : 'G03';
    }
    function header(rpm, homeX) {
      blk('G21 G18 G40 G97 G99');
      blk('G00 X' + f(homeX, 1) + ' Z100.0');
      blk(tool);
      blk('M03 S' + rpm);
      blk('M08');
    }
    function footer(isID, homeX) {
      if (isID) {
        blk('G00 Z5.0');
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
      absFn: isKnd ? 'FABS' : 'ABS', sysLabel: isKnd ? '凯恩帝K1000T-Ci' : '广数980TDc',
      f: f, blk: blk, raw: raw, nextLbl: nextLbl, arcCode: arcCode, header: header, footer: footer
    };
  }

  var GROOVE_FAMILIES = [
    // OD (5)
    { id: 'od_rect_multi', group: 'od', name: '外圆矩形/倒角/多槽', maps: 'wyc1, 24, 25' },
    { id: 'od_trapezoid', group: 'od', name: '外圆斜壁/非对称梯形槽', maps: 'wyc2, 3, 7, 11~15' },
    { id: 'od_fillet_rect', group: 'od', name: '外圆带R圆角槽', maps: 'wyc1(R), 5, 6, 8~10' },
    { id: 'od_full_arc', group: 'od', name: '外圆全圆弧/O型圈槽', maps: 'wyc16~23' },
    { id: 'od_step_undercut', group: 'od', name: '外圆阶梯槽/越程槽', maps: 'wyc4 / DIN 509' },
    // ID (4)
    { id: 'id_rect_multi', group: 'id', name: '内孔矩形/倒角/多槽', maps: 'nkc1, 7' },
    { id: 'id_trapezoid', group: 'id', name: '内孔斜壁/梯形槽', maps: 'nkc2, 3, 8' },
    { id: 'id_fillet_rect', group: 'id', name: '内孔带R圆角槽', maps: 'nkc3(R), 5, 6' },
    { id: 'id_full_arc', group: 'id', name: '内孔全圆弧/球底槽', maps: 'nkc9' },
    // Face (3)
    { id: 'face_rect_multi', group: 'face', name: '端面矩形/倒角/多环槽', maps: 'dmc1, 8' },
    { id: 'face_trapezoid_fillet', group: 'face', name: '端面斜壁/前后R角槽', maps: 'dmc2~5' },
    { id: 'face_full_arc', group: 'face', name: '端面全圆弧/球底槽', maps: 'dmc6, 7, 9, 10' }
  ];

  // Helper: emit OD or ID roughing via G75 OR Macro B (strictly monotonic, zero GOTO)
  function emitRadialRough(b, codeMode, isID, safeX, mouthX, roughTargetX, zRightTool, zLeftTool, peck, stepOver, retract, feed) {
    if (codeMode === 'MACRO_B') {
      var stepZ = Math.max(0.2, stepOver);
      var peckDia = Math.max(0.2, peck * 2);
      var retDia = Math.max(0.2, retract * 2);
      var zHi = Math.max(zRightTool, zLeftTool);
      var zLo = Math.min(zRightTool, zLeftTool);
      b.raw('(--- ' + b.sysLabel + ' B类宏 分层断屑粗切 ---)');
      b.blk('#1=' + b.f(zHi + stepZ) + ' (Z起始基准+1步距)');
      b.blk('#2=' + b.f(zLo) + ' (槽左端目标Z)');
      b.blk('#3=' + b.f(stepZ) + ' (Z向每次步进)');
      b.blk('#4=' + b.f(roughTargetX) + ' (目标粗切底径X)');
      b.blk('#5=' + b.f(peckDia) + ' (每次直径切深)');
      b.raw('WHILE[#1 GT #2]DO1 ;');
      b.raw('#1=#1-#3 ;');
      b.raw('IF[#1 LT #2]THEN #1=#2 ;');
      b.blk('G00 X' + b.f(safeX) + ' Z#1');
      b.raw('#6=' + b.f(mouthX) + ' ; (当前径向深度X)');
      b.raw('WHILE[' + (isID ? '#6 LT #4' : '#6 GT #4') + ']DO2 ;');
      b.raw(isID ? '#6=#6+#5 ;' : '#6=#6-#5 ;');
      b.raw(isID ? 'IF[#6 GT #4]THEN #6=#4 ;' : 'IF[#6 LT #4]THEN #6=#4 ;');
      b.blk('G01 X#6 F' + b.f(feed, 3));
      b.raw(isID ? ('#7=#6-' + b.f(retDia) + ' ;') : ('#7=#6+' + b.f(retDia) + ' ;'));
      b.blk('G00 X#7 (断屑退刀)');
      b.raw('END2 ;');
      b.blk('G00 X' + b.f(safeX));
      b.raw('END1 ;');
      return;
    }
    var pInt = Math.max(1, Math.round(peck * b.scale));
    var qInt = Math.max(1, Math.round(stepOver * b.scale));
    b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zRightTool));
    b.blk('G75 R' + b.f(retract));
    if (Math.abs(zRightTool - zLeftTool) < 0.05) {
      b.blk('G75 X' + b.f(roughTargetX) + ' P' + pInt + ' F' + b.f(feed, 3));
    } else {
      b.blk('G75 X' + b.f(roughTargetX) + ' Z' + b.f(zLeftTool) + ' P' + pInt + ' Q' + qInt + ' F' + b.f(feed, 3));
    }
  }

  // Helper: emit Face roughing via G74 OR Macro B (strictly monotonic, zero GOTO)
  function emitFaceRough(b, codeMode, startX, endX, roughZ, peck, stepOver, retract, feed) {
    if (codeMode === 'MACRO_B') {
      var stepXDia = Math.max(0.4, stepOver * 2);
      var xHi = Math.max(startX, endX);
      var xLo = Math.min(startX, endX);
      b.raw('(--- ' + b.sysLabel + ' B类宏 端面分层断屑粗切 ---)');
      b.blk('#1=' + b.f(xHi + stepXDia) + ' (径向起始X+1步距)');
      b.blk('#2=' + b.f(xLo) + ' (目标内环X位置)');
      b.blk('#3=' + b.f(stepXDia) + ' (X向直径步进)');
      b.blk('#4=' + b.f(roughZ) + ' (目标槽深正值)');
      b.blk('#5=' + b.f(peck) + ' (Z向每次切深)');
      b.raw('WHILE[#1 GT #2]DO1 ;');
      b.raw('#1=#1-#3 ;');
      b.raw('IF[#1 LT #2]THEN #1=#2 ;');
      b.blk('G00 X#1 Z2.0');
      b.raw('#6=' + b.f(0) + ' ; (当前已切深度)');
      b.raw('WHILE[#6 LT #4]DO2 ;');
      b.raw('#6=#6+#5 ;');
      b.raw('IF[#6 GT #4]THEN #6=#4 ;');
      b.raw('#7=-#6 ;');
      b.blk('G01 Z#7 F' + b.f(feed, 3));
      b.raw('#8=#7+' + b.f(retract) + ' ;');
      b.blk('G00 Z#8 (断屑退刀)');
      b.raw('END2 ;');
      b.blk('G00 Z2.0');
      b.raw('END1 ;');
      return;
    }
    // GSK980TDc G74 P is DIAMETER increment; KND K1000T-Ci G74 P is RADIUS increment (Manual P157)!
    var pFaceVal = b.isKnd
      ? Math.max(1, Math.round(stepOver * b.scale))
      : Math.max(1, Math.round(stepOver * 2 * b.scale));
    var qFaceZ = Math.max(1, Math.round(peck * b.scale));
    b.blk('G00 X' + b.f(startX) + ' Z2.0');
    b.blk('G74 R' + b.f(retract));
    if (Math.abs(startX - endX) < 0.05) {
      b.blk('G74 Z-' + b.f(roughZ) + ' Q' + qFaceZ + ' F' + b.f(feed, 3));
    } else {
      b.blk('G74 X' + b.f(endX) + ' Z-' + b.f(roughZ) + ' P' + pFaceVal + ' Q' + qFaceZ + ' F' + b.f(feed, 3));
    }
  }

  function genGrooveFamily(params, cfg) {
    var fam = params.family || 'od_rect_multi';
    var codeMode = params.codeMode === 'MACRO_B' ? 'MACRO_B' : 'CYCLE';
    var isID = fam.indexOf('id_') === 0;
    var isFace = fam.indexOf('face_') === 0;

    var D = Number(params.large || 50);
    var d = Number(params.small || 38);
    var zStart = Math.abs(Number(params.zStart || 18)); // distance from Z0 to right edge (or outer ring for face)
    var width = Number(params.width || 8);
    var depth = Number(params.depth || 8);
    var toolW = Math.max(0.5, Number(params.toolWidth || 3));
    var peck = Math.max(0.2, Number(params.peck || 2));
    var retract = Math.max(0.1, Number(params.retract || 0.5));
    var feed = Math.max(0.01, Number(params.feed || 0.08));
    var finFeed = Math.max(0.01, Number(params.finFeed || (feed * 0.7)));
    var rpm = Math.max(100, Math.round(Number(params.rpm || 600)));
    var count = Math.max(1, Math.min(20, parseInt(params.count || 1, 10) || 1));
    var pitch = Math.max(0.5, Number(params.pitch || 15));
    var roughFin = params.roughFinish !== false;
    var allowX = roughFin ? Math.max(0, Number(params.allowX !== undefined ? params.allowX : 0.3)) : 0; // diameter allowance
    var allowZ = roughFin ? Math.max(0, Number(params.allowZ !== undefined ? params.allowZ : 0.15)) : 0;
    var cR = Math.max(0, Number(params.chamferR || 0));
    var cL = Math.max(0, Number(params.chamferL !== undefined ? params.chamferL : cR));
    var angR = Math.max(0, Math.min(60, Number(params.angR || 0)));
    var angL = Math.max(0, Math.min(60, Number(params.angL !== undefined ? params.angL : angR)));
    var rTop = Math.max(0, Number(params.rTop || 0));
    var rBot = Math.max(0, Number(params.rBot || 0));
    var Rarc = Math.max(0.5, Number(params.R || 4));
    var dMid = Number(params.midDia || ((D + d) / 2));
    var wOuter = Number(params.outerWidth || (width + 4));

    if (D <= d) return { code: '', nodes: [], messages: ['大径 D 必须大于小径 d'] };

    var famMeta = GROOVE_FAMILIES.find(function (x) { return x.id === fam; }) || { name: fam };
    var b = makeBuilder(cfg, famMeta.name + (codeMode === 'MACRO_B' ? '-B类宏' : ''));
    var homeX = D + 50;
    var stepOver = Math.max(0.2, toolW * 0.8);
    var nodes = [];

    b.header(rpm, homeX);

    // =====================================================================
    // A. RADIAL GROOVES (OD & ID)
    // =====================================================================
    if (!isFace) {
      var safeX = isID ? Math.max(1, d - 2) : (D + 2);
      var mouthX = isID ? d : D;
      var botX = isID ? D : d;
      var dirX = isID ? 1 : -1; // +1 into material for ID, -1 for OD
      var wallH = (D - d) / 2;

      if (fam === 'od_full_arc' || fam === 'id_full_arc') {
        // Concave circular arc groove: radius Rarc, depth = wallH (must be <= Rarc)
        if (wallH > Rarc + 1e-4) {
          return { code: '', nodes: [], messages: ['全圆弧槽单边深度 (D-d)/2 = ' + N.wround(wallH, 3) + ' 不能大于圆弧半径 R=' + Rarc] };
        }
        var halfChord = Math.sqrt(Math.max(0, Rarc * Rarc - Math.pow(Rarc - wallH, 2)));
        var zCenter = -(zStart + halfChord);
        var zMouthR = -zStart;
        var zMouthL = -(zStart + 2 * halfChord);
        var rTool = Math.min(toolW / 2, Rarc * 0.6);
        nodes = [
          { label: '右槽口点 P1', x: fmt(mouthX, b.decs), z: fmt(zMouthR, b.decs) },
          { label: '槽底最低点 P2', x: fmt(botX, b.decs), z: fmt(zCenter, b.decs) },
          { label: '左槽口点 P3', x: fmt(mouthX, b.decs), z: fmt(zMouthL, b.decs) }
        ];

        if (codeMode === 'MACRO_B') {
          var targetH = Math.max(0.1, wallH - (roughFin ? allowX / 2 : 0));
          b.raw('(--- 第1步：' + b.sysLabel + ' B类宏 圆弧槽分层粗切 ---)');
          b.blk('#1=' + b.f(0) + ' (当前单边切深)');
          b.blk('#2=' + b.f(targetH) + ' (粗切总深度)');
          b.blk('#3=' + b.f(Rarc) + ' (圆弧半径R)');
          b.raw('WHILE[#1 LT #2]DO1 ;');
          b.raw('#1=#1+' + b.f(peck) + ' ;');
          b.raw('IF[#1 GT #2]THEN #1=#2 ;');
          b.raw('#4=#3-[' + b.f(wallH) + '-#1] ;');
          b.raw('#5=SQRT[' + b.absFn + '[#3*#3-#4*#4]]-' + b.f(toolW / 2) + ' ; (本层半切宽)');
          b.raw('IF[#5 LT 0]THEN #5=' + b.f(0) + ' ;');
          b.raw('#6=' + b.f(zCenter) + '+#5 ; (右切点Z)');
          b.raw('#7=' + b.f(zCenter) + '-#5 ; (左切点Z)');
          b.raw('#8=' + b.f(mouthX) + (isID ? '+2.0*#1 ;' : '-2.0*#1 ;'));
          b.blk('G00 X' + b.f(safeX) + ' Z#6');
          b.blk('G01 X#8 F' + b.f(feed, 3));
          b.blk('G01 Z#7');
          b.blk('G00 X' + b.f(safeX));
          b.raw('END1 ;');
        } else {
          b.raw('(--- 第1步：切槽刀分层粗切圆弧槽余量 ---)');
          var layers = Math.max(2, Math.min(12, Math.ceil(wallH / peck)));
          for (var li = 1; li <= layers; li++) {
            var curH = Math.min(wallH - (roughFin ? allowX / 2 : 0), (wallH * li) / layers);
            if (curH <= 0.05) continue;
            var curX = mouthX + dirX * 2 * curH;
            var curHalfW = Math.sqrt(Math.max(0, Rarc * Rarc - Math.pow(Rarc - (wallH - curH), 2)));
            var zRcut = zCenter + Math.max(0, curHalfW - toolW / 2);
            var zLcut = zCenter - Math.max(0, curHalfW - toolW / 2);
            b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zRcut));
            b.blk('G01 X' + b.f(curX) + ' F' + b.f(feed, 3));
            if (zRcut - zLcut > 0.1) b.blk('G01 Z' + b.f(zLcut));
            b.blk('G00 X' + b.f(safeX));
          }
        }

        b.raw('(--- 第2步：球刀/圆弧刀圆心对刀精车整段圆弧 ---)');
        // Concave OD groove going +Z to -Z is CW (G02) in rear turret; concave ID is CCW (G03)
        var arcDir = b.arcCode(!isID);
        b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zMouthR));
        b.blk('G01 X' + b.f(mouthX) + ' F' + b.f(finFeed, 3));
        b.blk(arcDir + ' X' + b.f(botX) + ' Z' + b.f(zCenter) + ' R' + b.f(Rarc));
        b.blk(arcDir + ' X' + b.f(mouthX) + ' Z' + b.f(zMouthL) + ' R' + b.f(Rarc));
        b.blk('G00 X' + b.f(safeX));
      } else if (fam === 'od_step_undercut') {
        // Two-tier stepped OD groove (outer wide pocket D->dMid width wOuter, inner narrow dMid->d width width)
        if (dMid <= d || dMid >= D) return { code: '', nodes: [], messages: ['中间台阶直径必须介于 D 和 d 之间'] };
        if (wOuter < width || width < toolW) return { code: '', nodes: [], messages: ['上层槽宽须 ≥ 下层槽宽 ≥ 刀宽'] };
        var margin = (wOuter - width) / 2;
        var zOutR = -zStart, zOutL = -(zStart + wOuter);
        var zInR = zOutR - margin, zInL = zInR - width;
        nodes = [
          { label: '上层右口', x: fmt(D, b.decs), z: fmt(zOutR, b.decs) },
          { label: '台阶右角', x: fmt(dMid, b.decs), z: fmt(zInR, b.decs) },
          { label: '槽底右角', x: fmt(d, b.decs), z: fmt(zInR, b.decs) },
          { label: '槽底左角', x: fmt(d, b.decs), z: fmt(zInL, b.decs) },
          { label: '上层左口', x: fmt(D, b.decs), z: fmt(zOutL, b.decs) }
        ];
        b.raw('(--- 阶梯槽第1层：宽口粗切 ---)');
        emitRadialRough(b, codeMode, false, safeX, D, dMid + allowX, zOutR - toolW - allowZ, zOutL + allowZ, peck, stepOver, retract, feed);
        b.raw('(--- 阶梯槽第2层：深窄底粗切 ---)');
        emitRadialRough(b, codeMode, false, dMid + 2, dMid, d + allowX, zInR - toolW - allowZ, zInL + allowZ, peck, stepOver, retract, feed);
        if (roughFin) {
          b.raw('(--- 阶梯槽连续精车两侧与台阶 ---)');
          b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zOutR - toolW));
          b.blk('G01 X' + b.f(dMid) + ' F' + b.f(finFeed, 3));
          b.blk('G01 Z' + b.f(zInR - toolW));
          b.blk('G01 X' + b.f(d));
          b.blk('G01 Z' + b.f((zInR - toolW + zInL) / 2));
          b.blk('G00 X' + b.f(safeX));
          b.blk('G00 Z' + b.f(zOutL));
          b.blk('G01 X' + b.f(dMid) + ' F' + b.f(finFeed, 3));
          b.blk('G01 Z' + b.f(zInL));
          b.blk('G01 X' + b.f(d));
          b.blk('G01 Z' + b.f((zInR - toolW + zInL) / 2));
          b.blk('G00 X' + b.f(safeX));
        }
      } else {
        // od/id_rect_multi | od/id_trapezoid | od/id_fillet_rect
        if (width < toolW) return { code: '', nodes: [], messages: ['槽底宽度不能小于切槽刀宽'] };
        var useAng = (fam === 'od_trapezoid' || fam === 'id_trapezoid');
        var useFillet = (fam === 'od_fillet_rect' || fam === 'id_fillet_rect');
        var dZR = useAng ? wallH * Math.tan(angR * Math.PI / 180) : 0;
        var dZL = useAng ? wallH * Math.tan(angL * Math.PI / 180) : 0;
        var rT = useFillet ? Math.min(rTop, wallH * 0.45) : 0;
        var rB = useFillet ? Math.min(rBot, wallH * 0.45, width * 0.45) : 0;
        var roughBotX = botX - dirX * allowX;

        for (var gi = 0; gi < count; gi++) {
          var zBotR = -(zStart + gi * pitch);
          var zBotL = zBotR - width;
          var zMouthRight = zBotR + dZR;
          var zMouthLeft = zBotL - dZL;
          var zCutR = zBotR - toolW - (width > toolW + 2 * allowZ ? allowZ : 0);
          var zCutL = zBotL + (width > toolW + 2 * allowZ ? allowZ : 0);
          if (zCutR < zCutL) { zCutR = zBotR - toolW; zCutL = zBotL; }

          if (gi === 0) {
            nodes = [
              { label: '右槽口', x: fmt(mouthX, b.decs), z: fmt(zMouthRight, b.decs) },
              { label: '右槽底', x: fmt(botX, b.decs), z: fmt(zBotR, b.decs) },
              { label: '左槽底', x: fmt(botX, b.decs), z: fmt(zBotL, b.decs) },
              { label: '左槽口', x: fmt(mouthX, b.decs), z: fmt(zMouthLeft, b.decs) }
            ];
          }

          b.raw('(--- 第 ' + (gi + 1) + ' 槽 ' + (codeMode === 'MACRO_B' ? 'B类宏' : 'G75') + ' 粗切 ---)');
          emitRadialRough(b, codeMode, isID, safeX, mouthX, roughBotX, zCutR, zCutL, peck, stepOver, retract, feed);

          if (roughFin || useAng || useFillet || cR > 0 || cL > 0) {
            b.raw('(--- 第 ' + (gi + 1) + ' 槽精车两侧壁与槽底 ---)');
            var zMid = (zBotR - toolW + zBotL) / 2;
            // Right wall pass (tool front/right edge touches right wall at z - toolW)
            var zRTop = zMouthRight + (useFillet ? rT : cR) - toolW;
            b.blk('G00 X' + b.f(safeX) + ' Z' + b.f(zRTop));
            b.blk('G01 X' + b.f(mouthX) + ' F' + b.f(finFeed, 3));
            if (useFillet && rT > 0) {
              b.blk(b.arcCode(isID) + ' X' + b.f(mouthX + dirX * 2 * rT) + ' Z' + b.f(zMouthRight - toolW) + ' R' + b.f(rT));
            } else if (cR > 0) {
              b.blk('G01 X' + b.f(mouthX + dirX * 2 * cR) + ' Z' + b.f(zMouthRight - toolW));
            }
            if (useFillet && rB > 0) {
              b.blk('G01 X' + b.f(botX - dirX * 2 * rB) + ' Z' + b.f(zBotR - toolW));
              b.blk(b.arcCode(!isID) + ' X' + b.f(botX) + ' Z' + b.f(zBotR - toolW - rB) + ' R' + b.f(rB));
            } else {
              b.blk('G01 X' + b.f(botX) + ' Z' + b.f(zBotR - toolW));
            }
            b.blk('G01 Z' + b.f(zMid));
            b.blk('G00 X' + b.f(safeX));

            // Left wall pass (tool left edge touches left wall directly at z)
            var zLTop = zMouthLeft - (useFillet ? rT : cL);
            b.blk('G00 Z' + b.f(zLTop));
            b.blk('G01 X' + b.f(mouthX) + ' F' + b.f(finFeed, 3));
            if (useFillet && rT > 0) {
              b.blk(b.arcCode(!isID) + ' X' + b.f(mouthX + dirX * 2 * rT) + ' Z' + b.f(zMouthLeft) + ' R' + b.f(rT));
            } else if (cL > 0) {
              b.blk('G01 X' + b.f(mouthX + dirX * 2 * cL) + ' Z' + b.f(zMouthLeft));
            }
            if (useFillet && rB > 0) {
              b.blk('G01 X' + b.f(botX - dirX * 2 * rB) + ' Z' + b.f(zBotL));
              b.blk(b.arcCode(isID) + ' X' + b.f(botX) + ' Z' + b.f(zBotL + rB) + ' R' + b.f(rB));
            } else {
              b.blk('G01 X' + b.f(botX) + ' Z' + b.f(zBotL));
            }
            b.blk('G01 Z' + b.f(zMid));
            b.blk('G00 X' + b.f(safeX));
          }
        }
      }
      return { code: b.footer(isID, homeX), nodes: nodes, messages: [] };
    }

    // =====================================================================
    // B. FACE GROOVES (G74 + Continuous Finishing / Full Arc)
    // =====================================================================
    var radialSpan = (D - d) / 2;
    if (fam !== 'face_full_arc' && radialSpan < toolW - 1e-6) {
      return { code: '', nodes: [], messages: ['端面槽单边宽度 (D-d)/2 不能小于端面刀宽'] };
    }

    var qFaceZ = Math.max(1, Math.round(peck * b.scale));

    if (fam === 'face_full_arc') {
      // Circular-bottom face groove centered at pitch diameter Dm = (D+d)/2, radius Rarc, depth <= Rarc
      if (depth > Rarc + 1e-4) {
        return { code: '', nodes: [], messages: ['端面圆弧槽深 Z=' + depth + ' 不能大于圆弧半径 R=' + Rarc] };
      }
      var Dm = (D + d) / 2;
      var halfW = Math.sqrt(Math.max(0, Rarc * Rarc - Math.pow(Rarc - depth, 2)));
      var xOut = Dm + 2 * halfW;
      var xIn = Math.max(2, Dm - 2 * halfW);
      nodes = [
        { label: '外环槽口', x: fmt(xOut, b.decs), z: '0' },
        { label: '弧底中径', x: fmt(Dm, b.decs), z: fmt(-depth, b.decs) },
        { label: '内环槽口', x: fmt(xIn, b.decs), z: '0' }
      ];
      if (codeMode === 'MACRO_B') {
        var fRoughZ = Math.max(0.5, depth - allowZ);
        b.raw('(--- 端面圆弧槽第1步：' + b.sysLabel + ' B类宏 分层粗切 ---)');
        b.blk('#1=' + b.f(0) + ' (当前Z切深)');
        b.blk('#2=' + b.f(fRoughZ) + ' (粗切总深)');
        b.blk('#3=' + b.f(Rarc) + ' (槽底弧R)');
        b.raw('WHILE[#1 LT #2]DO1 ;');
        b.raw('#1=#1+' + b.f(peck) + ' ;');
        b.raw('IF[#1 GT #2]THEN #1=#2 ;');
        b.raw('#4=#3-[' + b.f(depth) + '-#1] ;');
        b.raw('#5=SQRT[' + b.absFn + '[#3*#3-#4*#4]] ;');
        b.raw('#6=' + b.f(Dm) + '+2.0*#5 ; (外切点X)');
        b.raw('#7=' + b.f(Dm) + '-2.0*#5 ; (内切点X)');
        b.raw('#8=-#1 ;');
        b.blk('G00 X#6 Z2.0');
        b.blk('G01 Z#8 F' + b.f(feed, 3));
        b.blk('G01 X#7');
        b.blk('G00 Z2.0');
        b.raw('END1 ;');
      } else {
        b.raw('(--- 端面圆弧槽第1步：G74 中心粗切 ---)');
        b.blk('G00 X' + b.f(Dm + toolW) + ' Z2.0');
        b.blk('G74 R' + b.f(retract));
        b.blk('G74 Z-' + b.f(Math.max(0.5, depth - allowZ)) + ' Q' + qFaceZ + ' F' + b.f(feed, 3));
      }
      b.raw('(--- 端面圆弧槽第2步：球刀圆心对刀精车整弧 ---)');
      b.blk('G00 X' + b.f(xOut) + ' Z2.0');
      b.blk('G01 Z' + b.f(0) + ' F' + b.f(finFeed, 3));
      // Concave face arc going outer->inner in rear turret is CCW (G03)
      b.blk(b.arcCode(false) + ' X' + b.f(Dm) + ' Z-' + b.f(depth) + ' R' + b.f(Rarc));
      b.blk(b.arcCode(false) + ' X' + b.f(xIn) + ' Z' + b.f(0) + ' R' + b.f(Rarc));
      b.blk('G00 Z2.0');
    } else {
      var useAngF = fam === 'face_trapezoid_fillet';
      var dXOut = useAngF ? 2 * depth * Math.tan(angR * Math.PI / 180) : 0;
      var dXIn = useAngF ? 2 * depth * Math.tan(angL * Math.PI / 180) : 0;
      var rF = useAngF ? Math.min(rTop, depth * 0.45) : 0;
      var rBk = useAngF ? Math.min(rBot, depth * 0.45, radialSpan * 0.45) : 0;

      for (var fi = 0; fi < count; fi++) {
        var curD = D - fi * 2 * pitch;
        var curS = d - fi * 2 * pitch;
        if (curS <= 0 || curD <= curS + 2 * toolW - 1e-4) break;
        var xEndTool = curS + 2 * toolW;
        if (fi === 0) {
          nodes = [
            { label: '外环槽口', x: fmt(curD + dXOut, b.decs), z: '0' },
            { label: '外环槽底', x: fmt(curD, b.decs), z: fmt(-depth, b.decs) },
            { label: '内环槽底', x: fmt(curS, b.decs), z: fmt(-depth, b.decs) },
            { label: '内环槽口', x: fmt(Math.max(1, curS - dXIn), b.decs), z: '0' }
          ];
        }
        b.raw('(--- 第 ' + (fi + 1) + ' 环端面槽 ' + (codeMode === 'MACRO_B' ? 'B类宏' : 'G74') + ' 粗切 ---)');
        var roughZ = Math.max(0.2, depth - allowZ);
        emitFaceRough(b, codeMode, curD, xEndTool, roughZ, peck, stepOver, retract, feed);

        if (roughFin || useAngF || cR > 0 || cL > 0) {
          b.raw('(--- 第 ' + (fi + 1) + ' 环端面槽精车内外壁与槽底 ---)');
          var xMid = (curD + xEndTool) / 2;
          // Outer wall pass
          var xOutMouth = curD + dXOut + 2 * (useAngF ? rF : cR);
          b.blk('G00 X' + b.f(xOutMouth) + ' Z2.0');
          b.blk('G01 Z' + b.f(0) + ' F' + b.f(finFeed, 3));
          if (useAngF && rF > 0) {
            b.blk(b.arcCode(true) + ' X' + b.f(curD + dXOut) + ' Z-' + b.f(rF) + ' R' + b.f(rF));
          } else if (cR > 0) {
            b.blk('G01 X' + b.f(curD + dXOut) + ' Z-' + b.f(cR));
          }
          if (useAngF && rBk > 0) {
            b.blk('G01 X' + b.f(curD) + ' Z-' + b.f(depth - rBk));
            b.blk(b.arcCode(false) + ' X' + b.f(curD - 2 * rBk) + ' Z-' + b.f(depth) + ' R' + b.f(rBk));
          } else {
            b.blk('G01 X' + b.f(curD) + ' Z-' + b.f(depth));
          }
          b.blk('G01 X' + b.f(xMid));
          b.blk('G00 Z2.0');

          // Inner wall pass
          var xInMouth = Math.max(1, xEndTool - dXIn - 2 * (useAngF ? rF : cL));
          b.blk('G00 X' + b.f(xInMouth) + ' Z2.0');
          b.blk('G01 Z' + b.f(0) + ' F' + b.f(finFeed, 3));
          if (useAngF && rF > 0) {
            b.blk(b.arcCode(false) + ' X' + b.f(Math.max(1, xEndTool - dXIn)) + ' Z-' + b.f(rF) + ' R' + b.f(rF));
          } else if (cL > 0) {
            b.blk('G01 X' + b.f(Math.max(1, xEndTool - dXIn)) + ' Z-' + b.f(cL));
          }
          if (useAngF && rBk > 0) {
            b.blk('G01 X' + b.f(xEndTool) + ' Z-' + b.f(depth - rBk));
            b.blk(b.arcCode(true) + ' X' + b.f(xEndTool + 2 * rBk) + ' Z-' + b.f(depth) + ' R' + b.f(rBk));
          } else {
            b.blk('G01 X' + b.f(xEndTool) + ' Z-' + b.f(depth));
          }
          b.blk('G01 X' + b.f(xMid));
          b.blk('G00 Z2.0');
        }
      }
    }

    return { code: b.footer(true, homeX), nodes: nodes, messages: [] };
  }

  var api = {
    GROOVE_FAMILIES: GROOVE_FAMILIES,
    genGrooveFamily: genGrooveFamily
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CGGrooveExt = api;
})(typeof window !== 'undefined' ? window : globalThis);
