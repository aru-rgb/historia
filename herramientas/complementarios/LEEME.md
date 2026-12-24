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

- «Su historia contada» es el bloque más largo: toda su vida seguida, por capítulos y en orden, desde el mundo que encontró hasta lo que hicieron con su nombre. Sin escenas inventadas. Lo dudoso se cuenta como «esto es lo que contaban» o «esto es lo que se cree».
- Los otros 13 bloques se desarrollan con datos que completan la historia, sin repetirla. El modelo es `textos/shulgi.txt`, de unas 7.500 palabras. Los personajes poco conocidos salen más cortos.

El último bloque reúne las pistas de su época, lo seguro, lo discutido y lo que no se sabe, dónde verlo hoy, el glosario y las fuentes consultadas. Si de una pregunta no hay datos, se dice; no se rellena: los apartados se juntan o se quitan. Los bloques se adaptan a mujeres, héroes de leyenda y personas que no gobernaron.

## Índice de las ciudades

1 Su historia contada · 2 La ciudad de un vistazo · 3 Dónde estaba · 4 Cómo era por dentro · 5 Cómo vivía la gente · 6 En qué creían · 7 Quién mandaba y de qué vivía · 8 Sus personajes · 9 Lo que dejó · 10 Cómo lo sabemos

- «Su historia contada» es el bloque más largo. Cuenta seguido, por capítulos y en orden, todo lo que se sabe de la ciudad: antes de ella, cómo nació, cómo creció y quién la gobernó, su mejor momento, sus guerras, su caída y cómo la encontraron.
- No hay escenas inventadas. Si algo no se sabe con seguridad, se escribe «esto es lo que se cree» y se explica.
- Los bloques 2 a 10 completan la historia y no la repiten.
- «Sus personajes» dice solo quién, cuándo y qué hizo, en una línea, con el enlace a su documento.
- El modelo es `textos/uruk.txt`. En las ciudades poco conocidas, los apartados se juntan o se quitan.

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
