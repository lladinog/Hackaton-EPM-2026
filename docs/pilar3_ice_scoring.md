# Pilar 3: Índice de Comportamiento Energético — ICE

## Qué hicimos (`notebooks/03_pilar3_ice.ipynb`)
Construimos un ICE de 0 a 100 por hogar con tres subíndices interpretables, pesos justificados frente a alternativas basadas en datos (PCA y PSO), pruebas automáticas y análisis de sensibilidad.

## Subíndices y Componentes
| Subíndice | Componentes (menor es mejor) | Fuente |
| --- | --- | --- |
| Físico | `baseload_ratio`, `peak_evening_ratio`, `reactive_to_active` | AMI (idénticos al Pilar 1) |
| Tarifario | Proporción de kWh facturados por encima de 130 kWh; cobro por reactiva / cobro de energía activa | Facturas |
| Financiero | `payment_health_score` (mayor es mejor) | Pilar 2 |

- **Normalización robusta:** `z = (x − mediana) / (1,4826 · MAD)` y puntos `100 · Φ(−z)`: 50 = hogar típico del parque; los extremos se saturan.
- **Excluidas y por qué:** `midday_ratio` y `load_factor` (sin dirección clara de "mejor"), `mean_power_factor` (colineal con la reactiva), inyección solar (solo `H15`), kWh absolutos (penalizan el tamaño del hogar).

## Diferencia con la propuesta inicial del equipo
La propuesta original definía el tarifario solo como exceso sobre 130 kWh/mes e incluía la inyección solar. Se probó (opción B): el tarifario pasa a medir el tamaño del consumo (7 hogares empatados en 75 puntos, estabilidad 0,961), PSO le asigna el 56 % del peso y el ICE se vuelve frágil (7 cambios de categoría con la línea base de salud de pago). Por eso el tarifario suma el cobro por reactiva frente al cobro de energía activa (correlación 0,44 con la reactiva física) y la inyección solar, presente solo en `H15`, pasa al portafolio.

## Pesos
| Pesos | Físico | Tarifario | Financiero | Estabilidad A vs B (Spearman) |
| --- | --- | --- | --- | --- |
| **Iguales (adoptados)** | 0,333 | 0,333 | 0,333 | 0,765 |
| PCA | 0,420 | 0,317 | 0,264 | 0,816 |
| PSO (30 semillas) | 0,459 | 0,338 | 0,203 | 0,853 |

PSO mejora la estabilidad, pero lleva el peso financiero al mínimo permitido (0,20) y sus pesos cambian al quitar un hogar (desviación LOO hasta 0,075 > 0,05). Por la regla fijada antes del cálculo, se adoptan pesos iguales.

## Resultados
- **Categorías:** Crítico (< 40) 6 hogares, Regular (40–55) 10, Bueno (55–70) 6, Excelente (≥ 70) ninguno. Rango del ICE: 22,0 (`H19`) a 60,6 (`H07`).
- **Pruebas automáticas:** pesos suman 1, ICE en [0, 100], contribuciones suman el ICE, más carga base baja el ICE.
- **Sensibilidad:** con pesos PCA o PSO, con la línea base de salud de pago o sin `H15`, el orden tiene Spearman ≥ 0,96 frente al oficial y cambian de categoría como máximo 3 hogares (línea base de salud de pago).

## Artefacto (`data/processed/pilar3_ice_scores.parquet`)
22 filas (`id_service`) con `sub_fisico`, `sub_tarifario`, `sub_financiero`, `ice_score`, `ice_category`, `ice_rank`, `weakest_subindex`, los puntos de cada componente, los valores originales y `weights_scheme`.
