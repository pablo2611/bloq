# Explorar · a138a076

En Sol y Luna, pulsa **Explorar**. Para comprobar la cadencia del navegador, abre Diagnóstico gráfico (icono de pulso) durante la reproducción. Las grabaciones de aceptación son independientes de las mediciones.

## Antes → después · Chromium 158, SwiftShader

| Vista | FPS | ms/cuadro | p95 ms | Heap JS MiB | Tiempo gráfico ms¹ |
|---|---:|---:|---:|---:|---:|
| Sol | 6,9 → 16,2 | 145,5 → 61,6 | 350,3 → 162,1 | 17,6 → 26,5 | 43,5 → 22,8 |
| Luna | 4,8 → 15,3 | 209,2 → 65,3 | 339,9 → 168,3 | 17,0 → 26,9 | 88,1 → 24,9 |
| Tierra | 5,1 → 15,4 | 194,3 → 64,8 | 434,4 → 132,9 | 18,1 → 26,8 | 107,5 → 25,2 |
| Órbita | 5,8 → 19,7 | 171,8 → 50,7 | 262,9 → 131,8 | 17,6 → 28,0 | 107,8 → 19,4 |
| Horizonte | 6,6 → 17,7 | 150,9 → 56,5 | 271,6 → 115,2 | 18,8 → 27,8 | 47,6 → 16,2 |

¹ Mediana de consultas `EXT_disjoint_timer_query_webgl2` en pasadas separadas. Es tiempo de comandos WebGL en software, no de una GPU física ni del compositor. No había dispositivo gráfico acelerado disponible. No se verificaron 60 FPS. Los p95 indican que aún hay tirones y el heap creció con los niveles de detalle precargados.

Una pasada por versión sin consultas de tiempo GPU, 1280 × 850, Madrid, 21/06/2025 15:00, reproducción a 60×, modo automático. Se conservó la compilación inicial en un servidor local separado. Ancho interno mediano 592 → 480 px: se mide la experiencia adaptativa, no igualdad de resolución. Los paneles a esta velocidad se refrescan cada 400 ms en vez de 100; los modelos siguen usando el reloj de simulación por fotograma. Los FPS son 1000 dividido por el intervalo medio entre inicios de dibujo del canvas principal. Ventanas de 5,5 s tras 3,2 s de calentamiento, sin grabar. No son mediciones de la demostración ni del monitor. CPU por proceso, muestras, llamadas, triángulos y valores sin redondear: `flight-results.json`. El proceso GPU de Chromium también usa CPU con SwiftShader; 100 % equivale a un núcleo.

En el microensayo de 538 cubos sin tetones, mediana de siete tandas: 4,46 ms combinados frente a 11,02 ms instanciados. Incluye lectura síncrona de un píxel. No reproduce el descarte de piezas, los cambios de región o la iluminación de la escena. Por eso no se extrapola el resultado a un modelo completo. Se mantiene una plantilla combinada de bloque y tetón, instanciada en cada cuerpo; el nivel lejano omite los tetones.

## Reproducir

- Con la aplicación compilada y servida: `NO_TIMER=1 RESTORE=1 node graphics-bench.mjs`. Para la pasada con temporización: `node graphics-bench.mjs`. `URL_BLOQ` permite apuntar a otra compilación. Para probar el renderizador predeterminado en un equipo con GPU, usar `HARDWARE=1` y comprobar el nombre real del adaptador.
- `node geometry-bench.mjs` compara las geometrías aisladas. `node flight-test.mjs after` guarda el recorrido de navegador en `/tmp/after`. `node cache-test.mjs /ruta/al/dist/anterior` prueba la migración desde un Service Worker sin identificador.
- `npm test` incluye la duración del día simulado y el retorno a la elongación lunar inicial. `node observatory-test.mjs` comprueba navegación, calendario, localizaciones y desconexión. `CHROMIUM` permite seleccionar el ejecutable del navegador.
