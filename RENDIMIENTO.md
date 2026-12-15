# Bloq · Segunda fase de optimización gráfica (histórico)

Para la versión con «Explorar» consulta `EXPLORAR.md` y `flight-results.json`. Las mediciones y la descripción siguientes corresponden a la fase anterior.

**Alcance:** Sol y Luna, calendario lunar y coste del Bloom de Sistema solar. La comparación usa la compilación anterior de Bloq y la optimizada, no estimaciones a partir de un objetivo de FPS. Los datos sin redondear de cada vista están en `graphics-results.json`.

## Resumen

En SwiftShader, la media de los tiempos medios de las cinco vistas bajó de **243,16 a 200,13 ms** (−17,7 %). La media de sus percentiles 95 bajó de **671,68 a 271,12 ms** (−59,6 %). Cada vista pesa lo mismo: no son percentiles de una distribución combinada. Hubo menos llamadas y triángulos en todas las vistas. El coste medio de Órbita aumentó un 2,5 % y la mediana del Sol subió, aunque en ambos se redujo el p95. No se alcanzaron 60 FPS ni se puede descartar que haya tirones en otros equipos.

### Fotogramas de la escena principal

Cada celda indica **antes → después**. Los tiempos están en milisegundos; menos es mejor. Los FPS son 1000 dividido por el intervalo medio entre comienzos de render, no los Hz del monitor. El p95 describe la cola de cuadros lentos; con muestras cortas es sensible a un solo bloqueo.

| Vista | Cuadros | FPS | Tiempo medio | Mediana | p95 | Llamadas/cuadro | Triángulos/cuadro |
|---|---:|---:|---:|---:|---:|---:|---:|
| Sol | 35 → 36 | 6,80 → 6,87 | 147,1 → 145,5 | 58,9 → 152,6 | 543,0 → 208,6 | 5 → 4 | 22 690 → 20 250 |
| Luna | 14 → 27 | 2,80 → 5,09 | 357,0 → 196,6 | 312,1 → 200,0 | 805,7 → 252,3 | 4 → 3 | 71 456 → 43 472 |
| Tierra | 19 → 22 | 3,90 → 4,21 | 256,4 → 237,4 | 232,3 → 232,6 | 958,5 → 339,2 | 8 → 5 | 73 928 → 40 392 |
| Órbita | 23 → 22 | 4,30 → 4,20 | 232,4 → 238,3 | 199,8 → 234,4 | 717,5 → 290,5 | 16 → 11 | 70 154 → 52 532 |
| Horizonte | 24 → 29 | 4,49 → 5,47 | 222,9 → 182,7 | 217,7 → 172,9 | 333,7 → 265,0 | 11 → 9 | 27 114 → 23 304 |

### CPU, memoria y trabajo gráfico

| Vista | CPU del renderizador (%) | CPU del proceso gráfico (%) | Heap JS (MiB) | Temporizador WebGL (ms) |
|---|---:|---:|---:|---:|
| Sol | 24,5 → 11,8 | 170,3 → 181,9 | 19,95 → 18,61 | 61,9 → 43,5 |
| Luna | 31,3 → 10,4 | 163,4 → 183,4 | 20,73 → 18,92 | 195,2 → 88,1 |
| Tierra | 23,1 → 10,0 | 172,0 → 182,6 | 20,85 → 19,31 | 184,5 → 107,5 |
| Órbita | 22,7 → 8,2 | 169,6 → 180,3 | 21,35 → 19,42 | 108,3 → 107,8 |
| Horizonte | 31,8 → 11,3 | 161,0 → 177,6 | 21,40 → 19,94 | 70,6 → 47,6 |

- **Software:** Chromium 158.0.8127.0, ANGLE Vulkan, SwiftShader Device (Subzero). CPU por proceso mediante `SystemInfo.getProcessInfo` del Chrome DevTools Protocol; 100 % equivale a un núcleo. La CPU media del renderizador bajó de 26,68 % a 10,32 %, pero la del proceso gráfico **subió** de 167,25 % a 181,15 %. SwiftShader ejecuta ese trabajo en CPU. No se midió consumo eléctrico.
- **Memoria:** `Runtime.getHeapUsage` después de solicitar recolección de basura. Media de 20,86 → 19,24 MiB. No es RAM total, VRAM ni una prueba de ausencia de fugas prolongadas.
- **Tiempo gráfico:** mediana de las consultas `EXT_disjoint_timer_query_webgl2` disponibles para el dibujo del lienzo principal, desde el borrado hasta completar el envío de comandos de ese turno. Se descartan las consultas pendientes ante una discontinuidad. No incluye todo el compositor ni es una medida de GPU física.
- **Hardware:** no había dispositivos `/dev/dri` ni NVIDIA. Al desactivar el rasterizador por software y solicitar ANGLE GL, Chromium no pudo abrir WebGL 2. No se obtuvieron cifras de FPS, tiempo de GPU, VRAM o potencia en hardware acelerado.

