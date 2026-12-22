/* Lector de documentos (puntos 12, 13 y 15 del plan, 2026-12-22). Lo usan todos los documentos de la web.
   - Visor: amplía cualquier imagen, mapa o esquema de un documento. Visor.abrir(elemento) sirve también desde otras páginas.
   - Lector.abrir(id, body, opciones): recuerda por dónde va cada lectura y ofrece continuarla.
   - Lector.ir(elemento): lleva a un título moviendo solo el texto, sin mover la página.
   index.html lo llama desde doc(), smart() y la página Progreso. */
(function () {
"use strict";
const T = s => window.i18nT ? window.i18nT(s) : s;
const movil = () => matchMedia("(max-width:820px)").matches;

/* ---------- Visor de imágenes ---------- */
const Visor = (() => {
  const MARGEN = 16, TECLAS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  let dlg = null, ahora = null;

  // qué se amplía al pulsar «el»: la figura con rótulos del generador, o una imagen o esquema suelto
  function origen(el) {
    if (el.closest("a[href],button,.ia-id")) return null;
    const res = el.closest(".ia summary");
    if (res) return res;
    const m = el.closest("[data-ampliar]");
    return m && m.closest(".page .bd") ? m : null;
  }

  // copia lo que se ve, con la imagen de mayor resolución que exista
  function copia(o) {
    const fig = o.closest("figure"), ampl = fig && fig.querySelector(".ia-zv .ia-m"), caja = document.createElement("div");
    const vista = o.matches("img") ? o : o.querySelector("img");
    let ar = 0, max = Infinity;
    if (o.matches("summary")) {
      caja.className = "vz-m ia";
      caja.append((ampl || o.querySelector(".ia-m")).cloneNode(true));
      ar = parseFloat(fig.style.getPropertyValue("--ar"));
    } else {
      caja.className = "vz-m";
      caja.append(o.cloneNode(true));
      caja.firstChild.removeAttribute("data-ampliar"); caja.firstChild.removeAttribute("tabindex");
    }
    const img = caja.querySelector("img"), svg = caja.querySelector("svg");
    if (img) {
      const grande = (vista && vista.dataset.grande) || (ampl ? img.getAttribute("src") : mayor(vista));
      const w = +img.getAttribute("width") || vista.naturalWidth, h = +img.getAttribute("height") || vista.naturalHeight;
      if (!ar && w && h) ar = w / h;
      if (w) max = w * 1.5;                              // una foto pequeña no se estira hasta verse borrosa
      const previa = vista && (vista.currentSrc || vista.src);
      img.removeAttribute("srcset"); img.removeAttribute("sizes"); img.removeAttribute("style"); img.loading = "eager";
      if (previa) img.style.backgroundImage = `url("${previa}")`;     // se ve al momento la del documento mientras llega la grande
      img.onload = () => { img.style.backgroundImage = ""; };
      img.onerror = () => { img.onerror = null; if (previa) img.src = previa; };
      img.src = grande || previa;
      img.alt = vista ? vista.alt : "";
    } else if (svg) {
      const v = svg.viewBox && svg.viewBox.baseVal;
      if (!ar) ar = v && v.width ? v.width / v.height : o.getBoundingClientRect().width / Math.max(1, o.getBoundingClientRect().height);
    }
    return {caja, ar: ar || 1.5, max, leyenda: fig && fig.querySelector(".ia-id"), titulo: (vista && vista.alt) || (fig && fig.querySelector("figcaption") || {}).textContent || ""};
  }
  function mayor(img) {
    if (!img) return "";
    const op = (img.getAttribute("srcset") || "").split(/,\s+/).map(x => x.trim().split(/\s+/)).filter(x => /w$/.test(x[1] || ""));
    return op.length ? op.sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0][0] : img.getAttribute("src");
  }

  // el mayor tamaño con el que cabe entera, sin recortes ni deformación
  function medir() {
    if (!ahora) return;
    const {caja, ar, max, lista} = ahora, W = dlg.clientWidth, H = dlg.clientHeight, aw = W - 2 * MARGEN, ah = H - 2 * MARGEN;
    let w = Math.min(aw, ah * ar, max);
    caja.style.width = w + "px";
    // los nombres que van bajo la imagen en pantallas estrechas también tienen que caber
    for (let i = 0; i < 8 && caja.offsetHeight > ah + 1; i++) { w = Math.max(80, w - (caja.offsetHeight - ah) * ar); caja.style.width = w + "px"; }
    if (!lista) return;
    // con números sobre la imagen, la leyenda ocupa el hueco libre: debajo o a la derecha
    const num = caja.querySelector(".ia-p"), r = caja.getBoundingClientRect(), hay = num && getComputedStyle(num).display !== "none";
    const abajo = H - r.bottom, lado = W - r.right;
    lista.hidden = !hay || (abajo < 90 && lado < 150);
    lista.classList.toggle("der", abajo < 90);
    lista.style.cssText = abajo >= 90 ? `left:${MARGEN}px;right:${MARGEN}px;top:${r.bottom + 12}px;max-height:${abajo - 24}px`
      : `left:${r.right + 20}px;right:${MARGEN}px;top:70px;max-height:${H - 90}px`;
  }

  function crear() {
    dlg = document.createElement("dialog");
    dlg.className = "vz"; dlg.tabIndex = -1;
    document.body.append(dlg);
    dlg.addEventListener("cancel", e => { e.preventDefault(); cerrar(); });
    dlg.addEventListener("close", cerrar);
    dlg.addEventListener("click", e => { if (e.target.closest(".vz-x") || !e.target.closest(".vz-m,.vz-l")) cerrar(); });
    const enLista = e => { const l = e.target.closest && e.target.closest(".vz-l"); return l && l.scrollHeight > l.clientHeight; };
    // nada de lo que hay detrás se mueve; se respeta el zoom del navegador (ctrl + rueda y pellizco)
    dlg.addEventListener("wheel", e => { if (!e.ctrlKey && !enLista(e)) e.preventDefault(); }, {passive: false});
    dlg.addEventListener("touchmove", e => { if (e.touches.length < 2 && !enLista(e) && !(window.visualViewport && visualViewport.scale > 1.01)) e.preventDefault(); }, {passive: false});
    dlg.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(); }
      else if (TECLAS.has(e.key) && !(e.key === " " && e.target.closest("button")) && !enLista(e)) e.preventDefault();
    });
    addEventListener("resize", medir);
    addEventListener("hashchange", cerrar);
  }

  function abrir(o) {
    if (ahora) return;
    if (!dlg) crear();
    const c = copia(o), raiz = document.documentElement, cajas = [...document.querySelectorAll(".page .bd,.toc")];
    let lista = null;
    if (c.leyenda) { lista = document.createElement("div"); lista.className = "vz-l ia"; lista.append(c.leyenda.cloneNode(true)); }
    const x = document.createElement("button");
    x.type = "button"; x.className = "vz-x"; x.textContent = "×"; x.setAttribute("aria-label", T("Cerrar")); x.title = T("Cerrar");
    dlg.replaceChildren(x, c.caja, ...(lista ? [lista] : []));
    dlg.setAttribute("aria-label", c.titulo.trim().slice(0, 160));
    ahora = {...c, lista, o, x: scrollX, y: scrollY, ancho: innerWidth, alto: innerHeight, arriba: o.getBoundingClientRect().top,
      cajas: cajas.map(n => [n, n.scrollTop]), relleno: raiz.style.paddingRight};
    const barra = innerWidth - raiz.clientWidth;          // al quitar la barra de la página, el texto no se desplaza
    if (barra > 0) raiz.style.paddingRight = barra + "px";
    raiz.classList.add("vz-abierto");
    dlg.showModal();
    medir();
    x.focus({preventScroll: true});
  }

  function cerrar() {
    if (!ahora) return;
    const a = ahora; ahora = null;
    if (dlg.open) dlg.close();
    document.documentElement.classList.remove("vz-abierto");
    document.documentElement.style.paddingRight = a.relleno;
    dlg.replaceChildren();
    if (!a.o.isConnected) return;                          // se ha cambiado de página con la imagen abierta
    a.o.focus({preventScroll: true});
    a.cajas.forEach(([n, y]) => { n.scrollTop = y; });
    scrollTo({left: a.x, top: a.y, behavior: "instant"});
    // si se giró el móvil o cambió la ventana, el texto mide otra cosa: se conserva la altura a la que estaba la figura
    if (innerWidth !== a.ancho) { const d = a.o.getBoundingClientRect().top - a.arriba, b = a.o.closest(".bd"); if (b && propio(b)) b.scrollTop += d; else scrollBy({top: d, behavior: "instant"}); }
  }

  document.addEventListener("click", e => {
    if (e.button || !e.target.closest) return;
    const o = !e.target.closest(".vz") && origen(e.target);
    if (o) { e.preventDefault(); abrir(o); }
  });
  document.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-ampliar]")) { e.preventDefault(); abrir(e.target); }
  });

  // imágenes y esquemas sin el marco del generador: también se amplían, con ratón y con teclado
  function preparar(body) {
    body.querySelectorAll("figure img,figure svg").forEach(n => {
      if (n.closest(".ia,a[href],[data-escudo],[data-portada]") || n.parentElement.closest("svg")) return;
      n.dataset.ampliar = ""; n.tabIndex = 0; n.setAttribute("role", "button");
      n.setAttribute("aria-label", T("Ampliar imagen") + (n.alt ? ": " + n.alt : ""));
    });
  }
  return {abrir, cerrar, preparar};
})();

