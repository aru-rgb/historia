/* La subida al Olimpo en 3D: un monte con una escalinata de mármol en espiral, un rellano por rango y el templo en la cima.
   Todo se genera aquí (monte, piedra, nubes, fuego y cielo); de fuera solo vienen los escudos. Lo abre olimpo.js, que es quien
   lleva la ficha, los botones y el teclado. Si el dispositivo no puede con ello, olimpo.js deja la escalera plana. */
import * as T from "./three/three.js";

/* ---------- El camino ----------
   Espiral que sube hacia la derecha vista desde fuera. i = 0 es el primer rango; entre rango y rango hay seis peldaños. */
const N = 50, PASO = 6.5, R0 = 46, R1 = 19.5, SUBE = 1.5, ANCHO = 4.8, CIMA = SUBE * N + 2.6;
const radio = i => R0 - (R0 - R1) * i / N, giro = i => -PASO * N / (R0 - R1) * Math.log(radio(i) / R0);
const altura = i => i < 0 ? i * .42 : i * SUBE;
const punto = (i, d = 0, h = 0) => { const a = giro(i), r = radio(i) + d; return new T.Vector3(r * Math.cos(a), altura(i) + h, -r * Math.sin(a)); };
const fuera = i => new T.Vector3(Math.cos(giro(i)), 0, -Math.sin(giro(i))), arriba = i => new T.Vector3(-Math.sin(giro(i)), 0, -Math.cos(giro(i)));
const VUELTA = Math.exp(-2 * Math.PI * (R0 - R1) / (PASO * N)), encima = i => (R0 - radio(i) * VUELTA) * N / (R0 - R1);   // el punto del camino justo una vuelta más arriba

/* ---------- Azar y ruido repetibles ---------- */
const azar = s => { let x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function ruido(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(h3(X, Y, Z), h3(X + 1, Y, Z), u), m(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), m(m(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), m(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
}
const cresta = (x, y, z) => { let s = 0, a = .5; for (let k = 0; k < 4; k++) { s += a * (1 - Math.abs(ruido(x, y, z) * 2 - 1)); x *= 2.1; y *= 2.1; z *= 2.1; a *= .5; } return s; };

/* ---------- Dibujos ---------- */
function lienzo(w, h, f, opc = {}) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = opc.crudo ? T.NoColorSpace : T.SRGBColorSpace; if (opc.repite) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
const halo = P => lienzo(128, 128, g => { const d = g.createRadialGradient(64, 64, 0, 64, 64, 64); P.forEach(([p, c]) => d.addColorStop(p, c)); g.fillStyle = d; g.fillRect(0, 0, 128, 128); });
const marmol = () => lienzo(512, 512, (g, w) => {
  g.fillStyle = "#EFE9DC"; g.fillRect(0, 0, w, w);
  for (let k = 0; k < 26; k++) { let x = azar(k) * w, y = azar(k + 50) * w; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { x += (azar(k * 9 + j) - .3) * 90; y += (azar(k * 7 + j + 9) - .4) * 80; g.lineTo(x, y); } g.strokeStyle = `rgba(${k % 4 ? "120,112,104" : "176,140,84"},${.08 + azar(k + 3) * .16})`; g.lineWidth = .6 + azar(k + 8) * 2.4; g.stroke(); }
  for (let k = 0; k < 2600; k++) { g.fillStyle = `rgba(90,80,70,${azar(k + 1) * .07})`; g.fillRect(azar(k + 2) * w, azar(k + 4) * w, 2, 2); }
}, {repite: true});
const vuelta = (x, y, n, s) => { const X = Math.floor(x), Y = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), q = (a, b) => h3((a + n) % n, (b + n) % n, s); return (q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v; };   // ruido que casa por los bordes
const roca = () => lienzo(512, 512, (g, w) => { const d = g.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
  let a = 0, m = .5; for (let k = 0, n = 5; k < 6; k++, n *= 2, m *= .55) { const z = vuelta(x * n / w, y * n / w, n, k + 3); a += m * (k < 4 ? 1 - Math.abs(z * 2 - 1) : z); } const v = 255 * Math.min(1, a * .82), j = (y * w + x) * 4; d.data[j] = d.data[j + 1] = d.data[j + 2] = v; d.data[j + 3] = 255; } g.putImageData(d, 0, 0); }, {repite: true, crudo: true});
const nubeTex = s => lienzo(256, 160, (g, w, h) => { for (let k = 0; k < 34; k++) { const x = w * (.18 + .64 * azar(s + k)), y = h * (.42 + .3 * azar(s + k + 40)) - (1 - Math.abs(x / w - .5) * 2) * 22, r = 16 + 30 * azar(s + k + 80) * (1 - Math.abs(x / w - .5)); const d = g.createRadialGradient(x, y - r * .2, 0, x, y, r); const L = 225 + 30 * (1 - y / h); d.addColorStop(0, `rgba(${L},${L - 6},${L - 4},.42)`); d.addColorStop(1, `rgba(${L - 20},${L - 30},${L - 14},0)`); g.fillStyle = d; g.fillRect(0, 0, w, h); } });
const rayos = () => lienzo(512, 512, (g, w) => { g.translate(w / 2, w / 2); for (let k = 0; k < 28; k++) { g.rotate(Math.PI * 2 / 28); const l = w * (.3 + .2 * azar(k + 5)), a = .012 + azar(k) * .05, d = g.createRadialGradient(0, 0, 8, 0, 0, l); d.addColorStop(0, "rgba(255,226,150,.5)"); d.addColorStop(1, "rgba(255,200,90,0)"); g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, l, -a * 2, a * 2); g.fill(); } });
function placa(num, nombre, color, si) {
  return lienzo(512, 224, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h); if (si) { d.addColorStop(0, "#FBF6EA"); d.addColorStop(1, "#D9CDB2"); } else { d.addColorStop(0, "#47506A"); d.addColorStop(1, "#2F374D"); } g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
    g.textAlign = "center"; g.fillStyle = si ? "#5A4312" : "#C9D0E2"; g.font = "700 74px Outfit,sans-serif"; g.fillText(num, w / 2, 102);
    let t = 56; do g.font = `600 ${t}px Outfit,sans-serif`; while (g.measureText(nombre).width > w - 74 && --t > 22); g.fillStyle = si ? "#241A06" : "#EEF1F8"; g.fillText(nombre, w / 2, 176);
  });
}

