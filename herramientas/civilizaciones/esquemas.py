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


def _flecha(x1, y1, x2, y2, color, curva=0.18, discontinua=False):
    """Flecha curva de (x1,y1) a (x2,y2), con halo blanco y punta."""
    import math
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    dx, dy = x2 - x1, y2 - y1
    cx, cy = mx - dy * curva, my + dx * curva
    ang = math.atan2(y2 - cy, x2 - cx)
    L = 17
    bx, by = x2 - L * math.cos(ang), y2 - L * math.sin(ang)
    p1 = (bx + 9 * math.sin(ang), by - 9 * math.cos(ang))
    p2 = (bx - 9 * math.sin(ang), by + 9 * math.cos(ang))
    d = f"M{x1:.1f} {y1:.1f} Q{cx:.1f} {cy:.1f} {bx:.1f} {by:.1f}"
    das = ' stroke-dasharray="10 7"' if discontinua else ""
    return (f'<path d="{d}" fill="none" stroke="#fff" stroke-width="9.5" stroke-linecap="round" opacity=".85"{das}/>'
            f'<path d="{d}" fill="none" stroke="{color}" stroke-width="5.5" stroke-linecap="round"{das}/>'
            f'<path d="M{x2:.1f} {y2:.1f} L{p1[0]:.1f} {p1[1]:.1f} L{p2[0]:.1f} {p2[1]:.1f}Z" fill="{color}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>')


