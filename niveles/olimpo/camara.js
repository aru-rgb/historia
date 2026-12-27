/* La cámara: aire, nubes con volumen, oclusión de contacto, destello, revelado y grano.
   La escena se dibuja en alto rango dinámico con su profundidad, y aquí se le pone la atmósfera encima. */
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
const MUNDO = `uniform sampler2D tZ;uniform mat4 iPV;uniform vec3 ojo;vec3 mundo(vec2 u,float z){vec4 q=iPV*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}`;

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
    this.R = R; this.movil = movil; this.o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.cuadro = 0; this.oclu = !movil; this.pasos = movil ? 26 : 46;
    const v3 = new T.Data3DTexture(nube, 64, 64, 64); v3.format = T.RedFormat; v3.type = T.UnsignedByteType; v3.minFilter = v3.magFilter = T.LinearFilter; v3.wrapS = v3.wrapT = v3.wrapR = T.RepeatWrapping; v3.unpackAlignment = 1; v3.needsUpdate = true; this.v3 = v3;
    const hdr = (z) => new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, depthBuffer: !!z, generateMipmaps: false});
    this.esc = hdr(true); this.esc.samples = movil ? 2 : 4; this.esc.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.n = [hdr(), hdr()]; this.a = hdr(); this.c = hdr(); this.brillo = new T.UnrealBloomPass(new T.Vector2(4, 4), .32, .75, 1.35);
    this.cielo = {cDia: {value: null}, cTar: {value: null}, cP: {value: 0}, cSol: {value: new T.Vector3(1, .2, 0)}};
    const mat = (u, f, d = {}) => new T.ShaderMaterial({uniforms: u, vertexShader: TRI, fragmentShader: "varying vec2 vUv;\n" + f, depthTest: false, depthWrite: false, blending: T.NoBlending, defines: d, toneMapped: false});
    const z = {tZ: {value: this.esc.depthTexture}, iPV: {value: new T.Matrix4()}, ojo: {value: new T.Vector3()}}; this.z = z;
    this.mN = mat({...z, ...this.cielo, tR: {value: v3}, t: {value: 0}, cuadro: {value: 0}, luz: {value: new T.Vector3()}, amb: {value: new T.Vector3()}, tAnt: {value: null}, pvAnt: {value: new T.Matrix4()}, mezcla: {value: 0}, lejania: {value: 0}}, CIELO + MUNDO + AIRE + NUBES + `
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){float z=texture2D(tZ,vUv).r;vec3 fin=mundo(vUv,z),d=fin-ojo;float L=length(d);vec3 v=d/L;float tope=z>=.99999?460.:min(L,460.);
        float s=.0,c=dot(v,cSol);float fase=mix(hg(c,.72),hg(c,-.18),.55)*1.15+.045;float T1=1.;vec3 S=vec3(0.);float x=5.+lejania*70.;float j=ign(gl_FragCoord.xy+5.588*mod(cuadro,64.));float dm=0.,pm=0.;float paso;
        // dónde puede haber nubes en este rayo
        for(int i=0;i<PASOS;i++){paso=max(.9,x*RAZON);float tt=x+paso*j;if(tt>tope||T1<.015)break;vec3 p=ojo+v*tt;x+=paso;
          float cer=smoothstep(16.,46.,tt);if(p.y>71.&&v.y>0.)break;if(p.y<-52.)break;float q=dens(p,true)*cer;
          if(q>.004){float o=0.;float e=2.2;vec3 l=p;for(int k=0;k<SOLES;k++){l+=cSol*e;o+=dens(l,k==0)*e;e*=2.1;}
            float ext=q*.42;float haz=exp(-o*.30)+.28*exp(-o*.075);float pol=1.-exp(-q*7.);vec3 a=amb*mix(.55,1.25,smoothstep(-26.,6.,p.y));vec3 em=(luz*haz*fase*mix(.55,1.,pol)*2.5+a*.55);
            float ae=aire(ojo,p);em=mix(em,neblina(v),ae);float tr=exp(-ext*paso);S+=T1*em*(1.-tr);dm+=tt*T1*(1.-tr);pm+=T1*(1.-tr);T1*=tr;}}
        vec4 r=vec4(S,T1);float dd=pm>.01?dm/pm:min(tope,200.);vec4 a=pvAnt*vec4(ojo+v*dd,1.);vec2 u=a.xy/a.w*.5+.5;if(mezcla>0.&&a.w>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){float m=mezcla*(1.-smoothstep(.004,.05,length(u-vUv))*.45);r=mix(r,texture2D(tAnt,u),m);}
        gl_FragColor=r;}`, {PASOS: this.pasos, RAZON: movil ? ".15" : ".086", SOLES: movil ? 2 : 4});
    this.mA = mat({...z, px: {value: new T.Vector2()}, cuadro: this.mN.uniforms.cuadro, f: {value: 1}}, MUNDO + `uniform vec2 px;uniform float cuadro,f;
      void main(){float z0=texture2D(tZ,vUv).r;if(z0>=.99999){gl_FragColor=vec4(1.);return;}vec3 p=mundo(vUv,z0);float D=length(p-ojo);if(D>70.){gl_FragColor=vec4(1.);return;}
        vec3 a=mundo(vUv+vec2(px.x,0.),texture2D(tZ,vUv+vec2(px.x,0.)).r)-p,a2=p-mundo(vUv-vec2(px.x,0.),texture2D(tZ,vUv-vec2(px.x,0.)).r),b=mundo(vUv+vec2(0.,px.y),texture2D(tZ,vUv+vec2(0.,px.y)).r)-p,b2=p-mundo(vUv-vec2(0.,px.y),texture2D(tZ,vUv-vec2(0.,px.y)).r);
        vec3 n=normalize(cross(dot(a,a)<dot(a2,a2)?a:a2,dot(b,b)<dot(b2,b2)?b:b2));float r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float o=0.;
        for(int i=0;i<14;i++){float k=(float(i)+r)/14.,g=(float(i)+r)*2.39996;vec2 u=vUv+vec2(cos(g),sin(g))*sqrt(k)*f*1.25/D*vec2(px.x/px.y,1.);vec3 h=mundo(u,texture2D(tZ,u).r)-p;float l=length(h);o+=max(0.,dot(n,h)/(l+.001)-.12)*smoothstep(2.4,.5,l);}
        gl_FragColor=vec4(vec3(clamp(1.-o/14.*2.7,0.,1.)),1.);}`);
    this.mC = mat({...z, ...this.cielo, tE: {value: this.esc.texture}, tN: {value: null}, tA: {value: this.a.texture}, pxA: {value: new T.Vector2()}, pxN: {value: new T.Vector2()}, ao: {value: 1}}, CIELO + MUNDO + AIRE + `uniform sampler2D tE,tN,tA;uniform vec2 pxA,pxN;uniform float ao;
      void main(){vec3 c=min(texture2D(tE,vUv).rgb,vec3(60.));float z=texture2D(tZ,vUv).r;
        if(z<.99999){vec3 p=mundo(vUv,z),d=p-ojo;if(ao>0.){float s=0.,w=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 u=vUv+(vec2(i,j)-.5)*pxA;float k=1./(1e-5+abs(texture2D(tZ,u).r-z));k=min(k,4e4);s+=texture2D(tA,u).r*k;w+=k;}c*=mix(1.,s/w,.85);}
          c=mix(c,neblina(normalize(d)),aire(ojo,p));}
        vec4 n=vec4(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)n+=texture2D(tN,vUv+vec2(i,j)*pxN*1.25)*float((2-abs(i))*(2-abs(j)));n*=.0625;gl_FragColor=vec4(c*n.a+n.rgb,1.);}`);
    this.mF = mat({tC: {value: this.c.texture}, t: {value: 0}, ex: {value: 1}, px: {value: new T.Vector2()}}, `uniform sampler2D tC;uniform float t,ex;uniform vec2 px;
      vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.)*43758.5453);}
      void main(){vec2 u=vUv-.5;vec3 c=texture2D(tC,vUv).rgb;vec3 b=(texture2D(tC,vUv+vec2(px.x,0.)).rgb+texture2D(tC,vUv-vec2(px.x,0.)).rgb+texture2D(tC,vUv+vec2(0.,px.y)).rgb+texture2D(tC,vUv-vec2(0.,px.y)).rgb)*.25;c=max(c+(c-b)*.35*step(max(c.r,c.g),4.),0.);
        c*=ex*(1.-dot(u,u)*.55);c=aces(c);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,.96);c+=vec3(-.006,-.001,.010)*(1.-g)*(1.-g);
        c=mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy)-.5)*.028*(1.-g*.6);gl_FragColor=vec4(c,1.);}`);
    this.pv = new T.Matrix4(); this.pvA = new T.Matrix4(); this.tibio = false;
  }
  mide(w, h) { const r = this.movil ? .34 : .5, W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h)), nw = Math.ceil(W * r), nh = Math.ceil(H * r); this.esc.setSize(W, H); this.c.setSize(W, H); this.n.forEach(x => x.setSize(nw, nh)); this.a.setSize(W >> 1, H >> 1); this.brillo.setSize(W >> 1, H >> 1); this.mA.uniforms.px.value.set(2 / W, 2 / H); this.mC.uniforms.pxA.value.set(2 / W, 2 / H); this.mC.uniforms.pxN.value.set(1 / nw, 1 / nh); this.mF.uniforms.px.value.set(1 / W, 1 / H); this.tibio = false; }
  pasa(m, d) { this.q.material = m; this.R.setRenderTarget(d); this.R.render(this.q, this.o); }
  dibuja(E, C, t, lejania) {
    const R = this.R, u = this.mN.uniforms; R.setRenderTarget(this.esc); R.render(E, C);
    this.pv.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse); this.z.iPV.value.copy(this.pv).invert(); this.z.ojo.value.copy(C.position);
    if (this.oclu) { this.mA.uniforms.f.value = C.projectionMatrix.elements[5] * .5; this.pasa(this.mA, this.a); } this.mC.uniforms.ao.value = this.oclu ? 1 : 0;
    u.t.value = t; u.cuadro.value = this.cuadro++; u.tAnt.value = this.n[1].texture; u.pvAnt.value.copy(this.pvA); u.mezcla.value = this.tibio ? .88 : 0; u.lejania.value = lejania;
    this.pasa(this.mN, this.n[0]); this.mC.uniforms.tN.value = this.n[0].texture; this.n.reverse(); this.pvA.copy(this.pv); this.tibio = true;
    this.pasa(this.mC, this.c); this.brillo.render(R, null, this.c); this.mF.uniforms.t.value = t % 10; this.pasa(this.mF, null);
  }
  aligera() { if (this.oclu) { this.oclu = false; return; } this.mN.defines.PASOS = Math.max(14, Math.round(this.mN.defines.PASOS * .6)); this.mN.defines.RAZON = ".17"; this.mN.defines.SOLES = 2; this.mN.needsUpdate = true; }
  fin() { [this.esc, this.a, this.c, ...this.n].forEach(x => x.dispose()); this.esc.depthTexture.dispose(); this.brillo.dispose(); [this.mN, this.mA, this.mC, this.mF].forEach(x => x.dispose()); this.v3.dispose(); this.q.geometry.dispose(); }
}
