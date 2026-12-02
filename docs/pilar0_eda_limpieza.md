# Pilar 0: Diagnóstico Exploratorio (EDA) y Saneamiento de Datos

## Qué hicimos (`notebooks/00_eda_y_limpieza_maestra.ipynb`)
Realizamos una auditoría de integridad y saneamiento físico-contable sobre las 5 fuentes crudas sin sesgos previos, consolidando la verdad base del sistema.

## Reglas de Limpieza Aplicadas
- **Continuidad Horaria (`consumos_clean.parquet`):** Deduplicación por `(id_service, date)`, corrección de valores negativos a `0.0`, recorte de picos residenciales imposibles (`> 25 kWh/h`) y reindexación a grilla horaria continua (`freq="1h"`) interpolando brechas cortas (`<= 3h`) con bandera `is_imputed`. Se calcularon `apparent_power_va`, `power_factor`, `hour` e `is_weekend`.
- **Saneamiento Contable (`facturas_clean.parquet`):** Exclusión de las 27 facturas canceladas (quedan 318), deduplicación de facturas, deduplicación de la lista `concepts` (viene repetida tres veces en las 345 facturas del CSV crudo y triplicaba kWh facturados, subsidio, reactiva e intereses), parseo de listas JSON/strings (`concepts` y `platform_payments`), cálculo de `days_to_pay` e identificación de pago digital (PSE).
- **Consolidación (`master_hogares.parquet`):** Cruce de cuentas, agregados AMI, facturación y estado de mora activa (`fecha_pago.csv` + `dias_mora.csv`) para los 22 hogares (`H01`–`H22`).

## Hallazgos Clave
- La presión máxima del parque ocurre en la **hora punta (18:00–21:00 h)**, coincidiendo con la caída solar y mayor costo de generación.
- El problema financiero no es solo de consumo bruto, sino la combinación de exceso sobre los 130 kWh sin subsidio + sobrecostos por energía reactiva + baja adopción digital en hogares morosos.