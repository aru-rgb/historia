/* Tu subida: una línea que va escalando, con un escalón por rango (Resumen y «Nivel y rangos» de «Lo tuyo»).
   Se recorre arrastrando, con el dedo, con la rueda, con las flechas o pulsando una insignia. Al moverse solo se desplaza una capa
   ya dibujada, sin 3D ni efectos calculados en marcha: así va fluida en cualquier dispositivo. */
(function () {
"use strict";
const DX = 190, DY = 66, LL = 56, PIE = 150, ARRIBA = 300;   // paso y subida de cada escalón, medio rellano y márgenes
const N = () => window.Niveles, P = () => N().piezas;
let visto = false;   // la subida animada se enseña entera una vez por visita
const lista = () => { const f = P().fund(); return f ? [...N().RANGOS, f] : N().RANGOS; };
const cx = i => PIE + i * DX, cy = (i, L) => ARRIBA + (L - 1 - i) * DY;
const pct = (xp, r, s) => Math.min(100, Math.max(0, (xp - r.xp) / (s.xp - r.xp) * 100));
// de un rellano al siguiente: medio rellano, la cuesta y el otro medio
const curva = (i, L) => { const x = cx(i), y = cy(i, L), a = x + LL, b = x + DX - LL, m = (a + b) / 2; return `H${a}C${m} ${y} ${m} ${y - DY} ${b} ${y - DY}H${x + DX}`; };
const tramo = (i, L) => `M${cx(i)} ${cy(i, L)}${curva(i, L)}`;
const VELO = 230, NL = Math.hypot(DX, DY);   // alto del velo de color bajo la línea; su degradado va perpendicular a la cuesta

function html() {
  const {deCat, escudo} = P(), {xp} = N().Datos.leer(), L = lista(), T = L.length, yo = P().fund() || N().nivelDe(xp), a = L.indexOf(yo), W = cx(T - 1) + PIE, H = cy(0, T) + 340;
  const col = i => deCat(L[i])[1], cat = i => L[i].cat, falta = [], hecho = [], G = [];
  // cada color tiene su velo, y entre dos colores la línea pasa de uno a otro
  [...new Set(L.map(r => r.cat))].forEach(k => { const c = deCat({cat: k})[1], x = cx(0), y = cy(0, T), u = DY / NL, v = DX / NL; G.push(`<linearGradient id="olv-${k}" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${x + u * VELO}" y2="${y + v * VELO}"><stop stop-color="${c}" stop-opacity=".2"/><stop offset=".45" stop-color="${c}" stop-opacity=".06"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`); });
  for (let i = 0; i < T - 1; i++) {
    const d = tramo(i, T), y = cy(i, T); if (i >= a) falta.push(d); if (i > a) continue;
    let c = col(i); if (i < a && cat(i) !== cat(i + 1)) { G.push(`<linearGradient id="olc-${i}"><stop offset=".25" stop-color="${c}"/><stop offset=".75" stop-color="${col(i + 1)}"/></linearGradient>`); c = `url(#olc-${i})`; }
    const va = i === a ? ` pathLength="100" stroke-dasharray="${pct(xp, yo, L[i + 1]).toFixed(1)} 200"` : "";
    hecho.push(`<g data-t="${i}">${`<path class="v"${i === Math.min(a, T - 2) ? ' mask="url(#olk)"' : ""} fill="url(#olv-${cat(i)})" d="${d}V${y + VELO + 60}H${cx(i)}z"/>`}${["h1", "h2", "h3", "h4", "h5", "cu", "br"].map(k => `<path class="${k}"${k === "br" ? ' transform="translate(0 -2)"' : ` stroke="${c}"`} d="${d}"${va}/>`).join("")}</g>`);
  }
  // el velo termina fundido donde acaba lo conseguido
  const fin = Math.min(a, T - 2); G.push(`<linearGradient id="olf"><stop stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="olk" maskUnits="userSpaceOnUse" x="${cx(fin)}" y="${cy(fin, T) - DY}" width="${DX}" height="${VELO + 200}"><rect x="${cx(fin)}" y="${cy(fin, T) - DY}" width="${DX}" height="${VELO + 200}" fill="url(#olf)"/></mask>`);
  // el destello que recorre los últimos tramos hasta tu escalón
  const de = Math.max(0, a - 6), brillo = a ? `<b class="ol-de" style="offset-path:path('M${cx(de)} ${cy(de, T)}${Array.from({length: a - de}, (_, i) => curva(de + i, T)).join("")}');--t:${1.6 + (a - de) * .45}s"></b>` : "";
  const TAM = [92, 95, 98, 102, 106, 110, 114, 119, 125, 132];   // las insignias crecen con la categoría
  const paso = (r, i) => { const si = i <= a, ac = i === a, t = TAM[Object.keys(P().CATEG).indexOf(r.cat)] || 136;
    return `<button type="button" class="ol-p${si ? " si" : ""}${ac ? " ac" : ""}" data-i="${i}" tabindex="-1"${ac ? ' aria-current="step"' : ""} style="--k:${col(i)};left:${cx(i)}px;top:${cy(i, T)}px;--t:${(ac ? t + 24 : t) / 2}px">${ac ? "<i></i>" : ""}${escudo(r.nivel, ac ? t + 24 : t).replace("<img", '<img draggable="false"')}${ac ? "<em>Estás aquí</em>" : ""}<span><small data-noi18n>${r.nivel}</small><b${r.cat === "supremo" ? " data-noi18n" : ""}>${r.nombre}</b></span></button>`; };
  return `<section class="ol" aria-labelledby="olt"><h2 class="ty-h" id="olt">Tu subida al Olimpo</h2>
  <div class="ol-z">${Object.entries(P().CATEG).map(([k, [nom, c]]) => { const G = L.filter(r => r.cat === k), si = G.filter(r => r.nivel <= yo.nivel).length; return `<button type="button" data-a="${L.indexOf(G[0])}" data-k="${k}" style="--k:${c};--v:${si / G.length}"${si ? ' class="si"' : ""}><span>${nom}</span><small data-noi18n>${si} / ${G.length}</small></button>`; }).join("")}</div>
  <div class="ol-c"><div class="ol-g"></div><div class="ol-g"></div><div class="ol-m" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" aria-hidden="true"><defs>${G.join("")}</defs><g class="ol-l0"><path d="${falta.join("")}"/><path d="${falta.join("")}"/></g><g class="ol-l1">${hecho.join("")}</g></svg>${brillo}${L.map(paso).join("")}</div>
  <button type="button" class="ol-f a" data-d="-1" aria-label="Escalón anterior" title="Escalón anterior">‹</button><button type="button" class="ol-f b" data-d="1" aria-label="Escalón siguiente" title="Escalón siguiente">›</button><button type="button" class="ol-yo" hidden>Volver a mi escalón</button></div>
  <div class="ol-d" aria-live="polite"></div></section>`;
}

function detalle(r) {
  const {deCat, escudo, avance, n} = P(), {xp} = N().Datos.leer(), F = P().fund(), yo = F || N().nivelDe(xp), [cat, c] = deCat(r);
  const t = r.nivel === yo.nivel ? `<b class="ol-ok">Estás aquí</b> · ${avance(xp).texto}` : r.nivel < yo.nivel ? '<b class="ol-ok">Escalón conseguido</b>'
    : `<span>Te faltan</span> <b data-noi18n>${n(r.xp - xp)} XP</b> <span>para llegar a este escalón</span>`;
  return `<div style="--k:${c}">${escudo(r.nivel, 128)}<div><p class="nv-k"><span>Nivel</span> <span data-noi18n>${r.nivel}</span> · <span>${cat}</span></p><h3${r === F ? " data-noi18n" : ""}>${r.nombre}</h3><p class="ol-q"><span data-noi18n>${r === F ? "∞" : n(r.xp)} XP</span></p><p class="nv-f">${t}</p></div></div>`;
}

function activar(app) {
  const O = app.querySelector(".ol"); if (!O) return;
  const $ = s => O.querySelector(s), c = $(".ol-c"), m = $(".ol-m"), L = lista(), T = L.length, quieto = P().quieto(), todo = !!O.closest(".ty-todo");
  const B = [...O.querySelectorAll(".ol-p")], Z = [...O.querySelectorAll(".ol-z button")], tramos = [...O.querySelectorAll("[data-t]")], yo = B.findIndex(b => b.classList.contains("ac")), G = [...O.querySelectorAll(".ol-g")]; let luz = 0, cual = "";
  let sel = yo, f = yo, meta = yo, va = 0, antes = 0, viaje = null, w = 0, h = 0;   // f: escalón (con decimales) que está en el centro
  const tope = x => Math.min(T - 1, Math.max(0, x));
  // en los extremos la vista se adelanta un poco para no dejar media pantalla vacía
  const suave = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const pinta = () => {
    const g = f + Math.max(0, w / 2 - 190) / DX * suave(1 - f / 8) - Math.max(0, w / 2 - 290) / DX * suave((f - T + 9) / 8), y = h * (w < 700 ? .42 : .56) + cy(f, T) - cy(g, T);
    m.style.transform = `translate3d(${(w / 2 - cx(g)).toFixed(2)}px,${(Math.min(h - 120, Math.max(215, y)) - cy(f, T)).toFixed(2)}px,0)`; $(".ol-yo").hidden = Math.abs(f - yo) * DX < w / 2 - 60;
  };
  const para = () => { if (viaje) { viaje = null; enciende(T); } };
  const enciende = i => { B.forEach((b, j) => b.classList.toggle("luego", j > i && j <= yo)); tramos.forEach((t, j) => t.classList.toggle("luego", j >= i)); };
  const tic = t => {
    va = 0; if (!O.isConnected) return; const dt = Math.min(.05, (t - antes) / 1000 || .016); antes = t;
    if (viaje) { viaje.t0 = viaje.t0 || t; const k = Math.min(1, (t - viaje.t0) / viaje.ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, i = Math.floor(yo * e + 1e-6); f = yo * e; if (i !== viaje.i) enciende(viaje.i = i); if (k === 1) { f = meta = yo; para(); visto = true; } }
    else { f += (meta - f) * (1 - Math.exp(-dt * 10)); if (Math.abs(meta - f) < .002) f = meta; }
    pinta(); if (viaje || f !== meta) va = requestAnimationFrame(tic);
  };
  const anda = () => { if (!va) { antes = 0; va = requestAnimationFrame(tic); } };
  // al cambiar de color se funde la luz del fondo, y en pantallas estrechas su nombre queda a la vista
  const tinta = r => { if (r.cat === cual) return; cual = r.cat; luz ^= 1; G[luz].style.setProperty("--k", P().deCat(r)[1]); G.forEach((g, i) => g.classList.toggle("ve", i === luz)); let on = null; Z.forEach(b => { if (b.classList.toggle("on", b.dataset.k === cual)) on = b; }); if (on) { const z = on.parentNode; z.scrollTo({left: on.offsetLeft - (z.clientWidth - on.offsetWidth) / 2, behavior: quieto ? "auto" : "smooth"}); } };
  const elige = (i, foco) => {
    sel = tope(i); B.forEach((b, j) => { b.tabIndex = j === sel ? 0 : -1; b.classList.toggle("sel", j === sel); }); tinta(L[sel]);
    $(".ol-d").innerHTML = detalle(L[sel]); $(".a").disabled = !sel; $(".b").disabled = sel === T - 1; if (foco) B[sel].focus({preventScroll: true});
  };
  const lleva = x => { para(); visto = true; meta = tope(x); if (quieto) { f = meta; pinta(); } else anda(); };
  const ve = (i, foco) => { elige(i, foco); lleva(sel); };
  const mueve = x => { lleva(x); const i = Math.round(meta); if (i !== sel) elige(i); };
  // arrastrar, con ratón o con el dedo: la línea sigue a la mano y al soltar conserva el impulso y se para en un escalón
  let de = null, movido = false, dedo = null;
  c.addEventListener("pointerdown", e => { if (e.button || e.target.closest(".ol-f,.ol-yo")) return; movido = false; de = {x: e.clientX, f, id: e.pointerId, u: e.clientX, t: e.timeStamp, v: 0}; });
  c.addEventListener("pointermove", e => {
    if (!de || e.pointerId !== de.id) return; if (!movido && Math.abs(e.clientX - de.x) > 6) { movido = true; c.setPointerCapture(de.id); O.classList.add("arrastra"); } if (!movido) return;
    const dt = e.timeStamp - de.t; if (dt > 0) de.v = .6 * de.v + .4 * (de.u - e.clientX) / dt; de.u = e.clientX; de.t = e.timeStamp; mueve(de.f + (de.x - e.clientX) / DX); f = meta;
  });
  const suelta = e => { if (!de || e.pointerId !== de.id) return; if (movido) { const v = e.timeStamp - de.t > 90 ? 0 : de.v; mueve(Math.round(tope(f + v * 260 / DX))); O.classList.remove("arrastra"); } de = null; };
  c.addEventListener("pointerup", suelta); c.addEventListener("pointercancel", suelta);
  // con la rueda se sube por la línea solo en «Nivel y rangos»; en los extremos la página sigue su camino
  c.addEventListener("wheel", e => { if (e.ctrlKey) return; const lado = Math.abs(e.deltaX) > Math.abs(e.deltaY); if (!lado && !todo) return; const d = (lado ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1); if (d < 0 ? meta <= 0 : meta >= T - 1) return; e.preventDefault(); mueve(meta + d / 150); clearTimeout(dedo); dedo = setTimeout(() => { if (O.isConnected) mueve(Math.round(meta)); }, 180); }, {passive: false});
  O.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.i) { if (!movido) ve(+b.dataset.i, true); movido = false; } else if (b.dataset.a) ve(+b.dataset.a); else if (b.dataset.d) ve(sel + +b.dataset.d); else if (b.classList.contains("ol-yo")) ve(yo); });
  c.addEventListener("keydown", e => { const i = {ArrowRight: sel + 1, ArrowUp: sel + 1, ArrowLeft: sel - 1, ArrowDown: sel - 1, Home: 0, End: T - 1}[e.key]; if (i !== undefined) { e.preventDefault(); ve(i, true); } });
  new ResizeObserver(() => { w = c.clientWidth; h = c.clientHeight; pinta(); }).observe(c);
  elige(yo); w = c.clientWidth; h = c.clientHeight;
  if (visto || quieto || yo < 1) return pinta();
  // la primera vez se sube desde abajo y la línea se va encendiendo
  f = 0; meta = 0; enciende(0); pinta(); const ojo = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; ojo.disconnect(); if (visto || !O.isConnected) return enciende(T); viaje = {ms: 900 + yo * 55, i: 0}; anda(); }, {threshold: .35}); ojo.observe(c);
}
window.Olimpo = {html, activar};
})();
