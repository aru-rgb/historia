#!/usr/bin/env node
/* Comprueba en un navegador real el lector de documentos: medidas de la hoja, visor de imágenes y seguir leyendo.
   Uso: node herramientas/lector/comprobar_lector.js [id del documento] [carpeta para capturas]
   Prueba varias pantallas a la vez y también la web metida dentro de un iframe. Termina con error si algo falla. */
const {chromium, devices} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "../.."), id = process.argv[2] || "sumer", salida = process.argv[3];
const TIPO = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"};
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  if (u === "/marco") { r.writeHead(200, {"content-type": "text/html"}); return r.end(`<!doctype html><meta charset="utf-8"><body style="margin:0;height:3000px"><h1>Otra página</h1><iframe src="/#doc-${id}" style="width:1100px;height:700px;border:0"></iframe>`); }
  const f = path.join(RAIZ, u.replace(/\/$/, "/index.html"));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"content-type": TIPO[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(r);
});
const CASOS = [
  ["1440x900", {viewport: {width: 1440, height: 900}}], ["1920x1080", {viewport: {width: 1920, height: 1080}}],
  ["1366x700", {viewport: {width: 1366, height: 700}}], ["tableta-apaisada", {viewport: {width: 1024, height: 768}, hasTouch: true}],
  ["tableta", devices["iPad Mini"]], ["movil", devices["Pixel 7"]], ["movil-apaisado", devices["Pixel 7 landscape"]],
  ["marco", {viewport: {width: 1200, height: 900}}],
];
const pos = f => f.evaluate(() => [scrollY, document.querySelector(".page .bd").scrollTop, document.querySelector(".toc").scrollTop].map(Math.round));