def mapa_etapa(d: dict, base_svg: str, idioma: str = "es") -> str:
    """Mapa de una etapa sobre el relieve base de la civilización (mismo encuadre y estilo que el mapa de situación).
    d: {"titulo", "subtitulo", "regiones": [{"nombre", "puntos", "color", "etiqueta": [x, y], "discontinua"?}],
        "ciudades": [{"n", "x", "y", "tipo": "capital"|"gran"|"ciudad", "lado": "izq"|"der", "nota"?}],
        "flechas": [{"de", "a", "color", "texto", "en": [x, y], "curva"?, "discontinua"?}],
        "batallas": [{"x", "y", "texto", "sub"?}], "lineas": [{"puntos", "color", "texto", "en"}], "leyenda": [...]}"""
    t = lambda v: escape(_tx(v, idioma))
    o = [base_svg.replace("@@ARIA@@", t(d["titulo"]))]
    for r in d.get("regiones", []):
        pts = " ".join(f"{x} {y}" for x, y in r["puntos"])
        das = ' stroke-dasharray="9 6"' if r.get("discontinua") else ""
        o.append(f'<path d="M{pts}Z" fill="{r["color"]}" fill-opacity="0.16" stroke="#fff" stroke-width="4.5" stroke-opacity=".55" stroke-linejoin="round"/>'
                 f'<path d="M{pts}Z" fill="none" stroke="{r["color"]}" stroke-width="2.2" stroke-linejoin="round"{das}/>')
        if r.get("etiqueta"):
            x, y = r["etiqueta"]
            o.append(f'<text x="{x}" y="{y}" text-anchor="middle" class="m-reg" fill="{r["color"]}" style="font-size:16px">{t(r["nombre"])}</text>')
    for l in d.get("lineas", []):
        pts = " L".join(f"{x} {y}" for x, y in l["puntos"])
        o.append(f'<path d="M{pts}" fill="none" stroke="#fff" stroke-width="8" opacity=".8"/>'
                 f'<path d="M{pts}" fill="none" stroke="{l["color"]}" stroke-width="4.5" stroke-dasharray="3 5" stroke-linecap="round"/>')
        if l.get("texto"):
            x, y = l["en"]
            o.append(f'<text x="{x}" y="{y}" class="m-arr" fill="{l["color"]}" text-anchor="{l.get("ancla", "start")}">{t(l["texto"])}</text>')
    for f in d.get("flechas", []):
        o.append(_flecha(*f["de"], *f["a"], f["color"], f.get("curva", 0.18), f.get("discontinua", False)))
        if f.get("texto"):
            x, y = f["en"]
            lineas = _tx(f["texto"], idioma).split("\n")
            o.append(f'<text x="{x}" y="{y}" class="m-arr" fill="{f["color"]}" text-anchor="{f.get("ancla", "start")}">'
                     + "".join(f'<tspan x="{x}" dy="{0 if i == 0 else 19}">{escape(li)}</tspan>' for i, li in enumerate(lineas)) + "</text>")
    for b in d.get("batallas", []):
        o.append(f'<g transform="translate({b["x"]} {b["y"]})"><circle r="13" fill="#fff" stroke="#1C1B19" stroke-width="1.6"/>'
                 f'<path d="M-7 -7 L7 7 M7 -7 L-7 7" stroke="#B3261E" stroke-width="2.6" stroke-linecap="round"/></g>'
                 f'<text x="{b["x"] + 17}" y="{b["y"] + 5}" class="m-bat">{t(b["texto"])}</text>'
                 + (f'<text x="{b["x"] + 17}" y="{b["y"] + 23}" class="m-sub">{t(b["sub"])}</text>' if b.get("sub") else ""))
    for c in d.get("ciudades", []):
        x, y = c["x"], c["y"]
        if c.get("tipo") in ("capital", "gran"):
            fill = "#B3261E" if c["tipo"] == "capital" else "#1C1B19"
            o.append(f'<rect x="{x - 6}" y="{y - 6}" width="12" height="12" fill="{fill}" stroke="#fff" stroke-width="2" transform="rotate(45 {x} {y})"/>')
            cls = "m-cap"
        else:
            o.append(f'<circle cx="{x}" cy="{y}" r="4.6" fill="#fff" stroke="#1C1B19" stroke-width="2"/>')
            cls = "m-city"
        izq = c.get("lado") == "izq"
        tx_, an = (x - 10, "end") if izq else (x + 10, "start")
        o.append(f'<text x="{tx_}" y="{y + 5}" text-anchor="{an}" class="{cls}">{t(c["n"])}</text>')
        if c.get("nota"):
            o.append(f'<text x="{tx_}" y="{y + 22}" text-anchor="{an}" class="m-sub">{t(c["nota"])}</text>')
    # leyenda
    ley = d.get("leyenda", [])
    if ley:
        h = 34 + 25 * len(ley)
        g = [f'<g transform="translate(746 70)"><rect width="240" height="{h}" fill="#FBF8F1" stroke="#B8913A" stroke-width="1.2" opacity=".95" rx="3"/>'
             f'<text x="12" y="23" class="m-legt">{t({"es": "LEYENDA", "en": "KEY", "ca": "LLEGENDA", "fr": "LÉGENDE"})}</text>']
        for i, e in enumerate(ley):
            y = 40 + 25 * i
            k, col = e["tipo"], e.get("color", "#1C1B19")
            if k == "region":
                g.append(f'<rect x="12" y="{y}" width="22" height="12" fill="{col}" fill-opacity=".25" stroke="{col}" stroke-width="1.8"/>')
            elif k == "flecha":
                g.append(f'<path d="M12 {y + 6} h16" stroke="{col}" stroke-width="4"/><path d="M27 {y + 1} L35 {y + 6} L27 {y + 11}Z" fill="{col}"/>')
            elif k == "linea":
                g.append(f'<path d="M12 {y + 6} h22" stroke="{col}" stroke-width="4" stroke-dasharray="3 4"/>')
            elif k == "batalla":
                g.append(f'<g transform="translate(23 {y + 6}) scale(.62)"><circle r="13" fill="#fff" stroke="#1C1B19" stroke-width="2"/>'
                         f'<path d="M-7 -7 L7 7 M7 -7 L-7 7" stroke="#B3261E" stroke-width="3"/></g>')
            elif k == "capital":
                g.append(f'<rect x="18" y="{y + 1}" width="10" height="10" fill="#B3261E" transform="rotate(45 23 {y + 6})"/>')
            elif k == "gran":
                g.append(f'<rect x="18" y="{y + 1}" width="10" height="10" fill="#1C1B19" transform="rotate(45 23 {y + 6})"/>')
            else:
                g.append(f'<circle cx="23" cy="{y + 6}" r="4.4" fill="#fff" stroke="#1C1B19" stroke-width="2"/>')
            g.append(f'<text x="46" y="{y + 11}" class="m-leg">{t(e["texto"])}</text>')
        o.append("".join(g) + "</g>")
    tw = max(len(_tx(d["titulo"], idioma)) * 12.5, len(_tx(d.get("subtitulo", ""), idioma)) * 8.2) + 40
    o.append(f'<g transform="translate(14 14)"><rect width="{tw:.0f}" height="64" fill="#FBF8F1" stroke="#B8913A" stroke-width="1.4" opacity=".95" rx="3"/>'
             f'<text x="18" y="31" class="m-tit">{t(d["titulo"])}</text><text x="18" y="52" class="m-subt">{t(d.get("subtitulo", ""))}</text></g>'
             f'<rect x="1" y="1" width="998" height="914" fill="none" stroke="#B8913A" stroke-width="2"/></svg>')
    return "".join(o)


