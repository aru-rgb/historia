/* Cuentas de usuario (puntos 17, 18 y 19): sesión, copia de «Lo tuyo» en el servidor y descargas reservadas. Ver servidor/LEEME.md.
   Mientras CONFIG no tenga dirección, no hace ni enseña nada: la web funciona como siempre, guardando en el navegador.
   La clave de CONFIG es la pública (publishable). La secreta no puede estar aquí nunca. */
(function () {
"use strict";
const CONFIG = window.HISTORIA_CUENTA || {url: "https://faspdxxjnvfksvxngpqg.supabase.co", clave: "sb_publishable_s3leXjpjSsrbfmX1yn3rkw_MCmtucF-", google: true, correo: false};
const activa = !!(CONFIG.url && CONFIG.clave && (CONFIG.google || CONFIG.correo)), TERMINOS = "1";
const T = s => window.i18nT ? window.i18nT(s) : s, esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const TX = {
"El rango más alto de AETERNUM. Solo lo tienes tú.":["The highest rank in AETERNUM. Only you hold it.","El rang més alt d’AETERNUM. Només el tens tu.","Le rang le plus élevé d’AETERNUM. Vous seul le détenez."],"Rango supremo":["Supreme rank","Rang suprem","Rang suprême"],"Solo tú lo ves":["Only you see this","Només ho veus tu","Vous seul le voyez"],"Solo tú puedes leerlo: todavía no está publicado.":["Only you can read this: it isn’t published yet.","Només tu ho pots llegir: encara no està publicat.","Vous seul pouvez le lire : il n’est pas encore publié."],
"Se guarda en tu cuenta: lo verás igual en tus otros dispositivos.":["Saved in your account: you’ll see it on your other devices too.","Es desa al teu compte: ho veuràs igual als altres dispositius.","Enregistré dans votre compte : vous le retrouverez sur vos autres appareils."],"Ahora se guarda solo en este navegador. Con una cuenta gratis lo tendrás en todos tus dispositivos.":["Right now it’s saved only in this browser. With a free account you’ll have it on all your devices.","Ara es desa només en aquest navegador. Amb un compte gratis ho tindràs a tots els dispositius.","Pour l’instant, c’est enregistré uniquement dans ce navigateur. Avec un compte gratuit, vous l’aurez sur tous vos appareils."],
"Tu cuenta":["Your account","El teu compte","Votre compte"],"Todo guardado en tu cuenta.":["Everything is saved in your account.","Tot desat al teu compte.","Tout est enregistré dans votre compte."],"Guardando…":["Saving…","Desant…","Enregistrement…"],"No se ha podido guardar en tu cuenta. Sigue guardado en este navegador y lo volveremos a intentar.":["Couldn’t save to your account. It’s still saved in this browser and we’ll try again.","No s’ha pogut desar al teu compte. Continua desat en aquest navegador i ho tornarem a provar.","Impossible d’enregistrer dans votre compte. C’est toujours dans ce navigateur et nous réessaierons."],
"No se ha podido guardar lo último. Si sales ahora, lo perderás.":["The latest changes couldn’t be saved. If you sign out now, you’ll lose them.","No s’ha pogut desar el darrer. Si surts ara, ho perdràs.","Les dernières modifications n’ont pas pu être enregistrées. Si vous vous déconnectez maintenant, vous les perdrez."],"Salir igualmente":["Sign out anyway","Surt igualment","Se déconnecter quand même"],
"Eliminar mi cuenta":["Delete my account","Elimina el meu compte","Supprimer mon compte"],"¿Seguro? Eliminar para siempre":["Sure? Delete forever","Segur? Elimina per sempre","Sûr ? Supprimer définitivement"],"Borra tu cuenta y todo lo que hay en ella. No se puede deshacer.":["Deletes your account and everything in it. This can’t be undone.","Esborra el teu compte i tot el que hi ha. No es pot desfer.","Supprime votre compte et tout son contenu. Action irréversible."],"Por seguridad, cierra la sesión, entra otra vez y repítelo antes de 10 minutos.":["For your security, sign out, sign in again and repeat this within 10 minutes.","Per seguretat, tanca la sessió, torna a entrar i repeteix-ho abans de 10 minuts.","Par sécurité, déconnectez-vous, reconnectez-vous et recommencez dans les 10 minutes."],"No se ha podido eliminar. Vuelve a intentarlo.":["Couldn’t delete it. Try again.","No s’ha pogut eliminar. Torna-ho a provar.","Suppression impossible. Réessayez."],"No se ha podido descargar. Vuelve a intentarlo.":["Couldn’t download it. Try again.","No s’ha pogut descarregar. Torna-ho a provar.","Téléchargement impossible. Réessayez."],
"Tu historial, tus favoritos, tu nivel y tus colecciones se guardan en tu cuenta. Solo los ves tú.":["Your history, favourites, level and collections are saved in your account. Only you can see them.","El teu historial, els preferits, el nivell i les col·leccions es desen al teu compte. Només els veus tu.","Votre historique, vos favoris, votre niveau et vos collections sont enregistrés dans votre compte. Vous seul les voyez."]};

let sb = null, yo = null, perfil = null, estado = "", listo = null;

/* ---------- Copia en el servidor ---------- */
/* historia-nube: {u: de quién es lo que hay en este navegador, v: última versión vista del servidor, h: huella de lo ya guardado,
   base: favoritos y colecciones de entonces (para distinguir «aún no lo tiene» de «lo ha quitado»), todo: 1 si se borró todo a propósito} */
const K = "historia-nube", Nube = {
  leer() { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (_) { return {}; } },
  poner(m) { try { localStorage.setItem(K, JSON.stringify(m)); } catch (_) {} },
};
const D = () => window.LoTuyo.Datos;
const huella = () => { const t = JSON.stringify(D().copia().datos); let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return t.length + ":" + (h >>> 0); };
// el mismo texto aunque el servidor devuelva las claves en otro orden
const igual = (a, b) => { const o = x => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, o(x[k])])) : Array.isArray(x) ? x.map(o) : x; return JSON.stringify(o(a)) === JSON.stringify(o(b)); };
const lista = x => Array.isArray(x) ? x : [];
/* Junta lo del servidor con lo de aquí. Lo que faltaba en uno de los dos y estaba en la base, es que se quitó: no vuelve. */
function juntar(remoto, base) {
  const aqui = {f: D().leer("favoritos"), c: D().leer("colecciones")}, r = remoto && remoto.datos || {}, alli = {f: lista(r.favoritos), c: lista(r.colecciones)};
  if (!D().sumar(remoto)) return false;
  // el orden, el del servidor: si cada dispositivo pusiera el suyo, no pararían de reescribirse
  const orden = (L, R) => [...R.filter(x => L.includes(x)), ...L.filter(x => !R.includes(x))], porId = ids => L => orden(L.map(c => c.id), ids).map(id => L.find(c => c.id === id));
  D().poner("favoritos", orden(D().leer("favoritos"), alli.f));
  D().poner("colecciones", porId(alli.c.map(c => c.id))(D().leer("colecciones")).map(c => { const s = alli.c.find(x => x.id === c.id); return s ? {...c, docs: orden(c.docs, lista(s.docs))} : c; }));
  if (!base) return true;
  const fuera = (b, x, y) => new Set(lista(b).filter(i => !x.includes(i) || !y.includes(i))), ids = L => L.map(c => c.id);
  const f = fuera(base.f, aqui.f, alli.f), c = fuera(ids(lista(base.c)), ids(aqui.c), ids(alli.c)), de = (L, id) => L.find(x => x.id === id);
  D().poner("favoritos", D().leer("favoritos").filter(i => !f.has(i)));
  D().poner("colecciones", D().leer("colecciones").filter(x => !c.has(x.id)).map(x => {
    const b = de(lista(base.c), x.id), a = de(aqui.c, x.id), s = de(alli.c, x.id); if (!b || !a || !s) return x;
    const q = fuera(b.docs, a.docs, lista(s.docs)); return {...x, n: a.n === b.n ? s.n : a.n, docs: x.docs.filter(d => !q.has(d))};
  }));
  return true;
}
async function pasada() {
  for (let i = 0; i < 4; i++) {
    const {data, error} = await sb.from("progreso").select("datos,version").maybeSingle(); if (error) throw error;
    let m = Nube.leer(); const v = data ? data.version : 0, uid = yo.id; let cambiado = false;
    if (m.u && m.u !== uid) { D().borrar(); m = {}; cambiado = true; }      // lo que había era de otra persona
    if (!m.todo && data && m.v !== v) { if (!juntar(data.datos, m.u === uid && m.base)) throw new Error("copia"); cambiado = true; }
    const h = huella(), base = {f: D().leer("favoritos"), c: D().leer("colecciones")}; let nueva = v;
    if (!data || m.todo || (m.h !== h || m.v !== v) && !igual(D().copia().datos, data.datos.datos)) {
      const r = await sb.rpc("guardar_progreso", {p_datos: D().copia(), p_version: v});
      if (r.error) { if (/otra-version/.test(r.error.message)) { if (cambiado) Nube.poner({u: uid, v, h: "", base: {f: lista(data && data.datos.datos.favoritos), c: lista(data && data.datos.datos.colecciones)}, ...(m.todo ? {todo: 1} : {})}); continue; } throw r.error; }
      nueva = r.data;
    }
    Nube.poner({u: uid, v: nueva, h, base}); return cambiado;
  }
  throw new Error("otra-version");
}
let en = null, reloj = 0;
function sincronizar() {
  if (!yo || !perfil || !perfil.terminos) return Promise.resolve(false);
  if (en) return en;
  poner("Guardando…");
  const f = () => pasada();      // una pestaña cada vez
  return en = (navigator.locks ? navigator.locks.request(K, f) : f()).then(c => { poner("Todo guardado en tu cuenta."); if (c) repintar(); return true; }, () => { poner("No se ha podido guardar en tu cuenta. Sigue guardado en este navegador y lo volveremos a intentar."); return false; }).finally(() => { en = null; });
}
function poner(t) { estado = t; document.querySelectorAll("[data-cuenta-estado]").forEach(e => { e.textContent = T(t); }); }
const pendiente = () => { const m = Nube.leer(); return m.todo || m.u !== yo.id || m.h !== huella(); };
const siHace = () => { if (yo && !en && pendiente()) sincronizar(); };
const repintar = () => { if (/^#(lotuyo|favoritos)/.test(location.hash) && !document.querySelector("dialog[open]")) dispatchEvent(new HashChangeEvent("hashchange")); };

/* ---------- Sesión ---------- */
const CLAVES = {invalid_credentials: "credenciales", email_not_confirmed: "confirmar", weak_password: "corta", over_email_send_rate_limit: "intentos", over_request_rate_limit: "intentos", email_address_invalid: "correo", validation_failed: "correo", same_password: "misma"};
const fallo = r => { if (r.error) throw new Error(CLAVES[r.error.code] || (r.error.status === 429 ? "intentos" : /nombre-no-disponible/.test(r.error.message) ? "ocupado" : /edad-minima/.test(r.error.message) ? "edad" : "red")); return r.data; };
const vuelta = () => location.origin + location.pathname;
const recordar = h => { try { sessionStorage.setItem("historia-volver", h || location.hash); } catch (_) {} };
let oir = () => {};
const servicio = {
  opciones: {google: CONFIG.google, correo: CONFIG.correo},
  async google(destino) { recordar(destino); fallo(await sb.auth.signInWithOAuth({provider: "google", options: {redirectTo: vuelta(), queryParams: {prompt: "select_account"}}})); },
  async entrar(email, password) { fallo(await sb.auth.signInWithPassword({email, password})); },
  async registrar({nombre, correo, clave, terminos, edad}) { recordar(); fallo(await sb.auth.signUp({email: correo, password: clave, options: {emailRedirectTo: vuelta(), data: {nombre, terminos, edad}}})); },
  async recuperar(correo) { recordar(); fallo(await sb.auth.resetPasswordForEmail(correo, {redirectTo: vuelta()})); },
  async nueva(password) { fallo(await sb.auth.updateUser({password})); },
  async completar(nombre, edad) { fallo(await sb.rpc("completar_registro", {p_nombre: nombre, p_terminos: TERMINOS, p_edad: edad})); await cargar(yo); },
  async salir(igual) { if (perfil && perfil.terminos && !igual) { const ok = await sincronizar(); if (!ok || pendiente() && !await sincronizar()) throw new Error("sin-guardar"); } await cerrar(); },
  alCambiar(f) { oir = f; },
};
/* ---------- Fundador ---------- */
/* Lo dice la base de datos (tabla fundadores). Tocar esto en el navegador solo cambia los adornos: los documentos sin publicar y el escudo los da el almacén, y solo a él */
let fundador = null;
async function verFundador(u) {
  const r = await sb.from("fundadores").select("usuario").maybeSingle(); if (r.error || !r.data) return;
  const [e, d] = await Promise.all([sb.storage.from("reservado").download("escudos/101.webp"), sb.from("documentos").select("id").eq("publicado", false)]);
  if (yo !== u) return; ponerFundador({docs: new Set((d.data || []).map(x => x.id)), escudo: e.error ? "" : URL.createObjectURL(e.data)});
}
function ponerFundador(f) {
  if (!f && !fundador) return; if (fundador && fundador.escudo) URL.revokeObjectURL(fundador.escudo);
  fundador = f; window.Niveles.fundador(f ? f.escudo : null);
  document.querySelectorAll(".nsoon[data-h]").forEach(x => { x.hidden = !!f; const a = x.nextElementSibling; if (a && a.matches("[data-f]")) a.remove(); if (f) { const b = document.createElement("a"); b.href = x.dataset.h; b.dataset.f = ""; b.append(...[...x.children].slice(0, 2).map(y => y.cloneNode(true))); x.after(b); } });
  if (/^#(lotuyo|militar|politica)/.test(location.hash) && !document.querySelector("dialog[open]")) dispatchEvent(new HashChangeEvent("hashchange"));
}
/* texto de un documento sin publicar, con enlaces de unas horas para las imágenes que tampoco son públicas */
async function leer(id) {
  const al = sb.storage.from("reservado"), r = await al.download(`textos/${id}.html`); if (r.error) throw r.error;
  let t = await r.data.text(); const L = [...new Set(t.match(/reservado\/[\w/-]+\.webp/g) || [])];
  if (L.length) { const f = await al.createSignedUrls(L.map(x => x.slice(10)), 21600); (f.data || []).forEach((x, i) => { if (x.signedUrl) t = t.split(L[i]).join(x.signedUrl); }); }
  return t;
}

// al salir no queda nada en el navegador: puede ser un ordenador compartido
async function cerrar() { const suyo = yo && Nube.leer().u === yo.id; yo = perfil = null; ponerFundador(null); limpiarAqui(suyo); await sb.auth.signOut({scope: "local"}); oir(null); repintar(); }
function limpiarAqui(borrar) { if (borrar) D().borrar(); try { localStorage.removeItem(K); } catch (_) {} }
async function cargar(u) {
  if (!u) { if (yo) { yo = perfil = null; ponerFundador(null); oir(null); repintar(); } return; }
  yo = u; const r = await sb.from("perfiles").select("nombre,nombre_elegido,terminos").maybeSingle();
  if (r.error) { poner("No se ha podido guardar en tu cuenta. Sigue guardado en este navegador y lo volveremos a intentar."); perfil = null; oir({nombre: ""}); return; }
  perfil = r.data;
  if (!perfil) { await sb.auth.signOut({scope: "local"}); yo = null; oir(null); return; }     // la cuenta ya no existe
  if (!perfil.nombre_elegido || perfil.terminos !== TERMINOS) { const cambio = perfil.nombre_elegido && !!perfil.terminos; perfil.terminos = null; oir({falta: true, cambio, nombre: perfil.nombre_elegido ? perfil.nombre : ""}); return; }
  oir({nombre: perfil.nombre}); verFundador(u).catch(() => {}); await sincronizar(); repintar();
}
const guion = src => new Promise((si, no) => { const s = document.createElement("script"); s.src = src; s.onload = si; s.onerror = no; document.head.append(s); });
async function iniciar() {
  if (typeof I18N_T === "object") Object.assign(I18N_T, TX);
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "cuenta/acceso.css"; document.head.append(css);
  await Promise.all([guion("cuenta/vendor/supabase-2.121.0.js"), guion("cuenta/acceso.js")]);
  const q = new URLSearchParams(location.search), vuelve = q.has("code") || q.has("error") || q.has("token_hash"), hash = q.get("token_hash"), tipo = q.get("type");
  sb = window.supabase.createClient(CONFIG.url, CONFIG.clave, {auth: {flowType: "pkce", storageKey: "historia-sesion"}});
  window.Acceso.iniciar(servicio);
  let ultimo;
  sb.auth.onAuthStateChange((ev, s) => { setTimeout(() => {      // fuera del aviso: dentro, otra llamada se quedaría esperando
    if (ev === "PASSWORD_RECOVERY") window.Acceso.nueva();
    const id = s ? s.user.id : null; if (ev !== "USER_UPDATED" && id !== ultimo) { ultimo = id; cargar(s && s.user); }
  }, 0); });
  // enlaces del correo con token_hash: valen también desde otro dispositivo
  if (hash && /^(signup|email|recovery)$/.test(tipo)) { const r = await sb.auth.verifyOtp({token_hash: hash, type: tipo}); if (r.error) window.Acceso.fallido(); }
  else { const {data} = await sb.auth.getSession(); if (vuelve && !data.session) window.Acceso.fallido(); }
  if (vuelve) { let h = ""; try { h = sessionStorage.getItem("historia-volver") || ""; sessionStorage.removeItem("historia-volver"); } catch (_) {} history.replaceState(null, "", location.pathname + h); if (h) dispatchEvent(new HashChangeEvent("hashchange")); }
  addEventListener("historia:hecho", () => { clearTimeout(reloj); reloj = setTimeout(siHace, 4000); });
  setInterval(siHace, 30000); addEventListener("online", siHace);
  document.addEventListener("visibilitychange", () => { if (!yo) return; if (document.visibilityState === "hidden") siHace(); else sincronizar(); });
}

/* ---------- Lo que usan las demás páginas ---------- */
/* aviso de dónde se guarda; «antes» es el texto mientras no haya cuentas */
const nota = antes => !activa ? antes : yo ? "Se guarda en tu cuenta: lo verás igual en tus otros dispositivos." : "Ahora se guarda solo en este navegador. Con una cuenta gratis lo tendrás en todos tus dispositivos.";
function panel() {
  if (!activa) return "";
  if (!yo) return `<div class="ty-b"><h2 class="ty-h">Tu cuenta</h2><p>${nota()}</p><button type="button" class="btn" data-cu="crear">Crear cuenta</button> <button type="button" class="btn ghost" data-cu="entrar">Entrar</button></div>`;
  return `<div class="ty-b"><h2 class="ty-h">Tu cuenta</h2><p><b data-noi18n>${esc(perfil && perfil.nombre || "")}</b><br><span data-noi18n>${esc(yo.email || "")}</span></p><p data-cuenta-estado role="status">${estado}</p><button type="button" class="btn ghost" data-cu="salir">Cerrar sesión</button></div>
  <div class="ty-b"><h2 class="ty-h">Eliminar mi cuenta</h2><p>Borra tu cuenta y todo lo que hay en ella. No se puede deshacer.</p><button type="button" class="btn ghost ty-r" data-cu="eliminar" data-dos="¿Seguro? Eliminar para siempre">Eliminar mi cuenta</button><p class="ty-mal" role="alert"></p></div>`;
}
function activar(app, dos) {
  if (!activa) return; const b = k => app.querySelector(`[data-cu=${k}]`), on = (k, f) => { if (b(k)) b(k).onclick = f; };
  on("crear", () => window.Acceso.abrir("registro")); on("entrar", () => window.Acceso.abrir("entrar")); on("salir", () => window.Acceso.salir());
  dos(b("eliminar"), async () => { const p = b("eliminar").parentNode.querySelector(".ty-mal"), {error} = await sb.rpc("eliminar_mi_cuenta");
    if (error) { p.textContent = T(/entra-otra-vez/.test(error.message) ? "Por seguridad, cierra la sesión, entra otra vez y repítelo antes de 10 minutos." : "No se ha podido eliminar. Vuelve a intentarlo."); return; } limpiarAqui(true); await cerrar(); });
}
/* descarga de un PDF reservado: el servidor da un enlace que dura un minuto, solo a usuarios registrados */
async function pdf(id) {
  await listo; const {data, error} = await sb.from("documentos").select("pdf").eq("id", id).maybeSingle(); if (error || !data || !data.pdf) throw new Error("no-esta");
  return () => window.Acceso.exigir("pdf", async () => { const r = await sb.storage.from("reservado").createSignedUrl(data.pdf, 60, {download: `AETERNUM - ${id}.pdf`}); if (r.error) { window.Niveles.aviso(0, "No se ha podido descargar. Vuelve a intentarlo.", " "); return; } location.href = r.data.signedUrl; });
}
window.Cuenta = {soloYo: id => !!fundador && fundador.docs.has(id), leer, activa, nota, panel, activar, pdf, sincronizar, alBorrar() { if (yo) { Nube.poner({...Nube.leer(), todo: 1}); sincronizar(); } }, texto: antes => activa && yo ? "Tu historial, tus favoritos, tu nivel y tus colecciones se guardan en tu cuenta. Solo los ves tú." : activa ? nota() : antes};
if (activa) { const f = () => { listo = iniciar().catch(() => {}); }; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", f); else f(); }
})();
