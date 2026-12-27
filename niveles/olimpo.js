/* La subida al Olimpo: un escalón por rango (Resumen y «Nivel y rangos» de «Lo tuyo»). La escena en 3D está en olimpo3d.js y solo
   se descarga al acercarse a ella. Aquí están los botones, la ficha y la escalera plana para los dispositivos que no pueden con el 3D.
   Se recorre arrastrando, con el dedo, con las flechas o pulsando un escalón. La cámara sube con el desplazamiento. */
(function () {
"use strict";
const ANCHO = 96, ALTO = 34, PIE = 70, CIMA = 460;   // medidas de un escalón, margen de salida y ancho de la explanada del templo
const N = () => window.Niveles, P = () => N().piezas;
let visto = false;   // la subida animada se enseña entera una vez por visita
const lista = () => { const f = P().fund(); return f ? [...N().RANGOS, f] : N().RANGOS; };
const total = () => N().RANGOS.length;
const centro = i => i < total() ? PIE + (i + .5) * ANCHO : PIE + total() * ANCHO + CIMA / 2;
const alto = i => (total() - i) * ALTO + 260;        // distancia desde lo alto del monte: el escalón 0 es el más bajo
const pct = (xp, r, s) => Math.min(100, Math.max(0, (xp - r.xp) / (s.xp - r.xp) * 100));

const TEMPLO = `<svg class="ol-t" viewBox="0 0 400 250" width="400" height="250" aria-hidden="true"><defs><linearGradient id="olm" x1="0" x2="1"><stop offset="0" stop-color="#CFC3A6"/><stop offset=".35" stop-color="#FFF9EA"/><stop offset="1" stop-color="#BFB08E"/></linearGradient><radialGradient id="olg"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".5" stop-color="#F5C451" stop-opacity=".75"/><stop offset="1" stop-color="#F5C451" stop-opacity="0"/></radialGradient></defs>
<rect x="52" y="104" width="296" height="126" fill="#3A2C16"/><ellipse cx="200" cy="176" rx="150" ry="86" fill="url(#olg)"/>
${[40, 86, 280, 326].map(x => `<g fill="url(#olm)"><rect x="${x - 4}" y="98" width="42" height="9"/><path d="M${x + 3} 107h28l2 115h-32z"/><rect x="${x - 4}" y="221" width="42" height="9"/></g><path d="M${x + 10} 110v110M${x + 17} 110v110M${x + 24} 110v110" stroke="#9C8C68" stroke-width="1.6" opacity=".6"/>`).join("")}
<path d="M22 78h356v20H22z" fill="url(#olm)"/><path d="M200 6L390 78H10z" fill="url(#olm)"/><path d="M200 22L340 72H60z" fill="#6E5A30"/><circle cx="200" cy="54" r="13" fill="#F5C451"/><path d="M200 32v44M178 54h44M185 39l30 30M215 39l-30 30" stroke="#F5C451" stroke-width="2.4"/><path d="M200 0l5 9h-10z" fill="#F5C451"/><path d="M14 230h372v10H14zM2 240h396v10H2z" fill="url(#olm)"/></svg>`;
const montes = (d, c) => `<svg class="ol-x" viewBox="0 0 1600 400" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="${c}"/></svg>`;
const NUBES = [[17, 60, 260], [23, -50, 340], [28, 90, 300], [33, -80, 380], [38, 70, 420], [42, -60, 360], [46, 110, 460], [50, -10, 420], [53, 120, 420]];

let sabe = null;   // ¿puede este navegador con la escena en 3D?
function puede3D() {
  if (sabe !== null) return sabe; if (window.OLIMPO_PLANO || navigator.connection && navigator.connection.saveData) return sabe = false;
  try { const g = document.createElement("canvas").getContext("webgl2", {failIfMajorPerformanceCaveat: !window.OLIMPO_3D}); const i = g && g.getExtension("WEBGL_debug_renderer_info"), quien = g ? String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : ""; sabe = !!g && (!!window.OLIMPO_3D || !/swiftshader|llvmpipe|software|basic render/i.test(quien)); if (g) g.getExtension("WEBGL_lose_context").loseContext(); } catch (_) { sabe = false; } return sabe;
}

function html() {
  const {deCat, escudo} = P(), {xp} = N().Datos.leer(), L = lista(), yo = P().fund() || N().nivelDe(xp), T = total();
  const cima = PIE + T * ANCHO, W = cima + CIMA + 40;
  const escalon = (r, i) => {
    const [, c] = deCat(r), si = r.nivel <= yo.nivel, ac = r.nivel === yo.nivel, sig = r.nivel === yo.nivel + 1, fin = i === T;
    return `<button type="button" class="ol-p${si ? " si" : ""}${ac ? " ac" : ""}${fin ? " fin" : ""}" data-i="${i}" tabindex="-1"${ac ? ' aria-current="step"' : ""} style="--k:${c};left:${fin ? centro(i) - 80 : PIE + i * ANCHO}px;top:${alto(i)}px">${ac ? '<i class="ol-luz"></i><em>Estás aquí</em>' : ""}${escudo(r.nivel, fin ? 118 : ac ? 84 : 66).replace("<img", '<img draggable="false"')}<span class="ol-b"><small data-noi18n>${r.nivel}</small><b${fin ? " data-noi18n" : ""}>${r.nombre}</b>${sig ? `<u aria-hidden="true"><s style="width:${pct(xp, yo, r)}%"></s></u>` : ""}</span></button>`;
  };
  return `<section class="ol" aria-labelledby="olt"><h2 class="ty-h" id="olt">Tu subida al Olimpo</h2>
  <div class="ol-z">${Object.entries(P().CATEG).map(([k, [nom, c]]) => { const G = L.filter(r => r.cat === k), si = G.filter(r => r.nivel <= yo.nivel).length; return `<button type="button" data-a="${G[0].nivel - 1}" style="--k:${c}"${si ? ' class="si"' : ""}><span>${nom}</span><small data-noi18n>${si} / ${G.length}</small></button>`; }).join("")}</div>
  <div class="ol-c"><div class="ol-3" tabindex="0" role="slider" aria-label="Tu subida al Olimpo" aria-orientation="horizontal" aria-valuemin="1" aria-valuemax="${L.length}"></div><div class="ol-s" aria-hidden="true"><div class="ol-e"></div>${montes("M0 400V270L150 190 260 240 420 120 540 200 700 60 800 20 890 80 1010 210 1160 130 1300 230 1450 170 1600 260V400z", "rgba(20,24,52,.55)")}${montes("M0 400V320L120 260 240 310 390 210 520 300 680 230 820 310 980 220 1120 300 1290 240 1440 320 1600 270V400z", "rgba(9,13,30,.6)")}</div>
  <div class="ol-v"><div class="ol-w" style="width:${W}px"><div class="ol-m">${NUBES.map(([i, dy, w]) => `<i class="ol-n" style="left:${PIE + i * ANCHO - w / 2}px;top:${alto(Math.min(i, T)) + dy - 60}px;width:${w}px"></i>`).join("")}
  <div class="ol-r" style="left:${cima + CIMA / 2 - 330}px;top:${alto(T) - 460}px" aria-hidden="true"></div><div class="ol-g" style="left:${cima}px;top:${alto(T)}px;width:${CIMA + 40}px" aria-hidden="true">${TEMPLO}${L.length > T ? "" : "<span>La cima del Olimpo</span>"}</div>
  ${L.map(escalon).join("")}</div></div></div>
  <button type="button" class="ol-f a" data-d="-1" aria-label="Escalón anterior" title="Escalón anterior">‹</button><button type="button" class="ol-f b" data-d="1" aria-label="Escalón siguiente" title="Escalón siguiente">›</button><button type="button" class="ol-yo" hidden>Volver a mi escalón</button><div class="ol-ver"><button type="button" data-ver="monte">Ver el monte entero</button><button type="button" data-ver="cima">Ver la cima</button></div></div>
  <div class="ol-d" aria-live="polite"></div></section>`;
}

function detalle(r) {
  const {deCat, escudo, avance, n} = P(), {xp} = N().Datos.leer(), F = P().fund(), yo = F || N().nivelDe(xp), [cat, c] = deCat(r);
  const t = r.nivel === yo.nivel ? `<b class="ol-ok">Estás aquí</b> · ${avance(xp).texto}` : r.nivel < yo.nivel ? '<b class="ol-ok">Escalón conseguido</b>'
    : `<span>Te faltan</span> <b data-noi18n>${n(r.xp - xp)} XP</b> <span>para llegar a este escalón</span>`;
  return `<div style="--k:${c}">${escudo(r.nivel, 96)}<div><p class="nv-k"><span>Nivel</span> <span data-noi18n>${r.nivel}</span> · <span>${cat}</span></p><h3${r === F ? " data-noi18n" : ""}>${r.nombre}</h3><p class="ol-q"><span data-noi18n>${r === F ? "∞" : n(r.xp)} XP</span></p><p class="nv-f">${t}</p></div></div>`;
}

function activar(app) {
  const O = app.querySelector(".ol"); if (!O) return;
  const $ = s => O.querySelector(s), v = $(".ol-v"), m = $(".ol-m"), cielo = $(".ol-s"), X = [...O.querySelectorAll(".ol-x")], L = lista(), T = total(), quieto = P().quieto();
  const caja = $(".ol-3"); let tres = null, plano = !puede3D();
  const B = [...O.querySelectorAll(".ol-p")], yo = B.findIndex(b => b.classList.contains("ac"));
  let sel = yo, va = 0;
  const pinta = () => {
    if (!plano) return;
    const x = v.scrollLeft + v.clientWidth / 2, i = Math.min(T, Math.max(0, x < PIE + T * ANCHO ? (x - PIE) / ANCHO - .5 : T)), p = i / T;
    m.style.transform = `translate3d(0,${v.clientHeight * (.52 + .14 * p) - alto(i)}px,0)`;
    cielo.style.setProperty("--p", p.toFixed(4)); X.forEach((s, j) => { s.style.transform = `translate3d(${-p * (300 + j * 300)}px,${p * (60 + j * 130)}px,0)`; });
    const z = v.scrollLeft, c = centro(yo); $(".ol-yo").hidden = c > z + 40 && c < z + v.clientWidth - 40;
  };
  const deja = () => { visto = true; para(); };
  const para = () => { if (va) cancelAnimationFrame(va); va = 0; O.classList.remove("sube"); B.forEach(b => b.classList.remove("luego")); };
  const lleva = (i, ms, paso) => {
    if (!plano) return; para(); const a = v.scrollLeft, d = Math.min(v.scrollWidth - v.clientWidth, Math.max(0, centro(i) - v.clientWidth / 2)) - a;
    if (quieto || !ms || Math.abs(d) < 2) { v.scrollLeft = a + d; return pinta(); }
    const t0 = performance.now(), f = t => { if (!O.isConnected) return; const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; v.scrollLeft = a + d * e; pinta(); if (paso) paso(e); va = k < 1 ? requestAnimationFrame(f) : 0; if (k === 1) para(); };
    va = requestAnimationFrame(f);
  };
  const elige = (i, foco) => {
    sel = Math.min(L.length - 1, Math.max(0, i)); caja.setAttribute("aria-valuenow", L[sel].nivel); caja.setAttribute("aria-valuetext", window.i18nT ? window.i18nT(L[sel].nombre) : L[sel].nombre); B.forEach((b, j) => { b.tabIndex = j === sel ? 0 : -1; b.classList.toggle("sel", j === sel); });
    $(".ol-d").innerHTML = detalle(L[sel]); O.querySelector(".a").disabled = !sel; O.querySelector(".b").disabled = sel === L.length - 1; if (foco && plano) B[sel].focus({preventScroll: true});
  };
  const ve = (i, foco) => { visto = true; elige(i, foco); if (tres) return tres.ve(sel); lleva(sel, Math.min(1500, 350 + Math.abs(centro(sel) - v.scrollLeft - v.clientWidth / 2) * .5)); };
  v.addEventListener("scroll", () => { if (!va) pinta(); }, {passive: true});
  // con el ratón se arrastra; con el dedo ya lo hace el navegador
  let de = null, movido = false;
  v.addEventListener("pointerdown", e => { deja(); movido = false; if (e.pointerType === "mouse" && e.button === 0) de = {x: e.clientX, s: v.scrollLeft}; });
  v.addEventListener("pointermove", e => { if (!de) return; if (!(e.buttons & 1)) { de = null; return O.classList.remove("arrastra"); } if (Math.abs(e.clientX - de.x) > 5) { movido = true; O.classList.add("arrastra"); } if (movido) v.scrollLeft = de.s - e.clientX + de.x; });
  ["pointerup", "pointerleave", "pointercancel"].forEach(t => v.addEventListener(t, () => { de = null; O.classList.remove("arrastra"); }));
  v.addEventListener("wheel", deja, {passive: true});
  O.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.i) { if (!movido) ve(+b.dataset.i, true); movido = false; } else if (b.dataset.a) ve(+b.dataset.a); else if (b.dataset.d) ve(sel + +b.dataset.d); else if (b.classList.contains("ol-yo")) ve(yo); else if (b.dataset.ver && tres) { visto = true; tres[b.dataset.ver](); } });
  $(".ol-c").addEventListener("keydown", e => { const i = {ArrowRight: sel + 1, ArrowUp: sel + 1, ArrowLeft: sel - 1, ArrowDown: sel - 1, Home: 0, End: L.length - 1}[e.key]; if (i !== undefined) { e.preventDefault(); ve(i, true); } });
  new ResizeObserver(() => { if (!va) lleva(sel); }).observe(v);
  elige(yo);
  const aplana = () => { plano = true; tres = null; O.classList.remove("tres", "lista"); lleva(sel); };
  O.classList.toggle("tres", !plano);
  if (!plano) {
    const cerca = new IntersectionObserver(async ([x]) => {
      if (!x.isIntersecting) return; cerca.disconnect();
      try {
        const [M] = await Promise.all([import("./olimpo3d.js"), document.fonts.load("700 40px Outfit"), document.fonts.load("600 40px Outfit")]); if (!O.isConnected) return;
        const {xp} = N().Datos.leer(), s = N().RANGOS[yo + 1], c = r => P().deCat(r)[1]; caja.addEventListener("olimpo-roto", aplana);
        const m = await M.crear(caja, {rangos: L.map(r => ({nivel: r.nivel, nombre: r.nombre, cat: r.cat, color: c(r), img: r.escudo || `niveles/escudos/256/${r.nivel}.webp`})), yo, avance: yo + (s ? pct(xp, L[yo], s) / 100 * .99 : 0), quieto, traduce: t => window.i18nT ? window.i18nT(t) : t, alTocar: i => ve(i), alArrastrar: i => { visto = true; if (i !== sel) elige(i); },
          alMover: e => { $(".ol-yo").hidden = e.vuelo || Math.abs(e.f - Math.min(yo, T)) < 1.3 && e.lejos < .5; $("[data-ver=monte]").disabled = e.lejos > .7; }});
        if (!m) return; if (!O.isConnected) return m.fin(); tres = m; O.classList.add("lista"); if (visto || quieto) tres.ya(sel); else tres.subida(() => { visto = true; });
      } catch (e) { console.warn("Olimpo 3D:", e.message); if (O.isConnected) aplana(); }
    }, {rootMargin: "300px"}); cerca.observe($(".ol-c")); return;
  }
  if (visto || quieto || yo < 1) return lleva(yo);
  // la primera vez se sube desde el pie del monte y los escalones se van encendiendo
  v.scrollLeft = 0; pinta(); B.forEach((b, j) => b.classList.toggle("luego", j > 0 && j <= yo)); O.classList.add("sube"); va = -1;
  const ojo = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; ojo.disconnect(); if (va !== -1 || !O.isConnected) return;
    lleva(yo, 1200 + yo * 70, k => { if (k === 1) visto = true; B.forEach((b, j) => { if (j <= Math.round(yo * k)) b.classList.remove("luego"); }); }); B.forEach((b, j) => b.classList.toggle("luego", j > 0 && j <= yo)); O.classList.add("sube"); }, {threshold: .35}); ojo.observe($(".ol-c"));
}
window.Olimpo = {html, activar};
})();
