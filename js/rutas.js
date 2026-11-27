/* La Portiella · «Rutas desde la portiella». Contrato: Portiella.rutas.montar(el, { movimiento, densidad, webgl })
   → { destruir(), filtro(id), elegir(id), estado() }. El HTML que ya tiene el (una tabla) es el respaldo.
   Cada ruta (y cada sitio) es una salida por una portilla: en la lista, su portilla pequeña se abre al elegirla
   (versión «Portilla»; en la «Sobria», los minutos en grande). A la derecha, su ficha: cuánto se tarda desde la casa
   (OSRM), longitud y subida (solo si el trazado de OSM cuadra con su web; si no, «por confirmar»), el perfil (MDT25 del
   IGN), si se sale andando de la puerta y la ruta en Google Maps.
   Filtros: «Todas», «Salgo andando», «Menos de 20 min en coche», «Media jornada», «Día entero» (qué cuenta como cada
   uno lo dice la página). Teclado: la lista es un listbox (flechas, Inicio, Fin); los filtros, botones. */
(function (w, d) {
  'use strict';
  var P = (w.Portiella = w.Portiella || {});
  var kmTxt = function (v) { return v < 30 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '') : String(Math.round(v)); };
  var tiempoTxt = function (m) { return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') + ' min' : '') : m + ' min'; };
  var miles = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var FILTROS = [
    { id: 'todas', txt: 'Todas' },
    { id: 'andando', txt: 'Salgo andando' },
    { id: 'menos20', txt: 'Menos de 20 min en coche' },
    { id: 'media', txt: 'Media jornada' },
    { id: 'dia', txt: 'Día entero' },
  ];
  var EXPLICA = {
    todas: '',
    andando: 'Rutas a las que se llega andando desde la casa.',
    menos20: 'Rutas y sitios a menos de 20 minutos en coche desde la puerta.',
    media: 'Rutas de hasta 12 km (con el coche a menos de media hora) y sitios a menos de una hora.',
    dia: 'Rutas de más de 12 km y sitios a más de una hora en coche.',
  };

  function montar(el, op) {
    var nodo = d.getElementById('datos-rutas');
    if (!nodo) throw new Error('sin datos de las rutas');
    var D = JSON.parse(nodo.textContent);
    var respaldo = el.innerHTML;
    var casa = D.casa;
    var items = D.rutas.map(function (r) { return Object.assign({ clase: 'ruta' }, r); }).concat(D.sitios.map(function (s) { return Object.assign({ clase: 'sitio' }, s); }));
    var porId = {}; items.forEach(function (o) { porId[o.id] = o; });
    var est = { filtro: 'todas', sel: items[0].id };

    function pasa(o, f) {
      if (f === 'todas') return true;
      if (f === 'andando') return !!o.aPie;
      if (f === 'menos20') return !!(o.coche && o.coche.minutos < 20);
      if (o.clase === 'sitio') return f === 'media' ? o.coche.minutos < 60 : o.coche.minutos >= 60;
      if (!o.largo) return false;
      var cerca = o.aPie || (o.coche && o.coche.minutos <= 30) || (o.cocheA && o.cocheA.minutos <= 30);
      return f === 'media' ? o.largo.km <= 12 && cerca : o.largo.km > 12;
    }
    var minutos = function (o) { return o.aPie ? o.aPie.minutos : o.coche ? o.coche.minutos : o.cocheA ? o.cocheA.minutos : null; };
    var maps = function (o) { var dd = o.destino; return 'https://www.google.com/maps/dir/?api=1&origin=' + casa.lat + ',' + casa.lon + '&destination=' + dd.lat + ',' + dd.lon + '&travelmode=' + (o.aPie ? 'walking' : 'driving'); };

    var app = d.createElement('div');
    app.className = 'rutas__app';
    app.innerHTML = '<div class="rutas__filtros" role="group" aria-label="¿Qué tiempo tienes?">' + FILTROS.map(function (f) { return '<button type="button" data-filtro="' + f.id + '" aria-pressed="' + (f.id === 'todas') + '">' + f.txt + '</button>'; }).join('') + '</div>' +
      '<p class="rutas__cuenta" aria-live="polite"></p>' +
      '<div class="rutas__cuerpo"><div class="rutas__lista" role="listbox" aria-label="Rutas y sitios" aria-describedby="rutas-cuenta"></div><div class="rutas__ficha" id="ruta-ficha"></div></div>';
    el.innerHTML = '';
    el.appendChild(app);
    var lista = app.querySelector('.rutas__lista'), ficha = app.querySelector('.rutas__ficha'), cuenta = app.querySelector('.rutas__cuenta');
    cuenta.id = 'rutas-cuenta';

    function itemHtml(o) {
      var t = minutos(o);
      var sub = o.clase === 'ruta' ? esc(o.ref) + (o.pueblo ? ' · sale de ' + esc(o.pueblo) : '') : esc(o.tipo);
      var modo = o.aPie ? 'a pie' : o.cocheA ? 'coche y a pie' : 'en coche';
      return '<div class="ruta-it" role="option" id="op-' + o.id + '" data-item="' + o.id + '" aria-selected="false" tabindex="-1">' +
        '<span class="mini" aria-hidden="true"><i class="mini__poste mini__poste--i"></i><i class="mini__hoja"></i><i class="mini__poste mini__poste--d"></i></span>' +
        '<span class="ruta-it__min cifra" aria-hidden="true">' + (t !== null ? t + '′' : '') + '</span>' +
        '<span><span class="ruta-it__nombre">' + esc(o.nombre) + '</span><span class="ruta-it__sub">' + sub + '</span></span>' +
        '<span class="ruta-it__t">' + (t !== null ? '<span class="cifra">' + tiempoTxt(t) + '</span>' : '') + '<small>' + modo + '</small></span></div>';
    }
    function pintarLista() {
      var vis = items.filter(function (o) { return pasa(o, est.filtro); });
      var rutas = vis.filter(function (o) { return o.clase === 'ruta'; }), sitios = vis.filter(function (o) { return o.clase === 'sitio'; });
      lista.innerHTML = (rutas.length ? '<div role="group" aria-label="Rutas a pie"><p class="rutas__grupo" aria-hidden="true">Rutas a pie</p>' + rutas.map(itemHtml).join('') + '</div>' : '') +
        (sitios.length ? '<div role="group" aria-label="Sitios para visitar"><p class="rutas__grupo" aria-hidden="true">Sitios para visitar</p>' + sitios.map(itemHtml).join('') + '</div>' : '');
      var sinLargo = est.filtro === 'media' || est.filtro === 'dia' ? D.rutas.filter(function (r) { return !r.largo; }).length : 0;
      cuenta.textContent = (EXPLICA[est.filtro] ? EXPLICA[est.filtro] + ' ' : '') + rutas.length + (rutas.length === 1 ? ' ruta' : ' rutas') + (sitios.length ? ' y ' + sitios.length + (sitios.length === 1 ? ' sitio' : ' sitios') : '') + '.' + (sinLargo ? ' Las ' + sinLargo + ' rutas sin longitud comprobada no entran aquí.' : '');
      if (!vis.some(function (o) { return o.id === est.sel; }) && vis.length) est.sel = vis[0].id;
      marcar(false);
    }
    function marcar(foco) {
      var ops = lista.querySelectorAll('.ruta-it');
      ops.forEach(function (x) { var s = x.dataset.item === est.sel; x.setAttribute('aria-selected', String(s)); x.tabIndex = s ? 0 : -1; });
      if (!lista.querySelector('.ruta-it[aria-selected="true"]') && ops[0]) ops[0].tabIndex = 0;
      pintarFicha();
      if (foco) { var b = lista.querySelector('#op-' + est.sel); if (b) b.focus(); }
    }
    function perfilSvg(o) {
      var m = o.perfil, kmT = o.perfilKm, W = 520, H = 150, mi = 44, md = 8, ar = 12, ab = 122;
      var cmin = Math.floor(Math.min.apply(null, m) / 100) * 100, cmax = Math.ceil(Math.max.apply(null, m) / 100) * 100;
      var X = function (k) { return mi + (k / kmT) * (W - mi - md); }, Y = function (c) { return ab - ((c - cmin) / (cmax - cmin || 1)) * (ab - ar); };
      var l = 'M' + m.map(function (c, i) { return X(i / (m.length - 1) * kmT).toFixed(1) + ' ' + Y(c).toFixed(1); }).join('L');
      return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Perfil de ' + esc(o.nombre) + ': de ' + miles(o.min) + ' a ' + miles(o.max) + ' metros en ' + kmTxt(kmT) + ' kilómetros' + (o.largo && o.largo.como === 'ida y vuelta' ? ' de ida' : '') + '">' +
        [cmin, cmax].map(function (c) { return '<path class="pf-reja" d="M' + mi + ' ' + Y(c).toFixed(1) + 'H' + (W - md) + '"/><text x="' + (mi - 6) + '" y="' + (Y(c) + 4).toFixed(1) + '" text-anchor="end">' + miles(c) + '</text>'; }).join('') +
        '<path class="pf-area" d="' + l + 'L' + X(kmT).toFixed(1) + ' ' + ab + 'L' + mi + ' ' + ab + 'Z"/><path class="pf-linea" d="' + l + '"/>' +
        '<text x="' + mi + '" y="' + (H - 8) + '">0 km</text><text x="' + (W - md) + '" y="' + (H - 8) + '" text-anchor="end">' + kmTxt(kmT) + ' km' + (o.largo && o.largo.como === 'ida y vuelta' ? ' (ida)' : '') + '</text></svg>';
    }
    function pintarFicha() {
      var o = porId[est.sel];
      if (!o) { ficha.innerHTML = ''; return; }
      var PC = '<span class="pc">por confirmar</span>';
      var desde;
      if (o.aPie) desde = '<dd><span class="cifra">' + tiempoTxt(o.aPie.minutos) + '</span><small>a pie hasta el camino, ' + kmTxt(o.aPie.km) + ' km</small></dd>';
      else if (o.coche) desde = '<dd><span class="cifra">' + tiempoTxt(o.coche.minutos) + '</span><small>en coche hasta ' + esc(o.clase === 'ruta' ? o.pueblo || 'la salida' : o.nombre) + ', ' + kmTxt(o.coche.km) + ' km' + (o.soloPueblo ? ' (al pueblo)' : '') + '</small></dd>';
      else if (o.cocheA) desde = '<dd><span class="cifra">' + tiempoTxt(o.cocheA.minutos) + '</span><small>en coche hasta Bezanes y luego a pie</small></dd>';
      else desde = '<dd>' + PC + '</dd>';
      var cifras = '<div><dt>Desde la casa</dt>' + desde + '</div>';
      if (o.clase === 'ruta') {
        cifras += '<div><dt>Longitud</dt>' + (o.largo ? '<dd><span class="cifra">' + kmTxt(o.largo.km) + ' km</span><small>' + esc(o.largo.como) + (o.largo.ida ? ': ' + kmTxt(o.largo.ida) + ' km de ida' : '') + '</small></dd>' : '<dd>' + PC + '</dd>') + '</div>' +
          '<div><dt>Subida acumulada</dt>' + (o.sube ? '<dd><span class="cifra">' + miles(o.sube) + ' m</span><small>' + (o.largo && o.largo.como === 'ida y vuelta' ? 'a la ida' : 'en todo el recorrido') + '</small></dd>' : '<dd>' + PC + '</dd>') + '</div>' +
          '<div><dt>Punto más alto</dt>' + (o.max ? '<dd><span class="cifra">' + miles(o.max) + ' m</span></dd>' : '<dd>' + PC + '</dd>') + '</div>';
      }
      ficha.innerHTML = '<p class="ficha__ref">' + (o.clase === 'ruta' ? esc(o.ref) + (o.puerta ? ' · se sale andando' : '') : 'Para visitar') + '</p>' +
        '<h3 class="ficha__tit">' + esc(o.nombre) + '</h3>' +
        (o.tramos ? '<p class="ficha__tramos">' + esc(o.tramos) + '</p>' : o.clase === 'sitio' ? '<p class="ficha__tramos">' + esc(o.tipo) + '</p>' : '') +
        '<dl class="ficha__cifras">' + cifras + '</dl>' +
        (o.perfil ? '<figure class="ficha__perfil">' + perfilSvg(o) + '</figure>' : '') +
        (o.acceso ? '<p class="ficha__acceso">' + esc(o.acceso) + '</p>' : '') +
        (o.clase === 'ruta' && !o.largo ? '<p class="ficha__motivo fino">Longitud y subida por confirmar: ' + (/no está/.test(o.motivo) ? 'esta ruta no está en OpenStreetMap.' : /saltos/.test(o.motivo) ? 'el trazado de OpenStreetMap está cortado.' : 'el trazado de OpenStreetMap no cuadra con lo que dice su web.') + '</p>' : '') +
        '<p class="ficha__acc"><a class="enlace-flecha" href="' + maps(o) + '" target="_blank" rel="noopener">' + (o.aPie ? 'El camino a pie en Google Maps' : 'Cómo llegar en Google Maps') + '<span class="vh"> (se abre en otra pestaña)</span><svg class="ico" width="18" height="18" aria-hidden="true"><use href="#i-fuera" width="18" height="18"/></svg></a></p>';
    }
    var alClic = function (e) {
      var f = e.target.closest('[data-filtro]');
      if (f) { est.filtro = f.dataset.filtro; app.querySelectorAll('[data-filtro]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === f)); }); pintarLista(); return; }
      var it = e.target.closest('.ruta-it');
      if (it) { est.sel = it.dataset.item; marcar(true); }
    };
    var alTecla = function (e) {
      var it = e.target.closest('.ruta-it');
      if (!it) return;
      var ops = Array.prototype.slice.call(lista.querySelectorAll('.ruta-it'));
      var i = ops.indexOf(it), n = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ops.length - 1 }[e.key];
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); est.sel = it.dataset.item; marcar(true); return; }
      if (n === undefined) return;
      e.preventDefault();
      n = Math.max(0, Math.min(ops.length - 1, n));
      est.sel = ops[n].dataset.item; marcar(true);
    };
    el.addEventListener('click', alClic);
    el.addEventListener('keydown', alTecla);
    pintarLista();
    el.dataset.montado = '1';
    return {
      filtro: function (f) { var b = app.querySelector('[data-filtro="' + f + '"]'); if (b) b.click(); return this.estado(); },
      elegir: function (id) { est.sel = id; marcar(false); return this.estado(); },
      estado: function () { return { filtro: est.filtro, sel: est.sel, visibles: Array.prototype.map.call(lista.querySelectorAll('.ruta-it'), function (x) { return x.dataset.item; }) }; },
      destruir: function () { el.removeEventListener('click', alClic); el.removeEventListener('keydown', alTecla); el.innerHTML = respaldo; delete el.dataset.montado; },
    };
  }
  P.rutas = { montar: montar };
})(window, document);