/* ---------- Medidas del texto ---------- */
// ¿el texto se mueve dentro de su hoja (ordenador) o con la página (móvil)?
const propio = b => getComputedStyle(b).overflowY === "auto" && b.scrollHeight > b.clientHeight + 4;
// borde de arriba del texto que se ve; no depende del menú, que aparece y desaparece al leer
const tope = b => propio(b) ? Math.max(b.getBoundingClientRect().top, 0) : 0;
// línea desde la que se lee: el borde de arriba del texto que se ve, sin lo que tape el menú
function linea(b) {
  const nav = document.querySelector("nav,.nav"), n = nav && +getComputedStyle(nav).opacity > .5 ? nav.getBoundingClientRect() : null;
  const menu = n && n.top <= 0 && n.bottom > 0 && getComputedStyle(nav).pointerEvents !== "none" ? n.bottom : 0;
  return Math.max(tope(b), menu);
}
const suave = q => q && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth" : "instant";

// lleva «dy» píxeles de texto hasta la línea de lectura
function mover(b, dy, anim) {
  const suyo = propio(b), lejos = Math.abs(dy) - innerHeight;
  // en un salto largo solo se anima la última pantalla: si no, tarda segundos en llegar
  if (anim && lejos > innerHeight) { (suyo ? b : window).scrollBy({top: Math.sign(dy) * lejos, behavior: "instant"}); dy -= Math.sign(dy) * lejos; }
  if (!suyo) { scrollBy({top: dy, behavior: suave(anim)}); return; }
  const y = b.scrollTop + dy, fin = Math.max(0, Math.min(b.scrollHeight - b.clientHeight, y));
  b.scrollTo({top: fin, behavior: suave(anim)});
  // al final del texto el título ya no puede subir más: si queda fuera de la pantalla, se mueve la página lo justo
  const queda = linea(b) + (y - fin), falta = queda - innerHeight * .6;
  if (falta > 0) scrollBy({top: falta, behavior: suave(anim)});
}
function ir(el, anim = true) { const b = el.closest(".bd"); if (b) mover(b, el.getBoundingClientRect().top - linea(b) - 12, anim); }

