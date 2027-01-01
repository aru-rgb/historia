#!/usr/bin/env node
/* Comprueba el juego «Campaña» en un navegador real: reglas, variedad de preguntas, guardado, recarga, dos pestañas, copia y móvil.
   Uso: node herramientas/campanas/comprobar_campana.js [carpeta para capturas]. Termina con error si algo falla. */
const {chromium, devices} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "../.."), salida = process.argv[2], mal = [];
const TIPO = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"};
const srv = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"content-type": TIPO[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(r);
});
const di = (ok, t) => { console.log((ok ? "  bien  " : "  FALLA ") + t); if (!ok) mal.push(t); };
const CLAVE = "historia-campanas", leer = n => JSON.parse(fs.readFileSync(path.join(RAIZ, "campanas", n + ".json")));

(async () => {
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const vigila = p => p.on("pageerror", e => mal.push("error de la página: " + e.message));
  const abrir = async (o = {}) => { const cx = await b.newContext({viewport: {width: 1366, height: 850}, locale: "es-ES", ...o}), p = await cx.newPage(); vigila(p); await p.addLocatorHandler(p.locator(".nv-as[open]"), () => p.click(".nv-as [data-cerrar]")); return p; };
  const ir = async (p, h, s) => { await p.goto("about:blank"); await p.goto(base + h); await p.waitForSelector(s); };
  const foto = async (p, n, o) => { if (salida) { await p.waitForTimeout(500); await p.screenshot({path: path.join(salida, n + ".png"), ...o}); } };
  const dat = (p, id) => p.evaluate(([k, id]) => (JSON.parse(localStorage.getItem(k)) || {})[id], [CLAVE, id]);
  const poner = (p, d) => p.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify(d)), [CLAVE, d]);
  const C = Object.fromEntries(leer("indice").map(c => [c.id, leer(c.id)]));
  // responde la pregunta en pantalla, bien o mal, a partir de los datos guardados
  const responde = async (p, id, bien) => {
    const A = (await dat(p, id)).act, g = A.ronda.q[A.ronda.r.length], m = /^crono:([pu]):(.+)$/.exec(g.i), h = m && m[2].split("-"), ok = m ? +(m[1] === "p" ? h[0] : h[3]) : 0;
    await p.click(`.qe-opt[data-k="${bien ? ok : g.o.find(x => x !== ok)}"]`);
  };
  const ronda = async (p, id, aciertos) => { await p.click("#cpgo"); for (let i = 0; i < 10; i++) { await responde(p, id, i < aciertos); await p.click("#cpsg"); } };
  let p = await abrir();

  console.log("Reglas (en la página, sin pantalla)");
  await ir(p, "#juegos/campana", ".cp-c");
  const sim = await p.evaluate(async ids => {
    const R = Campana.Reglas, S = {};
    for (const id of ids) {
      const c = await (await fetch(`campanas/${id}.json`)).json(), N = c.etapas.length, r = S[id] = {repes: 0, mal: 0, nuevas: 10, niveles: 0};
      for (const d of [1, 2, 3]) for (let e = 0; e < N; e++) for (let k = 0; k < 40; k++) {
        const vis = {}, a = R.ronda(c, d, e, vis); a.q.forEach(q => { vis[q.i] = 1; }); const z = R.ronda(c, d, e, vis), I = a.q.map(q => q.i);
        if (a.q.length !== 10 || new Set(I).size !== 10) r.repes++;
        a.q.forEach(q => { const v = R.ver(c, e, q); if (!v || v.o.length !== 4 || new Set(v.o.map(o => o[1])).size !== 4 || !v.o.some(o => o[0] === v.bien)) r.mal++; const B = [...c.etapas[e].q, ...c.comun].find(x => x.i === q.i); if (B && (d === 1 && B.n === 3 || d === 3 && B.n === 1)) r.niveles++; });
        r.nuevas = Math.min(r.nuevas, z.q.filter(q => !I.includes(q.i)).length);
      }
      // partida completa: juega(aciertos por ronda) devuelve el estado final
      const juega = L => { const x = {act: null, vis: {}, res: {}}; R.empezar(x, 2); for (const n of L) { if (x.act.fin) break; R.abrir(c, x); for (let i = 0; i < 10; i++) { const v = R.ver(c, x.act.e, x.act.ronda.q[i]); R.responder(c, x, i, i < n ? v.bien : null); } } return x; };
      const T7 = Array(N).fill(7);
      r.perfecta = juega(T7); r.seis = juega([7, 6]); r.pierde = juega([6, 7, 0, 3, 0]); r.conRet = juega([5, ...T7]); r.dos = juega([5, 5]);
    }
    return S;
  }, Object.keys(C));
  for (const [id, r] of Object.entries(sim)) {
    const N = C[id].etapas.length; console.log(" " + id);
    di(!r.repes && !r.mal, "10 preguntas distintas, con 4 opciones y la correcta entre ellas"); di(!r.niveles, "cada dificultad usa sus niveles"); di(r.nuevas >= 8, `al repetir una etapa cambian al menos 8 de 10 (mínimo visto: ${r.nuevas})`);
    di(r.perfecta.act.fin === "g" && r.perfecta.act.e === N && r.perfecta.res.per === 1, "con 7 en todas se gana, sin retiradas"); di(r.perfecta.act.pts === N * (7 * 5 - 3 * 3), "la puntuación sigue la tabla de Normal (+5 / −3)");
    di(r.seis.act.e === 0 && r.seis.act.ret === 0 && r.seis.act.ult.t === "retroceso", "con 6 se retrocede y no cuenta como retirada"); di(r.dos.act.ret === 2 && r.dos.act.e === 0 && !r.dos.act.fin, "fallar en la primera suma retiradas");
    di(r.pierde.act.fin === "p" && r.pierde.act.ret === 3 && r.pierde.res.p === 1 && !r.pierde.res.g, "a la tercera retirada se pierde, aunque se haya avanzado entre medias"); di(r.conRet.res.g === 1 && !r.conRet.res.per, "ganar con retiradas no es campaña perfecta");
  }

  console.log("Pantallas");
  await ir(p, "#juegos", "#jgcp canvas"); await p.waitForSelector("#jgcp b"); di(await p.locator(".jgcard").count() === 3, "tres juegos en la portada"); await foto(p, "portada-juegos", {fullPage: true});
  await p.click('a[href="#juegos/campana"]'); await p.waitForSelector(".cp-c"); await foto(p, "elegir", {fullPage: true});
  const L = "lagash-umma"; await p.click(`a[href="#juegos/campana/${L}"]`); await p.waitForSelector("#cpgo"); await foto(p, "inicio-lagash");
  await p.click(".cp-et [data-e='1']"); di(/Ugiga/.test(await p.innerText("#cpp h2")), "se puede consultar una etapa"); await p.click("#cpv");
  await p.click('[data-d="1"]'); await p.click("#cpgo"); di((await dat(p, L)).act.d === 1 && await p.locator("[data-d]").count() === 0, "la dificultad queda fijada"); await foto(p, "etapa-lagash");
  await p.click("#cpgo"); await foto(p, "pregunta-lagash"); di(await p.locator(".cp-et button:not(:disabled)").count() === 0, "durante las preguntas no se pueden consultar las etapas");
  const q0 = await p.innerText("#cpp h2"), o0 = await p.locator(".qe-opt").allInnerTexts();
  await p.reload(); await p.waitForSelector(".qe-opt"); di(await p.innerText("#cpp h2") === q0 && (await p.locator(".qe-opt").allInnerTexts()).join() === o0.join(), "recargar deja la misma pregunta y el mismo orden");
  await responde(p, L, false); await foto(p, "respuesta-lagash"); await p.reload(); await p.waitForSelector(".qe-opt"); let A = (await dat(p, L)).act; di(A.ronda.r.join() === "0" && A.pts === -1 && await p.innerText("#cpp h2") !== q0, "recargar tras fallar no borra el fallo");
  // otra pestaña con la misma partida
  const p2 = await p.context().newPage(); vigila(p2); await p2.goto(base + "#juegos/campana/" + L); await p2.waitForSelector(".qe-opt");
  await responde(p, L, true); await p2.waitForFunction(() => /Pregunta\s+3/i.test(document.querySelector("#cpp").innerText)); A = (await dat(p, L)).act; di(A.ronda.r.length === 2, "la segunda pestaña se pone al día"); await p2.close(); await p.click("#cpsg");
  for (let i = 2; i < 10; i++) { await responde(p, L, i < 7); if (i === 9) { await p.reload(); await p.waitForSelector(".cp-u"); } else await p.click("#cpsg"); }
  A = (await dat(p, L)).act; di(A.ret === 1 && A.e === 0 && !A.ronda && await p.locator(".cp-u.retirada").count() === 1, "salir justo tras la última respuesta no evita la retirada"); await foto(p, "retirada-lagash", {fullPage: true});
  await ronda(p, L, 7); await ronda(p, L, 8); await foto(p, "avance-lagash", {fullPage: true}); di((await dat(p, L)).act.e === 2 && await p.locator(".cp-et .ya").count() === 2, "dos etapas superadas en el recorrido");
  await ronda(p, L, 10); di(await p.locator(".cp-fi").count() === 1 && /ganada/i.test(await p.innerText(".cp-fi h2")), "campaña ganada"); await foto(p, "ganada-lagash", {fullPage: true});
  await p.reload(); await p.waitForSelector(".cp-fi"); di((await dat(p, L)).res.g === 1, "recargar al final no cuenta la victoria dos veces");
  await p.click("#cpot"); await p.click("#cpgo"); await p.click("#cpab"); di(!(await dat(p, L)).act.fin, "abandonar pide confirmación"); await p.click("#cpab"); di((await dat(p, L)).res.p === 1, "abandonar cuenta como perdida");
  const X = "alejandro-persia"; await ir(p, "#juegos/campana/" + X, "#cpgo"); await foto(p, "inicio-alejandro"); await p.click('[data-d="3"]'); await p.click("#cpgo");
  for (let i = 0; i < 4; i++) await ronda(p, X, 7); await foto(p, "medio-alejandro"); await p.click("#cpgo"); await foto(p, "pregunta-alejandro"); for (let i = 0; i < 10; i++) { await responde(p, X, i < 3); await p.click("#cpsg"); } di((await dat(p, X)).act.e === 3, "retrocede de la quinta a la cuarta");
  for (let i = 0; i < 5; i++) await ronda(p, X, 7); di((await dat(p, X)).res.per === 1 && /perfecta/i.test(await p.innerText(".cp-fi h2")), "campaña perfecta"); await foto(p, "perfecta-alejandro", {fullPage: true});

  console.log("Datos raros");
  await ir(p, "#lotuyo/progreso", "#tycamp a"); di(await p.locator("#tycamp a").count() === Object.keys(C).length, "las campañas salen en Lo tuyo"); await foto(p, "lotuyo", {fullPage: true});
  const cop = await p.evaluate(() => LoTuyo.Datos.copia()); di(cop.datos.campanas[X].res.per === 1, "entran en la copia de seguridad");
  const uni = await p.evaluate(X => { const act = {d: 1, e: 0, ret: 2, pts: 0, int: 2}; return Campana.unir({[X]: {act, vis: {}, res: {}}}, {[X]: {act: {...act, ret: 0}, vis: {}, res: {g: 1}}})[X]; }, X); di(uni.act.ret === 2 && uni.res.g === 1, "recuperar una copia no quita retiradas");
  for (const [n, d] of [["texto roto", "{{"], ["otra forma", [1]], ["partida imposible", {[L]: {act: {d: 9, e: -1}, vis: 3, res: null}}], ["etapa que no existe", {[L]: {act: {d: 1, e: 40, ret: 0, pts: 0, int: 1}}}], ["código en un texto", {[L]: {act: {d: 1, e: 0, ret: 0, pts: "<img src=x onerror=alert(1)>", int: 0}}}]]) { await p.evaluate(([k, d]) => localStorage.setItem(k, typeof d === "string" ? d : JSON.stringify(d)), [CLAVE, d]); await ir(p, "#juegos/campana/" + L, "[data-d]"); di(await p.locator("#cpgo").count() === 1, "aguanta: " + n); }
  const ronda1 = {ver: "vieja", q: Array(10).fill({i: "eannatum:00000000", o: [0, 1, 2, 3]}), r: [1, 1, 0]}; await poner(p, {[L]: {act: {d: 2, e: 0, ret: 0, pts: 7, int: 1, ronda: ronda1}, vis: {}, res: {}}}); await ir(p, "#juegos/campana/" + L, ".qe-opt"); A = (await dat(p, L)).act; di(A.ronda.r.length === 3 && A.ronda.ver === C[L].ver && A.pts === 7, "si la campaña se corrige a media ronda, se conserva lo respondido");
  await ir(p, "#juegos/campana/no-existe", ".cp-c"); di(true, "una campaña que no existe lleva a la lista"); await ir(p, "#juegos/quienes", "#qplay"); await p.click("#qplay"); await p.waitForSelector(".qe-opt"); di(true, "«¿Quién es?» sigue funcionando");

  console.log("Móvil e idiomas");
  p = await abrir({...devices["iPhone 13"], defaultBrowserType: undefined}); const cabe = async t => di(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "móvil, sin desbordar: " + t);
  await ir(p, "#juegos/campana", ".cp-c"); await cabe("lista"); await foto(p, "movil-elegir", {fullPage: true}); await ir(p, "#juegos/campana/" + X, "#cpgo"); await cabe("inicio"); await foto(p, "movil-inicio", {fullPage: true});
  await p.click("#cpgo"); await p.click("#cpgo"); await cabe("pregunta"); await foto(p, "movil-pregunta"); await responde(p, X, true); await foto(p, "movil-respuesta", {fullPage: true}); await p.click("#cpsg");
  for (const l of ["en", "ca", "fr"]) { p = await abrir(); await p.goto(base); await p.evaluate(l => localStorage.setItem("historia-idioma", l), l); await ir(p, "#juegos/campana/" + L, "#cpgo"); if (l === "en") await foto(p, "ingles"); di(!/Empezar|Necesitas|Dificultad|Fácil/.test(await p.innerText("#cpp")), "interfaz traducida: " + l); }

  await b.close(); srv.close(); console.log(mal.length ? `\n${mal.length} fallos:\n- ${mal.join("\n- ")}` : "\nTodo bien."); process.exit(mal.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
