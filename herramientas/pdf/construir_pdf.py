#!/usr/bin/env python3
"""Genera por adelantado los PDF de los documentos publicados y los guarda fuera del repositorio.

    python3 herramientas/pdf/construir_pdf.py sumer          solo ese documento
    python3 herramientas/pdf/construir_pdf.py --todos        todos los publicados
    python3 herramientas/pdf/construir_pdf.py --reservados /mnt/project-files/militar      los de esa carpeta privada
    opciones: --forzar (aunque no haya cambios)  --salida CARPETA

Un PDF solo se rehace si ha cambiado algo de lo que lleva dentro (texto, imágenes, ficha o diseño).
Necesita Node con Playwright y los paquetes de Python pypdf, pypdfium2 y Pillow."""
import argparse, datetime, hashlib, json, logging, os, re, subprocess, sys, tempfile
from pathlib import Path
from urllib.parse import unquote
from PIL import Image
import pypdf, pypdfium2

logging.getLogger("pypdf").setLevel(logging.ERROR)  # avisa de detalles del PDF de Chromium que no afectan
AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
SALIDA = Path(os.environ.get("HISTORIA_PDF", "/mnt/project-files/pdf"))
WEB = "https://aru-rgb.github.io/historia/"
MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
APARTADO = {  # colores e icono de las enciclopedias, que no están en CATS
    "militar": dict(n="Enciclopedia militar", c="#C0392B", d="#A12E22", i='<path d="M5 19L19 5M15 5h4v4M19 19L5 5M5 9V5h4M3 21l3-3M21 21l-3-3"/>'),
    "politica": dict(n="Política y geopolítica", c="#3F6FB5", d="#2F5690", i='<path d="M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M3 10l9-6 9 6z"/>')}
ANCHO_IMAGEN = 1600  # 166 mm de caja a unos 245 puntos por pulgada


def leer(p, defecto=None):
    return json.loads(p.read_text("utf-8")) if p.exists() else defecto


def categorias():
    """Nombre, colores e icono de cada apartado, de la constante CATS de index.html."""
    t = (RAIZ / "index.html").read_text("utf-8")
    t = t[t.index("const CATS="):][:8000]
    r = re.findall(r'(\w+):\{n:"([^"]*)",s:"[^"]*",c:"([^"]*)",l:"[^"]*",d:"([^"]*)",i:\'(.*?)\'\}', t)
    return {k: dict(n=n, c=c, d=d, i=i) for k, n, c, d, i in r}


def imagenes_de(html):
    """Imágenes que se ven en el documento; las de la ampliación (ia-zv) no van al PDF."""
    html = re.sub(r'<div class="ia-zv".*?</details>', "</details>", html, flags=re.S)
    return sorted(set(re.findall(r'<img[^>]*?\ssrc="([^"]+)"', html)))


def ruta(src, base):
    """Una imagen de la web, o de la carpeta privada si el documento es reservado."""
    f = RAIZ / unquote(src)
    return f if f.exists() or not base else base / unquote(src)


def huella(it, epoca, cat, html, imgs, portada, base=None):
    h = hashlib.sha256()
    ficha = {k: it.get(k) for k in ("id", "t", "x", "f", "lu")}
    h.update(json.dumps([ficha, epoca["n"], cat, portada], sort_keys=True, ensure_ascii=False).encode())
    h.update(html.encode())
    svg = re.findall(r'<image[^>]*?href="([^"]+)"', html)
    for f in [ruta(x, base) for x in sorted(set(imgs + svg)) if not x.startswith("data:")] + sorted(AQUI.glob("*.[cjp][sy]*")) + sorted((AQUI / "fuentes").glob("*.ttf")):
        if f.name != "portadas.json":
            h.update(f.read_bytes())
    return h.hexdigest()


def preparar_imagenes(imgs, tmp, base=None):
    """El PDF guarda los JPEG tal cual; un WebP lo guardaría sin comprimir y pesaría diez veces más."""
    mapa = {}
    for n, src in enumerate(imgs):
        im = Image.open(ruta(src, base)).convert("RGB")
        if im.width > ANCHO_IMAGEN:
            im = im.resize((ANCHO_IMAGEN, round(im.height * ANCHO_IMAGEN / im.width)), Image.LANCZOS)
        f = tmp / f"i{n}.jpg"
        im.save(f, quality=84, optimize=True)
        mapa[src] = f.as_uri()
    return mapa


def destinos(pdf):
    r = pypdf.PdfReader(pdf)
    return {k.lstrip("/"): r.get_destination_page_number(d) + 1 for k, d in r.named_destinations.items()}


