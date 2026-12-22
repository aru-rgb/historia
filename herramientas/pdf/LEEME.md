# Libros en PDF

Genera por adelantado el PDF de cada documento publicado (punto 16 del plan): A4, portada, índice con páginas y enlaces, marcadores, cabecera, numeración, mapas, esquemas, tablas y bibliografía. No usa servicios de pago.

```
pip install pypdf pypdfium2 Pillow        # y Node con Playwright
python3 herramientas/pdf/construir_pdf.py sumer
python3 herramientas/pdf/construir_pdf.py --todos
python3 herramientas/pdf/construir_pdf.py --reservados /mnt/project-files/militar   # y .../politica: textos privados
```

Solo rehace un PDF si ha cambiado su texto, una imagen, su ficha o el diseño; `--forzar` lo rehace siempre.

## Dónde se guardan

En `/mnt/project-files/pdf/<id>/`, con `registro.json` al lado (fecha, páginas, peso, huella y avisos). **Nunca en este repositorio**: es público, también sus ramas y su historial, y las descargas son para usuarios registrados. La herramienta se niega a escribir aquí y `.gitignore` excluye los `.pdf`.

Lo único público es `docs/pdf.json`: qué documentos tienen PDF, sus páginas y su peso. Con eso la web enseña el botón con candado (`setupPdf` en `index.html`). Hay que subirlo después de generar. Cuando haya cuentas, `pdfAviso` se cambia por la petición del enlace al servidor.

## Archivos

- `construir_pdf.py`: imágenes, huella, vueltas del índice, comprobaciones y registro.
- `maquetar.js`: monta el libro desde `docs/<id>.html` y reparte las páginas. Para no dejar huecos adelanta párrafos a una figura (nunca cruza un título), la reduce hasta donde se leen sus rótulos o parte un cuadro. Lo que hace sale como `ajuste`.
  Los documentos breves (los que no numeran sus partes) llevan las partes seguidas, sin abrir página en cada una.
- `libro.css`: diseño. Los colores salen de `CATS` (`index.html`) y de cada parte del documento.
- `portadas.json`: imagen de portada, siempre una ya aprobada del documento. Sin ella, la portada lleva el emblema del apartado.
- `fuentes/`: Outfit e Inter de grosor fijo (OFL); se crean con `preparar.py`.

## Antes de dar uno por bueno

La herramienta se detiene, y no sustituye el PDF anterior, si falta una imagen o un marcador, si una página no es A4 o está en blanco o si algo se sale del margen. Los avisos (páginas con mucho hueco) hay que mirarlos, y también las láminas con rótulos.
