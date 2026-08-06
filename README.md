# Restaurador ADMM — demo en el navegador

Restauración de imágenes con **ruido multiplicativo** mediante **ADMM** y
regularización por **variación total (TV) isotrópica**. Todo el cómputo corre
en el navegador (Python vía [Pyodide](https://pyodide.org/)): no se envía
ninguna imagen a un servidor.

**Demo en vivo:** <https://diegofpm.github.io/restaurador-admm/>

Esta aplicación acompaña al trabajo de tesis *«Un modelo convexo para restaurar
imágenes con ruido multiplicativo»* y **reproduce e implementa** el modelo y el
algoritmo propuestos por Che y Tang (2023) [1]. No introduce un modelo ni un
algoritmo nuevos; su propósito es ilustrar y verificar experimentalmente el
método descrito en el artículo.

---

## 1. Qué hace

Dada una imagen, la app la lleva a escala de grises en $[0,1]$ y, opcionalmente,
la contamina con ruido multiplicativo Gamma sintético para tener una referencia
limpia. Luego resuelve el modelo convexo de restauración con ADMM y muestra la
imagen restaurada junto con la mejora de PSNR. El modo *grid search* barre
varios valores del parámetro de regularización $\alpha$ y reporta el que produce
el mejor PSNR.

---

## 2. Modelo matemático

### 2.1 Problema de degradación

El modelo de formación de la imagen degradada es

$$
f = (Au)\circ\eta,
$$

donde $f\in\mathbb{R}^m$ es la imagen observada (vectorizada, $m=a\cdot b$),
$A\in\mathbb{R}^{m\times m}$ es el operador de desenfoque, $u\in\mathbb{R}^m$ es
la imagen original que se desea recuperar, $\eta\in\mathbb{R}^m$ es el ruido
multiplicativo y $\circ$ denota el producto de Hadamard (componente a
componente). Se supone $u>0$ y $\eta>0$, de modo que $f>0$. La aplicación
trabaja en el caso de **denoising**, es decir $A=I$.

### 2.2 Modelo convexo propuesto (Che–Tang)

Siguiendo el desacoplamiento de Zhao et al. (modelo ZWN), se escribe
$Fw=Au$ con $F=\mathrm{diag}(f)$ y $w$ una variable auxiliar que cumple
$[w]_i\approx 1/[\eta]_i$. El modelo convexo propuesto es (ec. (7) de [1]):

$$
\min_{w,\,u}\ \tfrac{1}{2}\lVert w-\mu\mathbf{1}\rVert_2^2 + \alpha\,\lVert u\rVert_{TV}
\qquad \text{s.a.}\quad Fw=Au,
$$

donde $\mu\in\mathbb{R}$ es el valor medio de $w$, $\mathbf{1}$ es el vector de
unos y $\alpha>0$ es el **único** parámetro de regularización (frente a los dos
del modelo ZWN). El término cuadrático garantiza convexidad estricta y evita la
solución trivial del modelo ZWN sin él.

La variación total isotrópica que implementa la app es

$$
\lVert u\rVert_{TV}=\lVert Du\rVert_{2}=\sum_{i,j}\sqrt{(D_h u_{i,j})^2+(D_v u_{i,j})^2},
$$

con $D_h,\,D_v$ los operadores de diferencias finitas en dirección horizontal y
vertical, y $D=\begin{bmatrix}D_h\\ D_v\end{bmatrix}\in\mathbb{R}^{2m\times m}$.

### 2.3 Forma escindida y lagrangeano aumentado

Introduciendo $p=Du$ se obtiene la forma escindida (ec. (8) de [1]):

$$
\min_{w,\,u,\,p}\ \tfrac{1}{2}\lVert w-\mu\mathbf{1}\rVert_2^2 + \alpha\,\lVert p\rVert_{\beta}
\qquad \text{s.a.}\quad Fw=Au,\ \ Du=p,
$$

con $\beta=2$ (isotrópica). El lagrangeano aumentado asociado, con multiplicadores
$\lambda_1\in\mathbb{R}^m$, $\lambda_2\in\mathbb{R}^{2m}$ y parámetros de
penalización $\rho_1,\rho_2>0$, es (ec. (9) de [1]):

$$
\mathcal{L}_{\rho_1,\rho_2}(w,u,p;\lambda_1,\lambda_2)=
\tfrac{1}{2}\lVert w-\mu\mathbf{1}\rVert_2^2+\alpha\lVert p\rVert_{\beta}
+\langle\lambda_1,\,Fw-Au\rangle+\langle\lambda_2,\,Du-p\rangle
+\tfrac{\rho_1}{2}\lVert Fw-Au\rVert_2^2+\tfrac{\rho_2}{2}\lVert Du-p\rVert_2^2.
$$

### 2.4 Actualizaciones de ADMM

Minimizando $\mathcal{L}$ alternadamente en cada bloque se obtienen las
actualizaciones (ecs. (12)–(16) y Algoritmo 1 de [1]):

- **Subproblema en $w$** (cerrado, ec. (12)):

$$
[w]_i=\frac{\big[\mu\mathbf{1}-F^{\top}\lambda_1+\rho_1 F^{\top}Au\big]_i}
{\big[I+\rho_1 F^{\top}F\big]_{ii}}.
$$

- **Subproblema en $u$** (sistema lineal SPD, ec. (13)):

$$
\big(\rho_1 A^{\top}A+\rho_2 D^{\top}D\big)\,u=
A^{\top}\lambda_1-D^{\top}\lambda_2+\rho_1 A^{\top}Fw+\rho_2 D^{\top}p.
$$

- **Subproblema en $p$** (shrinkage isotrópico, ec. (15) con $\beta=2$), tomando
  $z=Du+\lambda_2/\rho_2$ y umbral $\tau=\alpha/\rho_2$:

$$
[p]_i=\max(\lVert z_i\rVert_2-\tau,0)\,\frac{z_i}{\lVert z_i\rVert_2}.
$$

Por convenio, si $z_i=0$, se toma $[p]_i=0$.

- **Actualizaciones duales:**

$$
\lambda_1\leftarrow\lambda_1+\rho_1(Fw-Au),\qquad
\lambda_2\leftarrow\lambda_2+\rho_2(Du-p).
$$

- **Criterio de paro:** cambio relativo
  $\lVert u^{k+1}-u^{k}\rVert_2/\lVert u^{k}\rVert_2\le\varepsilon$
  (o número máximo de iteraciones).

---

## 3. Correspondencia código ↔ modelo

| Símbolo (tesis/artículo) | Variable en el código | Notas |
|---|---|---|
| $f$ (imagen ruidosa) | `f`, `f_safe` | `f_safe = clip(f, eps, ·)` evita ceros |
| $F=\mathrm{diag}(f)$ | `F = sp.diags(f_safe)` | matriz diagonal $m\times m$ |
| $A$ (desenfoque) | `A` (por omisión `Im`) | la app usa $A=I$ (denoising) |
| $D=[D_h;D_v]$ | `build_D_tv_isotropic` | diferencias finitas, $2m\times m$ |
| $u$ | `u` | inicial `u = f_safe` |
| $w$ | `w` | subproblema (12) |
| $p=Du$ | `p` | shrinkage isotrópico (15) |
| $\lambda_1,\lambda_2$ | `lambda1`, `lambda2` | multiplicadores |
| $\rho_1,\rho_2$ | `ro_1`, `ro_2` | penalizaciones |
| $\alpha$ | `alfa` | regularización TV |
| $\mu$ | `mu`, `mu_mode` | media de $w$ (ver §4) |
| $\tau=\alpha/\rho_2$ | `tau` | umbral de shrinkage |
| $\rho_1 A^{\top}A+\rho_2 D^{\top}D$ | `AA` | matriz del subproblema en $u$ |

---

## 4. Diferencias respecto al Algoritmo 1 del artículo

Estas diferencias son decisiones de implementación; se documentan explícitamente
para que el comportamiento numérico sea reproducible y comparable con [1].

1. **Subproblema en $u$: gradiente conjugado, no FFT.** El artículo resuelve
   (13) con **FFT** (ec. (14)) suponiendo **condiciones de frontera periódicas**.
   La app lo resuelve con **gradiente conjugado** (`solve_spd_large`, con
   precondicionador de Jacobi) sobre el sistema disperso SPD. En consecuencia,
   $D_h$ y $D_v$ usan **frontera no periódica** (diferencia hacia adelante con
   última fila/columna nula). Ambas variantes son internamente consistentes; los
   resultados pueden diferir ligeramente en los bordes.

2. **Orden del barrido: $w\to p\to u$.** El Algoritmo 1 actualiza $w\to u\to p$
   (el subproblema de $u$ usa $p^{k}$ y el de $p$ usa $u^{k+1}$). La app calcula
   $p$ **antes** que $u$ (el subproblema de $p$ usa $u^{k}$ y el de $u$ usa
   $p^{k+1}$). Es el mismo ADMM de **tres bloques**, con un ordenamiento
   Gauss–Seidel distinto; genera iterados diferentes hacia el mismo punto fijo.

3. **Proyección de no negatividad.** Tras el subproblema en $u$ se aplica
   $u\leftarrow\max(u,0)$. No aparece en el Algoritmo 1; es un salvaguarda
   coherente con la hipótesis $u>0$ del artículo. Desactivable con `Proyectar u ≥ 0`.

4. **Manejo de $\mu$.** `mu_mode="fixed"` usa $\mu$ constante (por omisión
   $\mu=1$, coherente con $\mathbb{E}[w]\approx 1$ cuando $\mathbb{E}[\eta]=1$);
   `mu_mode="mean"` recalcula $\mu=\mathrm{mean}(w)$ en cada iteración, más
   cercano a la definición «$\mu$ es la media de $w$».

5. **TV isotrópica únicamente ($\beta=2$).** La variante anisotrópica $\beta=1$
   (ec. (16) de [1]) no está implementada.

6. **Tolerancia y tope de iteraciones.** Valores por omisión: $\varepsilon=10^{-6}$,
   `max_iter=300`, con un `min_iter` de guarda. El artículo reporta
   $\varepsilon=5\times10^{-4}$ y 500 iteraciones. Todo es configurable.

7. **Escala de intensidades.** La app normaliza a $[0,1]$ (recorte a
   $[10^{-3},1]$); el artículo trabaja con las intensidades originales de la
   imagen. Es solo un cambio de escala.

---

## 5. Ruido y métrica

- **Ruido multiplicativo Gamma.** Se genera $\eta\sim\Gamma(\text{shape}=L,\ \text{scale}=1/L)$,
  de modo que $\mathbb{E}[\eta]=1$ y $\mathrm{Var}(\eta)=1/L$. Un $L$ mayor
  implica **menos** ruido. Coincide con el modelo Gamma del artículo (`gamrnd`).
- **PSNR.** El artículo [1] define:

```math
\mathrm{PSNR}
=
10\log_{10}\left(
\frac{
\max_{i}\left([u]_i,[\hat{u}]_i\right)
}{
\frac{1}{m}\sum_{i=1}^{m}\left([u]_i-[\hat{u}]_i\right)^2
}
\right)
```

**Interpretación de dB.** El decibelio (dB) expresa una relación en escala
logarítmica. En el PSNR, un valor mayor indica un error menor y, por tanto, una
imagen restaurada más cercana a la imagen de referencia. Una mejora de
$10\,\mathrm{dB}$ equivale a multiplicar por 10 la relación entre la señal y el
error.

---

## 6. Hiperparámetros de la interfaz

| Control | Símbolo | Descripción |
|---|---|---|
| `alfa` | $\alpha$ | peso de la regularización TV |
| `rho_1`, `rho_2` | $\rho_1,\rho_2$ | penalizaciones del lagrangeano aumentado |
| `mu`, `mu_mode` | $\mu$ | media de $w$: fija o recalculada |
| `Proyectar u ≥ 0` | — | activa $u\leftarrow\max(u,0)$ |
| `max_iter`, `min_iter` | — | topes de iteración |
| `eps` | $\varepsilon$ | tolerancia del cambio relativo |
| `L` | $L$ | nivel de ruido Gamma (mayor = menos ruido) |
| `seed` | — | semilla del generador de ruido |
| Grid search | $\alpha$ | barrido en $[\alpha_{\min},\alpha_{\max}]$ (escala log) |

---

## 7. Uso

Abre `index.html` (o el enlace de la demo), sube una imagen (JPG, PNG, WEBP,
BMP, GIF, HEIC/HEIF o TIFF), ajusta los hiperparámetros y ejecuta la
restauración. El *grid search* requiere activar «Agregar ruido sintético»,
porque necesita una referencia limpia para puntuar cada $\alpha$ por PSNR.

La primera carga descarga Python, NumPy y SciPy (~15 MB) vía Pyodide y luego
queda en caché. El cómputo corre en tu equipo; tamaños grandes o barridos
extensos tardan más.

### Despliegue (GitHub Pages)

El repositorio es estático (un solo `index.html`). Para publicarlo, en
**Settings → Pages** selecciona la rama `master` y la carpeta raíz `/`.

---

## 8. Estructura del repositorio

```
restaurador-admm/
├── index.html       # aplicación completa (UI + ADMM en Python/Pyodide)
├── README.md        # documentación del proyecto
├── Referencias.BIB  # bibliografía utilizada
└── LICENSE          # licencia MIT
```

El núcleo numérico está embebido en `index.html`, en el bloque
`<script type="text/python-source">`: `ADMM(...)`, `shrink_isotropic(...)`,
`solve_spd_large(...)`, `build_D_tv_isotropic(...)`,
`generar_ruido_multiplicativo(...)` y `compute_psnr(...)`.

---

## 9. Referencias

Fuentes teóricas del proyecto:

[1] Che, H.; Tang, Y. *A Simplified Convex Optimization Model for Image
Restoration with Multiplicative Noise.* J. Imaging 2023, 9, 229.
<https://doi.org/10.3390/jimaging9100229>

[2] S. Boyd, N. Parikh, E. Chu, B. Peleato y J. Eckstein. *Distributed
Optimization and Statistical Learning via the Alternating Direction Method of
Multipliers.* **Foundations and Trends in Machine Learning**, 3(1):1–122, 2011.

[3] J. Nocedal y S. J. Wright. *Numerical Optimization.* 2ª ed., Springer, 2006.

Software utilizado por la aplicación:

- **Pyodide** (v0.26.4) — Python científico en el navegador · <https://pyodide.org/>
- **NumPy** y **SciPy** — cargados a través de Pyodide
- **heic2any** (v0.0.4) — decodificación HEIC/HEIF
- **UTIF.js** (v3.1.0) — decodificación TIFF

---

## 10. Nota sobre la tesis

La aplicación reproduce el Algoritmo 1 de [1], un esquema ADMM de **tres
bloques**. La teoría clásica de convergencia de ADMM en [2] está formulada para
**dos bloques**; el análisis de convergencia del esquema de tres bloques se
desarrolla en la tesis. Esta demo sirve como verificación numérica del método,
no como prueba de convergencia.

---

## 11. Licencia

El código de este repositorio se distribuye bajo la **licencia MIT**. Consulta el
archivo [`LICENSE`](LICENSE) para conocer los términos completos. Las obras,
artículos y bibliografía citados conservan sus respectivos derechos y licencias.
