# Pilar 2: Salud de Pago y Riesgo de Mora (En Desarrollo)

## Contexto y Evidencia Disponible
En los datos limpios observamos que **12 de los 22 hogares (54,5%) presentan mora activa**, y existen fuertes contrastes en adopción de pago digital (`0%` a `94%`), volatilidad mensual de factura y sobrecostos por reactiva.

## Objetivo para la Implementación (`notebooks/02_pilar2_salud_pago.ipynb`)
Modelar la salud financiera y el riesgo de incumplimiento de cada hogar aprovechando tanto las variables históricas de facturación/recaudo (`facturas_clean.parquet`, `master_hogares.parquet`) como la rigidez física del consumo (`pilar1_nilm_clusters.parquet`).

## Libertad Metodológica y Conexión con el Pipeline
- El diseño de los modelos (regresión, análisis de series de tiempo sobre consumo/facturación, pronósticos o explicabilidad) es completamente abierto a las propuestas del equipo.
- **Sugerencia de salida (`data/processed/pilar2_riesgo_mora.parquet`):** Consolidar a nivel de `id_service` (22 filas) métricas de probabilidad/riesgo de mora (`[0, 1]`), salud financiera (`[0, 100]`), nivel de riesgo e impulsores principales para alimentar el Pilar 3 (ICE) y el Pilar 4 (Optimizador).