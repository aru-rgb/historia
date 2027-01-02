/* «Trivial histórico»: tablero y reglas. Sin pantalla ni red: todo entra y sale por la partida P, que es un objeto que se puede guardar tal cual.
   Lo prueba herramientas/trivial/comprobar_reglas.js. Para cambiar puntos o dificultades basta con tocar CONFIG. */
(function (raiz) {
"use strict";
const CATEGORIAS = ["militar", "politica", "arquitectura", "economia", "religion", "ciencia", "sociedad"];
const CONFIG = {
  // reparto de dificultades por tipo de pregunta, en tantos por ciento: fácil, media, difícil, experto
  dificultad: {normal: [40, 45, 15, 0], insignia: [0, 40, 50, 10], final: [0, 0, 60, 40]},
  puntos: {normal: [10, -5], insignia: [30, -10], final: [50, -20], victoria: 100}, // [acierto, error]
  maxJugadores: 6,
  minimo: 5, // preguntas que hacen falta en cada categoría para poder empezar
  xpReal: false, // dar experiencia de la web. Apagado hasta que un servidor compruebe las respuestas: ver «Experiencia» en herramientas/trivial/LEEME.md
};

/* ---------- Tablero: 64 casillas ---------- */
/* c: centro · a0…a34: el anillo, con una insignia cada cinco casillas (a0, a5…) · p<categoría><0 a 3>: los siete caminos, del centro hacia fuera */
const ENTRE = [3, 5, 2, 4]; // las cuatro casillas entre dos insignias: así cada categoría sale cuatro veces en el anillo y nunca junto a sí misma
const CASILLAS = (() => {
  const C = {c: {v: [], tipo: "centro"}}, une = (a, b) => { C[a].v.push(b); C[b].v.push(a); };
  for (let i = 0; i < 35; i++) { const k = Math.floor(i / 5), j = i % 5; C["a" + i] = {v: [], cat: CATEGORIAS[j ? (k + ENTRE[j - 1]) % 7 : k], tipo: j ? "normal" : "insignia"}; }
  CATEGORIAS.forEach((cat, k) => { for (let j = 0; j < 4; j++) C[`p${k}${j}`] = {v: [], cat, tipo: "normal"}; });
  for (let i = 0; i < 35; i++) une("a" + i, "a" + (i + 1) % 35);
  for (let k = 0; k < 7; k++) { une("c", `p${k}0`); for (let j = 0; j < 3; j++) une(`p${k}${j}`, `p${k}${j + 1}`); une(`p${k}3`, "a" + k * 5); }
  return C;
})();

const azar = n => Math.floor(Math.random() * n);
const baraja = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const empieza = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);

/* ---------- Reglas ---------- */
/* P.fase: orden (tiradas para ver quién empieza) → tirar → mover → pregunta → respuesta (la explicación, hasta que se pulsa Continuar) → tirar… → fin */
const Reglas = {
  nueva: ({jugadores, epocas = [], civs = [], puntos = false}) => ({
    v: 1, s: 0, id: Date.now().toString(36) + azar(1e9).toString(36), epocas, civs, puntos: puntos && jugadores.length === 1 ? 1 : 0, ms: 0,
    t: 0, fase: jugadores.length > 1 ? "orden" : "tirar", hist: [],
    J: jugadores.map(j => ({n: j.n, f: j.f, color: j.color, pos: "c", ins: [], orden: [], tiradas: 0, racha: 0, mejor: 0, mas: 0, menos: 0})),
  }),
  completo: (P, j = P.J[P.t]) => j.ins.length === CATEGORIAS.length,

  /* Orden: se compara la primera tirada y, entre los empatados, las siguientes. Falta por tirar quien tenga las mismas tiradas que otro, o menos. */
  faltaOrden: P => P.J.findIndex((j, i) => P.J.some((o, k) => k !== i && empieza(j.orden, o.orden))),
  tirarOrden(P, dado = 1 + azar(6)) {
    const i = this.faltaOrden(P); if (P.fase !== "orden" || i < 0) return false;
    P.J[i].orden.push(dado); P.dado = dado; const n = this.faltaOrden(P);
    if (n >= 0) { P.t = n; return true; }
    P.J.sort((a, b) => { const k = a.orden.findIndex((x, i) => x !== b.orden[i]); return b.orden[k] - a.orden[k]; });
    P.t = 0; P.fase = "tirar"; return true;
  },

  /* {casilla: camino} con las casillas que están a exactamente n pasos, sin volver sobre los propios pasos */
  destinos(pos, n) {
    const R = {}, sigue = (x, antes, camino) => { if (camino.length === n) { R[x] = R[x] || camino; return; } CASILLAS[x].v.forEach(y => { if (y !== antes) sigue(y, x, [...camino, y]); }); };
    sigue(pos, null, []); return R;
  },
  posibles(P) { return P.fase === "mover" ? this.destinos(P.J[P.t].pos, P.dado) : {}; },
  tirar(P, dado = 1 + azar(6)) { if (P.fase !== "tirar") return false; P.dado = dado; P.J[P.t].tiradas++; P.fase = "mover"; return true; },
  /* qué se pregunta al caer en una casilla: {cat, tipo: normal, insignia o final} */
  pide(P, a) {
    const c = CASILLAS[a], j = P.J[P.t];
    if (c.tipo === "centro") return {cat: CATEGORIAS[azar(7)], tipo: this.completo(P) ? "final" : "normal"};
    return {cat: c.cat, tipo: c.tipo === "insignia" && !j.ins.includes(c.cat) ? "insignia" : "normal"};
  },
  /* mueve y abre la pregunta a la vez: así recargar no permite cambiarla. q = {id, cat, tipo} */
  mover(P, a, q) {
    if (!this.posibles(P)[a]) return false;
    P.J[P.t].pos = a; P.q = {id: q.id, cat: q.cat, tipo: q.tipo, o: baraja([0, 1, 2, 3])}; P.fase = "pregunta"; return true;
  },
  /* k: respuesta elegida, por su número en el banco; correcta: el de la buena */
  responder(P, k, correcta) {
    if (P.fase !== "pregunta" || !P.q.o.includes(k)) return false;
    const j = P.J[P.t], q = P.q, ok = k === correcta, valor = CONFIG.puntos[q.tipo][ok ? 0 : 1];
    q.k = k; q.ok = ok ? 1 : 0; P.hist.push({id: q.id, cat: q.cat, tipo: q.tipo, j: P.t, k, ok: q.ok});
    j.racha = ok ? j.racha + 1 : 0; j.mejor = Math.max(j.mejor, j.racha);
    if (P.puntos) j[ok ? "mas" : "menos"] += Math.abs(valor);
    if (ok && q.tipo === "insignia") j.ins.push(q.cat);
    if (ok && q.tipo === "final") { P.gana = P.t; if (P.puntos) j.mas += CONFIG.puntos.victoria; }
    P.fase = "respuesta"; return true;
  },
  seguir(P) {
    if (P.fase !== "respuesta") return false;
    const ok = P.q.ok; delete P.q;
    if ("gana" in P) { P.fase = "fin"; return true; }
    P.fase = "tirar"; if (!ok) P.t = (P.t + 1) % P.J.length; return true;
  },
  /* estadísticas de un jugador, sacadas de lo que ha respondido */
  cuentas(P, i) {
    const r = {ok: 0, ko: 0, cat: Object.fromEntries(CATEGORIAS.map(c => [c, [0, 0]]))};
    P.hist.forEach(h => { if (h.j !== i) return; r[h.ok ? "ok" : "ko"]++; r.cat[h.cat][h.ok ? 0 : 1]++; });
    r.total = r.ok + r.ko; r.pct = r.total ? Math.round(r.ok / r.total * 100) : 0; return r;
  },
  /* ¿es una partida bien formada? Lo guardado se puede haber tocado a mano o venir de otra versión */
  valida(P) {
    const ob = x => !!x && typeof x === "object" && !Array.isArray(x), ent = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, lista = (L, f) => Array.isArray(L) && L.every(f), texto = x => typeof x === "string" && x.length < 60;
    if (!ob(P) || P.v !== 1 || !ent(P.s, 0, 1e7) || !texto(P.id) || !lista(P.epocas, texto) || !lista(P.civs, texto) || !ent(P.puntos, 0, 1) || !(P.ms >= 0) || !Array.isArray(P.J) || !ent(P.J.length, 1, CONFIG.maxJugadores) || !ent(P.t, 0, P.J.length - 1)) return false;
    if (!P.J.every(j => ob(j) && texto(j.n) && texto(j.f) && ent(j.color, 0, CONFIG.maxJugadores - 1) && Object.hasOwn(CASILLAS, j.pos) && lista(j.ins, c => CATEGORIAS.includes(c)) && new Set(j.ins).size === j.ins.length && lista(j.orden, n => ent(n, 1, 6)) && ["tiradas", "racha", "mejor", "mas", "menos"].every(k => ent(j[k], 0, 1e9)))) return false;
    if (!lista(P.hist, h => ob(h) && texto(h.id) && CATEGORIAS.includes(h.cat) && CONFIG.dificultad[h.tipo] && ent(h.j, 0, P.J.length - 1) && ent(h.k, 0, 3) && ent(h.ok, 0, 1))) return false;
    const q = P.q, pregunta = () => ob(q) && texto(q.id) && CATEGORIAS.includes(q.cat) && !!CONFIG.dificultad[q.tipo] && Array.isArray(q.o) && q.o.slice().sort().join() === "0,1,2,3";
    return {orden: () => Reglas.faltaOrden(P) >= 0, tirar: () => true, mover: () => ent(P.dado, 1, 6), pregunta, respuesta: () => pregunta() && ent(q.k, 0, 3) && ent(q.ok, 0, 1), fin: () => ent(P.gana, 0, P.J.length - 1)}[P.fase]?.() || false;
  },
};
const T = {CATEGORIAS, CONFIG, CASILLAS, Reglas, baraja, azar};
if (typeof module === "object" && module.exports) module.exports = T; else raiz.Trivial = T;
})(typeof window === "object" ? window : globalThis);
