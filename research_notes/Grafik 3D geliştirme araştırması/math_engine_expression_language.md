# Math engine and expression language for Grafik 3D (state as of Oct 2026)

Method note: the npm versions, licenses and bundle sizes below come from the npm registry (`npm view`, `npm pack`) and from measuring gzip -9 of the shipped minified files on 2026-10-26. The Pyodide sizes come from HTTP HEAD on the jsDelivr CDN files of Pyodide 314.0.7. The Compute Engine changelog was downloaded in full (30,091 lines) and grepped. help.desmos.com returned HTTP 403, so the Desmos syntax claims rest on the Desmos API docs, search snippets of the help center and community posts. Anything marked "[background, unverified]" comes from the researcher's prior knowledge and was not re-checked in this session.

## 1. Expression-language features and syntax (Desmos / GeoGebra / Mathematica), learnability, implicit multiplication vs calls, units

### Takeaway
Desmos-style syntax is the learnable reference: `f(x)=…` definitions, `{cond: a, b}` piecewise, `[1...10]` lists, `expr for i=[…]` comprehensions and `\sum`/`d/dx` in LaTeX. It also exposes runtime expression analysis (`isError`, `errorMessage`) per expression. No parser can resolve `f(x+1)` (call or product) by grammar alone. All the practical systems resolve it with a symbol table: a name defined as a function is a call, otherwise multiplication, with longest-defined-name matching for multi-letter names.

