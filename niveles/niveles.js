/* Niveles, rangos y experiencia (puntos 20 a 25 y 29 del plan). Cómo funciona y qué falta: niveles/LEEME.md.
   Sin cuentas todavía: todo está en este navegador, así que es orientativo. Cuando haya servidor, será él quien decida cada
   movimiento; aquí solo habría que cambiar Datos y aplicar(). El rango 101, Imperator Supremus, lo da el servidor: cuenta/cuenta.js llama a Niveles.fundador(escudo). */
(function () {
"use strict";
const T = s => window.i18nT ? window.i18nT(s) : s;
const esObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const num = (x, a, b) => typeof x === "number" && isFinite(x) ? Math.min(b, Math.max(a, x)) : null;
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const n = v => v.toLocaleString(document.documentElement.lang || "es", {useGrouping: "always"}).replace("-", "−");
const signo = v => (v > 0 ? "+" : "") + n(v);

/* ---------- Reglas del plan ---------- */
const CATEG = {piedra: ["Piedra", "#A9B1BB"], bronce: ["Bronce", "#D9935A"], plata: ["Plata", "#D3DBE6"], oro: ["Oro", "#F5C451"], turquesa: ["Turquesa", "#35CFCB"], zafiro: ["Zafiro", "#6C98FF"], esmeralda: ["Esmeralda", "#3FCB8E"], amatista: ["Amatista", "#B48AFF"], rubi: ["Rubí", "#FF6B80"], diamante: ["Diamante", "#A6DEFF"]};
const RANGOS = Object.entries({
  piedra: [["Plebeyo", 0], ["Campesino", 25], ["Peregrino", 50], ["Pescador", 75], ["Colono", 100], ["Leñador", 145], ["Constructor", 195], ["Minero", 245], ["Aprendiz", 295], ["Ciudadano", 370]],
  bronce: [["Alfarero", 440], ["Tejedor", 520], ["Herrero", 590], ["Artesano", 690], ["Orfebre", 790], ["Escriba", 880], ["Mercader", 980], ["Navegante", 1100], ["Explorador", 1230], ["Patricio", 1350]],
  plata: [["Recluta", 1470], ["Escudero", 1600], ["Arquero", 1750], ["Lancero", 1950], ["Guerrero", 2150], ["Legionario", 2400], ["Hoplita", 2650], ["Jinete", 2900], ["Caballero", 3200], ["Abanderado", 3550]],
  oro: [["Centurión", 3900], ["Capitán", 4250], ["Prefecto", 4650], ["Tribuno", 5100], ["Legado", 5550], ["Almirante", 6000], ["General", 6500], ["Estratego", 7100], ["Mariscal", 7750], ["Condestable", 8600]],
  turquesa: [["Hidalgo", 9600], ["Alcaide", 10700], ["Señor feudal", 12000], ["Barón", 13200], ["Vizconde", 14400], ["Conde", 15800], ["Paladín", 17300], ["Gran Conde", 19100], ["Señor de la Frontera", 21000], ["Marqués", 23100]],
  zafiro: [["Dux", 25500], ["Duque", 27500], ["Archiduque", 30000], ["Gran Duque", 33000], ["Gran Maestre", 35500], ["Heredero del Trono", 38500], ["Señor de los Mares", 41500], ["Príncipe", 44500], ["Gran Príncipe", 48000], ["Regente", 51500]],
  esmeralda: [["Magistrado", 55500], ["Tesorero Imperial", 59500], ["Gran Arquitecto", 64000], ["Arconte", 69000], ["Guardián de Esparta", 74000], ["Pretor", 79000], ["Senador", 84500], ["Censor", 90000], ["Cónsul", 96000], ["Procónsul", 102500]],
  amatista: [["Gobernador", 109500], ["Señor del Nilo", 117000], ["Patriarca", 126000], ["Virrey", 134000], ["Sátrapa", 143000], ["Pachá", 152000], ["Emir", 162000], ["Visir", 172000], ["Gran Visir", 183000], ["Shogun", 195000]],
  rubi: [["Rajá", 209000], ["Maharajá", 223000], ["Rey de Sumer", 238000], ["León de Judá", 253000], ["Sultán", 270000], ["Kan", 288000], ["Gran Tlatoani", 308000], ["Faraón", 328000], ["Monarca", 350000], ["Gran Kan", 373000]],
  diamante: [["Hijo del Sol", 397000], ["Rey del Universo", 423000], ["Rey de Reyes", 465000], ["Señor de Bizancio", 505000], ["Zar", 565000], ["Káiser", 630000], ["Hijo del Cielo", 715000], ["Emperador", 800000], ["César", 900000], ["Augusto", 1000000]]
}).flatMap(([cat, L]) => L.map(([nombre, xp]) => ({nombre, cat, xp}))).map((r, i) => ({nivel: i + 1, ...r}));
const XP = {general: 25, especializado: 35, civilizacion: 500, perfecta: 25, minPerfecta: 10,
  dif: {1: [2, -1], 2: [5, -3], 3: [10, -5]}, campana: {teniente: [50, 13], capitan: [100, 25], coronel: [200, 50], general: [400, 100]}};
const DIA = 864e5, REPE = 7 * DIA;   // un mismo acierto no vuelve a sumar hasta pasados 7 días
const PPM = 400, LEIDO = .9;         // palabras por minuto como máximo, y parte del texto que hay que recorrer
const ABANDONO = 30 * 6e4;           // una partida sin moverse este tiempo se da por dejada
const nivelDe = xp => { let i = 0; while (i + 1 < RANGOS.length && xp >= RANGOS[i + 1].xp) i++; return RANGOS[i]; };

/* El fundador: puntos infinitos y rango 101. Solo cambia lo que se ve; su experiencia de verdad se sigue guardando igual. El escudo no está en este repositorio */
const SUP = 101; let FUND = null; const SUPREMO = ["Rango supremo", "#E2B659"];
const fundador = escudo => { FUND = escudo === null ? null : {nivel: SUP, nombre: "Imperator Supremus", cat: "supremo", xp: Infinity, escudo}; };
const puntos = xp => FUND ? "∞" : n(xp);

/* ---------- Guardado ---------- */
/* {v, xp, vis: último nivel celebrado, u: {recompensa única: [xp, fecha]}, h: [[clave, xp, fecha, tipo, detalle]] (los últimos),
   q: {pregunta: fecha del último acierto que sumó}, p: {partida sin cerrar}, sin: 1 si no quiere animaciones}
   El nivel no se guarda: sale de xp, que nunca baja del mínimo del rango. Así no puede haber un escudo que no corresponda. */
const K = "historia-xp", KL = "historia-xp-lectura", MAX_H = 300, CLAVE = /^[a-z0-9][a-z0-9:-]{0,159}$/i, TIPOS = ["doc", "civ", "juego", "etapa", "campana", "perfecta", "semana"];
const vacio = () => ({v: 1, xp: 0, vis: 1, u: {}, h: [], q: {}, p: {}});
function limpiar(d) {
  const r = vacio(), ahora = Date.now(); if (!esObj(d)) return r;
  r.xp = Math.round(num(d.xp, 0, 1e7) || 0); r.vis = Math.round(num(d.vis, 1, RANGOS.length) || 1); if (d.sin) r.sin = 1;
  if (esObj(d.u)) Object.entries(d.u).slice(0, 5e4).forEach(([k, v]) => { if (CLAVE.test(k) && Array.isArray(v) && num(v[0], 0, 500) !== null && num(v[1], 0, ahora) !== null) r.u[k] = [Math.round(num(v[0], 0, 500)), num(v[1], 0, ahora)]; });
  if (Array.isArray(d.h)) d.h.slice(-MAX_H).forEach(m => { if (Array.isArray(m) && CLAVE.test(m[0]) && num(m[1], -1e5, 1e5) !== null && num(m[2], 0, ahora) !== null && TIPOS.includes(m[3])) r.h.push([m[0], Math.round(num(m[1], -1e5, 1e5)), num(m[2], 0, ahora), m[3], String(m[4] || "").slice(0, 120)]); });
  if (esObj(d.q)) Object.entries(d.q).forEach(([k, t]) => { if (CLAVE.test(k) && num(t, 0, ahora) !== null && ahora - t < REPE) r.q[k] = t; });
  if (esObj(d.p)) Object.entries(d.p).slice(0, 20).forEach(([k, x]) => { if (CLAVE.test(k) && esObj(x) && Array.isArray(x.r)) r.p[k] = {t: num(x.t, 0, ahora) || 0, v: String(x.v || "").slice(0, 40), r: x.r.filter(a => Array.isArray(a) && CLAVE.test(a[0]) && XP.dif[a[1]]).slice(0, 2000).map(a => [a[0], a[1], a[2] ? 1 : 0])}; });
  return r;
}
let memoria = null;                  // si el navegador no deja guardar, cuenta mientras la página siga abierta
const Datos = {
  leer() { if (memoria) return memoria; try { return limpiar(JSON.parse(localStorage.getItem(K))); } catch (_) { return vacio(); } },
  poner(d) { try { localStorage.setItem(K, JSON.stringify(d)); memoria = null; } catch (_) { memoria = d; } },
};
/* une dos copias sin repetir nada: manda la de más experiencia y se le suman las recompensas únicas que solo tenga la otra */
function unir(a, b) {
  a = limpiar(a); b = limpiar(b); const [A, B] = a.xp >= b.xp ? [a, b] : [b, a];
  Object.entries(B.u).forEach(([k, v]) => { if (!A.u[k]) { A.u[k] = v; A.xp += v[0]; } });
  const ya = new Set(A.h.map(m => m[0])); A.h = [...A.h, ...B.h.filter(m => !ya.has(m[0]) && A.u[m[0]])].sort((x, y) => x[2] - y[2]).slice(-MAX_H);
  Object.entries(B.q).forEach(([k, t]) => { A.q[k] = Math.max(A.q[k] || 0, t); });
  A.p = a.p; A.vis = nivelDe(A.xp).nivel; if (a.sin) A.sin = 1; else delete A.sin; return A;
}

/* lo que se acaba de hacer, para los logros y los objetivos semanales (logros/logros.js). Va como evento: un fallo suyo no corta una partida */
const avisar = detail => dispatchEvent(new CustomEvent("historia:hecho", {detail}));

/* Todo movimiento pasa por aquí. «clave» identifica su origen: la misma clave nunca suma dos veces.
   f(d) puede cambiar algo más en el mismo guardado. Devuelve lo aplicado o null si ya estaba. */
function aplicar(clave, xp, tipo, detalle, unica, f, info) {
  const d = Datos.leer(); if (d.u[clave] || d.h.some(m => m[0] === clave)) return null;
  const antes = d.xp, suelo = nivelDe(antes).xp, ahora = Date.now();
  d.xp = Math.max(suelo, antes + xp); const dado = d.xp - antes;
  if (f) f(d);
  if (unica) d.u[clave] = [dado, ahora];
  d.h.push([clave, dado, ahora, tipo, detalle || ""]); d.h = d.h.slice(-MAX_H);
  Datos.poner(d); setTimeout(ascenso, 700); avisar({tipo, detalle, ...info});
  return {dado, pedido: xp, xp: d.xp};
}

/* ---------- Preguntas: juegos en modo Puntuación y etapas de Campaña ---------- */
const repe = (d, k) => Date.now() - (d.q[k] || 0) < REPE;
/* r: [[pregunta, dificultad 1-3, acierto]] */
function cuenta(d, r) {
  const c = {ok: 0, ko: 0, rep: 0, xp: 0, dificiles: 0, nuevas: []}, ya = new Set();
  r.forEach(([k, dif, ok]) => {
    const [si, no] = XP.dif[dif];
    if (!ok) { c.ko++; c.xp += no; } else { c.ok++; if (repe(d, k) || ya.has(k)) c.rep++; else { ya.add(k); c.nuevas.push(k); c.xp += si; if (dif === 3) c.dificiles++; } }
  });
  return c;
}
function preguntas(clave, r, tipo, detalle, entera, info) {
  const c = cuenta(Datos.leer(), r); if (!r.length) return null;
  c.perfecta = !!entera && !c.ko && c.nuevas.length >= XP.minPerfecta ? XP.perfecta : 0;
  const a = aplicar(clave, c.xp + c.perfecta, tipo, detalle, false, d => { c.nuevas.forEach(k => { d.q[k] = Date.now(); }); delete d.p[clave]; }, {nuevas: c.nuevas.length, dificiles: c.dificiles, entera: !!entera, perfecta: !!c.perfecta, ...info});
  return a && {...c, ...a};
}
/* partida de un juego: lo respondido se guarda al momento, así que salir o recargar no evita las penalizaciones */
let viva = null;
const yo = (() => { try { let i = sessionStorage.getItem("historia-ventana"); if (!i) sessionStorage.setItem("historia-ventana", i = Math.random().toString(36).slice(2)); return i; } catch (_) { return "x"; } })();
function partida(juego) {
  if (viva) viva.fin(false);
  const id = `juego:${juego}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, r = [], hash = location.hash;
  const P = {
    hash,
    repetida: k => repe(Datos.leer(), `${juego}:${k}`),
    responde(k, dif, ok) { r.push([`${juego}:${k}`, Math.min(3, dif), ok ? 1 : 0]); const d = Datos.leer(); d.p[id] = {t: Date.now(), v: yo, r}; Datos.poner(d); },
    fin(entera) { if (viva === P) viva = null; const x = preguntas(id, r, "juego", juego, entera); if (x && !entera) aviso(x.dado, "Partida sin terminar"); return x; },
  };
  return viva = P;
}
function cerrarSueltas() {
  const d = Datos.leer(), ahora = Date.now();
  Object.entries(d.p).forEach(([id, x]) => { if (x.v === yo || ahora - x.t > ABANDONO) { const r = preguntas(id, x.r, "juego", id.split(":")[1], false); if (r) aviso(r.dado, "Partida sin terminar"); else { const e = Datos.leer(); delete e.p[id]; Datos.poner(e); } } });
}
addEventListener("hashchange", () => { if (viva && location.hash !== viva.hash) viva.fin(false); });

/* c: campaña; A: partida; q y r: preguntas de la ronda y aciertos; bien: respuesta correcta de cada una */
function etapa(c, A, q, r, bien) {
  return preguntas(`etapa:${c.id}:${A.t}:${A.int}`, r.map((ok, i) => { const m = /^crono:([pu]):/.exec(q[i].i); return [`c:${c.id}:${m ? `crono:${m[1]}:${bien[i]}` : q[i].i}`, A.d, ok]; }), "etapa", c.corto || c.titulo, false,
    {batalla: r.length === window.Campana.PREGUNTAS && r.filter(Boolean).length >= window.Campana.MINIMO ? `${c.id}:${A.e}` : ""});
}
function campana(c, perfecta) {
  const [base, extra] = XP.campana[c.cat], a = aplicar(`campana:${c.id}`, base, "campana", c.corto || c.titulo, true), b = perfecta && aplicar(`campana:${c.id}:perfecta`, extra, "perfecta", c.corto || c.titulo, true);
  avisar({tipo: "ganada", detalle: c.id});   // también las veces siguientes, que ya no dan premio
  return {base: a ? a.dado : 0, extra: b ? b.dado : 0};
}

/* ---------- Lectura ---------- */
const leidos = () => { const u = Datos.leer().u; return id => !!u["doc:" + id]; };
const Lecturas = {
  leer() { try { return limpiarLect(JSON.parse(localStorage.getItem(KL))); } catch (_) { return {}; } },
  poner(d) { try { localStorage.setItem(KL, JSON.stringify(d)); } catch (_) {} },
};
const limpiarLect = d => { const r = {}; if (esObj(d)) Object.entries(d).forEach(([k, s]) => { if (/^[a-z0-9][a-z0-9-]{0,119}$/.test(k) && typeof s === "string" && s.length < 2e4 && /^([0-9a-z]{4})*$/.test(s)) r[k] = s; }); return r; };
const trozos = s => s.match(/.{4}/g) || [];
const unirLect = (a, b) => { const r = limpiarLect(a); Object.entries(limpiarLect(b)).forEach(([k, s]) => { r[k] = [...new Set([...trozos(r[k] || ""), ...trozos(s)])].join(""); }); return r; };
const huella = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36).padStart(7, "0").slice(-4); };
const BLO = "p,li,tr,dt,dd,h2,h3,h4,blockquote", FUERA = /^(\d+(\.\d+)* )?(Glosario|Relacionados|Documentos relacionados|Fuentes|Bibliograf.*)$/i;
/* El texto se divide en párrafos. Cada segundo con la página a la vista «lee» como mucho PPM/60 palabras de lo que se ve, de arriba abajo:
   bajar deprisa hasta el final no cuenta. No puede saber si alguien ha entendido el texto, solo si ha tenido tiempo de leerlo. */
function bloques(body) {
  const L = []; let fuera = false;
  body.querySelectorAll(BLO).forEach(e => {
    if (e.tagName === "H2") fuera = FUERA.test(e.textContent.trim());
    if (fuera || e.closest("details,figure,svg,[hidden]") || e.querySelector(BLO)) return;
    const t = e.textContent.trim().replace(/\s+/g, " "), w = t ? t.split(" ").length : 0; if (w) L.push({e, w, c: 0, k: huella(t)});
  });
  return L;
}
let CIV = null;
const civs = () => CIV || (CIV = fetch("niveles/civilizaciones.json", {cache: "no-cache"}).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { CIV = null; return {}; }));
/* documentos publicados de una civilización; sin lista propia se usan los relacionados, y entonces no hay premio por completarla */
const docsDe = (x, lista, byId) => [...new Set([x.id, ...(lista[x.id] || x.r || [])])].filter(id => byId[id] && byId[id].s === 2);
async function revisarCiv(byId) {
  const L = await civs(), leido = leidos();
  Object.keys(L).forEach(id => {
    const x = byId[id]; if (!x || x.s !== 2 || !docsDe(x, L, byId).every(leido)) return;
    const a = aplicar("civ:" + id, XP.civilizacion, "civ", id, true); if (a) aviso(a.dado, "Civilización completada");
  });
}
let reloj = 0;
function lectura(it, body, byId, tipo = "general") {
  clearInterval(reloj);
  const B = bloques(body), total = B.reduce((a, b) => a + b.w, 0), premio = XP[tipo]; if (!total) return;
  const pie = document.createElement("div"); pie.className = "nv-le"; body.after(pie);
  const hecho = () => { pie.innerHTML = `<span class="nv-ok">✓</span><span>Documento leído</span><b data-noi18n>+${premio} XP</b>`; };
  if (leidos()(it.id)) { hecho(); revisarCiv(byId); return; }
  pie.innerHTML = `<span>Leído</span><b data-noi18n></b><div class="bar" aria-hidden="true"><i></i></div><span class="nv-pr"><span>Al terminarlo:</span> <b data-noi18n>+${premio} XP</b></span><button type="button" hidden>Ir a lo que falta</button>`;
  const [pc] = pie.querySelectorAll("b"), barra = pie.querySelector("i"), bot = pie.querySelector("button");
  const ya = new Set(trozos(Lecturas.leer()[it.id] || "")); B.forEach(b => { if (ya.has(b.k)) b.c = b.w; });
  const ve = new Set(), de = new Map(B.map(b => [b.e, b]));
  const io = new IntersectionObserver(L => L.forEach(x => { const b = de.get(x.target), alto = x.rootBounds ? x.rootBounds.height : innerHeight; x.isIntersecting && (x.intersectionRatio >= .5 || x.intersectionRect.height > alto * .25) ? ve.add(b) : ve.delete(b); }), {threshold: [0, .1, .25, .5, .75]});
  B.forEach(b => io.observe(b.e));
  let falta = null, t = performance.now();
  const pinta = () => {
    const p = B.reduce((a, b) => a + (b.c >= b.w ? b.w : 0), 0) / total, v = Math.min(100, Math.floor(p / LEIDO * 100));
    pc.textContent = v + "\u00a0%"; barra.style.width = v + "%";
    const pri = B.find(b => b.c < b.w && b.w > 7); falta = pri && pri.e.getBoundingClientRect().bottom < window.Lector.linea(body) ? pri : null; bot.hidden = !falta;
    return p;
  };
  bot.onclick = () => { if (falta) window.Lector.ir(falta.e); };
  const paso = () => {
    if (!body.isConnected) { clearInterval(reloj); io.disconnect(); return; }
    const a = performance.now(), dt = Math.min(2, (a - t) / 1000); t = a;
    if (document.visibilityState !== "visible" || document.querySelector("dialog[open]")) return;
    let g = dt * PPM / 60, nuevo = false;
    for (const b of B) { if (g <= 0) break; if (b.c >= b.w || !ve.has(b)) continue; const x = Math.min(g, b.w - b.c); b.c += x; g -= x; if (b.c >= b.w - 1e-6) { b.c = b.w; ya.add(b.k); nuevo = true; } }
    if (nuevo) { const L = Lecturas.leer(); L[it.id] = [...new Set([...trozos(L[it.id] || ""), ...ya])].join(""); Lecturas.poner(L); }
    if (pinta() < LEIDO) return;
    clearInterval(reloj); io.disconnect();
    const r = aplicar("doc:" + it.id, premio, "doc", it.id, true); if (r) aviso(r.dado, "Documento leído");
    const L = Lecturas.leer(); delete L[it.id]; Lecturas.poner(L); hecho(); revisarCiv(byId);
  };
  pinta(); reloj = setInterval(paso, 1000);
}

/* ---------- Piezas ---------- */
const escudo = (nivel, px, clase = "") => { if (nivel === SUP) return FUND && FUND.escudo ? `<img class="nv-es ${clase}" src="${FUND.escudo}" width="${px}" height="${px}" alt="" decoding="async">` : ""; const t = px > 256 ? 512 : px > 128 ? 256 : 128; return `<img class="nv-es ${clase}" src="niveles/escudos/${t}/${nivel}.webp"${t < 512 ? ` srcset="niveles/escudos/${t}/${nivel}.webp 1x, niveles/escudos/${t * 2}/${nivel}.webp 2x"` : ""} loading="lazy" width="${px}" height="${px}" alt="" decoding="async">`; };
const deCat = r => r.cat === "supremo" ? SUPREMO : CATEG[r.cat], col = r => deCat(r)[1];
function avance(xp) {
  if (FUND) return {r: FUND, s: null, barra: '<div class="nv-b" aria-hidden="true"><i style="width:100%"></i></div>', texto: "<span>El rango más alto de AETERNUM. Solo lo tienes tú.</span>"};
  const r = nivelDe(xp), s = RANGOS[r.nivel], p = s ? (xp - r.xp) / (s.xp - r.xp) * 100 : 100;
  return {r, s, barra: `<div class="nv-b" role="progressbar" aria-label="${s ? "Progreso hacia el siguiente rango" : "Rango máximo alcanzado"}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(p)}"><i style="width:${p}%"></i></div>`,
    texto: s ? `<span>Faltan</span> <b data-noi18n>${n(s.xp - xp)} XP</b> <span>para el siguiente rango:</span> <b>${s.nombre}</b>` : "<span>Has alcanzado el rango más alto.</span>"};
}
function tarjeta() {
  const {xp} = Datos.leer(), {r, barra, texto} = avance(xp);
  return `<div class="nv-t" style="--k:${col(r)}">${escudo(r.nivel, 128)}<div><p class="nv-k"><span>Nivel</span> <span data-noi18n>${r.nivel}</span> · <span>${deCat(r)[0]}</span></p><h2>${r.nombre}</h2><p class="nv-x"><b data-noi18n>${puntos(xp)} XP</b></p>${barra}<p class="nv-f">${texto}</p></div></div>`;
}
/* resultado de una partida o etapa: lo ganado, por qué, y el escudo actual */
function resultado(x) {
  if (!x) return "";
  const {xp} = Datos.leer(), {r, barra, texto} = avance(xp), L = [];
  if (x.rep) L.push(`<li><span data-noi18n>${x.rep}</span> <span>${x.rep === 1 ? "acierto repetido no suma: ya te dio experiencia hace menos de 7 días" : "aciertos repetidos no suman: ya te dieron experiencia hace menos de 7 días"}</span></li>`);
  if (x.perfecta) L.push(`<li><span>Partida perfecta</span> <b data-noi18n>+${x.perfecta} XP</b></li>`);
  if (x.pedido < 0 && x.dado > x.pedido) L.push("<li><span>Nunca bajas del mínimo de tu rango.</span></li>");
  return `<div class="nv-r" style="--k:${col(r)}">${escudo(r.nivel, 72)}<div><p><span>Experiencia de esta partida:</span> <b class="${x.dado < 0 ? "no" : "si"}" data-noi18n>${signo(x.dado)} XP</b></p>${L.length ? `<ul>${L.join("")}</ul>` : ""}<p class="nv-k"><span>Nivel</span> <span data-noi18n>${r.nivel}</span> · <span>${r.nombre}</span></p>${barra}<p class="nv-f">${texto}</p></div></div>`;
}
const premioCampana = p => p && p.base + p.extra ? `<ul class="nv-p">${p.base ? `<li><span>Campaña ganada por primera vez</span> <b data-noi18n>+${p.base} XP</b></li>` : ""}${p.extra ? `<li><span>Sin ninguna retirada</span> <b data-noi18n>+${p.extra} XP</b></li>` : ""}</ul>` : "";

/* avisos pequeños */
let caja = null;
/* dibujo: en vez de la experiencia, la insignia de un logro */
function aviso(xp, motivo, dibujo) {
  if (!document.body) return; if (!caja) { caja = document.createElement("div"); caja.className = "nv-av"; caja.setAttribute("role", "status"); document.body.append(caja); }
  const a = document.createElement("div"); a.innerHTML = `${dibujo || `<b class="${xp < 0 ? "no" : ""}" data-noi18n>${signo(xp)} XP</b>`}<span>${motivo}</span>`; caja.append(a); setTimeout(() => a.remove(), 6000);
}

/* ---------- Ascenso ---------- */
let dlg = null, espera = 0;
const quieto = () => !!Datos.leer().sin || matchMedia("(prefers-reduced-motion:reduce)").matches;
function ascenso() {
  if (FUND) return;
  const d = Datos.leer(), r = nivelDe(d.xp); if (r.nivel <= d.vis || dlg && dlg.open) return;
  if (viva || document.querySelector("dialog[open],.cp.jug")) { clearTimeout(espera); espera = setTimeout(ascenso, 1500); return; }   // no interrumpe una partida ni tapa otra ventana
  const a = RANGOS[d.vis - 1], cambia = a.cat !== r.cat; d.vis = r.nivel; Datos.poner(d);
  if (!dlg) { dlg = document.createElement("dialog"); dlg.className = "nv-as"; dlg.setAttribute("aria-labelledby", "nvast"); document.body.append(dlg); dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-cerrar]")) dlg.close(); }); dlg.addEventListener("close", () => { dlg.innerHTML = ""; ascenso(); }); }
  dlg.className = "nv-as" + (quieto() ? " quieto" : "") + (cambia ? " nv-gran" : ""); dlg.style.setProperty("--a", col(a)); dlg.style.setProperty("--k", col(r));
  dlg.innerHTML = `<div class="nv-esc" aria-hidden="true"><i class="ra"></i><i class="ar"></i>${cambia ? [...Array(18)].map((_, i) => `<i class="ch" style="--g:${i * 20}deg;--d:${(i % 3) * .09}s"></i>`).join("") : ""}${escudo(a.nivel, 260, "an")}${escudo(r.nivel, 260, "nu")}</div>
  <div class="nv-tx"><p class="nv-k">${cambia ? `<span>Nueva categoría:</span> <b>${CATEG[r.cat][0]}</b>` : "<span>Has subido de nivel</span>"}</p><h2 id="nvast">${r.nombre}</h2><p><span>Nivel</span> <b data-noi18n>${r.nivel}</b></p><p class="nv-de"><span>Antes:</span> <span>${a.nombre}</span></p><div class="nv-bo"><button type="button" class="btn" data-cerrar>Continuar</button><a class="btn ghost" href="#lotuyo/nivel" data-cerrar>Ver mis rangos</a></div></div>`;
  dlg.showModal(); dlg.querySelector("button").focus({preventScroll: true});
}

/* ---------- Página (#lotuyo/nivel) ---------- */
const MOTIVO = {doc: "Documento leído", civ: "Civilización completada", juego: "Partida en modo Puntuación", etapa: "Etapa de campaña", campana: "Campaña ganada por primera vez", perfecta: "Campaña sin ninguna retirada", semana: "Objetivo semanal"};
function pagina(byId) {
  const d = Datos.leer(), r = FUND || nivelDe(d.xp), idioma = document.documentElement.lang || "es";
  const fila = (t, v) => `<tr><th scope="row">${t}</th>${v}</tr>`, uno = v => `<td colspan="2" data-noi18n>${v}</td>`;
  const que = m => m[3] === "doc" || m[3] === "civ" ? byId[m[4]] ? `<a href="#doc-${m[4]}">${esc(byId[m[4]].t)}</a>` : "" : m[3] === "juego" ? "<span>¿Quién es?</span>" : m[3] === "semana" ? `<span>${esc(m[4])}</span>` : `<span data-noi18n>${esc(m[4])}</span>`;
  return `${window.Olimpo.html()}
  <details class="nv-todos"><summary>Ver todos los rangos en una lista</summary><p class="bsub">Es una clasificación simbólica inspirada en distintas civilizaciones, no una equivalencia real entre cargos. Las insignias son diseños originales de AETERNUM.</p>
  ${Object.entries(CATEG).map(([k, [nom, c]]) => `<section class="nv-c" style="--k:${c}"><h3>${nom}</h3><ul>${RANGOS.filter(x => x.cat === k).map(x => { const si = x.nivel <= r.nivel; return `<li class="${si ? "si" : "no"}${x === r ? " ac" : ""}"${x === r ? ' aria-current="true"' : ""}>${escudo(x.nivel, 112)}<small><span>Nivel</span> <span data-noi18n>${x.nivel}</span></small><b>${x.nombre}</b><span data-noi18n>${n(x.xp)} XP</span><em>${x === r ? "Tu rango" : si ? "Conseguido" : "Pendiente"}</em></li>`; }).join("")}</ul></section>`).join("")}${FUND ? `<section class="nv-c" style="--k:${SUPREMO[1]}"><h3>${SUPREMO[0]}</h3><ul><li class="si ac" aria-current="true">${escudo(SUP, 112)}<small><span>Nivel</span> <span data-noi18n>${SUP}</span></small><b data-noi18n>${FUND.nombre}</b><span data-noi18n>∞ XP</span><em>Tu rango</em></li></ul></section>` : ""}</details>
  <h2 class="ty-h">Cómo se gana experiencia</h2><div class="nv-g"><table><caption>Lectura</caption><tbody>${fila("Leer un documento entero", uno(`+${XP.general} XP`))}${fila("Leer un documento de una enciclopedia especializada", uno(`+${XP.especializado} XP`))}${fila("Leer todos los documentos de una civilización", uno(`+${XP.civilizacion} XP`))}</tbody></table>
  <table><caption>Preguntas</caption><thead><tr><th scope="col">Dificultad</th><th scope="col">Acierto</th><th scope="col">Error</th></tr></thead><tbody>${[["Fácil", 1], ["Normal", 2], ["Difícil", 3]].map(([t, k]) => fila(t, XP.dif[k].map(v => `<td data-noi18n>${signo(v)} XP</td>`).join(""))).join("")}${fila("Partida perfecta", uno(`+${XP.perfecta} XP`))}</tbody></table>
  <table><caption>Campañas</caption><thead><tr><th scope="col">Categoría</th><th scope="col">Ganarla</th><th scope="col">Sin retiradas</th></tr></thead><tbody>${Object.entries(XP.campana).map(([k, [a, b]]) => fila(window.Campana.CATEGORIAS[k].n, `<td data-noi18n>+${a} XP</td><td data-noi18n>+${a + b} XP</td>`)).join("")}</tbody></table>
  <table><caption>Objetivos semanales</caption><tbody>${window.Logros.NIVELES.map(([t, v]) => fila(t, uno(`+${v} XP`))).join("")}${fila("Completar los cuatro", uno(`+${window.Logros.TODO} XP`))}</tbody></table></div>
  <ul class="nv-n"><li>Un documento cuenta como leído cuando has recorrido casi todo su texto con tiempo suficiente para leerlo. Abrirlo o bajar deprisa hasta el final no suma.</li><li>Cada documento, civilización y campaña da su recompensa una sola vez.</li><li>Un acierto que ya te dio experiencia no vuelve a sumar hasta pasados 7 días.</li><li>La partida perfecta pide al menos 10 preguntas, sin fallos y sin aciertos repetidos.</li><li>Puedes perder experiencia al fallar, pero nunca bajas de rango.</li><li>En «¿Quién es?», la dificultad es la de cada territorio, y los de nivel Experto cuentan como Difícil.</li></ul>
  <h2 class="ty-h">Últimos movimientos</h2>${d.h.length ? `<ol class="nv-m">${d.h.slice(-30).reverse().map(m => `<li><b class="${m[1] < 0 ? "no" : "si"}" data-noi18n>${signo(m[1])} XP</b><span><span>${MOTIVO[m[3]]}</span> · ${que(m)}</span><time data-noi18n>${esc(new Date(m[2]).toLocaleDateString(idioma, {day: "numeric", month: "short", year: "numeric"}))}</time></li>`).join("")}</ol>` : '<div class="favempty"><p>Todavía no has ganado experiencia. Lee un documento o juega una partida en modo Puntuación.</p></div>'}
  <h2 class="ty-h">Animaciones</h2><label class="nv-a"><input type="checkbox" id="nvan"${d.sin ? "" : " checked"}><span>Mostrar animaciones al subir de rango</span></label>
  <p class="bsub">${window.Cuenta.nota("Aún no hay cuentas: tu nivel y tu experiencia se guardan solo en este navegador.")}</p>`;
}
function activar(app) { const c = app.querySelector("#nvan"); if (c) c.onchange = () => { const d = Datos.leer(); if (c.checked) delete d.sin; else d.sin = 1; Datos.poner(d); }; }

const listo = () => { cerrarSueltas(); setTimeout(ascenso, 1500); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", listo); else listo();
window.Niveles = {fundador, RANGOS, XP, Datos, Lecturas, nivelDe, limpiar, unir, limpiarLect, unirLect, partida, etapa, campana, lectura, leidos, civs, docsDe, aplicar, aviso, tarjeta, resultado, premioCampana, pagina, activar, bloques,
  piezas: {CATEG, deCat, escudo, avance, n, quieto, fund: () => FUND}};
})();
