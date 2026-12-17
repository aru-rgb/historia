"""Capas de rótulos, identificaciones y anotaciones que la WEB pinta sobre las imágenes.

Reproduce en SVG la misma maquetación que anotar.py y generar.rotular() graban en
las imágenes de prueba, pero como texto real: se puede traducir, seleccionar,
leer con lector de pantalla y se ve nítido a cualquier tamaño. La imagen que
sirve la web es siempre la versión limpia, sin texto.

Los textos aceptan una cadena o un diccionario por idioma ({"es": …, "en": …});
si falta el idioma pedido se usa el español.
"""
from functools import lru_cache
from html import escape
from pathlib import Path

from PIL import ImageFont

RAIZ = Path(__file__).resolve().parents[2]
FUENTE = RAIZ / "herramientas" / "imagenes" / "fuentes" / "Outfit.ttf"

LEYENDA_HIPOTETICO = {"es": "Línea discontinua: reconstrucción hipotética", "en": "Dashed line: hypothetical reconstruction",
                      "ca": "Línia discontínua: reconstrucció hipotètica", "fr": "Trait discontinu : reconstitution hypothétique"}


def tx(v, idioma: str) -> str:
    if isinstance(v, dict):
        return v.get(idioma) or v.get("es") or next(iter(v.values()), "")
    return v or ""


@lru_cache(maxsize=32)
def _fuente(px: int):
    f = ImageFont.truetype(str(FUENTE), max(6, px))
    try:
        f.set_variation_by_name("Medium")
    except Exception:
        pass
    return f


def _ancho(texto: str, px: int) -> float:
    return _fuente(px).getlength(texto)


def _partir(texto: str, px: int, ancho: float) -> list[str]:
    lineas, actual = [], ""
    for p in texto.split():
        prueba = (actual + " " + p).strip()
        if _ancho(prueba, px) <= ancho or not actual:
            actual = prueba
        else:
            lineas.append(actual)
            actual = p
    return lineas + ([actual] if actual else [])


ESTILO = {"tamano": 0.0185, "interlineado": 1.18, "color_texto": "#3E2C1E", "color_linea": "#3E2C1E",
          "grosor_linea": 0.0016, "radio_punto": 0.0042, "color_punto": "#F4E6CC",
          "columna_izq": [0.03, 0.19], "columna_der": [0.80, 0.97], "separacion": 0.008,
          "color_hipotetico": "#7A6048"}


