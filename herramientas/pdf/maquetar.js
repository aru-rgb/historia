#!/usr/bin/env node
/* Convierte un documento de la web en un libro A4. Lo llama construir_pdf.py; no se usa solo.
   Entrada: un JSON con {raiz, tmp, doc, item, cat, epoca, portada, imagenes, paginas, web, fecha, salida}.
   Salida: el PDF y, por la salida estándar, un JSON con lo que se ha medido. */
const {chromium} = require("playwright"), fs = require("fs"), path = require("path"), {pathToFileURL} = require("url");
const o = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const url = f => pathToFileURL(path.resolve(o.raiz, f)).href;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);

/* Se ejecuta en la página: monta el libro a partir del HTML de la web. */
function montar({item, cat, epoca, portada, imagenes, web, fecha, fuente}) {
  const $ = (h, c = document) => c.querySelector(h), $$ = (h, c = document) => [...c.querySelectorAll(h)];
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
  const t = document.createElement("template"); t.innerHTML = fuente;
  const d = t.content;
  d.querySelectorAll(".ia-zv,.ia-lupa,.ia-sr,script").forEach(x => x.remove());
  d.querySelectorAll("style").forEach(x => { if (!x.closest("svg")) x.remove(); });
  d.querySelectorAll("figure details").forEach(x => x.replaceWith(...$$(":scope>summary>*", x), ...$$(":scope>:not(summary)", x)));
  d.querySelectorAll("img").forEach(i => { const s = i.getAttribute("src"); i.removeAttribute("srcset"); i.removeAttribute("loading"); i.removeAttribute("sizes"); if (imagenes[s]) i.src = imagenes[s]; });
  d.querySelectorAll("figure").forEach(f => { if ($(".ia-gr", f)) f.classList.add("rej"); if ($(".ia-id", f) && $(".ia-p", f)) f.classList.add("num"); });
  // Rótulos dentro de las láminas: en papel la lámina mide 166 mm y hay que agrandarlos para que se lean.
  d.querySelectorAll("figure:not(.num) .ia-c .ia-r").forEach(x => x.setAttribute("font-size", +x.getAttribute("font-size") * (x.closest(".rej") ? 1.15 : 1.3)));
  // Una foto vertical sin clase de tamaño ocuparía la página entera y se partiría en dos.
  d.querySelectorAll("figure:not(.med):not(.est):not(.rej)").forEach(f => { if (parseFloat(f.style.getPropertyValue("--ar")) < 1.05) f.classList.add("med"); });
  d.querySelectorAll(".ia-id").forEach(l => l.style.gridTemplateRows = `repeat(${Math.ceil(l.children.length / 2)},auto)`);
  // Citas a figuras: enlaces dentro del libro. Enlaces a otros documentos: a la web.
  const porN = {}; d.querySelectorAll("figure[id]").forEach(f => { const n = $(".ia-n", f)?.textContent.match(/\d+/); if (n) porN[n[0]] = f.id; });
  d.querySelectorAll(".ia-ref").forEach(r => { const n = r.textContent.match(/\d+/); if (n && porN[n[0]] && !r.closest("a")) { const a = el("a", "ia-ref", r.innerHTML); a.href = "#" + porN[n[0]]; r.replaceWith(a); } });
  d.querySelectorAll('a[href^="#doc-"]').forEach(a => a.href = web + a.getAttribute("href"));
  d.querySelectorAll("table").forEach(x => { if (x.rows.length < 7) x.classList.add("corta"); });

  // «a. C.», «c. 2500» y la raya de cierre no se separan de lo suyo al cambiar de línea.
  const w1 = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), nodos = []; while (w1.nextNode()) if (!w1.currentNode.parentElement?.closest("svg,style")) nodos.push(w1.currentNode);
  for (const x of nodos) {
    x.data = x.data.replace(/(\d) ([ad])\. ?C\./g, "$1\u00a0$2.\u00a0C.").replace(/\b([ad])\. C\./g, "$1.\u00a0C.").replace(/\bc\. (\d)/g, "c.\u00a0$1").replace(/\b(fig|figs|núm|p|pp|vol)\. (\d)/g, "$1.\u00a0$2");
    let y = x, m; while ((m = y.data.match(/[^\s—]+—(?=[\s.,;:)]|$)/))) { const z = y.splitText(m.index), k = z.splitText(m[0].length), sp = el("span", "junto"); z.replaceWith(sp); sp.append(z); y = k; }
  }

  const S = document.documentElement.style;
  S.setProperty("--cat", cat.c); S.setProperty("--cat-o", cat.d);
  const largo = item.t.length > 26;
  const p = el("div", "portada", `<div class="marco"></div>${[1, 2, 3, 4].map(n => `<div class="esq e${n}"></div>`).join("")}<div class="dentro">
    <div class="lema">HISTORIA</div><div class="apartado"></div>
    ${portada ? '<div class="vista"></div>' : `<div class="emblema"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${cat.i}</svg></div>`}
    <div class="titulo${largo ? " largo" : ""}"></div><div class="filo"></div><div class="frase"></div><div class="fechas"></div><div class="lugar"></div></div>`);
  $(".apartado", p).textContent = cat.n; $(".titulo", p).textContent = item.t; $(".frase", p).textContent = item.x || "";
  $(".fechas", p).textContent = item.f || epoca.n; $(".lugar", p).textContent = item.lu || "";
  if (portada) { $(".vista", p).style.backgroundImage = `url("${imagenes[portada.img] || portada.img}")`; if (portada.pos) $(".vista", p).style.backgroundPosition = portada.pos; }

  const hayIA = d.querySelector(".ia-av:not(.ia-av-no)"), hayFotos = d.querySelector(".ia-av-no");
  const c = el("div", "creditos"); const lin = (h, k) => { const x = el("p", k); x.append(h); c.append(x); };
  const bt = el("b", "t"); bt.textContent = item.t; c.append(bt);
  lin(`${cat.n} · ${epoca.n}`); lin(`HISTORIA, biblioteca de historia universal. Edición en PDF del ${fecha}.`);
  if (hayIA) lin("Las ilustraciones marcadas con «IA» son reconstrucciones hechas con inteligencia artificial" + (portada?.ia ? ", también la de la portada" : "") + ". No son fotografías ni obras de la época. Su pie indica en qué se basan y qué partes son hipotéticas.");
  if (hayFotos) lin("El origen y la licencia de las fotografías, los mapas y los esquemas figuran en el pie de cada uno.");
  const w = el("p"); w.innerHTML = "Versión en línea: "; const wa = el("a"); wa.href = `${web}#${item.enlace || "doc-" + item.id}`; wa.textContent = wa.href.replace("https://", ""); w.append(wa); c.append(w);

  const ind = el("nav", "indice", "<h1>Índice</h1>"), libro = el("main");
  const css = []; let parte = null, ultima = null, n = 0;
  const cs = v => JSON.stringify(v).replace(/</g, "\\3c ");
  const linea = (k, id, txt, col) => { const a = el("a", k, "<span></span><i></i><b></b>"); a.href = "#" + id; a.dataset.id = id; $("span", a).textContent = txt; if (col) a.style.setProperty("--hp", col); ind.append(a); };
  const secs = $$("section.hoja", d), bloques = secs.length ? secs : [el("section")];
  if (!secs.length) bloques[0].append(d);
  // Los documentos breves no numeran sus partes: van seguidas, porque abrir página en cada una dejaría media vacía.
  const seguido = secs.length > 0 && !secs.some(s => /^[IVXL]+\./.test(s.dataset.blk || ""));
  for (const s of bloques) {
    const blk = s.dataset.blk || "", hp = s.style.getPropertyValue("--hp").trim() || cat.d;
    if (!parte || blk !== ultima) {
      ultima = blk; n++;
      const nueva = !parte || !seguido;
      if (nueva) { parte = el("div", seguido ? "parte seguida" : "parte"); parte.style.setProperty("--hp", hp); parte.style.page = "parte" + n; libro.append(parte); }
      const m = blk.match(/^([IVXL]+)\.\s*(.+)$/), nom = m ? m[2] : blk;
      if (nueva) css.push(`@page parte${n}{@top-left{content:"HISTORIA";font:700 7.5pt Outfit;letter-spacing:.3em;color:#8F6716;vertical-align:bottom;padding-bottom:2.2mm;margin-bottom:6mm;border-bottom:.25mm solid #DCC68E}@top-center{content:"";margin-bottom:6mm;border-bottom:.25mm solid #DCC68E}@top-right{content:${cs(seguido ? cat.n : blk || item.t)};font:500 8pt Outfit;color:#5E574B;vertical-align:bottom;padding-bottom:2.2mm;margin-bottom:6mm;border-bottom:.25mm solid #DCC68E;white-space:nowrap}@bottom-left{content:${cs(item.t)};font:400 8pt Outfit;color:#5E574B;white-space:nowrap}@bottom-right{content:counter(page);font:700 9.5pt Outfit;color:${hp}}}`);
      if (blk) { const b = el("div", "banda", `${m ? `<small>Parte ${m[1]}</small>` : ""}<h1></h1>`), id = "libro-parte-" + n; $("h1", b).textContent = nom; b.id = id; parte.append(b); linea("p", id, blk, hp); }
    }
    s.querySelector(".hb")?.remove(); s.removeAttribute("style"); if (s.classList.contains("perg")) s.className = "perg"; else s.className = "";
    s.querySelectorAll("h2").forEach((h, k) => { h.id ||= `libro-h-${n}-${ind.children.length}-${k}`; if (h.textContent.trim() !== ultima.replace(/^[IVXL]+\.\s*/, "")) linea("s", h.id, h.textContent); else h.remove(); });
    parte.append(s);
  }
  const figs = $$("figure[id]", libro).filter(f => $(".ia-n", f));
  if (figs.length > 5) {
    const caja = el("div", "figs"); ind.append(el("h2", "", "Mapas, esquemas e imágenes"), caja);
    for (const f of figs) { const a = el("a", "", "<span><em></em> </span><i></i><b></b>"); a.href = "#" + f.id; a.dataset.id = f.id; $("em", a).textContent = $(".ia-n", f).textContent.match(/\d+/)[0] + "."; $("span", a).append($("figcaption b", f)?.textContent || ""); caja.append(a); }
  }
  css.push(`@page limpia{@bottom-left{content:${cs(item.t)};font:400 8pt Outfit;color:#5E574B;white-space:nowrap}@bottom-right{content:counter(page);font:700 9.5pt Outfit;color:${cat.d}}}`);
  document.head.append(el("style", "", css.join("\n"))); document.body.append(p, c, ind, libro);
  document.title = `${item.t} · HISTORIA`;
}

