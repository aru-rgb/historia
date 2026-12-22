# Sumer: estado y pasos para publicar

Preparado el 18-12-2026. Nada de esto se ha hecho: publicar requiere la autorización expresa del usuario.

## Estado
- Documento completo: 9 partes, 40 apartados, unas 25.500 palabras.
- 64 figuras: 52 ilustraciones definitivas, 9 mapas y esquemas por código, 3 fotografías reales con licencia libre.
- Revisión final: todas las figuras colocadas una sola vez, ninguna referencia «fig.» rota, todos los enlaces `#doc-` existen en catalog.json, comprobar_civilizacion.py sin errores, tablas legibles en móvil (se desplazan de lado).
- Coste de imágenes: 4,62 USD de 7. Ciclo actual: 8,29 USD de 94.

## Qué haría la publicación
1. `config.json`: `modo` → "definitivo" solo para Sumer (o publicar con un modo por civilización).
2. Copiar las variantes web (`vista-previa/web/sumer/`, unos 17 MB) a `img/civ/sumer/`.
3. Generar `docs/sumer.html` con `construir_html.py sumer` (sustituye al documento antiguo retirado de main).
4. Pasar en `catalog.json` la ficha «sumer» a estado publicado.
5. Fusionar en main por petición de cambios (PR), revisando que la web cargue el documento, el escudo y el índice lateral.
6. Traducciones (docs/en, ca, fr): pendientes; no forman parte de esta publicación salvo que se pidan.
