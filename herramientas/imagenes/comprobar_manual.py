#!/usr/bin/env python3
"""Comprueba que los 48 diseños del manual de identidad visual de HISTORIA siguen
teniendo las características aprobadas una a una, y que el sistema sigue en modo
de pruebas. No llama a OpenAI ni genera nada.

Uso:  python herramientas/imagenes/comprobar_manual.py
Sale con error si algo no cumple.
"""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from generar import validar_tamano  # noqa: E402

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parent.parent
CFG = json.loads((DIR / "config.json").read_text(encoding="utf-8"))
P = CFG["perfiles"]
REF = "herramientas/imagenes/referencias/guerrero-referencia.webp"
REF_GUERREROS = "herramientas/imagenes/referencias/guerreros-validada-guerrero-sumerio.webp"
VALIDACION = json.loads((DIR / "validacion.json").read_text(encoding="utf-8"))["disenos"] if (DIR / "validacion.json").exists() else {}

H169 = {"2048x1152"}
V23 = {"1280x1920"}
HORIZ = {"1920x1280", "2048x1152"}

# Lo aprobado para cada diseño. Claves:
#   perfil / codigo (script y datos) · tam: tamaños permitidos · perg: fondo pergamino #E9C8A1 (True/False)
#   ref: referencia fija del guerrero · rot: rótulos por código (rejilla) · marg: laterales vacíos para anotar
#   doc: niveles de documentación obligatorios · comp: repertorio de composiciones · claves: textos que deben estar
DISENOS = [
    ("01 Guerreros", "Figura única", dict(perfil="guerreros", tam=V23, perg=True, ref=True, claves=["full"])),
    ("02 Gobernantes", "Medio cuerpo", dict(perfil="gobernantes", tam=V23, perg=False, ref=False,
                                            claves=["half-length", "never be a plain or uniform colour"])),
    ("03 Población civil", "Clases sociales", dict(perfil="poblacion", tam=V23, perg=True, ref=True, rot=True, claves=["SIX", "full body"])),
    ("04 Armas", "A · Objeto", dict(perfil="armas", tam={"1536x1536", "1280x1920", "1920x1280", "2048x1152"}, perg=True, ref=True,
                                    claves=["without corrosion"])),
    ("04 Armas", "C · Sobre el guerrero", dict(codigo=["anotar.py", "equipamiento/guerrero-sumerio.json"], clave="armas_c")),
    ("05 Unidades", "A · Comparación", dict(perfil="unidades", tam=HORIZ, perg=True, ref=True, rot=True, claves=["same scale"])),
    ("05 Unidades", "B · Formación", dict(perfil="formacion", tam=H169, perg=False, claves=["formation"])),
    ("05 Unidades", "C · Organización", dict(codigo=["diagrama.py", "organizacion/legion-romana-alto-imperio.json"], fondo_codigo=True, clave="organizacion")),
    ("06 Vehículos", "A · Vehículo", dict(perfil="vehiculos", tam={"1920x1280", "2048x1152", "1536x1536"}, perg=True, ref=True,
                                          claves=["three-quarter", "original state of use"])),
    ("06 Vehículos", "B · En uso", dict(perfil="vehiculos_uso", tam=H169, perg=False)),
    ("06 Vehículos", "C · Despiece", dict(perfil="despiece", tam=HORIZ, perg=True, ref=True, marg=True,
                                          codigo=["anotar.py", "despiece/carro-de-guerra-sumerio.json"])),
    ("07 Arquitectura", "A · Ciudad", dict(perfil="arq_ciudad", tam=H169, perg=False, claves=["bird's-eye"])),
    ("07 Arquitectura", "B · Edificio", dict(perfil="arq_edificio", tam={"1920x1280", "1536x1536", "1280x1920"}, perg=True, ref=True,
                                             claves=["not as a ruin", "three-quarter"])),
    ("07 Arquitectura", "C · Sección", dict(perfil="arq_seccion", tam={"1920x1280", "2048x1152", "1536x1536"}, perg=True, ref=True, marg=True,
                                            codigo=["anotar.py", "arq_seccion/zigurat-de-ur.json"])),
    ("07 Arquitectura", "D · Interior", dict(perfil="arq_interior", tam=H169, perg=False, claves=["light sources"])),
    ("07 Arquitectura", "E · A pie de calle", dict(perfil="arq_calle", tam=H169, perg=False, claves=["1.70"])),
    ("08 Paisajes", "A · Natural", dict(perfil="pais_natural", tam=H169, perg=False, claves=["No maps"])),
    ("08 Paisajes", "B · Aéreo", dict(perfil="pais_aereo", tam=H169, perg=False, claves=["No maps"])),
    ("08 Paisajes", "C · Habitado", dict(perfil="pais_habitado", tam=H169, perg=False, claves=["No maps"])),
    ("09 Escenas", "A · Acontecimiento", dict(perfil="esc_acontecimiento", tam=H169, perg=False, doc=True, comp=True)),
    ("09 Escenas", "B · Política", dict(perfil="esc_politica", tam=H169, perg=False, doc=True, comp=True)),
    ("09 Escenas", "C · Transformaciones", dict(perfil="esc_transformacion", tam=H169, perg=False, doc=True, comp=True)),
    ("09 Escenas", "D · Crisis", dict(perfil="esc_crisis", tam=H169, perg=False, doc=True, comp=True, claves=["No gore"])),
    ("10 Batallas", "A · Panorámica", dict(perfil="bat_panoramica", tam=H169, perg=False, doc=True, comp=True, claves=["No gore"])),
    ("10 Batallas", "B · Primera línea", dict(perfil="bat_primera_linea", tam=H169, perg=False, doc=True, comp=True, claves=["No gore"])),
    ("10 Batallas", "C · Mapa estratégico", dict(perfil="bat_terreno", tam={"1920x1280"}, claves=["No troops"],
                                                 codigo=["mapa.py", "batallas/qadesh.json"])),
    ("10 Batallas", "D · Fases", dict(codigo=["mapa.py", "batallas/qadesh.json"], fases=True, clave="bat_fases")),
    ("10 Batallas", "E · Comandantes", dict(perfil="bat_comandantes", tam=H169, perg=False, doc=True, comp=True)),
    ("11 Vida cotidiana", "A · Familia", dict(perfil="vida_familiar", tam=H169, perg=False, doc=True, comp=True)),
    ("11 Vida cotidiana", "B · Oficios", dict(perfil="vida_oficios", tam=H169, perg=False, doc=True, comp=True)),
    ("11 Vida cotidiana", "C · Comercio", dict(perfil="vida_comercio", tam=H169, perg=False, doc=True, comp=True)),
    ("11 Vida cotidiana", "D · Alimentación", dict(perfil="vida_alimentacion", tam={"1920x1280"}, perg=True, ref=True, marg=True, doc=True,
                                                   codigo=["anotar.py", "vida_alimentacion/cocina-paleobabilonica.json"])),
    ("11 Vida cotidiana", "E · Ocio", dict(perfil="vida_ocio", tam=H169, perg=False, doc=True, comp=True)),
    ("11 Vida cotidiana", "F · Agricultura", dict(perfil="vida_agricultura", tam=H169, perg=False, doc=True, comp=True)),
    ("12 Religión", "A · Dioses", dict(perfil="rel_dioses", tam=V23, perg=True, ref=True, claves=["full-body"])),
    ("12 Religión", "B · Panteón", dict(perfil="rel_panteon", tam=HORIZ, perg=True, ref=True, rot=True)),
    ("12 Religión", "C · Rituales", dict(perfil="rel_rituales", tam=H169, perg=False, doc=True, comp=True, claves=["cult statues"])),
    ("12 Religión", "D · Sacerdotes", dict(perfil="rel_sacerdotes", tam=V23, perg=True, ref=True, doc=True)),
    ("12 Religión", "E · Mitos", dict(perfil="rel_mitos", tam=H169, perg=False, comp=True, mito=True)),
    ("12 Religión", "F · Objetos", dict(perfil="rel_objetos", tam={"1920x1280"}, perg=True, ref=True, marg=True, doc=True,
                                        codigo=["anotar.py", "rel_objetos/objetos-religiosos-sumerios.json"])),
    ("12 Religión", "G · Funerarias", dict(perfil="rel_funerarias", tam=H169, perg=False, doc=True, comp=True, claves=["No horror"])),
    ("13 Inventos", "A · Invento", dict(perfil="inv_individual", tam={"1536x1536", "1280x1920", "1920x1280", "2048x1152"}, perg=True, ref=True)),
    ("13 Inventos", "B · En uso", dict(perfil="inv_uso", tam=H169, perg=False, doc=True, comp=True)),
    ("13 Inventos", "C · Despiece", dict(perfil="inv_despiece", tam={"1920x1280", "2048x1152", "1536x1536"}, perg=True, ref=True, marg=True, doc=True,
                                         codigo=["anotar.py", "inv_despiece/torno-de-alfarero.json"])),
    ("13 Inventos", "D · Evolución", dict(perfil="inv_evolucion", tam=HORIZ, perg=True, ref=True, rot=True, doc=True, claves=["chronological"])),
    ("13 Inventos", "E · Fabricación", dict(perfil="inv_fabricacion", tam=HORIZ, perg=True, ref=True, rot=True, doc=True)),
    ("13 Inventos", "F · Ciencia", dict(perfil="inv_ciencia", tam=H169, perg=False, doc=True, comp=True)),
    ("13 Inventos", "G · Escritura", dict(perfil="inv_escritura", tam={"1920x1280"}, perg=True, ref=True, doc=True, claves=["BLANK", "No writing"],
                                          codigo=["escritura.py", "inv_escritura/ladrillo-de-ur-namma.json", "fuentes/NotoSansCuneiform-Regular.ttf"])),
]


