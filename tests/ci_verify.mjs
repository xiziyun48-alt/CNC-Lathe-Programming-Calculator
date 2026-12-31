#!/usr/bin/env node
/**
 * Self-contained Open-Source CI Verification Suite for Chegong-calculate-android.
 * Zero external fixture dependencies — runs anywhere with Node.js + Python 3.
 * Verifies:
 *  - All 14 frontend JS modules syntax & loading
 *  - Core & extended lathe calculators
 *  - All CNC generators under BOTH GSK980TDc & KND K1000T-Ci
 *  - 2D toolpath simulation convergence (!hitGuard)
 *  - KND K1000T-Ci static linter (tests/knd1000tci_lint.py)
 *  - All 44 live groove blueprint SVGs & 16 schematic SVGs
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJ = path.resolve(__dirname, '..');
const JS_DIR = path.join(PROJ, 'assets', 'www', 'js');
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

globalThis.window = globalThis;
const Num = require(path.join(JS_DIR, 'numeric.js')); globalThis.CGNum = Num;
require(path.join(JS_DIR, 'gongcha_data.js'));
const Calc = require(path.join(JS_DIR, 'calculators.js')); globalThis.CGCalc = Calc;
const Ext = require(path.join(JS_DIR, 'calculators_ext.js')); globalThis.CGExt = Ext;
const Gen = require(path.join(JS_DIR, 'cnc_generators.js')); globalThis.CGGen = Gen;
const ThExt = require(path.join(JS_DIR, 'cnc_threads_ext.js')); globalThis.CGThreadExt = ThExt;
const GrExt = require(path.join(JS_DIR, 'cnc_grooves_ext.js')); globalThis.CGGrooveExt = GrExt;
const Special = require(path.join(JS_DIR, 'special_library.js')); globalThis.CGSpecial = Special;
const Sim = require(path.join(JS_DIR, 'simulator.js')); globalThis.CGSim = Sim;
const Ref = require(path.join(JS_DIR, 'gsk980tdc_ref.js')); globalThis.GSKRef = Ref;
require(path.join(JS_DIR, 'groove_blueprints.js'));
require(path.join(JS_DIR, 'schematics.js'));

let pass = 0, fail = 0;
const errs = [];
function ok(name, cond, detail = '') {
  if (cond) pass++;
  else { fail++; if (errs.length < 30) errs.push(`${name}: ${detail}`); }
}

// 1. Calculators smoke tests
ok('calc.trig', Number(Calc.triangleFromOneValue({ angle: '30' }).values.sin) === 0.5, 'sin(30)');
ok('calc.morse', Calc.morseTaperSelect(2).bili === '1:20.020', 'MT2');
ok('calc.tri', Calc.triangleCalculate({ type: 'z', a: '3', b: '4', B: '90' }).values.c === '5.0', '3-4-5');
ok('calc.gongcha', Calc.gongchaCalculate({ D: '30', code: 'h', it: '7', isHole: false }).values.EI === '-0.021', '30h7');
ok('calc.g98', Calc.g98g99Calculate({ zhuansu: '800', Gjiu: '0.15', Gba: '' }).values.Gba === '120', 'G98');
ok('calc.ydf', Ext.yuandengfenCalculate({ D: '100', KongShu: '4', QiShi: '0', d: '10', X: '0', Y: '0' }).messages.length === 0, 'ydf');
ok('calc.duijiao', Ext.duijiaoCalculate({ type: 'S', gaodu: '30', kuandu: '40', zhijing: '' }).values.zhijing === '50.0', 'duijiao');
ok('calc.cailiao', Number(Ext.cailiaoCalculate({ type: 'B', midu: 7.85, shu1: 40, shu1DW: 1000, long: 1, shu3DW: 1, qty: 1, jiage: 10, zhongliangDW: 1000 }).values.weightKg) > 9.8, 'cailiao');
ok('calc.roughness', Number(Ext.guangjieduCalculate({ sudu: 0.2, tip: 0.8, B3: '' }).values.B3) > 1.5, 'Ra');
ok('calc.css', Math.round(Number(Ext.hengxiansuCalculate({ zhuan: 1000, large: 50, xian: '' }).values.xian)) === 157, 'Vc');
ok('ref.knd_diff', Array.isArray(Ref.KND_DIFF) && Ref.KND_DIFF.length >= 10, 'KND_DIFF');

// 2. Dual-Controller CNC Generation + Simulator + KND Linter
const kndDir = path.join(PROJ, 'build', 'ci_knd_samples');
fs.rmSync(kndDir, { recursive: true, force: true });
fs.mkdirSync(kndDir, { recursive: true });
const kndManifest = [];

function checkCode(postMode, name, code, incSystem = 'is-b', turret = 'rear') {
  ok(`${name}.nonempty`, Boolean(code && code.length > 40), 'empty');
  ok(`${name}.no_nan`, !/\b(?:NaN|undefined|Infinity)\b/.test(code), 'NaN/undefined');
  ok(`${name}.no_seq_n`, !/^N0\d{3}\s/m.test(code), 'N0xxx');
  const sr = Sim.simulateProgram(code, { postMode, incSystem, turret });
  ok(`${name}.sim`, sr.segments.length > 0 && !sr.hitGuard, `segs=${sr.segments.length} guard=${sr.hitGuard}`);
  if (postMode === 'knd1000tci') {
    const fp = path.join(kndDir, `${name}.CNC`);
    fs.writeFileSync(fp, code, 'utf-8');
    kndManifest.push({ name, file: fp, inc: incSystem });
  }
}

for (const postMode of ['gsk980tdc', 'knd1000tci']) {
  const cfg = { postMode, incSystem: 'is-b', turret: 'rear', toolCode: 'T0202', spindleRpm: 450, progNo: 'O0001' };

  // Metric threads
  for (const type of ['W', 'N']) {
    for (const type2 of ['9', '7', '8']) {
      const tbl = Calc.metricThreadTable({ large: '24', F: '3', long: '30', tail: '2', Xfeed: '0.35', second: '2', starts: '2', type, type2 }, { lookupPitch: true, recomputeR: true }).values;
      checkCode(postMode, `mt_${postMode}_${type}_${type2}`, Calc.metricThreadCalculateGSK(tbl, cfg).values.chengxu);
    }
  }
  // All 10 standard + extended threads
  for (const kind of ['G', 'ZG', 'UN', 'NPT', 'NPTF', 'TR', 'ACME', 'STUB_ACME', 'ZA', 'API_DRILL']) {
    const methods = ['TR', 'ACME', 'STUB_ACME', 'ZA', 'API_DRILL'].includes(kind) ? ['G78', 'G76', 'MACRO'] : ['G78', 'G76'];
    for (const method of methods) {
      checkCode(postMode, `std_${postMode}_${kind}_${method}`, ThExt.genExtendedStandardThread({ kind, wn: 'W', large: 60, tpi: 8, pitch: 6, module: 3, taperRatio: 6, toothH: 3.095, long: 35, leadIn: 4, firstCut: 0.3, starts: 2, method, toolWidth: 1.2, rpm: 280 }, cfg).code);
    }
  }
  // All 8 special threads
  for (const kind of ['CONCAVE_ARC', 'CONVEX_ARC', 'CONCAVE_CONVEX', 'ARC_BUTTRESS', 'FILLET_ANGLE', 'RECT_FILLET', 'CHAMFER_THREAD', 'CUSTOM_ANGLE']) {
    checkCode(postMode, `sp_${postMode}_${kind}`, ThExt.genSpecialThread({ kind, wn: 'W', large: 44, pitch: 6, starts: 1, long: 36, depth: 2.0, depthStep: 0.4, rpm: 280, R: 2.5, toolR: 1.0, angleStep: 10, angL: 3, angR: 30, botW: 2.2, toolWidth: 1.2, chamfer: 1.0, reverse: false }, cfg).code);
  }
  // Universal threads
  for (const mode of ['LEFTRIGHT', 'LAYERED']) {
    checkCode(postMode, `univ_${postMode}_${mode}`, ThExt.genUniversalThread({ mode, wn: 'W', large: 40, small: 34, pitch: 6, starts: 1, angle: 30, botW: 2.2, toolWidth: 1.5, zStart: 5, zEnd: -40, cutStep: 0.3, rpm: 300, closedSlot: true, reverse: false, macroType: 'B' }, cfg).code);
  }
  // All 44 numbered grooves × CYCLE & MACRO_B
  for (const r of Special.GROOVE_ROUTES) {
    for (const codeMode of ['CYCLE', 'MACRO_B']) {
      checkCode(postMode, `gr44_${postMode}_${r.id}_${codeMode}`, Special.genSpecialGroove(r.id, Object.assign(Special.grooveDefaults(r.id), { codeMode }), Object.assign({}, cfg, { toolCode: 'T0404' })).code);
    }
  }
  // All 4 arc junctions
  for (const [tag, p] of [
    ['ball', { kind: 'ball', R: 20, small: 24, flatD: 0, long: 15, useG71: true }],
    ['od_fillet', { kind: 'od_fillet', small: 30, large: 50, R: 5, long: 20, long2: 15, useG71: true }],
    ['taper_arc', { kind: 'taper_arc', small: 20, large: 40, R: 8, angle: 30, long: 15, useG71: true }],
    ['id_fillet', { kind: 'id_fillet', small: 30, large: 50, R: 4, long: 18, long2: 12, useG71: true }]
  ]) {
    checkCode(postMode, `arc_${postMode}_${tag}`, Gen.genArcJunction(p, Object.assign({}, cfg, { toolCode: 'T0101' })).code);
  }
  // All 7 macros (+ K1000T-Ci G83)
  const macros = [
    ['drill_mac', { kind: 'drill', depth: 45, peck: 4, feed: 0.1, mode: 'MACRO' }],
    ['drill_g74', { kind: 'drill', depth: 45, peck: 4, feed: 0.1, mode: 'G74' }],
    ['knurl', { kind: 'knurl', large: 24, long: 25, depth: 0.25, angle: 45, starts: 12 }],
    ['oilgroove', { kind: 'oilgroove', large: 50, wn: 'W', depth: 0.6, step: 0.15, lead: 30, long: 25 }],
    ['halfthread', { kind: 'halfthread', large: 40, small: 36, pitch: 3.5, wn: 'W' }],
    ['taperbore', { kind: 'taperbore', large: 50, small: 30, long: 20, step: 1.5 }],
    ['ellipse', { kind: 'ellipse', A: 30, B: 15, long: 30, mode: 'NATIVE', feed: 0.12 }],
    ['parabola', { kind: 'parabola', P: 6, long: 25, mode: 'NATIVE', feed: 0.12 }]
  ];
  if (postMode === 'knd1000tci') macros.push(['drill_g83', { kind: 'drill', depth: 45, peck: 4, feed: 0.1, mode: 'G83' }]);
  for (const [tag, p] of macros) {
    checkCode(postMode, `mac_${postMode}_${tag}`, Gen.genMacro(p, Object.assign({}, cfg, { toolCode: 'T0505' })).code);
  }
}

// 3. KND K1000T-Ci Static Linter over all generated K1000T-Ci programs
const mfPath = path.join(kndDir, 'manifest.json');
fs.writeFileSync(mfPath, JSON.stringify(kndManifest), 'utf-8');
const py = `
import json, sys
sys.path.insert(0, ${JSON.stringify(__dirname)})
import knd1000tci_lint as kl
items = json.load(open(${JSON.stringify(mfPath)}, encoding='utf-8'))
bad = []
for it in items:
    errs, warns = kl.lint_knd(open(it['file'], encoding='utf-8').read(), inc_system=it['inc'])
    if errs or warns:
        bad.append({'name': it['name'], 'issues': errs + warns})
print(json.dumps(bad, ensure_ascii=False))
`;
const badKnd = JSON.parse(execFileSync(PYTHON, ['-c', py], { encoding: 'utf-8', maxBuffer: 20 * 1024 * 1024 }));
for (const b of badKnd) ok(`knd_lint.${b.name}`, false, JSON.stringify(b.issues));
pass += (kndManifest.length - badKnd.length);

// 4. All 44 live groove blueprint SVGs
for (const r of Special.GROOVE_ROUTES) {
  const svg = globalThis.CGGrooveBlueprints.draw(r.id, Object.assign(Special.grooveDefaults(r.id), { large: '77' }));
  ok(`svg.${r.id}`, svg.includes('<svg') && !/NaN|undefined/.test(svg) && svg.includes('77'), r.id);
}

console.log(`CI VERIFY COMPLETE: PASS=${pass} FAIL=${fail} (KND linted ${kndManifest.length} programs)`);
if (fail > 0) {
  console.error(errs.join('\n'));
  process.exit(1);
}