// el índice abre los subtítulos del apartado activo: se reserva el alto del mayor para que la hoja no cambie de tamaño al leer
function fijarIndice(toc) {
  if (movil()) return;
  toc.style.removeProperty("--toc-min");
  const s = [...toc.querySelectorAll("a.s")], vis = s.filter(a => a.classList.contains("vis")), alto = {};
  const antes = toc.style.maxHeight; toc.style.maxHeight = "none";
  s.forEach(a => a.classList.remove("vis"));
  const base = toc.offsetHeight;
  s.forEach(a => a.classList.add("vis"));
  s.forEach(a => { alto[a.dataset.p] = (alto[a.dataset.p] || 0) + a.offsetHeight; });
  s.forEach(a => a.classList.toggle("vis", vis.includes(a)));
  toc.style.maxHeight = antes;
  toc.style.setProperty("--toc-min", `min(${Math.ceil(base + Math.max(0, ...Object.values(alto)))}px, calc(100vh - 100px))`);
}

/* ---------- Seguir leyendo ---------- */
/* Todo lo guardado pasa por Marcas: cuando haya cuentas, basta con cambiar leer() y escribir() para llevarlo al servidor.
   {id: {i: nº de título, s: título en forma de enlace, n: título, f: parte leída hasta el título siguiente (0-1), p: % del documento, t: fecha}} */
