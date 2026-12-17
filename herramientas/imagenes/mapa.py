#!/usr/bin/env python3
"""Batallas · diseños C (mapa estratégico) y D (desarrollo por fases).

La IA solo pinta el terreno visto desde arriba (perfil «bat_terreno», sin texto
ni tropas). Este script dibuja encima, por código y desde batallas/<id>.json,
todo lo que debe ser exacto: unidades con símbolos, flechas de movimiento,
nombres de lugares, leyenda, norte, fases, notas y fuentes. Mientras no haya
terreno aprobado, usa un esquema dibujado con los datos de «esquema».

Uso:
  python herramientas/imagenes/mapa.py qadesh            # diseño C: mapa general
  python herramientas/imagenes/mapa.py qadesh --fases    # diseño D: lámina con todas las fases
  opciones: --terreno RUTA (imagen de terreno) · --salida RUTA
"""
import argparse
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parent.parent
K = 3

FONDO = "#E9C8A1"
TEXTO = "#3E2C1E"
SECUNDARIO = "#6B5038"
LINEA = "#7A5C40"
AGUA = "#7F9AA6"
CAMPO = "#E3C196"


def rgb(h, a=255):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (a,)


def mezcla(h, t=0.75):
    """Color del bando aclarado hacia el pergamino (relleno de las unidades)."""
    c, f = rgb(h), rgb(FONDO)
    return tuple(round(c[i] * (1 - t) + f[i] * t) for i in range(3)) + (235,)


def fuente(tam, peso="Regular"):
    f = ImageFont.truetype(str(DIR / "fuentes" / "Outfit.ttf"), max(6, round(tam * K)))
    try:
        f.set_variation_by_name(peso)
    except Exception:
        pass
    return f


def partir(d, texto, f, ancho):
    lineas, actual = [], ""
    for p in texto.split():
        prueba = (actual + " " + p).strip()
        if d.textlength(prueba, font=f) <= ancho or not actual:
            actual = prueba
        else:
            lineas.append(actual)
            actual = p
    return lineas + ([actual] if actual else [])


def texto(d, x, y, t, f, color, ancho=None, interlineado=1.3, ancla="la"):
    lineas = partir(d, t, f, ancho * K) if ancho else [t]
    for l in lineas:
        d.text((x * K, y * K), l, font=f, fill=color, anchor=ancla)
        y += f.size * interlineado / K
    return y


def suavizar(puntos, pasos=14):
    """Curva Catmull-Rom que pasa por los puntos dados."""
    if len(puntos) == 2:                           # recta: se subdivide para poder dibujar cola y punta
        (a, b), (c, e) = puntos
        return [(a + (c - a) * t / 12, b + (e - b) * t / 12) for t in range(13)]
    if len(puntos) < 2:
        return puntos
    p = [puntos[0]] + puntos + [puntos[-1]]
    salida = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        for s in range(pasos):
            t = s / pasos
            t2, t3 = t * t, t * t * t
            salida.append(tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                                       + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3) for k in (0, 1)))
    salida.append(puntos[-1])
    return salida


