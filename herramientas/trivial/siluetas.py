"""Contorno de cada emblema dorado, para darle grosor en el tablero 3D. Uso: python3 herramientas/trivial/siluetas.py → trivial/siluetas.json
   {emblema: [[contorno, hueco, hueco…], …]}: puntos planos x,y de -1 a 1, con la y hacia arriba. Necesita pillow, numpy y scikit-image."""
import json, pathlib
import numpy as np
from PIL import Image, ImageFilter
from skimage import measure
R = pathlib.Path(__file__).resolve().parents[2]; sal = {}
area = lambda c: .5 * float(np.sum(c[:-1, 0] * c[1:, 1] - c[1:, 0] * c[:-1, 1]))
for f in sorted((R / "trivial/emblemas").glob("*.webp")):
    a = np.asarray(Image.open(f).convert("RGBA").getchannel("A").resize((512, 512), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6)), float) / 255
    a = np.pad(a, 2); L = [c for c in measure.find_contours(a, .5) if abs(area(c)) > 90]
    fuera = [c for c in L if a[tuple(np.clip(np.round(c.mean(0)).astype(int), 0, 515))] >= 0 and area(c) * np.sign(area(max(L, key=lambda q: abs(area(q))))) > 0]
    dentro = [c for c in L if not any(c is x for x in fuera)]; g = []
    plano = lambda c: [round(float(v), 3) for p in measure.approximate_polygon(c, .9)[:-1] for v in ((p[1] - 2) / 256 - 1, 1 - (p[0] - 2) / 256)]
    for c in fuera: g.append([plano(c)] + [plano(d) for d in dentro if measure.points_in_poly(d[:1], c)[0]])
    sal[f.stem] = g
(R / "herramientas/trivial/mesa3d/siluetas.json").write_text(json.dumps(sal, separators=(",", ":")))
print({k: sum(len(c) // 2 for g in v for c in g) for k, v in sal.items()})
