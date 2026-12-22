# Juego «Campaña»

Página `#juegos/campana` (`campana/campana.js` y `campana.css`). Los datos salen de los `.txt` de esta carpeta:

    python3 herramientas/campanas/construir.py --comprobar   # valida; sale con 1 si hay errores
    python3 herramientas/campanas/construir.py               # escribe campanas/*.json
    node herramientas/campanas/comprobar_campana.js [carpeta de capturas]

## Añadir una campaña

1. Crea `<id>.txt` copiando `lagash-umma.txt` (sin lugares seguros) o `alejandro-persia.txt` (con marcha) y añade el id a `orden.txt`.
2. Las etapas son hechos documentados, en orden. **No se añade ni se quita ninguno para llegar a una categoría**: la categoría sale sola del número de etapas (Teniente 3–5, Capitán 6–10, Coronel 11–20, Gran General 21 o más). Acota el tema para que la lista sea completa.
3. Cada etapa necesita al menos 5 preguntas de cada nivel (1 fácil, 2 normal, 3 difícil); la parte `[comun]`, 6 de cada nivel; y `[crono]`, 8 hechos en orden. Con menos, las preguntas se repetirían al volver a una etapa.
4. Escribe la línea `carta:` y ejecuta `construir_carta.py` (abajo). Después, `construir.py` y `comprobar_campana.js`.

## Formato

- Pregunta: `nivel | pregunta | correcta | mala | mala | mala | mala = explicación | fuente`. Se enseñan la correcta y tres malas al azar.
- Lugar de una etapa: `batalla: <id>` toma el punto y su precisión de `batallas.json`; `punto: lat lon e|a|d` lo escribe a mano (exacto, aproximado, discutido); `sinlugar: lat lon` es para lugares desconocidos: el número solo indica el orden, y `donde` debe decirlo.
- Recorrido: `ruta: marcha` con líneas `paso:` (un id de etapa o `lat lon | nombre`), solo con lugares que citen las fuentes. `ruta: orden` une las etapas sin pretender que sea un camino.

- Fondo del mapa: `carta: lon1 lon2 lat1 lat2 | simplificación en grados | rango máximo de río` es la zona que se puede recorrer. `construir_carta.py` recorta ahí las costas, lagos y ríos de Natural Earth (dominio público) y escribe `campanas/carta-<id>.json`. Son los actuales: `notamapa` debe decirlo.
- Rótulos del fondo: `rotulo: lat lon | nombre | mar|region|rio`. Solo orientan, no marcan fronteras, y se ocultan durante las preguntas. Si no caben, no se dibujan.

## Reglas de contenido

- Cada pregunta lleva su fuente, que el jugador ve al responder. No uses los bandos, mandos ni resultados de `batallas.json` sin contrastarlos: muchos están escritos sin fuente.
- Si las fuentes no coinciden, pregunta «según Arriano» o pregunta por la diferencia. Las cifras antiguas, siempre con su autor.
- La respuesta no puede leerse en el título de la campaña ni en el nombre de la etapa: están a la vista mientras se pregunta.
- `historia` cuenta lo que pasó de verdad y se enseña gane o pierda el jugador.

## Decisiones

- **Retirada**: solo cuenta al fallar en la primera batalla, como dice el plan. Retroceder desde otra no suma. Está en `Reglas.cerrar`.
- **Abandonar** cuenta como perdida: si no, serviría para borrar retiradas.
- **Puntuación**: la tabla del modo Puntuación (+2/−1, +5/−3, +10/−5), solo como marcador. No es experiencia y la página lo dice. Las recompensas del plan (50 a 500 XP) no se enseñan hasta que existan.
- **Trampas**: cada respuesta se guarda antes de enseñarse, así que recargar no sirve. Editar los datos del navegador sí; eso solo lo evita el servidor, que no debe aceptar nunca partidas jugadas sin él.

## Fuentes de las dos primeras

- `lagash-umma`: las del documento `guerra-entre-lagash-y-umma`.
- `alejandro-persia`: Arriano, libros I a III, y Diodoro XVII, 40–63, consultados en traducción inglesa y en resúmenes de lectura, más Wikipedia en inglés y Livius.org. Falta contrastar con bibliografía académica moderna.

## Qué falta

- Más campañas: segunda guerra púnica, Galia, cruzadas, mongoles, napoleónicas y guerras mundiales. Alejandro en Sogdiana e India sería otra campaña.
- Experiencia, recompensas y guardado en la cuenta (puntos 20, 25 y 29 del plan).
- Preguntas en inglés, catalán y francés.
