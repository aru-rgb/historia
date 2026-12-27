/* La subida al Olimpo en 3D: un monte con una escalinata de mármol en espiral, un rellano por rango y el templo en la cima.
   El relieve está tallado y horneado de antemano (herramientas/olimpo/hornear.py); las texturas son fotografías CC0; los materiales
   están en olimpo/materiales.js, y la atmósfera, las nubes y el revelado, en olimpo/camara.js. Lo abre olimpo.js, que es quien lleva
   la ficha, los botones y el teclado. Si el dispositivo no puede con ello, olimpo.js deja la escalera plana. */
import * as T from "./three/three.js";
import {monte, piedra, canto, sierra, geometria, monteL, piedraL, cantoL, uAmb} from "./olimpo/materiales.js";
import {Camara, CIELO} from "./olimpo/camara.js";

/* ---------- El camino ----------
   Espiral que sube hacia la derecha vista desde fuera. i = 0 es el primer rango; entre rango y rango hay siete peldaños.
   Las medidas se repiten en herramientas/olimpo/hornear.py. */
const N = 50, PASO = 6.5, R0 = 46, R1 = 19.5, SUBE = 1.5, ANCHO = 4.8, CIMA = SUBE * N + 2.6;
const radio = i => R0 - (R0 - R1) * i / N, giro = i => -PASO * N / (R0 - R1) * Math.log(radio(i) / R0);
const altura = i => i < 0 ? i * .42 : i * SUBE;
const punto = (i, d = 0, h = 0) => { const a = giro(i), r = radio(i) + d; return new T.Vector3(r * Math.cos(a), altura(i) + h, -r * Math.sin(a)); };
const fuera = i => new T.Vector3(Math.cos(giro(i)), 0, -Math.sin(giro(i))), arriba = i => new T.Vector3(-Math.sin(giro(i)), 0, -Math.cos(giro(i)));

/* ---------- Azar repetible y dibujos ---------- */
const azar = s => { let x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function lienzo(w, h, f) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
// la placa del pedestal: letras talladas en el mármol
function placa(num, nombre, color, si, marmol) {
  return lienzo(640, 280, (g, w, h) => {
    g.drawImage(marmol, 80 + num * 7 % 200, num * 53 % 500, 640, 280, 0, 0, w, h); g.fillStyle = si ? "rgba(255,246,226,.30)" : "rgba(30,34,44,.70)"; g.fillRect(0, 0, w, h);
    const talla = (f, lw) => { g.save(); g.translate(1.6, 2.2); g.fillStyle = g.strokeStyle = si ? "rgba(255,255,255,.75)" : "rgba(150,160,180,.35)"; f(); g.restore(); g.fillStyle = g.strokeStyle = lw || (si ? "#3b2f1c" : "#d8dce6"); f(); };
    g.lineWidth = 7; talla(() => g.strokeRect(20, 20, w - 40, h - 40), color); g.lineWidth = 2; talla(() => g.strokeRect(34, 34, w - 68, h - 68));
    g.textAlign = "center"; g.font = "700 92px Outfit,sans-serif"; talla(() => g.fillText(num, w / 2, 130)); let t = 66; do g.font = `600 ${t}px Outfit,sans-serif`; while (g.measureText(nombre).width > w - 96 && --t > 26); talla(() => g.fillText(nombre, w / 2, 216));
  });
}
const estandarte = color => lienzo(256, 800, (g, w, h) => {
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 120); g.lineTo(0, h); g.closePath(); g.save(); g.clip(); const c = new T.Color(color), z = {h: 0, s: 0, l: 0}; c.getHSL(z); c.setHSL(z.h, z.s * .62, z.l * .55); g.fillStyle = "#" + c.getHexString(); g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${.05 + azar(y) * .09})`; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,240,220,${azar(x + 9) * .07})`; g.fillRect(x, 0, 1, h); }
  const s = g.createLinearGradient(0, h * .6, 0, h); s.addColorStop(0, "rgba(40,30,20,0)"); s.addColorStop(1, "rgba(40,30,20,.45)"); g.fillStyle = s; g.fillRect(0, 0, w, h); g.restore();
  g.strokeStyle = "#a8843c"; g.lineWidth = 20; g.stroke(); g.lineWidth = 8; g.beginPath(); g.arc(w / 2, 260, 58, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 22, 260 + Math.sin(a) * 22); g.lineTo(w / 2 + Math.cos(a) * 50, 260 + Math.sin(a) * 50); g.stroke(); }
});
// ramas de ciprés, dibujadas aguja a aguja
const ramas = () => lienzo(256, 256, (g, w) => { g.lineCap = "round"; for (let k = 0; k < 46; k++) { const y0 = w - 6 - azar(k) * 175, l = (azar(k + 9) > .5 ? 1 : -1), L = 40 + azar(k + 3) * 74, a = -.75 - azar(k + 5) * .6; for (let j = 0; j < 40; j++) { const f = j / 40, x = w / 2 + l * Math.cos(a) * L * f, y = y0 + Math.sin(a) * L * f, b = a + (azar(k * 41 + j) - .5) * 2.1, m = 7 + azar(k + j * 3) * 11, v = 34 + azar(k * 7 + j) * 44; g.strokeStyle = `rgb(${v * .72},${v},${v * .5})`; g.lineWidth = 1.6 + azar(j) * 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * Math.cos(b) * m, y + Math.sin(b) * m); g.stroke(); } } });
const briznas = () => lienzo(256, 128, (g, w, h) => { g.lineCap = "round"; for (let k = 0; k < 130; k++) { const x = 18 + azar(k) * (w - 36), l = 34 + azar(k + 4) * 82, d = (azar(k + 8) - .5) * 58, s = azar(k + 2) > .55, v = 70 + azar(k + 6) * 60; g.strokeStyle = s ? `rgb(${v * 1.25},${v * 1.08},${v * .62})` : `rgb(${v * .72},${v * .86},${v * .42})`; g.lineWidth = 1.3 + azar(k + 1) * 1.5; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + d * .2, h - l * .6, x + d, h - l); g.stroke(); } });

/* ---------- Piezas de piedra ---------- */
// columna dórica: veinte estrías de verdad, éntasis, collarino, equino y ábaco
function columna(r, h, estrias = 20, fino = 4) {
  const S = estrias * fino, Q = 10, c = new T.CylinderGeometry(1, 1, h, S, Q, true), p = c.attributes.position;
  for (let k = 0; k < p.count; k++) { const y = p.getY(k) / h + .5, a = Math.atan2(p.getZ(k), p.getX(k)), f = (a / (Math.PI * 2) * estrias % 1 + 1) % 1, e = r * (1 - .17 * y - .05 * y * y + .055 * Math.sin(Math.PI * y)) * (1 - .075 * Math.sin(Math.PI * f)); p.setX(k, Math.cos(a) * e); p.setZ(k, Math.sin(a) * e); }
  c.computeVertexNormals(); c.translate(0, h / 2, 0);
  const a = new T.RoundedBoxGeometry(r * 2.45, r * .36, r * 2.45, 1, r * .04).translate(0, h + r * .5, 0), b = new T.CylinderGeometry(r * 1.17, r * .82, r * .36, 40, 3).translate(0, h + r * .14, 0), z = new T.CylinderGeometry(r * .84, r * .82, r * .1, 40).translate(0, h - r * .12, 0);
  return une([c, a, b, z]);
}
const une = L => T.mergeGeometries(L.map(x => { const g = x.index ? x.toNonIndexed() : x; Object.keys(g.attributes).forEach(k => /^(position|normal|uv)$/.test(k) || g.deleteAttribute(k)); return g; }));
const bloque = (w, h, d, r = .04) => new T.RoundedBoxGeometry(w, h, d, 1, r);
const fronton = (w, h, fondo) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new T.ExtrudeGeometry(s, {depth: fondo, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 1}).translate(0, 0, -fondo / 2); };

