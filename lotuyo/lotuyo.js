/* «Lo tuyo» (#lotuyo): resumen, historial de lectura, colecciones, progreso y datos. Punto 19 del plan.
   Todo está en este navegador y pasa por Datos. Con cuenta, cuenta/cuenta.js guarda además Datos.copia() en el servidor. Las campañas las guarda y comprueba campana/campana.js, y el nivel y la experiencia, niveles/niveles.js. Los logros y los objetivos semanales, logros/logros.js. */
(function () {
"use strict";
const CLAVES = {favoritos: "historia-favoritos", colecciones: "historia-colecciones", lecturas: "historia-lectura", historial: "historia-historial", juego: "historia-quienes", campanas: "historia-campanas", xp: "historia-xp", xplectura: "historia-xp-lectura", logros: "historia-logros", trivial: "historia-trivial"};
const LIM = {colecciones: 100, docs: 1000, nombre: 60}, ID = /^[a-z0-9][a-z0-9-]{0,119}$/, MB = 2e6;
const T = s => window.i18nT ? window.i18nT(s) : s;
const esObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const num = (x, a, b) => typeof x === "number" && isFinite(x) ? Math.min(b, Math.max(a, x)) : null;

const Datos = {
  leer(k) { const vacio = k === "favoritos" || k === "colecciones" ? [] : {}; try { const d = JSON.parse(localStorage.getItem(CLAVES[k])); return Array.isArray(vacio) === Array.isArray(d) && d ? d : vacio; } catch (_) { return vacio; } },
  poner(k, d) { try { localStorage.setItem(CLAVES[k], JSON.stringify(d)); return true; } catch (_) { return false; } },
  borrar() { Object.values(CLAVES).forEach(k => { try { localStorage.removeItem(k); } catch (_) {} }); window.Trivial.borrar(); },
  copia() { const datos = {}; Object.keys(CLAVES).forEach(k => { datos[k] = this.leer(k); }); return {historia: 1, fecha: new Date().toISOString(), datos}; },
  // suma una copia a lo que ya hay: nunca borra ni rebaja nada
  sumar(c) {
    if (!esObj(c) || c.historia !== 1 || !esObj(c.datos)) return false;
    const n = limpiar(c.datos), L = this.leer("lecturas"), H = this.leer("historial"), J = this.leer("juego"), C = this.leer("colecciones");
    Object.entries(n.lecturas).forEach(([id, m]) => { if (!L[id] || L[id].t < m.t) L[id] = m; });
    Object.entries(n.historial).forEach(([id, h]) => { H[id] = juntar(H[id], h); });
    Object.entries(n.juego).forEach(([k, v]) => { J[k] = Math.max(J[k] || 0, v); });
    n.colecciones.forEach(x => { const y = C.find(c => c.id === x.id); if (y) y.docs = [...new Set([...y.docs, ...x.docs])].slice(0, LIM.docs); else if (C.length < LIM.colecciones) C.push(x); });
    return [["favoritos", [...new Set([...this.leer("favoritos"), ...n.favoritos])]], ["lecturas", L], ["historial", H], ["juego", J], ["colecciones", C], ["campanas", window.Campana.unir(this.leer("campanas"), n.campanas)], ["xp", window.Niveles.unir(this.leer("xp"), n.xp)], ["xplectura", window.Niveles.unirLect(this.leer("xplectura"), n.xplectura)], ["logros", window.Logros.unir(this.leer("logros"), n.logros)], ["trivial", window.Trivial.unir(this.leer("trivial"), n.trivial)]].map(([k, v]) => this.poner(k, v)).every(Boolean);
  },
};
const juntar = (a, b) => !a ? b : {a: Math.min(a.a, b.a), t: Math.max(a.t, b.t), m: Math.max(a.m, b.m), ...(a.fin || b.fin ? {fin: Math.min(a.fin || Infinity, b.fin || Infinity)} : {})};
// una copia es un archivo que se puede haber tocado: solo pasa lo que tiene la forma esperada
function limpiar(d) {
  const ahora = Date.now(), fecha = t => num(t, 0, ahora), ids = a => [...new Set((Array.isArray(a) ? a : []).filter(x => typeof x === "string" && ID.test(x)))];
  const mapa = (o, f) => { const r = {}; if (esObj(o)) Object.entries(o).forEach(([id, v]) => { const x = ID.test(id) && esObj(v) ? f(v) : null; if (x) r[id] = x; }); return r; };
  const juego = {}; if (esObj(d.juego)) Object.entries(d.juego).forEach(([k, v]) => { if (/^(tot|p|b_[a-z]{1,20})$/.test(k) && num(v, 0, 1e9) !== null) juego[k] = num(v, 0, 1e9); });
  return {
    favoritos: ids(d.favoritos), juego, campanas: window.Campana.limpiar(d.campanas), xp: window.Niveles.limpiar(d.xp), xplectura: window.Niveles.limpiarLect(d.xplectura), logros: window.Logros.limpiar(d.logros), trivial: window.Trivial.limpiar(d.trivial),
    lecturas: mapa(d.lecturas, m => { const i = num(m.i, 0, 9999), f = num(m.f, 0, 1), p = num(m.p, 0, 100), t = fecha(m.t); return [i, f, p, t].includes(null) ? null : {i, s: String(m.s || "").slice(0, 60), n: String(m.n || "").slice(0, 200), f, p, t}; }),
    historial: mapa(d.historial, h => { const a = fecha(h.a), t = fecha(h.t), m = num(h.m, 0, 100), fin = fecha(h.fin); return [a, t, m].includes(null) ? null : {a, t, m, ...(fin ? {fin} : {})}; }),
    colecciones: (Array.isArray(d.colecciones) ? d.colecciones : []).filter(c => esObj(c) && ID.test(c.id) && typeof c.n === "string" && c.n.trim()).slice(0, LIM.colecciones).map(c => ({id: c.id, n: c.n.trim().slice(0, LIM.nombre), t: fecha(c.t) || ahora, docs: ids(c.docs).slice(0, LIM.docs)})),
  };
}

/* ---------- Colecciones ---------- */
const Col = {
  todas: () => Datos.leer("colecciones"),
  crear(n) {
    n = n.trim().replace(/\s+/g, " ").slice(0, LIM.nombre); const C = this.todas();
    if (!n) return {mal: "Escribe un nombre."};
    if (C.some(c => c.n.toLowerCase() === n.toLowerCase())) return {mal: "Ya tienes una colección con ese nombre."};
    if (C.length >= LIM.colecciones) return {mal: "Has llegado al máximo de colecciones."};
    const c = {id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), n, t: Date.now(), docs: []};
    return Datos.poner("colecciones", [...C, c]) ? {c} : {mal: "El navegador no deja guardar datos."};
  },
  cambiar(id, f) { const C = this.todas(), c = C.find(x => x.id === id); if (c) { f(c); Datos.poner("colecciones", C); } return c; },
  quitar(id) { Datos.poner("colecciones", this.todas().filter(c => c.id !== id)); },
  alternar(id, doc) { return this.cambiar(id, c => { c.docs = c.docs.includes(doc) ? c.docs.filter(d => d !== doc) : [...c.docs, doc].slice(0, LIM.docs); }); },
};

/* ventana para guardar un documento en una o varias colecciones: cualquier botón con data-colec="id" */
let dlg = null, origen = null;
const e2 = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
function ventana(doc) {
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.className = "tyd"; dlg.setAttribute("aria-labelledby", "tydt"); document.body.append(dlg);
    dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-cerrar]")) dlg.close(); });
    dlg.addEventListener("close", () => { if (origen && origen.isConnected) origen.focus({preventScroll: true}); });
    addEventListener("hashchange", () => dlg.open && dlg.close());
  }
  const pintar = mal => {
    const C = Col.todas();
    dlg.innerHTML = `<h2 id="tydt">Guardar en una colección</h2>${C.length ? `<div class="tyd-l">${C.map(c => `<label><input type="checkbox" value="${c.id}"${c.docs.includes(doc) ? " checked" : ""}><span data-noi18n>${e2(c.n)}</span><small data-noi18n>${c.docs.length}</small></label>`).join("")}</div>` : `<p>Todavía no tienes ninguna. Crea la primera, por ejemplo «Grandes batallas».</p>`}
    <form class="ty-f"><input type="text" maxlength="${LIM.nombre}" placeholder="Nombre de la colección nueva" aria-label="Nombre de la colección nueva" autocomplete="off"><button class="btn">Crear</button></form><p class="ty-mal" role="alert">${mal ? e2(T(mal)) : ""}</p><div class="tyd-p"><button type="button" class="btn ghost" data-cerrar>Hecho</button></div>`;
    dlg.querySelectorAll("input[type=checkbox]").forEach(i => { i.onchange = () => { const c = Col.alternar(i.value, doc); i.closest("label").querySelector("small").textContent = c.docs.length; }; });
    dlg.querySelector("form").onsubmit = e => { e.preventDefault(); const t = dlg.querySelector("input[type=text]"), v = t.value, r = Col.crear(v); if (r.c) Col.alternar(r.c.id, doc); pintar(r.mal); const n = dlg.querySelector("input[type=text]"); if (r.mal) n.value = v; n.focus(); };
  };
  pintar(); dlg.showModal();
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-colec]"); if (b) { origen = b; ventana(b.dataset.colec); } });

