/* Cuece el material de la roca (olimpo/materiales.js, monte) en dos texturas ya resueltas, que son las que se usan mientras la cámara se mueve.
   Uso: node herramientas/olimpo/cocer.js   (playwright; después de tocar materiales.js o de hornear el relieve otra vez).
   Escribe niveles/olimpo/roca-cocida.webp (raíz cuadrada del color) y roca-cocida-n.webp (normales en el espacio del mundo). */
const {chromium} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), {execFileSync} = require("child_process"), os = require("os");
const RAIZ = path.resolve(__dirname, "../.."), TIPO = {".js": "text/javascript", ".webp": "image/webp"}, W = 8192, H = 1024;
const srv = http.createServer((q, r) => { const f = path.join(RAIZ, q.url.split("?")[0]); if (q.url === "/") { r.writeHead(200, {"content-type": "text/html"}); return r.end("<body>"); } if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {"content-type": TIPO[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch({args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}), p = await b.newPage(); p.on("console", m => /rror/.test(m.text()) && console.log(m.text().slice(0, 600)));
  await p.goto(`http://localhost:${srv.address().port}/`);
  for (const [n, salida] of [["roca-cocida", "sqrt(max(diffuseColor.rgb,vec3(0.)))"], ["roca-cocida-n", "normalize(mN)*.5+.5"]]) {
    const d = await p.evaluate(async ([salida, W, H]) => {
      const T = await import("/niveles/three/three.js"), M = await import("/niveles/olimpo/materiales.js"), L = new T.TextureLoader(), tx = {};
      await Promise.all(["roca", "roca-n", "liquen", "hierba", "hierba-n", "tierra", "nieve-n", "relieve", "sombra"].map(async n => { const t = await L.loadAsync(`/niveles/olimpo/${n}.webp`); t.colorSpace = /-n$|relieve|sombra/.test(n) ? T.NoColorSpace : T.SRGBColorSpace; if (/relieve|sombra/.test(n)) t.flipY = false; else t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; tx[n.replace("-n", "N")] = t; }));
      const malla = await (await fetch("/niveles/olimpo/malla.bin")).arrayBuffer(), g = M.geometria(malla, 1), m = M.monte(tx), antes = m.onBeforeCompile;
      m.onBeforeCompile = s => { antes(s); s.vertexShader = s.vertexShader.replace(/}\s*$/, "gl_Position=vec4(horno*2.-1.,0.,1.);}"); s.fragmentShader = s.fragmentShader.replace("smoothstep(30.,110.,distance(P,cameraPosition))", ".35").replace("#include <dithering_fragment>", `gl_FragColor=vec4(${salida},1.);`); };
      const R = new T.WebGLRenderer({canvas: document.createElement("canvas")}), E = new T.Scene(), C = new T.PerspectiveCamera(), z = new T.WebGLRenderTarget(W, H), o = new T.Mesh(g, m); o.frustumCulled = false; E.add(o); R.setRenderTarget(z); R.render(E, C);
      const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(z, 0, 0, W, H, px); const rgb = new Uint8Array(W * H * 3); for (let i = 0, k = 0; i < px.length; i += 4) { rgb[k++] = px[i]; rgb[k++] = px[i + 1]; rgb[k++] = px[i + 2]; }
      let t = ""; for (let i = 0; i < rgb.length; i += 32768) t += String.fromCharCode.apply(null, rgb.subarray(i, i + 32768)); return btoa(t);
    }, [salida, W, H]);
    const crudo = path.join(os.tmpdir(), n + ".rgb"); fs.writeFileSync(crudo, Buffer.from(d, "base64"));
    execFileSync("python3", ["-c", "import sys;from PIL import Image;Image.frombytes('RGB',(int(sys.argv[3]),int(sys.argv[4])),open(sys.argv[1],'rb').read()).save(sys.argv[2],quality=80,method=4)", crudo, path.join(RAIZ, "niveles/olimpo", n + ".webp"), W, H]); fs.unlinkSync(crudo); console.log(n, fs.statSync(path.join(RAIZ, "niveles/olimpo", n + ".webp")).size);
  }
  await b.close(); srv.close();
})();