def anotaciones(datos: dict, w: int, h: int, idioma: str = "es") -> tuple[str, list[str]]:
    """SVG (elementos sueltos) y lista de identificaciones, desde un JSON de anotar.py."""
    e = {**ESTILO, **datos.get("estilo", {})}
    px = round(w * e["tamano"])
    al = w * e["tamano"] * e["interlineado"]
    g, r, sep = max(1.0, w * e["grosor_linea"]), w * e["radio_punto"], w * e["separacion"]
    partes, lista = [], []
    hay_hipo = False
    for el in datos.get("elementos", []):
        if not el.get("punto"):
            continue
        nombre = tx(el["nombre"], idioma)
        lista.append(nombre)
        izq = el["lado"] == "izq"
        x0, x1 = (e["columna_izq"] if izq else e["columna_der"])
        ancho = (x1 - x0) * w
        lineas = _partir(nombre, px, ancho)
        while len(lineas) > 1 and ancho > w * 0.04:      # líneas equilibradas, como anotar.py
            prueba = _partir(nombre, px, ancho - w * 0.004)
            if len(prueba) > len(lineas):
                break
            ancho, lineas = ancho - w * 0.004, prueba
        yc = el["y"] * h
        y0 = yc - al * (len(lineas) - 1) / 2
        hipo = bool(el.get("hipotetico"))
        hay_hipo |= hipo
        col_t = e["color_hipotetico"] if hipo else e["color_texto"]
        ancla, xt = ("end", x1 * w) if izq else ("start", x0 * w)
        tspans = "".join(f'<tspan x="{xt:.1f}" y="{y0 + i * al:.1f}">{escape(l)}</tspan>' for i, l in enumerate(lineas))
        partes.append(f'<text class="ia-r" text-anchor="{ancla}" dominant-baseline="central" fill="{col_t}" '
                      f'font-size="{px}">{tspans}</text>')
        ax = x1 * w + sep if izq else x0 * w - sep
        pxp, pyp = el["punto"][0] * w, el["punto"][1] * h
        guion = f' stroke-dasharray="{w * 0.006:.1f} {w * 0.004:.1f}"' if hipo else ""
        partes.append(f'<line x1="{ax:.1f}" y1="{yc:.1f}" x2="{pxp:.1f}" y2="{pyp:.1f}" stroke="{col_t if hipo else e["color_linea"]}" '
                      f'stroke-opacity=".92" stroke-width="{g:.1f}"{guion}/>')
        partes.append(f'<circle cx="{pxp:.1f}" cy="{pyp:.1f}" r="{r:.1f}" fill="{e["color_punto"]}" stroke="{e["color_linea"]}" stroke-width="{g:.1f}"/>')
    for m in datos.get("medidas", []):
        if not (m.get("de") and m.get("a")):
            continue
        (ax_, ay_), (bx_, by_) = m["de"], m["a"]
        partes.append(f'<line x1="{ax_ * w:.1f}" y1="{ay_ * h:.1f}" x2="{bx_ * w:.1f}" y2="{by_ * h:.1f}" stroke="{e["color_linea"]}" stroke-width="{g:.1f}"/>')
        partes.append(f'<text class="ia-r" x="{(ax_ + bx_) / 2 * w:.1f}" y="{(ay_ + by_) / 2 * h:.1f}" text-anchor="middle" '
                      f'dominant-baseline="central" font-size="{px}" fill="{e["color_texto"]}" paint-order="stroke" stroke="#E9C8A1" '
                      f'stroke-width="{px * 0.35:.1f}">{escape(tx(m["texto"], idioma))}</text>')
    if hay_hipo:
        yl = h * 0.975
        partes.append(f'<line x1="{w * 0.025:.1f}" y1="{yl:.1f}" x2="{w * 0.055:.1f}" y2="{yl:.1f}" stroke="{e["color_hipotetico"]}" '
                      f'stroke-width="{g:.1f}" stroke-dasharray="{w * 0.006:.1f} {w * 0.004:.1f}"/>')
        partes.append(f'<text class="ia-r" x="{w * 0.062:.1f}" y="{yl:.1f}" dominant-baseline="central" font-size="{px}" '
                      f'fill="{e["color_hipotetico"]}">{escape(tx(LEYENDA_HIPOTETICO, idioma))}</text>')
    return "".join(partes), lista


def rejilla(rotulos: list, perfil_cfg: dict, w: int, h: int, idioma: str = "es") -> tuple[str, list[str]]:
    """Rótulos bajo cada figura de una lámina en rejilla (como generar.rotular())."""
    rej, e = perfil_cfg["rejilla"], perfil_cfg["etiquetas"]
    cols = len(rotulos) if rej.get("columnas") == "auto" else rej["columnas"]
    px = max(10, round(w * e["tamano"]))
    partes, lista = [], []
    for k, rot in enumerate(rotulos):
        texto = tx(rot, idioma)
        lista.append(texto.replace(" · ", ": ", 1))
        fila, col = divmod(k, cols)
        x = (col + 0.5) * w / cols
        y = e["y_filas"][fila] * h
        lineas = texto.split(" · ", 1) if (e.get("dos_lineas") and " · " in texto) else [texto]
        for n, l in enumerate(lineas):
            t = l.upper() if (e.get("mayusculas", True) and n == 0) else l
            size = px if n == 0 else round(px * 0.82)
            esp = f' letter-spacing="{px * e.get("espaciado", 0.12):.1f}"' if n == 0 else ""
            peso = ' font-weight="500"' if n == 0 else ' font-weight="400"'
            partes.append(f'<text class="ia-r" x="{x:.1f}" y="{y + n * px * 1.25:.1f}" text-anchor="middle" dominant-baseline="central" '
                          f'font-size="{size}"{peso}{esp} fill="{e["color"]}">{escape(t)}</text>')
    return "".join(partes), lista
