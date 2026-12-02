# Pilar 1: Perfiles de Consumo y Desagregación NILM

## Qué hicimos (`notebooks/01_pilar1_nilm_clustering.ipynb`)
A partir de lecturas horarias (sin submedidores), ejecutamos un descubrimiento agnóstico de varianza (Coeficiente de Variación) para seleccionar 6 indicadores físicos adimensionales, segmentamos arquetipos con **HDBSCAN + GMM (BIC)** y desagregamos usos finales mediante **Programación Cuadrática Restringida (SLSQP)**.

## Resultados y Artefacto (`data/processed/pilar1_nilm_clusters.parquet`)
1. **Tres Arquetipos Descubiertos:**
   - *Carga Base Alta / Ineficiencia Inductiva (13 hogares)*: Alta reactiva relativa (`0,405`) y carga permanente nocturna (`baseload_ratio = 0,669`).
   - *Sobrecarga Nocturna en Punta 18–21h (6 hogares: `H03`, `H07`, `H12`, `H13`, `H17`, `H21`)*: Picos vespertinos agudos (`1,424`) con menor carga base.
   - *Atípico Estructural (3 hogares: `H02`, `H08`, `H15`)*: Aislados por HDBSCAN por inyección solar singular o anomalía reactiva severa.
2. **Columnas Clave Exportadas:** `archetype_label`, `cluster_confidence`, `baseload_ratio`, `peak_evening_ratio`, `midday_ratio`, `load_factor`, `reactive_to_active`, `solar_injec_ratio`, y consumos mensuales desagregados (`kwh_baseload_refrig`, `kwh_peak_thermal`, `kwh_lighting_other` + sus `share_*`).