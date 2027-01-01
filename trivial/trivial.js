/* «Trivial histórico» (#juegos/trivial, #juegos/trivial/partida y #juegos/trivial/guardadas): pantallas y guardado.
   Las reglas están en reglas.js, las preguntas en banco.js y los dibujos en dibujo.js. Cómo funciona y cómo añadir preguntas: herramientas/trivial/LEEME.md.
   Cada paso se guarda antes de enseñarse: recargar deja la partida donde estaba, con la misma pregunta y las respuestas en el mismo orden. */
(function () {
"use strict";
const {CATEGORIAS, CASILLAS, CONFIG, Reglas, Banco, Dibujo: Db} = window.Trivial;
const CLAVE = "historia-trivial", EN_CURSO = "historia-trivial-partida", CONF = "historia-trivial-cfg", RUTA = "#juegos/trivial";
const EPOCAS = [["prehistoria", "Prehistoria"], ["edad-antigua", "Edad Antigua"], ["edad-media", "Edad Media"], ["edad-moderna", "Edad Moderna"], ["edad-contemporanea", "Edad Contemporánea"]];
const DIF = {facil: "Fácil", media: "Intermedia", dificil: "Difícil", experto: "Experto"}, FICHAS = Object.keys(Db.FICHA);
const esObj = x => !!x && typeof x === "object" && !Array.isArray(x), ent = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const T = s => window.i18nT ? window.i18nT(s) : s;
const ic = (d, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const BIEN = '<path d="M5 12.5l4.5 4.5L19 7.5"/>', MAL = '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', MARCA = '<path d="M6.5 3.5h11v17L12 16.5l-5.5 4z"/>';

/* ---------- Guardado ---------- */
/* CLAVE: {vis: {pregunta: cuándo se respondió por última vez}, guard: {pregunta: cuándo se guardó}, res: {n: partidas acabadas, ok, ko}}. Entra en la copia de «Lo tuyo».
   EN_CURSO y CONF van aparte y no entran en la copia ni en la cuenta, porque pueden llevar nombres de otras personas. */
const ID = /^trivial-[a-z]{3}-\d{6}$/, TOPE = 5000;
function limpiar(d) {
  const r = {vis: {}, guard: {}, res: {}}; if (!esObj(d)) return r;
  ["vis", "guard"].forEach(k => { if (esObj(d[k])) Object.entries(d[k]).filter(([id, t]) => ID.test(id) && ent(t, 1, 1e11)).sort((a, b) => b[1] - a[1]).slice(0, TOPE).forEach(([id, t]) => { r[k][id] = t; }); });
  if (esObj(d.res)) ["n", "ok", "ko"].forEach(k => { if (ent(d.res[k], 0, 1e9)) r.res[k] = d.res[k]; });
  return r;
}
function unir(a, b) {
  a = limpiar(a); b = limpiar(b);
  ["vis", "guard", "res"].forEach(k => Object.entries(b[k]).forEach(([x, n]) => { a[k][x] = Math.max(a[k][x] || 0, n); }));
  return limpiar(a);
}
const memoria = {}; // si el navegador no deja guardar, se juega igual mientras la página siga abierta
const lee = k => { if (k in memoria) return memoria[k]; try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
const pon = (k, d) => { try { localStorage.setItem(k, JSON.stringify(d)); delete memoria[k]; } catch (_) { memoria[k] = JSON.parse(JSON.stringify(d)); } };
const quita = k => { delete memoria[k]; try { localStorage.removeItem(k); } catch (_) {} };
const ahora = () => Math.floor(Date.now() / 1000);
const Datos = {
  leer: () => limpiar(lee(CLAVE)),
  partida() { const P = lee(EN_CURSO); return Reglas.valida(P) ? P : null; },
  /* cambia la partida si sigue siendo la que se estaba viendo (s); false si otra pestaña se adelantó */
  cambiar(s, f) { const P = this.partida(); if (!P || P.s !== s) return false; const D = this.leer(); if (f(P, D) === false) return false; P.s++; pon(EN_CURSO, P); pon(CLAVE, D); return P; },
  guardar(id, si) { const D = this.leer(); if (si) D.guard[id] = D.guard[id] || ahora(); else delete D.guard[id]; pon(CLAVE, D); },
};

/* ---------- Piezas comunes ---------- */
const cabeza = (volver, texto) => `<a class="qe-back" href="${volver}">${texto}</a>`;
const enHash = h => location.hash === h;
const botonGuardar = id => { const si = id in Datos.leer().guard; return `<button type="button" class="tr-gu${si ? " on" : ""}" data-g="${id}" aria-pressed="${si}">${ic(MARCA, 16)}<span>${si ? "Pregunta guardada" : "Guardar pregunta"}</span></button>`; };
const activaGuardar = el => el.querySelectorAll("[data-g]").forEach(b => { b.onclick = e => { e.preventDefault(); const si = !(b.dataset.g in Datos.leer().guard); Datos.guardar(b.dataset.g, si); b.classList.toggle("on", si); b.setAttribute("aria-pressed", si); b.querySelector("span").textContent = T(si ? "Pregunta guardada" : "Guardar pregunta"); }; });
const fuentes = (q, {esc, titulo}) => `${q.documentosRelacionados.length ? `<p class="tr-do"><b>En AETERNUM</b>${q.documentosRelacionados.map(d => `<a href="#doc-${d}" target="_blank" rel="noopener" data-noi18n>${esc(titulo(d))}</a>`).join("")}</p>` : ""}${q.fuentes.length ? `<p class="tr-do"><b>Fuente</b>${q.fuentes.map(f => `<a href="${esc(f.url)}" target="_blank" rel="noopener" data-noi18n>${esc(f.titulo)}</a>`).join("")}</p>` : ""}`;
function ventana(html, clase = "") { // <dialog>: se cierra con Escape, con el aspa o pulsando fuera
  const d = document.createElement("dialog"); d.className = "tr-dl " + clase; d.innerHTML = `<button type="button" class="x" aria-label="Cerrar">${ic(MAL, 20)}</button>${html}`;
  document.getElementById("app").append(d); d.addEventListener("close", () => d.remove()); d.onclick = e => { if (e.target === d || e.target.closest(".x,[data-cierra]")) d.close(); }; d.showModal(); return d;
}
const COMO = [["Objetivo", "Gana las siete insignias, una por categoría, vuelve al centro y acierta la pregunta final."], ["Moverse", "Tira el dado y elige una de las casillas iluminadas. Puedes ir en las dos direcciones y cambiar de camino en los cruces, pero no volver sobre tus pasos en la misma tirada."],
  ["Turno", "Cada casilla hace una pregunta de su categoría. Si aciertas, vuelves a tirar. Si fallas, pasa el turno."], ["Insignias", "Las casillas grandes del anillo hacen una pregunta más difícil. Si fallas, tendrás que salir y volver a entrar. Lo ganado no se pierde."],
  ["Final", "Con las siete insignias, llega al centro con la tirada exacta. La pregunta será de una categoría al azar, difícil o experta. Si fallas, conservas las insignias, sales y lo vuelves a intentar."]];
const como = () => `<dl class="tr-co">${COMO.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
/* imagen o mapa de una pregunta */
const figura = (q, {esc}) => !q.imagen ? "" : q.imagen.mapa ? `<figure class="tr-fg mapa"><canvas role="img" aria-label="Mapa con un territorio resaltado"></canvas><div class="qe-zm"><button type="button" data-z="1.6" aria-label="Acercar">+</button><button type="button" data-z="0.625" aria-label="Alejar">−</button></div><figcaption data-noi18n>${esc(q.imagen.credito)}</figcaption></figure>`
  : `<figure class="tr-fg"><button type="button" class="amp" aria-label="Ampliar la imagen"><img src="${esc(q.imagen.src)}" alt="${esc(q.imagen.alt)}" data-noi18n></button><figcaption data-noi18n>${esc(q.imagen.credito)}</figcaption></figure>`;
function activaFigura(el, q, {esc, qMap, qsnap}) {
  const cv = el.querySelector(".tr-fg canvas"), b = el.querySelector(".tr-fg .amp");
  if (b) b.onclick = () => ventana(`<img src="${esc(q.imagen.src)}" alt="${esc(q.imagen.alt)}" data-noi18n><p data-noi18n>${esc(q.imagen.credito)}</p>`, "foto");
  if (cv) qsnap(q.imagen.mapa).then(s => { if (!cv.isConnected) return; const m = qMap(cv); m.show(s, s.f.find(f => f.e === q.imagen.territorio), 1.5); el.querySelectorAll("[data-z]").forEach(z => { z.onclick = () => m.zoomAt(+z.dataset.z); }); }).catch(() => {});
}
/* lista de preguntas con su explicación, para repasar. L = [{q, k}] (k: lo que se respondió, si se sabe) */
const repaso = (L, X) => L.length ? `<ul class="tr-re">${L.map(({q, k}) => `<li style="--c:${Db.color(q.categoria)}"><details><summary><i>${Db.icono(q.categoria, 18)}</i><span data-noi18n>${X.esc(q.pregunta)}</span>${k === undefined ? "" : k === q.correcta ? `<em class="ok">${ic(BIEN, 15)}<span>Acierto</span></em>` : `<em class="ko">${ic(MAL, 15)}<span>Error</span></em>`}</summary>
  ${q.imagen && q.imagen.src ? `<img src="${X.esc(q.imagen.src)}" alt="${X.esc(q.imagen.alt)}" loading="lazy" data-noi18n>` : ""}${k === undefined || k === q.correcta ? "" : `<p class="ko"><b>Tu respuesta</b><span data-noi18n>${X.esc(q.respuestas[k])}</span></p>`}<p class="ok"><b>Respuesta correcta</b><span data-noi18n>${X.esc(q.respuestas[q.correcta])}</span></p><p data-noi18n>${X.esc(q.explicacion)}</p>${fuentes(q, X)}${botonGuardar(q.id)}</details></li>`).join("")}</ul>` : "";

async function pagina(X, sub) {
  Db.usar(X.ENCD); const hash = location.hash;
  X.app.innerHTML = '<p style="padding:80px 0;color:#cfc6b2">Cargando las preguntas…</p>';
  try { await Banco.indice(); } catch (_) { if (enHash(hash)) X.app.innerHTML = '<p style="padding:80px 0">No se pudieron cargar las preguntas del juego.</p>'; return; }
  if (!enHash(hash)) return;
  document.body.classList.add("nofoot");
  if (sub === "guardadas") return guardadas(X);
  if (sub === "partida") { if (Datos.partida()) return jugar(X); location.replace(RUTA); return; }
  inicio(X);
}
async function guardadas(X) {
  const ids = Object.entries(Datos.leer().guard).sort((a, b) => b[1] - a[1]).map(x => x[0]), hash = location.hash;
  const L = (await Promise.all(ids.map(id => Banco.buscar(id).catch(() => null)))).filter(Boolean); if (!enHash(hash)) return;
  X.app.innerHTML = `<div class="tlstage qestage tr"><section class="qe-hd">${cabeza(RUTA, "← Trivial histórico")}<h1>Preguntas guardadas</h1><p>${L.length ? "Ábrelas para repasar la respuesta y la explicación." : "Todavía no has guardado ninguna. Puedes hacerlo después de responder."}</p></section>${repaso(L.map(q => ({q})), X)}</div>`;
  activaGuardar(X.app); window.scrollTo(0, 0);
}

/* ---------- Preparar la partida ---------- */
const conf = () => { // lo último que se eligió, si tiene sentido
  const c = esObj(lee(CONF)) ? lee(CONF) : {}, L = Array.isArray(c.jug) ? c.jug : [], usadas = new Set(), I = Object.keys(Banco.civs());
  const jug = [...Array(CONFIG.maxJugadores)].map((_, i) => { const j = esObj(L[i]) ? L[i] : {}; let f = FICHAS.includes(j.f) && !usadas.has(j.f) ? j.f : FICHAS.find(x => !usadas.has(x)); usadas.add(f); return {n: typeof j.n === "string" ? j.n.slice(0, 16) : "", f}; });
  return {nj: ent(c.nj, 1, CONFIG.maxJugadores) ? c.nj : 1, jug, puntos: c.puntos !== false, epocas: (Array.isArray(c.epocas) ? c.epocas : []).filter(e => EPOCAS.some(x => x[0] === e)), civs: (Array.isArray(c.civs) ? c.civs : []).filter(x => I.includes(x))};
};
function inicio(X) {
  const {app, esc} = X, c = conf(), D = Datos.leer(), V = Datos.partida(), viva = V && V.fase !== "fin" ? V : null, ng = Object.keys(D.guard).length;
  const civs = Object.entries(Banco.civs()).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  app.innerHTML = `<div class="tlstage qestage tr"><section class="qe-hd">${cabeza("#juegos", "← Todos los juegos")}<div class="qe-k">Juego</div><h1>Trivial histórico</h1><p>Recorre el tablero, responde preguntas de las siete enciclopedias y gana sus insignias. Con las siete, vuelve al centro y acierta la pregunta final.</p><div class="qe-st"><span>Partidas acabadas <b data-noi18n>${D.res.n || 0}</b></span><span>Preguntas <b data-noi18n>${Banco.total()}</b></span>${ng ? `<a href="${RUTA}/guardadas"><span>Preguntas guardadas</span> <b data-noi18n>${ng}</b></a>` : ""}</div></section>
  ${viva ? `<div class="tr-sigue"><div>${viva.J.map(j => Db.ficha(j, 40)).join("")}</div><p><b>Tienes una partida en curso</b><span><span data-noi18n>${viva.hist.length}</span> <span>preguntas respondidas</span></span></p><a class="qe-btn" href="${RUTA}/partida">Continuar partida →</a></div>` : ""}
  <div class="tr-pre"><div class="tr-vis">${Db.tablero()}<details class="tr-cj"${innerWidth > 980 ? " open" : ""}><summary>Cómo se juega</summary>${como()}</details></div><div class="qe-cfg"><h2>Prepara tu partida</h2>
  <div class="qe-blk"><h3>Jugadores</h3><div class="qe-chips" role="group" aria-label="Número de jugadores">${[...Array(CONFIG.maxJugadores)].map((_, i) => `<button type="button" class="qe-chip" data-nj="${i + 1}" data-noi18n>${i + 1}</button>`).join("")}</div><p class="qe-note" id="trnj"></p><div class="tr-jug"></div></div>
  <div class="qe-blk"><h3>Época <small>puedes elegir varias</small></h3><div class="qe-chips"><button type="button" class="qe-chip" data-ep="">Historia universal</button>${EPOCAS.map(([k, n]) => `<button type="button" class="qe-chip" data-ep="${k}">${n}</button>`).join("")}</div></div>
  <div class="qe-blk"><h3>Civilizaciones, reinos y pueblos <small>puedes elegir varios</small></h3><input type="search" class="tr-bu" placeholder="Buscar una civilización…" aria-label="Buscar una civilización…" autocomplete="off"><div class="qe-chips tr-civ"><button type="button" class="qe-chip" data-civ="">Todas</button>${civs.map(k => `<button type="button" class="qe-chip" data-civ="${k}" data-noi18n>${esc(Banco.civ(k))}</button>`).join("")}</div></div>
  <div class="qe-blk"><h3>Preguntas con estos filtros</h3><ul class="tr-cu"></ul><p class="qe-note" id="trno" role="status"></p></div>
  <div class="qe-blk" id="trpu"><h3>Puntuación</h3><div class="qe-chips" role="group" aria-label="Puntuación"><button type="button" class="qe-chip" data-pu="1">Con puntos</button><button type="button" class="qe-chip" data-pu="0">Sin puntos</button></div><p class="qe-note">Los aciertos suman puntos y los errores los restan. Son de la partida: de momento no cambian tu nivel.</p></div>
  <div class="qe-row"><button type="button" class="qe-btn" id="trgo">Empezar partida →</button></div>${Banco.traducido() ? "" : '<p class="qe-note">Las preguntas están de momento solo en español.</p>'}</div></div></div>`;
  const $ = s => app.querySelector(s), marca = (b, on) => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); };
  const pintaFichas = () => Db.fichas($(".tr-t"), {J: c.jug.slice(0, c.nj).map((j, i) => ({...j, color: i, pos: "c"})), t: 0, fase: "fin"});
  const jugadores = () => {
    $(".tr-jug").innerHTML = c.jug.slice(0, c.nj).map((j, i) => `<div class="j"><button type="button" class="f" data-f="${i}" aria-expanded="false" aria-label="Cambiar la ficha">${Db.ficha({...j, color: i}, 46)}</button><input type="text" maxlength="16" autocomplete="off" aria-label="${esc(T("Nombre del jugador"))} ${i + 1}" placeholder="${esc(T("Jugador"))} ${i + 1}" data-noi18n><div class="e" hidden>${FICHAS.map(f => `<button type="button" data-de="${i}" data-pf="${f}" title="${Db.FICHA[f].n}" aria-label="${Db.FICHA[f].n}" aria-pressed="${f === j.f}">${Db.ficha({f, color: i}, 42)}</button>`).join("")}</div></div>`).join("");
    app.querySelectorAll(".tr-jug input").forEach((e, i) => { e.value = c.jug[i].n; e.oninput = () => { c.jug[i].n = e.value; pon(CONF, c); }; });
    app.querySelectorAll("[data-f]").forEach(b => { if (b.tagName === "BUTTON") b.onclick = () => { const e = b.parentNode.querySelector(".e"); e.hidden = !e.hidden; b.setAttribute("aria-expanded", !e.hidden); }; });
    app.querySelectorAll("[data-pf]").forEach(b => { b.onclick = () => { const i = +b.dataset.de, o = c.jug.find(j => j.f === b.dataset.pf); if (o) o.f = c.jug[i].f; c.jug[i].f = b.dataset.pf; jugadores(); pon(CONF, c); app.querySelector(`button[data-f="${i}"]`).focus(); }; }); // si otro la tenía, se las cambian
    pintaFichas();
  };
  const pinta = () => {
    app.querySelectorAll("[data-nj]").forEach(b => marca(b, +b.dataset.nj === c.nj)); app.querySelectorAll("[data-pu]").forEach(b => marca(b, !!+b.dataset.pu === c.puntos));
    app.querySelectorAll("[data-ep]").forEach(b => marca(b, b.dataset.ep ? c.epocas.includes(b.dataset.ep) : !c.epocas.length)); app.querySelectorAll("[data-civ]").forEach(b => marca(b, b.dataset.civ ? c.civs.includes(b.dataset.civ) : !c.civs.length));
    $("#trnj").textContent = T(c.nj > 1 ? "Por turnos, en este mismo dispositivo. Se tira el dado para ver quién empieza." : "Juegas a tu ritmo, sin límite de tiempo."); $("#trpu").hidden = c.nj > 1;
    const N = Banco.recuento(c), vale = Banco.basta(c);
    $(".tr-cu").innerHTML = CATEGORIAS.map(k => `<li class="${N[k] >= CONFIG.minimo ? "" : "no"}" style="--c:${Db.color(k)}"><i>${Db.icono(k, 15)}</i><span>${Db.nombre(k)}</span><b data-noi18n>${N[k]}</b></li>`).join("");
    $("#trno").textContent = T(vale ? "Hay preguntas de sobra en las siete categorías." : "Faltan preguntas en alguna categoría: hacen falta al menos 5 en cada una. Añade otra época o civilización, o quita alguna."); $("#trno").classList.toggle("no", !vale); $("#trgo").disabled = !vale; pon(CONF, c);
  };
  const alterna = (L, k) => k ? L.includes(k) ? L.filter(x => x !== k) : [...L, k] : [];
  app.querySelectorAll("[data-nj]").forEach(b => { b.onclick = () => { c.nj = +b.dataset.nj; app.querySelectorAll(".tr-fs>*").forEach(g => g.remove()); jugadores(); pinta(); }; });
  app.querySelectorAll("[data-ep]").forEach(b => { b.onclick = () => { c.epocas = alterna(c.epocas, b.dataset.ep); pinta(); }; });
  app.querySelectorAll("[data-civ]").forEach(b => { b.onclick = () => { c.civs = alterna(c.civs, b.dataset.civ); pinta(); }; });
  app.querySelectorAll("[data-pu]").forEach(b => { b.onclick = () => { c.puntos = !!+b.dataset.pu; pinta(); }; });
  const llano = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  $(".tr-bu").oninput = e => { const q = llano(e.target.value.trim()); app.querySelectorAll("[data-civ]").forEach(b => { b.hidden = !!q && !llano(b.textContent).includes(q); }); };
  jugadores(); pinta();
  const empezar = () => { pon(EN_CURSO, Reglas.nueva({jugadores: c.jug.slice(0, c.nj).map((j, i) => ({n: j.n.trim(), f: j.f, color: i})), epocas: c.epocas, civs: c.civs, puntos: c.puntos})); location.hash = RUTA + "/partida"; };
  $("#trgo").onclick = () => {
    if (!viva) return empezar();
    const d = ventana(`<h2>¿Empezar otra partida?</h2><p>Ya tienes una en curso. Si empiezas otra, se perderá.</p><div class="qe-row"><button type="button" class="qe-btn" id="trsi">Empezar otra</button><button type="button" class="qe-btn sec" data-cierra>Cancelar</button></div>`);
    d.querySelector("#trsi").onclick = () => { d.close(); empezar(); };
  };
}

/* ---------- Partida ---------- */
function jugar(X) {
  const {app, esc} = X, quieto = matchMedia("(prefers-reduced-motion: reduce)").matches, movil = () => innerWidth <= 980;
  let P = Datos.partida(), ocupado = false, marca = Date.now(), antes = P.t;
  app.innerHTML = `<div class="tlstage qestage tr jg"><header class="tr-ca">${cabeza(RUTA, "← Salir")}<h1>Trivial histórico</h1><button type="button" class="tr-ay">Cómo se juega</button></header>
  <div class="tr-mesa">${Db.tablero()}<div class="tr-dz"><button type="button" id="trd" aria-label="Tirar el dado">${Db.dado(P.dado || 6)}<span>Tirar</span></button></div><p class="tr-mv" role="status"></p></div>
  <div class="tr-la"><section class="qe-side" id="trp"></section><ul class="tr-js" aria-label="Progreso de los jugadores"></ul><p class="tr-info"></p></div></div>`;
  window.scrollTo(0, 0);
  const $ = s => app.querySelector(s), svg = $(".tr-t"), pan = $("#trp"), D = $("#trd"), vive = () => pan.isConnected, espera = n => new Promise(r => setTimeout(r, n));
  const quien = j => j.n ? `<span data-noi18n>${esc(j.n)}</span>` : `<span><span>Jugador</span> <span data-noi18n>${j.color + 1}</span></span>`, solo = P.J.length === 1;
  const filtros = {epocas: P.epocas, civs: P.civs};
  const cambia = f => { // el tiempo de juego no cuenta las ausencias largas
    const t = Date.now(), ms = Math.min(t - marca, 300000); marca = t;
    const n = Datos.cambiar(P.s, (Q, d) => { if (f(Q, d) === false) return false; if (Q.fase !== "fin") Q.ms += ms; });
    if (!n) { P = Datos.partida(); ocupado = false; if (P) pinta(); else location.replace(RUTA); return false; } P = n; return true;
  };
  const llevaA = (e, b = "start") => e.scrollIntoView({block: b, behavior: quieto ? "auto" : "smooth"});
  const foco = e => { if (e) { if (!e.matches("button")) e.tabIndex = -1; e.focus({preventScroll: true}); } };
  const cab = () => { const j = P.J[P.t]; return `<div class="tr-k${antes !== P.t ? " cambia" : ""}">${Db.ficha(j, 40)}<div>${solo ? quien(j) : `<small>Turno de</small>${quien(j)}`}</div>${P.puntos ? `<b><span data-noi18n>${j.mas - j.menos}</span> <small>puntos</small></b>` : ""}</div>`; };
  const jugadores = () => {
    $(".tr-js").innerHTML = P.J.map((j, i) => `<li class="${i === P.t && P.fase !== "fin" ? "act" : ""}">${solo ? "" : `${Db.ficha(j, 28)}<span class="n">${quien(j)}</span>`}<span class="ins">${CATEGORIAS.map(c => `<span title="${Db.nombre(c)}">${Db.insignia(c, j.ins.includes(c), solo ? 46 : 27)}</span>`).join("")}</span><b data-noi18n aria-label="${j.ins.length} / 7">${j.ins.length}/7</b></li>`).join("");
    const r = P.hist.filter(h => h.ok).length; $(".tr-info").innerHTML = `<span><span>Preguntas</span> <b data-noi18n>${P.hist.length}</b></span><span><span>Aciertos</span> <b data-noi18n>${r}</b></span><span><span>Errores</span> <b data-noi18n>${P.hist.length - r}</b></span><span>La partida se guarda sola en este navegador.</span>`;
  };
  const aviso = t => { $(".tr-mv").textContent = T(t); };
  function pinta() {
    if (!vive()) return;
    jugadores(); Db.fichas(svg, P); Db.iluminar(svg, []); aviso("");
    const tira = P.fase === "tirar" || P.fase === "orden"; D.disabled = !tira; D.parentNode.hidden = P.fase === "fin"; $(".tr").classList.toggle("fin", P.fase === "fin");
    ({orden: pOrden, tirar: pTirar, mover: pMover, pregunta: pPregunta, respuesta: pRespuesta, fin: pFin})[P.fase](); antes = P.t;
    if (tira) foco(D);
  }
  function pOrden() {
    pan.innerHTML = `${cab()}<h2 class="qe-q">¿Quién empieza?</h2><p class="qe-sub">Empieza quien saque el número más alto. Si hay empate, vuelven a tirar los empatados.</p><ul class="tr-or">${P.J.map((j, i) => `<li class="${i === P.t ? "act" : ""}">${Db.ficha(j, 30)}${quien(j)}<b data-noi18n>${j.orden.join(" · ") || "–"}</b></li>`).join("")}</ul>`;
    aviso("Pulsa el dado");
  }
  function pTirar() {
    const j = P.J[P.t], todo = Reglas.completo(P);
    pan.innerHTML = `${cab()}<h2 class="qe-q">Tira el dado</h2><p class="qe-sub">${todo ? j.pos === "c" ? "Tienes las siete insignias. Sal del centro y vuelve a entrar con la tirada exacta." : "Tienes las siete insignias. Llega al centro con la tirada exacta y acierta la pregunta final." : "Las casillas grandes del anillo dan una insignia."}</p>`;
    aviso("Pulsa el dado");
  }
  D.onclick = async () => {
    if (ocupado) return; ocupado = true; const orden = P.fase === "orden";
    if (!cambia(Q => orden ? Reglas.tirarOrden(Q) : Reglas.tirar(Q))) { ocupado = false; return; }
    D.disabled = true; const cubo = D.querySelector(".tr-cubo"), n = P.dado;
    if (quieto) D.querySelector(".tr-d").outerHTML = Db.dado(n); else { Db.rodar(cubo, n); await espera(950); if (!vive()) return; D.querySelector(".tr-d").outerHTML = Db.dado(n); if (orden) await espera(500); }
    ocupado = false; if (vive()) { pinta(); if (movil() && !orden) llevaA($(".tr-mesa")); }
  };
  function pMover() {
    const L = Object.keys(Reglas.posibles(P)), j = P.J[P.t], gana = a => CASILLAS[a].tipo === "insignia" && !j.ins.includes(CASILLAS[a].cat), fin = a => a === "c" && Reglas.completo(P);
    L.sort((a, b) => fin(b) - fin(a) || gana(b) - gana(a));
    pan.innerHTML = `${cab()}<h2 class="qe-q"><span>Has sacado un</span> <span data-noi18n>${P.dado}</span></h2><p class="qe-sub">Elige a dónde ir, en el tablero o en esta lista.</p><div class="tr-op">${L.map(a => { const c = CASILLAS[a]; return `<button type="button" data-ir="${a}" style="--c:${c.cat ? Db.color(c.cat) : "#8A651B"}"><i>${c.cat ? Db.icono(c.cat, 18) : ic('<path d="M5 20L12 4l7 16M7.5 14.5h9"/>')}</i><span>${c.cat ? Db.nombre(c.cat) : "Centro"}</span>${gana(a) ? "<em>Insignia</em>" : fin(a) ? "<em>Pregunta final</em>" : ""}</button>`; }).join("")}</div><p class="tr-er" role="alert"></p>`;
    pan.querySelectorAll("[data-ir]").forEach(b => { b.onclick = () => ir(b.dataset.ir); const g = () => svg.querySelector(`[data-l="${b.dataset.ir}"]`); b.onmouseenter = b.onfocus = () => g()?.classList.add("mira"); b.onmouseleave = b.onblur = () => g()?.classList.remove("mira"); });
    Db.iluminar(svg, L, ir); aviso("Elige una casilla iluminada"); foco(pan.querySelector("h2"));
  }
  async function ir(a) {
    const camino = Reglas.posibles(P)[a]; if (ocupado || !camino) return; ocupado = true;
    const pide = Reglas.pide(P, a), i = P.t, previa = P; let q;
    try { q = await Banco.elegir({...pide, F: filtros, hist: P.hist, visto: Datos.leer().vis}); } catch (_) { ocupado = false; if (vive()) pan.querySelector(".tr-er").textContent = T("No se ha podido cargar la pregunta. Comprueba la conexión y vuelve a elegir casilla."); return; }
    if (!vive() || !cambia(Q => Reglas.mover(Q, a, {id: q.id, ...pide}))) { ocupado = false; return; }
    Db.iluminar(svg, []); aviso(""); pan.querySelectorAll("button").forEach(b => { b.disabled = true; });
    if (!quieto) for (const c of camino) { Db.fichas(svg, previa, {[i]: c}); await espera(210); if (!vive()) return; }
    ocupado = false; pinta(); if (movil()) llevaA(pan);
  }
  const rotulo = (q, b) => `<div class="tr-cat" style="--c:${Db.color(q.cat)}"><i>${Db.icono(q.cat, 24)}</i><div><b>${Db.nombre(q.cat)}</b><small><span>${q.tipo === "final" ? "Pregunta final" : q.tipo === "insignia" ? "Por la insignia" : "Pregunta"}</span> · <span>${DIF[b.dificultad]}</span></small></div></div>`;
  /* la pregunta guardada; si se ha quitado del banco desde entonces, otra del mismo tipo */
  async function conPregunta(f) {
    const s = P.s; let b = null;
    try { b = await Banco.buscar(P.q.id); if (!b && P.fase === "pregunta") { const n = await Banco.elegir({cat: P.q.cat, tipo: P.q.tipo, F: filtros, hist: P.hist, visto: {}}); if (vive() && P.s === s && cambia(Q => { Q.q.id = n.id; })) pinta(); return; } } catch (_) {}
    if (!vive() || P.s !== s) return;
    if (b) return f(b);
    if (P.fase === "respuesta") { if (cambia(Q => cierra(Q))) pinta(); return; }
    pan.innerHTML = `${cab()}<p class="qe-sub">No se ha podido cargar la pregunta. Comprueba la conexión.</p><button type="button" class="qe-btn" id="trre">Reintentar</button>`; $("#trre").onclick = pinta;
  }
  const opciones = b => `<div class="qe-opts" data-noi18n>${P.q.o.map((k, n) => `<button type="button" class="qe-opt" data-o="${k}"><i>${"ABCD"[n]}</i><span>${esc(b.respuestas[k])}</span></button>`).join("")}</div>`;
  const pPregunta = () => conPregunta(b => {
    pan.innerHTML = `${cab()}${rotulo(P.q, b)}${figura(b, X)}<h2 class="qe-q" data-noi18n>${esc(b.pregunta)}</h2>${opciones(b)}`; pan.classList.remove("entra"); void pan.offsetWidth; pan.classList.add("entra");
    activaFigura(pan, b, X); foco(pan.querySelector("h2"));
    pan.querySelectorAll(".qe-opt").forEach(o => { o.onclick = () => { if (cambia((Q, d) => { if (!Reglas.responder(Q, +o.dataset.o, b.correcta)) return false; d.vis[b.id] = ahora(); const k = Q.q.ok ? "ok" : "ko"; d.res[k] = (d.res[k] || 0) + 1; })) pinta(); }; });
  });
  /* pasa de la explicación a lo siguiente; al acabar la partida, la cuenta una sola vez */
  const cierra = Q => { if (!Reglas.seguir(Q)) return false; };
  const pRespuesta = () => conPregunta(b => {
    const q = P.q, j = P.J[P.t], ok = q.ok, gana = ok && q.tipo === "insignia", fin = "gana" in P, pts = CONFIG.puntos[q.tipo][ok ? 0 : 1] + (fin ? CONFIG.puntos.victoria : 0);
    const que = fin ? "Has acertado la pregunta final." : gana ? j.ins.length === 7 ? "Ya tienes las siete: vuelve al centro con la tirada exacta." : "Vuelves a tirar." : ok ? "Vuelves a tirar." : q.tipo === "insignia" ? "Para volver a intentarlo, sal de la casilla y entra de nuevo." : q.tipo === "final" ? "Conservas tus insignias. Sal del centro y vuelve a entrar." : solo ? "Sigue intentándolo." : "Pasa el turno.";
    pan.innerHTML = `${cab()}${rotulo(q, b)}${gana ? `<div class="tr-gana">${Db.insignia(q.cat, true, 96)}<b>¡Insignia ganada!</b></div>` : ""}${figura(b, X)}<h2 class="qe-q" data-noi18n>${esc(b.pregunta)}</h2>${opciones(b)}
    <div class="qe-exp tr-ex" role="status"><p class="${ok ? "ok" : "ko"}">${ic(ok ? BIEN : MAL)}<b>${ok ? "Correcto" : "Incorrecto"}</b>${P.puntos ? `<em data-noi18n>${pts > 0 ? "+" : "−"}${Math.abs(pts)}</em>` : ""}<span>${que}</span></p><p data-noi18n>${esc(b.explicacion)}</p>${fuentes(b, X)}</div><div class="qe-row"><button type="button" class="qe-btn" id="trsi">${fin ? "Ver el resultado →" : "Continuar →"}</button>${botonGuardar(b.id)}</div>`;
    pan.querySelectorAll(".qe-opt").forEach(o => { const k = +o.dataset.o, bien = k === b.correcta; o.disabled = true; o.classList.add(bien ? "ok" : k === q.k ? "ko" : "dim"); if (bien || k === q.k) o.insertAdjacentHTML("beforeend", `<em>${ic(bien ? BIEN : MAL, 16)}<span>${T(k === q.k ? "Tu respuesta" : "Correcta")}</span></em>`); });
    activaFigura(pan, b, X); activaGuardar(pan);
    const s = $("#trsi"); s.onclick = () => { if (cambia((Q, d) => { if (cierra(Q) === false) return false; if (Q.fase === "fin") d.res.n = (d.res.n || 0) + 1; })) { pinta(); if (movil() && P.fase !== "fin") llevaA($(".tr-mesa")); else window.scrollTo({top: 0}); } };
    foco(s); if (movil() || s.getBoundingClientRect().bottom > innerHeight) llevaA(pan.querySelector(".tr-ex"), "nearest");
  });
  /* Experiencia de la web: apagada en CONFIG.xpReal. Cuando un servidor compruebe las respuestas, aquí se le manda la partida una sola vez; el importe lo decide él. */
  const premiar = async () => { if (CONFIG.xpReal && P.puntos && !P.premio && await window.Cuenta.premioTrivial({id: P.id, hist: P.hist})) cambia(Q => { Q.premio = 1; }); };
  function pFin() {
    premiar();
    const g = P.J[P.gana], min = Math.max(1, Math.round(P.ms / 60000)), fila = (t, f) => `<tr><th scope="row">${t}</th>${P.J.map((j, i) => `<td data-noi18n>${f(j, Cu[i])}</td>`).join("")}</tr>`, Cu = P.J.map((_, i) => Reglas.cuentas(P, i));
    pan.innerHTML = `<div class="tr-vic"><div class="anillo">${CATEGORIAS.map((c, k) => `<span style="--a:${k}">${Db.insignia(c, true, 52)}</span>`).join("")}<span class="yo">${Db.ficha(g, 92)}</span></div><h2>${solo ? "¡Has completado el Trivial histórico!" : `${quien(g)} <span>gana la partida</span>`}</h2></div>
    <div class="qe-row"><button type="button" class="qe-btn" id="trot">Volver a jugar</button><a class="qe-btn sec" href="#juegos">Volver al menú</a></div><div class="qe-row"><button type="button" class="qe-chip" data-re="ko">Revisar errores</button><button type="button" class="qe-chip" data-re="todo">Consultar explicaciones</button><button type="button" class="qe-chip" id="trgt">Guardar las preguntas falladas</button></div>
    <div class="tr-tb"><table><thead><tr><td></td>${P.J.map(j => `<th scope="col">${Db.ficha(j, 30)}${quien(j)}</th>`).join("")}</tr></thead><tbody>${fila("Insignias", j => j.ins.length + "/7")}${fila("Tiradas", j => j.tiradas)}${fila("Preguntas", (_, c) => c.total)}${fila("Aciertos", (_, c) => c.ok)}${fila("Errores", (_, c) => c.ko)}${fila("Precisión", (_, c) => c.pct + " %")}${fila("Mejor racha", j => j.mejor)}${P.puntos ? fila("Puntos ganados", j => "+" + j.mas) + fila("Puntos perdidos", j => "−" + j.menos) + fila("Total de puntos", j => j.mas - j.menos) : ""}
    <tr class="sep"><td colspan="${P.J.length + 1}"><span>Aciertos y errores por categoría</span></td></tr>${CATEGORIAS.map(c => fila(`<i style="--c:${Db.color(c)}">${Db.icono(c, 13)}</i><span>${Db.nombre(c)}</span>`, (_, q) => `<span class="ok">${q.cat[c][0]}</span> / <span class="ko">${q.cat[c][1]}</span>`)).join("")}</tbody></table></div>
    <p class="tr-info"><span><span>Tiempo de juego</span> <b><span data-noi18n>${min}</span> <span>min</span></b></span>${P.puntos ? "<span>Los puntos son de esta partida: de momento no cambian tu nivel.</span>" : ""}</p>
    <div id="trrep"></div>`;
    foco(pan.querySelector("h2"));
    const falladas = [...new Set(P.hist.filter(h => !h.ok).map(h => h.id))], sal = $("#trrep"), bt = $("#trgt");
    bt.disabled = !falladas.length; bt.onclick = () => { falladas.forEach(id => Datos.guardar(id, true)); bt.textContent = T("Preguntas guardadas"); bt.disabled = true; activaRepaso(); };
    let ver = null; const activaRepaso = async () => {
      if (!ver) return; const L = (await Promise.all(P.hist.filter(h => ver === "todo" || !h.ok).map(async h => ({q: await Banco.buscar(h.id).catch(() => null), k: h.k})))).filter(x => x.q); if (!sal.isConnected) return;
      sal.innerHTML = L.length ? repaso(L, X) : '<p class="qe-sub">No has fallado ninguna pregunta.</p>'; activaGuardar(sal);
    };
    pan.querySelectorAll("[data-re]").forEach(b => { b.onclick = async () => { ver = b.dataset.re; pan.querySelectorAll("[data-re]").forEach(x => x.classList.toggle("on", x === b)); await activaRepaso(); llevaA(sal, "start"); }; });
    $("#trot").onclick = () => { pon(EN_CURSO, Reglas.nueva({jugadores: P.J.slice().sort((a, b) => a.color - b.color), epocas: P.epocas, civs: P.civs, puntos: !!P.puntos})); jugar(X); };
  }
  $(".tr-ay").onclick = () => ventana(`<h2>Cómo se juega</h2>${como()}`);
  // otra pestaña con la misma partida: se sigue desde lo último guardado
  const otra = e => { if (!vive()) { removeEventListener("storage", otra); return; } if (e.key !== EN_CURSO && e.key !== null) return; const n = Datos.partida(); if (!n) { location.replace(RUTA); return; } P = n; ocupado = false; marca = Date.now(); pinta(); };
  addEventListener("storage", otra);
  Banco.preparar(filtros); pinta(); if (movil() && P.q) setTimeout(() => { if (vive()) llevaA(pan); }, 300);
}

/* tarjeta de la portada de Juegos */
function portada(X, el) {
  Db.usar(X.ENCD); el.insertAdjacentHTML("afterbegin", Db.tablero());
  Db.fichas(el.querySelector("svg"), {t: 0, fase: "fin", J: [{f: "aguila", color: 0, pos: "a7"}, {f: "ancla", color: 1, pos: "p41"}, {f: "caballo", color: 5, pos: "a28"}]});
  const R = Datos.leer().res, V = Datos.partida();
  el.parentNode.querySelector(".jgc-st").innerHTML = `<span>Partidas <b data-noi18n>${R.n || 0}</b></span><span>Aciertos <b data-noi18n>${R.ok || 0}</b></span>${V && V.fase !== "fin" ? "<span><b>Tienes una partida en curso</b></span>" : ""}`;
}
Object.assign(window.Trivial, {pagina, portada, limpiar, unir, borrar() { quita(EN_CURSO); quita(CONF); }});
})();
