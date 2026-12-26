#!/usr/bin/env node
/* Prueba completa de las cuentas en la web, con el servicio de sesión real de Supabase (github.com/supabase/auth), PostgreSQL y navegador.
   Imita lo mínimo de la API de datos y del almacén, siempre con los permisos de la base de datos. No prueba Google: necesita su servicio.
   Necesita: AUTH=ejecutable de supabase/auth y AUTH_SRC=su código (para las migraciones), PostgreSQL y el paquete «pg» en NODE_PATH.
   Uso: AUTH=… AUTH_SRC=… NODE_PATH=… node servidor/pruebas/completa.js [carpeta para capturas] */
const {chromium, devices} = require("playwright"), {Pool} = require("pg"), http = require("http"), net = require("net"), fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto"), {spawn, execFileSync: ej} = require("child_process");
const RAIZ = path.resolve(__dirname, "../.."), salida = process.argv[2], mal = [], di = (ok, t) => { console.log((ok ? "  bien  " : "  FALLA ") + t); if (!ok) mal.push(t); };
const BIN = process.env.PGBIN || fs.readdirSync("/usr/lib/postgresql").sort((a, b) => b - a).map(v => `/usr/lib/postgresql/${v}/bin`)[0], dir = fs.mkdtempSync(path.join(os.tmpdir(), "cuentas-")), root = process.getuid() === 0;
const pg = (c, ...a) => ej(root ? "runuser" : path.join(BIN, c), root ? ["-u", "postgres", "--", path.join(BIN, c), ...a] : a, {stdio: ["ignore", "ignore", "inherit"]});
const SECRETO = "prueba-prueba-prueba-prueba-prueba-1", b64 = x => Buffer.from(x).toString("base64url"), firma = p => { const a = b64('{"alg":"HS256","typ":"JWT"}') + "." + b64(JSON.stringify(p)); return a + "." + crypto.createHmac("sha256", SECRETO).update(a).digest("base64url"); };
const ANON = firma({role: "anon", exp: 4e9}), SERVICIO = firma({role: "service_role", exp: 4e9});
const abierto = f => new Promise(r => { const s = f.listen(0, "127.0.0.1", () => r(s.address().port)); }), espera = ms => new Promise(r => setTimeout(r, ms));
const correos = [], TIPO = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp"};
const smtp = net.createServer(s => { let d = "", datos = false; s.write("220 x\r\n"); s.on("error", () => {}); s.on("data", t => { d += t;
  for (;;) { if (datos) { const i = d.indexOf("\r\n.\r\n"); if (i < 0) return; const m = d.slice(0, i); d = d.slice(i + 5); datos = false; const dec = /base64/i.test(m) ? m + Buffer.from(m.split("\r\n\r\n").slice(1).join(""), "base64") : m.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))); correos.push(dec.replace(/&amp;/g, "&")); s.write("250 ok\r\n"); continue; }
    const i = d.indexOf("\r\n"); if (i < 0) return; const l = d.slice(0, i); d = d.slice(i + 2); if (/^data/i.test(l)) { datos = true; s.write("354 ok\r\n"); } else if (/^quit/i.test(l)) { s.end("221 x\r\n"); return; } else s.write("250 ok\r\n"); } }); });
