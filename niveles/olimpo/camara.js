/* La cámara: aire, nubes con volumen, oclusión de contacto, destello, revelado y grano.
   Para que vaya fluido hay dos formas de dibujar el monte:
   - «mueve»: con la cámara en marcha, cada fotograma, con los materiales ligeros y la nitidez que aguante el dispositivo;
   - «posa»: con la cámara quieta, una sola vez, con todo el detalle y por franjas, para no frenar nada. Al acabar se funde con lo que se veía.
   Lo dibujado se guarda con el aire ya puesto y la distancia de cada punto. En cada fotograma solo se añaden nubes, fuego, revelado y grano. */
import * as T from "../three/three.js";

/* cielo fotográfico: se usa para el fondo, para el color de la niebla y para la luz ambiente */
export const CIELO = `
uniform sampler2D cDia,cTar;uniform float cP;uniform vec3 cSol;
vec2 cUV(vec3 v,float e,float uSol){float az=atan(v.z,v.x)-atan(cSol.z,cSol.x);return vec2(uSol+az/6.28318,(90.-e)/100.05);}
vec3 cMira(sampler2D s,vec2 u,float lod){return textureLod(s,u,lod).rgb;}
vec3 revela(vec3 c,float sat){float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,sat);return c*(1.+2.6*pow(max(max(c.r,c.g),c.b),4.));}
// del atardecer se usa solo el lado del mar, girado para que las nubes encendidas queden tras el templo
vec3 tarde(vec3 v,float e,float lod){float a=mod(atan(v.z,v.x)-atan(cSol.z,cSol.x)+3.14159,6.28318)/6.28318-.5,y=(90.-e)/100.05;vec3 c=cMira(cTar,vec2(.69-a*.62,y),lod);float k=smoothstep(.42,.5,abs(a))*.5;return k>0.?mix(c,cMira(cTar,vec2(.69-(a-sign(a))*.62,y),lod),k):c;}
vec3 cielo(vec3 v,float lod){float e=degrees(asin(clamp(v.y,-1.,1.)));float e1=9.+.90*max(e,lod>2.?6.:-1.),e2=13.+.85*max(e,lod>2.?3.:-1.);
  return mix(revela(cMira(cDia,cUV(v,e1,.5986),lod),1.)*vec3(.80,.94,1.12),revela(tarde(v,e2,lod),.80)*.80,cP);}
vec3 neblina(vec3 v){vec3 h=normalize(vec3(v.x,0.,v.z)+1e-5);vec3 c=cielo(h,6.);float s=max(dot(normalize(v),cSol),0.);return c*.54+mix(vec3(1.,.80,.55),vec3(1.,.62,.36),cP)*(pow(s,5.)*.10+pow(s,40.)*.25);}
`;
const TRI = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
const MUNDO = `uniform mat4 iPV;uniform vec3 ojo;vec3 mundo(vec2 u,float z){vec4 q=iPV*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}vec3 rumbo(vec2 u){return normalize(mundo(u,.5)-ojo);}`;

/* densidad del aire, que baja con la altura */
const AIRE = `float aire(vec3 a,vec3 b){const float H=26.;vec3 d=b-a;float L=length(d);float ya=exp(-(a.y+12.)/H),yb=exp(-(b.y+12.)/H);float m=abs(d.y)<.5?ya:(ya-yb)/(d.y/H);return 1.-exp(-max(L-6.,0.)*m*.0030-max(L-30.,0.)*.0005-max(L-150.,0.)*.0022);}`;

