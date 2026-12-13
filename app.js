const STORAGE_KEY = "comparador_coches_v7";
const FAVS_KEY = "comparador_coches_favs_v1";
const IMAGEN_RESPALDO = "";

let coches = cargarCoches();
let favoritos = cargarFavoritos();
let desplegados = [];
let seleccionadosComparar = [];
let vistaActual = "fichas";
let ordenDescendente = true;
let columnaResumen = "precioNum";
let resumenDescendente = false;

const filtrosRapidos = {
  soloAutomaticos: false,
  maleteroGrande: false,
  soloEco: false,
  bajoPresupuesto: false,
  soloFavoritos: false
};

function cargarCoches() {
  try {
    const guardado = localStorage.getItem(STORAGE_KEY);
    if (guardado) return JSON.parse(guardado);
  } catch (e) {
    console.warn("No se pudo leer localStorage", e);
  }
  return typeof COCHES_INICIALES !== "undefined" ? [...COCHES_INICIALES] : [];
}

function guardarCoches() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(coches));
}

function cargarFavoritos() {
  try {
    const guardado = localStorage.getItem(FAVS_KEY);
    if (guardado) return JSON.parse(guardado);
  } catch (e) {
    console.warn("No se pudieron leer favoritos", e);
  }
  return [];
}

function guardarFavoritos() {
  localStorage.setItem(FAVS_KEY, JSON.stringify(favoritos));
}

function esFavorito(numCoche) {
  return favoritos.includes(numCoche);
}

function toggleFavorito(numCoche) {
  if (esFavorito(numCoche)) {
    favoritos = favoritos.filter(id => id !== numCoche);
  } else {
    favoritos.push(numCoche);
  }
  guardarFavoritos();
  renderizar();
}

function toggleDesplegable(numCoche) {
  if (desplegados.includes(numCoche)) {
    desplegados = desplegados.filter(id => id !== numCoche);
  } else {
    desplegados.push(numCoche);
  }
  renderizar();
}

function toggleComparar(numCoche) {
  if (seleccionadosComparar.includes(numCoche)) {
    seleccionadosComparar = seleccionadosComparar.filter(id => id !== numCoche);
  } else {
    if (seleccionadosComparar.length >= 3) {
      alert("Puedes comparar hasta 3 coches lado a lado. Quita uno antes de añadir otro.");
      return;
    }
    seleccionadosComparar.push(numCoche);
  }
  renderizar();
}

function limpiarSeleccionComparar() {
  seleccionadosComparar = [];
  renderizar();
}

function toggleFiltroRapido(clave) {
  filtrosRapidos[clave] = !filtrosRapidos[clave];
  actualizarBotonesRapidos();
  renderizarRapidos();
}

function limpiarFiltrosRapidos() {
  Object.keys(filtrosRapidos).forEach(k => {
    filtrosRapidos[k] = false;
  });
  actualizarBotonesRapidos();
  renderizarRapidos();
}

function actualizarBotonesRapidos() {
  const mapa = {
    soloAutomaticos: "btnRapidoAuto",
    maleteroGrande: "btnRapidoMaletero",
    soloEco: "btnRapidoEco",
    bajoPresupuesto: "btnRapidoPrecio",
    soloFavoritos: "btnRapidoFavs"
  };
  Object.entries(mapa).forEach(([clave, idBtn]) => {
    const btn = document.getElementById(idBtn);
    if (btn) btn.classList.toggle("activo", Boolean(filtrosRapidos[clave]));
  });
}

function obtenerPorFiltrosRapidos() {
  return coches.filter(c => {
    if (filtrosRapidos.soloAutomaticos && c.cambio !== "Automático") return false;
    if (filtrosRapidos.maleteroGrande && (typeof c.maleteroNum !== "number" || c.maleteroNum < 480)) return false;
    if (filtrosRapidos.soloEco && c.etiqueta !== "ECO") return false;
    if (filtrosRapidos.bajoPresupuesto && (typeof c.precioNum !== "number" || c.precioNum > 28000)) return false;
    if (filtrosRapidos.soloFavoritos && !esFavorito(c.n)) return false;
    return true;
  });
}

