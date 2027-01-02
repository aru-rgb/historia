#!/usr/bin/env node
/* Juega al «Trivial histórico» en un navegador real: portada, filtros, partida entera, varios jugadores, guardado, repaso, idiomas y tamaños de pantalla.
   Uso: node herramientas/trivial/comprobar_trivial.js [carpeta para capturas]. Termina con error si algo falla. Las reglas se prueban aparte, en comprobar_reglas.js. */
const {chromium, devices} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "../.."), salida = process.argv[2], mal = [];
const ok = (v, t) => { if (!v) mal.push(t); console.log((v ? "✓ " : "✗ ") + t); };
const TIPOS = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg"};
const servidor = http.createServer((q, r) => fs.readFile(path.join(RAIZ, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")), (e, d) => { r.writeHead(e ? 404 : 200, {"Content-Type": TIPOS[path.extname(q.url.split("?")[0])] || "text/html"}); r.end(d); }));
let nav, URL;
async function abre(op, idioma = "es", mueve = false, modo = "plano") { // modo: "plano", el tablero SVG de reserva; "", la mesa de verdad
  const c = await nav.newContext({reducedMotion: mueve ? "no-preference" : "reduce", ...op}); await c.route(u => !u.href.startsWith(URL), r => r.abort());
  await c.addInitScript(i => { try { localStorage.setItem("historia-idioma", i); } catch (_) {} }, idioma);
  await c.addInitScript(modo => { try { if (!sessionStorage.getItem("plano")) { sessionStorage.setItem("plano", 1); localStorage.setItem("historia-trivial-cfg", JSON.stringify({modo})); } } catch (_) {} }, modo);
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.on("pageerror", e => ok(false, "error en la página: " + e.message)); p.on("response", r => { if (r.status() >= 400) ok(false, "no existe " + r.url()); }); return p;
}
const ve = async (p, h) => { await p.goto(URL + h); await p.waitForSelector(".qestage"); };
const foto = async (p, n, op = {}) => { if (salida) { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(350); await p.screenshot({path: path.join(salida, n + ".png"), ...op}); } };
const filtra = async (p, s) => { await p.evaluate(s => document.querySelectorAll(".tr-ds").forEach(d => { d.open = !!d.querySelector(s); }), s); await p.click(s); await p.evaluate(() => document.querySelectorAll(".tr-ds").forEach(d => { d.open = false; })); };
const partida = p => p.evaluate(() => JSON.parse(localStorage.getItem("historia-trivial-partida")));
const datos = p => p.evaluate(() => JSON.parse(localStorage.getItem("historia-trivial")));
const sinDesborde = async (p, t) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), t + ": nada se sale por los lados");
const fase = (p, f) => p.waitForFunction(f => f.includes(JSON.parse(localStorage.getItem("historia-trivial-partida")).fase), f);
/* un paso de la partida pulsando lo que pulsaría una persona; acierta: si responde bien */
async function paso(p, acierta = () => true) {
  const P = await partida(p), F = {orden: "#trd:enabled", tirar: "#trd:enabled", mover: "[data-ir]:enabled", pregunta: ".qe-opt:enabled", respuesta: "#trsi", fin: ".tr-vic"}[P.fase];
  await p.waitForSelector(F);
  if (P.fase === "orden" || P.fase === "tirar") await p.click(F);
  else if (P.fase === "respuesta") await p.click(F);
  else if (P.fase === "mover") { // hacia la insignia que falta más cercana o, con todas, al centro
    const a = await p.evaluate(P => { const {CASILLAS: C, Reglas: R} = Trivial, j = P.J[P.t], metas = R.completo(P) ? ["c"] : Object.keys(C).filter(a => C[a].tipo === "insignia" && !j.ins.includes(C[a].cat)), D = Object.fromEntries(metas.map(m => [m, 0])), Q = [...metas];
      while (Q.length) { const x = Q.shift(); C[x].v.forEach(y => { if (!(y in D)) { D[y] = D[x] + 1; Q.push(y); } }); } const nota = a => D[a] === 0 ? -9 : Math.abs(D[a] - 4); return Object.keys(R.posibles(P)).sort((a, b) => nota(a) - nota(b))[0]; }, P);
    await p.click(`[data-ir="${a}"]`);
  } else if (P.fase === "pregunta") { const buena = await p.evaluate(async id => (await Trivial.Banco.buscar(id)).correcta, P.q.id); const o = `.qe-opt[data-o="${acierta(P) ? buena : (buena + 1) % 4}"]`;
    await p.click(o, {timeout: 4000}).catch(async () => { // con varios navegadores a la vez, Playwright a veces se queda buscando un botón que está a la vista: se pulsa en su sitio, con el ratón de verdad
      await p.evaluate(o => document.querySelector(o).scrollIntoView({block: "center", behavior: "instant"}), o); const [x, y] = await p.evaluate(o => { const r = document.querySelector(o).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, o); await p.mouse.click(x, y); }); }
  if (P.fase !== "fin") await p.waitForFunction(s => JSON.parse(localStorage.getItem("historia-trivial-partida")).s > s, P.s);
  return P.fase;
}
const hasta = async (p, f, n = 600, ac) => { for (let i = 0; i < n; i++) { if (f(await partida(p))) return true; await paso(p, ac); } return false; };

const PRUEBAS = {
  async "portada y preparación"() {
    const p = await abre({viewport: {width: 1440, height: 900}}); await ve(p, "#juegos"); await p.waitForSelector("#jgtr img");
    ok(await p.locator(".jgcard").count() === 3 && await p.evaluate(() => [...document.querySelectorAll(".jgcard h2")].map(e => e.textContent).join() === "¿Quién es?,Campaña,Trivial histórico"), "portada: ¿Quién es?, Campaña y Trivial histórico");
    const cajas = await p.evaluate(() => [...document.querySelectorAll(".jgcard")].map(e => Math.round(e.getBoundingClientRect().width))); ok(new Set(cajas).size === 1, "las tres tarjetas miden lo mismo");
    await p.locator("#jgtr").scrollIntoViewIfNeeded(); await foto(p, "1-portada"); await p.click('.jgcard[href="#juegos/trivial"]'); await p.waitForSelector("#trgo");
    ok(await p.locator(".tr-vis .tr-c").count() === 64, "el tablero dibuja 64 casillas");
    ok(await p.locator("#trgo").isEnabled() && await p.locator(".tr-cu b").allTextContents().then(L => L.join() === Array(7).fill("50").join()), "350 preguntas: 50 por categoría");
    await filtra(p, '[data-civ="lidia"]'); ok(await p.locator("#trgo").isDisabled() && /Faltan preguntas/.test(await p.textContent("#trno")), "filtro sin preguntas bastantes: avisa y no deja empezar");
    await filtra(p, '[data-civ=""]'); await filtra(p, '[data-ep="edad-media"]'); await filtra(p, '[data-ep="edad-antigua"]'); ok(await p.locator("#trgo").isEnabled() && await p.locator(".tr-cu b").first().textContent() === "27", "se combinan dos épocas");
    await p.click("#trdc summary"); await p.fill(".tr-bu", "bizanc"); ok(await p.locator("[data-civ]:visible").count() === 1, "buscador de civilizaciones"); await p.fill(".tr-bu", ""); await p.keyboard.press("Escape"); ok(await p.locator(".tr-ds[open]").count() === 0, "los desplegables se cierran con Escape");
    await p.click('[data-nj="6"]'); ok(await p.locator(".tr-jug .j").count() === 6 && await p.locator("#trpu").isHidden(), "seis jugadores, y sin puntuación");
    await p.click('button[data-f="0"]'); await p.click('[data-de="0"][data-pf="aguila"]'); ok((await p.evaluate(() => JSON.parse(localStorage.getItem("historia-trivial-cfg")).jug.map(j => j.f))).filter((f, i, L) => L.indexOf(f) === i).length === 6, "cada jugador tiene una ficha distinta");
    await p.click('button[data-f="1"]'); await foto(p, "2-preparar", {fullPage: true});
    await sinDesborde(p, "preparación");
  },
  async "partida entera en solitario"() {
    const p = await abre({viewport: {width: 1440, height: 900}}); await ve(p, "#juegos/trivial"); await filtra(p, '[data-civ="roma"]'); await p.click('[data-pu="1"]'); await p.click("#trgo"); await p.waitForSelector("#trd:enabled");
    ok((await partida(p)).fase === "tirar", "un jugador: sin tirada de orden"); ok(await p.evaluate(() => document.activeElement.id === "trd"), "el dado tiene el foco");
    await p.keyboard.press("Enter"); await p.waitForSelector("[data-ir]"); const M = await partida(p);
    ok(await p.evaluate(P => document.querySelectorAll(".tr-luz .l").length === Object.keys(Trivial.Reglas.posibles(P)).length && document.querySelectorAll("[data-ir]").length === document.querySelectorAll(".tr-c.va").length, M), "se iluminan justo los destinos posibles"); await foto(p, "3-destinos");
    await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); await p.waitForSelector(".qe-opt"); ok(true, "se juega con el teclado");
    const v = () => p.evaluate(() => [document.querySelector(".qe-q").textContent, ...[...document.querySelectorAll(".qe-opt span")].map(e => e.textContent)].join("|")), antes = await v(), s = (await partida(p)).s;
    await p.reload(); await p.waitForSelector(".qe-opt"); ok(await v() === antes && (await partida(p)).s === s, "recargar conserva la pregunta y el orden de las respuestas");
    await p.click(".qe-opt"); await p.waitForSelector("#trsi"); const D1 = JSON.stringify(await datos(p)), P1 = await partida(p); await p.reload(); await p.waitForSelector("#trsi");
    ok(JSON.stringify(await datos(p)) === D1 && JSON.stringify((await partida(p)).J) === JSON.stringify(P1.J) && await p.locator(".qe-opt.ok").count() === 1 && await p.locator(".qe-opt:enabled").count() === 0, "recargar tras responder no repite puntos ni deja responder otra vez");
    await p.click("[data-g]"); ok(Object.keys((await datos(p)).guard).length === 1, "guardar una pregunta");
    ok(await hasta(p, P => P.J[0].ins.length === 1 && P.fase === "respuesta"), "gana una insignia"); ok(await p.locator(".tr-gana").count() === 1 && await p.locator(".tr-js .tr-in.si").count() === 1 && /1\/7/.test(await p.textContent(".tr-js")), "la insignia se ve ganada y el marcador pone 1/7"); await foto(p, "4-insignia");
    let fallos = 0; const fin = await hasta(p, P => P.fase === "fin", 900, P => P.hist.length % 9 !== 4 || P.q.tipo === "final" && fallos++ > 0); ok(fin, "se completa la partida"); await p.waitForSelector(".tr-vic"); const P = await partida(p);
    ok(P.J[0].ins.length === 7 && P.hist.at(-1).tipo === "final" && P.hist.at(-1).ok && P.J[0].pos === "c", "gana con las siete insignias y la pregunta final en el centro");
    const Q = await p.evaluate(async H => Promise.all(H.map(h => Trivial.Banco.buscar(h.id))), P.hist);
    ok(Q.every(q => q.civilizaciones.includes("roma")), `las ${Q.length} preguntas cumplen el filtro`);
    const D = await datos(p); await p.reload(); await p.waitForSelector(".tr-vic"); ok(JSON.stringify(await datos(p)) === JSON.stringify(D) && D.res.n === 1, "recargar el resultado no lo cuenta dos veces");
    const oks = P.hist.filter(h => h.ok).length; ok(D.res.ok === oks && D.res.ko === P.hist.length - oks, "los totales cuadran con la partida"); ok(await p.evaluate(() => localStorage.getItem("historia-xp")) === null, "no toca la experiencia de la web"); await foto(p, "6-resultado", {fullPage: true});
    await p.click('[data-re="ko"]'); await p.waitForSelector(".tr-re li"); ok(await p.locator(".tr-re li").count() === P.hist.length - oks, "revisar errores"); await p.click('[data-re="todo"]'); await p.waitForFunction(n => document.querySelectorAll(".tr-re li").length === n, P.hist.length); ok(true, "consultar todas las explicaciones");
    await p.click("#trgt"); await ve(p, "#juegos/trivial/guardadas"); await p.waitForSelector(".tr-re li"); ok(await p.locator(".tr-re li").count() === Object.keys((await datos(p)).guard).length, "página de preguntas guardadas");
    await ve(p, "#juegos/trivial/partida"); await p.click("#trot"); await p.waitForSelector("#trd:enabled"); const N = await partida(p); ok(N.hist.length === 0 && N.id !== P.id && N.civs[0] === "roma", "volver a jugar empieza otra igual");
    await ve(p, "#juegos/trivial"); await p.waitForSelector(".tr-sigue"); await p.click("#trgo"); await p.waitForSelector("dialog[open]"); await p.click("[data-cierra]"); ok((await partida(p)).id === N.id, "pide confirmación antes de borrar la partida en curso");
    await p.click("#trgo"); await p.click("#trsi"); await p.waitForSelector("#trd"); ok((await partida(p)).id !== N.id, "y la cambia si se confirma");
    await p.evaluate(() => LoTuyo.Datos.borrar()); ok(await p.evaluate(() => Object.keys(localStorage).every(k => !k.startsWith("historia-trivial"))), "«Borrar todo» de Lo tuyo borra también el trivial");
  },
  async "sin repetir preguntas"() {
    const p = await abre({viewport: {width: 1200, height: 800}}); await ve(p, "#juegos/trivial"); await p.waitForSelector("#trgo");
    const r = await p.evaluate(async () => {
      const {Banco, CATEGORIAS, CONFIG} = Trivial, F = {epocas: [], civs: []}, R = {};
      const ids = [], visto = {}; for (let i = 0; i < 60; i++) { const q = await Banco.elegir({cat: "militar", tipo: "normal", F, hist: ids.map(id => ({id})), visto}); ids.push(q.id); }
      R.unicas = new Set(ids.slice(0, 50)).size; R.sigue = ids.length; R.primera = ids[50] === ids[0];
      const ya = Object.fromEntries(ids.slice(0, 40).map(id => [id, 5])); const q = await Promise.all([...Array(40)].map(() => Banco.elegir({cat: "militar", tipo: "normal", F, hist: [], visto: ya}))); R.nuevas = q.every(x => !ya[x.id]);
      R.nivel = {}; for (const t of Object.keys(CONFIG.dificultad)) { const n = {}; for (let i = 0; i < 1500; i++) { const q = await Banco.elegir({cat: CATEGORIAS[i % 7], tipo: t, F, hist: [], visto: {}}); n[q.dificultad] = (n[q.dificultad] || 0) + 1; } R.nivel[t] = ["facil", "media", "dificil", "experto"].map(d => Math.round((n[d] || 0) / 15)); } return R;
    });
    ok(r.unicas === 50 && r.sigue === 60 && r.primera, "no repite en la partida y, agotadas, vuelve la más antigua sin pararse"); ok(r.nuevas, "prefiere las que el usuario no ha respondido");
    const C = {normal: [40, 45, 15, 0], insignia: [0, 40, 50, 10], final: [0, 0, 60, 40]}; ok(Object.entries(C).every(([t, L]) => L.every((n, i) => Math.abs(n - r.nivel[t][i]) <= 5)), "reparto de dificultad: " + JSON.stringify(r.nivel));
  },
  async "tres jugadores en el móvil"() {
    const p = await abre(devices["iPhone 13"]); await ve(p, "#juegos/trivial"); await p.click('[data-nj="3"]'); await sinDesborde(p, "preparar en el móvil"); await foto(p, "m1-preparar"); for (const [i, n] of ["Ana", "Bru", "<b>C</b>"].entries()) await p.locator(".tr-jug input").nth(i).fill(n);
    await p.click("#trgo"); await p.waitForSelector(".tr-or"); ok(await p.locator(".tr-js li").count() === 3 && await p.locator(".tr-js .n b").count() === 0, "progreso de los tres, con los nombres sin interpretar"); ok(await hasta(p, P => P.fase === "tirar", 60), "se sortea el orden");
    const P0 = await partida(p); ok(P0.J[0].orden[0] === Math.max(...P0.J.map(j => j.orden[0])), "empieza el número más alto"); await sinDesborde(p, "tablero en el móvil"); await foto(p, "m2-tablero");
    await paso(p); await p.waitForSelector("[data-ir]"); await foto(p, "m3-destinos"); await paso(p); await p.waitForSelector(".qe-opt"); await sinDesborde(p, "pregunta en el móvil"); await p.waitForTimeout(300); await foto(p, "m4-pregunta"); await paso(p, () => false); await p.waitForSelector("#trsi"); await foto(p, "m5-respuesta"); await paso(p);
    ok((await partida(p)).t === 1, "al fallar, pasa al segundo"); await hasta(p, P => P.hist.length === 2 && P.fase === "tirar", 20); ok((await partida(p)).t === 1, "al acertar, repite");
    await hasta(p, P => P.hist.length === 4 && P.fase === "tirar", 20, () => false); const P4 = await partida(p); ok(P4.t === 0, "y después del tercero, vuelve al primero"); ok(P4.J.every(j => !j.mas && !j.menos), "sin puntos entre varios");
    ok(await hasta(p, P => P.fase === "fin", 900, P => P.hist.length % 5 !== 2), "partida entera de tres"); await p.waitForSelector(".tr-vic"); ok(await p.locator(".tr-tb thead th").count() === 3, "estadísticas de los tres"); await sinDesborde(p, "resultado en el móvil"); await foto(p, "m6-resultado");
  },
  async "tableta, mapas, imágenes y animaciones"() {
    const p = await abre({viewport: {width: 834, height: 1112}}, "es", true); await ve(p, "#juegos/trivial"); await p.click("#trgo"); await p.waitForSelector("#trd:enabled"); await sinDesborde(p, "tableta"); await foto(p, "t1-tablero");
    await p.click("#trd"); await p.waitForSelector("[data-ir]"); await p.locator(".tr-c.va .f").first().click(); await p.waitForSelector(".qe-opt"); ok(true, "con animaciones, y eligiendo en el propio tablero"); 
    const pon = (id, cat) => p.evaluate(([id, cat]) => { const P = JSON.parse(localStorage.getItem("historia-trivial-partida")); P.q = {id, cat, tipo: "normal", o: [2, 0, 3, 1]}; P.fase = "pregunta"; localStorage.setItem("historia-trivial-partida", JSON.stringify(P)); }, [id, cat]);
    await pon("trivial-pol-000022", "politica"); await p.reload(); await p.waitForSelector(".tr-fg canvas"); await p.waitForTimeout(700); ok(await p.evaluate(() => { const c = document.querySelector(".tr-fg canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 2] < 110) n++; return n > 500; }), "el mapa resalta el territorio"); await foto(p, "t2-mapa");
    await pon("trivial-soc-000017", "sociedad"); await p.reload(); await p.waitForSelector(".tr-fg img"); await p.click(".amp"); await p.waitForSelector("dialog[open] img"); ok(await p.evaluate(() => { const i = document.querySelector("dialog img"); return getComputedStyle(i).objectFit === "contain" && i.getBoundingClientRect().bottom <= innerHeight; }), "la imagen se amplía entera, sin recortes"); await p.keyboard.press("Escape"); await p.waitForSelector("dialog", {state: "detached"}); ok(true, "y se cierra con Escape");
    await pon("trivial-mil-009999", "militar"); await p.reload(); await p.waitForSelector(".qe-opt"); ok((await partida(p)).q.id !== "trivial-mil-009999", "si una pregunta se retiró del banco, sale otra");
    await p.evaluate(() => localStorage.setItem("historia-trivial-partida", '{"v":1,"J":[]}')); await p.goto(URL + "#juegos/trivial/partida"); await p.reload(); await p.waitForSelector("#trgo"); ok(await p.locator(".tr-sigue").count() === 0, "una partida estropeada se ignora");
  },
  async "mesa"() {
    const p = await abre({viewport: {width: 1280, height: 800}}, "es", true, ""); const pide = []; p.on("request", r => pide.push(r.url())); await ve(p, "#juegos/trivial"); await p.waitForSelector(".tr-pre.d3 .tr-li"); await p.click('[data-nj="6"]'); await p.click("#trgo"); await p.waitForSelector(".jg.d3 .tr-li");
    ok(await hasta(p, P => P.fase === "tirar", 60) && await p.locator(".tr-li .fh").count() === 6, "sale sola, con las seis fichas"); await p.click("#trd"); await p.waitForSelector("[data-ir]"); await p.waitForTimeout(1300);
    const xy = await p.evaluate(() => { for (const g of document.querySelectorAll(".tr-c.va")) { const r = g.querySelector(".f").getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (document.elementFromPoint(x, y)?.closest(".tr-c") === g) return [x, y, g.dataset.a]; } }); await p.mouse.click(xy[0], xy[1]); await p.waitForSelector(".qe-opt"); ok((await partida(p)).J.some(j => j.pos === xy[2]), "se elige la casilla pulsando en el tablero, y es la que se ve");
    await hasta(p, P => P.hist.length === 3 && P.fase === "tirar", 40); ok(!pide.some(u => /three|mesa3d|trivial\/fotos/.test(u)), "se juega sin cargar nada de 3D"); await foto(p, "l1-ligera"); await sinDesborde(p, "mesa ligera");
    const f = await abre({viewport: {width: 1280, height: 800}}, "es", false, ""); await f.addInitScript(() => { const c = JSON.parse(localStorage.getItem("historia-trivial-cfg") || "{}"); localStorage.setItem("historia-trivial-cfg", JSON.stringify({...c, modo: "3d"})); }); await ve(f, "#juegos/trivial"); await f.click("#trgo"); await f.waitForSelector(".jg.d3 .tr-li"); ok(await f.locator("canvas.tr-3d, .tr-3b").count() === 0, "quien tuviera guardado el 3D entra en la mesa de todos, sin botón de 3D");
    ok(await f.evaluate(() => !document.fullscreenElement && getComputedStyle(document.querySelector("nav")).display === "none" && document.querySelector(".tr.jg").getBoundingClientRect().height >= innerHeight), "la partida ocupa toda la ventana, sin pedir la pantalla completa"); const vo = () => f.evaluate(() => [...document.querySelectorAll(".tr-vo a")].filter(a => { const r = a.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.height >= 36 && a.contains(e); }).map(a => a.getAttribute("href"))); ok((await vo()).join() === "#juegos/trivial,#juegos", "los dos botones de volver están a la vista");
    await paso(f); await f.waitForSelector("[data-ir]"); await f.click("[data-ir]"); await f.waitForSelector(".qe-opt"); await f.reload(); await f.waitForSelector(".jg.d3 .tr-li"); await f.waitForSelector(".qe-opt"); ok(true, "al recargar sigue la misma pregunta"); ok((await vo()).length === 2, "también durante la pregunta"); await f.click(".tr-vo a"); await f.waitForSelector(".tr-sigue"); ok((await vo()).join() === "#juegos,#", "«Volver» lleva a la portada del juego, con la partida guardada"); await f.click(".tr-vo a"); await f.waitForFunction(() => getComputedStyle(document.querySelector("nav")).display !== "none"); ok(true, "al salir del juego vuelve el menú de la web");
    const m = await abre({viewport: {width: 900, height: 600}}, "es", false, ""); await m.route("**/trivial/mesa.js", r => r.abort()); await ve(m, "#juegos/trivial"); await m.click("#trgo"); await m.waitForSelector(".jg:not(.d3) .tr-mesa .tr-t"); await hasta(m, P => P.hist.length === 1, 20); ok(true, "si la mesa no carga, se juega en el tablero de reserva");
  },
  async "cámara"() {
    for (const op of [{viewport: {width: 1280, height: 800}}, {viewport: {width: 400, height: 800}, isMobile: true, hasTouch: true}]) { const p = await abre(op, "es", true, ""), q = op.viewport.width; await ve(p, "#juegos/trivial"); await p.click("#trgo"); await p.waitForSelector(".jg.d3 .tr-li"); await paso(p); await p.waitForSelector("[data-ir]"); await p.waitForTimeout(1300); const cerca = () => p.evaluate(() => { const r = document.querySelector(".tr-li .fh svg").getBoundingClientRect(), m = document.querySelector(".tr-mesa").getBoundingClientRect(); return {w: r.width, dentro: r.x >= m.x && r.right <= m.right && r.y >= Math.max(0, m.y) - 2 && r.bottom <= m.bottom}; }), a = await cerca();
      await p.evaluate(() => { const C = Trivial.CASILLAS, L = [...document.querySelectorAll("[data-ir]")]; L[L.length - 1].click(); }); await p.waitForTimeout(950); const b = await cerca(); ok(b.w > a.w * 1.35 && b.dentro, `${q}: al mover, la cámara se acerca a la ficha y la lleva dentro`); await p.waitForSelector(".qe-opt"); ok(await p.locator(".tr.mueve").count() === 0, `${q}: y después sale la pregunta`); }
  },
  async "cámara con la mano"() {
    const p = await abre({viewport: {width: 1280, height: 800}}, "es", true, ""); await ve(p, "#juegos/trivial"); await p.click("#trgo"); await p.waitForSelector(".jg.d3 .tr-li"); await p.waitForTimeout(500); const T = () => p.evaluate(() => document.querySelector(".mu").style.transform), g = t => +t.match(/rotateZ\(([-\d.]+)/)[1], z = t => +t.match(/scale3d\(([\d.]+)/)[1], a = await T();
    await p.mouse.move(300, 600); await p.mouse.down(); await p.mouse.move(500, 560, {steps: 6}); await p.mouse.up(); await p.waitForTimeout(200); const b = await T(); ok(Math.abs(g(b) - g(a)) > 30 && (await partida(p)).fase === "tirar", "arrastrar gira el tablero, y no tira el dado");
    await p.mouse.wheel(0, -300); await p.waitForTimeout(200); const c = await T(); ok(z(c) > z(b) * 1.15, "la rueda acerca"); await p.click(".mn button:nth-child(2)"); await p.waitForTimeout(500); ok(z(await T()) < z(c), "el botón aleja"); await p.click(".mn button:last-child"); await p.waitForTimeout(900); ok(await T() === a, "y el de centrar lo deja como estaba");
    await p.evaluate(() => { const r = document.querySelector(".tr-mesa").getBoundingClientRect(); window.n = 0; new MutationObserver(() => n++).observe(document.querySelector(".mu"), {attributes: true}); }); await p.waitForTimeout(500); ok(await p.evaluate(() => n) === 0, "en reposo no se dibuja nada");
  },
  async "ventanas bajas"() {
    await Promise.all([[1366, 641], [1280, 585], [1000, 520]].map(async ([w, h]) => { const p = await abre({viewport: {width: w, height: h}}, "es", false, ""); await ve(p, "#juegos/trivial"); await p.waitForSelector(".tr-pre.d3 .tr-li"); ok(await p.evaluate(() => document.querySelector("#trgo").getBoundingClientRect().bottom <= innerHeight), `${w}×${h}: «Empezar partida» está a la vista`); await p.click("#trgo"); await p.waitForSelector(".jg.d3 .tr-li"); await paso(p); await p.waitForSelector("[data-ir]"); await p.click("[data-ir]"); await p.waitForSelector(".qe-opt"); await p.click(".qe-opt"); await p.waitForSelector("#trsi"); ok(await p.evaluate(() => document.querySelector("#trsi").getBoundingClientRect().bottom <= innerHeight && document.querySelector(".tr-la").scrollTop === 0), `${w}×${h}: la respuesta cabe entera`); await sinDesborde(p, `${w}×${h}`); }));
  },
  async "idiomas"() {
    const TX = () => { const r = []; const w = document.createTreeWalker(document.querySelector("#app"), NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while (n = w.nextNode()) { const e = n.nodeType === 3 ? n.parentElement : n; if (e.closest("[data-noi18n],script,style")) continue; (n.nodeType === 3 ? [n.nodeValue] : ["placeholder", "title", "aria-label"].map(a => n.getAttribute(a) || "")).forEach(t => { t = t.trim(); if (/[a-záéíóúñ]{2}/i.test(t)) r.push(t); }); } return r; };
    const recorre = async i => { const p = await abre({viewport: {width: 1300, height: 850}}, i), L = new Set(), mas = async () => (await p.evaluate(TX)).forEach(t => L.add(t)); await ve(p, "#juegos"); await p.waitForSelector("#jgtr img"); (await p.evaluate(() => [...document.querySelectorAll(".jgcard:last-child *")].flatMap(e => [...e.childNodes].filter(n => n.nodeType === 3 && !e.closest("[data-noi18n]")).map(n => n.nodeValue.trim())).filter(t => /[a-z]{2}/i.test(t)))).forEach(t => L.add(t));
      await ve(p, "#juegos/trivial"); await p.waitForSelector("#trgo"); await mas(); await p.click('[data-nj="2"]'); await p.click('button[data-f="0"]'); await filtra(p, '[data-civ="lidia"]'); await mas(); await filtra(p, '[data-civ=""]'); await p.click("#trgo"); await p.waitForSelector(".tr-or"); await mas(); await p.click("#tray"); await mas(); await p.keyboard.press("Escape");
      let n = 0; await hasta(p, P => P.fase === "fin", 1200, () => n++ % 4 !== 1).catch(e => ok(false, i + ": " + e.message)); await p.waitForSelector(".tr-vic"); await mas(); await p.click('[data-re="ko"]'); await p.waitForSelector(".tr-re"); await mas(); await p.context().close(); return L; };
    const es = await recorre("es"), claves = Object.keys(new Function(fs.readFileSync(path.join(RAIZ, "index.html"), "utf8").match(/const I18N_T=\{[\s\S]*?\n\};/)[0] + "return I18N_T")());
    const js = fs.readFileSync(path.join(RAIZ, "trivial/trivial.js"), "utf8"), sueltas = [...js.matchAll(/"((?:[A-ZÁÉÍÓÚ¿¡][^"<>`${}=]{3,}))"/g)].map(m => m[1]).filter(t => /[a-záéíóú] [a-záéíóú]/.test(t) || /^[A-ZÁ][a-záéíóú]+$/.test(t)), falta = [...new Set([...es, ...sueltas])].filter(t => !claves.includes(t) && !/^(AETERNUM|Enter|Escape|\d)/.test(t));
    ok(!falta.length, "todos los textos están en el diccionario" + (falta.length ? ": " + falta.join(" | ") : ` (${es.size} vistos en pantalla)`));
    for (const i of ["en", "ca", "fr"]) { const p = await abre({viewport: {width: 1300, height: 850}}, i); await ve(p, "#juegos/trivial"); await p.waitForSelector("#trgo"); await sinDesborde(p, i); if (i === "en") { ok(await p.textContent(".qe-hd h1") === "History Trivia" && /Ottoman/.test(await p.textContent(".tr-civ")), "en inglés, también las civilizaciones"); await foto(p, "i1-ingles"); } }
  },
};
(async () => {
  await new Promise(r => servidor.listen(0, r)); URL = `http://localhost:${servidor.address().port}/`; nav = await chromium.launch(); if (salida) fs.mkdirSync(salida, {recursive: true});
  const solo = process.env.SOLO; await Promise.all(Object.entries(PRUEBAS).filter(([n]) => !solo || n.includes(solo)).map(([n, f]) => f().catch(e => ok(false, `${n}: ${e.message.split("\n").slice(0, 3).join(" ")}`))));
  await nav.close(); servidor.close(); console.log(mal.length ? `\n${mal.length} fallos:\n- ${mal.join("\n- ")}` : "\nTodo bien"); process.exit(mal.length ? 1 : 0);
})();
