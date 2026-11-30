// =====================================================================
// CONFIGURACIÓN
// =====================================================================
// API pública: iNaturalist (sin autenticación, con CORS habilitado)
// CORS = permiso del servidor para que una página web de otro origen pueda pedirle datos
// Docs: https://api.inaturalist.org/v1/docs/
const API_BASE = "https://api.inaturalist.org/v1";   // dirección base; todos los pedidos empiezan con esto
const CANTIDAD_POR_PEDIDO = 12;                      // cuántos animales traigo por cada pedido
const PAGINA_MAX = 60;                               // elijo una página al azar entre 1 y 60 para que sean animales distintos cada vez
const TIMEOUT_MS = 10000;                            // si la API tarda más de 10 segundos, cancelo el pedido

// Diccionario: la API devuelve el grupo en latín/inglés y yo lo traduzco al español
const GRUPOS = {
  Mammalia: "Mamífero", Aves: "Ave", Reptilia: "Reptil", Amphibia: "Anfibio",
  Actinopterygii: "Pez", Arachnida: "Arácnido", Insecta: "Insecto", Mollusca: "Molusco"
};
// Diccionario: traduce el estado de conservación (categorías de la lista roja UICN) al español
const ESTADOS = {
  extinct: "Extinto", extinct_in_the_wild: "Extinto en estado silvestre",
  critically_endangered: "En peligro crítico", endangered: "En peligro",
  vulnerable: "Vulnerable", near_threatened: "Casi amenazado",
  least_concern: "Preocupación menor", data_deficient: "Datos insuficientes"
};

// Imagen de respaldo: un SVG (dibujo vectorial) con una huellita, escrito como texto.
// encodeURIComponent lo convierte a un formato seguro para usarlo dentro de una URL "data:"
const IMG_FALLBACK = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="100%" height="100%" fill="#dfe8dc"/>' +
  '<text x="50%" y="50%" font-size="64" text-anchor="middle" dominant-baseline="middle">🐾</text></svg>'
);

// Datos de respaldo: si la API falla, se muestran estos animales para que la app no quede vacía.
// Los ids empiezan con "r" (de "respaldo") para distinguirlos de los de la API.
const DATOS_RESPALDO = [
  { id: "r1", name: "León", latin: "Panthera leo", type: "Mamífero", habitat: "Sabana y pastizales", diet: "Carnívoro", lifespan: "10 a 14 años" },
  { id: "r2", name: "Panda rojo", latin: "Ailurus fulgens", type: "Mamífero", habitat: "Bosques templados de montaña", diet: "Bambú, frutas, huevos", lifespan: "8 a 10 años" },
  { id: "r3", name: "Pingüino emperador", latin: "Aptenodytes forsteri", type: "Ave", habitat: "Hielo marino antártico", diet: "Peces, calamares, krill", lifespan: "15 a 20 años" },
  { id: "r4", name: "Elefante africano", latin: "Loxodonta africana", type: "Mamífero", habitat: "Sabana y bosques", diet: "Herbívoro", lifespan: "60 a 70 años" },
  { id: "r5", name: "Cóndor andino", latin: "Vultur gryphus", type: "Ave", habitat: "Cordillera de los Andes", diet: "Carroña", lifespan: "50 a 70 años" },
  { id: "r6", name: "Yaguareté", latin: "Panthera onca", type: "Mamífero", habitat: "Selva y humedales", diet: "Carnívoro", lifespan: "12 a 15 años" },
  { id: "r7", name: "Tortuga gigante de Galápagos", latin: "Chelonoidis niger", type: "Reptil", habitat: "Islas volcánicas", diet: "Herbívoro", lifespan: "100 años o más" },
  { id: "r8", name: "Delfín nariz de botella", latin: "Tursiops truncatus", type: "Mamífero", habitat: "Océanos templados y tropicales", diet: "Peces y calamares", lifespan: "40 a 50 años" },
  { id: "r9", name: "Koala", latin: "Phascolarctos cinereus", type: "Mamífero", habitat: "Bosques de eucaliptus", diet: "Hojas de eucalipto", lifespan: "13 a 18 años" },
  { id: "r10", name: "Ñandú", latin: "Rhea americana", type: "Ave", habitat: "Pampas y pastizales", diet: "Omnívoro", lifespan: "10 a 15 años" },
  { id: "r11", name: "Tigre de Bengala", latin: "Panthera tigris tigris", type: "Mamífero", habitat: "Selvas y manglares", diet: "Carnívoro", lifespan: "10 a 15 años" },
  { id: "r12", name: "Flamenco rosado", latin: "Phoenicopterus roseus", type: "Ave", habitat: "Lagunas saladas", diet: "Algas y crustáceos", lifespan: "30 a 40 años" }
];

