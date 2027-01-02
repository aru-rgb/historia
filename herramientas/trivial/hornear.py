"""Pasa a WebP lo que fotografía hornear.js: python3 hornear.py <carpeta con los PNG> <destino>"""
import sys, glob, os
import numpy as np
from PIL import Image
def tono(i):
  """La claridad de todo el tablero: aclara sombras y medios sin quemar lo que ya es claro y sin tocar la intensidad de los colores (Adrià, 2-1-2027: «la intensidad de colores estaba bien, pero necesito que se vea todo más claro»)"""
  a = np.asarray(i.convert('RGB'), float) / 255; l = np.maximum((a @ [.2126, .7152, .0722])[..., None], .002); n = .012 + .988 * l ** .66; a = a * (n / l)
  m = a.max(2, keepdims=True); a = n + (a - n) * np.where(m > 1, (1 - n) / np.maximum(m - n, 1e-4), 1).clip(0, 1) * .88
  a = a.clip(0, 1); a = np.where(a < .5, .5 * (a / .5) ** 1.75, 1 - .5 * ((1 - a) / .5) ** 1.22)  # contraste («es esta, necesito contraste»)
  r = Image.fromarray((a.clip(0, 1) * 255).round().astype('uint8'))
  if i.mode == 'RGBA': r.putalpha(i.getchannel('A'))
  return r
if sys.argv[1] == '--tono':  # para portada.js: --tono <foto> <destino.webp>
  tono(Image.open(sys.argv[2]).convert('RGB')).save(sys.argv[3], quality=84, method=6); sys.exit()
A, B = sys.argv[1:3]
g = lambda p: sorted(glob.glob(os.path.join(A, p)))
def web(i, n, q, **k): i.save(os.path.join(B, n + '.webp'), quality=q, method=6, **k)
for f in g('*.png'):
  n = os.path.basename(f)[:-4]; i = Image.open(f)
  if n in ('mesa', 'portada', 'pregunta'):
    i = tono(i.convert('RGB')); r = lambda d: i.resize((round(i.width / 1.5 / d), round(i.height / 1.5 / d)), Image.LANCZOS)  # -g: pantallas de mucha resolución; -m: móviles
    web(r(1), n, 80); web(r(2), n + '-m', 78)
    if n != 'pregunta': web(i, n + '-g', 76)
  elif n[:2] in ('f-', 't-'): web(tono(i.convert('RGBA')), n, 82, alpha_quality=90)
D = g('d-*.png')
if D:
  L = 230; C = 10; H = Image.new('RGBA', (L * C, L * -(-len(D) // C)))
  for k, f in enumerate(D): H.paste(Image.open(f).convert('RGBA').resize((L, L)), (k % C * L, k // C * L))
  web(tono(H), 'dado', 78, alpha_quality=85)
F = g('l-*.png')
if F:  # luz sobre negro: la transparencia sale del brillo; cada foto se funde con la que cierra el bucle
  X = [np.asarray(Image.open(f).convert('RGB').resize((128, 128), Image.LANCZOS), float) / 255 for f in F]; n = 12; H = Image.new('RGBA', (128 * n, 128))
  for k in range(n):
    a = X[k] if k >= 4 else X[k] * (k / 4) + X[k + 12] * (1 - k / 4); al = a.max(2, keepdims=True); c = np.where(al > .004, a / np.maximum(al, .004), 0)
    H.paste(Image.fromarray((np.concatenate([c, al], 2).clip(0, 1) * 255).astype('uint8'), 'RGBA'), (128 * k, 0))
  web(tono(H), 'fuego', 80, alpha_quality=90)