/* Se ejecuta en la página: si los rótulos agrandados de una fila se pisan o se salen de la lámina, se reducen
   juntos hasta que caben, sin bajar de su tamaño original. */
function ajustarRotulos() {
  for (const svg of document.querySelectorAll("figure:not(.num) .ia-c")) {
    const filas = {}; svg.querySelectorAll(".ia-r").forEach(t => (filas[Math.round(+t.getAttribute("y"))] ||= []).push(t));
    const ancho = svg.viewBox.baseVal.width, tope = svg.closest(".rej") ? 1.15 : 1.3;
    for (const f of Object.values(filas)) {
      const base = f.map(t => [+t.getAttribute("font-size") / tope, parseFloat(t.getAttribute("letter-spacing")) || 0]);
      for (let k = tope; ; k = Math.max(1, k - .05)) {
        f.forEach((t, i) => { t.setAttribute("font-size", base[i][0] * k); if (base[i][1]) t.setAttribute("letter-spacing", base[i][1] * Math.min(1, k)); });
        const c = f.map(t => t.getBBox()).sort((a, b) => a.x - b.x);
        if (k === 1 || (c.every(b => b.x > 10 && b.x + b.width < ancho - 10) && c.every((b, i) => !i || b.x - c[i - 1].x - c[i - 1].width > 22))) break;
      }
    }
  }
}

