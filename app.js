const STORAGE_KEY = "comparador_coches_v3";
const IMAGEN_RESPALDO = "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=800&q=80";

let coches = cargarCoches();
let vistaActual = "fichas";
let ordenDescendente = true;
let columnaResumen = "precioNum";
let resumenDescendente = false;

// Estado de la panorámica 360°
let angulo360 = 0;
let zoom360 = 1.15;
let arrastrando360 = false;
let inicioX360 = 0;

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
  const secciones = ["fichas", "resumen", "precios", "tamanos", "gasto", "vista3d"];
  secciones.forEach(s => {
    document.getElementById("vista-" + s).classList.toggle("oculto", s !== nuevaVista);
  });

  document.querySelectorAll("[data-vista]").forEach(btn => {
    btn.classList.toggle("activa", btn.dataset.vista === nuevaVista);
  });

  const selectOrden = document.getElementById("criterioOrden");
  if (nuevaVista === "precios") selectOrden.value = "precioNum";
  if (nuevaVista === "tamanos") selectOrden.value = "maleteroNum";
  if (nuevaVista === "gasto") selectOrden.value = "consumoNum";

  const ocultarBarra = (nuevaVista === "resumen" || nuevaVista === "vista3d");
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

function renderizar() {
  const filtrados = obtenerFiltrados();
  document.getElementById("contadorResultados").textContent = `Mostrando ${filtrados.length} de ${coches.length} modelos`;

  const campoOrden = document.getElementById("criterioOrden").value;
  const ordenados = ordenarLista(filtrados, campoOrden, ordenDescendente);

  document.getElementById("vista-fichas").innerHTML = ordenados.map(c => `
    <article class="card">
      <div class="card-img-wrap">
        <img src="${c.imagen || IMAGEN_RESPALDO}" alt="${c.nombre}" onerror="this.src='${IMAGEN_RESPALDO}'">
        <div class="card-badges-top">
          <span class="badge badge-dark">#${c.n} · 5 plazas</span>
          <span class="badge">${c.etiqueta}</span>
        </div>
      </div>

      <div class="card-body">
        <h3>${c.nombre}</h3>
        <div class="precio">${c.precioTexto}</div>

        <div class="chips">
          <span class="chip">⚙️ ${c.cambio}</span>
          <span class="chip">📦 ${c.maleteroTexto}</span>
          <span class="chip">⛽ ${c.consumoTexto}</span>
          <span class="chip">🛣️ ${c.usoIdeal}</span>
        </div>

        <div class="pros-contras">
          <div class="pro"><strong>✔ Pros:</strong> ${c.pros || "Sin anotar"}</div>
          <div class="contra"><strong>✘ Contras:</strong> ${c.contras || "Sin anotar"}</div>
        </div>

        <div class="costes-box">
          <strong>💶 Costes extra:</strong> ${c.costesExtra || "Consultar condiciones en concesionario"}
        </div>

        <div class="card-footer">
          <a class="btn-link" href="${c.urlOficial || '#'}" target="_blank" rel="noopener noreferrer">Web oficial ↗</a>
          <button class="btn-3d-mini" onclick="abrirEn3D(${c.n})">Vista 360°</button>
        </div>
      </div>
    </article>
  `).join("") || "<p>No hay coches que cumplan los filtros seleccionados.</p>";

  renderizarResumen(filtrados);

  document.getElementById("vista-precios").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Modelo</th>
          <th>Precio de referencia</th>
          <th>Costes extra y observaciones</th>
          <th>Enlace oficial</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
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
          <th>Modelo</th>
          <th>Tipo / Plazas</th>
          <th>Capacidad maletero</th>
          <th>Uso ideal</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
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
          <th>Modelo</th>
          <th>Etiqueta DGT</th>
          <th>Consumo WLTP / Estimado</th>
          <th>Cambio</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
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

function renderizarResumen(lista) {
  const ordenados = ordenarLista(lista, columnaResumen, resumenDescendente);
  document.getElementById("contenedor-resumen").innerHTML = `
    <table>
      <thead>
        <tr>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('nombre')">Modelo ${flechaColumna('nombre')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('precioNum')">Precio ${flechaColumna('precioNum')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('maleteroNum')">Maletero ${flechaColumna('maleteroNum')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('consumoNum')">Consumo ${flechaColumna('consumoNum')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('cambio')">Cambio ${flechaColumna('cambio')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('etiqueta')">Etiqueta ${flechaColumna('etiqueta')}</th>
          <th class="ordenable" onclick="ordenarPorColumnaResumen('usoIdeal')">Uso ideal ${flechaColumna('usoIdeal')}</th>
          <th>Pros / Contras</th>
          <th>Oficial</th>
        </tr>
      </thead>
      <tbody>
        ${ordenados.map(c => `
          <tr>
            <td><strong>${c.nombre}</strong></td>
            <td>${c.precioTexto}</td>
            <td>${c.maleteroTexto}</td>
            <td>${c.consumoTexto}</td>
            <td>${c.cambio}</td>
            <td><span class="badge">${c.etiqueta}</span></td>
            <td>${c.usoIdeal}</td>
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

// Vista 360° interactiva (panorámica con arrastre + zoom + datos de visión 360°)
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

function aplicarTransform360() {
  const img = document.getElementById("img360");
  if (!img) return;
  const despX = Math.sin((angulo360 * Math.PI) / 180) * 18;
  img.style.transform = `scale(${zoom360}) translateX(${despX}%) rotateY(${angulo360 * 0.25}deg)`;
  const badgeAng = document.getElementById("etiquetaSegmento3D");
  if (badgeAng) badgeAng.textContent = `Ángulo: ${Math.round(((angulo360 % 360) + 360) % 360)}° · Zoom ${zoom360.toFixed(2)}x`;
}

function girar360(delta) {
  angulo360 += delta;
  aplicarTransform360();
}

function cambiarZoom360(delta) {
  zoom360 = Math.min(2.2, Math.max(1, +(zoom360 + delta).toFixed(2)));
  aplicarTransform360();
}

function actualizar3D() {
  const num = parseInt(document.getElementById("selectorCoche3D").value, 10) || coches[0]?.n;
  const coche = coches.find(c => c.n === num) || coches[0];
  if (!coche) return;

  angulo360 = 0;
  zoom360 = 1.15;

  const visorBox = document.querySelector(".visor-box");
  if (visorBox) {
    visorBox.innerHTML = `
      <div id="escena360" style="position:relative; width:100%; height:400px; overflow:hidden; border-radius:12px; background:#0f172a; cursor:grab; user-select:none; touch-action:none;">
        <img id="img360" src="${coche.imagen || IMAGEN_RESPALDO}" alt="${coche.nombre}" onerror="this.src='${IMAGEN_RESPALDO}'"
          style="width:100%; height:100%; object-fit:cover; transition:transform 0.12s ease-out; pointer-events:none;">
      </div>
      <div class="pie-3d" style="gap:8px; flex-wrap:wrap;">
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn-secundario" onclick="girar360(-30)">⟲ Girar izq.</button>
          <button type="button" class="btn-secundario" onclick="girar360(30)">Girar der. ⟳</button>
          <button type="button" class="btn-secundario" onclick="cambiarZoom360(0.15)">＋ Zoom</button>
          <button type="button" class="btn-secundario" onclick="cambiarZoom360(-0.15)">－ Zoom</button>
          <button type="button" class="btn-secundario" onclick="actualizar3D()">Reiniciar</button>
        </div>
        <span id="etiquetaSegmento3D" class="badge">Ángulo: 0° · Zoom 1.15x</span>
      </div>
    `;

    const escena = document.getElementById("escena360");
    escena.addEventListener("pointerdown", (e) => {
      arrastrando360 = true;
      inicioX360 = e.clientX;
      escena.style.cursor = "grabbing";
    });
    window.addEventListener("pointermove", (e) => {
      if (!arrastrando360) return;
      const dx = e.clientX - inicioX360;
      inicioX360 = e.clientX;
      angulo360 += dx * 0.6;
      aplicarTransform360();
    });
    window.addEventListener("pointerup", () => {
      if (!arrastrando360) return;
      arrastrando360 = false;
      const esc = document.getElementById("escena360");
      if (esc) esc.style.cursor = "grab";
    });
    escena.addEventListener("wheel", (e) => {
      e.preventDefault();
      cambiarZoom360(e.deltaY < 0 ? 0.1 : -0.1);
    }, { passive: false });

    aplicarTransform360();
  }

  document.getElementById("infoCoche3D").innerHTML = `
    <h3>${coche.nombre}</h3>
    <div class="precio">${coche.precioTexto}</div>
    <p><strong>Visión 360° / Aparcamiento:</strong> ${coche.vision360 || "Consultar en ficha oficial"}</p>
    <p><strong>Plazas y carrocería:</strong> 5 plazas · ${coche.segmento}</p>
    <p><strong>Maletero:</strong> ${coche.maleteroTexto}</p>
    <p><strong>Consumo:</strong> ${coche.consumoTexto}</p>
    <p><strong>Cambio:</strong> ${coche.cambio} · <strong>Etiqueta:</strong> ${c.etiqueta}</p>
    <div class="pros-contras">
      <div class="pro"><strong>✔ Pros:</strong> ${coche.pros}</div>
      <div class="contra"><strong>✘ Contras:</strong> ${coche.contras}</div>
    </div>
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
    imagen: document.getElementById("nuevoImagen").value.trim() || IMAGEN_RESPALDO,
    urlOficial: document.getElementById("nuevoUrl").value.trim() || "#",
    costesExtra: document.getElementById("nuevoCostes").value.trim() || "Consultar condiciones",
    pros: document.getElementById("nuevoPros").value.trim() || "Añadido manualmente",
    contras: document.getElementById("nuevoContras").value.trim() || "Sin especificar"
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
