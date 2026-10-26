# Differential Geometry of Curves and Surfaces for Grafik 3D: Concepts, Numerical Methods, Tools, Pedagogy (2026)

Note on sourcing: tool and paper facts below are cited to pages fetched or searched in this session. Many formulas are standard textbook results (do Carmo, *Differential Geometry of Curves and Surfaces*; Pressley; O'Neill). Where a formula is standard but was not checked against a fetched source in this session, it sits under **Inferences** and is labeled "standard result". The report writer should treat those as textbook-standard, not as web-cited.

---

## (a) Curves: catalogue of concepts, formulas, and failure points

### Takeaway
For curves, the core set is: a point slider, velocity and acceleration vectors, T/N/B, κ and τ, the osculating circle and plane, plus animation. Mature tools (CalcPlot3D, TU Berlin's Space Curve Explorer) already ship exactly this, so it is table stakes. What would set Grafik 3D apart is handling the Frenet frame's failure points: falling back to a rotation-minimizing (Bishop) frame computed with the double-reflection method, and showing extras such as the curvature/torsion graph, evolute, osculating sphere, Darboux vector, and curvature comb.

### Cited Findings
- CalcPlot3D's space-curve module has a t slider/text box to move the point, animation (continuous, plus "bounce over range"), a trace vector, velocity (black) and acceleration (green) vectors, an osculating-circle toggle, a curvature value display, and the whole TNB frame or individual components. Its help page does not cover torsion, arc length, or surface curvature — [CalcPlot3D Help: Space curves](https://c3d.libretexts.org/CalcPlot3D/CalcPlot3D-Help/section-space-curves.html)
- CalcPlot3D colors the curve along its length so you can see which parts are in front and which behind, and lets you set the number of steps (more steps give a smoother curve but a slower animation) — [CalcPlot3D Help](https://c3d.libretexts.org/CalcPlot3D/CalcPlot3D-Help/section-space-curves.html)
- TU Berlin Virtual Math Labs: the Planar Curve Explorer defines curves parametrically or from a curvature function k(t) and shows parallel curves, evolutes, and a curvature graph. The Space Curve Explorer shows evolutes, curvature and torsion graphs, and an animated Frenet frame with the osculating circle — [TU Berlin Virtual Math Labs](https://www3.math.tu-berlin.de/geometrie/lab/curvesnsurfaces.shtml)
- Bishop (1975) was motivated by the Frenet frame failing where curvature vanishes. Only the tangent is uniquely determined, so the normal plane can take any basis that varies smoothly, and parallel transport gives one regardless of curvature — [Hanson, Indiana TR (quaternion frames)](https://legacy.cs.indiana.edu/ftp/techreports/TR407.pdf)
- The parallel-transport frame has minimal twist but is non-local (it needs an integral along the curve). Parallel-transport framings work well for open curves but generally fail to close up on cyclic (closed) curves — [Hanson, SIGGRAPH 2005 quaternion course](https://www.cs.indiana.edu/ftp/hanson/Siggraph05QuatCourse/quat-fields.pdf); [Hanson TR518](https://legacy.cs.indiana.edu/ftp/techreports/TR518.pdf)
- Double reflection method (Wang, Jüttler, Zheng, Liu, ACM TOG 27(1), 2008): computes each RMF frame from the previous one with two reflections. It has fourth-order global error, versus second-order for Klok's projection and Bloomenthal's rotation methods, at about the same per-frame cost. It is simpler and faster than RK4 integration of the RMF ODE at the same accuracy — [HKU PDF](https://i.cs.hku.hk/GraphicsGroup/publications/pdf/Computation%20of%20rotation%20minimizing%20frames.pdf); [Microsoft Research page](https://www.microsoft.com/en-us/research/?p=344486)
- RMF applications include sweep surfaces, animation and camera paths, streamline visualization, and CAD toolpaths — [Wang et al. 2008](https://www.microsoft.com/en-us/research/?p=344486)
- Wolfram Demonstrations has a "Frenet Frame" demo showing the moving frame and osculating planes, and GeoGebra has community applets for the "TNB frame with osculating circle" — [Wolfram Demonstrations: Frenet Frame](https://demonstrations.wolfram.com/FrenetFrame/); [GeoGebra TNB applet](https://mat.geogebra.org/m/atzkvupe)
- Construct3D (an AR dynamic-geometry tool) added Frenet frames and the centers and circles of curvature, plus higher-order contact visualizations, Meusnier's sphere, and Dupin's indicatrix — [Dynamic Differential Geometry in Education (ResearchGate)](https://www.researchgate.net/publication/228772248_Dynamic_Differential_Geometry_in_Education)

### Inferences
Standard results (do Carmo ch. 1; Pressley ch. 2), for an arbitrary regular parametrization r(t):
- **Velocity/acceleration:** v = r′, a = r″, speed |r′|. Arc length s(t) = ∫|r′|dt. Compute it with cumulative composite Simpson or Gauss–Legendre on the sample grid (O(n)). Arc-length reparametrization is the inverse s ↦ t, by monotone interpolation of the cumulative table or by Newton steps (ds/dt = |r′|).
- **Frenet frame (any parametrization):** T = r′/|r′|, B = (r′×r″)/|r′×r″|, N = B×T.
- **Curvature:** κ = |r′×r″|/|r′|³. **Torsion:** τ = det(r′,r″,r‴)/|r′×r″|².
- **Tangential and normal acceleration:** a_T = (r′·r″)/|r′|, a_N = κ|r′|² = |r′×r″|/|r′|. Showing a = a_T T + a_N N is a classic calculus-III visualization.
- **Osculating circle:** radius ρ = 1/κ, center c = r + ρN, in the plane spanned by T and N (the osculating plane, normal B). The normal plane is spanned by N and B, the rectifying plane by T and B.
- **Osculating sphere:** center = r + ρN + (ρ′/τ)B with ρ′ = dρ/ds, radius √(ρ² + (ρ′/τ)²). It is undefined when τ = 0.
- **Darboux vector:** ω = τT + κB. It is the instantaneous rotation axis of the Frenet frame (T′ = ω×T, etc., with s-derivatives), |ω| = √(κ²+τ²). Worth drawing as an arrow at the point.
- **Evolute:** the locus of centers of curvature, r + (1/κ)N. **Involute:** r − s(t)·T (string unwinding), relative to a start point. **Tangent indicatrix (tantrix):** T(t) traced on the unit sphere. Normal and binormal indicatrices are analogous. By Fenchel's theorem the total curvature of a closed curve is ≥ 2π.
- **Curvature comb:** segments from r(t) along −N (or along the 2D normal in the plane) with length proportional to κ, scaled by a user factor. It is the standard CAD fairness display.
- **Special curves to include as presets:** circular helix (constant κ = a/(a²+b²), τ = b/(a²+b²)); general helices (κ/τ constant, Lancret's theorem); Bertrand curves (a linear relation aκ + bτ = c); Viviani's curve; the trefoil knot; the twisted cubic (t, t², t³), which has varying κ and τ; and an inflection example (t, t³, 0) or (t, t³, t⁴), where κ = 0 at t = 0 and N flips. Note that "polar curves in 3D" (spherical coordinates r(θ,φ(θ))) are a parametrization convenience, not a separate DG concept.
- **Failure points and how to handle them:**
  - When |r′| ≈ 0 (singular parametrization, a cusp), T is undefined. Detect |r′| < ε·scale and show "tekil nokta".
  - When |r′×r″| ≈ 0 (κ = 0, an inflection or straight segment), N and B are undefined and τ is 0/0. Use the threshold relative test |r′×r″| < ε·|r′|·|r″| (ε ~ 1e-6 with exact derivatives, ~1e-3 with finite differences). In that case: (1) hide N/B and the osculating circle (infinite radius) and show κ = 0; (2) for continuity, offer a Bishop/RMF frame mode.
  - At planar inflections the Frenet N jumps by π. Students should see this, so the app should explain it rather than silently "fix" it.
- **RMF algorithm (double reflection, per step i→i+1):** v1 = x_{i+1} − x_i, c1 = v1·v1, r_L = r_i − (2/c1)(v1·r_i)v1, t_L = t_i − (2/c1)(v1·t_i)v1, v2 = t_{i+1} − t_L, c2 = v2·v2, r_{i+1} = r_L − (2/c2)(v2·r_L)v2, s_{i+1} = t_{i+1} × r_{i+1}. This is O(n) over the samples. It is reproduced from memory of Wang et al. 2008, so verify against the PDF. For closed curves, distribute the leftover angle (holonomy) linearly along the arc length so the frame closes. That leftover angle is itself a nice teaching visual (writhe/twist).
- **Numerical differentiation choices for r(t) (TypeScript):**
  1. **Symbolic with math.js `derivative`:** exact. Derive r′, r″, r‴ once when the expression changes, then `compile()` and evaluate per sample. Cost: expression swell for r‴ of nested expressions. Unsupported functions or piecewise expressions may throw, so wrap in try/catch and fall back.
  2. **Forward-mode AD with dual numbers / truncated Taylor jets:** evaluate the expression tree on jets of order 3 (value, d1, d2, d3) by implementing jet arithmetic for + − × ÷, pow, sin, cos, exp, log, sqrt and so on. This gives exact derivatives at about 3–10× the cost of one evaluation, with no expression swell, and works for any expression math.js can parse (walk the AST). For surfaces you need 2-variable jets up to order 2 (f, f_u, f_v, f_uu, f_uv, f_vv), plus order 3 for Christoffel derivatives if needed.
  3. **Finite differences:** central difference with step h ≈ ε^{1/3}·max(1,|t|) for the first derivative (ε ≈ 2.2e-16, so h ≈ 6e-6), and h ≈ ε^{1/4} for the second derivative. The third derivative (needed for τ) loses about 3/4 of the significant digits, so τ from FD is noisy. Prefer 5-point stencils or Richardson extrapolation, or use complex-step for the first derivative only.
  - Recommendation: symbolic (math.js) first, AD jets as the robust generic path, FD only as a last resort, with the method shown in the UI.

### Gaps
- I could not open the full Wang et al. PDF or Bishop's 1975 paper, so the double-reflection pseudocode above is from memory and should be verified.
- I could not confirm whether math.js `derivative` supports every function Grafik 3D allows. Its documentation page does not list supported functions or error cases — [math.js derivative docs](https://mathjs.org/docs/reference/functions/derivative.html)
- I found no source on how CalcPlot3D computes κ (symbolic or numeric).

---

## (b) Surfaces: fundamental forms, curvatures (explicit/parametric/implicit), and catalogue

### Takeaway
Every surface type reduces to one pipeline: compute the normal and the shape operator at a point, then take its eigen-decomposition to get κ1, κ2, the principal directions, K, and H. For parametric surfaces use the first and second fundamental forms. For implicit surfaces use the closed forms built from the gradient and Hessian (Goldman 2005): K is the bordered-Hessian determinant, 2H = div(∇F/|∇F|), and the shape operator is (I−nnᵀ)H_F/|∇F|. Explicit z = f(x,y) is a special case of either.

### Cited Findings
- Implicit-surface Gaussian curvature (Goldman 2005, as reproduced in Novello et al.): K = −(1/|∇f|⁴)·det[[Hf, ∇f],[∇fᵀ, 0]] — [Exploring Differential Geometry in Neural Implicits, arXiv 2201.09263](https://ar5iv.labs.arxiv.org/html/2201.09263); original: [Goldman, "Curvature formulas for implicit curves and surfaces", CAGD 22 (2005)](https://www.cgeo.uliege.be/CAO/Goldman_Curvature_formulas_implicit.pdf)
- Implicit mean curvature: 2H = div(∇f/|∇f|). Normal N = ∇f/|∇f|, shape operator dN = (I − NNᵀ)Hf/|∇f|, which is symmetric on the tangent plane. Its eigenvectors in the tangent plane are the principal directions, with dN(e_i) = −κ_i e_i — [arXiv 2201.09263](https://ar5iv.labs.arxiv.org/html/2201.09263)
- The sign and normalization conventions for implicit curvature formulas differ between sources (Goldman vs. Pintea 2001 bordered-determinant form), so they must be checked — [Pintea 2001](https://cs.ubbcluj.ro/journal/studia-mathematica/archive/2001-3/pintea.pdf); [Goldman 2005](https://www.cgeo.uliege.be/CAO/Goldman_Curvature_formulas_implicit.pdf)
- Goldman's paper also gives closed-form curvature formulas for implicit plane curves and for space curves defined as the intersection of two implicit surfaces — [Goldman 2005 (search abstract)](https://www.cgeo.uliege.be/CAO/Goldman_Curvature_formulas_implicit.pdf)
- Wolfram Demonstration "Gauss Map and Curvature" (Rogers 2011) shows a small loop on the surface mapped by the Gauss map to the sphere. As the loop shrinks, the area ratio tends to K, and the orientation of the image loop gives the sign of K (a monkey saddle winds twice) — [Wolfram Demonstrations](https://demonstrations.wolfram.com/GaussMapAndCurvature/)
- "Exploring Surface Curvature and Differentials" demonstration: the eigenvalues of the differential of the unit normal are the negated principal curvatures, the eigenvectors are the principal directions, and it draws lines of curvature — [Wolfram Demonstrations](https://demonstrations.wolfram.com/ExploringSurfaceCurvatureAndDifferentials/)
- "Normal Sections and Gauss Map for the Hyperbolic Paraboloid": the Gauss-map image of a normal section through the origin is a great-circle arc — [Wolfram Demonstrations](https://demonstrations.wolfram.com/NormalSectionsAndGaussMapForTheHyperbolicParaboloid/)
- TU Berlin Surface Explorer shows Gaussian and mean curvature graphs, a draggable tangent plane, and the second-order approximation (osculating paraboloid). The K-surface labs show the Gauss map as balls on a sphere connected by rubber bands — [TU Berlin Virtual Math Labs](https://www3.math.tu-berlin.de/geometrie/lab/curvesnsurfaces.shtml)
- 3D-XplorMath's Surface Gallery groups surfaces by curvature class (pseudospherical K = −1, spherical K = 1, CMC H = 1), along with non-orientable surfaces, quadrics, tori, and implicit algebraic surfaces. Each exhibit has its own documentation — [3DXM Surface Gallery](https://VirtualMathMuseum.org/Surface/gallery_o.html); [Imaginary: 3D-XplorMath](https://www.imaginary.org/node/52)
- Discrete Gaussian curvature on a mesh is the angle defect 2π − Σθ at each vertex. The total equals 2πχ (discrete Gauss–Bonnet), with χ = V − E + F — [Crane DDG lecture: Discrete Curvature II](https://brickisland.net/DDGSpring2021/wp-content/uploads/2019/03/DDG_458_SP20_Lecture17_DiscreteCurvatureII.pdf); [Crane DDG Discrete Curvature I](https://brickisland.net/DDGSpring2020/wp-content/uploads/2019/03/DDG_458_SP19_Lecture15_DiscreteCurvatureI-1.pdf)

### Inferences
Standard results (do Carmo ch. 2–3):
- **Parametric x(u,v):** n = (x_u×x_v)/|x_u×x_v|. First form: E = x_u·x_u, F = x_u·x_v, G = x_v·x_v. Second form: L = x_uu·n, M = x_uv·n, N = x_vv·n.
  - K = (LN − M²)/(EG − F²); H = (EN − 2FM + GL)/(2(EG − F²)).
  - κ1,2 = H ± √(H² − K), clamping H² − K ≥ 0.
  - Shape operator matrix in the (x_u, x_v) basis: S = I⁻¹·II = [[E,F],[F,G]]⁻¹[[L,M],[M,N]]. The principal directions are its eigenvectors (a,b), mapped to 3D as a·x_u + b·x_v.
  - Needs first and second partials: 2D AD jets of order 2, or symbolic derivatives.
- **Explicit z = f(x,y):** with p = f_x, q = f_y, r = f_xx, s = f_xy, t = f_yy: K = (rt − s²)/(1+p²+q²)²; H = ((1+q²)r − 2pqs + (1+p²)t)/(2(1+p²+q²)^{3/2}).
- **Implicit F = 0:** use the Goldman formulas above. In practice the most robust route is to build P = I − nnᵀ and S = P·H_F·P/|∇F|, then take an eigen-decomposition of the symmetric 3×3 matrix (analytic or Jacobi). It yields eigenvalue 0 along n and the two principal curvatures with tangent eigenvectors. A sign convention (κ positive when the surface bends away from n, or toward it) must be fixed and documented.
  - Coloring a marching-cubes mesh then needs only ∇F and H_F at each vertex, evaluated by AD or symbolically. Note that vertex positions from marching cubes lie only approximately on F = 0. One Newton projection step, x ← x − F∇F/|∇F|², improves accuracy.
- **Normal curvature and Euler's theorem:** κ_n(θ) = κ1 cos²θ + κ2 sin²θ, with θ measured from e1. Visualization: a direction dial in the tangent plane, the normal section curve (the plane spanned by n and the direction, intersected with the surface), and a live κ_n readout. Meusnier's theorem: κ_n = κ cos φ for an oblique section.
- **Dupin indicatrix:** κ1x² + κ2y² = ±1 drawn in the tangent plane. It is an ellipse (K > 0), a hyperbola pair (K < 0), or parallel lines (K = 0, parabolic). It approximates the curve where a plane parallel to the tangent plane, at height ε, cuts the surface.
- **Asymptotic directions:** where κ_n = 0, i.e. tan²θ = −κ1/κ2, which needs K ≤ 0. Asymptotic curves integrate those directions.
- **Umbilics:** κ1 = κ2 (H² − K ≈ 0). There principal directions are undefined, so detect |κ1 − κ2| < ε·max(|κ|,1) and mark them (for example on an ellipsoid with distinct axes, which has 4 umbilics).
- **Lines of curvature:** integrate the principal-direction field (a line field, so direction signs must be kept consistent: flip e if e·e_prev < 0) with RK4 in (u,v), stopping near umbilics. Cost is O(steps) per line.
- **Coloring by K or H:** use a diverging colormap centered at 0 (K > 0 elliptic, K < 0 hyperbolic, K = 0 parabolic). Because K has unbounded range, clamp at percentiles or use sign(K)·log(1+|K|/K0). Optional parabolic-line contour where K = 0.
- **Gauss map:** draw n(u,v) as a second linked view on the unit sphere, with the same mesh topology and colored identically. Brushing a region on the surface highlights its image, which demonstrates K = lim area(N(R))/area(R).
- **Theorema Egregium demos:** isometric bending of catenoid ↔ helicoid via the associate family x_θ = cos θ·x_catenoid + sin θ·x_helicoid (standard). K stays identical point by point while the embedding changes, so it is a slider demo. Also a flat sheet rolled into a cylinder (K = 0 both ways).
- **Gauss–Bonnet:** ∫∫K dA + ∫κ_g ds + Σ exterior angles = 2πχ. Demos: total K of a torus = 0 (colored + and − regions cancel), a sphere = 4π, a geodesic triangle (angle sum − π = ∫∫K dA). Numerically: ∫∫K √(EG−F²) du dv by quadrature, or Σ angle defects on the mesh.
- **Minimal surfaces (H = 0) presets** (standard parametrizations): catenoid (cosh v cos u, cosh v sin u, v); helicoid (v cos u, v sin u, u); Enneper (u − u³/3 + uv², v − v³/3 + vu², u² − v²); Scherk's first surface z = ln(cos y / cos x) (explicit, on cells where cos x · cos y > 0). The UI can verify H ≈ 0 numerically, which is a nice "check".
- **Surfaces of revolution** (f(v)cos u, f(v)sin u, g(v)): meridians and parallels are lines of curvature. Presets: pseudosphere (K = −1), torus.
- **Ruled surfaces** x = α(u) + v·w(u): K = −(det(α′,w,w′))²/(EG−F²)² ≤ 0, with the striction curve. A surface is developable iff det(α′,w,w′) = 0 (cylinders, cones, tangent developables), so K ≡ 0.

### Gaps
- I could not extract the text of Goldman's PDF (compressed binary), so the expanded adjugate form of H and the space-curve torsion formula were not verified. The bordered-determinant K and div-form H were verified through arXiv 2201.09263.
- I found no source benchmarking eigen-decomposition stability near umbilics, so treat this as an engineering judgment.

---

## (c) Geodesics, parallel transport, holonomy

### Takeaway
On parametric surfaces (Grafik 3D's main case), shoot geodesics by integrating the geodesic ODE with Christoffel symbols using RK4 or an adaptive RK45 in (u,v). Point-to-point geodesics come from shooting plus Newton on the initial direction. For implicit surfaces, integrate in 3D with projection onto F = 0. On meshes, the state of the art is the heat method (Crane 2013/2017), MMP/exact methods, and FlipOut (Sharp & Crane 2020); all are heavier but feasible in-browser for meshes with tens of thousands of faces.

### Cited Findings
- Heat method (Crane, Weischedel, Wardetzky): "Geodesics in Heat", ACM TOG 32(5), Oct 2013, plus a Communications of the ACM research highlight, vol. 60 no. 11, Nov 2017. It splits the problem into a short-time heat flow (giving the direction distance grows), normalization, and a Poisson solve. Both are standard sparse linear elliptic problems that can be prefactored, and updates are an order of magnitude faster than previous methods at comparable accuracy — [arXiv 1204.6216](https://arxiv.org/pdf/1204.6216); [CACM version PDF](https://ddg.math.uni-goettingen.de/pub/heat-method-ACM.pdf)
- CGAL's article describes the heat method as a 2017 SIGGRAPH paper, which conflicts with the 2013 TOG record. CGAL appears to be wrong — [CGAL: The Heat Method](https://www.cgal.org/2019/01/23/Heat_Method/); contradicted by [CMU RI record](https://ri.cmu.edu/publications/geodesics-in-heat-a-new-approach-to-computing-distance-based-on-heat-flow)
- Vector Heat Method (Sharp, Soliman, Crane 2018): parallel transport via short-time heat flow with the connection Laplacian, using three prefactored Poisson-like linear systems. It is implemented in geometry-central (`VectorHeatSolver`), with polygon-mesh and point-cloud variants. Transport is along shortest geodesics, and the output is slightly smoothed — [arXiv 1805.09170](https://arxiv.org/pdf/1805.09170); [geometry-central: vector heat method](https://geometry-central.net/surface/algorithms/vector_heat_method/)
- FlipOut (Sharp & Crane, "You Can Find Geodesic Paths in Triangle Meshes by Just Flipping Edges", ACM TOG Dec 2020 / SIGGRAPH Asia 2020): it straightens an edge path into a locally shortest geodesic by intrinsic edge flips. It is guaranteed to terminate, runs in milliseconds even on million-triangle meshes, supports loops, networks, and geodesic Bézier curves, and has a reference implementation in geometry-central — [geometry-central: Flip Geodesics](https://geometry-central.net/surface/algorithms/flip_geodesics); [SIGGRAPH history](https://history.siggraph.org/?p=213921)
- Exact geodesics: MMP (Mitchell, Mount, Papadimitriou 1987) has worst case O(n² log n). Surazhsky et al. (SIGGRAPH 2005) showed it is sub-quadratic in practice (exact distances from one source on a 400K-triangle mesh in about a minute) and added a bounded-error approximate variant by window merging. Xu et al. (TVCG 2015) report another 3–10× speedup — [Surazhsky et al. project page](https://hhoppe.com/proj/geodesics/); [TVCG 2015](https://cg.cs.tsinghua.edu.cn/papers/TVCG-2015-Geodesic.pdf)
- TU Berlin offers dedicated labs for "Geodesics on Parametric Surfaces", "Geodesics on Spheres of Revolution", and "Geodesics on Tori of Revolution", which shows the established teaching emphasis on surfaces of revolution (Clairaut) — [TU Berlin Virtual Math Labs](https://www3.math.tu-berlin.de/geometrie/lab/curvesnsurfaces.shtml)
- I found no Wolfram Demonstration tied to geodesics in this search; the Gauss-map demos were found instead — [Wolfram search results: Gauss Map and Curvature](https://demonstrations.wolfram.com/GaussMapAndCurvature/)

### Inferences
Standard results (do Carmo §4-4 to 4-7):
- **Christoffel symbols** from E, F, G and their partials (E_u, E_v, F_u, F_v, G_u, G_v), with W = EG − F²:
  - Γ¹₁₁ = (G E_u − 2F F_u + F E_v)/(2W), Γ²₁₁ = (2E F_u − E E_v − F E_u)/(2W)
  - Γ¹₁₂ = (G E_v − F G_u)/(2W), Γ²₁₂ = (E G_u − F E_v)/(2W)
  - Γ¹₂₂ = (2G F_v − G G_u − F G_v)/(2W), Γ²₂₂ = (E G_v − 2F F_v + F G_u)/(2W)
  - Verify the indices against do Carmo before implementing.
  - E_u etc. need the second derivatives of x. A simpler equivalent: Γᵏᵢⱼ comes from solving the 2×2 system [x_u x_v]ᵀ[x_u x_v]·Γ_ij = [x_u x_v]ᵀ x_ij, i.e. projecting x_ij onto the tangent plane. That needs only x_u, x_v, x_uu, x_uv, x_vv (order-2 jets), the same data as the curvature computation.
- **Geodesic ODE:** u″ + Γ¹₁₁u′² + 2Γ¹₁₂u′v′ + Γ¹₂₂v′² = 0, and the same with superscript 2. As a first-order system the state is (u, v, u′, v′), integrated with RK4 at a fixed step or RK45 (Dormand–Prince) with tolerance about 1e-8. Monitor the conserved speed² = Eu′² + 2Fu′v′ + Gv′² as a drift check and display it. Cost is O(steps × 4 evaluations of second-order jets).
  - Handle domain boundaries and periodic u (wrap) and coordinate singularities (sphere poles where W → 0): stop or switch charts.
- **3D/embedded alternative**, which avoids Christoffel symbols and works for implicit surfaces: integrate x″ = −(x′ᵀ H_F x′/|∇F|²)∇F, i.e. acceleration purely normal. Project back onto F = 0 after each step (a Newton step along ∇F) and re-project the velocity to the tangent plane. For parametric surfaces one can likewise solve for (u″, v″) from x_u u″ + x_v v″ + (x_uu u′² + 2x_uv u′v′ + x_vv v′²) ⊥ tangent plane, which is equivalent.
- **Geodesic between two points (BVP):** shooting. Unknown initial angle θ (and length L): integrate to arc length L, then solve for (θ, L) by Newton or Levenberg–Marquardt on the endpoint mismatch in (u,v), using finite-difference Jacobians. Initialize from a mesh geodesic (Dijkstra on the sampling grid) or the straight line in (u,v). Multiple solutions exist (sphere antipodes, torus), which is pedagogically valuable: show "a geodesic" vs "the shortest". Alternative: discretize the path into n points and minimize energy Σ|x_{i+1}−x_i|² with endpoints fixed (gradient descent or Newton, a tridiagonal-ish solve), with O(n) cost per iteration.
- **Geodesic circles and polar coordinates (exponential map):** shoot K rays (e.g. 64) for parameter lengths r at angles θ_k from a point p and connect equal-r endpoints. This gives geodesic circles. Their circumference C(r) = 2πr − (π/3)K(p)r³ + O(r⁴) (Bertrand–Diguet–Puiseux, a standard result) lets you demonstrate K numerically. Ray crossings show the cut locus and conjugate points (on a sphere, all rays meet at the antipode).
- **Clairaut's relation** on a surface of revolution: r·cos ψ = const, where r is the distance to the axis and ψ the angle with the parallel. Display r cos ψ along the geodesic as a "conserved quantity" readout. It shows why geodesics bounce between parallels.
- **Parallel transport along a curve on a surface:** solve DV/dt = 0, i.e. V′ + Γ(c′, V) = 0 in coordinates, or in 3D V′ = −(V·n′)n, i.e. V_{k+1} = project(V_k onto the new tangent plane) renormalized (first-order) or a rotation-minimizing step (the double-reflection idea applies). **Holonomy demo:** transport a vector around a closed loop (a latitude circle on a sphere, or a geodesic triangle). The rotation angle equals ∫∫K dA enclosed (Gauss–Bonnet), e.g. 2π(1 − cos φ0) for latitude φ0 on the unit sphere. Show the vector trail and the final-vs-initial angle numerically.
- **Mesh methods in browser:** the heat method needs a cotan Laplacian plus a sparse Cholesky. In JS, options are a sparse LDLᵀ in TypeScript, or Eigen compiled to WASM (geometry-central has been compiled to WASM by community projects, which is unverified). For meshes of about 10–50K vertices, a one-time factorization (~0.1–1 s) and then per-source solves of a few ms are plausible. This is an estimate, not a benchmark. For Grafik 3D's analytic surfaces, ODE shooting is simpler and more accurate. Mesh methods are only needed for "distance field from a point" coloring (heat method) or for arbitrary imported meshes.

### Gaps
- I found no maintained npm/WASM package of geometry-central or the heat method in this search. Whether one exists in 2026 should be checked separately.
- I found no browser benchmarks of heat method or MMP performance.

---

## (d) Existing tools and textbooks: how they present DG (as of 2026)

### Takeaway
Existing tools fall into four groups:
1. Calculus-level web tools (CalcPlot3D, GeoGebra applets) cover the curve frame, osculating circle, and tangent plane.
2. Classic DG explorers (3D-XplorMath, TU Berlin Virtual Math Labs, Wolfram Demonstrations) cover curvature graphs, the Gauss map, geodesics, and special-surface galleries, but they are fragmented, many are Java/CDF-era, and only one concept appears per applet.
3. Research libraries (geometry-central/Polyscope, CGAL) do discrete DG on meshes.
4. Textbook companions (Gray–Abbena–Salamon Mathematica, Palais's 3DXM).

No single modern browser tool combines all of these, which is Grafik 3D's opening.

### Cited Findings
- CalcPlot3D (Seeburger, NSF-funded, now hosted on LibreTexts c3d) has the full calculus-III curve toolkit listed in (a), with free rotation of surfaces — [CalcPlot3D Help](https://c3d.libretexts.org/CalcPlot3D/CalcPlot3D-Help/section-space-curves.html); [Seeburger JMM abstract](https://jointmathematicsmeetings.org/meetings/national/jmm-archive/1056-k1-907.pdf)
- 3D-XplorMath (Palais, Karcher, and the 3DFS consortium) organizes "galleries" of curves and surfaces, each with documentation suggesting explorations. The surface gallery covers K = ±1 and CMC surfaces, quadrics, tori, and implicit algebraic surfaces. The companion text is Palais's *A Modern Course on Curves and Surfaces* (2003) — [3DXM Surface Gallery](https://www.math.uci.edu/%7Evmm/Surface/gallery_o.html); [Imaginary](https://www.imaginary.org/node/52); [Palais site](https://www.math.uci.edu/~palais/)
- TU Berlin Virtual Math Labs: the curve explorers (evolutes, κ/τ graphs, Frenet animation, curves defined from k(t)), the Surface Explorer (K/H graphs, draggable tangent plane, second-order approximation), geodesic labs, and the K-surface labs with Gauss-map visualization — [TU Berlin](https://www3.math.tu-berlin.de/geometrie/lab/curvesnsurfaces.shtml)
- Wolfram Demonstrations DG items include Frenet Frame, Gauss Map and Curvature, Exploring Surface Curvature and Differentials (principal directions and lines of curvature), and Normal Sections and Gauss Map for the Hyperbolic Paraboloid. A 2005 Mathematica package "GaussMap" computes tangent and normal fields and the Gauss map for implicit and parametric surfaces — [Frenet Frame](https://demonstrations.wolfram.com/FrenetFrame/); [Gauss Map and Curvature](https://demonstrations.wolfram.com/GaussMapAndCurvature/); [Exploring Surface Curvature](https://demonstrations.wolfram.com/ExploringSurfaceCurvatureAndDifferentials/); [Wolfram Library Archive](https://library.wolfram.com/infocenter/Articles/5917/)
- Construct3D (AR dynamic geometry) adds Frenet frames, curvature circles, Meusnier's sphere, and Dupin's indicatrix for teaching — [ResearchGate](https://www.researchgate.net/publication/228772248_Dynamic_Differential_Geometry_in_Education)
- Recent open-source web explorers exist on GitHub, for example "curvature-lab", a WebGL explorer of Gaussian, mean, and principal curvature on parametric surfaces, and pdelfino/differential-geometry, coursework using GeoGebra and Desmos — [curvature-lab](https://github.com/Omar-Sabouni/curvature-lab); [pdelfino/differential-geometry](https://github.com/pdelfino/differential-geometry)
- Keenan Crane's CMU 15-458/858 Discrete Differential Geometry course is generally offered once a year and covers curvature, discrete exterior calculus, discrete Stokes, and conformal maps. Its slides teach discrete curvature through integral viewpoints and angle defect. Reference implementations are in geometry-central (heat method, vector heat, flip geodesics) — [CMU course page](https://www.csd.cs.cmu.edu/15458-discrete-differential-geometry); [DDG slides](https://brickisland.net/DDGSpring2020/wp-content/uploads/2019/03/DDG_458_SP19_Lecture15_DiscreteCurvatureI-1.pdf); [geometry-central](https://geometry-central.net/surface/algorithms/flip_geodesics)
- Kawski and Binder (ATCM 2023) use SageMath/Binder notebooks and Python animations of curve-shortening and Ricci flows, encouraging experiments with initial shapes. This points to a possible "curvature flow" extension — [ATCM 2023 PDF](https://atcm.mathandtech.org/EP2023/invited/22104.pdf)
- A 2026 Purdue preprint (Sunkula & Chen, arXiv 2608.28601, June 2026) builds WCAG 2.2 AA interactive multivariable visualizations with generative AI: tangent plane, gradient, directional derivative, and triple-integral slicing. It covers no curves or curvature topics. Every first-pass tool had at least one mathematical error caught by checking against closed forms, which supports building in numerical self-checks — [arXiv 2608.28601](https://arxiv.org/html/2608.28601)

### Inferences
- Textbook presentation patterns (standard; do Carmo / Pressley / O'Neill / Gray–Abbena–Salamon): curves come first (κ, τ, Frenet–Serret, fundamental theorem: κ(s), τ(s) determine the curve up to rigid motion). This suggests a feature where the user enters κ(s), τ(s) and the app integrates the Frenet–Serret ODE (RK4, O(n)) to reconstruct the curve. TU Berlin already does the planar version from k(t). Surfaces then follow the order fundamental forms → Gauss map/shape operator → K, H → Theorema Egregium → geodesics → Gauss–Bonnet. Gray et al. famously pair every concept with a Mathematica plot, and the Grafik 3D feature order could mirror that chapter sequence.
- Gaps in existing tools that Grafik 3D can fill: (1) implicit-surface curvature (rare in web tools); (2) linked surface ↔ Gauss-map sphere view; (3) RMF/Bishop frames for teaching (absent from calculus tools); (4) geodesic shooting with Clairaut/holonomy readouts in one app; (5) shareable URLs (Grafik 3D already has URL sharing).

### Gaps
- I could not verify the 2026 state of GeoGebra 3D's built-in DG commands (e.g. whether `Curvature`, `OsculatingCircle`, and `CurvatureVector` support 3D curves), because no fetch was made. These are known GeoGebra commands, but 3D support should be checked.
- I did not retrieve the contents of the Gray–Abbena–Salamon book or its notebook availability.
- I could not confirm whether CalcPlot3D added surface curvature features after its help page was written.
- I found no 2024–2026 dedicated web DG tool with broad coverage, though absence of evidence is not proof.

---

## (e) Pedagogical evidence

### Takeaway
Direct, rigorous evidence specific to visualization in differential geometry is thin. Most published work describes tools rather than measuring learning. The adjacent multivariable-calculus literature supports: (1) dynamic over static visualizations (quasi-experimental, n = 81); (2) coordinating algebraic/numeric and geometric representations (APOS work); (3) guided rather than free exploration (small qualitative GeoGebra studies). Design implications: show numeric values (κ, τ, K, H, E, F, G) next to the 3D view, use linked views (surface ↔ Gauss map, curve ↔ κ(t)/τ(t) graph), draggable points, and progressive disclosure.

### Cited Findings
- A quasi-experimental study found the Maple dynamic-visualization group significantly outperformed the static-visualization group (81 students, single-variable calculus) — [CORE: Understanding Calculus Through Maple-Based Dynamic Visualization Tools](https://core.ac.uk/works/96631448)
- An APOS study (Educational Studies in Mathematics, 2009, 9 students interviewed) linked students' understanding of two-variable function graphs to their schema for 3D space and their flexibility across representations — [Springer ESM 2009](https://link.springer.com/article/10.1007/s10649-009-9201-5)
- In a GeoGebra-assisted teaching experiment (8 second-year students, West Java), students could compute partial derivatives but struggled to interpret the gradient and tangent plane conceptually. Guided GeoGebra use shifted them toward a structural understanding — [Jurnal Koordinat](https://jurnalkoordinat.org/index.php/koordinat/article/view/181)
- Engineering students often find differential geometry difficult. A Mathcad e-book approach let students modify parameters and see results immediately — [Differential Geometry of Surfaces with Mathcad (ResearchGate)](https://www.researchgate.net/publication/235992279_Differential_Geometry_of_Surfaces_with_Mathcad_A_Virtual_Learning_Approach)
- The design principles cited by the 2026 Purdue workflow: Duval's coordination of symbolic, graphical, numerical, and verbal registers; Martínez-Planell & Trigueros on coordinating algebraic and geometric representations; Tall & Vinner's concept image vs. concept definition; progressive disclosure through layer toggles and Basic/Advanced modes; and UDL/WCAG accessibility (keyboard navigation, ARIA live regions for changing values, reduced motion). A student-outcome pilot is planned for 2026–27 but has no results yet — [arXiv 2608.28601](https://arxiv.org/html/2608.28601)
- Other tools with educational intent: VR for partial derivatives, 3D-printed manipulatives for multivariable calculus (NSF), and Berkeley GSI interactive applets — [VR partial derivatives (Academia)](https://www.academia.edu/48806873/Impact_of_Virtual_Reality_on_the_Visualization_of_Partial_Derivatives_in_a_Multivariable_Calculus_Class); [Hands-On Multivariable Calculus (NSF PAR)](https://par.nsf.gov/servlets/purl/10661786); [Berkeley GSI](https://gsi.berkeley.edu/theerakarnt-2014)

### Inferences
- Concrete UI implications for Grafik 3D, inferred from the above:
  - Every overlay should have a numeric readout panel (t, s, κ, τ, |v|, a_T, a_N; at surface points E, F, G, L, M, N, K, H, κ1, κ2), using ARIA live regions with throttled updates.
  - Linked 2D plots: κ(t), τ(t) graphs with a cursor synced to the 3D point; the Gauss-map sphere synced to the surface.
  - Dragging: a point dragged directly on the surface (raycast to the mesh, then refine (u,v) with Newton on the parametric surface, or project onto F = 0 for implicit surfaces), not just sliders.
  - Progressive disclosure: Basic (calc III: v, a, T/N/B, osculating circle, tangent plane) vs Advanced (RMF, Darboux, osculating sphere, Dupin, Gauss map, geodesics, holonomy).
  - Self-checks: for example "H ≈ 0 on a minimal surface", "Gauss–Bonnet total = 4π" and so on, built in as numeric assertions, since even expert-generated tools contain math errors.

### Gaps
- I found no PRIMUS, IJMEST, or ZDM article measuring learning gains from visualization specifically for curvature, Frenet frames, or geodesics. This should be searched directly in those journals or ERIC.
- I found no controlled study comparing slider-only vs drag-on-surface interaction for DG concepts.
- I could not access the Construct3D paper's evaluation section (ResearchGate returned 403).

---

## Appendix-style feature priority and complexity (inferences, no external citation)

Per-frame cost assumes a curve with n ≈ 500–2000 samples and a surface grid of 100×100–200×200, using order-2/3 AD jets.

| Feature | Method | Cost | Priority |
|---|---|---|---|
| Point slider, v, a, T/N/B, κ, τ, osculating circle/plane, animation | Symbolic/AD at a single t | O(1) per frame | P0 (calc-III table stakes) |
| a_T / a_N decomposition, κ(t)/τ(t) linked graphs, arc length, s-parametrized animation | Quadrature + inverse table | O(n) | P0 |
| Frenet failure handling + RMF (double reflection) mode, tube/ribbon rendering | O(n) | O(n) | P1 |
| Evolute, tantrix on sphere, curvature comb, osculating sphere, Darboux vector | O(n) | O(n) | P1 |
| Curve from κ(s), τ(s) (Frenet–Serret ODE, RK4) | O(n) | O(n) | P2 |
| Tangent plane + normal at a (dragged) point; K/H/κ1,κ2 readout | 2D jets order 2 | O(1) | P0 |
| Color by K, H, κ1, κ2 (parametric, explicit, implicit) | Per-vertex jets + 2×2 or 3×3 eigen | O(V) ≈ 10–40K evals; do it in a worker | P0/P1 |
| Principal directions glyphs, umbilic markers, Dupin indicatrix, Euler normal-section dial | Per point | O(1) | P1 |
| Lines of curvature, asymptotic curves | RK4 on a line field | O(steps) each | P2 |
| Gauss map linked sphere view | Reuse normals | O(V) | P1 |
| Geodesic shooting, geodesic circles (exp map), Clairaut readout | RK4/RK45 on (u,v,u′,v′) | O(steps×rays) | P1 |
| Two-point geodesic (shooting + Newton or path-energy minimization) | Iterative | ~10–50 integrations | P2 |
| Parallel transport/holonomy around a loop | ODE along curve | O(steps) | P2 |
| Theorema Egregium catenoid↔helicoid bending, Gauss–Bonnet integrals | Preset + quadrature | O(V) | P2 |
| Mesh geodesic distance (heat method) | Sparse Cholesky (WASM) | One-time factorization + ms solves | P3 |