const NUBES = `
uniform highp sampler3D tR;uniform float t,cuadro;uniform vec3 luz,amb;uniform sampler2D tAnt;uniform mat4 pvAnt;uniform float mezcla;uniform float lejania;
float R(vec3 p){return texture(tR,p).r;}
float remap(float x,float a,float b){return clamp((x-a)/(b-a),0.,1.);}
float dens(vec3 p,bool fino){
  float r=length(p.xz);vec3 q=p+vec3(t*.55,0.,t*.22);float d=0.;
  // mar de nubes al pie
  float tec=mix(-24.,-3.,smoothstep(60.,150.,r));
  if(p.y<tec+9.&&p.y>-52.){float b=R(q*vec3(.0062,.010,.0062)),alto=tec+(b-.46)*30.;float k=remap(alto-p.y,0.,11.);if(k>0.){d=remap(R(q*vec3(.017,.024,.017)+.3)*.72+b*.42,.62-.5*k,1.02-.42*k);}}
  // bancos de nubes a media ladera
  else if(p.y>8.&&p.y<70.&&r>24.){float cu=R(vec3(q.x*.0056,p.y*.0125+.13,q.z*.0056)+.17);float an=smoothstep(40.,82.,r+(p.y-20.)*.25)*smoothstep(300.,150.,r);float k=remap(cu,.63,.84)*an*smoothstep(8.,17.,p.y)*smoothstep(70.,50.,p.y);if(k>0.)d=remap(R(q*vec3(.021,.031,.021))*.85+k*.5,.66,1.12)*k;}
  if(d>0.&&fino){float x=R(q*.083-vec3(0.,t*.012,0.))*.6+R(q*.21)*.4;d=max(0.,d-(1.-x)*.34*(1.-d*.55));}
  return d;}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(12.566*k*sqrt(k));}
`;

