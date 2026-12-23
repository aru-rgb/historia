# Documentos complementarios

Ciudades, personajes, acontecimientos y dinastías que cuelgan del documento general de una civilización. No gastan créditos: reutilizan las figuras aprobadas de `docs/sumer.html` y fotografías libres de museo.

```
python3 herramientas/complementarios/construir.py --comprobar   # no escribe nada
python3 herramientas/complementarios/construir.py               # monta todos y los marca como publicados
python3 herramientas/complementarios/construir.py lagash        # solo uno
```

Escribe `docs/<id>.html` y actualiza la ficha en `catalog.json` (`s`, `x` y `r`). No edites el HTML a mano: cambia `textos/<id>.txt` y vuelve a montar.

## Escribir un texto

El archivo se llama como el id del catálogo. Empieza con la cabecera:

```
resumen: Una frase para la ficha.
relacionados: sumer girsu umma
---
```

| Notación | Resultado |
|---|---|
| `# Apertura` | Bloque de color |
| `## Título`, `### Título` | Apartado y subapartado (salen en el índice) |
| `: Clave = valor` | Ficha rápida |
| `> c. 2450 a. C. = Qué pasó.` | Línea del tiempo |
| `\| a \| b \|` | Tabla; la primera fila es la cabecera |
| `- texto` | Lista |
| `!entrada texto` | Párrafo de entrada |
| `!nota texto` | Nota |
| `!caja Título` … `!fin` | Recuadro |
| `!fig id [pie]` | Figura de Sumeria (`sumer-07`) o foto de `fotos.json` (`foto-gudea-b`) |
| `!fig sumer-53` | Imagen de IA propia de estos documentos, descrita en `figuras_ia.json` |
| `{fig id}` | Mención a una figura |
| `**negrita**`, `*cursiva*` | |
| `[texto](id)` | Enlace a otro documento; `arboles/lagash1` lleva a un árbol |

## Índice de los personajes

Los personajes tienen un esquema propio, que responde a las preguntas de quien no sabe nada:

1 Su historia contada · 2 Quién fue, en pocas palabras · 3 El mundo en que nació · 4 De dónde viene · 5 Cómo empezó · 6 Cómo llegó al poder (o a la fama) · 7 Lo que hizo · 8 Sus guerras y enemigos · 9 Cómo era · 10 Las personas de su vida · 11 Sus últimos años y su muerte · 12 Lo que dejó · 13 Leyenda y realidad · 14 Cómo lo sabemos

El último bloque reúne las pistas de su época, lo seguro, lo discutido y lo que no se sabe, dónde verlo hoy, el glosario y las fuentes consultadas. Si de una pregunta no hay datos, se dice; no se rellena: los apartados se juntan o se quitan. Los bloques se adaptan a mujeres, héroes de leyenda y personas que no gobernaron.

## Índice de las ciudades

1 Su historia contada · 2 La ciudad, en pocas palabras · 3 Dónde estaba · 4 Cómo nació · 5 Un paseo por la ciudad · 6 Su dios y sus templos · 7 Quién mandaba · 8 La vida de su gente · 9 De qué vivía · 10 Su historia, etapa por etapa · 11 Sus guerras, su ejército y sus rivales · 12 Sus personajes · 13 Cómo cayó · 14 Lo que dejó · 15 Leyenda y realidad · 16 Cómo lo sabemos

En las ciudades poco conocidas, los apartados se juntan o se quitan.

## Reglas

- Los bloques son los del esquema aprobado de cada tipo. Un apartado sin fuentes se quita, no se rellena.
- Las fuentes van en dos listas: las consultadas y las citadas a través de ellas.
- Lo documentado, lo deducido y lo discutido se distinguen en el texto.
- Una foto nueva va en `img/fotos/` y en `fotos.json`, con autor y licencia.

## Documentos reservados

Los militares y políticos no se suben a este repositorio, que es público. Se montan fuera:

```
python3 herramientas/complementarios/construir.py --texto /ruta/privada/x.txt --salida /ruta/privada/x.html
```

Si llevan imágenes propias, añade `--figuras /ruta/privada/figuras_ia.json`; los archivos van en `img/` junto a ese JSON.

En ese modo se niega a escribir dentro del repositorio.