class Mapa:
    """Dibuja un mapa dentro de un rectángulo (px finales) del lienzo."""

    def __init__(self, lienzo, d, rect, datos, terreno):
        self.lienzo, self.d, self.datos = lienzo, d, datos
        self.x0, self.y0, self.x1, self.y1 = rect
        self.w, self.h = self.x1 - self.x0, self.y1 - self.y0
        self.terreno = terreno

    def P(self, x, y):
        return ((self.x0 + x * self.w) * K, (self.y0 + y * self.h) * K)

    def u(self, v):                               # tamaño relativo al ancho del mapa, en px de lienzo
        return v * self.w * K

    def fondo(self):
        d = self.d
        if self.terreno is not None:
            im = self.terreno.resize((round(self.w * K), round(self.h * K)), Image.LANCZOS).convert("RGBA")
            self.lienzo.paste(im, (round(self.x0 * K), round(self.y0 * K)))
        else:
            esq = self.datos.get("esquema", {})
            d.rectangle([*self.P(0, 0), *self.P(1, 1)], fill=rgb(CAMPO))
            for z in esq.get("zonas", []):          # relieve o bosque: manchas suaves
                d.polygon([self.P(*p) for p in z["puntos"]], fill=rgb(z.get("color", "#D9B88B"), 150))
            for r in esq.get("rios", []):
                pts = [self.P(*p) for p in suavizar([tuple(q) for q in r["puntos"]])]
                d.line(pts, fill=rgb(AGUA), width=max(1, round(self.u(r.get("ancho", 0.006)))), joint="curve")
            for c in esq.get("ciudades", []):
                cx, cy = self.P(c["x"], c["y"])
                rr = self.u(c.get("r", 0.02))
                d.ellipse([cx - rr, cy - rr * 0.8, cx + rr, cy + rr * 0.8], fill=rgb("#B99872"),
                          outline=rgb(TEXTO), width=max(1, round(self.u(0.0025))))
        d.rectangle([*self.P(0, 0), *self.P(1, 1)], outline=rgb(LINEA), width=max(1, round(1.5 * K)))

    def rotulos(self):
        f = fuente(self.w * 0.016, "Medium")
        fi = fuente(self.w * 0.014)
        for r in self.datos.get("rotulos", []):
            x, y = self.P(r["x"], r["y"])
            col = rgb(AGUA if r.get("tipo") == "agua" else SECUNDARIO if r.get("tipo") == "relieve" else TEXTO)
            fnt = fi if r.get("tipo") in ("agua", "relieve") else f
            # halo claro para que se lea sobre cualquier terreno
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                self.d.text((x + dx * K, y + dy * K), r["texto"], font=fnt, fill=rgb(FONDO, 200), anchor="mm")
            self.d.text((x, y), r["texto"], font=fnt, fill=col, anchor="mm")

    def flecha(self, fl):
        color = self.datos["bandos"][fl["bando"]]["color"]
        pts = [self.P(*p) for p in suavizar([tuple(q) for q in fl["puntos"]])]
        ancho = self.u(fl.get("ancho", 0.011))
        cola = pts[:-4] if len(pts) > 6 else pts[:-1]
        c = rgb(color, 200 if not fl.get("discontinua") else 170)
        if fl.get("discontinua"):
            for i in range(0, len(cola) - 1, 2):
                self.d.line(cola[i:i + 2], fill=c, width=round(ancho * 0.7))
        else:
            self.d.line(cola, fill=c, width=round(ancho), joint="curve")
        (ax, ay), (bx, by) = cola[-1], pts[-1]
        ang = math.atan2(by - ay, bx - ax)
        L, A = ancho * 2.6, ancho * 1.5
        bx2, by2 = ax + math.cos(ang) * L, ay + math.sin(ang) * L
        self.d.polygon([(bx2, by2), (ax + math.cos(ang + math.pi / 2) * A, ay + math.sin(ang + math.pi / 2) * A),
                        (ax + math.cos(ang - math.pi / 2) * A, ay + math.sin(ang - math.pi / 2) * A)], fill=c)
        if fl.get("numero"):
            x, y = pts[0]
            r = self.u(0.014)
            self.d.ellipse([x - r, y - r, x + r, y + r], fill=rgb(FONDO), outline=rgb(color), width=max(1, round(self.u(0.002))))
            self.d.text((x, y), str(fl["numero"]), font=fuente(self.w * 0.015, "SemiBold"), fill=rgb(color), anchor="mm")

    def unidad(self, uid, pos):
        info = self.datos["unidades"][uid]
        color = self.datos["bandos"][info["bando"]]["color"]
        cx, cy = self.P(pos["x"], pos["y"])
        w, h = self.u(pos.get("w", 0.06)), self.u(pos.get("h", 0.026))
        ang = math.radians(pos.get("ang", 0))
        ca, sa = math.cos(ang), math.sin(ang)
        R = lambda x, y: (cx + x * ca - y * sa, cy + x * sa + y * ca)
        esquinas = [R(-w / 2, -h / 2), R(w / 2, -h / 2), R(w / 2, h / 2), R(-w / 2, h / 2)]
        borde = max(1, round(self.u(0.0028)))
        tipo, desorden = info["tipo"], pos.get("estado") == "desorden"
        if tipo == "campamento" or desorden:
            self.d.polygon(esquinas, fill=mezcla(color, 0.85))
            for i in range(4):
                a, b = esquinas[i], esquinas[(i + 1) % 4]
                n = 7
                for k in range(0, n, 2):
                    self.d.line([(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n),
                                 (a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n)],
                                fill=rgb(color), width=borde)
        else:
            self.d.polygon(esquinas, fill=mezcla(color), outline=rgb(color), width=borde)
        if tipo == "infanteria":                   # aspa, como en los símbolos militares
            self.d.line([esquinas[0], esquinas[2]], fill=rgb(color), width=borde)
            self.d.line([esquinas[1], esquinas[3]], fill=rgb(color), width=borde)
        elif tipo == "carros":                     # rueda
            r = h * 0.32
            self.d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=rgb(color), width=borde)
            self.d.line([R(-w / 2 + h * 0.2, 0), R(-r, 0)], fill=rgb(color), width=borde)
            self.d.line([R(r, 0), R(w / 2 - h * 0.2, 0)], fill=rgb(color), width=borde)
        elif tipo == "campamento":
            t = h * 0.35
            self.d.polygon([(cx - t, cy + t * 0.7), (cx + t, cy + t * 0.7), (cx, cy - t * 0.8)], fill=rgb(color))
        elif tipo == "rey":
            t = h * 0.38
            self.d.polygon([(cx, cy - t), (cx + t, cy), (cx, cy + t), (cx - t, cy)], fill=rgb(color))
        if pos.get("rotulo", True):
            f = fuente(self.w * 0.0135, "Medium")
            nombre = pos.get("nombre", info.get("corto", info["nombre"]))
            ly = cy + h / 2 + self.u(0.006) if pos.get("rotulo_abajo", True) else cy - h / 2 - self.u(0.024)
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                self.d.text((cx + dx * K, ly + dy * K), nombre, font=f, fill=rgb(FONDO, 210), anchor="ma")
            self.d.text((cx, ly), nombre, font=f, fill=rgb(color), anchor="ma")

    def norte(self):
        x, y = self.P(0.965, 0.075)
        s = self.u(0.018)
        self.d.polygon([(x, y - s), (x + s * 0.55, y + s * 0.6), (x, y + s * 0.25), (x - s * 0.55, y + s * 0.6)],
                       fill=rgb(TEXTO))
        self.d.text((x, y - s * 1.15), "N", font=fuente(self.w * 0.014, "SemiBold"), fill=rgb(TEXTO), anchor="mb")

    def dibujar(self, escena):
        self.fondo()
        self.rotulos()
        for fl in escena.get("flechas", []):
            self.flecha(fl)
        for uid, pos in escena.get("posiciones", {}).items():
            self.unidad(uid, pos)
        self.norte()


