#!/usr/bin/env python3
"""Generador de imágenes del canal de Shorts HISTORIA (rama shorts-imagenes).

Flujo:
  1. El equipo sube un pedido en pedidos/<id>.json a esta rama.
  2. GitHub Actions ejecuta este script: genera cada imagen con la API de
     OpenAI (generations, o edits si hay referencias) y la guarda en
     imagenes/<id>/<nombre>.png.
  3. Escribe resultados/<id>.json con el estado y el coste de cada imagen.

Seguridad y gasto:
  - La clave solo se lee de OPENAI_API_KEY y nunca se imprime.
  - Tope mensual (config.json) y tope de imágenes por pedido. Antes de cada
    imagen se comprueba que la estimación no supere el tope; el coste real se
    calcula con el campo 'usage' y se acumula en gasto.json.
  - "simulacion": true en el pedido -> no llama a OpenAI (prueba gratuita).

Formato del pedido:
{
  "id": "2026-12-18-legionario",
  "calidad": "medium",            # opcional: low | medium | high
  "simulacion": false,            # opcional
  "imagenes": [
    {"nombre": "hoja", "tipo": "personaje", "prompt": "legionario romano ...",
     "transparente": false, "referencias": []},
    {"nombre": "piezas", "tipo": "piezas", "prompt": "...",
     "transparente": true, "referencias": ["imagenes/2026-12-18-legionario/hoja.png"]}
  ]
}
tipo: personaje | piezas | fondo | escena. Las referencias son rutas de esta rama
(pueden ser imágenes generadas antes en el mismo pedido).
"""
from __future__ import annotations

import base64
import datetime as dt
import io
import json
import os
import re
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DIR = Path(__file__).resolve().parent
API = "https://api.openai.com/v1/images"
_PATRON = re.compile(r"(sk-[A-Za-z0-9_\-]{4,}|Bearer\s+\S+)")


def limpiar(t) -> str:
    t = str(t)
    k = os.environ.get("OPENAI_API_KEY") or ""
    if len(k) >= 8:
        t = t.replace(k, "***")
    return _PATRON.sub("***", t)


def log(*a):
    print(limpiar(" ".join(str(x) for x in a)), flush=True)


def resumen(md: str):
    p = os.environ.get("GITHUB_STEP_SUMMARY")
    if p:
        with open(p, "a", encoding="utf-8") as f:
            f.write(limpiar(md) + "\n")


def cargar(p: Path, defecto):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else defecto


def guardar(p: Path, datos):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def construir_prompt(cfg: dict, img: dict) -> str:
    tipo = img.get("tipo", "escena")
    partes = [cfg["plantillas"].get(tipo, cfg["plantillas"]["escena"]), img.get("prompt", ""), cfg["estilo"]]
    if tipo in ("personaje", "piezas"):
        partes.append(cfg["proporciones"])
    partes.append(cfg["logica"])
    return "\n\n".join(p.strip() for p in partes if p.strip())


def coste_real(cfg: dict, usage: dict | None, estimado: float) -> float:
    if not usage:
        return estimado
    pr = cfg["precios_por_millon_tokens"]
    det = usage.get("input_tokens_details") or {}
    txt = det.get("text_tokens", usage.get("input_tokens", 0))
    imgin = det.get("image_tokens", 0)
    out = usage.get("output_tokens", 0)
    return round((txt * pr["texto_entrada"] + imgin * pr["imagen_entrada"] + out * pr["imagen_salida"]) / 1e6, 4)


def referencia(ruta: str):
    from PIL import Image
    p = (RAIZ / ruta).resolve()
    if not str(p).startswith(str(RAIZ)) or not p.exists():
        raise RuntimeError(f"Referencia no encontrada: {ruta}")
    im = Image.open(p).convert("RGBA")
    im.thumbnail((1536, 1536))
    b = io.BytesIO()
    im.save(b, "PNG")
    return (p.stem + ".png", b.getvalue(), "image/png")


def llamar(cfg: dict, prompt: str, size: str, calidad: str, transparente: bool, refs: list[str]):
    import requests
    clave = os.environ.get("OPENAI_API_KEY")
    if not clave:
        raise RuntimeError("Falta el secreto OPENAI_API_KEY.")
    cab = {"Authorization": f"Bearer {clave}"}
    campos = {"model": cfg["modelo"], "prompt": prompt, "n": 1, "size": size, "quality": calidad, "output_format": "png"}
    if transparente:
        campos["background"] = "transparent"
    for intento in range(1, 4):
        try:
            if refs:
                archivos = [("image[]", referencia(r)) for r in refs]
                datos = {k: str(v) for k, v in campos.items()}
                r = requests.post(f"{API}/edits", headers=cab, data=datos, files=archivos, timeout=400)
            else:
                cuerpo = dict(campos, moderation=cfg["moderacion"])
                r = requests.post(f"{API}/generations", headers=dict(cab, **{"Content-Type": "application/json"}),
                                  json=cuerpo, timeout=400)
        except requests.RequestException as e:
            log(f"Intento {intento}: error de red ({type(e).__name__}).")
            time.sleep(10 * intento)
            continue
        if r.status_code == 200:
            d = r.json()
            return base64.b64decode(d["data"][0]["b64_json"]), d.get("usage")
        try:
            msg = r.json().get("error", {}).get("message", "")
        except Exception:
            msg = r.text[:300]
        log(f"Intento {intento}: OpenAI respondió {r.status_code}: {msg}")
        if r.status_code == 400 and "background" in msg.lower() and "background" in campos:
            log("El modelo no acepta fondo transparente: se repite con fondo normal (se recorta después).")
            campos.pop("background")
            continue
        if r.status_code in (429, 500, 502, 503, 504) and "quota" not in msg.lower():
            time.sleep(15 * intento)
            continue
        raise RuntimeError(f"OpenAI {r.status_code}: {msg}")
    raise RuntimeError("OpenAI no respondió tras 3 intentos.")


