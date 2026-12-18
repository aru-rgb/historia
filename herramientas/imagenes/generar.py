#!/usr/bin/env python3
"""Generador de imágenes de HISTORIA con la API de imágenes de OpenAI (/v1/images).

- Lee las fichas de catalog.json y elige cuáles ilustrar según los filtros.
- Construye el prompt con el estilo común, la plantilla de la categoría y,
  si existe, herramientas/imagenes/indicaciones/<id>.txt.
- Llama a /v1/images/generations (o /v1/images/edits si se pasan referencias).
- Convierte el resultado a WebP optimizado (+ miniatura).
- Lo deja en la rama de revisión, NUNCA en la web publicada.
- Lleva la cuenta del gasto y se detiene antes de superar los límites.

La clave se lee solo de la variable de entorno OPENAI_API_KEY y nunca se imprime.
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DIR = Path(__file__).resolve().parent
API = "https://api.openai.com/v1/images"

# --------------------------------------------------------------------------
# Utilidades de seguridad: nada que se parezca a una clave llega al registro.
# --------------------------------------------------------------------------
_PATRON_CLAVE = re.compile(r"(sk-[A-Za-z0-9_\-]{4,}|Bearer\s+\S+)")


def limpiar(texto: str) -> str:
    texto = str(texto)
    clave = os.environ.get("OPENAI_API_KEY") or ""
    if len(clave) >= 8:
        texto = texto.replace(clave, "***")
    return _PATRON_CLAVE.sub("***", texto)


def log(*a):
    print(limpiar(" ".join(str(x) for x in a)), flush=True)


def resumen(md: str):
    """Escribe en el resumen visible de la ejecución de GitHub Actions."""
    p = os.environ.get("GITHUB_STEP_SUMMARY")
    if p:
        with open(p, "a", encoding="utf-8") as f:
            f.write(limpiar(md) + "\n")


def fallo(msg: str, codigo: int = 1):
    log("ERROR:", msg)
    resumen(f"**Error:** {msg}")
    sys.exit(codigo)


# --------------------------------------------------------------------------
# Datos
# --------------------------------------------------------------------------
def cargar_json(p: Path, defecto):
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    return defecto


def guardar_json(p: Path, datos):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def normalizar(s: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def lista(s: str | None) -> list[str]:
    return [x.strip() for x in (s or "").split(",") if x.strip()]


def sujetos_carpeta(cfg: dict) -> list[dict]:
    """Lee las descripciones de la carpeta del perfil. Una línea «ETIQUETAS: a | b | c»
    no va al prompt: son los rótulos que el script escribe después sobre la imagen."""
    carpeta = RAIZ / cfg["carpeta_sujetos"]
    sujetos = []
    for f in sorted(carpeta.glob("*.txt")):
        lineas, etiquetas, formato, titulo, bases, coherencia = [], [], None, None, [], []
        documentacion, composicion = None, None
        for linea in f.read_text(encoding="utf-8").strip().splitlines():
            if linea.upper().startswith("ETIQUETAS:"):
                etiquetas = [e.strip() for e in linea.split(":", 1)[1].split("|") if e.strip()]
            elif linea.upper().startswith("FORMATO:"):
                formato = linea.split(":", 1)[1].strip().lower()
            elif linea.upper().startswith("TITULO:"):
                titulo = linea.split(":", 1)[1].strip()
            elif linea.upper().startswith("BASE:"):
                bases += [b.strip() for b in linea.split(":", 1)[1].split(",") if b.strip()]
            elif linea.upper().startswith("DOCUMENTACION:"):
                documentacion = linea.split(":", 1)[1].strip().lower()
            elif linea.upper().startswith("COMPOSICION:"):
                composicion = linea.split(":", 1)[1].strip().lower()
            elif linea.upper().startswith("COHERENCIA:"):
                coherencia += [c.strip() for c in linea.split(":", 1)[1].split(",") if c.strip()]
            else:
                lineas.append(linea)
        sujetos.append({"id": f.stem, "t": titulo or f.stem.replace("-", " ").capitalize(), "c": "sujeto", "e": None,
                        "texto": "\n".join(lineas).strip(), "etiquetas": etiquetas, "formato": formato,
                        "bases": bases, "coherencia": coherencia,
                        "documentacion": documentacion, "composicion": composicion,
                        "titulo_propio": bool(titulo)})
    return sujetos


def seleccionar(cat: dict, args, cfg: dict) -> list[dict]:
    if cfg.get("fuente") == "carpeta":
        sujetos = {i["id"]: i for i in sujetos_carpeta(cfg)}
        ids = lista(args.ids)
        if not ids:
            fallo(f"En el perfil «{args.perfil}» indica en «ids» qué sujetos generar "
                  f"(archivos de {cfg['carpeta_sujetos']}/): " + ", ".join(sujetos))
        faltan = [i for i in ids if i not in sujetos]
        if faltan:
            fallo(f"No hay descripción en {cfg['carpeta_sujetos']}/ para: " + ", ".join(faltan))
        titulos = {i["id"]: i["t"] for i in cat.get("items", [])}
        for i in ids:
            if not sujetos[i]["titulo_propio"]:          # el TITULO: de la ficha manda
                sujetos[i]["t"] = titulos.get(i, sujetos[i]["t"])
        rej = cfg.get("rejilla")
        if rej and rej["columnas"] == "auto":
            # una sola fila; el número de personajes lo da la línea ETIQUETAS
            mal = [i for i in ids if not rej["min"] <= len(sujetos[i]["etiquetas"]) <= rej["max"]]
            if mal:
                fallo(f"Cada descripción del perfil «{args.perfil}» necesita una línea «ETIQUETAS:» con "
                      f"{rej['min']}–{rej['max']} rótulos separados por «|»: " + ", ".join(mal))
        elif rej:
            n = rej["columnas"] * rej["filas"]
            mal = [i for i in ids if len(sujetos[i]["etiquetas"]) != n]
            if mal:
                fallo(f"Cada descripción del perfil «{args.perfil}» necesita una línea "
                      f"«ETIQUETAS:» con {n} rótulos separados por «|»: " + ", ".join(mal))
        for i in ids:
            for b in sujetos[i]["bases"]:
                if not (DIR / "bases" / f"{b}.txt").exists():
                    fallo(f"{i}: no existe la descripción común bases/{b}.txt")
            for c in sujetos[i]["coherencia"]:
                if not (RAIZ / c).exists():
                    fallo(f"{i}: no existe la imagen de coherencia {c} (debe estar ya aprobada y publicada)")
        if cfg.get("exige_documentacion"):
            validos = cfg["niveles_documentacion"]
            mal = [i for i in ids if sujetos[i]["documentacion"] not in validos]
            if mal:
                fallo("Cada escena necesita una línea «DOCUMENTACION:» con uno de: " + ", ".join(validos)
                      + ". Revisa: " + ", ".join(mal))
        if cfg.get("composiciones"):
            mal = [i for i in ids if sujetos[i]["composicion"] and sujetos[i]["composicion"] not in cfg["composiciones"]]
            if mal:
                fallo("«COMPOSICION:» debe ser uno de: " + ", ".join(cfg["composiciones"]) + ". Revisa: " + ", ".join(mal))
        formatos = cfg.get("formatos")
        if formatos:
            mal = [f"{i} («{sujetos[i]['formato']}»)" for i in ids if sujetos[i]["formato"] not in formatos]
            if mal:
                fallo("Cada objeto necesita una línea «FORMATO:» con uno de: " + ", ".join(formatos)
                      + ". Revisa: " + ", ".join(mal))
        return [sujetos[i] for i in ids]
    items = cat["items"]
    por_id = {i["id"]: i for i in items}
    ids = lista(args.ids)
    if ids:
        faltan = [i for i in ids if i not in por_id]
        if faltan:
            fallo("Estas fichas no existen en catalog.json: " + ", ".join(faltan))
        return [por_id[i] for i in ids]

    sel = items
    if args.civilizacion:
        claves = lista(args.civilizacion)
        grupo: set[str] = set()
        for c in claves:
            raiz = por_id.get(c) or next(
                (i for i in items if i["c"] == "civ" and normalizar(c) in normalizar(i["t"])), None)
            if not raiz:
                fallo(f"No encuentro la civilización «{c}».")
            grupo.add(raiz["id"])
            grupo.update(raiz.get("r", []))
        sel = [i for i in sel if i["id"] in grupo]
    if args.epoca:
        nombres = [normalizar(e["n"]) for e in cat["epochs"]]
        eps = set()
        for e in lista(args.epoca):
            if e.isdigit():
                eps.add(int(e))
            else:
                m = [k for k, n in enumerate(nombres) if normalizar(e) in n]
                if not m:
                    fallo(f"No encuentro la época «{e}».")
                eps.update(m)
        sel = [i for i in sel if i["e"] in eps]
    if args.categoria:
        cats = set(lista(args.categoria))
        sel = [i for i in sel if i["c"] in cats]
    if args.texto:
        t = normalizar(args.texto)
        sel = [i for i in sel if t in normalizar(i["t"]) or t in normalizar(i.get("lu", ""))]
    if not (args.civilizacion or args.epoca or args.categoria or args.texto):
        fallo("Indica fichas concretas (ids) o al menos un filtro: civilización, época, categoría o texto.")
    # Primero las más importantes y, a igualdad, las más antiguas.
    return sorted(sel, key=lambda i: (-i.get("s", 0), (i.get("y") or [0])[0]))


def composicion_de(cfg: dict, item: dict) -> str:
    """Composición de la escena: la que fija la ficha o, si no, una del repertorio
    del perfil elegida de forma estable según el id, para variar entre escenas."""
    if item.get("composicion"):
        return item["composicion"]
    claves = list(cfg["composiciones"])
    return claves[int(hashlib.sha256(item["id"].encode()).hexdigest(), 16) % len(claves)]


def construir_prompt(cfg: dict, item: dict, con_referencias: bool) -> str:
    if cfg.get("prompt_maestro"):
        numeros = {2: "TWO", 3: "THREE", 4: "FOUR", 5: "FIVE", 6: "SIX"}
        maestro = cfg["prompt_maestro"].replace("{formato}", cfg.get("texto_formato", ""))
        if cfg.get("_n"):
            maestro = maestro.replace("{n}", numeros.get(cfg["_n"], str(cfg["_n"])))
        if cfg.get("composiciones"):
            maestro = maestro.replace("{composicion}", cfg["composiciones"][composicion_de(cfg, item)])
        partes = [maestro]
        for b in item.get("bases", []):
            partes.append("Shared description of this place and period, common to every image of it in this series "
                          "(follow it exactly, so that all the images are consistent):\n"
                          + (DIR / "bases" / f"{b}.txt").read_text(encoding="utf-8").strip())
        partes.append(item["texto"])
        if item.get("documentacion") and cfg.get("textos_documentacion"):
            partes.append(cfg["textos_documentacion"][item["documentacion"]])
        if con_referencias and cfg.get("texto_referencias"):
            partes.append(cfg["texto_referencias"])
        if item.get("coherencia"):
            partes.append("The last attached image(s) show this same place or building in an already approved image of the "
                          "series: keep its architecture, layout, proportions, materials and colours exactly consistent "
                          "with them, but do not copy their viewpoint, framing or style if they differ from this prompt.")
        partes.append(cfg["prohibido"])
        return "\n\n".join(partes)
    plantilla = cfg["plantillas_categoria"].get(item["c"], cfg["plantillas_categoria"]["acc"])
    campos = {"t": item["t"], "f": item.get("f", ""), "lu": item.get("lu", ""), "x": item.get("x", "")}
    partes = [plantilla.format(**campos).replace(" ()", "").strip()]
    extra = DIR / "indicaciones" / f"{item['id']}.txt"
    if extra.exists():
        partes.append(extra.read_text(encoding="utf-8").strip())
    partes.append("Style: " + cfg["estilo"])
    if con_referencias:
        partes.append(cfg["texto_referencias"])
    partes.append(cfg["prohibido"])
    return "\n\n".join(partes)


# --------------------------------------------------------------------------
# Gasto
# --------------------------------------------------------------------------
def coste_real(cfg: dict, usage: dict | None) -> float | None:
    if not usage:
        return None
    p = cfg["precios_por_millon_tokens"]
    det = usage.get("input_tokens_details") or {}
    txt = det.get("text_tokens")
    img = det.get("image_tokens", 0)
    if txt is None:
        txt = max(0, usage.get("input_tokens", 0) - img)
    out = usage.get("output_tokens", 0)
    return round((txt * p["texto_entrada"] + img * p["imagen_entrada"] + out * p["imagen_salida"]) / 1e6, 6)


def coste_estimado(cfg: dict, calidad: str, n_refs: int, tamano: str | None = None, prompt: str = "") -> float:
    """Estimación prudente, por tokens y con las tarifas de config.json:
    salida = tokens por megapíxel de esa calidad × megapíxeles del tamaño;
    entrada = texto del prompt (≈ 4 caracteres por token) + tokens por referencia.
    Se multiplica por margen_estimacion. El coste real se calcula luego con los
    tokens que devuelve OpenAI."""
    p = cfg["precios_por_millon_tokens"]
    tabla = cfg["tokens_salida_por_megapixel"]
    if calidad not in tabla:
        fallo(f"No hay estimación de tokens para la calidad «{calidad}» (config.json, tokens_salida_por_megapixel).")
    w, h = (int(v) for v in (tamano or cfg["tamano_api"]).split("x"))
    salida = tabla[calidad] * (w * h) / 1_000_000
    texto = max(400, len(prompt) / 4)
    refs = n_refs * cfg["tokens_por_referencia"]
    usd = (salida * p["imagen_salida"] + refs * p["imagen_entrada"] + texto * p["texto_entrada"]) / 1e6
    return round(usd * cfg["margen_estimacion"], 4)


def validar_tamano(tamano: str) -> str | None:
    """Reglas de tamaño de gpt-image-2.6 (guía oficial). Devuelve el motivo si no vale."""
    try:
        w, h = (int(v) for v in tamano.split("x"))
    except ValueError:
        return "formato distinto de ANCHOxALTO"
    if w % 16 or h % 16:
        return "los lados deben ser múltiplos de 16"
    if max(w, h) > 3840:
        return "ningún lado puede superar 3840 px"
    if not 1 / 3 <= w / h <= 3:
        return "la proporción debe estar entre 1:3 y 3:1"
    if not 655_360 <= w * h <= 8_294_400:
        return "debe tener entre 655.360 y 8.294.400 píxeles"
    return None


# --------------------------------------------------------------------------
# Control: pausa
# --------------------------------------------------------------------------
def pausa_pedida(cfg: dict) -> bool:
    """Mira en GitHub (rama principal, en vivo) si existe el archivo de pausa."""
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
    if repo and token:
        import requests
        rama = os.environ.get("RAMA_PRINCIPAL", "main")
        try:
            r = requests.get(
                f"https://api.github.com/repos/{repo}/contents/{cfg['archivo_pausa']}",
                params={"ref": rama}, timeout=20,
                headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"})
            return r.status_code == 200
        except Exception as e:  # si GitHub no responde, mejor parar que gastar a ciegas
            log("Aviso: no pude comprobar la pausa (", type(e).__name__, "); me detengo por precaución.")
            return True
    return (RAIZ / cfg["archivo_pausa"]).exists()


# --------------------------------------------------------------------------
# OpenAI
# --------------------------------------------------------------------------
def preparar_referencia(ruta: str) -> tuple[str, bytes, str]:
    from PIL import Image
    p = (RAIZ / ruta).resolve()
    if RAIZ not in p.parents or not p.is_file():
        fallo(f"La referencia «{ruta}» no es una imagen del repositorio.")
    im = Image.open(p).convert("RGB")
    im.thumbnail((1536, 1536))
    b = io.BytesIO()
    im.save(b, "PNG")
    return (p.stem + ".png", b.getvalue(), "image/png")


def llamar_api(cfg: dict, prompt: str, calidad: str, refs: list[str]) -> tuple[bytes, dict | None]:
    import requests
    clave = os.environ.get("OPENAI_API_KEY")
    if not clave:
        fallo("Falta el secreto OPENAI_API_KEY.")
    cab = {"Authorization": f"Bearer {clave}"}
    motivo = validar_tamano(cfg["tamano_api"])
    if motivo:
        fallo(f"Tamaño {cfg['tamano_api']} no válido para {cfg['modelo']}: {motivo}.")
    campos = {
        "model": cfg["modelo"], "prompt": prompt, "n": "1", "size": cfg["tamano_api"],
        "quality": calidad, "output_format": cfg["formato_api"],
    }
    if cfg.get("complejidad"):
        campos["complexity"] = cfg["complejidad"]     # gpt-image-2.5/2.6: low | medium | high
    if cfg.get("moderacion") and cfg["moderacion"] != "auto":
        campos["moderation"] = cfg["moderacion"]      # «auto» es el valor por defecto: no se envía
    for intento in range(1, 4):
        try:
            if refs:
                archivos = [("image[]", preparar_referencia(r)) for r in refs]
                r = requests.post(f"{API}/edits", headers=cab, data=campos, files=archivos, timeout=360)
            else:
                cuerpo = dict(campos, n=1)
                r = requests.post(f"{API}/generations", headers=dict(cab, **{"Content-Type": "application/json"}),
                                  json=cuerpo, timeout=360)
        except requests.RequestException as e:
            log(f"Intento {intento}: error de red ({type(e).__name__}).")
            time.sleep(10 * intento)
            continue
        if r.status_code == 200:
            datos = r.json()
            return base64.b64decode(datos["data"][0]["b64_json"]), datos.get("usage")
        try:
            msg = r.json().get("error", {}).get("message", "")
        except Exception:
            msg = r.text[:300]
        log(f"Intento {intento}: OpenAI respondió {r.status_code}: {msg}")
        if r.status_code in (429, 500, 502, 503, 504) and "quota" not in msg.lower():
            time.sleep(15 * intento)
            continue
        raise RuntimeError(f"OpenAI {r.status_code}: {msg}")
    raise RuntimeError("OpenAI no respondió tras 3 intentos.")


def ajustar_fondo(cfg: dict, im):
    """Acerca el fondo al color fijado (p. ej. #E9C8A1) con una corrección suave
    por canal, medida en los bordes de la imagen y limitada a ±ajuste_color_max."""
    objetivo = cfg.get("color_fondo")
    if not objetivo:
        return im, None
    obj = [int(objetivo[i:i + 2], 16) for i in (1, 3, 5)]
    w, h = im.size
    pequeno = im.resize((max(1, w // 8), max(1, h // 8)))
    pw, ph = pequeno.size
    borde = [pequeno.getpixel((x, y)) for x in range(pw) for y in (1, 2)] + \
            [pequeno.getpixel((x, y)) for y in range(ph // 2) for x in (1, pw - 2)]
    medido = [sum(c[i] for c in borde) / len(borde) for i in range(3)]
    lim = cfg.get("ajuste_color_max", 0.08)
    gan = [min(1 + lim, max(1 - lim, obj[i] / max(1, medido[i]))) for i in range(3)]
    canales = [c.point(lambda v, g=g: min(255, round(v * g))) for c, g in zip(im.split(), gan)]
    from PIL import Image
    im2 = Image.merge("RGB", canales)
    final = [round(medido[i] * gan[i]) for i in range(3)]
    return im2, {"medido": "#%02X%02X%02X" % tuple(round(v) for v in medido),
                 "final": "#%02X%02X%02X" % tuple(min(255, v) for v in final)}


def rotular(cfg: dict, im, etiquetas: list[str]):
    """Escribe un rótulo breve y discreto bajo cada personaje de la rejilla
    (de izquierda a derecha y de arriba abajo). Lo hace el script, no la IA,
    para que el texto salga siempre bien escrito y se pueda traducir."""
    from PIL import ImageDraw, ImageFont
    rej, e = cfg["rejilla"], cfg["etiquetas"]
    w, h = im.size
    fuente = ImageFont.truetype(str(RAIZ / e["fuente"]), max(10, round(w * e["tamano"])))
    try:
        fuente.set_variation_by_name(e.get("peso", "Medium"))
    except Exception:
        pass
    color = tuple(int(e["color"][i:i + 2], 16) for i in (1, 3, 5))
    d = ImageDraw.Draw(im)
    esp = round(w * e["tamano"] * e.get("espaciado", 0.12))
    for k, texto in enumerate(etiquetas):
        fila, col = divmod(k, rej["columnas"])
        x = (col + 0.5) * w / rej["columnas"]
        y = e["y_filas"][fila] * h
        lineas = [texto]
        if e.get("dos_lineas") and " · " in texto:     # «Nombre · ámbito»: nombre arriba, ámbito debajo
            lineas = texto.split(" · ", 1)
        for n, linea in enumerate(lineas):
            f_l = fuente if n == 0 else fuente.font_variant(size=max(8, round(fuente.size * 0.82)))
            if n:
                try:
                    f_l.set_variation_by_name("Regular")
                except Exception:
                    pass
            linea = linea.upper() if (e.get("mayusculas", True) and n == 0) else linea
            esp_l = esp if n == 0 else 0
            anchos = [d.textlength(c, font=f_l) for c in linea]
            total = sum(anchos) + esp_l * (len(linea) - 1)
            cx = x - total / 2
            yl = y + n * fuente.size * 1.25
            for c, a in zip(linea, anchos):
                d.text((cx, yl), c, font=f_l, fill=color, anchor="lm")
                cx += a + esp_l
    return im


def a_webp(cfg: dict, png: bytes, destino: Path, mini: Path, etiquetas: list[str] | None = None):
    from PIL import Image, ImageOps
    s = cfg["salida"]
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im, fondo = ajustar_fondo(cfg, im)
    grande = ImageOps.fit(im, (s["ancho"], s["alto"]), Image.LANCZOS, centering=(0.5, 0.45))
    destino.parent.mkdir(parents=True, exist_ok=True)
    if etiquetas and cfg.get("rejilla"):
        # Copia sin rótulos (para revisar la imagen limpia o rotularla en otro idioma).
        grande.save(destino.with_name(destino.stem + "-sin-rotulos.webp"), "WEBP",
                    quality=s["calidad_webp"], method=6)
        grande = rotular(cfg, grande.copy(), etiquetas)
    grande.save(destino, "WEBP", quality=s["calidad_webp"], method=6)
    ImageOps.fit(im, (s["mini_ancho"], s["mini_alto"]), Image.LANCZOS, centering=(0.5, 0.45)).save(
        mini, "WEBP", quality=s["calidad_webp_mini"], method=6)
    return fondo


# --------------------------------------------------------------------------
# Git (rama de revisión)
# --------------------------------------------------------------------------
def guardar_original(cfg: dict, perfil: str, iid: str, png: bytes):
    """El PNG tal como lo entrega OpenAI, en máxima calidad, se deja en _originales/
    (fuera de git). El flujo de GitHub lo sube como descarga adjunta de una
    publicación (config.json, almacenamiento.originales); no entra en el repositorio."""
    if not cfg.get("almacenamiento", {}).get("originales"):
        return
    d = DIR / "_originales" / perfil
    d.mkdir(parents=True, exist_ok=True)
    (d / f"{iid}.png").write_bytes(png)


# --------------------------------------------------------------------------
def git(rev: Path, *a):
    subprocess.run(["git", "-C", str(rev), *a], check=True, stdout=subprocess.DEVNULL)


def guardar_en_rama(rev: Path, mensaje: str, empujar: bool):
    git(rev, "add", "-A", "revision")
    if subprocess.run(["git", "-C", str(rev), "diff", "--cached", "--quiet"]).returncode == 0:
        return
    git(rev, "commit", "-q", "-m", mensaje)
    if empujar:
        git(rev, "push", "-q", "origin", "HEAD:" + os.environ.get("RAMA_REVISION", "imagenes-revision"))


# --------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--perfil", default="fichas")
    ap.add_argument("--ids", default="")
    ap.add_argument("--civilizacion", default="")
    ap.add_argument("--civ", default="", help="Civilización del plan (civilizaciones/<id>/): aplica su tope de gasto")
    ap.add_argument("--epoca", default="")
    ap.add_argument("--categoria", default="")
    ap.add_argument("--texto", default="")
    ap.add_argument("--max", type=int, default=1)
    ap.add_argument("--presupuesto", type=float, default=None)
    ap.add_argument("--calidad", choices=["defecto", "low", "medium", "high", "xhigh"], default="defecto")
    ap.add_argument("--referencias", default="")
    ap.add_argument("--reemplazar", default="")
    ap.add_argument("--simulacion", action="store_true")
    ap.add_argument("--revision", default=str(RAIZ.parent / "revision"))
    ap.add_argument("--no-push", action="store_true")
    args = ap.parse_args()

    cfg = json.loads((DIR / "config.json").read_text(encoding="utf-8"))
    if args.perfil not in cfg["perfiles"]:
        fallo(f"Perfil desconocido «{args.perfil}». Disponibles: " + ", ".join(cfg["perfiles"]))
    cfg.update(cfg["perfiles"][args.perfil])
    if cfg.get("solo_codigo"):
        fallo(f"El perfil «{args.perfil}» no usa OpenAI: se dibuja con herramientas/imagenes/diagrama.py.")
    if args.calidad == "defecto":
        args.calidad = cfg.get("calidad_por_defecto", "high")
    carpeta = cfg["carpeta_publicadas"]
    cat = json.loads((RAIZ / "catalog.json").read_text(encoding="utf-8"))
    rev = Path(args.revision)
    manif_p = rev / "revision" / f"{args.perfil}.json"
    gasto_p = rev / "revision" / "gasto.json"
    manif = cargar_json(manif_p, {})
    gasto = cargar_json(gasto_p, {"meses": {}, "historial": []})
    publicadas = cargar_json(RAIZ / carpeta / f"{args.perfil}.json", {})

    # ---- modo muestras: solo pruebas individuales de identidad visual
    if cfg.get("modo", "muestras") == "muestras":
        if cfg["generacion_masiva_activada"]:
            fallo("config.json está en modo «muestras»: la generación masiva no puede estar activada.")
        if not lista(args.ids):
            fallo("Modo «muestras»: indica en «ids» la prueba o pruebas concretas que quieres generar.")
        if len(lista(args.ids)) > cfg.get("max_muestras_por_ejecucion", 3):
            fallo(f"Modo «muestras»: como máximo {cfg.get('max_muestras_por_ejecucion', 3)} pruebas por ejecución.")
        log("Modo «muestras»: lo generado es una prueba; al aprobarla se guarda como muestra, no se publica.")

    # ---- límites de cantidad
    limite = cfg["max_imagenes_por_ejecucion"] if cfg["generacion_masiva_activada"] else cfg["max_imagenes_sin_masiva"]
    maximo = max(1, min(args.max, limite))
    if args.max > limite:
        log(f"Pediste {args.max} imágenes; el límite actual es {limite}"
            + (" (generación masiva desactivada en config.json)." if not cfg["generacion_masiva_activada"] else "."))

    # ---- reemplazo: solo con autorización explícita y fichas nombradas
    ids_explicitos = set(lista(args.ids))
    autoriza = args.reemplazar.strip() == "REEMPLAZAR"
    if args.reemplazar and not autoriza:
        fallo("Para reemplazar escribe exactamente REEMPLAZAR en el campo de reemplazo.")
    if autoriza and not ids_explicitos:
        fallo("El reemplazo solo se permite indicando las fichas concretas en «ids».")

    refs = list(cfg.get("referencias_fijas", [])) + [r for r in lista(args.referencias)
                                                      if r not in cfg.get("referencias_fijas", [])]
    candidatas = seleccionar(cat, args, cfg)
    elegidas, saltadas = [], []
    for it in candidatas:
        iid = it["id"]
        existe_pub = iid in publicadas or any((RAIZ / carpeta).glob(f"{iid}.*"))
        estado = manif.get(iid, {}).get("estado")
        if existe_pub or estado in ("pendiente", "aprobada"):
            if not (autoriza and iid in ids_explicitos):
                saltadas.append(f"{iid} ({'publicada' if existe_pub else estado})")
                continue
        if estado == "rechazada" and iid not in ids_explicitos:
            saltadas.append(f"{iid} (rechazada; nómbrala en ids para repetirla)")
            continue
        elegidas.append(it)
        if len(elegidas) >= maximo:
            break

    # ---- presupuesto: ciclo de facturación de OpenAI y tope por civilización (presupuesto.py)
    import presupuesto as pres
    mes = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).strftime("%Y-%m")
    ini_c, fin_c = pres.ciclo_de(dt.datetime.now(dt.timezone.utc), cfg)
    ciclo_txt = pres.etiqueta_ciclo(ini_c, fin_c)
    tope_ciclo = cfg["presupuesto"]["mensual_usd"]
    gastado_mes = pres.gasto_en_ciclo(gasto["historial"], cfg)
    tope_civ = cfg["presupuesto"]["por_civilizacion_usd"]
    gastado_civ = pres.gasto_civilizacion(gasto["historial"], args.civ) if args.civ else 0.0
    if args.civ and args.perfil in cfg.get("perfiles_excluidos_produccion", []):
        fallo(f"El perfil «{args.perfil}» no se usa en la producción por civilizaciones.")
    presupuesto_ejec = args.presupuesto if args.presupuesto is not None else cfg["presupuesto_por_ejecucion_usd_por_defecto"]
    est_unidad = coste_estimado(cfg, args.calidad, len(refs))

    resumen(f"## Generación de imágenes · perfil `{args.perfil}` {'(SIMULACIÓN, sin gasto)' if args.simulacion else ''}\n")
    resumen(f"- Modelo: `{cfg['modelo']}` · calidad `{args.calidad}` · complejidad `{cfg.get('complejidad', '—')}`"
            f" · tamaño `{cfg['tamano_api']}`"
            f"{' · referencias: ' + ', '.join(refs) if refs else ''}")
    resumen(f"- Gasto del ciclo de facturación {ciclo_txt}: **{gastado_mes:.3f} USD** de {tope_ciclo:.2f} USD"
            + ("" if cfg["presupuesto"]["ciclo"].get("confirmado") else " (día de inicio del ciclo pendiente de confirmar)"))
    if args.civ:
        resumen(f"- Gasto de la civilización «{args.civ}» (pruebas y regeneraciones incluidas): **{gastado_civ:.3f} USD** de {tope_civ:.2f} USD")
    resumen(f"- Tope de esta ejecución: {presupuesto_ejec:.2f} USD · estimación por imagen (con margen): {est_unidad:.3f} USD")
    resumen(f"- Seleccionadas: {len(elegidas)} · saltadas: {len(saltadas)}\n")
    if saltadas:
        resumen("Saltadas (ya existen o rechazadas): " + ", ".join(saltadas[:30]) + ("…" if len(saltadas) > 30 else ""))
    if not elegidas:
        log("No hay fichas nuevas que generar.")
        resumen("\nNada que generar.")
        return

    hechas, gastado_ejec = 0, 0.0
    servidor = os.environ.get("GITHUB_SERVER_URL", "https://github.com")
    repo = os.environ.get("GITHUB_REPOSITORY", "")
    rama_rev = os.environ.get("RAMA_REVISION", cfg["rama_revision"])

    for it in elegidas:
        iid = it["id"]
        cfg_it = dict(cfg)
        if it.get("formato") and cfg.get("formatos"):
            cfg_it.update(cfg["formatos"][it["formato"]])
        if cfg.get("rejilla", {}).get("columnas") == "auto":
            n = len(it["etiquetas"])
            cfg_it["rejilla"] = {"columnas": n, "filas": 1}
            cfg_it.update(cfg["tamanos_por_numero"][str(n)])
            cfg_it["_n"] = n
        refs_it = refs + [c for c in it.get("coherencia", []) if c not in refs]
        prompt = construir_prompt(cfg_it, it, bool(refs))
        est_it = coste_estimado(cfg, args.calidad, len(refs_it), cfg_it["tamano_api"], prompt)
        sha = hashlib.sha256((cfg["modelo"] + args.calidad + prompt + ",".join(refs_it)).encode()).hexdigest()[:16]

        if args.simulacion:
            log(f"[simulación] {iid} · «{it['t']}» · tamaño {cfg_it['tamano_api']} · coste estimado {est_it:.3f} USD")
            log("---- prompt ----\n" + prompt + "\n----------------")
            resumen(f"### {it['t']} (`{iid}`)\n\n```text\n{prompt}\n```\n")
            hechas += 1
            continue

        if pausa_pedida(cfg):
            log("Pausa solicitada: existe", cfg["archivo_pausa"], "en la rama principal. Me detengo.")
            resumen("\n**Detenido por pausa.** Borra el archivo de pausa y vuelve a lanzar para reanudar.")
            break
        if gastado_ejec + est_it > presupuesto_ejec:
            log("Me detengo: la siguiente imagen superaría el tope de esta ejecución.")
            resumen("\n**Detenido:** se alcanzó el tope de gasto de esta ejecución.")
            break
        if gastado_mes + est_it > tope_ciclo:
            log("Me detengo: la siguiente imagen superaría el presupuesto del ciclo de facturación.")
            resumen("\n**Detenido:** se alcanzó el presupuesto del ciclo de facturación de config.json.")
            break
        if args.civ and gastado_civ + est_it > tope_civ:
            log(f"Me detengo: la siguiente imagen superaría el tope de la civilización «{args.civ}».")
            resumen(f"\n**Detenido:** se alcanzó el tope de {tope_civ:.2f} USD de la civilización «{args.civ}».")
            break
        duplicado = next((k for k, v in manif.items() if v.get("prompt_sha") == sha and k != iid), None)
        if duplicado:
            log(f"Salto {iid}: el mismo prompt ya generó la imagen de {duplicado}.")
            continue

        log(f"Generando {iid} · «{it['t']}»…")
        try:
            png, usage = llamar_api(cfg_it, prompt, args.calidad, refs_it)
        except RuntimeError as e:
            resumen(f"\n**Fallo en `{iid}`:** {e}")
            # Toda incidencia queda registrada en la rama de revisión (revision/incidencias.json):
            # rechazos del filtro de seguridad de OpenAI y errores técnicos. No cuesta nada.
            txt = str(e)
            filtro = any(k in txt.lower() for k in ("safety", "moderation", "rejected", "content policy", "safety_violations"))
            inc_p = rev / "revision" / "incidencias.json"
            inc = cargar_json(inc_p, {"_nota": "Rechazos del filtro de OpenAI y errores técnicos de generación (no tienen coste).", "incidencias": []})
            inc["incidencias"].append({"fecha": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
                                       "perfil": args.perfil, "id": iid, "tipo": "filtro" if filtro else "tecnico",
                                       "mensaje": txt[:500], "prompt_sha": sha, **({"civilizacion": args.civ} if args.civ else {})})
            guardar_json(inc_p, inc)
            guardar_en_rama(rev, f"Incidencia ({'filtro de OpenAI' if filtro else 'técnica'}): {iid}", empujar=not args.no_push)
            fallo(("RECHAZO DEL FILTRO: " if filtro else "ERROR TÉCNICO: ") + txt)
        coste = coste_real(cfg, usage)
        coste_txt = f"{coste:.4f} USD" if coste is not None else "desconocido (se apunta la estimación)"
        coste = coste if coste is not None else est_it

        ruta = rev / "revision" / carpeta / f"{iid}.webp"
        mini = rev / "revision" / carpeta / f"{iid}-mini.webp"
        fondo = a_webp(cfg_it, png, ruta, mini, it.get("etiquetas"))
        guardar_original(cfg, args.perfil, iid, png)
        (rev / "revision" / "prompts" / args.perfil).mkdir(parents=True, exist_ok=True)
        (rev / "revision" / "prompts" / args.perfil / f"{iid}.txt").write_text(prompt + "\n", encoding="utf-8")

        ahora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).replace(microsecond=0).isoformat() + "Z"
        manif[iid] = {
            "estado": "pendiente", "titulo": it["t"], "categoria": it["c"], "epoca": it["e"],
            "archivo": f"{carpeta}/{iid}.webp", "mini": f"{carpeta}/{iid}-mini.webp", "fondo": fondo,
            **({"rotulos": it["etiquetas"]} if it.get("etiquetas") else {}),
            "modelo": cfg["modelo"], "calidad": args.calidad, "complejidad": cfg.get("complejidad"),
            "tamano": cfg_it["tamano_api"], "referencias": refs_it,
            **({"documentacion": it["documentacion"]} if it.get("documentacion") else {}),
            **({"composicion": composicion_de(cfg, it)} if cfg.get("composiciones") else {}),
            "prompt_sha": sha, "coste_usd": round(coste, 4), "fecha": ahora,
            "kb": round(ruta.stat().st_size / 1024, 1),
        }
        m = gasto["meses"].setdefault(mes, {"usd": 0.0, "imagenes": 0})
        m["usd"] = round(m["usd"] + coste, 4)
        m["imagenes"] += 1
        gasto["historial"].append({"fecha": ahora, "perfil": args.perfil, "id": iid, "usd": round(coste, 4), "usage": usage,
                                   "ciclo": ciclo_txt, "tipo": "produccion" if (args.civ or cfg.get("modo") == "definitivo") else "prueba",
                                   "regeneracion": pres.es_regeneracion(gasto["historial"], args.perfil, iid),
                                   **({"civilizacion": args.civ} if args.civ else {})})
        guardar_json(manif_p, manif)
        guardar_json(gasto_p, gasto)
        # Se guarda tras CADA imagen: si se cancela la ejecución, no se pierde lo hecho.
        guardar_en_rama(rev, f"Imagen para revisar: {iid}", empujar=not args.no_push)

        gastado_ejec += coste
        gastado_mes += coste
        gastado_civ += coste
        hechas += 1
        log(f"OK {iid}: {manif[iid]['kb']} KB · coste {coste_txt}" + (f" · fondo {fondo['medido']} → {fondo['final']}" if fondo else ""))
        url = f"{servidor}/{repo}/blob/{rama_rev}/revision/{carpeta}/{iid}.webp"
        resumen(f"- ✅ **{it['t']}** (`{iid}`) · {manif[iid]['kb']} KB · {coste_txt} · [ver imagen]({url})")

    resumen(f"\n**Total:** {hechas} imagen(es) · {gastado_ejec:.4f} USD en esta ejecución · "
            f"{gastado_mes:.4f} USD en el ciclo {ciclo_txt}" + (f" · {gastado_civ:.4f} USD en «{args.civ}»." if args.civ else "."))


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as e:  # cualquier error inesperado, sin volcar variables ni cabeceras
        fallo(f"{type(e).__name__}: {e}")
