# Águila y ancla en relieve dorado, a partir de los dibujos propios de dibujo.js. Deja /tmp/aguila-r.png y /tmp/ancla-r.png; se recortan y se guardan a 256 px en trivial/emblemas/.
# Uso, desde la raíz del repositorio: python3 herramientas/trivial/relieve.py (necesita pillow, numpy, scipy y playwright)
import subprocess,numpy as np
from PIL import Image
from scipy import ndimage as N
subprocess.run(["node","-e",r'''const fs=require("fs");global.window={Trivial:{CATEGORIAS:[],CASILLAS:{}}};eval(fs.readFileSync("./trivial/dibujo.js","utf8"));const F=window.Trivial.Dibujo.FICHA;
require("playwright").chromium.launch().then(async b=>{const p=await b.newPage({viewport:{width:1024,height:1024}});for(const k of["aguila","ancla"]){await p.setContent(`<style>body{margin:0;background:#000;color:#fff}.h{stroke:#777}</style><svg width=1024 height=1024 viewBox="-1 -1 26 26">${F[k].d}</svg>`);await p.screenshot({path:`/tmp/${k}.png`})}await b.close()})'''],check=True)
pal=np.array([[70,38,8],[140,85,22],[196,134,44],[232,178,76],[255,232,160]],float)
for k in("aguila","ancla"):
  g=np.asarray(Image.open(f"/tmp/{k}.png").convert("L"),float)/255
  m=N.gaussian_filter((g>.25).astype(float),1.2); d=np.minimum(N.distance_transform_edt(m>.5),46)
  h=np.sqrt(np.maximum(0,1-(1-d/46)**2))*46; h-=N.gaussian_filter(((g<.8)&(g>.25)&(N.binary_erosion(g>.25,iterations=10))).astype(float),2)*14
  rng=np.random.default_rng(3); h=N.gaussian_filter(h,3)+N.gaussian_filter(rng.normal(size=g.shape),5)*2.5
  gy,gx=np.gradient(h); n=np.dstack([-gx,-gy,np.full(g.shape,.9)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
  l=np.array([-.5,-.65,.57]); L=(n@l).clip(0,1); R=(2*L*n[...,2]-l[2]).clip(0,1)**14
  t=(.12+.72*L+.3*R).clip(0,1)*4; i=t.astype(int).clip(0,3); f=(t-i)[...,None]; c=pal[i]*(1-f)+pal[i+1]*f
  Image.fromarray(np.dstack([c,m*255]).astype('uint8'),'RGBA').save(f"/tmp/{k}-r.png")
