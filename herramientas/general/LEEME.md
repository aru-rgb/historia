# Documentos generales de civilización

`python3 herramientas/general/construir.py sumer` monta `docs/sumer.html` a partir de `sumer/*.txt`, en orden alfabético. No se edita el HTML a mano. Si algo no cuadra (bloque sin colocar, enlace sin ficha, figura desordenada, apartado perdido), avisa y no escribe nada. Coste 0.

- `=== Parte`: empieza una hoja. `## id|Título` y `### id|Título`: apartados.
- `! ` entradilla, `~ ` nota, `- ` lista, `**negrita**`, `*cursiva*`.
- `[[id|texto]]`: enlace a otra ficha. `{f12}`: cita de la figura 12.
- `@@N`: inserta el bloque N de `bloques.json` (tablas, figuras y recuadros ya aprobados, tal cual).
- `%% Título` … `%%`: recuadro nuevo.
- `marco.json`: estilos del inicio, etiquetas de cada hoja y apartados que no pueden faltar.

Tono (Adrià, 23-12-2026): para alguien que no sabe nada. Explicar cada palabra la primera vez, dar contexto, causa y consecuencia, y decir «no lo sabemos» cuando toca. Las imágenes no se cambian.

Al cambiar el texto quedan atrasados el PDF y las traducciones (en, ca, fr).
