/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de ../lagos-de-saliencia-web).
   Uso: node scripts/legales.mjs  (después, node construir.mjs)
   Titular: DESCONOCIDO (su aviso legal está vacío): «[titular por confirmar]» y a PENDIENTES. Solo castellano;
   noindex en todas. El 404 lleva la misma portiella, abierta, sin casa detrás: «esta portiella no da a ningún sitio». */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/portiella.json'), 'utf8'));
const C = D.contacto;
const TEL = `<a href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const TITULAR = `<dl>
  <dt>Titular</dt><dd>${D.titular}</dd>
  <dt>NIF</dt><dd>[por confirmar]</dd>
  <dt>Domicilio</dt><dd>${D.lugar.pueblo}, ${D.lugar.concejo} (${D.lugar.provincia}). Número y código postal por confirmar.</dd>
  <dt>Nombre comercial</dt><dd>${D.nombreLargo}</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registro de turismo</dt><dd>${D.registro} (apartamentos rurales, ${D.llaves} llaves, Principado de Asturias)</dd>
</dl>
<p class="aviso">Por confirmar con la casa antes de publicar: el nombre y el NIF de la persona o empresa titular, y la dirección completa. Esta web es una propuesta que nadie ha encargado todavía; el aviso legal de su web actual está vacío.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombreLargo}: tres apartamentos rurales en ${D.lugar.pueblo} (${D.lugar.concejo}, Asturias), dentro del Parque Natural de Redes. Los precios por noche son los que publica la casa.</p>
<p>El calendario de «Reservar» es una <b>demostración</b>: enseña cómo funcionaría un motor de reservas propio. Los días ocupados son de ejemplo y no reserva nada. «Reservar de verdad» abre su motor de reservas en casasrurales.net; la reserva existe cuando la casa la confirma.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos son de esta web y de la casa. El logotipo es de ${D.nombreLargo}. Las fotos de la casa y de los apartamentos son las que publica su web.</p>
<p class="aviso">Por confirmar con la casa: el uso de sus fotos y de su logotipo.</p>
<p>El relieve, las cotas y la foto aérea salen del Instituto Geográfico Nacional (MDT y PNOA): «© Instituto Geográfico Nacional», CC BY 4.0. Las carreteras, las rutas y los sitios son de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM. La parcela de la casa, de la Dirección General del Catastro. La nota y las opiniones citadas, de Escapada Rural.</p>
<p>La letra Sofia Sans se usa con su licencia libre (SIL Open Font License) y va alojada en esta misma web. Los iconos son de Phosphor Icons (licencia MIT).</p>
<h2>Responsabilidad</h2>
<p>Los enlaces a otras webs (casasrurales.net, Escapada Rural, el mapa de Google, Google Maps) llevan a servicios de terceros con sus propias condiciones. Los tiempos por carretera y a pie son orientativos y no cuentan el tráfico, las paradas ni el estado de la carretera en invierno. Para el monte, calzado adecuado y la previsión del tiempo.</p>
<h2>Ley aplicable</h2>
<p>Estas condiciones se rigen por la ley española.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Responsable</h2>
${TITULAR}
<h2>Qué datos tratamos y para qué</h2>
<p>Los que nos das al escribirnos o al llamarnos: nombre, teléfono, correo, las fechas, cuántos venís y lo que quieras contarnos. Los usamos para contestarte y gestionar tu reserva.</p>
<p>Al alojarte, la ley obliga a registrar los datos de los viajeros y comunicarlos a las autoridades (Real Decreto 933/2021).</p>
<h2>El calendario de la web</h2>
<p>El calendario no pide, no guarda ni envía ningún dato tuyo: funciona en tu navegador. «Pedirlo por correo» abre tu programa de correo con las fechas escritas, y lo envías tú. «Reservar de verdad» abre su motor de reservas en casasrurales.net, con su propia política de privacidad.</p>
<h2>Base legal y plazos</h2>
<p>La base es tu consentimiento al escribirnos, la gestión de la reserva que pides y, para el registro de viajeros, una obligación legal. Los datos se guardan mientras dura la relación y, después, el tiempo que exige la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros).</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>portiella-cookies</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>portiella-cookies</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros</h2>
<ul>
  <li><b>Google Maps</b>: el mapa de «Cómo llegar» solo se carga si pulsas «Ver el mapa». A partir de ese momento, Google puede poner sus cookies. «Cómo llegar en Google Maps» y «Abrir en Google Maps» abren Google Maps en otra pestaña.</li>
  <li><b>casasrurales.net</b>: «Reservar de verdad» abre su motor de reservas en otra pestaña, con sus propias cookies.</li>
  <li><b>Escapada Rural</b>: el enlace a las opiniones abre su web; hasta que lo pulsas, no se carga nada suyo.</li>
</ul>
<h2>Las letras, los dibujos, los mapas y el 3D</h2>
<p>La letra, la portilla, el calendario, las rutas y la escena en 3D se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies ni llaman a otros servidores.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">Por completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto, foco visible, textos alternativos en las fotos, la portilla de la portada con su propio botón («Abrir la portiella»), el calendario y la lista de rutas con flechas, y animaciones que se quitan si tu sistema pide reducir el movimiento (la portilla se queda abierta y quieta, con la casa a la vista). El 3D es un apoyo: la información está también en el texto.</p>
<h2>Contenido de terceros</h2>
<p>El mapa de Google, Escapada Rural y casasrurales.net no dependen de esta web: su accesibilidad es la de sus servicios.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo, extra = '') => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · La Portiella</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
${extra}<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="La Portiella, a la portada">La Portiella</a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<header class="legal-cab">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la portada</a>
  </div>
</header>
<main class="legal">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a>
    <a href="privacidad.html">Privacidad</a>
    <a href="cookies.html">Cookies</a>
    <a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(`${nombre}.src.html`);
}
// el 404: la misma portiella, abierta y quieta, pero sin casa detrás
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada', '<link rel="stylesheet" href="css/portilla.css">\n')}
<body class="no-hay">
<!--sprite-portilla-->
  <main class="no">
    <div class="escena escena--404" aria-hidden="true">
<!--escena-404-->
    </div>
    <div class="no__texto">
      <h1>Esta portiella no da a ningún sitio</h1>
      <p>La página que buscas no existe o ha cambiado de sitio. La casa sigue en Bueres, con sus tres apartamentos.</p>
      <p class="no__acc"><a class="btn btn--marca" href="./">Volver a la portada</a> <a class="btn btn--linea" href="./#apartamentos">Ver los apartamentos</a></p>
    </div>
  </main>
</body>
</html>
`);
console.log('404.src.html');
