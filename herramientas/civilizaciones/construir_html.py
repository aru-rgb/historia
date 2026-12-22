#!/usr/bin/env python3
"""Genera el documento HTML de una civilización desde ficha.json + imagenes.json.

- Un <h2> por apartado y un <h3> por subapartado, con su texto (o «en preparación»).
- Cada imagen del plan va en su apartado o subapartado, en el orden del plan, con:
  · variantes WebP con srcset (rutas bajo almacenamiento.base_url; la de 2048 px
    solo si hay almacenamiento externo), medidas fijas y carga diferida;
  · rótulos, identificaciones y anotaciones como texto real en una capa SVG
    (capa_svg.py), traducibles; la imagen servida es siempre la versión limpia;
  · pie con título, descripción, aviso de IA (siempre), nivel de documentación,
    aviso de rigor propio y, para el lector de pantalla, la lista de identificaciones.
- Un idioma por ejecución (--idioma); los textos que falten salen en español.

Salida: en modo «muestras», vista-previa/docs/<civ>.html (fragmento, como los
documentos de docs/) y vista-previa/docs/<civ>-vista.html (página completa para
mirarla en el navegador). En modo «definitivo», docs/<civ>.html o docs/<idioma>/<civ>.html.
"""
import argparse
import json
import re
import subprocess
from html import escape
from pathlib import Path

import capa_svg
import esquemas

RAIZ = Path(__file__).resolve().parents[2]
IMG = RAIZ / "herramientas" / "imagenes"

T = {
    "pendiente_texto": {"es": "Apartado en preparación.", "en": "Section in preparation.", "ca": "Apartat en preparació.", "fr": "Section en préparation."},
    "imagen_pendiente": {"es": "Imagen pendiente", "en": "Image pending", "ca": "Imatge pendent", "fr": "Image en attente"},
    "hipotetico": {"es": "reconstrucción hipotética", "en": "hypothetical reconstruction", "ca": "reconstrucció hipotètica", "fr": "reconstitution hypothétique"},
    "aviso": {
        None: {"es": "Reconstrucción generada con IA a partir de hallazgos y fuentes de la época.",
               "en": "AI-generated reconstruction based on finds and sources of the period.",
               "ca": "Reconstrucció generada amb IA a partir de troballes i fonts de l'època.",
               "fr": "Reconstitution générée par IA à partir de découvertes et de sources de l'époque."},
        "documentado": {"es": "Reconstrucción generada con IA a partir de fuentes bien documentadas.",
                        "en": "AI-generated reconstruction based on well-documented sources.",
                        "ca": "Reconstrucció generada amb IA a partir de fonts ben documentades.",
                        "fr": "Reconstitution générée par IA à partir de sources bien documentées."},
        "mixto": {"es": "Reconstrucción generada con IA: lo esencial está documentado; algunos detalles son hipotéticos.",
                  "en": "AI-generated reconstruction: the essentials are documented; some details are hypothetical.",
                  "ca": "Reconstrucció generada amb IA: l'essencial està documentat; alguns detalls són hipotètics.",
                  "fr": "Reconstitution générée par IA : l'essentiel est documenté ; certains détails sont hypothétiques."},
        "hipotetico": {"es": "Reconstrucción hipotética generada con IA, basada en indicios indirectos.",
                       "en": "Hypothetical AI-generated reconstruction based on indirect evidence.",
                       "ca": "Reconstrucció hipotètica generada amb IA, basada en indicis indirectes.",
                       "fr": "Reconstitution hypothétique générée par IA, fondée sur des indices indirects."},
        "mito": {"es": "Representación de un relato mitológico, generada con IA: no muestra hechos históricos.",
                 "en": "AI-generated depiction of a myth: it does not show historical events.",
                 "ca": "Representació d'un relat mitològic, generada amb IA: no mostra fets històrics.",
                 "fr": "Représentation d'un récit mythologique, générée par IA : elle ne montre pas des faits historiques."},
    },
    "esquema": {"es": "Esquema dibujado para HISTORIA con datos de las fuentes citadas.", "en": "Diagram drawn for HISTORIA from the cited sources.",
                "ca": "Esquema dibuixat per a HISTORIA amb dades de les fonts citades.", "fr": "Schéma dessiné pour HISTORIA d'après les sources citées."},
    "figura": {"es": "Figura", "en": "Figure", "ca": "Figura", "fr": "Figure"},
    "fuente": {"es": "Fuentes", "en": "Sources", "ca": "Fonts", "fr": "Sources"},
    "ampliar": {"es": "Ampliar imagen", "en": "Enlarge image", "ca": "Amplia la imatge", "fr": "Agrandir l'image"},
    "cerrar": {"es": "Cerrar", "en": "Close", "ca": "Tanca", "fr": "Fermer"},
    "codigo": {"es": "Rótulos añadidos sobre una reconstrucción generada con IA.",
               "en": "Labels added to an AI-generated reconstruction.",
               "ca": "Rètols afegits sobre una reconstrucció generada amb IA.",
               "fr": "Légendes ajoutées sur une reconstitution générée par IA."},
}

