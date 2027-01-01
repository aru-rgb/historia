#!/usr/bin/env node
/* Comprueba el tablero y las reglas del «Trivial histórico», sin navegador. Uso: node herramientas/trivial/comprobar_reglas.js */
const {CATEGORIAS, CASILLAS: C, Reglas: R, CONFIG} = require("../../trivial/reglas.js"), mal = [];
const ok = (v, t) => { if (!v) mal.push(t); console.log((v ? "✓ " : "✗ ") + t); };
const ids = Object.keys(C), de = f => ids.filter(a => f(C[a], a));
const jug = n => [...Array(n)].map((_, i) => ({n: "J" + i, f: "ancla", color: i}));

ok(ids.length === 64, "64 casillas");
ok(de(c => c.tipo === "insignia").length === 7 && de((c, a) => a[0] === "a" && c.tipo === "normal").length === 28 && de((c, a) => a[0] === "p").length === 28, "7 insignias, 28 en el anillo, 28 en los caminos y el centro");
ok(CATEGORIAS.every(k => de((c, a) => a[0] === "a" && c.tipo === "normal" && c.cat === k).length === 4 && de(c => c.tipo === "insignia" && c.cat === k).length === 1), "cada categoría: cuatro casillas y una insignia en el anillo");
ok(CATEGORIAS.every((k, i) => [0, 1, 2, 3].every(j => C[`p${i}${j}`].cat === k)), "cada camino es de su categoría");
ok(ids.every(a => C[a].v.length === (a === "c" ? 7 : C[a].tipo === "insignia" ? 3 : 2) && new Set(C[a].v).size === C[a].v.length && C[a].v.every(b => C[b].v.includes(a))), "conexiones de ida y vuelta: 7 en el centro, 3 en las insignias y 2 en las demás");
ok(de((c, a) => a[0] === "a").every(a => C[a].v.filter(b => b[0] === "a").every(b => C[b].cat !== C[a].cat)), "en el anillo no hay dos seguidas de la misma categoría");

// los destinos, contra un cálculo hecho de otra forma: conjuntos de (casilla, de dónde vengo), paso a paso
let bien = true, total = 0;
ids.forEach(a => { for (let n = 1; n <= 6; n++) {
  let F = new Set([a + "|"]); for (let i = 0; i < n; i++) { const G = new Set(); F.forEach(x => { const [p, antes] = x.split("|"); C[p].v.forEach(y => { if (y !== antes) G.add(y + "|" + p); }); }); F = G; }
  const esperado = new Set([...F].map(x => x.split("|")[0])), D = R.destinos(a, n); total += esperado.size;
  if (Object.keys(D).length !== esperado.size || !Object.entries(D).every(([b, k]) => esperado.has(b) && k.length === n && k[n - 1] === b && k.every((x, i) => C[i ? k[i - 1] : a].v.includes(x) && (i < 1 || x !== (i < 2 ? a : k[i - 2]))))) bien = false;
} });
ok(bien, `movimientos válidos desde las 64 casillas con 1 a 6 (${total} destinos)`);
ok(Object.keys(R.destinos("c", 5)).sort().join() === de(c => c.tipo === "insignia").sort().join(), "desde el centro, un 5 llega a las siete insignias");

const juega = (P, a, acierta, dado) => { R.tirar(P, dado); const q = R.pide(P, a); R.mover(P, a, {id: "trivial-mil-000001", ...q}); R.responder(P, acierta ? 0 : 1, 0); const t = P.q.tipo; R.seguir(P); return t; };
let P = R.nueva({jugadores: jug(1), puntos: true});
ok(P.fase === "tirar" && P.J[0].pos === "c", "un jugador: empieza en el centro y sin tirada de orden");
R.tirar(P, 2); ok(!R.mover(P, "a0", {id: "x", cat: "militar", tipo: "insignia"}) && P.J[0].pos === "c" && !R.tirar(P, 5), "no deja ir a una casilla fuera de alcance ni tirar dos veces");
P = R.nueva({jugadores: jug(1), puntos: true});
ok(juega(P, "a0", false, 5) === "insignia" && !P.J[0].ins.length, "fallar la insignia no la da");
ok(!R.destinos("a0", 1).a0 && juega(P, "a1", true, 1) === "normal" && juega(P, "a0", true, 1) === "insignia" && P.J[0].ins[0] === "militar", "para reintentarla hay que salir y volver a entrar");
juega(P, "a1", true, 1); ok(juega(P, "a0", false, 1) === "normal" && P.J[0].ins.length === 1, "con la insignia ganada, es una casilla normal y un fallo no la quita");
for (let k = 1; k < 7; k++) juega(P, "a" + k * 5, true, 5);
ok(P.J[0].ins.length === 7 && R.completo(P), "se ganan las siete insignias");
ok(!R.destinos("a30", 4).c && !R.destinos("a30", 6).c && !!R.destinos("a30", 5).c, "al centro solo se entra con la tirada exacta");
ok(juega(P, "c", false, 5) === "final" && P.fase === "tirar" && P.J[0].ins.length === 7, "fallar la final: conserva las insignias y sigue");
ok(!Object.keys(R.destinos("c", 1)).includes("c"), "y tiene que salir del centro"); juega(P, "p00", true, 1);
ok(juega(P, "c", true, 1) === "final" && P.fase === "fin" && P.gana === 0, "acertar la final gana la partida");
const s = P.J[0]; ok(s.mas === 7 * 30 + 3 * 10 + 50 + 100 && s.menos === 10 + 5 + 20, `puntos: +${s.mas} y -${s.menos}`);
const antes = JSON.stringify(P); R.responder(P, 0, 0); R.seguir(P); R.tirar(P); ok(JSON.stringify(P) === antes && R.valida(JSON.parse(antes)), "acabada, nada vuelve a sumar");
const q = R.cuentas(P, 0); ok(q.ok === 11 && q.ko === 3 && q.total === P.hist.length && q.pct === 79 && Object.values(q.cat).flat().reduce((a, b) => a + b) === 14, "las estadísticas cuadran");