def tamanos(p):
    t = {p.get("tamano_api", CFG["tamano_api"])} if not (p.get("formatos") or p.get("tamanos_por_numero")) else set()
    for f in (p.get("formatos") or {}).values():
        t.add(f["tamano_api"])
    for f in (p.get("tamanos_por_numero") or {}).values():
        t.add(f["tamano_api"])
    return t


def simula(perfil):
    fichas = sorted((RAIZ / P[perfil]["carpeta_sujetos"]).glob("*.txt"))
    if not fichas:
        return False, "sin ficha de ejemplo"
    for f in fichas:
        r = subprocess.run([sys.executable, str(DIR / "generar.py"), "--perfil", perfil, "--ids", f.stem, "--max", "1",
                            "--presupuesto", "0.5", "--revision", "/tmp/comprobar-rev", "--simulacion"],
                           capture_output=True, text=True)
        if "[simulación]" not in r.stdout or "ERROR" in r.stdout + r.stderr:
            return False, f"{f.stem} no simula"
    return True, ""


def comprobar(spec):
    fallos = []
    n = spec.get("perfil")
    if n:
        p = P.get(n)
        if p is None:
            return ["perfil no registrado"]
        texto = (p.get("prompt_maestro") or "") + " " + (p.get("prohibido") or "")
        if not p.get("prompt_maestro"):
            fallos.append("sin prompt maestro")
        if p.get("calidad_por_defecto", CFG.get("calidad_por_defecto")) not in ("high", "xhigh"):
            fallos.append("calidad no alta")
        if "referencias_fijas" not in p:
            fallos.append("sin lista de referencias propia")
        if not tamanos(p) <= spec["tam"]:
            fallos.append(f"tamaños {sorted(tamanos(p))} fuera de lo aprobado")
        for t in tamanos(p):
            motivo = validar_tamano(t)
            if motivo:
                fallos.append(f"tamaño {t} no válido para el modelo: {motivo}")
        if "perg" in spec:
            tiene = "#E9C8A1" in p.get("prompt_maestro", "")
            if tiene != spec["perg"]:
                fallos.append("fondo de pergamino" + (" ausente" if spec["perg"] else " no aprobado"))
        ref_esperada = REF_GUERREROS     # todos los perfiles sobre pergamino usan el guerrero validado
        if spec.get("ref") and ref_esperada not in p.get("referencias_fijas", []):
            fallos.append("falta la referencia fija del guerrero")
        if spec.get("ref") is False and (REF in p.get("referencias_fijas", []) or REF_GUERREROS in p.get("referencias_fijas", [])):
            fallos.append("lleva la referencia del guerrero sin estar aprobada")
        prohibido = p.get("prohibido", "").lower()
        if "no text" not in prohibido and "no writing" not in prohibido:
            fallos.append("no prohíbe el texto en la imagen")
        if spec.get("rot") and not (p.get("rejilla") and p.get("etiquetas")):
            fallos.append("faltan los rótulos por código")
        if spec.get("marg") and "EMPTY" not in p.get("prompt_maestro", ""):
            fallos.append("no deja los laterales vacíos para anotar")
        if spec.get("doc") and not (p.get("exige_documentacion") and set(p.get("niveles_documentacion", [])) == {"documentado", "mixto", "hipotetico"}):
            fallos.append("no exige DOCUMENTACION")
        if spec.get("mito") and p.get("niveles_documentacion") != ["mito"]:
            fallos.append("no exige DOCUMENTACION: mito")
        if spec.get("comp") and not p.get("composiciones"):
            fallos.append("sin repertorio de composiciones")
        for c in spec.get("claves", []):
            if c.lower() not in texto.lower():
                fallos.append(f"falta «{c}» en el prompt")
        v = VALIDACION.get(n)
        if v:                                       # diseño validado: sus parámetros no pueden cambiar
            par = v["parametros"]
            actual = {"modelo": CFG["modelo"], "calidad": p.get("calidad_por_defecto", CFG.get("calidad_por_defecto")),
                      "complejidad": CFG.get("complejidad"),
                      "calidad_webp": p["salida"]["calidad_webp"], "calidad_webp_mini": p["salida"]["calidad_webp_mini"]}
            for k, val in actual.items():
                if par.get(k) != val:
                    fallos.append(f"validado con {k}={par.get(k)}, ahora {val}")
            if par.get("rotulos_y_filas") and p.get("etiquetas", {}).get("y_filas") != par["rotulos_y_filas"]:
                fallos.append("ha cambiado la posición de los rótulos validada")
            if par.get("tamano") not in tamanos(p):
                fallos.append(f"validado a {par.get('tamano')}, que ya no es un tamaño del perfil")
            if v.get("referencia_definitiva") and v["referencia_definitiva"] not in p.get("referencias_fijas", []):
                fallos.append("no usa su referencia definitiva")
            for f in (v.get("referencia_definitiva"), v.get("prompt_exacto")):
                if f and not (RAIZ / f).exists():
                    fallos.append(f"falta {f}")
        ok, motivo = simula(n)
        if not ok:
            fallos.append(motivo)
    for f in spec.get("codigo", []):
        if not (DIR / f).exists():
            fallos.append(f"falta {f}")
    if spec.get("fondo_codigo") and P.get("organizacion", {}).get("estilo", {}).get("fondo") != "#E9C8A1":
        fallos.append("el esquema no usa el pergamino #E9C8A1")
    return fallos


