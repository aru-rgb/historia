#!/bin/bash
# Sube los PNG originales de OpenAI (herramientas/imagenes/_originales/<perfil>/<id>.png)
# como descargas adjuntas de una publicación de GitHub: no entran en el repositorio.
# Uso: subir_originales.sh <civ o «pruebas»>   (necesita GH_TOKEN y GITHUB_REPOSITORY)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
CIV="${1:-pruebas}"; [ -z "$CIV" ] && CIV=pruebas
ORIG="$DIR/_originales"
[ -d "$ORIG" ] || { echo "No hay originales que subir."; exit 0; }
PLANT=$(python3 -c "import json;print(json.load(open('$DIR/config.json'))['almacenamiento']['originales']['etiqueta'])")
TAG="${PLANT/\{civ\}/$CIV}"
if ! gh release view "$TAG" -R "$GITHUB_REPOSITORY" >/dev/null 2>&1; then
  gh release create "$TAG" -R "$GITHUB_REPOSITORY" --prerelease --title "Originales de imágenes · $CIV" \
    --notes "PNG originales de OpenAI, en máxima calidad, de las imágenes de HISTORIA ($CIV). No se publican en la web: las versiones web son WebP generadas a partir de estos archivos."
fi
shopt -s nullglob
for f in "$ORIG"/*/*.png; do
  perfil=$(basename "$(dirname "$f")"); id=$(basename "$f" .png)
  cp "$f" "$RUNNER_TEMP/${perfil}__${id}.png"
  gh release upload "$TAG" "$RUNNER_TEMP/${perfil}__${id}.png" -R "$GITHUB_REPOSITORY" --clobber
  echo "Original guardado: $TAG / ${perfil}__${id}.png"
done
