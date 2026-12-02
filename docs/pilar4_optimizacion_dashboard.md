# Pilares 4 y 5: Optimización de Portafolio EPM y Dashboard Ejecutivo

## Propósito
Convertir el diagnóstico analítico (Pilares 1, 2 y 3) en un **plan de acción comercial y operativo** asignando combinaciones óptimas de productos EPM a cada hogar, sujeto a restricciones presupuestales y operativas reales.

## Catálogo de 8 Soluciones EPM
- **6 Productos Oficiales:** `EFICIENCIA` (gestión/auditoría), `SOLAR` (autogeneración techo), `SOLAR_COMUNITARIA` (granjas solares), `SOLAR_BATERIAS` (respaldo y gestión de punta), `EPM_A_TU_PUERTA` (revisión redes/reactiva), `PREPAGO` (energía prepago para control de deuda).
- **2 Productos Propuestos:** `CREDISOMOS_NEVERA` (financiación recambio refrigerador eficiente), `ALERTA_130_EMA` (alertas predictivas antes de cruzar el umbral de 130 kWh).

## Enfoque Planeado (`notebooks/04_pilar4_tabu_search.ipynb` + `app/`)
- **Optimización Combinatoria:** Metaheurística **Búsqueda Tabú** (Knapsack Multidimensional) para asignar hasta 3 soluciones compatibles por hogar maximizando reducción de demanda en hora punta, alivio tarifario y recuperación de cartera.
- **Entregable Final:** Exportación consolidada (`app/epm_intelligence_output.json`) y tablero ejecutivo interactivo para la toma de decisiones de EPM.