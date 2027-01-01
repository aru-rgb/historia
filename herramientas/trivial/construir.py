#!/usr/bin/env python3
"""Genera trivial/banco/ (las preguntas del «Trivial histórico») a partir de banco/*.txt. Formato y reglas: LEEME.md.

    python3 herramientas/trivial/construir.py --comprobar    # valida sin escribir; sale con 1 si hay errores
    python3 herramientas/trivial/construir.py                # valida y escribe
    python3 herramientas/trivial/construir.py --contrastar   # además busca cada dato en su fuente (Wikipedia o documento propio)
"""
import html, json, re, shutil, sys, tempfile, time, unicodedata, urllib.parse, urllib.request
from collections import Counter
from pathlib import Path

AQUI, RAIZ = Path(__file__).parent, Path(__file__).resolve().parents[2]
SALIDA, POR_ARCHIVO = RAIZ / "trivial" / "banco", 200
CATEGORIAS = {"militar": "mil", "politica": "pol", "arquitectura": "arq", "economia": "eco", "religion": "rel", "ciencia": "cie", "sociedad": "soc"}
EPOCAS = ["prehistoria", "edad-antigua", "edad-media", "edad-moderna", "edad-contemporanea"]
DIFICULTADES = ["facil", "media", "dificil", "experto"]
TIPOS = ["texto", "personaje", "mapa", "monumento", "unidad", "bandera", "cronologia", "arte", "moneda", "documento", "objeto"]
IDIOMAS = ["en", "ca", "fr"]
# documentos publicados que amplían una pregunta, por lo que se nombra en ella
RELACIONADOS = {"Gilgamesh": "gilgamesh", "Uruk": "uruk", "zigurat": "templos-y-zigurats-mesopotamicos", "cuneiforme": "invencion-de-la-escritura", "tablillas escritas": "invencion-de-la-escritura", "Inanna": "inanna-ishtar-diosa-del-amor-y-la-guerra", "Enheduanna": "himnos-de-enheduanna", "Lagash": "lagash", "Estandarte de Ur": "ur"}
errores = []
civs = dict((x.split(" | ")[0], x.strip().split(" | ")[1:]) for x in (AQUI / "civilizaciones.txt").read_text(encoding="utf-8").splitlines() if x.strip() and not x.startswith("#"))
creditos = dict(x.strip().split(" | ", 1) for x in (AQUI / "imagenes.txt").read_text(encoding="utf-8").splitlines() if x.strip() and not x.startswith("#"))
mapas = json.loads((RAIZ / "quienes" / "index.json").read_text(encoding="utf-8"))


def documento(d):
    return RAIZ / "docs" / f"{d}.html"


def imagen(t, mal):
    """«img/…» o «mapa:<mapa de quienes/>/<número del territorio>»"""
    if t.startswith("mapa:"):
        m, _, e = t[5:].partition("/")
        f = RAIZ / "quienes" / f"{m}.json"
        if not f.exists() or not any(str(x.get("e")) == e for x in json.loads(f.read_text(encoding="utf-8"))["f"]):
            mal(f"no existe el territorio {t}")
        return {"mapa": m, "territorio": int(e), "credito": "Fronteras: historical-basemaps (GPL-3.0), simplificadas y aproximadas"}
    if not (RAIZ / t).exists() or t not in creditos:
        mal(f"la imagen {t} no existe o no tiene crédito en imagenes.txt")
    alt, _, cred = creditos.get(t, "").partition(" | ")
    return {"src": t, "alt": alt, "credito": cred}


