/**
 * Live-annotated CAD-style SVG engineering schematics for every calculator & CNC programming page.
 * All programming views display clear dimension lines, arrows, Z0 datum, centerline, and live values.
 */
(function (root) {
  'use strict';

  function esc(v, fallback) {
    if (v === undefined || v === null || v === '' || String(v) === '-5') return fallback;
    return String(v).replace(/[<>&"]/g, '');
  }

  // Unique per-SVG defs suffix so rendering 20+ CAD cards on one screen never collides IDs
  var _svgSeq = 0;
  function svgWrap(w, h, body) {
    var uid = String(++_svgSeq);
    var scoped = body
      .replace(/url\(#(aC|aY|aG|aP|hatch)\)/g, 'url(#$1_' + uid + ')');
    return (
      '<svg viewBox="0 0 ' + w + ' ' + h + '" class="schematic-svg">' +
      '<defs>' +
      '<marker id="aC_' + uid + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0,1.5 L9,5 L0,8.5 z" fill="#38bdf8"/></marker>' +
      '<marker id="aY_' + uid + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0,1.5 L9,5 L0,8.5 z" fill="#fbbf24"/></marker>' +
      '<marker id="aG_' + uid + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0,1.5 L9,5 L0,8.5 z" fill="#34d399"/></marker>' +
      '<marker id="aP_' + uid + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0,1.5 L9,5 L0,8.5 z" fill="#f472b6"/></marker>' +
      '<pattern id="hatch_' + uid + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<line x1="0" y1="0" x2="0" y2="7" stroke="#334155" stroke-width="1.3"/></pattern>' +
      '</defs>' +
      scoped +
      '</svg>'
    );
  }

  function markerFor(color) {
    if (color === '#fbbf24') return 'url(#aY)';
    if (color === '#34d399') return 'url(#aG)';
    if (color === '#f472b6') return 'url(#aP)';
    return 'url(#aC)';
  }

  // Horizontal dimension with extension lines
  function dimH(x1, x2, y, label, color, extFromY, labelDy) {
    color = color || '#fbbf24';
    var mk = markerFor(color);
    var dy = labelDy !== undefined ? labelDy : -4;
    var s = '';
    if (extFromY !== undefined && extFromY !== null) {
      s += '<line x1="' + x1 + '" y1="' + extFromY + '" x2="' + x1 + '" y2="' + (y + (y > extFromY ? 4 : -4)) + '" stroke="' + color + '" stroke-opacity="0.45" stroke-width="0.9"/>';
      s += '<line x1="' + x2 + '" y1="' + extFromY + '" x2="' + x2 + '" y2="' + (y + (y > extFromY ? 4 : -4)) + '" stroke="' + color + '" stroke-opacity="0.45" stroke-width="0.9"/>';
    }
    s += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" stroke="' + color + '" stroke-width="1.25" marker-start="' + mk + '" marker-end="' + mk + '"/>';
    s += '<text x="' + ((x1 + x2) / 2) + '" y="' + (y + dy) + '" fill="' + color + '" font-size="10.5" font-weight="600" text-anchor="middle">' + label + '</text>';
    return s;
  }

  // Vertical dimension with extension lines
  function dimV(x, y1, y2, label, color, extFromX, side) {
    color = color || '#38bdf8';
    var mk = markerFor(color);
    var s = '';
    if (extFromX !== undefined && extFromX !== null) {
      s += '<line x1="' + extFromX + '" y1="' + y1 + '" x2="' + (x + (x > extFromX ? 4 : -4)) + '" y2="' + y1 + '" stroke="' + color + '" stroke-opacity="0.45" stroke-width="0.9"/>';
      s += '<line x1="' + extFromX + '" y1="' + y2 + '" x2="' + (x + (x > extFromX ? 4 : -4)) + '" y2="' + y2 + '" stroke="' + color + '" stroke-opacity="0.45" stroke-width="0.9"/>';
    }
    s += '<line x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="1.25" marker-start="' + mk + '" marker-end="' + mk + '"/>';
    var tx = side === 'left' ? (x - 5) : (x + 5);
    var anchor = side === 'left' ? 'end' : 'start';
    s += '<text x="' + tx + '" y="' + ((y1 + y2) / 2 + 3.5) + '" fill="' + color + '" font-size="10.5" font-weight="600" text-anchor="' + anchor + '">' + label + '</text>';
    return s;
  }

  function z0Line(x, yTop, yBot) {
    return (
      '<line x1="' + x + '" y1="' + yTop + '" x2="' + x + '" y2="' + yBot + '" stroke="#f472b6" stroke-dasharray="4,3" stroke-width="1.15"/>' +
      '<text x="' + x + '" y="' + (yTop - 3) + '" fill="#f472b6" font-size="10" font-weight="700" text-anchor="middle">Z0</text>'
    );
  }

  function centerLine(x1, x2, y) {
    return '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" stroke="#64748b" stroke-dasharray="10,4,2,4" stroke-width="1.1"/>';
  }

  function badge(text, x, y) {
    return '<text x="' + (x || 352) + '" y="' + (y || 14) + '" fill="#94a3b8" font-size="10" text-anchor="end">' + text + '</text>';
  }

  function coordMini(x, y) {
    return (
      '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y - 18) + '" stroke="#64748b" stroke-width="1.1" marker-end="url(#aC)"/>' +
      '<line x1="' + x + '" y1="' + y + '" x2="' + (x + 18) + '" y2="' + y + '" stroke="#64748b" stroke-width="1.1" marker-end="url(#aY)"/>' +
      '<text x="' + (x - 4) + '" y="' + (y - 15) + '" fill="#38bdf8" font-size="8.5" text-anchor="end">X+</text>' +
      '<text x="' + (x + 21) + '" y="' + (y + 3) + '" fill="#fbbf24" font-size="8.5">Z+</text>'
    );
  }

  // =========================================================================
  // 1. Existing Calculator Schematics (Taper, Triangle, Measure, Trig, Gongcha, CircleDiv, Duijiao)
  // =========================================================================
  function svgTaper(v) {
    var D = esc(v.large, 'D'), d = esc(v.small, 'd'), L = esc(v.long, 'L'), a = esc(v.angle, 'α');
    var isInternal = v.XuanZeNW === 'N';
    return svgWrap(360, 165,
      centerLine(25, 335, 86) +
      '<polygon points="80,34 255,56 255,116 80,138" fill="' + (isInternal ? 'rgba(251,191,36,0.12)' : 'rgba(56,189,248,0.15)') + '" stroke="#e2e8f0" stroke-width="2"/>' +
      dimV(54, 34, 138, '大径Ø' + D, '#38bdf8', 80, 'left') +
      dimV(280, 56, 116, '小径Ø' + d, '#38bdf8', 255, 'right') +
      dimH(80, 255, 154, '长度 L=' + L, '#fbbf24', 138, -4) +
      '<line x1="168" y1="45" x2="255" y2="45" stroke="#34d399" stroke-dasharray="3,3" stroke-width="1.1"/>' +
      '<text x="208" y="38" fill="#34d399" font-size="11" font-weight="600">单边角 α=' + a + '°</text>' +
      badge(isInternal ? '内孔锥度' : '外圆锥度')
    );
  }

  function svgTriangle(v) {
    var mode = String(v.type || 'z');
    var a = esc(v.a, 'a'), b = esc(v.b, 'b'), c = esc(v.c, 'c');
    var A = esc(v.A, 'A'), B = mode === 'z' ? '90°' : (esc(v.B, 'B') + '°'), C = esc(v.C, 'C');
    if (mode === 'z') {
      return svgWrap(360, 165,
        '<polygon points="80,28 80,135 280,135" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="2.2"/>' +
        '<polyline points="80,119 96,119 96,135" fill="none" stroke="#fbbf24" stroke-width="1.5"/>' +
        '<text x="62" y="148" fill="#fbbf24" font-size="11.5" font-weight="bold">B=' + B + '</text>' +
        '<text x="68" y="22" fill="#34d399" font-size="11.5" font-weight="bold">C=' + C + '°</text>' +
        '<text x="284" y="148" fill="#34d399" font-size="11.5" font-weight="bold">A=' + A + '°</text>' +
        '<text x="72" y="88" fill="#38bdf8" font-size="12.5" text-anchor="end">b=' + b + '</text>' +
        '<text x="180" y="154" fill="#38bdf8" font-size="12.5" text-anchor="middle">a=' + a + '</text>' +
        '<text x="195" y="74" fill="#f472b6" font-size="12.5">c=' + c + '</text>' +
        badge('原版命名: A对b · B对c · C对a')
      );
    }
    return svgWrap(360, 165,
      '<polygon points="135,28 65,135 290,135" fill="rgba(168,85,247,0.14)" stroke="#e2e8f0" stroke-width="2.2"/>' +
      '<text x="135" y="20" fill="#fbbf24" font-size="11.5" text-anchor="middle" font-weight="bold">B=' + B + '</text>' +
      '<text x="48" y="150" fill="#34d399" font-size="11.5" font-weight="bold">C=' + C + '°</text>' +
      '<text x="294" y="150" fill="#34d399" font-size="11.5" font-weight="bold">A=' + A + '°</text>' +
      '<text x="86" y="78" fill="#38bdf8" font-size="12.5" text-anchor="end">b=' + b + '</text>' +
      '<text x="226" y="78" fill="#38bdf8" font-size="12.5">a=' + a + '</text>' +
      '<text x="178" y="154" fill="#f472b6" font-size="12.5" text-anchor="middle">c=' + c + '</text>' +
      badge('原版命名: A对b · B对c · C对a')
    );
  }

  function svgThreadMeasure(v) {
    var M3 = esc(v.sanzhen || v.Mzhi, 'M');
    var d2 = esc(v.shijiin || v.zhongjing, 'd2');
    var d0 = esc(v.gangzhen || v.liangzhen, 'd0');
    var ang = esc(v.angle, '60');
    return svgWrap(360, 160,
      centerLine(25, 335, 82) +
      '<polyline points="75,60 100,60 120,38 140,60 160,38 180,60 200,38 220,60 245,60" fill="none" stroke="#e2e8f0" stroke-width="2"/>' +
      '<polyline points="75,104 100,104 120,126 140,104 160,126 180,104 200,126 220,104 245,104" fill="none" stroke="#e2e8f0" stroke-width="2"/>' +
      '<circle cx="140" cy="42" r="10" fill="rgba(251,191,36,0.35)" stroke="#fbbf24" stroke-width="1.8"/>' +
      '<circle cx="180" cy="42" r="10" fill="rgba(251,191,36,0.35)" stroke="#fbbf24" stroke-width="1.8"/>' +
      '<circle cx="160" cy="122" r="10" fill="rgba(251,191,36,0.35)" stroke="#fbbf24" stroke-width="1.8"/>' +
      dimV(268, 32, 132, 'M=' + M3, '#38bdf8', 220, 'right') +
      '<text x="160" y="20" fill="#fbbf24" font-size="11" text-anchor="middle">量针 Ø' + d0 + ' · 牙型角 ' + ang + '°</text>' +
      '<text x="160" y="150" fill="#34d399" font-size="11" text-anchor="middle">中径 d2 = ' + d2 + '</text>'
    );
  }

  function svgTrig(v) {
    var ang = esc(v.angle, 'α'), s = esc(v.sin, 'sin'), c = esc(v.cos, 'cos'), t = esc(v.tan, 'tan');
    return svgWrap(360, 145,
      '<polygon points="80,115 255,115 255,30" fill="rgba(52,211,153,0.14)" stroke="#e2e8f0" stroke-width="2"/>' +
      '<polyline points="241,115 241,101 255,101" fill="none" stroke="#fbbf24" stroke-width="1.4"/>' +
      '<path d="M 118,115 A 38,38 0 0,0 113,98" fill="none" stroke="#34d399" stroke-width="1.8"/>' +
      '<text x="124" y="106" fill="#34d399" font-size="11.5">α=' + ang + '°</text>' +
      '<text x="155" y="62" fill="#94a3b8" font-size="11">斜边 = 1</text>' +
      '<text x="262" y="76" fill="#38bdf8" font-size="11.5">sin=' + s + '</text>' +
      '<text x="170" y="135" fill="#fbbf24" font-size="11.5" text-anchor="middle">cos=' + c + ' · tan=' + t + '</text>'
    );
  }

  function svgGongcha(v, isHole) {
    var D = esc(v.D, '30'), es = esc(v.ES, '+0.021'), ei = esc(v.EI, '0.0'), it = esc(v.IT, '0.021');
    var label = (isHole ? '孔 ' : '轴 ') + D + (v.code || (isHole ? 'H' : 'h')) + (v.it || '7');
    return svgWrap(360, 125,
      '<line x1="30" y1="76" x2="330" y2="76" stroke="#94a3b8" stroke-dasharray="6,3" stroke-width="1.3"/>' +
      '<text x="34" y="70" fill="#94a3b8" font-size="10.5">零线 (Ø' + D + ')</text>' +
      '<rect x="135" y="34" width="84" height="42" fill="' + (isHole ? 'rgba(56,189,248,0.28)' : 'rgba(251,191,36,0.28)') + '" stroke="' + (isHole ? '#38bdf8' : '#fbbf24') + '" stroke-width="1.8"/>' +
      '<text x="177" y="59" fill="#f8fafc" font-size="12" text-anchor="middle" font-weight="bold">IT=' + it + '</text>' +
      '<text x="228" y="42" fill="#34d399" font-size="11.5">ES = ' + es + '</text>' +
      '<text x="228" y="75" fill="#f472b6" font-size="11.5">EI = ' + ei + '</text>' +
      '<text x="177" y="109" fill="#cbd5e1" font-size="12" text-anchor="middle">' + label + '</text>'
    );
  }

  function svgCircleDiv(v) {
    var D = esc(v.D, '180');
    var n = Math.min(36, Math.max(1, parseInt(v.KongShu || 6, 10) || 6));
    var start = Number(v.QiShi || 0);
    var cx = 175, cy = 84, R = 56, holes = '';
    for (var i = 0; i < n; i++) {
      var ang = (start + i * (360 / n)) * Math.PI / 180;
      var hx = cx + R * Math.cos(ang), hy = cy - R * Math.sin(ang);
      holes += '<circle cx="' + hx.toFixed(1) + '" cy="' + hy.toFixed(1) + '" r="6" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="1.6"/>';
      if (n <= 16) holes += '<text x="' + hx.toFixed(1) + '" y="' + (hy + 3.5).toFixed(1) + '" fill="#f8fafc" font-size="8.5" text-anchor="middle">' + (i + 1) + '</text>';
    }
    return svgWrap(360, 168,
      '<line x1="95" y1="84" x2="255" y2="84" stroke="#475569" stroke-dasharray="6,3" stroke-width="1"/>' +
      '<line x1="175" y1="12" x2="175" y2="156" stroke="#475569" stroke-dasharray="6,3" stroke-width="1"/>' +
      '<circle cx="175" cy="84" r="56" fill="none" stroke="#fbbf24" stroke-dasharray="5,3" stroke-width="1.4"/>' +
      holes +
      '<text x="348" y="20" fill="#38bdf8" font-size="11" text-anchor="end">分布圆 Ø' + D + ' · ' + esc(v.KongShu, '6') + '孔</text>' +
      '<text x="348" y="36" fill="#34d399" font-size="11" text-anchor="end">孔距 ' + esc(v.chord, '--') + '</text>' +
      '<text x="348" y="52" fill="#fbbf24" font-size="10.5" text-anchor="end">起始角 ' + esc(v.QiShi, '0') + '°</text>'
    );
  }

  function svgDuijiao(v) {
    var mode = v.type || 'S';
    if (mode === 'S') {
      return svgWrap(360, 145,
        '<circle cx="175" cy="74" r="52" fill="none" stroke="#38bdf8" stroke-dasharray="5,3" stroke-width="1.4"/>' +
        '<rect x="135" y="42" width="80" height="64" rx="' + (v.RaXZ ? '10' : '0') + '" fill="rgba(56,189,248,0.16)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimH(135, 215, 26, '宽 W=' + esc(v.kuandu, 'W'), '#fbbf24', 42, -4) +
        dimV(112, 42, 106, '高 H=' + esc(v.gaodu, 'H'), '#34d399', 135, 'left') +
        '<text x="236" y="78" fill="#38bdf8" font-size="11" font-weight="600">对角 Ø=' + esc(v.zhijing, 'D') + '</text>' +
        (v.RaXZ ? '<text x="236" y="96" fill="#f472b6" font-size="10.5">圆角 R=' + esc(v.Ra, '1') + '</text>' : '') +
        (v.CaXZ ? '<text x="236" y="96" fill="#f472b6" font-size="10.5">倒角 C=' + esc(v.Ca, '2') + '</text>' : '')
      );
    }
    if (mode === 'L') {
      return svgWrap(360, 145,
        '<circle cx="175" cy="74" r="50" fill="none" stroke="#38bdf8" stroke-dasharray="5,3" stroke-width="1.4"/>' +
        '<polygon points="225,74 200,117 150,117 125,74 150,31 200,31" fill="rgba(251,191,36,0.15)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimV(105, 31, 117, '对边 S=' + esc(v.gaodu, 'S'), '#34d399', 150, 'left') +
        '<text x="236" y="78" fill="#38bdf8" font-size="11" font-weight="600">对角 D=' + esc(v.kuandu, 'D') + '</text>' +
        (v.RaXZ ? '<text x="236" y="96" fill="#f472b6" font-size="10.5">圆角 R=' + esc(v.Ra, '1') + '</text>' : '')
      );
    }
    var n = Math.min(16, Math.max(3, parseInt(v.bianxing || 8, 10) || 8));
    var pts = [];
    for (var k = 0; k < n; k++) {
      var a = (k * 2 * Math.PI / n) - Math.PI / 2;
      pts.push((170 + 48 * Math.cos(a)).toFixed(1) + ',' + (74 + 48 * Math.sin(a)).toFixed(1));
    }
    return svgWrap(360, 145,
      '<circle cx="170" cy="74" r="48" fill="none" stroke="#38bdf8" stroke-dasharray="5,3" stroke-width="1.3"/>' +
      '<polygon points="' + pts.join(' ') + '" fill="rgba(168,85,247,0.18)" stroke="#e2e8f0" stroke-width="2"/>' +
      '<text x="232" y="54" fill="#38bdf8" font-size="11">外接大圆 Ø=' + esc(v.dayuan, 'D') + '</text>' +
      '<text x="232" y="74" fill="#34d399" font-size="11">内切小圆 Ø=' + esc(v.xiaoyuan, 'd') + '</text>' +
      '<text x="232" y="94" fill="#fbbf24" font-size="11">单边线长 a=' + esc(v.xianchang, 'a') + '</text>' +
      badge('正 ' + n + ' 边形')
    );
  }

  // =========================================================================
  // 2. 公制螺纹 CAD 示意图 (清晰标注大径/小径/螺距/牙高/螺纹长/退尾/Z0)
  // =========================================================================
  function svgMetricThread(v) {
    var D = esc(v.large, 'M'), d1 = esc(v.Ssmall, 'd1'), P = esc(v.F, 'P');
    var h = esc(v.high, 'h'), L = esc(v.long, 'L'), tail = esc(v.tail, '0');
    var isN = v.type === 'N';
    var body = centerLine(20, 342, 108) + z0Line(275, 22, 174) + coordMini(308, 176);

    if (!isN) {
      // External thread shaft
      body +=
        '<path d="M75,46 L115,46 L115,64 L135,48 L152,64 L169,48 L186,64 L203,48 L220,64 L237,48 L254,64 L275,54 L275,162 L254,152 L237,168 L220,152 L203,168 L186,152 L169,168 L152,152 L135,168 L115,152 L115,170 L75,170 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        dimV(50, 48, 168, '大径Ø' + D, '#38bdf8', 75, 'left') +
        dimV(290, 64, 152, '小径Ø' + d1, '#34d399', 254, 'right') +
        dimH(135, 169, 32, '螺距 P=' + P, '#f472b6', 48, -4) +
        dimH(115, 275, 185, '螺纹长 Z=' + L + (Number(tail) > 0 ? (' · 退尾 ' + tail) : ''), '#fbbf24', 170, -4) +
        '<text x="208" y="34" fill="#34d399" font-size="10">60° · 牙高 h=' + h + '</text>' +
        badge('公制外螺纹 (W)');
    } else {
      // Internal thread bore
      body +=
        '<path d="M75,36 L275,36 L275,64 L254,54 L237,68 L220,54 L203,68 L186,54 L169,68 L152,54 L135,68 L115,58 L75,58 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.7"/>' +
        '<path d="M75,180 L275,180 L275,152 L254,162 L237,148 L220,162 L203,148 L186,162 L169,148 L152,162 L135,148 L115,158 L75,158 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.7"/>' +
        dimV(50, 54, 162, '大径Ø' + D, '#38bdf8', 115, 'left') +
        dimV(290, 68, 148, '底孔Ø' + d1, '#34d399', 254, 'right') +
        dimH(152, 186, 24, '螺距 P=' + P, '#f472b6', 54, -4) +
        dimH(115, 275, 192, '螺纹长 Z=' + L + ' · 牙高 h=' + h, '#fbbf24', 180, -4) +
        badge('公制内螺纹 (N)');
    }
    return svgWrap(360, 198, body);
  }

  // =========================================================================
  // 3. 多种螺纹编程全系 CAD 示意图 (标准10类 + 圆弧异形8类 + 通用借刀/分层/多系统)
  // =========================================================================
  function svgXThread(x) {
    var tab = x.tab || 'std';
    var isN = x.wn === 'N';
    var wnTxt = isN ? '内螺纹' : '外螺纹';

    // 3A. Standard Threads (G, ZG, UN, NPT, NPTF, TR, ACME, STUB_ACME, ZA, API_DRILL)
    if (tab === 'std') {
      var kind = x.kind || 'G';
      var D = esc(x.large, 'D'), L = esc(x.long, 'L'), li = esc(x.leadIn, '4');
      var isTaper = (kind === 'ZG' || kind === 'NPT' || kind === 'NPTF' || kind === 'API_DRILL');
      var isTrap = (kind === 'TR' || kind === 'ACME' || kind === 'STUB_ACME' || kind === 'ZA');
      var body = centerLine(20, 342, 108) + z0Line(270, 22, 174) + coordMini(312, 178);

      if (isTaper) {
        var tapTxt = kind === 'API_DRILL' ? ('锥度 1:' + esc(x.taperRatio, '6')) : '锥度 1:16';
        var angTxt = (kind === 'ZG') ? '55°' : '60°';
        if (!isN) {
          body +=
            '<polygon points="85,46 270,62 270,154 85,170" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.8"/>' +
            '<polyline points="115,50 130,60 145,52 160,62 175,54 190,64 205,57 220,66 235,59 250,68 265,62" fill="none" stroke="#38bdf8" stroke-width="1.4"/>' +
            '<polyline points="115,166 130,156 145,164 160,154 175,162 190,152 205,159 220,150 235,157 250,148 265,154" fill="none" stroke="#38bdf8" stroke-width="1.4"/>' +
            dimV(58, 46, 170, '大端Ø' + D, '#38bdf8', 85, 'left') +
            dimV(296, 62, 154, '小端', '#34d399', 270, 'right') +
            dimH(85, 270, 186, '螺纹长 Z=' + L, '#fbbf24', 170, -4) +
            dimH(270, 304, 34, '引入' + li, '#f472b6', 62, -4) +
            '<text x="172" y="34" fill="#34d399" font-size="10.5" font-weight="600" text-anchor="middle">' + tapTxt + ' · 牙角 ' + angTxt + ' · ' + esc(x.tpi, '14') + '牙/吋</text>' +
            badge(kind + ' ' + wnTxt);
        } else {
          body +=
            '<path d="M85,36 L270,36 L270,56 L85,72 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.7"/>' +
            '<path d="M85,180 L270,180 L270,160 L85,144 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.7"/>' +
            dimV(58, 72, 144, '小端孔', '#34d399', 85, 'left') +
            dimV(296, 56, 160, '大端Ø' + D, '#38bdf8', 270, 'right') +
            dimH(85, 270, 192, '螺纹长 Z=' + L + ' · ' + tapTxt, '#fbbf24', 180, -4) +
            '<text x="172" y="25" fill="#34d399" font-size="10.5" font-weight="600" text-anchor="middle">内锥 ' + angTxt + ' · ' + esc(x.tpi, '14') + '牙/吋</text>' +
            badge(kind + ' ' + wnTxt);
        }
        return svgWrap(360, 200, body);
      }

      if (isTrap) {
        // Zoomed trapezoidal / ACME / Stub-ACME / Worm ZA tooth + flank shift arrows
        var angT = kind === 'TR' ? '30°' : (kind === 'ZA' ? '40°' : '29°');
        var pTxt = kind === 'TR' ? ('P=' + esc(x.pitch, '6')) : (kind === 'ZA' ? ('m=' + esc(x.module, '5')) : (esc(x.tpi, '5') + '牙/吋'));
        body =
          '<polyline points="35,55 82,55 104,132 146,132 168,55 215,55 237,132 279,132 301,55 335,55" fill="none" stroke="#e2e8f0" stroke-width="2.2"/>' +
          '<rect x="114" y="64" width="22" height="58" fill="rgba(244,114,182,0.22)" stroke="#f472b6" stroke-width="1.5"/>' +
          '<text x="125" y="96" fill="#f472b6" font-size="9.5" text-anchor="middle">刀宽</text>' +
          '<text x="125" y="108" fill="#f472b6" font-size="9.5" text-anchor="middle">' + esc(x.toolWidth, '1.5') + '</text>' +
          '<line x1="106" y1="88" x2="94" y2="88" stroke="#34d399" stroke-width="1.3" marker-end="url(#aG)"/>' +
          '<line x1="144" y1="88" x2="156" y2="88" stroke="#34d399" stroke-width="1.3" marker-end="url(#aG)"/>' +
          dimH(82, 215, 28, '螺距 ' + pTxt + ' · 牙角 ' + angT, '#38bdf8', 55, -4) +
          dimH(104, 146, 154, '牙底宽', '#fbbf24', 132, 13) +
          dimV(316, 55, 132, '牙高 h', '#34d399', 301, 'right') +
          '<text x="175" y="185" fill="#cbd5e1" font-size="10.5" text-anchor="middle">大径 Ø' + D + ' · 螺纹长 Z=' + L + ' · 左右借刀分层</text>' +
          badge(kind + ' ' + wnTxt);
        return svgWrap(360, 195, body);
      }

      // Straight G / UN
      var angS = kind === 'G' ? '55°' : '60°';
      body +=
        '<path d="M80,46 L118,46 L118,64 L136,48 L154,64 L172,48 L190,64 L208,48 L226,64 L244,48 L270,58 L270,158 L244,168 L226,152 L208,168 L190,152 L172,168 L154,152 L136,168 L118,152 L118,170 L80,170 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        dimV(54, 48, 168, '大径Ø' + D, '#38bdf8', 80, 'left') +
        dimV(296, 64, 152, '小径 d1', '#34d399', 244, 'right') +
        dimH(136, 172, 32, esc(x.tpi, '14') + '牙/吋', '#f472b6', 48, -4) +
        dimH(118, 270, 186, '螺纹长 Z=' + L + ' · 牙角 ' + angS, '#fbbf24', 170, -4) +
        dimH(270, 304, 32, '引入' + li, '#34d399', 58, -4) +
        badge(kind + ' ' + wnTxt);
      return svgWrap(360, 198, body);
    }

    // 3B. Special / Arc / Profile Threads (8 kinds)
    if (tab === 'special') {
      var sk = x.spKind || 'CONCAVE_ARC';
      var D2 = esc(x.spD, '40'), P2 = esc(x.spP, '6'), dep2 = esc(x.spDepth, '2.0');
      var R2 = esc(x.spR, '2.5'), r2 = esc(x.spToolR, '1.0'), L2 = esc(x.spLong, '40');
      var sBody = '';

      if (sk === 'CONCAVE_ARC') {
        sBody =
          '<path d="M35,54 L85,54 A48,48 0 0,0 181,54 L215,54 A48,48 0 0,0 311,54 L335,54" fill="none" stroke="#e2e8f0" stroke-width="2.2"/>' +
          '<circle cx="133" cy="84" r="16" fill="rgba(244,114,182,0.28)" stroke="#f472b6" stroke-width="1.6"/>' +
          '<circle cx="133" cy="84" r="2.2" fill="#fbbf24"/>' +
          '<text x="133" y="80" fill="#f472b6" font-size="9.5" text-anchor="middle">球刀r=' + r2 + '</text>' +
          '<line x1="133" y1="54" x2="173" y2="80" stroke="#34d399" stroke-width="1.2" marker-end="url(#aG)"/>' +
          '<text x="192" y="92" fill="#34d399" font-size="10.5" font-weight="600">牙弧 R=' + R2 + '</text>' +
          dimH(133, 263, 28, '螺距 P=' + P2, '#38bdf8', 54, -4) +
          dimV(292, 54, 102, '牙深h=' + dep2, '#fbbf24', 278, 'right') +
          '<text x="180" y="155" fill="#cbd5e1" font-size="10.5" text-anchor="middle">大径 Ø' + D2 + ' · 螺纹长 Z=' + L2 + ' · 圆心对刀分层插补</text>' +
          badge('凹圆弧 ' + wnTxt);
      } else if (sk === 'CONVEX_ARC') {
        sBody =
          '<path d="M35,116 L65,116 A46,46 0 0,1 157,116 L195,116 A46,46 0 0,1 287,116 L325,116" fill="none" stroke="#e2e8f0" stroke-width="2.2"/>' +
          '<line x1="111" y1="116" x2="145" y2="82" stroke="#34d399" stroke-width="1.2" marker-end="url(#aG)"/>' +
          '<text x="111" y="132" fill="#34d399" font-size="10.5" text-anchor="middle">凸弧 R=' + R2 + '</text>' +
          dimH(111, 241, 32, '螺距 P=' + P2, '#38bdf8', 70, -4) +
          dimV(292, 70, 116, '牙深h=' + dep2, '#fbbf24', 280, 'right') +
          '<text x="180" y="160" fill="#cbd5e1" font-size="10.5" text-anchor="middle">大径 Ø' + D2 + ' · 球刀 r=' + r2 + ' · 长 Z=' + L2 + '</text>' +
          badge('凸圆弧 ' + wnTxt);
      } else if (sk === 'CONCAVE_CONVEX') {
        sBody =
          '<path d="M30,90 Q60,42 90,90 T150,90 T210,90 T270,90 T330,90" fill="none" stroke="#e2e8f0" stroke-width="2.3"/>' +
          dimH(60, 180, 32, '周期螺距 P=' + P2, '#38bdf8', 66, -4) +
          dimV(288, 66, 114, '牙高h=' + dep2, '#fbbf24', 270, 'right') +
          '<text x="180" y="156" fill="#cbd5e1" font-size="10.5" text-anchor="middle">大径 Ø' + D2 + ' · 凹凸弧 R=' + R2 + ' · 球刀 r=' + r2 + ' · 长 Z=' + L2 + '</text>' +
          badge('凹凸圆弧 ' + wnTxt);
      } else if (sk === 'ARC_BUTTRESS' || sk === 'FILLET_ANGLE' || sk === 'CUSTOM_ANGLE') {
        var aL = esc(x.spAngL, '3'), aR = esc(x.spAngR, '30'), bw = esc(x.spBotW, '2.0');
        var tiltL = sk === 'ARC_BUTTRESS' ? 8 : 26;
        var tiltR = sk === 'ARC_BUTTRESS' ? 46 : 26;
        sBody =
          '<path d="M35,54 L80,54 L' + (80 + tiltL) + ',124 L' + (135) + ',124 L' + (135 + tiltR) + ',54 L215,54 L' + (215 + tiltL) + ',124 L270,124 L' + (270 + tiltR) + ',54 L335,54" fill="none" stroke="#e2e8f0" stroke-width="2.1"/>' +
          '<line x1="' + (80 + tiltL) + '" y1="54" x2="' + (80 + tiltL) + '" y2="124" stroke="#34d399" stroke-dasharray="3,3" stroke-width="1"/>' +
          '<line x1="135" y1="54" x2="135" y2="124" stroke="#f472b6" stroke-dasharray="3,3" stroke-width="1"/>' +
          '<text x="72" y="88" fill="#34d399" font-size="10" text-anchor="end">左角' + aL + '°</text>' +
          '<text x="180" y="92" fill="#f472b6" font-size="10">右角' + aR + '°</text>' +
          dimH(80, 215, 28, '螺距 P=' + P2, '#38bdf8', 54, -4) +
          dimH(80 + tiltL, 135, 142, '牙底宽=' + bw, '#fbbf24', 124, 13) +
          dimV(292, 54, 124, '牙深h=' + dep2, '#fbbf24', 280, 'right') +
          '<text x="180" y="176" fill="#cbd5e1" font-size="10.5" text-anchor="middle">大径 Ø' + D2 + ' · 刀宽 ' + esc(x.spToolW, '1.5') + (sk !== 'CUSTOM_ANGLE' ? (' · 牙底 R=' + R2) : '') + ' · 长 Z=' + L2 + '</text>' +
          badge(sk === 'ARC_BUTTRESS' ? '圆弧锯齿' : (sk === 'FILLET_ANGLE' ? '带R角斜牙' : '任意角度'));
      } else if (sk === 'RECT_FILLET') {
        sBody =
          '<path d="M35,54 L90,54 L90,114 Q90,126 102,126 L148,126 Q160,126 160,114 L160,54 L225,54 L225,114 Q225,126 237,126 L283,126 Q295,126 295,114 L295,54 L335,54" fill="none" stroke="#e2e8f0" stroke-width="2.1"/>' +
          dimH(90, 225, 28, '螺距 P=' + P2, '#38bdf8', 54, -4) +
          dimH(90, 160, 146, '槽宽=' + esc(x.spBotW, '2.0'), '#fbbf24', 126, 13) +
          dimV(294, 54, 126, '牙深h=' + dep2, '#fbbf24', 282, 'right') +
          '<text x="125" y="114" fill="#34d399" font-size="10.5" text-anchor="middle">底角 R=' + R2 + '</text>' +
          '<text x="180" y="178" fill="#cbd5e1" font-size="10.5" text-anchor="middle">大径 Ø' + D2 + ' · 刀宽 ' + esc(x.spToolW, '1.5') + ' · 长 Z=' + L2 + '</text>' +
          badge('带R角矩形 ' + wnTxt);
      } else {
        // CHAMFER_THREAD
        var ch = esc(x.spChamfer, '1.0');
        sBody =
          '<path d="M35,64 L68,64 L78,54 L106,54 L116,64 L138,122 L156,122 L178,64 L188,54 L216,54 L226,64 L248,122 L266,122 L288,64 L325,64" fill="none" stroke="#e2e8f0" stroke-width="2.1"/>' +
          '<line x1="73" y1="59" x2="55" y2="38" stroke="#f472b6" stroke-width="1.2"/>' +
          '<text x="52" y="34" fill="#f472b6" font-size="10.5" text-anchor="middle">牙顶倒角 C=' + ch + '</text>' +
          dimH(92, 202, 28, '螺距 P=' + P2, '#38bdf8', 54, -4) +
          dimV(292, 54, 122, '牙深h=' + dep2, '#fbbf24', 280, 'right') +
          '<text x="180" y="164" fill="#cbd5e1" font-size="10.5" text-anchor="middle">大径 Ø' + D2 + ' · 半角 ' + esc(x.spAngL, '30') + '° · 长 Z=' + L2 + '</text>' +
          badge('带倒角螺纹 ' + wnTxt);
      }
      return svgWrap(360, 188, sBody);
    }

    // 3C. Universal Left-Right / Layered / Other CNC
    var uD = esc(x.uD, '40'), ud = esc(x.ud, '33.5'), uP = esc(x.uP, '6');
    var uAng = esc(x.uAng, '30'), uBw = esc(x.uBotW, '2.0'), uTw = esc(x.uToolW, '1.5');
    var uZs = esc(x.uZStart, '5'), uZe = esc(x.uZEnd, '-45');
    var uBody =
      '<polyline points="42,56 90,56 112,128 156,128 178,56 226,56 248,128 292,128 314,56 335,56" fill="none" stroke="#e2e8f0" stroke-width="2.1"/>' +
      '<rect x="122" y="66" width="24" height="52" fill="rgba(244,114,182,0.22)" stroke="#f472b6" stroke-width="1.5"/>' +
      '<text x="134" y="96" fill="#f472b6" font-size="9.5" text-anchor="middle">刀宽' + uTw + '</text>' +
      '<line x1="104" y1="90" x2="118" y2="90" stroke="#34d399" stroke-width="1.4" marker-start="url(#aG)"/>' +
      '<line x1="150" y1="90" x2="164" y2="90" stroke="#34d399" stroke-width="1.4" marker-end="url(#aG)"/>' +
      dimH(90, 226, 28, '螺距 P=' + uP + ' · 全角 ' + uAng + '°', '#38bdf8', 56, -4) +
      dimH(112, 156, 146, '牙底宽=' + uBw, '#fbbf24', 128, 13) +
      dimV(292, 56, 128, 'D' + uD + '/d' + ud, '#34d399', 282, 'right') +
      '<text x="180" y="180" fill="#cbd5e1" font-size="10.5" text-anchor="middle">起刀 Z=' + uZs + ' → 终点 Z=' + uZe + ' · ' + (x.uClosed ? '封闭槽' : '带退尾') + (x.uReverse ? ' · 反螺纹' : '') + '</text>' +
      badge(x.uMode + ' · ' + wnTxt);
    return svgWrap(360, 192, uBody);
  }

  // =========================================================================
  // 4. 各种槽全系 CAD 示意图 (完整标注大径D、小径d、右壁距Z0、槽宽、斜壁角、圆角R、台阶、刀宽!)
  // =========================================================================
  function svgGroove(v) {
    var fam = v.family || ((v.kind === 'face') ? 'face_rect_multi' : (v.kind === 'id' ? 'id_rect_multi' : 'od_rect_multi'));
    var isFace = fam.indexOf('face') === 0 || v.kind === 'face';
    var isID = fam.indexOf('id_') === 0 || v.kind === 'id';
    var D = esc(v.large, 'D'), d = esc(v.small, 'd'), zs = esc(v.zStart, '18');
    var w = esc(v.width, '8'), tw = esc(v.toolWidth, '3'), dep = esc(v.depth, '8');
    var aR = esc(v.angR || v.wallR || v.wallAngle, '0'), aL = esc(v.angL || v.wallL || v.wallAngle, '0');
    var cR = esc(v.chamferR || v.chamfer, '0'), cL = esc(v.chamferL || v.chamfer, '0');
    var rT = esc(v.rTop || v.RTop, '1.5'), rB = esc(v.rBot || v.R, '1.0'), Rarc = esc(v.R, '4');

    // ----- 4A. FACE GROOVES (端面槽 G74) -----
    if (isFace) {
      var bodyF = centerLine(20, 342, 108) + z0Line(255, 22, 180) + coordMini(308, 182);
      if (fam === 'face_full_arc') {
        bodyF +=
          '<path d="M85,36 L255,36 L255,50 A22,22 0 0,0 255,94 L255,122 A22,22 0 0,0 255,166 L255,180 L85,180 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.9"/>' +
          dimV(58, 36, 180, '外环Ø' + D, '#38bdf8', 85, 'left') +
          dimV(296, 94, 122, '内环Ø' + d, '#34d399', 255, 'right') +
          dimH(233, 255, 26, '槽深Z=' + dep, '#fbbf24', 50, -4) +
          '<text x="172" y="74" fill="#f472b6" font-size="10.5" font-weight="600" text-anchor="middle">槽底弧 R=' + Rarc + '</text>' +
          badge('端面全圆弧槽 (G74)');
      } else {
        var slant = (fam === 'face_trapezoid_fillet') ? 8 : 0;
        bodyF +=
          '<path d="M85,36 L255,36 L255,' + (50 - slant) + ' L195,54 L195,86 L255,' + (90 + slant) + ' L255,' + (126 - slant) + ' L195,130 L195,162 L255,' + (166 + slant) + ' L255,180 L85,180 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.9"/>' +
          dimV(58, 50, 166, '外环Ø' + D, '#38bdf8', 195, 'left') +
          dimV(298, 86, 130, '内环Ø' + d, '#34d399', 255, 'right') +
          dimH(195, 255, 26, '槽深 Z=' + dep, '#fbbf24', 50, -4) +
          '<text x="140" y="74" fill="#f472b6" font-size="10" text-anchor="middle">端面刀宽=' + tw + '</text>' +
          (fam === 'face_trapezoid_fillet'
            ? '<text x="180" y="194" fill="#34d399" font-size="10" text-anchor="middle">外角' + aR + '° / 内角' + aL + '° · 前R' + rT + ' / 后R' + rB + '</text>'
            : '<text x="180" y="194" fill="#fbbf24" font-size="10" text-anchor="middle">外倒角C' + cR + ' / 内倒角C' + cL + (Number(v.count) > 1 ? (' · ' + esc(v.count, '1') + '环 距' + esc(v.pitch, '15')) : '') + '</text>') +
          badge('端面槽 (G74)');
      }
      return svgWrap(360, 202, bodyF);
    }

    // ----- 4B. INTERNAL BORE GROOVES (内孔槽 G75) -----
    if (isID) {
      var bodyI = centerLine(20, 342, 108) + z0Line(275, 22, 180) + coordMini(312, 184);
      var groovePathTop = '', groovePathBot = '', extraNote = '';

      if (fam === 'id_full_arc') {
        groovePathTop = 'M70,32 L275,32 L275,72 L205,72 A34,26 0 0,0 135,72 L70,72 Z';
        groovePathBot = 'M70,184 L275,184 L275,144 L205,144 A34,26 0 0,1 135,144 L70,144 Z';
        extraNote = '<text x="170" y="64" fill="#f472b6" font-size="10.5" font-weight="600" text-anchor="middle">全弧 R=' + Rarc + '</text>';
      } else if (fam === 'id_trapezoid') {
        groovePathTop = 'M70,32 L275,32 L275,72 L212,72 L198,46 L142,46 L128,72 L70,72 Z';
        groovePathBot = 'M70,184 L275,184 L275,144 L212,144 L198,170 L142,170 L128,144 L70,144 Z';
        extraNote = '<text x="120" y="64" fill="#34d399" font-size="9.5" text-anchor="end">左角' + aL + '°</text>' +
          '<text x="220" y="64" fill="#34d399" font-size="9.5">右角' + aR + '°</text>';
      } else if (fam === 'id_fillet_rect') {
        groovePathTop = 'M70,32 L275,32 L275,72 L208,72 Q200,72 200,64 L200,54 Q200,46 192,46 L148,46 Q140,46 140,54 L140,64 Q140,72 132,72 L70,72 Z';
        groovePathBot = 'M70,184 L275,184 L275,144 L208,144 Q200,144 200,152 L200,162 Q200,170 192,170 L148,170 Q140,170 140,162 L140,152 Q140,144 132,144 L70,144 Z';
        extraNote = '<text x="170" y="64" fill="#34d399" font-size="10" text-anchor="middle">上R' + rT + ' · 下R' + rB + '</text>';
      } else {
        groovePathTop = 'M70,32 L275,32 L275,72 L200,72 L200,46 L140,46 L140,72 L70,72 Z';
        groovePathBot = 'M70,184 L275,184 L275,144 L200,144 L200,170 L140,170 L140,144 L70,144 Z';
        extraNote = '<text x="170" y="64" fill="#f472b6" font-size="9.5" text-anchor="middle">左C' + cL + ' · 右C' + cR + ' · 刀宽' + tw + '</text>';
      }

      bodyI +=
        '<path d="' + groovePathTop + '" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<path d="' + groovePathBot + '" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        dimV(52, 46, 170, '槽底Ø' + D, '#38bdf8', 140, 'left') +
        dimV(296, 72, 144, '孔径Ø' + d, '#34d399', 275, 'right') +
        dimH(200, 275, 22, '右壁距=' + zs, '#fbbf24', 72, -4) +
        (fam !== 'id_full_arc' ? dimH(140, 200, 196, '槽底宽 W=' + w, '#f472b6', 170, -4) : '') +
        extraNote +
        badge('内孔槽 (G75)');
      return svgWrap(360, 204, bodyI);
    }

    // ----- 4C. EXTERNAL OD GROOVES (外圆槽 G75) -----
    var bodyO = centerLine(20, 342, 108) + z0Line(275, 22, 176) + coordMini(312, 182);
    var pO = '', extraO = '';

    if (fam === 'od_full_arc') {
      pO = 'M72,46 L132,46 A38,32 0 0,0 208,46 L275,46 L275,170 L208,170 A38,32 0 0,0 132,170 L72,170 Z';
      extraO =
        '<line x1="170" y1="46" x2="195" y2="70" stroke="#f472b6" stroke-width="1.2" marker-end="url(#aP)"/>' +
        '<text x="170" y="96" fill="#f472b6" font-size="10.5" font-weight="600" text-anchor="middle">全弧 R=' + Rarc + ' · 刀宽=' + tw + '</text>';
    } else if (fam === 'od_step_undercut') {
      pO = 'M72,46 L116,46 L116,66 L142,66 L142,84 L198,84 L198,66 L224,66 L224,46 L275,46 L275,170 L224,170 L224,150 L198,150 L198,132 L142,132 L142,150 L116,150 L116,170 L72,170 Z';
      extraO =
        dimH(116, 224, 34, '上宽=' + esc(v.outerWidth, '14'), '#34d399', 46, -4) +
        '<text x="170" y="102" fill="#f472b6" font-size="10" text-anchor="middle">台阶Ø' + esc(v.midDia, '44') + ' · 刀宽' + tw + '</text>';
    } else if (fam === 'od_trapezoid') {
      pO = 'M72,46 L124,46 L142,80 L198,80 L216,46 L275,46 L275,170 L216,170 L198,136 L142,136 L124,170 L72,170 Z';
      extraO =
        '<text x="122" y="72" fill="#34d399" font-size="9.5" text-anchor="end">左角' + aL + '°</text>' +
        '<text x="218" y="72" fill="#34d399" font-size="9.5">右角' + aR + '°</text>' +
        '<text x="170" y="98" fill="#f472b6" font-size="9.5" text-anchor="middle">左C' + cL + ' · 右C' + cR + ' · 刀宽' + tw + '</text>';
    } else if (fam === 'od_fillet_rect') {
      pO = 'M72,46 L132,46 Q140,46 140,54 L140,72 Q140,80 148,80 L192,80 Q200,80 200,72 L200,54 Q200,46 208,46 L275,46 L275,170 L208,170 Q200,170 200,162 L200,144 Q200,136 192,136 L148,136 Q140,136 140,144 L140,162 Q140,170 132,170 L72,170 Z';
      extraO =
        '<text x="170" y="64" fill="#34d399" font-size="10" font-weight="600" text-anchor="middle">上R=' + rT + ' · 下R=' + rB + '</text>' +
        '<text x="170" y="98" fill="#f472b6" font-size="9.5" text-anchor="middle">刀宽=' + tw + '</text>';
    } else {
      // od_rect_multi
      pO = 'M72,46 L140,46 L140,80 L200,80 L200,46 L275,46 L275,170 L200,170 L200,136 L140,136 L140,170 L72,170 Z';
      extraO =
        '<rect x="178" y="34" width="22" height="42" fill="rgba(244,114,182,0.22)" stroke="#f472b6" stroke-width="1.3"/>' +
        '<text x="189" y="60" fill="#f472b6" font-size="9" text-anchor="middle">刀' + tw + '</text>' +
        '<text x="170" y="98" fill="#34d399" font-size="9.5" text-anchor="middle">左C' + cL + ' · 右C' + cR + (Number(v.count) > 1 ? (' · ' + esc(v.count, '1') + '槽 距' + esc(v.pitch, '15')) : '') + '</text>';
    }

    bodyO +=
      '<path d="' + pO + '" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.9"/>' +
      dimV(52, 46, 170, '大径Ø' + D, '#38bdf8', 72, 'left') +
      dimV(296, 80, 136, '小径Ø' + d, '#34d399', 200, 'right') +
      dimH(200, 275, 22, '右壁距=' + zs, '#fbbf24', 46, -4) +
      (fam !== 'od_full_arc' ? dimH(140, 200, 190, (fam === 'od_step_undercut' ? '下槽宽=' : '槽底宽 W=') + w, '#f472b6', 170, -4) : '') +
      extraO +
      badge('外圆槽 (G75)');
    return svgWrap(360, 202, bodyO);
  }

  // =========================================================================
  // 5. 圆弧接点全 4 类 CAD 示意图 (清晰标注所有输入参数与关键切点 P1~P5)
  // =========================================================================
  function svgArcJunction(v) {
    var kind = v.kind || 'ball';
    var D = esc(v.large, '50'), d = esc(v.small, '30'), R = esc(v.R, '5');
    var L1 = esc(v.long, '20'), L2 = esc(v.long2, '15');
    var body = centerLine(20, 342, 104) + coordMini(312, 180);

    if (kind === 'ball') {
      var fd = esc(v.flatD, '0');
      body += z0Line(258, 22, 172) +
        '<path d="M80,76 L152,76 A54,54 0 1,1 152,132 L80,132 Z" fill="rgba(56,189,248,0.16)" stroke="#e2e8f0" stroke-width="2"/>' +
        '<circle cx="258" cy="104" r="3" fill="#f472b6"/><text x="264" y="100" fill="#f472b6" font-size="9.5">P1</text>' +
        '<circle cx="204" cy="50" r="3" fill="#34d399"/><text x="204" y="42" fill="#34d399" font-size="9.5" text-anchor="middle">赤道</text>' +
        '<circle cx="152" cy="76" r="3" fill="#fbbf24"/><text x="152" y="68" fill="#fbbf24" font-size="9.5" text-anchor="middle">P2</text>' +
        '<line x1="204" y1="104" x2="238" y2="68" stroke="#38bdf8" stroke-width="1.3" marker-end="url(#aC)"/>' +
        '<text x="242" y="64" fill="#38bdf8" font-size="10.5" font-weight="600">球半径 SR=' + R + '</text>' +
        dimV(54, 76, 132, '颈Ø' + d, '#fbbf24', 80, 'left') +
        dimH(80, 152, 162, '颈长=' + L1, '#34d399', 132, 13) +
        (Number(fd) > 0 ? '<text x="292" y="128" fill="#f472b6" font-size="10">平口Ø' + fd + '</text>' : '') +
        badge('球头接点 (G71 Ⅱ型)');
    } else if (kind === 'taper_arc') {
      var ang = esc(v.angle, '30');
      body += z0Line(275, 22, 172) +
        '<path d="M72,44 L152,44 Q182,44 202,60 L275,86 L275,122 L202,148 Q182,164 152,164 L72,164 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="2"/>' +
        '<circle cx="275" cy="86" r="3" fill="#f472b6"/><text x="268" y="80" fill="#f472b6" font-size="9.5" text-anchor="end">P1</text>' +
        '<circle cx="202" cy="60" r="3" fill="#fbbf24"/><text x="205" y="54" fill="#fbbf24" font-size="9.5">P2</text>' +
        '<circle cx="152" cy="44" r="3" fill="#34d399"/><text x="152" y="36" fill="#34d399" font-size="9.5" text-anchor="middle">P3</text>' +
        dimV(52, 44, 164, '大径Ø' + D, '#38bdf8', 72, 'left') +
        dimV(298, 86, 122, '小径Ø' + d, '#34d399', 275, 'right') +
        dimH(72, 152, 182, '圆柱长=' + L1, '#fbbf24', 164, -4) +
        '<text x="172" y="76" fill="#f472b6" font-size="10.5" font-weight="600" text-anchor="middle">R=' + R + '</text>' +
        '<text x="235" y="42" fill="#34d399" font-size="10.5">半角 ' + ang + '°</text>' +
        badge('斜线切圆弧');
    } else if (kind === 'id_fillet') {
      body += z0Line(275, 22, 174) +
        '<path d="M72,30 L275,30 L275,54 L182,54 Q164,54 164,72 L72,72 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<path d="M72,178 L275,178 L275,154 L182,154 Q164,154 164,136 L72,136 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<circle cx="182" cy="54" r="3" fill="#fbbf24"/><text x="182" y="46" fill="#fbbf24" font-size="9.5" text-anchor="middle">P2</text>' +
        '<circle cx="164" cy="72" r="3" fill="#34d399"/><text x="155" y="84" fill="#34d399" font-size="9.5" text-anchor="end">P3</text>' +
        dimV(52, 72, 136, '小孔Ø' + d, '#34d399', 72, 'left') +
        dimV(298, 54, 154, '大孔Ø' + D, '#38bdf8', 275, 'right') +
        dimH(164, 275, 22, '前段 L1=' + L1, '#fbbf24', 54, -4) +
        dimH(72, 164, 192, '后段 L2=' + L2, '#f472b6', 178, -4) +
        '<text x="185" y="76" fill="#f472b6" font-size="10.5" font-weight="600">过渡 R=' + R + '</text>' +
        badge('内孔台阶圆弧');
    } else {
      // od_fillet
      body += z0Line(275, 22, 174) +
        '<path d="M72,40 L164,40 L164,54 Q164,72 182,72 L275,72 L275,136 L182,136 Q164,136 164,154 L164,168 L72,168 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="2"/>' +
        '<circle cx="182" cy="72" r="3" fill="#fbbf24"/><text x="182" y="64" fill="#fbbf24" font-size="9.5" text-anchor="middle">P2</text>' +
        '<circle cx="164" cy="54" r="3" fill="#34d399"/><text x="156" y="54" fill="#34d399" font-size="9.5" text-anchor="end">P3</text>' +
        dimV(52, 40, 168, '大径Ø' + D, '#38bdf8', 72, 'left') +
        dimV(298, 72, 136, '小径Ø' + d, '#34d399', 275, 'right') +
        dimH(164, 275, 26, '前段 L1=' + L1, '#fbbf24', 72, -4) +
        dimH(72, 164, 186, '后段 L2=' + L2, '#f472b6', 168, -4) +
        '<text x="190" y="92" fill="#f472b6" font-size="10.5" font-weight="600">凹弧 R=' + R + '</text>' +
        badge('外圆台阶圆弧');
    }
    return svgWrap(360, 198, body);
  }

  // =========================================================================
  // 6. 宏程序全集 7 大类 CAD 示意图 (全部新增!)
  // =========================================================================
  function svgMacro(m) {
    var kind = m.kind || 'ellipse';
    var body = centerLine(20, 342, 104) + coordMini(312, 180);

    if (kind === 'ellipse') {
      var A = esc(m.A, '30'), B = esc(m.B, '15'), L = esc(m.long, '30');
      body += z0Line(270, 24, 170) +
        '<path d="M90,54 L150,54 A120,50 0 0,1 270,104 A120,50 0 0,1 150,154 L90,154 Z" fill="rgba(168,85,247,0.16)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimH(150, 270, 28, '长半轴 A(Z)=' + A, '#fbbf24', 104, -4) +
        dimV(124, 54, 104, '短半轴 B=' + B, '#38bdf8', 150, 'left') +
        dimH(150, 270, 178, '加工长度 L=' + L, '#34d399', 154, -4) +
        badge(m.mode === 'NATIVE' ? '广数 G6.2/G6.3' : '椭圆 B类宏');
    } else if (kind === 'parabola') {
      var P = esc(m.P, '6'), Lp = esc(m.long, '25');
      body += z0Line(270, 24, 170) +
        '<path d="M90,46 L145,46 Q225,54 270,104 Q225,154 145,162 L90,162 Z" fill="rgba(168,85,247,0.16)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimH(145, 270, 178, '轴向长度 Z=' + Lp, '#fbbf24', 162, -4) +
        '<text x="200" y="36" fill="#38bdf8" font-size="11" font-weight="600" text-anchor="middle">X² = 2·P·Z (焦参 P=' + P + ')</text>' +
        badge(m.mode === 'NATIVE' ? '广数 G7.2/G7.3' : '抛物线 B类宏');
    } else if (kind === 'drill') {
      var dep = esc(m.depth, '50'), pk = esc(m.peck, '3');
      body += z0Line(245, 24, 174) +
        '<rect x="75" y="42" width="170" height="124" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<path d="M245,92 L120,92 L106,104 L120,116 L245,116 Z" fill="#0b1220" stroke="#38bdf8" stroke-width="1.8"/>' +
        '<line x1="286" y1="104" x2="215" y2="104" stroke="#fbbf24" stroke-width="1.6" marker-end="url(#aY)"/>' +
        '<line x1="215" y1="98" x2="265" y2="98" stroke="#34d399" stroke-dasharray="3,2" stroke-width="1.2" marker-end="url(#aG)"/>' +
        dimH(106, 245, 182, '总孔深 Z=' + dep, '#fbbf24', 166, -4) +
        dimH(185, 245, 28, '每次进刀=' + pk, '#38bdf8', 92, -4) +
        '<text x="275" y="84" fill="#34d399" font-size="9.5" text-anchor="middle">退刀排屑</text>' +
        badge(m.mode === 'G74' ? '广数 G74 钻孔' : 'B类宏深孔排屑');
    } else if (kind === 'knurl') {
      var Dk = esc(m.large, '20'), Lk = esc(m.long, '30'), angK = esc(m.angle, '45'), stK = esc(m.starts, '12');
      body += z0Line(275, 24, 174) +
        '<rect x="80" y="50" width="195" height="108" fill="rgba(56,189,248,0.12)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<path d="M115,50 L170,158 M145,50 L200,158 M175,50 L230,158 M205,50 L260,158 M170,50 L115,158 M200,50 L145,158 M230,50 L175,158 M260,50 L205,158" stroke="#fbbf24" stroke-opacity="0.7" stroke-width="1.3"/>' +
        dimV(54, 50, 158, '外圆Ø' + Dk, '#38bdf8', 80, 'left') +
        dimH(115, 275, 182, '网纹长度 L=' + Lk, '#fbbf24', 158, -4) +
        '<text x="195" y="34" fill="#34d399" font-size="10.5" font-weight="600" text-anchor="middle">螺旋角 ' + angK + '° · 槽深 ' + esc(m.depth, '0.25') + ' · ' + stK + '头</text>' +
        badge('G32 双向交叉网纹');
    } else if (kind === 'oilgroove') {
      var Do = esc(m.large, '50'), Lo = esc(m.long, '25'), ldO = esc(m.lead, '30');
      var isInO = m.wn === 'N';
      body += z0Line(275, 24, 174) +
        '<rect x="80" y="48" width="195" height="112" fill="' + (isInO ? 'url(#hatch)' : 'rgba(56,189,248,0.12)') + '" stroke="#e2e8f0" stroke-width="1.8"/>' +
        (isInO ? '<rect x="80" y="70" width="195" height="68" fill="#0b1220" stroke="#e2e8f0" stroke-width="1.5"/>' : '') +
        '<path d="M120,76 C155,76 165,132 195,132 C225,132 235,76 260,76 C235,76 225,132 195,132 C165,132 155,76 120,76" fill="none" stroke="#f472b6" stroke-width="2.1"/>' +
        dimV(54, isInO ? 70 : 48, isInO ? 138 : 160, '直径Ø' + Do, '#38bdf8', 80, 'left') +
        dimH(120, 260, 182, '油槽行程 L=' + Lo, '#fbbf24', 160, -4) +
        '<text x="190" y="34" fill="#f472b6" font-size="10.5" font-weight="600" text-anchor="middle">导程=' + ldO + ' · 槽深=' + esc(m.depth, '0.5') + ' (8字往复)</text>' +
        badge(isInO ? '内孔油槽' : '外圆油槽');
    } else if (kind === 'halfthread') {
      var Dh = esc(m.large, '40'), dh = esc(m.small, '36'), Ph = esc(m.pitch, '3.5');
      body += z0Line(265, 24, 174) +
        '<path d="M80,48 L120,48 L138,66 L156,48 L174,66 L192,48 L210,66 L228,48 L246,66 L265,66 L265,142 L246,142 L228,160 L210,142 L192,160 L174,142 L156,160 L138,142 L120,160 L80,160 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<path d="M275,66 L246,66 L235,44" fill="none" stroke="#f472b6" stroke-width="2.2" marker-end="url(#aP)"/>' +
        dimV(54, 48, 160, '大径Ø' + Dh, '#38bdf8', 80, 'left') +
        dimV(296, 66, 142, '小径Ø' + dh, '#34d399', 265, 'right') +
        dimH(228, 265, 32, '0.75P去扣', '#f472b6', 66, -4) +
        '<text x="170" y="182" fill="#fbbf24" font-size="10.5" text-anchor="middle">螺距 P=' + Ph + ' · 消除端面毛刺半扣</text>' +
        badge(m.wn === 'N' ? '内螺纹去半扣' : '外螺纹去半扣');
    } else {
      // taperbore
      var Dt = esc(m.large, '50'), dt = esc(m.small, '30'), Lt = esc(m.long, '20'), stT = esc(m.step, '1.0');
      body += z0Line(265, 24, 174) +
        '<path d="M80,32 L265,32 L265,50 L135,74 L80,74 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<path d="M80,176 L265,176 L265,158 L135,134 L80,134 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        '<line x1="265" y1="68" x2="225" y2="74" stroke="#f472b6" stroke-dasharray="3,2" stroke-width="1.4"/>' +
        '<line x1="265" y1="60" x2="180" y2="74" stroke="#f472b6" stroke-dasharray="3,2" stroke-width="1.4"/>' +
        '<line x1="265" y1="52" x2="138" y2="74" stroke="#34d399" stroke-width="1.6" marker-end="url(#aG)"/>' +
        dimV(54, 74, 134, '小径Ø' + dt, '#34d399', 80, 'left') +
        dimV(296, 50, 158, '大径Ø' + Dt, '#38bdf8', 265, 'right') +
        dimH(135, 265, 190, '锥孔长 L=' + Lt + ' · 每层切深=' + stT, '#fbbf24', 176, -4) +
        badge('斜进刀车内锥');
    }
    return svgWrap(360, 198, body);
  }

  // =========================================================================
  // 7. 补全剩余 4 个独立计算器工程示意图 (材料截面 / 光洁度 / 恒线速 / 中心孔 GB/T 145)
  // =========================================================================
  function svgMaterialSection(c) {
    var t = (c && c.type) || 'B';
    var s1 = esc(c && c.shu1, 'D'), s2 = esc(c && c.shu2, 'd'), s6 = esc(c && c.shu6, 't'), L = esc(c && c.long, 'L');
    var body = '';
    if (t === 'B') {
      body = '<circle cx="170" cy="76" r="46" fill="rgba(56,189,248,0.22)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimV(240, 30, 122, '外径 ' + s1, '#38bdf8', 170, 'right') +
        badge('棒料截面 · 长度 ' + L);
    } else if (t === 'G') {
      body = '<circle cx="170" cy="76" r="46" fill="rgba(56,189,248,0.22)" stroke="#e2e8f0" stroke-width="2"/>' +
        '<circle cx="170" cy="76" r="28" fill="#0b1220" stroke="#34d399" stroke-width="1.8"/>' +
        dimV(100, 30, 122, '外径 ' + s1, '#38bdf8', 170, 'left') +
        dimV(240, 48, 104, '内孔 ' + s2, '#34d399', 170, 'right') +
        badge('管料截面 · 长度 ' + L);
    } else if (t === 'F') {
      body = '<rect x="118" y="34" width="104" height="84" fill="rgba(251,191,36,0.18)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimH(118, 222, 22, '宽 ' + s1, '#fbbf24', 34, -4) +
        dimV(244, 34, 118, '高 ' + s2, '#34d399', 222, 'right') +
        badge('方料/板料 · 长度 ' + L);
    } else if (t === 'L') {
      body = '<polygon points="216,76 193,116 147,116 124,76 147,36 193,36" fill="rgba(168,85,247,0.2)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimV(98, 36, 116, '对边 ' + s2, '#34d399', 147, 'left') +
        dimH(124, 216, 134, '对角 ' + s1, '#38bdf8', 76, 12) +
        badge('六角棒 · 长度 ' + L);
    } else if (t === 'J') {
      body = '<rect x="118" y="34" width="104" height="84" fill="rgba(56,189,248,0.2)" stroke="#e2e8f0" stroke-width="2"/>' +
        '<rect x="132" y="48" width="76" height="56" fill="#0b1220" stroke="#34d399" stroke-width="1.6"/>' +
        dimH(118, 222, 22, '宽 ' + s2, '#fbbf24', 34, -4) +
        dimV(244, 34, 118, '高 ' + s1, '#38bdf8', 222, 'right') +
        '<text x="170" y="80" fill="#f472b6" font-size="11" font-weight="600" text-anchor="middle">壁厚 ' + s6 + '</text>' +
        badge('方管/矩形管 · 长度 ' + L);
    } else {
      body = '<path d="M126,30 L214,30 L214,44 L179,44 L179,108 L214,108 L214,122 L126,122 L126,108 L161,108 L161,44 L126,44 Z" fill="rgba(52,211,153,0.2)" stroke="#e2e8f0" stroke-width="2"/>' +
        dimV(236, 30, 122, '型号截面', '#34d399', 214, 'right') +
        badge('国标工字钢 GB/T 706 · 长度 ' + L);
    }
    return svgWrap(360, 152, body);
  }

  function svgRoughness(g) {
    var f = esc(g && g.sudu, 'f'), r = esc(g && g.tip, 'R'), ra = esc(g && g.B3, 'Ra'), rz = esc(g && g.Rz, 'Rz');
    var body =
      '<path d="M36,124 L36,78 A44,44 0 0,0 108,78 A44,44 0 0,0 180,78 A44,44 0 0,0 252,78 A44,44 0 0,0 324,78 L324,124 Z" fill="rgba(56,189,248,0.14)" stroke="#e2e8f0" stroke-width="1.8"/>' +
      '<circle cx="144" cy="54" r="44" fill="none" stroke="#f472b6" stroke-dasharray="4,3" stroke-width="1.4"/>' +
      '<line x1="144" y1="54" x2="176" y2="80" stroke="#f472b6" stroke-width="1.3" marker-end="url(#aP)"/>' +
      '<text x="150" y="46" fill="#f472b6" font-size="10.5" font-weight="600" text-anchor="middle">刀尖 R=' + r + '</text>' +
      dimH(108, 180, 140, '每转进给 f=' + f + ' mm/r', '#fbbf24', 78, 12) +
      dimV(278, 78, 98, 'Rz=' + rz + 'μm', '#34d399', 252, 'right') +
      '<text x="180" y="20" fill="#38bdf8" font-size="11" font-weight="600" text-anchor="middle">理论粗糙度 Ra ≈ ' + ra + ' μm (Rz ≈ 4·Ra)</text>';
    return svgWrap(360, 160, body);
  }

  function svgCssSpeed(h) {
    var D = esc(h && h.large, 'D'), n = esc(h && h.zhuan, 'n'), vc = esc(h && h.xian, 'Vc'), lim = esc(h && h.maxRpm, '2000');
    var body =
      '<circle cx="145" cy="82" r="46" fill="rgba(56,189,248,0.16)" stroke="#e2e8f0" stroke-width="2"/>' +
      '<circle cx="145" cy="82" r="3" fill="#fbbf24"/>' +
      '<path d="M118,52 A38,38 0 0,1 182,66" fill="none" stroke="#34d399" stroke-width="1.8" marker-end="url(#aG)"/>' +
      '<line x1="191" y1="82" x2="191" y2="32" stroke="#f472b6" stroke-width="1.8" marker-end="url(#aP)"/>' +
      dimV(74, 36, 128, '工件Ø' + D, '#38bdf8', 145, 'left') +
      '<text x="206" y="46" fill="#f472b6" font-size="11" font-weight="700">线速 Vc=' + vc + ' m/min</text>' +
      '<text x="206" y="72" fill="#34d399" font-size="11" font-weight="600">转速 n=' + n + ' r/min</text>' +
      '<text x="206" y="98" fill="#fbbf24" font-size="10.5">G50 最高限速 S' + lim + '</text>' +
      '<text x="206" y="122" fill="#94a3b8" font-size="10">Vc = π · D · n ÷ 1000</text>';
    return svgWrap(360, 152, body);
  }

  function svgCenterHole(tab) {
    var t = tab || 'A';
    var body = centerLine(20, 340, 88) + z0Line(250, 18, 154);
    if (t === 'A') {
      body +=
        '<path d="M76,28 L250,28 L250,52 L212,74 L145,74 L132,88 L145,102 L212,102 L250,124 L250,148 L76,148 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        dimV(278, 52, 124, '外锥 D', '#38bdf8', 250, 'right') +
        dimV(114, 74, 102, '钻孔 d', '#34d399', 145, 'left') +
        '<text x="228" y="44" fill="#fbbf24" font-size="10.5" text-anchor="middle">60°</text>' +
        badge('GB/T 145 A 型（不带护锥）');
    } else if (t === 'B') {
      body +=
        '<path d="M76,28 L250,28 L250,42 L236,54 L204,74 L142,74 L130,88 L142,102 L204,102 L236,122 L250,134 L250,148 L76,148 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        dimV(278, 42, 134, '护锥 D2', '#38bdf8', 250, 'right') +
        dimV(110, 74, 102, '孔 d', '#34d399', 142, 'left') +
        '<text x="224" y="38" fill="#f472b6" font-size="10" text-anchor="middle">120°护锥 + 60°</text>' +
        badge('GB/T 145 B 型（带120°护锥）');
    } else if (t === 'C') {
      body +=
        '<path d="M76,28 L250,28 L250,44 L232,44 L232,54 L202,74 L142,74 L130,88 L142,102 L202,102 L232,122 L232,132 L250,132 L250,148 L76,148 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        dimV(278, 44, 132, '护台 D3', '#38bdf8', 250, 'right') +
        dimV(110, 74, 102, '孔 d', '#34d399', 142, 'left') +
        '<text x="218" y="38" fill="#fbbf24" font-size="10" text-anchor="middle">圆柱护台 + 60°</text>' +
        badge('GB/T 145 C 型（带圆柱护台）');
    } else {
      body +=
        '<path d="M76,28 L250,28 L250,48 Q224,70 200,74 L142,74 L130,88 L142,102 L200,102 Q224,106 250,128 L250,148 L76,148 Z" fill="url(#hatch)" stroke="#e2e8f0" stroke-width="1.8"/>' +
        dimV(278, 48, 128, '弧口 D', '#38bdf8', 250, 'right') +
        dimV(110, 74, 102, '孔 d', '#34d399', 142, 'left') +
        '<text x="220" y="42" fill="#f472b6" font-size="10.5" text-anchor="middle">圆弧 R 贴合顶尖</text>' +
        badge('GB/T 145 R 型（弧形中心孔）');
    }
    return svgWrap(360, 162, body);
  }

  root.CGSchematics = {
    taper: svgTaper,
    triangle: svgTriangle,
    threadMeasure: svgThreadMeasure,
    metricThread: svgMetricThread,
    xThread: svgXThread,
    trig: svgTrig,
    gongcha: svgGongcha,
    circleDiv: svgCircleDiv,
    duijiao: svgDuijiao,
    groove: svgGroove,
    arcJunction: svgArcJunction,
    macro: svgMacro,
    materialSection: svgMaterialSection,
    roughness: svgRoughness,
    cssSpeed: svgCssSpeed,
    centerHole: svgCenterHole
  };
})(typeof window !== 'undefined' ? window : globalThis);
