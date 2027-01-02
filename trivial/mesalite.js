/* «Trivial histórico»: la mesa del juego. El mismo tablero que herramientas/trivial/mesa3d/mesa3d.js, fotografiado por piezas (trivial/fotos/, hecho con
   herramientas/trivial/hornear.js) y movido con transformaciones de CSS: no usa WebGL ni dibuja nada en reposo. Habla igual que herramientas/trivial/mesa3d/mesa3d.js.
   Las medidas del mundo son las de la mesa 3D: cien unidades del SVG son una; la x es la misma, y la y del SVG es la z. */
import DATOS from "./fotos/datos.js";
const {CATEGORIAS, CASILLAS, Dibujo: Db} = window.Trivial, E = Math.PI * 2, ALTO = .17, TAN = Math.tan(Math.PI / 9), RUTA = "trivial/fotos/", LEJOS = {mesa: 1.07, portada: 1.38, pregunta: 1.5};
const div = (c, en, et = "div") => { const e = document.createElement(et); if (c) e.className = c; if (et === "img") { e.alt = ""; e.draggable = false; } en && en.append(e); return e; };
const lista = i => i.decode().catch(() => i.complete && i.naturalWidth ? 0 : Promise.reject(new Error("foto")));
/* de un punto del mundo al de la foto: [x, y, píxeles por unidad] */
const camara = v => { const c = Math.cos(v.g), s = Math.sin(v.g), cy = v.m[1] + v.d * s, cz = v.m[2] + v.d * c; return (x, y, z) => { const e = v.F / -((y - cy) * s + (z - cz) * c); return [v.w / 2 + x * e, v.h / 2 - ((y - cy) * c - (z - cz) * s) * e, e]; }; };
const P3 = camara(DATOS.vistas.mesa);
/* el tablero SVG, tumbado sobre la mesa de la foto: solo pone la luz de las casillas y recoge los toques */
const TUMBADO = (() => { const v = DATOS.vistas.mesa, c = Math.cos(v.g), s = Math.sin(v.g), y = ALTO - v.m[1] - v.d * s, z = -4.96 - v.m[2] - v.d * c, D = -(y * s + z * c), d = -c / 100, k = v.F / 100;
  return `matrix3d(${[k, 0, 0, 0, v.w / 2 * d, v.h / 2 * d + k * s, 0, d, 0, 0, 1, 0, v.w / 2 * D - 4.96 * v.F, v.h / 2 * D - v.F * (y * c - z * s), 0, D].map(x => (x / D).toFixed(9)).join()})`; })();