CSS = """<style>
figure.ia{margin:48px 0;clear:both}figure.ia.lat{float:right;clear:right;width:44%;margin:8px 0 24px 32px}figure.ia.lat.izq{float:left;clear:left;margin:8px 32px 24px 0}figure.ia.med{width:58%;margin-left:auto;margin-right:auto}figure.ia.est{width:34%;margin-left:auto;margin-right:auto}
@media (max-width:760px){figure.ia.est{width:60%}figure.ia.lat,figure.ia.lat.izq,figure.ia.med{float:none;width:auto;margin:36px 0}}
.ia .ia-m{position:relative;width:100%;container-type:inline-size}.ia .ia-l{position:relative}.ia .ia-m img{display:block;width:100%;height:auto;border-radius:4px;box-shadow:0 6px 24px rgba(0,0,0,.14)}
.ia .ia-c{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;font-family:Outfit,Inter,sans-serif}
.ia details{position:relative}.ia summary{list-style:none;cursor:zoom-in;display:block}.ia summary::-webkit-details-marker{display:none}
.ia summary .ia-lupa{position:absolute;right:10px;top:10px;width:30px;height:30px;border-radius:50%;background:rgba(28,27,25,.62);color:#fff;display:flex;align-items:center;justify-content:center;font:600 17px/1 Outfit,sans-serif;opacity:.85}
.ia summary:focus-visible{outline:2px solid #9A3B2C;outline-offset:4px}
.ia .ia-c{display:none}.ia .ia-p{position:absolute;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#FFF8E8;border:1.5px solid #3E2C1E;color:#2A1C10;font:700 12.5px/19px Outfit,sans-serif;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.35)}
.ia .ia-fila{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px;margin-top:10px;font:400 12.5px/1.3 Outfit,sans-serif;color:#4A3524;text-align:center}.ia .ia-fila b{display:block;font-weight:600;font-size:13px}
.ia .ia-gr .ia-c{display:block}.ia .ia-gr .ia-p~.ia-c{display:none}
@container (max-width:430px){.ia .ia-p{width:18px;height:18px;font-size:11px;line-height:15px}.ia .ia-fila{font-size:11.5px;gap:5px}.ia .ia-fila b{font-size:12px;overflow-wrap:anywhere}}
@container (max-width:560px){.ia .ia-gr .ia-r{font-size:42px;letter-spacing:0;font-weight:600}}
@container (min-width:940px){.ia .ia-c{display:block}.ia .ia-p,.ia .ia-fila{display:none}}
@container (min-width:640px){.ia .ia-gr .ia-p~.ia-c{display:block}.ia .ia-gr .ia-p{display:none}}
.ia .ia-id{margin:10px 0 0;padding:0;list-style:none;counter-reset:id;columns:2;column-gap:24px;font-size:13px;line-height:1.45;color:#2E2B26}.ia .ia-id li,.page .ia .ia-id li{counter-increment:id;position:relative;padding-left:26px;margin:0 0 6px;break-inside:avoid;font-size:13px;line-height:1.45}
.ia .ia-id li::before{content:counter(id);position:absolute;left:0;top:0;width:18px;height:18px;border-radius:50%;border:1.3px solid #3E2C1E;background:#FFF8E8;color:#2A1C10;font:700 11px/16px Outfit,sans-serif;text-align:center}@media (max-width:480px){.ia .ia-id{columns:1}}
.ia details[open] summary::before{content:"";position:fixed;inset:0;z-index:1001;cursor:zoom-out}
.ia details[open] summary::after{content:"×";position:fixed;top:12px;right:22px;z-index:1002;color:#fff;font:300 44px/1 Outfit,sans-serif;pointer-events:none}
.ia .ia-zv{position:fixed;inset:0;z-index:1000;background:rgba(16,14,12,.97);display:flex;align-items:center;justify-content:center;padding:4vh 3vw}
.ia .ia-zv .ia-m{width:min(94vw,calc(92vh*var(--ar)))}.ia .ia-zv img{box-shadow:none;border-radius:2px}
.ia figcaption,.page .ia figcaption{font-size:13.5px;line-height:1.55;margin-top:12px;color:#4A4339}.ia figcaption b{color:#1C1B19}.ia .ia-n{font-weight:600;letter-spacing:.02em;color:#7A6048;margin-right:4px}
.ia .ia-fu{display:block;margin-top:5px;font-size:12.5px;color:#6B655A}.ia .ia-av{display:block;margin-top:6px;font-size:12.5px;color:#7A6048}
.ia .ia-av::before{content:"IA";display:inline-block;margin-right:6px;padding:0 5px;border:1px solid currentColor;border-radius:3px;font-size:10.5px;font-weight:600;letter-spacing:.06em}
.ia .ia-ri{display:block;margin-top:4px;font-size:12.5px;color:#9A3B2C}.ia .ia-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.ia .ia-pend{display:flex;align-items:center;justify-content:center;aspect-ratio:16/9;border:2px dashed #C9B28E;border-radius:4px;color:#8A6A4A;font:500 15px Outfit,sans-serif;text-align:center;padding:12px}
.ia .ia-tr{margin:10px 0 0;padding-left:20px;font-size:13px}.ia .ia-tr i{color:#6B5038}
.ia .ia-av-no::before{content:none}.ia-ref{white-space:nowrap}.ia .ia-m>svg{display:block;width:100%;height:auto}
section.hoja[data-p]:not(.perg){background:#fff!important;border-top:4px solid var(--hp)!important}section.hoja[data-p] h2{color:var(--hp)!important}section.hoja[data-p] .hb{background:var(--hp)!important}section.hoja[data-p] .box{background:#fff}
@media (max-width:760px){.page .sm-tab{display:block;overflow-x:auto;-webkit-overflow-scrolling:touch;font-size:13.5px}.page .sm-tab td,.page .sm-tab th{min-width:120px}.page .sm-tab td:first-child,.page .sm-tab th:first-child{min-width:96px}.sm-myth{grid-template-columns:1fr}.sm-myth .r{border-left:0!important}}
.hoja.perg{background-color:#EAD3A8!important;background-image:radial-gradient(ellipse at 50% 40%,rgba(255,248,230,.55) 0%,rgba(255,248,230,0) 55%),radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0) 60%,rgba(110,70,25,.28) 100%),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .3 0 0 0 0 .12 0 0 0 .22 0'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23n)'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='900' height='900'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.008' numOctaves='3' seed='7'/%3E%3CfeColorMatrix values='0 0 0 0 .55 0 0 0 0 .38 0 0 0 0 .15 0 0 0 .35 -.05'/%3E%3C/filter%3E%3Crect width='900' height='900' filter='url(%23m)'/%3E%3C/svg%3E");border-top:0!important;box-shadow:inset 0 0 0 1px rgba(120,80,30,.35),inset 0 0 0 7px #EAD3A8,inset 0 0 0 8px rgba(150,105,45,.45)}
.hoja.perg p{color:#3B2A17!important}
.hoja.perg h2{color:#6B4416!important;border-bottom-color:rgba(107,68,22,.4)!important}
.hoja.perg .hb{background:#8A5A1E}.hoja.perg p b{color:#5A3510}.hoja.perg p.nota{border-left-color:#8A5A1E;color:#6B4E2E!important}
.ia-pt{color:#8A6A4A;font-style:italic}.ia-fin{clear:both}
</style>"""


