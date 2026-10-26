# Rendering & Computation Techniques for High-Quality, Fast 3D Math Visualization in the Browser (2026)

Context: Grafik 3D (three.js r186, WebGL2, Web Workers, math.js compiled to JS). Today it uses explicit surfaces on a 128² grid with domain-boundary bisection, implicit surfaces via marching cubes on a 64³ grid with Illinois root refinement, parametric curves as RMF tubes, and a draft resolution while sliders are dragged.

Note on sourcing: Items under "Cited Findings" were checked against a source in this session. Items under "Inferences" combine those findings with background engineering knowledge and are labeled. Effort estimates are rough person-day guesses for one developer who knows the codebase.

---

## 1. Implicit surfaces: robust rendering of f(x,y,z)=0 (MC vs DC vs Surface Nets vs adaptive octree + IA vs GPU ray marching), and what Desmos/GeoGebra/Mathematica/CalcPlot3D do

### Takeaway
State-of-the-art robust implicit rendering combines **interval arithmetic (IA) for culling plus expression ("tape") pruning** with massively parallel evaluation (Keeter MPR, 2020) or IA/affine-arithmetic ray casting (Knoll 2009). Mainstream graphers (Mathematica, CalcPlot3D, and probably Desmos) still mesh with **grid-based marching cubes plus adaptive subdivision of cells the surface crosses**. For Grafik 3D, the best value per effort is an **adaptive octree driven by an IA cell test, meshed with MC or Surface Nets, running in workers**. A GPU interval ray-marcher is a later "quality mode".

