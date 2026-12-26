#!/usr/bin/env node
/* Comprueba «Lo tuyo» en un navegador real: historial, colecciones, progreso, copia de seguridad, borrado e idiomas.
   Uso: node herramientas/lotuyo/comprobar_lotuyo.js [carpeta para capturas]. Termina con error si algo falla. */
const {chromium, devices} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "../.."), salida = process.argv[2], mal = [];
const TIPO = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"};
const srv = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"content-type": TIPO[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(r);
});
const di = (ok, t) => { console.log((ok ? "  bien  " : "  FALLA ") + t); if (!ok) mal.push(t); };

(async () => {
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const abrir = async (o = {}) => { const cx = await b.newContext({viewport: {width: 1280, height: 850}, locale: "es-ES", ...o}), p = await cx.newPage(); p.on("pageerror", e => mal.push("error de la página: " + e.message)); return p; };
  const ir = async (p, h) => { await p.goto(base + h); await p.waitForSelector("#app section,#app .doc"); await p.waitForTimeout(150); };
  const foto = (p, n) => salida && p.screenshot({path: path.join(salida, n + ".png")});
  const ls = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), k), tx = (p, s) => p.locator(s).innerText();
  let p = await abrir();

  await ir(p, "#lotuyo"); di((await p.locator(".ty-n b").allInnerTexts()).every(x => x === "0"), "empieza vacío");
  await foto(p, "vacio");
  // leer: a medias, hasta el final y volver a empezar
  await ir(p, "#doc-sumer"); await p.waitForSelector("#toc a");
  const baja = f => p.evaluate(f => { const c = document.querySelector(".page .bd"); c.scrollTop = (c.scrollHeight - c.clientHeight) * f; }, f);
  await baja(.4); await p.waitForTimeout(700);
  let h = (await ls(p, "historia-historial")).sumer; di(h && Math.round(h.m) === 40 && !h.fin, "a medias: 40 % y sin terminar");
  await baja(1); await p.waitForTimeout(700); h = (await ls(p, "historia-historial")).sumer; di(h.m === 100 && h.fin > 0, "al final: terminado");
  await baja(.1); await p.waitForTimeout(700); h = (await ls(p, "historia-historial")).sumer; di(h.m === 100 && h.fin > 0, "volver atrás no quita lo terminado");
  // colecciones desde un documento
  await p.click("[data-colec]"); await p.fill(".tyd input[type=text]", "  Grandes   batallas "); await p.click(".tyd form button");
  let c = await ls(p, "historia-colecciones"); di(c.length === 1 && c[0].n === "Grandes batallas" && c[0].docs[0] === "sumer", "crea la colección y guarda el documento");
  await p.fill(".tyd input[type=text]", "grandes batallas"); await p.click(".tyd form button"); di(/Ya tienes/.test(await tx(p, ".tyd .ty-mal")), "no repite nombres");
  await p.fill(".tyd input[type=text]", "<img src=x onerror=alert(1)>"); await p.click(".tyd form button"); await foto(p, "ventana-coleccion");
  di(await p.locator(".tyd img").count() === 0, "el nombre no se interpreta como código");
  await p.locator(".tyd input[type=checkbox]").first().uncheck(); di((await ls(p, "historia-colecciones"))[0].docs.length === 0, "quitar la marca lo saca"); await p.locator(".tyd input[type=checkbox]").first().check();
  await p.keyboard.press("Escape"); di(await p.evaluate(() => document.activeElement.hasAttribute("data-colec")), "al cerrar vuelve al botón");
  await p.click("[data-docfav]");
  await ir(p, "#lotuyo"); di((await p.locator(".ty-n b").allInnerTexts()).slice(0, 4).join() === "1,0,1,2", "el resumen cuenta bien"); await foto(p, "resumen");
  di(await p.locator("#acb.on").count() === 1 && await p.locator(".cu .nddp").count() === 0, "el botón marca «Lo tuyo» y no despliega nada");
  await ir(p, "#lotuyo/historial"); di(/Llegaste al final/.test(await tx(p, "#app")), "historial"); await foto(p, "historial");
  await ir(p, "#lotuyo/progreso"); await p.waitForSelector("#tyciv a"); di(/0 \/ \d+ · 0 %/.test(await tx(p, "#app")), "progreso de Sumeria: llegar al final sin leer no cuenta"); await foto(p, "progreso");
  await ir(p, "#lotuyo/colecciones"); await foto(p, "colecciones"); await p.locator(".ty-c a").first().click(); await p.waitForSelector("#tynombre");
  await p.fill("#tynombre input", "Batallas"); await p.click("#tynombre button >> nth=0"); di((await ls(p, "historia-colecciones"))[0].n === "Batallas", "cambia el nombre"); await foto(p, "coleccion");
  // copia: descargar, borrar todo, recuperar
  await ir(p, "#lotuyo/datos"); await foto(p, "datos");
  const [d] = await Promise.all([p.waitForEvent("download"), p.click("#tycopia")]), arch = await d.path(), copia = fs.readFileSync(arch, "utf8");
  await p.click("#tyborra"); di(await ls(p, "historia-colecciones") !== null, "borrar pide confirmar"); await p.click("#tyborra");
  di(await p.evaluate(() => ["favoritos", "colecciones", "lectura", "historial", "quienes"].every(k => localStorage.getItem("historia-" + k) === null)), "borra todo");
  const sube = t => p.setInputFiles("#tyarch", {name: "c.json", mimeType: "application/json", buffer: Buffer.from(t)}).then(() => p.waitForTimeout(150));
  await sube("{roto"); di(/no es una copia/.test(await tx(p, ".ty-ok")), "rechaza un archivo que no es");
  await sube(copia); await sube(copia); di(/recuperada/.test(await tx(p, ".ty-ok")), "recupera la copia");
  di((await ls(p, "historia-colecciones")).length === 2 && (await ls(p, "historia-favoritos")).length === 1 && (await ls(p, "historia-historial")).sumer.fin === h.fin, "recuperar dos veces no duplica");
  await sube(JSON.stringify({historia: 1, datos: {favoritos: ["<b>", "ur", 5], colecciones: [{id: "x\"><i>", n: "a"}, null], historial: {ur: {a: "x"}, sumer: 3}, lecturas: {ur: null}, juego: {tot: "9", p: -4}}}));
  di((await ls(p, "historia-favoritos")).join() === "sumer,ur" && (await ls(p, "historia-colecciones")).length === 2, "una copia manipulada no mete datos raros");
  await ir(p, "#lotuyo"); await p.waitForTimeout(100);
  // idiomas: no debe quedar texto en español
  const ES = ["Lo tuyo", "Resumen", "Tus datos", "Documentos empezados", "Últimos favoritos", "Copia de seguridad", "Borrar todo", "Mi progreso", "Aún no hay", "Elimina de", "Descarga un", "Lo del archivo", "Agrupa documentos", "Cuántos"];
  for (const l of ["en", "fr", "ca"]) { await p.evaluate(l => localStorage.setItem("historia-idioma", l), l); let t = ""; for (const s of ["", "/datos", "/progreso", "/colecciones", "/historial"]) { await p.goto(base + "?" + l + s.slice(1) + "#lotuyo" + s); await p.waitForSelector(".ty"); await p.waitForTimeout(250); t += await tx(p, "#app"); }
    const q = ES.filter(x => t.includes(x) && !(l === "ca" && x === "Lo tuyo")); di(!q.length, `traducido (${l})${q.length ? ": " + q : ""}`); }
  // sin desplazamiento lateral en móvil y tableta
  for (const n of ["Pixel 7", "iPad Mini"]) { const {defaultBrowserType, ...o} = devices[n]; p = await abrir(o); await ir(p, "#lotuyo"); await p.evaluate(c => LoTuyo.Datos.sumar(JSON.parse(c)), copia);
    for (const s of ["", "/colecciones", "/datos", "/historial"]) { await ir(p, "?" + s.slice(1) + "#lotuyo" + s); const v = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); di(v <= 0, `${n} #lotuyo${s} sin desplazamiento lateral`); await foto(p, n.replace(" ", "") + s.replace("/", "-")); } }
  await b.close(); srv.close(); console.log(mal.length ? `\n${mal.length} fallos:\n- ${mal.join("\n- ")}` : "\nTodo bien"); process.exit(mal.length ? 1 : 0);
})();