/* ---------- Lo que se descarga ---------- */
const AQUI = new URL("./olimpo/", import.meta.url).href;
async function trae(chica) {
  const L = new T.TextureLoader(), una = (n, opc = {}) => L.loadAsync(AQUI + n + ".webp").then(t => { t.colorSpace = opc.color ? T.SRGBColorSpace : T.NoColorSpace; if (!opc.suelta) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; } else { t.flipY = false; t.wrapS = T.RepeatWrapping; t.anisotropy = 4; } return t; });
  const c = {color: 1}, s = {suelta: 1}, sc = {suelta: 1, color: 1}, bin = n => fetch(AQUI + n).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); });
  const [roca, rocaN, liquen, hierba, hierbaN, tierra, nieveN, marmol, marmolN, relieve, sombra, dia, tarde, cocida, cocidaN, malla, nube] = await Promise.all([una("roca", c), una("roca-n"), una("liquen", c), una("hierba", c), una("hierba-n"), una("tierra", c), una("nieve-n"), una("marmol", c), una("marmol-n"), una("relieve", s), una("sombra", s), una("cielo-dia", sc), una("cielo-tarde", sc), una("roca-cocida", s), una("roca-cocida-n", s), bin("malla.bin"), bin("nube.bin")]);
  cocida.wrapS = cocidaN.wrapS = relieve.wrapS = sombra.wrapS = T.ClampToEdgeWrapping; if (chica) [cocida, cocidaN].forEach(t => { const c = document.createElement("canvas"); c.width = 4096; c.height = 512; c.getContext("2d").drawImage(t.image, 0, 0, 4096, 512); t.image = c; t.needsUpdate = true; });   // en el móvil, menos memoria
  return {tx: {roca, rocaN, liquen, hierba, hierbaN, tierra, nieveN, marmol, marmolN, relieve, sombra, dia, tarde, cocida, cocidaN}, malla, nube: new Uint8Array(nube)};
}

