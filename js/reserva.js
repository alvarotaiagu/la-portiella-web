/* La Portiella · «Reservar»: el SIMULADOR de reservas. Contrato:
   Portiella.reserva.montar(el, { movimiento, densidad, webgl }) → { destruir(), apto(id), estado(), elegir(a, b), personas(n) }.
   El HTML que ya tiene el (la tabla de tarifas) es el respaldo. Receta de ../lagos-de-saliencia-web/js/reserva.js.
   DEMOSTRACIÓN, marcada en la página: «así funcionaría su motor de reservas; no envía nada». Los días ocupados son de
   ejemplo (siempre los mismos para cada apartamento y mes) y no se piden datos personales.
   Lo real (su web, «Tarifas»): los tres apartamentos, cuántas personas caben, el precio por noche según cuántos sean
   (2, 4, 6 u 8) y la temporada, el mínimo de 5 noches en alta y la señal del 30 %.
   SUPUESTOS (marcados en la página y en PENDIENTES.md): las fechas exactas de Navidad (23 dic - 7 ene), Semana Santa
   (Jueves Santo - Lunes de Pascua) y puentes (los nacionales, con el fin de semana que los une), y la estancia mínima
   de 2 noches en baja (su web no la da).
   «Reservar de verdad» abre su eBooking de casasrurales.net (no admite fechas en la dirección); y para pedirlo directo,
   el teléfono y un mailto con las fechas escritas. */
