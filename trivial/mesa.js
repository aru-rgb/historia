/* «Trivial histórico»: la mesa del juego. El tablero SVG inclinado con CSS, con una cámara que se mueve con el ratón o los dedos y que acompaña a la ficha.
   Sin WebGL, sin imágenes y sin dibujar nada en reposo: cada movimiento solo cambia la transformación de una capa. Las reglas no dependen de este archivo. */
const {CATEGORIAS, CASILLAS, Dibujo: Db} = window.Trivial, LADO = 1500, U = LADO / 992, GR = Math.PI / 180, E = Math.PI * 2;
const PLANO = {portada: {t: 50, g: -14}, mesa: {t: 42, g: 0}, pregunta: {t: 54, g: 0}, ficha: {t: 54, g: 0}}, INCL = [0, 68];
const div = (c, en, html = "") => { const e = document.createElement("div"); e.className = c; e.innerHTML = html; en.append(e); return e; };
const suave = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, entre = (v, a, b) => Math.min(b, Math.max(a, v)), mezcla = (a, b, t) => a + (b - a) * t;

export function crear(caja, {quieto = false, alPulsar = () => {}} = {}) {
  const raiz = div("tr-li", caja), mu = div("mu", raiz), capa = div("ca", raiz), T = s => window.Trivial.texto(s);
  mu.innerHTML = Db.canto(); mu.firstChild.style.transform = "translateZ(-11px)"; // una sola capa de canto: con tres, un equipo sin tarjeta gráfica va a la mitad de velocidad
  const mando = div("mn", raiz, [["+", "Acercar"], ["−", "Alejar"], ["↺", "Centrar la cámara"]].map(([s, n]) => `<button type="button" title="${T(n)}" aria-label="${T(n)}" data-noi18n>${s}</button>`).join(""));

  /* la cámara: a qué punto del tablero mira (x, y), dónde cae en la pantalla (ox, oy), aumento (z), giro (g) e inclinación (t) */
  let cam = {x: 0, y: 0, ox: 0, oy: 0, z: .5, g: 0, t: 40}, viaje = null, sigue = null, tipo = "mesa", mira = null, hueco = {x: 0, y: 0}, W = 1, H = 1, svg = null, muerto = false, pide = 0, antes = 0, metas = [], alIr = () => {}, turno = 0;
  const lente = () => Math.max(W, H) * 1.5;
  const ve = (x, y, h = 0, c = cam) => { const g = c.g * GR, t = c.t * GR, a = (x - c.x) * c.z, b = (y - c.y) * c.z, X = a * Math.cos(g) - b * Math.sin(g), Y = a * Math.sin(g) + b * Math.cos(g), Z = h * c.z, P = lente(), e = P / (P - Y * Math.sin(t) - Z * Math.cos(t)); return [c.ox + X * e, c.oy + (Y * Math.cos(t) - Z * Math.sin(t)) * e, e * c.z]; };
  const luz = (x, y) => { // de la pantalla al tablero, por aproximaciones
    let a = cam.x, b = cam.y; for (let i = 0; i < 8; i++) { const [px, py] = ve(a, b), [qx, qy] = ve(a + 1, b), [rx, ry] = ve(a, b + 1), A = qx - px, B = rx - px, C = qy - py, D = ry - py, d = A * D - B * C; if (Math.abs(d) < 1e-6) break; a += ((x - px) * D - (y - py) * B) / d; b += ((y - py) * A - (x - px) * C) / d; } return [entre(a, -490, 490), entre(b, -490, 490)]; };
  /* el encuadre que pide el juego: el tablero entero en lo que el panel deja libre o, con la pregunta, la casilla */
  function encuadre() {
    const w = W * (1 - hueco.x), c = {x: 0, y: 0, ox: w / 2, oy: H * (1 + hueco.y) / 2, z: 1, ...PLANO[tipo]}; if (W < 700 && tipo !== "pregunta") c.t -= 8;
    const caben = () => { let a = 1e9, b = -1e9, d = 1e9, f = -1e9; for (let i = 0; i < 24; i++) { const [x, y] = ve(486 * Math.sin(i * E / 24), 486 * Math.cos(i * E / 24), 0, c); a = Math.min(a, x); b = Math.max(b, x); d = Math.min(d, y); f = Math.max(f, y); } return [a, b, d, f]; }, mx = W < 700 ? 8 : 30, ar = tipo === "portada" ? 30 : W < 700 ? 34 : 74, ab = W < 700 ? 34 : tipo === "portada" ? 30 : 62;
    let lo = .1, hi = 3; for (let i = 0; i < 16; i++) { c.z = (lo + hi) / 2; const [a, b, d, f] = caben(); b - a <= w - 2 * mx && f - d <= H * (1 - hueco.y) - ar - ab ? lo = c.z : hi = c.z; }
    c.z = lo; const [a, b, d, f] = caben(); c.ox += w / 2 - (a + b) / 2; c.oy += H * hueco.y + (H * (1 - hueco.y) + ar - ab) / 2 - (d + f) / 2;
    if (tipo === "pregunta" && mira) { const l = Db.LUGAR[mira]; Object.assign(c, {x: l.x, y: l.y, ox: w / 2, oy: H * (W < 700 ? .88 : .6), z: c.z * (W < 700 ? 2 : 1.7)}); }
    return c;
  }
  const pinta = () => { const c = cam; mu.style.transform = `translate(${c.ox.toFixed(2)}px,${c.oy.toFixed(2)}px) perspective(${lente()}px) rotateX(${c.t.toFixed(3)}deg) rotateZ(${c.g.toFixed(3)}deg) scale3d(${(c.z / U).toFixed(5)},${(c.z / U).toFixed(5)},${(c.z / U).toFixed(5)}) translate(${(-LADO / 2 - c.x * U).toFixed(2)}px,${(-LADO / 2 - c.y * U).toFixed(2)}px)`; for (const k in FI) ponFicha(FI[k]); marcas.forEach(ponMarca); };
  /* un solo bucle, y solo mientras algo se mueve */
  const anda = () => { if (!pide && !muerto) { antes = performance.now(); pide = requestAnimationFrame(cuadro); } };
  function cuadro(t) {
    pide = 0; if (muerto) return; const dt = Math.min(60, t - antes); antes = t; let mas = false;
    for (const k in FI) { const f = FI[k], m = f.mueve; if (!m) continue; m.t0 ??= t; const q = entre((t - m.t0) / m.ms, 0, 1), s = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q); f.en = [mezcla(m.a[0], m.b[0], s), mezcla(m.a[1], m.b[1], s), mezcla(m.a[2], m.b[2], s), 62 * Math.sin(Math.PI * q)]; if (q < 1) mas = true; else { f.mueve = null; m.ok(); } }
    if (viaje) { viaje.t0 ??= t; const q = entre((t - viaje.t0) / viaje.ms, 0, 1), s = suave(q); for (const k in cam) cam[k] = mezcla(viaje.a[k], viaje.b[k], s); if (q < 1) mas = true; else { const ok = viaje.ok; viaje = null; derecho(); ok(); } }
    else if (sigue) { const f = FI[sigue.k], r = 1 - Math.exp(-dt / 170), b = {x: f.en[0], y: f.en[1]}; cam.x = mezcla(cam.x, b.x, r); cam.y = mezcla(cam.y, b.y, r); if (Math.hypot(cam.x - b.x, cam.y - b.y) > .3) mas = true; }
    pinta(); if (mas) { pide = requestAnimationFrame(cuadro); }
  }
  const va = (b, ms) => new Promise(ok => { viaje?.ok(); const a = {...cam}; while (b.g - a.g > 180) a.g += 360; while (b.g - a.g < -180) a.g -= 360; if (quieto || !ms) { viaje = null; cam = {...b}; pinta(); derecho(); return ok(); } viaje = {a, b, ms, ok}; anda(); });
  /* al parar, los iconos se ponen derechos para quien mira, aunque el tablero esté girado */
  const derecho = () => svg?.style.setProperty("--g", -cam.g.toFixed(1) + "deg");
  const encuadra = (ms = 1000) => { sigue = null; return va(encuadre(), ms); };
  const mide = () => { W = caja.clientWidth || 1; H = caja.clientHeight || 1; encuadra(0); }, ro = new ResizeObserver(mide);

  /* --- la mano: arrastrar gira e inclina; la rueda o dos dedos acercan; dos dedos o Mayúsculas, desplazan --- */
  const dedos = new Map(); let arrastra = false, pellizco = null;
  const suelta = () => { if (viaje) { const ok = viaje.ok; viaje = null; ok(); } sigue = null; };
  const acerca = (k, x = cam.ox, y = cam.oy) => { const [a, b] = luz(x, y), lim = encuadre0(); cam.z = entre(cam.z * k, lim * .7, lim * 4); const [p, q] = ve(a, b); cam.ox += x - p; cam.oy += y - q; centra(); };
  const encuadre0 = () => { const a = tipo; tipo = a === "pregunta" ? "mesa" : a; const z = encuadre().z; tipo = a; return z; };
  const centra = () => { const w = W * (1 - hueco.x) / 2, h = H / 2, [a, b] = luz(w, h); cam.x = a; cam.y = b; cam.ox = w; cam.oy = h; }; // el giro, siempre alrededor de lo que se está mirando
  const sitioDe = e => { const r = raiz.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y]; };
  const par = () => { const [a, b] = [...dedos.values()]; return {d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2}; };
  raiz.onpointerdown = e => { if (e.button || e.target.closest(".mn")) return; if (!dedos.size) arrastra = false; dedos.set(e.pointerId, sitioDe(e)); if (dedos.size === 2) { pellizco = par(); arrastra = true; } };
  raiz.onpointermove = e => { const a = dedos.get(e.pointerId); if (!a || M3bloq) return; const b = sitioDe(e), dx = b[0] - a[0], dy = b[1] - a[1];
    if (!arrastra) { if (Math.hypot(dx, dy) < 7) return; arrastra = true; suelta(); centra(); raiz.classList.add("coge"); dedos.set(e.pointerId, b); try { raiz.setPointerCapture(e.pointerId); } catch (_) {} return; }
    dedos.set(e.pointerId, b); if (dedos.size === 2) { const q = par(); if (viaje || sigue) suelta(); cam.ox += q.x - pellizco.x; cam.oy += q.y - pellizco.y; acerca(q.d / (pellizco.d || 1), q.x, q.y); pellizco = q; }
    else if (e.shiftKey) { cam.ox += dx; cam.oy += dy; centra(); } else { cam.g -= dx * .28; cam.t = entre(cam.t - dy * .2, ...INCL); } anda(); };
  raiz.onpointerup = raiz.onpointercancel = e => { if (!dedos.delete(e.pointerId)) return; pellizco = null; if (!dedos.size) { raiz.classList.remove("coge"); if (arrastra) derecho(); } };
  raiz.addEventListener("click", e => { if (arrastra) { e.stopPropagation(); e.preventDefault(); arrastra = false; } }, true); // soltar tras arrastrar no es pulsar
  raiz.addEventListener("wheel", e => { if (M3bloq || (!caja.closest(".jg") && !e.ctrlKey)) return; e.preventDefault(); suelta(); acerca(Math.exp(-entre(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * .0022), ...sitioDe(e)); anda(); }, {passive: false});
  raiz.onclick = e => { if (!metas.length && !e.target.closest(".mn")) alPulsar(); };
  const B = mando.children; [1.45, 1 / 1.45].forEach((k, i) => { B[i].onclick = () => { if (M3bloq) return; suelta(); centra(); const a = {...cam}; acerca(k); const b = cam; cam = a; va(b, 260); }; }); B[2].onclick = () => { if (!M3bloq) encuadra(600); };
  let M3bloq = false; // mientras una ficha se mueve, la cámara va con ella

  /* --- fichas y marcas: de pie en la pantalla, colocadas sobre su casilla --- */
  const FI = {}; let marcas = [];
  const ponFicha = f => { const [x, y, e, alto] = f.en, [px, py, k] = ve(x, y, alto || 0), s = k * e * (W < 700 ? 1.5 : 1.15); f.el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) scale(${s.toFixed(4)})`; f.el.style.zIndex = Math.round(py) + 5000; const [sx, sy] = ve(x, y); f.so.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) scale(${(s * (1 - (alto || 0) / 200)).toFixed(4)},${(s * Math.cos(cam.t * GR)).toFixed(4)})`; };
  const ponMarca = m => { const l = Db.LUGAR[m.dataset.m], [x, y, k] = ve(l.x, l.y, 6); m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${Math.max(.62, k * 1.1).toFixed(3)})`; };
  const sitio = (P, i, D) => { const a = D[i] || P.J[i].pos, L = P.J.map((_, k) => k).filter(k => (D[k] || P.J[k].pos) === a), n = L.length, l = Db.LUGAR[a], q = L.indexOf(i) * E / n + (n === 2 ? Math.PI / 2 : 0), r = n === 1 ? 0 : a === "c" ? 46 : 19; return [l.x + r * Math.sin(q), l.y - r * Math.cos(q), n > 1 ? .8 : 1, 0]; };
  const pon = (P, i, D) => { const j = P.J[i], k = j.f + "-" + j.color; for (const q in FI) if (q !== k && FI[q].color === j.color) { FI[q].el.remove(); FI[q].so.remove(); delete FI[q]; } return FI[k] = FI[k] || {color: j.color, so: div("so", capa), el: div("fh", capa, Db.pin(j)), en: sitio(P, i, D), nueva: true}; };
  const acoge = () => { caja.prepend(raiz); svg = caja.querySelector(".tr-t"); if (svg) mu.append(svg); };

  acoge(); W = caja.clientWidth || 1; H = caja.clientHeight || 1;
  const api = {
    get vivo() { return !muerto; },
    fin() { muerto = true; ro.disconnect(); cancelAnimationFrame(pide); raiz.remove(); },
    muda(c, al) { ro.disconnect(); svg?.remove(); caja = c; alPulsar = al; metas = []; api.iluminar([]); M3bloq = false; capa.querySelectorAll(".dg,.gn,.pa").forEach(e => e.remove()); acoge(); ro.observe(c); mide(); },
    camara(k, pos, h, ms) { M3bloq = false; tipo = k; mira = pos; if (h) hueco = h; return encuadra(ms); },
    /* se acerca a la ficha del jugador i y se queda con ella hasta el siguiente encuadre */
    async sigue(P, i, ms) { const k = P.J[i].f + "-" + P.J[i].color, f = FI[k]; if (quieto || !f) return; M3bloq = true; const c = encuadre(); await va({x: f.en[0], y: f.en[1], ox: W * (1 - hueco.x) / 2, oy: H * .56, z: c.z * (W < 700 ? 2.1 : 2), g: entre(-f.en[0] * .05, -18, 18), t: PLANO.ficha.t}, ms); if (M3bloq) sigue = {k}; },
    mira(a) { marcas.forEach(m => m.classList.toggle("mira", m.dataset.m === a)); },
    iluminar(L, ir = () => {}) { metas = L; alIr = ir; marcas.forEach(m => m.remove()); marcas = L.map(a => { const m = div("ma", capa, "<i></i>"); m.dataset.m = a; m.style.setProperty("--c", CASILLAS[a].cat ? Db.color(CASILLAS[a].cat) : "#F2C14E"); m.onclick = e => { e.stopPropagation(); alIr(a); }; ponMarca(m); return m; }); },
    fichas(P, D = {}, ms = 0) { const usa = new Set(P.J.map(j => j.f + "-" + j.color)); P.J.forEach((_, i) => pon(P, i, D)); for (const k in FI) FI[k].el.hidden = FI[k].so.hidden = !usa.has(k);
      return Promise.all(P.J.map((j, i) => { const f = pon(P, i, D), b = sitio(P, i, D); f.el.classList.toggle("act", i === P.t && P.J.length > 1 && P.fase !== "fin"); f.mueve?.ok(); f.mueve = null; if (f.nueva || !ms || quieto || Math.hypot(f.en[0] - b[0], f.en[1] - b[1]) < 1) { f.nueva = false; f.en = b; ponFicha(f); return; } return new Promise(ok => { f.mueve = {a: f.en, b, ms, ok}; anda(); }); })); },
    /* el dado, grande y en medio: cae, rueda y se queda */
    async dado(n) { const yo = ++turno; capa.querySelectorAll(".dg").forEach(e => e.remove()); const d = div("dg", capa, Db.dado(6)); d.style.left = W * (1 - hueco.x) / 2 + "px"; d.style.top = H * .5 + "px"; const c = d.querySelector(".tr-cubo"); if (quieto) { d.innerHTML = Db.dado(n); return; } void c.offsetWidth; Db.rodar(c, n); await d.firstChild.animate([{transform: "translateY(-46vh) scale(1.5)", easing: "cubic-bezier(.5,0,.9,.6)"}, {transform: "none", offset: .45, easing: "ease-out"}, {transform: "translateY(-54px)", offset: .65, easing: "ease-in"}, {transform: "none", offset: .86}, {transform: "none"}], 1050).finished.catch(() => {}); },
    guardaDado() { ++turno; capa.querySelectorAll(".dg").forEach(d => { quieto ? d.remove() : d.animate([{opacity: 1}, {opacity: 0, transform: "scale(.7)"}], 200).onfinish = () => d.remove(); }); },
    insignias(L) { CATEGORIAS.forEach(c => svg?.querySelector(`[data-a="a${CATEGORIAS.indexOf(c) * 5}"]`).classList.toggle("si", L.includes(c))); },
    punto(c) { const l = Db.LUGAR["a" + CATEGORIAS.indexOf(c) * 5], [x, y] = ve(l.x, l.y), r = raiz.getBoundingClientRect(); return [r.left + x, r.top + y]; },
    async gana(c) { const l = Db.LUGAR["a" + CATEGORIAS.indexOf(c) * 5]; api.insignias([...CATEGORIAS.filter(k => svg?.querySelector(`[data-a="a${CATEGORIAS.indexOf(k) * 5}"]`).classList.contains("si")), c]); if (quieto) return; const [x, y] = ve(l.x, l.y), m = div("gn", capa, Db.insignia(c, true, 110)); m.style.left = x + "px"; m.style.top = y + "px"; await m.animate([{transform: "scale(.3)", opacity: 0}, {transform: "translateY(-90px) scale(1.1)", opacity: 1, offset: .35, easing: "ease-out"}, {transform: "translateY(-80px)", opacity: 1, offset: .8}, {transform: "translateY(-30px) scale(.7)", opacity: 0}], 1500).finished.catch(() => {}); m.remove(); },
    fiesta() { if (quieto) return; const col = [...CATEGORIAS.map(Db.color), "#F2C14E"]; for (let i = 0; i < 56; i++) { const p = div("pa", capa), x = (Math.random() - .5) * W * .9, h = (.25 + Math.random() * .45) * H; p.style.cssText = `left:${W * (1 - hueco.x) / 2}px;top:${H * .55}px;background:${col[i % 8]}`; p.animate([{transform: "none", easing: "cubic-bezier(.2,.7,.5,1)"}, {transform: `translate(${x * .6}px,${-h}px) rotate(200deg)`, offset: .35, easing: "cubic-bezier(.5,0,.9,.6)"}, {transform: `translate(${x}px,${H * .5}px) rotate(700deg)`, opacity: 0}], {duration: 2200 + Math.random() * 1400, delay: Math.random() * 300, fill: "backwards"}).onfinish = () => p.remove(); } },
  };
  ro.observe(caja); mide(); return api;
}
