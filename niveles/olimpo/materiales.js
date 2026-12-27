/* Materiales del monte: roca, nieve, tierra, hierba y mármol con texturas fotográficas (Poly Haven y ambientCG, CC0; ver LEEME.md).
   Parten del material físico de three.js; aquí se decide qué se ve en cada punto según altura, pendiente, orientación y relieve. */
import * as T from "../three/three.js";

const COMUN = `
varying vec3 vMun;varying vec3 vNor;varying vec3 vTin;
// dos proyecciones en vez de tres: las dos caras que más pesan
struct Bi{vec3 c;vec3 n;};
void ejes(vec3 n,out ivec3 ma,out ivec3 me,out vec2 w){vec3 a=abs(n);
  ma=(a.x>a.y&&a.x>a.z)?ivec3(0,1,2):(a.y>a.z)?ivec3(1,2,0):ivec3(2,0,1);
  ivec3 mi=(a.x<a.y&&a.x<a.z)?ivec3(0,1,2):(a.y<a.z)?ivec3(1,2,0):ivec3(2,0,1);me=ivec3(3)-mi-ma;
  w=clamp((vec2(a[ma.x],a[me.x])-.5773)/(1.-.5773),0.,1.);w=pow(w+.0001,vec2(1.4));w/=w.x+w.y;}
vec2 caraUV(vec3 p,int e){return e==0?p.zy:e==1?p.xz:p.xy;}
vec3 caraN(vec3 t,int e){return e==0?vec3(0.,t.y,t.x):e==1?vec3(t.x,0.,t.y):vec3(t.x,t.y,0.);}
vec3 dos(sampler2D s,vec3 p,ivec3 ma,ivec3 me,vec2 w,vec3 dx,vec3 dy){return textureGrad(s,caraUV(p,ma.x),caraUV(dx,ma.x),caraUV(dy,ma.x)).rgb*w.x+textureGrad(s,caraUV(p,me.x),caraUV(dx,me.x),caraUV(dy,me.x)).rgb*w.y;}
vec3 dosN(sampler2D s,vec3 p,ivec3 ma,ivec3 me,vec2 w,vec3 dx,vec3 dy){vec3 a=textureGrad(s,caraUV(p,ma.x),caraUV(dx,ma.x),caraUV(dy,ma.x)).xyz*2.-1.,b=textureGrad(s,caraUV(p,me.x),caraUV(dx,me.x),caraUV(dy,me.x)).xyz*2.-1.;return caraN(a,ma.x)*w.x+caraN(b,me.x)*w.y;}
float gris(vec3 c){return dot(c,vec3(.3,.59,.11));}
float hz(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y);}
float mancha(vec3 p){return (rz(p.xz*.09+p.y*.05)+rz(p.zy*.13+7.)*.6+rz(p.xy*.29+3.)*.4)/2.;}
`;
const VERT = `varying vec3 vMun;varying vec3 vNor;varying vec3 vTin;`;
const VERT_FIN = `{vec4 q=vec4(transformed,1.);vec3 m=objectNormal;
#ifdef USE_INSTANCING
q=instanceMatrix*q;m=mat3(instanceMatrix)*m;
#endif
vMun=(modelMatrix*q).xyz;vNor=normalize(mat3(modelMatrix)*m);vTin=vec3(1.);
#ifdef USE_INSTANCING_COLOR
vTin=instanceColor.rgb;
#endif
}`;
const engancha = (m, uni, frag, clave) => {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni); m.userData.s = s;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + VERT + (frag.vp || "")).replace("#include <project_vertex>", "#include <project_vertex>\n" + VERT_FIN + (frag.vf || ""));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + COMUN + frag.dec + "\nfloat mAO=1.,mRug=.9,mSol=1.;vec3 mN;")
      .replace("#include <map_fragment>", frag.color).replace("#include <color_fragment>", "").replace("#include <roughnessmap_fragment>", "float roughnessFactor=mRug;")
      .replace("#include <normal_fragment_maps>", "normal=normalize((viewMatrix*vec4(mN,0.)).xyz);")
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse*=mAO;reflectedLight.indirectSpecular*=mAO*mAO;reflectedLight.directDiffuse*=mSol;reflectedLight.directSpecular*=mSol;");
  };
  m.customProgramCacheKey = () => clave; return m;
};