const sidebar = document.getElementById("sidebar");
const backdrop = document.getElementById("backdrop");
const contenido = document.getElementById("contenido");

function togglePanel(forzar) {
  const abrir = typeof forzar === "boolean" ? forzar : !sidebar.classList.contains("abierto");
  sidebar.classList.toggle("abierto", abrir);
  backdrop.classList.toggle("activo", abrir);
  contenido.classList.toggle("desplazado", abrir);
}

document.getElementById("btnToggle").addEventListener("click", () => togglePanel());
document.getElementById("btnCerrar").addEventListener("click", () => togglePanel(false));
backdrop.addEventListener("click", () => togglePanel(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    togglePanel(false);
    cerrarModal();
  }
});

function cambiarVista(nuevaVista) {
  vistaActual = nuevaVista;
  const secciones = ["fichas", "rapidos", "comparador", "resumen", "precios", "tamanos", "gasto", "vista3d"];
  secciones.forEach(s => {
    const el = document.getElementById("vista-" + s);
    if (el) el.classList.toggle("oculto", s !== nuevaVista);
  });

  document.querySelectorAll("[data-vista]").forEach(btn => {
    btn.classList.toggle("activa", btn.dataset.vista === nuevaVista);
  });

  const selectOrden = document.getElementById("criterioOrden");
  if (selectOrden) {
    if (nuevaVista === "precios") selectOrden.value = "precioNum";
    if (nuevaVista === "tamanos") selectOrden.value = "maleteroNum";
    if (nuevaVista === "gasto") selectOrden.value = "consumoNum";
  }

  const ocultarBarra = ["rapidos", "comparador", "resumen", "vista3d"].includes(nuevaVista);
  document.getElementById("barraOrden").classList.toggle("oculto", ocultarBarra);

  renderizar();
  if (nuevaVista === "vista3d") actualizar3D();
}

document.querySelectorAll("[data-vista]").forEach(btn => {
  btn.addEventListener("click", () => {
    cambiarVista(btn.dataset.vista);
    if (window.innerWidth < 960) togglePanel(false);
  });
});

function alternarDireccion() {
  ordenDescendente = !ordenDescendente;
  document.getElementById("btnDireccionOrden").textContent = ordenDescendente
    ? "⬇ Mayor a menor"
    : "⬆ Menor a mayor";
  renderizar();
}

function ordenarLista(lista, campo, desc) {
  return [...lista].sort((a, b) => {
    const valA = a[campo];
    const valB = b[campo];

    if (typeof valA === "string" || typeof valB === "string") {
      const strA = String(valA || "");
      const strB = String(valB || "");
      return desc ? strB.localeCompare(strA, "es") : strA.localeCompare(strB, "es");
    }

    const numA = (typeof valA === "number" && !Number.isNaN(valA)) ? valA : (desc ? -Infinity : Infinity);
    const numB = (typeof valB === "number" && !Number.isNaN(valB)) ? valB : (desc ? -Infinity : Infinity);
    return desc ? numB - numA : numA - numB;
  });
}

function obtenerFiltrados() {
  const texto = document.getElementById("buscarModelo").value.trim().toLowerCase();
  const etiq = document.getElementById("filtroEtiqueta").value;
  const cambio = document.getElementById("filtroCambio").value;
  const uso = document.getElementById("filtroUso").value;
  const max = parseFloat(document.getElementById("precioMax").value);
  const tieneMax = !Number.isNaN(max) && max > 0;

  return coches.filter(c => {
    const okNombre = c.nombre.toLowerCase().includes(texto);
    const okEtiq = etiq === "todas" || c.etiqueta === etiq;
    const okCambio = cambio === "todos" || c.cambio === cambio;
    const okUso = uso === "todos" || c.usoIdeal === uso;
    const okPrecio = !tieneMax || (typeof c.precioNum === "number" && c.precioNum <= max);
    return okNombre && okEtiq && okCambio && okUso && okPrecio;
  });
}

function ordenarPorColumnaResumen(columna) {
  if (columnaResumen === columna) {
    resumenDescendente = !resumenDescendente;
  } else {
    columnaResumen = columna;
    resumenDescendente = true;
  }
  renderizarResumen(obtenerFiltrados());
}