### Cited Findings
- The Desmos API exposes language-feature flags that map to the feature set: `substitutions` (enables "with" substitutions and list comprehensions), `intervalComprehensions`, `recursion` (recursive functions), `allowComplex` (Complex Mode), `actions` (true/false/'auto'), `customRegressions`/`regressionTemplates`, `sliders` with `sliderBounds {min,max,step}` and `playing`. — [Desmos API v1.11 docs](https://www.desmos.com/api/v1.11/docs/index.html)
- Desmos limits expression size with `capExpressionSize` (500 LaTeX tokens, nesting depth 30), which is a useful guard for worker-based evaluation. — [Desmos API docs](https://www.desmos.com/api/v1.11/docs/index.html)
- Error surfacing in Desmos: `expressionAnalysis[id]` → `{isGraphable, isError, errorMessage (localized), evaluation}`. It is computed asynchronously and should be observed rather than read synchronously. Errored expressions stay in the list but are not graphed. — [Desmos API docs](https://www.desmos.com/api/v1.11/docs/index.html)
- Desmos LaTeX conventions: a multi-character name needs a leading backslash (`\sin`); otherwise it is read as a product of single-letter variables. `\sin^{-1}` is arcsin and `\sin^2 x` is allowed. `\sin x` without parentheses works only for simple arguments. `\log_a(b)` takes any base. — [Desmos API docs](https://www.desmos.com/api/v1.11/docs/index.html)
- Desmos list comprehensions (added in 6.8): `[(x,y) for x=[1...10], y=[1...10]]` gives a 100-point grid, and `2i for i=[1,2,3]`. A known pitfall: in a definition `a(b)` the calculator can't know that `b` is a list, because variables can hold numbers, functions, lists or parametric objects. — [Desmos CL forum: list comprehension bug](https://cl.desmos.com/t/list-comprehension-bug/3933); [help.desmos.com list comprehension article (snippet)](https://help.desmos.com/hc/en-us/articles/4407889068557)
- Desmos piecewise uses curly braces with `condition: value` pairs separated by commas, e.g. `{x<-6: …, -6≤x≤6: …, x>6: …}`. — [Desmos CL forum (community, not official)](https://cl.desmos.com/t/plotting-piecewise-functions-in-cl-desmos/4908)
- Desmos has a dedicated error for a wrong parameter count in `for`, and restriction errors for symbols used in the wrong context. Error types are numerous and specific. — [Desmos CL forum: how many errors](https://cl.desmos.com/t/how-many-different-desmos-errors-are-there/8515)
- On `f(x+1)`, the Giac/HP Prime developer argues that a grammar can't decide, because both f and x are symbols. He chose the function-call reading because `f()` is standard notation and `x(x+1)` is non-standard implicit multiplication; `f(x+1)^2` is also contested. — [HP Museum forum](https://hpmuseum.org/forum/printthread.php?tid=5343)
- NumWorks (2022) resolves multi-letter identifiers by longest match: for `abc` it tries `abc`, then `bc`, then `c`, until it reaches a defined function or variable or a single character. Implicit multiplication is the fallback. — [NumWorks blog: improved parser](https://numworks.com/blog/improved-parser/)
- MExpr instead forces a syntactic marker (function names start with `_`) to remove the ambiguity, which is less learnable. — [MExpr](https://github.com/miromannino/mexpr)
- Compute Engine (MathLive companion) parses user functions in LaTeX (`f(x) := …`, `d(a) := a[1]+a[2]`) and types them, e.g. `d([[1,2],[3,4]])` is typed `vector<integer^2>`. — [CE CHANGELOG 0.168](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)

### Inferences
- Recommended Grafik 3D grammar (Desmos-compatible where possible, so that the MathLive LaTeX the user types "just works"):
  - Definitions: `f(x,y)=…` (LHS pattern `name(params)` with a non-reserved name → function definition). `a=1` stays a parameter/slider.
  - Calls vs products: resolve after parsing, against the symbol table. If `f` is a defined function (user or built-in), `f(…)` is a call. Otherwise `f(…)` is multiplication, and the UI offers "define f?" / "add slider f". This is the dependency-resolution pass the project already has; it only needs a "function" kind. Multi-letter names come in via MathLive `\operatorname{name}` or subscripts (`a_1`), and longest-defined-name matching (NumWorks style) handles typed text.
  - Piecewise: `{x>0: x^2, -x}` (Desmos) → AST `Piecewise([(cond, expr)…], else)`. Restrictions: `expr {0<x<2}` = piecewise with NaN else. This one feature covers "domain restrictions" for surfaces (NaN → skip triangles).
  - Lists: `[1,2,3]`, `[1...10]`, `expr for i=[…]`, with broadcasting of plots over lists (one surface per element, or an instanced mesh).
  - Sums/products: `\sum_{k=1}^{n}`, `\prod` (MathLive produces these directly). Derivatives: `\frac{d}{dx} f(x)` and `f'(x)` (symbolic at compile time). Partials: `\frac{\partial}{\partial x}`.
  - Vector calculus built-ins: `grad(f)`, `div(F)`, `curl(F)`, `∇f`, `∇·F`, `∇×F`, `jacobian(F)`, `hessian(f)`, `curvature(r)`, `normal(S)`. These are evaluated symbolically where possible, with a forward-AD fallback.
  - Matrices: LaTeX `\begin{pmatrix}…\end{pmatrix}`. Built-ins `rotX(θ)`, `trans(x,y,z)`, `T(θ,d,a,α)` (DH), plus `inv`, `det`, `pinv` and `·` for products.
- Learnability ranking (inference from design comparison): Desmos (math notation, minimal commands) > GeoGebra (commands like `Curve(…)`, `Derivative(f)`, localized command names) > Mathematica (`f[x_]:=`, square brackets, highly expressive but programmer-oriented). For a student-facing 3D visualizer, follow Desmos notation and add GeoGebra-like named commands only for things notation can't express (e.g. `Regression`, `Solve`).
- Units: neither Desmos nor GeoGebra is unit-aware in graphing. Units are a niche here; offer them only in a "physics mode" via Compute Engine or math.js `unit`.

### Gaps
- help.desmos.com returned 403, so official Desmos pages on restrictions, sums, `d/dx`, integrals, actions (`a→a+1`), tickers and regressions (`y1~mx1+b`) were not read directly. The syntax above for actions and regressions is [background, unverified].
- No primary Desmos engineering talk or blog on how its parser disambiguates `f(x+1)` was found. Behavior is believed to be the symbol-table approach [background, unverified].
- The GeoGebra manual and Mathematica docs were not fetched in this session.

## 2. Computer algebra in the browser (2026): math.js, Nerdamer, Algebrite, Giac WASM, SymPy/Pyodide, Maxima, Compute Engine

### Takeaway
For a client-only offline PWA the realistic tiers are:
- **(a) math.js, already present:** derivative/simplify/rationalize, no integrals or limits, ~175 KB gz.
- **(b) CortexJS Compute Engine:** best fit with MathLive. It does LaTeX→MathJSON, symbolic D/integrate/solve, linear algebra and units, and compiles to JS/GLSL/WGSL/interval-JS/Python. But in 2026 it is huge (~1.5 MB gz core + ~1 MB gz compile module) and churns extremely fast: 0.32 in Jan 2026 to 0.169.2 on 2026-10-26.
- **(c) Pyodide+SymPy:** the strongest CAS. ~16.8 MB transfer, seconds of startup, lazy-load only.
- **(d) Giac WASM:** GeoGebra's CAS, strong, ~12 MB legacy figure, GPL.

Nerdamer-prime and Algebrite are mid-power, ~160–175 KB gz, MIT.

### Cited Findings
- **math.js 15.2.0**, Apache-2.0. The browser bundle `lib/browser/math.js` is 650 KB raw / **175 KB gz**. Algebra functions shipped: `derivative`, `simplify`, `simplifyConstant`, `simplifyCore`, `rationalize`, `resolve`, `leafCount`, `symbolicEqual`, `polynomialRoot`, `lyap`, `sylvester`, plus decompositions and solvers. No integrate or limit. Matrix functions include `det`, `inv`, `pinv`, `eigs`, `expm`, `sqrtm`, `cross`, `dot`, `kron`, `rotationMatrix`, `fft`. — [npm mathjs](https://www.npmjs.com/package/mathjs) (package contents inspected locally)
- **CortexJS Compute Engine 0.169.2**, MIT, published 2026-10-26. The npm unpacked size is 64 MB. ESM-min chunks measured (raw / gzip):
  - `core.js` 5.17 MB / **1.53 MB**
  - `compile.js` 3.52 MB / **1.05 MB**
  - `integration-rules.js` 6.98 MB / 354 KB
  - `latex-syntax.js` 545 KB / 151 KB
  - `identities.js` 1.1 MB / 218 KB
  - `kernel-worker.js` 523 KB / 174 KB
  - `runtime.js` 354 KB / 128 KB
  - `numerics.js` 219 KB / 70 KB
  - `interval.js` 229 KB / 67 KB

  By contrast, **v0.27.0** (an older release npm cached) was a single `compute-engine.min.js` of 530 KB / **147 KB gz**. — [npm @cortex-js/compute-engine](https://www.npmjs.com/package/@cortex-js/compute-engine) (measured locally)
- Compute Engine features per docs: LaTeX↔MathJSON parse/serialize, `simplify`, `evaluate` (symbolic), `N` (numeric), `expand`, `factor`, `solve`, derivatives and integrals, `compile`. The standard library covers arithmetic, collections, complex numbers, control structures, logic, sets, special functions, statistics, trigonometry, linear algebra, and units & quantities. It also has a Python/NumPy compile target. — [mathlive.io/compute-engine](https://mathlive.io/compute-engine/)
- Compute Engine release cadence: 0.32.0 (2026-01-28), 0.35.0 (2026-02-02), 0.59.0 (2026-06-10), 0.91.0 (2026-07-21), 0.108.0 (2026-08-14), 0.146.0 (2026-10-02), 0.168.0/0.169.0/0.169.1 all on 2026-10-25. Entries cite "ROADMAP CE-395", "user decisions 2026-10-25" and a "Tycho ledger", and breaking changes appear in patch-level notes. For example, the `complexPromotion` compile option was removed in 0.168.0 and the `realOnly` option removed earlier. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- Compute Engine linear algebra (0.169.0): exact `LUDecomposition`, `QRDecomposition`, `CholeskyDecomposition`, plus `Inverse`, `MatrixPower`, `Determinant` and typed matrices (`matrix<real^(2x2)>`). It also has `IdentityMatrix(n)`, `ZeroMatrix`, `OnesMatrix` and `MatrixMultiply`. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- Compute Engine physical constants with units include `ElementaryCharge`, `BoltzmannConstant`, `AvogadroConstant`, `VacuumPermittivity`, `GravitationalConstant`, `StefanBoltzmannConstant` and `GasConstant`. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- Compute Engine definite integration handles absolute values by splitting at real roots: `\int_{-1}^{1}|x^2-1/4|dx = 1/2`. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- **Nerdamer:** the original `nerdamer` 2.0.0 is Apache-2.0 (npm, 2026-10-02). The original repo was archived by its author, and **nerdamer-prime 1.5.0** (MIT, 2026-07) is the maintained fork, "mostly bug fixes". In 1.2.0 the vector/matrix semantics changed and in 1.4.0 the type system was reworked. `all.min.js` is 484 KB / **174 KB gz**. It has `solve`/`solveEquations` plus Calculus.js (diff, integrate, limit, sum) and Algebra.js modules. — [npm nerdamer-prime](https://www.npmjs.com/package/nerdamer-prime); [npm nerdamer](https://www.npmjs.com/package/nerdamer)
- **Algebrite 1.4.0**, MIT, last published 2022-06 (effectively unmaintained). Browser bundle 851 KB / **168 KB gz**. Features: simplification, expansion, substitution, symbolic/numeric roots, matrices, derivatives, integrals, tensors, multi-integrals, units. — [npm algebrite](https://www.npmjs.com/package/algebrite); [Algebrite README](https://cdn.jsdelivr.net/npm/algebrite@1.4.0/README.md)
- **Pyodide 314.0.7** (MPL-2.0, 2026-09), measured file sizes:
  - `pyodide.asm.wasm`: 9.60 MB
  - `python_stdlib.zip`: 2.55 MB
  - `sympy-1.14.0` wheel: 4.19 MB
  - `mpmath-1.4.1`: 0.43 MB

  That is ≈ **16.8 MB** to first `import sympy`, before compression from the CDN. The official roadmap cites a ~6.4 MB first load and 4–5 s environment initialization for the bare interpreter. Community reports go up to ~10 s for custom builds. Pyodide 0.23 (2023, older) made sympy load 1.2–2× faster. — [Pyodide lockfile on jsDelivr](https://cdn.jsdelivr.net/pyodide/v314.0.7/full/pyodide-lock.json); [Pyodide roadmap](https://pyodide.org/en/stable/project/roadmap.html); [Pyodide 0.23 release](https://blog.pyodide.org/posts/0.23-release/)
- **Giac/Xcas:** GeoGebra Web uses Giac compiled with Emscripten. Parisse's page states the CAS code is "12M, downloaded once" (older giac.js figure) and runs at least 2× slower than native, much slower for heavy computations. A third-party build guide says the current build produces `giacggb.js` + `giacggb.wasm`. No npm `giac-wasm` package exists (404). — [Xcas/Giac web page](https://www-fourier.univ-grenoble-alpes.fr/~parisse/giac/xcasenie.html); [GeoGebra blog 2012](https://blog.geogebra.org/2012/05/geogebraweb-cas/); [Mintlify mirror (unofficial)](https://www.mintlify.com/geogebra/giac/platforms/webassembly)
- A 2026 ACA conference paper lists Algebrite and Nerdamer as browser-side CAS options for teaching materials. — [Suzuki, ACA 2026](https://math.unm.edu/~aca/ACA/2026/Education/Suzuki.pdf)

### Inferences
- Recommended architecture: keep **math.js for parsing/derivative now**. Add a **thin in-house symbolic layer** for the specific symbolic needs (grad/div/curl/Jacobian/Hessian/curvature are just compositions of `derivative` + simplify + vector algebra). That is ~1–2 weeks of effort and needs no new dependency.
- Evaluate **Compute Engine** as the second step. It aligns with MathLive (same author, MathJSON), and its GLSL/WGSL/interval targets directly match the roadmap. Mitigations:
  - Pin an exact version and lazy-load it in a worker, not the main bundle.
  - Wrap it behind your own AST interface, because the API changes weekly.
  - Measure tree-shaken size: only `latex-syntax` + `numerics` + selected parts might be needed, though `core` alone is 1.5 MB gz.
- Pyodide/SymPy as an optional, explicitly user-triggered "Advanced CAS" (~17 MB cached by the service worker) is viable for a PWA. It is only suitable for occasional operations (solve, closed-form integrals), never for the frame loop.
- Avoid Giac for this project unless its GPL-3 (Giac's license, [background, unverified]) is acceptable and ~10+ MB is tolerable.
- Avoid Algebrite for new work: no releases since 2022.

### Gaps
- Maxima WASM: no reliable current source found (not searched in depth). Maxima has been run in the browser via ECL/Emscripten experiments, but no maintained package is known [background, unverified].
- Wolfram Engine has no client-side/offline browser option; it needs a server or Wolfram Cloud and is free only for developers [background, unverified].
- There is no head-to-head benchmark of math.js vs Nerdamer vs CE simplify/derivative quality. The search found none.
- The math.js limit/integral absence is inferred from the package's function list (no `integrate`/`limit` files).

## 3. Automatic differentiation (dual numbers, hyper-dual, jets) for gradients, Hessians, curvature, Jacobians, normals

### Takeaway
No well-maintained JS forward-mode AD library with Hessians was found. The established designs live in Julia (ForwardDiff.jl duals/hyper-duals, HyperHessians.jl). For Grafik 3D the best approach is **codegen-level AD**: emit dual or truncated-Taylor arithmetic directly into the compiled JS (or GLSL) for each expression. This is cheap to implement (~1–2 weeks) and avoids library dependencies.

### Cited Findings
- `autodiff.js` offers forward and reverse mode with the same API in JS. Second-order support is not documented in the snippet. — [sysdea-libs/autodiff.js](https://github.com/sysdea-libs/autodiff.js)
- ForwardDiff.jl uses dual and hyper-dual numbers for higher order and provides `ForwardDiff.hessian`. HyperHessians.jl (JuliaCon 2026) specializes in hyper-dual Hessians and Hessian-vector products. — [ForwardDiff docs](https://docsearch.algolia.com/mcp/docs/repo/juliadiff/forwarddiff.jl); [JuliaCon 2026 talk](https://pretalx.com/juliacon-2026/speaker/8N3ZHH/)
- Compute Engine compiles derivatives inside expressions (`3·h'(x)` with a user `h`) to GLSL/WGSL. A grouping bug was fixed in 0.16x, which shows symbolic-derivative-then-compile is its approach. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)

### Inferences
- Strategy by need:
  - Surface normals: forward-mode with 2 tangent directions (r_u, r_v), then a cross product.
  - Gradient of f(x,y,z): 3 duals, or one "multi-dual" with a 3-vector epsilon.
  - Jacobian of a robot FK map (n joints → 6-D pose): n forward passes or a vector-dual. n≤7, so forward mode beats reverse.
  - Hessian/curvature: hyper-dual (ε1, ε2, ε1ε2) or 2nd-order jets. Gaussian/mean curvature needs r_u, r_v, r_uu, r_uv, r_vv; curve curvature needs r', r'' (r''' for torsion).
- Prefer **symbolic derivative when it simplifies small** (displayable to the user: "∇f = …", which the roadmap needs). Use **AD when the expression is large**, includes piecewise/loops/sums, or symbolic blow-up happens (check `leafCount` > threshold and fall back).
- Implementation: since the project already does math.js AST → custom JS codegen, add a "dual" codegen mode in which each node emits `(v, d1, d2, d3)` scalar locals. Use no objects in the hot loop, so V8 keeps everything in registers. The same mode ports to GLSL (vec4 = value + 3 partials).

### Gaps
- No benchmark of JS dual-number object allocation vs scalarized codegen was found. The recommendation for scalarized locals is [background, unverified] engineering judgment.

## 4. Interval / affine arithmetic for robust plotting

### Takeaway
`interval-arithmetic` (npm, 5 KB gz) is the light JS option for interval evaluation. Compute Engine now ships full **interval-js, interval-glsl and interval-wgsl compile targets**, including pole detection and exclusion shaders, which is exactly what robust implicit-surface plotting needs.

### Cited Findings
- `interval-arithmetic` 1.1.3 (BSL-1.0, updated 2025-12) is "an algebraically closed interval system of the extended real number set". The bundle is 24 KB / **5.1 KB gz**. — [npm interval-arithmetic](https://www.npmjs.com/package/interval-arithmetic) (measured)
- Compute Engine has an `interval-js` target, an `interval-glsl` target with `IntervalGLSLTarget.compileExclusionShader()`, and a new `interval-wgsl` target. Gamma on interval targets includes "pole detection at non-positive integers and correct monotonicity handling around the minimum". Since 0.166 implicit plots use a `broadcast` batch kernel, now opt-in via `compile(expr,{broadcast:true})`. `≠` handling was fixed on interval-js for cells with no value. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- The CE `interval.js` chunk is 229 KB / 67 KB gz. — measured from [npm @cortex-js/compute-engine](https://www.npmjs.com/package/@cortex-js/compute-engine)

### Inferences
- Uses in Grafik 3D:
  - Implicit surfaces F(x,y,z)=0: octree subdivision with interval culling (discard cells where 0∉F(box)) before marching cubes or dual contouring. This removes the false surfaces and lost thin features of plain sampling.
  - Detecting asymptotes/discontinuities in explicit surfaces: split triangles where the interval is unbounded.
- Affine arithmetic gives tighter bounds for correlated terms (x−x). No maintained JS affine-arithmetic library was found, so in-house codegen of an "interval" mode (like the dual mode) is ~1 week of work.

### Gaps
- No JS affine-arithmetic library was found (search not exhaustive).

## 5. Numerical libraries: linear algebra (SVD/eigen/pinv), ODEs, quadrature

### Takeaway
For 3–7-D robotics matrices, **ml-matrix** (MIT, 17 KB gz; SVD, EVD, QR, LU, Cholesky, pseudoInverse) plus **gl-matrix** or three.js math for 4×4 transforms covers manipulability and pseudo-inverse. math.js already has `eigs`, `pinv`, `expm`. For ODEs, `odex` (Hairer's ODEX, BSD-2) exists but is stale since 2023. Adaptive RK45 (Dormand–Prince) and Gauss–Kronrod are small enough (~150–300 LOC each) to write in-house.

### Cited Findings
- `ml-matrix` 6.15.1 (MIT, updated 2026-10-19), UMD bundle 70 KB / **17 KB gz**. Sources include `decompositions.js`, `pseudoInverse.js`, `determinant.js` and `linearDependencies.js`. Its decompositions are SVD, EVD, LU, QR and Cholesky ([background] for the exact list). — [npm ml-matrix](https://www.npmjs.com/package/ml-matrix) (inspected locally)
- `gl-matrix` 3.4.4 (MIT, 2025-08). — [npm gl-matrix](https://www.npmjs.com/package/gl-matrix)
- `odex` 3.0.0-rc.4 (BSD-2-Clause, last published 2023-04) is "Ernst Hairer's ODEX nonstiff ODE solver in JavaScript". — [npm odex](https://www.npmjs.com/package/odex)
- `@stdlib/stdlib` 0.4.1 (Apache-2.0 AND BSL-1.0, 2026-06). It is modular, so individual `@stdlib/*` packages can be imported. — [npm @stdlib/stdlib](https://www.npmjs.com/package/@stdlib/stdlib)
- `numeric` 1.2.6 was last touched in 2022 (originally ~2012), which is legacy. — [npm numeric](https://www.npmjs.com/package/numeric)
- math.js 15.2.0 provides `eigs`, `pinv`, `expm`, `sqrtm`, `lyap`, `sylvester`, `det`, `inv` and `rotationMatrix`. — [npm mathjs](https://www.npmjs.com/package/mathjs)
- Compute Engine 0.169 adds exact symbolic LU/QR/Cholesky, which is useful for showing symbolic Jacobians/transforms. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)

### Inferences
- Manipulability w = sqrt(det(J Jᵀ)) and the manipulability ellipsoid need SVD of a 6×n J. Use ml-matrix SVD in the worker. Damped least squares (Jᵀ(JJᵀ+λ²I)⁻¹) is better than the plain pseudo-inverse near singularities.
- ODE solvers (for vector-field streamlines and flow animation): in-house Dormand–Prince RK45 with dense output is ~200 LOC. Stiff solvers (Rosenbrock/implicit) are only needed if users enter stiff systems; defer them.
- Quadrature: adaptive Gauss–Kronrod (G7K15) for 1-D (arc length, line integrals). Surface area and flux integrals use tensor-product Gauss–Legendre over the (u,v) mesh. Both are a few hundred LOC; no maintained JS cubature library was identified.

### Gaps
- scijs (ndarray ecosystem) was not checked in this session; it is believed to be largely dormant [background, unverified].
- No JS benchmark comparing ml-matrix vs math.js SVD/eigs was found.

## 6. Real odd roots, branch cuts, complex results, units and constants

### Takeaway
The `x^(1/3)` NaN problem is solved in modern engines by recognizing rational exponents with odd denominators as real roots. Compute Engine does this: `(-8)^{2/3} = 4` and compiled `Root(-8,3) = -2`. It also offers a separate complex compile mode.

### Cited Findings
- Compute Engine changed `(-8)^{2/3}` to give `4` ("the real root", previously `8^{2/3}·i`). A compiled `Root(p,3)` with runtime degree now gives the real root (`Root(-8,3) = -2`). It "improved types for odd real roots". — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- Compute Engine compiled JS supports complex values through static type analysis that picks real vs complex code paths per subexpression. Complex arithmetic is inlined as `{re,im}` and transcendentals go to `complex-esm` helpers. There is also a `mode: 'complex'` option. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- Desmos exposes complex numbers behind an explicit `allowComplex` / Complex Mode toggle, i.e. real mode is the default. — [Desmos API docs](https://www.desmos.com/api/v1.11/docs/index.html)
- Compute Engine compiled orderings with a constant pole (`x < 1/0`) now return False, consistent with the interpreter. This shows the subtlety of IEEE ∞ vs mathematical "undefined". — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)

### Inferences
- Fix in the existing codegen (~1 day):
  - When the exponent is a literal rational p/q with odd q (detect via AST `x^(1/3)`, `x^(2/5)`, `\sqrt[3]{x}`), emit `Math.sign(x)**p * Math.abs(x)**(p/q)` for odd p, or `Math.abs(x)**(p/q)` for even p. Use `Math.cbrt` for 1/3.
  - Float exponents (0.333…) stay NaN for negative x, as in Desmos [background, unverified].
- Default to real mode. Add an optional complex mode later (e.g. domain coloring of |f| and arg f on surfaces).
- Units/constants: offer a constants palette (c, G, g, e, ħ, k_B) as numeric SI values. Full unit algebra (math.js `unit`, or CE quantities) only if a physics mode is added.

### Gaps
- Desmos's exact rule for odd roots of negatives was not verified from primary docs (403).

## 7. Error messages and live feedback design

### Takeaway
Desmos's model is to analyze every expression asynchronously, attach a localized `errorMessage` per expression, keep errored rows visible but ungraphed, and offer quick actions such as "add slider" for undefined variables. Grafik 3D's worker architecture already fits this pattern.

### Cited Findings
- `expressionAnalysis` shape: `isGraphable`, `isError`, localized `errorMessage`, `evaluation`. It is computed asynchronously and should be observed. — [Desmos API docs](https://www.desmos.com/api/v1.11/docs/index.html)
- Desmos has many specific error types, e.g. wrong arity in `for` and symbols used in an invalid context. — [Desmos CL forum](https://cl.desmos.com/t/how-many-different-desmos-errors-are-there/8515)
- Compute Engine reports compile failures as a structured `success: false` result with reasons (e.g. an unsupported function on the GLSL target) and refuses compiles with typed error messages such as "symbol 'd' that its body reads has the type real, but … was typed when 'd' had the type integer". — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)

### Inferences
- Error taxonomy to implement, with TR/EN strings since the project has i18n:
  - parse error: point at the token
  - undefined symbol: buttons "add slider a" / "define f(x)"
  - arity mismatch: "f expects 2 arguments"
  - type mismatch: "can't add a vector and a number"
  - dimension mismatch: "3×3 · 4×1"
  - reserved variable misuse: "t is the animation parameter"
  - cycle in definitions
  - domain warnings, which are non-blocking: "x^(1/3) uses real cube root"
- Debounce parsing at ~150 ms. Keep the last good graph while the user types, and show the error inline instead of clearing.

### Gaps
- No Desmos engineering talk on error UX was found in this session.

## 8. Performance: JS vs WASM vs GPU codegen, caching across parameter changes, SIMD

### Takeaway
Generated JS via `new Function` is the right default (V8 JITs it well). GPU (GLSL/WGSL) codegen pays off for dense sampling, implicit surfaces and vector-field glyphs. Compute Engine's GLSL/WGSL targets demonstrate the feasible pattern, including native `mat2/3/4` and `vecN` mapping. Parameters should be **uniforms/arguments, not inlined constants**, so slider moves never recompile.

### Cited Findings
- Compute Engine compiles tuples to `[Math.sin(t), Math.cos(t)]` (JS), `vec2(sin(t), cos(t))` (GLSL), `vec2f(…)` (WGSL) and `(np.sin(t), np.cos(t))` (Python). Square matrices map to `mat2/mat3/mat4` (GLSL) and `mat2x2f…mat4x4f` (WGSL) with column-major transposition. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- Compute Engine compile-time issues show symbolic unrolling blowups. A triple nested Σ to 60 compiled in 12.7 s to 18 MB of code before a fix (now loops). Constant folding is capped at 10,000 elements. A batch "broadcast" kernel speeds `broadcast()` up to 15×, but the second compilation costs about 45% of compile time, so it was made opt-in. — [CE CHANGELOG](https://raw.githubusercontent.com/cortex-js/compute-engine/refs/heads/main/CHANGELOG.md)
- Compute Engine ships a `kernel-worker.js` chunk (523 KB / 174 KB gz), i.e. worker-based evaluation is part of its design. — measured from [npm package](https://www.npmjs.com/package/@cortex-js/compute-engine)

### Inferences
- Codegen tiers:
  - JS scalar loop over the sample grid writing into a Float32Array, the current approach.
  - "Batch/broadcast" kernels: one function call per grid, not per point.
  - GLSL/WGSL vertex-shader evaluation for explicit and parametric surfaces (sample the (u,v) grid on the GPU; normals via a dual-number mode in shader).
  - WebGPU compute for implicit surfaces and fields.

  WASM codegen (e.g. emitting wasm text) rarely beats JIT'd JS for scalar math and adds complexity. Only consider it for SIMD (wasm simd128), likely <2× gain [background, unverified].
- Caching:
  - Key compiled functions by a hash of the normalized AST with parameters as free symbols.
  - Cache dependency-resolved symbolic derivatives separately.
  - On a slider move, re-run only the kernels that depend on that parameter (dependency graph already exists).
  - Keep mesh topology (index buffers) and only rewrite position/normal buffers.
- Guard against compile blowups: cap sum unrolling, use loops, and time-box symbolic simplify in the worker (cancel after N ms and fall back to numeric).

### Gaps
- No published benchmark (2025–2026) comparing JS `new Function` vs WASM vs WebGPU for expression plotting was found.

## 9. AI/LLM-assisted input (natural language → expression)

### Takeaway
No primary sources were gathered in this session. The design guidance below is inference only.

### Cited Findings
- (None gathered. Searches were not run for this subtopic due to the tool-call budget.)

### Inferences
- An LLM should output the app's own expression syntax, i.e. LaTeX or MathJSON that goes through the same parser and validator, never executable JS. Show it as an editable suggestion and never auto-apply it.
- Privacy/offline: a cloud LLM breaks the client-only/offline promise. Make it opt-in with clear disclosure. On-device small models (WebLLM/WebGPU) are possible but large (hundreds of MB to GB) [background, unverified].
- A cheaper deterministic alternative covers many cases with no AI: a template gallery plus fuzzy command search ("sphere", "torus", "helix", "DH robot arm").

### Gaps
- No sources on Desmos/GeoGebra AI features, WebLLM model sizes in 2026, or hallucination rates for math-expression generation were collected.