/* Se ejecuta en la página: reparte cada parte en columnas del tamaño de la hoja y quita los huecos que
   dejan las figuras que no caben: primero adelanta el texto que sigue, sin cruzar títulos ni otra figura,
   y si no basta reduce la figura, hasta donde sus rótulos sigan leyéndose. */
function ajustar() {
  document.body.classList.add("medir");
  const MM = 96 / 25.4, PASO = 700, ALTO = 944, cambios = [], avisos = [];
  const hojas = "p,li,tr,dt,dd,figure,h1,h2,h3,h4,.box,.sm-sum,.sm-myth>div,.banda,.sm-links";
  const medir = parte => { // hueco al pie de cada página de la parte, salvo la última
    const o = parte.getBoundingClientRect(), fin = [];
    for (const e of parte.querySelectorAll(hojas)) for (const r of e.getClientRects()) { if (!r.height) continue; const c = Math.floor((r.left - o.left + 1) / PASO); fin[c] = Math.max(fin[c] || 0, r.bottom - o.top); }
    return fin.map(f => ALTO - (f || 0));
  };
  const col = (e, parte) => Math.floor((e.getClientRects()[0].left - parte.getBoundingClientRect().left + 1) / PASO);
  const coste = h => h.slice(0, -1).reduce((s, g) => s + (g > 25 * MM ? g : 0), 0);
  const ESC = [1, .95, .9, .85, .8, .75, .7, .65];
  const limite = f => f.querySelector(".hmap,.sm-svg") ? .75 : f.querySelector(".ia-r") && !f.classList.contains("num") ? .85 : .65; // los rótulos tienen que leerse
  const escala = f => +f.style.getPropertyValue("--esc") || 1;
  const movible = e => e && (e.matches("p,ul,ol,table,.box,.sm-links,.sm-quote") && !e.querySelector("figure"));
  // Un cuadro largo sí puede partirse; si no, deja media página vacía delante.
  document.querySelectorAll(".box").forEach(b => { if (b.getBoundingClientRect().height > 95 * MM) b.classList.add("larga"); });
  for (const parte of document.querySelectorAll(".parte")) {
    for (const f of parte.querySelectorAll("figure")) {
      const c = col(f, parte), h = medir(parte); if (!c || h[c - 1] < 25 * MM) continue;
      // ¿Es esta figura la que abre la página? Un título pegado a ella cuenta como suyo.
      let a = f.previousElementSibling; while (a && /^H[2-4]$/.test(a.tagName)) a = a.previousElementSibling;
      const tras = a || f.parentElement.previousElementSibling; if (tras) { const rs = tras.getClientRects(), u = rs[rs.length - 1]; if (u && Math.floor((u.left - parte.getBoundingClientRect().left + 1) / PASO) >= c) continue; }
      const minimo = limite(f);
      const sitio = document.createComment(""); f.before(sitio);
      const hueco = h[c - 1]; let mejor = {v: hueco, n: 0, e: 1};
      const local = () => { const k = medir(parte), cc = col(f, parte); return Math.max(k[c - 1] ?? 0, cc > c ? k[cc - 1] : 0); };
      const probar = (n, e) => { sitio.after(f); let x = f; for (let i = 0; i < n; i++) x = x.nextElementSibling; if (n) x.after(f); f.style.setProperty("--esc", e); return local(); };
      let max = 0, x = f.nextElementSibling; while (max < 7 && movible(x)) { max++; x = x.nextElementSibling; }
      // La figura no puede quedar justo antes de lo que su texto introduce con dos puntos.
      const vale = n => { if (!n) return true; let y = f; sitio.after(f); for (let i = 0; i < n; i++) y = y.nextElementSibling; return !/:\s*$/.test(y.textContent); };
      const pasos = []; for (let n = 0; n <= max; n++) if (vale(n)) for (const e of ESC.filter(e => e >= minimo)) pasos.push([n, e, n * 4 * MM + (1 - e) * 140 * MM]);
      let mv = hueco;
      for (const [n, e, pena] of pasos.sort((p, q) => p[2] - q[2])) { if (pena >= mv) break; const v = probar(n, e); if (v + pena < mv) { mv = v + pena; mejor = {v, n, e}; } }
      probar(mejor.n, mejor.e); if (mejor.e === 1) f.style.removeProperty("--esc"); sitio.remove();
      // Si aún queda un hueco grande, se prueba a reducir también la figura anterior de esa página para que quepan las dos.
      if (mejor.v > 45 * MM && col(f, parte) === c) {
        const g = [...parte.querySelectorAll("figure")].filter(x => col(x, parte) === c - 1).pop();
        if (g) {
          const g0 = escala(g), f0 = escala(f), pares = [];
          for (const a of ESC) for (const b of ESC) if (a <= g0 && a >= limite(g) && b >= minimo) pares.push([a, b]);
          pares.sort((p, q) => q[0] + q[1] - p[0] - p[1] || Math.abs(p[0] - p[1]) - Math.abs(q[0] - q[1]));
          let cabe = false;
          for (const [a, b] of pares) { g.style.setProperty("--esc", a); f.style.setProperty("--esc", b); if (col(f, parte) === c - 1) { cabe = true; mejor.e = b; mejor.v = medir(parte)[c - 1]; cambios.push({figura: g.id, escala: a, para: f.id}); break; } }
          if (!cabe) { g.style.setProperty("--esc", g0); f.style.setProperty("--esc", f0); }
        }
      }
      if (mejor.n || mejor.e < 1) cambios.push({figura: f.id, parrafos: mejor.n, escala: mejor.e, hueco: Math.round(hueco / MM) + " → " + Math.round(mejor.v / MM) + " mm"});
    }
  }
  // Un cuadro que no cabe entero y deja un hueco grande delante se parte entre dos de sus filas.
  for (const parte of document.querySelectorAll(".parte")) for (const x of parte.querySelectorAll(".box:not(.larga),table.corta")) {
    const c = col(x, parte), h = medir(parte); if (!c || h[c - 1] < 45 * MM) continue;
    x.classList.toggle(x.matches(".box") ? "larga" : "corta"); const k = medir(parte);
    if (k[c - 1] > h[c - 1] - 20 * MM || coste(k) >= coste(h)) x.classList.toggle(x.matches(".box") ? "larga" : "corta"); else cambios.push({cuadro: x.textContent.trim().slice(0, 40), hueco: Math.round(h[c - 1] / MM) + " → " + Math.round(k[c - 1] / MM) + " mm"});
  }
  // Si la última página de una parte lleva solo unas líneas, se aprieta un poco el texto para recogerlas.
  for (const parte of document.querySelectorAll(".parte")) {
    const antes = medir(parte), total = antes.length; if (total < 2 || ALTO - antes[total - 1] > 45 * MM) continue;
    // Primero solo el último apartado, luego los dos últimos… así lo anterior no se mueve.
    const secs = [...parte.querySelectorAll(":scope>section")].reverse(); let bien = false;
    for (let n = 1; n <= secs.length && !bien; n++) for (const k of [.99, .98, .97, .96, .95, .94]) {
      secs.slice(0, n).forEach(x => { x.style.setProperty("--k", k); x.classList.add("apretada"); });
      const h = medir(parte); if (h.length < total && coste(h) <= coste(antes) + 30 * MM) { cambios.push({parte: parte.querySelector("h1,h2").textContent, apartados: n, texto: k}); bien = true; break; }
    }
    if (!bien) secs.forEach(x => x.classList.remove("apretada"));
  }
  const huecos = []; let pag = 0;
  document.querySelectorAll(".parte").forEach((p, i) => { const h = medir(p); h.forEach((g, k) => { pag++; if (k < h.length - 1 && g > 45 * MM) huecos.push({parte: i + 1, pagina_en_parte: k + 1, mm: Math.round(g / MM)}); }); });
  document.querySelectorAll("figure").forEach(f => { if (f.getBoundingClientRect().height > ALTO) avisos.push("figura más alta que la página: " + f.id); });
  document.querySelectorAll("table,svg,.banda,h2").forEach(e => { if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth) avisos.push("se sale del ancho: " + e.textContent.trim().slice(0, 40)); });
  document.body.classList.remove("medir");
  return {cambios, huecos, avisos, paginas_partes: pag};
}

