# Pilar 3: Índice de Comportamiento Energético — ICE (En Desarrollo)

## Propósito
Sintetizar el desempeño físico, tarifario y financiero de cada vivienda en un **Índice de Comportamiento Energético (ICE) escalado de 0 a 100**, descomponible en subíndices claros que permitan a EPM priorizar intervenciones.

## Insumos Disponibles
- **Dimensión Física/NILM (`pilar1_nilm_clusters.parquet`):** Carga base 24/7, concentración en hora punta (18–21 h), calidad de potencia / reactiva e inyección solar.
- **Dimensión Tarifaria (`master_hogares.parquet`):** Exceso sobre el bloque subsidiado de 130 kWh/mes.
- **Dimensión Financiera (`pilar2_riesgo_mora.parquet`):** Riesgo de mora y salud de pago.

## Libertad Metodológica y Conexión con el Pipeline
- La definición de los subíndices, funciones de normalización y métodos de ponderación (analíticos, estadísticos o híbridos) queda abierta al diseño del equipo.
- **Sugerencia de salida (`data/processed/pilar3_ice_scores.parquet`):** Tabla de 22 filas (`id_service`) con los subíndices individuales, el puntaje compuesto `ice_score` (`[0, 100]`) y su categoría de desempeño para alimentar el optimizador del Pilar 4 y el dashboard.