### Otras comprobaciones

- Calendario de 31 días: **93 → 3** llamadas de dibujo por cuadro. Se agrupan los núcleos, bloques y tetones; cada día retiene su propia orientación y dirección de iluminación.
- Sistema solar: la cadena de posprocesado con Bloom pasó de **17 a 11** triángulos de pantalla completa, incluyendo la composición final. La suma de áreas de los viewports fue 826 686 → 594 065 píxeles (−28,1 %). El primer paso cambió de 780 × 397 a 390 × 199 y la salida quedó en 780 × 397. Son áreas procesadas, no una reducción medida de energía. La escena completa registró 111 → 105 llamadas.
- Indicador: se contrastaron 18 ventanas con un contador externo de borrados WebGL del mismo lienzo. Desviación absoluta máxima: **0,051 FPS** redondeada hacia arriba. En pausa el contador deja de publicar muestras al quedar inactivo.
- `WEBGL_lose_context`: se simuló la pérdida y se solicitó la restauración en Horizonte. Se verificaron nuevos cuadros con llamadas WebGL y sin errores de programa. Es un caso probado, no una garantía frente a cualquier reinicio del controlador.
- En la prueba de zoom de Tierra, el lote visible pasó de 811 a 471 instancias al alejarse. Se conservó el mismo lienzo WebGL durante el recorrido por los cinco modos. Pasaron las pruebas de selección, rotación, zoom, pausa y tiempo inverso, pantalla completa, calendario, interfaz de 390 px y carga sin conexión tras instalar la caché. La compilación con TypeScript y las verificaciones científicas de `npm test` terminaron sin errores.

## Método y reproducción

Una corrida por versión, en el mismo entorno, con escritorio de 1280 × 850, Madrid, 21 de junio de 2025 a las 15:00 locales como inicio, reloj a 60×. El reloj continúa durante la secuencia Sol, Luna, Tierra, Órbita y Horizonte. Calentamiento de 3,2 s y ventana de 5,5 s por vista. Se excluye el último cuadro incompleto; los intervalos son uno menos que los cuadros. Se cuentan directamente las llamadas `draw*` de WebGL, no los callbacks de `requestAnimationFrame`. Las llamadas, triángulos y anchura interna se resumen con su mediana.

La resolución adaptativa se mantuvo activa: la anchura interna mediana fue 780 → 592 px, con el mismo tamaño de interfaz. Es una prueba del conjunto de cambios en uso, **no** una prueba a resolución interna fija. El factor de calidad no cambia las efemérides, la geometría detallada de primera plana ni el tamaño CSS. En movimiento puede reducir la nitidez; en pausa vuelve a la resolución base. No se midieron diferencias estadísticamente significativas ni se extrapolan estos resultados a teléfonos o GPU físicas.

1. `npm ci`, `npm run build`, `npm test` y `npm start`. Para comparar dos compilaciones, conserva una copia del primer `dist` fuera del proyecto antes de recompilar.
2. Con el servidor en el puerto 3000 y Chromium instalado, ejecuta `RESTORE=1 node graphics-bench.mjs` sobre la versión optimizada. En la anterior, sin indicador, omite `RESTORE`. La variable `CHROMIUM` permite especificar el ejecutable. `HARDWARE=1` omite las opciones que fuerzan SwiftShader; confirma siempre el renderizador informado antes de clasificar el resultado.
3. `node effects-bench.mjs /ruta/al/dist-anterior dist` mide pasadas de pantalla y calendario. Usa `node effects-bench.mjs dist` si solo se dispone de la versión nueva.
4. `node observatory-test.mjs` y `node browser-test.mjs` ejercitan el explorador y Sistema solar en Chromium. Las pruebas de ubicación pueden necesitar conexión.
