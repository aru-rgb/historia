/* Juego «Campaña» (#juegos/campana y #juegos/campana/<id>). Punto 26 del plan.
   Los datos están en campanas/*.json, que genera herramientas/campanas/construir.py. Cómo añadir una campaña: su LEEME.md.
   Sin cuentas todavía: la partida y la experiencia (niveles/niveles.js) se guardan en este navegador. Cada respuesta se guarda antes de
   enseñarse, así que recargar o salir no la borra; lo que no se puede impedir sin servidor es que alguien edite o borre
   los datos del navegador. Por eso el servidor no debe aceptar nunca estas partidas como válidas. */
(function () {
"use strict";
const CLAVE = "historia-campanas", PREGUNTAS = 10, MINIMO = 7, MAX_RET = 3;
const CAT = {
  teniente: {n: "Teniente", b: "3–5 batallas", c: "#7FB08A"},
  capitan: {n: "Capitán", b: "6–10 batallas", c: "#6FA3E8"},
  coronel: {n: "Coronel", b: "11–20 batallas", c: "#D9705C"},
  general: {n: "Gran General", b: "21 batallas o más", c: "#B58AE6"},
};
const DIF = {
  1: {n: "Fácil", t: "Los hechos y personajes principales.", si: 2, no: -1},
  2: {n: "Normal", t: "Hechos principales, detalles de la campaña y contexto.", si: 5, no: -3},
  3: {n: "Difícil", t: "Nombres secundarios, cifras, fuentes y debates.", si: 10, no: -5},
};
/* de dónde salen las 10 preguntas: de la batalla (por nivel 1, 2, 3), de toda la campaña y de orden cronológico */
const REPARTO = {1: {etapa: [3, 3, 0], comun: [1, 2]}, 2: {etapa: [2, 2, 2], comun: [1, 2, 3]}, 3: {etapa: [0, 3, 3], comun: [2, 3]}}, COMUN = 2, CRONO = 2;

const esObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const ent = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const baraja = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Guardado ---------- */
/* {<campaña>: {act: partida en curso o null, vis: veces que ha salido cada pregunta, res: resultados}} */
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
function limpiar(d) {
  const r = {};
  if (esObj(d)) Object.entries(d).forEach(([id, c]) => {
    if (!ID.test(id) || !esObj(c)) return;
    const R = esObj(c.res) ? c.res : {}, res = {}, vis = {};
    ["g", "per", "p"].forEach(k => { if (ent(R[k], 1, 1e6)) res[k] = R[k]; });
    if (ent(R.d, 1, 3)) res.d = R.d;
    if (esObj(c.vis)) Object.entries(c.vis).slice(0, 5000).forEach(([k, n]) => { if (/^[a-z0-9:-]{1,80}$/.test(k) && ent(n, 1, 1e6)) vis[k] = n; });
    r[id] = {act: partidaValida(c.act) ? c.act : null, vis, res};
  });
  return r;
}
function partidaValida(A) {
  if (!esObj(A) || !ent(A.d, 1, 3) || !ent(A.e, 0, 500) || !ent(A.ret, 0, MAX_RET) || !Number.isFinite(A.pts) || !ent(A.int, 0, 1e6)) return false;
  if (A.fin !== undefined && A.fin !== "g" && A.fin !== "p") return false;
  if (A.ult && !(esObj(A.ult) && ent(A.ult.e, 0, 500) && ent(A.ult.ok, 0, PREGUNTAS) && ["avance", "retroceso", "retirada"].includes(A.ult.t))) return false;
  const R = A.ronda;
  return !R || esObj(R) && Array.isArray(R.q) && R.q.length === PREGUNTAS && Array.isArray(R.r) && R.r.length < PREGUNTAS && R.r.every(x => x === 0 || x === 1)
    && R.q.every(q => esObj(q) && typeof q.i === "string" && Array.isArray(q.o) && q.o.length === 4 && q.o.every(o => ent(o, 0, 99)));
}
let memoria = null; // si el navegador no deja guardar, se juega igual mientras la página siga abierta
const Datos = {
  leer() { if (memoria) return memoria; try { return limpiar(JSON.parse(localStorage.getItem(CLAVE))); } catch (_) { return {}; } },
  poner(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); memoria = null; } catch (_) { memoria = d; } },
  de(id) { return this.leer()[id] || {act: null, vis: {}, res: {}}; },
  /* lee lo último guardado, lo cambia y lo guarda; f devuelve false si ya no procede (otra pestaña se adelantó) */
  cambiar(id, f) { const d = this.leer(), c = d[id] || (d[id] = {act: null, vis: {}, res: {}}); if (f(c) === false) return false; this.poner(d); return true; },
};
/* une dos copias (Lo tuyo > Tus datos): suma lo ganado y nunca cambia una partida en curso por otra */
function unir(a, b) {
  const r = limpiar(a);
  Object.entries(limpiar(b)).forEach(([id, c]) => {
    const x = r[id] || (r[id] = {act: null, vis: {}, res: {}});
    if (!x.act) x.act = c.act;
    ["vis", "res"].forEach(z => Object.entries(c[z]).forEach(([k, n]) => { x[z][k] = Math.max(x[z][k] || 0, n); }));
  });
  return r;
}