def tx(v, idioma):
    return capa_svg.tx(v, idioma)


def json_de(p: Path, defecto=None):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else defecto


def configuracion() -> dict:
    """config.json completo si ya trae los perfiles de documento; si no, la parte guardada en config_documento.json."""
    cfg = json_de(IMG / "config.json", {})
    return cfg if "almacenamiento" in cfg else json_de(Path(__file__).resolve().parent / "config_documento.json")


def variantes(r, w_info, alm):
    srcset = []
    for v in w_info["variantes"]:
        base = alm["base_url_externo"] if v.get("almacen") == "externo" else alm["base_url"]
        if base:
            srcset.append((f'{base}{v["archivo"]}', v["ancho"], bool(v.get("solo_ampliar"))))
    return sorted(srcset, key=lambda x: x[1])


def figura(r: dict, web: dict, cfg: dict, idioma: str, pendientes: bool, lado: str = "") -> str:
    """Figura enciclopédica: número, imagen con rótulos traducibles en SVG, ampliación sin JavaScript
    (<details>: los documentos se cargan con innerHTML y la web usa el # para navegar) y pie completo."""
    alm = cfg["almacenamiento"]
    titulo = tx(r.get("titulo", r["ficha"]), idioma)
    desc = tx(r.get("descripcion", ""), idioma)
    etiqueta = f'{tx(T["figura"], idioma)} @@N:{r["id"]}@@.'
    w_info = web.get(r["id"])
    if not w_info:
        if not pendientes:
            return ""
        return (f'<figure class="ia" id="{r["id"]}"><div class="ia-pend">{escape(tx(T["imagen_pendiente"], idioma))} · '
                f'{escape(titulo)}<br>{escape(r["diseno"])} · {escape(r["estado"])}</div>'
                f'<figcaption><span class="ia-n">{escape(etiqueta)}</span><b>{escape(titulo)}</b>. {escape(desc)}</figcaption></figure>')
    W, H = w_info["ancho"], w_info["alto"]
    srcset = variantes(r, w_info, alm)
    principal = max((s for s in srcset if s[1] <= 1600), key=lambda s: s[1])[0]
    grande = srcset[-1][0]
    capa, marcas, fila, leyenda, zoom_cls = "", "", "", "", ""
    if r.get("rotulos"):
        capa, lista, filas = capa_svg.rejilla(r.get("rotulos_i18n", {}).get(idioma, r["rotulos"]), cfg["perfiles"][r["perfil"]],
                                              W, H, idioma, r.get("rotulos_x"))
        if filas == 1:
            fila = (f'<div class="ia-fila" style="--n:{len(lista)}">' + "".join(
                f'<span><b>{escape(x["nombre"])}</b>{(" " + escape(x["detalle"])) if x["detalle"] else ""}</span>' for x in lista) + "</div>")
        else:
            zoom_cls = " ia-gr"          # varias filas: el rótulo sigue bajo cada figura, con letra mayor en estrecho
    elif r.get("capa_codigo", {}).get("tipo") == "anotaciones":
        capa, lista = capa_svg.anotaciones(json_de(RAIZ / r["capa_codigo"]["datos"]), W, H, idioma)
        marcas = "".join(f'<span class="ia-p" style="left:{x["punto"][0] * 100:.2f}%;top:{x["punto"][1] * 100:.2f}%" aria-hidden="true">{k}</span>'
                         for k, x in enumerate(lista, 1))
        hip = f' <i>({escape(tx(T["hipotetico"], idioma))})</i>'
        leyenda = '<ol class="ia-id">' + "".join(f'<li>{escape(x["nombre"])}{hip if x["hipotetico"] else ""}</li>' for x in lista) + "</ol>"
        if W / H < 1.15:
            zoom_cls = " ia-gr"
    transcripcion = ""
    if r.get("capa_codigo", {}).get("tipo") == "inscripcion":
        d = json_de(RAIZ / r["capa_codigo"]["datos"])
        transcripcion = '<ol class="ia-tr">' + "".join(
            f'<li><i>{escape(t["translit"])}</i>: {escape(tx(t["traduccion"], idioma))}</li>' for t in d.get("transcripcion", [])) + "</ol>"
    svg = marcas + (f'<svg class="ia-c" viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">{capa}</svg>' if capa else "")
    nivel = r.get("documentacion")
    aviso = tx(T["aviso"].get(nivel, T["aviso"][None]), idioma)
    if r["tipo"] == "codigo":
        aviso = tx(T["codigo"], idioma)
    rigor = f'<span class="ia-ri">{escape(tx(r["aviso_rigor"], idioma))}</span>' if r.get("aviso_rigor") else ""
    fuentes = (f'<span class="ia-fu">{escape(tx(T["fuente"], idioma))}: {escape(tx(r["fuentes"], idioma))}</span>' if r.get("fuentes") else "")
    alt = f"{titulo}. {desc}".strip()
    clase = "ia" + {"": "", "med": " med", "izq": " lat izq", "der": " lat"}[lado]
    # la variante «solo_ampliar» (resolución completa) no se ofrece en la página: solo la descarga el visor al ampliar
    ss = escape(", ".join(f"{u} {w}w" for u, w, solo in srcset if not solo))
    tam = "(max-width: 760px) 100vw, 480px" if lado else "(max-width: 960px) 100vw, 960px"
    return (f'<figure class="{clase}" id="{r["id"]}" data-diseno="{escape(r["diseno"])}" style="--ar:{W / H:.4f}">'
            f'<details><summary title="{escape(tx(T["ampliar"], idioma))}" aria-label="{escape(tx(T["ampliar"], idioma))}: {escape(titulo)}">'
            f'<div class="ia-m{zoom_cls}"><div class="ia-l"><img src="{escape(principal)}" srcset="{ss}" sizes="{tam}" width="{W}" height="{H}" '
            f'loading="lazy" decoding="async" alt="{escape(alt)}">{svg}</div>{fila}</div><span class="ia-lupa" aria-hidden="true">+</span></summary>'
            f'<div class="ia-zv" role="dialog" aria-label="{escape(titulo)}"><div class="ia-m{zoom_cls}"><div class="ia-l"><img src="{escape(grande)}" '
            f'width="{W}" height="{H}" loading="lazy" decoding="async" alt="">{svg}</div>{fila}</div></div></details>'
            f'<figcaption><span class="ia-n">{escape(etiqueta)}</span><b>{escape(titulo)}</b>. {escape(desc)}{leyenda}{transcripcion}'
            f'{fuentes}<span class="ia-av">{escape(aviso)}</span>{rigor}</figcaption></figure>')