// =====================================================================
// ESTADO (variables que cambian mientras la app funciona)
// =====================================================================
let animales = [];            // lista de todos los animales que ya se mostraron en pantalla
let usandoRespaldo = false;   // true cuando la API falló y se usan los datos de ejemplo
let indiceRespaldo = 0;       // contador para ir recorriendo los datos de respaldo

// =====================================================================
// ELEMENTOS DEL HTML (los busco una sola vez por su id y los guardo)
// =====================================================================
const grilla = document.getElementById("grilla");           // contenedor donde van las cartas
const spinner = document.getElementById("spinner");         // el círculo de carga
const btnMas = document.getElementById("btn-mas");          // botón "Ver más animales"
const aviso = document.getElementById("aviso");             // cartel amarillo
const modal = new bootstrap.Modal(document.getElementById("modal-animal")); // objeto de Bootstrap para abrir/cerrar el modal
const modalTitulo = document.getElementById("modal-titulo"); // título dentro del modal
const modalCuerpo = document.getElementById("modal-cuerpo"); // cuerpo dentro del modal

// =====================================================================
// FUNCIONES DE UTILIDAD
// =====================================================================

// Escapa texto para que no se interprete como HTML (evita inyección de código, XSS)
function esc(txt) {
  const d = document.createElement("div"); // creo un div temporal que no se muestra
  d.textContent = txt ?? "";               // textContent guarda el texto "como texto"; "??" usa "" si txt es null/undefined
  return d.innerHTML;                      // innerHTML devuelve ese texto ya escapado (< pasa a &lt;)
}
// Si un valor está vacío o no existe, devuelve "No disponible"; si no, devuelve el valor
const val = (v) => (v === undefined || v === null || v === "" ? "No disponible" : v);

// Convierte el HTML del resumen de Wikipedia (trae etiquetas como <b>) en texto plano
function textoPlano(html) {
  if (!html) return "";                                              // si no hay resumen, devuelvo vacío
  const doc = new DOMParser().parseFromString(html, "text/html");    // interpreta el HTML sin mostrarlo
  return (doc.body.textContent || "").trim();                        // me quedo solo con el texto y saco espacios sobrantes
}

// Hace un pedido a la API y devuelve el JSON. Si tarda mucho, lo cancela.
async function fetchJSON(url) {
  const ctrl = new AbortController();                       // herramienta para poder cancelar un fetch
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);     // programo la cancelación a los 10 segundos
  try {
    const res = await fetch(url, { signal: ctrl.signal });  // hago el pedido y espero la respuesta
    if (!res.ok) throw new Error("HTTP " + res.status);     // res.ok es false si el servidor dio error (404, 500...)
    return await res.json();                                // convierto el cuerpo de la respuesta de JSON a objeto JS
  } finally {
    clearTimeout(t);                                        // pase lo que pase, apago el temporizador
  }
}

// Convierte un "taxon" (como lo devuelve la API) en un objeto simple y propio de mi app
function normalizar(t) {
  return {
    id: String(t.id),                                                          // id del animal, como texto
    name: t.preferred_common_name || t.english_common_name || t.name,          // nombre común; si no hay, uso el inglés; si no, el científico
    latin: t.name,                                                             // nombre científico
    type: GRUPOS[t.iconic_taxon_name] || t.iconic_taxon_name || "Animal",      // grupo traducido (o el original, o "Animal")
    img: t.default_photo ? (t.default_photo.medium_url || t.default_photo.square_url) : "", // URL de la foto si existe
    status: t.conservation_status ? (ESTADOS[t.conservation_status.status_name] || t.conservation_status.status_name) : "", // estado de conservación traducido
    obs: t.observations_count,                                                 // cantidad de veces que lo observaron
    summary: textoPlano(t.wikipedia_summary)                                   // descripción de Wikipedia en texto plano
  };
}

// =====================================================================
// PEDIDOS A LA API
// =====================================================================

// Pide un lote de animales. Devuelve un array, o null si algo falló.
async function pedirAnimalesAPI() {
  const pagina = Math.floor(Math.random() * PAGINA_MAX) + 1;   // número entero al azar entre 1 y 60
  // Armo la URL con los filtros (query string):
  const url = `${API_BASE}/taxa?taxon_id=1&rank=species&is_active=true&locale=es` + // taxon_id=1 = reino Animalia; rank=species = solo especies; locale=es = español
              `&order_by=observations_count&order=desc&per_page=${CANTIDAD_POR_PEDIDO}&page=${pagina}`; // ordenados por más observados; cantidad y página
  try {
    const data = await fetchJSON(url);                         // hago el pedido
    const lista = (data.results || [])                         // los animales vienen en data.results
      .filter((t) => t.preferred_common_name && t.default_photo) // me quedo solo con los que tienen nombre común y foto
      .map(normalizar);                                        // los convierto al formato de mi app
    return lista.length ? lista : null;                        // si quedó vacía, devuelvo null (se considera falla)
  } catch (e) {
    console.warn("Falló la API:", e.message);                  // dejo el error en la consola para poder depurar
    return null;                                               // null avisa que hay que usar el respaldo
  }
}

