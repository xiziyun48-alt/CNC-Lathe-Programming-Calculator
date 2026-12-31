/**
 * Exact JavaScript numeric rules matching the original app (IEEE-754 binary64).
 * Works in both Android WebView (window.CGNum) and Node/test environments.
 */
(function (root) {
  'use strict';

  function wround(n, t) {
    var e = parseFloat(n).toFixed(t);
    if (e === 'NaN' || e === 'Infinity' || e === '-Infinity') return e;
    if (1 == (e % 1 == 0)) {
      return Math.round(e);
    }
    while (e.charAt(e.length - 1) === '0') {
      e = e.slice(0, e.length - 1);
    }
    return e;
  }

  function fmt3(n) {
    var e = parseFloat(n).toFixed(3);
    if (e === 'NaN' || e === 'Infinity' || e === '-Infinity') return e;
    if (e.indexOf('.') !== -1) {
      while (e.endsWith('0')) e = e.slice(0, -1);
      if (e.endsWith('.')) e += '0';
    }
    if (e === '-0.0') e = '0.0';
    return e;
  }

  function appAdd(e) {
    return (e === '' || e === undefined || e === null || e === 'undefined' || e === 'null' || e === 'NaN' || (typeof e === 'number' && isNaN(e)))
      ? '-5'
      : e;
  }

  function isEmpty(v) {
    return v === undefined || v === null || v === '';
  }

  function isMissing(v) {
    return String(appAdd(v)) === '-5';
  }

  function degTan(x) { return Math.tan(Number(x) * Math.PI / 180); }
  function degSin(x) { return Math.sin(Number(x) * Math.PI / 180); }
  function degCos(x) { return Math.cos(Number(x) * Math.PI / 180); }
  function degAtan(x) { return 180 / Math.PI * Math.atan(Number(x)); }
  function degAsin(x) { return 180 / Math.PI * Math.asin(Number(x)); }
  function degAcos(x) { return 180 / Math.PI * Math.acos(Number(x)); }

  var api = {
    wround: wround,
    fmt3: fmt3,
    appAdd: appAdd,
    isEmpty: isEmpty,
    isMissing: isMissing,
    degTan: degTan,
    degSin: degSin,
    degCos: degCos,
    degAtan: degAtan,
    degAsin: degAsin,
    degAcos: degAcos
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.CGNum = api;
})(typeof window !== 'undefined' ? window : globalThis);
