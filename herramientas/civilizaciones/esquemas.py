#!/usr/bin/env python3
"""Esquemas dibujados por código para los archivos de civilización (sin IA): línea del tiempo.

Los datos vienen de ficha.json → "esquemas" (tipo "linea_tiempo"). El texto es texto real de SVG,
así que se lee, se traduce y se amplía sin perder nitidez.
"""
from html import escape

FUENTE = "Inter, Arial, sans-serif"
TIT = "Outfit, Inter, Arial, sans-serif"


def _tx(v, idioma):
    return v.get(idioma) or v.get("es") if isinstance(v, dict) else v


def linea_tiempo(d: dict, idioma: str = "es") -> str:
    """d: {"tramos": [{"desde", "hasta", "ancho"}], "periodos": [{"nombre", "desde", "hasta", "color", "corto"?}],
    "hitos": [{"ano", "texto", "arriba"}], "ticks": [años], "nota"}.  Años negativos = a. C.
    Los tramos permiten comprimir una época larga (con un corte «//») para que se lean las cortas."""
    W, X0 = 760, 30
    tramos, x = [], X0
    for t in d["tramos"]:
        tramos.append((t["desde"], t["hasta"], x, x + t["ancho"]))
        x += t["ancho"]
    X1 = x

    def px(a):
        for de, ha, xa, xb in tramos:
            if de <= a <= ha:
                return xa + (a - de) / (ha - de) * (xb - xa)
        return X0 if a < tramos[0][0] else X1

    arriba = [h for h in d["hitos"] if h["arriba"]]
    abajo = [h for h in d["hitos"] if not h["arriba"]]
    paso = 34
    Y = 96 + paso * len(arriba)           # eje
    H = Y + 70 + paso * len(abajo) + 40
    o = [f'<svg class="sm-svg" viewBox="0 0 {W} {H}" role="img" aria-label="{escape(_tx(d["titulo"], idioma))}" '
         f'xmlns="http://www.w3.org/2000/svg" style="border:0;background:#FBF8F1">',
         f'<rect width="{W}" height="{H}" fill="#FBF8F1"/>',
         f'<text x="{X0}" y="30" font-family="{TIT}" font-size="17" font-weight="700" fill="#1C1B19">{escape(_tx(d["titulo"], idioma))}</text>']
    # periodos
    for p in d["periodos"]:
        xa, xb = px(p["desde"]), px(p["hasta"])
        o.append(f'<rect x="{xa:.1f}" y="{Y - 30}" width="{xb - xa - 1:.1f}" height="26" rx="3" fill="{p["color"]}"/>')
        nombre = _tx(p["corto"] if ("corto" in p and (xb - xa) < 9 * len(_tx(p["nombre"], idioma))) else p["nombre"], idioma)
        if nombre and (xb - xa) > 7 * len(nombre):
            o.append(f'<text x="{(xa + xb) / 2:.1f}" y="{Y - 13}" font-family="{TIT}" font-size="12" font-weight="600" fill="#fff" '
                     f'text-anchor="middle">{escape(nombre)}</text>')
    # eje, cortes y marcas
    o.append(f'<line x1="{X0}" y1="{Y + 4}" x2="{X1}" y2="{Y + 4}" stroke="#1C1B19" stroke-width="2"/>')
    for de, ha, xa, xb in tramos[1:]:
        o.append(f'<g stroke="#FBF8F1" stroke-width="4"><line x1="{xa - 4}" y1="{Y - 34}" x2="{xa + 2}" y2="{Y + 10}"/></g>'
                 f'<g stroke="#1C1B19" stroke-width="1.4"><line x1="{xa - 7}" y1="{Y + 10}" x2="{xa - 1}" y2="{Y - 2}"/>'
                 f'<line x1="{xa - 1}" y1="{Y + 10}" x2="{xa + 5}" y2="{Y - 2}"/></g>')
    for a in d["ticks"]:
        xx = px(a)
        o.append(f'<line x1="{xx:.1f}" y1="{Y}" x2="{xx:.1f}" y2="{Y + 9}" stroke="#1C1B19"/>'
                 f'<text x="{xx:.1f}" y="{Y + 25}" font-family="{FUENTE}" font-size="11" fill="#6B655A" text-anchor="middle">'
                 f'{abs(a)}{" a. C." if a < 0 else ""}</text>')
    # hitos: escalonados para que no se pisen
    def hito(h, y, ancla):
        xx = px(h["ano"])
        txt = escape(_tx(h["texto"], idioma))
        anc = "start" if xx < X0 + 120 else "end" if xx > X1 - 120 else "middle"
        w = 6.3 * len(_tx(h["texto"], idioma)) + 8
        rx = xx - 4 if anc == "start" else xx - w + 4 if anc == "end" else xx - w / 2
        o.append(f'<line x1="{xx:.1f}" y1="{ancla}" x2="{xx:.1f}" y2="{y}" stroke="#B8862A" stroke-width="1.6"/>'
                 f'<circle cx="{xx:.1f}" cy="{y}" r="3.5" fill="#B8862A"/>'
                 f'<rect x="{rx:.1f}" y="{y - 21 if ancla > y else y + 6}" width="{w:.1f}" height="17" rx="3" fill="#FBF8F1"/>'
                 f'<text x="{xx:.1f}" y="{y - 8 if ancla > y else y + 19}" font-family="{FUENTE}" font-size="11.5" fill="#1C1B19" '
                 f'text-anchor="{anc}">{txt}</text>')
    for i, h in enumerate(sorted(arriba, key=lambda h: h["ano"])):
        hito(h, Y - 40 - paso * (len(arriba) - 1 - i) - 8, Y - 30)
    for i, h in enumerate(sorted(abajo, key=lambda h: h["ano"])):
        hito(h, Y + 44 + paso * i, Y + 30)
    if d.get("nota"):
        o.append(f'<text x="{X0}" y="{H - 14}" font-family="{FUENTE}" font-size="11" fill="#6B655A">{escape(_tx(d["nota"], idioma))}</text>')
    o.append("</svg>")
    return "".join(o)