def figura_libre(fid: str, cuerpo: str, ar: float, titulo: str, desc: str, fuentes: str, aviso: str, idioma: str,
                 clase: str = "", zoom: str | None = None) -> str:
    """Foto real o esquema dibujado por código (mapa, línea del tiempo): mismo pie y misma ampliación."""
    et = f'{tx(T["figura"], idioma)} @@N:{fid}@@.'
    fu = f'<span class="ia-fu">{escape(tx(T["fuente"], idioma))}: {fuentes}</span>' if fuentes else ""
    av = f'<span class="ia-av ia-av-no">{escape(aviso)}</span>' if aviso else ""
    z = zoom if zoom is not None else cuerpo
    return (f'<figure class="ia{(" " + clase) if clase else ""}" id="{fid}" style="--ar:{ar:.4f}"><details>'
            f'<summary title="{escape(tx(T["ampliar"], idioma))}" aria-label="{escape(tx(T["ampliar"], idioma))}: {escape(titulo)}">'
            f'<div class="ia-m">{cuerpo}</div><span class="ia-lupa" aria-hidden="true">+</span></summary>'
            f'<div class="ia-zv" role="dialog" aria-label="{escape(titulo)}"><div class="ia-m">{z}</div></div></details>'
            f'<figcaption><span class="ia-n">{escape(et)}</span><b>{escape(titulo)}</b>. {desc}{fu}{av}</figcaption></figure>')


