#!/usr/bin/env python3
"""Plan visual de una civilización de HISTORIA (no gasta nada).

Lee civilizaciones/<civ>/ficha.json (índice y lo que está documentado) y
civilizaciones/<civ>/imagenes.json (los recursos visuales) y completa, para cada
recurso, lo que se deduce del sistema de imágenes:

- diseño del manual (los 48 diseños validados) y tipo: IA, código o IA + código;
- título y nivel de documentación, leídos de la ficha del prompt;
- estado: «validada» (se reutiliza sin regenerar), «ficha lista», «ficha por redactar»;
- imagen validada que se reutiliza (rama de revisión, carpeta validadas/);
- rótulos o anotaciones que la web pinta por código;
- coste: lo ya pagado (pruebas y regeneraciones incluidas) y lo que falta, estimado
  con el coste real del mismo diseño validado.

Además propone los diseños del manual que la civilización aún no usa y que su
documentación permite (--proponer), y escribe un informe legible (plan-visual.md).

Uso:
  python herramientas/civilizaciones/planificar.py sumer [--gasto revision/gasto.json] [--proponer]
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
IMG = RAIZ / "herramientas" / "imagenes"
CIV = RAIZ / "civilizaciones"

# perfil → (código del manual, nombre, tipo, capa de código, apartados donde encaja, requisito de documentación)
DISENOS = {
    "guerreros": ("01", "Guerreros", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "ejercito"),
    "gobernantes": ("02", "Gobernantes", "ia", None, ["formacion", "primeras-etapas-y-consolidacion", "apogeo-y-maxima-expansion", "crisis-y-periodos-intermedios", "etapas-finales", "personajes-importantes"], None),
    "poblacion": ("03", "Población civil", "ia", "rejilla", ["sociedad"], None),
    "armas": ("04 A", "Armas · objeto", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "armas_conservadas"),
    "equipamiento": ("04 C", "Armas · sobre el guerrero", "codigo", "anotaciones", ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "armas_conservadas"),
    "unidades": ("05 A", "Unidades · comparación", "ia", "rejilla", ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "ejercito"),
    "formacion": ("05 B", "Unidades · formación", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "ejercito"),
    "organizacion": ("05 C", "Unidades · organización", "codigo", "diagrama", ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "organizacion_militar"),
    "vehiculos": ("06 A", "Vehículos · vehículo", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales", "economia"], "vehiculos"),
    "vehiculos_uso": ("06 B", "Vehículos · en uso", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales", "economia"], "vehiculos"),
    "despiece": ("06 C", "Vehículos · despiece", "ia+codigo", "anotaciones", ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales", "inventos-y-aportaciones", "cultura"], "vehiculos"),
    "arq_ciudad": ("07 A", "Arquitectura · ciudad", "ia", None, ["sociedad", "cultura", "territorio-y-geografia"], "arquitectura_excavada"),
    "arq_edificio": ("07 B", "Arquitectura · edificio", "ia", None, ["cultura", "formacion", "primeras-etapas-y-consolidacion", "apogeo-y-maxima-expansion", "crisis-y-periodos-intermedios", "etapas-finales"], "arquitectura_excavada"),
    "arq_seccion": ("07 C", "Arquitectura · sección", "ia+codigo", "anotaciones", ["cultura"], "arquitectura_excavada"),
    "arq_interior": ("07 D", "Arquitectura · interior", "ia", None, ["sociedad", "cultura"], "arquitectura_excavada"),
    "arq_calle": ("07 E", "Arquitectura · a pie de calle", "ia", None, ["sociedad"], "arquitectura_excavada"),
    "pais_natural": ("08 A", "Paisajes · natural", "ia", None, ["territorio-y-geografia"], None),
    "pais_aereo": ("08 B", "Paisajes · aéreo", "ia", None, ["territorio-y-geografia"], None),
    "pais_habitado": ("08 C", "Paisajes · habitado", "ia", None, ["territorio-y-geografia", "origenes-y-nacimiento-del-estado"], None),
    "esc_acontecimiento": ("09 A", "Escenas · acontecimiento", "ia", None, ["formacion", "primeras-etapas-y-consolidacion", "apogeo-y-maxima-expansion", "crisis-y-periodos-intermedios", "etapas-finales"], None),
    "esc_politica": ("09 B", "Escenas · política", "ia", None, ["enemigos-y-aliados", "gobierno", "formacion", "primeras-etapas-y-consolidacion", "apogeo-y-maxima-expansion", "crisis-y-periodos-intermedios", "etapas-finales"], None),
    "esc_transformacion": ("09 C", "Escenas · transformaciones", "ia", None, ["formacion", "primeras-etapas-y-consolidacion", "apogeo-y-maxima-expansion", "crisis-y-periodos-intermedios", "etapas-finales", "origenes-y-nacimiento-del-estado"], None),
    "esc_crisis": ("09 D", "Escenas · crisis", "ia", None, ["decadencia-y-caida", "formacion", "primeras-etapas-y-consolidacion", "apogeo-y-maxima-expansion", "crisis-y-periodos-intermedios", "etapas-finales"], None),
    "bat_panoramica": ("10 A", "Batallas · panorámica", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "batallas_documentadas"),
    "bat_primera_linea": ("10 B", "Batallas · primera línea", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "batallas_documentadas"),
    "bat_terreno": ("10 C", "Batallas · mapa estratégico", "ia+codigo", "mapa", ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "batallas_con_desarrollo_conocido"),
    "fases": ("10 D", "Batallas · fases", "codigo", "mapa", ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "batallas_con_desarrollo_conocido"),
    "bat_comandantes": ("10 E", "Batallas · comandantes", "ia", None, ["el-guerrero", "armas-y-equipo", "organizacion-y-unidades", "el-arma-estrella", "tactica-logistica-y-fortalezas", "campanas-y-batallas-principales"], "batallas_con_desarrollo_conocido"),
    "vida_familiar": ("11 A", "Vida cotidiana · familia", "ia", None, ["sociedad"], "vida_cotidiana_documentada"),
    "vida_oficios": ("11 B", "Vida cotidiana · oficios", "ia", None, ["economia", "sociedad"], "vida_cotidiana_documentada"),
    "vida_comercio": ("11 C", "Vida cotidiana · comercio", "ia", None, ["economia", "enemigos-y-aliados"], "vida_cotidiana_documentada"),
    "vida_alimentacion": ("11 D", "Vida cotidiana · alimentación", "ia+codigo", "anotaciones", ["sociedad"], "vida_cotidiana_documentada"),
    "vida_ocio": ("11 E", "Vida cotidiana · ocio", "ia", None, ["sociedad"], "vida_cotidiana_documentada"),
    "vida_agricultura": ("11 F", "Vida cotidiana · agricultura", "ia", None, ["economia", "clima-y-recursos"], "vida_cotidiana_documentada"),
    "rel_dioses": ("12 A", "Religión · dioses", "ia", None, ["religion-y-mitologia"], "religion_documentada"),
    "rel_panteon": ("12 B", "Religión · panteón", "ia", "rejilla", ["religion-y-mitologia"], "religion_documentada"),
    "rel_rituales": ("12 C", "Religión · rituales", "ia", None, ["religion-y-mitologia"], "religion_documentada"),
    "rel_sacerdotes": ("12 D", "Religión · sacerdotes", "ia", None, ["religion-y-mitologia"], "religion_documentada"),
    "rel_mitos": ("12 E", "Religión · mitos", "ia", None, ["religion-y-mitologia", "inventos-y-aportaciones", "cultura"], "mitos"),
    "rel_objetos": ("12 F", "Religión · objetos", "ia+codigo", "anotaciones", ["religion-y-mitologia"], "religion_documentada"),
    "rel_funerarias": ("12 G", "Religión · funerarias", "ia", None, ["religion-y-mitologia", "cultura"], "religion_documentada"),
    "inv_individual": ("13 A", "Inventos · invento", "ia", None, ["inventos-y-aportaciones", "cultura", "economia"], "tecnologia"),
    "inv_uso": ("13 B", "Inventos · en uso", "ia", None, ["inventos-y-aportaciones", "cultura", "economia"], "tecnologia"),
    "inv_despiece": ("13 C", "Inventos · despiece", "ia+codigo", "anotaciones", ["inventos-y-aportaciones", "cultura"], "tecnologia"),
    "inv_evolucion": ("13 D", "Inventos · evolución", "ia", "rejilla", ["inventos-y-aportaciones", "cultura"], "tecnologia"),
    "inv_fabricacion": ("13 E", "Inventos · fabricación", "ia", "rejilla", ["inventos-y-aportaciones", "cultura", "cultura", "cultura"], "tecnologia"),
    "inv_ciencia": ("13 F", "Inventos · ciencia", "ia", None, ["inventos-y-aportaciones", "cultura", "sociedad"], "tecnologia"),
    "inv_escritura": ("13 G", "Inventos · escritura", "ia+codigo", "inscripcion", ["cultura", "las-fuentes"], "escritura"),
}
# Capa de código: dónde están los datos de las anotaciones
CARPETA_ANOT = {"equipamiento": "equipamiento", "organizacion": "organizacion", "fases": "batallas", "bat_terreno": "batallas"}


def leer_json(p: Path, defecto=None):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else defecto


def directivas(perfil: str, ficha: str) -> dict:
    """TITULO, DOCUMENTACION y ETIQUETAS de la ficha del prompt."""
    p = IMG / perfil / f"{ficha}.txt"
    if not p.exists():
        return {}
    d = {}
    for linea in p.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^(TITULO|DOCUMENTACION|ETIQUETAS):\s*(.+)$", linea.strip())
        if m:
            d[m.group(1).lower()] = m.group(2).strip()
    return d


_MANIF: dict = {}


def manifiesto_revision(perfil: str) -> dict:
    """Manifiesto de la rama de revisión (imágenes generadas pendientes de aprobar)."""
    if perfil not in _MANIF:
        _MANIF[perfil] = {}
        for ref in ("origin/imagenes-revision", "FETCH_HEAD"):
            r = subprocess.run(["git", "-C", str(RAIZ), "show", f"{ref}:revision/{perfil}.json"], capture_output=True, text=True)
            if r.returncode == 0:
                try:
                    _MANIF[perfil] = json.loads(r.stdout)
                    break
                except json.JSONDecodeError:
                    pass
    return _MANIF[perfil]


def incidencias_revision() -> list:
    for ref in ("origin/imagenes-revision", "FETCH_HEAD"):
        r = subprocess.run(["git", "-C", str(RAIZ), "show", f"{ref}:revision/incidencias.json"], capture_output=True, text=True)
        if r.returncode == 0:
            try:
                return json.loads(r.stdout).get("incidencias", [])
            except json.JSONDecodeError:
                pass
    return []


def historial_gasto(ruta: str | None) -> list:
    if ruta:
        return leer_json(Path(ruta), {}).get("historial", [])
    for ref in ("origin/imagenes-revision", "FETCH_HEAD"):
        r = subprocess.run(["git", "-C", str(RAIZ), "show", f"{ref}:revision/gasto.json"], capture_output=True, text=True)
        if r.returncode == 0:
            try:
                return json.loads(r.stdout).get("historial", [])
            except json.JSONDecodeError:
                pass
    return []


def completar(civ: str, historial: list) -> tuple[dict, dict, list]:
    ficha = leer_json(CIV / civ / "ficha.json")
    plan = leer_json(CIV / civ / "imagenes.json")
    if not ficha or not plan:
        sys.exit(f"Faltan ficha.json o imagenes.json en civilizaciones/{civ}/")
    val = leer_json(IMG / "validacion.json", {"disenos": {}})["disenos"]
    cfg = leer_json(IMG / "config.json")
    apartados = {a["id"]: a for a in ficha["apartados"]}
    avisos = []
    for r in plan["recursos"]:
        perfil = r["perfil"]
        cod, nombre, tipo, capa, _, _ = DISENOS[perfil]
        r["diseno"] = f"{cod} · {nombre}"
        r["tipo"] = tipo
        a = apartados.get(r["apartado"])
        if not a:
            avisos.append(f"{r['id']}: el apartado «{r['apartado']}» no está en el índice")
        elif r.get("subapartado") and r["subapartado"] not in {s["id"] for s in a["subapartados"]}:
            avisos.append(f"{r['id']}: el subapartado «{r['subapartado']}» no está en «{r['apartado']}»")
        elif not a["admite_imagenes"]:
            avisos.append(f"{r['id']}: «{a['titulo']}» no lleva imágenes")
        d = directivas(perfil, r["ficha"]) if tipo != "codigo" else {}
        if d.get("titulo"):
            r.setdefault("titulo", {})["es"] = d["titulo"]
        if d.get("documentacion"):
            r["documentacion"] = d["documentacion"]
        # Toda reconstrucción hecha con IA se identifica como tal, sea cual sea su documentación.
        r["aviso_ia"] = tipo != "codigo" or perfil == "equipamiento"
        # Capa que pinta la web: rejilla (ETIQUETAS), anotaciones, inscripción o mapa (JSON de datos)
        if capa == "rejilla":
            r["rotulos"] = [e.strip() for e in d.get("etiquetas", "").split("|") if e.strip()] or r.get("rotulos", [])
        elif capa:
            carpeta = CARPETA_ANOT.get(perfil, perfil)
            datos = IMG / carpeta / f"{r.get('datos', r['ficha'])}.json"
            r["capa_codigo"] = {"tipo": capa, "datos": str(datos.relative_to(RAIZ)), "existe": datos.exists()}
            if not datos.exists():
                avisos.append(f"{r['id']}: faltan los datos de la capa de código ({datos.relative_to(RAIZ)})")
        # Estado e imagen reutilizada
        v = val.get(perfil if perfil not in ("equipamiento", "fases") else {"equipamiento": "armas_c", "fases": "bat_fases"}[perfil])
        if r.get("definitiva"):
            dfn = r["definitiva"]
            r["estado"] = "definitiva"
            r["imagen"] = {"rama": dfn["rama"], "archivo": dfn.get("archivo_web", dfn["archivo"]),
                           "calidad": dfn.get("parametros", {}).get("calidad"), "tamano": dfn.get("parametros", {}).get("tamano")}
        elif v and v["imagen_validada"]["id"] == r["ficha"]:
            r["estado"] = "validada"
            r["imagen"] = {"rama": v["imagen_validada"]["rama"], "archivo": v["imagen_validada"]["archivo"],
                           "calidad": v.get("parametros", {}).get("calidad"), "tamano": v.get("parametros", {}).get("tamano")}
        elif tipo != "codigo" and r["ficha"] in manifiesto_revision(perfil) and \
                manifiesto_revision(perfil)[r["ficha"]].get("estado") not in ("rechazada",):
            m = manifiesto_revision(perfil)[r["ficha"]]
            r["estado"] = "pendiente de revisión"
            r["imagen"] = {"rama": "imagenes-revision", "archivo": "revision/" + m["archivo"], "calidad": m.get("calidad"),
                           "tamano": m.get("tamano"), "prompt_sha": m.get("prompt_sha"), "coste_usd": m.get("coste_usd")}
        elif tipo != "codigo" and any(i["perfil"] == perfil and i["id"] == r["ficha"] for i in incidencias_revision()):
            ult = [i for i in incidencias_revision() if i["perfil"] == perfil and i["id"] == r["ficha"]][-1]
            r["estado"] = "rechazada por el filtro" if ult["tipo"] == "filtro" else "error técnico"
            r["incidencia"] = {"fecha": ult["fecha"], "tipo": ult["tipo"], "mensaje": ult["mensaje"][:300]}
        elif tipo == "codigo":
            r["estado"] = "codigo listo" if r.get("capa_codigo", {}).get("existe") else "datos por preparar"
        elif (IMG / perfil / f"{r['ficha']}.txt").exists():
            r["estado"] = "ficha lista"
        else:
            r["estado"] = "ficha por redactar"
        if r.get("imagen") and r.get("ajuste_imagen") and not r.get("definitiva"):
            # versión retocada sin regenerar (p. ej. márgenes abiertos con ajustar_margenes.py)
            r["imagen"]["original"] = r["imagen"]["archivo"]
            r["imagen"]["archivo"] = r["ajuste_imagen"]["archivo"]
        # Coste: pagado (todo el historial de esa imagen) y estimado para lo que falta
        pagado = sum(h["usd"] for h in historial if h["perfil"] == perfil and h["id"] == r["ficha"])
        veces = sum(1 for h in historial if h["perfil"] == perfil and h["id"] == r["ficha"])
        ref = val.get(perfil, {}).get("coste_real_usd") if perfil in val else None
        calidad = cfg["perfiles"].get(perfil, {}).get("calidad_por_defecto", cfg["calidad_por_defecto"])
        r["coste"] = {"pagado_usd": round(pagado, 4), "generaciones": veces,
                      "calidad": calidad if tipo != "codigo" else None,
                      "estimado_usd": 0.0 if r["estado"] in ("validada", "pendiente de revisión", "definitiva") or tipo == "codigo" else round(ref or 0.0, 4)}
    plan["resumen"] = resumir(plan, cfg)
    return ficha, plan, avisos


def resumir(plan: dict, cfg: dict) -> dict:
    rs = plan["recursos"]
    falta = [r for r in rs if r["estado"] not in ("validada", "pendiente de revisión", "definitiva") and r["tipo"] != "codigo"]
    est = sum(r["coste"]["estimado_usd"] for r in falta)
    pagado = sum(r["coste"]["pagado_usd"] for r in rs)
    margen = cfg["presupuesto"].get("margen_regeneraciones", 0.25)
    return {"recursos": len(rs),
            "por_estado": {e: sum(1 for r in rs if r["estado"] == e) for e in sorted({r["estado"] for r in rs})},
            "con_ia": sum(1 for r in rs if r["tipo"] != "codigo"), "solo_codigo": sum(1 for r in rs if r["tipo"] == "codigo"),
            "pagado_usd": round(pagado, 4), "pendiente_estimado_usd": round(est, 4),
            "pendiente_con_regeneraciones_usd": round(est * (1 + margen), 4),
            "total_previsto_usd": round(pagado + est * (1 + margen), 4),
            "tope_civilizacion_usd": cfg["presupuesto"]["por_civilizacion_usd"]}


def proponer(ficha: dict, plan: dict) -> list[str]:
    usados = {r["perfil"] for r in plan["recursos"]}
    doc = ficha.get("documentacion", {})
    ids = {a["id"] for a in ficha["apartados"] if a["admite_imagenes"]}
    out = []
    for perfil, (cod, nombre, _, _, aps, req) in DISENOS.items():
        if perfil in usados:
            continue
        ok = not req or bool(doc.get(req))
        destino = [a for a in aps if a in ids]
        out.append(f"{cod} {nombre}: " + (f"posible en {', '.join(destino)}" if ok and destino
                                          else f"no se propone (falta documentación: {req})" if not ok else "sin apartado"))
    return out


def informe(ficha: dict, plan: dict, avisos: list, sugerencias: list) -> str:
    rs = plan["recursos"]
    s = plan["resumen"]
    tit = {a["id"]: a["titulo"] for a in ficha["apartados"]}
    sub = {x["id"]: x["titulo"] for a in ficha["apartados"] for x in a["subapartados"]}
    L = [f"# Plan visual · {ficha['nombre']}", "",
         f"{s['recursos']} recursos ({s['con_ia']} con IA, {s['solo_codigo']} solo con código) · " +
         " · ".join(f"{v} {k}" for k, v in s["por_estado"].items()), "",
         f"Pagado hasta ahora por imágenes de este plan (pruebas y regeneraciones incluidas): {s['pagado_usd']:.2f} USD  ",
         f"Falta por generar, estimado con el coste real de cada diseño validado: {s['pendiente_estimado_usd']:.2f} USD "
         f"({s['pendiente_con_regeneraciones_usd']:.2f} USD con un margen de regeneraciones)  ",
         f"Total previsto: {s['total_previsto_usd']:.2f} USD de un tope de {s['tope_civilizacion_usd']:.2f} USD", ""]
    actual = None
    for r in sorted(rs, key=lambda r: (list(tit).index(r["apartado"]) if r["apartado"] in tit else 99, r.get("orden", 0))):
        if r["apartado"] != actual:
            actual = r["apartado"]
            L += ["", f"## {tit.get(actual, actual)}", "", "| Recurso | Diseño | Lugar | Estado | Coste |", "|---|---|---|---|---|"]
        c = r["coste"]
        coste = (f"pagado {c['pagado_usd']:.3f}" if c["pagado_usd"] else "") + \
                (f"{' · ' if c['pagado_usd'] else ''}falta ≈ {c['estimado_usd']:.3f} ({c['calidad']})" if c["estimado_usd"] else "")
        L.append(f"| {r.get('titulo', {}).get('es', r['ficha'])} | {r['diseno']} | {sub.get(r.get('subapartado'), 'inicio del apartado')} "
                 f"| {r['estado']} | {coste or '—'} |")
    if avisos:
        L += ["", "## Avisos", ""] + [f"- {a}" for a in avisos]
    if sugerencias:
        L += ["", "## Diseños del manual que este plan no usa", ""] + [f"- {x}" for x in sugerencias]
    return "\n".join(L) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("civ")
    ap.add_argument("--gasto", help="revision/gasto.json (por defecto, el de la rama de revisión)")
    ap.add_argument("--proponer", action="store_true")
    a = ap.parse_args()
    ficha, plan, avisos = completar(a.civ, historial_gasto(a.gasto))
    (CIV / a.civ / "imagenes.json").write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    texto = informe(ficha, plan, avisos, proponer(ficha, plan) if a.proponer else [])
    (CIV / a.civ / "plan-visual.md").write_text(texto, encoding="utf-8")
    print(texto)


if __name__ == "__main__":
    main()
