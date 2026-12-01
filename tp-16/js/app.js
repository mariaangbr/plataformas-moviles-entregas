// La API http.cat devuelve una imagen de gato para cada código de estado HTTP.
// Endpoint: https://http.cat/<codigo>   (por ejemplo https://http.cat/404)
const API = "https://http.cat";

// Códigos que voy a usar, con su significado en español
const CODIGOS = {
  100: "Continuar", 101: "Cambiando de protocolo", 102: "Procesando",
  200: "OK", 201: "Creado", 202: "Aceptado", 204: "Sin contenido", 206: "Contenido parcial",
  301: "Movido permanentemente", 302: "Encontrado", 303: "Ver otro", 304: "No modificado",
  307: "Redirección temporal", 308: "Redirección permanente",
  400: "Solicitud incorrecta", 401: "No autorizado", 402: "Pago requerido", 403: "Prohibido",
  404: "No encontrado", 405: "Método no permitido", 406: "No aceptable", 408: "Tiempo de espera agotado",
  409: "Conflicto", 410: "Ya no existe", 413: "Contenido demasiado grande", 414: "URL demasiado larga",
  415: "Tipo de medio no soportado", 418: "Soy una tetera", 422: "Entidad no procesable",
  425: "Demasiado pronto", 429: "Demasiadas solicitudes", 431: "Encabezados demasiado grandes",
  451: "No disponible por razones legales",
  500: "Error interno del servidor", 501: "No implementado", 502: "Puerta de enlace incorrecta",
  503: "Servicio no disponible", 504: "Tiempo de espera de la puerta de enlace",
  507: "Almacenamiento insuficiente", 508: "Bucle detectado", 511: "Autenticación de red requerida"
};
const lista = Object.keys(CODIGOS);   // lista con solo los números: ["100", "101", ...]

let actual = null;   // código que se está mostrando

// Elementos del HTML
const spinner = document.getElementById("spinner");
const error = document.getElementById("error");
const resultado = document.getElementById("resultado");
const gato = document.getElementById("gato");
const codigo = document.getElementById("codigo");
const significado = document.getElementById("significado");
const btn = document.getElementById("btn-otro");

// Elige un código al azar, distinto del que ya se está mostrando
function elegirCodigo() {
  let nuevo;
  do {
    nuevo = lista[Math.floor(Math.random() * lista.length)];  // posición al azar de la lista
  } while (nuevo === actual);                                  // si salió el mismo, repito
  return nuevo;
}

// Color del cartel según el tipo de código (1xx, 2xx, 3xx, 4xx, 5xx)
function colorDe(cod) {
  const tipo = cod[0];   // primer dígito
  if (tipo === "2") return "text-bg-success";   // éxito: verde
  if (tipo === "3") return "text-bg-info";      // redirección: celeste
  if (tipo === "4") return "text-bg-warning";   // error del cliente: amarillo
  if (tipo === "5") return "text-bg-danger";    // error del servidor: rojo
  return "text-bg-secondary";                   // informativo (1xx): gris
}

// Muestra un gato nuevo
function mostrarGato() {
  actual = elegirCodigo();

  spinner.classList.remove("d-none");    // muestro el spinner
  resultado.classList.add("d-none");     // oculto el gato anterior
  error.classList.add("d-none");         // oculto el error anterior
  btn.disabled = true;                   // evito clics mientras carga

  codigo.textContent = actual;                          // número del código
  codigo.className = "badge fs-4 mb-2 " + colorDe(actual);
  significado.textContent = CODIGOS[actual];            // significado en español
  gato.alt = `Gato del código HTTP ${actual}`;
  gato.src = `${API}/${actual}`;                        // acá se hace el pedido a la API
}

// Cuando la imagen terminó de cargar: oculto el spinner y muestro el resultado
gato.addEventListener("load", () => {
  spinner.classList.add("d-none");
  resultado.classList.remove("d-none");
  btn.disabled = false;
});

// Si la imagen falla: oculto el spinner y muestro el cartel de error
gato.addEventListener("error", () => {
  spinner.classList.add("d-none");
  error.classList.remove("d-none");
  btn.disabled = false;
});

btn.addEventListener("click", mostrarGato);   // botón "Otro gato"
mostrarGato();                                // primer gato al abrir la página