def foto(f: dict, idioma: str) -> str:
    """f: {"id", "archivo", "ancho", "alto", "titulo", "pie", "credito"} · fotos reales con licencia libre."""
    img = (f'<img src="{escape(f["archivo"])}" width="{f["ancho"]}" height="{f["alto"]}" loading="lazy" decoding="async" '
           f'alt="{escape(tx(f["titulo"], idioma))}">')
    return figura_libre(f["id"], img, f["ancho"] / f["alto"], tx(f["titulo"], idioma), tx(f["pie"], idioma),
                        tx(f.get("fuentes"), idioma) or "", tx(f["credito"], idioma), idioma, f.get("clase", ""))


def esquema(e: dict, civ: str, idioma: str) -> str:
    """e: {"id", "archivo" (HTML con un <svg> dibujado por código), "ar", "titulo", "pie", "fuentes"}."""
    if e.get("tipo") == "linea_tiempo":
        svg = esquemas.linea_tiempo(e["datos"], idioma)
    elif e.get("tipo") == "organigrama":
        svg = esquemas.organigrama(e["datos"], idioma)
    elif e.get("tipo") == "fases":
        svg = esquemas.fases(e["datos"], idioma)
    elif e.get("tipo") == "mapa_etapa":
        base = (RAIZ / "civilizaciones" / civ / e["base"]).read_text(encoding="utf-8")
        svg = esquemas.mapa_etapa(e["datos"], base, idioma)
    else:
        svg = (RAIZ / "civilizaciones" / civ / e["archivo"]).read_text(encoding="utf-8")
    vb = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg)
    ar = float(vb.group(1)) / float(vb.group(2)) if vb else e["ar"]      # la proporción sale del propio dibujo
    return figura_libre(e["id"], svg, ar, tx(e["titulo"], idioma), tx(e["pie"], idioma),
                        tx(e.get("fuentes"), idioma) or "", tx(T["esquema"], idioma), idioma, e.get("clase", ""))


