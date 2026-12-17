#!/usr/bin/env python3
"""Comprueba el archivo de una civilización antes de generar o publicar (no gasta nada).

Estructura
- ficha.json sigue el índice común de 24 apartados, en orden, y las portadas no llevan imágenes.
Plan visual (imagenes.json)
- identificadores únicos; cada recurso en un apartado o subapartado que existe;
- diseño del manual conocido y permitido en producción (sin portadas);
- sin duplicados: misma imagen de IA (perfil + ficha) dos veces, o mismo prompt;
- ficha del prompt existente, con DOCUMENTACION donde el perfil la exige;
- capa de código con sus datos; anotaciones con todos sus puntos marcados en las imágenes ya hechas;
  inscripciones verificadas antes de publicar;
- todo lo hecho con IA lleva el aviso de IA;
- entre 40 y 60 recursos (objetivo, unos 50).
Presupuesto
- lo pagado más lo estimado (con margen de regeneraciones) no supera el tope por civilización.
Coherencia visual de las imágenes ya hechas (rama de revisión)
- tamaño, calidad y referencia del diseño validado;
- pergamino dentro de la tolerancia de #E9C8A1 en los diseños sobre pergamino;
- posibles duplicados visuales (huella perceptiva);
- posible texto escrito por la IA (OCR con tesseract, si está instalado).

Uso: python herramientas/civilizaciones/comprobar_civilizacion.py sumer [--gasto revision/gasto.json] [--sin-imagenes]
Sale con código 1 si hay errores; los avisos no bloquean.
"""
import argparse
import io
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import planificar  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
IMG = RAIZ / "herramientas" / "imagenes"
INDICE = ["Ficha rápida", "En pocas palabras", "Territorio y geografía", "Cómo lo sabemos", "Orígenes del pueblo",
          "Historia por etapas", "Gobernantes principales", "Ejército y guerras", "Relaciones con otros pueblos",
          "Gobierno, administración y leyes", "Sociedad", "Vida cotidiana", "Economía", "Religión y mitología",
          "Lengua y escritura", "Arte y arquitectura", "Literatura, ciencia y técnica", "Decadencia y fin",
          "Legado hasta hoy", "Mitos y errores frecuentes", "Dónde verlo hoy", "Cronología", "Glosario", "Relacionados y fuentes"]
SIN_IMAGENES = {"Ficha rápida", "En pocas palabras"}       # sin portadas