def leer(cat):
    epoca, L = "", []
    for n, linea in enumerate((AQUI / "banco" / f"{cat}.txt").read_text(encoding="utf-8").splitlines(), 1):
        linea = linea.strip()
        mal = lambda t, n=n: errores.append(f"{cat}.txt:{n}: {t}")
        if not linea or linea.startswith("#"):
            continue
        if linea.startswith("["):
            epoca = linea[1:-1]
            if epoca not in EPOCAS:
                mal(f"época desconocida: {epoca}")
            continue
        cuerpo, _, cola = linea.partition(" = ")
        p, c = [x.strip() for x in cuerpo.split(" | ")], [x.strip() for x in cola.split(" | ")]
        if not epoca or len(p) != 10 or len(c) != 3 or not all(c[:2]) or not all(p[5:]):
            mal(f"línea mal escrita: {linea[:80]}")
            continue
        num, dif, sub, cv, tipo, preg, *resp = p
        tipo, _, img = tipo.partition(" ")
        cv = [x for x in cv.split(",") if x]
        if not re.fullmatch(r"\d{6}", num) or dif not in DIFICULTADES or tipo not in TIPOS or not sub:
            mal("número, dificultad, tipo o subcategoría no válidos")
        for x in cv:
            if x not in civs:
                mal(f"civilización sin dar de alta en civilizaciones.txt: {x}")
        if len({r.lower() for r in resp}) != 4:
            mal(f"respuestas repetidas: {preg}")
        fuente = c[1].split("\\")[0]
        docs = [fuente[4:]] if fuente.startswith("doc:") else []
        docs += [d for k, d in RELACIONADOS.items() if k in f"{preg} {resp[0]} {c[0]}" and d not in docs]
        if "sumeria" in cv and "sumer" not in docs:
            docs.append("sumer")
        for d in docs:
            if not documento(d).exists():
                mal(f"no existe el documento {d}")
        idioma = "en" if fuente.startswith("en:") else "es"
        fuentes = [] if fuente.startswith("doc:") else [{"titulo": f"Wikipedia, «{fuente.removeprefix('en:')}»", "url": f"https://{idioma}.wikipedia.org/wiki/" + urllib.parse.quote(fuente.removeprefix("en:").replace(" ", "_"), safe="()',.:")}]
        L.append(({"id": f"trivial-{CATEGORIAS[cat]}-{num}", "categoria": cat, "subcategoria": sub, "epoca": epoca, "civilizaciones": cv, "dificultad": dif, "tipo": tipo, "pregunta": preg, "respuestas": resp, "correcta": 0,
                   "explicacion": c[0], "imagen": imagen(img, mal) if img else None, "documentosRelacionados": docs[:3], "fuentes": fuentes, "revisada": num in revisadas.get(cat, ())}, c[1], c[2], f"{cat}.txt:{n}"))
    return L


# --- contraste con las fuentes ---
CACHE = Path(tempfile.gettempdir()) / "trivial-fuentes.json"