def organigrama(d: dict, idioma: str = "es") -> str:
    """Organigrama por niveles. d: {"titulo", "niveles": [[{"id", "titulo", "texto", "padre"?, "color"?}, ...], ...], "nota"}.
    Cada fila es un nivel de mando; las líneas unen cada caja con su «padre» de la fila de arriba."""
    W = 760
    filas = d["niveles"]
    BH, GY, Y0 = 62, 46, 58
    H = Y0 + len(filas) * (BH + GY) + 20
    pos = {}
    o = [f'<svg class="sm-svg" viewBox="0 0 {W} {H}" role="img" aria-label="{escape(_tx(d["titulo"], idioma))}" '
         f'xmlns="http://www.w3.org/2000/svg" style="border:0;background:#FBF8F1"><rect width="{W}" height="{H}" fill="#FBF8F1"/>',
         f'<text x="24" y="32" font-family="{TIT}" font-size="17" font-weight="700" fill="#1C1B19">{escape(_tx(d["titulo"], idioma))}</text>']
    for i, fila in enumerate(filas):
        n = len(fila)
        bw = min(220, (W - 48 - 16 * (n - 1)) / n)
        x0 = (W - (n * bw + 16 * (n - 1))) / 2
        y = Y0 + i * (BH + GY)
        for j, c in enumerate(fila):
            x = x0 + j * (bw + 16)
            pos[c["id"]] = (x + bw / 2, y, y + BH)
            if c.get("padre"):
                px, _, pyb = pos[c["padre"]]
                my = y - GY / 2
                o.append(f'<path d="M{px:.1f} {pyb} V{my:.1f} H{x + bw / 2:.1f} V{y}" fill="none" stroke="#8A7A62" stroke-width="1.6"/>')
            col = c.get("color", "#B8862A")
            o.append(f'<rect x="{x:.1f}" y="{y}" width="{bw:.1f}" height="{BH}" rx="6" fill="#fff" stroke="{col}" stroke-width="2"/>'
                     f'<rect x="{x:.1f}" y="{y}" width="6" height="{BH}" rx="3" fill="{col}"/>'
                     f'<text x="{x + bw / 2 + 3:.1f}" y="{y + 25}" font-family="{TIT}" font-size="14" font-weight="700" fill="#1C1B19" text-anchor="middle">{escape(_tx(c["titulo"], idioma))}</text>')
            lineas = _tx(c.get("texto", ""), idioma).split("\n")
            for k, li in enumerate(lineas):
                o.append(f'<text x="{x + bw / 2 + 3:.1f}" y="{y + 42 + 13 * k}" font-family="{FUENTE}" font-size="11" fill="#5B564C" text-anchor="middle">{escape(li)}</text>')
    if d.get("nota"):
        o.append(f'<text x="24" y="{H - 10}" font-family="{FUENTE}" font-size="11" fill="#6B655A">{escape(_tx(d["nota"], idioma))}</text>')
    o.append("</svg>")
    return "".join(o)


