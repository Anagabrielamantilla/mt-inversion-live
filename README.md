# Cerro Machín · seguimiento de inversión MT 3D

Página pública de resultados preliminares. El código científico y el operador permanecen en sus repositorios privados.

GitHub Pages sirve la interfaz desde `main`. El publicador del equipo GPU actualiza exclusivamente `data/*.json` en la rama `live-data`. La interfaz consulta esa rama cada minuto; muestra la fecha de publicación y advierte cuando una instantánea queda antigua.

Incluye pérdidas por época, WRMS Z/T, cortes interactivos de conductividad/resistividad, doce componentes por estación con incertidumbres y tiempos por frecuencia. Sólo se muestran modelos con forward evaluado; la época 0 es el estado inicial homogéneo.

Los resultados corresponden a ajuste observado con diez de las 36 frecuencias. Un menor error de datos no demuestra por sí solo resolución espacial ni convergencia de la inversión.