async function caso(b, base, [nombre, opc]) {
  const mal = [], di = (ok, t) => { if (!ok) mal.push(t); };
  const {defaultBrowserType, ...o} = opc, cx = await b.newContext({...o, locale: "es-ES"}), p = await cx.newPage();
  p.on("pageerror", e => mal.push("error de la página: " + e.message));
  let f = p;
  const cargar = async () => {
    await p.goto(base + (nombre === "marco" ? "/marco" : `/#doc-${id}`)); f = nombre === "marco" ? p.frames()[1] : p;
    await f.waitForSelector("figure.ia", {state: "attached"}); await f.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  };
  const foto = n => salida && p.screenshot({path: path.join(salida, `${nombre}-${n}.jpg`), type: "jpeg", quality: 80});
  await cargar();
  const ancho = await f.evaluate(() => innerWidth), escritorio = ancho > 820;

  // 12 · la hoja termina donde termina el índice, en cualquier punto del documento
  const fin = () => f.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return {d: Math.abs(r(".page").bottom - r(".toc").bottom), h: Math.round(r(".page").height), sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth}; });
  const m = await fin(); di(m.sobra <= 0, `desplazamiento horizontal de ${m.sobra} px`);
  await foto("1-inicio");
  if (escritorio) {
    di(m.d < 1, `la hoja acaba a ${m.d.toFixed(1)} px del índice`);
    for (const k of [.2, .5, .9]) {
      await f.evaluate(k => { const x = document.querySelector(".page .bd"); x.scrollTop = k * x.scrollHeight; }, k); await p.waitForTimeout(80);
      const n = await fin(); di(n.d < 1 && n.h === m.h, `al ${k * 100} % la hoja cambia de alto (${m.h} → ${n.h}) o se separa del índice (${n.d})`);
    }
    // cada enlace del índice deja su título a la vista
    const n = await f.locator(".toc a[data-i]").count();
    for (const k of [3, n - 1]) {
      await f.evaluate(k => document.querySelectorAll(".toc a[data-i]")[k].click(), k); await p.waitForTimeout(1300);
      const v = await f.evaluate(k => { const y = document.getElementById("sec" + k).getBoundingClientRect().top; return {y, on: document.querySelectorAll(".toc a[data-i]")[k].classList.contains("on"), H: innerHeight}; }, k);
      di(v.y >= 0 && v.y < v.H * .75, `el índice deja el título ${k} en y=${Math.round(v.y)}`);
      if (k === 3) di(v.on, "el índice no marca el apartado abierto");
    }
  }

  // 13 · visor: una figura apaisada, una vertical, una con rótulos y un mapa
  const ids = await f.$$eval("figure.ia", l => { const ar = x => parseFloat(x.style.getPropertyValue("--ar")), q = c => (l.find(c) || {}).id;
    return [...new Set([q(x => ar(x) > 1.4 && !x.querySelector("svg")), q(x => ar(x) < 1 && !x.querySelector("svg")), q(x => x.querySelector(".ia-id")), [...l].reverse().find(x => ar(x) > 1 && x.querySelector(".ia-id"))?.id, q(x => x.querySelector(".ia-fila")), q(x => x.querySelector(".ia-m>svg"))].filter(Boolean))]; });
  for (const [k, fi] of ids.entries()) {
    const s = f.locator(`#${fi} summary`);
    await f.evaluate(i => { const n = document.getElementById(i), bd = n.closest(".bd"); Lector.ir(n, false); (Lector.propio(bd) ? bd : window).scrollBy({top: -90, behavior: "instant"}); }, fi); await p.waitForTimeout(250);
    const antes = await pos(f), caja = await s.boundingBox(), y0 = caja.y;
    // con el ratón o el dedo, sin s.click(): Playwright movería la página antes de pulsar
    const libre = await f.evaluate(i => { const s = document.querySelector(`#${i} summary`), r = s.getBoundingClientRect();
      for (let y = r.top + 8; y < r.bottom; y += 12) if (s.contains(document.elementFromPoint(r.left + r.width / 2, y))) return y - r.top; return null; }, fi);
    if (libre === null) { mal.push(fi + ": la figura no queda a la vista"); continue; }
    const [cx0, cy0] = [caja.x + caja.width / 2, caja.y + libre];
    if (o.hasTouch) await p.touchscreen.tap(cx0, cy0); else await p.mouse.click(cx0, cy0); await f.waitForSelector("dialog.vz[open]", {timeout: 3000}).catch(() => {});
    await f.waitForFunction(() => { const i = document.querySelector(".vz img"); return !i || i.complete && i.naturalWidth; }, null, {timeout: 8000}).catch(() => mal.push(fi + ": la imagen grande no carga")); await p.waitForTimeout(250);
    const v = await f.evaluate(() => { const d = document.querySelector("dialog.vz[open]"); if (!d) return null; const c = d.querySelector(".vz-m"), r = c.getBoundingClientRect(), i = c.querySelector("img"), g = (i || c.querySelector("svg")).getBoundingClientRect(), W = innerWidth, H = innerHeight;
      const centro = document.elementFromPoint(W / 2, H / 2), x = d.querySelector(".vz-x").getBoundingClientRect(), l = d.querySelector(".vz-l:not([hidden])"), lr = l && l.getBoundingClientRect();
      return {W, H, cx: (r.left + r.right) / 2 - W / 2, cy: (r.top + r.bottom) / 2 - H / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, ar: g.width / g.height, nat: i ? i.naturalWidth / i.naturalHeight : 0, natw: i ? i.naturalWidth : 0, encima: d.contains(centro) && d.contains(document.elementFromPoint(x.left + 22, x.top + 22)), nav: d.contains(document.elementFromPoint(W / 2, 10)), ley: lr ? lr.left < r.right && r.left < lr.right && lr.top < r.bottom && r.top < lr.bottom : false, fx: g.width / W, fy: r.height / H}; });
    if (!v) { mal.push(fi + ": no se abre"); continue; }
    di(Math.abs(v.cx) < 1 && Math.abs(v.cy) < 1, `${fi}: descentrada (${v.cx}, ${v.cy})`);
    di(v.l >= 0 && v.t >= 0 && v.r <= v.W && v.b <= v.H, `${fi}: se sale de la pantalla`);
    di(!v.nat || Math.abs(v.ar - v.nat) < .02, `${fi}: deformada (${v.ar.toFixed(3)} en vez de ${v.nat.toFixed(3)})`);
    di(v.encima && v.nav, `${fi}: algo queda por encima del visor`); di(!v.ley, `${fi}: la leyenda pisa la imagen`);
    di(v.fx > .85 || v.fy > .85, `${fi}: no aprovecha la pantalla (${v.fx.toFixed(2)} × ${v.fy.toFixed(2)})`);
    await foto(`2-visor-${k}`);
    if (!o.isMobile) { await p.mouse.move(300, 300); await p.mouse.wheel(0, 700); }
    await p.keyboard.press("PageDown"); await p.keyboard.press("End"); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(200);
    const dentro = await pos(f); di(String(dentro) === String(antes), `${fi}: el fondo se mueve con el visor abierto (${antes} → ${dentro})`);
    if (k % 3 === 0) await p.keyboard.press("Escape"); else if (k % 3 === 1) await f.locator(".vz-x").click(); else await f.evaluate(() => document.querySelector("dialog.vz").click());
    await p.waitForTimeout(150);
    di(!(await f.evaluate(() => document.querySelector("dialog.vz[open]"))), `${fi}: no se cierra`);
    const luego = await pos(f), y1 = (await s.boundingBox()).y; di(String(luego) === String(antes) && Math.abs(y1 - y0) < 1, `${fi}: al cerrar cambia la posición (${antes} → ${luego}, ${y0} → ${y1})`);
  }

  // 15 · seguir leyendo
  const rot = await f.evaluate(() => { const h = [...document.querySelectorAll(".page .bd h2")][6], b = h.closest(".bd"); Lector.ir(h, false); const d = 400; Lector.propio(b) ? b.scrollTop += d : scrollBy({top: d, behavior: "instant"}); return h.textContent; });
  await p.waitForTimeout(700);
  const y = () => f.evaluate(t => [...document.querySelectorAll(".page .bd h2")].find(h => h.textContent === t).getBoundingClientRect().top - Lector.tope(document.querySelector(".page .bd")), rot), ya = await y();
  const g = await f.evaluate(i => JSON.parse(localStorage.getItem("historia-lectura") || "{}")[i], id); di(g && g.p > 0, "no guarda la posición");
  await p.goto("about:blank"); await cargar();
  di(await f.locator(".sl").isVisible().catch(() => false), "no ofrece continuar"); if (escritorio) di((await fin()).d < 1, "el aviso descuadra la hoja");
  await foto("3-aviso");
  await f.locator(".sl .si").click({timeout: 3000}).catch(() => mal.push("no se puede pulsar «Continuar leyendo»")); await p.waitForTimeout(500);
  const yb = await y(); di(Math.abs(ya - yb) < 30, `vuelve a otro punto (${Math.round(ya)} → ${Math.round(yb)})`); await foto("4-continuar");
  if (nombre !== "marco") {
    await p.evaluate(() => { location.hash = "#progreso"; }); await p.waitForSelector(".sg a", {timeout: 3000}).catch(() => mal.push("Progreso no muestra la lectura")); await foto("5-progreso");
    await p.locator(".sg a").first().click({timeout: 3000}).catch(() => {}); await p.waitForSelector("figure.ia", {state: "attached"}); await p.waitForTimeout(900);
    const yc = await y(); di(Math.abs(ya - yc) < 30, `desde Progreso vuelve a otro punto (${Math.round(ya)} → ${Math.round(yc)})`);
    await cargar();
  }
  await cx.close(); return [nombre, mal, m.h];
}
(async () => {
  await new Promise(ok => srv.listen(0, ok));
  const b = await chromium.launch(), base = `http://localhost:${srv.address().port}`, cola = CASOS.filter(c => !process.argv[4] || process.argv[4].split(",").includes(c[0])); let total = 0;
  await Promise.all([0, 1, 2].map(async () => { for (let c; (c = cola.shift());) { const [n, mal, h] = await caso(b, base, c).catch(e => [c[0], ["se interrumpe: " + e.message.split("\n")[0]], 0]); total += mal.length; console.log(`${mal.length ? "✗" : "✓"} ${n} (hoja ${h} px)`); mal.forEach(x => console.log("   - " + x)); } }));
  await b.close(); srv.close(); process.exit(total ? 1 : 0);
})();