def fases(d: dict, idioma: str = "es") -> str:
    """Lámina de fases: varios paneles con el mismo recorte del relieve y lo que cambia en cada fase.
    d: {"titulo", "imagen", "img_w", "img_h", "recorte": [x0, y0, x1, y1] (coordenadas del mapa base), "columnas",
        "ciudades": {nombre: [x, y]}, "fases": [{"titulo", "texto", "ciudades": [...], "regiones": [...], "lineas": [...],
        "flechas": [...], "marcas": [{"x", "y", "tipo": "batalla"|"estela", "texto"}]}], "leyenda": str}"""
    t = lambda v: escape(_tx(v, idioma))
    x0, y0, x1, y1 = d["recorte"]
    cols = d.get("columnas", 2)
    W, M, G = 760, 14, 14
    pw = (W - 2 * M - G * (cols - 1)) / cols
    s = pw / (x1 - x0)
    ph = (y1 - y0) * s
    cap = 58
    filas = -(-len(d["fases"]) // cols)
    H = 46 + filas * (ph + cap + 34) + 26
    o = [f'<svg class="sm-svg" viewBox="0 0 {W} {H:.0f}" role="img" aria-label="{t(d["titulo"])}" xmlns="http://www.w3.org/2000/svg" '
         f'style="border:0;background:#FBF8F1"><rect width="{W}" height="{H:.0f}" fill="#FBF8F1"/>'
         f'<text x="{M}" y="30" font-family="{TIT}" font-size="17" font-weight="700" fill="#1C1B19">{t(d["titulo"])}</text>']
    for i, f in enumerate(d["fases"]):
        c, r = i % cols, i // cols
        X = M + c * (pw + G)
        Y = 46 + r * (ph + cap + 34)
        P = lambda x, y: (X + (x - x0) * s, Y + 28 + (y - y0) * s)
        cid = f"fc{i}"
        o.append(f'<text x="{X}" y="{Y + 18}" font-family="{TIT}" font-size="14" font-weight="700" fill="#8A3FC9">{i + 1}. {t(f["titulo"])}</text>')
        o.append(f'<defs><clipPath id="{cid}"><rect x="{X}" y="{Y + 28}" width="{pw:.1f}" height="{ph:.1f}" rx="4"/></clipPath></defs>'
                 f'<g clip-path="url(#{cid})"><image href="{d["imagen"]}" x="{X - x0 * s:.1f}" y="{Y + 28 - y0 * s:.1f}" '
                 f'width="{d["img_w"] * s:.1f}" height="{d["img_h"] * s:.1f}" preserveAspectRatio="none"/>')
        for rg in f.get("regiones", []):
            pts = " ".join("%.1f %.1f" % P(*p) for p in rg["puntos"])
            o.append(f'<path d="M{pts}Z" fill="{rg["color"]}" fill-opacity=".28" stroke="{rg["color"]}" stroke-width="2"/>')
        for ln in f.get("lineas", []):
            pts = " L".join("%.1f %.1f" % P(*p) for p in ln["puntos"])
            das = ' stroke-dasharray="6 4"' if ln.get("discontinua") else ""
            o.append(f'<path d="M{pts}" fill="none" stroke="#fff" stroke-width="6" opacity=".8"/><path d="M{pts}" fill="none" stroke="{ln["color"]}" stroke-width="3"{das}/>')
        for fl in f.get("flechas", []):
            o.append(_flecha(*P(*fl["de"]), *P(*fl["a"]), fl["color"], fl.get("curva", 0.15), fl.get("discontinua", False)))
        for mk in f.get("marcas", []):
            mx, my = P(mk["x"], mk["y"])
            if mk["tipo"] == "batalla":
                o.append(f'<g transform="translate({mx:.1f} {my:.1f})"><circle r="10" fill="#fff" stroke="#1C1B19" stroke-width="1.4"/>'
                         f'<path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#B3261E" stroke-width="2.4" stroke-linecap="round"/></g>')
            elif mk["tipo"] == "estela":
                o.append(f'<rect x="{mx - 4:.1f}" y="{my - 11:.1f}" width="8" height="16" rx="3" fill="#5B564C" stroke="#fff" stroke-width="1.5"/>')
        for n in f.get("ciudades", []):
            cx, cy = P(*d["ciudades"][n])
            o.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="4.5" fill="#fff" stroke="#1C1B19" stroke-width="2"/>'
                     f'<text x="{cx + 8:.1f}" y="{cy + 4:.1f}" font-family="{FUENTE}" font-size="12.5" font-weight="600" fill="#1C1B19" '
                     f'style="paint-order:stroke;stroke:#FBF8F1;stroke-width:3px">{escape(n)}</text>')
        for mk in f.get("marcas", []):
            if mk.get("texto"):
                mx, my = P(mk["x"], mk["y"])
                o.append(f'<text x="{mx + 13:.1f}" y="{my + 4:.1f}" font-family="{FUENTE}" font-size="11.5" font-weight="700" fill="#8E1D16" '
                         f'style="paint-order:stroke;stroke:#FBF8F1;stroke-width:3px">{t(mk["texto"])}</text>')
        o.append(f'</g><rect x="{X}" y="{Y + 28}" width="{pw:.1f}" height="{ph:.1f}" rx="4" fill="none" stroke="#B8913A" stroke-width="1.2"/>')
        # texto de la fase, en dos o tres líneas
        palabras, lineas, act = _tx(f["texto"], idioma).split(), [], ""
        for p in palabras:
            if len(act) + len(p) > pw / 6.1:
                lineas.append(act); act = p
            else:
                act = (act + " " + p).strip()
        lineas.append(act)
        for k, li in enumerate(lineas[:4]):
            o.append(f'<text x="{X}" y="{Y + 28 + ph + 18 + 14 * k:.1f}" font-family="{FUENTE}" font-size="11.5" fill="#2E2B26">{escape(li)}</text>')
    if d.get("leyenda"):
        o.append(f'<text x="{M}" y="{H - 10:.0f}" font-family="{FUENTE}" font-size="11" fill="#6B655A">{t(d["leyenda"])}</text>')
    o.append("</svg>")
    return "".join(o)