def main():
    errores = 0
    print(f"Modo: {CFG.get('modo')} · generación masiva: {CFG.get('generacion_masiva_activada')} · modelo: {CFG.get('modelo')}"
          f" · calidad por defecto: {CFG.get('calidad_por_defecto')}")
    print(f"Complejidad: {CFG.get('complejidad')} · WebP: calidad "
          f"{sorted({p['salida']['calidad_webp'] for p in P.values() if p.get('salida')})}")
    if CFG.get("modo") != "muestras" or CFG.get("generacion_masiva_activada"):
        print("ERROR: el sistema debería seguir en modo muestras y sin generación masiva")
        errores += 1
    if CFG.get("modelo") != "gpt-image-2.6-sunburst" or CFG.get("complejidad") != "high" or CFG.get("calidad_por_defecto") not in ("high", "xhigh"):
        print("ERROR: modelo, complejidad o calidad distintos de lo acordado")
        errores += 1
    for cat, dis, spec in DISENOS:
        fallos = comprobar(spec)
        errores += bool(fallos)
        estado = "OK" if not fallos else "FALLA: " + "; ".join(fallos)
        if not fallos and VALIDACION.get(spec.get("perfil") or spec.get("clave")):
            estado += " · VALIDADO VISUALMENTE"
        print(f"{cat:20} {dis:24} {spec.get('perfil') or '(código)':20} {estado}")
    print(f"\n{len(DISENOS)} diseños comprobados · {errores} con problemas · "
          f"{sum(1 for _, _, sp in DISENOS if VALIDACION.get(sp.get('perfil') or sp.get('clave')))} validados visualmente")
    sys.exit(1 if errores else 0)


if __name__ == "__main__":
    main()
