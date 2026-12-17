#!/usr/bin/env python3
"""Revisa las imágenes de la rama de revisión según el modo de config.json.

Modo «muestras» (el actual, mientras se define la identidad visual):
  · Aprobar NO publica. Copia la imagen (y su miniatura y su versión sin rótulos)
    a muestras/<categoría>/<diseño>/ de la rama de revisión y la apunta en
    muestras/indice.json como muestra de referencia aprobada.
  · Nada se copia a img/ ni a la rama principal.

Modo «definitivo» (solo cuando se autorice expresamente, cambiando config.json):
  · Aprobar publica en img/ de la rama principal, como antes.
  · Promover publica una muestra ya aprobada sin volver a generarla (ahorra
    créditos). Exige escribir PUBLICAR.

Rechazar solo marca la imagen como rechazada. Nunca sobrescribe una imagen ya
publicada salvo que se escriba REEMPLAZAR.
"""
import argparse
import datetime as dt
import json
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]


def lista(s):
    return [x.strip() for x in (s or "").split(",") if x.strip()]


def leer(p, defecto):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else defecto


def escribir(p, datos):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def publicar(rev_raiz, origen_rel, cfg, perfil, iid, pub, ahora, reemplazar, mini_rel=None):
    if iid in pub and reemplazar != "REEMPLAZAR":
        sys.exit(f"{iid} ya está publicada. Escribe REEMPLAZAR para sustituirla.")
    destino_dir = RAIZ / cfg["carpeta_publicadas"]
    destino_dir.mkdir(parents=True, exist_ok=True)
    archivos = {}
    for clave, rel in (("img", origen_rel), ("mini", mini_rel)):
        if rel:
            destino = destino_dir / Path(rel).name
            shutil.copyfile(rev_raiz / rel, destino)
            archivos[clave] = str(destino.relative_to(RAIZ))
    pub[iid] = {**archivos, "fecha": ahora}
    print(f"Publicada: {iid} → {archivos['img']}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--perfil", default="fichas")
    ap.add_argument("--aprobar", default="")
    ap.add_argument("--rechazar", default="")
    ap.add_argument("--promover", default="", help="Modo definitivo: publicar muestras ya aprobadas")
    ap.add_argument("--confirmar", default="")
    ap.add_argument("--reemplazar", default="")
    ap.add_argument("--nota", default="", help="Comentario de la revisión (se guarda con la muestra)")
    ap.add_argument("--revision", required=True)
    a = ap.parse_args()

    cfg = json.loads((RAIZ / "herramientas/imagenes/config.json").read_text(encoding="utf-8"))
    modo = cfg.get("modo", "muestras")
    ruta_muestra = cfg.get("rutas_muestras", {}).get(a.perfil, a.perfil)
    cfg.update(cfg["perfiles"][a.perfil])
    rev_raiz = Path(a.revision)
    rev = rev_raiz / "revision"
    manif_p = rev / f"{a.perfil}.json"
    manif = leer(manif_p, {})
    indice_p = rev_raiz / "muestras" / "indice.json"
    indice = leer(indice_p, {})
    pub_p = RAIZ / cfg["carpeta_publicadas"] / f"{a.perfil}.json"
    pub = leer(pub_p, {})

    aprobar, rechazar, promover = lista(a.aprobar), lista(a.rechazar), lista(a.promover)
    errores = [i for i in aprobar + rechazar if i not in manif]
    if errores:
        sys.exit("No están en la rama de revisión: " + ", ".join(errores))
    if promover and modo != "definitivo":
        sys.exit("Promover publica en la web: solo se permite con config.json en modo «definitivo».")
    if modo == "definitivo" and (aprobar or promover) and a.confirmar.strip() != "PUBLICAR":
        sys.exit("Para publicar escribe exactamente PUBLICAR en el campo de confirmación.")

    ahora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).replace(microsecond=0).isoformat() + "Z"
    for iid in rechazar:
        manif[iid].update(estado="rechazada", fecha_revision=ahora)
        print("Rechazada:", iid)

    for iid in aprobar:
        m = manif[iid]
        if modo == "muestras":
            destino = Path("muestras") / ruta_muestra
            (rev_raiz / destino).mkdir(parents=True, exist_ok=True)
            copiados = []
            for clave in ("archivo", "mini"):
                origen = rev / m[clave]
                copiados.append(destino / origen.name)
                shutil.copyfile(origen, rev_raiz / copiados[-1])
            sin_rot = (rev / m["archivo"]).with_name(Path(m["archivo"]).stem + "-sin-rotulos.webp")
            if sin_rot.exists():
                shutil.copyfile(sin_rot, rev_raiz / destino / sin_rot.name)
            indice[f"{a.perfil}/{iid}"] = {
                "perfil": a.perfil, "id": iid, "titulo": m.get("titulo", iid), "categoria": ruta_muestra,
                "img": str(copiados[0]), "mini": str(copiados[1]), "origen": "openai",
                "prompt": f"revision/prompts/{a.perfil}/{iid}.txt", "prompt_sha": m.get("prompt_sha"),
                "modelo": m.get("modelo"), "calidad": m.get("calidad"), "coste_usd": m.get("coste_usd"),
                "estado": "muestra aprobada", "reutilizable": "solo con aprobación expresa",
                "fecha": ahora, "nota": a.nota}
            m.update(estado="muestra", fecha_revision=ahora)
            print(f"Guardada como muestra (no publicada): {iid} → {destino}")
        else:
            publicar(rev, m["archivo"], cfg, a.perfil, iid, pub, ahora, a.reemplazar.strip(), m["mini"])
            m.update(estado="aprobada", fecha_revision=ahora)

    for iid in promover:
        clave = f"{a.perfil}/{iid}"
        if clave not in indice or indice[clave]["estado"] != "muestra aprobada":
            sys.exit(f"{clave} no es una muestra aprobada.")
        publicar(rev_raiz, indice[clave]["img"], cfg, a.perfil, iid, pub, ahora, a.reemplazar.strip(),
                 indice[clave].get("mini"))
        indice[clave].update(estado="promovida a definitiva", fecha_promocion=ahora)

    escribir(manif_p, manif)
    if modo == "muestras" and aprobar:
        escribir(indice_p, dict(sorted(indice.items())))
    if promover:
        escribir(indice_p, dict(sorted(indice.items())))
    if modo == "definitivo" and (aprobar or promover):
        escribir(pub_p, dict(sorted(pub.items())))


if __name__ == "__main__":
    main()
