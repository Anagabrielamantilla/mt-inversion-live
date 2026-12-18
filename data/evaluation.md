# Evaluación del método y experimento Exp2

## Diagnóstico con las 20 evaluaciones completas de Exp1

La pérdida bajó de 62,5874 a 24,6759 (60,57 %). WRMS Z: 7,1262 → 3,6524; WRMS T: 3,4357 → 3,3669. Z redujo su pérdida 73,73 %; T sólo 3,97 %. El presupuesto terminó mientras la pérdida seguía disminuyendo. No hay evidencia de convergencia, unicidad ni resolución geológica. Tiempo medio 24,60 min/evaluación; total 8,20 h en GPU compartida.

Los mayores residuos corresponden a las componentes fuera de diagonal Zxy/Zyx (~4,6–4,7 WRMS) y las partes reales del tipper (~4,3–4,4 WRMS). Los componentes diagonales tienen WRMS ~2–2,6. Las partes reales del tipper sólo tienen 18–21 % de observaciones dentro de una barra de error. La tabla completa está en `exp1/evaluation.json`.

Las MLP de interpolación tienen WRMS por canal ~0,31–1,05 sobre esos mismos puntos. Esto confirma que la curva de la MLP no debe confundirse con el forward físico: la buena interpolación no garantiza un volumen físicamente consistente. Es ajuste de entrenamiento; no una validación independiente.

Todos los sistemas lineales reportaron residuo verdadero <1e-8. El gradiente global se recortó en las 20 evaluaciones. Esto permite descartar fallos de convergencia lineal registrados como explicación inmediata, pero no valida discretización, convenciones o suficiencia de la red. Adam no interpreta este recorte como una tasa efectiva fija. El adjunto y el VJP ya tenían comprobaciones en casos pequeños; éstas no sustituyen una prueba de resolución del levantamiento real.

## Barras de error y filtro elegido antes de Exp2

Las barras son ±error asignado en el DAT para cada parte real e imaginaria. No provienen de un ensemble de redes, de intervalos posteriores ni de incertidumbre del modelo. No puede asegurarse su calibración estadística sólo con este archivo. En T todos los errores son 0,05; en Z predominan ~10 % de amplitud compleja para las componentes fuera de diagonal y ~20 % de una escala común para las diagonales. Una componente diagonal cercana a cero puede tener una barra grande respecto a su propio valor y seguir siendo informativa.

Definimos A=√(|Zxy||Zyx|) por estación y período. Si sólo hay una fuera de diagonal válida, usamos su amplitud; si faltan ambas, la mediana de A de ese período. Excluimos la componente compleja completa si error_Z >0,25 A o error_T >0,10. Comparación con tolerancia relativa 1e-6 para evitar decisiones de redondeo. No usamos el residual, la predicción ni una división por una parte real/imaginaria cercana a cero. Es una decisión experimental de control de calidad, no un umbral universal ni una demostración de que el dato está equivocado.

Se excluyen 99 de 8694 componentes complejas válidas del archivo completo (81 Zxy, 18 Zyx; ninguna diagonal ni tipper). Entre las diez frecuencias de inversión se excluyen 26 componentes complejas, es decir 52 valores reales; quedan Z=3228 y T=1440 valores reales. El DAT original no se modifica. El DAT derivado conserva las filas y sustituye por NaN sólo los valores/error excluidos; el lector del operador los transforma en máscara falsa. `data_file.qc.csv` registra cada decisión y `data_file.qc.json` los umbrales y hashes.

Reevaluado sobre la máscara de Exp2, el forward de Exp1 tiene WRMS Z=3,60535 y T=3,36685. Frente a 3,65242 sin filtro, la mejora aparente es pequeña. Las barras grandes ya pesan menos en mínimos cuadrados; eliminarlas no corrige por sí solo las discrepancias sistemáticas. La página publica la comparación Exp1/Exp2 tanto sobre todos los originales como sobre los retenidos y excluidos, para evitar atribuir a la inversión una mejora causada sólo por cambiar el conjunto evaluado.

## Exp2 y alcance de la comparación