def huella(im: Image.Image) -> int:
    g = im.convert("L").resize((17, 16), Image.LANCZOS)
    p = list(g.getdata())
    return sum(1 << i for i in range(256) if p[(i // 16) * 17 + i % 16] > p[(i // 16) * 17 + i % 16 + 1])


def texto_ocr(im: Image.Image) -> list[str]:
    if not shutil.which("tesseract"):
        return []
    b = io.BytesIO()
    im.convert("L").save(b, "PNG")
    r = subprocess.run(["tesseract", "stdin", "stdout", "--psm", "11", "-l", "eng", "tsv"], input=b.getvalue(),
                       capture_output=True)
    palabras = []
    for linea in r.stdout.decode("utf-8", "ignore").splitlines()[1:]:
        c = linea.split("\t")
        if len(c) == 12 and c[11].strip() and float(c[10]) >= 80 and re.fullmatch(r"[A-Za-z]{4,}", c[11].strip()):
            palabras.append(c[11].strip())
    return palabras


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("civ")
    ap.add_argument("--gasto")
    ap.add_argument("--rama", default="origin/imagenes-revision")
    ap.add_argument("--sin-imagenes", action="store_true", help="No revisar los píxeles de las imágenes ya hechas")
    a = ap.parse_args()
    errores, avisos = [], []
    cfg = json.loads((IMG / "config.json").read_text(encoding="utf-8"))
    ficha, plan, av = planificar.completar(a.civ, planificar.historial_gasto(a.gasto))
    avisos += av
    # ---- estructura
    titulos = [x["titulo"] if isinstance(x["titulo"], str) else x["titulo"]["es"] for x in ficha["apartados"]]
    if titulos != INDICE:
        errores.append("ficha.json no sigue el índice común de 24 apartados en su orden")
    for x in ficha["apartados"]:
        if x["titulo"] in SIN_IMAGENES and x["admite_imagenes"]:
            errores.append(f"«{x['titulo']}» no debe llevar imágenes (sin portadas)")
    # ---- plan
    rs = plan["recursos"]
    ids = [r["id"] for r in rs]
    if len(ids) != len(set(ids)):
        errores.append("hay identificadores de recurso repetidos")
    if not 40 <= len(rs) <= 60:
        avisos.append(f"{len(rs)} recursos: el objetivo es unos 50 (entre 40 y 60)")
    vistos = {}
    for r in rs:
        if r["perfil"] in cfg.get("perfiles_excluidos_produccion", []):
            errores.append(f"{r['id']}: el perfil «{r['perfil']}» no se usa en producción (portadas)")
        if r["tipo"] != "codigo":
            k = (r["perfil"], r["ficha"])
            if k in vistos:
                errores.append(f"{r['id']}: duplica la imagen de {vistos[k]} ({r['perfil']}/{r['ficha']})")
            vistos[k] = r["id"]
            if not r.get("aviso_ia"):
                errores.append(f"{r['id']}: le falta el aviso de reconstrucción con IA")
            pc = cfg["perfiles"].get(r["perfil"], {})
            if pc.get("exige_documentacion") and r["estado"] != "ficha por redactar" and not r.get("documentacion"):
                errores.append(f"{r['id']}: su ficha no indica DOCUMENTACION")
        cc = r.get("capa_codigo")
        if cc and cc["existe"]:
            datos = json.loads((RAIZ / cc["datos"]).read_text(encoding="utf-8"))
            if r["estado"] == "validada" and cc["tipo"] == "anotaciones":
                sin = [e["id"] for e in datos.get("elementos", []) if not e.get("punto")]
                if sin:
                    errores.append(f"{r['id']}: anotaciones sin marcar sobre la imagen: {', '.join(sin)}")
            if cc["tipo"] == "inscripcion" and not datos.get("verificado"):
                avisos.append(f"{r['id']}: inscripción sin verificar con la edición; no se puede publicar así")
    s = plan["resumen"]
    if s["total_previsto_usd"] > s["tope_civilizacion_usd"]:
        errores.append(f"coste previsto {s['total_previsto_usd']:.2f} USD > tope de {s['tope_civilizacion_usd']:.2f} USD")
    # ---- imágenes ya hechas
    if not a.sin_imagenes:
        val = json.loads((IMG / "validacion.json").read_text(encoding="utf-8"))["disenos"]
        huellas = {}
        for r in rs:
            if not r.get("imagen"):
                continue
            ruta = r["imagen"]["archivo"]
            limpia = ruta[:-5] + "-sin-rotulos.webp"
            out = subprocess.run(["git", "-C", str(RAIZ), "show", f"{a.rama}:{limpia}"], capture_output=True)
            if out.returncode:
                out = subprocess.run(["git", "-C", str(RAIZ), "show", f"{a.rama}:{ruta}"], capture_output=True)
            if out.returncode:
                errores.append(f"{r['id']}: no encuentro su imagen en {a.rama} ({ruta})")
                continue
            im = Image.open(io.BytesIO(out.stdout)).convert("RGB")
            pc = cfg["perfiles"].get(r["perfil"], {})
            v = val.get(r["perfil"], {}).get("parametros", {})
            if v and r["imagen"].get("calidad") and v.get("calidad") != r["imagen"]["calidad"]:
                errores.append(f"{r['id']}: calidad distinta de la del diseño validado")
            if pc.get("salida") and (im.width, im.height) not in {(pc["salida"]["ancho"], pc["salida"]["alto"])} | {
                    (f["salida"]["ancho"], f["salida"]["alto"]) for f in pc.get("formatos", {}).values()} | {
                    (f["salida"]["ancho"], f["salida"]["alto"]) for f in pc.get("tamanos_por_numero", {}).values()}:
                avisos.append(f"{r['id']}: {im.width}×{im.height} no es un tamaño del perfil")
            if pc.get("color_fondo"):
                esquina = im.crop((4, 4, 40, 40)).resize((1, 1)).getpixel((0, 0))
                obj = tuple(int(pc["color_fondo"][i:i + 2], 16) for i in (1, 3, 5))
                dif = max(abs(x - y) for x, y in zip(esquina, obj))
                if dif > 24:
                    avisos.append(f"{r['id']}: el pergamino se aparta de {pc['color_fondo']} (diferencia {dif})")
            h = huella(im)
            for otro, h2 in (huellas.items() if r["tipo"] != "codigo" else []):   # 04 C reutiliza a propósito la imagen del guerrero
                if bin(h ^ h2).count("1") <= 12:
                    avisos.append(f"{r['id']}: se parece mucho a {otro} (posible duplicado visual)")
            if r["tipo"] != "codigo":
                huellas[r["id"]] = h
            if r.get("tipo") != "codigo" and "inscripcion" not in str(r.get("capa_codigo", {})):
                palabras = texto_ocr(im)
                if palabras:
                    avisos.append(f"{r['id']}: el OCR ve posible texto en la imagen ({', '.join(palabras[:5])}); revisarla")
        if not shutil.which("tesseract"):
            avisos.append("tesseract no está instalado: no se ha buscado texto escrito por la IA")
    # ---- informe
    print(f"Civilización «{a.civ}» · {len(rs)} recursos · " + " · ".join(f"{v} {k}" for k, v in s["por_estado"].items()))
    print(f"Coste: pagado {s['pagado_usd']:.2f} USD · falta ≈ {s['pendiente_con_regeneraciones_usd']:.2f} USD con margen · "
          f"total previsto {s['total_previsto_usd']:.2f} de {s['tope_civilizacion_usd']:.2f} USD")
    for e in errores:
        print("ERROR:", e)
    for x in avisos:
        print("Aviso:", x)
    print("Sin errores." if not errores else f"{len(errores)} errores.")
    sys.exit(1 if errores else 0)


if __name__ == "__main__":
    main()
