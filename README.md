# Hackatón Innóvate Grupo EPM 2026 — Índice ICE

Sistema de inteligencia analítica sobre medición inteligente (AMI) y facturación residencial diseñado para diagnosticar ineficiencias energéticas, cuantificar riesgo financiero y optimizar la asignación del portafolio de soluciones de EPM.

## Tesis de Solución
El análisis empírico de **249.450 lecturas horarias** y **345 facturas** de 22 hogares demuestra que el reto durante el Fenómeno de El Niño no se resuelve con campañas genéricas de ahorro, sino atacando tres fallas estructurales:
1. **Estrés en Hora Punta (18:00–21:00 h):** Máxima exigencia a la red cuando cae la generación solar.
2. **Ineficiencia Física y Choque Tarifario:** El 100% de los hogares pertenece a estratos subsidiados (1–3), promedia **146,0 kWh/mes**, justo por encima del límite subsidiado de **130 kWh** (la mitad de los hogares lo supera y el 21,2% de la energía facturada se cobra a tarifa plena), y presenta penalizaciones generalizadas por energía reactiva en exceso.
3. **Vulnerabilidad Financiera:** El **54,5% de los hogares** registra mora activa, agravada por sobrecostos energéticos y baja adopción de canales digitales en segmentos críticos.

## Arquitectura del Pipeline

```text
data/raw/datos-reto.zip
       │
       ▼
[00] EDA & Saneamiento ──► consumos_clean.parquet | facturas_clean.parquet | master_hogares.parquet
       │
       ▼
[01] Pilar 1: NILM & Clustering ──► pilar1_nilm_clusters.parquet (HDBSCAN + GMM + SLSQP)
       │
       ▼
[02] Pilar 2: Salud de Pago ──────► pilar2_riesgo_mora.parquet (Riesgo Mora & Series de Tiempo)
       │
       ▼
[03] Pilar 3: Índice ICE ─────────► pilar3_ice_scores.parquet (Scoring Compuesto 0-100)
       │
       ▼
[04] Pilar 4: Búsqueda Tabú ──────► app/epm_intelligence_output.json ──► [05] Dashboard Ejecutivo
## Configuración Local

### Opción 1: Automatizada en Windows (PowerShell)
Ejecuta el script de inicialización desde la raíz del repositorio (detecta automáticamente `uv`, `py` o `python`, crea `.venv` e instala `requirements.txt`):

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup.ps1
.\.venv\Scripts\Activate.ps1

### Opción 2: Manual (Linux / macOS / Windows)
```Bash
python -m venv .venv
source .venv/bin/activate  # En Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
```