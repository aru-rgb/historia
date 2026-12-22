/* Logros e insignias, y objetivos semanales (puntos 27 y 28 del plan). Cómo funciona, cómo añadir y qué falta: logros/LEEME.md.
   Sin cuentas todavía: se guarda en este navegador, como la experiencia. Los logros no dan experiencia (pendiente de Adrià); los objetivos sí. */
(function () {
"use strict";
const T = s => window.i18nT ? window.i18nT(s) : s;
const esObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const HORA = 36e5, DIA = 24 * HORA;
/* frase con huecos: # es el número y @ un nombre. Se traduce entera y va en data-noi18n para que no se vuelva a traducir */
const frase = (t, n = "", x = "") => `<span data-noi18n>${esc(T(t)).replace("#", () => n).replace("@", () => esc(x))}</span>`;
const alAzar = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Guardado ---------- */
/* {l: {logro: fecha}, f: fechas de las partidas perfectas, s: semana en curso {s: lunes, o: 4 objetivos {k: tipo, n: cantidad, x: tema o campaña}, c: lo hecho, a: [tipos de la semana anterior]}}
   c: {d: documentos leídos, a: aciertos que sumaron, p: partidas, b: batallas superadas, g: campañas ganadas, f: partidas perfectas}
   Que un objetivo está cumplido no se guarda aquí: lo dice la recompensa única «semana:<lunes>:<1 a 4>» de la experiencia. */
const K = "historia-logros", LUNES = /^20\d\d-\d\d-\d\d$/, COSA = /^[a-z0-9][a-z0-9:-]{0,119}$/;
const nada = () => ({d: [], a: 0, p: 0, b: [], g: [], f: 0});
const ent = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
function limpiar(d) {
  const r = {v: 1, l: {}, f: [], s: null}, ahora = Date.now(), fecha = t => Number.isFinite(t) && t > 0 && t <= ahora; if (!esObj(d)) return r;
  if (esObj(d.l)) LOGROS.forEach(({id}) => { if (fecha(d.l[id])) r.l[id] = d.l[id]; });
  if (Array.isArray(d.f)) r.f = d.f.filter(fecha).slice(0, 100);
  const s = d.s;
  if (esObj(s) && LUNES.test(s.s) && Array.isArray(s.o) && s.o.length === 4 && s.o.every(o => esObj(o) && TIPOS[o.k] && ent(o.n, 1, 500) && (o.x === undefined || typeof o.x === "string" && COSA.test(o.x)))) {
    const c = nada(), e = esObj(s.c) ? s.c : {};
    ["d", "b", "g"].forEach(k => { if (Array.isArray(e[k])) c[k] = [...new Set(e[k].filter(x => typeof x === "string" && COSA.test(x)))].slice(0, 500); });
    ["a", "p", "f"].forEach(k => { if (ent(e[k], 0, 1e5)) c[k] = e[k]; });
    r.s = {s: s.s, o: s.o.map(({k, n, x}) => ({k, n, ...(x ? {x} : {})})), c, a: Array.isArray(s.a) ? s.a.filter(x => typeof x === "string" && COSA.test(x)).slice(0, 4) : []};
  }
  return r;
}
let memoria = null;                  // si el navegador no deja guardar, vale mientras la página siga abierta
const Datos = {
  leer() { if (memoria) return memoria; try { return limpiar(JSON.parse(localStorage.getItem(K))); } catch (_) { return limpiar(null); } },
  poner(d) { try { localStorage.setItem(K, JSON.stringify(d)); memoria = null; } catch (_) { memoria = d; } },
};
/* une dos copias: de cada logro queda la fecha más antigua, y si las dos son de la misma semana se junta lo hecho */
function unir(a, b) {
  a = limpiar(a); b = limpiar(b); const cuanto = c => c.d.length + c.a + c.p + c.b.length + c.g.length + c.f;
  Object.entries(b.l).forEach(([id, t]) => { a.l[id] = Math.min(a.l[id] || Infinity, t); });
  a.f = [...new Set([...a.f, ...b.f])].sort((x, y) => x - y).slice(0, 100);
  if (a.s && b.s && a.s.s === b.s.s) {
    const x = a.s.c, y = b.s.c; const o = JSON.stringify; if (cuanto(y) > cuanto(x) || cuanto(y) === cuanto(x) && o(b.s.o) < o(a.s.o)) a.s.o = b.s.o;   // a igualdad, siempre los mismos en los dos dispositivos
    ["d", "b", "g"].forEach(k => { x[k] = [...new Set([...x[k], ...y[k]])]; }); ["a", "p", "f"].forEach(k => { x[k] = Math.max(x[k], y[k]); });
  } else if (b.s && (!a.s || b.s.s > a.s.s)) a.s = b.s;
  return a;
}

/* ---------- La semana: de lunes a lunes, a las 00:00 de Madrid ---------- */
const RELOJ = new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Madrid", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"});
const desfase = t => { const p = {}; RELOJ.formatToParts(t).forEach(x => { p[x.type] = +x.value; }); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
function semana(t = Date.now()) {
  const aqui = new Date(t + desfase(t)), lunes = Date.UTC(aqui.getUTCFullYear(), aqui.getUTCMonth(), aqui.getUTCDate()) - (aqui.getUTCDay() + 6) % 7 * DIA, sig = lunes + 7 * DIA;
  return {s: new Date(lunes).toISOString().slice(0, 10), fin: sig - desfase(sig - desfase(t))};   // el cambio de hora es en domingo: el desfase del lunes puede ser otro
}

/* ---------- Lo que hay ahora mismo en la web y lo que ya se ha hecho ---------- */
let W = null, I = [], CIV = {};       // W: {D, byId, CATS} del catálogo; I: campañas; CIV: documentos de cada civilización
const MESOPOTAMIA = ["sumer", "imperio-acadio", "asiria-antigua", "babilonia-de-hammurabi", "babilonia-casita", "imperio-medio-asirio", "imperio-neoasirio", "imperio-neobabilonico"];
function contexto() {
  const u = window.Niveles.Datos.leer().u, hay = W.D.items.filter(x => x.s === 2), ahora = Date.now();
  const ganadas = window.Campana.resultados().filter(x => x.g && I.some(c => c.id === x.id)), fecha = k => u[k] ? u[k][1] : ahora;
  return {
    u, hay, leido: id => !!u["doc:" + id], fecha, ganadas, cat: id => I.find(c => c.id === id).cat,
    leidos: Object.keys(u).filter(k => k.startsWith("doc:")).map(fecha),
    meso: MESOPOTAMIA.filter(id => CIV[id] && W.byId[id] && W.byId[id].s === 2).flatMap(id => window.Niveles.docsDe(W.byId[id], CIV, W.byId)),
  };
}

/* ---------- Logros ---------- */
/* v(c, d): fechas de lo que cuenta (tantas como avance). hay(c): cuánto existe ya en la web; si no llega a la meta, no se exige.
   clase: bronce, plata, oro o legendario; no tiene que ver con las categorías de los rangos. Para añadir uno: logros/LEEME.md */
const CLASES = {bronce: ["Bronce", ["#F6C79A", "#B9713A", "#6B3714"], "#4A2412"], plata: ["Plata", ["#FFFFFF", "#A9B6C8", "#566277"], "#1E3350"], oro: ["Oro", ["#FFF0B8", "#E2A829", "#80520B"], "#123D38"], legendario: ["Legendario", ["#FFF3CC", "#EBA93A", "#8E2F1C"], "#5A1030"]};
const LOGROS = [
  {id: "primeras-paginas", n: "Primeras páginas", x: "Toda biblioteca empieza por un documento.", r: "Leer un documento entero.", clase: "bronce", meta: 1, v: c => c.leidos, hay: c => c.hay.length},
  {id: "estudioso", n: "Estudioso", x: "Leer se ha convertido en costumbre.", r: "Leer 25 documentos.", clase: "plata", meta: 25, v: c => c.leidos, hay: c => c.hay.length},
  {id: "erudito", n: "Erudito", x: "Pocos han recorrido tanta historia.", r: "Leer 100 documentos.", clase: "oro", meta: 100, v: c => c.leidos, hay: c => c.hay.length, que: "documentos publicados"},
  {id: "mesopotamico", n: "Mesopotámico", x: "La tierra entre los dos ríos ya no tiene secretos para ti.", r: "Leer todos los documentos de las civilizaciones mesopotámicas disponibles.", clase: "oro", meta: c => Math.max(1, c.meso.length), v: c => c.meso.filter(c.leido).map(id => c.fecha("doc:" + id)), hay: c => c.meso.length},
  {id: "primera-conquista", n: "Primera conquista", x: "Tu estandarte ondea por primera vez.", r: "Completar una campaña.", clase: "bronce", meta: 1, v: c => c.ganadas.map(x => c.fecha("campana:" + x.id)), hay: () => I.length},
  {id: "invicto", n: "Invicto", x: "Ni un paso atrás de principio a fin.", r: "Completar una campaña sin retiradas.", clase: "plata", meta: 1, v: c => c.ganadas.filter(x => x.per).map(x => c.fecha(`campana:${x.id}:perfecta`)), hay: () => I.length},
  {id: "prueba-de-fuego", n: "Prueba de fuego", x: "Elegiste el camino más duro y llegaste al final.", r: "Completar una campaña en dificultad Difícil.", clase: "oro", meta: 1, v: c => c.ganadas.filter(x => x.d === 3).map(() => Date.now()), hay: () => I.length},
  {id: "veterano", n: "Veterano", x: "Has marchado con los ejércitos de todas las épocas.", r: "Completar 50 campañas diferentes.", clase: "legendario", meta: 50, v: c => c.ganadas.map(x => c.fecha("campana:" + x.id)), hay: () => I.length, que: "campañas publicadas"},
  {id: "gran-estratega", n: "Gran estratega", x: "Solo las guerras más largas están a tu altura.", r: "Completar 10 campañas diferentes de categoría Gran General.", clase: "legendario", meta: 10, v: c => c.ganadas.filter(x => c.cat(x.id) === "general").map(x => c.fecha("campana:" + x.id)), hay: () => I.filter(c => c.cat === "general").length, que: "campañas de Gran General publicadas"},
  {id: "sin-un-fallo", n: "Sin un fallo", x: "Diez de diez, y ninguna repetida.", r: "Terminar una partida perfecta.", clase: "plata", meta: 1, v: (c, d) => d.f, hay: () => 1},
  {id: "semana-redonda", n: "Semana redonda", x: "Cuatro propósitos, cuatro cumplidos.", r: "Completar los cuatro objetivos de una semana.", clase: "bronce", meta: 1, v: c => Object.keys(c.u).filter(k => /^semana:.*:todo$/.test(k)).map(c.fecha), hay: () => 1},
];
const meta = (L, c) => typeof L.meta === "function" ? L.meta(c) : L.meta;
function revisarLogros() {
  const d = Datos.leer(), c = contexto(), nuevos = [];
  LOGROS.forEach(L => { if (d.l[L.id]) return; const m = meta(L, c), F = L.v(c, d); if (F.length < m || L.hay(c) < m) return; d.l[L.id] = F.sort((a, b) => a - b)[m - 1]; nuevos.push(L); });
  if (!nuevos.length) return;
  Datos.poner(d); nuevos.forEach(L => window.Niveles.aviso(0, `<span>Logro desbloqueado</span><strong>${L.n}</strong>`, insignia(L, 54)));
}

/* ---------- Objetivos semanales ---------- */
const NIVELES = [["Fácil", 10], ["Normal", 25], ["Difícil", 50], ["Experto", 75]], TODO = 40, MIN_PARTIDA = 5;
const entra = (x, t) => { const [k, v] = t.split(/:(.*)/); return k === "c" ? x.c === v : k === "e" ? x.e === +v : (CIV[v] || []).includes(x.id) || x.id === v; };
const toca = (id, x) => !x || !!W.byId[id] && entra(W.byId[id], x);
const campanaDe = id => I.find(c => c.id === id);
/* v(c, x): avance con lo hecho en la semana. t(n, x): texto. q: aclaración. a(x, n): enlace para seguir */
const TIPOS = {
  leer: {v: (c, x) => c.d.filter(id => toca(id, x)).length, a: x => siguiente(x),
    t(n, x) { const [k, v] = (x || "").split(/:(.*)/);
      return !x ? n === 1 ? frase("Leer un documento") : frase("Leer # documentos", n) : k === "c" ? frase("Leer # documentos del apartado «@»", n, T(W.CATS[v].n)) : k === "e" ? frase("Leer # documentos de la época «@»", n, T(W.D.epochs[+v].n)) : frase("Leer # documentos sobre «@»", n, W.byId[v].t); },
    q: "Hay que leerlos enteros. Los que ya leíste no cuentan."},
  aciertos: {v: c => c.a, t: n => frase("Acertar # preguntas", n), q: "En «¿Quién es?» con Puntuación o en Campaña. Los aciertos repetidos en 7 días no cuentan.", a: () => ["#juegos", "<span>Ir a los juegos →</span>"]},
  partidas: {v: c => c.p, t: n => n === 1 ? frase("Terminar una partida de «¿Quién es?»") : frase("Terminar # partidas de «¿Quién es?»", n), q: "En modo Puntuación y con 5 aciertos nuevos o más en cada una.", a: () => ["#juegos/quienes", "<span>Jugar →</span>"]},
  batallas: {v: c => c.b.length, t: n => frase("Superar # batallas en Campaña", n), q: "Cada batalla cuenta una vez por semana.", a: () => ["#juegos/campana", "<span>Ir a Campaña →</span>"]},
  campana: {v: (c, x) => c.g.includes(x) ? 1 : 0, t: (n, x) => frase("Ganar la campaña «@»", 1, campanaDe(x).corto), q: "En la dificultad que quieras.", a: x => ["#juegos/campana/" + x, "<span>Ir a la campaña →</span>"]},
  perfecta: {v: c => c.f, t: () => frase("Conseguir una partida perfecta"), q: "Al menos 10 preguntas de «¿Quién es?» en modo Puntuación, sin fallos y sin aciertos repetidos.", a: () => ["#juegos/quienes", "<span>Jugar →</span>"]},
};
/* un documento por leer, para empezar con un clic. El general de una civilización es larguísimo: solo si no queda otro */
function siguiente(x) {
  const c = contexto(), L = c.hay.filter(i => !c.leido(i.id) && toca(i.id, x)), i = L.find(i => i.c !== "civ") || L[0];
  return i && ["#doc-" + i.id, `<span>Leer:</span> <span data-noi18n>${esc(i.t)}</span> →`];
}
/* un objetivo solo sigue valiendo si lo que pide existe: una campaña o una civilización se puede retirar */
const vale = ({k, x}) => k === "campana" ? !!campanaDe(x) : k !== "leer" || !x || (([t, v]) => t === "c" ? !!W.CATS[v] : t === "e" ? !!W.D.epochs[+v] : t === "v" && !!W.byId[v] && !!CIV[v])(x.split(/:(.*)/));

/* opciones posibles de cada dificultad, según lo que hay publicado y lo que queda por hacer */
function opciones(c) {
  const faltan = c.hay.filter(x => !c.leido(x.id)), N = [1, 3, 5, 8];
  // un tema solo interesa si no es ya casi todo lo que falta por leer
  const temas = [...Object.keys(W.CATS).map(k => "c:" + k), ...W.D.epochs.map((_, i) => "e:" + i), ...Object.keys(CIV).map(k => "v:" + k)].map(x => [x, faltan.filter(i => entra(i, x)).length]).filter(([, n]) => n && n < faltan.length * .8);
  const leer = i => [...(faltan.length >= N[i] ? [{k: "leer", n: N[i]}] : []), ...alAzar(temas.filter(([, n]) => i && n >= N[i] - 1)).slice(0, 2).map(([x]) => ({k: "leer", n: N[i] - 1, x}))];
  const camp = f => { const L = I.filter(f).map(y => { const g = c.ganadas.find(x => x.id === y.id); return [y.id, !g ? 0 : !g.per ? 1 : 2]; }), m = Math.min(...L.map(x => x[1])); return alAzar(L.filter(x => x[1] === m)).slice(0, 1).map(([x]) => ({k: "campana", n: 1, x})); };   // primero, una sin ganar
  const etapas = I.reduce((a, x) => a + x.n, 0), bat = n => etapas >= n ? [{k: "batallas", n}] : [], ac = n => [{k: "aciertos", n}];
  return [
    [...leer(0), ...ac(10), {k: "partidas", n: 1}],
    [...leer(1), ...ac(25), {k: "partidas", n: 3}, ...bat(2)],
    [...leer(2), ...ac(50), ...bat(5), ...camp(x => x.cat === "teniente")],
    [...leer(3), ...ac(100), {k: "perfecta", n: 1}, ...camp(x => x.cat !== "teniente")],
  ];
}
/* cuatro de tipos distintos; si queda algo por leer, uno al menos es de lectura; y a ser posible, no los de la semana pasada */
function sorteo(c, antes) {
  const O = opciones(c), lee = O.some(L => L.some(o => o.k === "leer"));
  const busca = (i, ya, evita) => {
    if (i === 4) return !lee || ya.some(o => o.k === "leer") ? ya : null;
    for (const k of alAzar([...new Set(O[i].map(o => o.k))])) { if (ya.some(o => o.k === k) || evita && antes[i] === k) continue; const r = busca(i + 1, [...ya, alAzar(O[i].filter(o => o.k === k))[0]], evita); if (r) return r; }
    return null;
  };
  return busca(0, [], true) || busca(0, [], false);
}
/* lo guardado, con la semana al día */
function alDia() {
  const d = Datos.leer(), {s} = semana();
  if (!d.s || d.s.s !== s || !d.s.o.every(vale)) { const misma = d.s && d.s.s === s, a = misma ? d.s.a : d.s ? d.s.o.map(o => o.k) : []; d.s = {s, o: sorteo(contexto(), a), c: misma ? d.s.c : nada(), a}; Datos.poner(d); }
  return d;
}
const clave = (s, i) => `semana:${s}:${i === 4 ? "todo" : i + 1}`;
function estado(d = alDia()) {
  const {u} = window.Niveles.Datos.leer(), {s, o, c} = d.s;
  const L = o.map((x, i) => { const hecho = !!u[clave(s, i)], v = hecho ? x.n : Math.min(x.n, TIPOS[x.k].v(c, x.x)); return {...x, v, hecho, dif: NIVELES[i][0], xp: NIVELES[i][1]}; });
  return {s, L, hechos: L.filter(x => x.hecho).length, todo: !!u[clave(s, 4)]};
}
function premiar() {
  const {s, L} = estado(), da = (i, xp, t, m) => { const a = window.Niveles.aplicar(clave(s, i), xp, "semana", t, true); if (a) window.Niveles.aviso(a.dado, m); };
  L.forEach((x, i) => { if (!x.hecho && x.v >= x.n) da(i, x.xp, x.dif, "Objetivo semanal cumplido"); });
  const e = estado(); if (e.hechos === 4 && !e.todo) da(4, TODO, "Completar los cuatro", "Los cuatro objetivos de la semana");
}

/* ---------- Lo que se va haciendo ---------- */
function anotar(h) {
  const d = alDia(), c = d.s.c, pon = (L, x) => { if (x && !L.includes(x)) L.push(x); };
  if (h.tipo === "doc") pon(c.d, h.detalle);
  if (h.tipo === "juego" || h.tipo === "etapa") c.a += h.nuevas;
  if (h.tipo === "juego" && h.entera && h.nuevas >= MIN_PARTIDA) c.p++;
  if (h.tipo === "etapa") pon(c.b, h.batalla);
  if (h.tipo === "ganada") pon(c.g, h.detalle);
  if (h.perfecta) { c.f++; d.f.push(Date.now()); }
  Datos.poner(d);
}
let cola = [];                        // lo ocurrido antes de tener el catálogo
function hecho(h) { if (h.tipo === "semana") return; if (cola) { cola.push(h); return; } anotar(h); premiar(); revisarLogros(); }
addEventListener("historia:hecho", e => hecho(e.detail));
let listo = null;
function iniciar(w) {
  return listo = Promise.all([window.Campana.indice().catch(() => []), window.Niveles.civs()]).then(([i, civ]) => {
    W = w; I = i; CIV = civ; const antes = cola; cola = null;
    antes.forEach(anotar); alDia(); premiar(); revisarLogros();
  });
}

/* ---------- Insignias: teselas hexagonales, para no confundirlas con los escudos de rango ni con las medallas de Campaña ---------- */
const hoja = (a, r, k) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="6.4" ry="2.9" transform="rotate(${(a * 180 / Math.PI + k * 62).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; };
const laurel = [...Array(6)].map((_, i) => { const a = (.4 - i * .16) * Math.PI; return hoja(a, 25 + i % 2 * 3, -1) + hoja(Math.PI - a, 25 + i % 2 * 3, 1); }).join("");
const espada = '<path d="M0-29l4 7V9h-8v-31z"/><rect x="-10" y="9" width="20" height="4" rx="1.5"/><rect x="-2" y="13" width="4" height="8"/><circle cy="24" r="3.6"/>';
/* .o: detalles en el color del esmalte; .t: lo mismo, en trazo */
const DIBUJO = {
  "primeras-paginas": '<path d="M0-13C-7-19-18-20-28-18V15c10-2 21-1 28 6 7-7 18-8 28-6v-33C18-20 7-19 0-13z"/><path class="t" d="M0-13v34M-22-9c6-1 11 0 16 3M-22-1c6-1 11 0 16 3M-22 7c6-1 11 0 16 3M22-9c-6-1-11 0-16 3M22-1c-6-1-11 0-16 3M22 7c-6-1-11 0-16 3"/>',
  estudioso: '<path d="M-17-20h34v40h-34z"/><rect x="-25" y="-27" width="50" height="10" rx="5"/><rect x="-25" y="17" width="50" height="10" rx="5"/><path class="t" d="M-11-10h22M-11-3h22M-11 4h22M-11 11h13M-17-22h34M-17 22h34"/>',
  erudito: '<path d="M-20-27l11 7c6-2 12-2 18 0l11-7c3 10 2 18 0 27C20 16 10 27 0 27S-20 16-20 0c-2-9-3-17 0-27z"/><circle class="o" cx="-8.5" cy="-8" r="7.6"/><circle class="o" cx="8.5" cy="-8" r="7.6"/><circle cx="-8.5" cy="-8" r="3.4"/><circle cx="8.5" cy="-8" r="3.4"/><path class="o" d="M-3.4-3h6.8L0 5z"/><path class="t" d="M-9 11l3 3 3-3 3 3 3-3 3 3 3-3M-5 18l2.500 2.500L0 18l2.500 2.500L5 18"/>',
  mesopotamico: '<path d="M-30 13h60v12h-60zM-22 2h44v9h-44zM-14-8h28v8h-28zM-6-18H6v8H-6z"/><path class="o" d="M-2-8h4l4 33H-6z"/><path class="t" d="M-1.500-3h3M-2.500 3h5M-3 9h6M-4 15h8M-5 21h10" style="stroke:url(#M)"/><circle cx="20" cy="-18" r="5"/><path class="r" d="M20-28v3M20-11v3M10-18h3M27-18h3M13-25l2 2M25-13l2 2M27-25l-2 2M15-13l-2 2"/>',
  "primera-conquista": '<path d="M-29 27c4-11 16-15 28-10 12-3 24 1 30 10z"/><rect x="-14" y="-29" width="3.600" height="48" rx="1.500"/><path d="M-9-27C2-32 10-21 25-26l-7 10.500L25-5C10 0 2-11-9-6z"/><path class="o" d="M3-23.500l1.900 4.200 4.600.500-3.400 3.100.9 4.500L3-13.500l-4 2.300.9-4.500-3.400-3.100 4.600-.500z"/>',
  invicto: `${laurel}<g transform="scale(.86)">${espada}</g>`,
  "prueba-de-fuego": '<path d="M2-30C5-18 21-12 21 6 21 19 11 28 0 28S-21 19-21 6c0-9 6-15 8-24 5 3 7 7 7 12C0-12 4-20 2-30z"/><path class="o" d="M0 23c-7 0-11-5-11-11C-11 5-3 3-1-6 5 1 11 5 11 12 11 18 7 23 0 23z"/><path d="M0 20c-3.500 0-5.500-2.500-5.500-5.500C-5.500 11-1 10 0 5c3 4 5.500 6 5.500 9.500C5.500 17.500 3.500 20 0 20z"/>',
  veterano: `<g transform="rotate(45) scale(1.22)">${espada}</g><g transform="rotate(-45) scale(1.22)">${espada}</g><circle class="o" r="16"/><circle r="14"/><circle class="t" r="10"/><path class="o" d="M0-7.500l2.200 5 5.400.500-4 3.600 1.200 5.300L0 4.100l-4.800 2.800 1.200-5.300-4-3.600 5.400-.500z"/>`,
  "gran-estratega": '<path d="M-19-9C-19-26 0-35 16-26c12 7 14 20 13 38l-7-1c1-14-1-24-10-29-9-4-19-1-23 9z"/><path d="M-17-5C-15-16-4-20 5-16c11 4 14 13 13 24 0 7 2 12 5 18H6L2 11l-5-2v13c-9-2-14-10-14-19z"/><path class="o" d="M-12 0C-7-4 0-3 4 1c-5 3-11 3-16-1z"/><path class="t" d="M9-10c4 4 5 10 4.500 17"/>',
  "sin-un-fallo": '<g transform="translate(-3 4)"><circle r="25"/><circle class="o" r="19.500"/><circle r="14"/><circle class="o" r="8.500"/><circle r="3.800"/></g><path class="t" d="M-3 4l27-27" style="stroke-width:7"/><path class="r" d="M-3 4l27-27" style="stroke-width:3"/><path d="M15-22l8-8 1 7 7 1-8 8-7-1z"/>',
  "semana-redonda": '<path d="M-28 12a28 28 0 0 1 56 0z"/><path class="t" d="M-23 6l6 1.500M-17-6l4.500 4M-7-12l2 5M7-12l-2 5M17-6l-4.500 4M23 6l-6 1.500"/><path class="o" d="M-3 12L1-9 5 12z"/><rect x="-30" y="12" width="60" height="5" rx="1"/><circle cx="-16.500" cy="24" r="3.600"/><circle cx="-5.500" cy="24" r="3.600"/><circle cx="5.500" cy="24" r="3.600"/><circle cx="16.500" cy="24" r="3.600"/>',
};
let nId = 0;
function insignia(L, px, falta) {
  const [, [a, b, c], e] = CLASES[L.clase], i = "lo" + ++nId, hex = r => [...Array(6)].map((_, k) => `${(60 + r * Math.sin(k * Math.PI / 3)).toFixed(1)},${(66 - r * Math.cos(k * Math.PI / 3)).toFixed(1)}`), pts = r => hex(r).join(" ");
  const alta = L.clase === "legendario", clavos = L.clase === "oro" || alta ? hex(52.5).map(p => { const [x, y] = p.split(","); return alta ? `<path transform="translate(${x} ${y})" d="M0-6.5L5 0 0 6.5-5 0z" fill="#D43A4E" stroke="${a}" stroke-width="1.6"/>` : `<circle cx="${x}" cy="${y}" r="2.6" fill="${a}" stroke="${c}"/>`; }).join("") : "";
  return `<svg class="lo-in${falta ? " no" : ""}" width="${px}" height="${Math.round(px * 1.1)}" viewBox="0 0 120 132" aria-hidden="true"><defs><linearGradient id="${i}m" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><linearGradient id="${i}d" gradientUnits="userSpaceOnUse" x1="0" y1="-30" x2="0" y2="30"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><radialGradient id="${i}e" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="${e}"/><stop offset="1" stop-color="#070B13"/></radialGradient></defs>
  <g stroke-linejoin="round"><polygon points="${pts(57)}" fill="url(#${i}m)" stroke="${c}" stroke-width="2"/><polygon points="${pts(54)}" fill="none" stroke="${a}" stroke-opacity=".6" stroke-width="1.200"/><polygon points="${pts(48)}" fill="url(#${i}e)" stroke="${c}" stroke-width="2.500"/><polygon points="${pts(44)}" fill="none" stroke="${b}" stroke-opacity=".75" stroke-width="1" stroke-dasharray="3 2.500"/>${clavos}</g>
  <g class="di" transform="translate(60 66)" fill="url(#${i}d)" style="--e:${e};--r:${a}">${DIBUJO[L.id].replace("url(#M)", b)}</g></svg>`;
}

/* ---------- Pantallas ---------- */
const barra = (v, n, t) => `<div class="ob-b" role="progressbar" aria-label="${esc(T(t))}" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${v}"><i style="width:${v / n * 100}%"></i></div>`;
function queda() {
  const m = Math.max(1, Math.ceil((semana().fin - Date.now()) / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), min = m % 60;
  return d ? frase(d === 1 ? "Queda 1 día y @ h" : "Quedan # días y @ h", d, h) : h ? frase("Quedan # h y @ min", h, min) : frase("Quedan # min", min);
}
const cargando = '<p class="bsub" data-espera>Cargando…</p>';
const puntos = e => `<span class="ob-p" aria-hidden="true">${e.L.map(x => `<i class="${x.hecho ? "si" : ""}"></i>`).join("")}</span>`;
const GUARDADO = "Aún no hay cuentas: tus logros y objetivos se guardan solo en este navegador.";
function objetivos() {
  if (!W) return cargando;
  const e = estado(), ganado = e.L.reduce((a, x) => a + (x.hecho ? x.xp : 0), e.todo ? TODO : 0), max = NIVELES.reduce((a, x) => a + x[1], TODO);
  return `<div class="ob-c"><div><h2>Objetivos de esta semana</h2><p>Se renuevan cada lunes a las 00:00, hora de Madrid.</p></div><p class="ob-t"><b data-queda>${queda()}</b><span>${frase("# de @ XP ganados", ganado, max)}</span></p></div>
  <ol class="ob-l">${e.L.map((x, i) => { const K = TIPOS[x.k], a = !x.hecho && K.a(x.x); return `<li class="n${i + 1}${x.hecho ? " si" : ""}"><p class="ob-d"><b>${x.dif}</b><span data-noi18n>+${x.xp} XP</span></p><div><h3>${K.t(x.n, x.x)}</h3><p>${K.q}</p>${barra(x.v, x.n, "Progreso del objetivo")}<p class="ob-e"><b data-noi18n>${x.v} / ${x.n}</b><span>${x.hecho ? "✓ " : ""}<span>${x.hecho ? "Completado" : x.v ? "En curso" : "Sin empezar"}</span></span>${a ? `<a href="${a[0]}">${a[1]}</a>` : ""}</p></div></li>`; }).join("")}</ol>
  <div class="ob-x${e.todo ? " si" : ""}">${puntos(e)}<div><h3>Completar los cuatro</h3><p>${e.todo ? "Bonificación conseguida." : frase("Llevas # de 4.", e.hechos)}</p></div><b data-noi18n>+${TODO} XP</b></div>
  <ul class="nv-n"><li>Cada objetivo da su experiencia una sola vez, en cuanto lo completas.</li><li>Si no los terminas no pierdes nada, y lo ganado se conserva al cambiar de semana.</li><li>Se eligen entre lo que hay publicado y lo que aún no has hecho.</li></ul><p class="bsub">${window.Cuenta.nota(GUARDADO)}</p>`;
}
const dia = t => new Date(t).toLocaleDateString(document.documentElement.lang || "es", {day: "numeric", month: "long", year: "numeric"});
function pagina() {
  if (!W) return cargando;
  const d = Datos.leer(), c = contexto(), X = LOGROS.map(L => { const m = meta(L, c), h = L.hay(c); return {L, m, h, t: d.l[L.id], v: Math.min(m, L.v(c, d).length)}; });
  const si = X.filter(x => x.t || x.h >= x.m), no = X.filter(x => !x.t && x.h < x.m);
  const ficha = ({L, m, h, t, v}) => `<li class="${t ? "si" : "no"} k-${L.clase}">${insignia(L, 104, !t)}<div><p class="lo-k">${CLASES[L.clase][0]}</p><h3>${L.n}</h3><p>${L.x}</p><p class="lo-r"><span>Requisito:</span> <span>${L.r}</span></p>${t ? `<p class="lo-f"><span>✓ </span><span>Conseguido el</span> <time data-noi18n>${esc(dia(t))}</time></p>` : `${barra(v, m, "Progreso del logro")}<p class="lo-f"><b data-noi18n>${v} / ${m}</b> <span>Pendiente</span></p>${h < m ? `<p class="lo-h"><span>Por ahora hay</span> <b data-noi18n>${h}</b> <span>${L.que}</span></p>` : ""}`}</div></li>`;
  const orden = si.sort((a, b) => !!b.t - !!a.t);
  return `<div class="ob-c"><div><h2>Logros</h2><p>Cada uno se consigue una sola vez y es para siempre. Son independientes de tu rango y no dan experiencia.</p></div><p class="ob-t"><b data-noi18n>${si.filter(x => x.t).length} / ${si.length}</b><span>conseguidos</span></p></div>
  <ul class="lo-g">${orden.map(ficha).join("")}</ul>${no.length ? `<h2 class="ty-h">Más adelante</h2><p class="bsub">Todavía no hay contenido suficiente para conseguirlos. Lo que hagas ya va contando.</p><ul class="lo-g">${no.map(ficha).join("")}</ul>` : ""}<p class="bsub">${window.Cuenta.nota(GUARDADO)}</p>`;
}
/* resumen de «Tu espacio» */
function resumen() {
  if (!W) return cargando;
  const e = estado(), l = Object.entries(Datos.leer().l).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => LOGROS.find(L => L.id === id));
  return `<section class="ob-r"><h2 class="ty-h"><span>Objetivos de esta semana</span> <small data-queda>${queda()}</small></h2><ul>${e.L.map((x, i) => `<li class="n${i + 1}${x.hecho ? " si" : ""}"><span>${TIPOS[x.k].t(x.n, x.x)}</span>${barra(x.v, x.n, "Progreso del objetivo")}<b data-noi18n>${x.hecho ? "✓" : `${x.v} / ${x.n}`}</b><em data-noi18n>+${x.xp} XP</em></li>`).join("")}</ul><p><a class="ty-m" href="#lotuyo/objetivos">Ver los objetivos →</a></p></section>
  ${l.length ? `<h2 class="ty-h">Últimos logros</h2><div class="lo-u">${l.map(L => `<a href="#lotuyo/logros">${insignia(L, 72)}<span>${L.n}</span></a>`).join("")}</div>` : ""}`;
}
let reloj = 0;
function activar(app, otra) {
  clearInterval(reloj); const sec = app.firstElementChild;
  if (app.querySelector("[data-espera]")) { if (listo) listo.then(() => { if (sec.isConnected) otra(); }); return; }
  const s = semana().s;
  reloj = setInterval(() => { if (!sec.isConnected) { clearInterval(reloj); return; } if (semana().s !== s) { clearInterval(reloj); otra(); return; } sec.querySelectorAll("[data-queda]").forEach(x => { x.innerHTML = queda(); }); }, 3e4);
}
window.Logros = {LOGROS, NIVELES, TODO, TIPOS, Datos, limpiar, unir, semana, sorteo, contexto, alDia, estado, iniciar, objetivos, pagina, resumen, activar, insignia, listo: () => listo};
})();
