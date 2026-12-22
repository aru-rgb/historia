#!/usr/bin/env python3
"""Traduce el documento general de una civilización (docs/<id>.html) a en, ca y fr.

Parte el HTML en segmentos (párrafos, títulos, celdas, pies, rótulos de los mapas) y guarda cada traducción en
memoria/<id>.<idioma>.json: {segmento en español: traducción}. Las imágenes, mapas y esquemas son los mismos.

  python3 herramientas/traducciones/general.py sumer pendientes en+fr   segmentos sin traducir, numerados
  python3 herramientas/traducciones/general.py sumer anotar en+fr F     guarda las líneas «número|inglés ¦ francés» («=» deja el original)
  python3 herramientas/traducciones/general.py sumer construir          escribe docs/<idioma>/<id>.html y dice qué falta

En los segmentos, **negrita**, *cursiva*, [texto](n) = enlace n.º n del original y {n} = cualquier otra etiqueta."""
import html, json, re, sys
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString, Tag

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
IDIOMAS = ("en", "ca", "fr")
EN_LINEA = {"b", "i", "em", "strong", "a", "span", "br", "sup", "sub", "small", "tspan", "u", "cite"}
LETRA = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,}|[ad]\. C\.")
FIGURA = {"en": "Figure", "ca": "Figura", "fr": "Figure"}
DOS_PUNTOS = {"fr": " :"}
AMPLIAR = {"en": "Enlarge image", "ca": "Amplia la imatge", "fr": "Agrandir l’image"}


def segmentos(raiz):
    """Los elementos con texto propio que solo llevan dentro etiquetas en línea. El pie de una figura va por piezas."""
    for c in raiz.children:
        if isinstance(c, Tag) and c.name == "figcaption":
            cuerpo = c.find("b", recursive=False)
            if cuerpo:  # la descripción, entre el título y las notas, se envuelve para tratarla como una pieza
                g = c.find("span", attrs={"data-pie": True})
                if not g:
                    g = BeautifulSoup("", "html.parser").new_tag("span", attrs={"data-pie": "1"})
                    for n in list(cuerpo.next_siblings):
                        if isinstance(n, Tag) and any(k.startswith("ia-") and k != "ia-ref" for k in n.get("class", [])):
                            break
                        g.append(n.extract())
                    cuerpo.insert_after(g)
            for h in c.find_all(True, recursive=False):
                if h.name in EN_LINEA and LETRA.search(h.get_text()):
                    yield h
                elif h.name not in EN_LINEA:
                    yield from segmentos(h)
            continue
        if not isinstance(c, Tag) or c.name in ("script", "style", "defs") or not LETRA.search(c.get_text()):
            continue
        if c.name not in ("svg", "g") and all(d.name in EN_LINEA for d in c.find_all(True)):
            yield c
        else:
            yield from segmentos(c)


def ligero(nodo):
    """(texto con marcas, etiquetas guardadas). Un rótulo de mapa partido en líneas se une con « / »."""
    guardadas = []

    def f(n):
        if isinstance(n, NavigableString):
            return str(n)
        d = "".join(f(h) for h in n.children)
        if n.name in ("b", "strong") and not n.attrs:
            return f"**{d}**"
        if n.name in ("i", "em") and not n.attrs:
            return f"*{d}*"
        guardadas.append(n)
        k = len(guardadas)
        if n.name == "br":
            return f"{{{k}}}"
        return f"[{d}]({k})"
    if nodo.name == "text" and nodo.find("tspan"):
        return " / ".join(t.get_text().strip() for t in nodo.find_all("tspan")), None
    t = "".join(f(h) for h in nodo.children)
    return re.sub(r"\s+", " ", t).strip(), guardadas


