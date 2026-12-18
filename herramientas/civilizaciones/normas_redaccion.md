# Normas de redacción de los archivos de civilización

Aprobadas por el usuario el 18-12-2026 para todos los archivos de civilización de HISTORIA.

## Contenido
- Contenido profundo, detallado y de calidad enciclopédica.
- Máximo rigor histórico, con fuentes académicas, arqueológicas y documentales fiables.
- Distinguir siempre los hechos documentados, las hipótesis y los debates historiográficos.
- Explicar las causas, el desarrollo y las consecuencias de los acontecimientos.
- Dar fechas, nombres, lugares, cifras y conceptos cuando estén documentados.
- Nada de repeticiones, relleno ni afirmaciones sin fundamento.
- La profundidad no se limita a lo que muestran las imágenes.
- Si una ilustración contradice las evidencias, mandan las fuentes y el texto lo explica.

## Forma
- Lenguaje profesional, claro, educativo y fácil de entender.
- Tablas, comparaciones, esquemas y cronologías cuando ayuden a entender.
- El texto va siempre a todo el ancho; las imágenes, aparte y entre párrafos.
- Referencias a otros archivos de HISTORIA con enlaces `#doc-<id>` que existan en `catalog.json`.

## Recursos de maquetación (estilos de la web)
- `<h3>` para las secciones internas de un apartado.
- `<table class="sm-tab">` para tablas; `<div class="box"><h4>…</h4>…</div>` para debates («Se discute: …»), recuadros de «Fuente y realidad» y avisos de lectura.
- En los debates, separar con negrita **Lo documentado**, **Lo que se deduce** y **Lo hipotético** cuando ayude.
- `<div class="sm-sum">` para tres cifras clave; `<p class="nota">` para notas de método y cronología.
- Figuras: `<?fig id?>` las coloca y `<?ref id?>` las cita como «fig. N». La numeración la pone `construir_html.py`.
- Índice: `indice_comun.json` (8 partes, 39 apartados). Los títulos de la parte III se adaptan a cada civilización.