const Marcas = {
  K: "historia-lectura",
  leer() { try { return JSON.parse(localStorage.getItem(this.K) || "{}") || {}; } catch (_) { return {}; } },
  escribir(m) { try { localStorage.setItem(this.K, JSON.stringify(m)); } catch (_) {} },
  de(id) { return this.leer()[id] || null; },
  poner(id, d) { const m = this.leer(); if (d) { m[id] = d; historial(id, d); } else delete m[id]; this.escribir(m); },
};
/* Historial de «Lo tuyo»: a diferencia de la marca, no se borra al empezar de nuevo.
   {id: {a: primera lectura, t: última, m: % más lejano, fin: cuándo se llegó al final}}. Llegar al final no prueba que se haya leído:
   sirve para el progreso personal, no para dar experiencia (eso lo decidirá el servidor, puntos 23 y 29) */
const HIST = "historia-historial";
function historial(id, d) {
  try {
    const H = JSON.parse(localStorage.getItem(HIST) || "{}") || {}, h = H[id] || {a: d.t, m: 0};
    h.t = d.t; h.m = Math.max(h.m, d.p); if (d.p >= FIN && !h.fin) h.fin = d.t;
    H[id] = h; localStorage.setItem(HIST, JSON.stringify(H));
  } catch (_) {}
}
const SEGUIR = "historia-lectura-seguir", FIN = 97;
const lema = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
let soltar = null;

