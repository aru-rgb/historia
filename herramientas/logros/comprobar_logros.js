#!/usr/bin/env node
/* Comprueba los logros y los objetivos semanales en un navegador real: semana de Madrid, sorteo, recompensas, logros, copia, idiomas y móvil.
   Uso: node herramientas/logros/comprobar_logros.js [carpeta para capturas]. Termina con error si algo falla. */
const {chromium, devices} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "../.."), salida = process.argv[2], mal = [];
const TIPO = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"};
const srv = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"content-type": TIPO[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(r);
});
const di = (ok, t) => { console.log((ok ? "  bien  " : "  FALLA ") + t); if (!ok) mal.push(t); };
const igual = (a, b, t) => di(JSON.stringify(a) === JSON.stringify(b), t + (JSON.stringify(a) === JSON.stringify(b) ? "" : `: ${JSON.stringify(a)}`));

(async () => {
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let vez = 0;
  const abrir = async (o = {}) => { const cx = await b.newContext({viewport: {width: 1280, height: 850}, locale: "es-ES", ...o}), p = await cx.newPage(); p.on("pageerror", e => mal.push("error de la página: " + e.message)); return p; };
  const ir = async (p, h) => { await p.goto(`${base}?${++vez}${h}`); await p.waitForFunction(() => window.Logros && Logros.listo()); await p.evaluate(() => Logros.listo()); await p.waitForSelector("#app section,#app .doc,#app .cp"); };
  const foto = (p, n, o) => salida && p.screenshot({path: path.join(salida, n + ".png"), fullPage: true, ...o});
  const tx = (p, s) => p.locator(s).innerText(), xp = p => p.evaluate(() => Niveles.Datos.leer().xp), logros = p => p.evaluate(() => Object.keys(Logros.Datos.leer().l).sort());
  /* objetivos fijos, para no depender del sorteo */
  const fija = (p, o) => p.evaluate(o => { const d = Logros.alDia(); d.s.o = o; d.s.c = {d: [], a: 0, p: 0, b: [], g: [], f: 0}; Logros.Datos.poner(d); }, o);
  const lee = (p, L) => p.evaluate(L => L.forEach(id => Niveles.aplicar("doc:" + id, 25, "doc", id, true)), L);
  const juega = (p, k, n, ko = 0, fin = true, dif = 2) => p.evaluate(([k, n, ko, fin, dif]) => { const j = Niveles.partida("quienes"); for (let i = 0; i < n + ko; i++) j.responde(k + i, dif, i < n); j.fin(fin); }, [k, n, ko, fin, dif]);
  const v = p => p.evaluate(() => Logros.estado().L.map(x => x.v));

  let p = await abrir(); await ir(p, "#lotuyo");
  igual(await p.evaluate(() => ["2026-12-20T22:59:59Z", "2026-12-20T23:00:00Z", "2026-12-27T22:59:59Z", "2026-12-27T23:00:00Z", "2027-03-28T21:59:59Z", "2027-03-28T22:00:00Z", "2027-10-31T22:59:59Z", "2027-10-31T23:00:00Z"].map(t => Logros.semana(Date.parse(t)).s)),
    ["2026-12-14", "2026-12-21", "2026-12-21", "2026-12-28", "2027-03-22", "2027-03-29", "2027-10-25", "2027-11-01"], "la semana empieza el lunes a las 00:00 de Madrid, en invierno y en verano");
  igual(await p.evaluate(() => ["2026-12-22T12:00:00Z", "2027-03-24T12:00:00Z", "2027-10-27T12:00:00Z", "2027-03-28T00:30:00Z"].map(t => new Date(Logros.semana(Date.parse(t)).fin).toISOString().slice(0, 16))), ["2026-12-27T23:00", "2027-03-28T22:00", "2027-10-31T23:00", "2027-03-28T22:00"], "y acaba bien cuando cambia la hora");

  // sorteo: muchas veces y en situaciones distintas
  const S = await p.evaluate(() => {
    const r = {}, prueba = (n, leido, ganadas) => { const c = {...Logros.contexto(), leido, ganadas}, faltan = c.hay.filter(x => !leido(x.id)), F = []; let rep = 0;
      let antes = [];
      for (let i = 0; i < 400; i++) { const o = Logros.sorteo(c, antes);
        if (!o || o.length !== 4) { F.push("vacío"); break; } if (new Set(o.map(x => x.k)).size !== 4) F.push("tipos repetidos");
        if (faltan.length && !o.some(x => x.k === "leer")) F.push("sin lectura");
        o.forEach((x, j) => { if (x.k === "leer" && Logros.TIPOS.leer.v({d: faltan.map(y => y.id)}, x.x) < x.n) F.push("no hay tantos: " + JSON.stringify(x)); if (x.k === antes[j]) rep++; }); antes = o.map(x => x.k); }
      r[n] = [...new Set(F)]; r[n + " (repite)"] = rep; };
    const c = Logros.contexto(), ids = c.hay.map(x => x.id);
    prueba("nuevo", () => false, []); prueba("quedan 4", id => ids.indexOf(id) >= 4, [{id: "lagash-umma", g: 1}]); prueba("todo hecho", () => true, [{id: "lagash-umma", g: 1, per: 1}, {id: "alejandro-persia", g: 1, per: 1}]); return r;
  });
  igual([S.nuevo, S["quedan 4"], S["todo hecho"]], [[], [], []], "el sorteo da siempre cuatro distintos y posibles"); igual(S["nuevo (repite)"], 0, "y no repite el tipo de la semana anterior");
  const o1 = await p.evaluate(() => Logros.alDia().s.o); await ir(p, "#lotuyo/objetivos"); igual(await p.evaluate(() => Logros.alDia().s.o), o1, "recargar no cambia los objetivos"); igual(await p.locator(".ob-l li").count(), 4, "la página enseña los cuatro"); await foto(p, "objetivos-nuevo");

  // avance y recompensas
  await fija(p, [{k: "leer", n: 1}, {k: "aciertos", n: 25}, {k: "batallas", n: 2}, {k: "perfecta", n: 1}]);
  await lee(p, ["ur"]); igual([await v(p), await xp(p)], [[1, 0, 0, 0], 35], "leer un documento: 25 + 10 del objetivo"); await lee(p, ["ur"]); igual(await xp(p), 35, "una sola vez");
  await p.waitForSelector(".nv-av strong"); di(/Primeras páginas/.test(await tx(p, ".nv-av")) && /Objetivo semanal cumplido/.test(await tx(p, ".nv-av")), "avisa del objetivo y del logro"); await foto(p, "avisos", {fullPage: false});
  await juega(p, "a", 9, 1); igual(await v(p), [1, 9, 0, 0], "9 aciertos y un fallo"); await juega(p, "a", 9, 1); igual(await v(p), [1, 9, 0, 0], "los aciertos repetidos no cuentan");
  await juega(p, "b", 10); igual(await v(p), [1, 19, 0, 1], "partida perfecta"); await juega(p, "c", 6, 2, false); igual((await v(p))[1], 25, "también suma una partida sin terminar");
  const et = (e, ok) => p.evaluate(([e, ok]) => Niveles.etapa({id: "lagash-umma", cat: "teniente", titulo: "X"}, {t: 5, int: Math.random() * 1e6 | 0, d: 1, e}, [...Array(10)].map((_, i) => ({i: `z${e}-${i}-${Math.random().toString(36).slice(2)}`})), [...Array(10)].map((_, i) => i < ok ? 1 : 0), []), [e, ok]);
  await et(0, 6); igual((await v(p))[2], 0, "con 6 aciertos la batalla no cuenta"); await et(0, 7); await et(0, 8); igual((await v(p))[2], 1, "la misma batalla cuenta una vez"); await et(1, 9);
  igual(await p.evaluate(() => { const u = Niveles.Datos.leer().u; return Object.keys(u).filter(k => k.startsWith("semana:")).map(k => [k.slice(18), u[k][0]]).sort(); }), [["1", 10], ["2", 25], ["3", 50], ["4", 75], ["todo", 40]], "los cuatro y la bonificación: 200 XP justos");
  const antes = await xp(p); await lee(p, []); await ir(p, "#lotuyo/objetivos"); igual(await xp(p), antes, "recargar no vuelve a premiar"); di(/200 de 200 XP/.test(await tx(p, ".ob-t")), "lo dice en la página"); await foto(p, "objetivos-completos");
  igual(await logros(p), ["primeras-paginas", "semana-redonda", "sin-un-fallo"], "logros: Primeras páginas, Sin un fallo y Semana redonda");
  // cambio de semana: lo ganado se queda
  await p.clock.setFixedTime(await p.evaluate(() => Logros.semana().fin + 1000)); igual([await v(p), await xp(p)], [[0, 0, 0, 0], antes], "semana nueva: empieza de cero y conserva la experiencia");

  // campañas
  p = await abrir(); await ir(p, "#lotuyo");
  await fija(p, [{k: "partidas", n: 1}, {k: "leer", n: 2, x: "c:per"}, {k: "campana", n: 1, x: "lagash-umma"}, {k: "aciertos", n: 100}]);
  await juega(p, "p", 4, 6); igual((await v(p))[0], 0, "una partida con 4 aciertos no cuenta"); await juega(p, "q", 5, 5); igual((await v(p))[0], 1, "con 5, sí");
  await lee(p, ["ur", "shulgi", "gudea-de-lagash"]); igual((await v(p))[1], 2, "tema: solo cuentan los de Personajes");
  const gana = (id, cat, res) => p.evaluate(([id, cat, res]) => { localStorage.setItem("historia-campanas", JSON.stringify({...JSON.parse(localStorage.getItem("historia-campanas") || "{}"), [id]: {act: null, vis: {}, res}})); Niveles.campana({id, cat, titulo: "X"}, !!res.per); }, [id, cat, res]);
  await gana("lagash-umma", "teniente", {g: 1, d: 2}); igual([(await v(p))[2], await logros(p)], [1, ["primera-conquista", "primeras-paginas"]], "ganar con retiradas: Primera conquista, no Invicto");
  await gana("lagash-umma", "teniente", {g: 2, per: 1, d: 3}); igual(await logros(p), ["invicto", "primera-conquista", "primeras-paginas", "prueba-de-fuego"], "sin retiradas y en Difícil: Invicto y Prueba de fuego");
  // Mesopotámico y Estudioso
  const f = await p.evaluate(() => { const L = Logros.contexto().meso; L.slice(0, -1).forEach(id => Niveles.aplicar("doc:" + id, 25, "doc", id, true)); return L; });
  let l = await logros(p); di(l.includes("estudioso") && !l.includes("mesopotamico") && !l.includes("erudito"), `${f.length - 1} de ${f.length} documentos: Estudioso, todavía no Mesopotámico`);
  await ir(p, "#lotuyo/logros"); di(await p.locator(".lo-g").count() === 2 && /Erudito/.test(await tx(p, ".lo-g >> nth=1")), "los que piden contenido sin publicar salen aparte"); await foto(p, "logros");
  await lee(p, f.slice(-1)); di((await logros(p)).includes("mesopotamico"), "con el último, Mesopotámico"); const fecha = await p.evaluate(() => Logros.Datos.leer().l.invicto);
  await ir(p, "#lotuyo"); igual(await p.evaluate(() => Logros.Datos.leer().l.invicto), fecha, "la fecha de un logro no cambia"); await p.waitForTimeout(300); if (await p.locator(".nv-as[open]").count()) await p.click(".nv-as button"); await foto(p, "resumen");
  await ir(p, "#lotuyo/nivel"); di(/Objetivos semanales[\s\S]*\+75 XP[\s\S]*\+40 XP/.test(await tx(p, "#app")), "«Nivel y rangos» explica las recompensas");

  // copia
  igual(await p.evaluate(() => { const L = Logros, c = {d: ["ur"], a: 3, p: 0, b: [], g: [], f: 0}, o = [{k: "leer", n: 1}, {k: "aciertos", n: 5}, {k: "batallas", n: 2}, {k: "perfecta", n: 1}], s = L.semana().s, r = L.unir({l: {invicto: 500}, s: {s, o, c}}, {l: {invicto: 200, erudito: 300}, s: {s, o, c: {...c, d: ["uruk", "ur"], a: 2}}}); return [r.l, r.s.c.d.sort(), r.s.c.a]; }), [{invicto: 200, erudito: 300}, ["ur", "uruk"], 3], "unir copias: fecha más antigua y nada duplicado");
  igual(await p.evaluate(() => { const r = Logros.limpiar({l: {invicto: "x", "<b>": 1, erudito: 9e15}, f: ["a"], s: {s: "2026-12-21", o: [{k: "leer", n: 1, x: "\"><img>"}, 1, 2, 3], c: 4}}); return [r.l, r.f, r.s]; }), [{}, [], null], "una copia manipulada no mete datos raros");
  igual(await p.evaluate(() => { const c = LoTuyo.Datos.copia(), x = Niveles.Datos.leer().xp, l = Object.keys(Logros.Datos.leer().l).length; LoTuyo.Datos.borrar(); const v = Object.keys(Logros.Datos.leer().l).length; LoTuyo.Datos.sumar(c); return [v, Object.keys(Logros.Datos.leer().l).length === l, Niveles.Datos.leer().xp === x]; }), [0, true, true], "borrar todo y recuperar la copia");

  // idiomas
  const copia = await p.evaluate(() => LoTuyo.Datos.copia()), textos = async s => { await ir(p, s); await p.waitForTimeout(250); return p.evaluate(() => { const w = document.createTreeWalker(document.querySelector("#app"), 4), r = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest(".bitem")) r.push(w.currentNode.nodeValue.trim()); return r.filter(x => x.length > 9 && /[a-z]{3}/.test(x)); }); };
  const P = ["#lotuyo/objetivos", "#lotuyo/logros", "#lotuyo"], es = []; for (const s of P) es.push(...await textos(s));
  for (const l of ["en", "fr", "ca"]) { await p.evaluate(l => localStorage.setItem("historia-idioma", l), l); const t = new Set(); for (const s of P) (await textos(s)).forEach(x => t.add(x)); igual(es.filter(x => t.has(x) && !(l === "ca" && ["Explorador", "Gran Visir", "Constructor", "Gran Tlatoani"].includes(x))), [], `sin textos en español (${l})`); if (l === "en") { await ir(p, "#lotuyo/objetivos"); await foto(p, "objetivos-en"); } }
  // toda frase con huecos y todo texto de un logro tiene traducción
  igual(await p.evaluate(async () => { const js = await (await fetch("logros/logros.js")).text(), F = [...js.matchAll(/frase\((?:\w+ === 1 \? )?"([^"]+)"/g), ...js.matchAll(/\? "(Queda[^"]+)" : "/g), ...js.matchAll(/\bq: "([^"]+)"/g)].map(m => m[1]).concat(Logros.LOGROS.flatMap(L => [L.n, L.x, L.r, ...(L.que ? [L.que] : [])])); return F.filter(x => i18nT(x) === x); }), [], "todas las frases están traducidas");

  // móvil y tableta
  for (const n of ["Pixel 7", "iPad Mini"]) { const {defaultBrowserType, ...o} = devices[n]; p = await abrir(o); await ir(p, "#lotuyo"); await p.evaluate(c => { LoTuyo.Datos.sumar(c); const d = Niveles.Datos.leer(); d.vis = 20; Niveles.Datos.poner(d); }, copia);
    for (const s of P) { await ir(p, s); await p.waitForTimeout(300); const a = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); di(a <= 0, `${n} ${s} sin desplazamiento lateral`); await foto(p, n.replace(" ", "") + s.replace(/[#/]/g, "-")); } }
  await b.close(); srv.close(); console.log(mal.length ? `\n${mal.length} fallos:\n- ${mal.join("\n- ")}` : "\nTodo bien"); process.exit(mal.length ? 1 : 0);
})();