// Pide el detalle de UN animal (se usa al abrir el modal)
async function pedirDetalle(id) {
  const data = await fetchJSON(`${API_BASE}/taxa/${id}?locale=es`);                    // pedido por id
  return data.results && data.results[0] ? normalizar(data.results[0]) : null;         // el animal viene en results[0]
}

// Devuelve 12 animales de los datos de respaldo, recorriéndolos en círculo
function pedirAnimalesRespaldo() {
  const lote = [];                                                       // lista vacía donde voy sumando
  for (let i = 0; i < CANTIDAD_POR_PEDIDO; i++) {                        // repito 12 veces
    lote.push(DATOS_RESPALDO[indiceRespaldo % DATOS_RESPALDO.length]);   // "%" (resto) vuelve a 0 al llegar al final de la lista
    indiceRespaldo++;                                                    // avanzo al siguiente
  }
  return lote;
}

// =====================================================================
// MOSTRAR COSAS EN PANTALLA (render)
// =====================================================================

// Crea el HTML de una carta para un animal
function crearCarta(a) {
  const col = document.createElement("div");                      // creo una columna de la grilla
  col.className = "col-12 col-sm-6 col-lg-4 col-xl-3";            // responsivo: 1 carta por fila en celular, 2 en tablet, 3 en pantalla grande, 4 en extra grande
  col.innerHTML = `
    <div class="card animal-card h-100">
      <img src="${esc(a.img) || IMG_FALLBACK}" class="card-img-top" alt="${esc(a.name)}" loading="lazy">
      <div class="card-body d-flex flex-column">
        <h5 class="card-title">${esc(a.name)}</h5>
        <p class="card-text fst-italic text-muted mb-2">${esc(a.latin)}</p>
        <span class="badge text-bg-success align-self-start mb-3">${esc(val(a.type))}</span>
        <button class="btn btn-outline-success mt-auto" data-id="${esc(a.id)}">Ver más información</button>
      </div>
    </div>`;
  // Si la imagen falla al cargar, pongo la imagen de respaldo. {once:true} = el evento se usa una sola vez (evita bucles)
  col.querySelector("img").addEventListener("error", (e) => { e.target.src = IMG_FALLBACK; }, { once: true });
  return col;                                                     // devuelvo la carta lista para agregar a la grilla
}

// Genera una línea "Etiqueta: valor" para el modal
function fila(label, valor) {
  return `<p><span class="dato-label">${label}:</span> ${valor}</p>`;
}

// Arma todo el HTML del modal. "cargandoDetalle" indica si todavía estoy esperando el detalle de la API
function htmlModal(a, cargandoDetalle) {
  let datos = fila("Nombre científico", `<em>${esc(val(a.latin))}</em>`) +   // siempre muestro nombre científico
              fila("Grupo", esc(val(a.type)));                              // y grupo
  if (a.habitat) datos += fila("Hábitat", esc(a.habitat));                  // hábitat, dieta y vida solo existen en los datos de respaldo
  if (a.diet) datos += fila("Dieta", esc(a.diet));
  if (a.lifespan) datos += fila("Esperanza de vida", esc(a.lifespan));
  if (!a.id.startsWith("r")) {                                              // si NO es de respaldo (id sin "r"), vino de la API
    datos += fila("Estado de conservación", esc(a.status || "No evaluado / no disponible"));
    datos += fila("Observaciones registradas", esc(a.obs !== undefined ? a.obs.toLocaleString("es-AR") : "No disponible")); // toLocaleString pone el separador de miles argentino
  }
  let descripcion = "";                                                     // bloque de descripción, vacío por defecto
  if (cargandoDetalle) {
    // mientras espero el detalle, muestro un spinner chiquito
    descripcion = `<div class="text-center mt-3"><div class="spinner-border spinner-border-sm text-success"></div> Cargando descripción...</div>`;
  } else if (a.summary) {
    // cuando ya llegó y hay texto, lo muestro
    descripcion = `<hr><p class="mb-2"><span class="dato-label">Descripción:</span></p><p class="mb-2">${esc(a.summary)}</p>`;
  }
  // botón con link a la página del animal en iNaturalist (solo si no es de respaldo)
  const link = !a.id.startsWith("r")
    ? `<a href="https://www.inaturalist.org/taxa/${esc(a.id)}" target="_blank" rel="noopener" class="btn btn-sm btn-success mt-2">Ver en iNaturalist</a>` : "";

  return `
    <div class="row g-3">
      <div class="col-md-5">
        <img src="${esc(a.img) || IMG_FALLBACK}" class="modal-img" alt="${esc(a.name)}" id="modal-img">
      </div>
      <div class="col-md-7">${datos}</div>
    </div>
    ${descripcion}
    ${link}`;
}