function abrir(id, body, {ancla = false} = {}) {
  if (soltar) soltar();
  Visor.preparar(body);
  const toc = document.getElementById("toc"), hs = [...body.querySelectorAll("h2,h3")].filter(h => h.tagName === "H2" || !h.closest(".box"));
  if (!hs.length) return;
  let guardada = Marcas.de(id), tira = null, activo = false, reloj = 0, inicio = null;
  const alturas = () => { const l = tope(body); return hs.map(h => h.getBoundingClientRect().top - l); };
  const final = () => body.getBoundingClientRect().top + (propio(body) ? body.scrollHeight - body.scrollTop : body.offsetHeight) - tope(body);
  const leido = () => {
    if (propio(body)) return body.scrollTop / Math.max(1, body.scrollHeight - body.clientHeight) * 100;
    const r = body.getBoundingClientRect(); return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))) * 100;
  };
  const apuntar = () => {
    if (!activo || !body.isConnected) return;
    const p = leido(), y = alturas(); let i = 0; y.forEach((v, k) => { if (v <= 24) i = k; });
    if (p < .3) return;                                     // sigue al principio: no hay nada que recordar
    const sig = i + 1 < y.length ? y[i + 1] : final(), f = Math.max(0, Math.min(1, -y[i] / Math.max(1, sig - y[i])));
    Marcas.poner(id, {i, s: lema(hs[i].textContent), n: hs[i].textContent.trim(), f: +f.toFixed(4), p: Math.round(Math.min(100, p) * 10) / 10, t: Date.now()});
  };
  const volver = m => {
    let h = hs[m.i]; if (!h || lema(h.textContent) !== m.s) h = hs.find(x => lema(x.textContent) === m.s) || h; if (!h) return;
    const poner = () => { const y = alturas(), k = hs.indexOf(h), sig = k + 1 < y.length ? y[k + 1] : final(); mover(body, y[k] + (sig - y[k]) * m.f, false); };
    poner();
    document.fonts.ready.then(() => { if (body.isConnected && !tocado) poner(); });
  };
  const quitar = () => { if (tira) { tira.remove(); tira = null; } activo = true; };
  let tocado = false; const toca = () => { tocado = true; };
  const mueve = () => {
    if (!body.isConnected) { soltar && soltar(); return; }
    if (tira) {                                             // si se pone a leer por su cuenta, vale la posición nueva
      const y = propio(body) ? body.scrollTop : scrollY; if (inicio === null) inicio = y;
      if (Math.abs(y - inicio) < innerHeight * 2) return;
      quitar();
    }
    clearTimeout(reloj); reloj = setTimeout(apuntar, 350);
  };
  const oculta = () => { if (document.visibilityState === "hidden") apuntar(); };
  const ajustar = () => { if (toc && !toc.hidden && toc.isConnected) fijarIndice(toc); };
  const indice = e => { if (e.target.closest("a[data-i],a[data-k]")) quitar(); };
  addEventListener("scroll", mueve, {passive: true}); body.addEventListener("scroll", mueve, {passive: true});
  addEventListener("pagehide", apuntar); document.addEventListener("visibilitychange", oculta);
  addEventListener("hashchange", apuntar, true); addEventListener("resize", ajustar);
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(e => addEventListener(e, toca, {passive: true}));
  if (toc) toc.addEventListener("click", indice);
  soltar = () => {
    clearTimeout(reloj); soltar = null;
    removeEventListener("scroll", mueve); removeEventListener("pagehide", apuntar); document.removeEventListener("visibilitychange", oculta);
    removeEventListener("hashchange", apuntar, true); removeEventListener("resize", ajustar);
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(e => removeEventListener(e, toca));
  };
  ajustar(); document.fonts.ready.then(ajustar);

  let directo = false; try { directo = sessionStorage.getItem(SEGUIR) === id; sessionStorage.removeItem(SEGUIR); } catch (_) {}
  const util = guardada && guardada.p >= 1 && guardada.p < FIN;
  if (ancla || !util) { activo = true; return; }            // un enlace a un título concreto manda sobre lo guardado
  if (directo) { volver(guardada); activo = true; return; }
  tira = document.createElement("div"); tira.className = "sl"; tira.setAttribute("role", "region"); tira.setAttribute("aria-label", T("Seguir leyendo"));
  tira.innerHTML = '<span class="sl-t"><span>Lo dejaste en</span> <b data-noi18n></b> <span data-noi18n></span></span><button type="button" class="si">Continuar leyendo</button><button type="button">Empezar de nuevo</button>';
  tira.querySelector("b").textContent = `«${guardada.n}»`;
  tira.querySelector("[data-noi18n]:not(b)").textContent = `· ${Math.max(1, Math.round(guardada.p))}\u00a0%`;
  const [si, no] = tira.querySelectorAll("button");
  si.onclick = () => { quitar(); tocado = false; volver(guardada); };
  no.onclick = () => { Marcas.poner(id, null); quitar(); };
  body.parentNode.insertBefore(tira, body);
}

// bloque de la página Progreso
function seguir(byId, cats, esc) {
  const L = Object.entries(Marcas.leer()).filter(([id, m]) => byId[id] && byId[id].s === 2 && m.p >= 1 && m.p < FIN).sort((a, b) => b[1].t - a[1].t).slice(0, 6);
  if (!L.length) return "";
  return `<h2 class="sec">Seguir leyendo</h2><div class="sg">${L.map(([id, m]) => { const x = byId[id], C = cats[x.c], p = Math.max(1, Math.round(m.p));
    return `<a href="#doc-${esc(id)}" data-seguir="${esc(id)}" style="--c:${C.c}"><b>${esc(x.t)}</b><span data-noi18n>${esc(m.n)} · ${p}\u00a0%</span><div class="bar"><i style="width:${p}%;background:${C.c}"></i></div></a>`; }).join("")}</div>`;
}
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("[data-seguir]"); if (a) try { sessionStorage.setItem(SEGUIR, a.dataset.seguir); } catch (_) {} });

window.Visor = Visor;
window.Lector = {abrir, ir, linea, tope, propio, seguir, Marcas};
})();
