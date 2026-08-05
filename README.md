# Restaurador ADMM — demo en el navegador

Denoising de imágenes con ruido multiplicativo usando ADMM + regularización por
Variación Total isotrópica. Todo el cómputo corre en el navegador (Python vía
[Pyodide](https://pyodide.org/)); no se envía ninguna imagen a un servidor.

Demo en vivo: https://diegofpm.github.io/restaurador-admm/

## Uso

Abre `index.html` (o el link de arriba), sube una imagen (JPG, PNG, WEBP, BMP,
GIF, HEIC/HEIF o TIFF), ajusta los hiperparámetros del modelo y corre la
restauración. Con "Grid search" puedes barrer varios valores de alfa y ver el
mejor PSNR obtenido.

Parte del trabajo de tesis de restauración de imágenes con ADMM.
