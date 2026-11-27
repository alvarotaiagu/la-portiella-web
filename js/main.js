/* ------------------------------------------------------------------
   La Portiella · «La portiella» · lo común de la página (receta de ../lagos-de-saliencia-web)
   - Monta los módulos con su respaldo: la portada al cargar; el 3D (Portiella.lugar, de Lugar 3D), las rutas, el
     simulador y la portilla del pie al acercarse (IntersectionObserver, 900 px). Contrato:
     Portiella.<mod>.montar(el, { movimiento, densidad, webgl }) → { destruir() }. Si un módulo falla, vuelve su respaldo.
   - Cabecera (toma el tono de la sección de debajo), menú móvil, la planta que se ve en el alzado, la galería por
     estancias (índice que marca la que se ve), el visor de fotos (abre por NOMBRE y nunca amplía), «Ver fechas» de cada
     apartamento, el mapa a petición, cookies y el mando de maqueta (bloque 11; no viaja al cliente).
   Sin GSAP ni Lenis: transiciones CSS, un muelle propio en la portilla y un rAF por fotograma de scroll.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  const raiz = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = !quieto;
  const sobria = () => raiz.classList.contains('densidad-sobria');
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const P = (window.Portiella = window.Portiella || {});
  const ahora = () => (P.ahora ? P.ahora() : new Date());
  const anno = $('#anno');
  if (anno) anno.textContent = ahora().getFullYear();

  // el resize de la barra del móvil (mismo ancho, poca altura) no rehace NADA (checklist punto 10)
  let anchoVista = innerWidth, altoVista = innerHeight;
  const esBarra = () => innerWidth === anchoVista && Math.abs(innerHeight - altoVista) < 160;

  /* ============ 1. ir a un sitio ============ */
  const cabAlto = () => parseFloat(getComputedStyle(raiz).getPropertyValue('--cabecera')) || 64;
  let viaje = 0, tocado = false;
  const irA = (sel) => {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    const tope = cabAlto() + (el.matches('.apto') ? 0 : 8);
    const y = el.getBoundingClientRect().top + scrollY - tope;
    scrollTo({ top: Math.max(0, y), behavior: quieto ? 'auto' : 'smooth' });
    // al llegar se montan módulos por encima y la página crece: se comprueba el sitio y se corrige
    const marca = ++viaje;
    [quieto ? 260 : 1000, quieto ? 700 : 1700].forEach((ms) => setTimeout(() => {
      if (marca !== viaje || tocado) return;
      const dd = el.getBoundingClientRect().top - tope;
      if (Math.abs(dd) > 6) scrollTo({ top: Math.max(0, scrollY + dd), behavior: 'auto' });
    }, ms));
  };
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { tocado = true; viaje++; setTimeout(() => { tocado = false; }, 50); }, { passive: true }));

  /* ============ 2. cabecera: su tono y el enlace de la sección que se ve ============ */
  const cab = $('#cab');
  const enlaces = $$('.cab__nav a');
  const secciones = enlaces.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  let actualNav = null;
  function pintarCabecera() {
    const y = cabAlto() + altoVista * 0.25;
    let sec = null;
    for (const s of secciones) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) sec = s; }
    if (sec !== actualNav) {
      actualNav = sec;
      enlaces.forEach((a) => { if (sec && a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }
    const bajo = cabAlto() / 2;
    const debajo = (sel) => $$(sel).some((s) => { const r = s.getBoundingClientRect(); return r.top <= bajo && r.bottom > bajo; });
    const tono = scrollY < 8 ? 'arriba' : debajo('#lugar, .pie') ? 'noche' : 'piedra';
    if (cab.dataset.tono !== tono) cab.dataset.tono = tono;
  }

  /* ============ 3. módulos ============ */
  const montados = new Map();
  const esperando = new Set();
  const modulo = (el) => { const m = P[el.dataset.modulo]; return m && typeof m.montar === 'function' ? m : null; };
  const opciones = () => ({ movimiento: motion, densidad: sobria() ? 'sobria' : 'portilla', webgl: !raiz.classList.contains('sin-webgl') });
  function fallo(el, respaldo, er) {
    console.warn('Módulo ' + el.dataset.modulo + ': se queda el respaldo', er);
    if (el.innerHTML !== respaldo) el.innerHTML = respaldo;
    delete el.dataset.montado;
    el.classList.add('sin-modulo');
    raiz.classList.add('sin-' + el.dataset.modulo);
  }
  function montarModulo(el) {
    if (montados.has(el)) return;
    const mod = modulo(el);
    if (!mod) { esperando.add(el); if (document.readyState === 'complete') { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); } return; }
    esperando.delete(el);
    el.classList.remove('sin-modulo');
    raiz.classList.remove('sin-' + el.dataset.modulo);
    const respaldo = el.innerHTML;
    try {
      const inst = mod.montar(el, opciones());
      montados.set(el, { inst, respaldo });
      if (inst && inst.listo && typeof inst.listo.catch === 'function') inst.listo.catch((er) => { try { inst.destruir && inst.destruir(); } catch (e) { /* nada */ } fallo(el, respaldo, er); });
    } catch (er) {
      fallo(el, respaldo, er);
      montados.set(el, { inst: null, respaldo });
    }
  }
  const reintentar = () => { if (esperando.size) [...esperando].forEach(montarModulo); };
  addEventListener('load', () => { reintentar(); esperando.forEach((el) => { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); }); });
  function remontarTodos() {
    [...montados].forEach(([el, { inst, respaldo }]) => {
      try { inst && inst.destruir && inst.destruir(); } catch (er) { console.warn(er); }
      if (el.innerHTML !== respaldo) el.innerHTML = respaldo;
      el.classList.remove('sin-modulo', 'es-montado', 'es-vivo');
      delete el.dataset.montado;
      montados.delete(el);
      montarModulo(el);
    });
  }
  const alCargar = $$('[data-modulo="portada"]');
  alCargar.forEach(montarModulo);
  const resto = $$('[data-modulo]').filter((el) => !alCargar.includes(el));
  if ('IntersectionObserver' in window) {
    const ioMod = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { ioMod.unobserve(e.target); montarModulo(e.target); }
    }), { rootMargin: '900px 0px' });
    resto.forEach((el) => ioMod.observe(el));
  } else resto.forEach(montarModulo);
  const instDe = (nombre) => { for (const [el, v] of montados) if (el.dataset.modulo === nombre) return v.inst; return null; };
  const deModulo = (t) => !!t.closest('[data-modulo="lugar"][data-montado]');

  /* ============ 4. menú ============ */
  const btnMenu = $('#menu-btn'), menu = $('#menu-movil');
  const cerrarMenu = () => {
    document.body.classList.remove('menu');
    btnMenu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-hidden', 'true');
  };
  btnMenu.addEventListener('click', () => {
    const abierto = document.body.classList.toggle('menu');
    btnMenu.setAttribute('aria-expanded', String(abierto));
    menu.setAttribute('aria-hidden', String(!abierto));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { cerrarMenu(); btnMenu.focus(); } });

  /* ============ 5. el apartamento que se ve: su planta se marca en el alzado (contenido: también quieto) ============ */
  const aptos = $$('.apto[data-apto]');
  let aptoActual = null;
  function marcarApto(id) {
    if (id === aptoActual) return;
    aptoActual = id;
    $$('.alz__piso').forEach((c) => { if (c.dataset.irApto === id) c.setAttribute('aria-current', 'location'); else c.removeAttribute('aria-current'); });
    P.aptoActual = id;
  }
  function calcularApto() {
    const y = altoVista * 0.5;
    let id = null;
    for (const a of aptos) { const r = a.getBoundingClientRect(); if (r.top <= y && r.bottom > y) id = a.dataset.apto; }
    marcarApto(id);
  }

  /* ============ 6. la galería de cada apartamento: índice por estancias que marca la que se ve ============ */
  $$('.galeria').forEach((g) => {
    const tira = $('.galeria__tira', g), botones = $$('.galeria__ir', g);
    let pedido = null;
    const marcar = () => {
      const izq = tira.getBoundingClientRect().left + 8;
      let cual = null;
      $$('.galeria__foto', tira).forEach((f) => { if (f.getBoundingClientRect().left <= izq + 1) cual = f.dataset.estancia; });
      if (!cual) { const p = $('.galeria__foto', tira); cual = p && p.dataset.estancia; }
      // la estancia pedida con el índice sigue marcada mientras se vea (al final de la tira no puede llegar a la izquierda)
      if (pedido) { const f = $('#g-' + pedido), r = tira.getBoundingClientRect(), q = f && f.getBoundingClientRect(); if (q && q.left >= r.left - 2 && q.left < r.right - 40) cual = pedido; else pedido = null; }
      botones.forEach((b) => b.setAttribute('aria-current', String(b.dataset.ir === cual)));
    };
    botones.forEach((b) => b.addEventListener('click', () => {
      const f = $('#g-' + b.dataset.ir);
      pedido = b.dataset.ir;
      if (f) tira.scrollTo({ left: f.offsetLeft - tira.offsetLeft, behavior: quieto ? 'auto' : 'smooth' });
      botones.forEach((x) => x.setAttribute('aria-current', String(x === b)));
    }));
    let pendG = 0;
    tira.addEventListener('scroll', () => { if (!pendG) pendG = requestAnimationFrame(() => { pendG = 0; marcar(); }); }, { passive: true });
    // si la tira desborda, se puede enfocar para moverla con el teclado (PLIEGO §5)
    const enfocable = () => { if (tira.scrollWidth > tira.clientWidth + 2) { tira.tabIndex = 0; tira.setAttribute('role', 'group'); } else { tira.removeAttribute('tabindex'); tira.removeAttribute('role'); } };
    enfocable();
    document.addEventListener('portiella:resize', () => { enfocable(); marcar(); });
    addEventListener('load', () => { enfocable(); marcar(); });
    marcar();
  });

  /* ============ 7. el visor de fotos: por NOMBRE (checklist 11); nunca más grande que la foto ============ */
  const visor = $('#visor');
  const FOTOS = (() => { try { return JSON.parse($('#datos-fotos').textContent); } catch (e) { return {}; } })();
  let serie = [], pos = 0, desde = null;
  const urlFoto = (f, ww) => 'img/fotos/' + f.n + '-' + ww + '.jpg';
  function mostrar(i) {
    pos = (i + serie.length) % serie.length;
    const f = serie[pos], img = $('#visor-img');
    const chica = f.anchos[0], grande = f.anchos[f.anchos.length - 1];
    img.style.setProperty('--nat', f.ancho + 'px');
    img.width = f.ancho; img.height = f.alto;
    img.src = urlFoto(f, chica);
    img.alt = f.alt;
    img.dataset.nombre = f.n;
    if (grande !== chica) { const gimg = new Image(); gimg.onload = () => { if (img.dataset.nombre === f.n) img.src = gimg.src; }; gimg.src = urlFoto(f, grande); }
    $('#visor-pie').textContent = f.e + '. ' + f.alt;
    $('#visor-cuenta').textContent = (pos + 1) + ' de ' + serie.length;
  }
  function abrirVisor(apto, nombre, origen) {
    const grupo = FOTOS[apto];
    if (!grupo || !visor) return;
    serie = grupo.fotos;
    const i = serie.findIndex((f) => f.n === nombre);
    desde = origen || null;
    $('#visor-tit').textContent = grupo.nombre;
    mostrar(i < 0 ? 0 : i);
    if (typeof visor.showModal === 'function') visor.showModal(); else visor.setAttribute('open', '');
  }
  if (visor) {
    const cerrar = () => { if (visor.open && visor.close) visor.close(); else visor.removeAttribute('open'); };
    visor.addEventListener('close', () => { if (desde) desde.focus(); });
    $('#visor-cerrar').addEventListener('click', cerrar);
    $('#visor-ant').addEventListener('click', () => mostrar(pos - 1));
    $('#visor-sig').addEventListener('click', () => mostrar(pos + 1));
    visor.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') mostrar(pos - 1); if (e.key === 'ArrowRight') mostrar(pos + 1); });
    visor.addEventListener('click', (e) => { if (e.target === visor) cerrar(); });
    let x0 = null;
    visor.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    visor.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) mostrar(pos + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  }
  P.visor = { abrir: abrirVisor, estado: () => ({ abierto: !!(visor && visor.open), nombre: $('#visor-img') && $('#visor-img').dataset.nombre, pos }) };

  /* ============ 8. enlaces internos, «Ver fechas» de cada apartamento y el visor ============ */
  P.reservar = function (apto) {
    const r = instDe('reserva');
    if (apto && r && r.apto) r.apto(apto);
    else if (apto) P.aptoPedido = apto;
    cerrarMenu();
    irA('#reservar');
    if (apto && !r) setTimeout(() => { const r2 = instDe('reserva'); if (r2 && r2.apto) r2.apto(apto); }, 400);
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || deModulo(e.target)) return;
    const v = e.target.closest('[data-visor]');
    if (v) { e.preventDefault(); abrirVisor(v.dataset.apto, v.dataset.visor, v); return; }
    const r = e.target.closest('[data-reservar]');
    if (r) { e.preventDefault(); P.reservar(r.getAttribute('data-reservar')); return; }
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const destino = a.getAttribute('href');
    if (destino.length < 2 || !$(destino)) return;
    e.preventDefault();
    cerrarMenu();
    irA(destino);
    setTimeout(() => {
      const t = $(destino);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    }, quieto ? 50 : 900);
  });

  /* ============ 9. cookies (y el mando se aparta mientras están) ============ */
  const ck = $('#cookies');
  const LLAVE = 'portiella-cookies';
  const leer = () => { try { return localStorage.getItem(LLAVE); } catch (e) { return null; } };
  const guardar = (v) => { try { localStorage.setItem(LLAVE, v); } catch (e) { /* sin almacenamiento */ } };
  let verMando = () => {};
  const cerrarCk = (v) => { guardar(v); ck.hidden = true; verMando(); };
  $('#ck-si').addEventListener('click', () => cerrarCk('si'));
  $('#ck-no').addEventListener('click', () => cerrarCk('no'));
  $('#abrir-cookies').addEventListener('click', () => { ck.hidden = false; verMando(); $('#ck-si').focus(); });
  if (!leer()) ck.hidden = false;

  /* ============ 10. mapa de Google solo al pedirlo (sin clave de API) ============ */
  const mapaBtn = $('#mapa-btn');
  if (mapaBtn) mapaBtn.addEventListener('click', () => {
    const marco = document.createElement('iframe');
    marco.src = 'https://www.google.com/maps?q=' + encodeURIComponent($('#mapa').dataset.q) + '&z=15&output=embed';
    marco.loading = 'lazy';
    marco.title = 'Mapa con Bueres (Caso) y los Apartamentos La Portiella';
    marco.referrerPolicy = 'no-referrer-when-downgrade';
    $('#mapa').appendChild(marco);
    mapaBtn.remove();
  });

  /* ============ con el scroll (un rAF por fotograma, pasivo) ============ */
  let pend = 0;
  function alScroll() { pend = 0; pintarCabecera(); calcularApto(); reintentar(); }
  addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(alScroll); }, { passive: true });
  alScroll();

  /* ============ 11. MANDO DE MAQUETA (no viaja al cliente) ============ */
  const mando = $('#mando');
  if (mando && raiz.classList.contains('revision')) {
    verMando = () => { mando.hidden = !ck.hidden; };
    const botones = $$('button[data-densidad]', mando);
    const pintarMando = () => botones.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.densidad === 'sobria') === sobria())));
    botones.forEach((b) => b.addEventListener('click', () => {
      const antes = sobria();
      raiz.classList.toggle('densidad-sobria', b.dataset.densidad === 'sobria');
      const u = new URL(location.href);
      if (b.dataset.densidad === 'sobria') u.searchParams.set('densidad', 'sobria'); else u.searchParams.delete('densidad');
      history.replaceState(null, '', u);
      pintarMando();
      if (antes === sobria()) return;
      remontarTodos();
      document.dispatchEvent(new CustomEvent('portiella:densidad', { detail: sobria() ? 'sobria' : 'portilla' }));
      aptoActual = null; alScroll();
    }));
    pintarMando();
    verMando();
  }
  /* fin del MANDO DE MAQUETA */

  /* ============ 12. resize de verdad (no el de la barra del móvil) ============ */
  let tRes = 0;
  addEventListener('resize', () => {
    if (esBarra()) return;
    clearTimeout(tRes);
    tRes = setTimeout(() => {
      anchoVista = innerWidth; altoVista = innerHeight;
      document.dispatchEvent(new CustomEvent('portiella:resize'));
      alScroll();
    }, 200);
  });

  // recargar a media página: se entra arriba (checklist 12)
  addEventListener('pageshow', () => { if (!location.hash && scrollY > 0) scrollTo(0, 0); });

  P.web = { motion, quieto, sobria, irA, montados, instDe, get altoVista() { return altoVista; } };
  document.dispatchEvent(new CustomEvent('portiella:web'));
})();