def leyenda(d, x, y, ancho, datos):
    f_t, f = fuente(15, "SemiBold"), fuente(14)
    texto(d, x, y, "LEYENDA", f_t, rgb(SECUNDARIO))
    y += 28
    for b in datos["bandos"].values():
        d.rectangle([x * K, (y + 2) * K, (x + 22) * K, (y + 14) * K], fill=mezcla(b["color"]), outline=rgb(b["color"]), width=2 * K)
        y = texto(d, x + 32, y, b["nombre"], f, rgb(TEXTO), ancho - 32) + 6
    y += 6
    simbolos = [("infanteria", "Infantería"), ("carros", "Carros"), ("campamento", "Campamento"),
                ("rey", "Rey y su guardia"), ("desorden", "Unidad en desorden")]
    usados = {u["tipo"] for u in datos["unidades"].values()}
    mini = {"bandos": {"x": {"color": TEXTO}}, "unidades": {}, "rotulos": []}
    for clave, nombre in simbolos:
        if clave != "desorden" and clave not in usados:
            continue
        m = Mapa(None, d, (x, y, x + 400, y + 400), mini, None)
        mini["unidades"]["s"] = {"bando": "x", "tipo": "infanteria" if clave == "desorden" else clave, "nombre": ""}
        m.unidad("s", {"x": 11 / 400, "y": 8 / 400, "w": 22 / 400, "h": 13 / 400, "rotulo": False,
                       "estado": "desorden" if clave == "desorden" else None})
        y = texto(d, x + 32, y, nombre, f, rgb(TEXTO), ancho - 32) + 6
    y += 6
    for nombre, disc in (("Movimiento", False), ("Retirada o huida", True)):
        if disc:
            for i in range(0, 22, 6):
                d.line([(x + i) * K, (y + 8) * K, (x + i + 3) * K, (y + 8) * K], fill=rgb(TEXTO), width=3 * K)
        else:
            d.line([x * K, (y + 8) * K, (x + 16) * K, (y + 8) * K], fill=rgb(TEXTO), width=3 * K)
        d.polygon([((x + 16) * K, (y + 3) * K), ((x + 24) * K, (y + 8) * K), ((x + 16) * K, (y + 13) * K)], fill=rgb(TEXTO))
        y = texto(d, x + 32, y, nombre, f, rgb(TEXTO), ancho - 32) + 6
    return y


def documentacion(datos):
    return {"documentado": "Reconstrucción documentada.",
            "mixto": "Desarrollo documentado; posiciones y recorridos aproximados.",
            "hipotetico": "Reconstrucción hipotética."}.get(datos.get("documentacion", ""), "")