(function (w, d) {
  'use strict';
  var P = (w.Portiella = w.Portiella || {});
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var SEM = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  var DIA = 86400000;
  var clave = function (t) { var f = new Date(t); return f.getUTCFullYear() + '-' + String(f.getUTCMonth() + 1).padStart(2, '0') + '-' + String(f.getUTCDate()).padStart(2, '0'); };
  var largo = function (t) { var f = new Date(t); return DIAS[f.getUTCDay()] + ' ' + f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var corto = function (t) { var f = new Date(t); return f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var euros = function (n) { return String(Math.round(n * 100) / 100).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €'; };
  var desdeClave = function (k) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };

  /* temporada alta: noches (la fecha es la de la noche, la de entrada) */
  function pascua(y) { // domingo de Pascua (algoritmo gregoriano anónimo)
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(y, mes - 1, dia);
  }
  var cacheAlta = {};
  function altaDe(y) {
    if (cacheAlta[y]) return cacheAlta[y];
    var n = {}; // clave de la noche → motivo
    var marca = function (t0, t1, porque) { for (var t = t0; t <= t1; t += DIA) if (!n[clave(t)]) n[clave(t)] = porque; };
    marca(Date.UTC(y, 6, 15), Date.UTC(y, 8, 14), 'verano');
    marca(Date.UTC(y, 11, 23), Date.UTC(y, 11, 31), 'navidad');
    marca(Date.UTC(y, 0, 1), Date.UTC(y, 0, 6), 'navidad');
    var p = pascua(y);
    marca(p - 4 * DIA, p, 'semanasanta'); // noches del miércoles al domingo: Jueves Santo - Lunes de Pascua
    [[4, 1], [9, 12], [10, 1], [11, 6], [11, 8]].forEach(function (f) {
      var t = Date.UTC(y, f[0], f[1]), wd = new Date(t).getUTCDay(), ini = t, fin = t;
      if (wd === 1) ini = t - 2 * DIA; else if (wd === 2) ini = t - 3 * DIA; else if (wd === 4) fin = t + 3 * DIA; else if (wd === 5) fin = t + 2 * DIA; else if (wd === 6) fin = t + DIA; else if (wd === 0) ini = t - DIA;
      marca(ini - DIA, fin - DIA, 'puente');
    });
    cacheAlta[y] = n;
    return n;
  }
  function esAlta(t) { return altaDe(new Date(t).getUTCFullYear())[clave(t)] || null; }

  /* ocupación de EJEMPLO: estancias de 2 a 7 noches con huecos, sembradas por apartamento (siempre las mismas) */
  function ejemplo(id, desde, hasta) {
    var sem = 11; for (var i = 0; i < id.length; i++) sem = (sem * 31 + id.charCodeAt(i)) % 2147483647;
    var azar = function () { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    var oc = {}, t = desde - 20 * DIA + Math.floor(azar() * 5) * DIA;
    while (t < hasta) {
      var alta = !!esAlta(t);
      var noches = (alta ? 5 : 2) + Math.floor(azar() * (alta ? 3 : 3));
      for (var k = 0; k < noches; k++) oc[clave(t + k * DIA)] = 1;
      t += (noches + (alta ? 2 : 3) + Math.floor(azar() * (alta ? 9 : 10))) * DIA;
    }
    return oc;
  }

  function montar(el) {
    var nodo = d.getElementById('datos-reserva');
    if (!nodo) throw new Error('sin datos de la reserva');
    var R = JSON.parse(nodo.textContent);
    var T = R.temporada;
    var respaldo = el.innerHTML;
    var hoyD = P.ahora ? P.ahora() : new Date();
    var m = P.madrid ? P.madrid(hoyD) : { anio: hoyD.getFullYear(), mes: hoyD.getMonth() + 1, dia: hoyD.getDate() };
    var HOY = Date.UTC(m.anio, m.mes - 1, m.dia);
    var MES0 = Date.UTC(m.anio, m.mes - 1, 1);
    var LIMITE = Date.UTC(m.anio, m.mes - 1 + 12, 1);
    var ocup = {};
    R.apartamentos.forEach(function (a) { ocup[a.id] = ejemplo(a.id, HOY, LIMITE + 40 * DIA); });
    var est = { apto: R.apartamentos[0].id, mes0: MES0, entrada: null, salida: null, personas: 2, aviso: '' };
    var ap = function () { return R.apartamentos.filter(function (a) { return a.id === est.apto; })[0]; };
    // la tarifa que toca: la del primer tramo (2, 4, 6, 8) en el que caben
    var tramo = function (a, n) { var ks = Object.keys(a.precios).map(Number).sort(function (x, y) { return x - y; }); for (var i = 0; i < ks.length; i++) if (n <= ks[i]) return ks[i]; return ks[ks.length - 1]; };
    var precio = function (a, n, t) { var p = a.precios[String(tramo(a, n))]; return esAlta(t) ? p[1] : p[0]; };

    var raiz = d.createElement('div');
    raiz.className = 'sim__in';
    raiz.innerHTML =
      '<fieldset class="sim__aptos"><legend>Apartamento</legend>' + R.apartamentos.map(function (a, i) {
        return '<label class="sim__apto"><input type="radio" name="sim-apto" value="' + a.id + '"' + (i === 0 ? ' checked' : '') + '><b>' + a.nombre + '</b><small>' + a.planta + ' · hasta ' + a.personas + '</small></label>';
      }).join('') + '</fieldset>' +
      '<div class="sim__nav"><button type="button" data-mes="-1" aria-label="Mes anterior"><svg class="ico" width="20" height="20" aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-flecha" width="20" height="20"/></svg></button>' +
      '<p class="sim__aviso" aria-live="polite"></p>' +
      '<button type="button" data-mes="1" aria-label="Mes siguiente"><svg class="ico" width="20" height="20" aria-hidden="true"><use href="#i-flecha" width="20" height="20"/></svg></button></div>' +
      '<div class="sim__meses"></div>' +
      '<p class="sim__leyenda"><span><i class="l-libre"></i>Libre</span><span><i class="l-alta"></i>Temporada alta</span><span><i class="l-ocupado"></i>Ocupado (de ejemplo)</span><span><i class="l-elegido"></i>Tus fechas</span></p>' +
      '<section class="resumen" aria-labelledby="t-resumen"><h3 id="t-resumen">Tu estancia</h3><div class="resumen__cuerpo" aria-live="polite"></div></section>';
    el.innerHTML = '';
    el.appendChild(raiz);
    el.classList.add('es-vivo');
    var meses = raiz.querySelector('.sim__meses'), aviso = raiz.querySelector('.sim__aviso'), cuerpo = raiz.querySelector('.resumen__cuerpo');
    var focoDia = null;

    function libre(t) { return t >= HOY && !ocup[est.apto][clave(t)]; }
    function nochesLibres(a, b) { for (var t = a; t < b; t += DIA) if (!libre(t)) return false; return true; }
    function hayAlta(a, b) { for (var t = a; t < b; t += DIA) if (esAlta(t)) return true; return false; }
    function minimo(a, b) { return hayAlta(a, b) ? T.minimoAlta : T.minimoBajaSupuesto; }
    function mesHtml(m0) {
      var f = new Date(m0), anio = f.getUTCFullYear(), mes = f.getUTCMonth();
      var primero = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7, dias = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
      var h = '<div class="mes"><h3>' + MESES[mes] + ' ' + anio + '</h3><div class="mes__sem" aria-hidden="true">' + SEM.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</div><div class="mes__dias" role="group" aria-label="' + MESES[mes] + ' de ' + anio + '">';
      for (var i = 0; i < primero; i++) h += '<span aria-hidden="true"></span>';
      for (var dd = 1; dd <= dias; dd++) {
        var t = Date.UTC(anio, mes, dd), k = clave(t);
        var pasado = t < HOY, ocupado = !pasado && ocup[est.apto][k], alta = esAlta(t);
        var cls = 'dia', estado = 'libre';
        if (pasado) { cls += ' es-pasado'; estado = 'ya pasó'; }
        else if (ocupado) { cls += ' es-ocupado'; estado = 'ocupado (de ejemplo)'; }
        if (alta && !pasado) { cls += ' es-alta'; estado += ', temporada alta'; }
        if (t === HOY) cls += ' es-hoy';
        if (est.entrada === t) { cls += ' es-entrada'; estado += ', tu entrada'; }
        if (est.salida === t) { cls += ' es-salida'; estado += ', tu salida'; }
        if (est.entrada && est.salida && t > est.entrada && t < est.salida) cls += ' es-rango';
        // el día de salida puede ser uno ocupado (se sale por la mañana): solo cuenta la noche anterior
        var dis = pasado || (ocupado && !(est.entrada && !est.salida && t > est.entrada && nochesLibres(est.entrada, t)));
        h += '<button type="button" class="' + cls + '" data-t="' + t + '" data-dia="' + k + '" tabindex="-1"' + (dis ? ' aria-disabled="true"' : '') + ' aria-label="' + largo(t) + ': ' + estado + '">' + dd + '</button>';
      }
      return h + '</div></div>';
    }
    function pintarMeses() {
      var f0 = new Date(est.mes0), m2 = Date.UTC(f0.getUTCFullYear(), f0.getUTCMonth() + 1, 1);
      meses.innerHTML = mesHtml(est.mes0) + mesHtml(m2);
      raiz.querySelector('[data-mes="-1"]').disabled = est.mes0 <= MES0;
      raiz.querySelector('[data-mes="1"]').disabled = m2 >= LIMITE - DIA;
      var cand = meses.querySelector('.dia.es-entrada') || meses.querySelector('.dia:not([aria-disabled])');
      if (cand) cand.tabIndex = 0;
      if (focoDia) { var b = meses.querySelector('.dia[data-t="' + focoDia + '"]'); if (b) { meses.querySelectorAll('.dia').forEach(function (x) { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } focoDia = null; }
    }
    function cuentas() {
      var a = ap(), n = est.entrada && est.salida ? Math.round((est.salida - est.entrada) / DIA) : 0;
      var baja = 0, alta = 0, pb = 0, pa = 0, total = 0;
      for (var t = est.entrada; n && t < est.salida; t += DIA) { var p = precio(a, est.personas, t); total += p; if (esAlta(t)) { alta++; pa = p; } else { baja++; pb = p; } }
      return { a: a, n: n, baja: baja, alta: alta, pb: pb, pa: pa, total: total, senal: Math.round(total * T.senal) / 100 };
    }
    function pintarResumen() {
      var c = cuentas(), a = c.a;
      var lineas = '';
      if (c.n) {
        lineas = '<dl class="resumen__lineas">' +
          (c.baja ? '<div><dt>' + c.baja + (c.baja === 1 ? ' noche' : ' noches') + ' en baja × ' + c.pb + ' €</dt><dd>' + euros(c.baja * c.pb) + '</dd></div>' : '') +
          (c.alta ? '<div><dt>' + c.alta + (c.alta === 1 ? ' noche' : ' noches') + ' en alta × ' + c.pa + ' €</dt><dd>' + euros(c.alta * c.pa) + '</dd></div>' : '') +
          '</dl><p class="resumen__total"><span>Total</span><b class="cifra">' + euros(c.total) + '</b></p>' +
          '<p class="resumen__senal"><span>Señal para confirmar (' + T.senal + ' %)</span><b class="cifra">' + euros(c.senal) + '</b></p>';
      }
      var estado = !est.entrada ? 'Elige el día de entrada en el calendario.' : !est.salida ? 'Entrada el ' + largo(est.entrada) + '. Ahora, el día de salida.' : 'Del ' + largo(est.entrada) + ' al ' + largo(est.salida) + ' (' + c.n + (c.n === 1 ? ' noche' : ' noches') + ').';
      var asunto = 'Reserva en ' + a.nombre + (c.n ? ': del ' + corto(est.entrada) + ' al ' + corto(est.salida) : '');
      var texto = 'Hola, Antonio. Me gustaría reservar ' + a.nombre + (c.n ? ' del ' + largo(est.entrada) + ' al ' + largo(est.salida) + ' (' + c.n + ' noches)' : '') + ' para ' + est.personas + (est.personas === 1 ? ' persona' : ' personas') + '. ¿Está libre?';
      var mail = 'mailto:' + R.contacto.correo + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(texto);
      var tr = tramo(a, est.personas);
      cuerpo.innerHTML = '<p class="resumen__estado">' + estado + '</p>' +
        '<div class="resumen__personas"><span id="t-personas">Personas</span><span class="paso"><button type="button" data-personas="-1" aria-label="Una persona menos"' + (est.personas <= 1 ? ' disabled' : '') + '>−</button><output aria-labelledby="t-personas">' + est.personas + '</output><button type="button" data-personas="1" aria-label="Una persona más"' + (est.personas >= a.personas ? ' disabled' : '') + '>+</button></span><span class="fino">Tarifa de ' + tr + ' personas: ' + a.precios[String(tr)][0] + ' € en baja y ' + a.precios[String(tr)][1] + ' € en alta.</span></div>' +
        lineas +
        '<ul class="resumen__supuestos"><li class="dato">Temporada alta: ' + T.alta + '. Mínimo de ' + T.minimoAlta + ' noches en alta.</li><li>Navidad, ' + T.supuestos.navidad + '; Semana Santa, ' + T.supuestos.semanaSanta + '; puentes, ' + T.supuestos.puentes + '.</li><li>Estancia mínima de ' + T.minimoBajaSupuesto + ' noches en temporada baja.</li></ul>' +
        '<p class="resumen__acc"><a class="btn btn--marca" id="sim-real" href="' + R.ebooking + '" target="_blank" rel="noopener">Reservar de verdad<span class="vh"> (su motor de casasrurales.net, se abre en otra pestaña)</span></a>' +
        '<a class="btn btn--linea" id="sim-correo" href="' + mail + '">Pedirlo por correo</a></p>' +
        '<p class="fino">O llama al <a class="cifra" href="tel:' + R.contacto.tel + '">' + R.contacto.telTxt + '</a>. El correo se abre en tu programa con las fechas ya escritas: lo envías tú. Su motor no recibe las fechas desde aquí: se eligen allí otra vez.</p>';
    }
    function pintar() { pintarMeses(); pintarResumen(); aviso.textContent = est.aviso; }
    function elegirDia(t) {
      est.aviso = '';
      if (t < HOY) return;
      if (!est.entrada || est.salida || t <= est.entrada) {
        if (!libre(t)) { est.aviso = 'Ese día está ocupado (de ejemplo): elige otro.'; pintar(); return; }
        est.entrada = t; est.salida = null;
      } else {
        if (!nochesLibres(est.entrada, t)) { est.aviso = 'Entre esas fechas hay noches ocupadas (de ejemplo).'; if (libre(t)) est.entrada = t; pintar(); return; }
        var n = Math.round((t - est.entrada) / DIA), min = minimo(est.entrada, t);
        if (n < min) { est.aviso = hayAlta(est.entrada, t) ? 'En temporada alta la estancia mínima es de ' + min + ' noches.' : 'La estancia mínima es de ' + min + ' noches (supuesto de la demostración).'; pintar(); return; }
        est.salida = t;
      }
      pintar();
    }
    function cambiarApto(id, conAviso) {
      est.apto = id; est.entrada = null; est.salida = null;
      var a = ap(); est.personas = Math.min(Math.max(est.personas, 1), a.personas);
      raiz.querySelectorAll('input[name="sim-apto"]').forEach(function (i) { i.checked = i.value === id; });
      est.aviso = conAviso ? 'Calendario de ' + a.nombre + '.' : '';
      pintar();
    }
    var alClic = function (e) {
      var b = e.target.closest('.dia');
      if (b && b.getAttribute('aria-disabled') !== 'true') { focoDia = +b.dataset.t; elegirDia(+b.dataset.t); return; }
      var mm = e.target.closest('[data-mes]');
      if (mm && !mm.disabled) { var f = new Date(est.mes0); est.mes0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + +mm.dataset.mes, 1); pintar(); return; }
      var p = e.target.closest('[data-personas]');
      if (p && !p.disabled) { est.personas += +p.dataset.personas; pintarResumen(); var q = cuerpo.querySelector('[data-personas="' + p.dataset.personas + '"]'); (q.disabled ? cuerpo.querySelector('[data-personas]:not([disabled])') : q).focus(); }
    };
    var alCambio = function (e) { if (e.target.name === 'sim-apto') cambiarApto(e.target.value, true); };
    var alTecla = function (e) {
      var b = e.target.closest('.dia');
      if (!b) return;
      var paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!paso) return;
      e.preventDefault();
      var todos = Array.prototype.slice.call(meses.querySelectorAll('.dia'));
      var i = todos.indexOf(b) + paso;
      if (i < 0 || i >= todos.length) return;
      b.tabIndex = -1; todos[i].tabIndex = 0; todos[i].focus();
    };
    el.addEventListener('click', alClic);
    el.addEventListener('change', alCambio);
    el.addEventListener('keydown', alTecla);
    pintar();
    if (P.aptoPedido) { cambiarApto(P.aptoPedido, true); P.aptoPedido = null; }
    el.dataset.montado = '1';

    return {
      apto: function (id) { if (R.apartamentos.some(function (a) { return a.id === id; })) cambiarApto(id, true); },
      estado: function () { var c = cuentas(); return { apto: est.apto, entrada: est.entrada && clave(est.entrada), salida: est.salida && clave(est.salida), personas: est.personas, total: c.total, senal: c.senal, noches: c.n, alta: c.alta, ocupados: Object.keys(ocup[est.apto]) }; },
      // para las pruebas: elige entrada y salida como lo haría un clic (y mueve el calendario a ese mes)
      elegir: function (a, b) { var ta = desdeClave(a); var f = new Date(ta); est.mes0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), 1); est.entrada = null; est.salida = null; elegirDia(ta); if (b) elegirDia(desdeClave(b)); return this.estado(); },
      personas: function (n) { est.personas = n; pintarResumen(); },
      alta: function (k) { return esAlta(desdeClave(k)); },
      destruir: function () { el.removeEventListener('click', alClic); el.removeEventListener('change', alCambio); el.removeEventListener('keydown', alTecla); el.classList.remove('es-vivo'); el.innerHTML = respaldo; delete el.dataset.montado; },
    };
  }
  P.reserva = { montar: montar };
})(window, document);
