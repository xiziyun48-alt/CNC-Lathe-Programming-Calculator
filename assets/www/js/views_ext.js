/**
 * Extended Module Views for 车工计算离线版
 * Renders: 圆等分孔, 对角计算, 材料重量, 光洁度, 恒线速, 中心孔, 新版螺纹测量,
 *          多种螺纹编程, 各种槽编程, 圆弧接点编程, 宏程序全集, 2D 刀路模拟
 */
(function (root) {
  'use strict';

  var Ext = root.CGExt;
  var Gen = root.CGGen;
  var ThExt = root.CGThreadExt;
  var GrExt = root.CGGrooveExt;
  var Sim = root.CGSim;
  var SVG = root.CGSchematics;

  function makeViews(ctx) {
    var state = ctx.state;
    var escHtml = ctx.escHtml;
    var fieldHtml = ctx.fieldHtml;
    var bindClearButtons = ctx.bindClearButtons;
    var bindLiveSchematic = ctx.bindLiveSchematic || function () {};
    var showToast = ctx.showToast;
    var copyText = ctx.copyText;
    var saveCncFile = ctx.saveCncFile;
    var shareText = ctx.shareText;
    var openSimWithCode = ctx.openSimWithCode;
    var navigate = ctx.navigate;
    var setPostMode = ctx.setPostMode || function (m) { state.cfg.postMode = m; };
    var setTopbarTitle = ctx.setTopbarTitle;

    function isKndMode() {
      return state.cfg.postMode === 'knd1000tci';
    }
    function activeSysLabel() {
      return isKndMode() ? '凯恩帝 K1000T-Ci' : '广数 GSK980TDc';
    }
    function cncSysSegHtml(id) {
      var knd = isKndMode();
      return (
        '<div class="seg-row" id="' + id + '">' +
        '<button class="seg-btn ' + (!knd ? 'active' : '') + '" data-val="gsk980tdc">广数 980TDc</button>' +
        '<button class="seg-btn ' + (knd ? 'active' : '') + '" data-val="knd1000tci">凯恩帝 K1000T-Ci</button>' +
        '</div>'
      );
    }
    function bindCncSysSeg(id, onSwitch) {
      document.querySelectorAll('#' + id + ' .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          setPostMode(b.getAttribute('data-val'));
          if (onSwitch) onSwitch();
        });
      });
    }

    function subCardGridHtml(list, dataAttr) {
      return '<div class="card-grid">' + list.map(function (m) {
        return (
          '<button class="mod-card" ' + dataAttr + '="' + escHtml(m.id) + '">' +
          '<div class="mod-card-top"><div class="mod-icon ' + (m.ic || 'ic-blue') + '">' + escHtml(m.icon) + '</div>' +
          '<span class="tag ' + (m.tagCls || 'tag-gsk') + '">' + escHtml(m.tag) + '</span></div>' +
          '<div class="mod-title">' + escHtml(m.title) + '</div>' +
          '<div class="mod-desc">' + escHtml(m.desc) + '</div></button>'
        );
      }).join('') + '</div>';
    }

    function visualCardGridHtml(list, dataAttr) {
      return '<div class="visual-card-grid">' + list.map(function (m) {
        return (
          '<button class="visual-card" ' + dataAttr + '="' + escHtml(m.id) + '">' +
          '<div class="visual-thumb">' + m.svg + '</div>' +
          '<div class="visual-card-foot">' +
          '<div class="visual-card-meta">' +
          '<div class="visual-card-title"><span>' + escHtml(m.title) + '</span>' +
          '<span class="tag ' + (m.tagCls || 'tag-gsk') + '">' + escHtml(m.tag) + '</span></div>' +
          '<div class="visual-card-desc">' + escHtml(m.desc) + '</div>' +
          '</div><span class="visual-chevron">›</span></div></button>'
        );
      }).join('') + '</div>';
    }

    function codePanelHtml(prefix, code, progNo) {
      if (!code) return '';
      var fname = (progNo || state.cfg.progNo || 'O0001') + '.CNC';
      return (
        '<div class="panel">' +
        '<div class="section-label" style="margin-top:0"><span>CNC 程序 (' + escHtml(fname) + ')</span><span>' + code.split('\n').length + ' 行</span></div>' +
        '<div class="gcode-box">' + escHtml(code) + '</div>' +
        '<div class="btn-row">' +
        '<button id="' + prefix + '-copy" class="btn btn-amber">复制</button>' +
        '<button id="' + prefix + '-save" class="btn btn-green">导出.CNC</button>' +
        '<button id="' + prefix + '-sim" class="btn btn-primary" style="flex:1.2">▶ 模拟</button>' +
        '</div>' +
        '<div class="btn-row" style="margin-top:8px"><button id="' + prefix + '-share" class="btn btn-secondary full">分享程序文本</button></div>' +
        '</div>'
      );
    }

    function bindCodePanel(prefix, code, title, progNo) {
      if (!code) return;
      var fname = (progNo || state.cfg.progNo || 'O0001') + '.CNC';
      document.getElementById(prefix + '-copy').addEventListener('click', function () { copyText(code); });
      document.getElementById(prefix + '-save').addEventListener('click', function () { saveCncFile(fname, code); });
      document.getElementById(prefix + '-sim').addEventListener('click', function () { openSimWithCode(code); });
      document.getElementById(prefix + '-share').addEventListener('click', function () { shareText(title + ' ' + fname, code); });
    }

    // -----------------------------------------------------------------------
    // 1. 圆等分孔 (Batch 5 Finalized)
    // -----------------------------------------------------------------------
    function renderYdf(main) {
      var y = state.ydf;
      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.circleDiv(y) + '</div>' +
        '<div class="panel">' +
        '<div class="two-col">' +
        fieldHtml('ydf-D', '大圆直径 D', y.D, { unit: 'mm' }) +
        fieldHtml('ydf-n', '等分孔数 N', y.KongShu, { unit: '个', inputmode: 'numeric' }) +
        '</div>' +
        '<div class="two-col">' +
        fieldHtml('ydf-ang', '起始角度', y.QiShi, { unit: '°' }) +
        fieldHtml('ydf-d', '等分孔直径 d', y.d, { unit: 'mm' }) +
        '</div>' +
        '<div class="two-col">' +
        fieldHtml('ydf-X', '圆心 X 坐标', y.X, { unit: 'mm' }) +
        fieldHtml('ydf-Y', '圆心 Y 坐标', y.Y, { unit: 'mm' }) +
        '</div>' +
        '<div class="btn-row">' +
        '<button id="ydf-calc" class="btn btn-primary">计算孔坐标</button>' +
        '<button id="ydf-copy" class="btn btn-amber">复制结果</button>' +
        '</div>' +
        '<div id="ydf-msg"></div>' +
        (y.chengxu ? (
          '<div class="res-grid">' +
          '<div class="res-item accent"><div class="rk">相邻孔距 (弦长)</div><div class="rv">' + escHtml(y.chord) + '</div></div>' +
          '<div class="res-item amber"><div class="rk">孔边距 (孔距-d)</div><div class="rv">' + escHtml(y.edgeDist) + '</div></div>' +
          '<div class="res-item"><div class="rk">单个夹角</div><div class="rv">' + escHtml(y['单个角度']) + '°</div></div>' +
          '<div class="res-item"><div class="rk">首孔坐标 (XX, YY)</div><div class="rv">' + escHtml(y.XX) + ', ' + escHtml(y.YY) + '</div></div>' +
          '</div>' +
          '<div class="section-label"><span>完整输出文本</span></div>' +
          '<div class="gcode-box">' + escHtml(y.chengxu) + '</div>'
        ) : '') +
        '</div>';

      document.getElementById('ydf-calc').addEventListener('click', function () {
        y.D = document.getElementById('ydf-D').value;
        y.KongShu = document.getElementById('ydf-n').value;
        y.QiShi = document.getElementById('ydf-ang').value;
        y.d = document.getElementById('ydf-d').value;
        y.X = document.getElementById('ydf-X').value;
        y.Y = document.getElementById('ydf-Y').value;
        var res = Ext.yuandengfenCalculate(y);
        if (res.messages.length) {
          document.getElementById('ydf-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else {
          Object.assign(y, res.values);
          renderYdf(main);
          showToast('计算完成');
        }
      });
      document.getElementById('ydf-copy').addEventListener('click', function () { copyText(y.chengxu); });
      bindLiveSchematic(main, function () {
        y.D = document.getElementById('ydf-D').value;
        y.KongShu = document.getElementById('ydf-n').value;
        y.QiShi = document.getElementById('ydf-ang').value;
        y.d = document.getElementById('ydf-d').value;
        y.X = document.getElementById('ydf-X').value;
        y.Y = document.getElementById('ydf-Y').value;
        return SVG.circleDiv(y);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 2. 对角计算 (四方 / 六方 / 多边形 + R角 / C角)
    // -----------------------------------------------------------------------
    function renderDuijiao(main) {
      var d = state.duijiao;
      var body = '';
      if (d.type === 'S') {
        body =
          '<div class="hint" style="margin-bottom:8px">四方：高度、宽度、外接直径任填 2 项求第 3 项（可叠加 R 圆角或 C 倒角）。</div>' +
          '<div class="three-col">' +
          fieldHtml('dj-h', '高度 H', d.gaodu) +
          fieldHtml('dj-w', '宽度 W', d.kuandu) +
          fieldHtml('dj-d', '对角直径 Ø', d.zhijing) +
          '</div>' +
          '<div class="two-col">' +
          '<div class="switch-row"><span>带 R 角</span><input id="dj-rxz" type="checkbox" ' + (d.RaXZ ? 'checked' : '') + ' /></div>' +
          '<div class="switch-row"><span>带 C 角</span><input id="dj-cxz" type="checkbox" ' + (d.CaXZ ? 'checked' : '') + ' /></div>' +
          '</div>' +
          (d.RaXZ ? fieldHtml('dj-ra', '圆角半径 R', d.Ra, { unit: 'mm' }) : '') +
          (d.CaXZ ? fieldHtml('dj-ca', '倒角边长 C', d.Ca, { unit: 'mm' }) : '');
      } else if (d.type === 'L') {
        body =
          '<div class="hint" style="margin-bottom:8px">正六方：对边(高度)与对角(宽度)任填一项求解另一项。</div>' +
          '<div class="two-col">' +
          fieldHtml('dj-h', '对边 (高度 S)', d.gaodu, { unit: 'mm' }) +
          fieldHtml('dj-w', '对角 (直径 D)', d.kuandu, { unit: 'mm' }) +
          '</div>' +
          '<div class="switch-row"><span>带 R 圆角</span><input id="dj-rxz" type="checkbox" ' + (d.RaXZ ? 'checked' : '') + ' /></div>' +
          (d.RaXZ ? fieldHtml('dj-ra', '圆角半径 R', d.Ra, { unit: 'mm' }) : '');
      } else {
        body =
          '<div class="hint" style="margin-bottom:8px">正多边形：边数必填，外接大圆 / 内切小圆 / 边长任填一项求解其余两项。</div>' +
          '<div class="two-col">' +
          fieldHtml('dj-n', '边数 n (≥3)', d.bianxing, { inputmode: 'numeric' }) +
          fieldHtml('dj-len', '单边线长 a', d.xianchang, { unit: 'mm' }) +
          '</div>' +
          '<div class="two-col">' +
          fieldHtml('dj-big', '外接大圆 Ø', d.dayuan, { unit: 'mm' }) +
          fieldHtml('dj-sml', '内切小圆 Ø', d.xiaoyuan, { unit: 'mm' }) +
          '</div>';
      }

      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.duijiao(d) + '</div>' +
        '<div class="panel">' +
        '<div class="seg-row" id="dj-seg">' +
        '<button class="seg-btn ' + (d.type === 'S' ? 'active' : '') + '" data-val="S">四方</button>' +
        '<button class="seg-btn ' + (d.type === 'L' ? 'active' : '') + '" data-val="L">六方</button>' +
        '<button class="seg-btn ' + (d.type === 'D' ? 'active' : '') + '" data-val="D">多边形</button>' +
        '</div>' + body +
        '<div class="btn-row">' +
        '<button id="dj-calc" class="btn btn-primary">计算</button>' +
        '<button id="dj-clear" class="btn btn-secondary">清空数值</button>' +
        '</div><div id="dj-msg"></div></div>';

      document.querySelectorAll('#dj-seg .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          d.type = b.getAttribute('data-val');
          renderDuijiao(main);
        });
      });
      var rxz = document.getElementById('dj-rxz');
      if (rxz) rxz.addEventListener('change', function (e) { d.RaXZ = e.target.checked; if (d.RaXZ) d.CaXZ = false; renderDuijiao(main); });
      var cxz = document.getElementById('dj-cxz');
      if (cxz) cxz.addEventListener('change', function (e) { d.CaXZ = e.target.checked; if (d.CaXZ) d.RaXZ = false; renderDuijiao(main); });

      document.getElementById('dj-calc').addEventListener('click', function () {
        if (d.type === 'S') {
          d.gaodu = document.getElementById('dj-h').value.trim();
          d.kuandu = document.getElementById('dj-w').value.trim();
          d.zhijing = document.getElementById('dj-d').value.trim();
          if (document.getElementById('dj-ra')) d.Ra = document.getElementById('dj-ra').value.trim();
          if (document.getElementById('dj-ca')) d.Ca = document.getElementById('dj-ca').value.trim();
        } else if (d.type === 'L') {
          d.gaodu = document.getElementById('dj-h').value.trim();
          d.kuandu = document.getElementById('dj-w').value.trim();
          if (document.getElementById('dj-ra')) d.Ra = document.getElementById('dj-ra').value.trim();
        } else {
          d.bianxing = document.getElementById('dj-n').value.trim();
          d.xianchang = document.getElementById('dj-len').value.trim();
          d.dayuan = document.getElementById('dj-big').value.trim();
          d.xiaoyuan = document.getElementById('dj-sml').value.trim();
        }
        var res = Ext.duijiaoCalculate(d);
        Object.assign(d, res.values);
        renderDuijiao(main);
        if (res.messages.length) {
          document.getElementById('dj-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else showToast('计算完成');
      });
      document.getElementById('dj-clear').addEventListener('click', function () {
        d.gaodu = d.kuandu = d.zhijing = d.xianchang = d.dayuan = d.xiaoyuan = '';
        renderDuijiao(main);
      });
      bindLiveSchematic(main, function () {
        if (d.type === 'S') {
          d.gaodu = document.getElementById('dj-h').value.trim();
          d.kuandu = document.getElementById('dj-w').value.trim();
          d.zhijing = document.getElementById('dj-d').value.trim();
          if (document.getElementById('dj-ra')) d.Ra = document.getElementById('dj-ra').value.trim();
          if (document.getElementById('dj-ca')) d.Ca = document.getElementById('dj-ca').value.trim();
        } else if (d.type === 'L') {
          d.gaodu = document.getElementById('dj-h').value.trim();
          d.kuandu = document.getElementById('dj-w').value.trim();
          if (document.getElementById('dj-ra')) d.Ra = document.getElementById('dj-ra').value.trim();
        } else {
          d.bianxing = document.getElementById('dj-n').value.trim();
          d.xianchang = document.getElementById('dj-len').value.trim();
          d.dayuan = document.getElementById('dj-big').value.trim();
          d.xiaoyuan = document.getElementById('dj-sml').value.trim();
        }
        return SVG.duijiao(d);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 3. 材料重量与价格计算
    // -----------------------------------------------------------------------
    function renderCailiao(main) {
      var c = state.cailiao;
      var shapes = [
        ['B', '棒料'], ['G', '管料'], ['F', '方料'], ['L', '六方'], ['J', '方管'], ['GZG', '工字钢']
      ];
      var matOpts = Ext.MATERIAL_DENSITIES.map(function (m, i) {
        return '<option value="' + i + '" ' + (Number(c.matIdx) === i ? 'selected' : '') + '>' + m.name + (m.density ? (' (' + m.density + ')') : '') + '</option>';
      }).join('');
      var unitOpts = function (sel) {
        return [['1000', 'mm'], ['100', 'cm'], ['1', 'm']].map(function (u) {
          return '<option value="' + u[0] + '" ' + (String(sel) === u[0] ? 'selected' : '') + '>' + u[1] + '</option>';
        }).join('');
      };
      var priceUnits = [['1000', '元/公斤'], ['1', '元/吨'], ['2000', '元/市斤'], ['1000000', '元/克']].map(function (u) {
        return '<option value="' + u[0] + '" ' + (String(c.zhongliangDW) === u[0] ? 'selected' : '') + '>' + u[1] + '</option>';
      }).join('');

      var dimFields = '';
      if (c.type === 'GZG') {
        var ibOpts = Ext.IBEAM_TABLE.map(function (ib, idx) {
          return '<option value="' + idx + '" ' + (Number(c.ibeamIdx) === idx ? 'selected' : '') + '>' + ib[0] + ' (' + ib[1] + ' · ' + ib[2] + 'kg/m)</option>';
        }).join('');
        dimFields = '<div class="field-group"><label><span>工字钢型号 (GB/T 706)</span></label><select id="cl-ib">' + ibOpts + '</select></div>';
      } else {
        var lbl1 = c.type === 'B' || c.type === 'G' ? '外径' : (c.type === 'F' ? '宽度' : (c.type === 'L' ? '对角(任填)' : '高度'));
        var lbl2 = c.type === 'G' ? '内孔径' : (c.type === 'F' ? '高度' : (c.type === 'L' ? '对边(任填)' : '宽度'));
        dimFields +=
          '<div class="two-col">' +
          '<div class="field-group"><label><span>材料选择</span></label><select id="cl-mat">' + matOpts + '</select></div>' +
          fieldHtml('cl-rho', '密度 (g/cm³)', c.midu) +
          '</div>' +
          '<div class="two-col">' +
          fieldHtml('cl-s1', lbl1, c.shu1) +
          '<div class="field-group"><label><span>单位</span></label><select id="cl-u1">' + unitOpts(c.shu1DW) + '</select></div>' +
          '</div>';
        if (c.type !== 'B') {
          dimFields +=
            '<div class="two-col">' +
            fieldHtml('cl-s2', lbl2, c.shu2) +
            '<div class="field-group"><label><span>单位</span></label><select id="cl-u2">' + unitOpts(c.shu2DW) + '</select></div>' +
            '</div>';
        }
        if (c.type === 'J') {
          dimFields +=
            '<div class="two-col">' +
            fieldHtml('cl-s6', '壁厚', c.shu6) +
            '<div class="field-group"><label><span>单位</span></label><select id="cl-u6">' + unitOpts(c.shu6DW) + '</select></div>' +
            '</div>';
        }
      }

      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.materialSection(c) + '</div>' +
        '<div class="panel">' +
        '<div class="seg-wrap" id="cl-shapes">' +
        shapes.map(function (s) {
          return '<button class="chip-btn ' + (c.type === s[0] ? 'active' : '') + '" data-val="' + s[0] + '">' + s[1] + '</button>';
        }).join('') + '</div>' +
        dimFields +
        '<div class="two-col">' +
        fieldHtml('cl-len', '长度 L', c.long) +
        '<div class="field-group"><label><span>长度单位</span></label><select id="cl-u3">' + unitOpts(c.shu3DW) + '</select></div>' +
        '</div>' +
        '<div class="three-col">' +
        fieldHtml('cl-qty', '件数', c.qty, { inputmode: 'numeric' }) +
        fieldHtml('cl-price', '单价', c.jiage) +
        '<div class="field-group"><label><span>计价单位</span></label><select id="cl-pu">' + priceUnits + '</select></div>' +
        '</div>' +
        '<div class="btn-row"><button id="cl-calc" class="btn btn-primary">计算重量与价格</button></div>' +
        '<div id="cl-msg"></div>' +
        (c.weightKg !== undefined ? (
          '<div class="res-grid">' +
          '<div class="res-item accent"><div class="rk">单件重量</div><div class="rv">' + escHtml(c.weightKg) + ' kg</div></div>' +
          '<div class="res-item amber"><div class="rk">总重量 (' + escHtml(c.qty) + '件)</div><div class="rv">' + escHtml(c.totalKg) + ' kg</div></div>' +
          '<div class="res-item"><div class="rk">总金额</div><div class="rv">¥ ' + escHtml(c.totalPrice) + '</div></div>' +
          '<div class="res-item"><div class="rk">米重 / 规格</div><div class="rv" style="font-size:13.5px">' + escHtml(c.specText || (c.kgPerM + ' kg/m')) + '</div></div>' +
          '</div>'
        ) : '') +
        '</div>';

      document.querySelectorAll('#cl-shapes .chip-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          c.type = b.getAttribute('data-val');
          c.weightKg = undefined; c.specText = undefined;
          renderCailiao(main);
        });
      });
      var matEl = document.getElementById('cl-mat');
      if (matEl) matEl.addEventListener('change', function (e) {
        c.matIdx = Number(e.target.value);
        var m = Ext.MATERIAL_DENSITIES[c.matIdx];
        if (m && m.density > 0) c.midu = m.density;
        renderCailiao(main);
      });
      document.getElementById('cl-calc').addEventListener('click', function () {
        if (c.type === 'GZG') {
          c.ibeamIdx = Number(document.getElementById('cl-ib').value);
        } else {
          c.midu = document.getElementById('cl-rho').value.trim();
          c.shu1 = document.getElementById('cl-s1').value.trim();
          c.shu1DW = Number(document.getElementById('cl-u1').value);
          if (document.getElementById('cl-s2')) {
            c.shu2 = document.getElementById('cl-s2').value.trim();
            c.shu2DW = Number(document.getElementById('cl-u2').value);
          }
          if (document.getElementById('cl-s6')) {
            c.shu6 = document.getElementById('cl-s6').value.trim();
            c.shu6DW = Number(document.getElementById('cl-u6').value);
          }
        }
        c.long = document.getElementById('cl-len').value.trim();
        c.shu3DW = Number(document.getElementById('cl-u3').value);
        c.qty = document.getElementById('cl-qty').value.trim() || '1';
        c.jiage = document.getElementById('cl-price').value.trim() || '0';
        c.zhongliangDW = Number(document.getElementById('cl-pu').value);
        var res = Ext.cailiaoCalculate(c);
        if (res.messages.length) {
          document.getElementById('cl-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else {
          Object.assign(c, res.values);
          renderCailiao(main);
          showToast('计算完成');
        }
      });
      bindLiveSchematic(main, function () {
        if (document.getElementById('cl-s1')) c.shu1 = document.getElementById('cl-s1').value.trim();
        if (document.getElementById('cl-s2')) c.shu2 = document.getElementById('cl-s2').value.trim();
        if (document.getElementById('cl-s6')) c.shu6 = document.getElementById('cl-s6').value.trim();
        if (document.getElementById('cl-len')) c.long = document.getElementById('cl-len').value.trim();
        return SVG.materialSection(c);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 4. 光洁度计算
    // -----------------------------------------------------------------------
    function renderGuangjiedu(main) {
      var g = state.guangjiedu;
      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.roughness(g) + '</div>' +
        '<div class="panel">' +
        '<div class="alert alert-warn" style="margin-top:0;margin-bottom:10px">理论车削粗糙度公式：Ra ≈ f² / (32·R) × 1000 μm，Rz = f² / (8·R) × 1000 μm。三项任填两项求第三项，实际加工受材料与刀片影响。</div>' +
        fieldHtml('gj-f', '走刀速度 f (每转进给)', g.sudu, { unit: 'mm/r' }) +
        fieldHtml('gj-r', '刀尖圆弧半径 R', g.tip, { unit: 'mm' }) +
        fieldHtml('gj-ra', '表面粗糙度 Ra', g.B3, { unit: 'μm' }) +
        '<div class="btn-row">' +
        '<button id="gj-calc" class="btn btn-primary">计算</button>' +
        '<button id="gj-clear" class="btn btn-secondary">清空</button>' +
        '</div><div id="gj-msg"></div>' +
        (g.Rz ? ('<div class="res-grid"><div class="res-item accent"><div class="rk">理论 Ra</div><div class="rv">' + escHtml(g.B3) + ' μm</div></div>' +
          '<div class="res-item amber"><div class="rk">理论 Rz (峰谷)</div><div class="rv">' + escHtml(g.Rz) + ' μm</div></div></div>') : '') +
        '</div>';

      document.getElementById('gj-calc').addEventListener('click', function () {
        g.sudu = document.getElementById('gj-f').value.trim();
        g.tip = document.getElementById('gj-r').value.trim();
        g.B3 = document.getElementById('gj-ra').value.trim();
        var res = Ext.guangjieduCalculate(g);
        if (res.messages.length) {
          document.getElementById('gj-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else {
          Object.assign(g, res.values);
          renderGuangjiedu(main);
          showToast('计算完成');
        }
      });
      document.getElementById('gj-clear').addEventListener('click', function () { g.sudu = g.tip = g.B3 = g.Rz = ''; renderGuangjiedu(main); });
      bindLiveSchematic(main, function () {
        g.sudu = document.getElementById('gj-f').value.trim();
        g.tip = document.getElementById('gj-r').value.trim();
        g.B3 = document.getElementById('gj-ra').value.trim();
        return SVG.roughness(g);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 5. 恒线速计算
    // -----------------------------------------------------------------------
    function renderHengxiansu(main) {
      var h = state.hengxiansu;
      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.cssSpeed(h) + '</div>' +
        '<div class="panel">' +
        '<div class="alert alert-warn" style="margin-top:0;margin-bottom:10px">Vc = π × D × n ÷ 1000 (m/min)。注意机床主轴极限转速，使用 G96 前必须用 G50 S_ 限速！</div>' +
        '<div class="two-col">' +
        fieldHtml('hx-n', '主轴转速 n', h.zhuan, { unit: 'r/min' }) +
        fieldHtml('hx-d', '工件直径 D', h.large, { unit: 'mm' }) +
        '</div>' +
        '<div class="two-col">' +
        fieldHtml('hx-v', '切削线速度 Vc', h.xian, { unit: 'm/min' }) +
        fieldHtml('hx-lim', 'G50 最高限速', h.maxRpm, { unit: 'r/min', inputmode: 'numeric' }) +
        '</div>' +
        '<div class="btn-row">' +
        '<button id="hx-calc" class="btn btn-primary">计算</button>' +
        '<button id="hx-clear" class="btn btn-secondary">清空三项</button>' +
        '</div><div id="hx-msg"></div>' +
        (h.gskCode ? (
          '<div class="section-label"><span>' + activeSysLabel() + ' 恒线速代码</span></div>' +
          '<div class="gcode-box">' + escHtml(h.gskCode) + '</div>' +
          '<div class="btn-row"><button id="hx-copy" class="btn btn-amber full">复制 G50/G96 代码</button></div>'
        ) : '') +
        '</div>';

      document.getElementById('hx-calc').addEventListener('click', function () {
        h.zhuan = document.getElementById('hx-n').value.trim();
        h.large = document.getElementById('hx-d').value.trim();
        h.xian = document.getElementById('hx-v').value.trim();
        h.maxRpm = document.getElementById('hx-lim').value.trim() || '2000';
        var res = Ext.hengxiansuCalculate(h);
        if (res.messages.length) {
          document.getElementById('hx-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else {
          Object.assign(h, res.values);
          renderHengxiansu(main);
          showToast('计算完成');
        }
      });
      document.getElementById('hx-clear').addEventListener('click', function () { h.zhuan = h.large = h.xian = h.gskCode = ''; renderHengxiansu(main); });
      if (h.gskCode) document.getElementById('hx-copy').addEventListener('click', function () { copyText(h.gskCode); });
      bindLiveSchematic(main, function () {
        h.zhuan = document.getElementById('hx-n').value.trim();
        h.large = document.getElementById('hx-d').value.trim();
        h.xian = document.getElementById('hx-v').value.trim();
        h.maxRpm = document.getElementById('hx-lim').value.trim() || '2000';
        return SVG.cssSpeed(h);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 6. 中心孔样式 (GB/T 145 A/B/C/R — Verbatim APK Data)
    // -----------------------------------------------------------------------
    function renderZxk(main) {
      var tab = state.zxkTab || 'A';
      var tbl = Ext.ZHONGXINKONG_DATA[tab];
      var th = tbl.cols.map(function (c) { return '<th>' + escHtml(c) + '</th>'; }).join('');
      var trs = tbl.rows.map(function (r) {
        return '<tr>' + r.map(function (cell) { return '<td>' + escHtml(cell) + '</td>'; }).join('') + '</tr>';
      }).join('');
      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.centerHole(tab) + '</div>' +
        '<div class="panel">' +
        '<div class="seg-row" id="zxk-seg">' +
        ['A', 'B', 'C', 'R'].map(function (k) {
          return '<button class="seg-btn ' + (tab === k ? 'active' : '') + '" data-val="' + k + '">' + k + ' 型</button>';
        }).join('') + '</div>' +
        '<div class="section-label" style="margin-top:4px"><span>' + escHtml(tbl.title) + '</span><span>单位 mm</span></div>' +
        '<table class="data-table"><thead><tr>' + th + '</tr></thead><tbody>' + trs + '</tbody></table>' +
        '<div class="hint" style="margin-top:10px;white-space:pre-line">' + escHtml(Ext.ZHONGXINKONG_DATA.note) + '</div>' +
        '</div>';

      document.querySelectorAll('#zxk-seg .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          state.zxkTab = b.getAttribute('data-val');
          renderZxk(main);
        });
      });
    }

    // -----------------------------------------------------------------------
    // 7. 多种螺纹编程 — 二级卡片面板 + 三级独立参数页（无顶部切换杂乱菜单）
    // -----------------------------------------------------------------------
    var THREAD_STD_CARDS = [
      { id: 'std:G', title: '英制直螺纹 G', desc: '55° 管螺纹 · 13 规格快选', icon: 'G', ic: 'ic-blue', tag: 'G78/G76' },
      { id: 'std:ZG', title: '英制锥螺纹 ZG', desc: '55° · 1:16 锥度 R 自动算', icon: 'ZG', ic: 'ic-blue', tag: '1:16锥' },
      { id: 'std:UN', title: '美制直螺纹 UN', desc: '60° UNC/UNF · 14 规格快选', icon: 'UN', ic: 'ic-blue', tag: 'G78/G76' },
      { id: 'std:NPT', title: '美制锥螺纹 NPT', desc: '60° 管锥 · 1:16 锥度 R', icon: 'PT', ic: 'ic-blue', tag: '1:16锥' },
      { id: 'std:NPTF', title: '干密封 NPTF', desc: 'ASME B1.20.3 · 12 档规格', icon: 'NF', ic: 'ic-green', tag: '干密封' },
      { id: 'std:TR', title: '公制梯形 Tr', desc: '30° GB/T 5796 · G78/借刀宏', icon: 'Tr', ic: 'ic-amber', tag: '30°梯形' },
      { id: 'std:ACME', title: '艾克母 ACME', desc: '29° 美制梯形 · 13 规格/非标', icon: 'AC', ic: 'ic-amber', tag: '29°梯形' },
      { id: 'std:STUB_ACME', title: '矮牙 STUB-ACME', desc: '29° 矮牙 0.3P+ac · 借刀宏', icon: 'ST', ic: 'ic-amber', tag: '矮牙梯形' },
      { id: 'std:ZA', title: '公制蜗杆 ZA', desc: '40° 模数 m · B类宏左右借刀', icon: 'ZA', ic: 'ic-purple', tag: '模数蜗杆' },
      { id: 'std:API_DRILL', title: '石油钻杆 API', desc: 'NC/REG/FH/IF 20规格 · 1:6/1:4', icon: 'NC', ic: 'ic-pink', tag: 'API 7-2' }
    ];
    var THREAD_SP_CARDS = [
      { id: 'sp:CONCAVE_ARC', title: '凹圆弧螺纹', desc: '球刀圆心对刀 · 角度分层宏', icon: '◡', ic: 'ic-purple', tag: 'B类宏' },
      { id: 'sp:CONVEX_ARC', title: '凸圆弧螺纹', desc: '包络凸圆弧牙顶 · 分层宏', icon: '◠', ic: 'ic-purple', tag: 'B类宏' },
      { id: 'sp:CONCAVE_CONVEX', title: '凹凸圆弧螺纹', desc: 'DIN 405 波形圆弧牙型宏', icon: '∿', ic: 'ic-purple', tag: 'B类宏' },
      { id: 'sp:ARC_BUTTRESS', title: '圆弧锯齿螺纹', desc: '非对称 3°/30° 锯齿 + 牙底 R', icon: '◿', ic: 'ic-amber', tag: '非对称' },
      { id: 'sp:FILLET_ANGLE', title: '带 R 角斜牙螺纹', desc: '自定义左右角 + 牙底圆角 R', icon: '∠R', ic: 'ic-amber', tag: '带R角' },
      { id: 'sp:RECT_FILLET', title: '带 R 角矩形螺纹', desc: '矩形槽分层借刀 + 底角收窄', icon: '⊔R', ic: 'ic-amber', tag: '矩形R' },
      { id: 'sp:CHAMFER_THREAD', title: '带倒角螺纹', desc: 'G78 主体 + 牙顶双侧倒角修光', icon: '⌳', ic: 'ic-green', tag: 'G78+C角' },
      { id: 'sp:CUSTOM_ANGLE', title: '任意角度螺纹', desc: '任意非标左右牙侧角 · 反螺纹', icon: '∠', ic: 'ic-blue', tag: '任意角' }
    ];
    var THREAD_UNIV_CARDS = [
      { id: 'univ:LEFTRIGHT', title: '独立左右借刀', desc: '封闭/反螺纹 · 广数 B/A 类宏', icon: '⇄', ic: 'ic-green', tag: 'B/A双宏' },
      { id: 'univ:LAYERED', title: '螺纹分层车削', desc: '每层全宽步进 · 减小切削阻力', icon: '≡', ic: 'ic-green', tag: 'B类分层' },
      { id: 'univ:SYNTEC', title: '新代 SYNTEC 宏', desc: '新代系统左右借刀螺纹宏', icon: 'SY', ic: 'ic-blue', tag: '他系统' },
      { id: 'univ:LNC', title: '宝元 LNC 宏', desc: '宝元系统左右借刀螺纹宏', icon: 'LN', ic: 'ic-blue', tag: '他系统' },
      { id: 'univ:SIEMENS', title: '西门子 808D/828D', desc: 'R 参数 + G33 + WHILE 循环', icon: 'SM', ic: 'ic-pink', tag: '西门子' }
    ];
    var ALL_THREAD_CARDS = THREAD_STD_CARDS.concat(THREAD_SP_CARDS, THREAD_UNIV_CARDS);

    function threadPreviewSvg(rawId) {
      var parts = rawId.split(':'), cat = parts[0], val = parts[1];
      if (cat === 'std') {
        var sample = { tab: 'std', kind: val, wn: 'W', large: '40', tpi: '14', pitch: '6', module: '5', long: '30', leadIn: '4', toolWidth: '1.5', taperRatio: '6' };
        if (val === 'G' || val === 'ZG') { sample.large = '20.955'; sample.long = '25'; }
        else if (val === 'NPT' || val === 'NPTF') { sample.large = '21.223'; sample.long = '18'; }
        else if (val === 'UN') { sample.large = '12.7'; sample.tpi = '13'; }
        else if (val === 'ACME' || val === 'STUB_ACME') { sample.large = '25.4'; sample.tpi = '5'; }
        else if (val === 'ZA') { sample.large = '50'; sample.module = '5'; }
        else if (val === 'API_DRILL') { sample.large = '99.8'; sample.tpi = '4'; sample.long = '101.6'; }
        return SVG.xThread(sample);
      }
      if (cat === 'sp') {
        return SVG.xThread({
          tab: 'special', spKind: val, wn: 'W', spD: '40', spP: '6', spDepth: '2.0',
          spR: '2.5', spToolR: '1.0', spLong: '40',
          spAngL: val === 'ARC_BUTTRESS' ? '3' : (val === 'CHAMFER_THREAD' ? '30' : '15'),
          spAngR: val === 'ARC_BUTTRESS' ? '30' : '15',
          spBotW: '2.0', spToolW: '1.5', spChamfer: '1.0'
        });
      }
      return SVG.xThread({
        tab: 'univ', uMode: val, wn: 'W', uD: '40', ud: '33.5', uP: '6', uAng: '30',
        uBotW: '2.0', uToolW: '1.5', uZStart: '5', uZEnd: '-45', uClosed: false, uReverse: false
      });
    }

    function renderXThreadMenu(main) {
      var withSvg = function (arr) {
        return arr.map(function (c) { return Object.assign({}, c, { svg: threadPreviewSvg(c.id) }); });
      };
      main.innerHTML =
        '<div class="section-label" style="margin-top:4px"><span>标准螺纹（国标 / 英标 / 美标 / API）</span><span>' + THREAD_STD_CARDS.length + ' 项</span></div>' +
        visualCardGridHtml(withSvg(THREAD_STD_CARDS), 'data-th-id') +
        '<div class="section-label"><span>圆弧与异形牙型螺纹</span><span>' + THREAD_SP_CARDS.length + ' 项</span></div>' +
        visualCardGridHtml(withSvg(THREAD_SP_CARDS), 'data-th-id') +
        '<div class="section-label"><span>通用借刀 / 分层 / 其他数控系统</span><span>' + THREAD_UNIV_CARDS.length + ' 项</span></div>' +
        visualCardGridHtml(withSvg(THREAD_UNIV_CARDS), 'data-th-id');

      main.querySelectorAll('[data-th-id]').forEach(function (card) {
        card.addEventListener('click', function () {
          var raw = card.getAttribute('data-th-id');
          var parts = raw.split(':');
          var cat = parts[0], val = parts[1];
          var meta = ALL_THREAD_CARDS.find(function (c) { return c.id === raw; });
          var x = state.xthread;
          x.specialPage = '';
          x.code = '';
          x.spSummary = null;
          if (cat === 'std') {
            x.tab = 'std'; x.kind = val;
            if (val === 'G' || val === 'ZG') { x.large = '20.955'; x.tpi = '14'; x.long = '25'; }
            else if (val === 'NPT' || val === 'NPTF') { x.large = '21.223'; x.tpi = '14'; x.long = '18'; }
            else if (val === 'UN') { x.large = '12.7'; x.tpi = '13'; x.long = '25'; }
            else if (val === 'TR') { x.large = '40'; x.pitch = '6'; x.long = '40'; }
            else if (val === 'ACME' || val === 'STUB_ACME') { x.large = '25.4'; x.tpi = '5'; x.long = '40'; }
            else if (val === 'ZA') { x.large = '50'; x.module = '5'; x.long = '50'; x.method = 'MACRO'; }
            else if (val === 'API_DRILL') { x.large = '99.8'; x.tpi = '4'; x.taperRatio = '6'; x.toothH = '3.095'; x.long = '101.6'; }
          } else if (cat === 'sp') {
            x.tab = 'special'; x.spKind = val;
            if (val === 'ARC_BUTTRESS') { x.spAngL = '3'; x.spAngR = '30'; x.spR = '0.8'; }
            else if (val === 'CHAMFER_THREAD') { x.spAngL = '30'; x.spChamfer = '1.0'; }
            else if (val === 'FILLET_ANGLE' || val === 'CUSTOM_ANGLE') { x.spAngL = '15'; x.spAngR = '15'; }
          } else {
            x.tab = 'univ'; x.uMode = val;
          }
          x.detailTitle = meta ? meta.title : '螺纹编程';
          navigate('xthread_detail', { title: x.detailTitle });
        });
      });
    }

    function renderXThreadDetail(main) {
      var x = state.xthread;
      var tab = x.tab || 'std';
      if (x.detailTitle && setTopbarTitle) setTopbarTitle(x.detailTitle);

      if (tab === 'std') {
        var specList = null;
        if (x.kind === 'G' || x.kind === 'ZG') specList = Gen.BSW_G_SPECS;
        else if (x.kind === 'NPT') specList = Gen.NPT_SPECS;
        else if (x.kind === 'NPTF') specList = ThExt.NPTF_SPECS;
        else if (x.kind === 'UN') specList = Gen.UN_SPECS;
        else if (x.kind === 'ACME') specList = Gen.ACME_SPECS;
        else if (x.kind === 'STUB_ACME') specList = ThExt.STUB_ACME_SPECS;
        else if (x.kind === 'API_DRILL') specList = ThExt.API_DRILL_SPECS;

        var specHtml = '';
        if (specList) {
          specHtml = '<div class="field-group"><label><span>标准规格快速代入</span></label><select id="xt-spec"><option value="">-- 选择标准规格 --</option>' +
            specList.map(function (s, i) {
              var extra = x.kind === 'API_DRILL' ? ('基面中径Ø' + s[1] + ', ' + s[2] + '牙, 1:' + (s[3] === 3 ? 4 : 6)) : ('Ø' + s[1] + ', ' + s[2] + '牙/吋');
              return '<option value="' + i + '">' + s[0] + ' (' + extra + ')</option>';
            }).join('') + '</select></div>';
        }

        var pitchField = x.kind === 'TR'
          ? fieldHtml('xt-pitch', '螺距 P', x.pitch, { unit: 'mm' })
          : (x.kind === 'ZA'
            ? fieldHtml('xt-mod', '模数 m', x.module, { unit: 'mm' })
            : fieldHtml('xt-tpi', '每英寸牙数', x.tpi, { unit: '牙/吋' }));

        var apiExtraHtml = x.kind === 'API_DRILL' ? (
          '<div class="two-col">' +
          fieldHtml('xt-tr', '锥度比 1:N (6或4)', x.taperRatio, { inputmode: 'numeric' }) +
          fieldHtml('xt-th', '标准牙高 h', x.toothH, { unit: 'mm' }) +
          '</div>'
        ) : '';

        var g = ThExt.computeFullThreadGeom(x);
        var showMacro = (['TR', 'ACME', 'STUB_ACME', 'ZA', 'API_DRILL'].indexOf(x.kind) !== -1);
        if (!showMacro && x.method === 'MACRO') x.method = 'G78';
        var kndStd = isKndMode();

        main.innerHTML =
          '<div class="schematic-wrap">' + SVG.xThread(x) + '</div>' +
          '<div class="panel">' +
          cncSysSegHtml('xt-sys') +
          '<div class="seg-row" id="xt-wn">' +
          '<button class="seg-btn ' + (x.wn === 'W' ? 'active' : '') + '" data-val="W">外螺纹</button>' +
          '<button class="seg-btn ' + (x.wn === 'N' ? 'active' : '') + '" data-val="N">内螺纹</button>' +
          '</div>' +
          '<div class="seg-row" id="xt-method">' +
          '<button class="seg-btn ' + (x.method === 'G78' ? 'active' : '') + '" data-val="G78">' + (kndStd ? '凯恩帝 G76 E01' : '广数 G78') + '</button>' +
          '<button class="seg-btn ' + (x.method === 'G76' ? 'active' : '') + '" data-val="G76">G76 复合</button>' +
          (showMacro ? '<button class="seg-btn ' + (x.method === 'MACRO' ? 'active' : '') + '" data-val="MACRO">B类宏左右借刀</button>' : '') +
          '</div>' +
          specHtml +
          '<div class="two-col">' +
          fieldHtml('xt-D', x.kind === 'ZA' ? '齿顶圆大径 da' : (x.kind === 'API_DRILL' ? '大端大径 D' : '公称大径 D'), x.large, { unit: 'mm' }) +
          pitchField +
          '</div>' + apiExtraHtml +
          '<div class="three-col">' +
          fieldHtml('xt-L', '螺纹长 Z', x.long, { unit: 'mm' }) +
          fieldHtml('xt-cut', '首刀深', x.firstCut, { unit: 'mm' }) +
          fieldHtml('xt-st', '头数', x.starts, { inputmode: 'numeric' }) +
          '</div>' +
          '<div class="two-col">' +
          fieldHtml('xt-rpm', '主轴转速', x.rpm, { unit: 'r/min', inputmode: 'numeric' }) +
          (showMacro ? fieldHtml('xt-tw', '刀宽 (借刀用)', x.toolWidth, { unit: 'mm' }) : fieldHtml('xt-li', '引入长度', x.leadIn, { unit: 'mm' })) +
          '</div>' +
          '<div class="res-grid">' +
          '<div class="res-item accent"><div class="rk">牙型角 / 导程</div><div class="rv">' + g.angle + '° / ' + g.lead + '</div></div>' +
          '<div class="res-item amber"><div class="rk">理论牙高 h</div><div class="rv">' + g.h + ' mm</div></div>' +
          '<div class="res-item"><div class="rk">中径 d2</div><div class="rv">' + g.d2 + '</div></div>' +
          '<div class="res-item"><div class="rk">小径 d1' + (Number(g.taperR) ? ' / 锥度R' : '') + '</div><div class="rv">' + g.d1 + (Number(g.taperR) ? (' / ' + g.taperR) : '') + '</div></div>' +
          '</div>' +
          (g.extraInfo ? ('<div class="hint" style="margin-top:6px">' + escHtml(g.extraInfo) + '</div>') : '') +
          '<div class="btn-row"><button id="xt-gen" class="btn btn-primary">生成 ' + activeSysLabel() + ' 程序</button></div>' +
          '<div id="xt-msg"></div></div>' +
          codePanelHtml('xt', x.code);

        function syncXT() {
          x.large = document.getElementById('xt-D').value.trim();
          if (document.getElementById('xt-pitch')) x.pitch = document.getElementById('xt-pitch').value.trim();
          if (document.getElementById('xt-mod')) x.module = document.getElementById('xt-mod').value.trim();
          if (document.getElementById('xt-tpi')) x.tpi = document.getElementById('xt-tpi').value.trim();
          if (document.getElementById('xt-tr')) x.taperRatio = document.getElementById('xt-tr').value.trim();
          if (document.getElementById('xt-th')) x.toothH = document.getElementById('xt-th').value.trim();
          x.long = document.getElementById('xt-L').value.trim();
          x.firstCut = document.getElementById('xt-cut').value.trim();
          x.starts = document.getElementById('xt-st').value.trim() || '1';
          x.rpm = document.getElementById('xt-rpm').value.trim() || '350';
          if (document.getElementById('xt-tw')) x.toolWidth = document.getElementById('xt-tw').value.trim();
          if (document.getElementById('xt-li')) x.leadIn = document.getElementById('xt-li').value.trim();
        }
        bindCncSysSeg('xt-sys', function () {
          syncXT();
          if (x.code) x.code = ThExt.genExtendedStandardThread(x, state.cfg).code || '';
          renderXThreadDetail(main);
        });
        document.querySelectorAll('#xt-wn .seg-btn').forEach(function (b) {
          b.addEventListener('click', function () { syncXT(); x.wn = b.getAttribute('data-val'); renderXThreadDetail(main); });
        });
        document.querySelectorAll('#xt-method .seg-btn').forEach(function (b) {
          b.addEventListener('click', function () { syncXT(); x.method = b.getAttribute('data-val'); renderXThreadDetail(main); });
        });
        var spSel = document.getElementById('xt-spec');
        if (spSel && specList) spSel.addEventListener('change', function () {
          if (spSel.value !== '') {
            var row = specList[Number(spSel.value)];
            if (x.kind === 'API_DRILL') {
              x.large = String(Number((row[1] + row[5]).toFixed(3)));
              x.tpi = String(row[2]);
              x.taperRatio = row[3] === 3 ? '4' : '6';
              x.long = String(row[4]);
              x.toothH = String(row[5]);
            } else {
              x.large = String(row[1]); x.tpi = String(row[2]);
              if (x.kind === 'NPTF' && row[3]) x.long = String(row[3]);
            }
            renderXThreadDetail(main);
          }
        });
        document.getElementById('xt-gen').addEventListener('click', function () {
          syncXT();
          var res = ThExt.genExtendedStandardThread(x, state.cfg);
          x.code = res.code;
          renderXThreadDetail(main);
          if (res.messages.length) document.getElementById('xt-msg').innerHTML = '<div class="alert alert-warn">' + escHtml(res.messages.join('；')) + '</div>';
          else showToast('程序生成成功');
        });
      } else if (tab === 'special') {
        var sk = x.spKind || 'CONCAVE_ARC';
        var isArcBall = (sk === 'CONCAVE_ARC' || sk === 'CONVEX_ARC' || sk === 'CONCAVE_CONVEX');
        var isAngled = (sk === 'ARC_BUTTRESS' || sk === 'FILLET_ANGLE' || sk === 'CUSTOM_ANGLE');

        var spFields =
          '<div class="three-col">' +
          fieldHtml('sp-D', '公称大径 D', x.spD, { unit: 'mm' }) +
          fieldHtml('sp-P', '螺距 P', x.spP, { unit: 'mm' }) +
          fieldHtml('sp-L', '螺纹长 Z', x.spLong, { unit: 'mm' }) +
          '</div>' +
          '<div class="three-col">' +
          fieldHtml('sp-dep', '牙深 h', x.spDepth, { unit: 'mm' }) +
          fieldHtml('sp-st', '每层进刀', x.spStep, { unit: 'mm' }) +
          fieldHtml('sp-rpm', '转速 S', x.rpm, { inputmode: 'numeric' }) +
          '</div>';

        if (isArcBall) {
          spFields +=
            '<div class="three-col">' +
            fieldHtml('sp-R', '牙型圆弧 R', x.spR, { unit: 'mm' }) +
            fieldHtml('sp-tr', '球刀半径 r', x.spToolR, { unit: 'mm' }) +
            fieldHtml('sp-as', '角度步距°', x.spAngleStep, { unit: '°' }) +
            '</div>';
        } else if (isAngled) {
          spFields +=
            '<div class="three-col">' +
            fieldHtml('sp-al', '左牙侧角', x.spAngL, { unit: '°' }) +
            fieldHtml('sp-ar', '右牙侧角', x.spAngR, { unit: '°' }) +
            fieldHtml('sp-bw', '牙底宽', x.spBotW, { unit: 'mm' }) +
            '</div>' +
            '<div class="two-col">' +
            fieldHtml('sp-tw', '切刀宽度', x.spToolW, { unit: 'mm' }) +
            (sk !== 'CUSTOM_ANGLE' ? fieldHtml('sp-R', '牙底圆角 R', x.spR, { unit: 'mm' }) : fieldHtml('sp-sts', '头数', x.starts, { inputmode: 'numeric' })) +
            '</div>';
        } else if (sk === 'RECT_FILLET') {
          spFields +=
            '<div class="three-col">' +
            fieldHtml('sp-bw', '牙槽宽度', x.spBotW, { unit: 'mm' }) +
            fieldHtml('sp-tw', '切刀宽度', x.spToolW, { unit: 'mm' }) +
            fieldHtml('sp-R', '底角圆弧 R', x.spR, { unit: 'mm' }) +
            '</div>';
        } else {
          spFields +=
            '<div class="two-col">' +
            fieldHtml('sp-ch', '牙顶倒角 C', x.spChamfer, { unit: 'mm' }) +
            fieldHtml('sp-al', '半牙型角°', x.spAngL, { unit: '°' }) +
            '</div>';
        }

        main.innerHTML =
          '<div class="schematic-wrap">' + SVG.xThread(x) + '</div>' +
          '<div class="panel">' +
          cncSysSegHtml('sp-sys') +
          '<div class="seg-row" id="xt-wn">' +
          '<button class="seg-btn ' + (x.wn === 'W' ? 'active' : '') + '" data-val="W">外螺纹</button>' +
          '<button class="seg-btn ' + (x.wn === 'N' ? 'active' : '') + '" data-val="N">内螺纹</button>' +
          '</div>' + spFields +
          '<div class="switch-row"><span>反螺纹 / 左旋（从 -Z 向 +Z 车削）</span><input id="sp-rev" type="checkbox" ' + (x.spReverse ? 'checked' : '') + ' /></div>' +
          (x.spSummary ? ('<div class="hint" style="margin:6px 0">' + escHtml(x.spSummary.info) + '</div>') : '') +
          '<div class="btn-row"><button id="sp-gen" class="btn btn-primary">生成 ' + activeSysLabel() + ' 异形螺纹宏</button></div>' +
          '<div id="xt-msg"></div></div>' +
          codePanelHtml('xt', x.code);

        bindCncSysSeg('sp-sys', function () { x.code = ''; renderXThreadDetail(main); });
        document.querySelectorAll('#xt-wn .seg-btn').forEach(function (b) {
          b.addEventListener('click', function () { x.wn = b.getAttribute('data-val'); renderXThreadDetail(main); });
        });
        document.getElementById('sp-rev').addEventListener('change', function (e) { x.spReverse = e.target.checked; });
        document.getElementById('sp-gen').addEventListener('click', function () {
          x.spD = document.getElementById('sp-D').value.trim();
          x.spP = document.getElementById('sp-P').value.trim();
          x.spLong = document.getElementById('sp-L').value.trim();
          x.spDepth = document.getElementById('sp-dep').value.trim();
          x.spStep = document.getElementById('sp-st').value.trim();
          x.rpm = document.getElementById('sp-rpm').value.trim() || '300';
          if (document.getElementById('sp-R')) x.spR = document.getElementById('sp-R').value.trim();
          if (document.getElementById('sp-tr')) x.spToolR = document.getElementById('sp-tr').value.trim();
          if (document.getElementById('sp-as')) x.spAngleStep = document.getElementById('sp-as').value.trim();
          if (document.getElementById('sp-al')) x.spAngL = document.getElementById('sp-al').value.trim();
          if (document.getElementById('sp-ar')) x.spAngR = document.getElementById('sp-ar').value.trim();
          if (document.getElementById('sp-bw')) x.spBotW = document.getElementById('sp-bw').value.trim();
          if (document.getElementById('sp-tw')) x.spToolW = document.getElementById('sp-tw').value.trim();
          if (document.getElementById('sp-ch')) x.spChamfer = document.getElementById('sp-ch').value.trim();
          if (document.getElementById('sp-sts')) x.starts = document.getElementById('sp-sts').value.trim() || '1';
          var res = ThExt.genSpecialThread({
            kind: x.spKind, wn: x.wn, large: x.spD, pitch: x.spP, starts: x.starts, long: x.spLong,
            depth: x.spDepth, depthStep: x.spStep, rpm: x.rpm, R: x.spR, toolR: x.spToolR,
            angleStep: x.spAngleStep, angL: x.spAngL, angR: x.spAngR, botW: x.spBotW,
            toolWidth: x.spToolW, chamfer: x.spChamfer, reverse: x.spReverse
          }, state.cfg);
          if (res.messages.length && !res.code) {
            document.getElementById('xt-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
          } else {
            x.code = res.code; x.spSummary = res.summary;
            renderXThreadDetail(main);
            if (res.messages.length) document.getElementById('xt-msg').innerHTML = '<div class="alert alert-warn">' + escHtml(res.messages.join('；')) + '</div>';
            else showToast('异形螺纹宏已生成');
          }
        });
      } else {
        var isOtherCtl = (x.uMode === 'SYNTEC' || x.uMode === 'LNC' || x.uMode === 'SIEMENS');
        var kndUniv = isKndMode();
        if (kndUniv && x.uMacroType === 'A') x.uMacroType = 'B';
        main.innerHTML =
          '<div class="schematic-wrap">' + SVG.xThread(x) + '</div>' +
          '<div class="panel">' +
          (!isOtherCtl ? cncSysSegHtml('u-sys') : '') +
          '<div class="seg-row" id="xt-wn">' +
          '<button class="seg-btn ' + (x.wn === 'W' ? 'active' : '') + '" data-val="W">外螺纹</button>' +
          '<button class="seg-btn ' + (x.wn === 'N' ? 'active' : '') + '" data-val="N">内螺纹</button>' +
          '</div>' +
          (x.uMode === 'LEFTRIGHT' && !kndUniv ? (
            '<div class="seg-row" id="u-mtype">' +
            '<button class="seg-btn ' + (x.uMacroType === 'B' ? 'active' : '') + '" data-val="B">广数 B 类宏 (WHILE)</button>' +
            '<button class="seg-btn ' + (x.uMacroType === 'A' ? 'active' : '') + '" data-val="A">广数 A 类宏 (G65 H)</button>' +
            '</div>'
          ) : (x.uMode === 'LEFTRIGHT' && kndUniv ? '<div class="hint" style="margin-bottom:8px">凯恩帝 K1000T-Ci 仅支持 B 类宏（自动使用 FABS / 浮点除法 / G92 P 退尾）</div>' : '')) +
          '<div class="three-col">' +
          fieldHtml('u-D', '螺纹大径 D', x.uD, { unit: 'mm' }) +
          fieldHtml('u-d', '螺纹小径 d', x.ud, { unit: 'mm' }) +
          fieldHtml('u-P', '螺距 P', x.uP, { unit: 'mm' }) +
          '</div>' +
          '<div class="three-col">' +
          fieldHtml('u-ang', '牙型全角', x.uAng, { unit: '°' }) +
          fieldHtml('u-bw', '牙底宽', x.uBotW, { unit: 'mm' }) +
          fieldHtml('u-tw', '车刀宽', x.uToolW, { unit: 'mm' }) +
          '</div>' +
          '<div class="three-col">' +
          fieldHtml('u-zs', '起刀 Z', x.uZStart, { unit: 'mm' }) +
          fieldHtml('u-ze', '终点 Z', x.uZEnd, { unit: 'mm' }) +
          fieldHtml('u-st', '每层切深', x.uStep, { unit: 'mm' }) +
          '</div>' +
          '<div class="two-col">' +
          fieldHtml('u-starts', '螺纹头数', x.uStarts, { inputmode: 'numeric' }) +
          fieldHtml('u-rpm', '主轴转速', x.rpm, { unit: 'r/min', inputmode: 'numeric' }) +
          '</div>' +
          '<div class="two-col">' +
          '<div class="switch-row"><span>封闭槽无退尾</span><input id="u-cl" type="checkbox" ' + (x.uClosed ? 'checked' : '') + ' /></div>' +
          '<div class="switch-row"><span>反螺纹 / 左旋</span><input id="u-rv" type="checkbox" ' + (x.uReverse ? 'checked' : '') + ' /></div>' +
          '</div>' +
          '<div class="btn-row"><button id="u-gen" class="btn btn-primary">' + (isOtherCtl ? '生成螺纹宏程序' : ('生成 ' + activeSysLabel() + ' 螺纹宏')) + '</button></div>' +
          '<div id="xt-msg"></div></div>' +
          codePanelHtml('xt', x.code);

        if (!isOtherCtl) bindCncSysSeg('u-sys', function () { x.code = ''; renderXThreadDetail(main); });
        document.querySelectorAll('#xt-wn .seg-btn').forEach(function (b) {
          b.addEventListener('click', function () { x.wn = b.getAttribute('data-val'); renderXThreadDetail(main); });
        });
        document.querySelectorAll('#u-mtype .seg-btn').forEach(function (b) {
          b.addEventListener('click', function () { x.uMacroType = b.getAttribute('data-val'); renderXThreadDetail(main); });
        });
        document.getElementById('u-cl').addEventListener('change', function (e) { x.uClosed = e.target.checked; });
        document.getElementById('u-rv').addEventListener('change', function (e) { x.uReverse = e.target.checked; });
        document.getElementById('u-gen').addEventListener('click', function () {
          x.uD = document.getElementById('u-D').value.trim();
          x.ud = document.getElementById('u-d').value.trim();
          x.uP = document.getElementById('u-P').value.trim();
          x.uAng = document.getElementById('u-ang').value.trim();
          x.uBotW = document.getElementById('u-bw').value.trim();
          x.uToolW = document.getElementById('u-tw').value.trim();
          x.uZStart = document.getElementById('u-zs').value.trim();
          x.uZEnd = document.getElementById('u-ze').value.trim();
          x.uStep = document.getElementById('u-st').value.trim();
          x.uStarts = document.getElementById('u-starts').value.trim() || '1';
          x.rpm = document.getElementById('u-rpm').value.trim() || '300';
          var res = ThExt.genUniversalThread({
            mode: x.uMode, wn: x.wn, large: x.uD, small: x.ud, pitch: x.uP, starts: x.uStarts,
            angle: x.uAng, botW: x.uBotW, toolWidth: x.uToolW, zStart: x.uZStart, zEnd: x.uZEnd,
            cutStep: x.uStep, rpm: x.rpm, closedSlot: x.uClosed, reverse: x.uReverse, macroType: x.uMacroType
          }, state.cfg);
          if (res.messages.length) {
            document.getElementById('xt-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
          } else {
            x.code = res.code; renderXThreadDetail(main); showToast('宏程序生成完成');
          }
        });
      }
      bindCodePanel('xt', x.code, x.detailTitle || '螺纹程序');
      bindLiveSchematic(main, function () {
        if (tab === 'std') {
          if (document.getElementById('xt-D')) x.large = document.getElementById('xt-D').value.trim();
          if (document.getElementById('xt-pitch')) x.pitch = document.getElementById('xt-pitch').value.trim();
          if (document.getElementById('xt-mod')) x.module = document.getElementById('xt-mod').value.trim();
          if (document.getElementById('xt-tpi')) x.tpi = document.getElementById('xt-tpi').value.trim();
          if (document.getElementById('xt-tr')) x.taperRatio = document.getElementById('xt-tr').value.trim();
          if (document.getElementById('xt-L')) x.long = document.getElementById('xt-L').value.trim();
          if (document.getElementById('xt-tw')) x.toolWidth = document.getElementById('xt-tw').value.trim();
          if (document.getElementById('xt-li')) x.leadIn = document.getElementById('xt-li').value.trim();
        } else if (tab === 'special') {
          if (document.getElementById('sp-D')) x.spD = document.getElementById('sp-D').value.trim();
          if (document.getElementById('sp-P')) x.spP = document.getElementById('sp-P').value.trim();
          if (document.getElementById('sp-L')) x.spLong = document.getElementById('sp-L').value.trim();
          if (document.getElementById('sp-dep')) x.spDepth = document.getElementById('sp-dep').value.trim();
          if (document.getElementById('sp-R')) x.spR = document.getElementById('sp-R').value.trim();
          if (document.getElementById('sp-tr')) x.spToolR = document.getElementById('sp-tr').value.trim();
          if (document.getElementById('sp-al')) x.spAngL = document.getElementById('sp-al').value.trim();
          if (document.getElementById('sp-ar')) x.spAngR = document.getElementById('sp-ar').value.trim();
          if (document.getElementById('sp-bw')) x.spBotW = document.getElementById('sp-bw').value.trim();
          if (document.getElementById('sp-tw')) x.spToolW = document.getElementById('sp-tw').value.trim();
          if (document.getElementById('sp-ch')) x.spChamfer = document.getElementById('sp-ch').value.trim();
        } else {
          if (document.getElementById('u-D')) x.uD = document.getElementById('u-D').value.trim();
          if (document.getElementById('u-d')) x.ud = document.getElementById('u-d').value.trim();
          if (document.getElementById('u-P')) x.uP = document.getElementById('u-P').value.trim();
          if (document.getElementById('u-ang')) x.uAng = document.getElementById('u-ang').value.trim();
          if (document.getElementById('u-bw')) x.uBotW = document.getElementById('u-bw').value.trim();
          if (document.getElementById('u-tw')) x.uToolW = document.getElementById('u-tw').value.trim();
          if (document.getElementById('u-zs')) x.uZStart = document.getElementById('u-zs').value.trim();
          if (document.getElementById('u-ze')) x.uZEnd = document.getElementById('u-ze').value.trim();
          if (document.getElementById('u-cl')) x.uClosed = document.getElementById('u-cl').checked;
          if (document.getElementById('u-rv')) x.uReverse = document.getElementById('u-rv').checked;
        }
        return SVG.xThread(x);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 8. 各种槽编程 — 二级卡片面板（外圆/内孔/端面/原版编号）+ 三级独立参数页
    // -----------------------------------------------------------------------
    function specialSelectField(id, label, value, options) {
      return '<div class="field-group"><label for="' + id + '"><span>' + label + '</span></label>' +
        '<select id="' + id + '">' + options.map(function (o) {
          return '<option value="' + escHtml(o[0]) + '"' + (String(value) === String(o[0]) ? ' selected' : '') + '>' + escHtml(o[1]) + '</option>';
        }).join('') + '</select></div>';
    }
    function specialReadFields(fields, base) {
      var out = Object.assign({}, base || {});
      (fields || []).forEach(function (f) {
        var el = document.getElementById('spt-' + f.key);
        if (el) out[f.key] = el.value;
      });
      return out;
    }

    function grooveCardList(grp) {
      return GrExt.GROOVE_FAMILIES.filter(function (f) { return f.group === grp; }).map(function (f) {
        var sample = {
          kind: grp, family: f.id,
          large: grp === 'face' ? '60' : '50',
          small: grp === 'face' ? '36' : (f.id.indexOf('full_arc') !== -1 ? '42' : '38'),
          midDia: '44', zStart: '18', width: '8', outerWidth: '14', depth: '6',
          angR: '15', angL: '15', chamferR: '1', chamferL: '1', rTop: '1.5', rBot: '1.0', R: '6',
          toolWidth: '3', count: '1', pitch: '15'
        };
        return { id: f.id, title: f.name, desc: '覆盖 ' + f.maps, svg: SVG.groove(sample), tag: grp === 'face' ? 'G74/B宏' : 'G75/B宏' };
      });
    }

    function renderGrooveMenu(main) {
      renderGrooveNumberedMenu(main);
    }

    function renderGrooveNumberedMenu(main) {
      var S = root.CGSpecial;
      var BP = root.CGGrooveBlueprints;
      if (!S) return;
      var html =
        '<div class="seg-row" style="margin-bottom:8px;position:sticky;top:0;z-index:5">' +
        '<button class="seg-btn active" data-jump="gr-sec-od">外圆槽 (25)</button>' +
        '<button class="seg-btn" data-jump="gr-sec-id">内孔槽 (9)</button>' +
        '<button class="seg-btn" data-jump="gr-sec-face">端面槽 (10)</button>' +
        '</div>';
      [['od', '外圆槽 1~25', 'G75/B宏'], ['id', '内孔槽 1~9', 'G75/B宏'], ['face', '端面槽 1~10', 'G74/B宏']].forEach(function (grp) {
        var list = S.GROOVE_ROUTES.filter(function (r) { return r.kind === grp[0]; }).map(function (r) {
          var defs = S.grooveDefaults(r.id);
          var svg = BP ? BP.draw(r.id, defs) : SVG.groove(Object.assign({ kind: grp[0] }, defs));
          return { id: r.id, title: r.title, desc: r.tags, svg: svg, tag: grp[2] };
        });
        if (!list.length) return;
        html += '<div id="gr-sec-' + grp[0] + '" class="section-label"><span>' + grp[1] + '</span><span>' + list.length + ' 项</span></div>' +
          visualCardGridHtml(list, 'data-gr-sp');
      });
      main.innerHTML = html;
      main.querySelectorAll('[data-jump]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          main.querySelectorAll('[data-jump]').forEach(function (x) { x.classList.remove('active'); });
          btn.classList.add('active');
          var el = document.getElementById(btn.getAttribute('data-jump'));
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
      main.querySelectorAll('[data-gr-sp]').forEach(function (card) {
        card.addEventListener('click', function () {
          var pid = card.getAttribute('data-gr-sp');
          var rt = S.getGrooveRoute(pid);
          var g = state.groove;
          g.specialPage = pid;
          g.detailTitle = rt ? rt.title : pid;
          g.code = ''; g.nodes = [];
          navigate('groove_detail', { title: g.detailTitle });
        });
      });
    }

    function renderSpecialGrooveDetail(main) {
      var S = root.CGSpecial;
      var g = state.groove;
      var page = g.specialPage;
      var route = S && S.getGrooveRoute(page);
      if (!route) { g.specialPage = ''; renderGrooveDetail(main); return; }
      if (setTopbarTitle) setTopbarTitle(route.title);
      g.specialParams = g.specialParams || {};
      var p = Object.assign(S.grooveDefaults(page), g.specialParams[page] || {});
      var isFace = route.kind === 'face';
      var fields = S.grooveFields(page).concat(S.grooveOptions(page).filter(function (o) { return o.key !== 'codeMode'; }));
      var spSvg = root.CGGrooveBlueprints
        ? root.CGGrooveBlueprints.draw(page, p)
        : SVG.groove(Object.assign({ kind: route.kind }, p));
      var modeSeg =
        '<div class="seg-row" id="gr-sp-cmode">' +
        '<button class="seg-btn ' + ((p.codeMode || 'CYCLE') === 'CYCLE' ? 'active' : '') + '" data-val="CYCLE">' + (isFace ? 'G74 端面循环' : 'G75 切槽循环') + '</button>' +
        '<button class="seg-btn ' + (p.codeMode === 'MACRO_B' ? 'active' : '') + '" data-val="MACRO_B">B 类宏程序 (WHILE)</button>' +
        '</div>';
      var html = '<div class="schematic-wrap">' + spSvg + '</div>' +
        '<div class="panel">' + cncSysSegHtml('gr-sp-sys') + modeSeg +
        '<div class="hint" style="margin-bottom:8px">' + escHtml(route.tags) + '</div><div class="two-col">';
      fields.forEach(function (f) {
        if (f.type === 'select' || f.options) html += specialSelectField('spt-' + f.key, f.label, p[f.key], f.options);
        else html += fieldHtml('spt-' + f.key, f.label, p[f.key], { unit: f.unit || '' });
      });
      html += '</div><div class="btn-row"><button id="gr-special-gen" class="btn btn-primary">' +
        '生成 ' + activeSysLabel() + ' ' + (p.codeMode === 'MACRO_B' ? 'B类宏程序' : ((isFace ? 'G74' : 'G75') + ' 程序')) +
        '</button></div>' +
        '<div id="gr-msg"></div></div>' + codePanelHtml('gr', g.code);
      main.innerHTML = html;
      bindCncSysSeg('gr-sp-sys', function () {
        var cur = specialReadFields(fields, p);
        cur.codeMode = p.codeMode || 'CYCLE';
        g.specialParams[page] = cur;
        if (g.code) g.code = S.genSpecialGroove(page, cur, state.cfg).code || '';
        renderSpecialGrooveDetail(main);
      });
      document.querySelectorAll('#gr-sp-cmode .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          var cur = specialReadFields(fields, p);
          cur.codeMode = b.getAttribute('data-val');
          g.specialParams[page] = cur;
          if (g.code) {
            var res = S.genSpecialGroove(page, cur, state.cfg);
            g.code = res.code || '';
          }
          renderSpecialGrooveDetail(main);
        });
      });
      document.getElementById('gr-special-gen').addEventListener('click', function () {
        var cur = specialReadFields(fields, p);
        cur.codeMode = p.codeMode || 'CYCLE';
        g.specialParams[page] = cur;
        var res = S.genSpecialGroove(page, cur, state.cfg);
        if (res.messages && res.messages.length && !res.code) {
          document.getElementById('gr-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else {
          g.code = res.code || ''; g.nodes = [];
          renderSpecialGrooveDetail(main);
          showToast('切槽程序已生成');
        }
      });
      bindCodePanel('gr', g.code, route.title);
      bindLiveSchematic(main, function () {
        var cur = specialReadFields(fields, p);
        cur.codeMode = p.codeMode || 'CYCLE';
        g.specialParams[page] = cur;
        return root.CGGrooveBlueprints
          ? root.CGGrooveBlueprints.draw(page, cur)
          : SVG.groove(Object.assign({ kind: route.kind }, cur));
      });
      bindClearButtons(main);
    }

    function renderGrooveDetail(main) {
      var g = state.groove;
      if (g.specialPage && root.CGSpecial) { renderSpecialGrooveDetail(main); return; }
      var grp = g.group || 'od';
      var fam = g.family || 'od_rect_multi';
      var curMeta = GrExt.GROOVE_FAMILIES.find(function (f) { return f.id === fam; }) || GrExt.GROOVE_FAMILIES[0];
      fam = g.family = curMeta.id;
      grp = g.group = g.kind = curMeta.group;
      if (setTopbarTitle) setTopbarTitle(curMeta.name);

      var isFace = grp === 'face';
      var isArc = fam.indexOf('full_arc') !== -1;
      var isTrap = fam.indexOf('trapezoid') !== -1;
      var isFillet = fam.indexOf('fillet') !== -1;
      var isStep = fam === 'od_step_undercut';
      var isRect = fam.indexOf('rect_multi') !== -1;

      var dimHtml =
        '<div class="two-col">' +
        fieldHtml('gr-D', isFace ? '外环大径 D' : '大径 D', g.large, { unit: 'mm' }) +
        fieldHtml('gr-d', isFace ? '内环小径 d' : '小径 d', g.small, { unit: 'mm' }) +
        '</div>';

      if (isFace) {
        dimHtml +=
          '<div class="two-col">' +
          fieldHtml('gr-dep', '槽深 Z', g.depth, { unit: 'mm' }) +
          (isArc ? fieldHtml('gr-R', '槽底圆弧 R', g.R, { unit: 'mm' }) : fieldHtml('gr-tw', '端面刀宽', g.toolWidth, { unit: 'mm' })) +
          '</div>';
        if (isTrap) {
          dimHtml +=
            '<div class="two-col">' +
            fieldHtml('gr-ar', '外侧斜壁角', g.angR, { unit: '°' }) +
            fieldHtml('gr-al', '内侧斜壁角', g.angL, { unit: '°' }) +
            '</div><div class="two-col">' +
            fieldHtml('gr-rt', '槽口前圆弧 R', g.rTop, { unit: 'mm' }) +
            fieldHtml('gr-rb', '槽底后圆弧 R', g.rBot, { unit: 'mm' }) +
            '</div>';
        } else if (isRect) {
          dimHtml +=
            '<div class="three-col">' +
            fieldHtml('gr-cr', '外口倒角 C', g.chamferR, { unit: 'mm' }) +
            fieldHtml('gr-cl', '内口倒角 C', g.chamferL, { unit: 'mm' }) +
            fieldHtml('gr-cnt', '同心槽数', g.count, { inputmode: 'numeric' }) +
            '</div>' +
            (Number(g.count) > 1 ? fieldHtml('gr-pt', '径向环距', g.pitch, { unit: 'mm' }) : '');
        }
      } else {
        dimHtml +=
          '<div class="three-col">' +
          fieldHtml('gr-zs', '右壁距 Z0', g.zStart, { unit: 'mm' }) +
          (isArc ? fieldHtml('gr-R', '全弧半径 R', g.R, { unit: 'mm' }) : fieldHtml('gr-w', isStep ? '下层槽宽' : '槽底宽', g.width, { unit: 'mm' })) +
          fieldHtml('gr-tw', '切槽刀宽', g.toolWidth, { unit: 'mm' }) +
          '</div>';
        if (isStep) {
          dimHtml +=
            '<div class="two-col">' +
            fieldHtml('gr-mid', '中间台阶 Ø', g.midDia, { unit: 'mm' }) +
            fieldHtml('gr-ow', '上层宽口', g.outerWidth, { unit: 'mm' }) +
            '</div>';
        } else if (isTrap) {
          dimHtml +=
            '<div class="two-col">' +
            fieldHtml('gr-ar', '右侧斜壁角', g.angR, { unit: '°' }) +
            fieldHtml('gr-al', '左侧斜壁角', g.angL, { unit: '°' }) +
            '</div><div class="two-col">' +
            fieldHtml('gr-cr', '右口倒角 C', g.chamferR, { unit: 'mm' }) +
            fieldHtml('gr-cl', '左口倒角 C', g.chamferL, { unit: 'mm' }) +
            '</div>';
        } else if (isFillet) {
          dimHtml +=
            '<div class="two-col">' +
            fieldHtml('gr-rt', '槽口上圆角 R', g.rTop, { unit: 'mm' }) +
            fieldHtml('gr-rb', '槽底下圆角 R', g.rBot, { unit: 'mm' }) +
            '</div>';
        } else if (isRect) {
          dimHtml +=
            '<div class="three-col">' +
            fieldHtml('gr-cr', '右口倒角 C', g.chamferR, { unit: 'mm' }) +
            fieldHtml('gr-cl', '左口倒角 C', g.chamferL, { unit: 'mm' }) +
            fieldHtml('gr-cnt', '多槽数量', g.count, { inputmode: 'numeric' }) +
            '</div>' +
            (Number(g.count) > 1 ? fieldHtml('gr-pt', '多槽间距', g.pitch, { unit: 'mm' }) : '');
        }
      }

      var nodeTbl = '';
      if (g.nodes && g.nodes.length) {
        nodeTbl = '<table class="data-table"><thead><tr><th>关键节点</th><th>X (直径)</th><th>Z</th></tr></thead><tbody>' +
          g.nodes.map(function (nd) { return '<tr><td>' + escHtml(nd.label) + '</td><td>' + escHtml(nd.x) + '</td><td>' + escHtml(nd.z) + '</td></tr>'; }).join('') +
          '</tbody></table>';
      }

      var modeSeg =
        '<div class="seg-row" id="gr-cmode">' +
        '<button class="seg-btn ' + ((g.codeMode || 'CYCLE') === 'CYCLE' ? 'active' : '') + '" data-val="CYCLE">' + (isFace ? 'G74 端面循环' : 'G75 切槽循环') + '</button>' +
        '<button class="seg-btn ' + (g.codeMode === 'MACRO_B' ? 'active' : '') + '" data-val="MACRO_B">B 类宏程序 (WHILE)</button>' +
        '</div>';

      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.groove(g) + '</div>' +
        '<div class="panel">' +
        cncSysSegHtml('gr-sys') +
        modeSeg +
        '<div class="hint" style="margin-bottom:8px">对应原版槽型：' + escHtml(curMeta.maps) + '</div>' +
        dimHtml +
        '<div class="switch-row"><span>粗精车分离（粗切留余量 + 两侧壁与槽底连续精车）</span><input id="gr-rf" type="checkbox" ' + (g.roughFinish ? 'checked' : '') + ' /></div>' +
        (g.roughFinish ? (
          '<div class="two-col">' +
          fieldHtml('gr-ax', 'X 精车余量(径)', g.allowX, { unit: 'mm' }) +
          fieldHtml('gr-az', 'Z 精车余量', g.allowZ, { unit: 'mm' }) +
          '</div>'
        ) : '') +
        '<div class="three-col">' +
        fieldHtml('gr-pk', '每次切深', g.peck, { unit: 'mm' }) +
        fieldHtml('gr-fd', '粗/精进给 F', g.feed, { unit: 'mm/r' }) +
        fieldHtml('gr-rpm', '转速 S', g.rpm, { inputmode: 'numeric' }) +
        '</div>' +
        '<div class="btn-row"><button id="gr-gen" class="btn btn-primary">生成 ' + activeSysLabel() + ' 切槽程序</button></div>' +
        '<div id="gr-msg"></div>' + nodeTbl + '</div>' +
        codePanelHtml('gr', g.code);

      function syncGR() {
        g.large = document.getElementById('gr-D').value.trim();
        g.small = document.getElementById('gr-d').value.trim();
        if (document.getElementById('gr-tw')) g.toolWidth = document.getElementById('gr-tw').value.trim();
        if (document.getElementById('gr-dep')) g.depth = document.getElementById('gr-dep').value.trim();
        if (document.getElementById('gr-zs')) g.zStart = document.getElementById('gr-zs').value.trim();
        if (document.getElementById('gr-w')) g.width = document.getElementById('gr-w').value.trim();
        if (document.getElementById('gr-R')) g.R = document.getElementById('gr-R').value.trim();
        if (document.getElementById('gr-mid')) g.midDia = document.getElementById('gr-mid').value.trim();
        if (document.getElementById('gr-ow')) g.outerWidth = document.getElementById('gr-ow').value.trim();
        if (document.getElementById('gr-ar')) g.angR = document.getElementById('gr-ar').value.trim() || '0';
        if (document.getElementById('gr-al')) g.angL = document.getElementById('gr-al').value.trim() || '0';
        if (document.getElementById('gr-cr')) g.chamferR = document.getElementById('gr-cr').value.trim() || '0';
        if (document.getElementById('gr-cl')) g.chamferL = document.getElementById('gr-cl').value.trim() || '0';
        if (document.getElementById('gr-rt')) g.rTop = document.getElementById('gr-rt').value.trim() || '0';
        if (document.getElementById('gr-rb')) g.rBot = document.getElementById('gr-rb').value.trim() || '0';
        if (document.getElementById('gr-cnt')) g.count = document.getElementById('gr-cnt').value.trim() || '1';
        if (document.getElementById('gr-pt')) g.pitch = document.getElementById('gr-pt').value.trim();
        if (document.getElementById('gr-ax')) g.allowX = document.getElementById('gr-ax').value.trim() || '0.3';
        if (document.getElementById('gr-az')) g.allowZ = document.getElementById('gr-az').value.trim() || '0.15';
        g.peck = document.getElementById('gr-pk').value.trim();
        g.feed = document.getElementById('gr-fd').value.trim();
        g.finFeed = String(Number(g.feed || 0.08) * 0.7);
        g.rpm = document.getElementById('gr-rpm').value.trim();
      }
      bindCncSysSeg('gr-sys', function () {
        syncGR();
        if (g.code) g.code = GrExt.genGrooveFamily(g, state.cfg).code || '';
        renderGrooveDetail(main);
      });
      document.querySelectorAll('#gr-cmode .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () { syncGR(); g.codeMode = b.getAttribute('data-val'); g.code = ''; renderGrooveDetail(main); });
      });
      document.getElementById('gr-rf').addEventListener('change', function (e) { syncGR(); g.roughFinish = e.target.checked; renderGrooveDetail(main); });
      document.getElementById('gr-gen').addEventListener('click', function () {
        syncGR();
        var res = GrExt.genGrooveFamily(g, state.cfg);
        if (res.messages.length) {
          document.getElementById('gr-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else {
          g.code = res.code; g.nodes = res.nodes || [];
          renderGrooveDetail(main); showToast('切槽程序已生成');
        }
      });
      bindCodePanel('gr', g.code, curMeta.name);
      bindLiveSchematic(main, function () { syncGR(); return SVG.groove(g); });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 9. 圆弧接点编程 — 二级卡片面板 + 三级独立参数页
    // -----------------------------------------------------------------------
    var ARC_CARDS = [
      { id: 'ball', title: '球头接点', desc: '整球/平口球头 · G71 II型粗精车', icon: '●', ic: 'ic-purple', tag: 'G71Ⅱ型' },
      { id: 'od_fillet', title: '外圆台阶圆弧', desc: '小径→凹圆弧R→大径台阶切点', icon: '⌒', ic: 'ic-blue', tag: 'G71+G70' },
      { id: 'taper_arc', title: '斜线切圆弧', desc: '锥面相切凸圆弧过渡外圆柱', icon: '◿', ic: 'ic-amber', tag: '切点计算' },
      { id: 'id_fillet', title: '内孔圆弧', desc: '内孔台阶过渡圆弧 + 安全退刀', icon: '◡', ic: 'ic-green', tag: '内孔循环' }
    ];

    function renderArcMenu(main) {
      var cards = ARC_CARDS.map(function (c) {
        var sample = c.id === 'ball'
          ? { kind: 'ball', R: '20', small: '24', flatD: '0', long: '15' }
          : (c.id === 'taper_arc'
            ? { kind: 'taper_arc', large: '40', small: '20', R: '8', angle: '30', long: '15' }
            : { kind: c.id, large: '50', small: '30', R: '5', long: '20', long2: '15' });
        return Object.assign({}, c, { svg: SVG.arcJunction(sample) });
      });
      main.innerHTML =
        '<div class="section-label" style="margin-top:4px"><span>选择圆弧接点题型</span><span>' + cards.length + ' 项</span></div>' +
        visualCardGridHtml(cards, 'data-arc-id');
      main.querySelectorAll('[data-arc-id]').forEach(function (card) {
        card.addEventListener('click', function () {
          var id = card.getAttribute('data-arc-id');
          var meta = ARC_CARDS.find(function (c) { return c.id === id; });
          var a = state.arc;
          a.kind = id; a.code = ''; a.nodes = [];
          if (id === 'ball') { a.R = '20'; a.small = '24'; a.flatD = '0'; a.long = '15'; }
          else if (id === 'taper_arc') { a.large = '40'; a.small = '20'; a.R = '8'; a.angle = '30'; a.long = '15'; }
          else { a.large = '50'; a.small = '30'; a.R = '5'; a.long = '20'; a.long2 = '15'; }
          a.detailTitle = meta ? meta.title : '圆弧接点';
          navigate('arc_detail', { title: a.detailTitle });
        });
      });
    }

    function renderArcDetail(main) {
      var a = state.arc;
      var meta = ARC_CARDS.find(function (c) { return c.id === a.kind; });
      if (setTopbarTitle) setTopbarTitle(meta ? meta.title : '圆弧接点');
      var geomFields = '';
      if (a.kind === 'ball') {
        geomFields =
          '<div class="two-col">' +
          fieldHtml('ar-R', '球体半径 SR', a.R, { unit: 'mm' }) +
          fieldHtml('ar-d', '颈部直径 d', a.small, { unit: 'mm' }) +
          '</div><div class="two-col">' +
          fieldHtml('ar-fd', '前端平口Ø(0为整球)', a.flatD, { unit: 'mm' }) +
          fieldHtml('ar-L', '颈部长度', a.long, { unit: 'mm' }) +
          '</div>';
      } else if (a.kind === 'taper_arc') {
        geomFields =
          '<div class="two-col">' +
          fieldHtml('ar-D', '外圆大径 D', a.large, { unit: 'mm' }) +
          fieldHtml('ar-d', '锥起点小径 d', a.small, { unit: 'mm' }) +
          '</div><div class="three-col">' +
          fieldHtml('ar-R', '过渡圆弧 R', a.R, { unit: 'mm' }) +
          fieldHtml('ar-ang', '锥面半角', a.angle, { unit: '°' }) +
          fieldHtml('ar-L', '圆柱长', a.long, { unit: 'mm' }) +
          '</div>';
      } else {
        geomFields =
          '<div class="two-col">' +
          fieldHtml('ar-D', '大径 D', a.large, { unit: 'mm' }) +
          fieldHtml('ar-d', '小径 d', a.small, { unit: 'mm' }) +
          '</div><div class="three-col">' +
          fieldHtml('ar-R', '过渡圆弧 R', a.R, { unit: 'mm' }) +
          fieldHtml('ar-L', '前段长 L1', a.long, { unit: 'mm' }) +
          fieldHtml('ar-L2', '后段长 L2', a.long2, { unit: 'mm' }) +
          '</div>';
      }

      var nodeTbl = '';
      if (a.nodes && a.nodes.length) {
        nodeTbl = '<table class="data-table"><thead><tr><th>接点名称</th><th>X (直径)</th><th>Z</th></tr></thead><tbody>' +
          a.nodes.map(function (nd) { return '<tr><td>' + escHtml(nd.label) + '</td><td>' + escHtml(nd.x) + '</td><td>' + escHtml(nd.z) + '</td></tr>'; }).join('') +
          '</tbody></table>';
      }

      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.arcJunction(a) + '</div>' +
        '<div class="panel">' + cncSysSegHtml('ar-sys') + geomFields +
        '<div class="switch-row"><span>自动包裹 G71 粗车 + G70 精车循环</span><input id="ar-g71" type="checkbox" ' + (a.useG71 ? 'checked' : '') + ' /></div>' +
        '<div class="three-col">' +
        fieldHtml('ar-doc', '粗车切深', a.doc, { unit: 'mm' }) +
        fieldHtml('ar-rf', '粗车F', a.roughF) +
        fieldHtml('ar-ff', '精车F', a.finF) +
        '</div>' +
        '<div class="btn-row"><button id="ar-gen" class="btn btn-primary">计算切点并生成 ' + activeSysLabel() + ' 程序</button></div>' +
        '<div id="ar-msg"></div>' + nodeTbl + '</div>' +
        codePanelHtml('ar', a.code);

      bindCncSysSeg('ar-sys', function () {
        if (a.code) a.code = Gen.genArcJunction(a, state.cfg).code || '';
        renderArcDetail(main);
      });
      document.getElementById('ar-g71').addEventListener('change', function (e) { a.useG71 = e.target.checked; });
      document.getElementById('ar-gen').addEventListener('click', function () {
        if (document.getElementById('ar-D')) a.large = document.getElementById('ar-D').value.trim();
        if (document.getElementById('ar-d')) a.small = document.getElementById('ar-d').value.trim();
        if (document.getElementById('ar-R')) a.R = document.getElementById('ar-R').value.trim();
        if (document.getElementById('ar-fd')) a.flatD = document.getElementById('ar-fd').value.trim() || '0';
        if (document.getElementById('ar-ang')) a.angle = document.getElementById('ar-ang').value.trim();
        if (document.getElementById('ar-L')) a.long = document.getElementById('ar-L').value.trim();
        if (document.getElementById('ar-L2')) a.long2 = document.getElementById('ar-L2').value.trim();
        a.doc = document.getElementById('ar-doc').value.trim() || '1.5';
        a.roughF = document.getElementById('ar-rf').value.trim() || '0.2';
        a.finF = document.getElementById('ar-ff').value.trim() || '0.1';
        var res = Gen.genArcJunction(a, state.cfg);
        if (res.messages.length) {
          document.getElementById('ar-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        } else {
          a.nodes = res.nodes; a.code = res.code;
          renderArcDetail(main); showToast('切点与程序计算完成');
        }
      });
      bindCodePanel('ar', a.code, meta ? meta.title : '圆弧接点程序');
      bindLiveSchematic(main, function () {
        if (document.getElementById('ar-D')) a.large = document.getElementById('ar-D').value.trim();
        if (document.getElementById('ar-d')) a.small = document.getElementById('ar-d').value.trim();
        if (document.getElementById('ar-R')) a.R = document.getElementById('ar-R').value.trim();
        if (document.getElementById('ar-fd')) a.flatD = document.getElementById('ar-fd').value.trim();
        if (document.getElementById('ar-ang')) a.angle = document.getElementById('ar-ang').value.trim();
        if (document.getElementById('ar-L')) a.long = document.getElementById('ar-L').value.trim();
        if (document.getElementById('ar-L2')) a.long2 = document.getElementById('ar-L2').value.trim();
        return SVG.arcJunction(a);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 10. 宏程序全集 — 二级卡片面板 + 三级独立参数页
    // -----------------------------------------------------------------------
    var MACRO_CARDS = [
      { id: 'ellipse', title: '椭圆轮廓', desc: '广数原生 G6.2/G6.3 或 B 类宏', icon: '⬭', ic: 'ic-purple', tag: 'G6/B宏' },
      { id: 'parabola', title: '抛物线轮廓', desc: '广数原生 G7.2/G7.3 或 B 类宏', icon: '∪', ic: 'ic-purple', tag: 'G7/B宏' },
      { id: 'drill', title: '钻深孔循环', desc: 'B 类宏完全提刀排屑 / G74', icon: '↓', ic: 'ic-blue', tag: '排屑钻' },
      { id: 'knurl', title: '外圆车网纹', desc: 'G32 双向交叉多头分度网纹', icon: '╳', ic: 'ic-amber', tag: 'G32网纹' },
      { id: 'oilgroove', title: '外圆/内孔油槽', desc: '往复螺旋 8 字油槽分层宏', icon: '∞', ic: 'ic-green', tag: 'G32油槽' },
      { id: 'halfthread', title: '螺纹去半扣', desc: '消除端面不完整半扣毛刺', icon: '⊘', ic: 'ic-pink', tag: '端面修扣' },
      { id: 'taperbore', title: '斜进刀车内锥', desc: '大余量锥孔分层斜进刀宏', icon: '⏢', ic: 'ic-blue', tag: '内锥宏' }
    ];

    function renderMacroMenu(main) {
      var cards = MACRO_CARDS.map(function (c) {
        var sample = { kind: c.id, mode: 'NATIVE', wn: 'W', A: '30', B: '15', P: '6', long: '25', depth: '50', peck: '3', large: '50', small: '30', angle: '45', starts: '12', lead: '30', pitch: '3.5', step: '1' };
        return Object.assign({}, c, { svg: SVG.macro(sample) });
      });
      main.innerHTML =
        '<div class="section-label" style="margin-top:4px"><span>选择车削宏程序类型</span><span>' + cards.length + ' 项</span></div>' +
        visualCardGridHtml(cards, 'data-mc-id');
      main.querySelectorAll('[data-mc-id]').forEach(function (card) {
        card.addEventListener('click', function () {
          var id = card.getAttribute('data-mc-id');
          var meta = MACRO_CARDS.find(function (c) { return c.id === id; });
          var m = state.macro;
          m.kind = id; m.code = '';
          if (id === 'ellipse') { m.mode = 'NATIVE'; m.A = '30'; m.B = '15'; m.long = '30'; }
          else if (id === 'parabola') { m.mode = 'NATIVE'; m.P = '6'; m.long = '25'; }
          else if (id === 'drill') { m.mode = 'MACRO'; m.depth = '50'; m.peck = '3'; m.feed = '0.1'; }
          else if (id === 'knurl') { m.large = '20'; m.long = '30'; m.depth = '0.25'; m.angle = '45'; m.starts = '12'; }
          else if (id === 'oilgroove') { m.wn = 'W'; m.large = '50'; m.long = '25'; m.depth = '0.5'; m.step = '0.1'; m.lead = '30'; }
          else if (id === 'halfthread') { m.wn = 'W'; m.large = '40'; m.small = '36'; m.pitch = '3.5'; }
          else { m.large = '50'; m.small = '30'; m.long = '20'; m.step = '1'; }
          navigate('macro_detail', { title: meta ? meta.title : '宏程序' });
        });
      });
    }

    function renderMacroDetail(main) {
      var m = state.macro;
      var meta = MACRO_CARDS.find(function (c) { return c.id === m.kind; });
      if (setTopbarTitle) setTopbarTitle(meta ? meta.title : '宏程序');
      var kndMc = isKndMode();
      if (!kndMc && m.kind === 'drill' && m.mode === 'G83') m.mode = 'MACRO';
      var fHtml = '';
      if (m.kind === 'ellipse') {
        fHtml = (kndMc
          ? '<div class="hint" style="margin-bottom:8px">凯恩帝 K1000T-Ci 无 G6.2/G6.3，自动输出 K1000T-Ci B 类宏椭圆插补</div>'
          : ('<div class="seg-row" id="mc-mode">' +
             '<button class="seg-btn ' + (m.mode === 'NATIVE' ? 'active' : '') + '" data-val="NATIVE">广数原生 G6.2/G6.3</button>' +
             '<button class="seg-btn ' + (m.mode === 'MACRO' ? 'active' : '') + '" data-val="MACRO">B 类宏程序</button></div>')) +
          '<div class="three-col">' + fieldHtml('mc-A', '长半轴 A(Z)', m.A) + fieldHtml('mc-B', '短半轴 B(X)', m.B) + fieldHtml('mc-L', '加工长度', m.long) + '</div>';
      } else if (m.kind === 'parabola') {
        fHtml = (kndMc
          ? '<div class="hint" style="margin-bottom:8px">凯恩帝 K1000T-Ci 无 G7.3（G07.2 为数字主轴螺纹），自动输出 K1000T-Ci B 类宏抛物线插补</div>'
          : ('<div class="seg-row" id="mc-mode">' +
             '<button class="seg-btn ' + (m.mode === 'NATIVE' ? 'active' : '') + '" data-val="NATIVE">广数原生 G7.2/G7.3</button>' +
             '<button class="seg-btn ' + (m.mode === 'MACRO' ? 'active' : '') + '" data-val="MACRO">B 类宏程序</button></div>')) +
          '<div class="two-col">' + fieldHtml('mc-P', '抛物线焦参 P (X²=2PZ)', m.P) + fieldHtml('mc-L', '轴向长度 Z', m.long) + '</div>';
      } else if (m.kind === 'drill') {
        fHtml =
          '<div class="seg-row" id="mc-mode">' +
          '<button class="seg-btn ' + (m.mode === 'MACRO' ? 'active' : '') + '" data-val="MACRO">B 类宏排屑</button>' +
          '<button class="seg-btn ' + (m.mode === 'G74' ? 'active' : '') + '" data-val="G74">G74 啄钻</button>' +
          (kndMc ? '<button class="seg-btn ' + (m.mode === 'G83' ? 'active' : '') + '" data-val="G83">K1000 G83 深孔</button>' : '') +
          '</div>' +
          '<div class="three-col">' + fieldHtml('mc-dep', '总孔深', m.depth) + fieldHtml('mc-pk', '每次进刀', m.peck) + fieldHtml('mc-fd', '进给 F', m.feed) + '</div>';
      } else if (m.kind === 'knurl') {
        fHtml =
          '<div class="two-col">' + fieldHtml('mc-D', '外圆直径', m.large) + fieldHtml('mc-L', '网纹长度', m.long) + '</div>' +
          '<div class="three-col">' + fieldHtml('mc-dep', '槽深', m.depth) + fieldHtml('mc-ang', '螺旋角°', m.angle) + fieldHtml('mc-st', '头数', m.starts, { inputmode: 'numeric' }) + '</div>';
      } else if (m.kind === 'oilgroove') {
        fHtml =
          '<div class="seg-row" id="mc-wn"><button class="seg-btn ' + (m.wn === 'W' ? 'active' : '') + '" data-val="W">外圆油槽</button>' +
          '<button class="seg-btn ' + (m.wn === 'N' ? 'active' : '') + '" data-val="N">内孔油槽</button></div>' +
          '<div class="two-col">' + fieldHtml('mc-D', '直径 D', m.large) + fieldHtml('mc-L', '油槽行程', m.long) + '</div>' +
          '<div class="three-col">' + fieldHtml('mc-dep', '槽深', m.depth) + fieldHtml('mc-step', '每次进刀', m.step) + fieldHtml('mc-ld', '导程', m.lead) + '</div>';
      } else if (m.kind === 'halfthread') {
        fHtml =
          '<div class="seg-row" id="mc-wn"><button class="seg-btn ' + (m.wn === 'W' ? 'active' : '') + '" data-val="W">外螺纹去半扣</button>' +
          '<button class="seg-btn ' + (m.wn === 'N' ? 'active' : '') + '" data-val="N">内螺纹去半扣</button></div>' +
          '<div class="three-col">' + fieldHtml('mc-D', '螺纹大径', m.large) + fieldHtml('mc-d', '螺纹小径', m.small) + fieldHtml('mc-pt', '螺距 P', m.pitch) + '</div>';
      } else {
        fHtml =
          '<div class="two-col">' + fieldHtml('mc-D', '锥孔大径 D', m.large) + fieldHtml('mc-d', '锥孔小径 d', m.small) + '</div>' +
          '<div class="two-col">' + fieldHtml('mc-L', '锥孔长度 L', m.long) + fieldHtml('mc-step', '每层切深', m.step) + '</div>';
      }

      main.innerHTML =
        '<div class="schematic-wrap">' + SVG.macro(m) + '</div>' +
        '<div class="panel">' + cncSysSegHtml('mc-sys') + fHtml +
        fieldHtml('mc-rpm', '主轴转速 S', m.rpm, { unit: 'r/min', inputmode: 'numeric' }) +
        '<div class="btn-row"><button id="mc-gen" class="btn btn-primary">生成 ' + activeSysLabel() + ' 程序</button></div>' +
        '<div id="mc-msg"></div></div>' +
        codePanelHtml('mc', m.code);

      bindCncSysSeg('mc-sys', function () {
        if (m.code) m.code = Gen.genMacro(m, state.cfg).code || '';
        renderMacroDetail(main);
      });
      document.querySelectorAll('#mc-mode .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () { m.mode = b.getAttribute('data-val'); renderMacroDetail(main); });
      });
      document.querySelectorAll('#mc-wn .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () { m.wn = b.getAttribute('data-val'); renderMacroDetail(main); });
      });
      document.getElementById('mc-gen').addEventListener('click', function () {
        var map = { 'mc-A':'A','mc-B':'B','mc-P':'P','mc-L':'long','mc-dep':'depth','mc-pk':'peck','mc-fd':'feed','mc-D':'large','mc-d':'small','mc-ang':'angle','mc-st':'starts','mc-step':'step','mc-ld':'lead','mc-pt':'pitch','mc-rpm':'rpm' };
        Object.keys(map).forEach(function (id) {
          var el = document.getElementById(id);
          if (el) m[map[id]] = el.value.trim();
        });
        var res = Gen.genMacro(m, state.cfg);
        if (res.messages.length) document.getElementById('mc-msg').innerHTML = '<div class="alert alert-err">' + escHtml(res.messages.join('；')) + '</div>';
        else { m.code = res.code; renderMacroDetail(main); showToast('宏程序生成完成'); }
      });
      bindCodePanel('mc', m.code, meta ? meta.title : '广数宏程序');
      bindLiveSchematic(main, function () {
        var map = { 'mc-A':'A','mc-B':'B','mc-P':'P','mc-L':'long','mc-dep':'depth','mc-pk':'peck','mc-fd':'feed','mc-D':'large','mc-d':'small','mc-ang':'angle','mc-st':'starts','mc-step':'step','mc-ld':'lead','mc-pt':'pitch' };
        Object.keys(map).forEach(function (id) {
          var el = document.getElementById(id);
          if (el) m[map[id]] = el.value.trim();
        });
        return SVG.macro(m);
      });
      bindClearButtons(main);
    }

    // -----------------------------------------------------------------------
    // 11. 离线 2D 车床刀路模拟器（带同步行号编辑器、一键清除、粘贴、加/去N行号）
    // -----------------------------------------------------------------------
    var simTimer = null;
    var SAMPLE_SIM_CODE = 'O0001 ; (示例轮廓)\nG21 G18 G40 G97 G99 ;\nG00 X60 Z5 ;\nG01 X20 Z0 F0.15 ;\nG01 Z-15 ;\nG02 X30 Z-20 R5 ;\nG01 X40 ;\nG01 Z-40 ;\nG00 X60 Z10 ;\nM30 ;';

    function stopSimAnim() {
      if (simTimer) { clearInterval(simTimer); simTimer = null; }
    }

    function hasSeqN(text) {
      var lines = String(text || '').split(/\r?\n/).filter(function (l) {
        var t = l.trim();
        return t && t !== '%' && !/^O\d+/i.test(t) && !/^\(.*\)$/.test(t);
      });
      if (!lines.length) return false;
      var numbered = lines.filter(function (l) { return /^N\d+\s+/i.test(l.trim()); }).length;
      return numbered >= Math.ceil(lines.length * 0.6);
    }

    function toggleSeqN(text) {
      var lines = String(text || '').split(/\r?\n/);
      if (hasSeqN(text)) {
        return {
          added: false,
          text: lines.map(function (l) { return l.replace(/^(\s*)N\d+\s+/i, '$1'); }).join('\n')
        };
      }
      var seq = 10;
      return {
        added: true,
        text: lines.map(function (l) {
          var t = l.trim();
          if (!t || t === '%' || /^O\d+/i.test(t) || /^\(.*\)$/.test(t) || /^N\d+\b/i.test(t)) return l;
          var pref = 'N' + String(seq).padStart(4, '0') + ' ';
          seq += 10;
          return pref + t;
        }).join('\n')
      };
    }

    function renderSim(main) {
      stopSimAnim();
      var s = state.sim;
      var lineCount = Math.max(1, String(s.code || '').split(/\r?\n/).length);
      main.innerHTML =
        '<div class="panel">' +
        '<canvas id="sim-cv" class="sim-canvas" width="640" height="400"></canvas>' +
        '<div class="btn-row">' +
        '<button id="sim-run" class="btn btn-primary">▶ 播放刀路</button>' +
        '<button id="sim-step" class="btn btn-amber">单步</button>' +
        '<button id="sim-all" class="btn btn-green">全显</button>' +
        '</div>' +
        '<div class="section-label"><span>G 代码 / 宏程序编辑器（<span id="sim-lcnt">' + lineCount + '</span> 行）</span><span>支持 980TDc / K1000T-Ci / G83 / FABS</span></div>' +
        '<div class="sim-toolbar">' +
        '<button id="sim-clear" type="button" class="sim-tool-btn danger">✕ 一键清除</button>' +
        '<button id="sim-paste" type="button" class="sim-tool-btn accent">📋 粘贴</button>' +
        '<button id="sim-renum" type="button" class="sim-tool-btn">' + (hasSeqN(s.code) ? '# 去N行号' : '# 加N行号') + '</button>' +
        '<button id="sim-sample" type="button" class="sim-tool-btn">↺ 示例</button>' +
        '</div>' +
        '<div class="sim-editor-wrap">' +
        '<div id="sim-gutter" class="code-gutter" aria-hidden="true"></div>' +
        '<textarea id="sim-ed" class="code-editor" spellcheck="false" wrap="off" placeholder="在此粘贴或输入广数 980TDc / 凯恩帝 K1000T-Ci G代码或宏程序...">' + escHtml(s.code) + '</textarea>' +
        '</div>' +
        '<div class="btn-row">' +
        '<button id="sim-copy" class="btn btn-secondary">复制代码</button>' +
        '<button id="sim-save" class="btn btn-green">导出 .CNC</button>' +
        '</div></div>';

      var canvas = document.getElementById('sim-cv');
      var ed = document.getElementById('sim-ed');
      var gutter = document.getElementById('sim-gutter');
      var lcntEl = document.getElementById('sim-lcnt');
      var runBtn = document.getElementById('sim-run');
      var renumBtn = document.getElementById('sim-renum');

      var segs = [];
      var cursor = 0;
      var activeLine = 0;
      var editDebounce = null;

      function updateGutter(hlLine) {
        var lines = String(ed.value || '').split(/\r?\n/);
        var n = Math.max(1, lines.length);
        lcntEl.textContent = String(n);
        var out = [];
        for (var i = 1; i <= n; i++) {
          out.push(i === hlLine ? ('<div class="ln active">' + i + '</div>') : ('<div class="ln">' + i + '</div>'));
        }
        gutter.innerHTML = out.join('');
        gutter.scrollTop = ed.scrollTop;
        renumBtn.textContent = hasSeqN(ed.value) ? '# 去N行号' : '# 加N行号';
      }

      function redraw(showAll) {
        s.code = ed.value;
        segs = Sim.simulateProgram(s.code, state.cfg).segments;
        if (showAll) cursor = segs.length;
        else cursor = Math.min(cursor, segs.length);
        activeLine = Sim.renderToolpathCanvas(canvas, segs, cursor) || 0;
        updateGutter(showAll ? 0 : activeLine);
      }

      function stopPlay() {
        stopSimAnim();
        runBtn.textContent = '▶ 播放刀路';
      }

      redraw(true);

      ed.addEventListener('scroll', function () { gutter.scrollTop = ed.scrollTop; });
      ed.addEventListener('input', function () {
        stopPlay();
        updateGutter(0);
        clearTimeout(editDebounce);
        editDebounce = setTimeout(function () { redraw(true); }, 220);
      });

      document.getElementById('sim-clear').addEventListener('click', function () {
        stopPlay();
        ed.value = '';
        redraw(true);
        ed.focus();
        showToast('已清除程序，可直接粘贴新代码');
      });

      document.getElementById('sim-paste').addEventListener('click', function () {
        stopPlay();
        if (window.AndroidBridge && typeof window.AndroidBridge.getClipboardText === 'function') {
          var txt = window.AndroidBridge.getClipboardText();
          if (txt) {
            ed.value = txt;
            redraw(true);
            showToast('已粘贴并刷新刀路');
          } else {
            showToast('剪贴板为空');
          }
          return;
        }
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then(function (txt) {
            if (txt) { ed.value = txt; redraw(true); showToast('已粘贴并刷新刀路'); }
            else showToast('剪贴板为空');
          }).catch(function () { showToast('请长按编辑框粘贴'); });
        } else {
          showToast('请长按编辑框粘贴');
        }
      });

      renumBtn.addEventListener('click', function () {
        stopPlay();
        if (!ed.value.trim()) return showToast('编辑器为空');
        var res = toggleSeqN(ed.value);
        ed.value = res.text;
        redraw(true);
        showToast(res.added ? '已添加 N0010 顺序行号' : '已移除 N 顺序行号');
      });

      document.getElementById('sim-sample').addEventListener('click', function () {
        stopPlay();
        ed.value = SAMPLE_SIM_CODE;
        redraw(true);
        showToast('已载入示例轮廓');
      });

      document.getElementById('sim-all').addEventListener('click', function () {
        stopPlay();
        redraw(true);
      });

      document.getElementById('sim-step').addEventListener('click', function () {
        stopPlay();
        s.code = ed.value;
        segs = Sim.simulateProgram(s.code, state.cfg).segments;
        if (!segs.length) return showToast('未解析到运动段');
        cursor = cursor >= segs.length ? 1 : (cursor + 1);
        activeLine = Sim.renderToolpathCanvas(canvas, segs, cursor) || 0;
        updateGutter(activeLine);
      });

      runBtn.addEventListener('click', function () {
        if (simTimer) { stopPlay(); return; }
        s.code = ed.value;
        segs = Sim.simulateProgram(s.code, state.cfg).segments;
        if (!segs.length) return showToast('未解析到运动段');
        if (cursor >= segs.length) cursor = 0;
        runBtn.textContent = '⏸ 暂停';
        simTimer = setInterval(function () {
          cursor++;
          activeLine = Sim.renderToolpathCanvas(canvas, segs, cursor) || 0;
          updateGutter(activeLine);
          if (cursor >= segs.length) stopPlay();
        }, Math.max(20, Math.min(180, Math.floor(2400 / segs.length))));
      });

      document.getElementById('sim-copy').addEventListener('click', function () { copyText(ed.value); });
      document.getElementById('sim-save').addEventListener('click', function () { saveCncFile((state.cfg.progNo || 'O0001') + '.CNC', ed.value); });
    }

    return {
      renderYdf: renderYdf,
      renderDuijiao: renderDuijiao,
      renderCailiao: renderCailiao,
      renderGuangjiedu: renderGuangjiedu,
      renderHengxiansu: renderHengxiansu,
      renderZxk: renderZxk,
      renderXThreadMenu: renderXThreadMenu,
      renderXThreadDetail: renderXThreadDetail,
      renderGrooveMenu: renderGrooveMenu,
      renderGrooveNumberedMenu: renderGrooveNumberedMenu,
      renderGrooveDetail: renderGrooveDetail,
      renderArcMenu: renderArcMenu,
      renderArcDetail: renderArcDetail,
      renderMacroMenu: renderMacroMenu,
      renderMacroDetail: renderMacroDetail,
      renderSim: renderSim,
      stopSimAnim: stopSimAnim
    };
  }

  root.CGExtViews = makeViews;
})(typeof window !== 'undefined' ? window : globalThis);