let hijo = null, B = null, corte = false;
(async () => {
  // base de datos y servicio de sesión
  if (root) ej("chown", ["postgres", dir]);
  const pgp = await new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  pg("initdb", "-D", dir + "/d", "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8"); pg("pg_ctl", "-D", dir + "/d", "-w", "-l", dir + "/log", "-o", `-p ${pgp} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off`, "start");
  const db = new Pool({host: "127.0.0.1", port: pgp, user: "postgres", database: "postgres"}), sql = (q, v) => db.query(q, v);
  await sql(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create user supabase_auth_admin login createrole; create schema auth authorization supabase_auth_admin; grant create on database postgres to supabase_auth_admin; alter user supabase_auth_admin set search_path = 'auth'; grant usage on schema public, auth to anon, authenticated;`);
  const puerto = await new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); }), psmtp = await abierto(smtp);
  const pool = {}, srv = http.createServer((q, r) => atender(q, r).catch(e => { r.writeHead(500); r.end(e.message); })), pweb = await abierto(srv), base = `http://127.0.0.1:${pweb}/`;
  const env = {...process.env, DATABASE_URL: `postgres://supabase_auth_admin@127.0.0.1:${pgp}/postgres?sslmode=disable`, GOTRUE_DB_DRIVER: "postgres", DB_NAMESPACE: "auth", GOTRUE_DB_MIGRATIONS_PATH: path.join(process.env.AUTH_SRC, "migrations"), GOTRUE_JWT_SECRET: SECRETO, GOTRUE_JWT_AUD: "authenticated", GOTRUE_JWT_DEFAULT_GROUP_NAME: "authenticated", GOTRUE_JWT_ADMIN_ROLES: "service_role", GOTRUE_JWT_EXP: "3600",
    API_EXTERNAL_URL: base + "auth/v1", GOTRUE_API_HOST: "127.0.0.1", PORT: String(puerto), GOTRUE_SITE_URL: base, GOTRUE_URI_ALLOW_LIST: base, GOTRUE_SMTP_HOST: "127.0.0.1", GOTRUE_SMTP_PORT: String(psmtp), GOTRUE_SMTP_ADMIN_EMAIL: "a@ejemplo.es", GOTRUE_SMTP_MAX_FREQUENCY: "0s", GOTRUE_RATE_LIMIT_EMAIL_SENT: "1000", GOTRUE_MAILER_AUTOCONFIRM: "false", GOTRUE_EXTERNAL_EMAIL_ENABLED: "true", GOTRUE_PASSWORD_MIN_LENGTH: "10",
    GOTRUE_MAILER_URLPATHS_CONFIRMATION: "/auth/v1/verify", GOTRUE_MAILER_URLPATHS_RECOVERY: "/auth/v1/verify", GOTRUE_LOG_LEVEL: "error"};
  ej(process.env.AUTH, ["migrate"], {env, cwd: dir, stdio: ["ignore", "ignore", "pipe"]});
  await sql(fs.readFileSync(path.join(__dirname, "entorno.sql"), "utf8").split("create schema storage;")[1].replace(/^/, "create schema storage;"));
  for (const f of fs.readdirSync(path.join(RAIZ, "servidor/migraciones")).sort()) await sql(fs.readFileSync(path.join(RAIZ, "servidor/migraciones", f), "utf8"));
  await sql(`insert into public.documentos (id, tipo, publicado, pdf) values ('sumer', 'general', true, 'pdf/sumer.pdf'); insert into storage.objects (bucket_id, name) values ('reservado', 'pdf/sumer.pdf');`);
  hijo = spawn(process.env.AUTH, ["serve"], {env, cwd: dir, stdio: ["ignore", "ignore", "ignore"]});
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${puerto}/health`)).ok) break; } catch (_) {} await espera(100); }

  // la petición se hace en la base de datos con el papel y el usuario que dice su sesión, como en Supabase
  async function como(q, f) {
    const t = (q.headers.authorization || "").replace("Bearer ", ""), [a, p, s] = t.split("."); if (crypto.createHmac("sha256", SECRETO).update(a + "." + p).digest("base64url") !== s) throw new Error("firma");
    const j = JSON.parse(Buffer.from(p, "base64url")), c = await db.connect(); try { await c.query("begin"); await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [j.sub || "", JSON.stringify(j)]); await c.query("set local role " + (j.role === "authenticated" ? "authenticated" : "anon")); const x = await f(c); await c.query("commit"); return x; } catch (e) { await c.query("rollback"); throw e; } finally { c.release(); }
  }
  async function atender(q, r) {
    const u = new URL(q.url, base), json = (n, x) => { r.writeHead(n, {"content-type": "application/json"}); r.end(JSON.stringify(x)); }, cuerpo = async () => { const L = []; for await (const c of q) L.push(c); return Buffer.concat(L); };
    if (corte && /^\/(rest|auth)/.test(u.pathname)) { r.writeHead(503); return r.end(); }
    if (u.pathname.startsWith("/auth/v1")) { const c = await cuerpo(), h = {...q.headers}; ["host", "connection", "content-length", "transfer-encoding"].forEach(k => delete h[k]); const x = await fetch(`http://127.0.0.1:${puerto}${u.pathname.slice(8)}${u.search}`, {method: q.method, headers: h, body: c.length ? c : undefined, redirect: "manual"}); const H = {}; x.headers.forEach((v, k) => { if (!/encoding|length/.test(k)) H[k] = v; }); r.writeHead(x.status, H); return r.end(Buffer.from(await x.arrayBuffer())); }
    if (u.pathname.startsWith("/rest/v1/")) { const n = u.pathname.slice(9);
      try {
        if (n.startsWith("rpc/")) { const a = JSON.parse(await cuerpo() || "{}"), k = Object.keys(a), f = n.slice(4); if (![f, ...k].every(x => /^\w+$/.test(x))) throw 0; const x = await como(q, c => c.query(`select public.${f}(${k.map((x, i) => `${x} => $${i + 1}`).join()}) v`, k.map(x => typeof a[x] === "object" ? JSON.stringify(a[x]) : a[x]))); return json(200, x.rows[0].v === "" ? null : x.rows[0].v); }
        if (!/^\w+$/.test(n) || !/^[\w,]+$/.test(u.searchParams.get("select"))) throw 0; const id = u.searchParams.get("id"); const x = await como(q, c => c.query(`select ${u.searchParams.get("select")} from public.${n}${id ? " where id = $1" : ""}`, id ? [id.replace("eq.", "")] : [])); return json(200, x.rows);
      } catch (e) { return json(e.code === "42501" ? 403 : 400, {code: e.code, message: e.message}); } }
    if (u.pathname.startsWith("/storage/v1/object/sign/reservado/")) { const n = decodeURIComponent(u.pathname.slice(34)), x = await como(q, c => c.query("select 1 from storage.objects where name = $1", [n])); return x.rowCount ? json(200, {signedURL: `/object/sign/reservado/${n}?token=${firma({n, exp: Date.now() / 1000 + 60})}`}) : json(400, {statusCode: "404", error: "not_found", message: "Object not found"}); }
    const f = path.join(RAIZ, decodeURIComponent(u.pathname).replace(/\/$/, "/index.html")); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, {"content-type": TIPO[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(r);
  }

  B = await chromium.launch();
  const nav = async (o = {}, cfg = {google: true, correo: true}) => { const cx = await B.newContext({viewport: {width: 1280, height: 850}, locale: "es-ES", ...o}); await cx.addInitScript(c => { window.HISTORIA_CUENTA = c; }, {url: base.slice(0, -1), clave: ANON, ...cfg}); const p = await cx.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => mal.push("error de la página: " + e.message)); return p; };
  const ir = async (p, h = "#lotuyo") => { await p.goto(base + h); await p.waitForSelector("#acb"); }, ls = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("historia-" + k)), k), foto = (p, n) => salida && p.screenshot({path: path.join(salida, n + ".png")});
  const enlace = async (para, desde = 0) => { for (let i = 0; i < 80; i++) { const m = correos.slice(desde).reverse().find(x => x.toLowerCase().includes(`to: ${para}`) || x.toLowerCase().includes(`<${para}>`)); if (m) return /href="([^"]+)"/.exec(m)[1]; await espera(50); } throw new Error("no llega el correo a " + para); };
  const guardado = p => p.waitForFunction(() => { const m = JSON.parse(localStorage.getItem("historia-nube") || "{}"); return m.v > 0 && !m.todo; }, null, {timeout: 8000}), version = async e => (await sql("select version, datos from public.progreso p join auth.users u on u.id = p.usuario where email = $1", [e])).rows[0];
  const sinc = p => p.evaluate(() => Cuenta.sincronizar()), entrar = async (p, c, k) => { await p.click("#acb"); await p.fill("#acc", c); await p.fill("#ack", k); await p.click(".acd form .btn"); };
  const cerrada = p => p.waitForFunction(() => !document.querySelector(".acd").open);

  console.log("--- Registro con correo");
  let p = await nav(); await ir(p); await p.evaluate(() => { localStorage.setItem("historia-favoritos", '["ur","kish"]'); LoTuyo.Colecciones.crear("Batallas"); Niveles.aplicar("doc:uruk", 25, "doc", "uruk", true); });
  await p.click("#acb"); await p.click("[data-vista=registro]"); await p.fill("#acn", "Ana"); await p.fill("#acc", "ana@ejemplo.es"); await p.fill("#ack", "clave-de-ana-1"); await p.check("#ace"); await p.check("#acx"); await foto(p, "registro"); await p.click(".acd form .btn"); await p.waitForSelector("text=Mira tu correo");
  di(await p.evaluate(() => !Acceso.usuario()), "sin confirmar el correo no hay sesión"); await p.click(".acd [data-cerrar] >> nth=1");
  await entrar(p, "ana@ejemplo.es", "clave-de-ana-1"); await p.waitForSelector("text=Primero confirma tu correo"); di(true, "y si se intenta entrar, lo dice"); await p.keyboard.press("Escape");
  await p.goto(await enlace("ana@ejemplo.es")); await p.waitForFunction(() => window.Acceso && Acceso.usuario()); await guardado(p);
  di(await p.evaluate(() => Acceso.usuario().nombre === "Ana" && !location.search && location.hash === "#lotuyo"), "el enlace confirma, entra y vuelve a donde estaba, sin restos en la dirección");
  let v = await version("ana@ejemplo.es"); di(v.datos.datos.favoritos.join() === "ur,kish" && v.datos.datos.colecciones.length === 1 && v.datos.datos.xp.u["doc:uruk"][0] === 25, "lo que había en el navegador pasa a la cuenta");
  await p.goto(base + "#lotuyo/datos"); await p.waitForSelector("[data-cu=salir]"); await foto(p, "tu-cuenta"); await p.reload(); await p.waitForFunction(() => window.Acceso && Acceso.usuario()); di(true, "la sesión sigue al recargar");

  console.log("--- Otro dispositivo");
  let m = await nav(); await ir(m); await m.evaluate(() => { localStorage.setItem("historia-favoritos", '["lagash"]'); }); await entrar(m, "ana@ejemplo.es", "mala-mala-mala"); await m.waitForSelector("text=no son correctos"); di(true, "clave equivocada"); await m.fill("#ack", "clave-de-ana-1"); await m.click(".acd form .btn"); await cerrada(m); await guardado(m); await sinc(m);
  di((await ls(m, "favoritos")).sort().join() === "kish,lagash,ur" && !!(await ls(m, "xp")).u["doc:uruk"], "tiene lo de la cuenta y lo suyo");
  await m.evaluate(() => { localStorage.setItem("historia-favoritos", JSON.stringify(JSON.parse(localStorage.getItem("historia-favoritos")).filter(x => x !== "ur"))); }); await sinc(m);
  await p.evaluate(() => { const f = JSON.parse(localStorage.getItem("historia-favoritos")); f.push("nippur"); localStorage.setItem("historia-favoritos", JSON.stringify(f)); Niveles.aplicar("doc:ur", 25, "doc", "ur", true); }); await sinc(p); await sinc(m);
  const fp = (await ls(p, "favoritos")).sort().join(), fm = (await ls(m, "favoritos")).sort().join(); di(fp === "kish,lagash,nippur" && fm === fp, "cambios a la vez en dos sitios: lo añadido se junta y lo quitado no vuelve (" + fp + " / " + fm + ")"); const xp = await ls(m, "xp"); di(!!xp.u["doc:ur"] && xp.xp === (await ls(p, "xp")).xp, "la experiencia llega al otro dispositivo");
  await m.evaluate(() => { const c = LoTuyo.Colecciones.todas()[0]; LoTuyo.Colecciones.quitar(c.id); }); await sinc(m); await sinc(p); di((await ls(p, "colecciones")).length === 0, "una colección eliminada no reaparece");
  await sinc(m); v = await version("ana@ejemplo.es"); await sinc(p); await sinc(m); await sinc(p); const v2 = await version("ana@ejemplo.es"), a1 = v.datos.datos, a2 = v2.datos.datos; di(v2.version === v.version, "sin cambios no se escribe nada " + Object.keys(a1).filter(k => JSON.stringify(a1[k]) !== JSON.stringify(a2[k])).map(k => k + JSON.stringify(a1[k]) + JSON.stringify(a2[k])));

  console.log("--- PDF y visitantes");
  const w = await nav(); await ir(w, "#doc-sumer"); await w.waitForSelector("#pdf:not([hidden])"); await w.waitForTimeout(500); await w.click("#pdf"); await w.waitForSelector("text=Las descargas en PDF son para usuarios registrados"); await foto(w, "pdf-visitante"); di(true, "al visitante se le pide la cuenta");
  const dir2 = await fetch(base + "storage/v1/object/sign/reservado/pdf/sumer.pdf", {method: "POST", headers: {authorization: "Bearer " + ANON}}); di(dir2.status === 400, "y pidiendo el archivo directamente, tampoco");
  await p.goto(base + "#doc-sumer"); await p.waitForSelector("#pdf:not([hidden])"); await p.waitForTimeout(500); const [pet] = await Promise.all([p.waitForRequest(/token=/), p.click("#pdf")]); di(/pdf\/sumer\.pdf/.test(pet.url()), "a la usuaria registrada se le da el enlace"); await espera(400); await ir(p);

  console.log("--- Entrada sin nombre ni términos (como con Google)");
  await fetch(base + "auth/v1/admin/users", {method: "POST", headers: {authorization: "Bearer " + SERVICIO, "content-type": "application/json"}, body: JSON.stringify({email: "dana@ejemplo.es", password: "clave-de-dana", email_confirm: true, user_metadata: {full_name: "Dana"}})});
  await w.keyboard.press("Escape"); await entrar(w, "dana@ejemplo.es", "clave-de-dana"); await w.waitForSelector("text=Un último paso"); await foto(w, "ultimo-paso"); await w.fill("#acn", "ana"); di(await w.locator(".acd input:checked").count() === 0, "ninguna casilla viene marcada"); await w.click(".acd form .btn"); di(/edad mínima/.test(await w.locator("#acmal").innerText()), "pide la edad mínima"); await w.check("#ace"); await w.click(".acd form .btn"); di(/términos/.test(await w.locator("#acmal").innerText()), "pide aceptar los términos"); await w.check("#acx"); await w.click(".acd form .btn"); await w.waitForSelector("text=Ese nombre ya está cogido"); await w.fill("#acn", "Dana"); await w.click(".acd form .btn"); await cerrada(w); await guardado(w); di(await w.evaluate(() => Acceso.usuario().nombre === "Dana"), "y un nombre libre, y entra");

  await sql("update public.perfiles set terminos = '0' where nombre = 'Dana'"); await w.reload(); await w.waitForSelector("text=Hemos cambiado los términos"); await foto(w, "terminos-nuevos"); await w.click(".acd form .btn"); di(/aceptar los términos/.test(await w.locator("#acmal").innerText()), "si cambian los términos, hay que aceptarlos para seguir"); await w.check("#acx"); await w.click(".acd form .btn"); await cerrada(w); di(await w.evaluate(() => Acceso.usuario().nombre === "Dana" && !Acceso.usuario().falta), "y conserva su nombre");

  console.log("--- Salir, ordenador compartido y cortes");
  corte = true; await m.evaluate(() => { localStorage.setItem("historia-favoritos", '["isin"]'); }); await m.goto(base + "#lotuyo/datos").catch(() => {}); corte = false; await m.reload(); await m.waitForFunction(() => window.Acceso && Acceso.usuario()); await guardado(m); await sinc(m); di((await version("ana@ejemplo.es")).datos.datos.favoritos.join() === "isin", "lo hecho sin conexión se guarda al volver");
  await m.waitForSelector("[data-cu=salir]"); corte = true; await m.evaluate(() => { localStorage.setItem("historia-favoritos", '["isin","larsa"]'); }); await m.click("[data-cu=salir]"); await m.click(".acd form .btn"); await m.waitForSelector("text=Si sales ahora, lo perderás", {timeout: 25000}); di((await ls(m, "favoritos")).length === 2, "si no se ha podido guardar, avisa antes de salir"); corte = false; await m.click(".acd form .btn"); await cerrada(m);
  di((await version("ana@ejemplo.es")).datos.datos.favoritos.length === 2 && await ls(m, "favoritos") === null && await ls(m, "nube") === null && await m.evaluate(() => !Acceso.usuario()), "al salir queda en la cuenta y nada en el navegador");
  await m.reload(); await m.waitForSelector("#acb"); await entrar(m, "dana@ejemplo.es", "clave-de-dana"); await cerrada(m); await guardado(m); di((await ls(m, "favoritos") || []).length === 0, "la siguiente persona no ve lo de Ana");

  console.log("--- Contraseña olvidada");
  const o = await nav(); await ir(o); let n = correos.length; await o.click("#acb"); await o.click("[data-vista=recuperar]"); await o.fill("#acc", "ana@ejemplo.es"); await o.click(".acd form .btn"); await o.waitForSelector("text=Mira tu correo"); const en = await enlace("ana@ejemplo.es", n);
  await o.goto(en); await o.waitForSelector("text=Pon una contraseña nueva"); await o.fill("#ack", "clave-nueva-1"); await o.click(".acd form .btn"); await cerrada(o); di(true, "el enlace deja poner una nueva"); const t = await nav(); await ir(t); await entrar(t, "ana@ejemplo.es", "clave-de-ana-1"); await t.waitForSelector("text=no son correctos"); await t.fill("#ack", "clave-nueva-1"); await t.click(".acd form .btn"); await cerrada(t); di(true, "vale la nueva y no la antigua");
  const x = await nav(); await x.goto(en); await x.waitForSelector("text=El enlace ya no vale"); await foto(x, "enlace-caducado"); di(true, "un enlace usado se explica");

  console.log("--- Borrar y eliminar");
  await guardado(t); await t.goto(base + "#lotuyo/datos"); await t.waitForSelector("#tyborra"); await t.click("#tyborra"); await t.click("#tyborra"); await t.waitForFunction(() => { const m = JSON.parse(localStorage.getItem("historia-nube")); return m && !m.todo; }); await sinc(t); v = await version("ana@ejemplo.es"); di(!v.datos.datos.favoritos.length && !v.datos.datos.xp.xp, "«Borrar todo» lo borra también de la cuenta");
  await sql("update auth.users set last_sign_in_at = now() - interval '1 hour' where email = 'ana@ejemplo.es'"); await t.click("[data-cu=eliminar]"); await t.click("[data-cu=eliminar]"); await t.waitForSelector("text=Por seguridad"); di(true, "eliminar pide haber entrado hace poco");
  await sql("update auth.users set last_sign_in_at = now() where email = 'ana@ejemplo.es'"); await t.click("[data-cu=eliminar]"); await t.waitForFunction(() => !Acceso.usuario()); di(!(await sql("select 1 from auth.users where email = 'ana@ejemplo.es'")).rowCount && !await version("ana@ejemplo.es"), "la cuenta y sus datos desaparecen del servidor");
  await p.reload(); await p.waitForSelector("#acb"); await p.waitForFunction(() => !Acceso.usuario(), null, {timeout: 8000}); di(true, "en el otro dispositivo se cierra la sesión");

  console.log("--- Aspecto");
  const g = await nav({}, {google: true, correo: false}); await ir(g); await g.click("#acb"); di(await g.locator(".acd input").count() === 0 && await g.locator("[data-google]").count() === 1, "solo con Google no se enseña el correo"); await foto(g, "solo-google");
  const {defaultBrowserType, ...px} = devices["Pixel 7"], mo = await nav(px); await ir(mo); di(await mo.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(".nav .logo")); return document.documentElement.scrollWidth <= innerWidth && r.getBoundingClientRect().right <= document.querySelector("#acb").getBoundingClientRect().left; }), "en el móvil cabe el botón"); await mo.click("#acb"); await mo.click("[data-vista=registro]"); await foto(mo, "movil"); di(await mo.evaluate(() => { const c = document.querySelector(".acd"); return c.scrollWidth <= c.clientWidth; }), "y la ventana");
  for (const l of ["en", "ca", "fr"]) { const q = await nav(); await q.addInitScript(l => localStorage.setItem("historia-idioma", l), l); await ir(q, "#lotuyo/datos"); let tx = await q.locator("#app").innerText(); for (const vi of ["entrar", "registro", "recuperar", "correo", "salir", "nueva", "fallido", "completar", "cambio"]) { await q.evaluate(v => Acceso.abrir(v), vi); await q.waitForTimeout(120); tx += await q.locator(".acd").innerText(); } const es = tx.match(/Contraseña|cuenta\b|Nombre de usuario|acepto los|Tengo 14|Usamos tus|Google nos|Hemos cambiado|Lee la|Al menos|Un último|El enlace|Lo tuyo se|Ahora se/g); di(!es, `traducido (${l}) ${es || ""}`); }
  const z = await (await B.newContext()).newPage(); const pide = []; z.on("request", q => pide.push(q.url())); await z.goto(base + "#lotuyo/datos"); await z.waitForSelector(".ty"); di(!pide.some(u => /supabase|acceso/.test(u)) && !await z.locator("#acb").count() && /Aún no hay cuentas|There are no accounts/.test(await z.locator("#app").innerText()), "sin configurar, la web no enseña ni carga nada de esto");
})().catch(e => { mal.push(e.stack.split("\n").slice(0, 12).join("\n")); }).finally(async () => {
  if (B) await B.close(); if (hijo) hijo.kill(); try { pg("pg_ctl", "-D", dir + "/d", "-m", "immediate", "stop"); } catch (_) {} fs.rmSync(dir, {recursive: true, force: true});
  console.log(mal.length ? "\nFallos:\n- " + mal.join("\n- ") : "\nTodo bien"); process.exit(mal.length ? 1 : 0);
});