def llano(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
    return re.sub(r"[\s\u00a0\u202f]+|&nbsp;", " ", s)


def wikipedia(titulos):
    """{título: texto}. Pide 50 páginas a la vez, porque Wikipedia corta a quien pregunta una a una. Se guarda en la carpeta temporal."""
    W = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    for idioma in "es", "en":
        faltan = [t for t in titulos if t not in W and t.startswith("en:") == (idioma == "en")]
        while faltan:
            lote, mas, pag, alias = faltan[:50], {}, {}, {}
            while mas is not None:
                d = {"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main", "redirects": 1, "format": "json", "formatversion": 2, "titles": "|".join(t.removeprefix("en:") for t in lote), **mas}
                for k in range(20):
                    try:
                        r = json.load(urllib.request.urlopen(urllib.request.Request(f"https://{idioma}.wikipedia.org/w/api.php", urllib.parse.urlencode(d).encode(), {"User-Agent": "comprobador-preguntas/1.0"}), timeout=60))
                        break
                    except OSError:   # 429: pide ir más despacio
                        if k == 19:
                            raise
                        time.sleep(5)
                for x in r["query"].get("normalized", []) + r["query"].get("redirects", []):
                    alias[x["from"]] = x["to"]
                pag.update({p["title"]: p["revisions"][0]["slots"]["main"]["content"] for p in r["query"]["pages"] if p.get("revisions")})
                mas = r.get("continue")
            for t in lote:
                x = t.removeprefix("en:")
                for _ in range(3):
                    x = alias.get(x, x)
                W[t] = re.sub(r"'{2,}|\[\[(?:[^\]|]*\|)?|\]\]", "", html.unescape(pag.get(x, "")))
            CACHE.write_text(json.dumps(W, ensure_ascii=False), encoding="utf-8")
            faltan = faltan[50:]
    return W


def contrastar(T):
    W = wikipedia(sorted({x for _, f, *_ in T if not f.startswith("doc:") for x in f.split("\\")}))
    vistas = set()
    for q, f, claves, donde in T:
        if f.startswith("doc:"):
            s = llano(html.unescape(re.sub(r"<[^>]+>", " ", documento(f[4:]).read_text(encoding="utf-8"))))
        else:
            s = llano(next((W[x] for x in f.split("\\") if len(W[x]) > 400), ""))
            if s and len(W[f.split("\\")[0]]) <= 400:
                errores.append(f"{donde}: la primera fuente no existe, pon delante la buena: {f}")
        if not s:
            errores.append(f"{donde}: la fuente «{f}» no existe o es muy corta")
            continue
        faltan = [k for k in claves.split("; ") if k and not any(llano(a) in s for a in k.split("/"))]
        pal = [w for w in re.findall(r"\w{4,}", llano(q["respuestas"][0])) if w not in {"para", "entre", "actual", "imperio", "reino", "liga", "orden", "dinastia"}]
        if not f.startswith("en:") and pal and not any(w[:-1] in s for w in pal):
            faltan.append("RESPUESTA " + q["respuestas"][0])
        if faltan:
            errores.append(f"{donde}: «{f}» no menciona {faltan}")


# --- salida ---
def escribir(T):
    """Un archivo por cada 200 números de una categoría (la 000201 está en el 2) y un índice con lo que hay en cada uno: el juego solo baja los que necesita"""
    shutil.rmtree(SALIDA, ignore_errors=True)
    SALIDA.mkdir(parents=True)
    guarda = lambda f, d: (SALIDA / f).write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    trad = {i: json.loads(a.read_text(encoding="utf-8")) for i in IDIOMAS if (a := AQUI / "traducciones" / f"{i}.json").exists()}
    archivos = []
    for cat in CATEGORIAS:
        Q = {}
        for q in sorted((t[0] for t in T if t[0]["categoria"] == cat), key=lambda q: q["id"]):
            Q.setdefault((int(q["id"][-6:]) - 1) // POR_ARCHIVO + 1, []).append(q)
        for k, L in Q.items():
            f = f"{cat}-{k}"
            guarda(f + ".json", L)
            for i, D in trad.items():
                guarda(f"{f}.{i}.json", {q["id"]: D[q["id"]] for q in L if q["id"] in D})
            hay = Counter((EPOCAS.index(q["epoca"]), DIFICULTADES.index(q["dificultad"]), ",".join(q["civilizaciones"])) for q in L)
            archivos.append({"f": f, "c": cat, "hay": [[*k, n] for k, n in sorted(hay.items())]})
    usadas = {c for t in T for c in t[0]["civilizaciones"]}
    guarda("indice.json", {"v": 1, "total": len(T), "epocas": EPOCAS, "dificultades": DIFICULTADES, "idiomas": list(trad), "civilizaciones": {k: v for k, v in civs.items() if k in usadas}, "archivos": archivos})


rev = AQUI / "revisadas.json"   # {"militar": ["000001", …]}: las que ya ha revisado una persona
revisadas = json.loads(rev.read_text(encoding="utf-8")) if rev.exists() else {}
T = [t for c in CATEGORIAS for t in leer(c)]
for que in "id", "pregunta":
    errores += [f"{que} repetido: {k}" for k, n in Counter(t[0][que] for t in T if que == "id" or not t[0]["imagen"]).items() if n > 1]
if "--contrastar" in sys.argv:
    contrastar(T)
print("\n".join(errores) or f"{len(T)} preguntas, sin errores")
if errores:
    sys.exit(1)
if "--comprobar" not in sys.argv and "--contrastar" not in sys.argv:
    escribir(T)
