# Verificación de publicación

Revisión: 15 de diciembre de 2026.

- Instalación reproducible con npm ci, Node 22.
- Pruebas de validación de consultas, concurrencia, caché, antigüedad máxima y estados de error del servidor.
- Referencias astronómicas y pruebas del observatorio mediante los verificadores originales.
- TypeScript estricto y compilación de producción.
- Revisión visual en navegador de portada y controles del sistema solar, incluida selección y pausa.
- Portada revisada a 390 px, sin desbordamiento horizontal ni imágenes rotas en esa vista.

El navegador de revisión integrado no ofrece WebGL 2: se comprobó su mensaje de compatibilidad y los controles y fichas, pero esa revisión no acredita rendimiento gráfico en hardware real. Las mediciones incluidas en RENDIMIENTO.md son históricas, no realizadas nuevamente en esta publicación.

Los proveedores pueden devolver datos parciales; la aplicación mantiene fecha y aviso, sin inventar registros actuales. No hay garantía de disponibilidad permanente.