def procesar(cfg: dict, ruta_pedido: Path, gasto: dict) -> dict:
    pedido = json.loads(ruta_pedido.read_text(encoding="utf-8"))
    pid = re.sub(r"[^a-z0-9\-_]", "-", str(pedido.get("id") or ruta_pedido.stem).lower())
    calidad = pedido.get("calidad", cfg["calidad_por_defecto"])
    if calidad not in cfg["precio_estimado_por_imagen"]:
        calidad = cfg["calidad_por_defecto"]
    sim = bool(pedido.get("simulacion"))
    imagenes = pedido.get("imagenes", [])[: cfg["max_imagenes_por_pedido"]]
    mes = dt.date.today().strftime("%Y-%m")
    res = {"id": pid, "pedido": str(ruta_pedido.relative_to(RAIZ)), "simulacion": sim, "calidad": calidad,
           "fecha": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "imagenes": [], "coste_usd": 0.0}
    for img in imagenes:
        nombre = re.sub(r"[^a-z0-9\-_]", "-", str(img.get("nombre", "img")).lower())
        tipo = img.get("tipo", "escena")
        size = img.get("tamano") or cfg["tamanos"].get(tipo, "1024x1536")
        refs = img.get("referencias") or []
        prompt = construir_prompt(cfg, img)
        estimado = (cfg["precio_estimado_por_imagen"][calidad] + len(refs) * cfg["coste_estimado_por_referencia"]) * cfg["margen_estimacion"]
        destino = RAIZ / "imagenes" / pid / f"{nombre}.png"
        ent = {"nombre": nombre, "tipo": tipo, "tamano": size, "ruta": str(destino.relative_to(RAIZ)), "prompt": prompt}
        if gasto.get(mes, 0.0) + estimado > cfg["presupuesto_mensual_usd"]:
            ent["estado"] = "tope_mensual"
            log(f"[{nombre}] No se genera: superaría el tope mensual ({gasto.get(mes, 0):.2f}/{cfg['presupuesto_mensual_usd']} USD).")
            res["imagenes"].append(ent)
            break
        if sim:
            ent["estado"] = "simulacion"
            ent["coste_estimado_usd"] = round(estimado, 4)
            log(f"[{nombre}] Simulación ({tipo}, {size}, {calidad}): ~{estimado:.3f} USD")
            res["imagenes"].append(ent)
            continue
        try:
            png, usage = llamar(cfg, prompt, size, calidad, bool(img.get("transparente")), refs)
            destino.parent.mkdir(parents=True, exist_ok=True)
            destino.write_bytes(png)
            coste = coste_real(cfg, usage, estimado)
            gasto[mes] = round(gasto.get(mes, 0.0) + coste, 4)
            res["coste_usd"] = round(res["coste_usd"] + coste, 4)
            ent.update(estado="ok", coste_usd=coste)
            log(f"[{nombre}] OK -> {ent['ruta']} ({coste:.3f} USD)")
        except Exception as e:
            ent.update(estado="error", error=limpiar(e))
            log(f"[{nombre}] ERROR: {e}")
        res["imagenes"].append(ent)
    return res


def main():
    cfg = cargar(DIR / "config.json", {})
    gasto_p = RAIZ / "gasto.json"
    gasto = cargar(gasto_p, {})
    pendientes = [p for p in sorted((RAIZ / "pedidos").glob("*.json"))
                  if not (RAIZ / "resultados" / p.name).exists()]
    if not pendientes:
        log("No hay pedidos pendientes.")
        return
    resumen("## Imágenes del canal de Shorts\n")
    for p in pendientes:
        res = procesar(cfg, p, gasto)
        guardar(RAIZ / "resultados" / p.name, res)
        guardar(gasto_p, gasto)
        ok = sum(1 for i in res["imagenes"] if i.get("estado") == "ok")
        resumen(f"- **{res['id']}**: {ok}/{len(res['imagenes'])} imágenes, {res['coste_usd']:.2f} USD"
                + (" (simulación)" if res["simulacion"] else ""))
    mes = dt.date.today().strftime("%Y-%m")
    resumen(f"\nGasto del mes {mes}: {gasto.get(mes, 0):.2f} / {cfg['presupuesto_mensual_usd']} USD")


if __name__ == "__main__":
    main()
