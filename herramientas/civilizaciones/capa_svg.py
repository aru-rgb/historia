"""Capas de rótulos, identificaciones y anotaciones que la WEB pinta sobre las imágenes.

Reproduce en SVG la misma maquetación que anotar.py y generar.rotular() graban en
las imágenes de prueba, pero como texto real: se puede traducir, seleccionar,
leer con lector de pantalla y se ve nítido a cualquier tamaño. La imagen que
sirve la web es siempre la versión limpia, sin texto.

Cada lámina con rótulos lleva dos presentaciones y el CSS elige según el ancho al que se vea
(consulta de contenedor en construir_html.py):
- ancha (ampliada en ordenador): nombres con su línea, o rótulo bajo cada figura;
- estrecha (dentro del documento o en el móvil), donde esos textos no se podrían leer: números
  sobre la imagen con su lista debajo, o una fila de rótulos en HTML bajo la imagen.

Reglas para que ningún texto quede tapado, cortado o cruzado: las líneas se dibujan antes que los
textos y con halo claro; los bloques se ajustan para no salirse por arriba ni por abajo; un
elemento puede llevar su propio sitio con "en": [x, y] y "ancla", y saltos de línea con «\\n».
comprobar_rotulos.js lo verifica sobre el documento ya montado.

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
          "color_hipotetico": "#5E4630", "color_halo": "#F0D9B5"}


def anotaciones(datos: dict, w: int, h: int, idioma: str = "es") -> tuple[str, list[dict]]:
    """SVG (elementos sueltos) y lista de elementos {"nombre", "punto", "hipotetico"}, desde un JSON de anotar.py."""
    e = {**ESTILO, **datos.get("estilo", {})}
    px = round(w * e["tamano"])
    al = w * e["tamano"] * e["interlineado"]
    g, r, sep = max(1.0, w * e["grosor_linea"]), w * e["radio_punto"], w * e["separacion"]
    lineas_svg, textos, lista = [], [], []
    hay_hipo = False

    def linea(x1, y1, x2, y2, color, guion=""):
        c = f'x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}"'
        return (f'<line {c} stroke="{e["color_halo"]}" stroke-opacity=".7" stroke-width="{g * 2.6:.1f}"/>'
                f'<line {c} stroke="{color}" stroke-width="{g:.1f}"{guion}/>')

    for el in datos.get("elementos", []):
        if not el.get("punto"):
            continue
        nombre = tx(el["nombre"], idioma)
        hipo = bool(el.get("hipotetico"))
        hay_hipo |= hipo
        lista.append({"nombre": nombre, "punto": el["punto"], "hipotetico": hipo})
        corte = tx(el.get("corte"), idioma)          # reparto en líneas propio, solo para la lámina
        pxp, pyp = el["punto_linea"] if el.get("punto_linea") else el["punto"]
        pxp, pyp = pxp * w, pyp * h
        if el.get("en"):                             # sitio propio, centrado salvo que diga otra cosa
            xt, yc, ancla = el["en"][0] * w, el["en"][1] * h, el.get("ancla", "middle")
            lineas = corte.split("\n") if corte else [nombre]
        else:
            izq = el["lado"] == "izq"
            x0, x1 = (e["columna_izq"] if izq else e["columna_der"])
            ancho = (x1 - x0) * w
            if corte:
                lineas = corte.split("\n")
            else:
                lineas = _partir(nombre, px, ancho)
                while len(lineas) > 1 and ancho > w * 0.04:      # líneas equilibradas, como anotar.py
                    prueba = _partir(nombre, px, ancho - w * 0.004)
                    if len(prueba) > len(lineas):
                        break
                    ancho, lineas = ancho - w * 0.004, prueba
            yc = el["y"] * h
            ancla, xt = ("end", x1 * w) if izq else ("start", x0 * w)
        medio = al * len(lineas) / 2
        yc = min(max(yc, medio + h * 0.02), h * 0.98 - medio)     # nunca se sale por arriba ni por abajo
        y0 = yc - al * (len(lineas) - 1) / 2
        an = max(_ancho(l, px) for l in lineas)
        if ancla == "middle":                        # la línea sale del borde del texto más cercano al punto
            dentro = abs(pxp - xt) <= an / 2
            ax = min(max(pxp, xt - an / 2), xt + an / 2) if dentro else xt + (an / 2 + sep) * (1 if pxp > xt else -1)
            ay = yc + (medio + sep * 0.4) * (1 if pyp > yc else -1) if dentro else yc
        else:
            ax, ay = (xt + sep if ancla == "end" else xt - sep), yc
        col_t = e["color_hipotetico"] if hipo else e["color_texto"]
        guion = f' stroke-dasharray="{w * 0.006:.1f} {w * 0.004:.1f}"' if hipo else ""
        lineas_svg.append(linea(ax, ay, pxp, pyp, col_t if hipo else e["color_linea"], guion)
                          + f'<circle cx="{pxp:.1f}" cy="{pyp:.1f}" r="{r:.1f}" fill="{e["color_punto"]}" stroke="{e["color_linea"]}" stroke-width="{g:.1f}"/>')
        tspans = "".join(f'<tspan x="{xt:.1f}" y="{y0 + i * al:.1f}">{escape(l)}</tspan>' for i, l in enumerate(lineas))
        textos.append(f'<text class="ia-r" text-anchor="{ancla}" dominant-baseline="central" fill="{col_t}" font-size="{px}">{tspans}</text>')
    for m in datos.get("medidas", []):
        if not (m.get("de") and m.get("a")):
            continue
        (ax_, ay_), (bx_, by_) = m["de"], m["a"]
        lineas_svg.append(linea(ax_ * w, ay_ * h, bx_ * w, by_ * h, e["color_linea"]))
        textos.append(f'<text class="ia-r" x="{(ax_ + bx_) / 2 * w:.1f}" y="{(ay_ + by_) / 2 * h:.1f}" text-anchor="middle" '
                      f'dominant-baseline="central" font-size="{px}" fill="{e["color_texto"]}" paint-order="stroke" stroke="#E9C8A1" '
                      f'stroke-width="{px * 0.35:.1f}">{escape(tx(m["texto"], idioma))}</text>')
    if hay_hipo:
        yl = h * 0.965
        guion = f' stroke-dasharray="{w * 0.006:.1f} {w * 0.004:.1f}"'
        lineas_svg.append(linea(w * 0.025, yl, w * 0.055, yl, e["color_hipotetico"], guion))
        textos.append(f'<text class="ia-r" x="{w * 0.062:.1f}" y="{yl:.1f}" dominant-baseline="central" font-size="{px}" '
                      f'fill="{e["color_hipotetico"]}">{escape(tx(LEYENDA_HIPOTETICO, idioma))}</text>')
    return "".join(lineas_svg + textos), lista


def rejilla(rotulos: list, perfil_cfg: dict, w: int, h: int, idioma: str = "es", centros: list | None = None) -> tuple[str, list[dict], int]:
    """Rótulos bajo cada figura de una lámina en rejilla. centros: posición horizontal real de cada figura (0–1).
    Devuelve el SVG, la lista {"nombre", "detalle"} y el número de filas."""
    rej, e = perfil_cfg["rejilla"], perfil_cfg["etiquetas"]
    cols = len(rotulos) if rej.get("columnas") == "auto" else rej["columnas"]
    dos = bool(e.get("dos_lineas"))
    px = max(10, round(w * (max(e["tamano"], 0.0145) if dos else e["tamano"])))
    partes, lista = [], []
    for k, rot in enumerate(rotulos):
        texto = tx(rot, idioma)
        fila, col = divmod(k, cols)
        x = (centros[k] if centros else (col + 0.5) / cols) * w
        y = e["y_filas"][fila] * h
        lineas = texto.split(" · ", 1) if (dos and " · " in texto) else [texto]
        lista.append({"nombre": lineas[0], "detalle": lineas[1] if len(lineas) > 1 else ""})
        for n, l in enumerate(lineas):
            t = l.upper() if (e.get("mayusculas", True) and n == 0) else l
            size = px if n == 0 else round(px * 0.84)
            esp = f' letter-spacing="{px * e.get("espaciado", 0.12):.1f}"' if n == 0 else ""
            partes.append(f'<text class="ia-r" x="{x:.1f}" y="{y + n * px * 1.3:.1f}" text-anchor="middle" dominant-baseline="central" '
                          f'font-size="{size}" font-weight="500"{esp} fill="#4A3524">{escape(t)}</text>')
    return "".join(partes), lista, -(-len(rotulos) // cols)