/* ---------- La escena ---------- */
export async function crear(caja, {rangos, yo, avance, sup, quieto, traduce, alTocar, alMover, alArrastrar}) {
  const movil = matchMedia("(pointer:coarse)").matches || innerWidth < 760, {tx, malla, nube} = await trae(movil); if (!caja.isConnected) return null;
  const lienzoGL = document.createElement("canvas");
  const R = new T.WebGLRenderer({canvas: lienzoGL, antialias: false, powerPreference: "high-performance"});
  let nitidez = Math.min(devicePixelRatio || 1, movil ? 1.35 : 1.5) * (window.OLIMPO_3D < 1 ? window.OLIMPO_3D : 1); /* en las pruebas, más pequeño */ R.setPixelRatio(1); R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false;
  caja.append(lienzoGL);
  const E = new T.Scene(), encima = new T.Scene(), C = new T.PerspectiveCamera(42, 1, .5, 1100), total = rangos.length, tocables = [], K = new Camara(R, {movil, nube});
  K.cielo.cDia.value = tx.dia; K.cielo.cTar.value = tx.tarde; const mar = piedra(tx), marG = piedra(tx, {escala: .21}), cantoM = canto(tx);
  const parejas = new Map([[mar, piedraL(tx)], [marG, piedraL(tx, {escala: .21})], [cantoM, cantoL(tx)]]), cambian = [], soloFoto = [], soloMarcha = []; let ligera = null;
  const modo = l => { if (l === ligera) return; ligera = l; cambian.forEach(([m, a, b]) => { m.material = l ? b : a; }); soloFoto.forEach(m => { m.visible = !l; }); soloMarcha.forEach(m => { m.visible = l; }); };

  /* cielo: dos fotografías, la de la mañana abajo y la del atardecer en la cumbre */
  const boveda = new T.Mesh(new T.SphereGeometry(10, 32, 20), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, uniforms: K.cielo, vertexShader: "varying vec3 d;void main(){d=position;vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=q.xyww;}",
    fragmentShader: "varying vec3 d;" + CIELO + "void main(){vec3 v=normalize(d);vec3 c=cielo(v,0.);float s=max(dot(v,cSol),0.);c+=mix(vec3(1.,.86,.62),vec3(1.,.66,.38),cP)*(pow(s,260.)*1.6+pow(s,24.)*.22);c=mix(neblina(v),c,smoothstep(.035,.21,v.y));gl_FragColor=vec4(c,1.);}"}));
  boveda.frustumCulled = false; boveda.renderOrder = -10; E.add(boveda);
  // luz ambiente sacada de esos mismos cielos, con el reflejo claro del mar de nubes por debajo
  const pm = new T.PMREMGenerator(R), entorno = [[tx.dia, .5986], [tx.tarde, .70]].map(([t, u]) => { const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"); g.drawImage(t.image, 0, 0, 512, 142); g.drawImage(t.image, 0, t.image.height * .80, t.image.width, 6, 0, 112, 512, 20); const d = g.createLinearGradient(0, 118, 0, 256); d.addColorStop(0, "rgba(176,182,192,.0)"); d.addColorStop(.12, "rgb(168,172,182)"); d.addColorStop(1, "rgb(120,124,134)"); g.fillStyle = d; g.fillRect(0, 118, 512, 138); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.mapping = T.EquirectangularReflectionMapping; const r = pm.fromEquirectangular(x); x.dispose(); r.sol = u;
    // esa misma luz resumida (armónicos de primer orden), con el sol en el acimut cero: es la que usan los materiales ligeros
    const px = g.getImageData(0, 0, 512, 256).data, S = r.luz = [0, 1, 2, 3].map(() => [0, 0, 0]); for (let y = 2; y < 256; y += 4) for (let w = 2; w < 512; w += 4) { const e = (.5 - y / 256) * Math.PI, a = (w / 512 - u) * Math.PI * 2, ce = Math.cos(e), d = ce * Math.PI / 64 * Math.PI / 64, D = [1, ce * Math.cos(a), Math.sin(e), ce * Math.sin(a)]; for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) S[k][c] += Math.pow(px[(y * 512 + w) * 4 + c] / 255, 2.2) * d * D[k] / (k ? Math.PI * 2 : Math.PI * 4); }
    return r; }); pm.dispose();

  /* luces */
  const sol = new T.DirectionalLight(0xffd2a0, 5), llama = new T.PointLight(0xff9a3c, 0, 15, 2);
  sol.castShadow = true; sol.shadow.mapSize.setScalar(movil ? 1280 : 2560); Object.assign(sol.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 200}); sol.shadow.bias = -.0004; sol.shadow.normalBias = .07; sol.shadow.radius = 2.2; E.add(sol, sol.target, llama);

  /* el monte: la malla tallada, con su relieve fino y sus sombras en textura */
  {
    const g = geometria(malla, movil ? 2 : 1), m = new T.Mesh(g, monte(tx)), l = new T.Mesh(geometria(malla, movil ? 4 : 2), monteL(tx)); m.renderOrder = 5;
    // en la foto, primero solo su profundidad y al final su color: así cada punto de roca se calcula una sola vez
    const z = new T.Mesh(g, new T.MeshBasicMaterial({colorWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1})); z.renderOrder = -5; [m, l, z].forEach(x => { x.frustumCulled = false; }); m.receiveShadow = m.castShadow = l.receiveShadow = l.castShadow = true;
    soloFoto.push(m, z); soloMarcha.push(l); E.add(m, l, z);
  }

  const uT = {value: 0}, uTf = {value: 0}, uP = {value: null}, uR = {value: new T.Vector2()}, uL = {value: -1}, uE = {value: 500};
  /* cordilleras al fondo, para que el monte no esté solo en el cielo */
  {
    const h2 = (x, y) => azar(x * 157 + y * 113 + 5), ru = (x, y) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, w = y - b; u *= u * (3 - 2 * u); w *= w * (3 - 2 * w); return (h2(a, b) * (1 - u) + h2(a + 1, b) * u) * (1 - w) + (h2(a, b + 1) * (1 - u) + h2(a + 1, b + 1) * u) * w; };
    const risco = (x, y) => { let s = 0, a = .52, k = 1, p = 1; for (let o = 0; o < 6; o++) { let v = 1 - Math.abs(ru(x * k + o * 17, y * k + o * 9) * 2 - 1); v *= v; s += v * a * p; p = Math.min(1, v * 1.5); a *= .5; k *= 2.07; } return s; };
    const A = movil ? 260 : 620, B = movil ? 26 : 64, V = new Float32Array((A + 1) * (B + 1) * 3), X = []; for (let a = 0, k = 0; a <= A; a++) for (let b = 0; b <= B; b++, k++) { const an = a / A * Math.PI * 2, r = 165 + Math.pow(b / B, 1.25) * 420, x = Math.cos(an) * r, z = Math.sin(an) * r, s = risco(x * .0068 + 40, z * .0068 + 40); V.set([x, -74 + Math.min(1, b / B * 5) * (18 + s * (66 + r * .13)), z], k * 3); if (a < A && b < B) { const s = a * (B + 1) + b; X.push(s, s + 1, s + B + 1, s + 1, s + B + 2, s + B + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(V, 3)); g.setIndex(X); g.computeVertexNormals(); const m = new T.Mesh(g, sierra(tx)); m.frustumCulled = false; E.add(m);
  }

  /* el terreno bajo la escalinata: por dentro llega hasta la pared y por fuera la calza con roca */
  [[[-2.1, -.5], [-3, -.42], [-4.4, -.1], [-6.4, .9]], [[2.0, -.5], [2.42, -.42], [2.7, -.75], [2.9, -1.3], [2.84, -1.95], [2.6, -2.6], [1.7, -3.1]]].forEach((perfil, l) => {
    const F = (movil ? 5 : 11) * N, V = [], X = [], B = perfil.length; for (let a = 0; a <= F; a++) { const i = -.6 + a / F * (N - .2); perfil.forEach(([d, h], b) => { const q = b ? azar(a * 7 + b * 31 + l * 900) - .5 + (azar(Math.floor(a / 4) * 13 + b * 5 + l * 77) - .5) * 1.3 : 0, p = punto(i, d + q * .42 + (l ? Math.sin(a * .21) * .07 + Math.sin(a * .083 + 2) * .1 : 0), h + q * .3); V.push(p.x, p.y, p.z); if (a < F && b < B - 1) { const s = a * B + b; X.push(s, s + B, s + 1, s + 1, s + B, s + B + 1); } }); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(V), 3)); g.setIndex(X); g.computeVertexNormals(); const n = g.attributes.normal, w = n.getY(1) < 0 ? -1 : 1; if (w < 0) for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
    const m = new T.Mesh(g, cantoM); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; E.add(m);
  });

  /* la escalinata */
  const O = new T.Object3D(), blanco = new T.Color(1, 1, 1), oscuro = new T.Color(.52, .52, .52), cc = new T.Color(), color = rangos.map(r => new T.Color(r.color));
  const pone = (malla, k, p, o, sx = 1, sy = 1, sz = 1) => { O.position.copy(p); O.rotation.set(0, o, 0); O.scale.set(sx, sy, sz); O.updateMatrix(); malla.setMatrixAt(k, O.matrix); };
  const gira = i => giro(i) - Math.PI / 2 + Math.PI;           // eje x a lo largo del camino, eje z hacia fuera
  const varias = (g, m, n, sombra = true) => { const x = new T.InstancedMesh(g, m, n); x.castShadow = x.receiveShadow = sombra; x.frustumCulled = false; E.add(x); return x; };
  const losa = varias(bloque(3.2, 2.2, ANCHO, .05).translate(0, -1.1, 0), mar, N), PEL = 7, pel = varias(bloque(.74, 2, ANCHO - .5, .035).translate(0, -1, 0), mar, (N - 1) * PEL + 9);
  const filete = varias(bloque(3.26, .1, ANCHO + .06, .03), new T.MeshStandardMaterial({roughness: .42, metalness: .85}), N), copa = varias(T.mergeGeometries([new T.CylinderGeometry(.42, .16, .4, 28).translate(0, 1.25, 0), new T.CylinderGeometry(.09, .2, 1.1, 20).translate(0, .55, 0), new T.CylinderGeometry(.34, .38, .12, 28).translate(0, .06, 0)]), new T.MeshStandardMaterial({color: 0x8a6a3a, roughness: .46, metalness: .9}), N * 2);
  const FU = [], FT = [], FI = [];
  for (let i = 0; i < N; i++) {
    pone(losa, i, punto(i), gira(i)); pone(filete, i, punto(i, 0, -.2), gira(i)); if (i < N - 1) for (let k = 0; k < PEL; k++) { const f = i + .26 + .48 * (k + .5) / PEL; pone(pel, i * PEL + k, punto(f, 0, 0).setY(altura(i) + SUBE * (k + 1) / (PEL + 1)), gira(f)); }
    [-1, 1].forEach((l, j) => { const p = punto(i, l * (ANCHO / 2 - .45)).addScaledVector(arriba(i), l * 1.25); pone(copa, i * 2 + j, p, 0); FU.push(p.x, p.y + 1.36, p.z); FT.push(1); FI.push(i); });
  }
  for (let k = 0; k < 9; k++) { const f = N - 1 + .28 + k * .12, h = altura(N - 1) + (CIMA - .4 - altura(N - 1)) * (k + 1) / 9; pone(pel, (N - 1) * PEL + k, punto(f, -k * .28).setY(h), gira(f), 1.25, 2, 1); pel.setColorAt((N - 1) * PEL + k, blanco); }   // el último tramo, hasta la explanada
  /* cómo se mira cada rellano: el pedestal queda vuelto hacia la cámara */
  let sucio = true, sel = yo; const grupos = [], mira = i => fuera(i).multiplyScalar(.8).addScaledVector(arriba(i), -.6).normalize();
  // escudos de metal esmaltado: reciben la luz del lugar; los que faltan quedan en bronce oscuro
  const mEsc = () => { const m = new T.MeshStandardMaterial({transparent: true, alphaTest: .35, side: T.DoubleSide, roughness: .36, metalness: .3, bumpScale: 2.2}), u = {g: {value: 1}}; m.onBeforeCompile = s => { s.uniforms.g = u.g; s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float g;").replace("#include <map_fragment>", "#include <map_fragment>\n{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb*1.12,vec3(.95,.86,.74)*(l*.42+.012),g);}").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*mix(.20,.04,g);"); }; m.userData.g = u.g; m.customProgramCacheKey = () => "olimpo-escudo"; return m; };
  const carga = new T.TextureLoader(), plano = new T.PlaneGeometry(1, 1), ped = une([bloque(2.7, 1.25, 1.1).translate(0, .72, 0), bloque(3, .16, 1.4, .03).translate(0, .08, 0), bloque(3, .16, 1.4, .03).translate(0, 1.4, 0)]);
  const pedM = varias(ped, mar, N);
  rangos.forEach((r, i) => {
    const fin = i >= N, G = new T.Group(); G.userData.i = i;
    if (!fin) { const m = mira(i), a = Math.atan2(m.x, m.z); G.position.copy(punto(i, -.75)); G.rotation.y = a; pone(pedM, i, G.position, a);
      G.userData.placa = new T.Mesh(plano, new T.MeshStandardMaterial({roughness: .6})); G.userData.placa.scale.set(2.56, 1.08, 1); G.userData.placa.position.set(0, .73, .57); G.add(G.userData.placa); }
    const e = new T.Mesh(plano, mEsc()); e.scale.setScalar(fin ? 7.6 : 4.1); e.position.y = fin ? 5.4 : 3.45; e.position.z = .1; e.visible = false; e.castShadow = true; e.renderOrder = 3; G.add(e); G.userData.escudo = e;
    carga.load(r.img, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; e.material.map = e.material.bumpMap = t; e.material.needsUpdate = true; e.visible = true; sucio = true; pide(); });
    const z = new T.Mesh(new T.PlaneGeometry(fin ? 9 : 3.4, fin ? 9 : 5.6), new T.MeshBasicMaterial({visible: false})); z.position.y = fin ? 6 : 2.8; z.position.z = .7; z.userData.i = i; G.add(z); tocables.push(z);
    E.add(G); grupos.push(G);
  });

  /* un templete donde empieza cada categoría, con sus estandartes */
  const telas = [], tela = new T.PlaneGeometry(.95, 3.1, 10, 26);
  rangos.slice(0, N).forEach((r, i) => {
    if (i && rangos[i - 1].cat === r.cat) return;
    const G = new T.Group(), m = mira(i), q = [], est = estandarte(r.color), mt = new T.MeshStandardMaterial({map: est, alphaTest: .5, roughness: .95, side: T.DoubleSide}); G.position.copy(punto(i, -.75)).addScaledVector(m, -1.15); G.rotation.y = Math.atan2(m.x, m.z);
    mt.onBeforeCompile = s => { s.uniforms.t = uTf; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float t;").replace("#include <beginnormal_vertex>", "float k=.5-uv.y,ka=(1.-uv.y);vec3 objectNormal=normalize(vec3(-cos(position.x*9.+uv.y*3.+t*1.3)*.62*(.25+ka),0.,1.));").replace("#include <begin_vertex>", "vec3 transformed=position;transformed.z+=sin(position.x*9.+uv.y*3.+t*1.3)*.07*(.25+ka)+sin(uv.y*5.-t*1.9)*.09*ka*ka;transformed.x+=sin(t*1.1+uv.y*2.)*.05*ka;"); }; mt.customProgramCacheKey = () => "olimpo-tela";
    [-2.15, 2.15].forEach(x => { q.push(columna(.27, 5.6, 16, 3).translate(x, 0, 0)); const s = new T.Mesh(tela, mt); s.position.set(x, 3.7, .42); G.add(s); telas.push(s); });
    q.push(bloque(5.6, .5, 1.05).translate(0, 5.99, 0), bloque(5.95, .14, 1.35, .03).translate(0, 6.3, 0), fronton(5.8, 1.45, .95).translate(0, 6.38, 0)); G.add(new T.Mesh(une(q), mar), new T.Mesh(new T.SphereGeometry(.2, 24, 16).translate(0, 8, 0), new T.MeshStandardMaterial({color: 0xb98a3c, roughness: .34, metalness: 1})), new T.Mesh(new T.CylinderGeometry(.44, .44, .07, 40).rotateX(Math.PI / 2).translate(0, 6.86, .54), new T.MeshStandardMaterial({color: r.color, roughness: .4, metalness: .9})));
    G.traverse(x => { if (x.isMesh) x.castShadow = x.receiveShadow = true; }); E.add(G);
  });

  const hoja = m => { m.alphaToCoverage = true; const a = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { a.call(m, s, r); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;").replace("#include <opaque_fragment>", "outgoingLight+=diffuseColor.rgb*directionalLights[0].color*.045;\n#include <opaque_fragment>"); }; m.customProgramCacheKey = () => "olimpo-hoja" + a; return m; };
  /* vegetación y piedras: cipreses y matas donde hay tierra, cantos caídos por todo el camino */
  {
    const n = movil ? 170 : 420, cartas = []; for (let k = 0; k < 46; k++) { const y = .35 + 3.5 * Math.pow(k / 46, .92), an = .62 * Math.pow(1 - k / 47, .62) * (.8 + azar(k) * .4), a = k * 2.4, c = new T.PlaneGeometry(.95, 1.25).rotateX(-.18 - azar(k + 3) * .3).translate(0, .2, an * .55).rotateY(a).translate(0, y, 0), p = c.attributes.position, q = c.attributes.normal; for (let j = 0; j < 4; j++) { const v = new T.Vector3(p.getX(j), (p.getY(j) - y) * .5 + .25, p.getZ(j)).normalize(); q.setXYZ(j, v.x, v.y, v.z); } cartas.push(c); }
    const x = varias(une([...cartas, new T.CylinderGeometry(.06, .12, 1.2, 7).translate(0, .5, 0)]), hoja(new T.MeshStandardMaterial({map: ramas(), alphaTest: .3, roughness: 1, side: T.DoubleSide})), n);
    for (let k = 0; k < n; k++) { const bajo = k % 4, i = bajo ? -44 + azar(k + 7) * 43 : Math.floor(azar(k + 7) * 32) + .36 + azar(k + 9) * .28, s = bajo ? .55 + azar(k + 33) * 1.0 : .3 + azar(k + 33) * .28, p = punto(i, bajo ? 3.6 - azar(k) * 8 : -ANCHO / 2 - .05 - azar(k + 2) * .3, bajo ? -.75 : -.35); pone(x, k, p, azar(k) * 6, s * (.8 + azar(k + 8) * .5), s * (1 + azar(k + 5) * .55), s * (.8 + azar(k + 6) * .5)); x.setColorAt(k, cc.setRGB(.8 + azar(k + 1) * .5, .85 + azar(k + 11) * .35, .7 + azar(k + 12) * .3)); }
    const nm = movil ? 700 : 2600, mata = [0, 1, 2].map(k => { const c = new T.PlaneGeometry(.62, .34, 1, 1).translate(0, .16, 0).rotateY(k * 1.05), q = c.attributes.normal; for (let j = 0; j < 4; j++) q.setXYZ(j, 0, 1, 0); return c; }), mb = new T.MeshStandardMaterial({map: briznas(), alphaTest: .4, roughness: 1, side: T.DoubleSide, envMapIntensity: .8}), y = varias(une(mata), mb, nm); y.castShadow = false;
    mb.onBeforeCompile = s => { s.uniforms.t = uTf; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float t;").replace("#include <begin_vertex>", "vec3 transformed=position;transformed.x+=sin(t*1.7+instanceMatrix[3].x*2.+instanceMatrix[3].z)*.05*uv.y;"); }; hoja(mb);
    for (let k = 0; k < nm; k++) { const i = -20 + Math.pow(azar(k + 70), 1.25) * 52, l = azar(k + 71) > .5, d = l ? ANCHO / 2 + .12 + azar(k + 72) * .6 : -ANCHO / 2 - .05 - azar(k + 72) * .42, s = .4 + azar(k + 73) * .75, u = i < -.4 ? (azar(k + 74) - .5) * 5.4 : d; pone(y, k, punto(i, u, i < -.4 ? -.42 : -.45), azar(k + 75) * 6, s, s * (.7 + azar(k + 76) * .8), s); y.setColorAt(k, cc.setScalar(.75 + azar(k + 77) * .55)); }
    const pule = d => { const ro = new T.IcosahedronGeometry(1, d), pr = ro.attributes.position, vv = new T.Vector3(); for (let k = 0; k < pr.count; k++) { vv.fromBufferAttribute(pr, k); let s = 1; for (let c = 0; c < 9; c++) { const nx = vv.x * (azar(c) - .5) + vv.y * (azar(c + 20) - .5) + vv.z * (azar(c + 40) - .5), L = Math.hypot(azar(c) - .5, azar(c + 20) - .5, azar(c + 40) - .5), q = nx / L; if (q > .62) s = Math.min(s, .62 / q); } vv.multiplyScalar(s); pr.setXYZ(k, vv.x, vv.y, vv.z); } ro.computeVertexNormals(); return ro; };
    const nc = movil ? 500 : 1500, grande = [], chico = []; for (let k = 0; k < nc; k++) { const i = -14 + azar(k + 170) * 64.5, l = azar(k + 171) > .42, d = l ? ANCHO / 2 + .2 + azar(k + 172) * .5 : -ANCHO / 2 - .08 - azar(k + 172) * .4, g = Math.pow(azar(k + 173), 5), s = .07 + g * .55; O.position.copy(punto(i, d, -.42 + s * .25)); O.rotation.set(azar(k + 1) * 6, azar(k + 2) * 6, azar(k + 3) * 6); O.scale.set(s, s * (.55 + azar(k + 4) * .5), s * (.7 + azar(k + 5) * .6)); O.updateMatrix(); (s > .2 ? grande : chico).push([O.matrix.clone(), .75 + azar(k + 6) * .5]); }
    [[grande, movil ? 1 : 2], [chico, movil ? 0 : 1]].forEach(([L, d]) => { const z = varias(pule(d), cantoM, L.length); L.forEach(([m, c], k) => { z.setMatrixAt(k, m); z.setColorAt(k, cc.setScalar(c)); }); });
  }

  /* el templo */
  const templo = new T.Group(), frente = fuera(N - 1).multiplyScalar(Math.cos(.95)).addScaledVector(arriba(N - 1), Math.sin(.95));
  {
    const oro = new T.MeshStandardMaterial({color: 0xe0b45c, roughness: .4, metalness: .85}), W = 15, D = 11.5, H = 7.6, P = [], y0 = 1.8 + H + .42;
    [0, 1, 2, 3].forEach(k => P.push(bloque(W + 5.6 - k * 1.3, .55, D + 5.6 - k * 1.3, .05).translate(0, .28 + k * .55 - .4, 0)));
    // arquitrabe, friso con triglifos, cornisa y frontón
    P.push(bloque(W + 1.1, .62, D + 1.1, .04).translate(0, y0 + .31, 0), bloque(W + 1.0, .66, D + 1.0, .03).translate(0, y0 + .97, 0), bloque(W + 1.3, .09, D + 1.3, .02).translate(0, y0 + .66, 0), bloque(W + 2.3, .26, D + 2.3, .05).translate(0, y0 + 1.45, 0), fronton(W + 2.1, 3.3, D + 1.3).translate(0, y0 + 1.6, 0));
    const tri = (x, z, g) => [-.17, 0, .17].forEach(o => P.push(bloque(.13, .6, .1, .03).translate(o, 0, 0).rotateY(g).translate(x, y0 + .98, z))); for (let k = 0; k <= 12; k++) { const x = (k / 12 - .5) * (W + .5); [-1, 1].forEach(s => tri(x, s * (D + 1.06) / 2, 0)); } for (let k = 0; k <= 9; k++) { const z = (k / 9 - .5) * (D + .5); [-1, 1].forEach(s => tri(s * (W + 1.06) / 2, z, Math.PI / 2)); }
    [-3, -1.8, 1.8, 3].forEach(x => [-1, 1].forEach(z => P.push(columna(.62, H).translate(x * W / 6.6, 1.8, z * D / 2.3)))); [-3, 3].forEach(x => [-.34, .34].forEach(z => P.push(columna(.62, H).translate(x * W / 6.6, 1.8, z * D / 2.3))));
    // la cella: paredes y fondo, con la luz dentro
    P.push(bloque(.6, H + .3, D * .62).translate(-W * .33, 1.8 + H / 2, -D * .08), bloque(.6, H + .3, D * .62).translate(W * .33, 1.8 + H / 2, -D * .08), bloque(W * .7, H + .3, .6).translate(0, 1.8 + H / 2, -D * .36));
    templo.add(new T.Mesh(une(P), marG)); const suelo = new T.Mesh(new T.CylinderGeometry(13.4, 14.2, 1.6, 72, 1).translate(0, -1.1, 0), marG); templo.add(suelo);
    const f = [new T.CylinderGeometry(1.05, 1.05, .16, 56).rotateX(Math.PI / 2).translate(0, y0 + 2.75, D / 2 + .78)]; for (let k = 0; k < 16; k++) f.push(new T.BoxGeometry(.1, k % 2 ? .5 : .8, .08).translate(0, 1.5, 0).rotateZ(k * Math.PI / 8).translate(0, y0 + 2.75, D / 2 + .76)); [[0, 5.35], [-W / 2 - .9, 1.95], [W / 2 + .9, 1.95]].forEach(([x, y]) => { for (let k = -2; k <= 2; k++) f.push(new T.SphereGeometry(1, 14, 10).scale(.1, .55 - Math.abs(k) * .09, .06).translate(0, .5, 0).rotateZ(k * .42).translate(x, y0 + y - .35, D / 2 + .7)); });
    templo.add(new T.Mesh(une(f), oro)); const luzT = new T.PointLight(0xffb060, 60, 24, 2); luzT.position.set(0, 4.6, -D * .12); templo.add(luzT);
    [-1, 1].forEach(x => { const b = new T.Mesh(une([new T.CylinderGeometry(1, .4, .9, 40).translate(0, 2.7, 0), new T.CylinderGeometry(.2, .5, 2.4, 28).translate(0, 1.2, 0), new T.CylinderGeometry(.75, .85, .25, 40).translate(0, .1, 0)]), new T.MeshStandardMaterial({color: 0x8a6a3a, roughness: .42, metalness: .95})); b.position.set(x * 7.6, -.3, 9.4); templo.add(b); const p = new T.Vector3(x * 7.6, 2.75 + CIMA, 9.4).applyAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(frente.x, frente.z)); FU.push(p.x, p.y, p.z); FT.push(2.7); FI.push(-1); });
    const alf = new T.MeshStandardMaterial({color: 0x7a1420, roughness: 1}); [0, 1, 2, 3].forEach(k => templo.add(new T.Mesh(bloque(3.2, .585, .67, .05).translate(0, .3 + k * .55 - .4, (D + 5.6 - k * 1.3) / 2 - .3), alf))); templo.add(new T.Mesh(bloque(3.2, .06, 4, .02).translate(0, -.27, D / 2 + 4.6), alf));
    templo.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); templo.position.y = CIMA; templo.rotation.y = Math.atan2(frente.x, frente.z); E.add(templo);
  }
  // la puerta de bronce, entornada, con la luz saliendo de dentro
  {
    const br = new T.MeshStandardMaterial({color: 0xa9803f, roughness: .38, metalness: 1}), z = -11.5 * .36 + .95, L = []; [-1, 1].forEach(s => { const h = [bloque(1.62, 5.4, .16, .03).translate(s * .81, 0, 0)]; [1.75, .6, -.6, -1.75].forEach(y => h.push(bloque(1.2, .9, .1, .04).translate(s * .81, y, .1), new T.SphereGeometry(.09, 12, 8).translate(s * .81, y, .18))); L.push(une(h).rotateY(s * .26).translate(s * -1.72, 4.5, z)); });
    [[-1.95, 4.6, .4, 5.9], [1.95, 4.6, .4, 5.9], [0, 7.5, 4.6, .42]].forEach(([x, y, w, h]) => { const m = new T.Mesh(bloque(w, h, 1.3), marG); m.position.set(x, y, z - .1); templo.add(m); });
    templo.add(new T.Mesh(une(L), br)); const luzP = new T.Mesh(new T.PlaneGeometry(3.4, 5.4), new T.MeshBasicMaterial({color: new T.Color(1.5, .78, .30)})); luzP.position.set(0, 4.5, z - .58); templo.add(luzP);
  }
  if (total > N) { const G = grupos[N]; G.position.copy(frente).multiplyScalar(8.4).setY(CIMA - .2); G.rotation.y = templo.rotation.y; }

  /* fuego: llamas con turbulencia, siempre vueltas hacia la cámara, con su resplandor. Se dibuja encima de la foto y la distancia guardada dice qué lo tapa */
  const TAPA = "uniform sampler2D tS;uniform vec2 re;float libre(float D){return smoothstep(-.5,-.1,texture2D(tS,gl_FragCoord.xy/re).a-D);}";
  const g3 = new T.InstancedBufferGeometry(), pg = new T.PlaneGeometry(1, 1).translate(0, .5, 0); g3.index = pg.index; g3.setAttribute("position", pg.attributes.position); g3.setAttribute("uv", pg.attributes.uv); [["o", FU, 3], ["s", FT, 1], ["n", FI, 1]].forEach(([k, a, c]) => g3.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(a), c))); g3.instanceCount = FT.length;
  const fuego = new T.Mesh(g3, new T.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: {t: uT, l: uL, tS: uP, re: uR}, vertexShader: "attribute vec3 o;attribute float s,n;uniform float l;varying vec2 u;varying float f,D;void main(){u=vec2((uv.x*2.-1.)*2.6,uv.y*2.6-.8);f=o.x*3.1+o.z*1.7;vec3 d=normalize(vec3(cameraPosition.x-o.x,0.,cameraPosition.z-o.z)),r=vec3(d.z,0.,-d.x);vec3 p=o+(r*u.x*.525+vec3(0.,u.y*1.75-.12,0.)+d*.05)*s;D=distance(p,cameraPosition);gl_Position=n<=l+.01&&D<70.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}",
    fragmentShader: TAPA + "varying vec2 u;varying float f,D;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}float b(vec2 p){return n(p)*.53+n(p*2.1+3.)*.29+n(p*4.3+7.)*.18;}void main(){float li=libre(D);if(li<=0.)discard;vec2 p=u;vec3 s=vec3(1.,.50,.17)*(.26+.03*sin(t*9.+f))*exp(-dot(p-vec2(0.,.3),p-vec2(0.,.3))*2.3)*smoothstep(2.6,1.6,length(p-vec2(0.,.3)));if(abs(p.x)<1.&&p.y>0.&&p.y<1.){float a=t*1.55+f;p.x+=(b(vec2(p.x*1.4+f,p.y*2.1-a*1.4))-.5)*1.35*p.y;float w=.60*pow(max(1.-p.y,0.),.62)*smoothstep(-.05,.16,p.y);float q=b(vec2(p.x*3.1+f*2.,p.y*3.2-a*2.3));float d=(w-abs(p.x))/(w+.05);d=d-(1.-q)*(.42+p.y*1.15);float i=smoothstep(0.,.55,d);vec3 c=mix(vec3(1.,.16,.015),vec3(1.,.46,.09),smoothstep(.0,.5,i));c=mix(c,vec3(1.,.80,.42),smoothstep(.45,1.,i)*(1.-p.y*.6));s+=1.-exp(-c*i*(1.6+2.6*i));}gl_FragColor=vec4(s*li,1.);}"})); fuego.frustumCulled = false; encima.add(fuego);
  /* polvo de nieve que arrastra el viento */
  const DN = movil ? 240 : 620, DP = new Float32Array(DN * 3), DF = new Float32Array(DN); for (let k = 0; k < DN; k++) { DP.set([azar(k) * 40, azar(k + 500) * 24, azar(k + 900) * 40], k * 3); DF[k] = azar(k + 44); } const gp = new T.BufferGeometry(); gp.setAttribute("position", new T.BufferAttribute(DP, 3)); gp.setAttribute("f", new T.BufferAttribute(DF, 1));
  const polvo = new T.Points(gp, new T.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, uniforms: {t: uT, e: uE, m: {value: 0}, tS: uP, re: uR}, vertexShader: "attribute float f;uniform float t,e;varying float a,D;void main(){vec3 w=position+vec3(t*(1.1+f),-t*(.3+f*.4),t*(.4+f*.6));w.x+=sin(t*.7+f*50.)*.8;vec3 c=modelMatrix[3].xyz;w=mod(w-c,vec3(40.,24.,40.))-vec3(20.,12.,20.)+c;vec4 q=viewMatrix*vec4(w,1.);a=smoothstep(26.,10.,-q.z)*smoothstep(1.5,4.,-q.z);D=-q.z;gl_Position=projectionMatrix*q;gl_PointSize=max(1.,e*(.016+.03*f)/-q.z);}", fragmentShader: TAPA + "varying float a,D;uniform float m;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.95,.97,1.),smoothstep(1.,.2,d)*a*m*libre(D));}"})); polvo.frustumCulled = false; encima.add(polvo);

  /* qué está subido: se enciende hasta «luz» */
  const cx = new T.Color(); let luz = -9; const nombre = r => traduce(r.nombre);
  function enciende(l) {
    if (l === luz) return; sucio = true; const antes = luz; luz = l; uL.value = Math.floor(l);
    for (let i = 0; i < N; i++) { const si = i <= l; losa.setColorAt(i, si ? blanco : oscuro); pedM.setColorAt(i, si ? blanco : oscuro); filete.setColorAt(i, si ? cx.copy(color[i]).multiplyScalar(.75) : cc.copy(color[i]).multiplyScalar(.22)); copa.setColorAt(i * 2, cc.setScalar(si ? 1 : .55)); copa.setColorAt(i * 2 + 1, cc);
      if (i < N - 1) for (let k = 0; k < PEL; k++) pel.setColorAt(i * PEL + k, i + (k + 1) / (PEL + 1) <= l + 1e-6 ? blanco : oscuro); }
    [losa, pedM, filete, copa, pel].forEach(m => { m.instanceColor.needsUpdate = true; });
    grupos.forEach((G, i) => { const si = i <= l, u = G.userData; if (antes !== -9 && si === i <= antes) return; u.escudo.material.userData.g.value = si ? 0 : 1;
      if (u.placa) { const m = u.placa.material, v = m.map; m.map = placa(rangos[i].nivel, nombre(rangos[i]), rangos[i].color, si, tx.marmol.image); if (!v) m.needsUpdate = true; if (v) v.dispose(); } });
  }

  /* ---------- Cámara ---------- */
  const cam = {f: 0, meta: 0, lejos: 1, metaL: 1}, ojo = new T.Vector3(), ve = new T.Vector3(), ojoL = new T.Vector3(), veL = new T.Vector3(); let vert = false, vuelo = null, reloj = 0;
  const TOPE = N;   // f = N es el templo
  function cerca(f) {
    const k = suave(N - 1, N, f), i = Math.min(f, N - 1), P = punto(i), n = fuera(i), t = arriba(i), d = vert ? 1.42 : 1;
    ojo.copy(P).addScaledVector(n, 11.5 * d).addScaledVector(t, -9.5 * d).setY(P.y + 5.2 * d); ve.copy(P).addScaledVector(t, vert ? .4 : 2.4).setY(P.y + (vert ? 2.2 : 2.9));
    if (k > 0) { const w = vert ? 50 : 36; ojo.lerp(ojoL.copy(frente).multiplyScalar(w).setY(CIMA + 3.6), k); ve.lerp(veL.set(0, CIMA + (vert ? 7 : 7.4), 0), k); }
  }
  function coloca() {
    cerca(cam.f); const l = cam.lejos, a = giro(Math.min(cam.f, N - 1)) - .85, D = vert ? 235 : 158;
    ojoL.set(Math.cos(a) * D, 52, -Math.sin(a) * D); veL.set(0, vert ? 40 : 41, 0); const e = l * l * (3 - 2 * l); ojo.lerp(ojoL, e); ve.lerp(veL, e);
    C.position.copy(ojo); C.lookAt(ve);
    const i = Math.min(cam.f, N), p = i / N, kt = suave(N - 1, N, i), n = fuera(Math.min(i, N - 1)).lerp(frente, kt).normalize(), t = new T.Vector3(n.z, 0, -n.x), foco = tmp.copy(i > N - .5 ? v0.set(0, CIMA + 2, 0) : punto(Math.min(i, N - 1)));
    // el sol entra rasante por la izquierda, que es lo que dibuja el relieve; más bajo y más cálido cuanto más arriba
    const pS = suave(.25, 1, p) * (1 - l * .55), S = K.cielo.cSol.value.copy(t).multiplyScalar(-1).addScaledVector(n, .46).normalize().lerp(v1.copy(ojoL).setY(0).normalize().multiplyScalar(.42).addScaledVector(v2.set(-ojoL.z, 0, ojoL.x).normalize(), 1), e).normalize().setY(.52 - pS * .22).normalize(); K.cielo.cP.value = pS;
    const am = l > .4 ? 95 : 34; if (sol.shadow.camera.right !== am) { Object.assign(sol.shadow.camera, {left: -am, right: am, top: am, bottom: -am, far: am * 5}); sol.shadow.camera.updateProjectionMatrix(); }
    if (l > .4) foco.set(0, 38, 0); sol.target.position.copy(foco); sol.position.copy(foco).addScaledVector(S, am * 2.5); sol.color.setRGB(1, .87 - pS * .17, .70 - pS * .28); sol.intensity = 5.6 - pS * .4;
    const en = entorno[pS > .5 ? 1 : 0]; E.environment = en.texture; E.environmentIntensity = 1.05 - Math.abs(pS - .5) * -.3; E.environmentRotation.y = Math.PI * 2 * (en.sol - .5) + Math.atan2(S.z, S.x);
    const uN = K.mN.uniforms; luzN.set(sol.color.r, sol.color.g, sol.color.b).multiplyScalar(5.2); ambN.set(.46 - pS * .08, .52 - pS * .14, .64 - pS * .14); uN.luz.value.copy(luzN); uN.amb.value.copy(ambN); K.mF.uniforms.ex.value = .92 + pS * .06;
    { const az = Math.atan2(S.z, S.x), co = Math.cos(az), se = Math.sin(az), q = E.environmentIntensity, L = en.luz, A = uAmb.value; A[0].fromArray(L[0]).multiplyScalar(q); A[2].fromArray(L[2]).multiplyScalar(q); [0, 1, 2].forEach(c => { A[1].setComponent(c, (L[1][c] * co - L[3][c] * se) * q); A[3].setComponent(c, (L[1][c] * se + L[3][c] * co) * q); }); }
    const y = Math.min(yo, N - 1); llama.position.copy(punto(y, 3, 3.4)).addScaledVector(arriba(y), .6); polvo.visible = l < .6; polvo.material.uniforms.m.value = suave(20, 60, foco.y) * .75;
  }
  const tmp2 = new T.Vector3(), luzN = new T.Vector3(), ambN = new T.Vector3();
  const tmp = new T.Vector3(), v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3();

  const mide = () => { const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return; vert = w / h < 1.05; R.setSize(Math.round(w * nitidez), Math.round(h * nitidez), false); K.mide(w * nitidez, h * nitidez, marcha); uR.value.set(R.domElement.width, R.domElement.height); sucio = true; C.aspect = w / h; C.fov = vert ? 46 : 40; C.updateProjectionMatrix(); uE.value = h * nitidez * .95; };
  const marca = document.createElement("div"); marca.className = "ol-aqui"; marca.innerHTML = "<b data-noi18n></b>"; marca.firstChild.textContent = traduce("Estás aquí"); caja.append(marca);
  let ultima = -1, vez = 0, pendiente = true, moviendo = false, cortes = false, marcha = .6, de = null, movio = false;
  function pinta(dt) {
    reloj += dt; const suaviza = 1 - Math.exp(-dt * 5);
    if (vuelo) { vuelo.t += dt; const k = Math.min(1, vuelo.t / vuelo.d), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; cam.f = vuelo.a + (vuelo.b - vuelo.a) * e; cam.lejos = vuelo.la * (1 - Math.min(1, e * 1.6)); if (vuelo.luz) enciende(k < 1 ? Math.min(Math.floor(cam.f), yo) : avance); if (k === 1) { const f = vuelo.fin; vuelo = null; cam.meta = cam.f; cam.metaL = 0; if (f) f(); } }
    else { cam.f += (cam.meta - cam.f) * suaviza; cam.lejos += (cam.metaL - cam.lejos) * suaviza * .6; }
    if (Math.abs(cam.f - cam.meta) < .003) cam.f = cam.meta; if (Math.abs(cam.lejos - cam.metaL) < .002) cam.lejos = cam.metaL;
    if (cortes && !vuelo && !de) { cam.f = cam.meta; cam.lejos = cam.metaL; }
    uT.value = reloj; coloca(); let huella = cam.f * 7 + cam.lejos * 31;
    grupos.forEach((G, i) => { const u = G.userData, s = i === sel, b = u.escudo; G.visible = Math.abs(i - cam.f) <= 16 || cam.lejos >= .1; const e = (i >= N ? 7.6 : 4.1) * (s ? 1.12 : 1) * (1 + (i >= N ? .2 : .5) * cam.lejos), d = e - b.scale.x; b.scale.setScalar(Math.abs(d) < .01 || cortes ? e : b.scale.x + d * suaviza); b.position.y = (i >= N ? 5.4 : 3.45) + (s || i === yo ? .14 : 0); b.material.envMapIntensity = s ? 1.5 : 1.1; if (G.visible) huella += b.scale.x * (i + 1); });
    llama.intensity = luz >= yo ? 32 : 0; C.updateMatrixWorld();
    const mueve = Math.abs(huella - ultima) > 1e-5; ultima = huella; moviendo = false;
    if (mueve && !cortes) { moviendo = pendiente = true; modo(true); uTf.value = reloj; R.shadowMap.needsUpdate = vez++ % 4 === 0; K.mueve(E, C); }
    else if (!(cortes && (de || vuelo))) { if (mueve || sucio) { K.franja = -1; pendiente = true; sucio = false; } if (pendiente) do { modo(false); if (K.franja < 0) { uTf.value = reloj; R.shadowMap.needsUpdate = true; vez = 0; } if (K.posa(E, C)) pendiente = false; } while (pendiente && !K.hay); }
    if (K.hay) { uP.value = K.act.texture; polvo.position.copy(K.C.position).add(tmp2.set(0, 0, -12).applyQuaternion(K.C.quaternion)); K.dibuja(reloj, dt, cam.lejos, encima); }
    const G = grupos[yo]; tmp.copy(G.position).setY(G.position.y + (yo >= N ? 9.6 : 6.05)).project(K.C); const ve = luz >= yo && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.1 && cam.lejos < .3; marca.classList.toggle("ve", ve); if (ve) marca.style.transform = `translate(${((tmp.x + 1) / 2 * caja.clientWidth).toFixed(1)}px,${((1 - tmp.y) / 2 * caja.clientHeight).toFixed(1)}px)`;
    alMover({f: cam.f, lejos: cam.lejos, vuelo: !!vuelo});
  }

  /* ---------- Bucle: solo cuando se ve ---------- */
  let cuadro = 0, antes = 0, visible = false, muerto = false;
  const paso = t => { cuadro = 0; if (muerto) return; if (!caja.isConnected) return fin(); const real = t - antes, dt = Math.min(.05, real / 1000 || .016); antes = t; if (real < 400) vigila(real); pinta(dt); pide(); };
  /* Si aun así no llega a unos 45 fotogramas por segundo, baja: en marcha, la nitidez del movimiento; en reposo, la de la pantalla */
  const cuenta = [0, 0], suma = [0, 0];
  const vigila = ms => { const j = moviendo ? 1 : 0; if (!j && pendiente) return; suma[j] += ms; if (++cuenta[j] < (j ? 14 : 40)) return; const m = suma[j] / cuenta[j]; cuenta[j] = suma[j] = 0; if (m < 24) return; if (j) { if (marcha > .26) { marcha = Math.max(.25, marcha * .8); K.ritmo(marcha); } } else if (nitidez > .55) { nitidez = Math.max(.5, nitidez * .8); mide(); } };
  /* Al empezar se mide lo que tarda este dispositivo, y con eso se decide la nitidez en marcha, las franjas de la foto y, si no puede con el
     movimiento, pasar de un escalón a otro fundiendo una foto con la siguiente («cortes») */
  function calibra() {
    const uno = new Uint16Array(4), reloja = (f, r) => { const t = performance.now(); f(); R.readRenderTargetPixels(r, 0, 0, 1, 1, uno); return performance.now() - t; }, M = m => { K.ritmo(m); K.mueve(E, C); };
    modo(true); reloja(() => M(.5), K.movC); reloja(() => { K.dibuja(0, 0, 1, encima); }, K.n[1]); R.shadowMap.needsUpdate = true; reloja(() => M(.3), K.movC);
    const a = Math.min(...[1, 2].map(() => reloja(() => M(.3), K.movC))), b = Math.min(...[1, 2].map(() => reloja(() => M(.6), K.movC))), pend = Math.max(.01, (b - a) / .27), fijo = Math.max(0, a - pend * .09); marcha = Math.min(1, Math.max(.3, Math.sqrt(Math.max(0, 8 - fijo) / pend)));
    cortes = window.OLIMPO_CORTES !== undefined ? !!window.OLIMPO_CORTES : fijo + pend * .09 > 34; if (window.OLIMPO_3D) marcha = .6;
    modo(false); K.franjas = 8; K.tamTira(); K.posa(E, C); K.franja = -1; const f = reloja(() => { K.posa(E, C); }, K.crudo); K.franja = -1; K.franjas = Math.min(24, Math.max(1, Math.ceil(8 * f / (cortes ? 45 : 11)))); K.tamTira();
    const d = reloja(() => { K.cuadro = 0; K.dibuja(0, 0, 1, encima); }, K.n[1]); if (d > 9 && !window.OLIMPO_3D) nitidez = Math.max(.55, nitidez * Math.sqrt(9 / d)); K.hay = false; sucio = pendiente = true; return {en_marcha_ms: +a.toFixed(1), a_060_ms: +b.toFixed(1), marcha: +marcha.toFixed(2), foto_ms: +(f * 8).toFixed(0), franjas: K.franjas, pantalla_ms: +d.toFixed(1), nitidez: +nitidez.toFixed(2), cortes};
  }
  const pide = () => { if (!cuadro && visible && !document.hidden && !muerto) cuadro = requestAnimationFrame(paso); };
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (!caja.isConnected) return fin(); pide(); }), ro = new ResizeObserver(() => { mide(); if (!muerto) pide(); }); ro.observe(caja);
  document.addEventListener("visibilitychange", pide);
  function fin() { if (muerto) return; muerto = true; cancelAnimationFrame(cuadro); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", pide); [E, encima].forEach(z => z.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) { if (m.map) m.map.dispose(); m.dispose(); } })); parejas.forEach(m => m.dispose()); Object.values(tx).forEach(t => t.dispose()); entorno.forEach(t => t.dispose()); K.fin(); R.dispose(); R.forceContextLoss(); lienzoGL.remove(); marca.remove(); }

  /* ---------- Ratón y dedo ---------- */
  const rayo = new T.Raycaster(), en = e => { const r = lienzoGL.getBoundingClientRect(); return new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  const sobre = e => { rayo.setFromCamera(en(e), C); const x = rayo.intersectObjects(tocables.filter(z => z.parent.visible), false)[0]; return x ? x.object.userData.i : -1; };
  lienzoGL.addEventListener("pointerdown", e => { if (e.button) return; de = {x: e.clientX, f: cam.f}; movio = false; });
  lienzoGL.addEventListener("pointermove", e => {
    if (!de) { if (e.pointerType === "mouse") lienzoGL.style.cursor = sobre(e) >= 0 ? "pointer" : "grab"; return; }
    if (Math.abs(e.clientX - de.x) > 6 && !movio) { movio = true; de.x = e.clientX; de.f = cam.f; vuelo = null; enciende(avance); cam.metaL = 0; try { lienzoGL.setPointerCapture(e.pointerId); } catch (_) {} lienzoGL.style.cursor = "grabbing"; }
    if (movio) { cam.meta = Math.min(TOPE, Math.max(0, de.f - (e.clientX - de.x) / caja.clientWidth * (vert ? 5 : 9))); sel = Math.min(total - 1, Math.round(cam.meta)); alArrastrar(sel); pide(); }
  });
  const suelta = e => { if (de && !movio && e.type === "pointerup") { const i = sobre(e); if (i >= 0) alTocar(i); } if (de && movio) cam.meta = Math.round(cam.meta); de = null; lienzoGL.style.cursor = "grab"; };
  ["pointerup", "pointercancel"].forEach(t => lienzoGL.addEventListener(t, suelta));
  lienzoGL.addEventListener("webglcontextlost", e => { if (!muerto) { e.preventDefault(); caja.dispatchEvent(new Event("olimpo-roto")); } });

  enciende(-1); cam.f = cam.meta = 0; cam.lejos = cam.metaL = 1; mide(); coloca(); C.updateMatrixWorld(); E.traverse(o => { if (parejas.has(o.material)) cambian.push([o, o.material, parejas.get(o.material)]); });
  // los programas de la tarjeta gráfica se preparan antes de enseñar nada, para que la subida empiece sin tirones
  for (const [l, z] of [[true, K.mov], [false, K.tira]]) { modo(l); R.setRenderTarget(z); await R.compileAsync(E, C); } R.setRenderTarget(null); if (!caja.isConnected) { fin(); return null; }
  const medida = calibra(); mide(); console.info("Olimpo:", JSON.stringify(medida)); io.observe(caja);
  return {
    ve(i) { sel = i; const b = Math.min(i, TOPE), d = Math.abs(b - cam.f); enciende(avance); if (quieto || cortes) { vuelo = null; cam.f = cam.meta = b; cam.lejos = cam.metaL = 0; } else if (d > 2.5 || cam.lejos > .3) vuelo = {t: 0, a: cam.f, b, d: Math.min(3.2, .9 + d * .06 + cam.lejos), la: cam.lejos}; else { vuelo = null; cam.meta = b; cam.metaL = 0; } pide(); },
    ya(i) { sel = i; vuelo = null; enciende(avance); cam.f = cam.meta = Math.min(i, TOPE); cam.lejos = cam.metaL = 0; pide(); },
    cima() { this.ve(TOPE); sel = Math.min(sel, total - 1); },
    subida(f) { if (cortes) { enciende(avance); sel = yo; setTimeout(() => { if (muerto || vuelo || cam.lejos < 1) return; this.ya(yo); if (f) f(); }, 1600); return pide(); }
      enciende(0); sel = yo; vuelo = {t: -.9, a: 0, b: Math.min(yo, TOPE), d: 3.4 + yo * .075, la: 1, luz: true, fin: f}; pide(); },
    monte() { vuelo = null; enciende(avance); cam.metaL = 1; if (quieto || cortes) cam.lejos = 1; pide(); },
    foto(f, lejos, ligera) { vuelo = null; enciende(avance); cam.f = cam.meta = f; cam.lejos = cam.metaL = lejos; for (let k = 0; k < 40; k++) { coloca(); pinta(.05); if (ligera && k > 0) { ultima = -1; K.k = 1; pinta(.03); return; } if (!pendiente) { K.k = 1; return; } } },   // para las pruebas
    avanza(dt) { pinta(dt); return lienzoGL; }, posicion: () => cam.f, fin,
  };
}
function suave(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
