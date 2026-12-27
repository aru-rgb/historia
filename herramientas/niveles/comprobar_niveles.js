#!/usr/bin/env node
/* Comprueba niveles y experiencia en un navegador real: reglas, lectura, juego, campaña, ascensos, copia, idiomas y móvil.
   Uso: node herramientas/niveles/comprobar_niveles.js [carpeta para capturas] [partes: reglas lectura juego ascenso idiomas movil olimpo monte]. Termina con error si algo falla. */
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
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch({args: ["--enable-unsafe-swiftshader"]});
  const abrir = async (o = {}, reloj) => { const cx = await b.newContext({viewport: {width: 1280, height: 850}, locale: "es-ES", ...o}), p = await cx.newPage(); /* los objetivos semanales también dan experiencia: aquí se apagan (los prueba comprobar_logros.js) */ await p.addInitScript(() => addEventListener("historia:hecho", e => e.stopImmediatePropagation())); if (reloj) await p.clock.install(); p.on("pageerror", e => mal.push("error de la página: " + e.message)); return p; };
  const ir = async (p, h) => { await p.goto(base + h); await p.waitForSelector("#app section,#app .doc"); };
  const foto = (p, n, o) => salida && p.screenshot({path: path.join(salida, n + ".png"), ...o});
  const xp = p => p.evaluate(() => Niveles.Datos.leer().xp), tx = (p, s) => p.locator(s).innerText();
  const poner = (p, d) => p.evaluate(d => localStorage.setItem("historia-xp", JSON.stringify({v: 1, xp: 0, vis: 1, u: {}, h: [], q: {}, p: {}, ...d})), d);

  async function reglas() {
    const p = await abrir(); await ir(p, "#lotuyo");
    di(await p.evaluate(() => { const R = Niveles.RANGOS; return R.length === 50 && R[0].xp === 0 && R[49].xp === 1000000 && R.every((x, i) => !i || x.xp > R[i - 1].xp); }), "50 rangos, cada uno con más experiencia que el anterior");
    igual(await p.evaluate(() => [0, 99, 100, 999, 1000, 999999, 1000000, 9e6].map(x => Niveles.nivelDe(x).nivel)), [1, 2, 3, 8, 9, 49, 50, 50], "nivel según la experiencia; el 51 no se alcanza");
    di([...Array(50)].every((_, i) => [96, 256, 512].every(t => fs.existsSync(path.join(RAIZ, `niveles/escudos/${t}/${i + 1}.webp`)))), "están los 50 escudos"); di(!fs.existsSync(path.join(RAIZ, "niveles/escudos/512/51.webp")), "el escudo de Imperator Supremus no está en la web");
    const juega = (k, r, fin = true) => p.evaluate(([k, r, fin]) => { const j = Niveles.partida("quienes"); r.forEach(([d, ok], i) => j.responde(k + i, d, ok)); const x = j.fin(fin); return x && [x.dado, x.rep, x.perfecta]; }, [k, r, fin]);
    igual(await juega("a", Array(10).fill([2, 1])), [75, 0, 25], "10 aciertos en Normal: 50 + 25 de partida perfecta");
    igual(await juega("a", Array(10).fill([2, 1])), [0, 10, 0], "repetir los mismos aciertos no suma ni da la perfecta");
    igual(await juega("b", [[1, 1], [3, 1], [3, 0], [1, 0]]), [6, 0, 0], "suma y resta según la dificultad");
    igual(await juega("c", Array(9).fill([3, 1])), [90, 0, 0], "con menos de 10 preguntas no hay perfecta"); igual(await xp(p), 171, "total");
    igual(await juega("d", Array(20).fill([3, 0])), [-71, 0, 0], "no baja del mínimo de su rango"); igual(await xp(p), 100, "se queda en 100");
    igual(await juega("e", Array(10).fill([4, 1])), [125, 0, 25], "Experto cuenta como Difícil");
    igual(await juega("f", Array(10).fill([1, 1]), false), [20, 0, 0], "sin terminar: suma lo respondido, sin perfecta");
    // recargar a media partida no evita las penalizaciones
    const antes = await xp(p); await p.evaluate(() => { const j = Niveles.partida("quienes"); [1, 2, 3].forEach(i => j.responde("g" + i, 2, 0)); }); await p.reload(); await p.waitForSelector(".nv-t");
    igual(await xp(p) - antes, -9, "recargar aplica los errores"); igual(await p.evaluate(() => Object.keys(Niveles.Datos.leer().p).length), 0, "y cierra la partida");
    // campaña: primera vez con retiradas, luego perfecta
    const C = (perf) => p.evaluate(perf => Object.values(Niveles.campana({id: "x", cat: "teniente", titulo: "X"}, perf)), perf);
    igual([await C(false), await C(false), await C(true), await C(true)], [[50, 0], [0, 0], [0, 13], [0, 0]], "campaña: 50 la primera vez y 13 más una sola vez sin retiradas");
    // copias
    igual(await p.evaluate(() => { const N = Niveles, a = {xp: 120, u: {"doc:ur": [25, 1]}}, b = {xp: 90, u: {"doc:ur": [25, 1], "doc:uruk": [25, 2]}}, r = N.unir(a, b); return [r.xp, N.unir(r, b).xp, N.unir(b, a).xp]; }), [145, 145, 145], "unir copias no duplica");
    igual(await p.evaluate(() => { const r = Niveles.limpiar({xp: "9", vis: 99, u: {"<b>": [1, 1], "doc:a": [9999, 1]}, h: [["doc:a", 5, 1, "<i>"], 3], q: 4, p: {"juego:x": {r: [["a", 9, 1]]}}}); return [r.xp, r.vis, r.u, r.h, r.p["juego:x"].r]; }), [0, 50, {"doc:a": [500, 1]}, [], []], "una copia manipulada no mete datos raros");
    // cada documento publicado pertenece a alguna civilización
    const cat = JSON.parse(fs.readFileSync(path.join(RAIZ, "catalog.json"))).items, civ = JSON.parse(fs.readFileSync(path.join(RAIZ, "niveles/civilizaciones.json"))), de = new Set([...Object.keys(civ), ...Object.values(civ).flat()]), hay = new Set(cat.map(x => x.id));
    igual(cat.filter(x => x.s === 2 && !de.has(x.id)).map(x => x.id), [], "documentos publicados sin civilización en niveles/civilizaciones.json"); igual([...de].filter(x => !hay.has(x)), [], "ids que no existen");
  }
  async function lectura() {
    const p = await abrir({}, true); await ir(p, "#doc-caida-de-ur"); await p.waitForSelector(".nv-le .bar");
    const baja = f => p.evaluate(f => { const c = document.querySelector(".page .bd"); c.scrollTop = (c.scrollHeight - c.clientHeight) * f; }, f), pasa = async s => { for (let i = 0; i < s; i++) await p.clock.runFor(1000); };
    // el observador de lo visible va con los fotogramas reales: hay que dejarle un momento tras cada desplazamiento
    const mira = async (f, s) => { await baja(f); await p.clock.runFor(50); await p.evaluate(() => 1); await new Promise(r => setTimeout(r, 120)); await pasa(s); };
    for (let i = 0; i <= 10; i++) await mira(i / 10, 1);
    di(await xp(p) === 0, "bajar deprisa hasta el final no da experiencia"); di(await p.locator(".nv-le button").isVisible(), "ofrece volver a lo que falta"); await foto(p, "lectura-a-medias");
    await p.click(".nv-le button"); await p.clock.runFor(1500);
    const pc = await tx(p, ".nv-le b >> nth=0"); await p.reload(); await p.waitForSelector(".nv-le .bar"); igual(await tx(p, ".nv-le b >> nth=0"), pc, `recuerda lo leído (${pc})`);
    let s = 0; for (let v = 0; v < 3 && await xp(p) === 0; v++) for (let i = 0; i <= 20 && await xp(p) === 0; i++) { await mira(i / 20, 14); s += 14; }
    igual(await xp(p), 25, `leerlo entero da 25 (${s} s como mucho)`); di(/Documento leído/.test(await tx(p, ".nv-le")), "lo dice al pie"); await foto(p, "lectura-hecha");
    await p.reload(); await p.waitForSelector(".nv-ok"); await pasa(5); igual(await xp(p), 25, "volver a abrirlo no suma");
    // último documento de la civilización
    await p.evaluate(async () => { const L = await Niveles.civs(), d = Niveles.Datos.leer(); ["sumer", ...L.sumer].forEach(id => { d.u["doc:" + id] = [25, 1]; }); Niveles.Datos.poner(d); });
    await p.reload(); await p.waitForSelector(".nv-ok"); await p.waitForFunction(() => Niveles.Datos.leer().xp > 25); igual(await xp(p), 525, "completar Sumeria da 500"); await p.reload(); await p.waitForSelector(".nv-ok"); await new Promise(r => setTimeout(r, 300)); igual(await xp(p), 525, "una sola vez");
    await p.goto(base + "?x#lotuyo/progreso"); await p.waitForSelector("#tyciv a"); di(/ · 100 %/.test(await tx(p, "#tyciv")), "Mi progreso: 100 %");
    // en todos los documentos hay texto que contar
    const D = fs.readdirSync(path.join(RAIZ, "docs")).filter(f => f.endsWith(".html"));
    const pocos = await p.evaluate(async D => { const r = []; for (const f of D) { const d = document.createElement("div"); d.innerHTML = await (await fetch("docs/" + f)).text(); const w = Niveles.bloques(d).reduce((a, b) => a + b.w, 0); if (w < 350) r.push([f, w]); } return r; }, D); igual(pocos, [], "documentos con muy poco texto contado");
  }
  async function juego() {
    const p = await abrir(); await ir(p, "#juegos/quienes"); await p.waitForSelector("#qxp"); di(/Los aciertos dan/.test(await tx(p, "#qxn")), "por defecto, Puntuación"); await foto(p, "juego-config", {fullPage: true});
    const partida = async () => { await p.click("#qplay"); for (let i = 0; i < 10; i++) { await p.waitForSelector(".qe-opt:not([disabled])"); await p.locator(".qe-opt").first().click(); await p.click("#qnx"); } await p.waitForSelector(".qe-end"); };
    await poner(p, {xp: 45, vis: 50}); await partida(); const v = await tx(p, ".nv-r"), d = await p.evaluate(() => Niveles.Datos.leer()); di(/Experiencia de esta partida/.test(v) && d.h.length === 1 && d.xp >= 0, `resultado con experiencia (${d.h[0][1]})`); await foto(p, "juego-resultado");
    await ir(p, "?b#juegos/quienes"); await p.click('#qxp [data-x="0"]'); const antes = await xp(p); await partida(); di(await p.locator(".nv-r").count() === 0 && await xp(p) === antes, "Práctica no cambia la experiencia");
    await ir(p, "?c#juegos/quienes"); await p.click('#qxp [data-x="1"]'); await p.click("#qplay"); await p.waitForSelector(".qe-opt:not([disabled])"); await p.click("#qsk"); await p.click("#qback"); igual(await p.evaluate(() => { const h = Niveles.Datos.leer().h; return h.length; }), 2, "dejarla a medias cuenta lo respondido");
  }
  async function ascenso() {
    const p = await abrir(); await ir(p, "#lotuyo");
    const sube = async (xp, vis, n, t) => { await poner(p, {xp, vis}); await p.reload(); await p.waitForSelector(".nv-as[open]"); if (n) for (const [i, ms] of t.entries()) { await p.waitForTimeout(ms); await foto(p, `${n}-${i + 1}`); } };
    await sube(220, 3, "ascenso", [500, 900, 900]); di(/Has subido de nivel[\s\S]*Ciudadano[\s\S]*4/.test(await tx(p, ".nv-as")), "ascenso: nuevo rango y nivel"); await p.click(".nv-as button"); await p.waitForTimeout(1800); di(await p.locator(".nv-as[open]").count() === 0, "se enseña una vez");
    await sube(1500, 10, "categoria", [700, 1150, 1200]); di(/Nueva categoría:[\s\S]*Plata[\s\S]*Escudero/i.test(await tx(p, ".nv-as")) && await p.locator(".nv-as.nv-gran").count() === 1, "cambio de categoría especial"); await p.click(".nv-as a"); await p.waitForSelector("#nvan"); di(!await p.locator("dialog.nv-as").isVisible(), "al cerrar no queda nada de la ventana");
    igual([await p.locator(".nv-c li").count(), await p.locator(".nv-c li.si").count()], [50, 11], "50 rangos, 11 conseguidos"); await p.evaluate(() => { document.querySelector(".nv-todos").open = true; return Promise.all([...document.images].map(i => i.decode().catch(() => 0))); }); await foto(p, "rangos", {fullPage: true});
    await p.click("#nvan"); await p.evaluate(() => { const d = Niveles.Datos.leer(); d.xp = 2100; Niveles.Datos.poner(d); }); await p.reload(); await p.waitForSelector(".nv-as.quieto[open]"); di(await p.evaluate(() => document.querySelector(".nv-as").getAnimations({subtree: true}).length === 0), "sin animaciones si se desactivan");
    await p.click(".nv-as button"); await poner(p, {xp: 1000000, vis: 50}); await p.reload(); await p.waitForSelector(".nv-t"); di(/Has alcanzado el rango más alto/.test(await tx(p, ".nv-t")) && !/Imperator/.test(await tx(p, "#app")), "en el 50 no se anuncia el 51");
  }
  async function idiomas() {
    const p = await abrir(); await ir(p, "#lotuyo/nivel"); const h = [["doc:ur", 25, 1], ["civ:sumer", 500, 1], ["juego:a", -9, 1], ["etapa:a", 5, 1], ["campana:a", 50, 1], ["campana:a:perfecta", 13, 1]].map((m, i) => [m[0], m[1], 1e12, ["doc", "civ", "juego", "etapa", "campana", "perfecta"][i], i < 2 ? m[0].split(":")[1] : "X"]);
    await poner(p, {xp: 700, vis: 7, h}); const es = await textos(p);
    for (const l of ["en", "fr", "ca"]) { await p.evaluate(l => localStorage.setItem("historia-idioma", l), l); const t = new Set(await textos(p, l)), q = es.filter(x => t.has(x) && !(l === "ca" && x === "Partida perfecta") && x.length > 14 && /[a-z]/.test(x)); igual(q, [], `sin textos en español (${l})`); if (l === "en") await foto(p, "rangos-en"); }
    async function textos(p, l = "es") { let r = []; for (const s of ["#lotuyo/nivel", "#lotuyo", "#juegos/quienes", "#lotuyo/progreso"]) { await p.goto(`${base}?${l}${s.length}${s}`); await p.waitForSelector(s.includes("quienes") ? "#qxp" : s.includes("progreso") ? "#tyciv a" : ".ty-t"); await p.waitForTimeout(250); r = r.concat(await p.evaluate(() => { const w = document.createTreeWalker(document.querySelector("#qxp") ? document.querySelector("#qxp").parentNode : document.querySelector("#app"), 4), r = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest("[data-noi18n],a.bitem,a[href^='#doc-'],.sg")) r.push(w.currentNode.nodeValue.trim()); return r; })); } return r; }
  }
  async function movil() {
    for (const n of ["Pixel 7", "iPad Mini"]) { const {defaultBrowserType, ...o} = devices[n], p = await abrir(o), z = n.replace(" ", ""); await ir(p, "#lotuyo"); await poner(p, {xp: 1400, vis: 10}); await ir(p, "?t#lotuyo/nivel"); di(await p.evaluate(() => { const c = document.querySelector(".ol-c").getBoundingClientRect(), t = document.querySelector(".ty-p").getBoundingClientRect(), W = document.documentElement.clientWidth; return Math.abs(c.width - W) < 2 && Math.abs(t.width - W) < 2 && Math.abs(c.bottom - innerHeight) < 3; }), n + ": en «Nivel y rangos» la subida llena la pantalla y el menú va de lado a lado"); await ir(p, "#lotuyo");
      for (const [i, s] of ["#lotuyo", "#lotuyo/nivel", "#juegos/quienes", "#doc-uruk"].entries()) { await ir(p, `?${i}${s}`); await p.waitForTimeout(500); const v = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); di(v <= 0, `${n} ${s} sin desplazamiento lateral`); if (i < 2) await foto(p, z + i, {fullPage: true}); }
      await p.locator(".nv-le").scrollIntoViewIfNeeded(); await foto(p, z + "-lectura"); await poner(p, {xp: 10100, vis: 20}); await p.reload(); await p.waitForSelector(".nv-as[open]"); await p.waitForTimeout(3200); await foto(p, z + "-ascenso"); }
  }
  async function olimpo() {
    const p = await abrir(); await p.addInitScript(() => { window.OLIMPO_PLANO = 1; }); await ir(p, "#lotuyo"); await poner(p, {xp: 16500, vis: 50}); await p.reload(); await p.waitForSelector(".ol");
    const X = () => p.evaluate(() => document.querySelector(".ol-v").scrollLeft), h = () => tx(p, ".ol-d h3");
    di(await p.locator(".ol-p.luego").count() > 0, "al entrar se empieza al pie del monte"); await p.locator(".ol-c").scrollIntoViewIfNeeded(); await p.waitForFunction(() => !document.querySelector(".luego") && !document.querySelector(".ol.sube"), null, {timeout: 9000});
    igual([await p.locator(".ol-p").count(), await p.locator(".ol-p.si").count(), await tx(p, ".ol-p.ac b"), await h()], [50, 23, "Barón", "Barón"], "50 escalones, 23 subidos, y la subida acaba en el tuyo"); await foto(p, "olimpo");
    const a = await X(); await p.click(".ol-f.b"); igual(await h(), "Vizconde", "la flecha enseña el siguiente"); di(/Te faltan 1[.]500 XP/.test(await tx(p, ".ol-d")), "y lo que falta"); await p.waitForTimeout(900); di(await X() > a, "y la vista sube");
    await p.click(".ol-z button >> nth=5"); igual(await h(), "Rey de Reyes", "cada categoría lleva a su primer escalón"); await p.waitForTimeout(1700); await p.click(".ol-yo"); await p.waitForTimeout(1700); igual([await h(), Math.abs(await X() - a) < 3], ["Barón", true], "volver a mi escalón");
    await p.click('.ol-p[data-i="21"]'); igual(await h(), "Señor feudal", "pulsar un escalón lo enseña"); await p.keyboard.press("End"); igual(await h(), "Augusto", "con el teclado, a la cima"); await p.waitForTimeout(1700); di(/La cima del Olimpo/.test(await tx(p, ".ol-g")) && !/Imperator/.test(await tx(p, "#app")), "la cima no anuncia el 51");
    const c = await p.locator(".ol-c").boundingBox(), b = await X(); await p.mouse.move(c.x + 300, c.y + 60); await p.mouse.down(); await p.mouse.move(c.x + 700, c.y + 60, {steps: 5}); await p.mouse.up(); di(b - await X() > 300, "se arrastra con el ratón");
    await p.reload(); await p.emulateMedia({reducedMotion: "reduce"}); await p.reload(); await p.waitForSelector(".ol"); await p.waitForTimeout(200); di(await p.locator(".luego").count() === 0 && Math.abs(await X() - a) < 3, "sin animaciones si el dispositivo lo pide");
  }
  // la escena en 3D, dibujada por programa: va despacio, así que se comprueba dónde acaba y no el movimiento
  async function monte() {
    const p = await abrir({reducedMotion: "reduce", viewport: {width: 900, height: 640}}); await p.addInitScript(() => { window.OLIMPO_3D = .12; }); await ir(p, "#lotuyo"); await poner(p, {xp: 16500, vis: 50}); await p.reload(); await p.locator(".ol-c").scrollIntoViewIfNeeded(); await p.waitForSelector(".ol.lista", {timeout: 40000});
    const h = () => tx(p, ".ol-d h3"); igual(await h(), "Barón", "3D: empieza en tu escalón"); await p.waitForSelector(".ol-aqui.ve", {state: "attached", timeout: 20000}); await foto(p, "monte");
    await p.locator(".ol-f.b").click(); igual(await h(), "Vizconde", "3D: la flecha sube uno"); await p.focus(".ol-3"); await p.keyboard.press("Home"); igual([await h(), await p.getAttribute(".ol-3", "aria-valuetext")], ["Plebeyo", "Plebeyo"], "3D: teclado");
    await p.click("[data-ver=cima]"); await p.waitForSelector(".ol-yo:not([hidden])", {timeout: 20000}); di(!/Imperator/.test(await tx(p, "#app")), "3D: la cima no anuncia el 51"); await p.click(".ol-yo"); igual(await h(), "Barón", "3D: volver a mi escalón");
    const c = await p.locator(".ol-3").boundingBox(); await p.mouse.move(c.x + 600, c.y + 120); await p.mouse.down(); await p.mouse.move(c.x + 200, c.y + 120, {steps: 4}); await p.mouse.up(); di(await h() !== "Barón", "3D: se arrastra"); await p.evaluate(() => { location.hash = "#juegos"; }); await p.waitForTimeout(500); di(await p.locator(".ol-3").count() === 0, "3D: al salir se quita");
  }
  const solo = process.argv.slice(3), T = Object.fromEntries(Object.entries({reglas, lectura, juego, ascenso, idiomas, movil, olimpo, monte}).filter(([n]) => !solo.length || solo.includes(n))); await Promise.all(Object.entries(T).map(([n, f]) => f().catch(e => di(false, `${n}: ${e.message.split("\n").slice(0, 4).join(" ")}`))));
  await b.close(); srv.close(); console.log(mal.length ? `\n${mal.length} fallos:\n- ${mal.join("\n- ")}` : "\nTodo bien"); process.exit(mal.length ? 1 : 0);
})();