const estandarte = color => lienzo(128, 400, (g, w, h) => {
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 62); g.lineTo(0, h); g.closePath(); g.save(); g.clip(); g.fillStyle = color; g.fillRect(0, 0, w, h);
  const d = g.createLinearGradient(0, 0, w, 0); [[0, .5], [.2, .1], [.42, .42], [.62, .05], [.82, .38], [1, .5]].forEach(([p, a]) => d.addColorStop(p, `rgba(10,8,30,${a})`)); g.fillStyle = d; g.fillRect(0, 0, w, h); g.restore();
  g.strokeStyle = "#E9B949"; g.lineWidth = 11; g.stroke(); g.lineWidth = 5; g.beginPath(); g.arc(w / 2, 130, 30, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 12, 130 + Math.sin(a) * 12); g.lineTo(w / 2 + Math.cos(a) * 26, 130 + Math.sin(a) * 26); g.stroke(); } g.lineWidth = 4; [205, 220].forEach(y => { g.beginPath(); g.moveTo(20, y); g.lineTo(w - 20, y); g.stroke(); });
});

/* ---------- Piezas de piedra ---------- */
function columna(r, h, estrias = 14) {
  const c = new T.CylinderGeometry(r * .84, r, h, estrias * 2, 1, true), p = c.attributes.position;
  for (let k = 0; k < p.count; k++) if (k % (estrias * 2 + 1) % 2) { p.setX(k, p.getX(k) * .9); p.setZ(k, p.getZ(k) * .9); }
  c.computeVertexNormals(); c.translate(0, h / 2, 0);
  const a = new T.BoxGeometry(r * 2.5, r * .4, r * 2.5).translate(0, h + r * .2, 0), b = new T.CylinderGeometry(r * 1.2, r * .86, r * .35, 24).translate(0, h - r * .1, 0), z = new T.CylinderGeometry(r * 1.2, r * 1.3, r * .4, 24).translate(0, r * .2, 0);
  return T.mergeGeometries([c, a, b, z].map(x => x.index ? x.toNonIndexed() : x));
}
const fronton = (w, h, fondo) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new T.ExtrudeGeometry(s, {depth: fondo, bevelEnabled: false}).translate(0, 0, -fondo / 2); };

