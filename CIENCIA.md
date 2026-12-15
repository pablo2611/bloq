# Bloq · notas del simulador

## Reproducción

Con Node 22.12 o posterior, `npm ci`, `npm test` y `npm run build`. Iniciar `npm start`; en otra terminal `node browser-test.mjs` con Chromium de Playwright instalado o `CHROMIUM=/ruta/al/chromium node browser-test.mjs`. Las verificaciones matemáticas no necesitan red. El ensayo WebGL abre el puerto 3000, cambia fecha y escala, selecciona cuerpos, invierte el tiempo y recarga sin red. Las solicitudes de cotizaciones o meteorología fallan deliberadamente en esa fase. Requiere WebGL 2.

## Qué significa la fecha

El reloj se ancla en milisegundos UTC y tiempo monotónico, no en fotogramas. El intervalo del selector es 1900–2100; no implica precisión uniforme. Se usan meses de 30 días y años julianos de 365,25 d. Cada dibujo comparte un único `AstroTime`; la ficha toma muestras del mismo reloj a 5 Hz, con su propio sello. Pausar permite leer un instante exacto. En reproducción acelerada se pueden saltar revoluciones entre imágenes: no se alteran los períodos para compensarlo. El calendario usa un worker y guarda resultados por año en IndexedDB. El service worker conserva recursos estáticos, sin interceptar las API. La primera instalación necesita red y un origen seguro. Si el navegador bloquea ese almacenamiento, el servidor local sigue funcionando sin conexión externa.

## Marcos y modelos