/* ---------- Página ---------- */
// clave, nombre y dibujo de cada apartado; «#favoritos» es una página aparte
const SEC = [
  ["", "Resumen", '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>'],
  ["nivel", "Nivel y rangos", '<path d="M3 21h5v-5h5v-5h5V6h3"/><path d="M4 9l5-5M9 8V4H5"/>'],
  ["objetivos", "Objetivos", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'],
  ["logros", "Logros", '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 5H4c0 4 1.5 5.5 4 6M16 5h4c0 4-1.5 5.5-4 6M12 14v4M8 21h8M9.5 18h5"/>'],
  ["#favoritos", "Favoritos", '<path d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z"/>'],
  ["historial", "Historial", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'],
  ["colecciones", "Colecciones", '<path d="M4 4h4v16H4zM10 4h4v16h-4zM16.5 5l3.5-.8L23 19l-3.5.8z"/>'],
  ["progreso", "Mi progreso", '<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>'],
  ["datos", "Tus datos", '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/>'],
];
// con la sesión abierta, arriba van el nombre y «Cerrar sesión»; sin ella, «Entrar»
function quien() {
  const u = window.Acceso && window.Acceso.usuario(), dentro = u && !u.falta, abierta = window.Cuenta.activa;
  return `<h1${dentro ? " data-noi18n" : ""}>${dentro ? e2(u.nombre) : "Lo tuyo"}</h1>${abierta ? `<button type="button" data-quien="${dentro ? "salir" : "entrar"}">${dentro ? "Cerrar sesión" : "Entrar"}</button>` : ""}`;
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-quien]"); if (b && window.Acceso) b.dataset.quien === "salir" ? window.Acceso.salir() : window.Acceso.abrir("entrar"); });
const cabecera = act => `<header class="ty-p"><div class="ty-q">${quien()}</div>${window.Niveles.tarjeta()}<nav class="ty-t" aria-label="Lo tuyo">${SEC.map(([k, t, d]) => `<a href="${k[0] === "#" ? k : "#lotuyo" + (k ? "/" + k : "")}"${k === act ? ' class="on" aria-current="page"' : ""}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg><span>${t}</span></a>`).join("")}</nav></header>`;
function pagina(h, X) {
  const {app, esc, byId, CATS, D} = X, [, sec = "", sub = ""] = h.split("/"), act = SEC.some(s => s[0] === sec) ? sec : "";
  const H = Datos.leer("historial"), leidos = Object.entries(H).filter(([id, m]) => byId[id] && esObj(m)).sort((a, b) => b[1].t - a[1].t), fin = new Set(leidos.filter(x => x[1].fin).map(x => x[0])), leido = window.Niveles.leidos(), nLeidos = D.items.filter(x => leido(x.id)).length;
  const idioma = document.documentElement.lang || "es", dia = t => new Date(t).toLocaleDateString(idioma, {day: "numeric", month: "long", year: "numeric"});
  const n = v => v.toLocaleString(idioma);
  const fila = (id, der, quitar = "") => { const x = byId[id], C = CATS[x.c]; return `<div class="favrow${quitar ? "" : " sin"}"><a class="bitem${x.s === 2 ? " pub" : ""}" href="#doc-${id}" style="--c:${C.c}"><span class="ct">${esc(C.n)}</span><b>${esc(x.t)}</b><small>${esc(D.epochs[x.e].n)}</small><span class="bst">${der || (x.s === 2 ? "Leer →" : "Ver ficha →")}</span></a>${quitar}</div>`; };
  const nada = t => `<div class="favempty"><p>${t}</p></div>`;
  const nuevaCol = `<form class="ty-f" id="tynueva"><input type="text" maxlength="${LIM.nombre}" placeholder="Nombre de la colección nueva" aria-label="Nombre de la colección nueva" autocomplete="off"><button class="btn">Crear</button></form><p class="ty-mal" role="alert"></p>`;
  const V = {
    ""() {
      const F = Datos.leer("favoritos").filter(id => byId[id]), C = Col.todas(), J = Datos.leer("juego");
      const casillas = [[leidos.length, "Documentos empezados", "#lotuyo/historial"], [nLeidos, "Documentos leídos", "#lotuyo/historial"], [F.length, "Favoritos", "#favoritos"], [C.length, "Colecciones", "#lotuyo/colecciones"], [J.p || 0, "Partidas jugadas", "#juegos"], [J.tot || 0, "Puntos en los juegos", "#juegos"]];
      return `${window.Olimpo.html()}<div class="ty-n">${casillas.map(([v, t, a]) => `<a href="${a}"><b data-noi18n>${n(v)}</b><span>${t}</span></a>`).join("")}</div>
      ${window.Logros.resumen()}${window.Lector.seguir(byId, CATS, esc) || (leidos.length ? "" : nada('Empieza a leer un documento y aquí verás por dónde vas. <a href="#doc-sumer">Leer la civilización sumeria →</a>'))}
      ${F.length ? `<h2 class="ty-h">Últimos favoritos</h2><div class="bres">${F.slice(-4).reverse().map(id => fila(id)).join("")}</div>${F.length > 4 ? `<p><a class="ty-m" href="#favoritos">Ver todos los favoritos →</a></p>` : ""}` : ""}`;
    },
    nivel: () => window.Niveles.pagina(byId),
    objetivos: () => window.Logros.objetivos(),
    logros: () => window.Logros.pagina(),
    historial() {
      return leidos.length ? `<div class="bres">${leidos.map(([id, m]) => fila(id, leido(id) ? "Leído" : fin.has(id) ? "Llegaste al final" : `<span data-noi18n>${Math.max(1, Math.round(m.m))} %</span>`) + `<p class="ty-d"><span>Última lectura:</span> <span data-noi18n>${esc(dia(m.t))}</span></p>`).join("")}</div>`
        : nada("Todavía no has leído ningún documento. Los que abras y leas aparecerán aquí con su fecha.");
    },
    colecciones() {
      const C = Col.todas(), c = C.find(x => x.id === sub);
      if (c) { const L = c.docs.filter(id => byId[id]);
        return `<p><a class="ty-m" href="#lotuyo/colecciones">← Todas las colecciones</a></p><form class="ty-f" id="tynombre"><input type="text" maxlength="${LIM.nombre}" value="${esc(c.n)}" aria-label="Nombre de la colección" autocomplete="off"><button class="btn ghost">Cambiar el nombre</button><button type="button" class="btn ghost ty-r" data-dos="¿Seguro? Eliminar" id="tyfuera">Eliminar la colección</button></form><p class="ty-mal" role="alert"></p>
        ${L.length ? `<div class="bres">${L.map(id => fila(id, "", `<button class="favx on" data-fuera="${id}" title="Quitar de la colección" aria-label="Quitar de la colección">×</button>`)).join("")}</div>` : nada("Esta colección está vacía. Abre un documento o una ficha y pulsa «Guardar en una colección».")}`; }
      return `<p class="bsub">Agrupa documentos y fichas como quieras: por tema, por época o para estudiar.</p>${nuevaCol}${C.length ? `<div class="sg ty-c">${C.map(x => `<a href="#lotuyo/colecciones/${x.id}" style="--c:#F5C451"><b data-noi18n>${esc(x.n)}</b><span>${x.docs.length} ${x.docs.length === 1 ? "entrada guardada" : "entradas guardadas"}</span></a>`).join("")}</div>` : ""}`;
    },
    progreso() {
      // solo cuentan los documentos publicados: el porcentaje no baja por lo que aún no está escrito
      return `<p class="bsub">Cuántos documentos publicados de cada civilización has leído enteros. Al publicarse más, se suman aquí.</p><div class="sg" id="tyciv"></div><p><a class="ty-m" href="#progreso">Ver cuánto hay escrito de la colección →</a></p><h2 class="ty-h">Campañas</h2><div class="sg" id="tycamp"></div>`;
    },
    datos() {
      return `<p class="bsub">${window.Cuenta.texto("Aún no hay cuentas. Tu historial, tus favoritos y tus colecciones se guardan solo en este navegador y nadie más los ve. Si borras los datos del navegador, se pierden.")}</p>${window.Cuenta.panel()}
      <div class="ty-b"><h2 class="ty-h">Copia de seguridad</h2><p>Descarga un archivo con todo lo tuyo. Sirve para recuperarlo o para llevarlo a otro ordenador o al móvil.</p><button class="btn" id="tycopia">Descargar mi copia</button></div>
      <div class="ty-b"><h2 class="ty-h">Recuperar una copia</h2><p>Lo del archivo se suma a lo que ya tienes aquí. No se borra nada.</p><button class="btn ghost" id="tysube">Elegir el archivo</button><input type="file" id="tyarch" accept=".json,application/json" hidden></div>
      <div class="ty-b"><h2 class="ty-h">Borrar todo</h2><p>Elimina de este navegador el historial, los favoritos, las colecciones, las campañas, los récords de los juegos, el nivel, la experiencia, los logros y los objetivos de la semana. No se puede deshacer.</p><button class="btn ghost ty-r" id="tyborra" data-dos="¿Seguro? Borrar todo">Borrar todo lo mío</button></div><p class="ty-ok" role="status"></p>`;
    },
  };
  app.innerHTML = `<section class="bsq ty${act === "nivel" ? " ty-todo" : ""}">${cabecera(act)}${V[act]()}</section>`;
  const otra = () => pagina(h, X), $ = s => app.querySelector(s), aviso = (s, t) => { const p = $(s); if (p) p.textContent = T(t); };
  // lo que no se puede deshacer pide un segundo clic en el mismo botón
  const dos = (b, f) => { if (!b) return; const t = b.textContent; let r = 0; b.onclick = () => { if (b.dataset.va) return f(); b.dataset.va = 1; b.textContent = T(b.dataset.dos); r = setTimeout(() => { delete b.dataset.va; b.textContent = t; }, 5000); }; };
  const nueva = $("#tynueva"); if (nueva) nueva.onsubmit = e => { e.preventDefault(); const r = Col.crear(nueva.querySelector("input").value); if (r.mal) aviso(".ty-mal", r.mal); else location.hash = "#lotuyo/colecciones/" + r.c.id; };
  const nom = $("#tynombre"); if (nom) nom.onsubmit = e => { e.preventDefault(); const v = nom.querySelector("input").value.trim().slice(0, LIM.nombre);
    if (!v) return aviso(".ty-mal", "Escribe un nombre."); if (Col.todas().some(c => c.id !== sub && c.n.toLowerCase() === v.toLowerCase())) return aviso(".ty-mal", "Ya tienes una colección con ese nombre.");
    Col.cambiar(sub, c => { c.n = v; }); aviso(".ty-mal", ""); const b = nom.querySelector("button"), t = b.textContent; b.textContent = T("Guardado"); setTimeout(() => { b.textContent = t; }, 1500); };
  const cam = $("#tycamp"); if (cam) window.Campana.resumen(esc).then(t => { cam.innerHTML = t; }).catch(() => cam.previousElementSibling.remove());
  const civ = $("#tyciv"); if (civ) window.Niveles.civs().then(lista => { civ.innerHTML = D.items.filter(x => x.c === "civ" && x.s === 2).map(x => { const L = window.Niveles.docsDe(x, lista, byId), v = L.filter(leido).length, p = Math.floor(v * 100 / L.length);
    return `<a href="#doc-${x.id}" style="--c:${CATS.civ.c}"><b>${esc(x.t)}</b><span><span data-noi18n>${v} / ${L.length} · ${p} %</span></span><div class="bar"><i style="width:${p}%;background:${CATS.civ.c}"></i></div>${lista[x.id] ? '<span><span>Al completarla:</span> <span data-noi18n>+500 XP</span></span>' : ""}</a>`; }).join(""); });
  if (act === "nivel") window.Niveles.activar(app);
  if (act === "" || act === "nivel") window.Olimpo.activar(app);
  if (act === "" || act === "objetivos" || act === "logros") window.Logros.activar(app, otra);
  dos($("#tyfuera"), () => { Col.quitar(sub); location.hash = "#lotuyo/colecciones"; });
  app.querySelectorAll("[data-fuera]").forEach(b => { b.onclick = () => { Col.alternar(sub, b.dataset.fuera); otra(); }; });
  if (act !== "datos") return;
  $("#tycopia").onclick = () => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify(Datos.copia(), null, 1)], {type: "application/json"})); a.href = u; a.download = `historia-copia-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); };
  $("#tysube").onclick = () => $("#tyarch").click();
  $("#tyarch").onchange = async e => { const f = e.target.files[0]; if (!f) return; let ok = false; try { ok = f.size < MB && Datos.sumar(JSON.parse(await f.text())); } catch (_) {} e.target.value = ""; aviso(".ty-ok", ok ? "Copia recuperada." : "Ese archivo no es una copia de AETERNUM."); };
  window.Cuenta.activar(app, dos);
  dos($("#tyborra"), () => { Datos.borrar(); window.Cuenta.alBorrar(); otra(); aviso(".ty-ok", "Se ha borrado todo."); });
}
window.LoTuyo = {pagina, Datos, Colecciones: Col, alEntrar() { const q = document.querySelector(".ty-q"); if (q) q.innerHTML = quien(); }};
})();
