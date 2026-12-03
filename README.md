# Pulso EPM · Inteligencia Energética Prescriptiva y Optimización de Portafolio

[![Demo en vivo — Pulso EPM](https://img.shields.io/badge/Demo_en_vivo-Pulso_EPM_(Vercel)-1b6b43?style=for-the-badge&logo=vercel)](https://hackaton-epm-2026-app.vercel.app)

> **Explora la plataforma interactiva en vivo:** [https://hackaton-epm-2026-app.vercel.app/](https://hackaton-epm-2026-app.vercel.app)

> **Mira el video del Pitch:**[https://youtu.be/5qXnuJYJtYQ?si=QdIu85SLjRHPMGwm](https://youtu.be/5qXnuJYJtYQ?si=QdIu85SLjRHPMGwm)

[![Vista previa de Pulso EPM](docs/preview-pulso-epm.png)](https://hackaton-epm-2026-app.vercel.app/)

Sistema de inteligencia analítica prescriptiva sobre medición inteligente (**AMI**) y facturación residencial diseñado para diagnosticar ineficiencias energéticas, cuantificar riesgo financiero sin fuga temporal y optimizar la asignación comercial del portafolio de soluciones de EPM.

---

## Tesis de Solución
El análisis empírico de **249.450 lecturas horarias AMI** y **318 facturas** (300 con desenlace conocido) de una muestra piloto anonimizada de **22 hogares** demuestra que el estrés de red durante eventos como el **Fenómeno de El Niño** no se resuelve con campañas genéricas de ahorro, sino atacando tres fricciones estructurales:

1. **Estrés en Hora Punta (18:00–21:00 h):** Máxima exigencia a la red cuando cae la generación solar y coinciden cargas térmicas residenciales.
2. **Ineficiencia Física y Choque Tarifario:** El 100 % de los hogares pertenece a estratos subsidiados (1–3) y promedia **146,0 kWh/mes**, justo por encima del umbral de subsistencia de **130 kWh**, generando sobrecostos evitables por energía a tarifa plena y penalizaciones por energía reactiva en exceso.
3. **Vulnerabilidad Financiera:** Una tasa base de mora del **52,3 %** en facturas evaluadas, agravada por fricciones tarifarias y baja efectividad de canales digitales masivos en segmentos críticos.

---

## Arquitectura del Pipeline (5 Pilares)

```text
data/raw/datos-reto.zip
       │
       ▼
[00] EDA & Saneamiento ─────────► consumos_clean.parquet | facturas_clean.parquet | master_hogares.parquet
       │
       ▼
[01] Pilar 1: NILM & Clustering ──► pilar1_nilm_clusters.parquet (HDBSCAN + GMM + SLSQP)
       │
       ▼
[02] Pilar 2: Salud de Pago ──────► pilar2_riesgo_mora.parquet (Regresión Logística L2 & Scorecard)
       │
       ▼
[03] Pilar 3: Índice ICE ─────────► pilar3_ice_scores.parquet (Scoring Compuesto 0–100 · Mediana/MAD)
       │
       ▼
[04] Pilar 4: Búsqueda Tabú ──────► app/epm_intelligence_output.json ──► [05] Plataforma Web & Validación Bootstrap
