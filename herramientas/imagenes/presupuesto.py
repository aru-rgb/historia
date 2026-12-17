#!/usr/bin/env python3
"""Control del presupuesto de imágenes de HISTORIA.

El gasto se cuenta SIEMPRE desde el historial completo de revision/gasto.json
(pruebas, regeneraciones y producción), nunca desde totales guardados aparte,
así que cambiar el día de inicio del ciclo recalcula todo lo anterior.

- Ciclo: el periodo de renovación de los créditos de OpenAI, que empieza el día
  `presupuesto.ciclo.dia_inicio` de cada mes (hora `zona`), no necesariamente el 1.
- Civilización: suma lo gastado en las imágenes de su plan (civilizaciones/<id>/
  imagenes.json), incluidas las pruebas y regeneraciones que ya se pagaron.

Uso: python herramientas/imagenes/presupuesto.py --gasto RUTA/gasto.json [--civ sumeria]
"""
import argparse
import datetime as dt
import json
from pathlib import Path
from zoneinfo import ZoneInfo

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parent.parent


def config():
    return json.loads((DIR / "config.json").read_text(encoding="utf-8"))


def _fecha(s: str) -> dt.datetime:
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def ciclo_de(momento: dt.datetime, cfg: dict) -> tuple[dt.datetime, dt.datetime]:
    """Inicio (incluido) y fin (excluido) del ciclo de facturación que contiene `momento`."""
    c = cfg["presupuesto"]["ciclo"]
    zona = ZoneInfo(c.get("zona", "UTC"))
    dia = int(c.get("dia_inicio", 1))
    t = momento.astimezone(zona)

    def inicio(anio, mes):
        ultimo = (dt.date(anio + (mes == 12), mes % 12 + 1, 1) - dt.timedelta(days=1)).day
        return dt.datetime(anio, mes, min(dia, ultimo), tzinfo=zona)

    ini = inicio(t.year, t.month)
    if t < ini:
        ini = inicio(t.year - (t.month == 1), (t.month - 2) % 12 + 1)
    fin = inicio(ini.year + (ini.month == 12), ini.month % 12 + 1)
    return ini, fin


def etiqueta_ciclo(ini: dt.datetime, fin: dt.datetime) -> str:
    return f"{ini:%Y-%m-%d} → {fin:%Y-%m-%d}"


def gasto_en_ciclo(historial: list, cfg: dict, momento: dt.datetime | None = None) -> float:
    ini, fin = ciclo_de(momento or dt.datetime.now(dt.timezone.utc), cfg)
    return round(sum(h["usd"] for h in historial if ini <= _fecha(h["fecha"]) < fin), 4)


def claves_plan(civ: str) -> set[tuple[str, str]]:
    """(perfil, id) de las imágenes de IA del plan de una civilización."""
    p = RAIZ / "civilizaciones" / civ / "imagenes.json"
    if not p.exists():
        return set()
    plan = json.loads(p.read_text(encoding="utf-8"))
    return {(r["perfil"], r["ficha"]) for r in plan["recursos"] if r.get("perfil") and r.get("ficha")}


def gasto_civilizacion(historial: list, civ: str) -> float:
    claves = claves_plan(civ)
    return round(sum(h["usd"] for h in historial
                     if h.get("civilizacion") == civ or (h["perfil"], h["id"]) in claves), 4)


def es_regeneracion(historial: list, perfil: str, iid: str) -> bool:
    return any(h["perfil"] == perfil and h["id"] == iid for h in historial)


def informe(historial: list, cfg: dict, civ: str = "") -> str:
    p = cfg["presupuesto"]
    ahora = dt.datetime.now(dt.timezone.utc)
    ini, fin = ciclo_de(ahora, cfg)
    por_ciclo: dict[str, list] = {}
    for h in historial:
        por_ciclo.setdefault(etiqueta_ciclo(*ciclo_de(_fecha(h["fecha"]), cfg)), []).append(h)
    vistos, regen = set(), 0
    for h in sorted(historial, key=lambda x: x["fecha"]):
        k = (h["perfil"], h["id"])
        regen += k in vistos
        vistos.add(k)
    lineas = [f"Ciclo actual: {etiqueta_ciclo(ini, fin)} (día de inicio {p['ciclo']['dia_inicio']}, {p['ciclo'].get('zona', 'UTC')})"
              f"{'' if p['ciclo'].get('confirmado') else ' · día de inicio PENDIENTE DE CONFIRMAR'}",
              f"Gastado en el ciclo actual: {gasto_en_ciclo(historial, cfg):.4f} USD de {p['mensual_usd']:.2f} USD"]
    for k, hs in sorted(por_ciclo.items()):
        pruebas = sum(1 for h in hs if h.get("tipo", "prueba") == "prueba")
        lineas.append(f"  · {k}: {sum(h['usd'] for h in hs):.4f} USD · {len(hs)} imágenes ({pruebas} de prueba)")
    lineas.append(f"Total histórico: {sum(h['usd'] for h in historial):.4f} USD · {len(historial)} imágenes · {regen} regeneraciones")
    if civ:
        lineas.append(f"Civilización «{civ}»: {gasto_civilizacion(historial, civ):.4f} USD de {p['por_civilizacion_usd']:.2f} USD")
    return "\n".join(lineas)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gasto", required=True, help="revision/gasto.json de la rama de revisión")
    ap.add_argument("--civ", default="")
    a = ap.parse_args()
    hist = json.loads(Path(a.gasto).read_text(encoding="utf-8")).get("historial", [])
    print(informe(hist, config(), a.civ))


if __name__ == "__main__":
    main()