/* ---------- La escena ---------- */
export function crear(caja, {rangos, yo, avance, sup, quieto, traduce, alTocar, alMover, alArrastrar}) {
  const lienzoGL = document.createElement("canvas"), movil = matchMedia("(pointer:coarse)").matches || innerWidth < 760;
  const R = new T.WebGLRenderer({canvas: lienzoGL, antialias: true, powerPreference: "high-performance"});
  R.setPixelRatio(Math.min(devicePixelRatio || 1, movil ? 1.75 : 2)); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  caja.append(lienzoGL);
  const E = new T.Scene(), C = new T.PerspectiveCamera(42, 1, .5, 900), total = rangos.length, tocables = [], limpia = [];
  E.fog = new T.Fog(0x8a6f8c, 60, 330);
  const dibujos = {marmol: marmol(), roca: roca()}, mar = new T.MeshStandardMaterial({map: dibujos.marmol, roughness: .55, metalness: 0});

  /* cielo: atardecer abajo, noche estrellada arriba */
  const cielo = new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: {p: {value: 0}, t: {value: 0}, sol: {value: new T.Vector3(1, .1, 0)}},
    vertexShader: "varying vec3 d;void main(){d=position;vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=q.xyww;}",
    fragmentShader: `varying vec3 d;uniform float p,t;uniform vec3 sol;
      float h(vec3 q){return fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){vec3 v=normalize(d);float y=v.y;
        vec3 hor=mix(vec3(1.,.62,.36),vec3(.92,.55,.45),p),med=mix(vec3(.62,.38,.52),vec3(.27,.2,.5),p),alt=mix(vec3(.16,.23,.5),vec3(.03,.04,.16),p);
        vec3 c=mix(hor,med,smoothstep(-.06,.2,y));c=mix(c,alt,smoothstep(.12,.72,y));c=mix(c,mix(vec3(.55,.42,.52),vec3(.3,.22,.42),p),smoothstep(-.02,-.3,y));
        float s=max(dot(v,normalize(sol)),0.);c+=vec3(1.,.72,.38)*(pow(s,9.)*.38+pow(s,90.)*.55)+vec3(1.,.93,.78)*smoothstep(.9988,.9993,s);
        vec3 g=floor(v*170.);float e=h(g);vec3 f=fract(v*170.)-.5;float b=step(.9965,e)*smoothstep(.42,.0,length(f))*(.6+.4*sin(t*2.+e*900.));
        c+=b*smoothstep(.05,.4,y)*mix(.25,1.5,p);
        gl_FragColor=vec4(c,1.);}`});
  const boveda = new T.Mesh(new T.SphereGeometry(10, 40, 24), cielo); boveda.frustumCulled = false; boveda.renderOrder = -10; E.add(boveda);

  /* luces */
  const cieloLuz = new T.HemisphereLight(0xb9c4ff, 0x6b4a3a, 1.25), sol = new T.DirectionalLight(0xffd2a0, 3.4), llama = new T.PointLight(0xffa640, 40, 14, 1.8);
  sol.castShadow = true; sol.shadow.mapSize.setScalar(movil ? 1024 : 2048); Object.assign(sol.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110}); sol.shadow.bias = -.0006; sol.shadow.normalBias = .06;
  E.add(cieloLuz, sol, sol.target, llama);

  /* el monte: una sola tira que sigue la espiral y va de cada tramo del camino al de la vuelta siguiente */
  {
    const I0 = -58, I1 = N + 1.5, A = movil ? 420 : 640, M = movil ? 22 : 34, V = [], K = [], U = [], X = [], c = new T.Color(), a = new T.Color(), top = new T.Vector3();
    for (let q = 0; q <= A; q++) {
      const i = I0 + (I1 - I0) * q / A, i2 = encima(i), dentro = punto(i, -ANCHO / 2, -.35), o = fuera(i); let sale, larga = 0, px0 = 0, py0 = 0;
      if (i2 < N + .6) sale = punto(i2, ANCHO / 2, -.45); else { const k = Math.min(1, (i2 - N - .6) / 3); sale = o.clone().multiplyScalar(T_mezcla(radio(Math.min(i2, N + .6)) + ANCHO / 2, 14.2, k)); sale.y = T_mezcla(altura(N + .6) - .45, CIMA - .5, k); }
      for (let m = 0; m <= M + 1; m++) {
        if (m > M) { if (i2 < N + .6) top.copy(punto(i2, -ANCHO / 2, -.35)); else top.copy(o).multiplyScalar(2).setY(CIMA - .5); }
        else {
          const v = m / M, k = Math.sin(Math.PI * v), r = Math.hypot(dentro.x, dentro.z), r2 = Math.hypot(sale.x, sale.z);
          const cu = Math.pow(v, .78), rr = r + (r2 - r) * cu, yy = dentro.y + (sale.y - dentro.y) * v;
          let n = cresta(o.x * rr * .06 + 7, yy * .055, o.z * rr * .06 + 3), n2 = cresta(o.x * rr * .2, yy * .22, o.z * rr * .2);
          const saca = Math.min(Math.min(1, k * 1.7) * ((n - .54) * 19 + (n2 - .55) * 5), (r - rr) * .8 + .1);
          top.copy(o).multiplyScalar(Math.max(rr + saca * (.35 + .65 * Math.min(1, r / 34)), 2)); top.y = yy + (n2 - .5) * 2.2 * k;
        }
        const rh = Math.hypot(top.x, top.z); if (m) larga += Math.hypot(rh - px0, top.y - py0); px0 = rh; py0 = top.y;
        V.push(top.x, top.y, top.z); U.push(-giro(i) * 3.82, larga * .07);
        const h = top.y, z = ruido(top.x * .12, h * .12, top.z * .12), b = ruido(top.x * .6, h * .6, top.z * .6);
        c.set(0x6d5f58).lerp(a.set(0x9a8a7c), z); c.lerp(a.set(0x55603a), .75 * suave(24, 4, h + z * 14)); c.lerp(a.set(0x8f8ea6), .7 * suave(26, 52, h)); c.lerp(a.set(0xf2f1fa), .9 * suave(44, 70, h + z * 16 - 6)); c.multiplyScalar(1.5 + .9 * b);
        K.push(c.r, c.g, c.b);
      }
    }
    const L = M + 2; for (let q = 0; q < A; q++) for (let m = 0; m < L - 1; m++) { const s = q * L + m; X.push(s, s + L, s + 1, s + 1, s + L, s + L + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(V), 3)); g.setAttribute("color", new T.BufferAttribute(new Float32Array(K), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(U), 2)); g.setIndex(X); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({vertexColors: true, roughness: .95, map: dibujos.roca, bumpMap: dibujos.roca, bumpScale: 4, side: T.DoubleSide})); m.receiveShadow = m.castShadow = true; E.add(m);
  }

  /* la escalinata */
  const O = new T.Object3D(), blanco = new T.Color(0xf3e6cc), oscuro = new T.Color(0x59617c), cc = new T.Color(), color = rangos.map(r => new T.Color(r.color));
  const pone = (malla, k, p, o, sx = 1, sy = 1, sz = 1) => { O.position.copy(p); O.rotation.set(0, o, 0); O.scale.set(sx, sy, sz); O.updateMatrix(); malla.setMatrixAt(k, O.matrix); };
  const gira = i => giro(i) - Math.PI / 2 + Math.PI;           // eje x a lo largo del camino, eje z hacia fuera
  const varias = (g, m, n, sombra = true) => { const x = new T.InstancedMesh(g, m, n); x.castShadow = x.receiveShadow = sombra; x.frustumCulled = false; E.add(x); return x; };
  const losa = varias(new T.BoxGeometry(3.2, 3.4, ANCHO).translate(0, -1.7, 0), mar, N), PEL = 7, pel = varias(new T.BoxGeometry(.72, 3, ANCHO - .5).translate(0, -1.5, 0), mar, (N - 1) * PEL + 9);
  const filete = varias(new T.BoxGeometry(3.34, .16, ANCHO + .14), new T.MeshStandardMaterial({roughness: .3, metalness: .75}), N), copa = varias(T.mergeGeometries([new T.CylinderGeometry(.42, .16, .4, 14).translate(0, 1.25, 0), new T.CylinderGeometry(.09, .2, 1.1, 10).translate(0, .55, 0), new T.CylinderGeometry(.34, .38, .12, 14).translate(0, .06, 0)]), new T.MeshStandardMaterial({color: 0xb88a3a, roughness: .35, metalness: .85}), N * 2);
  const LL = N * 2 + 6, FU = new Float32Array(LL * 5 * 3), FF = new Float32Array(LL * 5), FI = new Float32Array(LL * 5);
  for (let i = 0; i < N; i++) {
    pone(losa, i, punto(i), gira(i)); pone(filete, i, punto(i, 0, -.2), gira(i)); if (i < N - 1) for (let k = 0; k < PEL; k++) { const f = i + .26 + .48 * (k + .5) / PEL; pone(pel, i * PEL + k, punto(f, 0, 0).setY(altura(i) + SUBE * (k + 1) / (PEL + 1)), gira(f)); }
    [-1, 1].forEach((l, j) => { const p = punto(i, l * (ANCHO / 2 - .45)).addScaledVector(arriba(i), l * 1.25); pone(copa, i * 2 + j, p, 0); for (let q = 0; q < 5; q++) { const s = (i * 2 + j) * 5 + q; FU.set([p.x, p.y + 1.45, p.z], s * 3); FF[s] = q / 5 + azar(s) * .2; FI[s] = i; } });
  }
  for (let k = 0; k < 9; k++) { const f = N - 1 + .28 + k * .12, h = altura(N - 1) + (CIMA - .4 - altura(N - 1)) * (k + 1) / 9; pone(pel, (N - 1) * PEL + k, punto(f, -k * .28).setY(h), gira(f), 1.25, 2, 1); pel.setColorAt((N - 1) * PEL + k, blanco); }   // el último tramo, hasta la explanada
  /* cómo se mira cada rellano: el pedestal queda vuelto hacia la cámara */
  const grupos = [], mira = i => fuera(i).multiplyScalar(.8).addScaledVector(arriba(i), -.6).normalize();
  const mEsc = (tex) => new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: {m: {value: tex}, g: {value: 1}, b: {value: 1}}, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec2 u;uniform sampler2D m;uniform float g,b;void main(){vec4 c=texture2D(m,u);if(c.a<.02)discard;float l=dot(c.rgb,vec3(.3,.59,.11));gl_FragColor=vec4(mix(c.rgb,vec3(l)*vec3(.62,.68,.86),g)*b,c.a);}"});
  const carga = new T.TextureLoader(), plano = new T.PlaneGeometry(1, 1), ped = T.mergeGeometries([new T.BoxGeometry(2.7, 1.25, 1.1).translate(0, .72, 0), new T.BoxGeometry(3, .16, 1.4).translate(0, .08, 0), new T.BoxGeometry(3, .16, 1.4).translate(0, 1.4, 0)]);
  const pedM = varias(ped, mar, N), brillo = halo([[0, "rgba(255,255,255,.95)"], [.3, "rgba(255,255,255,.4)"], [1, "rgba(255,255,255,0)"]]);
  rangos.forEach((r, i) => {
    const fin = i >= N, G = new T.Group(); G.userData.i = i;
    if (!fin) { const m = mira(i), a = Math.atan2(m.x, m.z); G.position.copy(punto(i, -.75)); G.rotation.y = a; pone(pedM, i, G.position, a);
      G.userData.placa = new T.Mesh(plano, new T.MeshBasicMaterial({toneMapped: false, fog: true})); G.userData.placa.scale.set(2.56, 1.08, 1); G.userData.placa.position.set(0, .73, .57); G.add(G.userData.placa); }
    const e = new T.Mesh(plano, mEsc(null)); e.scale.setScalar(fin ? 7.6 : 4.1); e.position.y = fin ? 5.4 : 3.45; e.position.z = .1; e.visible = false; e.renderOrder = 3; G.add(e); G.userData.escudo = e;
    carga.load(r.img, t => { t.colorSpace = T.NoColorSpace; t.anisotropy = 4; e.material.uniforms.m.value = t; e.visible = true; });
    const b = new T.Sprite(new T.SpriteMaterial({map: brillo, color: r.color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false})); b.scale.setScalar(fin ? 17 : 7.5); b.position.set(0, e.position.y, -.35); b.renderOrder = 2; G.add(b); G.userData.brillo = b;
    const z = new T.Mesh(new T.PlaneGeometry(fin ? 9 : 3.4, fin ? 9 : 5.6), new T.MeshBasicMaterial({visible: false})); z.position.y = fin ? 6 : 2.8; z.position.z = .7; z.userData.i = i; G.add(z); tocables.push(z);
    E.add(G); grupos.push(G);
  });

  /* un templete de su color donde empieza cada categoría */
  rangos.slice(0, N).forEach((r, i) => {
    if (i && rangos[i - 1].cat === r.cat) return;
    const G = new T.Group(), est = estandarte(r.color), m = mira(i), col = columna(.27, 5.6, 9), esm = new T.MeshStandardMaterial({color: r.color, roughness: .32, metalness: .45, emissive: r.color, emissiveIntensity: .22});
    G.position.copy(punto(i, -.75)).addScaledVector(m, -1.15); G.rotation.y = Math.atan2(m.x, m.z);
    [-2.15, 2.15].forEach(x => { const c = new T.Mesh(col, mar); c.position.set(x, 0, 0); G.add(c); const s = new T.Mesh(new T.PlaneGeometry(.95, 3.1, 1, 8), new T.MeshStandardMaterial({map: est, alphaTest: .5, roughness: .85, side: T.DoubleSide})); s.position.set(x, 3.7, .42); G.add(s); });
    const v = new T.Mesh(new T.BoxGeometry(5.6, .55, 1.1).translate(0, 6, 0), mar), f = new T.Mesh(fronton(5.9, 1.5, 1.05).translate(0, 6.28, 0), mar), d = new T.Mesh(fronton(4.5, 1.02, .1).translate(0, 6.42, .52), esm), q = new T.Mesh(new T.SphereGeometry(.24, 16, 12).translate(0, 7.95, 0), new T.MeshStandardMaterial({color: 0xe9b949, roughness: .2, metalness: .95}));
    G.add(v, f, d, q); G.traverse(x => { if (x.isMesh) x.castShadow = x.receiveShadow = true; }); E.add(G);
  });

  /* cipreses en las faldas */
  {
    const n = movil ? 130 : 260, g = T.mergeGeometries([new T.ConeGeometry(.55, 3.6, 7).translate(0, 2.2, 0), new T.CylinderGeometry(.1, .13, .6, 5).translate(0, .3, 0)]), x = varias(g, new T.MeshStandardMaterial({color: 0xffffff, roughness: 1}), n);
    for (let k = 0; k < n; k++) { const bajo = k % 3, i = bajo ? -40 + azar(k + 7) * 38 : Math.floor(azar(k + 7) * 30) + .38 + azar(k + 9) * .24, s = bajo ? .7 + azar(k + 33) * .9 : .34 + azar(k + 33) * .22, p = punto(i, bajo ? 3 - azar(k) * 7 : -ANCHO / 2 - .1, bajo ? -.7 : -.2); pone(x, k, p, azar(k) * 6, s, s * (1 + azar(k + 5) * .5), s); x.setColorAt(k, cc.setHSL(.26 + azar(k) * .05, .34, .075 + azar(k + 1) * .05)); }
  }

  /* el templo */
  const templo = new T.Group(), frente = fuera(N - 1).multiplyScalar(Math.cos(.95)).addScaledVector(arriba(N - 1), Math.sin(.95)); let puerta;
  {
    const oro = new T.MeshStandardMaterial({color: 0xf0bd4a, roughness: .22, metalness: .95, emissive: 0x7a4a08, emissiveIntensity: .5}), W = 15, D = 11.5, H = 7.6, P = [];
    [0, 1, 2, 3].forEach(k => P.push(new T.BoxGeometry(W + 5.6 - k * 1.3, .55, D + 5.6 - k * 1.3).translate(0, .28 + k * .55 - .4, 0)));
    P.push(new T.BoxGeometry(W + 1.3, .9, D + 1.3).translate(0, 1.8 + H + .75, 0), new T.BoxGeometry(W + 2, .32, D + 2).translate(0, 1.8 + H + 1.36, 0), fronton(W + 2, 3.5, D + 1.6).translate(0, 1.8 + H + 1.5, 0));
    const pieza = x => { const m = new T.Mesh(x, mar); m.castShadow = m.receiveShadow = true; templo.add(m); }; P.forEach(pieza);
    const c = columna(.62, H, 12); [-3, -1.8, 1.8, 3].concat([]).forEach(x => [-1, 1].forEach(z => pieza(c.clone().translate(x * W / 6.6, 1.8, z * D / 2.3)))); [-3, 3].forEach(x => [-.34, .34].forEach(z => pieza(c.clone().translate(x * W / 6.6, 1.8, z * D / 2.3))));
    const fr = new T.Mesh(fronton(W - 1.6, 2.5, .2).translate(0, 1.8 + H + 1.85, D / 2 + .8), oro), s = new T.Mesh(new T.SphereGeometry(.62, 24, 16).translate(0, 1.8 + H + 2.7, D / 2 + .9), oro), ac = [[0, 5.3], [-W / 2 - .8, 1.8], [W / 2 + .8, 1.8]].map(([x, y]) => new T.Mesh(new T.ConeGeometry(.34, 1.5, 10).translate(x, 1.8 + H + y, D / 2 + .6), oro));
    puerta = new T.Mesh(new T.PlaneGeometry(W * .8, H + .4), new T.MeshBasicMaterial({map: halo([[0, "#FFF7DC"], [.45, "#FFD67A"], [1, "#A8691C"]]), toneMapped: false})); puerta.position.set(0, 1.8 + H / 2, -D * .3); templo.add(fr, s, ...ac, puerta);
    const suelo = new T.Mesh(new T.CylinderGeometry(13.4, 14.2, 1.6, 48), mar); suelo.position.y = -1.1; suelo.receiveShadow = suelo.castShadow = true; templo.add(suelo);
    [-1, 1].forEach((x, j) => { const b = new T.Mesh(T.mergeGeometries([new T.CylinderGeometry(1, .4, .9, 18).translate(0, 2.7, 0), new T.CylinderGeometry(.2, .5, 2.4, 14).translate(0, 1.2, 0), new T.CylinderGeometry(.75, .85, .25, 18).translate(0, .1, 0)]), oro); b.position.set(x * 7.6, -.3, 9.4); b.castShadow = true; templo.add(b);
      const a = Math.atan2(frente.x, frente.z), p = new T.Vector3(x * 7.6, 2.8 + CIMA, 9.4).applyAxisAngle(new T.Vector3(0, 1, 0), a); for (let q = 0; q < 15; q++) { const s = (N * 2 + j * 3) * 5 + q; FU.set([p.x + (azar(s) - .5) * .9, p.y + azar(s + 1) * .5, p.z + (azar(s + 2) - .5) * .9], s * 3); FF[s] = azar(s + 5); FI[s] = -1; } });
    const alfombra = new T.MeshStandardMaterial({color: 0x7c1230, roughness: .9}); [0, 1, 2, 3].forEach(k => { const m = new T.Mesh(new T.BoxGeometry(3.4, .57, .66).translate(0, .3 + k * .55 - .4, (D + 5.6 - k * 1.3) / 2 - .3), alfombra); m.receiveShadow = true; templo.add(m); }); const al = new T.Mesh(new T.BoxGeometry(3.4, .06, 4).translate(0, -.27, D / 2 + 4.6), alfombra); al.receiveShadow = true; templo.add(al);
    templo.position.y = CIMA; templo.rotation.y = Math.atan2(frente.x, frente.z); E.add(templo);
  }
  if (total > N) { const G = grupos[N]; G.position.copy(frente).multiplyScalar(8.4).setY(CIMA - .2); G.rotation.y = templo.rotation.y; G.userData.y = 0; }
  const sol2 = new T.Sprite(new T.SpriteMaterial({map: rayos(), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .42, fog: false})); sol2.position.copy(frente).multiplyScalar(-9).setY(CIMA + 10); sol2.scale.setScalar(74); E.add(sol2);
  const haz = new T.Mesh(new T.CylinderGeometry(5, 3.4, 150, 32, 1, true).translate(0, CIMA + 84, 0), new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: {t: {value: 0}}, vertexShader: "varying vec2 u;varying float f;void main(){u=uv;vec3 n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);f=pow(abs(dot(n,normalize(q.xyz))),2.);gl_Position=projectionMatrix*q;}", fragmentShader: "varying vec2 u;varying float f;uniform float t;void main(){float a=f*pow(1.-u.y,1.6)*smoothstep(0.,.06,u.y)*(.3+.06*sin(t+u.x*30.));gl_FragColor=vec4(1.,.82,.45,a);}"})); E.add(haz);

  /* nubes */
  const nubes = [], NT = [1, 200, 500].map(nubeTex);
  const nube = (a, r, y, s, o) => { const m = new T.Sprite(new T.SpriteMaterial({map: NT[nubes.length % 3], transparent: true, depthWrite: false, opacity: o, color: 0xffe6da, fog: false})); m.userData = {a, r, y, o, v: (.004 + azar(nubes.length) * .006)}; m.scale.set(s, s * .55, 1); nubes.push(m); E.add(m); };
  for (let k = 0; k < (movil ? 70 : 120); k++) nube(azar(k) * 6.28, 62 + azar(k + 9) * 130, -8 + azar(k + 5) * 8 - azar(k + 9) * 9, 40 + azar(k + 3) * 46, .85);
  for (let k = 0; k < (movil ? 22 : 40); k++) { const y = 14 + azar(k + 71) * 60, i = y / SUBE; nube(azar(k + 60) * 6.28, radio(i) + 26 + azar(k + 40) * 60, y, 15 + azar(k + 20) * 24, .5); }

  /* fuego y polvo de oro */
  const geo = (P, extra) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); Object.entries(extra).forEach(([k, v]) => g.setAttribute(k, new T.BufferAttribute(v, 1))); return g; };
  const uT = {value: 0}, uL = {value: -1}, uE = {value: 500};
  const fuego = new T.Points(geo(FU, {f: FF, i: FI}), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {t: uT, l: uL, e: uE},
    vertexShader: "attribute float f,i;uniform float t,l,e;varying float k;void main(){k=fract(t*.9+f);vec3 p=position;p.y+=k*1.15;p.x+=sin(t*5.+f*40.)*.1*k;p.z+=cos(t*4.+f*30.)*.1*k;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=i<=l+.01?e*(1.7-k*1.2)/-q.z:0.;}",
    fragmentShader: "varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.6)*(1.-k*k);gl_FragColor=vec4(mix(vec3(1.,.82,.42),vec3(1.,.28,.06),k),a);}"})); fuego.frustumCulled = false; E.add(fuego);
  const DP = new Float32Array(movil ? 360 : 750), DF = new Float32Array(DP.length / 3); for (let k = 0; k < DF.length; k++) { DP.set([azar(k) * 40 - 20, azar(k + 500) * 24 - 8, azar(k + 900) * 40 - 20], k * 3); DF[k] = azar(k + 44); }
  const polvo = new T.Points(geo(DP, {f: DF}), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {t: uT, e: uE},
    vertexShader: "attribute float f;uniform float t,e;varying float a;void main(){vec3 p=position;p.y+=mod(t*(.25+f*.5)+f*24.,24.)-12.;p.x+=sin(t*.5+f*50.)*1.4;vec4 q=modelViewMatrix*vec4(p,1.);a=.35+.65*sin(t*2.+f*90.);gl_Position=projectionMatrix*q;gl_PointSize=e*(.1+.13*f)/-q.z;}",
    fragmentShader: "varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.84,.5,pow(max(0.,1.-d),2.)*a*.8);}"})); polvo.frustumCulled = false; E.add(polvo);

  /* qué está subido: se enciende hasta «luz» */
  let luz = -9, sel = yo; const nombre = r => traduce(r.nombre);
  function enciende(l) {
    if (l === luz) return; const antes = luz; luz = l; uL.value = Math.floor(l);
    for (let i = 0; i < N; i++) { const si = i <= l; losa.setColorAt(i, si ? blanco : oscuro); pedM.setColorAt(i, si ? blanco : oscuro); filete.setColorAt(i, si ? color[i] : cc.copy(color[i]).multiplyScalar(.28)); copa.setColorAt(i * 2, cc.setScalar(si ? 1 : .4)); copa.setColorAt(i * 2 + 1, cc);
      if (i < N - 1) for (let k = 0; k < PEL; k++) pel.setColorAt(i * PEL + k, i + (k + 1) / (PEL + 1) <= l + 1e-6 ? blanco : oscuro); }
    [losa, pedM, filete, copa, pel].forEach(m => { m.instanceColor.needsUpdate = true; });
    grupos.forEach((G, i) => { const si = i <= l, u = G.userData; if (antes !== -9 && si === i <= antes) return; u.escudo.material.uniforms.g.value = si ? 0 : 1; u.escudo.material.uniforms.b.value = si ? 1 : .62; u.brillo.material.opacity = 0;
      if (u.placa) { const m = u.placa.material, v = m.map; m.map = placa(rangos[i].nivel, nombre(rangos[i]), rangos[i].color, si); m.needsUpdate = true; if (v) v.dispose(); } });
  }

  /* ---------- Cámara ---------- */
  const cam = {f: 0, meta: 0, lejos: 1, metaL: 1}, ojo = new T.Vector3(), ve = new T.Vector3(), ojoL = new T.Vector3(), veL = new T.Vector3(), arr = new T.Vector2(), px = new T.Vector2(); let vert = false, vuelo = null, reloj = 0;
  const TOPE = N;   // f = N es el templo
  function cerca(f) {
    const k = suave(N - 1, N, f), i = Math.min(f, N - 1), P = punto(i), n = fuera(i), t = arriba(i), d = vert ? 1.42 : 1;
    ojo.copy(P).addScaledVector(n, 11.5 * d).addScaledVector(t, -9.5 * d).setY(P.y + 5.2 * d); ve.copy(P).addScaledVector(t, vert ? .4 : 2.4).setY(P.y + (vert ? 2.2 : 2.9));
    if (k > 0) { const w = vert ? 50 : 36; ojo.lerp(ojoL.copy(frente).multiplyScalar(w).setY(CIMA + 3.6), k); ve.lerp(veL.set(0, CIMA + (vert ? 7 : 7.4), 0), k); }
  }
  function coloca() {
    cerca(cam.f); const l = cam.lejos, a = giro(Math.min(cam.f, N - 1)) - .85 + Math.sin(reloj * .08) * .1 * l, D = vert ? 235 : 158;
    ojoL.set(Math.cos(a) * D, 52, -Math.sin(a) * D); veL.set(0, vert ? 40 : 41, 0); const e = l * l * (3 - 2 * l); ojo.lerp(ojoL, e); ve.lerp(veL, e);
    ojo.y += px.y * -.9 * (1 + l * 8); C.position.copy(ojo).addScaledVector(arr3.crossVectors(tmp.subVectors(ve, ojo).normalize(), C.up), px.x * 1.1 * (1 + l * 8)); C.lookAt(ve);
    const i = Math.min(cam.f, N), p = i / N, kt = suave(N - 1, N, i), n = fuera(Math.min(i, N - 1)).lerp(frente, kt).normalize(), t = new T.Vector3(n.z, 0, -n.x), foco = tmp.copy(i > N - .5 ? v0.set(0, CIMA, 0) : punto(Math.min(i, N - 1)));
    cielo.uniforms.p.value = p * (1 - l * .6); cielo.uniforms.sol.value.copy(t).multiplyScalar(-1).addScaledVector(n, -.55).normalize().setY(.13);
    const am = l > .4 ? 95 : 26; if (sol.shadow.camera.right !== am) { Object.assign(sol.shadow.camera, {left: -am, right: am, top: am, bottom: -am, far: am * 4.5}); sol.shadow.camera.updateProjectionMatrix(); }
    if (l > .4) foco.set(0, 38, 0); sol.target.position.copy(foco); sol.position.copy(foco).addScaledVector(t, -34 * am / 26).addScaledVector(n, 30 * am / 26).setY(foco.y + 38 * am / 26);
    sol.color.setRGB(1, .8 - p * .06, .6 + p * .14); E.fog.color.setRGB(.5 - p * .28, .34 - p * .19, .42 - p * .06); E.fog.near = 60 + l * 160; E.fog.far = 330 + l * 400;
    const y = Math.min(yo, N - 1); llama.position.copy(punto(y, 3.2, 4.2)); polvo.position.copy(foco); polvo.visible = l < .6; boveda.position.set(0, 0, 0);
  }
  const arr3 = new T.Vector3(), tmp = new T.Vector3(), v0 = new T.Vector3();

  const mide = () => { const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return; vert = w / h < 1.05; R.setSize(w, h, false); C.aspect = w / h; C.fov = vert ? 46 : 40; C.updateProjectionMatrix(); uE.value = h * R.getPixelRatio() * .95; };
  const marca = document.createElement("div"); marca.className = "ol-aqui"; marca.innerHTML = "<b data-noi18n></b>"; marca.firstChild.textContent = traduce("Estás aquí"); caja.append(marca);
  function pinta(dt) {
    reloj += dt; const suaviza = 1 - Math.exp(-dt * 5);
    if (vuelo) { vuelo.t += dt; const k = Math.min(1, vuelo.t / vuelo.d), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; cam.f = vuelo.a + (vuelo.b - vuelo.a) * e; cam.lejos = vuelo.la * (1 - Math.min(1, e * 1.6)); if (vuelo.luz) enciende(k < 1 ? Math.min(Math.floor(cam.f), yo) : avance); if (k === 1) { const f = vuelo.fin; vuelo = null; cam.meta = cam.f; cam.metaL = 0; if (f) f(); } }
    else { cam.f += (cam.meta - cam.f) * suaviza; cam.lejos += (cam.metaL - cam.lejos) * suaviza * .6; }
    px.lerp(arr, suaviza * .5); uT.value = cielo.uniforms.t.value = haz.material.uniforms.t.value = reloj; sol2.material.rotation = reloj * .03; coloca();
    nubes.forEach(m => { const u = m.userData, a = u.a + reloj * u.v; m.position.set(Math.cos(a) * u.r, u.y, Math.sin(a) * u.r); const d = m.position.distanceTo(C.position); m.material.opacity = u.o * Math.min(1, Math.max(0, (d - 14) / 26)); });
    grupos.forEach((G, i) => { const u = G.userData, s = i === sel, b = u.escudo; if (Math.abs(i - cam.f) > 16 && cam.lejos < .1) { G.visible = false; return; } G.visible = true; const base = i >= N ? 5.4 : 3.45; b.position.y = base + (s || i === yo ? .14 + Math.sin(reloj * 1.8) * .12 : 0); const e = (i >= N ? 7.6 : 4.1) * (s ? 1.12 : 1) * (1 + (i >= N ? .2 : .5) * cam.lejos); b.scale.setScalar(b.scale.x + (e - b.scale.x) * suaviza); u.brillo.material.opacity = i === yo && luz >= yo ? .62 + Math.sin(reloj * 2.2) * .12 : s ? .36 : i <= luz ? .1 : 0; });
    llama.intensity = luz >= yo ? 34 + Math.sin(reloj * 11) * 4 + Math.sin(reloj * 23) * 3 : 0;
    R.render(E, C);
    const G = grupos[yo]; tmp.copy(G.position).setY(G.position.y + (yo >= N ? 9.6 : 6.05)).project(C); const ve = luz >= yo && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.1 && cam.lejos < .3; marca.classList.toggle("ve", ve); if (ve) marca.style.transform = `translate(${((tmp.x + 1) / 2 * caja.clientWidth).toFixed(1)}px,${((1 - tmp.y) / 2 * caja.clientHeight).toFixed(1)}px)`;
    alMover({f: cam.f, lejos: cam.lejos, vuelo: !!vuelo});
  }

  /* ---------- Bucle: solo cuando se ve ---------- */
  let cuadro = 0, antes = 0, visible = false, muerto = false;
  const paso = t => { cuadro = 0; if (muerto) return; if (!caja.isConnected) return fin(); const real = t - antes, dt = Math.min(.05, real / 1000 || .016); antes = t; pinta(dt); aligera(real); pide(); };
  // si el dispositivo no llega, primero se baja la nitidez y luego se quitan las sombras
  let cuenta = 0, suma = 0, rebaja = 0;
  const aligera = ms => { if (rebaja > 2 || ms > 1000) return; suma += ms; if (++cuenta < 30) return; const m = suma / cuenta; cuenta = suma = 0; if (m < 38) return; rebaja++; if (rebaja < 3) { R.setPixelRatio(Math.max(.75, R.getPixelRatio() * .7)); mide(); } else { sol.castShadow = false; } };
  const pide = () => { if (!cuadro && visible && !document.hidden && !muerto) cuadro = requestAnimationFrame(paso); };
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (!caja.isConnected) return fin(); pide(); }), ro = new ResizeObserver(() => { mide(); if (!muerto) pide(); }); io.observe(caja); ro.observe(caja);
  document.addEventListener("visibilitychange", pide);
  function fin() { if (muerto) return; muerto = true; cancelAnimationFrame(cuadro); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", pide); E.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) { if (m.map) m.map.dispose(); if (m.uniforms && m.uniforms.m && m.uniforms.m.value) m.uniforms.m.value.dispose(); m.dispose(); } }); Object.values(dibujos).forEach(t => t.dispose()); R.dispose(); R.forceContextLoss(); lienzoGL.remove(); marca.remove(); }

  /* ---------- Ratón y dedo ---------- */
  const rayo = new T.Raycaster(), en = e => { const r = lienzoGL.getBoundingClientRect(); return new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  const sobre = e => { rayo.setFromCamera(en(e), C); const x = rayo.intersectObjects(tocables.filter(z => z.parent.visible), false)[0]; return x ? x.object.userData.i : -1; };
  let de = null, movio = false;
  lienzoGL.addEventListener("pointerdown", e => { if (e.button) return; de = {x: e.clientX, f: cam.f}; movio = false; });
  lienzoGL.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") arr.copy(en(e)).multiplyScalar(quieto ? 0 : 1);
    if (!de) { if (e.pointerType === "mouse") lienzoGL.style.cursor = sobre(e) >= 0 ? "pointer" : "grab"; return; }
    if (Math.abs(e.clientX - de.x) > 6 && !movio) { movio = true; de.x = e.clientX; de.f = cam.f; vuelo = null; enciende(avance); cam.metaL = 0; try { lienzoGL.setPointerCapture(e.pointerId); } catch (_) {} lienzoGL.style.cursor = "grabbing"; }
    if (movio) { cam.meta = Math.min(TOPE, Math.max(0, de.f - (e.clientX - de.x) / caja.clientWidth * (vert ? 5 : 9))); sel = Math.min(total - 1, Math.round(cam.meta)); alArrastrar(sel); pide(); }
  });
  const suelta = e => { if (de && !movio && e.type === "pointerup") { const i = sobre(e); if (i >= 0) alTocar(i); } if (de && movio) cam.meta = Math.round(cam.meta); de = null; lienzoGL.style.cursor = "grab"; };
  ["pointerup", "pointercancel"].forEach(t => lienzoGL.addEventListener(t, suelta)); lienzoGL.addEventListener("pointerleave", () => arr.set(0, 0));
  lienzoGL.addEventListener("webglcontextlost", e => { if (!muerto) { e.preventDefault(); caja.dispatchEvent(new Event("olimpo-roto")); } });

  mide(); enciende(-1); cam.f = cam.meta = 0; cam.lejos = cam.metaL = 1; coloca();
  return {
    ve(i) { sel = i; const b = Math.min(i, TOPE), d = Math.abs(b - cam.f); enciende(avance); if (quieto) { vuelo = null; cam.f = cam.meta = b; cam.lejos = cam.metaL = 0; } else if (d > 2.5 || cam.lejos > .3) vuelo = {t: 0, a: cam.f, b, d: Math.min(3.2, .9 + d * .06 + cam.lejos), la: cam.lejos}; else { vuelo = null; cam.meta = b; cam.metaL = 0; } pide(); },
    ya(i) { sel = i; vuelo = null; enciende(avance); cam.f = cam.meta = Math.min(i, TOPE); cam.lejos = cam.metaL = 0; pide(); },
    cima() { this.ve(TOPE); sel = Math.min(sel, total - 1); },
    subida(f) { enciende(0); sel = yo; vuelo = {t: -.9, a: 0, b: Math.min(yo, TOPE), d: 3.4 + yo * .075, la: 1, luz: true, fin: f}; pide(); },
    monte() { vuelo = null; enciende(avance); cam.metaL = 1; if (quieto) cam.lejos = 1; pide(); },
    foto(f, lejos) { vuelo = null; enciende(avance); cam.f = cam.meta = f; cam.lejos = cam.metaL = lejos; for (let k = 0; k < 2; k++) pinta(.05); },   // para las pruebas
    avanza(dt) { pinta(dt); return lienzoGL; }, posicion: () => cam.f, fin,
  };
}
const T_mezcla = (a, b, k) => a + (b - a) * k;
function suave(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