def pesado(texto, guardadas):
    t = html.escape(texto, quote=False)

    def et(m):
        n = guardadas[int(m[2]) - 1]
        at = "".join(f' {a}="{html.escape(" ".join(v) if isinstance(v, list) else v)}"' for a, v in n.attrs.items())
        return f"<{n.name}{at}>{m[1]}</{n.name}>"
    antes = None
    while antes != t:
        antes, t = t, re.sub(r"\[([^\[\]]*)\]\((\d+)\)", et, t)
    t = re.sub(r"\{(\d+)\}", "<br>", t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    return re.sub(r"\*(.+?)\*", r"<i>\1</i>", t)


def atributos(doc):
    for t in doc.find_all(True):
        for a in ("aria-label", "title", "alt", "data-blk"):
            v = t.get(a)
            if isinstance(v, str) and LETRA.search(v):
                yield t, a, v.strip()


def fecha(t, idioma):
    """Lo que no necesita traducción a mano: «Figura 3.» y fechas o medidas sueltas."""
    m = re.fullmatch(r"(Figura|fig\.) (\d+)(\.?)", t)
    if m:
        return f"{FIGURA[idioma] if m[1] == 'Figura' else 'fig.'} {m[2]}{m[3]}"
    if re.fullmatch(r"[\d.]+ (km|kg|g|m|cm|mm|l)", t):
        return t.replace(".", {"en": ",", "ca": ".", "fr": "\u202f"}[idioma])
    if not re.fullmatch(r"(c\. )?[\d.]+( ?[–-] ?(c\. )?[\d.]+)?( [ad]\. C\.)?", t):
        return None
    a, d = {"en": ("BC", "AD"), "ca": ("aC", "dC"), "fr": ("av. J.-C.", "apr. J.-C.")}[idioma]
    t = t.replace("a. C.", a).replace("d. C.", d)
    return t.replace("c. ", "v. ") if idioma == "fr" else t


def memoria(civ, idioma):
    f = AQUI / "memoria" / f"{civ}.{idioma}.json"
    return f, (json.loads(f.read_text("utf-8")) if f.exists() else {})


def traductor(mem, idioma, falta):
    def buscar(t):
        if t in mem:
            return mem[t]
        v = fecha(t, idioma)
        if v is None and t.startswith("Ampliar imagen"):
            r = t[len("Ampliar imagen"):].removeprefix(": ")
            v = AMPLIAR[idioma] + (f"{DOS_PUNTOS.get(idioma, ':')} {buscar(r)}" if r else "") if not r or r in mem else None
            if v is None:
                falta.setdefault(r)
                return t
        if v is None:
            falta.setdefault(t)
            return t
        return v
    return buscar


def montar(civ, idioma, mem):
    """Devuelve (html traducido, segmentos que faltan)."""
    doc = BeautifulSoup((RAIZ / "docs" / f"{civ}.html").read_text("utf-8"), "html.parser")
    falta, pies = {}, {}
    buscar = traductor(mem, idioma, falta)
    for h in doc.find_all(["h2", "h3"]):
        h["data-es"] = h.get_text().strip()
    # El «alt» de una lámina es «título. descripción»: se compone con las piezas del pie.
    trozos = {}
    for t in list(segmentos(doc)):
        original, guardadas = ligero(t)
        nuevo = original[:1] == "." and ". " + buscar(original[1:].strip()) if t.has_attr("data-pie") else buscar(original)
        trozos[re.sub(r"[*]|\[|\]\(\d+\)", "", original)] = re.sub(r"[*]|\[|\]\(\d+\)", "", nuevo)
        if nuevo == original:
            continue
        if guardadas is None:
            tsp = t.find_all("tspan"); partes = nuevo.split(" / ")
            for k, s in enumerate(tsp):
                s.string = partes[k] if k < len(partes) else ""
            continue
        t.clear()
        for n in list(BeautifulSoup(pesado(nuevo, guardadas), "html.parser").contents):
            t.append(n)
    for t, a, v in list(atributos(doc)):
        if a == "alt" and v not in mem:
            fig = t.find_parent("figure")
            cap = fig and fig.find("figcaption")
            if cap:
                b = cap.find("b").get_text()
                resto = "".join(str(x) for x in cap.find("b").next_siblings if isinstance(x, NavigableString)).strip(" .")
                t[a] = f"{b}. {resto}." if ". " in v and resto else b
                continue
        t[a] = buscar(v)
    for g in doc.find_all("span", attrs={"data-pie": True}):
        g.unwrap()
    t = str(doc)
    if idioma == "en":
        t = t.replace('content:"IA"', 'content:"AI"')
    return t, list(falta)


def main():
    civ, orden, *resto = sys.argv[1:]
    if orden == "construir":
        for idioma in resto or IDIOMAS:
            _, mem = memoria(civ, idioma)
            t, falta = montar(civ, idioma, mem)
            print(f"{idioma}: {len(falta)} segmentos sin traducir")
            if not falta:
                (RAIZ / "docs" / idioma).mkdir(exist_ok=True)
                (RAIZ / "docs" / idioma / f"{civ}.html").write_text(t, "utf-8")
        return
    idiomas = resto[0].split("+")
    todos = montar(civ, idiomas[0], {})[1]
    if orden == "pendientes":
        falta = {t for i in idiomas for t in montar(civ, i, memoria(civ, i)[1])[1]}
        for k, t in enumerate(todos):
            if t in falta:
                print(f"{k}|{t}")
    elif orden == "anotar":
        mems = [memoria(civ, i) for i in idiomas]
        marcas = lambda s, o: (sorted(re.findall(r"\]\((\d+)\)", s)), s.count("**"), s.count(" / ") if " / " in o else 0)
        for l in Path(resto[1]).read_text("utf-8").splitlines():
            if not l.strip():
                continue
            n, _, v = l.partition("|")
            o, partes = todos[int(n)], [x.strip() for x in v.split("¦")]
            if partes == ["="]:
                partes = ["="] * len(idiomas)
            if len(partes) != len(idiomas) or not all(partes) or any(x != "=" and marcas(o, o) != marcas(x, o) for x in partes):
                print("revisar", n, o[:120], "→", v[:160])
                continue
            for (_, mem), x in zip(mems, partes):
                mem[o] = o if x == "=" else x
        for f, mem in mems:
            f.parent.mkdir(exist_ok=True)
            f.write_text(json.dumps(mem, ensure_ascii=False, indent=0), "utf-8")
        print([len(m) for _, m in mems], "guardados")


if __name__ == "__main__":
    main()
