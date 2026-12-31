/* Tu rango (Resumen y «Nivel y rangos» de «Lo tuyo»): tu moneda en grande, con sus datos al lado, y debajo las 100 en una bandeja.
   Pulsar una, las flechas o el teclado la enseñan en grande; «Volver a mi rango» regresa a la propia. */
(function () {
"use strict";
const N = () => window.Niveles, P = () => N().piezas;
const lista = () => { const f = P().fund(); return f ? [...N().RANGOS, f] : N().RANGOS; };
const mio = () => P().fund() || N().nivelDe(N().Datos.leer().xp);
const noi = r => r.cat === "supremo" ? " data-noi18n" : "";

function html() {
  const yo = mio(), L = lista(), {escudo, deCat} = P();
  return `<section class="ol" aria-labelledby="olt"><h2 class="ty-h" id="olt">Tu rango</h2>
  <div class="ol-c" tabindex="0" role="group" aria-labelledby="olt">
  <div class="ol-u"><div class="ol-m"></div><div class="ol-i"><div class="ol-d" aria-live="polite"></div>
  <div class="ol-b"><button type="button" class="ol-ve">Ver todos los rangos</button><button type="button" class="ol-yo" hidden>Volver a mi rango</button></div></div></div>
  <div class="ol-j"><button type="button" class="ol-f a" data-d="-1" aria-label="Rango anterior" title="Rango anterior">‹</button>
  <ol class="ol-t">${L.map((r, i) => `<li><button type="button" class="ol-p${r.nivel > yo.nivel ? " no" : ""}${r === yo || r.nivel === yo.nivel ? " mia" : ""}" data-i="${i}" tabindex="-1" style="--k:${deCat(r)[1]}">${escudo(r.nivel, 96)}<small data-noi18n>${r.nivel}</small><b${noi(r)}>${r.nombre}</b></button></li>`).join("")}</ol>
  <button type="button" class="ol-f b" data-d="1" aria-label="Rango siguiente" title="Rango siguiente">›</button></div></div>
  <dialog class="ol-v" aria-labelledby="olvt"></dialog></section>`;
}

function detalle(r) {
  const {deCat, avance, n} = P(), {xp} = N().Datos.leer(), yo = mio(), [cat] = deCat(r), es = r.nivel === yo.nivel, F = P().fund(), a = es && avance(xp);
  const t = es ? a.texto : r.nivel < yo.nivel ? '<b class="ol-ok">Rango conseguido</b>' : `<span>Te faltan</span> <b data-noi18n>${n(r.xp - xp)} XP</b> <span>para llegar a este rango</span>`;
  return `<div>${es ? "<em>Tu rango</em>" : ""}<p class="nv-k"><span>Nivel</span> <span data-noi18n>${r.nivel}</span> · <span>${cat}</span></p><h3${noi(r)}>${r.nombre}</h3><p class="ol-q" data-noi18n>${r === F ? "∞" : n(es ? xp : r.xp)} XP</p>${es && r !== F ? a.barra : ""}<p class="nv-f">${t}</p></div>`;
}

/* la ventana con todos: una fila por metal */
function todos() {
  const {CATEG, deCat, escudo, n} = P(), L = lista(), yo = mio(), F = P().fund();
  const fila = (k, nom, c) => { const G = L.filter(r => r.cat === k), si = G.filter(r => r.nivel <= yo.nivel).length;
    return `<section style="--k:${c}"><h3><span>${nom}</span> <small data-noi18n>${si} / ${G.length}</small></h3><ol>${G.map(r => { const ok = r.nivel <= yo.nivel, ac = r.nivel === yo.nivel; return `<li class="${ok ? "si" : "no"}${ac ? " ac" : ""}"><button type="button" data-i="${L.indexOf(r)}"${ac ? ' aria-current="true"' : ""}>${escudo(r.nivel, 112)}${ac ? "<em>Tu rango</em>" : ""}<small><span>Nivel</span> <span data-noi18n>${r.nivel}</span></small><b${noi(r)}>${r.nombre}</b><small class="ol-s" data-noi18n>${ok ? "✓" : n(r.xp) + " XP"}</small></button></li>`; }).join("")}</ol></section>`; };
  return `<header><div><h2 id="olvt">Todos los rangos</h2><p>Pulsa un rango para verlo en grande.</p></div><button type="button" class="ol-x" aria-label="Cerrar" title="Cerrar">×</button></header>
  <div class="ol-w">${Object.entries(CATEG).map(([k, [nom, c]]) => fila(k, nom, c)).join("")}${F ? fila("supremo", ...deCat(F)) : ""}<p class="bsub">Es una clasificación simbólica inspirada en distintas civilizaciones, no una equivalencia real entre cargos. Las insignias son diseños originales de AETERNUM.</p></div>`;
}

function activar(app) {
  const O = app.querySelector(".ol"); if (!O) return;
  const $ = s => O.querySelector(s), c = $(".ol-c"), m = $(".ol-m"), t = $(".ol-t"), V = $(".ol-v"), L = lista(), quieto = P().quieto(), {deCat, escudo} = P(), yo = L.findIndex(r => r.nivel === mio().nivel), B = [...t.querySelectorAll(".ol-p")];
  let sel = -1;
  const centra = suave => { const b = B[sel]; t.scrollTo({left: b.offsetLeft + b.offsetWidth / 2 - t.clientWidth / 2, behavior: suave && !quieto ? "smooth" : "instant"}); };
  // la moneda grande se cambia cuando ya está descargada, para que nunca se vea el hueco
  const pone = async r => {
    const d = document.createElement("div"); d.innerHTML = escudo(r.nivel, 520).replace('loading="lazy"', ""); const i = d.firstElementChild; if (!i) { m.replaceChildren(); return; }
    try { await i.decode(); } catch (_) { /* sin red: se pone igual */ }
    if (L[sel] !== r) return; i.classList.toggle("no", sel > yo); if (!quieto && m.firstChild) i.classList.add("gira"); m.replaceChildren(i);
  };
  const ve = (i, suave = true) => {
    i = Math.min(L.length - 1, Math.max(0, i)); if (i === sel) return; if (B[sel]) { B[sel].classList.remove("ve"); B[sel].removeAttribute("aria-current"); }
    sel = i; const r = L[sel]; O.style.setProperty("--k", deCat(r)[1]); B[sel].classList.add("ve"); B[sel].setAttribute("aria-current", "true");
    $(".ol-d").innerHTML = detalle(r); $(".ol-f.a").disabled = !sel; $(".ol-f.b").disabled = sel === L.length - 1; $(".ol-yo").hidden = sel === yo; pone(r); centra(suave);
  };
  c.addEventListener("keydown", e => { const i = {ArrowRight: sel + 1, ArrowLeft: sel - 1, Home: 0, End: L.length - 1}[e.key]; if (i !== undefined) { e.preventDefault(); ve(i); } });
  const abre = () => { V.innerHTML = todos(); V.showModal(); const a = V.querySelector(".ac"); if (a) a.scrollIntoView({block: "center"}); V.querySelector(".ol-x").focus({preventScroll: true}); };
  V.addEventListener("close", () => { V.innerHTML = ""; $(".ol-ve").focus({preventScroll: true}); });
  O.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; if (V.contains(b)) { V.close(); if (b.dataset.i) ve(+b.dataset.i); }
    else if (b.dataset.i) ve(+b.dataset.i); else if (b.dataset.d) ve(sel + +b.dataset.d); else if (b.classList.contains("ol-yo")) ve(yo); else abre();
  });
  ve(yo, false); let w = t.clientWidth; new ResizeObserver(() => { if (t.clientWidth !== w) { w = t.clientWidth; centra(false); } }).observe(t);
}
window.Olimpo = {html, activar};
})();
