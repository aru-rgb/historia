/* Tu rango, en grande sobre una línea que sube (Resumen y «Nivel y rangos» de «Lo tuyo»).
   En el centro va la insignia del rango; la línea pasa por detrás, encendida hasta tu experiencia, y a los lados asoman el anterior y el
   siguiente. Los demás se ven aparte, en una ventana con todos. La línea está quieta y son las insignias las que se deslizan por ella:
   al moverse solo cambian posiciones de capas ya dibujadas. */
(function () {
"use strict";
const N = () => window.Niveles, P = () => N().piezas;
const lista = () => { const f = P().fund(); return f ? [...N().RANGOS, f] : N().RANGOS; };
const mio = () => P().fund() || N().nivelDe(N().Datos.leer().xp);
const noi = r => r.cat === "supremo" ? " data-noi18n" : "";
let visto = false;   // la entrada animada se enseña una vez por visita

function html() {
  return `<section class="ol" aria-labelledby="olt"><h2 class="ty-h" id="olt">Tu rango</h2>
  <div class="ol-c" tabindex="0" role="group" aria-labelledby="olt"><div class="ol-g"></div><div class="ol-g"></div><div class="ol-l"></div><div class="ol-r"><div class="ol-l"></div></div><b class="ol-h" data-noi18n></b><div class="ol-m"></div>
  <div class="ol-d" aria-live="polite"></div>
  <button type="button" class="ol-f a" data-d="-1" aria-label="Rango anterior" title="Rango anterior">‹</button><button type="button" class="ol-f b" data-d="1" aria-label="Rango siguiente" title="Rango siguiente">›</button>
  <div class="ol-b"><button type="button" class="ol-yo" hidden>Volver a mi rango</button><button type="button" class="ol-ve">Ver todos los rangos</button></div></div>
  <dialog class="ol-v" aria-labelledby="olvt"></dialog></section>`;
}

function detalle(r) {
  const {deCat, avance, n} = P(), {xp} = N().Datos.leer(), yo = mio(), [cat, c] = deCat(r), es = r.nivel === yo.nivel, F = P().fund();
  const t = es ? avance(xp).texto : r.nivel < yo.nivel ? '<b class="ol-ok">Rango conseguido</b>' : `<span>Te faltan</span> <b data-noi18n>${n(r.xp - xp)} XP</b> <span>para llegar a este rango</span>`;
  return `<div style="--k:${c}">${es ? "<em>Tu rango</em>" : ""}<p class="nv-k"><span>Nivel</span> <span data-noi18n>${r.nivel}</span> · <span>${cat}</span></p><h3${noi(r)}>${r.nombre}</h3><p class="ol-q" data-noi18n>${r === F ? "∞" : n(es ? xp : r.xp)} XP</p><p class="nv-f">${t}</p></div>`;
}

/* la ventana con todos: una fila por color, unidas por la misma línea */
function todos() {
  const {CATEG, deCat, escudo, n} = P(), L = lista(), yo = mio(), F = P().fund();
  const fila = (k, nom, c) => { const G = L.filter(r => r.cat === k), si = G.filter(r => r.nivel <= yo.nivel).length;
    return `<section style="--k:${c}"><h3><span>${nom}</span> <small data-noi18n>${si} / ${G.length}</small></h3><ol>${G.map(r => { const ok = r.nivel <= yo.nivel, ac = r.nivel === yo.nivel; return `<li class="${ok ? "si" : "no"}${ac ? " ac" : ""}"><button type="button" data-i="${L.indexOf(r)}"${ac ? ' aria-current="true"' : ""}>${escudo(r.nivel, 96)}${ac ? "<em>Tu rango</em>" : ""}<small><span>Nivel</span> <span data-noi18n>${r.nivel}</span></small><b${noi(r)}>${r.nombre}</b><span data-noi18n>${r === F ? "∞" : n(r.xp)} XP</span>${ac ? "" : `<i class="ol-s">${ok ? "Conseguido" : "Pendiente"}</i>`}</button></li>`; }).join("")}</ol></section>`; };
  return `<header><div><h2 id="olvt">Todos los rangos</h2><p>Pulsa un rango para verlo en grande.</p></div><button type="button" class="ol-x" aria-label="Cerrar" title="Cerrar">×</button></header>
  <div class="ol-w">${Object.entries(CATEG).map(([k, [nom, c]]) => fila(k, nom, c)).join("")}${F ? fila("supremo", ...deCat(F)) : ""}<p class="bsub">Es una clasificación simbólica inspirada en distintas civilizaciones, no una equivalencia real entre cargos. Las insignias son diseños originales de AETERNUM.</p></div>`;
}

function activar(app) {
  const O = app.querySelector(".ol"); if (!O) return;
  const $ = s => O.querySelector(s), c = $(".ol-c"), m = $(".ol-m"), R = $(".ol-r"), RL = R.firstElementChild, H = $(".ol-h"), V = $(".ol-v"), L = lista(), T = L.length, quieto = P().quieto(), {deCat, escudo} = P();
  const {xp} = N().Datos.leer(), yo = L.findIndex(r => r.nivel === mio().nivel), sig = L[yo + 1], pr = sig ? Math.min(1, Math.max(0, (xp - L[yo].xp) / (sig.xp - L[yo].xp))) : 1;
  const G = [...O.querySelectorAll(".ol-g")], B = new Map(); let luz = 0, cual = "";
  let sel = yo, f = yo, meta = yo, va = 0, antes = 0, w = 0, h = 0, D = 1, t = 1, r0 = .3, xc = 0, yc = 0, C = 1, K = 1, entra = 1;   // f: rango (con decimales) que está en el centro
  const tope = x => Math.min(T - 1, Math.max(0, x)), X = d => xc + d * D, Y = d => yc - C * (Math.exp(K * d) - 1);
  const esc = d => { d = Math.min(1, Math.abs(d)); d = d * d * (3 - 2 * d); return 1 + (r0 - 1) * d; };

  // la línea se dibuja una sola vez para cada tamaño de pantalla: apagada debajo y encendida encima
  const mide = () => {
    w = c.clientWidth; h = c.clientHeight; if (!w) return; const movil = w < 700, pie = movil ? 264 : 268;
    t = Math.round(Math.max(150, Math.min(420, w * .62, h - pie - 44))); r0 = movil ? .28 : Math.min(.36, 116 / t); D = movil ? w * .385 : Math.min(w * .3, 470); xc = w / 2; yc = Math.round(Math.max(22, (h - t - pie) * (movil ? 1 : .6)) + t / 2);
    // la cuesta es la mayor con la que el siguiente rango cabe entero arriba
    const sube = Math.min(t * (movil ? .7 : .46), yc - r0 * t / 2 - 14), baja = Math.min(movil ? 66 : t * .3, sube * .8); K = Math.log(sube / baja); C = baja / (1 - 1 / (sube / baja));
    let d = ""; for (let x = -40; x <= w + 40; x += 12) d += `${d ? "L" : "M"}${x} ${Y((x - xc) / D).toFixed(2)}`;
    const svg = x => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true">${x}</svg>`, p = k => `<path class="${k}" d="${d}"/>`;
    O.querySelector(".ol-c>.ol-l").innerHTML = svg(`<defs><linearGradient id="ola"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".15"/></linearGradient><mask id="olm" x="0" y="0" maskUnits="userSpaceOnUse" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#ola)"/></mask></defs><g mask="url(#olm)">${p("z1") + p("z2") + p("z3")}</g>`);
    RL.innerHTML = svg(`<defs><linearGradient id="olb"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff"/></linearGradient><mask id="oln" x="0" y="0" maskUnits="userSpaceOnUse" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#olb)"/></mask><filter id="olh" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-60" y="-60" width="${w + 120}" height="${h + 120}"><feGaussianBlur stdDeviation="13"/></filter></defs><g mask="url(#oln)"><path class="h1" filter="url(#olh)" d="${d}"/>${["h2", "cu", "so", "br"].map(p).join("")}</g>`) + `<b class="ol-de" style="offset-path:path('${d}')"></b>`;
    O.style.setProperty("--t", t + "px"); O.style.setProperty("--y", yc + t / 2 + "px"); B.forEach(b => b.remove()); B.clear(); pinta();
  };
  // hasta dónde llega la luz: del borde de tu insignia al borde de la siguiente, según tu experiencia
  const punta = () => {
    const d = yo - f; if (!sig) return w; let a = d, b = d + 1; const fuera = (u, q) => Math.hypot(X(u) - X(q), Y(u) - Y(q)) > t / 2 * esc(q) * .99;
    while (a < d + 1 && !fuera(a, d)) a += .01; while (b > a && !fuera(b, d + 1)) b -= .01; return X(a + (b - a) * pr);
  };
  const pone = i => { const r = L[i], b = document.createElement("button"); b.type = "button"; b.className = "ol-p" + (i > yo ? " no" : ""); b.tabIndex = -1; b.dataset.i = i; b.style.setProperty("--k", deCat(r)[1]); b.innerHTML = `<i></i>${escudo(r.nivel, 512).replace("<img", '<img draggable="false"').replace('loading="lazy"', "")}<span><small><span>Nivel</span> <span data-noi18n>${r.nivel}</span></small><b${noi(r)}>${r.nombre}</b></span>`; m.append(b); B.set(i, b); return b; };
  const pinta = () => {
    if (!w) return;
    for (const [i, b] of B) if (Math.abs(i - f) > 2.4) { b.remove(); B.delete(i); }
    for (let i = Math.max(0, Math.ceil(f - 2)); i <= Math.min(T - 1, Math.floor(f + 2)); i++) {
      const b = B.get(i) || pone(i), d = i - f, a = Math.abs(d), s = esc(d) * (a < .5 ? .86 + .14 * entra : 1);
      b.style.transform = `translate3d(${X(d).toFixed(2)}px,${Y(d).toFixed(2)}px,0) scale(${s.toFixed(4)})`; b.style.opacity = (a > 1 ? Math.max(0, 1 - (a - 1) * 1.8) : 1) * (a < .5 ? Math.min(1, entra * 1.6) : entra); b.style.zIndex = a < .5 ? 2 : 1; b.style.setProperty("--e", (1 / s).toFixed(4)); b.style.setProperty("--l", Math.min(1, Math.max(0, a * 2.5 - 1.5)) * entra);
    }
    const x = Math.min(w, Math.max(-60, punta())), z = -60 + (x + 60) * entra; R.style.transform = `translate3d(${(z - w).toFixed(2)}px,0,0)`; RL.style.transform = `translate3d(${(w - z).toFixed(2)}px,0,0)`;
    H.style.transform = `translate3d(${z.toFixed(2)}px,${Y((z - xc) / D).toFixed(2)}px,0)`; H.style.opacity = sig && z > 0 && z < w ? 1 : 0;
  };
  const tic = q => {
    va = 0; if (!O.isConnected) return; const dt = Math.min(.05, (q - antes) / 1000 || .016); antes = q;
    if (entra < 1) entra = 1 - Math.max(0, 1 - entra - dt * Math.max(.05, 1 - entra) * 2.6 - .0004); f += (meta - f) * (1 - Math.exp(-dt * 9)); if (Math.abs(meta - f) < .001) f = meta;
    pinta(); if (f !== meta || entra < 1) va = requestAnimationFrame(tic); else visto = true;
  };
  const anda = () => { if (!va) { antes = 0; va = requestAnimationFrame(tic); } };
  const elige = i => {
    sel = tope(i); const r = L[sel], k = deCat(r)[1]; $(".ol-d").innerHTML = detalle(r); $(".a").disabled = !sel; $(".b").disabled = sel === T - 1; $(".ol-yo").hidden = sel === yo; O.classList.toggle("yo", sel === yo);
    if (k !== cual) { cual = k; luz ^= 1; G[luz].style.setProperty("--k", k); G.forEach((g, i) => g.classList.toggle("ve", i === luz)); O.style.setProperty("--k", k); }
  };
  const ve = i => { elige(i); entra = Math.max(entra, .999); meta = sel; if (quieto) { f = meta; return pinta(); } if (Math.abs(meta - f) > 2) f = meta - Math.sign(meta - f) * 2; anda(); };   // si está lejos, llega desde dos rangos antes

  // arrastrar, con ratón o con el dedo, pasa de un rango a otro
  let de = null, movido = false;
  c.addEventListener("pointerdown", e => { movido = false; if (e.button || e.target.closest(".ol-f,.ol-b")) return; de = {x: e.clientX, f, id: e.pointerId}; });
  c.addEventListener("pointermove", e => { if (!de || e.pointerId !== de.id) return; const x = de.x - e.clientX; if (!movido && Math.abs(x) > 8) { movido = true; c.setPointerCapture(de.id); O.classList.add("arrastra"); } if (movido) { entra = 1; f = meta = tope(de.f + x / D); const i = Math.round(f); if (i !== sel) elige(i); pinta(); } });
  const suelta = e => { if (!de || e.pointerId !== de.id) return; const x = (de.x - e.clientX) / D, i = Math.round(de.f); de = null; O.classList.remove("arrastra"); if (movido) ve(Math.abs(x) > .12 && Math.round(i + x) === i ? i + Math.sign(x) : Math.round(i + x)); };
  c.addEventListener("pointerup", suelta); c.addEventListener("pointercancel", suelta);
  c.addEventListener("keydown", e => { const i = {ArrowRight: sel + 1, ArrowLeft: sel - 1, Home: 0, End: T - 1}[e.key]; if (i !== undefined) { e.preventDefault(); ve(i); } });
  const abre = () => { V.innerHTML = todos(); V.showModal(); const a = V.querySelector(".ac"); if (a) a.scrollIntoView({block: "center"}); V.querySelector(".ol-x").focus({preventScroll: true}); };
  V.addEventListener("close", () => { V.innerHTML = ""; $(".ol-ve").focus({preventScroll: true}); });
  O.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; if (V.contains(b)) { V.close(); if (b.dataset.i) ve(+b.dataset.i); }
    else if (b.dataset.i) { if (!movido) ve(+b.dataset.i); } else if (b.dataset.d) ve(sel + +b.dataset.d); else if (b.classList.contains("ol-yo")) ve(yo); else abre();
  });
  H.textContent = sig ? Math.floor(pr * 100) + " %" : ""; elige(yo); if (!visto && !quieto) entra = 0;
  new ResizeObserver(() => { if (c.clientWidth !== w || c.clientHeight !== h) mide(); }).observe(c); mide();
  if (entra < 1) { const ojo = new IntersectionObserver(([x]) => { if (x.isIntersecting) { ojo.disconnect(); anda(); } }, {threshold: .3}); ojo.observe(c); }
}
window.Olimpo = {html, activar};
})();
