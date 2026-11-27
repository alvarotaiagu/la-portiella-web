/* La Portiella · «La portiella»: la portilla de la portada (y la del pie, que se cierra al llegar).
   Contrato: Portiella.portada.montar(el, { movimiento, densidad, webgl }) → { destruir(), estado(), abrir(), cerrar() }
             Portiella.cierre.montar(el, …) → { destruir(), estado() }   (la del pie)
   El HTML que ya tiene el es el respaldo: la portilla ABIERTA y quieta (CSS), con su luz y su sombra calculadas en
   construir.mjs. Con movimiento, html.mov la pone cerrada desde el primer fotograma y aquí se mueve:
   - Al BAJAR, gira sobre su bisagra (el ángulo sigue al scroll con un muelle, para que pese).
   - Al EMPUJARLA (arrastrar en horizontal, ratón o dedo; touch-action: pan-y deja bajar la página): sigue al dedo; al
     soltar a medias vuelve despacio, o se queda abierta si pasa de la mitad (con la inercia del gesto). Un toque la
     abre o la cierra.
   - Con TECLADO: el botón «Abrir la portiella» (Espacio o Intro).
   - Antes de girar se quita la tranca (corre hacia la bisagra); al cerrarse del todo, da contra el poste, rebota un
     poco y la tranca vuelve a su agujero.
   - La luz de cada cara y la sombra en la losa se recalculan en cada fotograma (la misma cuenta que scripts/portilla.mjs).
   - Si se queda quieta arriba un rato, el aire la mueve un poco contra la tranca (PLIEGO §5 bis, inactividad).
   - Foto de invierno: si la fecha (Portiella.ahora(), con ?fecha=) cae en invierno, detrás se ve la casa nevada, con su
     frase. Es contenido, no movimiento: también con movimiento reducido. */
