<div align="center">

<img src="docs/cover.png" alt="Bloq: panel global con vitrinas tridimensionales" width="100%">

# Bloq

**El mundo y el cielo en un panel interactivo.**

Clima · Atlas · Astronomía · Sismos · Mercados · Herramientas

[Abrir Bloq](https://bloq-black.vercel.app) · [Código y documentación](https://github.com/pablo2611/bloq)

[![CI](https://github.com/pablo2611/bloq/actions/workflows/ci.yml/badge.svg)](https://github.com/pablo2611/bloq/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-3D-161616?logo=threedotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white)

</div>

Bloq es un panel web en español que combina información pública, herramientas cotidianas y experiencias tridimensionales de piezas. Desarrollado por **Pablo Sánchez**, desde Panamá, como proyecto de interfaz, visualización y exploración científica en el navegador.

No necesita registro ni claves personales para usar la versión pública. Favoritos, ubicación elegida y preferencias se conservan en el navegador. Las fuentes externas necesitan conexión y pueden limitar solicitudes.

## Qué puedes explorar

- **Panel general:** vitrinas visuales, resumen de datos y acceso rápido a las herramientas.
- **Atlas mundial:** países, banderas y fichas con referencias cartográficas; selección desde el globo o el listado.
- **Sistema solar:** cuerpos seleccionables, control del tiempo, escalas visuales y científicas, y consulta de efemérides.
- **Sol y Luna:** ubicación y fecha local, fases, calendario, elevación y vistas de horizonte y órbita.
- **Clima:** condiciones actuales y pronóstico de la ciudad seleccionada.
- **Sismos:** eventos recientes de USGS situados sobre un globo, con magnitud y profundidad.
- **Criptomonedas y divisas:** datos informativos, gráficos, favoritos y conversión de monedas.
- **Reloj mundial y herramientas:** utilidades reunidas en el mismo espacio.

Usa **Ctrl+K / Cmd+K** para buscar. Las escenas permiten girar y acercar cuando corresponde. Las preferencias de movimiento reducido se respetan y el contenido 3D exige WebGL 2.

## Diseño y decisiones

La portada utiliza imágenes WebP para mostrar los sets sin montar de entrada todas las escenas. El contenido 3D se carga bajo demanda, se detiene fuera de pantalla y utiliza piezas instanciadas. Las escenas ilustrativas y las escalas comprimidas se distinguen de las mediciones científicas.

Los cálculos astronómicos se realizan con Astronomy Engine y referencias documentadas. Los datos externos pasan por consultas acotadas: las solicitudes coincidentes se comparten y la fecha original se conserva cuando se presenta una copia antigua por un fallo del proveedor. No se inventa una respuesta actual si falta la fuente.

<img src="docs/comparison.jpg" alt="Evolución visual de Bloq" width="100%">

## Ejecutar localmente

Necesitas **Node.js 22.12 o superior de la serie 22** y npm.

```bash
npm ci
npm run build
npm start
```

Abre `http://localhost:3000`. No abras `index.html` como un archivo: varias secciones dependen del servidor. Para desarrollo, deja `npm start` activo y ejecuta `npm run dev` en otra terminal; Vite reenvía las consultas al servidor local.

## Verificar

```bash
npm test
npm run build
```

Las pruebas cubren validación y caché del servidor, referencias astronómicas, transformaciones y observación local. La compilación comprueba TypeScript. Las mediciones históricas de rendimiento se conservan con su contexto; no son una promesa de FPS en otros equipos.

## Publicación

El proyecto incluye configuración para Vercel con frontend Vite y una función de datos. No necesita secretos para sus proveedores públicos actuales. Los despliegues automáticos de Git están desactivados para mantener la publicación bajo control. La caché en memoria es por instancia y no garantiza un límite global de consumo.

La configuración privada de cuentas y las credenciales no forman parte del repositorio. Consulta [Seguridad y privacidad](SECURITY.md).

## Fuentes y documentación

- [Método y precisión del sistema solar](CIENCIA.md)
- [Observatorio: Sol y Luna](OBSERVATORIO.md)
- [Exploración y navegación](EXPLORAR.md)
- [Mediciones históricas de rendimiento](RENDIMIENTO.md)
- [Fuentes, atribuciones y alcance](docs/SOURCES.md)
- [Verificación de publicación](docs/VERIFICATION.md)

Las cotizaciones son informativas, los sismos no predicen terremotos y los cálculos astronómicos tienen aproximaciones. Revisa las condiciones de cada fuente antes de un uso comercial o a gran escala.

## Estructura

`src/` contiene servicios, estado, cálculo y componentes astronómicos; los módulos visuales principales están en la raíz. `server/` organiza las consultas públicas y `api/` adapta su ejecución a Vercel. `public/` conserva los recursos necesarios, `studio/` las herramientas de creación visual y `tests/` las pruebas del servidor.

## Atribuciones y licencia

Se conserva la licencia ISC declarada en el proyecto original para el código. Los datos de World Countries están sujetos a ODbL y mantienen su licencia en `public/atlas-license.txt`. El catálogo estelar y otras fuentes mantienen sus atribuciones en los archivos y documentos correspondientes. El proyecto no está afiliado con LEGO ni con los proveedores de datos.

