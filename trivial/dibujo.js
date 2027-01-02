/* «Trivial histórico»: todo lo que se dibuja (iconos, tablero, fichas, insignias y dado). SVG hecho aquí, con los emblemas dorados de las enciclopedias (trivial/emblemas/, copias de 256 px; el águila y el ancla salen de herramientas/trivial/relieve.py).
   Sin filtros SVG a propósito: con ellos, cada movimiento de una ficha obligaba a repintar el tablero entero. */
(function () {
"use strict";
const {CATEGORIAS, CASILLAS} = window.Trivial;
const trazo = (d, w = 1.9) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const lleno = d => `<path d="${d}" fill="currentColor"/>`, hueco = (d, w = 1.2) => `<path class="h" d="${d}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; // «h»: detalles, del color del fondo
/* dibujos de 24 × 24 */
const ESPADAS = trazo("M4 3.5L15.2 16.2M20 3.5L8.8 16.2", 2.6) + trazo("M12.6 18.4L17.4 13.9M11.4 18.4L6.6 13.9", 2) + trazo("M16 17L19.4 20.8M8 17L4.6 20.8", 2.4);
const CORONA = lleno("M4 18.2L2.6 8.4l5 3.9L12 5.2l4.4 7.1 5-3.9L20 18.2z") + lleno("M4 19.6h16v2H4z") + '<g fill="currentColor"><circle cx="2.6" cy="7" r="1.5"/><circle cx="12" cy="3.6" r="1.6"/><circle cx="21.4" cy="7" r="1.5"/></g>' + hueco("M12 13.4v2.2M7.8 15v.6M16.2 15v.6", 1.6);
const ANFORA = lleno("M9 2h6v1.9h-1v2.7c2.9 1.2 4.3 3.6 4.3 6.2 0 3.9-2.9 6.4-4.5 7.9V22h-3.6v-1.3c-1.6-1.5-4.5-4-4.5-7.9 0-2.6 1.4-5 4.3-6.2V3.9H9z") + trazo("M9.3 4.6C5.4 4.2 3.9 7.2 5.8 9.9M14.7 4.6c3.9-.4 5.4 2.6 3.5 5.3", 1.5) + hueco("M6.6 11.2h10.8M6.8 14.6h10.4M8 12.9l1.3.9 1.3-.9 1.4.9 1.4-.9 1.3.9 1.3-.9", 1);
const ICONO = {
  militar: ESPADAS, politica: CORONA, sociedad: ANFORA,
  arquitectura: lleno("M4.5 2.5h15v2.6h-15zM6.3 6h11.4l-1.4 2.5H7.7zM8.2 9.3h7.6v9.2H8.2zM6.6 19.2h10.8v1.3H6.6zM4.8 21.2h14.4v1.6H4.8z") + hueco("M10.1 10v7.8M12 10v7.8M13.9 10v7.8", 1),
  economia: '<g fill="currentColor"><ellipse cx="9" cy="6" rx="6.5" ry="2.8"/><path d="M2.5 8.2c1.2 1.5 3.6 2.2 6.5 2.2s5.3-.7 6.5-2.2v1.9c-1 1.7-3.5 2.5-6.5 2.5s-5.5-.8-6.5-2.5zM2.5 13c1.2 1.5 3.6 2.2 6.5 2.2v2.2c-3 0-5.5-.8-6.5-2.5z"/><ellipse cx="15.5" cy="14.6" rx="6" ry="2.6"/><path d="M9.5 16.9c1.1 1.3 3.3 2 6 2s4.9-.7 6-2v2.2c-1 1.5-3.2 2.3-6 2.3s-5-.8-6-2.3z"/></g>',
  religion: lleno("M14.2 1.5L4.8 13.4h5.6L8.2 22.5 19.4 9.8h-6.3z"),
  ciencia: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="14" r="8.4" stroke-width="2"/><path d="M9.2 5.4L12 1.9l2.8 3.5" stroke-width="1.7"/><circle cx="12" cy="16.2" r="3.6" stroke-width="1.4"/><path d="M12 14L16.6 9.4" stroke-width="2"/><path d="M5.8 14h1.5M16.8 14h1.4M7.7 9.7l1 1" stroke-width="1.4"/></g><circle cx="12" cy="14" r="1.5" fill="currentColor"/>',
};
const FICHA = {
  escudo: {n: "Escudo romano", d: lleno("M6.3 1.8h11.4c1 0 1.6.6 1.6 1.6v17.2c0 1-.6 1.6-1.6 1.6H6.3c-1 0-1.6-.6-1.6-1.6V3.4c0-1 .6-1.6 1.6-1.6z") + hueco("M12 4v4M12 16v4M7 12h1.6M15.4 12H17M10.2 6.3L7.3 4.6M13.8 6.3l2.9-1.7M10.2 17.7l-2.9 1.7M13.8 17.7l2.9 1.7", 1.3) + '<circle class="h" cx="12" cy="12" r="3.2" fill="none" stroke-width="1.5"/>'},
  espadas: {n: "Espadas cruzadas", d: ESPADAS},
  corona: {n: "Corona medieval", d: CORONA},
  templo: {n: "Templo griego", d: lleno("M12 1.8L22 7.4v1.8H2V7.4zM4 10.2h2.8v8H4zM8.4 10.2h2.7v8H8.4zM12.9 10.2h2.7v8h-2.7zM17.2 10.2H20v8h-2.8zM3 19h18v1.5H3zM1.8 21.2h20.4v1.6H1.8z") + hueco("M8.5 7.4h7L12 5.2z", .9)},
  aguila: {n: "Águila imperial", d: lleno("M10.6 7.7C8.4 4.2 5 2.7 1 3c.3 1.8 1.1 3 2.3 3.8-.6.1-1.2 0-1.7-.1.5 1.7 1.6 2.8 3.1 3.3-.6.2-1.2.3-1.8.2.8 1.6 2.1 2.4 3.8 2.6-.4.4-.9.6-1.5.7 1.7 1.1 3.7 1.1 5.2.1L8.2 19.7l2.4-.5L12 22.5l1.4-3.3 2.4.5-2.2-6.1c1.5 1 3.5 1 5.2-.1-.6-.1-1.1-.3-1.5-.7 1.7-.2 3-1 3.8-2.6-.6.1-1.2 0-1.8-.2 1.5-.5 2.6-1.6 3.1-3.3-.5.1-1.1.2-1.7.1C21.9 6 22.7 4.8 23 3c-4-.3-7.4 1.2-9.6 4.7l.3-2c.2-1.7-.6-3-2-3.2-1.1-.1-2 .5-2.4 1.5L8 4.9l1.5.6z") + hueco("M10.8 10.5l1.2.8 1.2-.8M10.8 13l1.2.8 1.2-.8", .9)},
  ancla: {n: "Ancla naval", d: '<circle cx="12" cy="4.3" r="2.3" fill="none" stroke="currentColor" stroke-width="1.9"/>' + trazo("M12 6.8V21M7.5 9.8h9M3.8 13.8c.5 4.3 3.8 7.2 8.2 7.2s7.7-2.9 8.2-7.2", 2.2) + lleno("M1.7 16.3L3.8 11l4 4zM22.3 16.3L20.2 11l-4 4z")},
  anfora: {n: "Ánfora", d: ANFORA},
  caballo: {n: "Caballo de guerra", d: lleno("M7.2 21.8h11.6c.8-5.6.3-9.3-1-12C16.5 7 14.7 5 12.7 4.2L12.3 1.5 9.9 3.9C7.4 5.1 5.6 7.6 3.6 11.3c-.8 1.5.1 3 1.7 3 1.1 0 1.8-.6 2.7-1.2.9-.6 1.9-.5 3-.7-.4 3-4.5 4.3-3.8 9.4z") + hueco("M10 4.8l1.2 3.4-4.5 4.3M11.2 8.2c2.4 1 3.8 3.3 4.2 6.3", 1) + '<circle class="h" cx="8.6" cy="8.5" r=".5" stroke-width="1"/>'},
};
/* color de cada jugador: lejos de los siete de las categorías */
const COLOR = [["#F4EAD2", "#1A2334"], ["#8FD3FF", "#0D2438"], ["#FFA9CD", "#3A1024"], ["#D3EE6A", "#26310A"], ["#171D29", "#F4EAD2"], ["#FFB938", "#3A2400"]];

const dibujo = (d, s, fondo) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" style="--h:${fondo}">${d}</svg>`;
let ENC = {};
const color = c => ENC[c].c, nombre = c => ENC[c].tab;
const icono = (c, s = 20) => dibujo(ICONO[c], s, color(c));
/* emblemas dorados: el de cada categoría, el de cada ficha y los siete que adornan el tablero */
const EMBLEMA = {militar: "batallas", politica: "sucesion", arquitectura: "enc-arquitectura", economia: "eco-moneda", religion: "rel-dioses", ciencia: "cie-navegacion", sociedad: "logistica"};
const EMFICHA = {escudo: "ejercitos", espadas: "batallas", corona: "sucesion", templo: "instituciones", aguila: "aguila", ancla: "ancla", anfora: "logistica", caballo: "caballeria"};
const ADORNO = ["rel-heroes", "gr-en-que-se-creia", "navales", "soc-musica", "rel-creencias", "geopolitica", "gr-que-se-construia"];
const ruta = e => `trivial/emblemas/${e}.webp`, emblema = c => ruta(EMBLEMA[c]);
const img = (e, x, y, s, mas = "") => `<image href="${ruta(e)}" x="${(x - s / 2).toFixed(1)}" y="${(y - s / 2).toFixed(1)}" width="${s}" height="${s}"${mas}/>`;
let nid = 0;
const grad = id => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4E2B6"/><stop offset=".35" stop-color="#CDA258"/><stop offset=".7" stop-color="#9A7238"/><stop offset="1" stop-color="#C79C55"/></linearGradient>`;
const ficha = (j, s = 34) => `<svg class="tr-fi" width="${s}" height="${s}" viewBox="-28 -28 56 56" aria-hidden="true">${disco(j)}</svg>`;
/* el color del jugador es el aro; dentro, el emblema sobre azul noche, que se distingue con cualquier color */
const disco = j => { const a = COLOR[j.color][0]; return `<circle r="27" fill="#F0CE7C"/><circle r="25.6" fill="#0A1222"/><circle r="24.4" fill="${a}"/><circle r="18.6" fill="#0E1930"/><path d="M-22.5 -6A23.3 23.3 0 0 1 -6 -22.5" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/><circle r="18.6" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/><path d="M20 -11.5A23.3 23.3 0 0 1 -11.5 20" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="5"/>${img(EMFICHA[j.f] || EMFICHA.escudo, 0, 0, 32)}`; };
/* medallón de una categoría, para listas y rótulos */
const medalla = (c, s = 30) => `<span class="tr-m" style="--c:${color(c)};--s:${s}px"><img src="${emblema(c)}" alt="" width="${s}" height="${s}"></span>`;
/* insignia de una categoría: pendiente, atenuada; ganada, a todo color */
const insignia = (c, ganada, s = 30) => `<span class="tr-in${ganada ? " si" : ""}" style="--c:${color(c)};--s:${s}px"><img src="${emblema(c)}" alt="" width="${s}" height="${s}"></span>`;

/* ---------- Tablero ---------- */
const G = 2 * Math.PI / 7, ARCO = 15.5 * Math.PI / 180, MEDIO = 424, polar = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];
const LUGAR = (() => { // dónde cae cada casilla y con qué ángulo
  const L = {c: {x: 0, y: 0}}, n = (G - ARCO) / 4;
  Object.keys(CASILLAS).forEach(id => {
    if (id === "c") return;
    if (id[0] === "a") { const i = +id.slice(1), k = Math.floor(i / 5), j = i % 5, a = k * G + (j ? ARCO / 2 + (j - .5) * n : 0), [x, y] = polar(MEDIO, a); L[id] = {x, y, a, an: n}; }
    else { const a = id[1] * G, [x, y] = polar(124 + id[2] * 66, a); L[id] = {x, y, a}; }
  });
  return L;
})();
const p = ([x, y]) => x.toFixed(1) + " " + y.toFixed(1);
const sector = (r0, r1, a, an, m) => { const q = r => an / 2 - m / r; return `M${p(polar(r0, a - q(r0)))}L${p(polar(r1, a - q(r1)))}A${r1} ${r1} 0 0 1 ${p(polar(r1, a + q(r1)))}L${p(polar(r0, a + q(r0)))}A${r0} ${r0} 0 0 0 ${p(polar(r0, a - q(r0)))}Z`; };
function tablero() {
  const u = "trg" + ++nid, oro = `url(#${u}o)`, brillo = `fill="url(#${u}b)" pointer-events="none"`, canto = `fill="none" stroke="url(#${u}k)" stroke-width="2.4" pointer-events="none"`,
    /* grosor y sombra de una pieza: la misma forma, desplazada hacia abajo y a la derecha */
    peso = (f, col, h) => `<g pointer-events="none">${[[h + 7, .1], [h + 4, .16], [h + 1.5, .3]].map(([d, o]) => `<g transform="translate(${(d * .55).toFixed(1)} ${d})">${f(`fill="#02050e" opacity="${o}"`)}</g>`).join("")}<g transform="translate(.8 ${h})">${f(`fill="${col}"`)}${f('fill="#03060f" opacity=".5"')}</g></g>`;
  const casilla = id => {
    const c = CASILLAS[id], l = LUGAR[id];
    if (id === "c") return `<g class="tr-c" data-a="c">${peso(x => `<circle r="84" ${x}/>`, "#8A6428", 8)}<circle r="84" fill="${oro}"/><circle r="84" ${canto}/><circle r="75" fill="#3b2a10"/><circle class="f" r="73" fill="url(#${u}z)"/><circle r="66" fill="none" stroke="#CDA258" stroke-opacity=".7" stroke-width="1.4" pointer-events="none"/><g pointer-events="none" fill="none" stroke-width="10" stroke-linecap="square"><path d="M-25 30L2 -33 29 30M-13 11H17" transform="translate(1 4)" stroke="#02050e" stroke-opacity=".6"/><path d="M-27 28L0 -35 27 28M-15 9H15" transform="translate(.6 1.6)" stroke="#6B4B1E"/><path d="M-27 28L0 -35 27 28M-15 9H15" stroke="${oro}"/></g></g>`;
    const col = color(c.cat), en = `cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}"`, osc = `color-mix(in srgb,${col} 62%,#05080f)`;
    if (c.tipo === "insignia") return `<g class="tr-c ins" data-a="${id}">${peso(x => `<circle ${en} r="59" ${x}/>`, "#8A6428", 7)}<circle ${en} r="59" fill="${oro}"/><circle ${en} r="58" ${canto}/><circle ${en} r="50.5" fill="#33240d"/><circle class="f" ${en} r="49" fill="${col}"/><circle ${en} r="49" ${brillo}/><circle ${en} r="44.5" fill="none" stroke="#E0BD7A" stroke-opacity=".75" stroke-width="1.2" pointer-events="none"/>${img(EMBLEMA[c.cat], l.x + 2, l.y + 3.5, 68, ' pointer-events="none" style="filter:brightness(0);opacity:.4"')}${img(EMBLEMA[c.cat], l.x, l.y, 68, ' pointer-events="none"')}</g>`;
    const e = 1.1, forma = id[0] === "a" ? (x => `<path d="${sector(395, 453, l.a, l.an, 3.5)}" stroke-linejoin="round" ${x}/>`) : (x => `<rect x="-28" y="-29" width="56" height="58" rx="8" transform="translate(${p([l.x, l.y])}) rotate(${(l.a * 180 / Math.PI).toFixed(2)})" ${x}/>`);
    return `<g class="tr-c" data-a="${id}">${peso(forma, osc, 4)}${forma(`class="f" fill="${col}" stroke="${col}"`)}${forma(brillo)}${forma(canto)}<g class="i" transform="translate(${p([l.x - 12 * e + .9, l.y - 12 * e + 1.6])}) scale(${e})" style="--h:transparent;color:#02050e;opacity:.42">${ICONO[c.cat]}</g><g class="i" transform="translate(${p([l.x - 12 * e, l.y - 12 * e])}) scale(${e})" style="--h:${col}">${ICONO[c.cat]}</g></g>`;
  };
  // .tr-luz repite encima la forma de las casillas iluminadas, para que su borde no quede debajo de las vecinas
  return `<svg class="tr-t" viewBox="-496 -496 992 992" role="img" aria-label="Tablero de Trivial histórico"><defs>${grad(u + "o")}<linearGradient id="${u}k" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset=".6" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient><radialGradient id="${u}z" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#2b4880"/><stop offset=".6" stop-color="#14264b"/><stop offset="1" stop-color="#070d1d"/></radialGradient><radialGradient id="${u}b" cx=".3" cy=".2" r="1.05"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient><radialGradient id="${u}s"><stop offset="0" stop-color="#22375C"/><stop offset=".7" stop-color="#101C33"/><stop offset="1" stop-color="#081020"/></radialGradient></defs>
  <circle r="494" fill="${oro}"/><circle r="485" fill="#0A1222"/><circle r="478" fill="url(#${u}s)"/><circle r="485" fill="none" stroke="#02050e" stroke-opacity=".7" stroke-width="5"/>
  ${ADORNO.map((e, k) => { const a = (k + .5) * G, [x, y] = polar(262, a); return `<path d="${sector(108, 372, a, G, 38)}" fill="#fff" fill-opacity=".025" stroke="#E2B24C" stroke-opacity=".45" stroke-width="1.5"/>${img(e, x, y, 138)}`; }).join("")}
  ${Object.keys(CASILLAS).sort((a, b) => (CASILLAS[a].tipo === "insignia") - (CASILLAS[b].tipo === "insignia")).map(casilla).join("")}<g class="tr-luz"></g><g class="tr-fs"></g></svg>`;
}
/* ilumina las casillas a las que se puede ir; al pulsar una, ir(id) */
function iluminar(svg, L, ir) {
  svg.querySelectorAll(".tr-c").forEach(g => { const on = L.includes(g.dataset.a); g.classList.toggle("va", on); g.onclick = on ? () => ir(g.dataset.a) : null; });
  svg.classList.toggle("elige", !!L.length);
  const luz = svg.querySelector(".tr-luz"); luz.textContent = "";
  L.forEach(a => { const f = svg.querySelector(`.tr-c[data-a="${a}"] .f`).cloneNode(); f.setAttribute("class", "l"); f.dataset.l = a; f.removeAttribute("fill"); f.removeAttribute("stroke"); luz.append(f); });
}
/* coloca las fichas; donde = {jugador: casilla} para las que van de camino. Si varias comparten casilla, se reparten en corro */
function fichas(svg, P, donde = {}) {
  const grupo = {}, capa = svg.querySelector(".tr-fs"), en = i => donde[i] || P.J[i].pos;
  P.J.forEach((_, i) => (grupo[en(i)] = grupo[en(i)] || []).push(i));
  P.J.forEach((j, i) => {
    const a = en(i), L = grupo[a], n = L.length, l = LUGAR[a], ang = L.indexOf(i) * 2 * Math.PI / n + (n === 2 ? Math.PI / 2 : 0), r = n === 1 ? 0 : a === "c" ? 48 : n === 2 ? 20 : 26, [dx, dy] = polar(r, ang), e = n === 1 ? 1.12 : a === "c" ? .92 : n === 2 ? .76 : .62;
    let g = capa.querySelector(`[data-f="${j.color}"]`);
    if (!g) { capa.insertAdjacentHTML("beforeend", `<g class="tr-f" data-f="${j.color}"><circle r="30" cx="5" cy="9" fill="#02050e" opacity=".22"/><circle r="28" cx="3" cy="6" fill="#02050e" opacity=".4"/><circle r="27" cx=".8" cy="3.4" fill="#6B4B1E"/><circle class="aro" r="31"/>${disco(j)}</g>`); g = capa.lastElementChild; }
    g.classList.toggle("act", i === P.t && P.J.length > 1 && P.fase !== "fin");
    g.style.transform = `translate(${(l.x + dx).toFixed(1)}px,${(l.y + dy).toFixed(1)}px) scale(${e})`;
  });
}

/* ---------- Dado ---------- */
const PUNTOS = {1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]};
const GIRO = {1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180]};
const dado = n => `<span class="tr-d" aria-hidden="true"><span class="tr-cubo" style="transform:rotateX(${GIRO[n][0]}deg) rotateY(${GIRO[n][1]}deg)">${[1, 2, 3, 4, 5, 6].map(k => `<i class="k${k}">${[...Array(9)].map((_, i) => `<u${PUNTOS[k].includes(i) ? ' class="p"' : ""}></u>`).join("")}</i>`).join("")}</span></span>`;
const rodar = (cubo, n) => { cubo.classList.add("rueda"); cubo.style.transform = `rotateX(${GIRO[n][0] + 720}deg) rotateY(${GIRO[n][1] + 1080}deg)`; };

window.Trivial.Dibujo = {usar: E => { ENC = E; }, color, nombre, icono, emblema, medalla, ficha, insignia, tablero, iluminar, fichas, dado, rodar, FICHA, COLOR, EMBLEMA, EMFICHA, LUGAR};
})();