def completar(pdf, listo, it, cat, epoca, titulos):
    """Datos del libro y marcadores: Chromium se come el espacio donde un título cambia de línea."""
    junto = lambda t: re.sub(r"\s+", "", t)
    bien = {junto(t["t"]): re.sub(r"\s+", " ", t["t"]).strip() for t in titulos}
    w = pypdf.PdfWriter(clone_from=str(pdf))
    pila = [w.root_object["/Outlines"].get_object()] if "/Outlines" in w.root_object else []
    while pila:
        n = pila.pop()
        if "/Title" in n and junto(n["/Title"]) in bien:
            n[pypdf.generic.NameObject("/Title")] = pypdf.generic.TextStringObject(bien[junto(n["/Title"])])
        pila += [n[k].get_object() for k in ("/First", "/Next") if k in n]
    w.add_metadata({"/Title": it["t"], "/Author": "HISTORIA", "/Subject": it.get("x", ""), "/Keywords": f"{cat['n']}, {epoca['n']}", "/Creator": "HISTORIA"})
    w.page_mode = "/UseOutlines"
    w.write(listo)


def comprobar(pdf, med):
    """Errores que impiden dar por bueno el PDF y avisos para mirar a mano."""
    malo, aviso = list(med["fallos"]), list(med["avisos"])
    r = pypdf.PdfReader(pdf)
    for n, p in enumerate(r.pages, 1):
        if abs(float(p.mediabox.width) - 595.3) > 1.5 or abs(float(p.mediabox.height) - 841.9) > 1.5:
            malo.append(f"la página {n} no es A4")
    marcadores = []
    def bajar(nodos):
        for x in nodos:
            bajar(x) if isinstance(x, list) else marcadores.append(re.sub(r"\s+", " ", x.title).strip())
    bajar(r.outline)
    for t in med["titulos"]:
        if re.sub(r"\s+", " ", t["t"]).strip() not in marcadores:
            malo.append("título sin marcador: " + t["t"])
    doc, blancas, huecos, cortados = pypdfium2.PdfDocument(pdf), [], [], []
    for n in range(1, len(doc)):
        im = doc[n].render(scale=.5, grayscale=True).to_pil()
        w, h = im.size
        caja = im.crop((0, int(h * .08), w, int(h * .925))).point(lambda v: 255 if v < 245 else 0).getbbox()
        if not caja:
            blancas.append(n + 1)
        elif caja[3] < h * .845 * .7:
            huecos.append(n + 1)
        borde = im.crop((int(w * .955), 0, w, h)).point(lambda v: 255 if v < 200 else 0).getbbox()
        if borde:
            cortados.append(n + 1)
    if blancas: malo.append(f"páginas en blanco: {blancas}")
    if cortados: malo.append(f"contenido fuera del margen derecho: {cortados}")
    if huecos: aviso.append(f"páginas con más de un 30 % libre al final: {huecos}")
    texto = "".join(p.get_textpage().get_text_range() for p in doc)
    if "\ufffd" in texto: malo.append("caracteres que la letra no tiene")
    return malo, aviso, len(doc)


def primera_vista(imgs, html, base):
    """Portada de un documento reservado: su primera imagen apaisada."""
    for m in re.finditer(r"<figure.*?</figure>", re.sub(r'<div class="ia-zv".*?</details>', "</details>", html, flags=re.S), re.S):
        for src in re.findall(r'<img[^>]*?\ssrc="([^"]+)"', m[0]):
            w, h = Image.open(ruta(src, base)).size
            if 1.2 <= w / h <= 2.3:
                return {"img": src, "ia": "ia-av-no" not in m[0]}
    return None


