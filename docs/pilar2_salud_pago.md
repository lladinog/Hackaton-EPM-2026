# Pilar 2: Salud de Pago y Riesgo de Mora

## Qué hicimos (`notebooks/02_pilar2_salud_pago.ipynb`)
Modelamos la probabilidad de que la próxima factura de cada hogar caiga en mora con el protocolo de riesgo de crédito: variable objetivo explícita, variables sin fuga de información, partición temporal, selección solo con validación, prueba vista una vez y una scorecard de 0 a 100 con pruebas automáticas.

## Decisiones Clave
- **Mora:** una factura cae en mora si no se pagó antes de su vencimiento (pagada tarde o vencida sin pagar al corte `2026-09-14`). Quedan `300` facturas con desenlace conocido; `157` (`52,3%`) en mora. Las `18` que no habían vencido al corte se excluyen.
- **Variables a la fecha de emisión:** tasa de mora previa del hogar, primera factura (sin historia), intereses de mora en la factura, facturas vencidas abiertas, valor frente a su promedio, pago digital previo, peso de la reactiva y ratios físicos del Pilar 1. Nunca se usa la fecha ni el canal de pago de la misma factura.
- **Partición temporal:** ajuste antes de `2026-01-01` (`122`), validación enero–marzo de 2026 (`65`), prueba desde `2026-04-01` (`113`).
- **Selección:** cuatro conjuntos de variables × 10 valores de `C` (`1e-4` a `1e2`, L2) por *log-loss* en validación. Gana **Historia + intereses** con `C = 100`.

## Resultados (prueba)
| Modelo | AUC (IC 95%) | KS | Brier |
| --- | --- | --- | --- |
| Constante | — | — | 0,255 |
| Línea base "repites tu historia" | 0,779 (0,68–0,87) | 0,542 | 0,192 |
| Logística Historia + intereses | 0,733 (0,63–0,82) | 0,462 | 0,217 |

- La historia de pago domina: la logística elegida en validación no supera a la línea base, y los intervalos se superponen.
- Sin `H15`, la línea base baja a 0,757 de AUC y la logística queda en 0,734: las conclusiones no cambian.
- La tasa de mora en prueba (47,8%) es menor que en desarrollo (≈55%): las probabilidades sobrestiman el riesgo reciente.

## Scorecard de Salud de Pago
`Puntaje = Offset + Factor · ln(odds)`, con odds de buen pago `(1 − p)/p`, base de 50 puntos para odds 1:1 y PDO de 10 (`Factor = 14,427`, `Offset = 50`), acotado a `[0, 100]`. Pruebas automáticas: duplicar odds suma 10 puntos, ida y vuelta, monotonía y extremos. Niveles: **Alto** (`p ≥ 0,6`), **Medio** (`0,3 ≤ p < 0,6`), **Bajo** (`p < 0,3`): 7, 10 y 5 hogares.

## Artefacto (`data/processed/pilar2_riesgo_mora.parquet`)
22 filas (`id_service`) con `prob_mora`, `payment_health_score` (subíndice financiero del ICE), `payment_health_percentile`, `risk_level`, `main_risk_driver`, `observed_mora_rate`, `bills_with_outcome` y las variables de historia a la fecha de corte.