export class Camara {
  constructor(R, {movil, nube}) {
    this.R = R; this.movil = movil; this.o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.cuadro = 0; this.franjas = 6; this.franja = -1; this.k = 1; this.tibio = false; this.hay = false;
    const v3 = new T.Data3DTexture(nube, 64, 64, 64); v3.format = T.RedFormat; v3.type = T.UnsignedByteType; v3.minFilter = v3.magFilter = T.LinearFilter; v3.wrapS = v3.wrapT = v3.wrapR = T.RepeatWrapping; v3.unpackAlignment = 1; v3.needsUpdate = true; this.v3 = v3;
    const hdr = (z, ms = 0) => { const r = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, depthBuffer: !!z, generateMipmaps: false, samples: ms}); if (z) r.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); return r; };
    this.mov = hdr(true); this.tira = hdr(true, movil ? 2 : 4); this.movC = hdr(); this.crudo = hdr(); this.fija = [hdr(), hdr()]; this.n = [hdr(), hdr()]; this.b = [hdr(), hdr(), hdr(), hdr()];
    this.act = this.ant = this.movC;   // lo que se ve y lo que se veía
    this.cielo = {cDia: {value: null}, cTar: {value: null}, cP: {value: 0}, cSol: {value: new T.Vector3(1, .2, 0)}};
    const mat = (u, f, d = {}) => new T.ShaderMaterial({uniforms: u, vertexShader: TRI, fragmentShader: "varying vec2 vUv;\n" + f, depthTest: false, depthWrite: false, blending: T.NoBlending, defines: d, toneMapped: false});
    // la vista que se está enseñando (puede ir por detrás de la cámara mientras posa) y la de la foto que se está haciendo
    this.vista = {iPV: {value: new T.Matrix4()}, ojo: {value: new T.Vector3()}}; this.toma = {iPV: {value: new T.Matrix4()}, ojo: {value: new T.Vector3()}}; const cS = this.cielo;
    this.cieloV = {cDia: cS.cDia, cTar: cS.cTar, cP: {value: 0}, cSol: {value: new T.Vector3(1, .2, 0)}};
    this.mN = mat({...this.vista, ...this.cieloV, tS: {value: null}, tR: {value: v3}, t: {value: 0}, cuadro: {value: 0}, luz: {value: new T.Vector3()}, amb: {value: new T.Vector3()}, tAnt: {value: null}, pvAnt: {value: new T.Matrix4()}, mezcla: {value: 0}, lejania: {value: 0}}, CIELO + MUNDO + AIRE + NUBES + `uniform sampler2D tS;
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec3 v=rumbo(vUv);float tope=min(texture2D(tS,vUv).a,460.);
        float s=.0,c=dot(v,cSol);float fase=mix(hg(c,.72),hg(c,-.18),.55)*1.15+.045;float T1=1.;vec3 S=vec3(0.);float x=5.+lejania*70.;float j=ign(gl_FragCoord.xy+5.588*mod(cuadro,64.));float dm=0.,pm=0.;float paso;
        // dónde puede haber nubes en este rayo
        for(int i=0;i<PASOS;i++){paso=max(.9,x*RAZON);float tt=x+paso*j;if(tt>tope||T1<.015)break;vec3 p=ojo+v*tt;x+=paso;
          float cer=smoothstep(16.,46.,tt);if(p.y>71.&&v.y>0.)break;if(p.y<-52.)break;float q=dens(p,true)*cer;
          if(q>.004){float o=0.;float e=2.2;vec3 l=p;for(int k=0;k<SOLES;k++){l+=cSol*e;o+=dens(l,k==0)*e;e*=2.1;}
            float ext=q*.42;float haz=exp(-o*.30)+.28*exp(-o*.075);float pol=1.-exp(-q*7.);vec3 a=amb*mix(.55,1.25,smoothstep(-26.,6.,p.y));vec3 em=(luz*haz*fase*mix(.55,1.,pol)*2.5+a*.55);
            float ae=aire(ojo,p);em=mix(em,neblina(v),ae);float tr=exp(-ext*paso);S+=T1*em*(1.-tr);dm+=tt*T1*(1.-tr);pm+=T1*(1.-tr);T1*=tr;}}
        vec4 r=vec4(S,T1);float dd=pm>.01?dm/pm:min(tope,200.);vec4 a=pvAnt*vec4(ojo+v*dd,1.);vec2 u=a.xy/a.w*.5+.5;if(mezcla>0.&&a.w>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){float m=mezcla*(1.-smoothstep(.002,.02,length(u-vUv))*.6);r=mix(r,texture2D(tAnt,u),m);}
        gl_FragColor=r;}`, {PASOS: movil ? 24 : 34, RAZON: movil ? ".15" : ".115", SOLES: movil ? 2 : 3});
    // pone el aire y guarda la distancia; «trozo» es la franja que se está copiando
    this.mC = mat({...this.toma, ...cS, tE: {value: null}, tZ: {value: null}, trozo: {value: new T.Vector2(0, 1)}}, CIELO + MUNDO + AIRE + `uniform sampler2D tE,tZ;uniform vec2 trozo;
      void main(){vec3 c=min(texture2D(tE,vUv).rgb,vec3(60.));float z=texture2D(tZ,vUv).r,D=1000.;if(z<.99999){vec3 d=mundo(vec2(vUv.x,trozo.x+vUv.y*trozo.y),z)-ojo;D=length(d);c=mix(c,neblina(d/D),aire(ojo,ojo+d));}gl_FragColor=vec4(c,D);}`);
    // remate de la foto: oclusión de contacto y enfoque
    this.mR = mat({...this.toma, tS: {value: null}, px: {value: new T.Vector2()}, f: {value: 1}}, MUNDO + `uniform sampler2D tS;uniform vec2 px;uniform float f;vec3 pt(vec2 u){return ojo+rumbo(u)*texture2D(tS,u).a;}
      float oclu(vec3 p,float D){if(D>70.)return 1.;vec2 e=px*2.;vec3 a=pt(vUv+vec2(e.x,0.))-p,a2=p-pt(vUv-vec2(e.x,0.)),b=pt(vUv+vec2(0.,e.y))-p,b2=p-pt(vUv-vec2(0.,e.y));vec3 n=normalize(cross(dot(a,a)<dot(a2,a2)?a:a2,dot(b,b)<dot(b2,b2)?b:b2));float r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),o=0.;
        for(int i=0;i<12;i++){float k=(float(i)+r)/12.,g=(float(i)+r)*2.39996;vec2 u=vUv+vec2(cos(g),sin(g))*sqrt(k)*f*1.25/D*vec2(px.x/px.y,1.);vec3 h=pt(u)-p;float l=length(h);o+=max(0.,dot(n,h)/(l+.001)-.14)*smoothstep(2.4,.5,l);}return mix(1.,clamp(1.-o/12.*2.5,0.,1.),.7);}
      void main(){vec4 s=texture2D(tS,vUv);vec3 c=s.rgb,m=(texture2D(tS,vUv+vec2(px.x,0.)).rgb+texture2D(tS,vUv-vec2(px.x,0.)).rgb+texture2D(tS,vUv+vec2(0.,px.y)).rgb+texture2D(tS,vUv-vec2(0.,px.y)).rgb)*.25;c=max(c+(c-m)*.35*step(max(c.r,c.g),4.),0.);gl_FragColor=vec4(c*oclu(ojo+rumbo(vUv)*s.a,s.a),s.a);}`);
    // destello: lo que pasa de blanco, en pequeño y desenfocado en dos tamaños
    this.mB = mat({tS: {value: null}, d: {value: new T.Vector2()}, corte: {value: 0}}, `uniform sampler2D tS;uniform vec2 d;uniform float corte;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-4;i<=4;i++){float k=exp(-float(i*i)*.13);vec3 c=min(texture2D(tS,vUv+d*float(i)).rgb,vec3(12.));if(corte>0.)c*=smoothstep(corte,corte*1.6,max(max(c.r,c.g),c.b));s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`);
    this.mF = mat({tA: {value: null}, tP: {value: null}, k: {value: 1}, tN: {value: null}, tB: {value: this.b[1].texture}, tG: {value: this.b[3].texture}, t: {value: 0}, ex: {value: 1}, pxN: {value: new T.Vector2()}}, `uniform sampler2D tA,tP,tN,tB,tG;uniform float t,ex,k;uniform vec2 pxN;
      vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.)*43758.5453);}
      void main(){vec2 u=vUv-.5;vec3 c=texture2D(tA,vUv).rgb;if(k<1.)c=mix(texture2D(tP,vUv).rgb,c,k);vec2 e=pxN*.8;vec4 n=(texture2D(tN,vUv+vec2(e.x,e.y))+texture2D(tN,vUv+vec2(-e.x,e.y))+texture2D(tN,vUv+vec2(e.x,-e.y))+texture2D(tN,vUv-e))*.25;c=c*n.a+n.rgb+(texture2D(tB,vUv).rgb*.13+texture2D(tG,vUv).rgb*.10)*n.a;
        c*=ex*(1.-dot(u,u)*.55);c=aces(c);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,.96);c+=vec3(-.006,-.001,.010)*(1.-g)*(1.-g);
        c=mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy)-.5)*.024*(1.-g*.6);gl_FragColor=vec4(c,1.);}`);
    this.pv = new T.Matrix4(); this.pvA = new T.Matrix4(); this.pvV = new T.Matrix4(); this.C = new T.PerspectiveCamera();
  }
  // w y h, los puntos de la pantalla; m, la parte de esos puntos que se usa en marcha
  mide(w, h, m) {
    const W = this.W = Math.max(2, Math.round(w)), H = this.H = Math.max(2, Math.round(h)); this.crudo.setSize(W, H); this.fija.forEach(x => x.setSize(W, H)); this.tamTira(); this.ritmo(m);
    const e = Math.min(1, 460 / Math.max(W, H)), nw = Math.ceil(W * e), nh = Math.ceil(H * e); this.n.forEach(x => x.setSize(nw, nh)); this.mF.uniforms.pxN.value.set(1 / nw, 1 / nh); this.mR.uniforms.px.value.set(1 / W, 1 / H);
    [4, 4, 16, 16].forEach((d, i) => this.b[i].setSize(Math.max(2, W / d | 0), Math.max(2, H / d | 0))); this.tibio = this.hay = false; this.franja = -1;
  }
  ritmo(m) { this.m = m; const w = Math.max(2, Math.round(this.W * m)), h = Math.max(2, Math.round(this.H * m)); if (this.mov.width !== w || this.mov.height !== h) { this.mov.setSize(w, h); this.movC.setSize(w, h); } }
  tamTira() { this.alto = Math.ceil(this.H / this.franjas); this.tira.setSize(this.W, this.alto); }
  pasa(m, d) { this.q.material = m; this.R.setRenderTarget(d); this.R.render(this.q, this.o); }
  mira(donde, C) { this.pv.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse); donde.iPV.value.copy(this.pv).invert(); donde.ojo.value.copy(C.position); }
  ensena(C) { this.mira(this.vista, C); this.pvV.copy(this.pv); this.C.copy(C); this.C.matrixWorldInverse.copy(C.matrixWorldInverse); this.cieloV.cP.value = this.cielo.cP.value; this.cieloV.cSol.value.copy(this.cielo.cSol.value); }
  aire(de, a, y = 0, h = 1) { const u = this.mC.uniforms; u.tE.value = de.texture; u.tZ.value = de.depthTexture; u.trozo.value.set(y, h); this.pasa(this.mC, a); }
  destello(de) { const b = this.b, u = this.mB.uniforms, p = (s, i, x, y, c) => { u.tS.value = s.texture; u.d.value.set(x / b[i].width, y / b[i].height); u.corte.value = c; this.pasa(this.mB, b[i]); }; p(de, 0, 1, 0, 1.35); p(b[0], 1, 0, 1, 0); p(b[1], 2, 1, 0, 0); p(b[2], 3, 0, 1, 0); }
  mueve(E, C) {
    this.franja = -1; this.mira(this.toma, C); this.R.setRenderTarget(this.mov); this.R.render(E, C); this.aire(this.mov, this.movC); this.ensena(C); this.act = this.movC; this.k = 1; this.hay = true; this.destello(this.movC); this.limpio = false;
  }
  /* una franja de la foto; devuelve true cuando ya está entera */
  posa(E, C) {
    if (this.franja < 0) { this.franja = 0; this.mira(this.toma, C); }
    const y = this.franja * this.alto, h = this.alto; C.setViewOffset(this.W, this.H, 0, y, this.W, h); this.R.setRenderTarget(this.tira); this.R.render(E, C); C.clearViewOffset();
    // la franja 0 es la de arriba
    const v = this.crudo; v.scissorTest = true; const abajo = this.H - y - h; v.viewport.set(0, abajo, this.W, h); v.scissor.set(0, Math.max(0, abajo), this.W, h + Math.min(0, abajo)); this.aire(this.tira, v, abajo / this.H, h / this.H); v.viewport.set(0, 0, this.W, this.H); v.scissorTest = false;
    if (++this.franja * this.alto < this.H) return false;
    this.franja = -1; const d = this.act === this.fija[0] ? this.fija[1] : this.fija[0], u = this.mR.uniforms; u.tS.value = this.crudo.texture; u.f.value = C.projectionMatrix.elements[5] * .5; this.pasa(this.mR, d); this.destello(d);
    this.ant = this.act; this.act = d; this.k = this.hay ? 0 : 1; this.hay = true; this.salto = !this.limpio && this.ant !== this.movC; this.ensena(C); this.limpio = true; return true;
  }
  /* un fotograma: nubes, y todo a la pantalla. «encima» dibuja después el fuego y la nieve */
  dibuja(t, dt, lejania, encima) {
    const u = this.mN.uniforms, f = this.mF.uniforms; this.k = Math.min(1, this.k + dt / .35);
    // quieto, las nubes se renuevan un fotograma sí y otro no: van tan despacio que no se nota
    if (this.act === this.movC || !this.tibio || this.cuadro % 2 === 0) { u.tS.value = this.act.texture; u.t.value = t; u.cuadro.value = this.cuadro; u.tAnt.value = this.n[1].texture; u.pvAnt.value.copy(this.pvA); u.mezcla.value = this.tibio ? .86 : 0; u.lejania.value = lejania; this.pasa(this.mN, this.n[0]); f.tN.value = this.n[0].texture; this.n.reverse(); this.pvA.copy(this.pvV); this.tibio = true; }
    this.cuadro++; f.tA.value = this.act.texture; f.tP.value = this.ant.texture; f.k.value = this.k; f.t.value = t % 10; this.pasa(this.mF, null); const a = this.R.autoClear; this.R.autoClear = false; this.R.render(encima, this.C); this.R.autoClear = a;
  }
  fin() { [this.mov, this.tira].forEach(x => x.depthTexture.dispose()); [this.mov, this.tira, this.movC, this.crudo, ...this.fija, ...this.n, ...this.b].forEach(x => x.dispose()); [this.mN, this.mC, this.mR, this.mB, this.mF].forEach(x => x.dispose()); this.v3.dispose(); this.q.geometry.dispose(); }
}