Se conserva la red de atención cruzada de 54 209 parámetros, el modelo homogéneo inicial de 100 Ω·m, Adam lr=0,001, semilla 2026, clipping 10, límites 1–10000 Ω·m, malla completa y las mismas diez frecuencias. Se inicia desde cero y se amplía el presupuesto de 20 a 60 evaluaciones. Hasta la evaluación 19 se puede comparar a igual presupuesto; después se estudia el efecto de continuar entrenando. Es una prueba de calidad de datos y presupuesto, no una ablación pura de una sola variable.

Los canales enmascarados se ponen a cero en los tokens. Se mantienen las MLP originales congeladas, entrenadas antes del filtro; por ello hay influencia indirecta de los datos excluidos a través del interpolador y no se presenta el conjunto excluido como validación independiente. Reentrenar las MLP con el filtro y comparar contra una red que recibe los datos observados directamente es un siguiente experimento necesario para medir el beneficio real del primer bloque. No se alteran los scripts científicos de Exp1 ni el operador entregado.

## Prioridades de mejora

1. **Evaluar física y adquisición:** comprobar convenios/signos sobre un caso sintético con topografía conocida, geometría de receptores y resolución de malla. Celdas mínimas horizontales 200 m y verticales 50 m; a 10 kHz la profundidad de piel aproximada a 100 Ω·m es 50 m y a 10 Ω·m ~16 m. Hace falta un estudio de refinamiento antes de atribuir los residuos de alta frecuencia a la red. La profundidad de piel es orientativa en un semiespacio, no una prueba de error numérico del caso 3D.
2. **Optimización de Z/T:** registrar normas y coseno entre los gradientes de Z y T sobre una malla de diagnóstico para comprobar conflicto. Sólo entonces probar ponderaciones o estrategias de gradiente; el escaso progreso en T es una observación, el conflicto entre tareas aún es una hipótesis. Comparar Adam con programación de tasa y una fase L-BFGS con evaluaciones físicas controladas. No reducir la tasa a ciegas por observar clipping.
3. **Representación espacial:** la atención evita comprimir todos los datos a un único vector de 12 entradas, pero el campo de ancho 64 y sus coordenadas de baja frecuencia siguen imponiendo capacidad y sesgo espacial. Probar un campo multiescala local (rejilla latente 3D o hash grid + decoder) y comparar a igual presupuesto y complejidad. Un millón de celdas no implica un millón de grados de libertad independientes observables.
4. **Regularización y resolución:** comparar suavidad/TV ponderada por distancias y volúmenes, sin ajustar el peso sólo para obtener WRMS≈1. Ejecutar recuperación de anomalías y de un modelo homogéneo con la misma malla, geometría, errores y máscara. Los límites duros y el sesgo de red son regularización implícita, no una cuantificación de incertidumbre.
5. **Validación:** hoy sólo se optimizan diez de 36 frecuencias. Evaluar las 26 restantes, y estaciones retenidas con separación espacial, sin entrenar allí ni el interpolador ni la inversión. Comparar con inversión convencional sobre la misma malla y máscara. Incorporar incertidumbre de forward y correlaciones sólo si se pueden estimar; no inflar errores para maquillar el WRMS.
6. **Reproducibilidad:** conservar Exp1 inmutable; registrar versión de código/operador, entradas y hashes, entorno, semilla, comandos, checkpoints, historia y log. Publicar configuración y resultados; los insumos y el operador continúan en el repositorio privado con un paquete de reproducción para quienes tengan acceso. Mismo hardware/software no garantiza identidad bit a bit en CUDA.

## Referencias metodológicas

- Tietze & Ritter, 2013: pesos y revisión por componente; el RMS total no basta para evaluar una inversión. https://academic.oup.com/gji/article/195/1/130/603440
- Baba et al., 2023: incertidumbre del forward y discretización. https://link.springer.com/article/10.1186/s40623-023-01832-5
- Tada et al., 2014: error floors frente a errores observacionales. Un piso aumenta errores demasiado pequeños; no es lo mismo que el corte superior usado aquí. https://agupubs.onlinelibrary.wiley.com/doi/full/10.1002/2014GC005421
