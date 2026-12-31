/**
 * Offline 2D Lathe G-code & Macro B Toolpath Simulator (HTML5 Canvas)
 * Parses G00/G01/G02/G03/G6.2/G6.3/G7.2/G7.3/G90/G92/G74/G75/G76/G78
 * plus basic Macro B (#i=, WHILE DO/END, IF THEN).
 */
(function (root) {
  'use strict';

  function evalExpr(expr, vars) {
    try {
      var clean = String(expr)
        .replace(/#(\d+)/g, function (_, k) { return '(' + (vars[k] !== undefined ? Number(vars[k]) : 0) + ')'; })
        .replace(/\bSIN\s*\[/gi, '__SIN(')
        .replace(/\bCOS\s*\[/gi, '__COS(')
        .replace(/\bTAN\s*\[/gi, '__TAN(')
        .replace(/\bSQRT\s*\[/gi, 'Math.sqrt(')
        .replace(/\bF?ABS\s*\[/gi, 'Math.abs(')
        .replace(/\[/g, '(')
        .replace(/\]/g, ')');
      var fn = new Function('__SIN', '__COS', '__TAN', 'return (' + clean + ');');
      var val = fn(
        function (d) { return Math.sin(d * Math.PI / 180); },
        function (d) { return Math.cos(d * Math.PI / 180); },
        function (d) { return Math.tan(d * Math.PI / 180); }
      );
      return isFinite(val) ? val : 0;
    } catch (e) {
      return 0;
    }
  }

  function evalCond(cond, vars) {
    var m = cond.match(/(.+?)\s*(EQ|NE|GT|GE|LT|LE|==|<>|>=|<=|>|<)\s*(.+)/i);
    if (!m) return false;
    var a = evalExpr(m[1], vars), b = evalExpr(m[3], vars), op = m[2].toUpperCase();
    if (op === 'EQ' || op === '==') return Math.abs(a - b) < 1e-6;
    if (op === 'NE' || op === '<>') return Math.abs(a - b) >= 1e-6;
    if (op === 'GT' || op === '>') return a > b + 1e-9;
    if (op === 'GE' || op === '>=') return a >= b - 1e-9;
    if (op === 'LT' || op === '<') return a < b - 1e-9;
    if (op === 'LE' || op === '<=') return a <= b + 1e-9;
    return false;
  }

  function parseWords(line, vars) {
    var s = line.replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim();
    if (!s || s === '%' || /^O\d+/i.test(s)) return null;
    if (s.startsWith('/')) s = s.slice(1).trim();
    var words = {};
    var gcodes = [];
    var re = /([A-Za-z])(\s*(?:[-+]?(?:\d+(?:\.\d*)?|\.\d+)|-?#\d+|-?\[[^\]]+\]))/g;
    var m;
    while ((m = re.exec(s)) !== null) {
      var addr = m[1].toUpperCase();
      var raw = m[2].replace(/\s+/g, '');
      var val = (raw.indexOf('#') !== -1 || raw.indexOf('[') !== -1) ? evalExpr(raw, vars) : parseFloat(raw);
      if (addr === 'G') gcodes.push(val);
      else words[addr] = val;
    }
    return { gcodes: gcodes, words: words };
  }

  function simulateProgram(codeText, opts) {
    opts = opts || {};
    var scale = opts.incSystem === 'is-c' ? 10000 : 1000;
    var turret = opts.turret === 'front' ? 'front' : 'rear';
    var isKndSim = (opts.postMode === 'knd1000tci') || /KND\s+K1000T/i.test(String(codeText || ''));
    var rawLines = String(codeText || '').split(/\r?\n/);

    // First expand simple WHILE DO / END loops & assignments
    var vars = {};
    var segs = []; // { x0, z0, x1, z1, kind: 'rapid'|'cut'|'thread'|'arc', lineNo }
    var curX = 100, curZ = 100; // diameter X, Z
    var motion = 0; // G00
    var g76d = 0.05, g76min = 0.05;
    var g74r = 0.5, g75r = 0.5;
    var g92Z = -20;

    function pushSeg(x1, z1, kind, lineNo) {
      if (Math.abs(x1 - curX) > 1e-6 || Math.abs(z1 - curZ) > 1e-6) {
        segs.push({ x0: curX, z0: curZ, x1: x1, z1: z1, kind: kind, lineNo: lineNo });
        curX = x1; curZ = z1;
      }
    }

    function pushArc(x1, z1, R, ccwRear, lineNo, iOff, kOff) {
      // Sample arc in (r, z) plane into 20 short segments for crisp rendering (supports R or I/K)
      var r0 = curX / 2, z0 = curZ, r1 = x1 / 2;
      var dr = r1 - r0, dz = z1 - z0;
      var chord = Math.hypot(dr, dz);
      var ccw = (turret === 'front') ? !ccwRear : ccwRear;
      var cz, cr, rad;
      if (iOff !== undefined || kOff !== undefined) {
        cr = r0 + (iOff || 0);
        cz = z0 + (kOff || 0);
        rad = Math.hypot(r0 - cr, z0 - cz);
        if (rad < 1e-5) { pushSeg(x1, z1, 'cut', lineNo); return; }
      } else {
        rad = Math.abs(R);
        if (chord < 1e-5 || rad < chord / 2 - 1e-3) { pushSeg(x1, z1, 'cut', lineNo); return; }
        rad = Math.max(rad, chord / 2);
        var h = Math.sqrt(Math.max(0, rad * rad - (chord / 2) * (chord / 2)));
        var mr = (r0 + r1) / 2, mz = (z0 + z1) / 2;
        var uz = -dr / chord, ur = dz / chord;
        var side = (R > 0 ? 1 : -1) * (ccw ? 1 : -1);
        cz = mz + side * h * uz;
        cr = mr + side * h * ur;
      }
      var a0 = Math.atan2(r0 - cr, z0 - cz);
      var a1 = Math.atan2(r1 - cr, z1 - cz);
      var da = a1 - a0;
      if (ccw && da < 0) da += 2 * Math.PI;
      if (!ccw && da > 0) da -= 2 * Math.PI;
      var steps = 20;
      for (var k = 1; k <= steps; k++) {
        var ang = a0 + da * (k / steps);
        var nr = cr + rad * Math.sin(ang);
        var nz = cz + rad * Math.cos(ang);
        pushSeg(nr * 2, nz, 'cut', lineNo);
      }
    }

    // Pre-index N-number labels for GOTO / IF[...]GOTO
    var labelMap = {};
    for (var li = 0; li < rawLines.length; li++) {
      var lnClean = rawLines[li].replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim();
      var nm = lnClean.match(/^N(\d+)\b/i);
      if (nm) labelMap[String(parseInt(nm[1], 10))] = li;
    }

    var pc = 0;
    var loopStack = [];
    var guard = 0;
    var hitGuard = false;
    while (pc < rawLines.length) {
      if (++guard > 8000) { hitGuard = true; break; }
      var lineNo = pc + 1;
      var clean = rawLines[pc].replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim();
      pc++;
      if (!clean || clean === '%') continue;

      // Strip leading label Nxxxx so labeled macro lines execute cleanly
      clean = clean.replace(/^N\d+\s*/i, '').trim();
      if (!clean) continue;

      // Unconditional GOTO n
      var gm = clean.match(/^GOTO\s*(\d+)/i);
      if (gm) {
        var gTarget = labelMap[String(parseInt(gm[1], 10))];
        if (gTarget !== undefined) { pc = gTarget; }
        continue;
      }

      // IF [...] GOTO n
      var ifg = clean.match(/^IF\s*\[(.+)\]\s*GOTO\s*(\d+)/i);
      if (ifg) {
        if (evalCond(ifg[1], vars)) {
          var igTarget = labelMap[String(parseInt(ifg[2], 10))];
          if (igTarget !== undefined) {
            pc = igTarget;
            // Pop any active loop whose startPc was jumped past
            while (loopStack.length && pc > loopStack[loopStack.length - 1].startPc) {
              var endTag = loopStack[loopStack.length - 1].tag;
              // Keep frame if still inside the loop body (i.e. target is before matching END)
              var endIdx = -1;
              var reE = new RegExp('^(?:N\\d+\\s*)?END' + endTag + '\\b', 'i');
              for (var ei = loopStack[loopStack.length - 1].startPc + 1; ei < rawLines.length; ei++) {
                if (reE.test(rawLines[ei].replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim())) { endIdx = ei; break; }
              }
              if (endIdx !== -1 && pc <= endIdx) break;
              loopStack.pop();
            }
          }
        }
        continue;
      }

      // Macro WHILE [...] DOm
      var wm = clean.match(/^WHILE\s*\[(.+)\]\s*DO(\d+)/i);
      if (wm) {
        if (evalCond(wm[1], vars)) {
          loopStack.push({ tag: wm[2], startPc: pc - 1 });
        } else {
          // Jump past matching ENDm
          var endRe = new RegExp('^(?:N\\d+\\s*)?END' + wm[2] + '\\b', 'i');
          while (pc < rawLines.length && !endRe.test(rawLines[pc].replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim())) pc++;
          pc++;
        }
        continue;
      }
      var em = clean.match(/^END(\d+)/i);
      if (em && loopStack.length && loopStack[loopStack.length - 1].tag === em[1]) {
        pc = loopStack.pop().startPc;
        continue;
      }
      // IF [...] THEN #i = expr
      var ifm = clean.match(/^IF\s*\[(.+)\]\s*THEN\s*#(\d+)\s*=\s*(.+)/i);
      if (ifm) {
        if (evalCond(ifm[1], vars)) vars[ifm[2]] = evalExpr(ifm[3], vars);
        continue;
      }
      // Macro A: G65 Hxx P#i Q.. R..
      var g65m = clean.match(/^G65\s+H(\d+)\s+(.+)/i);
      if (g65m) {
        var hCode = parseInt(g65m[1], 10);
        var rest65 = g65m[2];
        var pm65 = rest65.match(/\bP(#?)([-+]?\d+(?:\.\d+)?)/i);
        var qm65 = rest65.match(/\bQ(#?)([-+]?\d+(?:\.\d+)?)/i);
        var rm65 = rest65.match(/\bR(#?)([-+]?\d+(?:\.\d+)?)/i);
        var get65 = function (m) {
          if (!m) return 0;
          return m[1] === '#' ? Number(vars[m[2]] || 0) : parseFloat(m[2]);
        };
        var pVar = pm65 && pm65[1] === '#' ? pm65[2] : null;
        var pVal = get65(pm65), qVal = get65(qm65), rVal = get65(rm65);
        if (hCode === 1 && pVar) vars[pVar] = qVal;
        else if (hCode === 2 && pVar) vars[pVar] = qVal + rVal;
        else if (hCode === 3 && pVar) vars[pVar] = qVal - rVal;
        else if (hCode === 4 && pVar) vars[pVar] = qVal * rVal;
        else if (hCode === 5 && pVar) vars[pVar] = Math.abs(rVal) > 1e-9 ? qVal / rVal : 0;
        else if (hCode >= 80 && hCode <= 86) {
          var cond65 = hCode === 80 ||
            (hCode === 81 && Math.abs(qVal - rVal) < 1e-6) ||
            (hCode === 82 && Math.abs(qVal - rVal) >= 1e-6) ||
            (hCode === 83 && qVal > rVal + 1e-9) ||
            (hCode === 84 && qVal < rVal - 1e-9) ||
            (hCode === 85 && qVal >= rVal - 1e-9) ||
            (hCode === 86 && qVal <= rVal + 1e-9);
          if (cond65) {
            var lbl65 = labelMap[String(Math.round(pVal))];
            if (lbl65 !== undefined) pc = lbl65;
          }
        }
        continue;
      }

      // #i = expr
      var asgn = clean.match(/^#(\d+)\s*=\s*(.+)/i);
      if (asgn) {
        vars[asgn[1]] = evalExpr(asgn[2], vars);
        continue;
      }

      var parsed = parseWords(clean, vars);
      if (!parsed) continue;
      var w = parsed.words;
      var gs = parsed.gcodes;

      // Handle compound non-modal cycles
      if (gs.indexOf(75) !== -1) {
        if (w.X !== undefined || w.U !== undefined) {
          var sx = curX, sz = curZ;
          var tx = w.X !== undefined ? w.X : (sx + (w.U || 0));
          var tz = w.Z !== undefined ? w.Z : (w.W !== undefined ? sz + w.W : sz);
          var stepZ = w.Q ? (w.Q / scale) : Math.max(1, Math.abs(tz - sz) || 1);
          var dirZ = tz < sz ? -1 : 1;
          var cz75 = sz;
          var g75lim = 0;
          while (g75lim++ < 40) {
            pushSeg(sx, cz75, 'rapid', lineNo);
            pushSeg(tx, cz75, 'cut', lineNo);
            pushSeg(sx, cz75, 'rapid', lineNo);
            if (Math.abs(cz75 - tz) < 1e-4) break;
            cz75 += dirZ * stepZ;
            if ((dirZ < 0 && cz75 < tz) || (dirZ > 0 && cz75 > tz)) cz75 = tz;
          }
          pushSeg(sx, sz, 'rapid', lineNo);
        } else if (w.R !== undefined) {
          g75r = w.R;
        }
        continue;
      }
      if (gs.indexOf(74) !== -1) {
        if (w.Z !== undefined || w.W !== undefined) {
          var sx4 = curX, sz4 = curZ;
          var tx4 = w.X !== undefined ? w.X : (w.U !== undefined ? sx4 + w.U : sx4);
          var tz4 = w.Z !== undefined ? w.Z : (sz4 + (w.W || 0));
          // GSK980TDc G74 P is DIAMETER increment; KND K1000T-Ci G74 P is RADIUS increment (so diameter step = 2*P/scale)!
          var stepX = w.P ? ((isKndSim ? 2 : 1) * w.P / scale) : Math.max(1, Math.abs(tx4 - sx4) || 1);
          var dirX = tx4 < sx4 ? -1 : 1;
          var cx74 = sx4;
          var g74lim = 0;
          while (g74lim++ < 40) {
            pushSeg(cx74, sz4, 'rapid', lineNo);
            pushSeg(cx74, tz4, 'cut', lineNo);
            pushSeg(cx74, sz4, 'rapid', lineNo);
            if (Math.abs(cx74 - tx4) < 1e-4) break;
            cx74 += dirX * stepX;
            if ((dirX < 0 && cx74 < tx4) || (dirX > 0 && cx74 > tx4)) cx74 = tx4;
          }
          pushSeg(sx4, sz4, 'rapid', lineNo);
        } else if (w.R !== undefined) {
          g74r = w.R;
        }
        continue;
      }
      if (gs.indexOf(83) !== -1 || gs.indexOf(83.5) !== -1) {
        // KND K1000T-Ci G83 / G83.5 Axial Peck Drilling Cycle (Q in mm, R = approach Z)
        var drillX = w.X !== undefined ? w.X : curX;
        var initZ83 = curZ;
        var rZ83 = w.R !== undefined ? w.R : initZ83;
        var targetZ83 = w.Z !== undefined ? w.Z : (w.W !== undefined ? initZ83 + w.W : initZ83);
        var peckQ83 = w.Q ? Math.abs(w.Q) : Math.max(1, Math.abs(targetZ83 - rZ83));
        var dirZ83 = targetZ83 < rZ83 ? -1 : 1;
        pushSeg(drillX, rZ83, 'rapid', lineNo);
        var curDepth83 = rZ83;
        var g83lim = 0;
        while (g83lim++ < 100 && Math.abs(curDepth83 - targetZ83) > 1e-4) {
          var nextZ83 = curDepth83 + dirZ83 * peckQ83;
          if ((dirZ83 < 0 && nextZ83 < targetZ83) || (dirZ83 > 0 && nextZ83 > targetZ83)) nextZ83 = targetZ83;
          pushSeg(drillX, nextZ83, 'cut', lineNo);
          pushSeg(drillX, rZ83, 'rapid', lineNo);
          curDepth83 = nextZ83;
        }
        pushSeg(drillX, initZ83, 'rapid', lineNo);
        continue;
      }
      if (gs.indexOf(80) !== -1) {
        continue;
      }
      if (gs.indexOf(76) !== -1 || gs.indexOf(78) !== -1) {
        if (w.X !== undefined || w.Z !== undefined) {
          var sx6 = curX, sz6 = curZ;
          var tx6 = w.X !== undefined ? w.X : (sx6 + (w.U || 0));
          var tz6 = w.Z !== undefined ? w.Z : (sz6 + (w.W || 0));
          var kRad = (w.P || 1000) / scale;
          var qRad = (w.Q || 300) / scale;
          var rTap = w.R || 0;
          var sign6 = tx6 < sx6 ? -1 : 1;
          var crestX = tx6 - sign6 * 2 * kRad;
          var prevDep = 0;
          for (var pass = 1; pass <= 300; pass++) {
            var rawDep = Math.sqrt(pass) * qRad;
            var dep = Math.min(kRad, Math.max(prevDep + Math.max(0.02, g76min), rawDep));
            var cutEndX = crestX + sign6 * 2 * dep;
            pushSeg(cutEndX + 2 * rTap, sz6, 'rapid', lineNo);
            pushSeg(cutEndX, tz6, 'thread', lineNo);
            pushSeg(sx6, tz6, 'rapid', lineNo);
            pushSeg(sx6, sz6, 'rapid', lineNo);
            prevDep = dep;
            if (dep >= kRad - 1e-4) break;
          }
        } else {
          if (w.R !== undefined) g76d = w.R;
          if (w.Q !== undefined) g76min = w.Q / scale;
        }
        continue;
      }
      if (gs.indexOf(71) !== -1 || gs.indexOf(72) !== -1 || gs.indexOf(70) !== -1 || gs.indexOf(4) !== -1 || gs.indexOf(50) !== -1) {
        continue; // Contour lines after G71 will be traced directly as preview!
      }

      // Update modal Group 01
      for (var gi = 0; gi < gs.length; gi++) {
        var g = gs[gi];
        if ([0, 1, 2, 3, 6.2, 6.3, 7.2, 7.3, 32, 90, 92, 94].indexOf(g) !== -1) motion = g;
      }

      if (w.X === undefined && w.U === undefined && w.Z === undefined && w.W === undefined) continue;

      var nx = w.X !== undefined ? w.X : (w.U !== undefined ? curX + w.U : curX);
      var nz = w.Z !== undefined ? w.Z : (w.W !== undefined ? curZ + w.W : curZ);

      if (motion === 92 || motion === 90) {
        var sx9 = curX, sz9 = curZ;
        if (w.Z !== undefined || w.W !== undefined) g92Z = nz;
        else nz = g92Z;
        var r9 = w.R || 0;
        pushSeg(nx + 2 * r9, sz9, 'rapid', lineNo);
        pushSeg(nx, nz, motion === 92 ? 'thread' : 'cut', lineNo);
        pushSeg(sx9, nz, 'rapid', lineNo);
        pushSeg(sx9, sz9, 'rapid', lineNo);
      } else if (motion === 0) {
        pushSeg(nx, nz, 'rapid', lineNo);
      } else if (motion === 1 || motion === 32) {
        pushSeg(nx, nz, motion === 32 ? 'thread' : 'cut', lineNo);
      } else if (motion === 2 || motion === 3) {
        pushArc(nx, nz, w.R || 10, motion === 3, lineNo, w.I, w.K);
      } else if (motion === 6.2 || motion === 6.3) {
        // Exact analytical ellipse sampling matching G6.2/G6.3 (Q90000 means major axis A is along X!)
        var qRot = Math.abs(w.Q || 0);
        var isQ90 = Math.abs((qRot % 180000) - 90000) < 500;
        var A6 = isQ90 ? (w.B || Math.abs(nz - curZ)) : (w.A || Math.abs(nz - curZ));
        var B6 = isQ90 ? (w.A || Math.abs(nx - curX) / 2) : (w.B || Math.abs(nx - curX) / 2);
        var sX = curX, sZ = curZ;
        var dz6 = Math.abs(nz - sZ);
        if (A6 > 0 && B6 > 0 && dz6 <= A6 + 1e-3 && Math.abs(sX) < 1e-3) {
          var maxTh = Math.acos(Math.max(-1, Math.min(1, (A6 - Math.min(A6, dz6)) / A6)));
          var sgnZ = nz >= sZ ? 1 : -1;
          var sgnX = nx >= sX ? 1 : -1;
          for (var k6 = 1; k6 <= 24; k6++) {
            var th = (k6 / 24) * maxTh;
            pushSeg(sX + sgnX * 2 * B6 * Math.sin(th), sZ + sgnZ * A6 * (1 - Math.cos(th)), 'cut', lineNo);
          }
          pushSeg(nx, nz, 'cut', lineNo);
        } else {
          for (var k6b = 1; k6b <= 24; k6b++) {
            var thb = (k6b / 24) * (Math.PI / 2);
            pushSeg(sX + (nx - sX) * Math.sin(thb), sZ + (nz - sZ) * (1 - Math.cos(thb)), 'cut', lineNo);
          }
        }
      } else if (motion === 7.2 || motion === 7.3) {
        var sX7 = curX, sZ7 = curZ;
        for (var k7 = 1; k7 <= 20; k7++) {
          var t7 = k7 / 20;
          pushSeg(sX7 + (nx - sX7) * Math.sqrt(t7), sZ7 + (nz - sZ7) * t7, 'cut', lineNo);
        }
      }
    }

    return { segments: segs, hitGuard: hitGuard };
  }

  function renderToolpathCanvas(canvas, segments, upToCount) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, W, H);

    if (!segments || !segments.length) {
      ctx.fillStyle = '#64748b';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暂无可绘制的刀路轨迹', W / 2, H / 2);
      return;
    }

    // Compute bounds (focus on cutting moves to avoid Z100 home squashing the part!)
    var cutSegs = segments.filter(function (s) { return s.kind !== 'rapid'; });
    var boundSrc = cutSegs.length ? cutSegs : segments;
    var minZ = Infinity, maxZ = -Infinity, maxR = 1;
    boundSrc.forEach(function (s) {
      minZ = Math.min(minZ, s.z0, s.z1);
      maxZ = Math.max(maxZ, s.z0, s.z1);
      maxR = Math.max(maxR, Math.abs(s.x0) / 2, Math.abs(s.x1) / 2);
    });
    var padZ = Math.max(5, (maxZ - minZ) * 0.25);
    minZ -= padZ; maxZ += padZ;
    maxR = Math.max(5, maxR * 1.35);

    var spanZ = Math.max(1, maxZ - minZ);
    var scaleX = (W - 36) / spanZ;
    var scaleY = (H - 36) / (2 * maxR);
    var sc = Math.min(scaleX, scaleY);
    var offZ = (W - spanZ * sc) / 2 - minZ * sc;
    var midY = H / 2;

    function toCanvas(xDia, z) {
      return [z * sc + offZ, midY - (xDia / 2) * sc];
    }

    // Centerline Z-axis
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, midY); ctx.lineTo(W - 8, midY);
    ctx.stroke();

    // Z=0 face line
    var z0px = 0 * sc + offZ;
    if (z0px > 10 && z0px < W - 10) {
      ctx.strokeStyle = '#1e3a5f';
      ctx.beginPath();
      ctx.moveTo(z0px, 10); ctx.lineTo(z0px, H - 10);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw mirrored lower half workpiece contour faintly for lathe look
    var limit = upToCount !== undefined ? Math.min(upToCount, segments.length) : segments.length;
    var farZLim = Math.max(Math.abs(minZ), Math.abs(maxZ)) + 25;
    var farRLim = maxR * 1.45;
    for (var i = 0; i < limit; i++) {
      var s = segments[i];
      if (s.kind === 'rapid' && (
        Math.max(Math.abs(s.z0), Math.abs(s.z1)) > farZLim ||
        Math.max(Math.abs(s.x0) / 2, Math.abs(s.x1) / 2) > farRLim
      )) continue;
      var p0 = toCanvas(s.x0, s.z0);
      var p1 = toCanvas(s.x1, s.z1);
      if (s.kind === 'rapid') {
        ctx.strokeStyle = 'rgba(251,191,36,0.35)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.1;
      } else if (s.kind === 'thread') {
        ctx.strokeStyle = '#f472b6';
        ctx.setLineDash([]);
        ctx.lineWidth = 1.8;
      } else {
        ctx.strokeStyle = '#38bdf8';
        ctx.setLineDash([]);
        ctx.lineWidth = 2.0;
      }
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();

      // Mirror lower side for cut moves
      if (s.kind !== 'rapid') {
        ctx.strokeStyle = s.kind === 'thread' ? 'rgba(244,114,182,0.3)' : 'rgba(56,189,248,0.3)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p0[0], 2 * midY - p0[1]);
        ctx.lineTo(p1[0], 2 * midY - p1[1]);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // Tool tip marker & live coordinate HUD
    var activeLine = 0;
    if (limit > 0) {
      var last = segments[limit - 1];
      activeLine = last.lineNo || 0;
      var pt = toCanvas(last.x1, last.z1);
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 4.8, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('X' + last.x1.toFixed(2) + '  Z' + last.z1.toFixed(2) + '  [行' + activeLine + ']', W - 10, 17);
    }

    // Legend
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('蓝=切削  粉=螺纹  黄虚=快移  段 ' + limit + '/' + segments.length, 10, 17);
    return activeLine;
  }

  var api = {
    simulateProgram: simulateProgram,
    renderToolpathCanvas: renderToolpathCanvas
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CGSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
