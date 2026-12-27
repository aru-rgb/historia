"""Prepara las texturas y los cielos del monte a partir del paquete de npm aframe-enviropacks 0.10.0 (todo CC0).
Uso: cd package/asset && python3 texturas.py  (numpy y pillow)."""
from PIL import Image, ImageFilter
import numpy as np
import os
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../niveles/olimpo/')
def ab(f): return Image.open(f+'.jpg').convert('RGB')
def lin(i): a=np.asarray(i,np.float32)/255; return a**2.2
def gu(a,n,q=82): i=Image.fromarray(np.uint8(np.clip(a,0,1)**(1/2.2)*255+.5)); i.save(S+n+'.webp',quality=q,method=6)
def plano(a,s,k):  # quita manchas grandes de luz para que no se note la repetición
    b=np.stack([np.asarray(Image.fromarray(a[...,c]).resize((s,s),Image.BOX).resize(a.shape[1::-1],Image.BICUBIC)) for c in range(3)],-1); return a*(1-k+k*a.mean((0,1))/np.maximum(b,.01))
def desat(a,k): l=a@np.array([.3,.59,.11],np.float32); return a*(1-k)+l[...,None]*k
R=lambda i,n=1024:i.resize((n,n),Image.LANCZOS)
a=plano(lin(R(ab('rock_05_2k_jpg/rock_05_diff_2k'))),8,.6); a=desat(a,.62); a=a/a.mean((0,1))*np.array([.235,.222,.205]); gu(a,'roca')
a=plano(lin(R(ab('mossy_rock_2k_jpg/mossy_rock_diff_2k'))),8,.5); a=desat(a,.5); gu(a/a.mean()*.17,'liquen')
a=plano(lin(R(ab('aerial_grass_rock_2k_jpg/aerial_grass_rock_diff_2k'))),6,.35); a=desat(a,.35)*np.array([.8,1.,.9]); gu(a/a.mean()*.115,'hierba')
a=plano(lin(R(ab('forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k'))),8,.6); a=desat(a,.35); gu(a/a.mean()*.16,'tierra')
a=plano(lin(R(ab('sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k'))),8,.5); l=desat(a,.86); l=l/l.mean((0,1)); l=np.clip(l,0,1.7)**1.25; gu(l*np.array([.60,.565,.50]),'marmol')
def nor(f,n,k=1024):
    R(ab(f),k).save(S+n+'.webp',quality=86,method=6)
nor('rock_05_2k_jpg/rock_05_nor_2k','roca-n'); nor('sandstone_cracks_2k_jpg/sandstone_cracks_nor_2k','marmol-n'); nor('Snow003_2K-JPG/Snow003_2K_Normal','nieve-n',1024); nor('aerial_grass_rock_2k_jpg/aerial_grass_rock_nor_2k','hierba-n',1024)
Image.MAX_IMAGE_PIXELS=None
for f,n in (('winter_lake_01','cielo-dia'),('the_sky_is_on_fire','cielo-tarde')):
    i=ab('backstops/'+f); b=i.resize((720,360)); L=np.asarray(b.convert('L'),float)[:170]; y,x=np.unravel_index(L.argmax(),L.shape); print(n,'sol u',x/720,'elev',90-y/2)
    i.crop((0,0,8192,2276)).resize((4096,1138),Image.LANCZOS).save(S+n+'.webp',quality=84,method=6)