/* Versión ligera para la cámara en marcha: el mismo material sin detalle fino, y la luz del cielo resumida en cuatro colores (uAmb) */
const AMB = `uniform vec3 uAmb[4];vec3 ambiente(vec3 n){return max(uAmb[0]+uAmb[1]*n.x+uAmb[2]*n.y+uAmb[3]*n.z,vec3(0.));}`;
export const uAmb = {value: [0, 1, 2, 3].map(() => new T.Vector3())};
const ligero = (uni, frag, clave) => { const m = engancha(new T.MeshLambertMaterial({side: T.DoubleSide}), {...uni, uAmb}, {...frag, dec: frag.dec + AMB}, clave), a = m.onBeforeCompile; m.onBeforeCompile = s => { a(s); s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=ambiente(mN)*diffuseColor.rgb;"); }; return m; };
export const monteL = tx => ligero({tCo: {value: tx.cocida}, tCoN: {value: tx.cocidaN}, tSom: {value: tx.sombra}}, {vp: "varying vec2 vH;attribute vec2 horno;", vf: "vH=horno;", dec: "varying vec2 vH;uniform sampler2D tCo,tCoN,tSom;", color: `vec3 c=texture2D(tCo,vH).rgb;diffuseColor.rgb=c*c;mN=normalize(texture2D(tCoN,vH).xyz*2.-1.);float so=texture2D(tSom,vH).r;mAO=mix(so,1.,.12);mSol=smoothstep(.02,.42,so+.1);`}, "olimpo-monte-l");
export const piedraL = (tx, {escala = .34, nieva = 1} = {}) => ligero({tMar: {value: tx.marmol}, uE: {value: escala}, uN: {value: nieva}}, {dec: "uniform sampler2D tMar;uniform float uE,uN;", color: `mN=normalize(vNor)*(gl_FrontFacing?1.:-1.);vec3 a=abs(mN);vec2 u=a.y>a.x&&a.y>a.z?vMun.xz:a.x>a.z?vMun.zy:vMun.xy;vec3 col=texture2D(tMar,u*uE).rgb*1.12;col*=mix(vec3(.34,.36,.40),vec3(1.),clamp((vTin.r-.25)/.7,0.,1.));float mac=mancha(vMun*2.3+11.);
  col=mix(col,vec3(.80,.835,.88),uN*smoothstep(30.,62.,vMun.y+(mac-.5)*20.)*smoothstep(.55,.9,mN.y)*smoothstep(.42,.64,rz(vMun.xz*1.5)*.55+.1+mac*.55));mAO=mix(.72,1.,smoothstep(-1.,.6,mN.y));diffuseColor.rgb=col;`}, "olimpo-piedra-l");
export const cantoL = tx => ligero({tRoca: {value: tx.roca}}, {dec: "uniform sampler2D tRoca;" + NIEVE, color: `mN=normalize(vNor);vec3 a=abs(mN);vec2 u=a.y>a.x&&a.y>a.z?vMun.xz:a.x>a.z?vMun.zy:vMun.xy;float mac=mancha(vMun);diffuseColor.rgb=mix(texture2D(tRoca,u*.42).rgb*vTin,vec3(.80,.835,.88),nieve(vMun,mN,.35,mac));mAO=mix(.45,1.,smoothstep(-.6,.7,mN.y));`}, "olimpo-canto-l");

// la nieve se queda en lo alto, en lo llano, en los huecos y a resguardo del viento y del sol
const NIEVE = `float nieve(vec3 P,vec3 n,float hueco,float mac){float alt=P.y+(mac-.5)*26.;float cob=smoothstep(27.,66.,alt);float um=mix(1.06,.20,pow(cob,.8));
  float q=n.y+(.5-hueco)*.34+dot(normalize(n.xz+1e-4),vec2(-.55,.83))*.09+(mac-.5)*.22;return smoothstep(um-.05,um+.09,q)*smoothstep(0.,.08,cob);}`;

export function monte(tx) {
  return engancha(new T.MeshStandardMaterial({metalness: 0, side: T.DoubleSide}), {tRoca: {value: tx.roca}, tRocaN: {value: tx.rocaN}, tLiq: {value: tx.liquen}, tHierba: {value: tx.hierba}, tHierbaN: {value: tx.hierbaN}, tTierra: {value: tx.tierra}, tNieveN: {value: tx.nieveN}, tRel: {value: tx.relieve}, tSom: {value: tx.sombra}}, {
    vp: "varying vec2 vH;attribute vec2 horno;", vf: "vH=horno;",
    dec: "varying vec2 vH;uniform sampler2D tRoca,tRocaN,tLiq,tHierba,tHierbaN,tTierra,tNieveN,tRel,tSom;" + NIEVE,
    color: `
    vec3 P=vMun,dx=dFdx(P),dy=dFdy(P);vec3 nB=normalize(texture2D(tRel,vH).xyz*2.-1.);vec3 so=texture2D(tSom,vH).rgb;float lejos=smoothstep(30.,110.,distance(P,cameraPosition));
    ivec3 ma,me;vec2 w;ejes(nB,ma,me,w);float mac=mancha(P);
    const float e1=1./4.6,e2=1./19.;vec3 P2=P.zxy*e2+3.7,dx2=dx.zxy*e2,dy2=dy.zxy*e2;ivec3 ma2,me2;vec2 w2;ejes(nB.zxy,ma2,me2,w2);
    vec3 r1=dos(tRoca,P*e1,ma,me,w,dx*e1,dy*e1),r2=dos(tRoca,P2,ma2,me2,w2,dx2,dy2);
    vec3 d1=dosN(tRocaN,P*e1,ma,me,w,dx*e1,dy*e1),d2=dosN(tRocaN,P2,ma2,me2,w2,dx2,dy2).yzx;
    vec3 roca=mix(r1,vec3(.22,.21,.195),lejos*.6)*mix(.55,1.55,smoothstep(.08,.36,gris(r2)));
    if(lejos<.99){float cer=1.-lejos;vec3 P3=P.yzx*.83;ivec3 m3,o3;vec2 w3;ejes(nB.yzx,m3,o3,w3);vec3 dx3=dx.yzx*.83,dy3=dy.yzx*.83;roca*=mix(1.,mix(.55,1.5,smoothstep(.08,.36,gris(dos(tRoca,P3,m3,o3,w3,dx3,dy3)))),cer*.75);d1+=dosN(tRocaN,P3,m3,o3,w3,dx3,dy3).zxy*cer*.7;}
    // estratos de distinto tono, como en la caliza
    float ye=P.y+.16*P.x-.09*P.z+rz(P.xz*.07)*4.;float cap=texture2D(tRoca,vec2(ye*.021,.37)).g*.6+texture2D(tRoca,vec2(ye*.083,.71)).g*.4;cap=smoothstep(.13,.32,cap);
    roca*=mix(vec3(.70,.69,.70),vec3(1.22,1.13,1.00),cap);roca=mix(roca,roca*vec3(1.22,.98,.76),smoothstep(.55,.8,rz(vec2(ye*.35,mac*5.)))*.55);
    roca*=mix(.52,1.28,smoothstep(.12,.85,so.g));                                         // las grietas guardan sombra y polvo; las aristas, limpias
    float mojado=smoothstep(.62,.85,rz(vec2(atan(P.z,P.x)*34.,P.y*.035)))*(1.-smoothstep(.35,.7,nB.y));roca*=1.-.38*mojado;
    float li=smoothstep(.47,.66,mac+(so.b-.5)*.25)*smoothstep(58.,18.,P.y)*.75;if(li>.01)roca=mix(roca,dos(tLiq,P*e1*1.3,ma,me,w,dx*e1*1.3,dy*e1*1.3)*vec3(1.08,1.,1.)*mix(.5,1.2,so.g),li);
    vec3 n=normalize(nB+(d1*mix(1.15,.35,lejos)+d2*.8));
    mRug=mix(.93,.6,mojado*.7);
    // tierra y piedra suelta donde la pendiente la aguanta, y hierba donde hay tierra
    vec2 q=P.xz;float ti=smoothstep(.50,.68,nB.y+(gris(r2)-.22)*.9);vec3 col=roca;if(ti>.01){vec3 tie=dos(tTierra,P*.3,ma,me,w,dx*.3,dy*.3)*mix(.75,1.25,rz(q*.4));col=mix(roca,mix(tie,r1*.95,.35+.35*rz(q*1.7)),ti);}
    float hi=smoothstep(.44,.62,nB.y+(mac-.5)*.55+(gris(r2)-.22)*.6)*smoothstep(47.,17.,P.y+(mac-.5)*22.);if(hi>.01){vec3 hie=dos(tHierba,P*.164,ma,me,w,dx*.164,dy*.164)*mix(.55,1.35,rz(q*.23+9.))*mix(vec3(1.),vec3(1.25,1.08,.72),rz(q*.11)*.7);col=mix(col,hie,hi);}
    float sue=max(hi,ti*.6);if(sue>.01){vec3 hn=textureGrad(tHierbaN,q*.164,dx.xz*.164,dy.xz*.164).xyz*2.-1.;n=normalize(mix(n,normalize(nB+vec3(hn.x,0.,hn.y)*1.3),sue));}
    // nieve
    float ni=nieve(P,normalize(nB+d2*.45+d1*.16*(1.-lejos)),so.g,mac);if(ni>.003){vec3 s=texture2D(tNieveN,q/5.3).xyz*2.-1.,s2=texture2D(tNieveN,q.yx/23.+.4).xyz*2.-1.;vec3 nn=normalize(mix(nB,vec3(0.,1.,0.),.28)+vec3(s.x+s2.x,0.,s.y+s2.y)*.42);
      col=mix(col,vec3(.80,.835,.88)*mix(.86,1.05,so.b),ni);n=normalize(mix(n,nn,ni*.92));mRug=mix(mRug,.62,ni);}
    mAO=mix(so.r,1.,.12);mSol=smoothstep(.02,.42,so.r+.1);
    diffuseColor.rgb=col;mN=gl_FrontFacing||true?n:n;`}, "olimpo-monte");
}

export function piedra(tx, {escala = .34, tono = [1, 1, 1], nieva = 1} = {}) {
  const m = new T.MeshStandardMaterial({metalness: 0});
  return engancha(m, {tMar: {value: tx.marmol}, tMarN: {value: tx.marmolN}, tRoca: {value: tx.roca}, tNieveN: {value: tx.nieveN}, uE: {value: escala}, uT: {value: new T.Vector3(...tono)}, uN: {value: nieva}}, {
    dec: "uniform sampler2D tMar,tMarN,tRoca,tNieveN;uniform float uE,uN;uniform vec3 uT;",
    color: `
    vec3 P=vMun,dx=dFdx(P),dy=dFdy(P),nB=normalize(vNor)*(gl_FrontFacing?1.:-1.);ivec3 ma,me;vec2 w;ejes(nB,ma,me,w);float mac=mancha(P*2.3+11.);
    vec3 a=dos(tMar,P*uE,ma,me,w,dx*uE,dy*uE),dn=dosN(tMarN,P*uE,ma,me,w,dx*uE,dy*uE);float g=gris(dos(tRoca,P*.13,ma,me,w,dx*.13,dy*.13));
    vec3 col=a*uT*mix(1.15,1.5,smoothstep(.1,.34,g));
    float ch=smoothstep(.5,.8,rz(vec2((P.x+P.z)*2.6,P.y*.22)))*(1.-abs(nB.y));col*=mix(vec3(1.),vec3(.66,.61,.53),ch*.38);          // churretes de lluvia
    col*=mix(vec3(1.),vec3(.86,.82,.73),smoothstep(.45,.7,mac)*.5);col*=mix(vec3(.34,.36,.40),vec3(1.),clamp((vTin.r-.25)/.7,0.,1.));
    mN=normalize(nB+dn*.42);mRug=mix(.62,.86,smoothstep(.2,.6,1.-gris(a)));
    float ni=uN*smoothstep(30.,62.,P.y+(mac-.5)*20.)*smoothstep(.55,.9,nB.y)*smoothstep(.40,.66,rz(P.xz*1.5)*.55+rz(P.xz*5.1)*.2+mac*.55);if(ni>.003){vec3 s=texture2D(tNieveN,P.xz/2.7).xyz*2.-1.;col=mix(col,vec3(.80,.835,.88),ni);mN=normalize(mix(mN,normalize(nB+vec3(s.x,0.,s.y)*.6),ni));mRug=mix(mRug,.62,ni);}
    mAO=mix(.72,1.,smoothstep(-1.,.6,nB.y));diffuseColor.rgb=col;`}, "olimpo-piedra");
}

// las cordilleras del fondo, vistas a cientos de metros
export function sierra(tx) {
  return engancha(new T.MeshStandardMaterial({metalness: 0}), {tRoca: {value: tx.roca}, tRocaN: {value: tx.rocaN}}, {dec: "uniform sampler2D tRoca,tRocaN;",
    color: `vec3 P=vMun,nB=normalize(vNor),dx=dFdx(P),dy=dFdy(P);ivec3 ma,me;vec2 w;ejes(nB,ma,me,w);const float e=.021;vec3 q=P*e;vec3 dn=dosN(tRocaN,q,ma,me,w,dx*e,dy*e);float g=gris(dos(tRoca,q*.6,ma,me,w,dx*e*.6,dy*e*.6));mN=normalize(nB+dn*.9);float mac=mancha(P*.22);
    vec3 col=mix(vec3(.10,.095,.09),vec3(.24,.225,.20),smoothstep(.1,.33,g));col=mix(col,vec3(.10,.115,.06),smoothstep(.55,.8,nB.y)*smoothstep(12.,-14.,P.y));float ni=smoothstep(.52,.66,mN.y+(mac-.5)*.3)*smoothstep(-16.,16.,P.y+(mac-.5)*30.);diffuseColor.rgb=mix(col,vec3(.78,.82,.88),ni);`}, "olimpo-sierra");
}

// piedras sueltas junto al camino
export function canto(tx) {
  return engancha(new T.MeshStandardMaterial({metalness: 0, side: T.DoubleSide}), {tRoca: {value: tx.roca}, tRocaN: {value: tx.rocaN}, tLiq: {value: tx.liquen}, tNieveN: {value: tx.nieveN}}, {
    dec: "uniform sampler2D tRoca,tRocaN,tLiq,tNieveN;" + NIEVE,
    color: `vec3 P=vMun,dx=dFdx(P),dy=dFdy(P),nB=normalize(vNor);ivec3 ma,me;vec2 w;ejes(nB,ma,me,w);float mac=mancha(P);const float e=.42;vec3 col=mix(dos(tRoca,P*e,ma,me,w,dx*e,dy*e),dos(tLiq,P*e,ma,me,w,dx*e,dy*e),smoothstep(.4,.65,mac)*smoothstep(55.,20.,P.y)*.7)*vTin;
    mN=normalize(nB+dosN(tRocaN,P*e,ma,me,w,dx*e,dy*e)*.8);float ni=nieve(P,mN,.35,mac);col=mix(col,vec3(.80,.835,.88),ni);mN=normalize(mix(mN,nB,ni*.8));mAO=mix(.45,1.,smoothstep(-.6,.7,nB.y));diffuseColor.rgb=col;`}, "olimpo-canto");
}

// la malla del monte: p = 1 entera, 2 la mitad de puntos en cada sentido, 4 la cuarta parte
export function geometria(malla, p) {
  const d = new DataView(malla), w = d.getUint32(0, true), h = d.getUint32(4, true), f = k => d.getFloat32(8 + k * 4, true), q = new Uint16Array(malla, 32, w * h * 3), A = (w - 1) / p + 1, B = (h - 1) / p + 1, V = new Float32Array(A * B * 3), U = new Float32Array(A * B * 2), X = new Uint32Array((A - 1) * (B - 1) * 6);
  for (let a = 0, k = 0; a < A; a++) for (let b = 0; b < B; b++, k++) { const s = (a * p * h + b * p) * 3; for (let c = 0; c < 3; c++) V[k * 3 + c] = f(c) + q[s + c] / 65535 * (f(c + 3) - f(c)); U[k * 2] = (a * p / (w - 1) * 4095 + .5) / 4096; U[k * 2 + 1] = (b * p / (h - 1) * 511 + .5) / 512; }
  for (let a = 0, k = 0; a < A - 1; a++) for (let b = 0; b < B - 1; b++) { const s = a * B + b; X.set([s, s + B, s + 1, s + 1, s + B, s + B + 1], k); k += 6; }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(V, 3)); g.setAttribute("horno", new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(X, 1)); g.computeVertexNormals(); return g;
}
