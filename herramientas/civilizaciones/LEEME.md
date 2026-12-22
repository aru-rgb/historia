# Archivos de civilizaciones e imágenes

Cada civilización vive en `civilizaciones/<id>/` (el id es el de `catalog.json`):

| Archivo | Qué es | Quién lo escribe |
|---|---|---|
| `ficha.json` | Índice común de 24 apartados (con sus subapartados), textos, fuentes y qué está documentado | Claude, con fuentes históricas fiables |
| `imagenes.json` | Plan visual: un recurso por imagen, con apartado, orden, diseño, ficha del prompt, título, descripción, avisos | Claude; lo completa `planificar.py` |
| `plan-visual.md` | Informe legible del plan: qué hay, qué falta, dónde va y cuánto cuesta | `planificar.py` |
| `web.json` | Variantes web de cada imagen (tamaños y pesos) | `preparar_web.py` |

El documento HTML **no se escribe a mano**: lo genera `construir_html.py` a partir de `ficha.json` e `imagenes.json`.

## Herramientas (ninguna gasta créditos salvo la generación real)

- `planificar.py <civ> [--proponer]`: completa el plan (diseño del manual, estado, imagen validada que se reutiliza, capa de código, coste pagado y estimado) y propone los diseños que la documentación permite.
- `comprobar_civilizacion.py <civ>`: índice, apartados, duplicados (misma imagen, mismo prompt, parecido visual), fichas y documentación, anotaciones marcadas, inscripciones verificadas, aviso de IA en todo, tamaño y calidad del diseño validado, pergamino, texto escrito por la IA (OCR) y presupuesto.
- `preparar_web.py <civ>`: variantes WebP (1600 px, calidad 86; 640 px, calidad 80; 2048 px, calidad 88, solo con almacenamiento externo) con la marca de IA en los metadatos. En modo muestras van a `vista-previa/web/`.
- `construir_html.py <civ> [--idioma en]`: el documento, con las imágenes en su apartado, pie con título, descripción, **aviso de IA siempre**, nivel de documentación y aviso de rigor; los rótulos, identificaciones y anotaciones son **texto real en una capa SVG**, traducible. En modo muestras va a `vista-previa/docs/`.
- `generar_civilizacion.py <civ>`: una sola orden para todas las imágenes pendientes, con la calidad validada de cada diseño y el tope de la civilización. Solo simulación mientras la generación masiva esté desactivada. En GitHub: flujo **Imágenes · civilización completa**.

## Reglas

- Sin portadas: «Ficha rápida» y «En pocas palabras» no llevan imágenes; el perfil `fichas` está excluido de la producción.
- Toda imagen hecha con IA lleva el aviso de reconstrucción con IA, sea cual sea su nivel de documentación.
- Las imágenes validadas se reutilizan sin regenerar cuando son históricamente adecuadas para la civilización.
- La web sirve siempre la imagen limpia; los textos los pone el código.
- Los originales PNG de OpenAI se guardan fuera del repositorio, como descargas adjuntas de la publicación `originales-<civ>` (o `originales-pruebas`). Para servir las imágenes desde otro sitio basta con cambiar `almacenamiento.base_url` (y `base_url_externo`) en `config.json` y volver a construir el HTML.
- Presupuesto (`presupuesto.py`): 94 USD por ciclo de facturación de OpenAI y 7 USD por civilización, contando pruebas y regeneraciones. El día de inicio del ciclo está en `presupuesto.ciclo.dia_inicio` (pendiente de confirmar).

## Imágenes definitivas e integración en el archivo

- Una imagen aprobada como definitiva lleva en `imagenes.json` un bloque `definitiva`: archivo en la rama `imagenes-revision` (`definitivas/<civ>/`), prompt exacto (`herramientas/imagenes/validados/civ/<civ>/<id>.prompt.txt`) y su huella, parámetros, coste real con regeneraciones y dónde está el PNG original (publicación `originales-<civ>`). Las fuentes históricas de cada imagen van en `fuentes`.
- `construir_html.py` numera las figuras siguiendo el índice, pone título, descripción, fuentes, aviso de IA y aviso de rigor en el pie, y deja ampliar cada imagen con sus rótulos sin JavaScript (`<details>`: la web carga los documentos con `innerHTML` y usa el `#` para navegar, así que no sirven ni los scripts ni `:target`).
- Colocación: la marca `<?fig id?>` dentro del `texto` fija el sitio de una figura; las demás se reparten solas entre los párrafos. El texto nunca rodea una imagen: las figuras van aparte, entre párrafos; los retratos, centrados.
- Índice común: `indice_comun.json` (8 partes, 39 apartados), aprobado el 18-12-2026. Normas de redacción: `normas_redaccion.md`.
- `guia_redaccion.py <civ>` genera `civilizaciones/<civ>/redaccion.md` con el estado de cada apartado y sus figuras numeradas.
- Fotos reales (`fotos` en ficha.json) y esquemas por código (`esquemas`: mapas y líneas del tiempo de `esquemas.py`) se colocan con la misma marca `<?fig id?>`.

## Rótulos, mapas y esquemas: normas para toda la producción (22-12-2026)

Antes de dar por bueno un documento hay que pasar `node herramientas/civilizaciones/comprobar_rotulos.js <civ> <carpeta>` (sin avisos) y mirar las capturas. Se comprueba la lámina en el documento, en el móvil y ampliada.

- Si el fallo está en un texto, una línea o una leyenda, se corrige en la capa (SVG o HTML). Una imagen solo se regenera si el fallo está en el propio dibujo.
- Las líneas se dibujan debajo de los textos, con halo claro, y no cruzan caras ni otros objetos. Ningún rótulo cae encima de una figura si hay fondo libre al lado.
- Los textos no se cortan ni tocan los bordes, una ruta, una frontera u otro texto. Las leyendas y los títulos van en cajas opacas y no tapan nombres.
- Con menos de 640 px (retratos y rejillas) o 940 px (láminas apaisadas), los rótulos pasan a ser números y sus nombres van en una lista debajo.
- Ajustes disponibles en los datos: `en`, `ancla`, `corte`, `punto_linea` (láminas); `rotulos_x` (rejillas); `dy`, `x_texto`, `nota_en`, `textos` (mapas).
- La variante `solo_ampliar` de `web.json` es la de resolución completa: no se ofrece en la página, solo la descarga el visor. Tiene que ser idéntica a la de 1600 px. La inscripción de `sumer-43` va dentro de la imagen de 1600 px y su original está en blanco, por eso no tiene variante mayor.
- Cada corrección se anota en `civilizaciones/<civ>/correcciones.md`.