MARCA = re.compile(r"<\?fig\s+([\w-]+)\s*\?>")


def repartir(texto: str, figs: list[tuple[str, str]], extra: dict | None = None) -> str:
    """Coloca las figuras entre los párrafos. Primero las marcas <?fig id?> que ponga el texto; las que
    no tengan marca se reparten a intervalos regulares tras los párrafos, nunca antes del primero."""
    html_fig = dict(extra or {}); html_fig.update(dict(figs))
    usadas = set()
    def poner(m):
        usadas.add(m.group(1))
        return html_fig.get(m.group(1), "")
    texto = MARCA.sub(poner, texto)
    resto = [h for i, h in figs if i not in usadas]
    if not resto:
        return texto
    bloques = re.split(r"(?<=</p>)|(?<=</ul>)|(?<=</ol>)|(?<=</blockquote>)|(?<=</table>)", texto)
    bloques = [b for b in bloques if b.strip()]
    n = len(bloques)
    if n <= 1:
        return texto + "".join(resto)
    salida, k = [], 0
    for i, b in enumerate(bloques, 1):
        salida.append(b)
        # la figura k va tras el párrafo round((k+1)·n/(len+1)), al menos tras el primero
        while k < len(resto) and i >= max(1, round((k + 1) * n / (len(resto) + 1))):
            salida.append(resto[k]); k += 1
    return "".join(salida + resto[k:])


def construir(civ: str, idioma: str, pendientes: bool) -> str:
    cfg = configuracion()
    d = RAIZ / "civilizaciones" / civ
    ficha = json_de(d / "ficha.json")
    plan = json_de(d / "imagenes.json")
    web = json_de(d / "web.json", {"recursos": {}})["recursos"]
    rs = sorted(plan["recursos"], key=lambda r: r.get("orden", 0))
    extra = {f["id"]: foto(f, idioma) for f in ficha.get("fotos", [])}
    extra.update({e["id"]: esquema(e, civ, idioma) for e in ficha.get("esquemas", [])})
    pend = f'<p class="ia-pt">{escape(tx(T["pendiente_texto"], idioma))}</p>'
    def figs_de(a_id, s_id):
        out = []
        for r in rs:
            if r["apartado"] != a_id or (r.get("subapartado") or None) != s_id:
                continue
            w = web.get(r["id"])
            vertical = bool(w) and w["ancho"] / w["alto"] < 1.15 and not r.get("ancho_completo")
            out.append((r["id"], figura(r, web, cfg, idioma, pendientes, "med" if vertical else "")))
        return [f for f in out if f[1]]
    def apartado(a):
        t = tx(a.get("texto"), idioma)
        num = f'{a["num"]} ' if a.get("num") else ""
        h = [f'<h2 id="{a["id"]}">{escape(num + tx(a["titulo"], idioma))}</h2>', repartir(t or pend, figs_de(a["id"], None), extra)]
        for s_ in a["subapartados"]:
            t = tx(s_.get("texto"), idioma)
            h += [f'<h3 id="{s_["id"]}">{escape(tx(s_["titulo"], idioma))}</h3>', repartir(t or pend, figs_de(a["id"], s_["id"]), extra)]
        return h
    partes = [CSS]
    if (d / "escudo.html").exists():
        partes.append((d / "escudo.html").read_text(encoding="utf-8"))
    indice = json_de(Path(__file__).resolve().parent / "indice_comun.json")
    for parte in indice["partes"]:
        aps = [a for a in ficha["apartados"] if a.get("parte") == parte["id"]]
        rot = f'{parte["num"]}. {tx(parte["titulo"], idioma)}'
        for k, a in enumerate(aps):
            # interior blanco; cada apartado se distingue por el color de su parte en el título y en la franja superior
            fondo, acento = FONDO_INTERIOR, parte["hc"]
            clase = "hoja perg" if parte["id"] == "la-historia-contada-parte" else "hoja"
            partes.append(f'<section class="{clase}" data-blk="{escape(rot)}" data-c="{parte["c"]}" '
                          f'data-p="{parte["id"]}" style="--h:{fondo};--hc:{acento};--hp:{acento}">' + (f'\n<span class="hb">{escape(rot)}</span>' if k == 0 else ""))
            partes += apartado(a)
            partes.append("</section>")
    html = "\n".join(p for p in partes if p) + "\n"
    # numeración de las figuras en el orden en que aparecen y referencias <?ref id?> → «fig. N»
    orden = []
    for fid in re.findall(r"@@N:([\w-]+)@@", html):
        if fid not in orden:
            orden.append(fid)
    num = {f: i for i, f in enumerate(orden, 1)}
    html = re.sub(r"@@N:([\w-]+)@@", lambda m: str(num[m.group(1)]), html)
    html = re.sub(r"<\?ref\s+([\w-]+)\s*\?>", lambda m: f'<span class="ia-ref">fig. {num.get(m.group(1), "?")}</span>'
                  if m.group(1) in num else "", html)
    return html


