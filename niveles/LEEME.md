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

- `olimpo3d.js`: la escena en 3D (camino, escalinata, escudos, templo, vegetación, cámara de vuelo). Se descarga sola al acercarse a ella (unos 11 MB) y se para cuando no se ve.
- **Cómo consigue ir fluida**: con la cámara en marcha se dibuja con materiales ligeros (`monteL`, `piedraL`, `cantoL`) y menos nitidez; al pararse se hace una sola «foto» con todo el detalle, por franjas, y se funde con lo anterior. Quieta, cada fotograma solo añade nubes, fuego, nieve y revelado. Al empezar, `calibra()` mide el dispositivo (lo escribe en la consola: «Olimpo: …») y elige nitidez y franjas; si no puede con el movimiento, pasa de un escalón a otro fundiendo fotos («cortes»). Lo que se mueva siempre tiene que ir en la escena `encima`.
- `olimpo/materiales.js`: roca, nieve, tierra, hierba y mármol. Qué se ve en cada punto depende de altura, pendiente, orientación y huecos del relieve.
- `olimpo/camara.js`: cielo, aire, nubes con volumen (rayos sobre `nube.bin`), oclusión ambiental, destello, revelado y grano.
- `olimpo/malla.bin`, `relieve.webp`, `sombra.webp` y `nube.bin`: el monte ya tallado. Se rehacen con `python3 herramientas/olimpo/hornear.py niveles/olimpo` (numpy, pillow, embreex; un minuto). Las medidas del camino deben coincidir con las de `olimpo3d.js`.
- `olimpo/roca-cocida.webp` y `roca-cocida-n.webp`: el material de la roca ya resuelto, para la versión ligera. Rehacerlos con `node herramientas/olimpo/cocer.js` (dos o tres minutos) si cambian `monte()` o el relieve.
- Texturas y cielos: fotografías CC0 (uso libre, sin obligación de citar) de Poly Haven y ambientCG, tomadas del paquete de npm `aframe-enviropacks` 0.10.0 y preparadas con `herramientas/olimpo/texturas.py`: Rock 05, Mossy Rock, Aerial Grass Rock, Forrest Ground 03, Sandstone Cracks, Snow003, Winter Lake 01 y The Sky Is On Fire.
- `three/three.js`: las piezas necesarias de three.js r188 (licencia MIT, en la misma carpeta), servidas desde la propia web. Se rehace con esbuild a partir de `herramientas/olimpo/three-piezas.js`, con `--bundle --minify --format=esm`.
- `olimpo.js` y `olimpo.css`: botones, ficha, teclado y la escalera plana, que queda para los dispositivos sin 3D o con ahorro de datos.
- Para pruebas: `OLIMPO_PLANO = 1` obliga a la plana y `OLIMPO_3D = 1` acepta el 3D por programa (con un número menor que 1, además, lo dibuja más pequeño). `OLIMPO_CORTES = 0` o `1` obliga a volar o a cortar.
 La primera vez de cada visita se sube desde abajo hasta el escalón propio; sin animación si el dispositivo o la persona lo piden. Los rangos salen de `RANGOS`: al cambiar uno, la escalera cambia sola. El escalón 51 solo existe para Imperator Supremus; para los demás, la cima es el templo.