function flechaColumna(col) {
  if (columnaResumen !== col) return "⇅";
  return resumenDescendente ? "⬇" : "⬆";
}

function obtenerUrlEmbed3D(url) {
  if (!url) return "";
  if (url.includes("/embed")) return url;
  const matchSketchfab = url.match(/sketchfab\.com\/3d-models\/[^/]+-([a-zA-Z0-9]+)$/);
  if (matchSketchfab && matchSketchfab[1]) {
    return `https://sketchfab.com/models/${matchSketchfab[1]}/embed`;
  }
  return "";
}

function renderDetallesCompletosHTML(c) {
  const specs = c.specs || {};
  return `
    <div class="detalles-desplegables">
      <div class="detalles-grid">
        <div class="detalle-item"><strong>📺 Pantalla y cuadro:</strong> ${specs.pantalla || "Según acabado / versión"}</div>
        <div class="detalle-item"><strong>📡 Sensores y cámaras:</strong> ${specs.sensores || c.vision360 || "Según acabado / versión"}</div>
        <div class="detalle-item"><strong>🎨 Colores disponibles:</strong> ${specs.colores || "Según paleta oficial de marca y acabado"}</div>
        <div class="detalle-item"><strong>📏 Dimensiones:</strong> ${specs.dimensiones || "Consultar ficha técnica"}</div>
        <div class="detalle-item"><strong>⚡ Motor, potencia y tracción:</strong> ${specs.motor || "Según motorización y acabado"}</div>
        <div class="detalle-item"><strong>❄️ Climatización y confort:</strong> ${specs.confort || "Según acabado / versión"}</div>
        <div class="detalle-item"><strong>📱 Conectividad y extras:</strong> ${specs.conectividad || "Según acabado / versión"}</div>
        <div class="detalle-item"><strong>💡 Iluminación:</strong> ${specs.iluminacion || "Según acabado / versión"}</div>
      </div>

      <div class="pros-contras">
        <div class="pro"><strong>✔ Pros:</strong> ${c.pros || "Sin anotar"}</div>
        <div class="contra"><strong>✘ Contras:</strong> ${c.contras || "Sin anotar"}</div>
      </div>

      <div class="costes-box">
        <strong>💶 Costes extra:</strong> ${c.costesExtra || "Consultar condiciones en concesionario"}
      </div>
    </div>
  `;
}