export async function crear(caja, {quieto = false, alPulsar = () => {}} = {}) {
  const raiz = div("tr-li"), ancho = innerWidth * (devicePixelRatio || 1), talla = innerWidth * Math.min(devicePixelRatio || 1, 2) <= 1000 || navigator.connection?.saveData ? "-m" : ancho > 1500 && innerWidth > 980 ? "-g" : "", V = {}, IMG = {}; raiz.setAttribute("aria-hidden", "true");
  for (const k in DATOS.vistas) { const v = DATOS.vistas[k], e = V[k] = div("es v-" + k, raiz); e.style.width = v.w + "px"; e.style.height = v.h + "px"; IMG[k] = div("fo", e, "img");
    v.fuegos.forEach(([x, y, s], i) => { const f = div("fg", e), l = s * 1.2; f.style.cssText = `left:${x - l / 2}px;top:${y - l / 2}px;width:${l}px;height:${l}px`; div("", f, "i").style.animationDelay = -(i * 37 % 100) / 100 + "s"; }); }
  const pide = k => IMG[k].src ? IMG[k] : (IMG[k].src = RUTA + k + (k === "pregunta" && talla === "-g" ? "" : talla) + ".webp", IMG[k]), primera = caja.classList.contains("tr-vis") ? "portada" : "mesa";
  await lista(pide(primera));
  const M = V.mesa, EST = {}; CATEGORIAS.forEach(c => { const [x, y, w, h, b] = DATOS.figuras[c], e = EST[c] = div("fi", M); e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${Math.round(b)}`; div("", e, "img").src = `${RUTA}f-${c}.webp`; div("co", e, "img").src = `${RUTA}f-${c}-c.webp`; });
  const dado = div("da", M), sombra = div("ds", M), foto = new Image(); foto.src = RUTA + "dado.webp"; dado.hidden = sombra.hidden = true; const resto = lista(foto).catch(() => {}); ["mesa", "pregunta"].forEach(pide);
  dado.style.backgroundImage = `url(${foto.src})`; div("lz", raiz); // matiz de luz

  let muerto = false, plano = {tipo: primera}, hueco = {x: 0, y: 0}, metas = [], svg = null, W = 1, H = 1, turno = 0, ultima = ""; const espera = ms => new Promise(r => setTimeout(r, quieto ? 0 : ms));
  const acoge = () => { caja.prepend(raiz); svg = caja.querySelector(".tr-t"); if (svg) { M.append(svg); svg.style.transform = TUMBADO; } };
  const suelta = () => { if (svg) { svg.style.transform = ""; if (caja.isConnected) caja.append(svg); svg = null; } };
  function encuadra(ms = 1100) { const k0 = plano.tipo, v = DATOS.vistas[k0], f = TAN / (1 - hueco.y), d = Math.max(5.35 / (f * (W * (1 - hueco.x)) / (H * (1 - hueco.y))), 4.7 / f) * LEJOS[k0] * (W < 700 ? .94 : 1), x = W * (1 - hueco.x) / 2, y = H * (1 + hueco.y) / 2;
    const k = Math.max(H / 2 / TAN / d * v.d / v.F, x / v.w * 2, (W - x) / v.w * 2, y / v.h * 2, (H - y) / v.h * 2), e = V[k0], t = `translate(${(x - v.w / 2 * k).toFixed(2)}px,${(y - v.h / 2 * k).toFixed(2)}px) scale(${k.toFixed(5)})`, nueva = ultima !== k0, va = quieto ? 0 : ms; ultima = k0;
    for (const q in V) V[q].classList.toggle("ve", q === k0); raiz.style.setProperty("--ms", va + "ms");
    if (nueva && va) { /* entra acercándose un poco */ e.style.transition = "none"; const z = k0 === "mesa" ? .9 : 1.06; e.style.transform = `translate(${x - v.w / 2 * k * z}px,${y - v.h / 2 * k * z}px) scale(${k * z})`; void e.offsetWidth; e.style.transition = ""; }
    e.style.transform = t; return espera(va); }
  const mide = () => { W = caja.clientWidth || 1; H = caja.clientHeight || 1; encuadra(0); }, ro = new ResizeObserver(mide);
  raiz.onclick = () => { if (!metas.length) alPulsar(); };

  /* --- fichas --- */
  const FI = {}, ficha = j => { const k = j.f + "-" + j.color; for (const q in FI) if (q !== k && q.endsWith("-" + j.color)) { FI[q].remove(); delete FI[q]; } return FI[k] = FI[k] || (() => { const g = div("fh", M); div("so", g); div("", g, "img").src = `${RUTA}t-${k}.webp`; return g; })(); };
  const sitio = (P, i, D) => { const a = D[i] || P.J[i].pos, L = P.J.map((_, k) => k).filter(k => (D[k] || P.J[k].pos) === a), n = L.length, l = Db.LUGAR[a], y = a === "c" ? .345 : CASILLAS[a].tipo === "insignia" ? .29 : ALTO, q = L.indexOf(i) * E / n + (n === 2 ? Math.PI / 2 : 0), r = n === 1 ? 0 : a === "c" ? .5 : n === 2 ? .2 : .27; return [...P3(l.x / 100 + r * Math.sin(q), y, l.y / 100 - r * Math.cos(q)), n > 1 ? .78 : 1.05]; };
  const pose = ([x, y, e, t], alto = 0) => `translate(${x.toFixed(1)}px,${(y - alto * e).toFixed(1)}px) scale(${(e / 100 * t / 1.05).toFixed(4)})`;
  const DD = DATOS.dado, LD = 230, COL = 10, cuadro = (n, i) => i < DD.comun || n === 1 ? i : DD.n + (n - 2) * (DD.n - DD.comun) + i - DD.comun;
  const ponDado = (n, i) => { const [x, y, e, sx, sy] = DD.pos[i], q = cuadro(n, i), k = e * DD.lado / LD, a = Math.max(0, sy - y - e * .45) / e; dado.style.backgroundPosition = `${-(q % COL) * LD}px ${-Math.floor(q / COL) * LD}px`; dado.style.transform = `translate(${x - LD / 2 * k}px,${y - LD / 2 * k}px) scale(${k})`; sombra.style.transform = `translate(${sx + a * e * .7}px,${sy + a * e * .3}px) scale(${e / 100 * (1 + a * .25)})`; sombra.style.opacity = Math.max(.12, 1 - a * .42); };
  const brillo = (x, y, r, ms, c) => { const g = div("gl", M); g.style.cssText = `left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;--c:${c}`; g.animate([{opacity: 0, transform: "scale(.5)"}, {opacity: 1, transform: "scale(1)", offset: .4}, {opacity: 0, transform: "scale(1.2)"}], ms).onfinish = () => g.remove(); };

  const api = {
    cv: raiz, ligera: true, calidad: "ligera", get vivo() { return !muerto; }, paso: () => espera(300),
    fin() { if (muerto) return; muerto = true; ro.disconnect(); suelta(); raiz.remove(); },
    muda(c, al) { ro.disconnect(); svg && svg.remove(); svg = null; caja = c; alPulsar = al; metas = []; dado.hidden = sombra.hidden = true; acoge(); ro.observe(c); mide(); },
    camara(tipo, _, h, ms) { plano = {tipo}; pide(tipo); if (h) hueco = h; return encuadra(ms); },
    /* la cámara se acerca a la primera casilla en `entra` ms y recorre las demás, a `paso` ms cada una; se queda en la última hasta el siguiente encuadre */
    sigue(L, entra, paso) { if (quieto || ultima !== "mesa") return espera(0); const v = DATOS.vistas.mesa, k = Math.max(W / v.w, H / v.h, H / 2 / TAN / (Math.max(5.35 / (TAN * W / H), 4.7 / TAN) * LEJOS.mesa) * v.d / v.F * (W < 700 ? 1.7 : 1.8)), Q = L.map(a => { const l = Db.LUGAR[a]; return P3(l.x / 100, .5, l.y / 100); });
      const en = i => { const a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[Math.min(Q.length - 1, i + 1)], m = i && i < Q.length - 1 ? j => (a[j] + 2 * b[j] + c[j]) / 4 : j => b[j], f = (o, t, c) => Math.min(0, Math.max(t - o * k, c - m(o === v.w ? 0 : 1) * k)); return `translate(${f(v.w, W, W / 2).toFixed(1)}px,${f(v.h, H, H * .54).toFixed(1)}px) scale(${k.toFixed(4)})`; };
      const T = entra + paso * (Q.length - 1), fin = en(Q.length - 1), ya = getComputedStyle(M).transform, [a, , , , x, y] = ya === "none" ? [1, 0, 0, 1, 0, 0] : ya.slice(7, -1).split(",").map(Number); M.style.transition = "none"; M.style.transform = fin;
      M.animate([{transform: `translate(${x}px,${y}px) scale(${a})`, easing: "cubic-bezier(.45,0,.3,1)"}, ...Q.map((_, i) => ({transform: en(i), offset: Math.min(1, (entra + paso * i) / T)}))], T); void M.offsetWidth; M.style.transition = ""; return espera(entra); },
    rueda() {}, mira() {}, pulsa() {}, iluminar(L) { metas = L; },
    fichas(P, D = {}, ms = 0) { const usa = new Set(P.J.map(j => j.f + "-" + j.color)); P.J.forEach(ficha); for (const k in FI) FI[k].hidden = !usa.has(k);
      return Promise.all(P.J.map((j, i) => { const g = ficha(j), b = sitio(P, i, D), a = g.en, t = pose(b); g.en = b; g.style.zIndex = Math.round(b[1] + 2); g.style.transform = t; if (!a || !ms || quieto || Math.hypot(a[0] - b[0], a[1] - b[1]) < 1) return; const m = a.map((v, k) => (v + b[k]) / 2); g.firstChild.animate([{opacity: 1}, {opacity: .45, transform: "translateY(42px) scale(1.2)"}, {opacity: 1}], ms);
        return g.animate([{transform: pose(a), easing: "ease-out"}, {transform: pose(m, .42), easing: "ease-in"}, {transform: t}], ms).finished.catch(() => {}); })); },
    async dado(n) { const yo = ++turno; await resto; dado.hidden = sombra.hidden = false; dado.getAnimations().forEach(a => a.cancel()); if (quieto) return ponDado(n, DD.n - 1); const t0 = performance.now(), T = 1350; await new Promise(ok => { const paso = () => { const i = Math.min(DD.n - 1, Math.floor((performance.now() - t0) / T * DD.n)); if (yo !== turno || muerto) return ok(); ponDado(n, i); i < DD.n - 1 ? requestAnimationFrame(paso) : ok(); }; paso(); }); },
    guardaDado() { if (dado.hidden) return; const yo = ++turno, f = () => { if (yo === turno) dado.hidden = sombra.hidden = true; }; quieto ? f() : dado.animate([{opacity: 1}, {opacity: 0}], 220).onfinish = f; },
    insignias(L) { CATEGORIAS.forEach(c => EST[c].classList.toggle("si", L.includes(c))); },
    punto(c) { const l = Db.LUGAR["a" + CATEGORIAS.indexOf(c) * 5], [x, y] = P3(l.x / 100, .2, l.y / 100), r = M.getBoundingClientRect(), k = r.width / DATOS.vistas.mesa.w; return [r.left + x * k, r.top + y * k]; },
    async gana(c) { const l = Db.LUGAR["a" + CATEGORIAS.indexOf(c) * 5], [x, y, e] = P3(l.x / 100, .2, l.y / 100), [fx, fy, fw, fh] = DATOS.figuras[c], col = Db.color(c); EST[c].classList.add("si"); if (quieto) return;
      brillo(x, y, e * 1.5, 1800, col); brillo(fx + fw / 2, fy + fh * .6, e * 1.7, 1900, "#FFD98A"); EST[c].animate([{transform: "none"}, {transform: "translateY(-34px) scale(1.07)", easing: "ease-in-out"}, {transform: "none"}], {duration: 1700, easing: "ease-out"});
      const m = div("me", M, "img"); m.src = Db.emblema(c); m.style.cssText = `left:${x - e * .5}px;top:${y - e * .5}px;width:${e}px;height:${e}px`; await m.animate([{transform: "scale(.68)", opacity: 0}, {transform: "translateY(-50px) rotateY(180deg)", opacity: 1, offset: .4}, {transform: "translateY(-50px) rotateY(360deg)", opacity: 1, offset: .75}, {transform: "rotateY(360deg) scale(.68)", opacity: 0}], {duration: 1700, easing: "ease-in-out"}).finished.catch(() => {}); m.remove(); },
    fiesta() { if (quieto) return; for (let i = 0; i < 60; i++) { const p = div("pa", raiz), a = Math.random() * E, r = (.1 + Math.random() * .4) * W, h = (.25 + Math.random() * .45) * H, x = r * Math.cos(a); p.style.cssText = `left:${W * (1 - hueco.x) / 2}px;top:${H * .55}px`; p.animate([{transform: "none", easing: "cubic-bezier(.2,.7,.5,1)"}, {transform: `translate(${x * .6}px,${-h}px) rotate(200deg)`, offset: .35, easing: "cubic-bezier(.5,0,.9,.6)"}, {transform: `translate(${x}px,${H * .5}px) rotate(700deg)`, opacity: 0}], {duration: 2200 + Math.random() * 1600, delay: Math.random() * 300, fill: "backwards"}).onfinish = () => p.remove(); } },
  };
  acoge(); ro.observe(caja); mide(); return api;
}
