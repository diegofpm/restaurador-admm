# Restaurador espacio-temporal — prototipo web 0.1

Abrir https://diegofpm.github.io/restaurador-admm/video/ en un navegador compatible con WebCodecs, OffscreenCanvas y Web Workers. No requiere instalación local. El video no sale del equipo del usuario.

## Alcance y limitaciones

- Entrada MP4 H.264 (avc1) no fragmentado. No admite todos los perfiles o formatos, rotación de pista, listas de edición ni audio.
- Resolución original o hasta 2160p, 1440p, 1080p, 720p, 480p, 360p, 240p, preservando aproximadamente las proporciones al redondear. No amplía videos pequeños.
- Salida WebM VP8 monocromática sin audio. Se mantienen los timestamps relativos; no se descartan cuadros de forma intencional. El resultado comprimido se acumula en memoria hasta la descarga.
- Chambolle–Pock acelerado, TV isotrópica espacial y cruz temporal uniforme. Alfa 0.4, beta 0.2, mu supuesto 1.0625, tolerancia RMS 0.01, 200 iteraciones máximo, editables. Intensidades cero se sustituyen por 1/255 en el solver y se restauran a negro en la exportación.
- Ventanas de B cuadros con solapamiento de dos. No es equivalente al mínimo global; el certificado es local. Se reportan ventanas que no alcanzan la tolerancia.
- Memoria del estado principal: N*(17B+20(B-1)) bytes. No incluye memoria del navegador, decodificador, copias ni resultado comprimido. Para pruebas iniciales elegir 360p/480p y 4 u 8 cuadros.
- Motor CPU JavaScript en float32; no hay WebGPU. Pruebas previas del solver frente a referencia float64: ocho casos, error máximo 1.414e-6. La validación integral de WebCodecs en navegador real sigue pendiente.

El código del restaurador de imágenes en la raíz del repositorio permanece independiente.

## v0.1.3
Cierre explícito de códecs y Worker al terminar, cancelar o fallar; revocación de resultados anteriores. Decodificación con preferencia por software y sin modo de baja latencia; codificación VP8 en modo calidad y comprobación del número de cuadros codificados. El límite del búfer se conserva; si falta un cuadro se reporta su posición y PTS. No se omiten ni inventan cuadros para continuar. La preferencia por software depende del navegador. No se ha validado aún de extremo a extremo en Brave.

## v0.1.4
Corrige la interpretación de offsets de composición negativos almacenados en tablas CTTS v0 no conformes, cuando el valor sin signo excede la duración de la pista y el valor con signo queda dentro de ella. Conserva el tratamiento de CTTS v1 y valida el número de muestras. No se aumenta el búfer ni se descartan cuadros. La reparación es una heurística de compatibilidad para archivos con metadatos no conformes; no altera el video original.
