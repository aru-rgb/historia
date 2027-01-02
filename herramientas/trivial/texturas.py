"""Hace herramientas/trivial/mesa3d/texturas/. Necesita, ya descargados, los paquetes de npm fitout-assets (Poly Haven) y aframe-enviropacks (ambientCG y Poly Haven); T y A dicen dónde están. Uso, desde la raíz: python3 herramientas/trivial/texturas.py"""
import numpy as np, os
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
T='/tmp/as/tx/';A='/tmp/as/x-aframe-enviropacks/package/asset/';O='./herramientas/trivial/mesa3d/texturas/';os.makedirs(O,exist_ok=True)
rng=np.random.default_rng(7)
def ruido(n,esc):  # ruido suave que casa en los bordes
  f=np.fft.fft2(rng.standard_normal((n,n)));k=np.hypot(np.fft.fftfreq(n)[:,None],np.fft.fftfreq(n)[None])*n
  r=np.fft.ifft2(f*np.exp(-(k/esc)**2)).real;return r/r.std()
def fbm(n,e,oct=6): return sum(ruido(n,e*2**i)*.55**i for i in range(oct))
n=1024
def alabea(a,dx,dy):
  y,x=np.mgrid[0:n,0:n];return map_coordinates(a,[(y+dy)%n,(x+dx)%n],order=1,mode='wrap')
# mármol: nubes de fondo y vetas finas de grosor variable, rotas por ruido
dx,dy=fbm(n,3)*46,fbm(n,3)*46
v=np.zeros((n,n))
for e,g,f in ((2.2,.022,1),(4.5,.018,.6),(9,.02,.32)):
  c=alabea(ruido(n,e),dx,dy);gr=g*(1+.9*np.tanh(ruido(n,4)));v=np.maximum(v,f*np.exp(-np.abs(c)/np.clip(gr,.006,1))*np.clip(.55+.5*ruido(n,5),0,1))
nub=alabea(fbm(n,2.5),dx,dy);nub=nub/nub.std()
g=.74+.07*nub+.018*fbm(n,60,3)
m=np.clip(g+.34*v,0,1)   # vetas claras
Image.fromarray((m*255).astype('uint8')).convert('RGB').save(O+'piedra.webp',quality=84)
# huella de uso: roughness con arañazos finos y roces
met=np.asarray(Image.open(A+'Metal035_2K-JPG/Metal035_2K_Roughness.jpg').convert('L').resize((512,512)),float);met=(met-met.mean())/met.std()
n=512;r=.62+.03*met+.028*fbm(n,6,4)
S=Image.new('L',(1024,1024));from PIL import ImageDraw;d=ImageDraw.Draw(S)
for i in range(260):
  x,y=rng.random(2)*1024;a=rng.random()*6.28;l=20+rng.random()**3*260;d.line([x,y,x+l*np.cos(a),y+l*np.sin(a)],fill=int(60+rng.random()*150),width=1)
ar=np.asarray(S.resize((512,512),Image.LANCZOS),float)/255
r=np.clip(r+.35*ar,0,1);Image.fromarray((r*255).astype('uint8')).convert('RGB').save(O+'uso.webp',quality=80)
# cuero, nogal y latón (fotografías)
def g2(f,o,s=512,q=82): Image.open(f).convert('RGB').resize((s,s),Image.LANCZOS).save(O+o,quality=q)
g2(T+'fabric.leather-nor.png','cuero-n.webp');g2(T+'wall.walnut-col.png','nogal.webp');
c=np.asarray(Image.open(T+'fabric.leather-col.png').convert('L'),float);c=np.clip(c/c.mean()*.72,0,1);Image.fromarray((c*255).astype('uint8')).convert('RGB').save(O+'cuero.webp',quality=82)
# luz: HDRI reducido a 512 x 256
import cv2
for k in ('large_corridor_1k','colorful_studio_1k'):
  h=cv2.imread(A+f'hdris/{k}.hdr',cv2.IMREAD_UNCHANGED);h=cv2.resize(h,(512,256),interpolation=cv2.INTER_AREA);print(k,h.mean(),h.max());cv2.imwrite(f'/tmp/as/{k}.hdr',h)
os.system(f'cp /tmp/as/large_corridor_1k.hdr {O}luz.hdr; ls -la {O}')
# relieve de la intemperie, para las columnas
g2(A+'sandstone_cracks_2k_jpg/sandstone_cracks_nor_2k.jpg','roca-n.webp',512,80)
# cielo: el trozo de mar y atardecer de «The Sky Is On Fire» (Poly Haven), más oscuro y azul arriba, para que se lean los textos
k=8192/1400;c=np.asarray(Image.open(A+'backstops/the_sky_is_on_fire.jpg').convert('RGB').crop((int(672*k),int(112*k),int(1158*k),int(386*k))).resize((2048,1152),Image.LANCZOS),float)/255
h=np.linspace(0,1,1152)[:,None,None];l=c.mean(2,keepdims=True)**1.35*(.3+.7*np.clip((h-.12)/.62,0,1))
# virado: de azul noche a cobre y oro según la luz, mezclado con el color de la foto
P=np.array([[10,15,36],[30,40,78],[84,76,112],[176,118,98],[240,176,104],[255,222,160]])/255;X=[0,.18,.36,.52,.7,.95]
v=np.concatenate([np.interp(l,X,P[:,k]) for k in range(3)],2);c=v*.9+l*c*.1
fin=np.clip((h-.93)/.07,0,1);c=c*(1-fin)+np.array([18,16,32])/255*fin
Image.fromarray((np.clip(c,0,1)*255).astype('uint8')).save(O+'cielo.webp',quality=82)
