/* «Trivial histórico»: las preguntas. Las genera herramientas/trivial/construir.py en trivial/banco/, en archivos de 200 como mucho, y aquí se bajan solo los que
   hacen falta: uno por categoría al empezar y los demás según se agotan. Por eso da igual que haya 350 preguntas o 100 000. */
(function () {
"use strict";
const {CATEGORIAS, CONFIG, baraja, azar} = window.Trivial;
const NIVEL = ["facil", "media", "dificil", "experto"], DIR = "trivial/banco/", POR_ARCHIVO = 200;
const PREFIJO = {mil: "militar", pol: "politica", arq: "arquitectura", eco: "economia", rel: "religion", cie: "ciencia", soc: "sociedad"};
const json = f => fetch(DIR + f + ".json", {cache: "no-cache"}).then(r => { if (!r.ok) throw Error(f); return r.json(); });
const una = f => { let p = null; return () => p || (p = f().catch(e => { p = null; throw e; })); }; // se pide una vez; si falla, se puede volver a pedir
const cargas = {}, archivo = {}, porId = {}; // archivo: {nombre: sus preguntas}, solo los ya bajados
let I = null;
const indice = una(async () => (I = await json("indice")));
const idioma = () => document.documentElement.lang || "es";
const cargar = f => (cargas[f] = cargas[f] || una(async () => {
  const L = await json(f), i = idioma(), trad = I.idiomas.includes(i) ? await json(`${f}.${i}`).catch(() => ({})) : {}; // sin traducir, sale en español
  L.forEach(q => { Object.assign(q, trad[q.id]); porId[q.id] = q; }); return (archivo[f] = L);
}))();

/* épocas y civilizaciones: vacío es «todas»; con las dos, la pregunta tiene que cumplir ambas */
const pasa = (F, epoca, civs) => (!F.epocas.length || F.epocas.includes(epoca)) && (!F.civs.length || civs.some(c => F.civs.includes(c)));
const cuantas = (a, F) => a.hay.reduce((n, [e, , civs, k]) => n + (pasa(F, I.epocas[e], civs ? civs.split(",") : []) ? k : 0), 0);
const Banco = {
  indice,
  total: () => I.total,
  /* {civilización: cuántas preguntas tiene} */
  civs() { const r = {}; I.archivos.forEach(a => a.hay.forEach(([, , c, n]) => c && c.split(",").forEach(k => { r[k] = (r[k] || 0) + n; }))); return r; },
  civ: id => (I.civilizaciones[id] || [id])[{en: 1, ca: 2, fr: 3}[idioma()] || 0],
  /* {categoría: preguntas que pasan los filtros}; sale del índice, sin bajar ninguna */
  recuento: F => Object.fromEntries(CATEGORIAS.map(c => [c, I.archivos.filter(a => a.c === c).reduce((n, a) => n + cuantas(a, F), 0)])),
  basta(F) { return Object.values(this.recuento(F)).every(n => n >= CONFIG.minimo); },
  /* Elige una pregunta. Orden de preferencia: que no haya salido en la partida, que el usuario no la haya visto nunca y que sea del nivel sorteado
     (si no queda, del más cercano). Si han salido todas, vuelve la que hace más tiempo que no sale: el juego nunca se para. */
  async elegir({cat, tipo, F, hist, visto}) {
    await indice();
    const A = baraja(I.archivos.filter(a => a.c === cat && cuantas(a, F))).sort((a, b) => !!archivo[b.f] - !!archivo[a.f]), usadas = new Map(hist.map((h, i) => [h.id, i]));
    let r = azar(100), nivel = CONFIG.dificultad[tipo].findIndex(p => (r -= p) < 0), L = [], fallo = null;
    const libres = () => L.filter(q => !usadas.has(q.id)), nuevas = () => libres().filter(q => !visto[q.id] && q.dificultad === NIVEL[nivel]);
    for (const a of A) { // los ya bajados van primero; otro más solo si en ellos no queda nada sin ver de ese nivel
      if (nuevas().length) break;
      try { L = L.concat((await cargar(a.f)).filter(q => pasa(F, q.epoca, q.civilizaciones))); } catch (e) { fallo = e; if (L.length) break; }
    }
    if (!L.length) throw fallo || Error("sin preguntas");
    const lejos = q => { const d = NIVEL.indexOf(q.dificultad) - nivel; return Math.abs(d) * 2 + (d < 0 ? 1 : 0); };
    const M = libres(), mejor = (X, f) => { const m = Math.min(...X.map(f)); return X.filter(q => f(q) === m); };
    if (!M.length) return mejor(L, q => usadas.get(q.id))[0];
    let X = M.filter(q => !visto[q.id]); if (!X.length) X = mejor(M, lejos).sort((a, b) => visto[a.id] - visto[b.id]).slice(0, 3);
    X = mejor(X, lejos); return X[azar(X.length)];
  },
  /* una pregunta por su id, o null si ya no existe */
  async buscar(id) {
    if (porId[id]) return porId[id];
    const m = /^trivial-([a-z]{3})-(\d{6})$/.exec(id); if (!m || !PREFIJO[m[1]]) return null;
    await indice(); const f = `${PREFIJO[m[1]]}-${Math.floor((m[2] - 1) / POR_ARCHIVO) + 1}`;
    if (!I.archivos.some(a => a.f === f)) return null;
    await cargar(f); return porId[id] || null;
  },
  /* deja bajado un archivo de cada categoría, para que la partida no espere */
  async preparar(F) { await indice(); return Promise.allSettled(CATEGORIAS.map(c => { const A = I.archivos.filter(a => a.c === c && cuantas(a, F)); return A.length && cargar((A.find(a => archivo[a.f]) || A[azar(A.length)]).f); })); },
  traducido: () => idioma() === "es" || !!I && I.idiomas.includes(idioma()),
};
window.Trivial.Banco = Banco;
})();