def construir(it, cat, epoca, portada, salida, forzar, base=None):
    doc = (base or RAIZ / "docs") / f"{it['id']}.html"
    html = doc.read_text("utf-8")
    imgs = imagenes_de(html)
    if base:
        portada = primera_vista(imgs, html, base)
    todas = sorted(set(imgs + ([portada["img"]] if portada else [])))
    h = huella(it, epoca, cat, html, todas, portada, base)
    carpeta = salida / it["id"]
    destino = carpeta / f"HISTORIA - {re.sub(r'[/:*?<>|]', '-', it['t'])}.pdf"
    reg_f = salida / "registro.json"
    ant = leer(reg_f, {}).get(it["id"])
    if ant and ant["huella"] == h and destino.exists() and not forzar:
        print(f"{it['id']}: sin cambios, se conserva el PDF del {ant['fecha']}")
        return True
    hoy = datetime.date.today()
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        orden = dict(raiz=str(RAIZ), tmp=t, doc=str(doc), item=it, cat=cat, epoca=epoca, portada=portada, web=WEB,
                     imagenes=preparar_imagenes(todas, tmp, base), fecha=f"{hoy.day} de {MESES[hoy.month - 1]} de {hoy.year}")
        paginas, pdf = {}, tmp / "libro.pdf"
        # La primera vuelta sirve para saber en qué página cae cada título; la segunda escribe el índice.
        for vuelta in range(4):
            orden.update(paginas=paginas, salida=str(pdf))
            (tmp / "orden.json").write_text(json.dumps(orden, ensure_ascii=False), "utf-8")
            r = subprocess.run(["node", str(AQUI / "maquetar.js"), str(tmp / "orden.json")], capture_output=True, text=True)
            if r.returncode:
                print(r.stderr, file=sys.stderr)
                return False
            med = json.loads(r.stdout)
            nuevas = destinos(pdf)
            if nuevas == paginas:
                break
            paginas = nuevas
        else:
            print(f"{it['id']}: el índice no se estabiliza", file=sys.stderr)
            return False
        listo = tmp / "final.pdf"
        completar(pdf, listo, it, cat, epoca, med["titulos"])
        malo, aviso, total = comprobar(listo, med)
        for c in med["cambios"]: print("  ajuste:", c)
        for a in aviso: print("  aviso:", a)
        for m in malo: print("  ERROR:", m)
        if malo:
            fallido = salida / "con-errores"; fallido.mkdir(parents=True, exist_ok=True)
            (fallido / destino.name).write_bytes(listo.read_bytes())
            print(f"{it['id']}: con errores; queda en {fallido} y no sustituye al anterior", file=sys.stderr)
            return False
        carpeta.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(listo.read_bytes())
    reg = leer(reg_f, {})  # se relee: otro hilo puede haber anotado algo entretanto
    reg[it["id"]] = dict(titulo=it["t"], archivo=str(destino.relative_to(salida)), fecha=hoy.isoformat(), paginas=total, bytes=destino.stat().st_size,
                         figuras=med["figuras"], tablas=med["tablas"], huella=h, avisos=aviso)
    reg_f.write_text(json.dumps(reg, ensure_ascii=False, indent=1), "utf-8")
    if base:
        print(f"{it['id']}: {total} páginas, {reg[it['id']]['bytes'] / 1e6:.1f} MB → {destino}")
        return True
    pub_f = RAIZ / "docs" / "pdf.json"  # lo único público: que el PDF existe y cuánto ocupa
    pub = leer(pub_f, {})
    pub[it["id"]] = dict(paginas=total, mb=round(reg[it["id"]]["bytes"] / 1e6, 1))
    pub_f.write_text(json.dumps(pub, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"{it['id']}: {total} páginas, {reg[it['id']]['bytes'] / 1e6:.1f} MB → {destino}")
    return True


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("ids", nargs="*"); a.add_argument("--todos", action="store_true"); a.add_argument("--reservados", type=Path)
    a.add_argument("--forzar", action="store_true"); a.add_argument("--salida", type=Path, default=SALIDA)
    o = a.parse_args()
    salida = o.salida.resolve()
    if salida == RAIZ or RAIZ in salida.parents:
        sys.exit("Los PDF no pueden guardarse en el repositorio: es público y las descargas son para usuarios registrados.")
    cat = leer(RAIZ / "catalog.json"); cats = categorias(); port = leer(AQUI / "portadas.json", {})
    pub = {i["id"]: i for i in cat["items"] if i.get("s") == 2}
    if o.reservados:
        base, enc = o.reservados.resolve(), leer(RAIZ / f"{o.reservados.name}.json")
        if base == RAIZ or RAIZ in base.parents:
            sys.exit("Los documentos reservados no pueden estar en el repositorio.")
        bien = True
        for d in enc["docs"]:
            if (base / f"{d['id']}.html").exists() and (not o.ids or d["id"] in o.ids):
                bien &= construir({**d, "enlace": o.reservados.name}, APARTADO[o.reservados.name], {"n": next(c["n"] for c in enc["cats"] if c["k"] == d["k"])}, None, salida, o.forzar, base)
        sys.exit(not bien)
    ids = list(pub) if o.todos else o.ids
    if not ids: a.error("indica un documento o --todos")
    bien = True
    for i in ids:
        if i not in pub:
            print(f"{i}: no está publicado; no se genera", file=sys.stderr); bien = False; continue
        it = pub[i]
        bien &= construir(it, cats[it["c"]], cat["epochs"][it["e"]], port.get(i), salida, o.forzar)
    sys.exit(not bien)


if __name__ == "__main__":
    main()