/* ---------- Reglas (sin pantalla: las prueba herramientas/campanas/comprobar_campana.js) ---------- */
const Reglas = {
  /* las menos vistas primero, al azar entre iguales */
  elegir: (P, n, vis) => baraja(P).sort((a, b) => (vis[a.i] || 0) - (vis[b.i] || 0)).slice(0, n),
  opciones: q => baraja([0, ...baraja(q.o.map((_, i) => i).slice(1)).slice(0, 3)]),
  /* cuatro hechos de la cronología; cuanto más fácil, más separados */
  crono(c, d, vis, ya) {
    const N = c.crono.length, sep = {1: Math.max(2, Math.floor(N / 5)), 2: 1, 3: 1}[d], ancho = d === 3 ? 6 : N, L = [];
    for (let k = 0; k < 60; k++) {
      const ini = Math.floor(Math.random() * (N - ancho + 1)), h = baraja([...Array(ancho - 3 * (sep - 1)).keys()]).slice(0, 4).sort((a, b) => a - b).map((x, i) => ini + x + i * (sep - 1));
      const i = `crono:${Math.random() < .5 ? "p" : "u"}:${h.join("-")}`;
      if (!ya.has(i)) L.push({i, o: baraja(h)});
    }
    return L.sort((a, b) => (vis[a.i] || 0) - (vis[b.i] || 0))[0];
  },
  ronda(c, d, e, vis) {
    const E = c.etapas[e], R = REPARTO[d], pon = q => ({i: q.i, o: this.opciones(q)});
    const L = R.etapa.flatMap((n, k) => this.elegir(E.q.filter(q => q.n === k + 1), n, vis)).concat(this.elegir(c.comun.filter(q => R.comun.includes(q.n)), COMUN, vis)).map(pon), ya = new Set();
    for (let k = 0; k < CRONO; k++) { const q = this.crono(c, d, vis, ya); ya.add(q.i); L.push(q); }
    return {ver: c.ver, q: baraja(L), r: []};
  },
  /* lo que se enseña de una pregunta guardada; null si ya no existe. «bien» es la opción correcta */
  ver(c, e, g) {
    const m = /^crono:([pu]):([\d-]+)$/.exec(g.i);
    if (m) {
      const h = m[2].split("-").map(Number); if (h.length !== 4 || h.some(x => !c.crono[x])) return null;
      return {p: m[1] === "p" ? "¿Cuál de estos hechos ocurrió primero?" : "¿Cuál de estos hechos ocurrió el último?", o: g.o.map(x => [x, c.crono[x][0]]), bien: m[1] === "p" ? h[0] : h[3], orden: h.map(x => c.crono[x])};
    }
    const q = [...c.etapas[e].q, ...c.comun].find(q => q.i === g.i);
    return !q || g.o.some(x => q.o[x] === undefined) ? null : {p: q.p, o: g.o.map(x => [x, q.o[x]]), bien: 0, x: q.x, f: c.fuentes[q.f]};
  },
  empezar(x, d) { x.act = {d, e: 0, ret: 0, pts: 0, int: 0, t: Date.now()}; },
  abrir(c, x) {
    const A = x.act; if (!A || A.fin) return false;
    if (!A.ronda) { A.ronda = this.ronda(c, A.d, A.e, x.vis); A.int++; delete A.ult; A.ronda.q.forEach(q => { x.vis[q.i] = (x.vis[q.i] || 0) + 1; }); }
    else if (A.ronda.ver !== c.ver) { // la campaña se ha corregido a media ronda: lo respondido vale y el resto se vuelve a sacar
      const n = A.ronda.r.length, ya = new Set(A.ronda.q.slice(0, n).map(q => q.i)), otra = this.ronda(c, A.d, A.e, x.vis);
      const nuevas = otra.q.filter(q => !ya.has(q.i)), resto = [...nuevas, ...otra.q.filter(q => ya.has(q.i))];
      A.ronda = {ver: c.ver, q: [...A.ronda.q.slice(0, n), ...resto.slice(0, PREGUNTAS - n)], r: A.ronda.r};
    }
  },
  /* op: opción elegida, o null si no contesta. Al responder la décima se resuelve la etapa en el mismo guardado */
  responder(c, x, n, op) {
    const A = x.act, R = A && A.ronda; if (!R || R.r.length !== n) return false;
    const v = this.ver(c, A.e, R.q[n]); if (!v) return false;
    const ok = op !== null && op === v.bien; R.r.push(ok ? 1 : 0); A.pts += ok ? DIF[A.d].si : DIF[A.d].no;
    if (R.r.length === PREGUNTAS) this.cerrar(c, x);
  },
  cerrar(c, x) {
    const A = x.act, ok = A.ronda.r.reduce((a, b) => a + b, 0), e = A.e; delete A.ronda;
    if (ok >= MINIMO) { A.ult = {e, ok, t: "avance"}; A.e++; if (A.e === c.etapas.length) this.fin(x, "g"); }
    else if (e > 0) { A.ult = {e, ok, t: "retroceso"}; A.e--; }
    else { A.ult = {e, ok, t: "retirada"}; A.ret++; if (A.ret === MAX_RET) this.fin(x, "p"); }
  },
  fin(x, f) {
    const A = x.act, r = x.res; A.fin = f;
    if (f === "p") { r.p = (r.p || 0) + 1; return; }
    r.g = (r.g || 0) + 1; r.d = Math.max(r.d || 0, A.d); if (!A.ret) r.per = (r.per || 0) + 1;
  },
  /* dejarla a medias cuenta como perdida: si no, bastaría con empezar otra para librarse de las retiradas */
  abandonar(x) { if (!x.act || x.act.fin) return false; delete x.act.ronda; delete x.act.ult; x.act.dejada = 1; this.fin(x, "p"); },
};

