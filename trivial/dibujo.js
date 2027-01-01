/* «Trivial histórico»: todo lo que se dibuja (iconos, tablero, fichas, insignias y dado). SVG hecho aquí, sin imágenes. */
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
const ficha = (j, s = 34) => `<svg class="tr-fi" width="${s}" height="${s}" viewBox="-27 -27 54 54" aria-hidden="true">${disco(j)}</svg>`;
const disco = j => { const [a, b] = COLOR[j.color]; return `<circle r="25" fill="${a}" stroke="#fff" stroke-width="2"/><circle r="21.5" fill="none" stroke="${b}" stroke-width="1" opacity=".35"/><g transform="translate(-16 -16) scale(1.333)" color="${b}" style="--h:${a}">${(FICHA[j.f] || FICHA.escudo).d}</g>`; };
/* insignia de una categoría: pendiente, atenuada; ganada, a todo color */
const insignia = (c, ganada, s = 30) => `<svg class="tr-in${ganada ? " si" : ""}" width="${s}" height="${s}" viewBox="-30 -30 60 60" aria-hidden="true"><circle r="28" class="a"/><circle r="23.5" class="b" fill="${color(c)}"/><g transform="translate(-15.6 -15.6) scale(1.3)" style="--h:${ganada ? color(c) : "#141d2c"}">${ICONO[c]}</g></svg>`;

/* ---------- Tablero ---------- */
const G = 2 * Math.PI / 7, ARCO = 14.4 * Math.PI / 180, MEDIO = 430, polar = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];
const LUGAR = (() => { // dónde cae cada casilla y con qué ángulo
  const L = {c: {x: 0, y: 0}}, n = (G - ARCO) / 4;
  Object.keys(CASILLAS).forEach(id => {
    if (id === "c") return;
    if (id[0] === "a") { const i = +id.slice(1), k = Math.floor(i / 5), j = i % 5, a = k * G + (j ? ARCO / 2 + (j - .5) * n : 0), [x, y] = polar(j ? MEDIO : MEDIO - 2, a); L[id] = {x, y, a, an: j ? n : ARCO}; }
    else { const a = id[1] * G, r = 126 + id[2] * 71, [x, y] = polar(r, a); L[id] = {x, y, a}; }
  });
  return L;
})();
const p = ([x, y]) => x.toFixed(1) + " " + y.toFixed(1);
const sector = (r0, r1, a, an, m) => { const q = r => an / 2 - m / r; return `M${p(polar(r0, a - q(r0)))}L${p(polar(r1, a - q(r1)))}A${r1} ${r1} 0 0 1 ${p(polar(r1, a + q(r1)))}L${p(polar(r0, a + q(r0)))}A${r0} ${r0} 0 0 0 ${p(polar(r0, a - q(r0)))}Z`; };
function tablero() {
  const casilla = id => {
    const c = CASILLAS[id], l = LUGAR[id];
    if (id === "c") return `<g class="tr-c" data-a="c"><circle class="f" r="78" fill="#0E1828" stroke="#0E1828"/><circle r="78" fill="none" stroke="#E2B659" stroke-width="2.5"/><circle r="69" fill="none" stroke="#E2B659" stroke-width="1" opacity=".55"/><path d="M-32 34L0 -42 32 34M-20.5 9H20.5" fill="none" stroke="#F5C451" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    const e = c.tipo === "insignia" ? 2 : 1.18, d = id[0] === "a" ? sector(c.tipo === "insignia" ? 387 : 400, c.tipo === "insignia" ? 469 : 460, l.a, l.an, 7.5) : "", forma = d ? `<path class="f" d="${d}" fill="${color(c.cat)}" stroke="${color(c.cat)}"/>` : `<rect class="f" x="-25" y="-28.5" width="50" height="57" transform="translate(${p([l.x, l.y])}) rotate(${(l.a * 180 / Math.PI).toFixed(2)})" fill="${color(c.cat)}" stroke="${color(c.cat)}"/>`;
    const medalla = c.tipo === "insignia" ? `<g pointer-events="none"><path d="${d}" fill="none" stroke="#F5C451" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="33" fill="rgba(8,13,22,.28)" stroke="#F5C451" stroke-width="2"/></g>` : "";
    return `<g class="tr-c${c.tipo === "insignia" ? " ins" : ""}" data-a="${id}">${forma}${medalla}<g class="i" transform="translate(${p([l.x - 12 * e, l.y - 12 * e])}) scale(${e})" style="--h:${color(c.cat)}">${ICONO[c.cat]}</g></g>`;
  };
  // .tr-luz repite encima la forma de las casillas iluminadas, para que su borde no quede debajo de las vecinas
  return `<svg class="tr-t" viewBox="-496 -496 992 992" role="img" aria-label="Tablero de Trivial histórico"><defs><radialGradient id="trsuelo"><stop offset="0" stop-color="#1B2942"/><stop offset=".75" stop-color="#121C2F"/><stop offset="1" stop-color="#0C1422"/></radialGradient></defs>
  <circle r="490" fill="url(#trsuelo)" stroke="#E2B659" stroke-width="2"/><circle r="378" fill="none" stroke="#E2B659" stroke-width="1" opacity=".3"/>${[120, 200, 290].map(r => `<circle r="${r}" fill="none" stroke="#fff" stroke-width="1" opacity=".05"/>`).join("")}
  ${Object.keys(CASILLAS).map(casilla).join("")}<g class="tr-luz"></g><g class="tr-fs"></g></svg>`;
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
    const a = en(i), L = grupo[a], n = L.length, l = LUGAR[a], ang = L.indexOf(i) * 2 * Math.PI / n + (n === 2 ? Math.PI / 2 : 0), r = n === 1 ? 0 : a === "c" ? 50 : n === 2 ? 18 : 25, [dx, dy] = polar(r, ang), e = n === 1 ? 1.12 : a === "c" ? .92 : n === 2 ? .76 : .62;
    let g = capa.querySelector(`[data-f="${j.color}"]`);
    if (!g) { capa.insertAdjacentHTML("beforeend", `<g class="tr-f" data-f="${j.color}"><ellipse cy="26" rx="20" ry="5" fill="rgba(0,0,0,.4)"/><circle class="aro" r="30"/>${disco(j)}</g>`); g = capa.lastElementChild; }
    g.classList.toggle("act", i === P.t && P.J.length > 1 && P.fase !== "fin");
    g.style.transform = `translate(${(l.x + dx).toFixed(1)}px,${(l.y + dy).toFixed(1)}px) scale(${e})`;
  });
}

/* ---------- Dado ---------- */
const PUNTOS = {1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]};
const GIRO = {1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180]};
const dado = n => `<span class="tr-d" aria-hidden="true"><span class="tr-cubo" style="transform:rotateX(${GIRO[n][0]}deg) rotateY(${GIRO[n][1]}deg)">${[1, 2, 3, 4, 5, 6].map(k => `<i class="k${k}">${[...Array(9)].map((_, i) => `<u${PUNTOS[k].includes(i) ? ' class="p"' : ""}></u>`).join("")}</i>`).join("")}</span></span>`;
const rodar = (cubo, n) => { cubo.classList.add("rueda"); cubo.style.transform = `rotateX(${GIRO[n][0] + 720}deg) rotateY(${GIRO[n][1] + 1080}deg)`; };

window.Trivial.Dibujo = {usar: E => { ENC = E; }, color, nombre, icono, ficha, insignia, tablero, iluminar, fichas, dado, rodar, FICHA, COLOR};
})();
