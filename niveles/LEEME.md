# Niveles, rangos y experiencia

Puntos 20 a 25 del plan (prioridad 6). `niveles.js` tiene las reglas, el guardado y las pantallas; se ve en `#lotuyo/nivel`.

**Se guarda en el navegador** y, cuando haya sesión, también en la cuenta (`servidor/LEEME.md`). La calcula el navegador. Quien sepa tocar los datos del navegador puede cambiar su experiencia. Es aceptable mientras no dé acceso a nada; el punto 29 (validarlo en servidor) sigue pendiente.

## Cómo funciona

- Todo movimiento pasa por `aplicar(clave, xp, …)`. La clave dice de dónde sale y nunca suma dos veces.
- El nivel no se guarda: sale de la experiencia, que nunca baja del mínimo del rango.
- **Lectura**: el texto se divide en párrafos. Cada segundo cuentan como leídas, como mucho, 400 palabras por minuto de lo que está a la vista. Se da por leído al 90 %. No cuentan glosario, relacionados ni fuentes.
- **Juegos**: lo respondido se guarda al momento; salir o recargar cuenta lo respondido. Un acierto no vuelve a sumar hasta pasados 7 días. Partida perfecta: 10 aciertos nuevos o más, sin fallos.
- **Campaña**: la experiencia de las preguntas se suma al cerrar cada etapa. El premio, una vez; el de no sufrir retiradas, otra vez aparte.
- **Civilización completa**: solo las que tienen lista en `civilizaciones.json`.

## Al publicar un documento

Añadir su id a su civilización en `civilizaciones.json`. `node herramientas/niveles/comprobar_niveles.js` avisa si falta alguno.
Los documentos de las enciclopedias dan 35: al abrirlos, llamar a `Niveles.lectura(it, body, byId, "especializado")`.

## Escudos

`escudos/{96,256,512}/<nivel>.webp`, versión 4: los 50 rangos de la lista de Adrià (26-12-2026). Originales y taller en la carpeta del proyecto, `escudos-rango/version-4/`.
El 51 (Imperator Supremus, exclusivo del fundador) no se sube a este repositorio, que es público: está en el almacén privado y lo pone `cuenta/cuenta.js` con `Niveles.fundador()`. Los puntos infinitos son solo lo que se ve; su experiencia real se guarda igual. En la web se llama siempre Imperator Supremus, no «fundador».

## Decidido aquí, sin confirmar por Adrià

400 palabras por minuto y 90 %; 7 días entre aciertos repetidos; Experto cuenta como Difícil; dejar una partida cuenta lo respondido; una etapa de campaña sin fallos no es «partida perfecta».
El rango 50 pide 1.000.000 (Adrià, 26-12-2026); el reparto de los demás no está confirmado.

## La subida al Olimpo

En el Resumen y en «Nivel y rangos» de «Lo tuyo». Un rellano por rango en una escalinata que rodea un monte, con el templo en la cima.

- `olimpo3d.js`: la escena en 3D. Monte, mármol, nubes, fuego y cielo se generan en el propio código; no hay imágenes ajenas. Se descarga solo al acercarse a ella y se para cuando no se ve. Si el dispositivo va lento, baja sola la nitidez y luego quita las sombras.
- `three/three.js`: las piezas necesarias de three.js r188 (licencia MIT, en la misma carpeta), servidas desde la propia web. Se rehace con esbuild: un archivo que reexporta los nombres `T.*` que usa `olimpo3d.js` más `mergeGeometries`, con `--bundle --minify --format=esm`.
- `olimpo.js` y `olimpo.css`: botones, ficha, teclado y la escalera plana, que queda para los dispositivos sin 3D o con ahorro de datos.
- Para pruebas: `OLIMPO_PLANO = 1` obliga a la plana y `OLIMPO_3D = 1` acepta el 3D por programa.
 La primera vez de cada visita se sube desde abajo hasta el escalón propio; sin animación si el dispositivo o la persona lo piden. Los rangos salen de `RANGOS`: al cambiar uno, la escalera cambia sola. El escalón 51 solo existe para Imperator Supremus; para los demás, la cima es el templo.