- [Astronomy Engine JS 2.1.19](https://github.com/cosinekitty/astronomy/tree/master/source/js): `HelioVector`, `HelioState`, `HelioDistance`, `GeoMoon`, `GeoMoonState` y `JupiterMoons`. Se suman posiciones y velocidades relativas al padre sin escalar. EQJ → `Rotation_EQJ_ECL` → (X,Z,−Y) para Three.js, en UA. Las fichas invierten la última permutación. 1 UA = 149 597 870,7 km; velocidades en UA/d × UA/86400. Distancia geométrica a la Tierra dividida por 299 792,458 km/s, no una solución iterativa de tiempo de vuelo. Fotometría geocéntrica mediante `Illumination`; `MoonPhase` da la diferencia de longitudes eclípticas, no el porcentaje. `SearchGlobalSolarEclipse`, `SearchLunarEclipse` y `Seasons` calculan máximos globales y estaciones, no visibilidad desde un observador.
- `RotationAxis`: la dirección del polo define +Y local; desde el nodo ecuatorial (−sen α, cos α, 0) se gira el meridiano +Z por W, con signo. +X es el este. La Tierra usa tiempo sidéreo aparente y `Rotation_EQD_EQJ`. Venus y Urano no invierten dos veces la oblicuidad. La Luna incluye libraciones. El plano de los anillos es perpendicular al polo de Saturno. Las inclinaciones de ficha son nominales, no transformaciones aplicadas otra vez. En Plutón, polo positivo IAU con W creciente y período negativo convencional JPL describen rotación retrógrada. Se representa el baricentro de Plutón, no el bamboleo debido a Caronte.
- [IAU WGCCRE](https://doi.org/10.1007/s10569-017-9805-5) y [NAIF PCK00011](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc): para satélites salvo Luna, Ceres, Palas y Vesta se usan términos constantes y lineales de RA, declinación y W, sin series de nutación ni aceleraciones. No se ejecuta SPICE. Donde falta un polo la figura queda fija. Los colores, relieves, estrellas de fondo, brillo y formas LEGO no son cartografía ni fotometría calibrada.
- [Elementos medios JPL](https://ssd.jpl.nasa.gov/sats/elem/): Fobos, Deimos, Titán, Encélado y Tritón parten de J2000, con precesión media del nodo y ápsides. Para evitar extrapolar un período tabulado redondeado se aproxima la frecuencia longitudinal por el término lineal de rotación síncrona PCK. Se usa el polo ecuatorial medio de Neptuno para Tritón, y planos de Laplace para los otros cuatro. Son aproximaciones: la fase puede desviarse considerablemente. Los puntos L1–L5 usan `LagrangePoint` Sol–Tierra, no órbitas de vehículos. Se representan mediante símbolos sin radio físico. En visual se oculta la Tierra al enfocar L1/L2 para que su radio ampliado no tape el marcador.
- [JPL Small-Body Elements](https://ssd.jpl.nasa.gov/sb/elem_tables.html): `ELEMENTS.NUMBR.gz` (MJD 61200 para los asteroides y enanos seleccionables) y `ELEMENTS.COMET` (soluciones 1P JPL 75 y 67P K284/1, paso por perihelio en 1986 y 2015). Ecuación elíptica de Kepler, movimiento medio gaussiano, velocidad por diferencia centrada de ±8,64 s. Sin perturbaciones, encuentros ni desgasificación: no usar para predecir retornos. Los 1037 puntos de los cinturones son una muestra de objetos numerados con sus elementos, no posiciones aleatorias ni un censo; su tamaño es simbólico, se omiten en científica. Para Ceres, Palas y Vesta se prefieren estados de Horizons JD 2458849,5–2466149,5 TDB con interpolación cúbica de Hermite cada 20 días. El cambio a Kepler fuera de cobertura puede introducir discontinuidad.
- Escala científica: 1 unidad por UA, radios medios sin amplificar, salvo relieve de piezas, anillos esquemáticos y símbolos. En visual el radio orbital se comprime por tramos conservando la dirección; en satélites se conserva la dirección respecto al padre. Exploración cambia la cámara, no las efemérides. Las líneas son guías de 256 muestras en torno al centro de la década, no elipses osculantes exactas. La luz puntual está en el Sol, sin atenuación física de intensidad para mantener legibilidad. Sombra local en Saturno visual enfocado; no se calculan umbras globales con radios inflados. Los eclipses se consultan por cálculo, no por la colisión de mallas.

## Validación independiente del dibujo

`src/data/horizons.json` conserva vectores de salida [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) de los [archivos originales, con sus cabeceras](https://github.com/cosinekitty/astronomy/tree/865d3da7d8112bbc7911238052c6af4aaf877181/generate/heliostate). Sol (10), estados geométricos ICRF, UA y días. No es una llamada en vivo a [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html). Se trata TDB como TT (diferencia periódica inferior a unos 2 ms); el reloj civil depende del modelo ΔT de Astronomy Engine, sin representar segundos intercalares. Para los planetas son muestras cercanas al inicio de 2000, 2025 y 2030; el paso varía por fichero. Para los tres asteroides se reservan JD 2458859,5, 2462199,5 y 2464499,5, entre nodos, sin incluirlos en la interpolación. `npm test` imprime los 39 resultados con fecha juliana, norma del residual y separación angular heliocéntrica. Son datos de prueba del proyecto Astronomy Engine, no una validación ciega ni un límite garantizado.

|Objeto|Máximo de 3 muestras (km)|Máximo angular (″)|
|---|---:|---:|
|Mercurio|3369,4|10,589|
|Venus|1795,1|3,424|
|Tierra|2145,6|1,146|
|Marte|2887,4|2,697|
|Júpiter|27862,5|6,449|
|Saturno|111778,7|15,707|
|Urano|181671,3|12,573|
|Neptuno|338226,0|14,969|
|Plutón|159880,0|2,068|
|Luna heliocéntrica|2136,5|1,150|
|Ceres|30,7|0,007|
|Vesta|150,0|0,019|
|Palas|21,7|0,009|

En 2025-01-01 el plano de Saturno da 26,735° respecto a la órbita instantánea; tras 365,25635535 d la Tierra difiere 0,000573° de la dirección inicial. Se comprueban 30 posiciones relativas y orientaciones lunares, giro de Venus y Urano, radio y distancias, escala y coincidencia a 24, 30, 60 y 144 pasos/s. Esta última prueba mide determinismo, no rendimiento de la GPU. No hay margen validado para los otros objetos. No utilizar para navegación, ocultaciones, predicción de impactos ni planificación de misiones.

## Procedencia local

- [JPL parámetros planetarios](https://ssd.jpl.nasa.gov/planets/phys_par.html), [elementos orbitales J2000](https://ssd.jpl.nasa.gov/planets/approx_pos.html) (Tierra: aproximación baricéntrica), [propiedades de satélites](https://ssd.jpl.nasa.gov/sats/phys_par/), [SBDB](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) con `phys-par=true` para 1, 2, 4, 136108, 136199, 136472, 1P y 67P. Masa derivada de GM con G = 6,67430 × 10⁻²⁰ km³ kg⁻¹ s⁻², gravedad y escape esféricos si solo hay GM y radio. Recuento de satélites según filas de la tabla de elementos al descargar, no histórico. Los períodos físicos de referencia pueden diferir de los modelos de orientación.
- [CAD 1.5](https://ssd-api.jpl.nasa.gov/doc/cad.html): corte `dist-max=1LD&date-min=1900-01-01&date-max=2100-01-01`, 1749 aproximaciones nominales, sin actualizar en vivo ni mostrar intervalos de incertidumbre. Datos descargados fuera del navegador, sin claves ni peticiones directas de la interfaz a JPL.
- [NASA Science](https://science.nasa.gov/solar-system/) para atmósferas, inclinaciones, misiones, hechos y diámetros aproximados de los enanos transneptunianos. [Temperaturas](https://science.nasa.gov/solar-system/temperatures-across-our-solar-system/): referencias de superficie o atmósfera según el cuerpo. [NASA Images](https://images.nasa.gov/) y NASA Science: 12 imágenes, incluidas composiciones procesadas por misiones, enlaces originales en `src/data/photos.json`. Luna: NASA/JPL/USGS Galileo; Tierra: Apollo 17; Plutón: NASA/JHUAPL/SwRI. Imágenes solo en las fichas. No se implica respaldo de NASA ni de JPL.