/* ---------- Insignias ---------- */
const MOTIVO = {
  teniente: '<path d="M32 17v30M32 13l5 8h-10z"/><path d="M25 39l7-5 7 5"/>',
  capitan: '<path d="M21 19l22 24M43 19L21 43"/><path d="M19 38l7 7M45 38l-7 7"/>',
  coronel: '<path d="M22 46V25h-3v-7h5v4h5v-4h6v4h5v-4h5v7h-3v21z"/><path d="M29 46v-8a3 3 0 0 1 6 0v8"/>',
  general: '<path d="M32 18l3.3 7 7.7.9-5.7 5.3 1.5 7.6L32 35l-6.8 3.8 1.5-7.6-5.7-5.3 7.7-.9z"/><path d="M17 27c-2 9 3 17 12 20M47 27c2 9-3 17-12 20"/>',
};
function insignia(cat, oro, px = 64) {
  const C = CAT[cat], c = oro ? "#F5C451" : C.c;
  return `<svg class="cp-in" width="${px}" height="${px * 1.25}" viewBox="0 0 64 80" fill="none" stroke-linejoin="round" stroke-linecap="round" role="img" aria-label="${oro ? "Insignia dorada" : "Insignia"} de ${C.n}"><path d="M20 50l-6 26 10-5 6 8 4-22zM44 50l6 26-10-5-6 8-4-22z" fill="${C.c}" opacity=".85"/><circle cx="32" cy="32" r="29" fill="#0C1424" stroke="${c}" stroke-width="3"/><circle cx="32" cy="32" r="24.5" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-width="1" stroke-dasharray="${oro ? "none" : "1 3"}"/><g stroke="${c}" stroke-width="2.6">${MOTIVO[cat]}</g></svg>`;
}

/* ---------- Datos de las campañas ---------- */
const CARGA = {};
const cargar = k => CARGA[k] || (CARGA[k] = fetch(`campanas/${k}.json`, {cache: "no-cache"}).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete CARGA[k]; throw e; }));

