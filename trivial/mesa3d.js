/* «Trivial histórico»: el tablero en 3D. Se carga solo si el equipo puede con él; si no, se juega en el tablero SVG de dibujo.js, que tiene las mismas casillas.
   Solo dibuja cuando algo se mueve, y baja la calidad por su cuenta si va justo. Cien unidades del SVG son aquí una; la x es la misma, y la y del SVG es la z. */
import * as T from "./three/three.js";
const {CATEGORIAS, CASILLAS, Dibujo: Db} = window.Trivial, G = Math.PI * 2 / 7, V = (x, y, z) => new T.Vector3(x, y, z), E = Math.PI * 2;
const ESTATUA = Db.EMBLEMA, ALTO = .2, suave = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, sale = t => 1 - Math.pow(1 - t, 3);
const lugar = id => { const l = Db.LUGAR[id]; return V(l.x / 100, ALTO, l.y / 100); };
const cargaImg = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
/* luz que se suma sin tocar la transparencia del lienzo, porque el fondo es de la página */
const SUMA = {blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor};
let SIL;

export async function crear(caja, {quieto = false, alPulsar = () => {}, alLento = () => {}} = {}) {
  SIL = SIL || await fetch("trivial/siluetas.json").then(r => r.json());
  const R = new T.WebGLRenderer({antialias: true, alpha: true, powerPreference: "high-performance"}), cv = R.domElement; caja.prepend(cv); cv.className = "tr-3d"; cv.setAttribute("aria-hidden", "true");
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .5, 220), loader = new T.TextureLoader();
  /* reflejos del oro: un estudio oscuro con paneles de luz cálidos y fríos */
  { const s = new T.Scene(), panel = (c, n, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(n), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({color: "#1a2338", side: T.BackSide}))); panel("#ffe3b0", 9, -6, 9, -3, 7, 4); panel("#fff3dc", 6, 7, 7, 5, 4, 6); panel("#7fb0ff", 4, 9, 3, -8, 8, 3); panel("#ffb968", 4, -9, 2, 6, 5, 5); panel("#ffe9c4", 4.5, 1, 13, 1, 9, 9);
    const g = new T.PMREMGenerator(R); S.environment = g.fromScene(s, .03).texture; g.dispose(); }
  const sol = new T.DirectionalLight("#fff0d2", 2.6); sol.position.set(-5, 11, 4); sol.castShadow = true; sol.shadow.mapSize.set(1536, 1536); sol.shadow.radius = 4; sol.shadow.bias = -.0006; sol.shadow.normalBias = .03; Object.assign(sol.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 24}); S.add(sol);
  const contra = new T.DirectionalLight("#6fa3ff", 1.3); contra.position.set(6, 4, -9); S.add(contra, new T.AmbientLight("#8fa4d8", .35));
  const oro = new T.MeshStandardMaterial({color: "#E3AE4B", metalness: 1, roughness: .24}), oroMate = new T.MeshStandardMaterial({color: "#C48E33", metalness: 1, roughness: .42}), noche = new T.MeshPhysicalMaterial({color: "#0B1730", metalness: .35, roughness: .38, clearcoat: 1, clearcoatRoughness: .12});
  const esmalte = c => new T.MeshPhysicalMaterial({color: new T.Color(c).multiplyScalar(.92), metalness: .18, roughness: .34, clearcoat: 1, clearcoatRoughness: .08});
  const oroVivo = new T.MeshStandardMaterial({color: "#F2C15C", metalness: .8, roughness: .3, emissive: "#B8741C", emissiveIntensity: .75});
  const malla = (g, m, x = 0, y = 0, z = 0, en = S, sombra = 3) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = !!(sombra & 1); o.receiveShadow = !!(sombra & 2); en.add(o); return o; };
  const torno = (P, n = 128) => new T.LatheGeometry(P.map(([x, y]) => new T.Vector2(x, y)), n);

  /* --- mesa --- */
  const mesa = new T.Group(); S.add(mesa);
  malla(torno([[0, -.34], [4.7, -.34], [5.02, -.2], [5.06, .06], [4.98, .2], [4.86, .24], [4.77, .17], [4.74, .04], [0, .04]], 160), oro, 0, 0, 0, mesa);
  { const c = document.createElement("canvas"); c.width = c.height = 1536; const x = c.getContext("2d"), g = x.createRadialGradient(768, 768, 60, 768, 768, 768); g.addColorStop(0, "#2a4680"); g.addColorStop(.55, "#14264b"); g.addColorStop(1, "#0a142b"); x.fillStyle = g; x.fillRect(0, 0, 1536, 1536); x.translate(768, 768); const k = 768 / 474; x.scale(k, k);
    // cielo grabado: rayos, órbitas y estrellas finas
    let s = 9; const az = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 520; i++) { const r = Math.sqrt(az()) * 385, a = az() * E; x.fillStyle = `rgba(255,232,180,${.08 + az() * .5})`; x.beginPath(); x.arc(r * Math.cos(a), r * Math.sin(a), .3 + az() * .9, 0, E); x.fill(); }
    x.strokeStyle = "rgba(226,178,76,.5)"; [380, 374, 104].forEach((r, i) => { x.lineWidth = i ? .7 : 1.6; x.beginPath(); x.arc(0, 0, r, 0, E); x.stroke(); }); x.lineWidth = .9; x.strokeStyle = "rgba(226,178,76,.38)"; for (let i = 0; i < 7; i++) { const a = (i + .5) * G - Math.PI / 2, px = 245 * Math.cos(a), py = 245 * Math.sin(a); [64, 72].forEach(r => { x.beginPath(); x.arc(px, py, r, 0, E); x.stroke(); }); for (let j = 0; j < 36; j++) { const b = j * E / 36; x.beginPath(); x.moveTo(px + 72 * Math.cos(b), py + 72 * Math.sin(b)); x.lineTo(px + 76 * Math.cos(b), py + 76 * Math.sin(b)); x.stroke(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = noche.clone(); m.color.set("#fff"); m.map = t; malla(new T.CircleGeometry(4.74, 128).rotateX(-Math.PI / 2), m, 0, .05, 0, mesa, 2); }
  { const n = 140, P = new T.InstancedMesh(new T.SphereGeometry(.033, 10, 8), oro, n), m = new T.Matrix4(); for (let i = 0; i < n; i++) P.setMatrixAt(i, m.makeTranslation(4.665 * Math.sin(i * E / n), .07, -4.665 * Math.cos(i * E / n))); mesa.add(P); }
  /* --- el lugar: una plaza de mármol entre columnas gigantes, sobre un mar de nubes, de noche --- */
  S.fog = new T.Fog("#0c1937", 22, 80); const lienzo = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }; let sem = 77; const az = () => (sem = sem * 16807 % 2147483647) / 2147483647;
  const SUELO = -1.15, lugarS = new T.Group(); S.add(lugarS);
  { const cielo = lienzo(2048, 1024, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h * .56); g.addColorStop(0, "#03060f"); g.addColorStop(.45, "#0a1838"); g.addColorStop(.8, "#0f234e"); g.addColorStop(.94, "#294681"); g.addColorStop(1, "#d9a662"); x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const u = az() * w, v = h * .27 + Math.sin(u / w * E) * h * .13 + (az() + az() - 1) * 75, r = 20 + az() * 60, n = x.createRadialGradient(u, v, 0, u, v, r); n.addColorStop(0, `rgba(${az() < .4 ? "255,214,160" : "140,175,255"},.05)`); n.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = n; x.fillRect(u - r, v - r, 2 * r, 2 * r); }
      for (let i = 0; i < 2600; i++) { const v = az() * h * .48; x.fillStyle = `rgba(255,${235 + az() * 20 | 0},${205 + az() * 50 | 0},${(.15 + az() * .85) * (1 - v / h * 1.7)})`; x.beginPath(); x.arc(az() * w, v, az() < .05 ? 1.7 : .35 + az() * .7, 0, E); x.fill(); } x.fillStyle = "#16294f"; x.fillRect(0, h * .56, w, h); });
    const d = malla(new T.SphereGeometry(120, 48, 32), new T.MeshBasicMaterial({map: cielo, side: T.BackSide, fog: false, toneMapped: false}), 0, -8, 0, lugarS, 0); d.rotation.y = 1.2; }
  /* suelo con taracea de oro; la sombra de la mesa va pintada */
  { const t = lienzo(2048, 2048, (x, w) => { x.translate(w / 2, w / 2); const k = w / 2 / 30; x.scale(k, k); x.fillStyle = "#111d3c"; x.beginPath(); x.arc(0, 0, 30, 0, E); x.fill();
      for (let a = 0; a < 12; a++) for (let i = 0; i < 42; i++) { const r0 = 11 + a * 1.55, b = (i + (a % 2) / 2) * E / 42; x.fillStyle = `rgba(${az() < .5 ? "150,180,240" : "0,5,20"},${az() * .17})`; x.beginPath(); x.arc(0, 0, r0 + 1.5, b, b + E / 42 - .006); x.arc(0, 0, r0, b + E / 42 - .006, b, true); x.fill(); }
      x.strokeStyle = "#d9a544"; [[10.9, .12], [11.25, .04], [16.2, .09], [20.6, .05], [21, .16], [26.5, .1]].forEach(([r, l]) => { x.lineWidth = l; x.beginPath(); x.arc(0, 0, r, 0, E); x.stroke(); });
      for (let i = 0; i < 14; i++) { x.save(); x.rotate(i * E / 14); x.fillStyle = i % 2 ? "#b98735" : "#e0b052"; x.beginPath(); x.moveTo(0, -20.2); x.lineTo(.3, -14); x.lineTo(0, -12.6); x.lineTo(-.3, -14); x.fill(); x.fillStyle = "rgba(10,18,40,.55)"; x.beginPath(); x.moveTo(0, -20.2); x.lineTo(.3, -14); x.lineTo(0, -12.6); x.fill(); x.restore(); }
      const g = x.createRadialGradient(0, 0, 7, 0, 0, 13); g.addColorStop(0, "rgba(2,5,14,.85)"); g.addColorStop(1, "rgba(2,5,14,0)"); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 13, 0, E); x.fill(); });
    malla(new T.CircleGeometry(30, 96).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({map: t, roughness: .5, metalness: .25}), 0, SUELO, 0, lugarS, 2); malla(new T.CylinderGeometry(30, 29, 2.4, 96, 1, true), new T.MeshStandardMaterial({color: "#3a4a78", roughness: .7}), 0, SUELO - 1.2, 0, lugarS, 0); malla(new T.TorusGeometry(30, .16, 8, 128).rotateX(Math.PI / 2), oro, 0, SUELO, 0, lugarS, 0); }
  const marmol = new T.MeshStandardMaterial({color: "#7f8fbd", roughness: .6, metalness: .05, envMapIntensity: .55});
  malla(torno([[0, 0], [9.4, 0], [9.4, .2], [8.4, .2], [8.4, .44], [7.4, .44], [7.4, .7], [0, .7]], 112), new T.MeshStandardMaterial({color: "#121d3b", roughness: .42, metalness: .3, envMapIntensity: .75}), 0, SUELO, 0, lugarS); [[9.4, .2], [8.4, .44], [7.4, .7]].forEach(([r, y]) => malla(new T.TorusGeometry(r, .035, 6, 128).rotateX(Math.PI / 2), oro, 0, SUELO + y, 0, lugarS, 0));
  /* columnas: abiertas por delante, para no tapar la vista */
  { const n = 26, L = [...Array(n)].map((_, i) => i * E / n + E / n / 2).filter(a => Math.abs(a) > 0 && Math.cos(a) < .62), F = 20, perfil = new T.Shape(); for (let i = 0; i <= F * 4; i++) { const a = i * E / F / 4, r = .78 - (i % 4 ? .075 * Math.sin(i % 4 * Math.PI / 4) : 0); i ? perfil.lineTo(r * Math.cos(a), r * Math.sin(a)) : perfil.moveTo(r, 0); }
    const fuste = new T.ExtrudeGeometry(perfil, {depth: 7, bevelEnabled: false}).rotateX(-Math.PI / 2), P = fuste.attributes.position; for (let i = 0; i < P.count; i++) { const k = 1 - .15 * P.getY(i) / 7; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); }
    const piezas = [[fuste, marmol, .75], [torno([[0, 0], [1.2, 0], [1.2, .32], [1.05, .36], [1.1, .5], [1.02, .62], [.86, .66], [.84, .8], [0, .8]], 32), marmol, 0], [torno([[0, 0], [.68, 0], [.74, .1], [.68, .2], [.8, .55], [1.08, .85], [1.16, .9], [1.16, 1.15], [0, 1.15]], 32), oro, 7.7]], M0 = new T.Object3D(); piezas.forEach(([g, m, y]) => { const o = new T.InstancedMesh(g, m, L.length); L.forEach((a, i) => { M0.position.set(22.5 * Math.sin(a), SUELO + y, 22.5 * Math.cos(a)); M0.updateMatrix(); o.setMatrixAt(i, M0.matrix); }); o.computeBoundingSphere(); lugarS.add(o); });
    const a0 = L[0] - .08, a1 = L[L.length - 1] + .08, dintel = P => new T.LatheGeometry(P.map(([x, y]) => new T.Vector2(x, y)), 96, a0, a1 - a0); malla(dintel([[21.5, 0], [23.5, 0], [23.5, .7], [23.8, .85], [23.9, 1.3], [21.1, 1.3], [21.2, .85], [21.5, .7], [21.5, 0]]), marmol, 0, SUELO + 8.85, 0, lugarS, 0); [[21.48, .22], [21.16, .96]].forEach(([r, y]) => malla(dintel([[r, y], [r - .05, y + .07], [r, y + .14]]), oro, 0, SUELO + 8.85, 0, lugarS, 0));
    /* pebeteros encendidos entre columna y columna */
    const copa = new T.InstancedMesh(torno([[0, 0], [.42, 0], [.3, .14], [.12, .3], [.1, 1.3], [.2, 1.45], [.62, 1.8], [.66, 1.95], [.5, 1.95], [0, 1.75]], 24), oro, L.length - 1), ll = []; for (let i = 0; i < L.length - 1; i++) { const a = (L[i] + L[i + 1]) / 2; M0.position.set(20.9 * Math.sin(a), SUELO, 20.9 * Math.cos(a)); M0.updateMatrix(); copa.setMatrixAt(i, M0.matrix); ll.push(M0.position.x, SUELO + 2.45, M0.position.z); } copa.computeBoundingSphere(); lugarS.add(copa);
    [["#FF5E12", 7, .8], ["#FFB347", 2, 1]].forEach(([c, t, o]) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(ll, 3)); lugarS.add(new T.Points(g, new T.PointsMaterial({map: halo(), color: c, toneMapped: false, size: t, opacity: o, transparent: true, depthWrite: false, fog: false, ...SUMA}))); }); }
  /* mar de nubes */
  const nubes = (() => { const t = lienzo(1024, 1024, (x, w) => { for (let i = 0; i < 620; i++) { const a = az() * E, r = (.3 + Math.sqrt(az()) * .66) * w / 2, u = w / 2 + r * Math.cos(a), v = w / 2 + r * Math.sin(a), q = 18 + az() * 52, g = x.createRadialGradient(u, v - q * .2, 0, u, v, q), f = Math.max(0, 1 - Math.pow(r / (w / 2), 5)); g.addColorStop(0, `rgba(${az() < .25 ? "255,220,180" : "150,180,235"},${.2 * f})`); g.addColorStop(1, "rgba(90,120,190,0)"); x.fillStyle = g; x.fillRect(u - q, v - q, 2 * q, 2 * q); } }); return [0, 1].map(i => { const o = malla(new T.PlaneGeometry(230, 230).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, fog: false}), 0, SUELO - 5 - i * 4, 0, lugarS, 0); o.rotation.y = i * 2; return o; }); })();
  /* astrolabio monumental al fondo */
  const astro = new T.Group(); astro.position.set(0, 4.7, -17.5); astro.scale.setScalar(.78); lugarS.add(astro); const aros = [[6.4, .17, 0], [5.5, .09, .5], [4.6, .1, -.7], [3.5, .07, .9]].map(([r, g, i]) => { const e = new T.Group(); e.rotation.x = i * .5; astro.add(e); malla(new T.TorusGeometry(r, g, 10, 128), oro, 0, 0, 0, e, 0); for (let k = 0; k < 12; k++) { const b = malla(new T.SphereGeometry(k % 3 ? g * 1.3 : g * 2.5, 14, 10), oro, r * Math.cos(k * E / 12), r * Math.sin(k * E / 12), 0, e, 0); b.castShadow = false; } return e; });
  { const s = new T.Shape(); for (let i = 0; i < 32; i++) { const a = i * E / 32, r = i % 2 ? 1.25 : i % 4 ? 1.9 : 2.7; i ? s.lineTo(r * Math.sin(a), r * Math.cos(a)) : s.moveTo(0, r); } malla(new T.ExtrudeGeometry(s, {depth: .2, bevelEnabled: true, bevelSize: .05, bevelThickness: .08, bevelSegments: 2}), oroVivo, 0, 0, -.1, astro, 0); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, 0, -.6], 3)); astro.add(new T.Points(g, new T.PointsMaterial({map: halo(), color: "#FFC873", size: 24, opacity: .62, transparent: true, depthWrite: false, fog: false, ...SUMA}))); }
  /* polvo dorado */
  const polvo = (() => { const n = 260, P = []; for (let i = 0; i < n; i++) { const r = 6 + Math.random() * 16, a = Math.random() * E; P.push(r * Math.cos(a), -1 + Math.random() * 11, r * Math.sin(a)); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); const o = new T.Points(g, new T.PointsMaterial({map: halo(), color: "#FFD98A", size: .13, transparent: true, opacity: .75, depthWrite: false, ...SUMA})); S.add(o); return o; })();
  function halo() { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }

  /* --- casillas: oro debajo, esmalte encima y el dibujo de la categoría --- */
  const rect = (w, h, r) => { const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
  const arco = (r0, r1, an, m) => { const s = new T.Shape(), n = 6, h = r => an / 2 - m / r, p = (r, a) => [r * Math.sin(a), r * Math.cos(a) - 4.24]; for (let i = 0; i <= n; i++) { const [x, y] = p(r1, -h(r1) + 2 * h(r1) * i / n); i ? s.lineTo(x, y) : s.moveTo(x, y); } for (let i = 0; i <= n; i++) s.lineTo(...p(r0, h(r0) - 2 * h(r0) * i / n)); s.closePath(); return s; };
  const losa = (s, h, b) => new T.ExtrudeGeometry(s, {depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 6}).translate(0, 0, b).rotateX(-Math.PI / 2);
  const ids = Object.keys(CASILLAS).filter(i => i !== "c" && CASILLAS[i].tipo !== "insignia"), an = Db.LUGAR.a1.an, M = new T.Matrix4(), yo = new T.Object3D();
  const puesta = (id, y = 0) => { const l = Db.LUGAR[id]; yo.position.set(l.x / 100, y, l.y / 100); yo.rotation.set(0, -l.a, 0); yo.scale.set(1, 1, 1); yo.updateMatrix(); return yo.matrix; };
  const GEO = {a: [losa(arco(3.93, 4.55, an, .025), .2, .03), losa(arco(3.97, 4.51, an, .065), .08, .025)], p: [losa(rect(.57, .61, .08), .2, .03), losa(rect(.49, .53, .06), .08, .025)]};
  ["a", "p"].forEach(t => { const L = ids.filter(i => i[0] === t), o = new T.InstancedMesh(GEO[t][0], oro, L.length), e = new T.InstancedMesh(GEO[t][1], esmalte("#fff"), L.length); L.forEach((id, i) => { o.setMatrixAt(i, puesta(id, .03)); e.setMatrixAt(i, puesta(id, .17)); e.setColorAt(i, new T.Color(Db.color(CASILLAS[id].cat))); }); o.castShadow = o.receiveShadow = e.receiveShadow = true; mesa.add(o, e); });
  await Promise.all(CATEGORIAS.map(async c => { const i = await cargaImg("data:image/svg+xml," + encodeURIComponent(Db.icono(c, 128).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" color="#FFF0CC"').replaceAll('class="h"', `stroke="${Db.color(c)}"`))), cn = document.createElement("canvas"); cn.width = cn.height = 128; cn.getContext("2d").drawImage(i, 8, 8, 112, 112); const t = new T.CanvasTexture(cn); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const L = ids.filter(x => CASILLAS[x].cat === c), m = new T.InstancedMesh(new T.PlaneGeometry(.36, .36).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({map: t, transparent: true, roughness: .5, emissive: "#fff", emissiveMap: t, emissiveIntensity: .25, depthWrite: false}), L.length); L.forEach((id, i) => m.setMatrixAt(i, M.makeTranslation(Db.LUGAR[id].x / 100, .257, Db.LUGAR[id].y / 100))); mesa.add(m); }));

  /* --- emblemas con grosor: el contorno del dibujo, extruido, con su relieve en la cara --- */
  const TX = {}, textura = e => TX[e] = TX[e] || loader.loadAsync(`trivial/emblemas/${e}.webp`).then(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }), GM = {};
  const cuerpo = e => GM[e] = GM[e] || (() => { const F = SIL[e].map(([f, ...H]) => { const p = (c, o) => { for (let i = 0; i < c.length; i += 2) i ? o.lineTo(c[i], c[i + 1]) : o.moveTo(c[0], c[1]); return o; }, s = p(f, new T.Shape()); s.holes = H.map(h => p(h, new T.Path())); return s; });
    const g = new T.ExtrudeGeometry(F, {depth: .13, bevelEnabled: true, bevelThickness: .045, bevelSize: .018, bevelOffset: -.018, bevelSegments: 2, curveSegments: 1}), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / 2 + .5, P.getY(i) / 2 + .5); g.translate(0, 0, -.065); return g; })();
  const lleva = (e, t) => [new T.MeshStandardMaterial({map: t, metalness: .55, roughness: .36, bumpMap: t, bumpScale: 3, envMapIntensity: 1.1}), oroMate];
  const figura = async e => { const o = new T.Mesh(cuerpo(e), lleva(e, await textura(e))); o.castShadow = true; return o; };

  /* medallones de las insignias y estatuas de cada categoría (piedra hasta que se gana) */
  const piedra = new T.MeshStandardMaterial({color: "#8fa3c8", metalness: .25, roughness: .62}), estatuas = {}, haces = {};
  const peana = torno([[0, 0], [.6, 0], [.6, .05], [.52, .08], [.5, .15], [.55, .18], [.55, .22], [0, .22]], 56), moneda = torno([[0, 0], [.59, 0], [.61, .06], [.6, .25], [.55, .29], [.5, .25], [.5, .2], [0, .2]], 72);
  await Promise.all(CATEGORIAS.map(async (c, k) => {
    const l = lugar("a" + k * 5), g = new T.Group(); g.position.set(l.x, .03, l.z); mesa.add(g); malla(moneda, oro, 0, 0, 0, g); malla(new T.CylinderGeometry(.5, .5, .03, 64), esmalte(Db.color(c)), 0, .195, 0, g, 2);
    const e = await figura(ESTATUA[c]); e.scale.set(.37, .37, .45); e.rotation.x = -Math.PI / 2; e.position.y = .23; g.add(e);
    const a = (k + .5) * G, s = new T.Group(); s.position.set(2.45 * Math.sin(a), .05, -2.45 * Math.cos(a)); mesa.add(s); malla(peana, oro, 0, 0, 0, s); malla(new T.TorusGeometry(.52, .035, 10, 56).rotateX(Math.PI / 2), esmalte(Db.color(c)), 0, .115, 0, s, 0);
    const f = await figura(ESTATUA[c]); f.scale.setScalar(.64); f.position.y = .8; f.rotation.order = "YXZ"; f.rotation.x = -.42; f.userData.oro = f.material; f.material = [f.userData.piedra = new T.MeshStandardMaterial({map: gris(f.material[0].map), color: "#b9c8ea", metalness: .1, roughness: .7, bumpMap: f.material[0].map, bumpScale: 3}), piedra]; f.userData.gris = f.material; s.add(f); estatuas[c] = f;
    const h = new T.Mesh(new T.CylinderGeometry(.6, .5, 3.2, 40, 1, true), new T.MeshBasicMaterial({map: degradado(), color: new T.Color(Db.color(c)).lerp(new T.Color("#FFD98A"), .55), transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, ...SUMA})); h.position.y = 1.82; h.visible = false; s.add(h); haces[c] = h;
  }));
  function gris(t) { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); x.drawImage(t.image, 0, 0); const d = x.getImageData(0, 0, 256, 256), D = d.data; for (let i = 0; i < D.length; i += 4) { const v = Math.min(255, (D[i] * .5 + D[i + 1] * .4 + D[i + 2] * .1) * .95 + 22); D[i] = D[i + 1] = D[i + 2] = v; } x.putImageData(d, 0, 0); const g = new T.CanvasTexture(c); g.colorSpace = T.SRGBColorSpace; return g; }
  function degradado() { const c = document.createElement("canvas"); c.width = 4; c.height = 128; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#000"); g.addColorStop(.45, "#0b0b0b"); g.addColorStop(.8, "#555"); g.addColorStop(1, "#fff"); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new T.CanvasTexture(c); }
  /* centro */
  { const g = new T.Group(); g.position.y = .04; mesa.add(g); malla(torno([[0, 0], [.86, 0], [.86, .16], [.8, .24], [.72, .24], [.68, .17], [0, .17]], 96), oro, 0, 0, 0, g); malla(new T.CylinderGeometry(.68, .68, .02, 72), noche, 0, .17, 0, g, 2);
    const s = new T.Shape(); [[-.34, -.34], [-.045, .4], [.045, .4], [.34, -.34], [.235, -.34], [.155, -.13], [-.155, -.13], [-.235, -.34]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const h = new T.Path(); [[-.118, -.035], [0, .265], [.118, -.035]].forEach(([x, y], i) => i ? h.lineTo(x, y) : h.moveTo(x, y)); s.holes = [h]; malla(new T.ExtrudeGeometry(s, {depth: .09, bevelEnabled: true, bevelThickness: .025, bevelSize: .014, bevelSegments: 3}).rotateX(-Math.PI / 2), oroVivo, 0, .18, 0, g); }

  /* --- dado: marfil con puntos de oro. Caras como en un dado real: las opuestas suman siete --- */
  const dado = new T.Group(); S.add(dado); { const marfil = new T.MeshPhysicalMaterial({color: "#FBF1DC", roughness: .28, clearcoat: .8, clearcoatRoughness: .15}), gd = RoundedBox(), pt = new T.SphereGeometry(.073, 16, 10), PT = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]}; malla(gd, marfil, 0, 0, 0, dado);
    const NO = {1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0]}; for (const n in NO) { const v = V(...NO[n]), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), v); PT[n].forEach(([x, y]) => { const m = malla(pt, oroMate, 0, 0, 0, dado, 0); m.position.copy(V(x * .19, y * .19, .385).applyQuaternion(q)); m.quaternion.copy(q); m.scale.z = .35; }); } dado.visible = false; dado.scale.setScalar(.95); }
  function RoundedBox() { return new T.RoundedBoxGeometry(.78, .78, .78, 5, .13); }
  const CARA = {1: [0, 0], 6: [Math.PI, 0], 2: [-Math.PI / 2, 0], 5: [Math.PI / 2, 0], 3: [0, Math.PI / 2], 4: [0, -Math.PI / 2]};

  /* --- fichas: peana del color del jugador y su figura de oro --- */
  const FI = {}, tacon = torno([[0, 0], [.27, 0], [.27, .05], [.225, .1], [.2, .15], [.22, .19], [0, .19]], 40);
  const ficha = j => FI[j.color] = FI[j.color] || (() => { const g = new T.Group(), m = new T.MeshPhysicalMaterial({color: Db.COLOR[j.color][0], roughness: .3, metalness: .1, clearcoat: 1}); malla(tacon, m, 0, 0, 0, g); malla(new T.TorusGeometry(.245, .022, 8, 40).rotateX(Math.PI / 2), oro, 0, .05, 0, g); S.add(g); figura(Db.EMFICHA[j.f]).then(f => { f.scale.set(.35, .35, .6); f.position.y = .47; f.rotation.order = "YXZ"; f.rotation.x = -.3; g.add(f); g.userData.f = f; sombra(); }); return g; })();

  /* --- destinos iluminados --- */
  const luces = new T.Group(); S.add(luces); let metas = [], ir = null, mira = null;
  const matLuz = new T.MeshBasicMaterial({color: "#FFE9A8", transparent: true, opacity: .55, depthWrite: false, ...SUMA}), matHaz = new T.MeshBasicMaterial({map: degradado(), color: "#FFD774", transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false, ...SUMA});
  const haz = new T.CylinderGeometry(.3, .24, 1, 28, 1, true).translate(0, .5, 0);

  /* --- animación: solo se dibuja lo necesario --- */
  const anim = new Set(); let adios = 0, giro = 0, raf = 0, sucio = 2, t0 = 0, previo = 0, nace = 0, muerto = false, lentos = 0, buenos = 0, calidad = 2, sombrea = true, ambiente = !quieto, ult = 0;
  const sombra = () => { sombrea = true; pide(); }, pide = (n = 2) => { sucio = Math.max(sucio, n); if (!raf && !muerto) raf = requestAnimationFrame(cuadro); };
  const mueve = (ms, f, c = suave) => quieto || !ms || muerto ? (f(1), sombra(), Promise.resolve()) : new Promise(ok => { const a = {t: 0, ms, f, c, ok}; anim.add(a); pide(); });
  const vista = {p: V(0, 12, 12), m: V(0, 0, 0), dx: 0, dy: 0}, raton = {x: 0, y: 0, vx: 0, vy: 0};
  function cuadro(t) {
    raf = 0; if (muerto) return; if (!cv.isConnected) { clearTimeout(adios); adios = setTimeout(() => { if (!cv.isConnected) fin(); }, 4000); return; } const real = t - previo, dt = Math.min(t - t0 || 16, 60); previo = t; if (!nace) nace = t;
    if (ambiente && !anim.size && sucio <= 0 && t - ult < 30) { raf = requestAnimationFrame(cuadro); return; }
    t0 = t; // en reposo, a 30 imágenes por segundo
    for (const a of [...anim]) { a.t += dt; const k = Math.min(1, a.t / a.ms); a.f(a.c(k)); sombrea = true; if (k === 1) { anim.delete(a); a.ok(); } }
    const s = t / 1000; if (ambiente) { aros.forEach((a, i) => { a.rotation.z = s * (i % 2 ? -.04 : .03) * (1 + i * .3); if (i) a.rotation.y = s * .07 * (i % 2 ? 1 : -1); }); nubes[0].rotation.y = s * .006; nubes[1].rotation.y = 2 - s * .004; polvo.rotation.y = s * .012; raton.vx += (raton.x - raton.vx) * .06; raton.vy += (raton.y - raton.vy) * .06; }
    matLuz.opacity = .3 + .16 * Math.sin(s * 4); matHaz.opacity = .42 + .16 * Math.sin(s * 4);
    if (plano.gira && ambiente) giro += dt * .00006; else giro *= .9; const g = raton.vx * .16 + giro, c = Math.cos(g), q = Math.sin(g), d = vista.p.clone().sub(vista.m); cam.position.set(vista.m.x + d.x * c + d.z * q, vista.m.y + d.y * (1 + raton.vy * .05), vista.m.z - d.x * q + d.z * c); cam.lookAt(vista.m); cam.setViewOffset(W, H, vista.dx * W, vista.dy * H, W, H);
    for (const k in estatuas) estatuas[k].rotation.y = Math.atan2(cam.position.x - estatuas[k].parent.position.x, cam.position.z - estatuas[k].parent.position.z) * .75; for (const k in FI) if (FI[k].userData.f) FI[k].userData.f.rotation.y = Math.atan2(cam.position.x - FI[k].position.x, cam.position.z - FI[k].position.z) * .8;
    if (sombrea) { R.shadowMap.needsUpdate = true; sombrea = false; } R.render(S, cam); ult = t; sucio--;
    if (real < 3000 && t - nace > 1500 && (anim.size || ambiente) && !document.hidden) { real > 40 ? lentos++ : buenos++; if (lentos + buenos > 40) { if (lentos > 16) baja(); lentos = buenos = 0; } } // los primeros instantes no cuentan: se están preparando las texturas
    if (anim.size || sucio > 0 || ambiente || luces.children.length && !quieto) raf = requestAnimationFrame(cuadro);
  }
  /* si va justo: menos resolución, luego sin sombras ni movimiento de fondo y, si no basta, el tablero plano */
  function baja() { calidad--; if (calidad === 1) { R.setPixelRatio(1); mide(); } else if (calidad === 0) { ambiente = false; polvo.visible = false; R.shadowMap.enabled = false; S.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); R.setPixelRatio(.75); mide(); } else if (calidad < 0) { alLento(); } }
  let W = 1, H = 1; const mide = () => { W = caja.clientWidth || 1; H = caja.clientHeight || 1; R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); encuadra(0); pide(); };
  R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); const ro = new ResizeObserver(mide); ro.observe(caja);

  /* --- cámara --- */
  let plano = {tipo: "mesa"}, hueco = {x: 0, y: 0};
  /* hueco: qué parte de la escena tapa el panel (0 a 1), para centrar el tablero en lo que queda libre */
  function encuadra(ms = 1100) {
    const util = (W * (1 - hueco.x)) / (H * (1 - hueco.y)), f = Math.tan(cam.fov * Math.PI / 360) / (1 - hueco.y), cabe = Math.max(5.35 / (f * util), 4.7 / f); let p, m;
    const lejos = W < 700 ? 1.04 : 1.38, pon = (g, d) => p = V(m.x, m.y + d * Math.sin(g), m.z + d * Math.cos(g)); // vista panorámica: el tablero no llena la pantalla, respira
    if (plano.tipo === "casilla") { const l = lugar(plano.id); m = V(l.x * .45, .8, l.z * .45 - .8); pon(.56, cabe * .98); }
    else if (plano.tipo === "portada") { m = V(0, 1.7, -1.5); pon(.34, cabe * 1.12 * lejos); }
    else { m = V(0, .7, -.5); pon(.62, cabe * 1.06 * lejos); }
    const a = vista.p.clone(), b = vista.m.clone(), x = vista.dx, y = vista.dy, dx = hueco.x / 2, dy = -hueco.y / 2; return mueve(ms, k => { vista.p.lerpVectors(a, p, k); vista.m.lerpVectors(b, m, k); vista.dx = x + (dx - x) * k; vista.dy = y + (dy - y) * k; });
  }

  /* --- ratón --- */
  const plan = new T.Plane(V(0, 1, 0), -.25), rayo = new T.Raycaster(), donde = e => { const r = cv.getBoundingClientRect(); rayo.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const o = rayo.ray.intersectPlane(plan, V(0, 0, 0)); if (!o) return null; let m = null, d = .5; metas.forEach(a => { const n = lugar(a).distanceTo(o), x = a === "c" ? .5 : CASILLAS[a].tipo === "insignia" ? .2 : 0; if (n - x < d) { d = n - x; m = a; } }); return m; };
  const marca = a => { if (mira === a) return; mira = a; luces.children.forEach(g => { g.scale.setScalar(g.userData.a === a ? 1.14 : 1); g.children[1].scale.y = g.userData.a === a ? 2.2 : 1; }); cv.style.cursor = a ? "pointer" : ""; pide(); };
  cv.onpointermove = e => { if (e.pointerType === "mouse") { raton.x = e.clientX / innerWidth * 2 - 1; raton.y = e.clientY / innerHeight * 2 - 1; } if (metas.length) marca(donde(e)); };
  cv.onclick = e => { const a = metas.length && donde(e); if (a && ir) ir(a); else if (!metas.length) alPulsar(); };

  const sitio = (P, i, D) => { const a = D[i] || P.J[i].pos, L = P.J.map((_, k) => k).filter(k => (D[k] || P.J[k].pos) === a), n = L.length, l = lugar(a), y = a === "c" ? .28 : CASILLAS[a].tipo === "insignia" ? .3 : .25; if (n === 1 && a !== "c") return V(l.x, y, l.z); const k = L.indexOf(i) * E / n + (n === 2 ? Math.PI / 2 : 0), r = a === "c" ? n === 1 ? 0 : .5 : n === 2 ? .2 : .27; return V(l.x + r * Math.sin(k), y, l.z - r * Math.cos(k)); };
  function fin() { if (muerto) return; muerto = true; cancelAnimationFrame(raf); anim.forEach(a => { a.f(1); a.ok(); }); anim.clear(); // quien esperaba a una animación sigue jugando
    ro.disconnect(); S.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); }); R.dispose(); R.forceContextLoss(); cv.remove(); }

  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!muerto) alLento(); });
  const api = {
    cv, fin, get datos() { return {dibujos: R.info.render.calls, triangulos: R.info.render.triangles}; }, get vivo() { return !muerto; }, get calidad() { return calidad; }, paso: () => mueve(300, () => {}),
    muda(c, al) { clearTimeout(adios); ro.disconnect(); caja = c; c.prepend(cv); ro.observe(c); alPulsar = al; metas = []; ir = null; luces.clear(); dado.visible = false; mide(); },
    camara(tipo, id, h, ms, gira) { plano = {tipo, id, gira}; giro %= E; if (h) hueco = h; return encuadra(ms); },
    fichas(P, D = {}, ms = 0) { const usa = new Set(P.J.map(j => "" + j.color)); Object.keys(FI).forEach(k => { FI[k].visible = usa.has(k); }); return Promise.all(P.J.map((j, i) => { const g = ficha(j), b = sitio(P, i, D), a = g.position.clone(), n = P.J.filter((_, k) => (D[k] || P.J[k].pos) === (D[i] || j.pos)).length, e = n > 1 ? .78 : 1.05; if (!ms || a.distanceTo(b) < .01) { g.position.copy(b); g.scale.setScalar(e); sombra(); return 0; } return mueve(ms, k => { g.position.lerpVectors(a, b, k); g.position.y += Math.sin(k * Math.PI) * .55; g.scale.setScalar(e); }, k => k); })); },
    iluminar(L, f) { metas = L; ir = f; mira = null; cv.style.cursor = ""; luces.clear(); L.forEach(a => { const c = CASILLAS[a], g = new T.Group(), l = lugar(a), t = a === "c" ? "c" : c.tipo === "insignia" ? "i" : a[0]; g.position.set(l.x, .262, l.z); g.rotation.y = -(Db.LUGAR[a].a || 0); g.userData.a = a; const r = t === "c" ? 2.3 : t === "i" ? 1.75 : 1; g.add(new T.Mesh(t === "a" || t === "p" ? GEO[t][1] : new T.CylinderGeometry(.3 * r, .3 * r, .01, 48), matLuz)); const h = new T.Mesh(haz, matHaz); h.scale.set(r, 1, r); g.add(h); luces.add(g); }); pide(); },
    mira(a) { marca(a); },
    async dado(n) { const [x, z] = CARA[n], q1 = new T.Quaternion().setFromEuler(new T.Euler(0, .35, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, 0, z))), eje = V(-.7, .25, .65).normalize(), a = V(5.6, 3.6, 4.8), b = V(.15, .68, 1.28), q = new T.Quaternion(); dado.visible = true;
      await mueve(1250, k => { const m = 1 - Math.pow(1 - k, 2.1); dado.position.lerpVectors(a, b, m); const s = k < .42 ? [0, .42, 0] : k < .72 ? [.42, .72, 1.25] : k < .9 ? [.72, .9, .45] : [.9, 1, .1], u = (k - s[0]) / (s[1] - s[0]); dado.position.y = k < .42 ? a.y + (b.y - a.y) * u * u : b.y + s[2] * 4 * u * (1 - u); q.setFromAxisAngle(eje, (1 - sale(k)) * 17); dado.quaternion.copy(q).multiply(q1); }, k => k); },
    guardaDado() { if (!dado.visible) return; const s = .95; mueve(260, k => { dado.scale.setScalar(s * (1 - k) + .001); if (k === 1) { dado.visible = false; dado.scale.setScalar(s); } }); },
    insignias(L) { CATEGORIAS.forEach(c => { estatuas[c].material = L.includes(c) ? estatuas[c].userData.oro : estatuas[c].userData.gris; haces[c].visible = L.includes(c); haces[c].material.opacity = .32; }); pide(); },
    async gana(c) { const f = estatuas[c], h = haces[c]; f.material = f.userData.oro; h.visible = true; await mueve(1500, k => { f.position.y = .8 + Math.sin(k * Math.PI) * .9; f.scale.setScalar(.64 + .2 * Math.sin(k * Math.PI)); h.material.opacity = .2 + .75 * Math.sin(k * Math.PI); }, k => k); },
    fiesta() { if (quieto) return; const n = 260, P = [], U = []; for (let i = 0; i < n; i++) { const a = Math.random() * E, r = .4 + Math.random() * 3.4; P.push(0, .4, 0); U.push([Math.cos(a) * r, 5 + Math.random() * 5, Math.sin(a) * r]); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); const o = new T.Points(g, new T.PointsMaterial({map: halo(), color: "#FFD45E", size: .24, transparent: true, depthWrite: false, ...SUMA})); S.add(o); mueve(3400, k => { const s = k * 3.4, p = g.attributes.position; U.forEach((u, i) => p.setXYZ(i, u[0] * s * .55, .4 + u[1] * s - 3.1 * s * s, u[2] * s * .55)); p.needsUpdate = true; o.material.opacity = 1 - k * k; if (k === 1) { S.remove(o); g.dispose(); } }, k => k); },
  };
  mide(); return api;
}
