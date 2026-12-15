/* === Viajes inmersivos + corrección cromática centralizada (Adrià 2026-12-15) ===
   - Configuración en viajes/viajes.json: «color_general» para todos los viajes y «ajuste» (se suma) por vídeo.
   - La corrección se hace en tiempo real con WebGL sobre cada fotograma; el archivo de vídeo no se toca.
   - Sin WebGL se usa un filtro CSS aproximado.
   - Panel de ajustes solo en modo edición: abrir la web con ?editar=1 (se recuerda en este navegador; ?editar=0 lo quita).
*/
(function(){
"use strict";
const PARAMS=[ // clave, etiqueta, mín, máx, neutro, ayuda
 ["brillo","Brillo",-0.3,0.3,0,"Exposición general"],
 ["contraste","Contraste",0.7,1.4,1,"Profundidad de la imagen"],
 ["saturacion","Saturación",0,1.6,1,"Menos de 1 = colores más contenidos"],
 ["temperatura","Temperatura",-1,1,0,"Frío ← → cálido"],
 ["tinte","Tinte",-1,1,0,"Verde ← → magenta"],
 ["sepia","Tonalidad sepia",0,1,0,"Pátina antigua (con moderación)"],
 ["ocres","Ocres y dorados",0,1,0,"Realza solo los tonos tierra, piedra y oro"],
 ["luces","Luces",-1,1,0,"Negativo = suaviza las luces intensas"],
 ["sombras","Sombras",-1,1,0,"Positivo = abre las sombras"],
 ["vineta","Viñeta",0,1,0,"Oscurece suavemente los bordes"],
 ["nitidez","Nitidez",0,1.5,0,"Realza los detalles finos (con moderación)"]];
const KEYS=PARAMS.map(p=>p[0]),NEUTRO=Object.fromEntries(PARAMS.map(p=>[p[0],p[4]])),RANGO=Object.fromEntries(PARAMS.map(p=>[p[0],[p[2],p[3]]]));
const LS="historia-viajes-color",LSA="historia-editar";
let CFG=null,cfgP=null;
const cargar=()=>cfgP||(cfgP=fetch("viajes/viajes.json",{cache:"no-cache"}).then(r=>r.json()).then(j=>CFG=j));
/* Modo edición */
try{const q=new URLSearchParams(location.search);if(q.has("editar")){q.get("editar")==="0"?localStorage.removeItem(LSA):localStorage.setItem(LSA,"1")}}catch(e){}
const esAdmin=()=>{try{return localStorage.getItem(LSA)==="1"}catch(e){return false}};
/* Cambios locales (solo en este navegador, desde el panel) */
const locGet=()=>{try{return JSON.parse(localStorage.getItem(LS))||{}}catch(e){return{}}};
const locSet=o=>{try{localStorage.setItem(LS,JSON.stringify(o))}catch(e){}};
const limpia=o=>{const r={};KEYS.forEach(k=>{if(o&&typeof o[k]==="number"&&isFinite(o[k]))r[k]=o[k]});return r};
const general=()=>{const l=locGet();return Object.assign({},NEUTRO,limpia(CFG&&CFG.color_general),limpia(l.general))};
const ajuste=id=>{const l=locGet(),v=CFG&&CFG.viajes.find(x=>x.id===id);return Object.assign({},limpia(v&&v.ajuste),limpia(l.viajes&&l.viajes[id]))};
const final=id=>{const g=general(),a=ajuste(id),r={};KEYS.forEach(k=>{const[mn,mx]=RANGO[k];r[k]=Math.min(mx,Math.max(mn,g[k]+(a[k]||0)))});return r};
/* Filtro CSS aproximado (sin WebGL y en las miniaturas) */
const cssFiltro=c=>`brightness(${(1+c.brillo).toFixed(3)}) contrast(${c.contraste.toFixed(3)}) saturate(${(c.saturacion*(1+c.ocres*0.1)).toFixed(3)}) sepia(${Math.max(0,c.sepia+c.temperatura*0.18+c.ocres*0.05).toFixed(3)}) hue-rotate(${(-c.temperatura*4+c.tinte*6).toFixed(1)}deg)`;

/* ---------- Motor de color (WebGL) ---------- */
const VS="attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 u;uniform sampler2D T;uniform vec2 R,X;uniform float uN,uB,uC,uS,uTe,uTi,uSe,uO,uH,uSh,uV,uSp;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
 vec3 o=texture2D(T,u).rgb;
 if(uN>0.&&u.x>=uSp){vec3 bl=(texture2D(T,u+vec2(X.x,0.)).rgb+texture2D(T,u-vec2(X.x,0.)).rgb+texture2D(T,u+vec2(0.,X.y)).rgb+texture2D(T,u-vec2(0.,X.y)).rgb)*.25;vec3 dd=o-bl;o=clamp(o+uN*.8*clamp(dd,-.12,.12),0.,1.);}
 if(u.x<uSp){gl_FragColor=vec4(o,1.);return;}
 vec3 c=o;
 c*=vec3(1.+.11*uTe+.025*uTi,1.+.012*uTe-.05*uTi,1.-.13*uTe+.025*uTi);
 c*=1.+uB;
 float L=max(lum(c),1e-4);
 float ws=1.-smoothstep(0.,.5,L);ws*=ws;
 float wh=smoothstep(.45,1.,L);
 float L2=max(0.,L+uSh*.2*ws+uH*.32*wh*(L-.3));
 c*=L2/L;
 c=(c-.45)*uC+.45;
 vec3 k=vec3(.84),ov=max(c-k,0.);c=min(c,k)+(1.-k)*(1.-exp(-ov/(1.-k)));
 c=max(c,0.);L=lum(c);
 float rb=c.r-c.b,w=smoothstep(.02,.2,rb)*(1.-smoothstep(.4,.75,rb))*smoothstep(.04,.3,L);
 c=mix(vec3(L),c,uS*(1.+uO*.3*w));
 c+=uO*w*L*vec3(.03,.012,-.03);
 L=max(lum(c),1e-4);
 vec3 s=vec3(dot(c,vec3(.393,.769,.189)),dot(c,vec3(.349,.686,.168)),dot(c,vec3(.272,.534,.131)));
 s*=L/max(lum(s),1e-4);c=mix(c,s,uSe);
 vec2 d=(u-.5)*vec2(R.x/R.y,1.);c*=1.-uV*.5*smoothstep(.3,1.,length(d)*1.15);
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;
const UN={brillo:"uB",contraste:"uC",saturacion:"uS",temperatura:"uTe",tinte:"uTi",sepia:"uSe",ocres:"uO",luces:"uH",sombras:"uSh",vineta:"uV",nitidez:"uN"};
function Gradador(cv,video){
  const gl=cv.getContext("webgl",{alpha:false,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false})||cv.getContext("experimental-webgl");
  if(!gl)return null;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
  let pr;try{pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null}catch(e){console.warn("viajes: sin WebGL",e);return null}
  gl.useProgram(pr);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const ap=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(ap);gl.vertexAttribPointer(ap,2,gl.FLOAT,false,0,0);
  const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
  [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(([a,v])=>gl.texParameteri(gl.TEXTURE_2D,a,v));
  const U={};Object.values(UN).concat(["R","X","uSp"]).forEach(n=>U[n]=gl.getUniformLocation(pr,n));
  let hay=false;
  return{
    pintar(c,split){
      if(video.readyState<2||!video.videoWidth)return false;
      const r=cv.getBoundingClientRect(),ar=video.videoWidth/video.videoHeight,dpr=Math.min(devicePixelRatio||1,2),dw=Math.max(r.width,r.height*ar)*dpr,tw=Math.round(Math.max(video.videoWidth,Math.min(2560,dw))),th=Math.round(tw/ar);if(cv.width!==tw||cv.height!==th){cv.width=tw;cv.height=th}
      gl.viewport(0,0,cv.width,cv.height);
      try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,video);hay=true}catch(e){if(!hay)return false}
      for(const k in UN)gl.uniform1f(U[UN[k]],c[k]);
      gl.uniform2f(U.R,cv.width,cv.height);gl.uniform2f(U.X,1/video.videoWidth,1/video.videoHeight);gl.uniform1f(U.uSp,split);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true}};
}

/* ---------- Estilos ---------- */
const CSS=`
.vjstage{position:absolute;inset:0;overflow:hidden;background:#05080c;touch-action:none;user-select:none;-webkit-user-select:none}
.vjsec{position:relative;width:100vw;margin-left:calc(50% - 50vw)}
.vjmedia{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.vjstage video.vjmedia{visibility:hidden}.vjstage.css video.vjmedia{visibility:visible}.vjstage.css canvas.vjmedia{display:none}
.vjsh{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(5,8,12,.55),rgba(5,8,12,0) 28%,rgba(5,8,12,0) 70%,rgba(5,8,12,.65))}
.vjhd{position:absolute;left:max(4vw,20px);top:28px;max-width:560px;color:#fff;z-index:3;transition:opacity .8s}
.vjhd .k{font:600 12px Outfit,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:var(--gold,#F5C451)}
.vjhd h1{font:700 clamp(26px,3.6vw,46px)/1.08 Outfit,sans-serif;margin:8px 0 10px;text-shadow:0 2px 18px rgba(0,0,0,.5)}
.vjhd p{font:400 15px/1.55 Inter,sans-serif;opacity:.9;margin:0;text-shadow:0 1px 10px rgba(0,0,0,.6)}
.vjstage.moved .vjhd{opacity:.0}.vjstage.moved .vjhd:hover{opacity:1}
.vjhint{position:absolute;left:50%;bottom:58px;transform:translateX(-50%);color:#fff;font:500 14px Inter,sans-serif;opacity:.85;text-shadow:0 1px 8px rgba(0,0,0,.7);z-index:3;transition:opacity .6s;text-align:center;white-space:nowrap}
.vjstage.moved .vjhint{opacity:0}
.vjpre{position:absolute;left:max(4vw,16px);bottom:16px;z-index:4;color:#fff;font:500 12px Inter,sans-serif;opacity:.75;text-shadow:0 1px 6px rgba(0,0,0,.8);transition:opacity .6s;pointer-events:none}
@media (max-width:700px){.vjpre{bottom:64px}}
.vjbar{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.15);z-index:4}.vjbar i{display:block;height:100%;width:0;background:var(--gold,#F5C451)}
.vjctl{position:absolute;right:max(3vw,16px);bottom:20px;display:flex;gap:8px;z-index:5;align-items:center}
.vjctl button,.vjctl a{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 14px;border-radius:19px;border:1px solid rgba(255,255,255,.25);background:rgba(10,14,20,.55);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#fff;font:500 13.5px Inter,sans-serif;cursor:pointer;text-decoration:none}
.vjctl button:hover,.vjctl a:hover{border-color:var(--gold,#F5C451)}
.vjctl .ic{width:38px;padding:0;justify-content:center}
.vjload{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:500 14px Inter,sans-serif;z-index:2;pointer-events:none;transition:opacity .4s}
.vjsplit{position:absolute;top:0;bottom:0;width:2px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.3);z-index:6;display:none;cursor:ew-resize;touch-action:none}
.vjsplit::before{content:"";position:absolute;inset:0 -14px}
.vjsplit b{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:50%;background:#fff;color:#111;font:700 13px Inter,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.4)}
.vjsplit .l,.vjsplit .r{position:absolute;top:18px;font:600 11px Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#fff;background:rgba(0,0,0,.55);padding:4px 8px;border-radius:4px;white-space:nowrap}
.vjsplit .l{right:12px}.vjsplit .r{left:12px}
.vjstage.cmp .vjsplit{display:block}
.vjpan{position:absolute;top:12px;right:12px;bottom:70px;width:330px;max-width:calc(100% - 24px);z-index:8;background:rgba(12,16,22,.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(245,196,81,.35);border-radius:14px;color:#eef;display:none;flex-direction:column;font:13px Inter,sans-serif;touch-action:auto}
.vjpan.on{display:flex}
.vjpan header{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 8px;font:600 15px Outfit,sans-serif;color:var(--gold,#F5C451)}
.vjpan header button{background:none;border:0;color:#fff;font-size:20px;cursor:pointer;line-height:1}
.vjtabs{display:flex;gap:4px;margin:0 12px 6px;background:rgba(255,255,255,.06);border-radius:9px;padding:3px}
.vjtabs button{flex:1;border:0;background:none;color:#cdd;padding:7px 4px;border-radius:7px;cursor:pointer;font:500 12.5px Inter,sans-serif}
.vjtabs button.on{background:var(--gold,#F5C451);color:#111}
.vjnote{margin:0 14px 6px;color:#9aa;font-size:11.5px;line-height:1.4}
.vjsl{overflow:auto;padding:2px 14px 8px;flex:1;min-height:0;overscroll-behavior:contain}
.vjrow{margin:9px 0}.vjrow label{display:flex;justify-content:space-between;gap:8px;font-weight:500}
.vjrow label span{color:#9aa;font-weight:400;font-variant-numeric:tabular-nums;cursor:pointer}
.vjrow small{display:block;color:#7f8a96;font-size:11px;margin-top:1px}
.vjrow input{width:100%;accent-color:#F5C451;margin:4px 0 0}
.vjrow.mod label{color:#F5C451}
.vjbtns{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:10px 12px 12px;border-top:1px solid rgba(255,255,255,.08)}
.vjbtns button{border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;border-radius:8px;padding:8px 6px;cursor:pointer;font:500 12.5px Inter,sans-serif}
.vjbtns button:hover{border-color:#F5C451}.vjbtns button.on{background:#F5C451;color:#111;border-color:#F5C451}
.vjbtns .w{grid-column:1/-1}
.vjtoast{position:absolute;left:50%;top:18px;transform:translateX(-50%);background:rgba(0,0,0,.75);color:#fff;padding:8px 14px;border-radius:8px;font:500 13px Inter,sans-serif;z-index:9;opacity:0;transition:opacity .3s;pointer-events:none}
.vjtoast.on{opacity:1}
@media (max-width:700px){.vjhd{top:16px;right:16px}.vjhd p{font-size:13.5px}.vjctl{left:12px;right:12px;bottom:14px;justify-content:flex-end}.vjctl .txt{display:none}.vjpan{left:8px;right:8px;width:auto;top:8px;bottom:64px}.vjbtns{grid-template-columns:1fr 1fr 1fr}.vjbtns .w{grid-column:auto}.vjbtns button{font-size:11.5px;padding:7px 4px}}
.vjlist{max-width:1100px;margin:0 auto;padding:40px 0 60px}
.vjlist h1{font:700 clamp(28px,3.4vw,42px) Outfit,sans-serif;margin:0 0 6px}.vjlist>p{color:var(--mut,#667);margin:0 0 26px;max-width:680px}
.vjgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px}
.vjcard{display:block;border-radius:16px;overflow:hidden;background:#0b121b;color:#fff;text-decoration:none;position:relative;aspect-ratio:16/10;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.vjcard img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s}
.vjcard:hover img{transform:scale(1.04)}
.vjcard div{position:absolute;left:0;right:0;bottom:0;padding:18px;background:linear-gradient(0deg,rgba(0,0,0,.8),rgba(0,0,0,0))}
.vjcard small{font:600 11px Outfit,sans-serif;letter-spacing:.25em;text-transform:uppercase;color:#F5C451}
.vjcard b{display:block;font:700 20px Outfit,sans-serif;margin:4px 0}.vjcard span{font-size:13.5px;opacity:.85}
`;
let estilo=false;const css=()=>{if(estilo)return;estilo=true;const s=document.createElement("style");s.id="viajes-css";s.textContent=CSS;document.head.appendChild(s)};

/* ---------- Lista #viajes ---------- */
function lista(ctx){
  const{app,esc,D}=ctx;
  app.innerHTML=`<section class="vjlist"><div class="k" style="font:600 12px Outfit,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:var(--gold)">Viajes inmersivos</div><h1>Inmersiones</h1><p>Recorridos en vídeo por el mundo antiguo: baja con la rueda del ratón (o desliza el dedo) para avanzar a tu ritmo.</p><div class="vjgrid">${CFG.viajes.map(v=>{const ep=D.epochs[v.e];return `<a class="vjcard" href="#viaje/${v.id}"><img src="${v.poster}" alt="" loading="lazy" style="filter:${cssFiltro(final(v.id))}"><div><small>${esc(ep?ep.n:"")}</small><b>${esc(v.t)}</b><span>${esc(v.d||"")}</span></div></a>`}).join("")}</div></section>`;
}

/* ---------- Página de un viaje ---------- */
function viaje(id,ctx){
  const{app,esc,D,byId}=ctx,V=CFG.viajes.find(x=>x.id===id);
  if(!V){location.replace("#viajes");return}
  const ep=D.epochs[V.e],doc=V.doc&&byId[V.doc]&&byId[V.doc].s===2?V.doc:null,adm=esAdmin();
  document.body.classList.add("epmode");
  const ml=document.querySelector('.links a[href="#viajes"]');if(ml)ml.classList.add("on");
  app.innerHTML=`<section class="vjsec"><div class="vjstage" id="vjst">
   <video class="vjmedia" id="vjv" src="${V.video}" poster="${V.poster||""}" muted playsinline preload="auto" crossorigin="anonymous"></video>
   <canvas class="vjmedia" id="vjc"></canvas><div class="vjsh"></div>
   <div class="vjload" id="vjld">Cargando el viaje…</div><div class="vjpre" id="vjpre"></div>
   <div class="vjhd"><div class="k"><span>Viaje inmersivo</span> · <span>${esc(ep?ep.n:"")}</span></div><h1>${esc(V.t)}</h1><p>${esc(V.d||"")}</p></div>
   <div class="vjhint">Baja con la rueda del ratón para avanzar ↓</div>
   <div class="vjsplit" id="vjsp"><span class="l">Original</span><span class="r">Corregido</span><b>⇆</b></div>
   <div class="vjctl"><button type="button" class="ic" id="vjpl" title="Reproducir" aria-label="Reproducir">▶</button><button type="button" class="ic" id="vjsn" title="Activar sonido" aria-label="Activar sonido">🔇</button>${doc?`<a href="#doc-${doc}"><span class="txt">Leer el documento</span> →</a>`:""}${adm?`<button type="button" id="vjadm">🎨 <span class="txt">Ajustes visuales</span></button>`:""}<a href="#viajes" class="ic" title="Todos los viajes" aria-label="Todos los viajes">✕</a></div>
   ${adm?`<div class="vjpan" id="vjpan"></div>`:""}<div class="vjtoast" id="vjto"></div>
   <div class="vjbar"><i id="vjbar"></i></div></div></section>`;
  const sec=app.querySelector(".vjsec"),st=document.getElementById("vjst"),v=document.getElementById("vjv"),cv=document.getElementById("vjc"),bar=document.getElementById("vjbar"),ld=document.getElementById("vjld"),sp=document.getElementById("vjsp"),pl=document.getElementById("vjpl"),sn=document.getElementById("vjsn"),to=document.getElementById("vjto"),pre=document.getElementById("vjpre");
  const live=()=>document.body.contains(sec);
  const layout=()=>{const nv=document.querySelector("nav");sec.style.height=(innerHeight-(nv?nv.offsetHeight:0))+"px"};
  layout();scrollTo(0,0);
  /* color: objetivo y valor mostrado (transición suave, sin saltos) */
  let objetivo=final(id),cur=Object.assign({},objetivo),split=0,splitObj=0,sucio=true;
  const G=Gradador(cv,v);if(!G)st.classList.add("css");
  const aplicaCSS=()=>{if(!G)v.style.filter=cssFiltro(cur)};
  const refrescar=()=>{objetivo=final(id);sucio=true};
  /* tiempo: la rueda mueve un objetivo; el vídeo lo sigue suavemente */
  let dur=0,tt=0,ts=0,jugando=false,frame=true;
  const durOk=()=>{if(!dur&&isFinite(v.duration)&&v.duration>0)dur=v.duration;return dur};v.addEventListener("loadedmetadata",durOk);v.addEventListener("durationchange",durOk);
  v.addEventListener("loadeddata",()=>{ld.style.opacity=0;frame=true});
  /* precarga: descarga el vídeo entero y lo sirve desde memoria (búsquedas instantáneas al mover la rueda) */
  (async()=>{try{const r=await fetch(V.video);if(!r.ok||!r.body)return;const n=+r.headers.get("content-length")||0,rd=r.body.getReader(),parts=[];let got=0;
    for(;;){const{done,value}=await rd.read();if(done)break;if(!live()){rd.cancel();return}parts.push(value);got+=value.length;if(n)pre.textContent="Preparando el vídeo para avanzar con fluidez · "+Math.round(got/n*100)+"%"}
    if(!live())return;const url=URL.createObjectURL(new Blob(parts,{type:"video/mp4"})),t=v.currentTime,mu=v.muted,pl2=jugando;
    v.addEventListener("loadedmetadata",function f(){v.removeEventListener("loadedmetadata",f);try{v.currentTime=t}catch(e){}v.muted=mu;if(pl2)v.play().catch(()=>{})});
    v.src=url;v.load();sec._blob=url;pre.style.opacity=0}catch(e){pre.style.opacity=0}})();
  v.addEventListener("seeked",()=>{frame=true});
  if(v.requestVideoFrameCallback){const rf=()=>{if(!live())return;frame=true;v.requestVideoFrameCallback(rf)};v.requestVideoFrameCallback(rf)}
  v.addEventListener("ended",()=>{jugando=false;pl.textContent="▶"});
  const mover=d=>{if(!durOk())return;if(jugando){v.pause();jugando=false;pl.textContent="▶";tt=ts=v.currentTime}tt=Math.max(0,Math.min(dur-0.05,tt+d));st.classList.add("moved")};
  const porPx=()=>(dur||60)/(innerHeight*8);
  const onW=e=>{if(!live()){removeEventListener("wheel",onW);return}if(e.target.closest&&(e.target.closest("nav")||e.target.closest(".vjpan")))return;e.preventDefault();mover(e.deltaY*(e.deltaMode===1?30:e.deltaMode===2?innerHeight:1)*porPx())};
  addEventListener("wheel",onW,{passive:false});
  let ty=null,desbloq=false;
  const desbloquear=()=>{if(desbloq)return;desbloq=true;const p=v.play();if(p&&p.then)p.then(()=>{if(!jugando)v.pause()}).catch(()=>{})};
  st.addEventListener("touchstart",e=>{if(e.target.closest(".vjpan,.vjctl,.vjsplit"))return;desbloquear();ty=e.touches[0].clientY},{passive:true});
  st.addEventListener("touchmove",e=>{if(ty===null)return;e.preventDefault();const y=e.touches[0].clientY;mover((ty-y)*porPx()*2.2);ty=y},{passive:false});
  st.addEventListener("touchend",()=>{ty=null});
  const onK=e=>{if(!live()){removeEventListener("keydown",onK);return}if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;const k=e.key;
    if(k==="ArrowDown"||k==="PageDown"||k==="ArrowRight"){e.preventDefault();mover(2)}else if(k==="ArrowUp"||k==="PageUp"||k==="ArrowLeft"){e.preventDefault();mover(-2)}else if(k===" "){e.preventDefault();pl.click()}};
  addEventListener("keydown",onK);
  pl.onclick=()=>{desbloq=true;if(jugando){v.pause();jugando=false;pl.textContent="▶";tt=ts=v.currentTime}else{if(v.currentTime>=dur-0.1)v.currentTime=0;v.play().then(()=>{jugando=true;pl.textContent="❚❚";st.classList.add("moved")}).catch(()=>{})}};
  sn.onclick=()=>{v.muted=!v.muted;sn.textContent=v.muted?"🔇":"🔊";sn.title=v.muted?"Activar sonido":"Silenciar"};
  const onR=()=>{if(!live()){removeEventListener("resize",onR);return}layout();sucio=true};addEventListener("resize",onR);
  /* comparar: divisoria arrastrable (original a la izquierda) */
  const uDe=x=>{const r=st.getBoundingClientRect(),ar=(v.videoWidth||16)/(v.videoHeight||9);let w=r.width,h=r.height,dw=Math.max(w,h*ar);return Math.max(0,Math.min(1,(x-r.left-(w-dw)/2)/dw))};
  const xDe=u=>{const r=st.getBoundingClientRect(),ar=(v.videoWidth||16)/(v.videoHeight||9);let w=r.width,h=r.height,dw=Math.max(w,h*ar);return (w-dw)/2+u*dw};
  let arr=false,cmpU=0.5;
  sp.addEventListener("pointerdown",e=>{arr=true;sp.setPointerCapture(e.pointerId);e.preventDefault()});
  sp.addEventListener("pointermove",e=>{if(!arr)return;cmpU=uDe(e.clientX);splitObj=split=cmpU});
  sp.addEventListener("pointerup",()=>{arr=false});
  const toast=t=>{to.textContent=t;to.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>to.classList.remove("on"),1800)};
  /* bucle */
  const loop=()=>{if(!live()){v.pause();v.removeAttribute("src");v.load();if(sec._blob)URL.revokeObjectURL(sec._blob);return}requestAnimationFrame(loop);durOk();
    if(dur&&!jugando){ts+=(tt-ts)*0.2;if(Math.abs(tt-ts)<0.002)ts=tt;if(!v.seeking&&Math.abs(v.currentTime-ts)>1/48){try{v.currentTime=ts}catch(e){}}}
    if(dur)bar.style.width=((jugando?v.currentTime:ts)/dur*100).toFixed(2)+"%";
    let cambia=false;KEYS.forEach(k=>{const d=objetivo[k]-cur[k];if(Math.abs(d)>1e-4){cur[k]+=d*0.15;cambia=true}else cur[k]=objetivo[k]});
    if(Math.abs(splitObj-split)>1e-3){split+=(splitObj-split)*0.35;cambia=true}else split=splitObj;
    if(st.classList.contains("cmp"))sp.style.left=xDe(cmpU)+"px";
    if(G){if(frame||cambia||sucio||jugando){if(G.pintar(cur,split)){frame=false;sucio=false}}}else if(cambia||sucio){aplicaCSS();sucio=false}};
  requestAnimationFrame(loop);
  if(adm)panel({id,V,st,refrescar,toast,setCmp:on=>{st.classList.toggle("cmp",on);splitObj=on?cmpU:0},verOriginal:on=>{splitObj=on?1:(st.classList.contains("cmp")?cmpU:0)},css:!G});
}

