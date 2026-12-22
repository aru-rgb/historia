#!/usr/bin/env node
/* Comprueba en un navegador real los textos de mapas, esquemas y láminas rotuladas de un documento.
   Uso: node herramientas/civilizaciones/comprobar_rotulos.js <civ> [carpeta para capturas] [id,id…: solo esas láminas]
   Avisa de: textos que se pisan, líneas o flechas que cruzan un texto, textos cortados por el borde,
   tapados por una caja, o demasiado pequeños tal como se ven en el documento y en la ampliación.
   Los ríos, costas y contornos finos del relieve no cuentan: el halo del texto los separa. Termina con error si hay avisos. */
const {chromium} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "../.."), civ = process.argv[2], salida = process.argv[3], solo = (process.argv[4] || "").split(",").filter(Boolean);
const TIPO = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"};
const srv = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"content-type": TIPO[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(r);
});
const analizar = ([id, minimo]) => {
  const m = document.querySelector("#lienzo .ia-m"), av = [];
  for (const svg of m.querySelectorAll("svg")) {
    if (getComputedStyle(svg).display === "none") continue;
    const V = svg.getBoundingClientRect(), esc = V.width / svg.viewBox.baseVal.width, todo = [...svg.querySelectorAll("*")];
    const caja = (n) => { const M = n.getScreenCTM(), o = [];
      for (let i = 0; i < n.getNumberOfChars(); i++) { const b = n.getExtentOfChar(i); if (b.width < .5 || !n.textContent[i]?.trim()) continue;
        // solo la altura de la letra, sin el interlineado
        const y = b.y + b.height * .2, h = b.height * .6, P = [[b.x, y], [b.x + b.width, y], [b.x + b.width, y + h], [b.x, y + h]].map(([x, yy]) => new DOMPoint(x, yy).matrixTransform(M));
        const X = P.map(p => p.x), Y = P.map(p => p.y); o.push([Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]); } return o; };
    const T = todo.filter(n => n.tagName === "text").map(n => ({n, t: n.textContent, c: caja(n), i: todo.indexOf(n), px: parseFloat(getComputedStyle(n).fontSize) * esc}));
    for (const a of T) {
      if (a.px < minimo) av.push(`texto pequeño (${a.px.toFixed(1)} px): «${a.t}»`);
      if (a.c.some(b => b[0] < V.left + 2 || b[1] < V.top + 2 || b[2] > V.right - 2 || b[3] > V.bottom - 2)) av.push(`cortado por el borde: «${a.t}»`);
      for (const b of T) if (b.i > a.i && a.c.some(p => b.c.some(q => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]))) av.push(`se pisan: «${a.t}» y «${b.t}»`);
    }
    // una caja opaca (título, leyenda) dibujada entre la línea y el texto ya la esconde
    const cajas = todo.filter(n => n.tagName === "rect" && getComputedStyle(n).fill !== "none" && parseFloat(getComputedStyle(n).fillOpacity) > .9 && n.getAttribute("opacity") !== ".78")
      .map(n => ({i: todo.indexOf(n), r: n.getBoundingClientRect()}));
    const cubierto = (k, a) => cajas.some(c => c.i > k && c.i < a.i && a.c.every(b => b[0] >= c.r.left && b[2] <= c.r.right && b[1] >= c.r.top && b[3] <= c.r.bottom));
    for (const n of todo) {
      const st = getComputedStyle(n), ig = n.closest(".m-scale") || n.closest("defs,clipPath");
      if (ig || !["path", "line", "rect", "circle"].includes(n.tagName)) continue;
      const k = todo.indexOf(n), M = n.getScreenCTM();
      const r = n.getBoundingClientRect();
      if ((n.tagName === "rect" || n.tagName === "circle") && st.fill !== "none" && parseFloat(st.fillOpacity) > .5)
        for (const a of T) if (a.i < k && a.c.some(b => b[0] < r.right && r.left < b[2] && b[1] < r.bottom && r.top < b[3])) av.push(`tapado por una caja o marca: «${a.t}»`);
      if (st.stroke === "none" || parseFloat(st.strokeWidth) < 1.55 || n.closest('g[opacity=".9"]') || /^rgb\(255, 255, 255\)|rgb\(240, 217, 181\)/.test(st.stroke)) continue;
      const L = n.getTotalLength(), paso = 2.5 / esc, g = parseFloat(st.strokeWidth) * esc / 2;
      const cruza = new Set();
      for (let s = 0; s <= L; s += paso) { const p = n.getPointAtLength(s).matrixTransform(M);
        for (const a of T) if (!cruza.has(a) && !cubierto(k, a) && a.c.some(b => p.x > b[0] - g && p.x < b[2] + g && p.y > b[1] - g && p.y < b[3] + g)) cruza.add(a); }
      for (const a of cruza) av.push(`línea sobre el texto: «${a.t}» (${st.stroke})`);
    }
  }
  return [...new Set(av)];
};
(async () => {
  await new Promise(ok => srv.listen(0, ok));
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 1000}, deviceScaleFactor: salida ? 2 : 1, locale: "es-ES"});
  await p.goto(`http://localhost:${srv.address().port}/#doc-${civ}`);
  await p.waitForSelector("figure.ia", {state: "attached"}); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.evaluate(() => { const d = document.createElement("div"); d.className = "ia"; d.id = "lienzo"; d.style.cssText = "position:fixed;left:0;top:0;z-index:99999;background:#fff"; document.body.append(d); });
  const ids = (await p.$$eval("figure.ia", f => f.filter(x => x.querySelector(".ia-m svg")).map(x => x.id))).filter(i => !solo.length || solo.includes(i));
  let mal = 0;
  for (const id of ids) for (const [vista, ancho] of [["doc", 584], ["movil", 340], ["ampliada", 0]]) {
    await p.evaluate(([id, ancho]) => { const f = document.getElementById(id), d = document.getElementById("lienzo"), ar = parseFloat(f.style.getPropertyValue("--ar"));
      d.innerHTML = ""; d.append(f.querySelector(".ia-m").cloneNode(true)); d.style.width = (ancho || Math.min(1500, 960 * ar)) * (ancho && f.classList.contains("med") && ancho > 400 ? .58 : 1) + "px";
      d.querySelectorAll("img").forEach(i => { i.loading = "eager"; }); }, [id, ancho]);
    await p.waitForTimeout(salida ? 350 : 60);
    // en el móvil los mapas se leen ampliando con los dedos: allí solo se miran cruces, solapes y cortes
    const av = await p.evaluate(analizar, [id, vista === "ampliada" ? 11 : vista === "doc" ? 9 : 0]);
    if (salida) await p.locator("#lienzo").screenshot({path: path.join(salida, `${id}-${vista}.jpg`), type: "jpeg", quality: 85});
    if (av.length) { mal += av.length; console.log(`\n${id} (${vista})`); av.forEach(a => console.log("  - " + a)); }
  }
  console.log(`\n${ids.length} láminas comprobadas, ${mal} avisos.`);
  await b.close(); srv.close(); process.exit(mal ? 1 : 0);
})();
