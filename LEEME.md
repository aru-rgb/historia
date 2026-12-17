# Rama shorts-imagenes · imágenes del canal de Shorts HISTORIA

Esta rama NO es la web. Aquí el equipo digital del canal pide imágenes a OpenAI y las recoge.

- **Pedir:** subir `pedidos/<id>.json` (formato en `herramientas/shorts/generar_shorts.py`). El flujo «Shorts · generar imágenes» se lanza solo.
- **Recoger:** `imagenes/<id>/*.png` y el estado en `resultados/<id>.json`.
- **Gasto:** tope mensual en `herramientas/shorts/config.json` (`presupuesto_mensual_usd`); lo gastado, en `gasto.json`.
- **Estilo:** plantilla del dueño en `config.json` (tinta y lápices de colores, cabeza grande, extremidades finas).
- **Parar:** desactivar el flujo en Actions o poner `presupuesto_mensual_usd` a 0.
- La clave es el secreto `OPENAI_API_KEY` del repositorio; nunca aparece en el código ni en los registros.
