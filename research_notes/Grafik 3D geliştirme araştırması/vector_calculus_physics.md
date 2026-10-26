# Vector Calculus & Physics Visualization for Grafik 3D (as of Oct 2026)

Scope note: about 17 search/fetch calls. Cited Findings come from sources I retrieved. Algorithms and formulas under "Inferences" are standard numerical-analysis and scientific-visualization knowledge that I did not re-verify against a source this session; they are marked that way. Some primary PDFs (Scharnowski et al. 2015 EuroVis) returned HTTP 403, so I only have their abstracts.

## Q1. Vector field visualization best practices (glyphs, clutter, streamlines, LIC, field lines, singularities)

### Takeaway
The useful stack is: (1) arrow glyphs on a user-controlled grid, with color for magnitude and length that is normalized or log-compressed, plus slicing; (2) streamlines or field lines with explicit seeding control; (3) animated particle advection. LIC is a GPU fragment-shader add-on suited to 2D slices and surfaces. For E and B field lines, density only means something if seeds are distributed in proportion to flux. That is easy for point charges and hard in general.

### Cited Findings
- Falstad's 3D vector applet (Java, v1.3d, 10/27/16; this is old) offers these display modes: Particles (Vel.), where the field is velocity; Particles (Force), where the field is acceleration; Field Vectors; and "Curl Detectors". A floor color map can show field magnitude, potential, divergence or Curl-z. Floor overlays are grid, equipotentials or streamlines. Sliders control Field Strength, Vector Density and Number of Particles (default 500). There are Reverse and Kick buttons. Users can enter their own field or potential. — [Falstad directions](https://falstad.com/vector/directions.html); [MIT mirror of vector3d directions](https://web.mit.edu/jorloff/www/chaosTalk/falstad/vector3d/directions.html)
- Instructors using Falstad's applet in a calculus lab call "Particles (Vel.)" and "Streamlines" "typically the most useful" display modes. A "Line Density" slider controls the number of streamlines, and equipotential surfaces are available. — [Arizona Vector Fields Lab](https://archive.math.arizona.edu/mlamb/math223/fall2007/Vector_Fields_Lab.pdf); [Falstad vector3d-java](https://falstad.com/vector3d-java/)
- In Falstad's applet, when the field is a gradient, particles "roll downhill" on the potential surface. Non-gradient fields fall back to a 2D grid view. — [Falstad directions](https://falstad.com/vector/directions.html)
- Jobard & Lefer (1997) evenly-spaced streamlines (2D): seed new candidates at distance d_sep from existing streamlines, and stop a streamline at a singularity, the domain boundary, or when it comes within d_test of another streamline. — [Jobard & Lefer PDF (TU Wien)](https://www.cg.tuwien.ac.at/courses/Visualisierung1/2015W/exercises/Streamlines_Jobard&Lefer.pdf); [MATLAB implementation](https://github.com/aristoteleo/evenly_spaced_streamlines)
- Spencer et al. (2008) give an image-based method for evenly-spaced streamlines on 3D surfaces that needs no parameterization. The `evenlyspacedstreamlines` package does the same on triangulated surfaces with a minimum separation r. — [Spencer et al. 2008](https://people.cs.nott.ac.uk/blaramee/research/seeding/spencer08evenly.pdf); [PyPI evenlyspacedstreamlines](https://pypi.org/project/evenlyspacedstreamlines)
- Extending Jobard–Lefer to full 3D volumes is "conceptually straightforward", but in 3D the lines rarely intersect and the result looks disordered. Even spacing in a 3D volume adds less to perception than in 2D. — [3D-TSV, arXiv 2112.09202](https://arxiv.org/pdf/2112.09202)
- Field-line density ∝ field strength is the standard convention for electrostatic and gravitational fields. Scharnowski, Boblest & Ertl (EuroVis short 2015) seed sparse 3D electrostatic field lines by analyzing field-line curvature to find extremal field-strength points between opposite charges. They report that the earlier Handa et al. method (extremal magnitude plus zero curvature) misses seeds when charges sit in tight like-signed clusters. — [EG digital library entry](https://diglib.eg.org/items/76ecb9a9-97f6-42ab-b2e5-f1c48b55f38c)
- For magnetic flux lines, density should map |B|. The traditional approach subdivides a plane and counts lines per sub-cell in proportion to flux, which costs accuracy against efficiency. Zhong, Hu & Zou (2015) adapt the subdivision depending on whether the field varies linearly or nonlinearly. — [Data Science Journal 2015](https://datascience.codata.org/articles/10.5334/dsj-2015-006/)
- LIC (Cabral & Leedom 1993) maps onto GPU fragment shaders. Each pixel traces a short streamline forward and back through a vector-field texture, samples a white-noise texture, and averages with a box kernel. VTK's GPU LIC uses ping-pong buffers. — [VTK LIC2D docs](https://vtk.org/doc/release/5.6/html/a01079.html); [KAUST CS247 assignment](https://bitbucket.org/kaust_cs247/cs247_2021/wiki/CS247_Assignment_6)
- In WebGL, standard LIC can be costly. A 2012 paper uses hierarchical integration to make it interactive in the browser. — [Scitepress 2012](https://www.scitepress.org/Papers/2012/38437/38437.pdf)
- An open-source LIC project in JS, Canvas 2D and WebGL includes vortex and magnetic-dipole demos. — [gitee drcool/LIC](https://gitee.com/drcool/LIC)
- VTK.js has a surface LIC mapper, so LIC on 3D surfaces in the browser has been demonstrated. — [Kitware blog](https://kitware.com/visualize-surface-vector-fields-with-vtk-js)
- PhET Charges and Fields: point charges, an E-field sensor arrow, a tape measure, and a voltmeter that draws equipotential lines. The sensor arrow's color tracks its length. — [UMD problem page](https://www.physics.umd.edu/perg/abp/TPProbs/Problems/E/E59.htm); [lab handout](https://www.cliffsnotes.com/study-notes/16374507)

### Inferences
These are standard techniques, given as recommendations with effort estimates.
- **Glyph scaling modes.** Offer three:
  - (a) Linear: length = k·|F|, with k auto-set so the 95th-percentile magnitude is about 0.9·grid spacing.
  - (b) Normalized: equal length, magnitude shown only by color (viridis/turbo). This is the default near singularities.
  - (c) Log: length ∝ log(1+|F|/F₀).
  - Clamp length to about 0.9·spacing in every mode. Render with three.js `InstancedMesh` (cone + cylinder) and one per-instance matrix and color, so 20³ = 8000 arrows draw in one call.
  - Effort: about 2–3 days.
- **Clutter control in 3D:**
  - (1) Show only one slice plane of arrows (xy/yz/xz plus an offset slider), or a 2D grid on a user-placed plane.
  - (2) Cull glyphs by magnitude threshold, or near singularities (|F| > cap).
  - (3) Jitter grid positions to avoid moiré.
  - (4) Fade glyph opacity with depth.
  - (5) Let the user set density per axis (n = 5–25).
  - Effort: about 2 days.
- **Streamlines vs. tubes vs. surfaces vs. path/streak lines.** Use streamlines (`Line2`/fat lines) by default. Offer streamtubes (`TubeGeometry` along the polyline, radius ∝ 1/√|F| or constant) for depth perception. Stream surfaces (seed a curve and advect a ribbon) are advanced and lower priority. For time-dependent fields F(x,t) (EM waves, moving charges), streamlines ≠ pathlines ≠ streaklines. Expose a "time t" slider and animated particles (pathlines) rather than a static streamline. Effort: streamlines plus tubes about 3–4 days; pathlines about 2 days on top.
- **Seeding UI.** Offer:
  - (1) A seed rake (line segment, N points).
  - (2) A seed plane or disk (grid or random).
  - (3) A seed sphere around a chosen point.
  - (4) Click-to-seed.
  - (5) "Evenly spaced" 3D Jobard–Lefer with a spatial hash grid (cell = d_sep) checked during integration.
- **Physically meaningful field-line density (Faraday convention):**
  - For a set of point charges qᵢ, put Nᵢ = round(N₀·|qᵢ|/q_ref) seeds on a small sphere of radius r₀ around each positive charge (or each charge if the net charge is negative). Distribute them uniformly with a Fibonacci sphere: θ_k = arccos(1−2(k+0.5)/N), φ_k = πk(3−√5). Then integrate along +E or −E.
  - Because flux through each tiny sphere is ∝ q and lines are uniformly spaced there, the line count crossing any surface is ∝ the enclosed flux. This makes Gauss's law visible.
  - For dipoles, bias the distribution by the local E·n on the sphere instead of uniform when r₀ is not tiny.
  - For B fields (no sources), seed on a cross-section surface S: sample S, compute Φ_cell = B·n dA, and place seeds with probability ∝ |Φ_cell| (stratified sampling or Poisson-disk sampling weighted by |B·n|). For a wire loop, seed on the disk spanning the loop.
  - Warn in the UI that 3D line density is only exact relative to the seeding surface. This caveat matches the Bollen finding below that students confuse field-line diagrams with vector plots.
- **Singularities near point charges:**
  - Soften: E = kq·r/(|r|²+ε²)^{3/2}.
  - Terminate integration when |r − rᵢ| < r_stop (the radius of the charge sphere) or when |F| > F_max.
  - Use adaptive step size h ∝ 1/|∇F| or keep arc-length steps small near charges.
  - Mask glyphs inside rᵢ.
  - For streamline termination also check: step count > max, leaving the bounding box, |F| < ε (stagnation point), and loop closure (distance to start < h, important for B-field loops).
- **Equipotential surfaces.** Sample φ on a grid (in a Web Worker) and use marching cubes (three.js has `MarchingCubes`, or a custom isosurface routine). Space levels evenly in φ (V₀ + kΔV) so that surface spacing encodes |E|. Effort is about 2 days if a marching-cubes isosurface already exists for implicit surfaces.
- **LIC.** Do it on a slice plane or a surface as a WebGL2 fragment shader: field texture plus noise texture, about 20–40 steps per direction. Animate by phase-shifting the noise (Oriented LIC). Effort is about 3–5 days. This is a "wow" differentiator with no equivalent in GeoGebra or Desmos (see Q4).

### Gaps
- Full text of Scharnowski et al. 2015 (403), so their exact curvature-based seeding algorithm is not documented here.
- No found user study comparing arrows vs. streamlines vs. LIC for students specifically. Laidlaw et al. 2005 (2D flow-visualization comparison) was not retrieved this session.
- PhET's 2025–26 status (e.g., any 3D E&M sims) was not verified.

## Q2. Divergence and curl intuition visualizations; Helmholtz decomposition

### Takeaway
The best evidence-backed design teaches two visual strategies for divergence: the partial-derivative/component strategy and the flux-balance strategy. Explicit visual cues should show how to scan the plot. Falstad-style "curl detectors" (paddle wheels) and drag-a-box flux/circulation tools are proven interactive patterns.

### Cited Findings
- Falstad implements "Curl Detectors", rotating plus-sign particles that reveal local rotation. Floor color maps show divergence or Curl-z (green CCW, red CW). A mouse tool drags a rectangle to show flux through its boundary (∝ enclosed divergence) or circulation (∝ enclosed curl, Green's theorem). — [Falstad directions](https://falstad.com/vector/directions.html)
- A GeoGebra community applet (robphy) computes divergence as flux/volume and curl as circulation/area over a user-chosen small path. — [GeoGebra robphy applet](https://geogebra.org/m/vkhy5eza)
- A Brown University 3D lab color-codes divergence at each point of the domain. — [Brown lab](https://www.math.brown.edu/tbanchof/howison/ma35labs-static-latest/45p1.html)
- The limit definition div F = lim (flux through box)/volume as the box shrinks is the basis for the "tiny cube" visualization. — [UNL notes](https://www.math.unl.edu/~mbrittenham2//classwk/208f2k/chapter20.html)
- Klein et al. 2018 (PRPER 14, 010116; N=41 physics majors, eye tracking) taught two visual strategies for judging divergence from vector plots. One uses partial derivatives (scan along x for changes in Fx and along y for Fy). The other uses flux (balance inflow vs. outflow across a small box). Accuracy was 64% with one strategy, 74% with both, and 88% when students could choose. — [PRPER open access](https://link.aps.org/doi/10.1103/PhysRevPhysEducRes.14.010116)
- Klein, Viiri & Kuhn (PERC 2018, N=32): students given visual cues about the strategy did better, were more confident, reported lower mental effort, and did better on a curl transfer task. — [JYX record](https://jyx.jyu.fi/handle/123456789/63213); [PERC 2018](https://www.per-central.org/perc/2018/detail.cfm?ID=7200)
- A high-school teacher built a dedicated dynamic curl visualizer because Desmos and CalcPlot3D had no dynamic curl visualization. — [mbwatson/vectorField GitHub](https://github.com/mbwatson/vectorField)

### Inferences
- **"Divergence probe" tool.** The user drags a small sphere or cube (side h) through the field.
  - Color its surface by F·n: red outflow, blue inflow.
  - Show net flux Φ, Φ/V, and symbolic div F at the center, side by side, and show Φ/V → div F as h shrinks via a slider.
  - Include a "component decomposition" toggle showing only the Fx arrows and then only the Fy arrows. This is Klein's partial-derivative strategy as a visual cue.
  - Effort: about 3 days.
- **"Paddle wheel" curl probe.** A 3D paddle wheel with axis n (draggable orientation). Angular velocity ω = ½(curl F)·n. Animate the spin and have the axis auto-align with curl F on request (the maximum-spin direction). Also offer a small circle loop with live circulation ∮F·dr/(πr²) → (curl F)·n. Effort: about 2–3 days.
- **Field-wide maps.** Color a slice plane by div F, by |curl F|, or by one curl component, using a diverging colormap centered at 0. Separately, plot the curl F vector field as its own glyph layer. Compute symbolic derivatives with math.js `derivative()`, with central differences (h ≈ 1e-4·scale) as fallback.
- **Fluid particle animation.** Use the existing particle advection, with particles colored by local div. Optionally deform a small "blob" (a sphere of particles) to show expansion (div) and rotation (curl). Shear can be added later.
- **Helmholtz decomposition** (on a bounded grid, educational):
  - Solve ∇²φ = div F and F_irrot = ∇φ, then F_sol = F − ∇φ. Use FFT-Poisson on a periodic box or Jacobi/multigrid on a 32³ grid in a Worker.
  - Display three panels: F, curl-free part, divergence-free part.
  - Caveat: decomposition on bounded domains is non-unique (it needs boundary conditions plus a harmonic part). Label it as approximate.
  - Effort: about 1 week; lower priority.

### Gaps
- No PER study found that directly tests a 3D paddle-wheel or tiny-cube flux tool. The evidence is from 2D vector plots.

## Q3. Numerical integration (streamlines, line/flux/volume integrals, theorem verification)

### Takeaway
Use RK4 with arc-length-normalized steps for interactive streamlines. Use Dormand–Prince RK45 for adaptive accuracy (charged-particle trajectories, field lines near charges). Use Gauss–Legendre (or adaptive Gauss–Kronrod/Simpson) for line integrals and tensor-product Gauss–Legendre for flux. Display both sides of Stokes/divergence with an error estimate. No source-verified claims were collected here; this section is standard numerical methods.

### Cited Findings
- Falstad already demonstrates the theorem-pairing UX: a dragged-rectangle flux equals enclosed divergence, and circulation equals enclosed curl. — [Falstad directions](https://falstad.com/vector/directions.html)
- CalcPlot3D (Seeburger, LibreTexts) covers vector fields and "Line Integrals for Work" explorations. Its help ToC shows no flux/surface-integral feature, and the manual was last updated June 2022. — [CalcPlot3D Help](https://c3d.libretexts.org/CalcPlot3D/CalcPlot3D-Help/front.html); [MAA listing](https://www.maa.org/node/117533)
- Flux across parametrized surfaces exists as separate GeoGebra applets (Pearson *Interactive Calculus*), not as a core feature. — [GeoGebra flux applet](https://mat.geogebra.org/m/cqnubt9d)

### Inferences
These are standard methods, not source-verified this session.
- **Streamlines.**
  - Normalize direction to integrate in arc length: dx/ds = F/|F|. That gives uniform point spacing and stable termination.
  - RK4 with h = 0.01–0.02 × scene size, both directions from the seed, max 2000 steps.
  - Dormand–Prince 5(4): use the embedded error estimate err = ‖y5 − y4‖, accept if err ≤ tol·(1+‖y‖), and update h ← h·min(5, max(0.2, 0.9·(tol/err)^{1/5})). Use FSAL (7 stages, 6 evaluations per step).
  - Batch all seeds in a Web Worker and transfer Float32Array results.
  - Precompile math.js expressions with `compile()` to JS closures. Or, better, generate a JS function string once for speed, since about 10⁶ evaluations happen per frame-batch.
- **Particle dynamics (Lorentz, orbits).**
  - Symplectic or energy-respecting integrators matter for long runs: velocity-Verlet for gravity and the Boris pusher for charged particles in B.
  - Boris conserves |v| exactly in pure B and avoids the spiral drift that RK4 shows in cyclotron motion.
  - Show an energy-drift readout to teach integrator choice.
- **Line integral ∫_C F·dr with r(t), t ∈ [a,b]:**
  - ∫ F(r(t))·r'(t) dt. Use r'(t) symbolically via math.js, or by complex-step/central difference.
  - Use composite Gauss–Legendre (e.g., 5-point on M subintervals) or adaptive Gauss–Kronrod 7–15. The error estimate is |G7 − K15|, or comparing M with 2M.
  - Animate a point moving along C with a running-sum plot and color segments by sign of F·T. This teaches "work as accumulated tangential component".
- **Flux ∬_S F·n dS:**
  - Parametric r(u,v): ∬ F(r)·(r_u × r_v) du dv, tensor Gauss–Legendre n×n per cell. Orientation follows r_u × r_v and needs a "flip normal" toggle.
  - Explicit z = f(x,y): n dS = (−f_x, −f_y, 1) dx dy.
  - Implicit g = 0: triangulate (marching cubes) and sum over triangles, F(centroid)·(area·n̂) with second-order accuracy. Refine to estimate error.
  - Show normals as glyphs and color the surface by F·n.
- **Volume integrals ∭_V div F dV** over boxes, spheres or cylinders (mapped coordinates with Jacobian) use tensor Gauss–Legendre. For implicit regions g ≤ 0, use Monte Carlo or quasi-Monte Carlo (Sobol) with error ≈ σ/√N, or a voxel indicator.
- **Theorem verification panel:**
  - Divergence theorem: left = ∯_∂V F·n dS, right = ∭_V div F dV, with |L−R| and the relative error at each refinement level.
  - Stokes: ∮_∂S F·dr vs. ∬_S (curl F)·n dS for a user-chosen surface (cap, hemisphere, deformed paraboloid with the same boundary). This shows surface independence, the key Stokes insight.
  - Include deliberate counterexamples: a field with a singularity inside (E of a point charge, flux 4πkq ≠ 0 although div = 0 elsewhere), and the B field of a wire threading the loop (∮ ≠ 0, curl = 0 off-axis). These are high-value teaching moments.
  - Effort: line + flux + volume integrators about 1 week; theorem tutorial UI about 1 week.

### Gaps
- No benchmark sources on the JS performance of math.js compiled expressions versus generated code. This should be measured in-app.

## Q4. Physics templates and how existing tools do it

### Takeaway
GeoGebra 3D and Desmos 3D have no native 3D vector-field/streamline/flux features. Users build arrows by hand from lists, and searches found no 2025–26 official announcements. Falstad (old Java and JS) and CalcPlot3D cover parts of the space. MIT TEAL is the reference for EM pedagogy with 3D visualization. Grafik 3D can differentiate by combining editable symbolic fields, physics presets, correct field-line seeding, and quantitative theorem checks.

### Cited Findings
- Desmos: vector fields exist only as community-built graphs (manual arrow lists). I found no official native 3D vector-field feature in 2025–2026 searches. The Desmos 3D grapher is used for vector demos ("moving vectors to standard position"). — [Desmos community vector field](https://www.desmos.com/calculator/fdsxf8supc); [USC Math 241 Desmos demos](https://people.math.sc.edu/girardi/m241/24f/DesmosDemo24f241.html)
- GeoGebra: slope and vector fields are built by placing a vector at each grid point. Divergence, curl and flux/circulation exist as community applets, not core 3D features. — [GeoGebra slope field tutorial](https://prep11geogebra.pbworks.com/w/page/37697579/SlopeFieldsGeoGebra4); [robphy applet](https://geogebra.org/m/vkhy5eza)
- CalcPlot3D: web-based; plots functions, space curves and vector fields, and illustrates line integrals for work, double integrals, and triple-integral bounds. — [CalcPlot3D Help](https://c3d.libretexts.org/CalcPlot3D/CalcPlot3D-Help/front.html); [MAA](https://www.maa.org/node/117533)
- Falstad's 3D vector applet has many predefined fields plus user-defined field and potential, particle modes, curl detectors, equipotentials, and integral tools (see Q1/Q2). — [Falstad](https://falstad.com/vector/directions.html)
- MIT TEAL (Belcher/Dori): an active-learning studio format with desktop experiments and 3D EM visualizations. Spring 2003, 514 students, normalized gain <g> = 0.52, about twice the spring 2002 lecture/recitation control group (Hake's interactive-engagement average is 0.48). The test had 20 multiple-choice EM questions. Note: the format was studio plus visualization, so gains cannot be attributed to visualization alone. — [MIT Faculty Newsletter TEAL assessment](https://web.mit.edu/fnl/vol/162/tealassessment.htm); [Dori & Belcher, JLS 2005](https://chemical-education.net.technion.ac.il/files/2018/09/no9_TEAL-JLS-2005-Dori-Belcher.pdf)
- TEAL long-term retention of concepts was significantly stronger than the traditional course. — [Dori et al. 2007 JOST](https://chemical-education.net.technion.ac.il/files/2018/09/no13_How-much-have-they-retained-Dori-et-al-2007-JOST.pdf)
- PhET Charges and Fields: drag charges, E-sensor arrows, and a voltmeter that draws equipotentials. Its learning goals connect work/energy to equipotentials and potential vs. distance. — [UMD](https://www.physics.umd.edu/perg/abp/TPProbs/Problems/E/E59.htm); [PhET activity 2917](https://testing-clix.tiss.ac.in/phet/en/contributions/view/2917.html)

### Inferences
Template list with formulas (standard physics), in priority order.
1. **Point charges (N draggable)**: E = Σ kqᵢ(r−rᵢ)/|r−rᵢ|³ and φ = Σ kqᵢ/|r−rᵢ|. Faraday-seeded field lines, equipotential isosurfaces, and a draggable Gaussian sphere with live flux = q_enc/ε₀. Presets: dipole, quadrupole, equal/unequal pairs. Effort: 3 days.
2. **Continuous charge distributions** by numerical superposition (discretize into M point elements, or Gauss–Legendre over the parameter):
   - Ring: the on-axis closed form E_z = kQz/(z²+a²)^{3/2} doubles as a check.
   - Disk, finite line, infinite sheet (uniform E = σ/2ε₀).
   - Parallel-plate capacitor, showing fringe fields.
   Effort: 3 days.
3. **Biot–Savart for arbitrary parametric current paths** r'(t): B(r) = (μ₀I/4π) ∫ dl × (r−r')/|r−r'|³. Discretize the path into segments and use the exact finite-segment formula for robustness: B = (μ₀I/4πd)(cosθ₁ − cosθ₂)·φ̂.
   - Presets: straight wire (check against μ₀I/2πd), circular loop (on-axis μ₀IR²/2(R²+z²)^{3/2}), solenoid (helix, N turns), Helmholtz coils (separation = R, with a uniform-field region to show), toroid.
   - Seed B lines on the loop disk, weighted by |B·n|.
   - Add an Ampère loop tool: ∮B·dl = μ₀I_enc, using the line-integral engine.
   - Effort: 4–5 days.
4. **Charged particle in E/B (Lorentz force, Boris pusher)**: cyclotron (r = mv/qB, ω = qB/m), helix (v∥ ≠ 0), E×B drift v_d = E×B/B², magnetic bottle or mirror (loop pair), velocity selector. Show the trail plus a live readout of r and T against theory. Effort: 3 days.
5. **EM plane wave**: E = E₀ x̂ cos(kz−ωt), B = (E₀/c) ŷ cos(kz−ωt). Animated arrow trains along z; optional circular polarization. Effort: 1 day.
6. **Gravity**: point masses (same code as charges, with sign flipped), uniform field, orbits (Kepler, velocity-Verlet), and the potential-energy surface "rubber sheet" with its caveats. Effort: 2 days.
7. **2D/3D fluid flows**:
   - Uniform flow, source/sink m/(2πr) r̂, vortex Γ/(2πr) θ̂.
   - Rankine vortex: solid-body rotation inside radius a, irrotational 1/r outside. This is the best teaching contrast, curl ≠ 0 vs. curl = 0 while the flow still circulates.
   - Rankine oval, doublet, flow past a cylinder.
   - Effort: 1–2 days.
8. **Rigid-body rotation** v = ω × r: curl v = 2ω, a direct check of the paddle wheel. Effort: 0.5 day.
9. **ODE phase space**: Lorenz (σ=10, ρ=28, β=8/3), Rössler, damped pendulum, Van der Pol, predator–prey. Streamlines of the autonomous field plus RK45 trajectories, sensitivity demo with two nearby seeds. Effort: 2 days.
10. **Potential energy surfaces**: U(x,y) as a height map with F = −∇U arrows on the floor plane (Falstad's roll-downhill mode). Effort: 1 day.

Positioning: none of GeoGebra 3D, Desmos 3D or CalcPlot3D (per the sources found) combine 3D streamlines, flux-proportional field lines, Biot–Savart over arbitrary curves, and numerical Stokes/divergence verification. That combination is the differentiator.

### Gaps
- I could not confirm the current 2026 feature sets of Desmos 3D or GeoGebra 3D from official release notes. Searches returned only community content. Check desmos.com/3d and the GeoGebra release notes directly.
- Not researched this session: VPython/GlowScript, Mathematica VectorPlot3D/StreamPlot3D options, ParaView seeding widgets, Bivector.net, 3Blue1Brown, 2024–26 new web tools. Training-data knowledge: Mathematica has VectorPlot3D, StreamPlot3D and ListStreamPlot3D with VectorScaling/VectorPoints options, and ParaView has line/point-cloud seed sources plus Stream Tracer with RK4/RK45. Treat both as unverified.

## Q5. Pedagogy evidence: misconceptions and what helps

### Takeaway
Students can compute div and curl but often cannot read them from plots. About 50% judge zero vs. nonzero div/curl correctly from diagrams. They also confuse field-line diagrams with vector plots. Interventions that work are multiple-representation, guided-inquiry worksheets and explicit visual strategies or cues. TEAL-style active learning with 3D visualizations roughly doubled gains over lecture. The tool should therefore be built around guided tasks linking representations, not free exploration alone.

### Cited Findings
- Bollen, van Kampen, Baily & De Cock 2016 (PRPER 12, 020134; 8 semistructured interviews): students sketch fields but struggle to interpret div and curl from vector plots. Some confuse field-line diagrams with vector-field plots. They are procedurally trained but struggle to apply this in physical contexts, which leads to faulty readings of differential Maxwell equations. The authors call for multiple-representation materials. — [Bollen 2016 abstract](https://www.st-andrews.ac.uk/~crb6/research/papers/Bollen_PRPER2016_QISUDC.html); [St Andrews repository](https://research-repository.st-andrews.ac.uk/handle/10023/9866)
- About 50% of students correctly determine whether div and curl of a vector-field diagram are zero (Baily & Astolfi 2014; Bollen et al. 2015), per a later paper summarizing the literature. — [NSF PAR](https://par.nsf.gov/servlets/purl/10535983)
- Physics and math majors in the same vector calculus course differ significantly on div/curl survey responses (St Andrews and KU Leuven). — [PERC 2015](https://www.per-central.org/perc/2015/detail.cfm?ID=6158)
- Students mostly get the signs of the constituent partial derivatives right in 2D diagrams but struggle when components are negative. — [Topdemir, Loverude, Thompson via NSF PAR](https://par.nsf.gov//servlets/purl/10454153)
- Bollen et al. 2018 (PRPER 14, 020115): a guided-inquiry teaching-learning sequence of worksheets linking graphical vector fields, div/curl calculations, and differential Maxwell equations. It uses the Design, Functions, Tasks framework and was run three years in a row at KU Leuven. It improved structural understanding of the operators, graphical interpretation, and Maxwell's equations, and students rated it positively. — [PRPER 14, 020115](https://link.aps.org/doi/10.1103/PhysRevPhysEducRes.14.020115)
- Klein et al. 2018: two strategies (partial derivatives and flux) beat one (74% vs. 64%), and choice gave 88%. Visual cues improved performance and transfer to curl and lowered mental effort. — [PRPER 14, 010116](https://link.aps.org/doi/10.1103/PhysRevPhysEducRes.14.010116); [JYX](https://jyx.jyu.fi/handle/123456789/63213)
- Gauss's law and flux: Singh's study (541 students, intro through graduate TAs) found difficulty identifying charge distributions and symmetry. Flux through closed surfaces is a major obstacle; students conflate flux and field or ignore closure. — [ASEE review](https://peer.asee.org/26240.pdf)
- Maries, Brundage & Singh (PRPER 2022, CSEM): Faraday/Lenz items (Q29, Q30, Q32) remain among the hardest even for upper-level students after traditional instruction. — [arXiv 2311.17170](https://arxiv.org/pdf/2311.17170)
- Upper-division E&M difficulties with Gauss's law, vector calculus and potential are largely tied to mathematical reasoning. — [PRSTPER 8, 010111](https://link.aps.org/doi/10.1103/PhysRevSTPER.8.010111)
- TEAL: <g> = 0.52 vs. about half that for lecture; better long-term retention. — [MIT FNL](https://web.mit.edu/fnl/vol/162/tealassessment.htm); [Dori et al. 2007](https://chemical-education.net.technion.ac.il/files/2018/09/no13_How-much-have-they-retained-Dori-et-al-2007-JOST.pdf)
- Assessment instruments the tool could align with: CSEM (electrostatics, magnetism, Faraday), SGCE (Symmetry & Gauss's Law), via PhysPort. — [PhysPort CSEM](https://www.physport.org/assessments/CSEM); [PhysPort E&M recommendations](https://www.physport.org/recommendations/Entry.cfm?ID=124931)

### Inferences
- **Design implications**, each with its evidence:
  - (1) Always offer linked multiple representations: the same field as a vector plot, field lines, symbolic div/curl, and a color map, toggled side by side (Bollen 2016/2018).
  - (2) A "predict-then-reveal" guided mode: the student guesses the sign of div or curl at a point, then the probe reveals it (guided inquiry, Bollen 2018).
  - (3) Built-in visual-strategy overlays: a component-split view (Fx only, Fy only) and a flux-balance box (Klein 2018).
  - (4) Label clearly which display encodes magnitude by density (field lines) and which by length or color (arrows), to fight the field-line/vector-plot confusion.
  - (5) Gauss-surface and Ampère-loop tools with closed vs. open surface toggles and q_enc highlighting, to target flux/field conflation.
  - (6) Lower priority but valuable: a moving magnet or loop with flux Φ_B(t) and EMF = −dΦ/dt plotted, since Faraday/Lenz is the hardest CSEM area.
  - (7) Include deliberate "trap" fields: a curl-free circulating field (1/r vortex outside its core), a divergence-free field with spreading arrows (point-charge field away from the origin), and a field with nonzero curl but straight-line flow (shear v = (y,0,0)). These map directly to documented misconceptions.
- Rough total effort for the full roadmap with one developer: about 8–10 weeks. MVP: glyphs, streamlines, Faraday-seeded charge template, div/curl probes, line and flux integrals with a Stokes/divergence panel, about 4–5 weeks.

### Gaps
- No controlled study found isolating the effect of 3D interactive visualization from the active-learning format (TEAL confounds them).
- No 2024–2026 PER papers were retrieved on vector calculus visualization tools specifically. The newest evidence here is the 2022 CSEM study. A targeted PRPER search for 2023–26 is recommended.
- PhET design research for Charges and Fields was not found (only classroom handouts).