// Escribe el contenido en el modal
function pintarModal(a, cargandoDetalle) {
  modalTitulo.textContent = a.name;                           // pongo el nombre en el título
  modalCuerpo.innerHTML = htmlModal(a, cargandoDetalle);      // pongo el cuerpo armado arriba
  const img = document.getElementById("modal-img");           // busco la imagen recién creada
  img.addEventListener("error", () => { img.src = IMG_FALLBACK; }, { once: true }); // si falla, imagen de respaldo
}

// Se ejecuta al tocar "Ver más información" de una carta
async function abrirModal(id) {
  const base = animales.find((x) => x.id === id);   // busco el animal en mi lista por su id
  if (!base) return;                                // si no lo encuentro, no hago nada
  const esRespaldo = id.startsWith("r");            // ¿es un animal de ejemplo?
  pintarModal(base, !esRespaldo);                   // muestro ya lo que tengo (con spinner de descripción si es de la API)
  modal.show();                                     // abro el modal
  if (esRespaldo) return;                           // los de respaldo no tienen detalle para pedir
  try {
    const det = await pedirDetalle(id);             // segundo pedido a la API: el detalle completo
    if (det) {
      const completo = { ...base, ...det, img: det.img || base.img }; // mezclo datos viejos y nuevos ("..." copia las propiedades); los nuevos pisan a los viejos
      Object.assign(base, completo);                // guardo el detalle en la lista, así no lo vuelvo a pedir
      pintarModal(completo, false);                 // vuelvo a pintar el modal ya con la descripción
      return;
    }
  } catch (e) {
    console.warn("No se pudo cargar el detalle:", e.message); // si falla, aviso en consola
  }
  pintarModal(base, false);                         // si no llegó el detalle, muestro lo que había, sin spinner
}

// =====================================================================
// CARGA DE ANIMALES
// =====================================================================

// Trae un lote de animales y los agrega a la grilla. Se usa al iniciar y con el botón "Ver más".
async function cargarMas() {
  spinner.classList.remove("d-none");   // muestro el spinner (le saco la clase que lo oculta)
  btnMas.disabled = true;               // desactivo el botón para evitar clics repetidos mientras carga

  let lote = null;                                       // acá voy a guardar los animales
  if (!usandoRespaldo) lote = await pedirAnimalesAPI();  // si la API no falló antes, intento con ella

  if (!lote) {                                           // si no hay lote (la API falló o ya estoy en respaldo)
    if (!usandoRespaldo) {                               // la primera vez que falla:
      usandoRespaldo = true;                             // recuerdo que estoy en modo respaldo
      aviso.textContent = "No se pudo conectar con la API en este momento. Se muestran datos de ejemplo guardados en la app.";
      aviso.classList.remove("d-none");                  // muestro el cartel amarillo
    }
    lote = pedirAnimalesRespaldo();                      // uso los datos de ejemplo
  }

  // Evito repetidos: me quedo solo con los animales cuyo id o nombre científico no esté ya en la lista
  lote.filter((a) => !animales.some((x) => x.id === a.id || x.latin === a.latin))
      .forEach((a) => { animales.push(a); grilla.appendChild(crearCarta(a)); }); // a cada nuevo: lo guardo y agrego su carta a la grilla

  spinner.classList.add("d-none");      // oculto el spinner
  btnMas.disabled = false;              // reactivo el botón
}

// =====================================================================
// EVENTOS E INICIO
// =====================================================================

// Un solo "oyente" en toda la grilla (delegación de eventos): sirve también para cartas que se agreguen después
grilla.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-id]");   // ¿el clic fue en (o dentro de) un botón con data-id?
  if (btn) abrirModal(btn.dataset.id);               // si sí, abro el modal de ese animal (dataset.id lee el atributo data-id)
});
btnMas.addEventListener("click", cargarMas);         // al tocar "Ver más animales", cargo otro lote

cargarMas();                                         // al abrir la página, cargo el primer lote
