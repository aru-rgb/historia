/* Ventana de registro e inicio de sesión (punto 17). index.html NO la carga: se conecta cuando exista el servicio de cuentas.
   Solo pinta y pregunta. Quien decide es el servidor: ocultar algo aquí no protege nada.
   Acceso.iniciar(servicio), con estas funciones asíncronas (si fallan, lanzan un Error cuyo message es una clave de FALLOS):
     google() · entrar(correo, clave) · registrar({nombre, correo, clave, terminos}) · recuperar(correo) · salir() · alCambiar(f): llama a f(usuario o null)
   Acceso.exigir("motivo", f): ejecuta f si hay sesión; si no, abre la ventana y explica por qué. */
(function () {
"use strict";
const TERMINOS = "1", MIN = 10;                      // TERMINOS: la misma versión que privado.ajustes en la base de datos
const TX = {
"Entrar":["Sign in","Entra","Se connecter"],"Crear cuenta":["Create account","Crea un compte","Créer un compte"],"Crea tu cuenta gratis":["Create your free account","Crea el teu compte gratis","Créez votre compte gratuit"],"Entra en tu cuenta":["Sign in to your account","Entra al teu compte","Connectez-vous à votre compte"],
"Guarda tu progreso y léelo todo, también las enciclopedias y los PDF.":["Save your progress and read everything, including the encyclopedias and the PDFs.","Desa el teu progrés i llegeix-ho tot, també les enciclopèdies i els PDF.","Enregistrez votre progression et lisez tout, y compris les encyclopédies et les PDF."],
"Continuar con Google":["Continue with Google","Continua amb Google","Continuer avec Google"],"o con tu correo":["or with your email","o amb el teu correu","ou avec votre e-mail"],"Nombre de usuario":["Username","Nom d’usuari","Nom d’utilisateur"],"Correo electrónico":["Email","Correu electrònic","E-mail"],"Contraseña":["Password","Contrasenya","Mot de passe"],"Al menos 10 caracteres.":["At least 10 characters.","Almenys 10 caràcters.","Au moins 10 caractères."],"De 3 a 24 letras o números, sin espacios.":["3 to 24 letters or numbers, no spaces.","De 3 a 24 lletres o números, sense espais.","De 3 à 24 lettres ou chiffres, sans espaces."],
"Acepto los":["I accept the","Accepto els","J’accepte les"],"términos y condiciones":["terms and conditions","termes i condicions","conditions générales"],"y he leído la":["and have read the","i he llegit la","et j’ai lu la"],"política de privacidad":["privacy policy","política de privacitat","politique de confidentialité"],
"¿Ya tienes cuenta?":["Already have an account?","Ja tens compte?","Vous avez déjà un compte ?"],"¿Aún no tienes cuenta?":["Don’t have an account yet?","Encara no tens compte?","Pas encore de compte ?"],"He olvidado la contraseña":["I forgot my password","He oblidat la contrasenya","Mot de passe oublié"],"Recupera tu contraseña":["Recover your password","Recupera la contrasenya","Récupérez votre mot de passe"],"Te enviaremos un enlace para poner una nueva.":["We’ll send you a link to set a new one.","T’enviarem un enllaç per posar-ne una de nova.","Nous vous enverrons un lien pour en choisir un nouveau."],"Enviar el enlace":["Send the link","Envia l’enllaç","Envoyer le lien"],"← Volver":["← Back","← Torna","← Retour"],
"Mira tu correo":["Check your email","Mira el correu","Consultez vos e-mails"],"Si ese correo se puede usar, te llegará un enlace en unos minutos. Mira también en la carpeta de correo no deseado.":["If that email can be used, you’ll get a link in a few minutes. Check your spam folder too.","Si aquest correu es pot fer servir, t’arribarà un enllaç en uns minuts. Mira també la carpeta de correu brossa.","Si cette adresse peut être utilisée, vous recevrez un lien dans quelques minutes. Vérifiez aussi les indésirables."],"Entendido":["Got it","Entesos","Compris"],"Cerrar sesión":["Sign out","Tanca la sessió","Se déconnecter"],"Un momento…":["One moment…","Un moment…","Un instant…"],
"Escribe un correo válido.":["Enter a valid email.","Escriu un correu vàlid.","Saisissez un e-mail valide."],"La contraseña es demasiado corta.":["The password is too short.","La contrasenya és massa curta.","Le mot de passe est trop court."],"Ese nombre no es válido.":["That name isn’t valid.","Aquest nom no és vàlid.","Ce nom n’est pas valide."],"Para crear la cuenta tienes que aceptar los términos.":["To create the account you must accept the terms.","Per crear el compte has d’acceptar els termes.","Pour créer le compte, vous devez accepter les conditions."],"El correo o la contraseña no son correctos.":["The email or password is incorrect.","El correu o la contrasenya no són correctes.","L’e-mail ou le mot de passe est incorrect."],"Primero confirma tu correo con el enlace que te enviamos.":["First confirm your email with the link we sent you.","Primer confirma el correu amb l’enllaç que et vam enviar.","Confirmez d’abord votre e-mail avec le lien que nous vous avons envoyé."],"Demasiados intentos. Espera unos minutos.":["Too many attempts. Wait a few minutes.","Massa intents. Espera uns minuts.","Trop de tentatives. Attendez quelques minutes."],"No se ha podido conectar. Vuelve a intentarlo.":["Couldn’t connect. Try again.","No s’ha pogut connectar. Torna-ho a provar.","Connexion impossible. Réessayez."],
"Las descargas en PDF son para usuarios registrados. La cuenta es gratis.":["PDF downloads are for registered users. The account is free.","Les descàrregues en PDF són per a usuaris registrats. El compte és gratis.","Les téléchargements PDF sont réservés aux inscrits. Le compte est gratuit."],"Las enciclopedias completas son para usuarios registrados. La cuenta es gratis.":["The full encyclopedias are for registered users. The account is free.","Les enciclopèdies completes són per a usuaris registrats. El compte és gratis.","Les encyclopédies complètes sont réservées aux inscrits. Le compte est gratuit."]};
if (typeof I18N_T === "object") Object.assign(I18N_T, TX);
const FALLOS = {correo: "Escribe un correo válido.", corta: "La contraseña es demasiado corta.", nombre: "Ese nombre no es válido.", terminos: "Para crear la cuenta tienes que aceptar los términos.", credenciales: "El correo o la contraseña no son correctos.", confirmar: "Primero confirma tu correo con el enlace que te enviamos.", intentos: "Demasiados intentos. Espera unos minutos."};
const MOTIVOS = {pdf: "Las descargas en PDF son para usuarios registrados. La cuenta es gratis.", enciclopedia: "Las enciclopedias completas son para usuarios registrados. La cuenta es gratis."};
const G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-2.8-.4-4H24v7.3h12.1c-.2 2-1.6 4.9-4.5 6.9l6.900 5.300c4.100-3.800 6.500-9.400 6.500-15.500z"/><path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.300l-6.900-5.300c-1.900 1.300-4.300 2.200-7.600 2.200-5.800 0-10.700-3.800-12.500-9.100l-7.100 5.500C8 41.100 15.400 46 24 46z"/><path fill="#FBBC05" d="M11.500 28.500c-.5-1.400-.7-2.900-.7-4.500s.3-3.100.7-4.500l-7.100-5.500C2.900 17 2 20.400 2 24s.9 7 2.400 10z"/><path fill="#EA4335" d="M24 10.400c4.100 0 6.900 1.800 8.500 3.300l6.200-6C34.900 4.100 29.900 2 24 2 15.400 2 8 6.900 4.400 14l7.100 5.500c1.800-5.300 6.700-9.100 12.500-9.100z"/></svg>';
let S = null, yo = null, dlg = null, despues = null;
const $ = s => dlg.querySelector(s), T = s => window.i18nT ? window.i18nT(s) : s;
const campo = (id, t, tipo, auto, nota = "") => `<label class="ac-c"><span>${t}</span><input id="${id}" type="${tipo}" autocomplete="${auto}" ${tipo === "email" ? 'inputmode="email" ' : ""}aria-describedby="acmal">${nota ? `<small>${nota}</small>` : ""}</label>`;
const VISTAS = {
  registro: m => `<h2 id="act">Crea tu cuenta gratis</h2><p>${m || "Guarda tu progreso y léelo todo, también las enciclopedias y los PDF."}</p><button type="button" class="ac-g" data-google>${G}<span>Continuar con Google</span></button><div class="ac-o"><span>o con tu correo</span></div><form novalidate>${campo("acn", "Nombre de usuario", "text", "username", "De 3 a 24 letras o números, sin espacios.")}${campo("acc", "Correo electrónico", "email", "email")}${campo("ack", "Contraseña", "password", "new-password", "Al menos 10 caracteres.")}<label class="ac-t"><input type="checkbox" id="acx"><span><span>Acepto los</span> <a href="#terminos" target="_blank">términos y condiciones</a> <span>y he leído la</span> <a href="#privacidad" target="_blank">política de privacidad</a></span></label><p id="acmal" role="alert"></p><button class="btn">Crear cuenta</button></form><p class="ac-p"><span>¿Ya tienes cuenta?</span> <button type="button" data-vista="entrar">Entrar</button></p>`,
  entrar: m => `<h2 id="act">Entra en tu cuenta</h2>${m ? `<p>${m}</p>` : ""}<button type="button" class="ac-g" data-google>${G}<span>Continuar con Google</span></button><div class="ac-o"><span>o con tu correo</span></div><form novalidate>${campo("acc", "Correo electrónico", "email", "email")}${campo("ack", "Contraseña", "password", "current-password")}<p id="acmal" role="alert"></p><button class="btn">Entrar</button></form><p class="ac-p"><button type="button" data-vista="recuperar">He olvidado la contraseña</button></p><p class="ac-p"><span>¿Aún no tienes cuenta?</span> <button type="button" data-vista="registro">Crear cuenta</button></p>`,
  recuperar: () => `<h2 id="act">Recupera tu contraseña</h2><p>Te enviaremos un enlace para poner una nueva.</p><form novalidate>${campo("acc", "Correo electrónico", "email", "email")}<p id="acmal" role="alert"></p><button class="btn">Enviar el enlace</button></form><p class="ac-p"><button type="button" data-vista="entrar">← Volver</button></p>`,
  // la misma respuesta exista o no la cuenta: así nadie averigua quién está registrado
  correo: () => `<h2 id="act">Mira tu correo</h2><p>Si ese correo se puede usar, te llegará un enlace en unos minutos. Mira también en la carpeta de correo no deseado.</p><button type="button" class="btn" data-cerrar>Entendido</button>`,
};
function ver(v, m) {
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.className = "acd"; dlg.setAttribute("aria-labelledby", "act"); document.body.append(dlg);
    dlg.addEventListener("click", e => { const b = e.target.closest("[data-vista]"); if (b) ver(b.dataset.vista); else if (e.target.closest("[data-google]")) hacer(() => S.google()); else if (e.target === dlg || e.target.closest("[data-cerrar]")) dlg.close(); });
    dlg.addEventListener("close", () => { if (dlg.open) return; dlg.replaceChildren(); if (!yo) despues = null; });        // el aviso llega tarde: puede haberse vuelto a abrir. La contraseña no se queda en la página
  }
  dlg.dataset.v = v; dlg.innerHTML = `<button type="button" class="ac-x" data-cerrar aria-label="Cerrar">×</button>${VISTAS[v](m)}`;
  const f = $("form"); if (f) f.onsubmit = e => { e.preventDefault(); enviar(v); };
  if (!dlg.open) dlg.showModal(); const i = $("form input"); if (i) i.focus();
}
async function hacer(f) {
  const b = $("form .btn"), t = b && b.textContent; if (b) { if (b.disabled) return; b.disabled = true; b.textContent = T("Un momento…"); } const m = $("#acmal"); if (m) m.textContent = "";
  try { await f(); } catch (e) { const p = $("#acmal"); if (p) p.textContent = T(FALLOS[e.message] || "No se ha podido conectar. Vuelve a intentarlo."); }
  if (b && b.isConnected) { b.disabled = false; b.textContent = t; }
}
const enviar = v => hacer(async () => {
  const val = id => ($(id) || {value: ""}).value, correo = val("#acc").trim(), clave = val("#ack"), nombre = val("#acn").trim();
  const mal = (k, id) => { $(id).focus(); throw new Error(k); };
  if (v === "registro" && !/^[\p{L}\p{N}][\p{L}\p{N}_.-]{2,23}$/u.test(nombre)) mal("nombre", "#acn");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) mal("correo", "#acc");
  if (v === "registro" && clave.length < MIN) mal("corta", "#ack");
  if (v === "registro" && !$("#acx").checked) mal("terminos", "#acx");
  if (v === "entrar") return S.entrar(correo, clave);
  await (v === "registro" ? S.registrar({nombre, correo, clave, terminos: TERMINOS}) : S.recuperar(correo)); ver("correo");
});
function boton() {
  let b = document.getElementById("acb"); if (!b) { b = document.createElement("button"); b.id = "acb"; b.type = "button"; b.className = "ac-b"; document.querySelector(".ntools").prepend(b); b.onclick = () => yo ? S.salir() : ver("entrar"); }
  const t = T(yo ? "Cerrar sesión" : "Entrar");               // en el móvil solo cabe el icono
  b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span></span>';
  b.querySelector("span").textContent = t; b.setAttribute("aria-label", t); b.title = t;
}
window.Acceso = {
  iniciar(servicio) { S = servicio; S.alCambiar(u => { yo = u; boton(); if (u && dlg && dlg.open) { const f = despues; despues = null; dlg.close(); if (f) f(); } }); boton(); },
  exigir(motivo, f) { if (yo) return f(); despues = f; ver("registro", MOTIVOS[motivo]); },
  usuario: () => yo,
};
})();
