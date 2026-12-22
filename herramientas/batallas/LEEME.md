# Mapa de batallas

Página `#mapa/batallas` (función `batallas()` de `index.html`). Los datos se descargan de `batallas.json` solo al abrirla.
Fecha, lugar y época de cada batalla salen de `catalog.json`; el resto, de los archivos de esta carpeta.

    python3 herramientas/batallas/construir.py --comprobar   # valida; sale con 1 si hay errores
    python3 herramientas/batallas/construir.py               # escribe batallas.json y corrige catalog.json

Se puede repetir sobre cualquier `catalog.json`. Si al fusionar hay conflicto en ese archivo o en `batallas.json`, quédate con
el catálogo de `main` y vuelve a ejecutarlo.

## Archivos

| Archivo | Qué contiene |
|---|---|
| `fichas-*.txt` | Guerra, bandos, mandos, vencedor y nota de cada batalla, escritos a mano. En la contemporánea, también fecha y lugar de las que no los tenían. |
| `fichas-5-wikipedia.txt` | Lo mismo, sacado de la ficha del artículo de Wikipedia y revisado a mano (vencedores, emparejamientos y nombres). |
| `articulos.txt` | Artículo de Wikipedia de cada batalla, su guerra y, si no hay vencedor claro o no coincide con nuestra ficha, el resultado que da. |
| `referencias.txt` | Obras consultadas para bandos, mandos y resultado. Se muestran en la ficha en lugar del aviso «pendiente de citar». |
| `repetidas.txt` | Fichas del catálogo que son la misma batalla. No se borran: se muestra una sola vez. |
| `no-son-batallas.txt` | Fichas cuyo título parece de batalla y no lo es. |
| `coordenadas.txt` | Coordenadas con las que se escribió cada ficha. |
| `fuentes.txt` | Batalla equivalente en Wikidata o en CDB90 (ambas CC0), con su punto y su guerra. |
| `guerras.txt` | Traducción de los nombres de guerra de esas fuentes. |
| `lugares-revisados.txt` | Decisiones a mano sobre el lugar y su precisión. Manda sobre todo lo demás. |

## Precisión del lugar

- **Exacta**: el catálogo y otra fuente coinciden a menos de 10 km, o se ha revisado a mano. No indica los límites del campo de batalla.
- **Aproximada**: se conoce la zona, las fuentes difieren o falta una segunda fuente.
- **Discutida**: hay varias propuestas entre los historiadores.
- **Ninguna**: se conserva la ficha, sin marcador.

## Por qué hubo que corregir coordenadas

`gen/cat/aplicar.py` separaba en espiral las fichas que compartían lugar para que no se taparan. Eso desplazó 999 batallas
más de 1,5 km y algunas más de 200 km. Aquí se recuperan los puntos originales, y el mapa agrupa los marcadores.
**Las fichas que no son batallas siguen desplazadas.**

## Cómo añadir o completar una batalla

1. Añade o cambia su línea en `fichas-*.txt`. Deja vacío lo que no conste: no se inventa nada.
2. Si el lugar necesita una decisión, añádela a `lugares-revisados.txt` con su motivo.
3. Ejecuta `construir.py`.

## Qué falta

- Bandos, mandos y resultado de las batallas sin línea en `fichas-*.txt`, y la guerra de las que no la tienen.
- Un artículo o libro de referencia para las fichas propias que no aparecen en `articulos.txt` ni en `referencias.txt`. Las que sí aparecen se compararon con él:
  si el resultado no coincide, la ficha lo dice.
- Wikipedia es una fuente secundaria: para el documento de cada batalla hay que acudir a la bibliografía de su artículo.
- El Historical Conflict Event Dataset (CC0, doi:10.7910/DVN/6ZFC0V) serviría para comprobar vencedores; Dataverse no respondía.