P = R.nueva({jugadores: jug(3), puntos: true}); ok(P.fase === "orden" && !P.puntos, "varios jugadores: tirada de orden y sin puntos");
[4, 6, 6].forEach(d => R.tirarOrden(P, d)); ok(P.fase === "orden" && R.faltaOrden(P) === 1, "empate entre los más altos: repiten solo ellos");
R.tirarOrden(P, 2); R.tirarOrden(P, 5); ok(P.fase === "tirar" && P.J.map(j => j.n).join() === "J2,J1,J0", "empieza la tirada más alta");
juega(P, "p00", true, 1); ok(P.t === 0, "acertar: repite el mismo jugador"); juega(P, "p01", false, 1); ok(P.t === 1, "fallar: pasa el turno");
juega(P, "p00", false, 1); juega(P, "p00", false, 1); ok(P.t === 0, "después del último, vuelve al primero");
let malas = 0; for (let n = 2; n <= 6; n++) for (let v = 0; v < 300; v++) { const Q = R.nueva({jugadores: jug(n)}); let k = 0; while (Q.fase === "orden" && k++ < 999) R.tirarOrden(Q); if (Q.fase !== "tirar" || Q.J.length !== n || Q.J[0].orden[0] !== Math.max(...Q.J.map(j => j.orden[0]))) malas++; }
ok(!malas, "el orden siempre se resuelve, de 2 a 6 jugadores");
// partidas enteras al azar: siempre acaban y nunca llegan a un estado que no se pueda guardar
let peor = 0; malas = 0; for (let v = 0; v < 60; v++) { const Q = R.nueva({jugadores: jug(1 + v % 6)}); let k = 0;
  while (Q.fase !== "fin" && k++ < 20000) { if (!R.valida(JSON.parse(JSON.stringify(Q)))) { malas++; break; }
    if (Q.fase === "orden") R.tirarOrden(Q); else if (Q.fase === "tirar") R.tirar(Q); else if (Q.fase === "mover") { const D = Object.keys(R.posibles(Q)), j = Q.J[Q.t], a = D.find(a => R.completo(Q) ? a === "c" : C[a].tipo === "insignia" && !j.ins.includes(C[a].cat)) || D[Math.floor(Math.random() * D.length)]; R.mover(Q, a, {id: "trivial-mil-000001", ...R.pide(Q, a)}); } else if (Q.fase === "pregunta") R.responder(Q, Math.random() < .7 ? 0 : 1, 0); else R.seguir(Q); }
  if (Q.fase !== "fin" || !R.completo(Q, Q.J[Q.gana])) malas++; peor = Math.max(peor, Q.hist.length); }
ok(!malas, `60 partidas al azar de 1 a 6 jugadores acaban bien (la más larga, ${peor} preguntas)`);
ok(![null, [], {}, {...JSON.parse(antes), t: 9}, {...JSON.parse(antes), fase: "x"}, {...JSON.parse(antes), fase: "mover", dado: 7}, {...JSON.parse(antes), J: [{...s, pos: "toString"}]}].some(x => R.valida(x)), "una partida guardada que no tiene buena forma se descarta");
ok(Object.values(CONFIG.dificultad).every(d => d.reduce((a, b) => a + b) === 100), "los repartos de dificultad suman 100");
if (mal.length) { console.log(`\n${mal.length} fallos`); process.exit(1); } console.log("\nTodo bien");