FONDO_INTERIOR = "#FFFFFF"   # páginas interiores blancas; el relato de la parte II lleva fondo de pergamino antiguo


def numeracion(civ: str) -> dict:
    """Número de cada figura tal como sale en el documento (para la guía de redacción)."""
    html = construir(civ, "es", True)
    return {m.group(1): int(m.group(2)) for m in re.finditer(r'<figure[^>]*id="([\w-]+)".*?class="ia-n">[^<]*? (\d+)\.', html, re.S)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("civ")
    ap.add_argument("--idioma", default="es")
    ap.add_argument("--sin-pendientes", action="store_true", help="No mostrar los huecos de las imágenes que faltan")
    a = ap.parse_args()
    cfg = configuracion()
    html = construir(a.civ, a.idioma, not a.sin_pendientes)
    if cfg.get("modo") == "definitivo":
        destino = RAIZ / "docs" / (f"{a.idioma}/" if a.idioma != "es" else "") / f"{a.civ}.html"
    else:
        destino = RAIZ / "vista-previa" / "docs" / f"{a.civ}{'' if a.idioma == 'es' else '-' + a.idioma}.html"
        vista = destino.with_name(destino.stem + "-vista.html")
        destino.parent.mkdir(parents=True, exist_ok=True)
        # página completa para mirarla en local, con los estilos reales de la web; las imágenes salen de vista-previa/web/
        estilos = ""
        try:
            idx = subprocess.run(["git", "show", "origin/main:index.html"], cwd=RAIZ, capture_output=True, text=True, check=True).stdout
            estilos = "".join(re.findall(r"<style[^>]*>.*?</style>", idx, re.S))
        except Exception:
            pass
        pagina = (html.replace(f'{cfg["almacenamiento"]["base_url"]}{a.civ}/', f'../web/{a.civ}/')
                  .replace(' loading="lazy"', '').replace(' decoding="async"', '').replace('src="img/', 'src="../../img/')
                  .replace('href="img/', 'href="../../img/'))
        vista.write_text('<!doctype html><html lang="' + a.idioma + '"><meta charset="utf-8"><title>Vista previa</title>' + estilos +
                         '<style>body{background:#E9ECF1;margin:0}.vp{max-width:900px;margin:30px auto}[data-escudo]{display:none}</style>'
                         '<body><div class="vp" style="--cc:#2F6AD8;--cd:#2F6AD8;--gold:#F5C451;--line:#D5DAE2;--ink:#1C1B19">'
                         '<article class="page"><div class="bd" id="body">' + pagina + "</div></article></div></body></html>",
                         encoding="utf-8")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(html, encoding="utf-8")
    print(f"OK {destino.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