(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({viewport: {width: 1200, height: 1000}}), fallos = [];
    p.on("requestfailed", r => fallos.push("no carga: " + r.url())); p.on("pageerror", e => fallos.push("error: " + e.message));
    const carpeta = path.join(__dirname, "fuentes");
    const fuentes = fs.readdirSync(carpeta).map(x => x.match(/^(Outfit|Inter)(-Italic)?-(\d+)\.ttf$/)).filter(Boolean)
      .map(([f, n, it, w]) => `@font-face{font-family:${n};font-weight:${w};font-style:${it ? "italic" : "normal"};src:url("${pathToFileURL(path.join(carpeta, f)).href}")}`).join("");
    const f = path.join(o.tmp, "libro.html");
    fs.writeFileSync(f, `<!doctype html><html lang="es"><meta charset="utf-8"><base href="${url(".")}/"><style>${fuentes}</style><style>${fs.readFileSync(path.join(__dirname, "libro.css"), "utf8")}</style><title>${esc(o.item.t)}</title><body></body></html>`);
    await p.goto(pathToFileURL(f).href); await p.emulateMedia({media: "print"});
    await p.evaluate(montar, {...o, fuente: fs.readFileSync(o.doc, "utf8")});
    await p.evaluate(async () => { await Promise.all([...document.fonts].map(x => x.load())); await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
    const rotas = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.src)); rotas.forEach(r => fallos.push("imagen rota: " + r));
    await p.evaluate(ajustarRotulos);
    const m = await p.evaluate(ajustar);
    const info = await p.evaluate(() => ({figuras: document.querySelectorAll("figure").length, tablas: document.querySelectorAll("main table").length, titulos: [...document.querySelectorAll("main h1,main h2,main h3")].map(h => ({id: h.id || h.closest("[id]")?.id, t: h.textContent, n: h.tagName})), figs: [...document.querySelectorAll("figure[id]")].map(f => f.id)}));
    const imprimir = pags => p.evaluate(pg => document.querySelectorAll(".indice a").forEach(a => a.querySelector("b").textContent = pg[a.dataset.id] ?? "000"), pags || {})
      .then(() => p.pdf({path: o.salida, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true}));
    await imprimir(o.paginas);
    console.log(JSON.stringify({...m, ...info, fallos}));
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