### Cited Findings
- **Keeter MPR (SIGGRAPH 2020 / ACM TOG):** renders closed-form implicit surfaces directly on the GPU "without triangulation or raytracing". It evaluates the expression over a *shallow hierarchy of spatial regions with a high branching factor*. IA is used both to skip empty regions and to build *reduced (pruned) expressions*, which it calls the optimization that makes the method practical. One benchmark reduces expression complexity by about two orders of magnitude. Only C0 continuity is needed, so non-Lipschitz blends and warps work. Code: github.com/mkeeter/mpr. — [Keeter MPR project page](https://mattkeeter.com/research/mpr); [SIGGRAPH archive](https://history.siggraph.org/?p=104313)
- Keeter's slides describe the implementation as a GPU interpreter running the expression as a "tape" that is simplified during rendering. Earlier deeply recursive algorithms are GPU-unfriendly because each branch does different work. — [Keeter MPR slides](https://www.mattkeeter.com/research/mpr/keeter_mpr20_slides.pdf); [paper PDF](https://www.mattkeeter.com/research/mpr/keeter_mpr20.pdf)
- **Knoll et al. 2009 (CGF 28(1):26–40):** ray tracing of *arbitrary* implicits with interval and affine arithmetic root-finding. It has a stack-based SIMD CPU version and a **stackless GPU variant**. It contributes an inclusion-preserving *reduced affine arithmetic (RAA)*, and **shader metaprogramming automatically generates the interval/affine extensions of symbolic expressions**, which matches Grafik 3D's "compile math.js AST to code" idea. — [Eurographics DL](https://diglib.eg.org/handle/10.2312/CGF.v28i1pp026-040); [Utah TR PDF](https://www.sci.utah.edu/~knolla/cgrtia.pdf)
- Follow-up: Hijazi et al. applied the same IA/AA ray-casting to CSG of arbitrary implicit primitives. — [Dagstuhl 2010](https://drops.dagstuhl.de/entities/document/10.4230/DFU.SciViz.2010.78)
- **Mathematica ContourPlot3D:** it first evaluates f on an equally spaced 3D grid (PlotPoints n per direction), then adaptively subdivides up to MaxRecursion levels. Its docs warn that finite sampling can miss features. — [Wolfram reference: ContourPlot3D](https://reference.wolfram.com/language/ref/ContourPlot3D). A 1993 Wolfram developer post says it evaluates on a grid, checks whether the surface enters each cell, and recursively subdivides cells the surface crosses (historical, internals may differ). — [MathGroup 1993](https://forums.wolfram.com/mathgroup/archive/1993/Apr/msg00029.html)
- **CalcPlot3D:** uses marching cubes with a user "number of cubes per axis" setting. More cubes give a smoother surface but slower generation and rotation. — [CalcPlot3D Help: implicit surfaces](https://c3d.libretexts.org/CalcPlot3D/CalcPlot3D-Help/section-implicit-surfaces.html)
- **Desmos 3D:** I found no official technical write-up. The beta release post lists explicit functions, surfaces of revolution, lists and sliders, with no algorithm details. — [Desmos blog: beta 3D release](https://blog.desmos.com/articles/beta-3d-release/). An HN commenter (not authoritative) thought implicit surfaces look like a recursive marching-cubes variant. — [HN thread](https://news.ycombinator.com/item?id=37859085). A Desmos demo graph labels the feature "Implicit Surface (unstable)". — [Desmos 3D demo](https://www.desmos.com/calculator/fa7mwvpxb3)
- **GeoGebra:** no public description of its 3D implicit algorithm was found. General literature says octree variants of MC greatly reduce algorithm and mesh complexity. — [Vegter-style isotopic meshing paper](https://graphics.stanford.edu/courses/cs164-10-spring/Handouts/paper_vegter-isotopic.pdf)
- **MC vs DC vs Surface Nets:**
  - Dual contouring "does seem" to give nicer meshes than MC, depending on vertex placement. MC's sliver triangles can be fixed with edge collapses. Surface Nets (Gibson/Frisken) is closely related to DC. — [DTU Bærentzen: Isosurface Polygonization](https://people.compute.dtu.dk/janba/gallery/polygonization.html)
  - DC keeps sharp features using edge-intersection normals in a QEF solve, but it can produce non-manifold meshes and is harder to parallelize. — [Cinevva terrain guide](https://app.cinevva.com/guides/terrain-sculpting-brushes) (secondary)
  - A Jyväskylä thesis found naive Surface Nets somewhat faster than MC on noise terrain. — [JYU thesis](https://jyx.jyu.fi/handle/123456789/79364)
  - Plain Surface Nets output needs relaxation, which slightly shrinks edges. — [Leadwerks forum](https://www.leadwerks.com/community/blogs/entry/2802-voxel-terrain-part-2-voxelization-methods)
  - Mikola Lysenko's JS reference implementations of MC, marching tetrahedra and Surface Nets. — [mikolalysenko/isosurface](https://github.com/mikolalysenko/isosurface)
  - An analytic-marching benchmark found MC gives the best balance of precision and efficiency among the grid methods it tested. — [arXiv 2002.06597](https://arxiv.org/pdf/2002.06597)
- MC has known consistency and topological-ambiguity problems. Dual MC and Lewiner et al.'s MC33 implementation add topological guarantees. — [EAFIT adaptive MC](https://repository.eafit.edu.co/items/d74a89db-3ed4-4146-8c2c-669db8ce636a/full)
- three.js ships a `MarchingCubes` addon meant for metaballs. It is not suitable as a general implicit mesher. — [three.js docs: MarchingCubes](https://threejs.org/docs/pages/MarchingCubes.html)

### Inferences
- **Recommended pipeline (effort about 5–8 days):**
  1. Compile the math.js AST to **three evaluators**: scalar `f`, interval `F([x],[y],[z])` and dual-number gradient (see §7).
  2. Build an **octree** from the root box. Run the IA test per cell: if 0 ∉ F(cell), discard it. Otherwise subdivide to a maximum depth, for example an effective 256³ but only where the surface is.
  3. Mesh the leaf cells with MC, reusing the existing Illinois root refinement, or with Surface Nets.
  4. Fill cracks between levels with a restricted octree (2:1 balance) or transition cells, or more simply mesh a *uniform* fine grid restricted to the surviving IA cells (a "sparse dense grid"). That avoids cracks entirely and is easiest.
  This catches thin features that a 64³ uniform grid misses, because IA never wrongly discards a cell (inclusion). It cannot guarantee sign changes are detected when f touches 0 without crossing, for example f = (x²+y²+z²−1)². Handle that by also subdividing cells where IA contains 0 and |∇f| is small, then plotting where |f| < ε (tangent-zero surfaces).
- **Tape pruning à la Keeter** in JS: during IA evaluation, record which branch of `min`/`max`/`abs`/piecewise expressions won. Generate a simplified closure per subtree. This mainly matters for CSG-heavy expressions and is low priority for calculus-style graphs.
- **Singularities and poles** (e.g. 1/(x²+y²−z)): IA returns an unbounded interval, so the cell is subdivided to max depth. Add a sign-change-plus-magnitude test, since a sign change across a pole gives |f| → ∞ at the "root", and reject such fake roots. This is the 3D analogue of the vertical-wall fix in §2.
- **Sharp features:** DC or Dual Marching Cubes with a QEF using AD gradients reproduces edges such as max(|x|,|y|,|z|)=1. Use it only as an opt-in mode (effort about 4–6 days) because of non-manifold output and harder crack handling.
- **GPU sphere tracing** is only correct for Lipschitz/SDF functions. For arbitrary f it needs IA/AA step bounds (Knoll) or a fixed small step with bisection. A fragment-shader ray-marcher per implicit is pixel-exact and resolution-independent, and is useful as a high-quality preview, but it gives no mesh for export, intersection or transparency. Effort: about 4–7 days on top of a GLSL codegen. Interval arithmetic in GLSL is straightforward, but correct rounding is not available, so it is "almost conservative".

### Gaps
- No public, authoritative description of Desmos 3D's or GeoGebra's implicit algorithm was found. Their source is closed or not documented online.
- Exact MPR frame times and GPUs were not extracted. The PDF could not be text-parsed in this session.

---

## 2. Explicit and parametric surfaces: adaptive meshing, discontinuities, asymptotes, domain restrictions, vertical walls

### Takeaway
Use **quadtree refinement driven by error estimates**: midpoint deviation from bilinear interpolation, normal-angle change and NaN/domain transitions. Then **split triangles at detected discontinuities** instead of connecting across them. This is how Mathematica's MaxRecursion-style adaptivity works conceptually.

### Cited Findings
- Mathematica's plot functions start from a regular PlotPoints grid and adaptively add samples, controlled by MaxRecursion. — [Wolfram reference: PlotPoints](https://reference.wolframcloud.com/language/ref/PlotPoints.html); [ContourPlot3D](https://reference.wolfram.com/language/ref/ContourPlot3D)

### Inferences (background knowledge, not source-verified here)
- **Quadtree refinement (effort about 4–6 days):**
  - Start from the current 128² grid, or 32² cells.
  - Per cell, evaluate the center and edge midpoints. Refine if (a) |f(mid) − bilinear| > ε·zRange, (b) the angle between corner normals from AD is above a threshold (e.g. 15°), or (c) any sample is NaN/±∞ or crosses the domain edge.
  - Use a restricted (2:1) quadtree and triangulate T-junctions with fan patterns to avoid cracks.
  - Mesh size typically drops 3–10× for smooth regions while detail grows near peaks.
- **Discontinuity / asymptote detection, to avoid vertical walls:**
  - Along each grid edge, if |f(a) − f(b)| is large relative to the local scale, sample the midpoint. A true continuous steep slope converges under bisection. A jump or pole does not: the jump stays constant, or |f| grows without bound.
  - Mark the edge "broken" and do not emit triangles that use it, or clip the triangle at the bisected location as in the existing domain-boundary bisection.
  - IA over the edge interval returning (−∞, ∞) is a cheap pole signal.
- **Clipping to the view box (z range):** clip triangles against z planes on the CPU, splitting each triangle into polygons, so edges are clean. Alternatively `discard` in the fragment shader outside the box. That is free and pixel-exact, but the edges look aliased and the exported mesh still includes outside parts.
- **Parametric surfaces:** use the same quadtree in (u,v), with refinement driven by screen-space or world chord error and normal deviation. Handle seams and poles (sphere poles) by merging coincident vertices, so normals are consistent.
- **Polar or other domain restrictions:** use domain-boundary bisection along cell edges, which Grafik 3D already has, plus a marching-squares pass on the "domain predicate" field to produce a smooth boundary curve.

### Gaps
- No public documentation was found describing Desmos's or GeoGebra's explicit-surface adaptivity or discontinuity handling.

---

## 3. GPU approaches: WebGPU status in 2026, three.js WebGPURenderer/TSL, compiling expressions to GLSL/WGSL

### Takeaway
WebGPU ships by default in Chrome/Edge, Safari 26 and Firefox (Windows 141+, Apple Silicon macOS 145+), but **Linux/Android Firefox and older Safari still need a fallback**. three.js `WebGPURenderer` falls back to WebGL2 automatically and TSL compiles to WGSL or GLSL. **Compute shaders are only partly available on the WebGL2 backend** (no atomics or indirect draw), so GPU compute meshing must be a progressive enhancement. Fragment/vertex-shader evaluation of compiled expressions works everywhere.

### Cited Findings
- WebGPU timeline:
  - Chrome/Edge since 113 (May 2023). Linux Chrome 144 (Intel), extended to NVIDIA in 147.
  - Firefox: Windows in 141, macOS Tahoe 26 on ARM64 in 145. Linux and Android still in progress.
  - Safari 26 (Sept 2025) on macOS, iOS, iPadOS and visionOS.
  - The spec is still a W3C Candidate Recommendation Draft.
  — [Wikipedia: WebGPU](https://en.wikipedia.org/wiki/WebGPU); [ascii.co.uk news, Nov 2025](https://ascii.co.uk/news/article/news-20251126-7cbd345e/webgpu-now-supported-across-chrome-firefox-safari-edge)
- One blog claims Safari has had stable WebGPU since iOS 17.4. That conflicts with the Safari 26 timeline, so treat it as unreliable. — (noted from search results; the Wikipedia timeline is preferred)
- three.js `WebGPURenderer` automatically falls back to a WebGL2 backend when WebGPU is unavailable. TSL is transpiled to WGSL or GLSL depending on the backend. — [three.js manual: WebGPURenderer](https://threejs.org/manual/en/webgpurenderer.html)
- three.js maintainer Mugen87 (Nov 2025): "Compute shaders are not fully compatible with WebGL 2". Atomics and indirect draws are WebGPU-only and cannot be emulated in GLSL/WebGL2. — [three.js forum: TSL and webgl2 vs webgpu](https://discourse.threejs.org/t/tsl-and-webgl2-vs-webgpu/87974)
- A third-party 2026 migration post calls the renderer swap a near one-line change, with Firefox on Linux as the main caveat. — [buildmvpfast blog](https://www.buildmvpfast.com/blog/threejs-webgl-to-webgpu-renderer-migration-2026) (secondary); [Utsubo migration guide](https://www.utsubo.com/blog/webgpu-threejs-migration-guide) (secondary)
- Knoll 2009 already generated interval/affine shader code from symbolic expressions by metaprogramming. — [Eurographics DL](https://diglib.eg.org/handle/10.2312/CGF.v28i1pp026-040)

### Inferences
- **Expression → GLSL/WGSL codegen (effort about 3–5 days):**
  - Walk the math.js AST and emit GLSL with helper functions for pow with negative bases, sec/csc, etc.
  - Emit `float` (fp32 only, so precision loss is visible for large magnitudes or tiny differences; keep the CPU path for export).
  - Use TSL `Fn` nodes, or raw `ShaderMaterial`/`onBeforeCompile` on WebGL2.
  - Recompile when the expression changes. Pass sliders as uniforms, so **slider drags need zero CPU re-evaluation and zero buffer upload for explicit surfaces**. This is the biggest UX win: a 512² vertex grid displaced in the vertex shader stays well within budget at 60 fps on integrated GPUs.
- **Vertex-shader explicit surfaces:** pass a static grid of (x,y), compute z = f(x,y,params) in the vertex shader, and get normals by central differences in the shader or by emitting a GLSL dual-number gradient. Discontinuity handling (§2) is harder on the GPU. Keep the CPU-adaptive mesh as the "settled" result after a drag ends, matching the existing draft/settle split.
- **GPU implicit meshing:** WebGPU compute MC (with atomics for compaction) can mesh 256³ in single-digit milliseconds on desktop GPUs (order-of-magnitude estimate, not measured here). On WebGL2 the alternatives are transform feedback or render-to-texture "histopyramid" compaction, which is complex. The recommendation is to keep worker-based CPU meshing with IA octree culling and add WebGPU compute as an optional accelerator (effort about 6–10 days).
- **Fallback detection:** `navigator.gpu?.requestAdapter()` decides whether to enable compute features. Keep `WebGLRenderer` (r186) as the stable path until the WebGPURenderer path is validated, since some addons and post effects differ between renderers.

### Gaps
- No verified, recent benchmark numbers were found for WebGPU compute marching cubes in three.js, or for WebGL vs WebGPU throughput on math-grapher workloads.
- Exact three.js release notes for r180–r186 (e.g. which TSL compute features run on WebGL2) were not reviewed.

---

## 4. Rendering quality: contour lines, colormaps, wireframe overlay, OIT, SSAO, silhouettes, AA, fat lines, text labels

### Takeaway
Most quality upgrades are **cheap fragment-shader work**: iso-lines and grid lines with `fwidth`-based anti-aliasing, perceptual colormaps as 1D textures, and weighted blended OIT. three.js already ships an `OITPassNode` (WBOIT) for the WebGPURenderer/TSL pipeline. On WebGL2 + WebGLRenderer it must be hand-built (about 2–3 days), or use depth-peeling for exactness.

### Cited Findings
- three.js `OITPassNode` implements **McGuire & Bavoil weighted blended OIT**: it accumulates a weighted color sum and revealage, then composites. Usage: `renderPipeline.outputNode = oitPass(scene, camera)`, with a custom depth-weight via `weightNode`. Limits: only `NormalBlending` transparent materials without transmission, MSAA only on the WebGPU backend, MRT outputs not supported for OIT objects. — [three.js docs: OITPassNode](https://threejs.org/docs/pages/OITPassNode.html)
- WBOIT original: McGuire & Bavoil, JCGT 2013. — [JCGT 2(2):9](https://jcgt.org/published/0002/02/09/); [Casual Effects blog](https://casual-effects.blogspot.com/2014/03/weighted-blended-order-independent.html)
- A step-by-step WBOIT implementation guide (accumulation in an RGBA16F target, revealage in R8/R16F, composite pass). — [LearnOpenGL: Weighted Blended](https://learnopengl.com/Guest-Articles/2020/OIT/Weighted-Blended)
- luma.gl has a `WBOITRenderer` for WebGPU and WebGL2 with float accumulation and revealage targets, useful as a WebGL2 reference. — [luma.gl WBOIT renderer](https://luma.gl/docs/api-reference/experimental/wboit-renderer)
- Opaque geometry must be drawn first with depth writes, and the transparent pass tests depth but does not write it. — [Khronos forum](https://community.khronos.org/t/weighted-blended-oit-issue-transparent-objects-are-visible-through-opaque-ones/109019)

### Inferences (background knowledge; standard techniques)
- **Shader contour lines (effort about 1 day):** for scalar s (height z, or |∇f|, or any user expression): `float t = s / spacing; float d = abs(fract(t - 0.5) - 0.5) / fwidth(t); float line = 1.0 - clamp(d - lineWidthPx*0.5, 0.0, 1.0);`. This gives screen-constant line width that stays anti-aliased at any zoom. The same trick on (x,y) or (u,v) gives a **wireframe/grid overlay** without line geometry, and is better than `wireframe:true`, which is aliased and 1px. A barycentric attribute gives a triangle wireframe.
- **Colormaps:** use viridis/cividis/turbo/magma as a 256×1 texture or a polynomial fit in the shader. Color by height, Gaussian or mean curvature (computed via AD second derivatives, §7), or by gradient magnitude. Use a diverging map (e.g. RdBu/"coolwarm") for signed curvature.
- **WBOIT vs depth peeling:** WBOIT is a single geometry pass plus composite. Colors are approximate when many layers with high alpha overlap, but it is fine for 2–4 translucent surfaces at alpha 0.3–0.6. Depth peeling is exact but needs N passes for N layers (e.g. 4 peels means 4× geometry cost). For a math grapher, WBOIT on by default is the sensible choice. Also enable `side: DoubleSide` with two passes (back faces then front faces) for single surfaces as a cheap improvement.
- **SSAO/GTAO:** three.js has `SSAOPass`/`SAOPass`/`GTAOPass` (WebGL) and an AO node in TSL. Subtle AO helps depth perception of saddle and implicit surfaces. Cost is moderate, so it is best off during drags.
- **Silhouette/edge rendering:** screen-space normal/depth discontinuity edge detection (Sobel on normal+depth buffer) costs one pass and makes surfaces read well in screenshots. Back-face inflated outline is an alternative.
- **Anti-aliasing:** MSAA (`antialias:true`) on WebGL2. When post-processing, use a multisampled render target (`samples: 4`) or SMAA/FXAA. Cap `setPixelRatio(Math.min(devicePixelRatio, 2))` during interaction and render full DPR when idle.
- **High-DPI lines:** `Line2`/`LineSegments2` + `LineMaterial` (three addons) give world- or pixel-width fat lines with proper joins, good for axes and curves when tubes are too heavy. Note WebGL `linewidth` is always 1 on most platforms.
- **Text labels:** use troika-three-text (SDF, Web Worker layout) or three-mesh-ui/MSDF for crisp labels in 3D. Alternatively use HTML/CSS2DRenderer labels, which give the sharpest text and easy styling. For overlap avoidance, project label anchors to screen space each frame, then hide lower-priority labels whose screen boxes intersect, using greedy tick thinning by priority (every 2nd or 5th tick).

### Gaps
- No source was retrieved confirming whether `OITPassNode` works on the WebGL2 backend of WebGPURenderer. The docs only state the MSAA limitation.
- No primary sources were fetched this session for troika-three-text, Line2 or GTAO specifics. Those statements are from background knowledge.

---

## 5. Intersection curves, plane cross-sections, curve projection

### Takeaway
Use **mesh–mesh intersection with a BVH** (three-mesh-bvh) for robustness and speed. Then **refine the points to the true intersection with Newton projection using AD gradients**. Plane sections are a special case solved exactly by marching squares on the sampled grid or by triangle–plane slicing.

### Cited Findings
- three-mesh-bvh is used in the three.js ecosystem for line–triangle occlusion queries in vector edge projection, which shows its suitability for triangle-level geometric queries. — [three.js forum: Three-Edge-Projection](https://discourse.threejs.org/t/three-edge-projection-generating-vector-drawings-from-models/92165)

### Inferences (background knowledge)
- **Surface–surface intersection (effort about 3–5 days):**
  - *Explicit vs explicit:* solve g(x,y) = f₁ − f₂ = 0 with **marching squares** in the (x,y) domain (2D implicit curve), then lift to z = f₁. This is exact up to grid resolution, cheap, and reuses existing machinery.
  - *Implicit vs implicit* (F=0, G=0): run marching cubes on F over cells, and on the resulting triangles find where G changes sign. Edge interpolation gives polylines. Refine each point by Newton on the 2-equation system using the minimum-norm step `p ← p − J⁺ [F,G]ᵀ`, with J from AD gradients. An alternative is the BVH tri–tri intersection (three-mesh-bvh `intersectsGeometry`/`bvhcast`) followed by the same Newton refinement.
  - *Parametric vs implicit:* evaluate G(S(u,v)) on the (u,v) grid and run marching squares. This is exact.
  - Link segments into polylines with a hash on edge ids, then render as tubes (existing RMF tubes) or Line2.
- **Plane cross-section:** the plane n·p = d is just "implicit vs anything" with G = n·p − d, so the same code path applies. For the "clip view" UI, a clipping plane (`material.clippingPlanes`) plus a cap rendered by stencil is cheap (about 1 day).
- **Projection of curves onto planes:** for a coordinate plane, zero the coordinate (or set it to the plane value) per vertex. Show a dashed "drop line" helper with `LineDashedMaterial`. A shadow-like projection onto a surface z=f(x,y) means re-evaluating z=f at the curve's (x,y), which is trivial.

### Gaps
- No primary source was retrieved for robust surface–surface intersection literature (e.g. marching methods by Barnhill, Patrikalakis' survey). The recommendations above are standard but not verified here.

---

## 6. Vector fields at scale: instanced arrows, streamlines/streamtubes, LIC, GPU particle advection

### Takeaway
**InstancedMesh arrows** (cone+cylinder, one draw call, per-instance matrix and color) easily scale to around 10⁴–10⁵ arrows. **Streamlines** with RK4 integration in a worker, rendered as Line2 or tubes, show structure better. **GPU particle advection** (fragment-shader ping-pong on WebGL2, compute on WebGPU) with the field compiled to GLSL gives a "living" flow display. 3D LIC is costly and hard to read. Surface LIC (image-space) is a niche, later feature.

### Cited Findings
- I found no 2025–2026 primary source specifically on browser LIC or streamtube performance in this session (searches were spent on higher-priority topics).

### Inferences (background knowledge)
- **Instanced arrows (effort about 1 day):** a single `InstancedMesh`. Set `instanceMatrix` from position, direction and length, and `instanceColor` from magnitude with a viridis map. Normalize length with a log or clamp option. Updating on slider drag is CPU O(N) and cheap. Alternatively compute orientation in the vertex shader from a GLSL-compiled field, which avoids any CPU work.
- **Streamlines (effort about 2–3 days):**
  - Seed on a jittered grid or with evenly spaced streamline placement (Jobard–Lefer).
  - Integrate with RK4 or adaptive RK45 in a worker, stopping at domain edge, critical points (|v| < ε) or a maximum length.
  - Render with `LineSegments2` for thousands of lines, or tubes with RMF frames for a few dozen. Animate "dashes" along a parameter to show direction.
- **GPU particle advection (effort about 3–4 days):** on WebGL2, use a float position texture with Euler/RK2 ping-pong in a fragment shader, plus a trail fade buffer or `Points` rendering. On WebGPU, use a TSL compute `instancedArray` storage buffer, which three.js examples demonstrate for particles. 10⁵–10⁶ particles are realistic on desktop GPUs.
- **LIC:** Cabral & Leedom (SIGGRAPH 1993) is 2D image convolution along streamlines. For a surface, project the field onto the tangent plane and do image-space LIC (Van Wijk's IBFV or Laramee's ISA-style methods) in screen space each frame. That works well for flows on a surface z=f(x,y) but is substantial effort (about 5+ days), and full volumetric 3D LIC tends to be visually cluttered.

### Gaps
- Benchmark numbers for instanced arrows, particle counts and LIC on WebGL2/WebGPU in 2026 were not sourced.

---

## 7. Export: STL/OBJ/GLTF, high-res PNG, SVG with hidden lines, video (MediaRecorder/WebCodecs), GIF

### Takeaway
three.js addons cover mesh export (STLExporter, OBJExporter, GLTFExporter). Make printable meshes watertight by thickening surfaces. For video, the 2026 best practice is **deterministic frame stepping + WebCodecs `VideoEncoder` + Mediabunny** (the successor to the deprecated mp4-muxer/webm-muxer). **gifenc** is the fast GIF choice. True vector SVG with hidden-line removal needs per-edge clipping against occluding triangles (three-edge-projection with three-mesh-bvh). SVGRenderer's painter's sorting is insufficient.

### Cited Findings
- **mp4-muxer is deprecated and superseded by Mediabunny** (same author). There is a direct API mapping (`Muxer` → `Output` + `Mp4OutputFormat` + `EncodedVideoPacketSource`). The Mediabunny MP4 muxer is about 17 kB vs about 9 kB for mp4-muxer. It adds multi-track and .mov output, and switching container formats is a one-line change. — [mp4-muxer MIGRATION-GUIDE](https://raw.githubusercontent.com/Vanilagy/mp4-muxer/HEAD/MIGRATION-GUIDE.md); [Mediabunny guide](https://mediabunny.dev/guide/introduction)
- **gifenc**: a pure-JS encoder with a PnnQuant-based quantizer. About 150 frames at 1024×1024 encode in about 2.1 s with workers in Chrome. It is often more than 2× faster than gif.js but has no dithering, so it suits flat graphics. Version 1.0.3, MIT. — [mattdesl/gifenc](https://github.com/mattdesl/gifenc)
- gif.js is more full-featured, uses web workers, and is slower. — [changelog: gif.js](https://changelog.com/posts/gif-js-a-full-featured-javascript-gif-encoder-that-runs-in-your-browser)
- **SVG/hidden lines:** three.js SVGRenderer uses the Projector's RenderableFace/RenderableLine and cannot occlude lines by faces. — [three.js forum: hidden line removal for pen plotting](https://discourse.threejs.org/t/hidden-line-segment-removal-for-meshes-pen-plotter-rendering/2000). Painter's ordering fails on cyclic overlaps and interpenetration. — [Gambetta: Hidden Surface Removal](https://gabrielgambetta.com/computer-graphics-from-scratch/12-hidden-surface-removal.html). **Three-Edge-Projection** generates vector drawings by trimming each edge against triangles in front of it, using three-mesh-bvh. — [three.js forum: Three-Edge-Projection](https://discourse.threejs.org/t/three-edge-projection-generating-vector-drawings-from-models/92165)

### Inferences (background knowledge)
- **STL/OBJ/GLTF (effort about 1–2 days):**
  - Use `STLExporter` (binary) for printing, `GLTFExporter` (.glb) for sharing and AR, `OBJExporter` for CAD and Blender.
  - For printing, an open surface z=f(x,y) needs **thickening** (offset along normals by t and stitch the boundary) or a **solid "base"** (extrude down to z=zmin and add side walls).
  - Implicit meshes from MC are closed except where clipped by the box. Cap them by meshing max(f, boxSDF) instead of f, which gives watertight output for free.
  - Export in mm with a user scale factor.
- **High-res PNG:** render to an offscreen `WebGLRenderTarget` at k× size, with tiling for very large sizes (camera `setViewOffset` per tile). Read pixels and assemble on a 2D canvas. Scale line widths and label sizes by k. `preserveDrawingBuffer` is not needed with a render target.
- **Video:** drive the animation with a fixed timestep (t = frame/fps), not requestAnimationFrame time. Render, then `new VideoFrame(canvas, {timestamp})`, `VideoEncoder.encode`, and pass chunks to a Mediabunny `Output`. Use H.264 (avc1) for compatibility and VP9/AV1 for WebM. This is faster than real time and has no dropped frames, unlike `MediaRecorder` on `canvas.captureStream()`, which is real-time and can drop frames. ffmpeg.wasm (~25–30 MB) is only needed for transcoding and is overkill here. Effort about 2–3 days.
- **GIF:** render frames at a reduced size (e.g. 480–720 px), quantize with gifenc in a worker, and limit frame count.
- **SVG vector export (effort about 4–6 days):**
  - Extract feature lines: silhouettes (faces with opposite facing), boundary edges, contour iso-lines (§4), grid lines and curves.
  - Test visibility per segment by casting rays or clipping against the depth buffer.
  - The cheap approximate version samples the rendered depth buffer along each projected segment, which gives raster-resolution accuracy. The exact version uses BVH segment–triangle clipping (three-edge-projection approach).
  - Emit `<path>`s with stroke widths, and optionally painter-sorted filled faces for shaded SVG.

### Gaps
- Current browser support details for WebCodecs H.264 *encoding* (e.g. Firefox/Linux) were not verified in this session.
- ffmpeg.wasm current size and performance were not verified.

---

## 8. Expression evaluation speed: math.js compile vs custom codegen vs WASM; automatic differentiation

### Takeaway
The biggest CPU win is **replacing math.js's compiled closure tree with direct JS source codegen** (`new Function`) over the AST. That gives monomorphic float arithmetic that V8/JSC JIT-compile to near-native speed, typically several times faster than nested closures (estimate). WASM rarely beats well-typed JS for scalar math with transcendental calls. Generating **dual-number (forward-mode AD)** and **interval** versions from the same AST provides exact normals, gradients and curvature, plus robust IA culling.

### Cited Findings
- Knoll et al. automatically generate interval and affine extensions of symbolic expressions via metaprogramming, the same "multiple evaluators from one AST" pattern. — [Eurographics DL](https://diglib.eg.org/handle/10.2312/CGF.v28i1pp026-040)
- Keeter's MPR compiles expressions to a linear "tape" that is interpreted and pruned per region. — [Keeter MPR slides](https://www.mattkeeter.com/research/mpr/keeter_mpr20_slides.pdf)

### Inferences (background knowledge; no benchmarks fetched this session)
- **Codegen design (effort about 3–4 days for scalar + dual + interval):**
  - Walk math.js `node` types (OperatorNode, FunctionNode, SymbolNode, ConstantNode, ConditionalNode).
  - Emit `Math.*` calls with local `const` temporaries for common subexpressions (hash-consing). Hoist parameter lookups and constant folding out of the loop.
  - Generate a **batch function** `evalGrid(xs, ys, out, params)` with the loop inside the generated code. That avoids per-sample call overhead and lets the JIT keep everything in registers.
  - Safety: only emit from a whitelisted AST, never raw user strings.
  - Workers can `new Function` too, so CSP may need `'unsafe-eval'`. Check GitHub Pages headers (no CSP by default).
- **Forward-mode AD with dual numbers:** for each node emit value plus 3 partials (gradient for implicit normals, ∂/∂u and ∂/∂v for parametric) as scalar locals, not objects, so there is no allocation. Hyper-dual or second-order jets give the Hessian for curvature (Gaussian K = det of shape operator, mean H) in about 3–6× the cost of plain evaluation. This replaces finite differences for normals and makes normals exact even at coarse resolution.
- **Interval arithmetic codegen:** emit (lo, hi) pairs. Handle `pow` with integer exponents (even/odd), `sin`/`cos` with period-aware bounds, division by intervals containing 0 → (−∞, ∞), and `sqrt`/`log` domain clipping (return empty when the interval lies fully outside the domain, which doubles as domain detection). Rounding is not directed in JS, so widen by 1 ulp (or a relative ε) for near-conservativeness.
- **WASM:** worthwhile only if f is heavy and SIMD-friendly. Codegen to WASM text at runtime adds complexity, and JS→WASM `Math.sin` must be imported or implemented. Generally lower priority than JS codegen + workers + GPU shaders.
- **Parallelism:** split the domain among `navigator.hardwareConcurrency − 1` workers with `SharedArrayBuffer`. SharedArrayBuffer needs COOP/COEP headers, which **GitHub Pages cannot set natively**. Use a service-worker COI shim (coi-serviceworker) or transferable ArrayBuffers instead.

### Gaps
- No 2025–2026 benchmark comparing math.js `compile().evaluate` vs generated JS vs WASM was retrieved. Speed-up factors above are estimates and should be measured in Grafik 3D directly with a micro-benchmark (e.g. 10⁶ evaluations of a sin/exp-heavy expression).
- GitHub Pages COOP/COEP behavior and coi-serviceworker were not verified in this session.
