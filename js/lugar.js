/* ------------------------------------------------------------------
   La Portiella · lugar.js · «Hasta Brañagallones» (agente Lugar 3D)
   window.Portiella.lugar.montar(el, { movimiento, densidad, webgl }) → { destruir(), estado(), ver3d(), verPlano(), irA(km) }

   La casa (Bueres 60 en el Catastro) modelada desde sus fotos en su ladera y, con
   el scroll, un vuelo que sigue la carretera real (OSRM/OSM) hasta Bezanes y la
   pista hasta la vega de Brañagallones, en el Parque Natural de Redes. Relieve
   (MDT05/MDT25) y ortofoto (PNOA) del IGN, CC BY 4.0, a escala real. Cumbres y
   pueblos rotulados solo si existen en OpenStreetMap. El sol y la luna son los de
   ahora (Portiella.ahora(), que admite ?fecha= y ?hora=) y el relieve echa su
   sombra: se calcula en el navegador marchando por las alturas hacia el sol.
   - Three.js 0.160.0, copia propia en vendor/, pedido con import() solo cuando
     hace falta (nunca en el móvil antes de pulsar el botón).
   - Plan B en el mismo hueco (sin WebGL, movimiento reducido, «sobria», ahorro de
     datos, ?ligera, móvil antes del botón, navegador automatizado y mientras carga
     el 3D): el perfil de altura real del camino, con sus hitos, y su planta.
   El HTML que trae `el` es el respaldo: se guarda y se repone al destruir.
   Parámetros: ?fps · ?sin-webgl · ?ligera · ?lugar=3d (fuerza el 3D en un
   navegador automatizado; solo para pruebas).
   Sale del lugar.js de Camín de Muniellos (mismo utillaje; casa, camino y textos propios).
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var A = (window.Portiella = window.Portiella || {});
  if (A.lugar && A.lugar.montar) return;

  var SCRIPT = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : (typeof location !== 'undefined' ? new URL('./', location.href).href : './');
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';       // la misma huella que le ponga versionar.mjs
  var BASE = RAIZ + 'img/lugar/';
  var RUTA = RAIZ + 'data/lugar-ruta.json' + VER;
  var ESCENA = RAIZ + 'data/lugar-escena.json' + VER;
  var THREE_URL = RAIZ + 'vendor/three-0.160.0.module.min.js';
  var RAD = Math.PI / 180;

  /* ============ utilidades ============ */
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (a, b, x) { var t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hexA = function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); };
  var mezcla = function (a, b, t) { var x = hexA(a), y = hexA(b); return '#' + x.map(function (v, i) { return pad(Math.round(lim(lerp(v, y[i], t), 0, 255)).toString(16)); }).join(''); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var coma = function (v, d) { return v.toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var miles = function (v) { var n = Math.round(v), t = String(Math.abs(n)); if (t.length > 3) t = t.slice(0, -3) + '.' + t.slice(-3); return (n < 0 ? '−' : '') + t; };   // 1.238 m, como en su web
  var RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  var rumbo = function (az) { return RUMBOS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; };
  function ahora() { try { if (A.ahora) { var f = A.ahora(); if (f instanceof Date && !isNaN(f)) return f; } } catch (e) { /* sin ahora.js */ } return new Date(); }
  var fmtHora = null;
  function horaDe(f) {
    try { fmtHora = fmtHora || new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }); return fmtHora.format(f); }
    catch (e) { return pad(f.getHours()) + ':' + pad(f.getMinutes()); }
  }

  /* ============ el sol (fórmulas de la NOAA / Meeus; validado contra JPL Horizons en scripts/lugar-sol.mjs) ============ */
  // { azimut (desde el norte, hacia el este), altura (aparente, con refracción), alturaGeometrica } en grados
  function sol(f, lat, lon) {
    var jd = f.valueOf() / 864e5 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T), Mr = M * RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
    var om = (125.04 - 1934.136 * T) * RAD;
    var lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    var eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om)) * RAD;
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var y = Math.tan(eps / 2); y *= y;
    var L0r = L0 * RAD;
    var eqT = 4 / RAD * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
    var minUTC = (((f.valueOf() % 864e5) + 864e5) % 864e5) / 6e4;
    var tst = (((minUTC + eqT + 4 * lon) % 1440) + 1440) % 1440;
    var ha = (tst / 4 - 180) * RAD, la = lat * RAD;
    var cosZ = lim(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha), -1, 1);
    var geo = 90 - Math.acos(cosZ) / RAD;
    var az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / RAD + 180 + 360) % 360;
    var refr = geo > -1 ? 1.02 / Math.tan((geo + 10.3 / (geo + 5.11)) * RAD) / 60 : 0;      // Bennett, en grados
    return { azimut: az, altura: geo + refr, alturaGeometrica: geo };
  }

  /* ============ la luna (fórmulas de SunCalc, V. Agafonkin; solo para la noche) ============ */
  var J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
  var diasJ = function (f) { return f.valueOf() / 864e5 - 0.5 + J1970 - J2000; };
  var ascRec = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); };
  var declin = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); };
  function luna(f, lat, lon) {
    var d = diasJ(f), phi = RAD * lat;
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    var ra = ascRec(l, b), dec = declin(l, b);
    var Ms = RAD * (357.5291 + 0.98560028 * d), Ls = Ms + RAD * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) + RAD * 102.9372 + Math.PI;
    var sra = ascRec(Ls, 0), sdec = declin(Ls, 0);
    var H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra;
    var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
    var az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 180 + 360) % 360;
    var fi = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra));
    var inc = Math.atan2(149598000 * Math.sin(fi), dist - 149598000 * Math.cos(fi));
    var ang = Math.atan2(Math.cos(sdec) * Math.sin(sra - ra), Math.sin(sdec) * Math.cos(dec) - Math.cos(sdec) * Math.sin(dec) * Math.cos(sra - ra));
    return { alt: alt, az: az, luz: (1 + Math.cos(inc)) / 2, fase: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
  }

  /* ============ el cielo según la altura del sol ============ */
  var CIELO = [            // [altura del sol, cenit, horizonte]
    [-18, '#04060d', '#0a0f1e'],
    [-10, '#0a1230', '#22284a'],
    [-4, '#22305c', '#8a5c6c'],
    [0, '#3c5893', '#ee9e7a'],
    [5, '#5a80bd', '#f4c7a0'],
    [15, '#6c96ce', '#dce5ec'],
    [40, '#4c82c4', '#cfdeea'],
  ];
  function cieloPara(alt) {
    if (alt <= CIELO[0][0]) return { cz: CIELO[0][1], ch: CIELO[0][2] };
    for (var i = 1; i < CIELO.length; i++) {
      if (alt <= CIELO[i][0]) { var a = CIELO[i - 1], b = CIELO[i], t = (alt - a[0]) / (b[0] - a[0]); return { cz: mezcla(a[1], b[1], t), ch: mezcla(a[2], b[2], t) }; }
    }
    var u = CIELO[CIELO.length - 1]; return { cz: u[1], ch: u[2] };
  }
  function fraseCielo(f, lat, lon, fijada) {
    var s = sol(f, lat, lon), h = horaDe(f), ini = fijada ? 'A las ' + h : 'Ahora, ' + h;
    if (s.altura > 0.5) return ini + ': el sol está al ' + rumbo(s.azimut) + ', a ' + Math.round(s.altura) + '° sobre el horizonte.';
    if (s.altura > -6) return ini + ': el sol está justo bajo el horizonte, al ' + rumbo(s.azimut) + '.';
    var l = luna(f, lat, lon);
    return ini + ': es de noche en el valle' + (l.alt > 0 && l.luz > 0.05 ? '; la luna está al ' + rumbo(l.az) + ', a ' + Math.round(l.alt) + '°.' : '.');
  }

  /* ============ interpolación monótona (Hermite con tangentes de Fritsch-Butland), como en scripts/lugar-datos.py ============ */
  function monotona(ps, vs) {
    var n = ps.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]);
    m[0] = 0; m[n - 1] = 0;
    for (i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
      var h0 = ps[i] - ps[i - 1], h1 = ps[i + 1] - ps[i];
      m[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    var k = 0;
    return function (p) {
      if (p <= ps[0]) return vs[0];
      if (p >= ps[n - 1]) return vs[n - 1];
      if (p < ps[k]) k = 0;
      while (k < n - 2 && p > ps[k + 1]) k++;
      var h = ps[k + 1] - ps[k], t = (p - ps[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * vs[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * vs[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }
  function lineal(xs, ys) {
    var k = 0, n = xs.length;
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      if (x < xs[k]) k = 0;
      while (k < n - 2 && x > xs[k + 1]) k++;
      return ys[k] + (ys[k + 1] - ys[k]) * (x - xs[k]) / (xs[k + 1] - xs[k]);
    };
  }
  function camino(vuelo) {
    var ps = vuelo.map(function (r) { return r.p; });
    var f = [0, 1, 2].map(function (k) { return monotona(ps, vuelo.map(function (r) { return r.pos[k]; })); });
    var g = [0, 1, 2].map(function (k) { return monotona(ps, vuelo.map(function (r) { return r.mira[k]; })); });
    var km = lineal(ps, vuelo.map(function (r) { return r.km; }));
    return function (p) { return { pos: [f[0](p), f[1](p), f[2](p)], mira: [g[0](p), g[1](p), g[2](p)], km: km(p) }; };
  }
  // el hito en el que se está (el último ya pasado) y el siguiente
  function hitoEn(hitos, km) {
    var i = 0;
    for (var k = 0; k < hitos.length; k++) if (hitos[k].km <= km + 0.05) i = k;
    return { actual: hitos[i], indice: i, siguiente: hitos[i + 1] || null };
  }

  /* ============ alturas: PNG RGB → metros ============ */
  function cargarAlturas(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('alturas ' + r.status); return r.blob(); })
      .then(function (b) {
        var op = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
        return (window.createImageBitmap ? createImageBitmap(b, op).catch(function () { return createImageBitmap(b); }) : Promise.reject(new Error('sin createImageBitmap')));
      })
      .then(function (bmp) {
        var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
        var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, out = new Float32Array(n);
        for (var i = 0; i < n; i++) out[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100;
        if (bmp.close) bmp.close();
        return { w: c.width, h: c.height, data: out };
      });
  }
  function muestreador(r) {
    var sx = (r.w - 1) / (r.x1 - r.x0), sz = (r.h - 1) / (r.z1 - r.z0), w = r.w, h = r.h, a = r.data;
    return function (x, z) {
      var fx = lim((x - r.x0) * sx, 0, w - 1.0001), fz = lim((z - r.z0) * sz, 0, h - 1.0001);
      var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
    };
  }
  function pesoCaja(r, x, z, b) { var d = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z); return lim(d / b, 0, 1); }

  /* ============ la sombra del relieve (en el navegador, sin GPU) ============ */
  // Para cada celda de una rejilla W × H sobre `caja`, ¿le da el sol? Marcha hacia el sol por el relieve (pasos que
  // crecen) y compara la pendiente máxima con la altura del sol, con la penumbra del disco. Escribe 0..255 en el
  // canal rojo (y en verde y azul) de `out` (RGBA), filas j0..j1. az y alt en grados; hMax: la cota más alta.
  function sombraRelieve(hFn, caja, W, H, az, alt, out, j0, j1, hMax) {
    var dx = Math.sin(az * RAD), dz = -Math.cos(az * RAD), tanS = Math.tan(alt * RAD);
    var pw = (caja.x1 - caja.x0) / W, ph = (caja.z1 - caja.z0) / H, wd = 0.0047 * (1 + tanS * tanS);
    for (var j = j0; j < j1; j++) {
      for (var i = 0; i < W; i++) {
        var luz = 0;
        if (alt > -1) {
          var x = caja.x0 + (i + 0.5) * pw, z = caja.z0 + (j + 0.5) * ph, y = hFn(x, z) + 2, t = 30, maxT = -10;
          while (t < 14000) {
            var a = (hFn(x + dx * t, z + dz * t) - y) / t;
            if (a > maxT) { maxT = a; if (maxT > tanS + wd) break; }
            if (y + (tanS + wd) * t > hMax) break;
            t += Math.min(t * 0.14 + 18, 220);
          }
          luz = suave(-wd, wd, tanS - maxT);
        }
        var k = (j * W + i) * 4, v = Math.round(luz * 255);
        out[k] = v; out[k + 1] = v; out[k + 2] = v; out[k + 3] = 255;
      }
    }
  }

  /* ============ texturas dibujadas (ligeras) ============ */
  function azar(semilla) { var s = semilla >>> 0 || 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function lienzo(lado, pintar, alto) { var c = document.createElement('canvas'); c.width = lado; c.height = alto || lado; pintar(c.getContext('2d'), lado, alto || lado); return c; }
  function ruidoPlano(g, L, r, k) {
    var im = g.getImageData(0, 0, L, L), d = im.data;
    for (var i = 0; i < d.length; i += 4) { var n = (r() - 0.5) * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0);
  }
  // la planta baja y las esquinas: sillarejo de arenisca gris parda y ocre, con junta clara (su foto «cascayu-6»)
  function texPiedra(semilla) {
    return lienzo(512, function (g, L) {
      var r = azar(semilla);
      g.fillStyle = '#b3a58e'; g.fillRect(0, 0, L, L);
      var y = 0;
      while (y < L) {
        var hh = 26 + r() * 26, x = -r() * 60;
        while (x < L + 60) {
          var ww = 40 + r() * 64, q = r();
          var base = q < 0.4 ? '#6d665e' : q < 0.66 ? '#8c6e4f' : q < 0.84 ? '#5a554f' : '#a0805a';
          g.fillStyle = mezcla(base, r() < 0.5 ? '#3f3b37' : '#cdbb9c', r() * 0.28);
          g.beginPath();
          g.moveTo(x + 3, y + 3 + (r() - 0.5) * 3); g.lineTo(x + ww - 3, y + 3 + (r() - 0.5) * 3); g.lineTo(x + ww - 3 + (r() - 0.5) * 3, y + hh - 3); g.lineTo(x + 3 + (r() - 0.5) * 3, y + hh - 3);
          g.closePath(); g.fill();
          g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x + 3, y + hh - 6, ww - 6, 3);
          g.fillStyle = 'rgba(255,240,215,.08)'; g.fillRect(x + 3, y + 3, ww - 6, 3);
          x += ww;
        }
        y += hh;
      }
      ruidoPlano(g, L, r, 14);
    });
  }
  function texRevoco(base, semilla) {
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      ruidoPlano(g, L, r, 9);
      for (var k = 0; k < 26; k++) { g.fillStyle = 'rgba(70,40,30,' + (r() * 0.035).toFixed(3) + ')'; g.fillRect(r() * L, r() * L, 10 + r() * 40, 2 + r() * 30); }
    });
  }
  function texMadera(base, semilla) {       // tablas verticales con veta
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      for (var x = 0; x < L; x += 32) {
        g.fillStyle = mezcla(base, r() < 0.5 ? '#2a1a0e' : '#c79a62', r() * 0.22); g.fillRect(x, 0, 31, L);
        g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(x + 31, 0, 1.5, L);
      }
      for (var k = 0; k < 160; k++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '40,24,10' : '190,140,90') + ',' + (0.05 + r() * 0.1).toFixed(2) + ')'; g.fillRect(r() * L, r() * L, 1 + r() * 2, 20 + r() * 80); }
    });
  }
  function texTeja(semilla) {               // teja curva parda en hileras (canales y cobijas), cada pieza con su tono
    return lienzo(256, function (g, L) {
      var r = azar(semilla), fh = L / 8, cw = L / 10;
      g.fillStyle = '#3e2a22'; g.fillRect(0, 0, L, L);
      for (var j = 0; j < 8; j++) {
        for (var i = 0; i < 10; i++) {
          var x = i * cw + (j % 2) * cw / 2, y = j * fh, c = mezcla('#6e4c40', r() < 0.5 ? '#4f362d' : '#8a6152', r() * 0.6);
          var gr = g.createLinearGradient(x, 0, x + cw, 0); gr.addColorStop(0, mezcla(c, '#2a1c16', 0.45)); gr.addColorStop(0.5, mezcla(c, '#b08876', 0.18)); gr.addColorStop(1, mezcla(c, '#2a1c16', 0.45));
          g.fillStyle = gr; g.fillRect(x + 1, y + 1, cw - 2, fh - 1);
          g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 1, y + fh - 4, cw - 2, 3);
          if (x + cw > L) { g.fillStyle = gr; g.fillRect(x - L + 1, y + 1, cw - 2, fh - 1); }
        }
      }
      ruidoPlano(g, L, r, 10);
    });
  }
  function texLadrillo(base, semilla) {     // ladrillo visto de las chimeneas y los pilares de la terraza
    return lienzo(128, function (g, L) {
      var r = azar(semilla), fh = L / 8, cw = L / 4;
      g.fillStyle = '#d8cbb8'; g.fillRect(0, 0, L, L);
      for (var j = 0; j < 8; j++) for (var i = -1; i < 4; i++) {
        var x = i * cw + (j % 2) * cw / 2;
        g.fillStyle = mezcla(base, r() < 0.5 ? '#5a2618' : '#d89a7a', r() * 0.3); g.fillRect(x + 1.5, j * fh + 1.5, cw - 3, fh - 3);
      }
      ruidoPlano(g, L, r, 10);
    });
  }
  function texBaldosa(semilla) {            // la baldosa de barro de las terrazas
    return lienzo(128, function (g, L) {
      var r = azar(semilla), n = 4, c = L / n;
      g.fillStyle = '#d9cbb7'; g.fillRect(0, 0, L, L);
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { g.fillStyle = mezcla('#9c5a40', r() < 0.5 ? '#7d4632' : '#b8745a', r() * 0.5); g.fillRect(i * c + 1.5, j * c + 1.5, c - 3, c - 3); }
      ruidoPlano(g, L, r, 8);
    });
  }
  function texMosaico(semilla) {            // la mesa de mosaico de la terraza (su foto «El-Sucu-1»): anillos de teselas
    return lienzo(128, function (g, L) {
      var r = azar(semilla), c = L / 2;
      g.fillStyle = '#e9e2d4'; g.fillRect(0, 0, L, L);
      [[60, '#e9e2d4'], [52, '#b9653f'], [44, '#e9e2d4'], [36, '#7c8a92'], [26, '#e9e2d4'], [16, '#b9653f'], [7, '#e9e2d4']].forEach(function (a) {
        for (var k = 0; k < 40; k++) { var t0 = k / 40 * Math.PI * 2; g.beginPath(); g.moveTo(c, c); g.arc(c, c, a[0], t0, t0 + Math.PI * 2 / 40 - 0.03); g.closePath(); g.fillStyle = mezcla(a[1], '#ffffff', r() * 0.2); g.fill(); }
      });
    });
  }
  function texTejado(semilla) {             // hileras neutras: el color de cada tejado del pueblo lo pone la ortofoto
    return lienzo(128, function (g, L) {
      var r = azar(semilla); g.fillStyle = '#e4e2de'; g.fillRect(0, 0, L, L);
      for (var j = 0; j < 8; j++) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, (j + 1) * L / 8 - 2, L, 2); }
      ruidoPlano(g, L, r, 20);
    });
  }

  /* ============ el perfil del camino (SVG): lo usan el plan B, la espera del 3D y la tira del vuelo ============ */
  // ruta: [[lon, lat, cota, km], …]. Devuelve { linea, lineaCarretera, lineaPista, area, X(km), Y(cota), exageracion } en un viewBox de W × H.
  function perfil(rd, o) {
    var W = o.w, H = o.h, mi = o.izq || 0, md = o.der || 0, ma = o.arriba || 0, mb = o.abajo || 0;
    var R = rd.ruta, kmF = R[R.length - 1][3], kmP = rd.tramos[1].desde;
    var c0 = Math.floor((rd.cotaMin - 30) / 100) * 100, c1 = Math.ceil((rd.cotaMax + 20) / 100) * 100;
    var X = function (km) { return mi + (W - mi - md) * km / kmF; };
    var Y = function (c) { return H - mb - (H - ma - mb) * (c - c0) / (c1 - c0); };
    var tramo = function (f) { var d = ''; R.forEach(function (p) { if (f(p[3])) d += (d ? 'L' : 'M') + X(p[3]).toFixed(1) + ' ' + Y(p[2]).toFixed(1); }); return d; };
    var linea = tramo(function () { return true; });
    var area = linea + 'L' + X(kmF).toFixed(1) + ' ' + (H - mb) + 'L' + X(0).toFixed(1) + ' ' + (H - mb) + 'Z';
    var exag = ((H - ma - mb) / (c1 - c0)) / ((W - mi - md) / (kmF * 1000));
    return { linea: linea, lineaCarretera: tramo(function (k) { return k <= kmP + 1e-6; }), lineaPista: tramo(function (k) { return k >= kmP - 1e-6; }),
      area: area, X: X, Y: Y, c0: c0, c1: c1, kmF: kmF, kmP: kmP, exageracion: exag };
  }
  function cotaEn(rd) { return lineal(rd.ruta.map(function (p) { return p[3]; }), rd.ruta.map(function (p) { return p[2]; })); }

  /* ============ módulo ============ */
  function montar(el, opciones) {
    opciones = opciones || {};
    var q = new URLSearchParams(location.search);
    var reduce = opciones.movimiento === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sobria = opciones.densidad === 'sobria';
    var movil = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
    var ligera = q.has('ligera');                                                 // la versión ligera: plan B, sin 3D
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var forzar3d = q.get('lugar') === '3d';                                       // solo para pruebas
    var automatizado = !!navigator.webdriver && !forzar3d;                         // Playwright: nunca pinta el 3D
    var sinWebgl = opciones.webgl === false || q.has('sin-webgl') || automatizado;
    if (!sinWebgl && !sobria && !reduce && !ligera && !forzar3d) {
      try { var cv0 = document.createElement('canvas'); sinWebgl = !cv0.getContext('webgl2'); } catch (e) { sinWebgl = true; }
    }
    var puede3d = !sinWebgl && !sobria && !reduce && !ligera;
    var auto3d = puede3d && !movil && !ahorro;
    var fijada = A.deprueba !== undefined ? !!A.deprueba : (q.has('hora') || q.has('fecha'));
    var respaldo = el.innerHTML;
    var estado = { modo: 'plano', destruido: false, error3d: null, cargado: false, p: 0, pVis: 0, km: 0, calidad: 0, hito: '' };
    var escuchas = [];
    var escucha = function (o, ev, fn, op) { o.addEventListener(ev, fn, op); escuchas.push(function () { o.removeEventListener(ev, fn, op); }); };
    var t3 = null, meta = null, rd = null, cargando = null, intervalo = 0, cotaDe = null, planoB = null, tira = null;

    /* ---------- DOM ---------- */
    el.classList.add('lugar-mod');
    el.innerHTML =
      '<div class="lugar__pista">' +
        '<div class="lugar__escenario">' +
          '<p class="lugar__sr" data-l="resumen"></p>' +
          '<p class="lugar__botones"><button type="button" class="lugar__btn lugar__btn--suave" data-l="saltar">Saltar el vuelo</button>' +
          '<button type="button" class="lugar__btn lugar__btn--suave" data-l="aplano">Ver el perfil</button></p>' +
          '<div class="lugar__espera" data-l="espera"><div class="lugar__espera-perfil" data-l="esperaPerfil"></div><p class="lugar__aviso" data-l="aviso" role="status"></p></div>' +
          '<div class="lugar__rotulos" aria-hidden="true"></div>' +
          '<div class="lugar__hud" aria-hidden="true">' +
            '<p class="lugar__cota"><b class="lugar__cota-n" data-l="cota">703</b><span class="lugar__cota-u">m</span></p>' +
            '<p class="lugar__km"><span data-l="km">km 0,0</span><span class="lugar__km-de" data-l="kmDe"></span><span class="lugar__tramo" data-l="tramo"></span></p>' +
            '<p class="lugar__hito"><b data-l="hito"></b><span data-l="hitoSub"></span></p>' +
            '<p class="lugar__sig" data-l="sig"></p>' +
          '</div>' +
          '<p class="lugar__cielo" data-l="cielo3d"></p>' +
          '<div class="lugar__tira" data-l="tira"></div>' +
          '<p class="lugar__creditos">Relieve y ortofoto: IGN (CC BY 4.0) · Camino, pueblos y cumbres: OpenStreetMap · Casa: Catastro</p>' +
        '</div>' +
      '</div>' +
      '<div class="lugar__planob">' +
        '<div class="lugar__cifras" data-l="cifras"></div>' +
        '<figure class="lugar__perfil">' +
          '<div class="lugar__perfil-marco" data-l="perfilMarco" tabindex="0" role="group" aria-label="Perfil de altura del camino, de la casa a la vega de Brañagallones. Se puede desplazar en horizontal."></div>' +
          '<figcaption data-l="perfilPie"></figcaption>' +
        '</figure>' +
        '<div class="lugar__recorre">' +
          '<label class="lugar__regla"><span class="lugar__regla-tit">Recorre el camino</span>' +
          '<input type="range" data-l="regla" min="0" max="24.5" step="0.1" value="0" aria-label="Kilómetro del camino, de la casa a la vega de Brañagallones"></label>' +
          '<p class="lugar__lectura" data-l="lectura" aria-live="polite"></p>' +
        '</div>' +
        '<div class="lugar__abajo">' +
          '<ol class="lugar__lista" data-l="lista"></ol>' +
          '<figure class="lugar__planta"><div data-l="planta"></div><figcaption>El camino visto desde arriba, con el norte arriba: la carretera en trazo lleno y la pista en discontinuo.</figcaption></figure>' +
        '</div>' +
        '<p class="lugar__cielo" data-l="cielo2d"></p>' +
        '<p class="lugar__acciones"><button type="button" class="lugar__btn" data-l="a3d" hidden>Ver el vuelo en 3D</button></p>' +
      '</div>' +
      '<p class="lugar__fuente">Relieve MDT05 y MDT25 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0), a escala real y sin exagerar. Carretera, pista, pueblos y cumbres © colaboradores de OpenStreetMap (ODbL); los kilómetros y minutos de la carretera, calculados con OSRM. Planta de la casa © Dirección General del Catastro. El sol y la luna se calculan en tu navegador para Bueres.</p>';
    var $ = function (k, raiz) { return (raiz || el).querySelector('[data-l="' + k + '"]'); };
    var pista = el.querySelector('.lugar__pista'), escenario = el.querySelector('.lugar__escenario');
    var capaRot = el.querySelector('.lugar__rotulos');
    var aviso = $('aviso');
    var avisar = function (t) { aviso.textContent = t || ''; };

    function ponModo(m) {
      estado.modo = m;
      el.dataset.modo = m;
      $('a3d').hidden = !(puede3d && m === 'plano' && !estado.error3d);
      if (t3) t3.activo(m === '3d');
    }

    /* ---------- el cielo de ahora (texto) ---------- */
    function ponCielo() {
      if (!meta) return;
      var f = ahora(), t = fraseCielo(f, meta.lat, meta.lon, fijada);
      $('cielo3d').textContent = t; $('cielo2d').textContent = t + ' En el 3D, la luz, la luna y las sombras del relieve son las de este momento.';
      if (t3) t3.luces(f);
    }

    /* ---------- el camino: km → cota, tramo, hito ---------- */
    var enPista = function (km) { return km >= rd.tramos[1].desde - 0.005; };
    function ponKm(km) {
      if (!rd) return;
      estado.km = km;
      var h = hitoEn(rd.hitos, km), c = cotaDe(km);
      estado.hito = h.actual.nombre;
      $('cota').textContent = miles(c);
      $('km').textContent = 'km ' + coma(km);
      $('tramo').textContent = km < 0.02 ? 'Bueres' : enPista(km) ? 'pista de tierra' : 'carretera';
      $('hito').textContent = h.actual.nombre;
      $('hitoSub').textContent = (h.actual.tipo === 'casa' ? 'Bueres · ' + miles(rd.casa.cota) + ' m' : 'km ' + coma(h.actual.km) + ' · ' + miles(h.actual.cota) + ' m') + (h.actual.detalle ? ' · ' + h.actual.detalle : '');
      $('sig').textContent = h.siguiente ? 'Siguiente: ' + h.siguiente.nombre + ', a ' + coma(Math.max(0, h.siguiente.km - km)) + ' km' : 'Fin del camino: la vega de Brañagallones, en el corazón de Redes.';
      if (tira) tira.mover(km, h.indice);
    }
    function irA(km) {
      if (!meta) return;
      if (estado.modo !== '3d') { if (planoB) planoB.mover(km); return; }
      var tr = meta.tramos, p = km <= 0 ? 0 : km >= meta.kmFinal ? 1 : tr.sale + (tr.llega - tr.sale) * km / meta.kmFinal;
      var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
      window.scrollTo({ top: r.top + window.scrollY + p * largo, behavior: reduce ? 'auto' : 'smooth' });
    }

    /* ---------- la tira del vuelo: el perfil en pequeño (la pista, rayada) con los hitos como botones ---------- */
    function montarTira() {
      var P = perfil(rd, { w: 1000, h: 60, arriba: 8, abajo: 2 }), caja = $('tira'), xp = P.X(P.kmP);
      caja.innerHTML = '<svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="lugar-hecho"><rect data-l="hecho" x="0" y="0" width="0" height="60"/></clipPath>' +
        '<clipPath id="lugar-pista"><rect x="' + xp.toFixed(1) + '" y="0" width="' + (1000 - xp).toFixed(1) + '" height="60"/></clipPath>' +
        '<pattern id="lugar-rayas" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="7" fill="rgba(255,255,255,.3)"/></pattern></defs>' +
        '<path class="lugar__tira-area" d="' + P.area + '"/><path fill="url(#lugar-rayas)" clip-path="url(#lugar-pista)" d="' + P.area + '"/><path class="lugar__tira-hecho" clip-path="url(#lugar-hecho)" d="' + P.area + '"/>' +
        '<path class="lugar__tira-linea" d="' + P.lineaCarretera + '"/><path class="lugar__tira-linea lugar__tira-linea--pista" d="' + P.lineaPista + '"/></svg><span class="lugar__tira-cursor" data-l="cursor"></span>' +
        '<ol class="lugar__tira-hitos">' + rd.hitos.map(function (h, i) {
          return '<li style="left:' + (h.km / P.kmF * 100).toFixed(2) + '%" class="es-' + h.tipo + '"><button type="button" data-i="' + i + '" title="' + esc(h.nombre) + ' · km ' + coma(h.km) + ' · ' + miles(h.cota) + ' m"><span class="lugar__sr">Ir al km ' + coma(h.km) + ', </span><span class="lugar__tira-n">' + esc(h.nombre) + '</span></button></li>';
        }).join('') + '</ol>';
      var hecho = $('hecho', caja), cursor = $('cursor', caja), lis = [].slice.call(caja.querySelectorAll('li')), act = -1;
      escucha(caja, 'click', function (e) { var b = e.target.closest('button[data-i]'); if (b) irA(rd.hitos[+b.dataset.i].km); });
      return { mover: function (km, i) {
        var f = lim(km / P.kmF, 0, 1);
        hecho.setAttribute('width', (f * 1000).toFixed(1)); cursor.style.left = (f * 100).toFixed(2) + '%';
        if (i !== act) { act = i; lis.forEach(function (li, k) { li.classList.toggle('es-actual', k === i); li.classList.toggle('es-pasado', k < i); }); }
      } };
    }

    /* ---------- plan B: el perfil de altura real del camino, con sus hitos, y su planta ---------- */
    function svgPerfil(grande) {
      var W = 1000, H = grande ? 420 : 300;
      var IZQ = 54, DER = grande ? 70 : 22;
      var P = perfil(rd, { w: W, h: H, izq: IZQ, der: DER, arriba: grande ? 150 : 40, abajo: 34 }), xp = P.X(P.kmP), yA = grande ? 146 : 36;
      var s = '<svg class="lugar__svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Perfil de altura del camino de La Portiella a la vega de Brañagallones: ' + coma(rd.kmTotal) + ' kilómetros, de ' + miles(rd.casa.cota) + ' a ' + miles(rd.destino.cota) + ' metros; los últimos ' + coma(P.kmF - P.kmP) + ', por pista">';
      s += '<rect class="lugar__pista-fondo" x="' + xp.toFixed(1) + '" y="' + yA + '" width="' + (W - DER - xp).toFixed(1) + '" height="' + (H - 34 - yA) + '"/>';
      for (var c = P.c0; c <= P.c1; c += 100) s += '<line class="lugar__eje" x1="' + IZQ + '" x2="' + (W - DER) + '" y1="' + P.Y(c).toFixed(1) + '" y2="' + P.Y(c).toFixed(1) + '"/><text class="lugar__eje-t" x="' + (IZQ - 6) + '" y="' + (P.Y(c) + 4).toFixed(1) + '" text-anchor="end">' + miles(c) + ' m</text>';
      for (var k = 0; k <= P.kmF; k += 1) s += '<line class="lugar__marca-km' + (k % 5 ? '' : ' es-cinco') + '" x1="' + P.X(k).toFixed(1) + '" x2="' + P.X(k).toFixed(1) + '" y1="' + (H - 34) + '" y2="' + (H - (k % 5 ? 29 : 24)) + '"/>' + (k % 5 ? '' : '<text class="lugar__eje-t" x="' + P.X(k).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle">km ' + k + '</text>');
      s += '<path class="lugar__perfil-area" d="' + P.area + '"/><path class="lugar__perfil-linea" d="' + P.lineaCarretera + '"/><path class="lugar__perfil-linea lugar__perfil-linea--pista" d="' + P.lineaPista + '"/>';
      s += '<text class="lugar__tramo-t" x="' + ((IZQ + xp) / 2).toFixed(1) + '" y="' + (H - 42) + '" text-anchor="middle">carretera · ' + coma(P.kmP) + ' km</text><text class="lugar__tramo-t" x="' + ((xp + W - DER) / 2).toFixed(1) + '" y="' + (H - 42) + '" text-anchor="middle">pista · ' + coma(P.kmF - P.kmP) + ' km</text>';
      if (grande) {
        rd.hitos.forEach(function (h, i) {
          var x = P.X(h.km), y = P.Y(h.cota), y1 = 142, fin = h.tipo === 'casa' || h.tipo === 'destino';
          s += '<g class="lugar__mojon es-' + h.tipo + '" data-i="' + i + '"><line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" y2="' + y1 + '"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (fin ? 5 : 3.2) + '"/>' +
            '<text transform="translate(' + (x + 3).toFixed(1) + ' ' + (y1 - 6) + ') rotate(-52)">' + esc(h.nombre) + '<tspan class="lugar__mojon-km" dx="6">' + miles(h.cota) + ' m</tspan></text></g>';
        });
      }
      s += '<g class="lugar__cursor" data-l="cur"><line x1="0" x2="0" y1="' + yA + '" y2="' + (H - 34) + '"/><circle cx="0" cy="0" r="6"/></g></svg>';
      return { svg: s, P: P, izq: IZQ, der: DER };
    }
    function montarPlano() {
      var g = svgPerfil(true), P = g.P, marco = $('perfilMarco');
      marco.innerHTML = g.svg;
      var cur = $('cur', marco), regla = $('regla'), kmF = P.kmF, tr = rd.tramos;
      regla.max = String(Math.round(kmF * 10) / 10);
      $('cifras').innerHTML =
        '<p><b>' + coma(rd.kmTotal) + '</b><span>km de la casa a la vega de Brañagallones</span></p>' +
        '<p><b>' + coma(tr[0].hasta) + '</b><span>km de carretera hasta Bezanes: unos ' + tr[0].minutosCoche + ' min en coche</span></p>' +
        '<p><b>' + coma(tr[1].hasta - tr[1].desde) + '</b><span>km de pista de tierra, a pie o en bici (cerrada a los coches, según OpenStreetMap)</span></p>' +
        '<p><b>' + miles(rd.casa.cota) + '<small> → </small>' + miles(rd.destino.cota) + '</b><span>metros de altura; lo más bajo, ' + miles(rd.cotaMin) + ' m, junto al Nalón</span></p>';
      $('perfilPie').textContent = 'Perfil real del camino (cotas del MDT05 del IGN). Las alturas van exageradas ×' + Math.round(P.exageracion) + ' para que se lean; en el vuelo en 3D el relieve va a escala real. La parte sombreada es la pista.';
      $('lista').innerHTML = rd.hitos.map(function (h, i) {
        return '<li class="es-' + h.tipo + '"><button type="button" data-i="' + i + '"><span class="lugar__lista-km">km ' + coma(h.km) + '</span><b>' + esc(h.nombre) + '</b><span class="lugar__lista-cota">' + miles(h.cota) + ' m</span>' +
          (h.detalle ? '<small>' + esc(h.detalle) + '</small>' : (h.tipo === 'casa' ? '<small>Bueres: de aquí sale el camino</small>' : '')) + '</button></li>';
      }).join('');
      // la planta: el camino desde arriba, norte arriba (misma escala en los dos ejes); la pista, en discontinuo
      var R = rd.ruta, kx = Math.cos(rd.casa.lat * RAD), lo0 = Infinity, lo1 = -Infinity, la0 = Infinity, la1 = -Infinity;
      R.forEach(function (p) { lo0 = Math.min(lo0, p[0]); lo1 = Math.max(lo1, p[0]); la0 = Math.min(la0, p[1]); la1 = Math.max(la1, p[1]); });
      var aw = (lo1 - lo0) * kx, ah = la1 - la0, PH = 340, m = 26, sc = (PH - 2 * m) / ah, PW = Math.round(aw * sc + 2 * m + 70);
      var px = function (lon) { return m + 34 + (lon - lo0) * kx * sc; }, py = function (lat) { return m + (la1 - lat) * sc; };
      var dDe = function (f) { var d = ''; R.forEach(function (p) { if (f(p[3])) d += (d ? 'L' : 'M') + px(p[0]).toFixed(1) + ' ' + py(p[1]).toFixed(1); }); return d; };
      $('planta').innerHTML = '<svg viewBox="0 0 ' + PW + ' ' + PH + '" role="img" aria-label="Planta del camino: de Bueres (arriba) baja al valle del Nalón, sigue por la carretera hasta Bezanes (a la derecha) y por la pista hasta la vega de Brañagallones (abajo)">' +
        '<path class="lugar__planta-linea" d="' + dDe(function (k) { return k <= P.kmP + 1e-6; }) + '"/><path class="lugar__planta-linea lugar__planta-linea--pista" d="' + dDe(function (k) { return k >= P.kmP - 1e-6; }) + '"/>' +
        rd.hitos.map(function (h) {
          var fin = h.tipo === 'casa' || h.tipo === 'destino', ancla = fin || h.tipo === 'pista', izq = px(h.lon) > PW * 0.62;
          return '<circle class="lugar__planta-hito es-' + h.tipo + '" cx="' + px(h.lon).toFixed(1) + '" cy="' + py(h.lat).toFixed(1) + '" r="' + (fin ? 5 : 2.6) + '"/>' +
            (ancla ? '<text class="lugar__planta-t" x="' + (px(h.lon) + (izq ? -9 : 9)).toFixed(1) + '" y="' + (py(h.lat) + 4).toFixed(1) + '"' + (izq ? ' text-anchor="end"' : '') + '>' + esc(h.tipo === 'destino' ? 'Brañagallones' : h.tipo === 'casa' ? 'Bueres' : h.nombre) + '</text>' : '');
        }).join('') +
        '<circle class="lugar__planta-cursor" data-l="pcur" r="6" cx="0" cy="0"/><text class="lugar__planta-n" x="' + (PW - 14) + '" y="18" text-anchor="middle">N</text><path class="lugar__planta-flecha" d="M' + (PW - 14) + ' 24v14m-4 -9l4 -6l4 6"/></svg>';
      var pcur = $('pcur'), lonDe = lineal(R.map(function (p) { return p[3]; }), R.map(function (p) { return p[0]; })), latDe = lineal(R.map(function (p) { return p[3]; }), R.map(function (p) { return p[1]; }));
      var lis = [].slice.call($('lista').querySelectorAll('li')), mojones = [].slice.call(marco.querySelectorAll('.lugar__mojon')), act = -1;
      function mover(km, desdeRegla) {
        km = lim(km, 0, kmF);
        var c = cotaDe(km), h = hitoEn(rd.hitos, km);
        cur.setAttribute('transform', 'translate(' + P.X(km).toFixed(1) + ' 0)'); cur.querySelector('circle').setAttribute('cy', P.Y(c).toFixed(1));
        pcur.setAttribute('cx', px(lonDe(km)).toFixed(1)); pcur.setAttribute('cy', py(latDe(km)).toFixed(1));
        if (!desdeRegla) regla.value = String(Math.round(km * 10) / 10);
        var cerca = Math.abs(h.actual.km - km) < 0.15;
        var txt = 'km ' + coma(km) + ' · ' + miles(c) + ' m · ' + (enPista(km) && km > tr[1].desde + 0.15 ? 'por la pista · ' : '') + (cerca ? 'en ' + h.actual.nombre : 'pasado ' + h.actual.nombre + (h.siguiente ? ', a ' + coma(h.siguiente.km - km) + ' km de ' + h.siguiente.nombre : ''));
        $('lectura').textContent = txt; regla.setAttribute('aria-valuetext', txt);
        if (h.indice !== act) { act = h.indice; lis.forEach(function (li, k) { li.classList.toggle('es-actual', k === act); }); mojones.forEach(function (g2, k) { g2.classList.toggle('es-actual', k === act); }); }
        estado.km = km; estado.hito = h.actual.nombre;
      }
      escucha(regla, 'input', function () { mover(+regla.value, true); });
      var svg = marco.querySelector('svg');
      var dePuntero = function (e) { var r = svg.getBoundingClientRect(); var x = (e.clientX - r.left) / r.width * 1000; mover((x - g.izq) / (1000 - g.izq - g.der) * kmF); };
      escucha(svg, 'pointermove', function (e) { if (e.pointerType === 'mouse' || e.buttons) dePuntero(e); });
      escucha(svg, 'pointerdown', dePuntero);
      escucha($('lista'), 'click', function (e) { var b = e.target.closest('button[data-i]'); if (b) mover(rd.hitos[+b.dataset.i].km); });
      mover(0);
      return { mover: mover };
    }

    /* ---------- datos ---------- */
    var pDatos = Promise.all([
      fetch(RUTA).then(function (r) { if (!r.ok) throw new Error('lugar-ruta.json ' + r.status); return r.json(); }),
      fetch(ESCENA).then(function (r) { if (!r.ok) throw new Error('lugar-escena.json ' + r.status); return r.json(); }),
    ]).then(function (r) {
      rd = r[0]; meta = r[1];
      if (estado.destruido) return meta;
      var cotaRuta = cotaEn(rd);
      cotaDe = function (km) { return km < 0.02 ? rd.casa.cota : cotaRuta(km); };       // en el km 0 se está en la casa, no en el arranque del camino
      $('kmDe').textContent = ' de ' + coma(rd.kmTotal);
      $('resumen').textContent = 'Vuelo en 3D sobre el relieve real desde La Portiella, en Bueres, hasta la vega de Brañagallones: ' + coma(rd.tramos[0].hasta) + ' kilómetros de carretera hasta Bezanes (' + rd.tramos[0].refs.join(', ') + '; unos ' + rd.tramos[0].minutosCoche + ' minutos en coche) y ' +
        coma(rd.tramos[1].hasta - rd.tramos[1].desde) + ' de pista, de ' + miles(rd.casa.cota) + ' a ' + miles(rd.destino.cota) + ' metros. Pasa por ' +
        rd.hitos.slice(1, -1).map(function (h) { return h.nombre + ' (km ' + coma(h.km) + ')'; }).join(', ') + '. El vuelo avanza al bajar por la página; con «Saltar el vuelo» se pasa de largo.';
      planoB = montarPlano(); tira = montarTira();
      $('esperaPerfil').innerHTML = svgPerfil(false).svg;
      ponKm(0); ponCielo();
      return meta;
    });
    pDatos.catch(function (e) { console.warn('Lugar: sin datos', e); });

    /* ---------- el 3D ---------- */
    function cargar3d() {
      if (t3) return Promise.resolve(t3);
      if (cargando) return cargando;
      avisar('Cargando el relieve de Redes…');
      var hiDef = !movil && !ahorro;
      cargando = pDatos.then(function (m) {
        var R = m.rasters, v = hiDef ? R.valle : R.valle50;
        return Promise.all([
          import(THREE_URL),
          cargarAlturas(BASE + v.archivo + VER), cargarAlturas(BASE + R.casa.archivo + VER), cargarAlturas(BASE + R.vega.archivo + VER), cargarAlturas(BASE + R.lejos.archivo + VER),
        ]).then(function (r) {
          if (estado.destruido) return null;
          var RR = {};
          [['valle', v], ['casa', R.casa], ['vega', R.vega], ['lejos', R.lejos]].forEach(function (x, i) { var b = r[i + 1]; RR[x[0]] = Object.assign({}, x[1], { w: b.w, h: b.h, data: b.data }); });
          return crear3d(r[0], m, RR, hiDef);
        });
      }).then(function (t) { return t; }, function (e) {
        estado.error3d = String((e && e.message) || e);
        console.warn('Lugar: el 3D no está disponible:', e);
        avisar(''); cargando = null; ponModo('plano');
        return null;
      });
      return cargando;
    }

    function crear3d(THREE, m, R, hiDef) {
      var cv = document.createElement('canvas');
      cv.className = 'lugar__lienzo'; cv.setAttribute('aria-hidden', 'true');
      escenario.insertBefore(cv, escenario.firstChild);
      var ren = new THREE.WebGLRenderer({ canvas: cv, antialias: hiDef, powerPreference: 'high-performance', alpha: false, stencil: false });
      var topeDPR = function () { return estado.calidad >= 1 ? 1 : (movil ? 1.25 : 1.5); };
      ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
      ren.outputColorSpace = THREE.SRGBColorSpace;
      ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
      var anis = Math.min(8, ren.capabilities.getMaxAnisotropy());
      var esc3 = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(46, 1.6, 1, 220000);
      var disponer = [];
      var guarda = function (o) { disponer.push(o); return o; };
      var i, j;
      var CAS = m.casa, DES = m.destino, VEG = m.vega, CJ = m.caja, Y0 = CAS.sueloBajo;
      var estilo = getComputedStyle(el);
      var colorDe = function (v, def) { var c = (estilo.getPropertyValue(v) || '').trim(); return /^#[0-9a-f]{6}$/i.test(c) ? c : def; };
      var COL_TRAZO = colorDe('--lugar-trazo', colorDe('--marca-texto', colorDe('--marca', '#d4564f')));

      /* --- alturas combinadas: valle (25 m; 50 en el móvil), casa (2 m), vega (5 m) y lejos (400 m). A escala real. --- */
      var hV = muestreador(R.valle), hC = muestreador(R.casa), hT = muestreador(R.vega), hL = muestreador(R.lejos);
      function altura(x, z) {
        if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return hL(x, z);
        var h = hV(x, z), w = pesoCaja(R.casa, x, z, 60);
        if (w > 0) return lerp(h, hC(x, z), w);
        w = pesoCaja(R.vega, x, z, 60);
        return w > 0 ? lerp(h, hT(x, z), w) : h;
      }
      var hMax = 0; for (i = 0; i < R.valle.data.length; i += 7) if (R.valle.data[i] > hMax) hMax = R.valle.data[i];
      hMax += 30;

      /* --- la sombra del relieve: una textura que se rehace en el navegador (por tandas) solo cuando el sol cambia --- */
      var SW = hiDef ? 300 : 150, SH = hiDef ? 450 : 225;          // celdas de 40 m (80 en el móvil) en una caja de 12 × 18 km
      var sDatos = new Uint8Array(SW * SH * 4).fill(255), sTrabajo = new Uint8Array(SW * SH * 4);
      var sTex = guarda(new THREE.DataTexture(sDatos, SW, SH, THREE.RGBAFormat, THREE.UnsignedByteType));
      sTex.minFilter = sTex.magFilter = THREE.LinearFilter; sTex.generateMipmaps = false; sTex.flipY = false; sTex.needsUpdate = true;
      var uSom = { sRelieve: { value: sTex }, scRelieve: { value: new THREE.Vector4(CJ.x0, CJ.z0, CJ.x1, CJ.z1) } };
      var sombra = { tarea: 0, fila: 0, az: 0, alt: 0, lista: false, veces: 0, pend: null };
      function pasoSombra() {
        sombra.tarea = 0;
        if (estado.destruido) return;
        var t0 = performance.now();
        while (sombra.fila < SH && performance.now() - t0 < 9) {
          var j1 = Math.min(SH, sombra.fila + 6);
          sombraRelieve(altura, CJ, SW, SH, sombra.az, sombra.alt, sTrabajo, sombra.fila, j1, hMax);
          sombra.fila = j1;
        }
        if (sombra.fila < SH) { sombra.tarea = setTimeout(pasoSombra, 0); return; }
        sDatos.set(sTrabajo); sTex.needsUpdate = true; sombra.lista = true; sombra.veces++;
        if (sombra.pend) { var n = sombra.pend; sombra.pend = null; pideSombra(n[0], n[1]); }
        pedir(true);
      }
      function pideSombra(az, alt) {
        if (sombra.tarea) { sombra.pend = [az, alt]; return; }
        sombra.az = az; sombra.alt = alt; sombra.fila = 0;
        sombra.tarea = setTimeout(pasoSombra, 0);
      }
      // Lambert + la sombra del relieve en la luz direccional (sol o luna); el suelo, además, funde la ortofoto de detalle
      function parchea(mat, cerca) {
        var u = cerca ? { mapCerca: { value: null }, cerCaja: { value: new THREE.Vector4(0, 0, 1, 1) }, cercaListo: { value: 0 } } : null;
        mat.userData.u = u;
        mat.onBeforeCompile = function (sh) {
          Object.assign(sh.uniforms, uSom); if (u) Object.assign(sh.uniforms, u);
          sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
            '#include <begin_vertex>',
            'vec4 mw_ = vec4( transformed, 1.0 );',
            '#ifdef USE_INSTANCING', 'mw_ = instanceMatrix * mw_;', '#endif',
            'vMundo = ( modelMatrix * mw_ ).xyz;'].join('\n'));
          var luces = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
            'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= factorRelieve;');
          var fs = sh.fragmentShader.replace('#include <lights_fragment_begin>',
            'vec2 uvRelieve = clamp( ( vMundo.xz - scRelieve.xy ) / ( scRelieve.zw - scRelieve.xy ), 0.0, 1.0 );\nfloat factorRelieve = texture2D( sRelieve, uvRelieve ).r;\n' + luces);
          if (u) fs = fs.replace('#include <map_fragment>', [
            '#ifdef USE_MAP',
            '  vec4 texelSuelo = texture2D( map, vMapUv );',
            '  vec2 cu = ( vMundo.xz - cerCaja.xy ) / ( cerCaja.zw - cerCaja.xy );',
            '  float wCerca = cercaListo * smoothstep( 0.0, 0.12, min( min( cu.x, 1.0 - cu.x ), min( cu.y, 1.0 - cu.y ) ) );',
            '  vec4 texelCerca = texture2D( mapCerca, clamp( vec2( cu.x, 1.0 - cu.y ), 0.0, 1.0 ) );',
            '  texelSuelo = mix( texelSuelo, texelCerca, wCerca );',
            // la ortofoto trae las sombras del día del vuelo: se aclaran un poco los oscuros (las de ahora las pone el relieve)
            '  texelSuelo.rgb = pow( texelSuelo.rgb, vec3( 0.88 ) );',
            '  diffuseColor *= texelSuelo;',
            '#endif'].join('\n'));
          sh.fragmentShader = 'varying vec3 vMundo;\nuniform sampler2D sRelieve;\nuniform vec4 scRelieve;\n' + (u ? 'uniform sampler2D mapCerca;\nuniform vec4 cerCaja;\nuniform float cercaListo;\n' : '') + fs;
          mat.userData.sh = sh;
        };
        mat.customProgramCacheKey = function () { return cerca ? 'portiella-suelo' : 'portiella-relieve'; };
        return mat;
      }

      /* --- texturas del suelo: la base (toda la caja) y, según se acerca la cámara, la de cada bloque del corredor --- */
      var ldr = new THREE.TextureLoader(), pendientes = 0, tListo = performance.now() + 8000;
      var cargaTex = function (url, alListo) {
        pendientes++;
        return ldr.load(url, function (t) { if (estado.destruido) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t); if (alListo) alListo(t); pendientes--; pedir(true); },
          undefined, function () { pendientes--; console.warn('Lugar: no carga', url); pedir(true); });
      };
      var O = m.orto, cal = hiDef ? 'alta' : 'baja';
      var NBX = Math.max.apply(null, O.bloques.map(function (b) { return b.i; })) + 1, NBZ = Math.max.apply(null, O.bloques.map(function (b) { return b.j; })) + 1, BW = (CJ.x1 - CJ.x0) / NBX, BH = (CJ.z1 - CJ.z0) / NBZ;
      var cajaV4 = function (o) { return new THREE.Vector4(o.x0, o.z0, o.x1, o.z1); };
      var texBase = null;
      var bloques = O.bloques.map(function (b) {
        var mat = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5f6a55' })), true);
        return { b: b, mat: mat, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, pedido: false, pos: [], uv: [], nor: [], idx: [], n: 0 };
      });
      cargaTex(BASE + O.base.archivo + VER, function (t) { texBase = t; bloques.forEach(function (B) { if (!B.mat.map) { B.mat.map = t; B.mat.color.set('#ffffff'); B.mat.needsUpdate = true; } }); matPar.forEach(function (mp) { if (!mp.map) { mp.map = t; mp.color.set('#ffffff'); mp.needsUpdate = true; } }); });
      var enCola = 0, nBloques = 0;
      function pideBloques(x, z) {              // los bloques a menos de 7 km de la cámara que aún no tienen su ortofoto
        if (enCola >= 2) return;
        var mejor = null, dm = 7000;
        bloques.forEach(function (B) { if (B.b.archivos && !B.pedido) { var d = Math.hypot(B.cx - x, B.cz - z); if (d < dm) { dm = d; mejor = B; } } });
        if (!mejor) return;
        mejor.pedido = true; enCola++;
        var fin = function () { enCola--; };
        pendientes++;
        ldr.load(BASE + mejor.b.archivos[cal] + VER, function (t) {
          pendientes--; fin(); if (estado.destruido) { t.dispose(); return; }
          t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t);
          // las UV del suelo van en coordenadas de toda la caja: la textura del bloque se coloca con repeat/offset
          t.repeat.set(NBX, NBZ); t.offset.set(-mejor.b.i, mejor.b.j + 1 - NBZ);
          mejor.mat.map = t; mejor.mat.color.set('#ffffff'); nBloques++; pedir(true);
        }, undefined, function () { pendientes--; fin(); pedir(true); });
      }
      // las dos ortofotos de detalle (la casa y la vega): se funden en el sombreado del suelo
      var cercas = [{ o: O.casa, cx: 0, cz: 0, tex: null, pedido: false }, { o: O.vega, cx: VEG.x, cz: VEG.z, tex: null, pedido: false }];
      function ponCerca(mat, x0, z0, x1, z1) {   // el material de un trozo de suelo usa la ortofoto de detalle que le toque
        cercas.forEach(function (c) { if (x1 > c.o.x0 && x0 < c.o.x1 && z1 > c.o.z0 && z0 < c.o.z1) { mat.userData.cerca = c; mat.userData.u.cerCaja.value.copy(cajaV4(c.o)); if (c.tex) { mat.userData.u.mapCerca.value = c.tex; mat.userData.u.cercaListo.value = 1; } } });
      }
      function pideCerca(c) {
        if (c.pedido) return; c.pedido = true;
        cargaTex(BASE + c.o.archivos[cal] + VER, function (t) { c.tex = t; bloques.map(function (B) { return B.mat; }).concat(matPar).forEach(function (mt) { if (mt.userData.cerca === c) { mt.userData.u.mapCerca.value = t; mt.userData.u.cercaListo.value = 1; } }); });
      }

      /* --- el relieve: teselas de 500 m, más finas junto al camino; dos parches finos (la casa y la vega) --- */
      var TES = 500, NTX = Math.round((CJ.x1 - CJ.x0) / TES), NTZ = Math.round((CJ.z1 - CJ.z0) / TES);
      var cinta = m.cinta, pasoTes = new Float32Array(NTX * NTZ);
      var PASOS = hiDef ? [[620, 20], [2000, 50], [5200, 100]] : [[700, 50], [2600, 100]], P_PARCHE = hiDef ? 2 : 4;
      var snap = function (v, o) { return o + Math.round((v - o) / 100) * 100; };
      var HUECOS = [[-100, -100, 100, 100], [snap(VEG.x - 100, CJ.x0), snap(VEG.z - 100, CJ.z0), 0, 0]];
      HUECOS[1][2] = HUECOS[1][0] + 200; HUECOS[1][3] = HUECOS[1][1] + 200;
      var enHueco = function (x, z, s) { for (var k = 0; k < 2; k++) { var hh = HUECOS[k]; if (x >= hh[0] - 0.01 && x + s <= hh[2] + 0.01 && z >= hh[1] - 0.01 && z + s <= hh[3] + 0.01) return k + 1; } return 0; };
      var normalEn = function (x, z, d, out, o) {
        var nx = (altura(x - d, z) - altura(x + d, z)) / (2 * d), nz = (altura(x, z - d) - altura(x, z + d)) / (2 * d), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
        out[o] = nx * l; out[o + 1] = l; out[o + 2] = nz * l;
      };
      // una rejilla regular (n × n celdas de paso s) con faldón; la mete en el lote B (pos, uv, nor, idx)
      function rejilla(B, x0, z0, n, s, saltar, faldon, uvFn) {
        var base = B.n, nv = n + 1, ii, jj, nor = [0, 0, 0];
        for (jj = 0; jj <= n; jj++) for (ii = 0; ii <= n; ii++) {
          var x = x0 + ii * s, z = z0 + jj * s;
          B.pos.push(x, altura(x, z), z); uvFn(B.uv, x, z);
          normalEn(x, z, Math.max(s, 10), nor, 0); B.nor.push(nor[0], nor[1], nor[2]);
        }
        B.n += nv * nv;
        for (jj = 0; jj < n; jj++) for (ii = 0; ii < n; ii++) {
          if (saltar && saltar(x0 + ii * s, z0 + jj * s, s)) continue;
          var a = base + jj * nv + ii, b = a + 1, c = a + nv, d = c + 1;
          B.idx.push(a, c, b, b, c, d);
        }
        // el borde baja como una pared: tapa las rendijas entre teselas de distinto paso
        var borde = [];
        for (ii = 0; ii <= n; ii++) borde.push(ii);
        for (jj = 1; jj <= n; jj++) borde.push(jj * nv + n);
        for (ii = n - 1; ii >= 0; ii--) borde.push(n * nv + ii);
        for (jj = n - 1; jj > 0; jj--) borde.push(jj * nv);
        var f0 = B.n;
        borde.forEach(function (v) {
          var k = (base + v) * 3, ku = (base + v) * 2;
          B.pos.push(B.pos[k], B.pos[k + 1] - faldon, B.pos[k + 2]); B.uv.push(B.uv[ku], B.uv[ku + 1]); B.nor.push(B.nor[k], B.nor[k + 1], B.nor[k + 2]);
        });
        B.n += borde.length;
        for (var q2 = 0; q2 < borde.length; q2++) {
          var v0 = base + borde[q2], v1 = base + borde[(q2 + 1) % borde.length], w0 = f0 + q2, w1 = f0 + (q2 + 1) % borde.length;
          B.idx.push(v0, w0, v1, v1, w0, w1, v0, v1, w0, v1, w1, w0);
        }
      }
      var uvCaja = function (uv, x, z) { uv.push((x - CJ.x0) / (CJ.x1 - CJ.x0), 1 - (z - CJ.z0) / (CJ.z1 - CJ.z0)); };
      function geoDe(B) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.pos), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.nor), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B.uv), 2));
        g.setIndex(B.n > 65535 ? new THREE.Uint32BufferAttribute(B.idx, 1) : new THREE.Uint16BufferAttribute(B.idx, 1));
        g.computeBoundingSphere();
        B.pos = B.uv = B.nor = B.idx = null;
        return guarda(g);
      }
      for (j = 0; j < NTZ; j++) for (i = 0; i < NTX; i++) {
        var tx0 = CJ.x0 + i * TES, tz0 = CJ.z0 + j * TES, tcx = tx0 + TES / 2, tcz = tz0 + TES / 2, dmin = 1e9;
        for (var c4 = 0; c4 < cinta.length; c4 += 4) { var dd = Math.hypot(cinta[c4][0] - tcx, cinta[c4][1] - tcz); if (dd < dmin) dmin = dd; }
        var s = 250; for (var pp = 0; pp < PASOS.length; pp++) if (dmin < PASOS[pp][0]) { s = PASOS[pp][1]; break; }
        pasoTes[j * NTX + i] = s;
        var B = bloques[Math.min(NBZ - 1, Math.floor((tcz - CJ.z0) / BH)) * NBX + Math.min(NBX - 1, Math.floor((tcx - CJ.x0) / BW))];
        rejilla(B, tx0, tz0, TES / s, s, enHueco, Math.max(12, s * 0.45), uvCaja);
      }
      var suelo = new THREE.Group(); esc3.add(suelo);
      bloques.forEach(function (B) {
        ponCerca(B.mat, B.b.x0, B.b.z0, B.b.x1, B.b.z1);
        var me = new THREE.Mesh(geoDe(B), B.mat); me.name = 'bloque ' + B.b.i + B.b.j; suelo.add(me);
      });
      var matPar = [], parches = HUECOS.map(function (hh, k) {
        var mat = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5f6a55' })), true), B = { pos: [], uv: [], nor: [], idx: [], n: 0 };
        matPar.push(mat); ponCerca(mat, hh[0], hh[1], hh[2], hh[3]);
        rejilla(B, hh[0], hh[1], Math.round(200 / P_PARCHE), P_PARCHE, null, 8, uvCaja);
        var me = new THREE.Mesh(geoDe(B), mat); me.name = 'parche ' + k; me.receiveShadow = k === 0; suelo.add(me);
        return me;
      });
      // la altura de la MALLA en un punto (no la del MDT): la cinta de la carretera se apoya en los triángulos que se pintan
      function alturaMalla(x, z) {
        if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return altura(x, z);
        var s = enHueco(x, z, 0) ? P_PARCHE : pasoTes[Math.min(NTZ - 1, Math.floor((z - CJ.z0) / TES)) * NTX + Math.min(NTX - 1, Math.floor((x - CJ.x0) / TES))];
        var gx = Math.floor((x - CJ.x0) / s), gz = Math.floor((z - CJ.z0) / s), xa = CJ.x0 + gx * s, za = CJ.z0 + gz * s, fx = (x - xa) / s, fz = (z - za) / s;
        var hb = altura(xa + s, za), hc = altura(xa, za + s);
        if (fx + fz <= 1) { var ha = altura(xa, za); return ha + (hb - ha) * fx + (hc - ha) * fz; }
        var hd = altura(xa + s, za + s); return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
      }
      // el anillo lejano (MDT25 a 400 m): las sierras del fondo
      var matLejos = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5c6658', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })), false);
      cargaTex(BASE + O.lejos.archivo + VER, function (t) { matLejos.map = t; matLejos.color.set('#ffffff'); matLejos.needsUpdate = true; });
      (function () {
        var L = R.lejos, B = { pos: [], uv: [], nor: [], idx: [], n: 0 }, nor = [0, 0, 0], sx = (L.x1 - L.x0) / (L.w - 1), sz = (L.z1 - L.z0) / (L.h - 1), ii, jj;
        for (jj = 0; jj < L.h; jj++) for (ii = 0; ii < L.w; ii++) {
          var x = L.x0 + ii * sx, z = L.z0 + jj * sz;
          B.pos.push(x, L.data[jj * L.w + ii], z); B.uv.push(ii / (L.w - 1), 1 - jj / (L.h - 1));
          var nx = (hL(x - sx, z) - hL(x + sx, z)) / (2 * sx), nz = (hL(x, z - sz) - hL(x, z + sz)) / (2 * sz), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
          B.nor.push(nx * l, l, nz * l);
        }
        B.n = L.w * L.h;
        var hu = L.hueco;
        for (jj = 0; jj < L.h - 1; jj++) for (ii = 0; ii < L.w - 1; ii++) {
          if (ii >= hu[0] && ii < hu[2] && jj >= hu[1] && jj < hu[3]) continue;
          var a = jj * L.w + ii, b = a + 1, c = a + L.w, d = c + 1;
          B.idx.push(a, c, b, b, c, d);
        }
        var me = new THREE.Mesh(geoDe(B), matLejos); me.name = 'lejos'; esc3.add(me);
      })();

      /* --- cielo: cúpula con el degradado en los vértices (sin shader propio), sol y luna dibujados, estrellas --- */
      var geoCielo = guarda(new THREE.SphereGeometry(180000, 48, 24)), nC = geoCielo.attributes.position.count;
      geoCielo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nC * 3), 3));
      var cielo = new THREE.Mesh(geoCielo, guarda(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })));
      cielo.renderOrder = -10; cielo.frustumCulled = false; esc3.add(cielo);
      var cZ = new THREE.Color(), cH = new THREE.Color(), cL = new THREE.Color('#ffb27a');
      function pintarCielo(c, dir, brillo) {
        cZ.set(c.cz); cH.set(c.ch);
        var P = geoCielo.attributes.position.array, Cc = geoCielo.attributes.color.array;
        for (var k = 0; k < nC; k++) {
          var x = P[k * 3] / 180000, y = P[k * 3 + 1] / 180000, z = P[k * 3 + 2] / 180000;
          var t = y < -0.02 ? 0 : suave(-0.02, 0.5, y), sd = Math.max(0, x * dir.x + y * dir.y + z * dir.z), vel = 1 - suave(0, 0.5, Math.abs(y));
          var g = brillo * (Math.pow(sd, 5) * 0.45 + Math.pow(sd, 40) * 0.4) * vel;
          Cc[k * 3] = lerp(cH.r, cZ.r, t) + cL.r * g; Cc[k * 3 + 1] = lerp(cH.g, cZ.g, t) + cL.g * g; Cc[k * 3 + 2] = lerp(cH.b, cZ.b, t) + cL.b * g;
        }
        geoCielo.attributes.color.needsUpdate = true;
      }
      esc3.fog = new THREE.FogExp2('#d9e2e9', 1 / 26000);
      var rnd = azar(23), nE = hiDef ? 1000 : 500, ePos = new Float32Array(nE * 3);
      for (i = 0; i < nE; i++) {
        var a0 = rnd() * Math.PI * 2, hh0 = Math.asin(0.02 + rnd() * 0.97);
        ePos[i * 3] = Math.cos(hh0) * Math.sin(a0) * 150000; ePos[i * 3 + 1] = Math.sin(hh0) * 150000; ePos[i * 3 + 2] = -Math.cos(hh0) * Math.cos(a0) * 150000;
      }
      var eGeo = guarda(new THREE.BufferGeometry()); eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
      var estrellas = new THREE.Points(eGeo, guarda(new THREE.PointsMaterial({ color: '#f3eee4', size: movil ? 1.4 : 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })));
      estrellas.frustumCulled = false; estrellas.visible = false; esc3.add(estrellas);
      var texDe = function (lado, f) { var c = lienzo(lado, f), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return guarda(t); };
      var solS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: texDe(128, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,248,226,1)'); r.addColorStop(0.13, 'rgba(255,236,190,1)'); r.addColorStop(0.3, 'rgba(255,205,150,.35)'); r.addColorStop(1, 'rgba(255,205,150,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); }), fog: false, depthWrite: false, transparent: true, toneMapped: false })));
      solS.scale.set(13000, 13000, 1); esc3.add(solS);
      var lunaCv = document.createElement('canvas'); lunaCv.width = lunaCv.height = 128;
      var lunaTex = guarda(new THREE.CanvasTexture(lunaCv)); lunaTex.colorSpace = THREE.SRGBColorSpace;
      var lunaS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: lunaTex, fog: false, depthWrite: false, transparent: true, toneMapped: false })));
      lunaS.scale.set(5000, 5000, 1); lunaS.visible = false; esc3.add(lunaS);
      var faseLuna = -1;
      function pintarLuna(fase) {
        var g = lunaCv.getContext('2d'), Ld = 128, r = Ld * 0.36, c = Ld / 2;
        g.clearRect(0, 0, Ld, Ld); g.save(); g.translate(c, c);
        g.fillStyle = 'rgba(40,50,70,.5)'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
        var crec = fase < 0.5, p = crec ? fase : 1 - fase; if (!crec) g.scale(-1, 1);
        var kk = Math.cos(2 * Math.PI * p);
        g.shadowColor = 'rgba(242,236,227,.55)'; g.shadowBlur = Ld * 0.1; g.fillStyle = '#f1ebdc';
        g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
        g.ellipse(0, 0, Math.max(0.01, Math.abs(kk)) * r, r, 0, Math.PI / 2, kk >= 0 ? -Math.PI / 2 : 3 * Math.PI / 2, kk >= 0);
        g.fill(); g.restore(); lunaTex.needsUpdate = true;
      }

      /* --- luces --- */
      var CASA3 = new THREE.Vector3(CAS.x, Y0 + 4, CAS.z);
      var luzSol = new THREE.DirectionalLight('#ffffff', 2.6);
      luzSol.castShadow = true;
      var SM = hiDef ? 2048 : 1024;
      luzSol.shadow.mapSize.set(SM, SM);
      Object.assign(luzSol.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 900 });
      luzSol.shadow.camera.updateProjectionMatrix();
      luzSol.shadow.bias = -0.0005; luzSol.shadow.normalBias = 0.05;
      luzSol.target.position.copy(CASA3);
      var luzLuna = new THREE.DirectionalLight('#a8bce0', 0);
      luzLuna.target.position.copy(CASA3);
      var hemi = new THREE.HemisphereLight('#dfe8f0', '#5d5444', 1.6);
      esc3.add(luzSol, luzSol.target, luzLuna, luzLuna.target, hemi);

      /* --- materiales y piezas de los edificios --- */
      var texRep = function (c) { var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; return guarda(t); };
      var lam = function (o) { return parchea(guarda(new THREE.MeshLambertMaterial(o)), false); };
      var MAT = {
        piedra: lam({ map: texRep(texPiedra(7)) }), rojo: lam({ map: texRep(texRevoco('#a64345', 11)) }), sillar: lam({ map: texRep(texRevoco('#bfae92', 5)) }),
        madera: lam({ map: texRep(texMadera('#7a5236', 9)) }), oscura: lam({ map: texRep(texMadera('#3e2a1d', 5)) }), teja: lam({ map: texRep(texTeja(3)), side: THREE.DoubleSide }),
        cumbrera: lam({ color: '#a5463a' }), ladrillo: lam({ map: texRep(texLadrillo('#a65a44', 2)) }), rosa: lam({ map: texRep(texLadrillo('#c99482', 8)) }),
        baldosa: lam({ map: texRep(texBaldosa(4)) }), hierro: lam({ color: '#222326' }), visillo: lam({ color: '#ddd7cb' }), mosaico: lam({ map: texRep(texMosaico(6)) }),
        claro: lam({ map: texRep(texRevoco('#ddd4c6', 13)) }), tejado: lam({ map: texRep(texTejado(4)), vertexColors: true, side: THREE.DoubleSide }),
      };
      function cajaGeo(w, h, d, tesela) {           // caja con la textura a escala real (tesela de 2,4 m), por cara
        var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, T = tesela || 2.4;
        var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var ix = f * 4 + v; uv.setXY(ix, uv.getX(ix) * dims[f][0] / T, uv.getY(ix) * dims[f][1] / T); }
        return g;
      }
      // faldones a dos aguas sobre un rectángulo (cumbrera a lo largo de x): pasa por el borde del muro (y = 0 en
      // z = ±lv/2) y vuela `vuelo` por los aleros y `vueloH` por los hastiales
      function tejadoGeo(lu, lv, pend, vuelo, vueloH) {
        var hu = lu / 2 + vueloH, hv = lv / 2 + vuelo, pos = [], uv = [], T = 2.0, alto = lv / 2 * pend, ye = -vuelo * pend;
        var Pp = [[-hu, ye, -hv], [hu, ye, -hv], [hu, alto, 0], [-hu, alto, 0], [-hu, ye, hv], [hu, ye, hv]];
        [[0, 1, 2, 0, 2, 3], [4, 3, 2, 4, 2, 5]].forEach(function (ids) {
          ids.forEach(function (id) { var p = Pp[id]; pos.push(p[0], p[1], p[2]); uv.push((p[0] + hu) / T, Math.hypot(p[2], p[1] - alto) / T); });
        });
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return g;
      }
      function hastialGeo(lv, alto) {              // el triángulo de un hastial (en el plano x = 0, mirando a +x)
        var g = new THREE.BufferGeometry(), hv = lv / 2;
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, hv, 0, 0, -hv, 0, alto, 0], 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute([hv / 2.4, 0, -hv / 2.4, 0, 0, alto / 2.4], 2));
        g.computeVertexNormals();
        return g;
      }
      function muroGeo(anillo, y0, y1) {           // muros sobre una planta (anillo de [x, z]); las caras miran hacia fuera
        var pos = [], uv = [], u = 0, n = anillo.length, ar = 0, k;
        for (k = 0; k < n; k++) { var p0 = anillo[k], p1 = anillo[(k + 1) % n]; ar += p0[0] * p1[1] - p1[0] * p0[1]; }
        var sg = ar > 0 ? 1 : -1;
        for (k = 0; k < n; k++) {
          var a = anillo[k], b = anillo[(k + 1) % n], lg = Math.hypot(b[0] - a[0], b[1] - a[1]);
          var qd = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]];
          var o = sg > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], uvs = [[u, y0], [u + lg, y0], [u + lg, y1], [u, y1]];
          o.forEach(function (id) { pos.push(qd[id][0], qd[id][1], qd[id][2]); uv.push(uvs[id][0] / 2.4, uvs[id][1] / 2.4); });
          u += lg;
        }
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return g;
      }
      // lotes: las piezas de un mismo material se unen en una sola malla (pocas llamadas de dibujo)
      var mPieza = new THREE.Matrix4(), qPieza = new THREE.Quaternion(), ePieza = new THREE.Euler(), vPieza = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
      function coloca(g, x, y, z, ry) { ePieza.set(0, ry || 0, 0); qPieza.setFromEuler(ePieza); mPieza.compose(vPieza.set(x, y, z), qPieza, uno); g.applyMatrix4(mPieza); return g; }
      function junta(lista, conColor) {
        var n = 0; lista.forEach(function (x) { n += x.g.attributes.position.count; });
        var Pp = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), Cc = conColor ? new Float32Array(n * 3) : null, o = 0;
        lista.forEach(function (x) {
          var g = x.g, c = g.attributes.position.count;
          Pp.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2);
          if (Cc) for (var k = 0; k < c; k++) { Cc[(o + k) * 3] = x.c.r; Cc[(o + k) * 3 + 1] = x.c.g; Cc[(o + k) * 3 + 2] = x.c.b; }
          o += c; g.dispose();
        });
        var r = new THREE.BufferGeometry();
        r.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.BufferAttribute(U, 2));
        if (Cc) r.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
        r.computeBoundingSphere();
        return guarda(r);
      }
      function Lote() { this.l = {}; this.n = 0; }
      Lote.prototype.pon = function (mat, g, x, y, z, ry, color) { if (g.index) { var g2 = g.toNonIndexed(); g.dispose(); g = g2; } coloca(g, x, y, z, ry); (this.l[mat] = this.l[mat] || []).push({ g: g, c: color }); this.n++; return this; };
      Lote.prototype.caja = function (mat, w, h, d, x, y, z, ry) { return this.pon(mat, cajaGeo(w, h, d), x, y, z, ry); };
      Lote.prototype.mallas = function (grupo, sombra) {
        var l = this.l;
        Object.keys(l).forEach(function (k) { var me = new THREE.Mesh(junta(l[k], k === 'tejado'), MAT[k]); me.name = k; me.castShadow = !!sombra; me.receiveShadow = !!sombra; grupo.add(me); });
      };

      /* --- la casa (Catastro 000503900UN08F, «Bueres 60»). Marco propio: x a lo largo de la fachada de abajo, z ladera
             arriba, y desde el suelo de la planta baja (la calle de abajo). La fachada de las tres plantas mira a −z.
             Planta (8,4 × 8,5 m) y tres plantas, del Catastro; alturas, huecos, colores y la terraza, a ojo de sus
             fotos («cascayu-6», «portiella-1», «El-Sucu-1» y «El-Sucu-21»; LUGAR.md). --- */
      var casa = new THREE.Group(); casa.position.set(CAS.x, Y0, CAS.z); casa.rotation.y = -CAS.ang; esc3.add(casa);
      var LC = new Lote(), barrotes = [];
      var Lg = CAS.largo, Fd = CAS.fondo, hx = Lg / 2, hz = Fd / 2, PS = CAS.piso;
      var B1 = 0.15 + PS, B2 = 0.15 + 2 * PS, ALERO = 0.15 + 3 * PS + 0.25, VUELO = 0.75, PEND = 0.52, TY = CAS.terraza - Y0;
      var tHu = hx + VUELO, tHv = hz + VUELO;
      var alturaTejado = function (u, v) { return PEND * Math.max(0, Math.min(tHu - Math.abs(u), tHv - Math.abs(v))); };
      var cumbre = ALERO + PEND * Math.min(tHu, tHv);
      // tejado a cuatro aguas de teja parda (vuela 0,75 m): las caras se orientan solas hacia arriba
      function tejadoCuatro(hu, hv, pend) {
        var ru = Math.max(0, hu - hv), rv = Math.max(0, hv - hu), alto = pend * Math.min(hu, hv), T = 1.6;
        var A0 = [-hu, 0, -hv], A1 = [hu, 0, -hv], A2 = [hu, 0, hv], A3 = [-hu, 0, hv], C0 = [-ru, alto, -rv], C1 = [ru, alto, rv];
        var caras = ru >= rv ? [[A0, A1, [ru, alto, 0], [-ru, alto, 0]], [A2, A3, [-ru, alto, 0], [ru, alto, 0]], [A1, A2, [ru, alto, 0]], [A3, A0, [-ru, alto, 0]]]
          : [[A1, A2, [0, alto, rv], [0, alto, -rv]], [A3, A0, [0, alto, -rv], [0, alto, rv]], [A2, A3, [0, alto, rv]], [A0, A1, [0, alto, -rv]]];
        var pos = [], uv = [];
        caras.forEach(function (c) {
          var e = [c[1][0] - c[0][0], 0, c[1][2] - c[0][2]], le = Math.hypot(e[0], e[2]); e[0] /= le; e[2] /= le;
          var n = [-e[2], 0, e[0]];                                                  // horizontal, hacia dentro o fuera: da igual para la v
          var uvDe = function (p) { return [(p[0] * e[0] + p[2] * e[2]) / T, Math.hypot((p[0] - c[0][0]) * n[0] + (p[2] - c[0][2]) * n[2], p[1]) / T]; };
          var tris = c.length === 4 ? [[c[0], c[1], c[2]], [c[0], c[2], c[3]]] : [[c[0], c[1], c[2]]];
          tris.forEach(function (t) {
            var a = t[0], b = t[1], d = t[2];
            var ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
            if (ny < 0) { var x = b; b = d; d = x; }
            [a, b, d].forEach(function (p) { pos.push(p[0], p[1], p[2]); var q2 = uvDe(p); uv.push(q2[0], q2[1]); });
          });
        });
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return { g: g, alto: alto, ru: ru, rv: rv, C0: C0, C1: C1, esquinas: [A0, A1, A2, A3] };
      }
      // una pieza alargada entre dos puntos (cumbreras y limas de teja roja): un cilindro orientado
      var eje = new THREE.Vector3(), Y1 = new THREE.Vector3(0, 1, 0), qBarra = new THREE.Quaternion();
      function barra(mat, a, b, r) {
        eje.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); var len = eje.length(); if (len < 0.05) return;
        var g = new THREE.CylinderGeometry(r, r, len, 6, 1); qBarra.setFromUnitVectors(Y1, eje.normalize()); g.applyQuaternion(qBarra);
        g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        LC.pon(mat, g, 0, 0, 0, 0);
      }
      // los huecos de una pared: «cara» frente (−z, la fachada de abajo), atras (+z), izq (−x), der (+x); a, a lo largo de la pared
      var CARAS = {
        frente: function (a, d) { return [a, -hz - d, 0]; }, atras: function (a, d) { return [-a, hz + d, Math.PI]; },
        izq: function (a, d) { return [-hx - d, -a, Math.PI / 2]; }, der: function (a, d) { return [hx + d, a, -Math.PI / 2]; },
      };
      var ventanasLuz = [];
      function pieza(cara, mat, a, y, w, h, fondo, d) { var c = CARAS[cara](a, d); LC.caja(mat, w, h, fondo, c[0], y, c[1], c[2]); }
      function ventana(cara, a, y, w, h, hojas, cargadero, luz) {
        pieza(cara, 'madera', a, y, w + 0.12, h + 0.12, 0.12, 0.02);                // el marco
        pieza(cara, 'visillo', a, y, w - 0.1, h - 0.1, 0.06, 0.06);                  // cristal con visillo
        for (var k = 1; k < hojas; k++) pieza(cara, 'madera', a - w / 2 + k * w / hojas, y, 0.07, h - 0.06, 0.08, 0.08);
        pieza(cara, 'madera', a, y + h * 0.18, w - 0.08, 0.05, 0.08, 0.08);          // el travesaño de los cuarterones
        pieza(cara, 'sillar', a, y - h / 2 - 0.09, w + 0.2, 0.07, 0.2, 0.06);        // el alféizar
        if (cargadero) pieza(cara, 'oscura', a, y + h / 2 + 0.2, w + 0.55, 0.16, 0.1, 0.04);
        if (luz) ventanasLuz.push([cara, a, y, w - 0.1, h - 0.1]);
      }
      (function () {
        var k;
        // muros: planta baja de sillarejo (baja 3 m: la calle de abajo está a su pie y la ladera la tapa por detrás),
        // dos plantas rojas encima, imposta de piedra clara y las cuatro esquinas de sillería
        LC.caja('piedra', Lg, B1 + 3, Fd, 0, (B1 - 3) / 2, 0);
        LC.caja('rojo', Lg - 0.04, ALERO - B1, Fd - 0.04, 0, (B1 + ALERO) / 2, 0);
        LC.caja('sillar', Lg + 0.1, 0.16, Fd + 0.1, 0, B1 + 0.02, 0);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { LC.caja('piedra', 0.56, ALERO - B1 - 0.1, 0.56, c[0] * (hx - 0.26), (B1 + ALERO) / 2, c[1] * (hz - 0.26)); });
        // alero de madera oscura y canalón; tejado de teja parda a cuatro aguas con las limas y la cumbrera en teja roja
        LC.caja('oscura', Lg + 2 * VUELO, 0.1, Fd + 2 * VUELO, 0, ALERO - 0.05, 0);
        [-1, 1].forEach(function (sg) { LC.caja('oscura', Lg + 2 * VUELO + 0.1, 0.14, 0.12, 0, ALERO - 0.02, sg * (tHv + 0.04)); LC.caja('oscura', 0.12, 0.14, Fd + 2 * VUELO + 0.1, sg * (tHu + 0.04), ALERO - 0.02, 0); });
        var TJ = tejadoCuatro(tHu, tHv, PEND);
        LC.pon('teja', TJ.g, 0, ALERO, 0);
        var sube = function (p) { return [p[0], p[1] + ALERO + 0.06, p[2]]; };
        var crestas = TJ.ru >= TJ.rv ? [[-TJ.ru, 0], [TJ.ru, 0]] : [[0, -TJ.rv], [0, TJ.rv]];
        var pc = function (c) { return [c[0], TJ.alto, c[1]]; };
        TJ.esquinas.forEach(function (e, i) { var c = crestas[(TJ.ru >= TJ.rv ? (e[0] < 0 ? 0 : 1) : (e[2] < 0 ? 0 : 1))]; barra('cumbrera', sube(e), sube(pc(c)), 0.11); });
        barra('cumbrera', sube(pc(crestas[0])), sube(pc(crestas[1])), 0.12);
        // tres chimeneas de ladrillo con su sombrerete de teja (como en sus fotos)
        [[-2.5, -2.2], [2.7, -1.9], [-1.1, 2.6]].forEach(function (c) {
          var base = ALERO + alturaTejado(c[0], c[1]), top = base + 1.15;
          LC.caja('ladrillo', 0.64, top - base + 0.4, 0.64, c[0], (base - 0.4 + top) / 2, c[1]);
          LC.caja('sillar', 0.76, 0.07, 0.76, c[0], top + 0.03, c[1]);
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) { LC.caja('ladrillo', 0.08, 0.24, 0.08, c[0] + e[0] * 0.3, top + 0.18, c[1] + e[1] * 0.3); });
          var cono = new THREE.ConeGeometry(0.62, 0.34, 4, 1); cono.rotateY(Math.PI / 4);
          LC.pon('cumbrera', cono, c[0], top + 0.47, c[1]);
        });
        // la fachada de abajo («cascayu-6»): planta baja con ventana, puerta y ventanal; dos plantas con dos ventanas cada una
        ventana('frente', -2.55, 1.5, 1.3, 1.45, 2, true, true);
        pieza('frente', 'madera', -0.25, 1.2, 1.12, 2.28, 0.12, 0.02); pieza('frente', 'oscura', -0.25, 1.2, 0.96, 2.16, 0.08, 0.06);
        pieza('frente', 'visillo', -0.25, 1.75, 0.66, 0.8, 0.06, 0.08); pieza('frente', 'oscura', -0.25, 2.45, 1.4, 0.16, 0.1, 0.04);
        ventana('frente', 2.3, 1.5, 2.3, 1.45, 4, true, true);
        ventana('frente', -2.0, B1 + 1.4, 2.3, 1.55, 4, true, true);
        ventana('frente', 2.25, B1 + 1.4, 1.95, 1.55, 3, true, false);
        pieza('frente', 'sillar', -0.65, B1 + 1.35, 0.42, 0.55, 0.08, 0.04); pieza('frente', 'sillar', 0.42, B1 + 1.35, 0.42, 0.55, 0.08, 0.04);     // los dos escudos
        pieza('frente', 'oscura', -2.95, B1 + 0.5, 1.2, 0.28, 0.06, 0.03); pieza('frente', 'oscura', -2.1, B1 + 0.18, 1.35, 0.26, 0.06, 0.03);     // los rótulos de madera
        [-3.65, 0.0, 3.65].forEach(function (a) { pieza('frente', 'hierro', a, B1 + 0.75, 0.16, 0.34, 0.16, 0.12); });                           // faroles
        ventana('frente', -2.0, B2 + 1.25, 2.05, 1.05, 4, false, true);
        ventana('frente', 2.3, B2 + 1.25, 1.7, 1.05, 3, false, false);
        // el costado norte («portiella-1») y la cara de arriba, a la terraza de La Riestra («El-Sucu-1»)
        ventana('izq', 0.6, B1 + 1.4, 1.1, 1.3, 2, true, false);
        ventana('izq', 0.6, B2 + 1.25, 1.1, 1.0, 2, false, true);
        ventana('atras', 1.6, TY + 1.35, 1.0, 1.15, 2, false, true);
        pieza('atras', 'madera', -2.2, TY + 1.08, 1.05, 2.2, 0.12, 0.02); pieza('atras', 'oscura', -2.2, TY + 1.06, 0.9, 2.1, 0.08, 0.06);
        pieza('atras', 'sillar', 0.1, TY + 2.3, 0.6, 0.5, 0.06, 0.03);                                                                           // la placa de turismo rural
        // la valla de madera de la calle de abajo
        for (k = -hx - 2.4; k <= hx + 1.3; k += 1.55) LC.caja('madera', 0.12, 1.15, 0.12, k, 0.575, -hz - 2.3);
        [0.5, 0.98].forEach(function (y) { LC.caja('madera', Lg + 3.9, 0.09, 0.06, -0.55, y, -hz - 2.3); });
        // la terraza de arriba: losa de barro sobre un muro de piedra, barandilla de hierro con pilares de ladrillo rosado y
        // remate de piedra, un murete con la portilla al norte y la mesa de mosaico
        var t0 = hz, t1 = hz + 4.2, tu = hx + 0.3;
        LC.caja('piedra', 2 * tu, 3, t1 - t0, 0, TY - 0.3 - 1.5, (t0 + t1) / 2);
        LC.caja('baldosa', 2 * tu, 0.3, t1 - t0, 0, TY - 0.15, (t0 + t1) / 2);
        var pilar = function (u, v) { LC.caja('rosa', 0.38, 1.05, 0.38, u, TY + 0.52, v); LC.caja('sillar', 0.48, 0.1, 0.48, u, TY + 1.08, v); };
        var tramoReja = function (u0, v0, u1, v1) {
          var l = Math.hypot(u1 - u0, v1 - v0), ry = -Math.atan2(v1 - v0, u1 - u0);
          LC.caja('hierro', l, 0.05, 0.05, (u0 + u1) / 2, TY + 0.96, (v0 + v1) / 2, ry); LC.caja('hierro', l, 0.04, 0.04, (u0 + u1) / 2, TY + 0.12, (v0 + v1) / 2, ry);
          for (var s2 = 0.13; s2 < l - 0.08; s2 += 0.13) barrotes.push([u0 + (u1 - u0) * s2 / l, TY + 0.1, v0 + (v1 - v0) * s2 / l]);
        };
        [[-tu, t1, -0.6, t1], [-0.6, t1, tu, t1], [tu, t1, tu, t0 + 0.2]].forEach(function (r) { tramoReja(r[0], r[1], r[2], r[3]); });
        [[-tu, t1], [-0.6, t1], [tu, t1], [tu, t0 + 0.2]].forEach(function (p2) { pilar(p2[0], p2[1]); });
        LC.caja('ladrillo', 0.24, 1.0, t1 - t0 - 1.5, -tu, TY + 0.5, t0 + (t1 - t0 - 1.5) / 2 + 1.5);     // el murete del norte…
        LC.caja('oscura', 0.08, 1.0, 1.2, -tu, TY + 0.5, t0 + 0.75);                                     // …y su portilla
        var tapa = new THREE.CircleGeometry(0.55, 24); tapa.rotateX(-Math.PI / 2); LC.pon('mosaico', tapa, 0.6, TY + 0.76, t0 + 2.2);
        LC.pon('hierro', new THREE.CylinderGeometry(0.035, 0.06, 0.74, 6), 0.6, TY + 0.37, t0 + 2.2);
      })();
      LC.mallas(casa, true);
      var barGeo = guarda(new THREE.BoxGeometry(0.022, 0.86, 0.022)); barGeo.translate(0, 0.43, 0);
      var bar = new THREE.InstancedMesh(barGeo, MAT.hierro, Math.max(1, barrotes.length));
      barrotes.forEach(function (p, n) { mPieza.makeTranslation(p[0], p[1], p[2]); bar.setMatrixAt(n, mPieza); });
      bar.count = barrotes.length; bar.castShadow = true; bar.name = 'barrotes'; casa.add(bar);
      // de noche: las ventanas con luz, con un halo dibujado (sin bloom)
      var luzV = new THREE.Group(); luzV.visible = false; casa.add(luzV);
      var matLuz = guarda(new THREE.MeshBasicMaterial({ color: '#ffc883', toneMapped: false, transparent: true, opacity: 0 }));
      var haloTex = texDe(64, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,196,120,.85)'); r.addColorStop(0.3, 'rgba(255,190,110,.25)'); r.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); });
      var matHalo = guarda(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false, fog: false }));
      ventanasLuz.forEach(function (v) {
        var c = CARAS[v[0]](v[1], 0.1), pl = new THREE.Mesh(guarda(new THREE.PlaneGeometry(v[3], v[4])), matLuz);
        pl.position.set(c[0], v[2], c[1]); pl.rotation.y = c[2] + Math.PI; luzV.add(pl);
        var c2 = CARAS[v[0]](v[1], 0.45), hs = new THREE.Sprite(matHalo); hs.scale.set(v[3] * 2.4, v[4] * 2.4, 1); hs.position.set(c2[0], v[2], c2[1]); luzV.add(hs);
      });

      /* --- los vecinos de Bueres (plantas del Catastro) y el refugio y las cabañas de la vega (plantas de OpenStreetMap):
             muros claros y tejado a dos aguas; el color del tejado del pueblo es el de la ortofoto --- */
      var colTmp = new THREE.Color(), nVecinos = 0;
      function volumenes(lista, grupo, colorFn, sombra) {
        var L = new Lote();
        lista.forEach(function (e) {
          if (!hiDef && grupo === pueblo && Math.hypot(e.rect.cx, e.rect.cz) > 220) return;
          var alto = Math.max(1, e.pisos) * 2.85 + 0.15, techo = e.sueloMax + alto, rc = e.rect;
          L.pon('claro', muroGeo(e.anillo, e.suelo - 1.5, techo), 0, 0, 0);
          colTmp.set(colorFn(e));
          L.pon('tejado', tejadoGeo(rc.lu, rc.lv, 0.45, 0.45, 0.3), rc.cx, techo, rc.cz, -rc.ang, colTmp.clone());
          [-1, 1].forEach(function (sg) { L.pon('claro', hastialGeo(rc.lv, rc.lv / 2 * 0.45), rc.cx + Math.cos(rc.ang) * sg * rc.lu / 2, techo, rc.cz + Math.sin(rc.ang) * sg * rc.lu / 2, -rc.ang + (sg > 0 ? 0 : Math.PI)); });
          nVecinos++;
        });
        L.mallas(grupo, sombra);
      }
      var pueblo = new THREE.Group(); esc3.add(pueblo);
      volumenes(m.edificios, pueblo, function (e) { var c = hexA(e.tejado), l = (c[0] + c[1] + c[2]) / 3; return l > 215 ? '#8c8078' : mezcla(e.tejado, '#6b5a52', 0.2); }, true);
      var vega = new THREE.Group(); esc3.add(vega);
      volumenes(m.refugio, vega, function () { return '#5d6168'; }, false);

      /* --- el camino: una cinta apoyada en la malla, con lo andado en el color de la marca y lo que queda en claro (la pista, en arena) --- */
      var ANCHO = hiDef ? 7 : 9, nP = cinta.length, cPos = new Float32Array(nP * 9), cIdx = [], kmCinta = new Float32Array(nP), cNor = new Float32Array(nP * 2), anchoAct = ANCHO;
      for (i = 0; i < nP; i++) {
        var pa = cinta[Math.max(0, i - 1)], pb = cinta[Math.min(nP - 1, i + 1)], tx = pb[0] - pa[0], tz = pb[1] - pa[1], tl = Math.hypot(tx, tz) || 1;
        var nxr = -tz / tl, nzr = tx / tl;
        cNor[i * 2] = nxr; cNor[i * 2 + 1] = nzr;
        for (var e3 = -1; e3 <= 1; e3++) { var px = cinta[i][0] + nxr * ANCHO * e3, pz = cinta[i][1] + nzr * ANCHO * e3, o3 = (i * 3 + e3 + 1) * 3; cPos[o3] = px; cPos[o3 + 1] = alturaMalla(px, pz) + 2.2; cPos[o3 + 2] = pz; }
        kmCinta[i] = cinta[i][2];
        if (i < nP - 1) { var v0 = i * 3; cIdx.push(v0, v0 + 3, v0 + 1, v0 + 1, v0 + 3, v0 + 4, v0 + 1, v0 + 4, v0 + 2, v0 + 2, v0 + 4, v0 + 5); }
      }
      /* la cinta se estrecha cuando la cámara está cerca (pegada a la casa parecía una explanada) y se ensancha al alejarse */
      function anchoCinta(w) {
        if (Math.abs(w - anchoAct) / anchoAct < 0.08) return;
        anchoAct = w;
        for (var j = 0; j < nP; j++) for (var s = -1; s <= 1; s += 2) {
          var px = cinta[j][0] + cNor[j * 2] * w * s, pz = cinta[j][1] + cNor[j * 2 + 1] * w * s, o = (j * 3 + s + 1) * 3;
          cPos[o] = px; cPos[o + 1] = alturaMalla(px, pz) + 2.2; cPos[o + 2] = pz;
        }
        cAtr.needsUpdate = true;
      }
      var cAtr = new THREE.BufferAttribute(cPos, 3), cInd = new THREE.Uint16BufferAttribute(cIdx, 1);
      var cCol = new Float32Array(nP * 9), colCa = new THREE.Color('#fff3dc'), colPi = new THREE.Color('#e7c48a');
      for (i = 0; i < nP; i++) { var cc = cinta[i][2] >= m.kmPista - 1e-6 ? colPi : colCa; for (var e4 = 0; e4 < 3; e4++) { cCol[(i * 3 + e4) * 3] = cc.r; cCol[(i * 3 + e4) * 3 + 1] = cc.g; cCol[(i * 3 + e4) * 3 + 2] = cc.b; } }
      var geoHecho = guarda(new THREE.BufferGeometry()), geoFalta = guarda(new THREE.BufferGeometry());
      [geoHecho, geoFalta].forEach(function (g) { g.setAttribute('position', cAtr); g.setIndex(cInd); g.computeBoundingSphere(); });
      geoFalta.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
      var opCinta = { side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
      var cHecho = new THREE.Mesh(geoHecho, guarda(new THREE.MeshBasicMaterial(Object.assign({ color: COL_TRAZO }, opCinta))));
      var cFalta = new THREE.Mesh(geoFalta, guarda(new THREE.MeshBasicMaterial(Object.assign({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.62 }, opCinta))));
      cHecho.name = 'camino andado'; cFalta.name = 'camino por andar'; cHecho.frustumCulled = cFalta.frustumCulled = false; cHecho.renderOrder = 3; cFalta.renderOrder = 2;
      esc3.add(cHecho, cFalta);
      var xDe = lineal(cinta.map(function (p) { return p[2]; }), cinta.map(function (p) { return p[0]; })), zDe = lineal(cinta.map(function (p) { return p[2]; }), cinta.map(function (p) { return p[1]; }));
      var marca = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: texDe(96, function (g, l) {
        g.beginPath(); g.arc(l / 2, l / 2, l * 0.42, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
        g.beginPath(); g.arc(l / 2, l / 2, l * 0.26, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
        g.beginPath(); g.arc(l / 2, l / 2, l * 0.17, 0, Math.PI * 2); g.fillStyle = COL_TRAZO; g.fill();
      }), depthTest: false, depthWrite: false, transparent: true, toneMapped: false, fog: false })));
      marca.renderOrder = 20; marca.name = 'marca del km'; esc3.add(marca);
      function ponCinta(km) {
        var a = 0, b = nP - 1;
        while (b - a > 1) { var c = (a + b) >> 1; if (kmCinta[c] <= km) a = c; else b = c; }
        var n = (km >= kmCinta[nP - 1] ? nP - 1 : a) * 12;
        geoHecho.setDrawRange(0, n); geoFalta.setDrawRange(n, cIdx.length - n);
        var x = xDe(km), z = zDe(km);
        marca.position.set(x, alturaMalla(x, z) + 6, z);
      }

      /* --- rótulos (HTML encima del lienzo): los hitos del camino, según se acercan, y las cumbres con nombre de OSM --- */
      var cumbres = (m.cumbres || []).map(function (c) { return { nombre: c.nombre, tipo: 'cumbre', km: -1, cota: c.ele, x: c.x, z: c.z, y: c.cerca ? altura(c.x, c.z) : c.y }; });
      var rotulos = m.hitos.concat(cumbres).map(function (h) {
        var s = document.createElement('span');
        s.className = 'lugar__rotulo lugar__rotulo--' + h.tipo;
        s.innerHTML = '<span><b>' + esc(h.nombre) + '</b><small>' + (h.tipo === 'casa' ? 'Bueres · ' + miles(h.cota) + ' m' : h.tipo === 'cumbre' ? miles(h.cota) + ' m' : 'km ' + coma(h.km) + ' · ' + miles(h.cota) + ' m') + '</small></span>';
        capaRot.appendChild(s);
        var alto = h.tipo === 'cumbre' ? 30 : 26;
        // el de la casa, sobre el tejado (si no, de cerca se sale por arriba del encuadre)
        var v = h.tipo === 'casa' ? casa.localToWorld(new THREE.Vector3(0, cumbre + 1.6, 0)) : new THREE.Vector3(h.x, h.y + alto, h.z);
        return { el: s, h: h, v: v, visto: false };
      });
      function tapado(a, b) {                     // ¿el relieve tapa la línea de la cámara al rótulo?
        for (var n = 1; n < 24; n++) {
          var t = n / 24, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t;
          if (altura(x, z) > y + 4) return true;
        }
        return false;
      }
      var v3 = new THREE.Vector3(), vista = { w: 0, h: 0 };
      function colocarRotulos(p, km) {
        var w = vista.w, h = vista.h, n = 0, nc = 0, MAX = movil ? 3 : 5, MAXC = movil ? 2 : 4, tr = m.tramos, enCasa = p < tr.sale * 0.82;
        rotulos.forEach(function (r) {
          var t = r.h.tipo, ok = t === 'cumbre' ? nc < MAXC : n < MAX;
          if (ok) ok = t === 'casa' ? p < tr.sale + 0.05 : t === 'cumbre' ? !enCasa : t === 'destino' ? km > m.kmFinal - 4 : (!enCasa && r.h.km > km - 0.5 && r.h.km < km + 3.6);
          if (ok) {
            v3.copy(r.v).project(cam);
            ok = v3.z < 1 && Math.abs(v3.x) < 0.9 && v3.y > -0.5 && v3.y < 0.8;
            if (ok && t !== 'casa') ok = !tapado(cam.position, r.v);
          }
          if (ok) { if (t === 'cumbre') nc++; else n++; r.el.style.transform = 'translate3d(' + ((v3.x + 1) / 2 * w).toFixed(1) + 'px,' + ((1 - v3.y) / 2 * h).toFixed(1) + 'px,0)'; }
          if (ok !== r.visto) { r.visto = ok; r.el.classList.toggle('es-visible', ok); }
        });
      }

      /* --- la luz de un instante: sol, luna, cielo y la sombra del relieve --- */
      var dirSol = new THREE.Vector3(0, 1, 0), dirLuna = new THREE.Vector3(0, 1, 0), dirPase = new THREE.Vector3(), ultPase = new THREE.Vector3(9, 9, 9);
      var dirDe = function (az, alt, v) { return v.set(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD)); };
      var noche = 0, solAhora = { azimut: 180, altura: 30 };
      function luces(f) {
        f = f || ahora();
        var s = sol(f, m.lat, m.lon), l = luna(f, m.lat, m.lon), c = cieloPara(s.altura);
        solAhora = s;
        noche = lim((-s.altura - 2) / 10, 0, 1);
        var diaL = lim((s.altura + 4) / 14, 0, 1);
        dirDe(s.azimut, s.altura, dirSol); dirDe(l.az, l.alt, dirLuna);
        pintarCielo(c, dirSol, lim(1 - Math.abs(s.altura - 2) / 16, 0, 1));
        esc3.fog.color.set(mezcla(c.ch, c.cz, 0.15));
        luzSol.position.copy(CASA3).addScaledVector(dirSol, 400);
        luzSol.intensity = 2.6 * suave(-1, 8, s.altura);
        luzSol.color.set(mezcla('#fff4e6', '#ff9a5a', lim(1 - s.altura / 20, 0, 1)));
        solS.visible = s.altura > -3; solS.material.opacity = lim((s.altura + 3) / 4, 0, 1);
        luzLuna.position.copy(CASA3).addScaledVector(dirLuna, 400);
        luzLuna.intensity = l.alt > 0 ? (0.2 + 0.8 * l.luz) * noche : 0;
        lunaS.visible = l.alt > -1.5 && l.luz > 0.03;
        if (lunaS.visible) { var fk = Math.round(l.fase * 100); if (fk !== faseLuna) { faseLuna = fk; pintarLuna(l.fase); } lunaS.material.opacity = lim((l.alt + 1.5) / 3, 0, 1); }
        hemi.intensity = lerp(0.5, 1.6, diaL);
        hemi.color.set(mezcla('#3c4f86', '#d8e4f0', diaL)); hemi.groundColor.set(mezcla('#15131c', '#5a5040', diaL));
        estrellas.visible = noche > 0.02; estrellas.material.opacity = noche * noche;
        // la sombra del relieve, para el sol (o para la luna, de noche); solo si se ha movido
        var deSol = s.altura > -4;
        dirPase.copy(deSol ? dirSol : dirLuna);
        if (dirPase.distanceToSquared(ultPase) > 2e-6) { ultPase.copy(dirPase); pideSombra(deSol ? s.azimut : l.az, deSol ? s.altura : l.alt); }
        // la cinta no recibe luz: de noche se apaga a mano para que no brille sobre el valle oscuro
        cFalta.material.color.set(mezcla('#ffffff', '#5e6478', noche)); cFalta.material.opacity = 0.62 - 0.2 * noche;
        luzV.visible = noche > 0.05; matLuz.opacity = lim(noche * 1.4, 0, 1); matHalo.opacity = noche * 0.9;
        ren.shadowMap.needsUpdate = true;
        pedir(true);
      }

      /* --- cámara: el vuelo con el scroll --- */
      var ruta = camino(m.vuelo), hCam = 0;
      function ajustar() {
        var w = escenario.clientWidth, h = escenario.clientHeight;
        if (!w || !h) return;
        // la barra del navegador del móvil cambia solo el alto: no se rehace nada (si no, salta)
        if (vista.w === w && Math.abs(vista.h - h) < 160 && vista.h) { if (vista.h !== h) { vista.h = h; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pedir(true); } return; }
        vista.w = w; vista.h = h;
        ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
        ren.setSize(w, h, false);
        cam.aspect = w / h;
        cam.fov = w / h < 1 ? 62 : w / h < 1.3 ? 52 : 46;
        cam.updateProjectionMatrix();
        pedir(true);
      }
      var kmAnt = -1;
      function situar(p) {
        var r = ruta(p);
        cam.position.set(r.pos[0], r.pos[1], r.pos[2]);
        cam.lookAt(r.mira[0], r.mira[1], r.mira[2]);
        cam.updateMatrixWorld();                    // los rótulos se proyectan con esta cámara
        hCam = Math.max(1, r.pos[1] - altura(r.pos[0], r.pos[2]));
        anchoCinta(lim(hCam * 0.035, 4.5, hiDef ? 7 : 9));
        var cerca2 = lim(hCam * 0.1, 0.3, 30);
        if (Math.abs(cerca2 - cam.near) / cam.near > 0.1) { cam.near = cerca2; cam.updateProjectionMatrix(); }
        if (Math.abs(r.km - kmAnt) > 0.0005) { kmAnt = r.km; ponCinta(r.km); ponKm(r.km); }
        marca.visible = p > m.tramos.sale * 0.6;
        var dm = marca.position.distanceTo(cam.position); marca.scale.setScalar(dm * 0.03);
        pideBloques(r.pos[0] * 0.4 + r.mira[0] * 0.6, r.pos[2] * 0.4 + r.mira[2] * 0.6);
        if (r.km > m.kmFinal - 5) pideCerca(cercas[1]);
        return r;
      }

      /* --- bucle: pinta solo si algo cambia; se para fuera de pantalla --- */
      var raf = 0, tPrev = 0, activo = false, visible = true, sucio = true, primero = true, pAnt = -1;
      var fpsEl = null, fN = 0, fT0 = 0, tAc = 0, nAc = 0;
      if (q.has('fps')) { fpsEl = document.createElement('p'); fpsEl.className = 'lugar__fps'; escenario.appendChild(fpsEl); }
      function leerScroll() {
        var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
        estado.p = largo > 0 ? lim(-r.top / largo, 0, 1) : 0;
      }
      function paso(t) {
        raf = 0;
        if (estado.destruido || !activo || !visible) return;
        var dt = tPrev ? Math.min(0.1, (t - tPrev) / 1000) : 0.016; tPrev = t;
        leerScroll();
        var kk = reduce ? 1 : 1 - Math.exp(-dt * 5.5);                  // inercia suave, independiente de los fps
        var pV = estado.pVis + (estado.p - estado.pVis) * kk;
        if (Math.abs(estado.p - pV) < 0.00003) pV = estado.p;
        var mueve = Math.abs(pV - pAnt) > 0.000005;
        estado.pVis = pV;
        if (mueve || sucio || primero) {
          var r = situar(pV);
          cielo.position.copy(cam.position); estrellas.position.copy(cam.position);
          solS.position.copy(cam.position).addScaledVector(dirSol, 160000);
          lunaS.position.copy(cam.position).addScaledVector(dirLuna, 160000);
          ren.render(esc3, cam);
          colocarRotulos(pV, r.km);
          pAnt = pV; sucio = false;
          if (primero && ((sombra.lista && texBase && pendientes <= 0) || t > tListo)) { primero = false; escenario.classList.add('lugar--listo'); estado.cargado = true; avisar(''); }
          if (fpsEl) { fN++; if (!fT0) fT0 = t; if (t - fT0 > 500) { fpsEl.textContent = (fN * 1000 / (t - fT0)).toFixed(0) + ' fps · calidad ' + estado.calidad + ' · DPR ' + ren.getPixelRatio().toFixed(2) + ' · cámara a ' + Math.round(hCam) + ' m del suelo · ' + Math.round(ren.info.render.triangles / 1000) + ' k triángulos · ' + ren.info.render.calls + ' llamadas · bloques ' + nBloques + ' · sol ' + solAhora.altura.toFixed(1) + '° al ' + Math.round(solAhora.azimut) + '° · sombras ' + sombra.veces; fN = 0; fT0 = t; } }
          if (mueve) { tAc += dt; nAc++; }
          if (nAc >= 50) { var media = tAc / nAc; tAc = 0; nAc = 0; if (media > 0.03 && estado.calidad < 2 && !document.hidden) bajarCalidad(); }
          raf = requestAnimationFrame(paso);
        }
      }
      function pedir(ensuciar) { if (ensuciar) sucio = true; if (!raf && activo && visible && !estado.destruido) { tPrev = 0; raf = requestAnimationFrame(paso); } }
      function bajarCalidad() {
        estado.calidad++;
        if (estado.calidad === 1) { ren.setPixelRatio(1); ren.setSize(vista.w, vista.h, false); }
        if (estado.calidad === 2) { ren.shadowMap.enabled = false; luzSol.castShadow = false; ren.setPixelRatio(0.8); ren.setSize(vista.w, vista.h, false); esc3.traverse(function (o) { if (o.material) o.material.needsUpdate = true; }); }
        pedir(true);
      }
      var alRedim = new ResizeObserver(function () { ajustar(); });
      alRedim.observe(escenario);
      var io = new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) pedir(true); else { cancelAnimationFrame(raf); raf = 0; }
      }, { rootMargin: '160px' });
      io.observe(pista);
      escucha(window, 'scroll', function () { pedir(false); }, { passive: true });
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); estado.error3d = 'contexto perdido'; ponModo('plano'); });

      pideCerca(cercas[0]);
      ajustar();
      try { ren.compile(esc3, cam); } catch (e) { /* sin compilación previa */ }

      t3 = {
        luces: luces,
        activo: function (si) { activo = si; cv.hidden = !si; if (si) { vista.w = 0; ajustar(); pedir(true); } else { cancelAnimationFrame(raf); raf = 0; } },
        estado: function () {
          return { p: estado.p, pVis: estado.pVis, km: kmAnt, calidad: estado.calidad, near: cam.near, fov: cam.fov, hCam: hCam, triangulos: ren.info.render.triangles, llamadas: ren.info.render.calls,
            barrotes: barrotes.length, piezasCasa: LC.n, ventanasConLuz: ventanasLuz.length, vecinos: nVecinos, bloques: nBloques, sombras: sombra.veces, sombraMedia: (function () { var sm = 0; for (var k = 0; k < sDatos.length; k += 4) sm += sDatos[k]; return sm / (sDatos.length / 4) / 255; })(),
            sol: solAhora, noche: noche, cam: [cam.position.x, cam.position.y, cam.position.z], andado: geoHecho.drawRange.count, marca: [marca.position.x, marca.position.y, marca.position.z] };
        },
        // para las pruebas (no pinta): los shaders de Lambert ya parcheados, con los #include resueltos
        shaders: function () {
          var res = function (s) { for (var n = 0; n < 6 && /#include <\w+>/.test(s); n++) s = s.replace(/^[ \t]*#include <(\w+)>/gm, function (_, c) { return THREE.ShaderChunk[c] || ''; }); return s; };
          return [bloques[0].mat, matLejos, MAT.madera].map(function (mt) {
            var sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
            mt.onBeforeCompile(sh);
            return { clave: mt.customProgramCacheKey(), uniformes: Object.keys(sh.uniforms), v: res(sh.vertexShader), f: res(sh.fragmentShader) };
          });
        },
        alturaMalla: alturaMalla, altura: altura,
        // para las pruebas: la casa en el mundo (hacia dónde mira la fachada de abajo y sus alturas)
        casa: function () {
          var n = new THREE.Vector3(0, 0, -1).applyQuaternion(casa.quaternion), c = casa.localToWorld(new THREE.Vector3(0, 0, -hz));
          var esq = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (e) { var v = casa.localToWorld(new THREE.Vector3(e[0] * (hx + 0.6), 0, e[1] * (hz + 0.6))); return [v.x, v.z]; });
          var tr = casa.localToWorld(new THREE.Vector3(0, 0, hz + 2.5));
          return { n: [n.x, n.z], fachada: [c.x, c.z], esquinas: esq, terrazaXZ: [tr.x, tr.z], y0: Y0, alero: Y0 + ALERO, cumbre: Y0 + cumbre, terraza: Y0 + TY };
        },
        destruir: function () {
          cancelAnimationFrame(raf); raf = 0; clearTimeout(sombra.tarea); alRedim.disconnect(); io.disconnect();
          disponer.forEach(function (o) { try { o.dispose(); } catch (e) { /* ya */ } });
          esc3.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
          try { ren.dispose(); ren.forceContextLoss(); } catch (e) { /* ya */ }
          cv.remove(); capaRot.innerHTML = '';
        },
      };
      luces(ahora());
      return t3;
    }

    /* ---------- mandos ---------- */
    function activar3d(desdeBoton) {
      ponModo('3d');
      if (desdeBoton) el.scrollIntoView({ block: 'start', behavior: 'auto' });
      cargar3d().then(function (t) { if (t && !estado.destruido && estado.modo === '3d') t.activo(true); });
    }
    escucha($('a3d'), 'click', function () { activar3d(true); });
    escucha($('aplano'), 'click', function () { ponModo('plano'); el.scrollIntoView({ block: 'start', behavior: 'auto' }); });
    escucha($('saltar'), 'click', function () {
      var r = pista.getBoundingClientRect();
      window.scrollTo({ top: r.bottom + window.scrollY - Math.min(120, window.innerHeight * 0.2), behavior: 'auto' });
      var f = el.querySelector('.lugar__fuente'); if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    });

    intervalo = setInterval(function () { if (!document.hidden) ponCielo(); }, 60000);
    if (auto3d) activar3d(false); else ponModo('plano');
    el.dataset.montado = '1';

    return {
      destruir: function () {
        estado.destruido = true;
        clearInterval(intervalo);
        escuchas.forEach(function (f) { f(); });
        if (t3) t3.destruir();
        t3 = null;
        el.classList.remove('lugar-mod'); delete el.dataset.modo; delete el.dataset.montado;
        el.innerHTML = respaldo;
      },
      estado: function () { return { modo: estado.modo, puede3d: puede3d, auto3d: auto3d, error3d: estado.error3d, cargado: estado.cargado, km: estado.km, hito: estado.hito, t3: t3 ? t3.estado() : null }; },
      ver3d: function () { activar3d(false); },
      verPlano: function () { ponModo('plano'); },
      irA: irA,
      _t3: function () { return t3; },
    };
  }

  A.lugar = { montar: montar, sol: sol, luna: luna, monotona: monotona, lineal: lineal, camino: camino, hitoEn: hitoEn, cieloPara: cieloPara, fraseCielo: fraseCielo, sombraRelieve: sombraRelieve, perfil: perfil, muestreador: muestreador };
})();