function crearTarjetaHTML(c) {
  const fav = esFavorito(c.n);
  const comp = seleccionadosComparar.includes(c.n);
  const abierto = desplegados.includes(c.n);
  const imgHtml = c.imagen
    ? `<img src="${c.imagen}" alt="${c.nombre}" onerror="this.style.display='none'">`
    : "";

  return `
    <article class="card ${fav ? "es-favorito" : ""}">
      <div class="card-img-wrap">
        ${imgHtml}
        <div class="card-badges-top">
          <div class="badges-izq">
            <span class="badge badge-dark">#${c.n} · 5 plazas</span>
            <span class="badge">${c.etiqueta}</span>
          </div>
          <button class="btn-fav ${fav ? "activo" : ""}" onclick="toggleFavorito(${c.n})" title="Marcar como favorito">
            ${fav ? "★ Favorito" : "☆ Favorito"}
          </button>
        </div>
      </div>

      <div class="card-body">
        <div class="card-cabecera-click" onclick="toggleDesplegable(${c.n})" title="Clic para desplegar o plegar todas las características">
          <h3>${c.nombre}</h3>
          <div class="precio">${c.precioTexto}</div>
          <div class="hint-desplegar">${abierto ? "▲ Ocultar todas las características" : "▼ Clic aquí para ver todas las características"}</div>
        </div>

        <div class="chips">
          <span class="chip">⚙️ ${c.cambio}</span>
          <span class="chip">📦 ${c.maleteroTexto}</span>
          <span class="chip">⛽ ${c.consumoTexto}</span>
          <span class="chip">🛣️ ${c.usoIdeal}</span>
        </div>

        ${abierto ? renderDetallesCompletosHTML(c) : ""}

        <div class="card-footer">
          <a class="btn-link" href="${c.urlOficial || '#'}" target="_blank" rel="noopener noreferrer">Web oficial ↗</a>
          <button class="btn-3d-mini" onclick="abrirEn3D(${c.n})">3D / 360°</button>
          <button class="btn-comparar-mini ${comp ? "seleccionado" : ""}" onclick="toggleComparar(${c.n})">
            ${comp ? "✓ Comparando" : "+ Comparar"}
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderizar() {
  const filtrados = obtenerFiltrados();
  document.getElementById("contadorResultados").textContent = `Mostrando ${filtrados.length} de ${coches.length} modelos`;
  document.getElementById("contadorComparar").textContent = seleccionadosComparar.length;
  document.getElementById("resumenSeleccionBarra").textContent = `${seleccionadosComparar.length}/3 seleccionados para comparar`;

  const campoOrden = document.getElementById("criterioOrden").value;
  const ordenados = ordenarLista(filtrados, campoOrden, ordenDescendente);

  document.getElementById("vista-fichas").innerHTML =
    ordenados.map(crearTarjetaHTML).join("") || "<p>No hay coches que cumplan los filtros seleccionados.</p>";

  renderizarRapidos();
  renderizarComparador();
  renderizarResumen(filtrados);

  document.getElementById("vista-precios").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Fav</th>
          <th>Modelo</th>
          <th>Precio de referencia</th>
          <th>Costes extra y observaciones</th>
          <th>Enlace oficial</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
            <td><button class="btn-fav ${esFavorito(c.n) ? "activo" : ""}" onclick="toggleFavorito(${c.n})">${esFavorito(c.n) ? "★" : "☆"}</button></td>
            <td><strong>${c.nombre}</strong></td>
            <td>${c.precioTexto}</td>
            <td>${c.costesExtra || "-"}</td>
            <td><a href="${c.urlOficial}" target="_blank" rel="noopener noreferrer">Abrir ↗</a></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  document.getElementById("vista-tamanos").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Fav</th>
          <th>Modelo</th>
          <th>Tipo / Plazas</th>
          <th>Capacidad maletero</th>
          <th>Uso ideal</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
            <td><button class="btn-fav ${esFavorito(c.n) ? "activo" : ""}" onclick="toggleFavorito(${c.n})">${esFavorito(c.n) ? "★" : "☆"}</button></td>
            <td><strong>${c.nombre}</strong></td>
            <td>${c.segmento || "-"} · 5 plazas</td>
            <td>${c.maleteroTexto}</td>
            <td>${c.usoIdeal}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  document.getElementById("vista-gasto").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Fav</th>
          <th>Modelo</th>
          <th>Etiqueta DGT</th>
          <th>Consumo WLTP / Estimado</th>
          <th>Cambio</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
            <td><button class="btn-fav ${esFavorito(c.n) ? "activo" : ""}" onclick="toggleFavorito(${c.n})">${esFavorito(c.n) ? "★" : "☆"}</button></td>
            <td><strong>${c.nombre}</strong></td>
            <td>${c.etiqueta}</td>
            <td>${c.consumoTexto}</td>
            <td>${c.cambio}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  poblarSelector3D();
}

function renderizarRapidos() {
  const lista = obtenerPorFiltrosRapidos();
  const cont = document.getElementById("contadorRapidos");
  const grid = document.getElementById("grid-rapidos");
  if (!cont || !grid) return;

  cont.textContent = `Mostrando ${lista.length} de ${coches.length} modelos según filtros rápidos`;
  grid.innerHTML = lista.map(crearTarjetaHTML).join("") || "<p>Ningún modelo cumple esa combinación de filtros rápidos.</p>";
}

function renderizarComparador() {
  const chipsEl = document.getElementById("selectorChipsComparar");
  const contEl = document.getElementById("contenedor-comparador");
  if (!chipsEl || !contEl) return;

  chipsEl.innerHTML = coches.map(c => {
    const act = seleccionadosComparar.includes(c.n);
    return `<button class="chip-coche-comp ${act ? "activo" : ""}" onclick="toggleComparar(${c.n})">${act ? "✓ " : "+ "}${c.nombre}</button>`;
  }).join("");

  const elegidos = seleccionadosComparar
    .map(id => coches.find(c => c.n === id))
    .filter(Boolean);

  if (elegidos.length < 2) {
    contEl.innerHTML = `<div style="padding:20px; color:#475569;">Selecciona al menos <strong>2 coches</strong> (hasta 3) pulsando en los botones de arriba o en «+ Comparar» en las fichas para ver la comparativa lado a lado.</div>`;
    return;
  }

  const filas = [
    { label: "Favorito", render: c => `<button class="btn-fav ${esFavorito(c.n) ? "activo" : ""}" onclick="toggleFavorito(${c.n})">${esFavorito(c.n) ? "★ Favorito" : "☆ Marcar"}</button>` },
    { label: "Precio", render: c => `<strong>${c.precioTexto}</strong>` },
    { label: "Maletero", render: c => c.maleteroTexto },
    { label: "Consumo", render: c => c.consumoTexto },
    { label: "Etiqueta DGT", render: c => `<span class="badge">${c.etiqueta}</span>` },
    { label: "Cambio", render: c => c.cambio },
    { label: "Pantalla / Cuadro", render: c => c.specs?.pantalla || "Según acabado / versión" },
    { label: "Sensores / Cámaras", render: c => c.specs?.sensores || c.vision360 || "Según acabado / versión" },
    { label: "Colores", render: c => c.specs?.colores || "Según paleta oficial" },
    { label: "Dimensiones", render: c => c.specs?.dimensiones || "Consultar ficha" },
    { label: "Pros", render: c => `<div class="pro">✔ ${c.pros || "-"}</div>` },
    { label: "Contras", render: c => `<div class="contra">✘ ${c.contras || "-"}</div>` },
    { label: "Costes extra", render: c => c.costesExtra || "-" },
    { label: "Ficha y 3D", render: c => `<div style="display:flex; gap:6px; flex-wrap:wrap;"><a class="btn-link" href="${c.urlOficial}" target="_blank" rel="noopener noreferrer">Web ↗</a><button class="btn-3d-mini" onclick="abrirEn3D(${c.n})">3D / 360°</button></div>` }
  ];

  contEl.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Característica</th>
          ${elegidos.map(c => `<th>#${c.n} · ${c.nombre}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${filas.map(f => `
          <tr>
            <td><strong>${f.label}</strong></td>
            ${elegidos.map(c => `<td>${f.render(c)}</td>`).join("")}
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderizarResumen(lista) {
  const ordenados = ordenarLista(lista, columnaResumen, resumenDescendente);
  document.getElementById("contenedor-resumen").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Fav</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('nombre')">Modelo ${flechaColumna('nombre')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('precioNum')">Precio ${flechaColumna('precioNum')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('maleteroNum')">Maletero ${flechaColumna('maleteroNum')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('consumoNum')">Consumo ${flechaColumna('consumoNum')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('cambio')">Cambio ${flechaColumna('cambio')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('etiqueta')">Etiqueta ${flechaColumna('etiqueta')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('usoIdeal')">Uso ideal ${flechaColumna('usoIdeal')}</th>
          <th>Pantalla / Sensores</th>
          <th>Pros / Contras</th>
          <th>Oficial</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
            <td><button class="btn-fav ${esFavorito(c.n) ? "activo" : ""}" onclick="toggleFavorito(${c.n})">${esFavorito(c.n) ? "★" : "☆"}</button></td>
            <td><strong>${c.nombre}</strong></td>
            <td>${c.precioTexto}</td>
            <td>${c.maleteroTexto}</td>
            <td>${c.consumoTexto}</td>
            <td>${c.cambio}</td>
            <td><span class="badge">${c.etiqueta}</span></td>
            <td>${c.usoIdeal}</td>
            <td style="min-width:190px; white-space:normal;">
              <div><strong>📺</strong> ${c.specs?.pantalla || "Según acabado"}</div>
              <div><strong>📡</strong> ${c.specs?.sensores || c.vision360 || "Según acabado"}</div>
            </td>
            <td style="min-width:220px; white-space:normal;">
              <div class="pro">✔ ${c.pros}</div>
              <div class="contra">✘ ${c.contras}</div>
            </td>
            <td><a href="${c.urlOficial}" target="_blank" rel="noopener noreferrer">Web ↗</a></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function poblarSelector3D() {
  const sel = document.getElementById("selectorCoche3D");
  if (!sel) return;
  const valorPrevio = sel.value;
  sel.innerHTML = coches.map(c => `<option value="${c.n}">#${c.n} — ${c.nombre}</option>`).join("");
  if (valorPrevio && coches.some(c => String(c.n) === valorPrevio)) {
    sel.value = valorPrevio;
  }
}

function abrirEn3D(numCoche) {
  cambiarVista("vista3d");
  document.getElementById("selectorCoche3D").value = String(numCoche);
  actualizar3D();
}

function actualizar3D() {
  const num = parseInt(document.getElementById("selectorCoche3D").value, 10) || coches[0]?.n;
  const coche = coches.find(c => c.n === num) || coches[0];
  if (!coche) return;

  const contenedor = document.getElementById("contenedorVisor3D");
  const embedUrl = obtenerUrlEmbed3D(coche.url360);

  if (contenedor) {
    if (embedUrl) {
      contenedor.innerHTML = `
        <iframe
          src="${embedUrl}"
          title="Modelo 3D de ${coche.nombre}"
          style="width: 100%; height: 420px; border: 0; border-radius: 12px; background: #0f172a;"
          allow="autoplay; fullscreen; xr-spatial-tracking"
          allowfullscreen
          mozallowfullscreen="true"
          webkitallowfullscreen="true">
        </iframe>
        <div class="pie-3d">
          <span>🖱️ Arrastra para girar · 🔍 Zoom con rueda</span>
          <span class="badge">${coche.segmento || "SUV"} · 5 plazas</span>
        </div>
      `;
    } else if (coche.url360) {
      contenedor.innerHTML = `
        <div style="height: 420px; background: #0f172a; color: #f8fafc; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; text-align: center;">
          <p style="margin:0; font-size:15px;">Este modelo tiene vista 3D/360° externa en:</p>
          <a class="btn-link" style="flex:0;" href="${coche.url360}" target="_blank" rel="noopener noreferrer">Abrir vista 3D / 360° de ${coche.nombre} ↗</a>
        </div>
        <div class="pie-3d">
          <span>Vista externa</span>
          <span class="badge">${coche.segmento || "SUV"} · 5 plazas</span>
        </div>
      `;
    } else {
      contenedor.innerHTML = `
        <div style="height: 420px; background: #0f172a; color: #cbd5e1; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 20px; text-align: center;">
          <p style="margin:0; font-size:15px;">Todavía no hay un modelo 3D asignado para <strong>${coche.nombre}</strong>.</p>
          <a class="btn-link" style="flex:0;" href="${coche.urlOficial || '#'}" target="_blank" rel="noopener noreferrer">Ver en web oficial ↗</a>
        </div>
        <div class="pie-3d">
          <span>Sin modelo 3D asignado</span>
          <span class="badge">${coche.segmento || "SUV"} · 5 plazas</span>
        </div>
      `;
    }
  }

  const enlaceDirectoHtml = coche.url360
    ? `<a class="btn-link" href="${coche.url360}" target="_blank" rel="noopener noreferrer">Abrir en nueva pestaña ↗</a>`
    : "";

  document.getElementById("infoCoche3D").innerHTML = `
    <h3>${coche.nombre}</h3>
    <div class="precio">${coche.precioTexto}</div>
    <p><strong>Pantalla y cuadro:</strong> ${coche.specs?.pantalla || "Según acabado / versión"}</p>
    <p><strong>Sensores y cámaras:</strong> ${coche.specs?.sensores || c.vision360 || "Consultar en ficha oficial"}</p>
    <p><strong>Maletero:</strong> ${coche.maleteroTexto}</p>
    <p><strong>Consumo:</strong> ${coche.consumoTexto}</p>
    <p><strong>Cambio:</strong> ${coche.cambio} · <strong>Etiqueta:</strong> ${coche.etiqueta}</p>
    <div class="pros-contras">
      <div class="pro"><strong>✔ Pros:</strong> ${coche.pros}</div>
      <div class="contra"><strong>✘ Contras:</strong> ${coche.contras}</div>
    </div>
    ${enlaceDirectoHtml}
    <a class="btn-link" href="${coche.urlOficial}" target="_blank" rel="noopener noreferrer">Ver en web oficial ↗</a>
  `;
}

const modal = document.getElementById("modalAgregar");
function cerrarModal() { modal.classList.add("oculto"); }

document.getElementById("btnAbrirModal").addEventListener("click", () => modal.classList.remove("oculto"));
document.getElementById("btnCerrarModal").addEventListener("click", cerrarModal);
document.getElementById("btnCancelarModal").addEventListener("click", cerrarModal);

document.getElementById("formNuevoCoche").addEventListener("submit", (e) => {
  e.preventDefault();
  const precioNumVal = parseFloat(document.getElementById("nuevoPrecioNum").value);
  const maleteroNumVal = parseFloat(document.getElementById("nuevoMaleteroNum").value) || 0;
  const consumoNumVal = parseFloat(document.getElementById("nuevoConsumoNum").value);

  const nuevo = {
    n: coches.length + 1,
    nombre: document.getElementById("nuevoNombre").value.trim(),
    precioNum: Number.isNaN(precioNumVal) ? null : precioNumVal,
    precioTexto: document.getElementById("nuevoPrecioTexto").value.trim(),
    maleteroNum: maleteroNumVal,
    maleteroTexto: `${maleteroNumVal} L`,
    consumoNum: Number.isNaN(consumoNumVal) ? null : consumoNumVal,
    consumoTexto: Number.isNaN(consumoNumVal) ? "Consultar ficha" : `${consumoNumVal.toString().replace(".", ",")} L/100 km`,
    etiqueta: document.getElementById("nuevoEtiqueta").value,
    cambio: document.getElementById("nuevoCambio").value,
    usoIdeal: document.getElementById("nuevoUso").value,
    segmento: document.getElementById("nuevoSegmento").value,
    vision360: "Consultar cámara/sensores en ficha oficial",
    url360: document.getElementById("nuevoUrl360").value.trim(),
    imagen: document.getElementById("nuevoImagen").value.trim(),
    urlOficial: document.getElementById("nuevoUrl").value.trim() || "#",
    costesExtra: document.getElementById("nuevoCostes").value.trim() || "Consultar condiciones",
    pros: document.getElementById("nuevoPros").value.trim() || "Añadido manualmente",
    contras: document.getElementById("nuevoContras").value.trim() || "Sin especificar",
    specs: {
      pantalla: "Según acabado / versión",
      sensores: "Según acabado / versión",
      colores: "Según paleta oficial",
      dimensiones: "Consultar ficha técnica",
      motor: "Según motorización",
      confort: "Según acabado / versión",
      conectividad: "Según acabado / versión",
      iluminacion: "Según acabado / versión"
    }
  };

  coches.push(nuevo);
  guardarCoches();
  e.target.reset();
  cerrarModal();
  renderizar();
});

document.getElementById("btnExportar").addEventListener("click", async () => {
  const texto = JSON.stringify(coches, null, 2);
  try {
    await navigator.clipboard.writeText(texto);
    alert("Lista copiada al portapapeles. Puedes pegarla en datos.js en GitHub para hacerla permanente.");
  } catch {
    alert("No se pudo copiar automáticamente. Abre la consola del navegador para ver los datos.");
    console.log(texto);
  }
});

document.getElementById("btnReset").addEventListener("click", () => {
  if (confirm("¿Seguro que quieres borrar los coches añadidos localmente y volver a la lista inicial?")) {
    localStorage.removeItem(STORAGE_KEY);
    coches = typeof COCHES_INICIALES !== "undefined" ? [...COCHES_INICIALES] : [];
    renderizar();
  }
});

renderizar();