def mapa_general(datos, terreno):
    W, H = 1536, 1024
    lienzo = Image.new("RGBA", (W * K, H * K), rgb(FONDO))
    d = ImageDraw.Draw(lienzo, "RGBA")
    M = 40
    texto(d, M, 30, datos["titulo"].upper(), fuente(34, "SemiBold"), rgb(TEXTO))
    texto(d, M, 76, datos["subtitulo"], fuente(18), rgb(SECUNDARIO))
    leg_x = W - M - 270
    rect = (M, 116, leg_x - 30, 116 + (leg_x - 30 - M) * 2 / 3)
    Mapa(lienzo, d, rect, datos, terreno).dibujar(datos["general"])
    y = leyenda(d, leg_x, 120, 270, datos) + 18
    f = fuente(14)
    for i, paso in enumerate(datos["general"].get("pasos", []), 1):
        y = texto(d, leg_x + 26, y, paso, f, rgb(TEXTO), 244) + 6
        d.text(((leg_x + 9) * K, (y - 6 - 14 * 1.3 * len(partir(d, paso, f, 244 * K))) * K + 1), str(i),
               font=fuente(14, "SemiBold"), fill=rgb(TEXTO), anchor="ma")
    yp = rect[3] + 14
    yp = texto(d, M, yp, documentacion(datos) + " " + datos.get("notas", ""), f, rgb(SECUNDARIO), rect[2] - M) + 2
    texto(d, M, yp, "Fuentes: " + datos.get("fuentes", ""), f, rgb(SECUNDARIO), rect[2] - M)
    return lienzo.resize((W, H), Image.LANCZOS).convert("RGB")


def lamina_fases(datos, terreno):
    fases = datos["fases"]
    W = 1536
    M, hueco = 40, 30
    cw = (W - 2 * M - hueco) / 2
    ch = cw * 2 / 3
    alto_texto = 118
    filas = math.ceil((len(fases) + 1) / 2)
    H = round(118 + filas * (ch + alto_texto + 26) + 96)
    lienzo = Image.new("RGBA", (W * K, H * K), rgb(FONDO))
    d = ImageDraw.Draw(lienzo, "RGBA")
    texto(d, M, 30, datos["titulo"].upper() + " · DESARROLLO POR FASES", fuente(32, "SemiBold"), rgb(TEXTO))
    texto(d, M, 74, datos["subtitulo"], fuente(18), rgb(SECUNDARIO))
    f_t, f = fuente(17, "SemiBold"), fuente(14.5)
    for i, fase in enumerate(fases):
        fr, fc = divmod(i, 2)
        x = M + fc * (cw + hueco)
        y = 118 + fr * (ch + alto_texto + 26)
        Mapa(lienzo, d, (x, y, x + cw, y + ch), datos, terreno).dibujar(fase)
        yy = texto(d, x, y + ch + 10, fase["titulo"], f_t, rgb(TEXTO), cw)
        texto(d, x, yy + 2, fase["texto"], f, rgb(TEXTO), cw)
    i = len(fases)
    fr, fc = divmod(i, 2)
    x, y = M + fc * (cw + hueco), 118 + fr * (ch + alto_texto + 26)
    leyenda(d, x + 10, y + 6, cw / 2 - 20, datos)
    yp = H - 84
    d.line([M * K, (yp - 8) * K, (W - M) * K, (yp - 8) * K], fill=rgb(LINEA, 140), width=K)
    yp = texto(d, M, yp, documentacion(datos) + " " + datos.get("notas", ""), f, rgb(SECUNDARIO), W - 2 * M) + 2
    texto(d, M, yp, "Fuentes: " + datos.get("fuentes", ""), f, rgb(SECUNDARIO), W - 2 * M)
    return lienzo.resize((W, H), Image.LANCZOS).convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("--fases", action="store_true", help="Diseño D: lámina con todas las fases")
    ap.add_argument("--terreno", help="Imagen del terreno (por defecto la que indica el JSON, si existe)")
    ap.add_argument("--salida")
    a = ap.parse_args()
    cfg = json.loads((DIR / "config.json").read_text(encoding="utf-8"))
    datos = json.loads((DIR / "batallas" / f"{a.id}.json").read_text(encoding="utf-8"))
    ruta_t = Path(a.terreno) if a.terreno else (RAIZ / datos["terreno"] if datos.get("terreno") else None)
    terreno = Image.open(ruta_t).convert("RGB") if ruta_t and ruta_t.exists() else None
    im = lamina_fases(datos, terreno) if a.fases else mapa_general(datos, terreno)
    clave = "fases" if a.fases else "mapa"
    if a.salida:
        salida = Path(a.salida)
    elif cfg.get("modo", "muestras") == "muestras":       # pruebas: vista previa local, no se sube
        salida = RAIZ / "vista-previa" / cfg["rutas_muestras"][clave] / f"{a.id}.webp"
    else:
        salida = RAIZ / "img" / ("bat-fases" if a.fases else "bat-mapa") / f"{a.id}.webp"
    salida.parent.mkdir(parents=True, exist_ok=True)
    im.save(salida, "WEBP", quality=90, method=6) if salida.suffix == ".webp" else im.save(salida)
    print(f"OK {salida}" + ("" if terreno else " · sin terreno aprobado: esquema provisional"))


if __name__ == "__main__":
    main()
