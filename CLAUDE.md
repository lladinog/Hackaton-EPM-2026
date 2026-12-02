# Contexto del Proyecto — Hackatón Innóvate Grupo EPM 2026 (Índice ICE)

## Objetivo del Sistema
Pipeline analítico modular de 5 pilares sobre datos AMI horarios (`249.450` lecturas) y facturación (`345` facturas) de **22 hogares (`H01`–`H22`)** en Medellín/Antioquia, diseñado para diagnosticar ineficiencias físicas, modelar riesgo de mora, construir el **Índice de Comportamiento Energético (ICE 0–100)** y optimizar la asignación de soluciones del portafolio EPM.

## Convenciones de Ingeniería (OBLIGATORIAS)
- **Principios:** Clean Code, SOLID (SRP y Open/Closed) y SLAP. En los notebooks, la infraestructura de bajo nivel (ingesta, esquemas, gráficos) va oculta en la Fase 0 (`#@title`), dejando visibles solo los flujos analíticos de alto nivel.
- **Esquemas y Visitor:** Cada archivo `.parquet` se encapsula en una clase con su esquema `@dataclass` (cero *magic strings* dispersos) y se recorre mediante el patrón Visitor (`EpmDatasetVisitor`).
- **Código Limpio:** Cero comentarios internos en el código Python. Toda justificación técnica y narrativa va en celdas Markdown.
- **Intercambio de Datos:** Los notebooks se comunican a través de `data/processed/data_processed.zip` gestionado por `ProcessedBundleManager`.

## Descubrimientos Empíricos Verificados (Base para todo el equipo)
1. **Regla de los 130 kWh:** Los 22 hogares pertenecen al segmento `Subsidiado (Estratos 1–3)`, y consumen en promedio `146,0 kWh/mes` (rango `65,6` a `232,3 kWh`), coherente con el medidor AMI. La mitad (`11/22`) promedia más que el bloque de subsistencia y el `57,5%` de las facturas lo supera; el `21,2%` de la energía facturada se liquida a tarifa plena sin subsidio. Los `concepts` de cada factura vienen triplicados en el CSV crudo y se deduplican en el Pilar 0.
2. **Reactiva Universal:** El 100% de los hogares (`22/22`) registra cobros acumulados por energía reactiva en exceso (`reactive_ex > 0`).
3. **Caso Crítico (`H15`):** Único hogar con paneles solares (`injec > 0`), pero presenta 14 facturas vencidas (453 días de mora), 0% de pago digital y la mayor penalización reactiva (`$479.010 COP`).
4. **Morosidad:** El `54,5%` (`12/22` hogares) tiene facturas vencidas activas a la fecha de corte (`2026-09-14`).

## Mapa de Documentación por Pilar (`docs/`)
- `docs/pilar0_eda_limpieza.md`: Saneamiento aplicado y esquema de datos limpios.
- `docs/pilar1_nilm_clustering.md`: Arquetipos descubiertos y desagregación física.
- `docs/pilar2_salud_pago.md`: Contexto y metas para modelado financiero/series de tiempo.
- `docs/pilar3_ice_scoring.md`: Contexto y metas para el índice compuesto ICE.
- `docs/pilar4_optimizacion_dashboard.md`: Portafolio EPM y metas para optimización combinatoria.