(function (w, d) {
  'use strict';
  var P = (w.Portiella = w.Portiella || {});
  var GEO = null;
  function geo() {
    if (GEO) return GEO;
    var n = d.getElementById('datos-portilla');
    if (!n) throw new Error('sin datos de la portilla');
    GEO = JSON.parse(n.textContent);
    return GEO;
  }
  var RAD = Math.PI / 180;
  function sombra(ang, g) {
    var c = Math.cos(ang * RAD), s = Math.sin(ang * RAD), G = g.G, S = g.SOMBRA, bis = G.poste + G.ancho, out = '';
    function pt(x, alt) { var dd = G.ancho - x; return (bis - dd * c + alt * S.u).toFixed(1) + ' ' + (dd * s + alt * S.v).toFixed(1); }
    function quad(x1, x2, a0, a1) { return 'M' + pt(x1, a0) + 'L' + pt(x2, a0) + 'L' + pt(x2, a1) + 'L' + pt(x1, a1) + 'Z'; }
    g.palos.forEach(function (p) { out += quad(p.x, p.x + p.w, G.alto - p.abajo, G.alto - (p.arriba + 10)); });
    g.travesanos.forEach(function (t) { out += quad(0, G.ancho, G.alto - (t.y + t.h), G.alto - t.y); });
    return out;
  }
  function luces(ang, g) {
    var c = Math.cos(ang * RAD), s = Math.sin(ang * RAD), L = g.LUZ, o = {};
    var n = { frente: [s, 0, c], detras: [-s, 0, -c], izq: [-c, 0, s], der: [c, 0, -s] };
    Object.keys(n).forEach(function (k) {
      var v = n[k], dot = Math.max(0, v[0] * L[0] + v[1] * L[1] + v[2] * L[2]);
      o[k] = Math.min(0.62, Math.max(0, 1 - (0.7 + 0.42 * dot)));
    });
    o.izq = Math.min(0.62, o.izq + 0.08); o.der = Math.min(0.62, o.der + 0.12);
    return o;
  }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var suave = function (t) { return t * t * (3 - 2 * t); };

  /* el motor: una portilla con su ángulo, su velocidad, su tranca y un muelle hacia el ángulo que toca */
  function motor(el, g) {
    var giro = el.querySelector('.giro'), viva = el.querySelector('.sombra__viva path');
    var m = { ang: 0, vel: 0, tranca: 0, objetivo: 0, k: 40, c: 10, raf: 0, hasta: 0, alCambiar: null, alParar: null };
    var ultimo = { ang: -1, tranca: -1 };
    function pintar() {
      if (Math.abs(m.ang - ultimo.ang) > 0.01) {
        el.style.setProperty('--ang', m.ang.toFixed(2) + 'deg');
        var l = luces(m.ang, g);
        giro.style.setProperty('--o-frente', l.frente.toFixed(3));
        giro.style.setProperty('--o-detras', l.detras.toFixed(3));
        giro.style.setProperty('--o-izq', l.izq.toFixed(3));
        giro.style.setProperty('--o-der', l.der.toFixed(3));
        if (viva) viva.setAttribute('d', sombra(m.ang, g));
        ultimo.ang = m.ang;
      }
      if (m.tranca !== ultimo.tranca) { el.style.setProperty('--tranca', String(m.tranca)); ultimo.tranca = m.tranca; }
    }
    var t0 = 0;
    function paso(t) {
      m.raf = 0;
      var dt = t0 ? Math.min(0.034, (t - t0) / 1000) : 0.016;
      t0 = t;
      if (m.arrastre) { pintar(); return; }
      if (t < m.hasta) { m.raf = requestAnimationFrame(paso); return; } // la tranca se está quitando
      var sub = 3, h = dt / sub;
      for (var i = 0; i < sub; i++) {
        var a = m.k * (m.objetivo - m.ang) - m.c * m.vel;
        m.vel += a * h; m.ang += m.vel * h;
        var tope = g.G.abierta + 3;
        if (m.ang > tope) { m.ang = tope; if (m.vel > 0) m.vel = -m.vel * 0.3; }
        if (m.ang < 0) { m.ang = 0; if (m.vel < 0) m.vel = Math.abs(m.vel) > 6 ? -m.vel * 0.28 : 0; }
      }
      // la tranca: se pone al quedarse cerrada y quieta
      if (m.objetivo <= 0.01 && m.ang < 0.4 && Math.abs(m.vel) < 6) m.tranca = 0;
      pintar();
      if (m.alCambiar) m.alCambiar();
      if (Math.abs(m.objetivo - m.ang) < 0.05 && Math.abs(m.vel) < 0.05) { m.ang = m.objetivo; m.vel = 0; pintar(); t0 = 0; if (m.alParar) m.alParar(); return; }
      m.raf = requestAnimationFrame(paso);
    }
    m.arrancar = function () { if (!m.raf) { t0 = 0; m.raf = requestAnimationFrame(paso); } };
    // ir a un ángulo: si hay que abrir y la tranca está puesta, primero se quita
    m.ir = function (obj, k, c) {
      m.objetivo = obj; m.k = k; m.c = c;
      if (obj > 0.01 && m.tranca === 0) { m.tranca = 1; pintar(); m.hasta = performance.now() + 170; }
      m.arrancar();
    };
    m.pintar = pintar;
    m.parar = function () { if (m.raf) cancelAnimationFrame(m.raf); m.raf = 0; };
    return m;
  }

  /* ---------------- la portada ---------------- */
  function montarPortada(el, op) {
    var g = geo();
    var ABIERTA = g.G.abierta;
    var boton = d.getElementById('abrir-portiella'), txt = boton && boton.querySelector('.abrir__txt');
    var hechos = [];
    var on = function (o, ev, f, opc) { o.addEventListener(ev, f, opc); hechos.push(function () { o.removeEventListener(ev, f, opc); }); };

    // la foto de invierno (contenido: también quieto)
    var hoy = P.madrid ? P.madrid(P.ahora()) : null;
    var invierno = hoy && ((hoy.mes === 12 && hoy.dia >= 21) || hoy.mes === 1 || hoy.mes === 2 || (hoy.mes === 3 && hoy.dia < 20));
    var fv = el.querySelector('.hueco__foto:not(.hueco__foto--invierno)'), fi = el.querySelector('.hueco__foto--invierno'), frase = d.getElementById('escena-invierno');
    if (invierno && fi && fv) {
      fi.loading = 'eager'; fi.alt = 'La casa en invierno, con nieve en el tejado, las chimeneas y la terraza de arriba';
      fi.hidden = false; fv.hidden = true; if (frase) frase.hidden = false;
      el.setAttribute('aria-label', 'La portilla de palos de castaño entre dos postes de piedra y, detrás, la casa de La Portiella nevada (foto de invierno)');
    }
    el.dataset.estacion = invierno ? 'invierno' : 'resto';

    if (!op.movimiento) {
      // quieta: abierta (CSS), sin botón ni gesto
      el.classList.add('escena--quieta');
      el.dataset.montado = '1';
      return {
        estado: function () { return { ang: ABIERTA, abierta: true, quieta: true, invierno: !!invierno }; },
        destruir: function () { el.classList.remove('escena--quieta'); delete el.dataset.montado; delete el.dataset.estacion; if (invierno && fi && fv) { fi.hidden = true; fv.hidden = false; if (frase) frase.hidden = true; } },
      };
    }

    var m = motor(el, g);
    el.classList.add('es-viva');
    var manual = 0;          // 0 o ABIERTA: lo que dejó la mano (o el botón)
    var cerradaAMano = false; // el botón la cerró con la página bajada: el scroll no la abre hasta volver arriba
    var porScroll = 0;
    var portada = el.closest('.portada') || el;
    function delScroll() {
      var alto = portada.offsetHeight || innerHeight;
      var p = clamp(scrollY / (alto * 0.5), 0, 1);
      if (scrollY < 20) cerradaAMano = false;
      return cerradaAMano ? 0 : suave(p) * ABIERTA;
    }
    function objetivo() { return Math.max(porScroll, manual); }
    function pintarBoton() {
      if (!boton) return;
      var abierta = m.objetivo > ABIERTA / 2;
      var t = abierta ? 'Cerrar la portiella' : 'Abrir la portiella';
      if (txt.textContent !== t) txt.textContent = t;
      boton.setAttribute('aria-expanded', String(abierta));
    }
    m.alCambiar = null;
    function mover(rapido) {
      var obj = objetivo();
      // abrir: muelle con un poco de rebote; cerrar soltada: despacio y sin rebote; seguir al scroll: firme
      if (rapido) m.ir(obj, 70, 16);
      else if (obj > m.ang) m.ir(obj, 40, 10);
      else m.ir(obj, 12, 7);
      pintarBoton();
    }
    // scroll (pasivo, un rAF)
    var pend = 0;
    on(w, 'scroll', function () {
      if (pend) return;
      pend = requestAnimationFrame(function () {
        pend = 0;
        var antes = porScroll;
        porScroll = delScroll();
        quieto = 0;
        if (Math.abs(porScroll - antes) > 0.01 && !m.arrastre) mover(true);
      });
    }, { passive: true });

    // el gesto: arrastrar en horizontal (ratón y dedo). Vertical = la página baja (touch-action: pan-y)
    var gesto = null;
    var gradosPorPx = function () { return 118 / Math.max(160, el.clientWidth * 0.82); };
    on(el, 'pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      gesto = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ang0: m.ang, t0: performance.now(), decidido: false, muestras: [] };
    });
    on(el, 'pointermove', function (e) {
      if (!gesto || e.pointerId !== gesto.id) return;
      var dx = e.clientX - gesto.x0, dy = e.clientY - gesto.y0;
      if (!gesto.decidido) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { gesto = null; return; }
        if (Math.abs(dx) < 6) return;
        gesto.decidido = true;
        try { el.setPointerCapture(e.pointerId); } catch (er) { /* sin captura */ }
        el.classList.add('es-arrastrando');
        m.arrastre = true; m.tranca = 1; m.vel = 0; m.pintar();
        quieto = 0;
      }
      e.preventDefault();
      var a = clamp(gesto.ang0 + dx * gradosPorPx(), 0, ABIERTA + 4);
      var t = performance.now();
      gesto.muestras.push([t, a]);
      while (gesto.muestras.length > 2 && t - gesto.muestras[0][0] > 120) gesto.muestras.shift();
      m.ang = a; m.pintar();
    });
    function soltar(e) {
      if (!gesto || (e && e.pointerId !== gesto.id)) return;
      var g0 = gesto; gesto = null;
      el.classList.remove('es-arrastrando');
      if (!g0.decidido) {
        // un toque (sin arrastrar): abre o cierra
        if (e && e.type === 'pointerup' && performance.now() - g0.t0 < 450) alternar();
        return;
      }
      m.arrastre = false;
      var s = g0.muestras, v = 0;
      if (s.length > 1) { var a = s[0], b = s[s.length - 1]; v = (b[1] - a[1]) / Math.max(0.016, (b[0] - a[0]) / 1000); }
      m.vel = clamp(v, -500, 500);
      var proyecta = m.ang + m.vel * 0.18;
      manual = proyecta > ABIERTA / 2 ? ABIERTA : 0;
      if (manual === 0 && porScroll > 0) cerradaAMano = true, porScroll = 0;
      mover(false);
    }
    on(el, 'pointerup', soltar);
    on(el, 'pointercancel', function (e) { if (gesto && gesto.decidido) soltar(e); else gesto = null; });
    // con el dedo, el navegador captura el puntero en el elemento tocado; al pasar la captura a la escena, ese elemento
    // la pierde y el aviso sube hasta aquí: solo cuenta si la pierde la propia escena
    on(el, 'lostpointercapture', function (e) { if (e.target === el && gesto && gesto.decidido) soltar(e); });

    function alternar() {
      quieto = 0;
      if (m.objetivo > ABIERTA / 2) { manual = 0; if (porScroll > 0) { cerradaAMano = true; porScroll = 0; } }
      else { manual = ABIERTA; }
      mover(false);
    }
    if (boton) { boton.hidden = false; on(boton, 'click', alternar); pintarBoton(); }

    // el aire: arriba, cerrada y sin tocar un rato, la mueve un poco contra la tranca (tres veces como mucho)
    var quieto = 0, aires = 0;
    var reloj = setInterval(function () {
      quieto += 1;
      if (quieto >= 18 && aires < 3 && scrollY < 10 && m.objetivo === 0 && m.ang === 0 && !d.hidden) {
        quieto = 0; aires++;
        m.vel = 16; m.objetivo = 0; m.k = 30; m.c = 3.2; m.arrancar();
      }
    }, 1000);
    hechos.push(function () { clearInterval(reloj); });
    ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (ev) { on(w, ev, function () { quieto = 0; }, { passive: true }); });

    // estado inicial: cerrada, salvo que se cargue con la página ya bajada (un ancla)
    porScroll = delScroll();
    m.ang = porScroll; m.objetivo = porScroll; m.tranca = porScroll > 0.5 ? 1 : 0;
    m.pintar(); pintarBoton();
    el.dataset.montado = '1';

    return {
      estado: function () { return { ang: +m.ang.toFixed(2), objetivo: m.objetivo, tranca: m.tranca, abierta: m.objetivo > ABIERTA / 2, manual: manual, porScroll: +porScroll.toFixed(2), arrastre: !!m.arrastre, invierno: !!invierno, aires: aires }; },
      abrir: function () { manual = ABIERTA; mover(false); },
      cerrar: function () { manual = 0; mover(false); },
      destruir: function () {
        m.parar(); hechos.forEach(function (f) { f(); });
        ['--ang', '--tranca'].forEach(function (v) { el.style.removeProperty(v); });
        var giro = el.querySelector('.giro');
        ['--o-frente', '--o-detras', '--o-izq', '--o-der'].forEach(function (v) { giro.style.removeProperty(v); });
        el.classList.remove('es-viva', 'es-arrastrando');
        if (boton) { boton.hidden = true; if (txt) txt.textContent = 'Abrir la portiella'; boton.removeAttribute('aria-expanded'); }
        if (invierno && fi && fv) { fi.hidden = true; fv.hidden = false; if (frase) frase.hidden = true; }
        delete el.dataset.montado; delete el.dataset.estacion;
      },
    };
  }

  /* ---------------- el pie: la misma portilla se cierra y se le pone la tranca al llegar ---------------- */
  function montarCierre(el, op) {
    var g = geo();
    if (!op.movimiento || !('IntersectionObserver' in w)) { el.dataset.montado = '1'; return { estado: function () { return { ang: 0, cerrada: true }; }, destruir: function () { delete el.dataset.montado; } }; }
    var m = motor(el, g);
    m.ang = 38; m.objetivo = 38; m.tranca = 1; m.pintar();
    var hecho = false;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !hecho) { hecho = true; io.disconnect(); setTimeout(function () { m.ir(0, 22, 4.2); }, 250); }
      });
    }, { threshold: 0.45 });
    io.observe(el);
    el.dataset.montado = '1';
    return {
      estado: function () { return { ang: +m.ang.toFixed(2), tranca: m.tranca, cerrada: m.ang < 0.05 && m.tranca === 0, hecho: hecho }; },
      destruir: function () { m.parar(); io.disconnect(); ['--ang', '--tranca'].forEach(function (v) { el.style.removeProperty(v); }); var gi = el.querySelector('.giro'); ['--o-frente', '--o-detras', '--o-izq', '--o-der'].forEach(function (v) { gi.style.removeProperty(v); }); delete el.dataset.montado; },
    };
  }

  P.portada = { montar: montarPortada };
  P.cierre = { montar: montarCierre };
  P.portilla = { sombra: function (a) { return sombra(a, geo()); }, luces: function (a) { return luces(a, geo()); } };
})(window, document);