/* ---------- Mapa ---------- */
/* Carta en beige: papel, relieve en sepia y costas y ríos a tinta. Los datos (campanas/carta-<id>.json) salen de herramientas/campanas/construir_carta.py */
const TINTA = "#43301C", TIERRA = "#EFE3C6", MAR = "#D3C29C", ROJO = "#A5341C", VERDE = "#3E6B45", HALO = "rgba(244,234,210,.92)";
const trazar = (ctx, toS, L, cerrar) => { ctx.beginPath(); for (const l of L) { for (let i = 0; i < l.length; i += 2) { const [x, y] = toS(l[i], l[i + 1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } if (cerrar) ctx.closePath(); } };
function papel(ctx, toS, {W, H}, k, relieve) {
  ctx.save(); ctx.lineJoin = ctx.lineCap = "round";
  if (relieve) { ctx.globalCompositeOperation = "color"; ctx.fillStyle = "#B8935A"; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = .6; }
  ctx.fillStyle = TIERRA; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  const g = toS(1, 0)[0] - toS(0, 0)[0], [lo0, la0] = [-toS(0, 0)[0] / g, toS(0, 0)[1] / g], paso = [1, 2, 5, 10].find(p => p * g > 70) || 20;
  if (k) {
    const agua = () => { trazar(ctx, toS, k.tierra, true); ctx.rect(0, 0, W, H); };
    agua(); ctx.fillStyle = MAR; ctx.fill("evenodd");
    // líneas de agua: la costa repetida mar adentro, cada vez más tenue
    ctx.save(); agua(); ctx.clip("evenodd"); trazar(ctx, toS, k.tierra, true);
    for (const [an, col] of [[19, "#A98F62"], [17.6, MAR], [12.6, "#97794A"], [11, MAR], [6.6, "#83643A"], [4.8, MAR]]) { ctx.lineWidth = an; ctx.strokeStyle = col; ctx.stroke(); }
    ctx.restore();
    for (const [r, l] of k.rios) { trazar(ctx, toS, [l], false); ctx.lineWidth = Math.max(.7, 1.9 - r * .14); ctx.strokeStyle = "rgba(92,84,66,.8)"; ctx.stroke(); }
    trazar(ctx, toS, k.lagos, true); ctx.fillStyle = MAR; ctx.fill("evenodd"); ctx.lineWidth = .9; ctx.strokeStyle = "#6B4F2E"; ctx.stroke();
    trazar(ctx, toS, k.tierra, true); ctx.lineWidth = 1.3; ctx.strokeStyle = TINTA; ctx.stroke();
  }
  // meridianos y paralelos
  ctx.lineWidth = .7; ctx.strokeStyle = "rgba(67,48,28,.2)"; ctx.beginPath();
  for (let a = Math.ceil(lo0 / paso) * paso; (a - lo0) * g < W; a += paso) { ctx.moveTo((a - lo0) * g, 0); ctx.lineTo((a - lo0) * g, H); }
  for (let a = Math.floor(la0 / paso) * paso; (la0 - a) * g < H; a -= paso) { ctx.moveTo(0, (la0 - a) * g); ctx.lineTo(W, (la0 - a) * g); }
  ctx.stroke();
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) / 2); v.addColorStop(0, "rgba(120,80,30,0)"); v.addColorStop(1, "rgba(120,80,30,.26)"); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
// marco graduado, con los tramos alternos de las cartas antiguas, y rosa de los vientos
function marco(ctx, toS, {W, H}, rosa) {
  ctx.save(); ctx.setLineDash([]);
  const g = toS(1, 0)[0] - toS(0, 0)[0], lo0 = -toS(0, 0)[0] / g, la0 = toS(0, 0)[1] / g, paso = [.25, .5, 1, 2, 5, 10].find(p => p * g > 26) || 20, B = 7;
  ctx.fillStyle = "#EFE3C6"; for (const r of [[0, 0, W, B], [0, H - B, W, B], [0, 0, B, H], [W - B, 0, B, H]]) ctx.fillRect(...r);
  ctx.fillStyle = "#6B4F2E";
  for (let n = Math.floor(lo0 / paso); (n * paso - lo0) * g < W; n++) if (n & 1) for (const y of [2, H - B + 2]) ctx.fillRect((n * paso - lo0) * g, y, paso * g, 3);
  for (let n = Math.ceil(la0 / paso); (la0 - n * paso) * g < H; n--) if (n & 1) for (const x of [2, W - B + 2]) ctx.fillRect(x, (la0 - n * paso) * g, 3, paso * g);
  ctx.lineWidth = 1; ctx.strokeStyle = TINTA; ctx.strokeRect(B + .5, B + .5, W - 2 * B - 1, H - 2 * B - 1);
  if (rosa) {
    const R = 27; ctx.translate(...rosa); ctx.beginPath(); ctx.arc(0, 0, R * .62, 0, 7); ctx.strokeStyle = "rgba(67,48,28,.6)"; ctx.stroke();
    for (let i = 0; i < 8; i++) { const r = i & 1 ? R * .55 : R, m = i & 1 ? 3 : 5; ctx.save(); ctx.rotate(i * Math.PI / 4); for (const l of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(l * m, -m * 1.3); ctx.lineTo(0, -r); ctx.closePath(); ctx.fillStyle = l < 0 ? TINTA : "#F4EAD2"; ctx.fill(); ctx.lineWidth = .8; ctx.strokeStyle = TINTA; ctx.stroke(); } ctx.restore(); }
    ctx.font = "700 13px Georgia,serif"; ctx.textAlign = "center"; ctx.fillStyle = TINTA; ctx.fillText("N", 0, -R - 5);
  }
  ctx.restore();
}
/* st: {e: etapa actual o -1, hechas, mudo: sin nombres (mientras se pregunta), sel} */
function mapa(X, cv, c, st, toca) {
  const hasta = i => c.ruta.findIndex(p => p[0] === c.etapas[i].g[0] && p[1] === c.etapas[i].g[1]);
  // al acercarse a una comarca, las imágenes del terreno se ven borrosas y con los cultivos de hoy: papel liso
  const relieve = c.encuadre[1] - c.encuadre[0] > 8;
  let puntos = [], m = null, carta = null;
  const pinta = (ctx, toS, path, {W, H}) => {
    const s = st(), P = c.ruta.map(p => toS(p[1], p[0])), rosa = W > 560 ? [W - 48, H - 50] : null, cajas = rosa ? [[W - 84, H - 100, 84, 100], [0, H - 60, innerWidth > 980 ? 415 : 0, 60]] : []; if (!s.portada) cajas.push([W - 60, 0, 60, 152]); // rosa, leyenda y botones
    const libre = (x, y, w, h) => x > 9 && y > 9 && x + w < W - 9 && y + h < H - 9 && !cajas.some(b => x < b[0] + b[2] && b[0] < x + w && y < b[1] + b[3] && b[1] < y + h);
    const texto = (x, y, t, f, col, d, halo = HALO) => { ctx.font = f; const w = ctx.measureText(t).width, h = 16;
      for (const [bx, by] of d ? [[x + d, y - 8], [x - d - w, y - 8], [x - w / 2, y + d], [x - w / 2, y - d - h]] : [[x - w / 2, y - 8]]) if (libre(bx, by, w, h)) { cajas.push([bx, by, w, h]); ctx.lineWidth = 3.5; ctx.strokeStyle = halo; ctx.lineJoin = "round"; if (halo) ctx.strokeText(t, bx, by + 12); ctx.fillStyle = col; ctx.fillText(t, bx, by + 12); return; } };
    const linea = (L, col, an, dash) => { if (L.length < 2) return; ctx.beginPath(); L.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = an; ctx.lineJoin = "round"; ctx.stroke(); ctx.setLineDash([]); };
    if (c.zona) { const [la, lo, r] = c.zona, [x, y] = toS(lo, la), R = Math.abs(toS(lo, la + r)[1] - y); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fillStyle = "rgba(165,52,28,.1)"; ctx.fill(); ctx.setLineDash([4, 5]); ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(165,52,28,.65)"; ctx.stroke(); ctx.setLineDash([]); if (!s.mudo) texto(x, y - R, c.zona[3], "italic 600 14px Georgia,serif", "#7E2A17", 6); }
    linea(P, "rgba(125,42,23,.7)", 1.8, c.marcha ? [7, 6] : [2, 6]);
    if (s.e >= 0) linea(P.slice(0, hasta(Math.min(s.e, c.etapas.length - 1)) + 1), ROJO, 3, c.marcha ? [] : [2, 6]);
    const M = c.etapas.map((E, i) => ({i, E, p: toS(E.g[1], E.g[0])})), otros = s.mudo ? [] : [...c.ruta.filter(p => p[2]), ...c.lugares].map(p => [...toS(p[1], p[0]), p[2]]);
    otros.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fillStyle = TIERRA; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = TINTA; ctx.stroke(); });
    M.forEach(({p}) => cajas.push([p[0] - 13, p[1] - 13, 26, 26]));
    M.slice().sort((a, b) => (a.i === s.e) - (b.i === s.e)).forEach(({i, E, p: [x, y]}) => {
      const act = i === s.e, ya = i < s.hechas;
      if (E.pr !== "e") { ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.setLineDash([3, 4]); ctx.lineWidth = 1.4; ctx.strokeStyle = TINTA; ctx.stroke(); ctx.setLineDash([]); }
      if (act || i === s.sel) { ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = act ? ROJO : TINTA; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fillStyle = ya ? VERDE : act ? ROJO : "#F7EFDB"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ya || act ? "#F7EFDB" : TINTA; ctx.stroke();
      if (ya || act) { ctx.beginPath(); ctx.arc(x, y, 13.2, 0, 7); ctx.lineWidth = 1; ctx.strokeStyle = TINTA; ctx.stroke(); }
      ctx.font = "700 13px Outfit,sans-serif"; ctx.fillStyle = ya || act ? "#fff" : TINTA; ctx.textAlign = "center"; ctx.fillText(ya ? "✓" : i + 1, x, y + 4.5); ctx.textAlign = "left";
    });
    if (!s.mudo) {
      M.forEach(({E, i, p}) => texto(p[0], p[1], E.nombre, "700 15px Georgia,serif", i === s.e ? "#8F2B16" : "#2E1F10", 25));
      // en un mapa estrecho los lugares de paso solo se nombran al acercarse
      if (W > 560 || m && m.vista()[1] - m.vista()[0] < 14) otros.forEach(([x, y, t]) => texto(x, y, t, "13px Georgia,serif", TINTA, M.some(k => Math.hypot(k.p[0] - x, k.p[1] - y) < 20) ? 24 : 7));
    }
    // mares, regiones y ríos: al final, solo donde queda sitio
    if (!s.mudo || s.portada) for (const [la, lo, t, k] of c.rotulos) { ctx.letterSpacing = k === "region" ? "4px" : "1px"; const [x, y] = toS(lo, la); texto(x, y, t, k === "region" ? "13px Georgia,serif" : "italic 13px Georgia,serif", k === "region" ? "rgba(67,48,28,.72)" : "#4E3A1E", 0, k === "mar" ? MAR : k === "rio" ? HALO : ""); ctx.letterSpacing = "0px"; }
    marco(ctx, toS, {W, H}, rosa); puntos = M.map(m => m.p);
  };
  const o = {kmax: 170, relieve, pinta, fondo: (ctx, toS, t) => papel(ctx, toS, t, carta, relieve), toca: (lon, lat, x, y) => { let b = -1, d = 24; puntos.forEach((p, i) => { const k = Math.hypot(p[0] - x, p[1] - y); if (k < d) { d = k; b = i; } }); toca(b); }};
  m = X.qMap(cv, o);
  const [a, b, s, n] = c.encuadre; m.encuadra = () => m.fit([a, b, n, s]); m.encuadra();
  // sin la carta el juego sigue: se ve el papel con el recorrido
  cargar("carta-" + c.id).then(k => { carta = k; o.caja = k.caja; m.zoomAt(1); }).catch(() => {});
  return m;
}

/* ---------- Páginas ---------- */
const T = s => window.i18nT ? window.i18nT(s) : s;
const AVISO = "Todavía no hay cuentas: la partida y la experiencia se guardan solo en este navegador.";
const estado = x => { const A = x.act; return A && !A.fin ? "En curso" : x.res.per ? "Ganada sin retiradas" : x.res.g ? "Ganada" : x.res.p ? "Sin ganar todavía" : "Sin empezar"; };
const enHash = id => location.hash.split("/").slice(0, 3).join("/") === "#juegos/campana" + (id ? "/" + id : "");

async function indice(X) {
  const {app, esc} = X; let I;
  try { I = await cargar("indice"); } catch (_) { app.innerHTML = '<p style="padding:80px 0">No se pudieron cargar las campañas.</p>'; return; }
  if (!enHash("")) return;
  const S = Datos.leer();
  document.body.classList.add("nofoot");
  app.innerHTML = `<div class="tlstage qestage cp"><section class="qe-hd"><a class="qe-back" href="#juegos">← Todos los juegos</a><div class="qe-k">Juego</div><h1>Campaña</h1><p>Recorre una campaña militar batalla a batalla. En cada una respondes 10 preguntas de historia: con 7 aciertos avanzas y con menos retrocedes.</p></section>
  <div class="cp-g">${I.map(c => { const x = S[c.id] || {act: null, res: {}}, A = x.act, v = A && !A.fin ? A.e : x.res.g ? c.n : 0; return `<a class="cp-c" href="#juegos/campana/${c.id}" style="--cc:${CAT[c.cat].c}">${insignia(c.cat, x.res.per, 76)}<div><span class="cp-k">${CAT[c.cat].n} <i>·</i> <span>${c.n} batallas</span></span><h2>${esc(c.titulo)}</h2><p class="cp-f">${esc(c.fechas)}</p><p>${esc(c.resumen)}</p><div class="cp-b" aria-hidden="true"><i style="width:${v * 100 / c.n}%"></i></div><span class="cp-s"><b>${estado(x)}</b>${A && !A.fin ? ` · <span data-noi18n>${v} / ${c.n}</span>` : ""}</span></div></a>`; }).join("")}</div>
  <h2 class="cp-h">Categorías</h2><div class="cp-cat">${Object.entries(CAT).map(([k, C]) => { const n = I.filter(c => c.cat === k).length; return `<div style="--cc:${C.c}">${insignia(k, false, 48)}<div><b>${C.n}</b><span>${C.b}</span><small>${n ? `<span data-noi18n>${n}</span> <span>${n === 1 ? "campaña disponible" : "campañas disponibles"}</span>` : "Aún sin campañas"}</small></div></div>`; }).join("")}</div>
  <p class="cp-n">La categoría depende solo del número de batallas. La insignia dorada se consigue al ganar una campaña sin ninguna retirada.</p><p class="cp-n">${window.Cuenta.nota(AVISO)}</p></div>`;
}

async function jugar(X, id) {
  const {app, esc} = X; let c;
  try { const I = await cargar("indice"); if (!I.some(x => x.id === id)) { location.replace("#juegos/campana"); return; } c = await cargar(id); } catch (_) { app.innerHTML = '<p style="padding:80px 0">No se pudieron cargar las campañas.</p>'; return; }
  if (!enHash(id)) return;
  const N = c.etapas.length, K = CAT[c.cat];
  // una campaña que se acorte no puede dejar una partida fuera del recorrido
  Datos.cambiar(id, x => { if (x.act && (x.act.e > N || !x.act.fin && x.act.e === N)) { x.act = null; return; } return false; });
  let sel = -1, dif = 2, visto = null, exp = null; // visto: la pregunta que se acaba de responder, con su explicación en pantalla; exp: experiencia de la última etapa
  document.body.classList.add("nofoot");
  app.innerHTML = `<div class="tlstage qestage cp" style="--cc:${K.c}"><section class="qe-gh"><a class="qe-back" href="#juegos/campana">← Todas las campañas</a><div class="cp-ti">${insignia(c.cat, false, 46)}<div class="qe-ttl"><h1>${esc(c.titulo)}</h1><p><span>${K.n}</span> · <span data-noi18n>${esc(c.fechas)}</span><span id="cpd"></span></p></div></div><div class="qe-sc" id="cpsc"></div></section>
  <ol class="cp-et" id="cpet"></ol>
  <div class="qe-play"><div><div class="qe-mapw"><canvas id="cpcv" role="img" aria-label="Mapa de la campaña"></canvas><div class="qe-zm"><button type="button" id="cpzi" title="Acercar" aria-label="Acercar">+</button><button type="button" id="cpzo" title="Alejar" aria-label="Alejar">−</button><button type="button" id="cpzt" title="Ver toda la campaña" aria-label="Ver toda la campaña">⤢</button></div>
  <div class="cp-le"><span><i class="ya"></i>Superada</span><span><i class="ac"></i>Actual</span><span><i></i>Pendiente</span>${c.etapas.some(e => e.pr !== "e") ? '<span><i class="ap"></i>Lugar no exacto</span>' : ""}</div></div><p class="cp-nm">${esc(c.notamapa)}</p></div>
  <div class="qe-side" id="cpp"></div></div></div>`;
  window.scrollTo(0, 0);
  const $ = s => document.getElementById(s), pan = $("cpp"), cv = $("cpcv");
  const partida = () => { const A = Datos.de(id).act; return A; };
  const viva = A => A && !A.fin;
  const M = mapa(X, cv, c, () => { const A = partida(); return {e: viva(A) ? A.e : -1, hechas: A && A.fin !== "p" ? A.e : 0, mudo: !!(viva(A) && A.ronda || visto), sel}; }, i => { const A = partida(); if (visto || viva(A) && A.ronda) return; sel = i; pinta(); });
  $("cpzi").onclick = () => M.zoomAt(1.6); $("cpzo").onclick = () => M.zoomAt(1 / 1.6); $("cpzt").onclick = () => M.encuadra();

  const lugar = E => `<dt>Lugar</dt><dd>${esc(E.donde)}${E.pr === "a" ? " <small>(aproximado)</small>" : E.pr === "d" ? " <small>(discutido)</small>" : ""}${E.nota ? `<br><small>${esc(E.nota)}</small>` : ""}</dd>`;
  const ficha = E => E.ficha ? `<p class="cp-l"><a href="#doc-${E.ficha}">Ver la ficha de este hecho →</a></p>` : "";
  const datos = E => `<dl class="cp-dl"><dt>Tipo</dt><dd>${esc(E.tipo)}</dd><dt>Fecha</dt><dd>${esc(E.fecha)}</dd>${lugar(E)}<dt>Bandos</dt><dd>${esc(E.bandos)}</dd></dl>`;
  const historia = E => `<div class="cp-hi"><h3>Lo que pasó en la historia</h3><p>${esc(E.historia)}</p></div>`;
  const nombre = i => `<b>${esc(c.etapas[i].nombre)}</b>`;
  const dosClics = (b, f) => { const t = b.textContent; b.onclick = () => { if (b.dataset.va) return f(); b.dataset.va = 1; b.textContent = T("¿Seguro? Contará como perdida"); setTimeout(() => { if (b.isConnected) { delete b.dataset.va; b.textContent = t; } }, 5000); }; };
  const foco = s => { const h = pan.querySelector(s); if (h) { h.tabIndex = -1; h.focus({preventScroll: true}); } if (innerWidth <= 980 && pan.getBoundingClientRect().top < 0) pan.scrollIntoView({block: "start"}); };

  function cabecera(A) {
    const n = A ? Math.min(A.e, N) : 0, hechas = A && A.fin === "p" ? 0 : n, muda = !!(viva(A) && A.ronda || visto);
    $("cpd").innerHTML = A ? ` · <span>${DIF[A.d].n}</span>` : "";
    $("cpsc").innerHTML = A ? `<span>Superadas <b data-noi18n>${n} / ${N}</b></span><span>Retiradas <b data-noi18n><i class="cp-r">${"⚑".repeat(A.ret)}<i>${"⚑".repeat(MAX_RET - A.ret)}</i></i> ${A.ret} / ${MAX_RET}</b></span><span>${A.fin ? "Fin" : "Quedan"} <b data-noi18n>${A.fin ? "" : MAX_RET - A.ret}</b></span><span class="pt">Puntuación <b data-noi18n>${A.pts}</b></span>` : "";
    if (A && A.fin) $("cpsc").children[2].remove();
    $("cpet").innerHTML = c.etapas.map((E, i) => { const k = i < hechas ? "ya" : viva(A) && i === A.e ? "ac" : ""; return `<li class="${k}${i === sel ? " sel" : ""}"${k === "ac" ? ' aria-current="step"' : ""}><button type="button" data-e="${i}"${muda ? " disabled" : ""}><i>${k === "ya" ? "✓" : i + 1}</i><span>${esc(E.nombre)}</span></button></li>`; }).join("") + `<li class="tot" aria-hidden="true"><i style="width:${hechas * 100 / N}%"></i></li>`;
    $("cpet").querySelectorAll("[data-e]").forEach(b => { b.onclick = () => { sel = +b.dataset.e; pinta(); foco("h2"); }; });
  }
  function pinta() {
    if (!pan.isConnected) return;
    const x = Datos.de(id), A = x.act;
    app.querySelector(".cp").classList.toggle("jug", !!(visto || viva(A) && A.ronda));
    cabecera(A); M.draw();
    if (visto) return;
    if (viva(A) && A.ronda) return pregunta();
    if (sel >= 0) return etapa(A);
    if (!A) return inicio(x);
    if (A.fin) return final(x);
    previa(A);
  }
  function etapa(A) {
    const E = c.etapas[sel];
    pan.innerHTML = `<div class="cp-k"><span>Etapa</span> <span data-noi18n>${sel + 1}</span></div><h2 class="qe-q">${esc(E.nombre)}</h2>${datos(E)}<p>${esc(E.antes)}</p>${historia(E)}${ficha(E)}<div class="qe-row"><button type="button" class="qe-btn" id="cpv">← Volver a la partida</button></div>`;
    if (!A) $("cpv").textContent = T("← Volver");
    $("cpv").onclick = () => { sel = -1; pinta(); };
  }
  function inicio(x) {
    pan.innerHTML = `<h2 class="qe-q">Antes de empezar</h2><p>${esc(c.resumen)}</p><p class="cp-p">${esc(c.desde)}</p>${c.doc ? `<p class="cp-l"><a href="#doc-${c.doc}">Leer el documento para prepararte →</a></p>` : ""}
    <ul class="cp-re"><li>Cada batalla son 10 preguntas. Necesitas 7 aciertos para avanzar.</li><li>Con menos de 7 retrocedes a la batalla anterior.</li><li>Si fallas en la primera, cuenta una retirada. Con tres retiradas pierdes la campaña.</li></ul>
    <h3 class="cp-h3">Dificultad</h3><div class="qe-chips" role="group" aria-label="Dificultad">${Object.entries(DIF).map(([k, d]) => `<button type="button" class="qe-chip" data-d="${k}">${d.n}</button>`).join("")}</div><p class="qe-note" id="cpdt"></p><p class="qe-note">No se puede cambiar una vez empezada la campaña.</p>${document.documentElement.lang !== "es" ? '<p class="qe-note">Las preguntas y los textos históricos están solo en español.</p>' : ""}
    <div class="qe-row"><button type="button" class="qe-btn" id="cpgo">Empezar la campaña →</button></div><p class="cp-p">${window.Cuenta.nota(AVISO)}</p>`;
    const p = () => { pan.querySelectorAll("[data-d]").forEach(b => { const on = +b.dataset.d === dif; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); $("cpdt").textContent = T(DIF[dif].t); };
    pan.querySelectorAll("[data-d]").forEach(b => { b.onclick = () => { dif = +b.dataset.d; p(); }; }); p();
    $("cpgo").onclick = () => { Datos.cambiar(id, y => { if (viva(y.act)) return false; Reglas.empezar(y, dif); }); pinta(); foco("h2"); };
  }
  function resultado(A) {
    const u = A.ult; if (!u) return "";
    const t = u.t === "avance" ? "Has superado la etapa" : u.t === "retroceso" ? "No llegas a 7: retrocedes una batalla" : "No llegas a 7: una retirada";
    return `<div class="cp-u ${u.t}"><b>${t}</b><p><span data-noi18n>${u.ok} / ${PREGUNTAS}</span> <span>aciertos en</span> ${nombre(u.e)}.</p>${u.t !== "avance" && !A.fin ? "<p>Es solo una regla del juego. No cambia lo que ocurrió.</p>" : ""}</div>${verXp()}${historia(c.etapas[u.e])}`;
  }
  // una ronda cerrada (o dejada a medias al abandonar) pasa a experiencia; al ganar se suma el premio de la campaña
  function sumarXp(A, q, r) {
    const F = partida(), x = Niveles.etapa(c, A, q, r, q.map(g => (Reglas.ver(c, A.e, g) || {}).bien));
    exp = {x, p: F && F.fin === "g" ? Niveles.campana(c, !F.ret) : null};
  }
  const verXp = () => exp ? Niveles.resultado(exp.x) + Niveles.premioCampana(exp.p) : "";
  function previa(A) {
    const E = c.etapas[A.e];
    pan.innerHTML = `${resultado(A)}<div class="cp-k"><span>${!A.ult ? "Etapa" : A.ult.t === "avance" ? "Siguiente etapa" : "Vuelves a la etapa"}</span> <span data-noi18n>${A.e + 1}</span> <span data-noi18n>/ ${N}</span></div><h2 class="qe-q">${esc(E.nombre)}</h2>${datos(E)}<p>${esc(E.antes)}</p>
    <div class="qe-row"><button type="button" class="qe-btn" id="cpgo">Responder las 10 preguntas →</button></div><p class="cp-p">Puedes salir cuando quieras: seguirás en la misma pregunta.</p><button type="button" class="qe-skip" id="cpab">Abandonar la campaña</button>`;
    $("cpgo").onclick = () => { exp = null; Datos.cambiar(id, x => Reglas.abrir(c, x)); pinta(); foco("h2"); };
    dosClics($("cpab"), () => { const A = partida(), R = A.ronda && {q: [...A.ronda.q], r: [...A.ronda.r]}, D = {...A}; exp = null; if (Datos.cambiar(id, x => Reglas.abandonar(x)) && R && R.r.length) sumarXp(D, R.q.slice(0, R.r.length), R.r); pinta(); foco("h2"); });
  }
  function pregunta() {
    // si la campaña se ha corregido desde que se abrió la ronda, se rehacen las preguntas que faltan
    if (partida().ronda.ver !== c.ver) Datos.cambiar(id, x => Reglas.abrir(c, x));
    const A = partida(), R = A.ronda, n = R.r.length, v = Reglas.ver(c, A.e, R.q[n]);
    if (!v) { Datos.cambiar(id, x => { x.act.ronda.ver = ""; return Reglas.abrir(c, x); }); return pregunta(); }
    pan.innerHTML = `<div class="cp-q"><span class="cp-k"><span>Pregunta</span> <span data-noi18n>${n + 1} / ${PREGUNTAS}</span></span><span class="cp-pt" role="img" aria-label="${R.r.filter(Boolean).length} aciertos">${[...Array(PREGUNTAS)].map((_, i) => `<i class="${i < n ? R.r[i] ? "ok" : "ko" : i === n ? "ah" : ""}"></i>`).join("")}</span></div>
    <h2 class="qe-q">${esc(v.p)}</h2><div class="qe-opts">${v.o.map(([k, t]) => `<button type="button" class="qe-opt" data-k="${k}">${esc(t)}</button>`).join("")}</div><button type="button" class="qe-skip" id="cpns">No lo sé</button><div role="status" id="cpx"></div><div class="qe-row" id="cpnr" hidden><button type="button" class="qe-btn" id="cpsg">Siguiente →</button></div>`;
    const responde = (k, b) => {
      // primero se guarda y después se enseña: recargar no permite cambiar la respuesta
      visto = v; const D = {...A}, qs = [...R.q], rs = [...R.r, k !== null && k === v.bien ? 1 : 0];
      if (!Datos.cambiar(id, x => Reglas.responder(c, x, n, k))) { visto = null; return pinta(); }
      const ok = k === v.bien, d = DIF[A.d], fin = n + 1 === PREGUNTAS;
      if (fin) sumarXp(D, qs, rs);
      pan.querySelectorAll(".qe-opt").forEach(o => { o.disabled = true; o.classList.add(+o.dataset.k === v.bien ? "ok" : o === b ? "ko" : "dim"); });
      pan.querySelectorAll(".cp-pt i")[n].className = ok ? "ok" : "ko"; $("cpns").hidden = true;
      $("cpx").innerHTML = `<div class="qe-exp"><b class="${ok ? "ok" : "ko"}">${ok ? "¡Correcto!" : k === null ? "Sin respuesta" : "No es correcto"}</b> <span data-noi18n>${ok ? "+" + d.si : "−" + -d.no}</span>${v.orden ? `<ol class="cp-or">${v.orden.map(h => `<li>${esc(h[0])} <small>${esc(h[1])}</small></li>`).join("")}</ol>` : `<br>${esc(v.x)}<br><small><span>Fuente:</span> ${esc(v.f)}.</small>`}</div>`;
      $("cpnr").hidden = false; const s = $("cpsg"); if (fin) s.textContent = T("Ver el resultado →");
      s.onclick = () => { visto = null; sel = -1; pinta(); foco("h2,.cp-u b"); }; s.focus({preventScroll: true}); s.scrollIntoView({block: "nearest"});
      cabecera(partida()); M.draw();
    };
    pan.querySelectorAll(".qe-opt").forEach(b => { b.onclick = () => responde(+b.dataset.k, b); });
    $("cpns").onclick = () => responde(null, null);
  }
  function final(x) {
    const A = x.act, g = A.fin === "g", oro = g && !A.ret;
    pan.innerHTML = `<div class="cp-fi">${insignia(c.cat, oro, 104)}<h2>${g ? oro ? "Campaña perfecta" : "Campaña ganada" : A.dejada ? "Campaña abandonada" : "Campaña perdida"}</h2><p>${g ? oro ? "Has superado todas las batallas sin ninguna retirada. La insignia dorada es tuya." : "Has superado todas las batallas. Sin ninguna retirada conseguirías la insignia dorada." : A.dejada ? "Puedes volver a empezarla cuando quieras." : "Has sufrido tres retiradas. Las preguntas cambiarán en el próximo intento."}</p>
    <div class="qe-st"><span>Puntuación <b data-noi18n>${A.pts}</b></span><span>Etapas jugadas <b data-noi18n>${A.int}</b></span><span>Retiradas <b data-noi18n>${A.ret}</b></span></div></div>${verXp()}${A.ult ? historia(c.etapas[A.ult.e]) : ""}
    <div class="qe-row"><button type="button" class="qe-btn" id="cpot">Jugar otra vez</button><a class="qe-btn sec" href="#juegos/campana">Elegir otra campaña</a></div>${c.doc ? `<p class="cp-l"><a href="#doc-${c.doc}">Leer el documento →</a></p>` : ""}<p class="cp-p">${window.Cuenta.nota(AVISO)}</p>`;
    $("cpot").onclick = () => { Datos.cambiar(id, y => { if (!y.act || !y.act.fin) return false; dif = y.act.d; y.act = null; }); exp = null; pinta(); foco("h2"); };
  }
  // otra pestaña con la misma campaña: se sigue desde lo último guardado
  const otra = e => { if (!pan.isConnected) { removeEventListener("storage", otra); return; } if (e.key === CLAVE || e.key === null) { visto = null; pinta(); } };
  addEventListener("storage", otra);
  pinta();
}

/* tarjeta de la portada de Juegos: mapa real de la campaña más larga, sin mover */
async function portada(X, el) {
  try {
    const I = await cargar("indice"), c = await cargar(I.reduce((a, b) => b.n > a.n ? b : a).id), cv = el.querySelector("canvas"); if (!cv.isConnected) return;
    mapa(X, cv, c, () => ({e: 3, hechas: 3, mudo: true, portada: true, sel: -1}), () => {});
    el.querySelector(".jgc-yr").innerHTML = `<b>${X.esc(c.corto)}</b> · <span data-noi18n>${X.esc(c.fechas)}</span>`;
    const S = Datos.leer(), v = Object.values(S), st = el.parentNode.querySelector(".jgc-st");
    st.innerHTML = `<span>Campañas <b data-noi18n>${I.length}</b></span><span>Ganadas <b data-noi18n>${v.filter(x => x.res.g).length}</b></span>${v.some(x => x.act && !x.act.fin) ? "<span><b>Tienes una en curso</b></span>" : ""}`;
  } catch (_) { const y = el.querySelector(".jgc-yr"); if (y) y.textContent = ""; }
}

/* resumen para «Lo tuyo» */
async function resumen(esc) {
  const I = await cargar("indice"), S = Datos.leer();
  return I.map(c => { const x = S[c.id] || {act: null, res: {}}, A = x.act, v = A && !A.fin ? A.e : x.res.g ? c.n : 0; return `<a href="#juegos/campana/${c.id}" style="--c:${CAT[c.cat].c}"><b>${esc(c.titulo)}</b><span>${estado(x)}</span><div class="bar"><i style="width:${v * 100 / c.n}%;background:${CAT[c.cat].c}"></i></div></a>`; }).join("");
}

window.Campana = {PREGUNTAS, MINIMO, indice: () => cargar("indice"), resultados: () => Object.entries(Datos.leer()).map(([id, x]) => ({id, ...x.res})), pagina: (X, id) => id ? jugar(X, id) : indice(X), portada, resumen, limpiar, unir, Reglas, insignia, CATEGORIAS: CAT};
})();