/* ---------- Panel de ajustes visuales (solo modo edición) ---------- */
function panel(o){
  const{id,V,st,refrescar,toast}=o,P=document.getElementById("vjpan"),btn=document.getElementById("vjadm");
  let capa="general";
  const valores=()=>capa==="general"?general():Object.assign(Object.fromEntries(KEYS.map(k=>[k,0])),ajuste(id));
  const base=()=>capa==="general"?Object.assign({},NEUTRO,limpia(CFG.color_general)):Object.assign(Object.fromEntries(KEYS.map(k=>[k,0])),limpia(V.ajuste));
  const guardar=(k,val)=>{const l=locGet();if(capa==="general"){l.general=Object.assign({},general(),{[k]:val})}else{l.viajes=l.viajes||{};l.viajes[id]=Object.assign({},ajuste(id),{[k]:val})}locSet(l);refrescar()};
  const fmt=x=>(Math.abs(x)<0.005?0:x).toFixed(2);
  const pintar=()=>{const val=valores(),b=base();
    P.innerHTML=`<header>Ajustes visuales<button type="button" data-x title="Cerrar">×</button></header>
    <div class="vjtabs"><button type="button" data-c="general" class="${capa==="general"?"on":""}">Todos los viajes</button><button type="button" data-c="viaje" class="${capa==="viaje"?"on":""}">Solo este vídeo</button></div>
    <div class="vjnote">${capa==="general"?"Estilo común de la «producción»: se aplica a todos los viajes.":"Retoques de este vídeo: se <b>suman</b> al estilo común (0 = sin cambio)."}${o.css?" · Este navegador no tiene WebGL: vista aproximada.":""}</div>
    <div class="vjsl">${PARAMS.map(([k,n,mn,mx,,ay])=>{let a=mn,z=mx;if(capa!=="general"){const r=(mx-mn)/2;a=-r;z=r}const x=val[k];return `<div class="vjrow${Math.abs(x-b[k])>0.004?" mod":""}"><label for="vjr-${k}">${n}<span data-r="${k}" title="Doble clic: valor por defecto">${capa==="general"?fmt(x):(x>0?"+":"")+fmt(x)}</span></label><input type="range" id="vjr-${k}" data-k="${k}" min="${a}" max="${z}" step="0.01" value="${x}"><small>${ay}</small></div>`}).join("")}<div class="vjnote" style="margin:12px 0 4px">Los cambios se guardan solo en este navegador. Para fijarlos en la web para todos, descarga viajes.json y pásamelo (o súbelo a la carpeta viajes/). Atajo: mantén pulsada la tecla O para ver el original.</div></div>
    <div class="vjbtns"><button type="button" data-cmp class="${st.classList.contains("cmp")?"on":""}">Comparar</button><button type="button" data-orig>Mantén: original</button>
    <button type="button" data-reset>Restablecer</button><button type="button" data-copy>Copiar ajustes</button><button type="button" class="w" data-dl>Descargar viajes.json</button></div>`;
    P.querySelector("[data-x]").onclick=()=>P.classList.remove("on");
    P.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{capa=b.dataset.c;pintar()});
    P.querySelectorAll("input[type=range]").forEach(r=>{r.oninput=()=>{const k=r.dataset.k,x=parseFloat(r.value);guardar(k,x);const s=P.querySelector(`[data-r="${k}"]`);s.textContent=capa==="general"?fmt(x):(x>0?"+":"")+fmt(x);r.closest(".vjrow").classList.toggle("mod",Math.abs(x-base()[k])>0.004)}});
    P.querySelectorAll("[data-r]").forEach(s=>s.ondblclick=()=>{const k=s.dataset.r;guardar(k,base()[k]);pintar()});
    const cb=P.querySelector("[data-cmp]");cb.onclick=()=>{const on=!st.classList.contains("cmp");o.setCmp(on);cb.classList.toggle("on",on)};
    const ob=P.querySelector("[data-orig]");const dn=e=>{e.preventDefault();o.verOriginal(true)},up=()=>o.verOriginal(false);
    ob.addEventListener("pointerdown",dn);ob.addEventListener("pointerup",up);ob.addEventListener("pointerleave",up);ob.addEventListener("pointercancel",up);
    P.querySelector("[data-reset]").onclick=()=>{const l=locGet();if(capa==="general")delete l.general;else if(l.viajes)delete l.viajes[id];locSet(l);refrescar();pintar();toast(capa==="general"?"Estilo común restablecido":"Ajuste de este vídeo restablecido")};
    P.querySelector("[data-copy]").onclick=()=>{const t=JSON.stringify({color_general:general(),ajuste:{[id]:ajuste(id)}},null,2);(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast("Ajustes copiados")).catch(()=>{prompt("Copia los ajustes:",t)})};
    P.querySelector("[data-dl]").onclick=()=>{const j=JSON.parse(JSON.stringify(CFG));j.color_general=general();const l=locGet();j.viajes.forEach(x=>{if(l.viajes&&l.viajes[x.id])x.ajuste=ajuste(x.id)});const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(j,null,2)+"\n"],{type:"application/json"}));a.download="viajes.json";document.body.appendChild(a);a.click();a.remove()};
  };
  btn.onclick=()=>{P.classList.toggle("on");if(P.classList.contains("on"))pintar()};
  P.addEventListener("touchmove",e=>e.stopPropagation(),{passive:true});
  addEventListener("keydown",function k(e){if(!document.body.contains(P)){removeEventListener("keydown",k);return}if((e.key==="o"||e.key==="O")&&!/INPUT|TEXTAREA/.test(e.target.tagName)&&!e.repeat)o.verOriginal(true)});
  addEventListener("keyup",function k(e){if(!document.body.contains(P)){removeEventListener("keyup",k);return}if(e.key==="o"||e.key==="O")o.verOriginal(false)});
}

/* Punto de entrada desde route() de index.html */
window.viajeRoute=function(h,ctx){
  css();const{app}=ctx;
  if(!CFG)app.innerHTML='<p style="padding:80px 0;text-align:center">Cargando…</p>';
  cargar().then(()=>{if(location.hash.slice(1)!==h)return;if(h==="viajes")lista(ctx);else viaje(h.split("/")[1].split("?")[0],ctx)}).catch(()=>{app.innerHTML='<p style="padding:80px 0">No se pudieron cargar los viajes.</p>'});
};
window.viajesColor={PARAMS,final,general,ajuste,cssFiltro};
})();
