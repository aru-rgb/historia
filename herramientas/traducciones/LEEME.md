# Traducciones de los documentos

La web se escribe en español. Un documento traducido vive en `docs/<idioma>/<id>.html` y se activa añadiendo su id
a `docs/traducidos.json`. Si no está en esa lista, quien lea en otro idioma ve el documento en español.
Los títulos y resúmenes de las fichas están en `i18n/catalog-<idioma>.json` (`t` y `x`).

## Documento general de una civilización

`general.py` divide `docs/<civ>.html` en frases y guarda cada traducción en `memoria/<civ>.<idioma>.json`.
Si el documento en español cambia, solo hay que traducir las frases nuevas.

    python3 herramientas/traducciones/general.py sumer pendientes en+fr       # lista lo que falta: n|texto
    python3 herramientas/traducciones/general.py sumer anotar en+fr F.txt     # guarda líneas n|inglés ¦ francés
    python3 herramientas/traducciones/general.py sumer construir en fr        # monta docs/en y docs/fr

- `**negrita**`, `*cursiva*`, `[texto](n)` (enlace o referencia n del original), `{n}` (salto de línea) y ` / `
  (línea nueva en un rótulo de mapa) tienen que conservarse. La orden avisa si falta alguno.
- `=` deja el texto como en español (nombres propios). Fechas sueltas, medidas y «Figura N.» se traducen solas.
- Los rótulos de mapas y esquemas tienen sitio limitado: después de montar hay que mirarlos en el navegador.

## Normas

- Se traduce a mano, sin servicios de pago. Apertium se probó para el catalán el 2026-12-22 y se descartó:
  cambiaba los nombres propios y obligaba a rehacer casi todas las frases.
- No se añade ni se quita contenido: lo dudoso sigue marcado como dudoso.
- Los documentos reservados no se traducen aquí, porque el repositorio es público.

## Nombres propios en catalán

El catálogo en catalán escribe «sh» como «x» o «ix»: Lagaix, Kix, Xuruppak, Xulgi, Xu-Sin, Ixtar, Xamaix,
Eixnunna, Ereixkigal, Ximaixki, Anxan, Ixbi-Erra, Puzrix-Dagan, Ur-Nanxe, Rimuix, Uix, Xara. Se mantienen
Gilgamesh y los títulos de libros en su idioma. El imperio es Accad (accadi, accàdia).

## Documentos complementarios

`complementarios.py` traduce los de `herramientas/complementarios/textos` a los tres idiomas a la vez, con una memoria
compartida: `pendientes ID…`, `anotar F` (líneas `n|inglés ¦ francés ¦ catalán`) y `construir ID…`. Como una frase vale
para todos los documentos, evita en inglés los posesivos que dependen de la persona («Su culto» es «The cult»).
