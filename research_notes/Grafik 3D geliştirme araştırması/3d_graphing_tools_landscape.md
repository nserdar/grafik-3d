# 3D Math Graphing Tools Landscape (as of Oct 2026)

Scope note: help.desmos.com (all help/What's New pages) returned HTTP 403 to the fetch tool, the Desmos fandom wiki returned 402, and the AMATYC CalcPlot3D paper returned 403. Desmos details below therefore come from search-result snippets of official pages plus secondary sources. Items marked "[background knowledge, not verified this session]" come from general knowledge of the tools, not from a source fetched here. Treat them as hypotheses to check before relying on them.

## Q1. What can each tool do? (object types and feature sets)

### Takeaway
Desmos 3D (consumer and education leader, free) and GeoGebra 3D (geometry and CAS, STL export) dominate. CalcPlot3D is the most Calc-III-specific tool: trace planes, tangent planes, gradients, directional derivatives, Riemann sums, and integration regions. Math3d.org is the closest architectural analogue to Grafik 3D (an open-source React/three.js web app). Wolfram, Maple and MATLAB remain the high-end references for implicit surfaces, regions and vector fields.

### Cited Findings
**Desmos 3D**
- Launched in beta in September 2023 at desmos.com/3d. Launch features: points, curves and surfaces; sliders and other 2D features; surfaces of revolution (example: y²+z²=f(x)² turns a parabola into a cup); lists of points; "Quests" challenges; and a 3D gallery at desmos.com/art-3d — [Desmos blog, 2023-09-28](https://blog.desmos.com/articles/beta-3d-release)
- The beta also included cross products, partial derivatives and two-parameter parametric equations — [Wikipedia: Desmos](https://en.wikipedia.org/wiki/Desmos)
- Parametric surfaces use the reserved parameters u and v, e.g. `(cos u, sin v, u)` — [Desmos Help: Parametric Equations](https://help.desmos.com/hc/en-us/articles/4406906208397-Parametric-Equations) (seen in search snippet only)
- Curly-brace inequality notation from 2D extends to 3D, so combining inequalities in x, y and z creates surfaces and solids — [Desmos Help: Extending from 2D to 3D](https://help.desmos.com/hc/en-us/articles/19736835727885-Extending-from-2D-to-3D) (snippet)
- Slicing works by domain restriction: restricting `x²+y²` with `{z=3}` graphs the slice at z=3. A "Translucent Surfaces" graph setting makes intersections visible — [Desmos Help: Getting Started 3D](https://help.desmos.com/hc/en-us/articles/19796006153997-Getting-Started-Desmos-3D) (snippet)
- A MAA SIGMAA page (written during the beta) describes support for explicit and implicit surfaces, space curves, vectors and vector fields in multivariable calculus — [MAA SIGMAA "Using Desmos and Desmos3d in Multivariable Calculus"](http://sigmaa.maa.org/web/desmos/) (snippet; the page itself failed with an expired TLS certificate)
- March 2026 release: "actions" now work on 3D segments, vectors, spheres and triangles, plus bug fixes. April 2026: keyboard reordering of expression lines (Alt+Shift+M / Cmd+Shift+M) — [Desmos What's New](https://help.desmos.com/hc/en-us/articles/4405017454477--What-s-New-at-Desmos-Studio) (snippet)
- Course pages use Desmos 3D demos throughout Calc III (Fall 2024, Spring 2025) — [USC Math 241 Desmos demos](https://people.math.sc.edu/girardi/m241/25s/DesmosDemo25s241.html)

**GeoGebra 3D Calculator**
- The 3D command set (53 commands) includes Surface, Curve, Function, Plane, PerpendicularPlane, Intersect, IntersectConic, IntersectPath, Net, Prism, Pyramid, Cone, Cylinder, InfiniteCone, Sphere, polyhedra (Cube … Icosahedron), Volume, Height, Top/Bottom/Ends — [GeoGebra Manual: 3D Commands](https://geogebra.github.io/docs/manual/en/commands/3D_Commands/)
- `Surface(x(u,v), y(u,v), z(u,v), u, a, b, v, c, d)` makes a parametric surface; `Surface(<Function>, <Angle>)` revolves a function around the x-axis; `Surface(<Curve>, <Angle>, <Line>)` revolves a curve around any line. Parameter bounds must be finite, and x, y, z cannot be parameter names — [GeoGebra Manual: Surface](https://geogebra.github.io/docs/manual/en/commands/Surface/)
- STL export is a menu option: Menu → Download → STL. Users are advised to hide the axes first — [GeoGebra 3D printing tutorial](https://www.geogebra.org/m/dc4gewrn). The changelog notes an STL export dialog and a fix for infinite cylinder/cone thickness — [GeoGebra Changelog 6.0](https://geogebra.github.io/docs/reference/en/Changelog_6_0/)
- The App Store listing advertises f(x,y) and parametric surfaces, solids, spheres and planes, intersection points and cross-sections (plus AR) — [App Store: GeoGebra 3D Calculator](https://apps.apple.com/us/app/geogebra-3d-%E8%AE%A1%E7%AE%97%E5%99%A8/id1445871976?l=vi)
- A third-party APK mirror lists Android build 5.2.909.9 dated 2025-12-15, with "Autocomplete" for commands. This is not an official source — [APKMirror](https://www.apkmirror.com/apk/geogebra/geogebra-3d-calculator/)

**CalcPlot3D (Paul Seeburger; now hosted by LibreTexts)**
- Objects it can add: function surface z=f(x,y), space curve r(t), vector field, point, vector ⟨a,b,c⟩, text label, implicit surface, parametric surface, region, slider, surface of revolution. Other coordinate forms: r=f(θ,z) (cylindrical), z=f(r,θ), ρ=f(θ,φ) (spherical), x=f(y,z), y=f(x,z). Axis settings cover per-axis min/max, tick spacing, scale factor, and lower/upper **z-clip** — [CalcPlot3D](https://c3d.libretexts.org/CalcPlot3D/index.html)
- The 2D trace plane is a companion view: picking (x,y) shows the matching point on the surface. From there it draws the tangent plane (draggable), the gradient (on the surface or in the xy-plane), the normal vector, fx/fy trace curves with tangent lines and slope readouts, and the directional derivative with a draggable direction or θ slider — [CalcPlot3D Help §3.3 Trace Plane Menu](https://c3d.libretexts.org/CalcPlot3D/CalcPlot3D-Help/section-traceplanemenu.html)
- The contour plot dialog sets first level, step and count, or takes a custom list of levels. Gradient vectors move as you drag a point across the contour plot. Regions show the 3D solid above or below a 2D region of integration (rectangular and polar prisms). It also covers Riemann sums for double integrals and Taylor polynomials — [search summary of CalcPlot3D help / Monroe CC guided tour](https://sites.monroecc.edu/multivariablecalculus/files/2017/07/A-Guided-Tour-of-CalcPlot3D.pdf) (2017; older); [YouTube: CalcPlot3D Riemann sums](https://www.youtube.com/watch?v=EkL_31hYxsc)

**Math3d.org**
- Open source (MPL-2.0) React app with client and server packages and PostgreSQL. Users "create, share, and animate 3D mathematical scenes". About 1,040 commits, 280 stars, 78 open issues. Live at math3d.org — [GitHub math3d-react](https://github.com/ChristopherChudzicki/math3d-react)

**AI-assisted newcomers (2025–2026)**
- Graphgpt launched on Product Hunt on 2025-11-02: a web 2D/3D/stats grapher with a natural-language and voice AI assistant, freemium, with cloud saves and share links — [Product Hunt](https://www.producthunt.com/products/2d-3d-statistical-graphs/launches/graphgpt-2d-3d-stats-econs-graphs)
- 8gwifi Graphing Calculator turns plain-English prompts into expressions and auto-detects 3D surfaces when both x and y appear (WebGL). "AI only translates", and a deterministic engine does the math — [8gwifi](https://8gwifi.org/graphing-calculator.jsp)
- Equation.io runs inside ChatGPT as an app for interactive 2D/3D graphs with surfaces, inequalities and sliders. Its share URLs are readable by anyone with the link — [ChatGPT app listing](https://chatgpt.com/plugins/plugin_asdk_app_6abeeccb394081918a1bc17f2c72b341)

### Inferences
- Feature matrix [background knowledge, not verified this session]:
  - **Wolfram**: Plot3D, ContourPlot3D (implicit), ParametricPlot3D, RegionPlot3D (inequalities), VectorPlot3D/StreamPlot3D, SliceContourPlot3D/SliceDensityPlot3D, ColorFunction, MeshFunctions (contour lines on surfaces), RegionFunction (domain restrictions), Manipulate (sliders), Export to STL/OBJ/GIF/MP4.
  - **MATLAB**: surf/mesh/fimplicit3/quiver3/streamline/slice/contour3/isosurface, plus stlwrite.
  - **Plotly**: surface, isosurface, volume, cone (vector field), streamtube, mesh3d, scatter3d; contour projections onto walls via `contours.z.project`; PNG/SVG/HTML export.
  - **MathBox**: a three.js-based library for presentation-quality math diagrams, not an end-user app.
  - **Apple Grapher**: 2D/3D equations, implicit, parametric, vector fields, animation, export to images and movies.
  These are mature references for what "complete" looks like.
- Relative to Grafik 3D's current features, competitors commonly offer: vector fields (Desmos, GeoGebra via scripting, CalcPlot3D, Math3d, Wolfram), points/vectors/segments as first-class objects, inequality solids (Desmos, CalcPlot3D regions, Wolfram RegionPlot3D), surfaces of revolution (all three of Desmos, GeoGebra and CalcPlot3D), cylindrical/spherical coordinate input (CalcPlot3D), tangent planes and gradients at a draggable point (CalcPlot3D), contour plots (CalcPlot3D) and STL export (GeoGebra).
- The CalcPlot3D "trace plane" (a linked 2D panel with a draggable point driving tangent plane, gradient and directional derivative) is the most Calc-III-pedagogical feature found. No general-purpose grapher replicates it as a one-click tool.

### Gaps
- Could not fetch Desmos's official 3D help pages (403). Exact Desmos 3D syntax for vector fields, color-by-height, opacity and resolution settings is not confirmed by a fetched source.
- No primary documentation fetched for Apple Grapher, Maple, MATLAB, Plotly, MathBox or Wolfram this session (budget). The listing above is background knowledge.
- No 2025 Desmos 3D changelog was found. No GeoGebra official 2025–2026 release notes were found.
- Math3d.org's current maintenance status (latest commit date) was not visible.

## Q2. Killer features and recurring pain points

### Takeaway
The evidence is thin and mostly anecdotal. Loved features: Desmos-style instant feedback with sliders, GeoGebra's geometry and AR, and CalcPlot3D's draggable tangent plane and gradient. Reported pain points: performance with heavy constructions (vector fields made of lists), weak 3D accessibility in Desmos, and Desmos's no-lists-of-lists limitation.

### Cited Findings
- A 2024 IEEE Access study of a multivariable calculus class found GeoGebra 3D with AR more usable than PowerPoint slides, but with no significant difference in student attitude or engagement — [IEEE Access 2024 via DOAJ](https://doaj.org/article/be3fcd3ed7a14ebba5a0c49fce7c87e1)
- A calculus and vectors teacher (G2 review) says 3D lines and planes are hard to visualize and finds GeoGebra intuitive. This is a single review and weak evidence — [G2 GeoGebra](https://www.g2.com/sellers/geogebra)
- A community-built Desmos 3D vector field graph is titled "Finished, but slow", which suggests vector fields built from lists are slow — [Desmos graph](https://www.desmos.com/calculator/fxyblyiik6?lang=da)
- Older blog: Desmos does not allow lists of lists, which complicates mesh and field constructions — [bvisness: 3D renderer in Desmos](https://bvisness.me/desmos/) (older, pre-3D-calculator; may be outdated)
- Desmos help states that "all of our math tools except for Desmos 3D" have a setting to enlarge the display — [Desmos Accessibility FAQ](https://help.desmos.com/hc/en-us/articles/4404860698253) (snippet)
- CalcPlot3D's earlier Java applet had availability problems (2019 blog post) before the move to the web version — [CalcPlot3D blog/FAQ](https://calcplot3dblog.wordpress.com/faq/)

### Inferences
- Implicit-surface quality (blocky marching cubes, holes at singularities) and mobile performance are likely pain points shared by all web tools. They would be differentiators if Grafik 3D handles them well (adaptive resolution, smooth normals). This is inferred, not sourced.
- Students value "type a formula, it just appears" with forgiving syntax (Desmos), more than command languages (GeoGebra `Surface(...)`).

### Gaps
- Reddit (r/calculus, r/learnmath, r/desmos) threads did not surface in search, so there are no direct student quotes. Desmos and GeoGebra forum complaints were not retrieved. App store review text was not retrieved.

## Q3. Restrictions, regions, coloring, contours, intersections, slices, projections, export, embedding, classroom, accessibility

### Takeaway
Desmos uses `{…}` restrictions (including `{z=c}` to slice) and inequality solids. GeoGebra has explicit commands (Intersect/IntersectPath, Net) and STL export. CalcPlot3D has z-clip, contour dialogs and integration regions. Accessibility for 3D graphs is weak everywhere: Desmos's audio trace and screen-reader support are documented for 2D only, which is an open niche.

### Cited Findings
- Domain restriction and slicing in Desmos: `x²+y² {z=3}` gives the slice curve. Translucent surfaces show intersections — [Desmos Help: Getting Started 3D](https://help.desmos.com/hc/en-us/articles/19796006153997-Getting-Started-Desmos-3D) (snippet)
- Desmos inequalities in x, y, z give solids — [Desmos Help: Extending 2D to 3D](https://help.desmos.com/hc/en-us/articles/19736835727885-Extending-from-2D-to-3D) (snippet)
- GeoGebra has Intersect and IntersectPath (cross-sections) and Net (unfolding polyhedra) — [GeoGebra 3D Commands](https://geogebra.github.io/docs/manual/en/commands/3D_Commands/); App Store listing advertises cross-sections — [App Store](https://apps.apple.com/us/app/geogebra-3d-%E8%AE%A1%E7%AE%97%E5%99%A8/id1445871976?l=vi)
- GeoGebra exports STL — [GeoGebra tutorial](https://www.geogebra.org/m/dc4gewrn)
- CalcPlot3D: z-clip, contour plots with custom levels, integration regions — [CalcPlot3D](https://c3d.libretexts.org/CalcPlot3D/index.html); [Monroe CC tour](https://sites.monroecc.edu/multivariablecalculus/files/2017/07/A-Guided-Tour-of-CalcPlot3D.pdf)
- Desmos audio trace (Alt+T / Option+T) sonifies 2D graphs. The expression editor is screen-reader compatible and reads math in natural language. Desmos aims for audio and tactile access for blind students. None of this is documented for 3D — [Desmos Accessibility FAQ](https://help.desmos.com/hc/en-us/articles/4404860698253); [UIUC CITL guide](https://citl.illinois.edu/node/623); [Perkins: Desmos sonification](https://www.perkins.org/resource/understanding-desmos-sonification-lessons/)
- Desmos supports Test Mode, including a Test Mode PWA for managed Chromebooks (March 2026), and runs state assessments (Smarter Balanced) — [Desmos What's New](https://help.desmos.com/hc/en-us/articles/4405017454477--What-s-New-at-Desmos-Studio) (snippet); [Smarter Balanced](https://smarterbalanced.org/new-smarter-balanced-desmos-calculators-are-free-and-accessible-to-students/)

### Inferences
- Projections or "shadows" onto coordinate planes are standard in Plotly (`contours.*.project`) and Wolfram, but not a one-click feature in Desmos, GeoGebra or CalcPlot3D [background knowledge]. This is a cheap differentiator for Grafik 3D: project a curve or surface outline onto the xy, yz and xz planes.
- An intersection curve of two surfaces as a first-class object (numerically traced, rendered as a tube) is available in GeoGebra (Intersect/IntersectPath) but in Desmos only implicitly via translucency. Grafik 3D could add "intersect A and B" via marching cubes on f−g or by sampling, plus a "slice with plane z=c" control that draws the level curve on the surface and in a 2D inset (combining Desmos `{z=c}` with CalcPlot3D contours).
- Export gaps: neither Desmos nor CalcPlot3D is known for STL, OBJ or video export [background knowledge]. Since Grafik 3D is three.js-based, STLExporter, OBJExporter, GLTFExporter and canvas PNG export are low effort, and MediaRecorder WebM/GIF of slider animations is feasible.
- Accessibility: a screen-reader text summary of each object (type, domain, extrema, intersections) plus sonification of a curve's z(t) or a surface slice would be an unusual offering for 3D.

### Gaps
- Exact Desmos 3D syntax for color-by-height or color functions, contour lines on surfaces, and export formats (Desmos is believed to offer PNG screenshots only) was not verified.
- Embedding: Desmos API embedding of 3D and GeoGebra applet embedding exist [background knowledge], but no source was fetched.

## Q4. Syntax conventions

### Takeaway
Desmos uses natural math typing: implicit multiplication, user functions `f(x,y)=…`, reserved parameters (t for curves; u,v for surfaces), and `{}` restrictions. GeoGebra uses command syntax (`Surface(expr, expr, expr, u, a, b, v, c, d)`) alongside function input. CalcPlot3D uses form-based entry per object type and coordinate system.

### Cited Findings
- Desmos uses u and v as the surface parameters, e.g. `(cos u, sin v, u)` — [Desmos Help: Parametric](https://help.desmos.com/hc/en-us/articles/4406906208397-Parametric-Equations) (snippet)
- Desmos `{z=3}` restriction and `{…}` inequality combinations — [Desmos Help](https://help.desmos.com/hc/en-us/articles/19736835727885-Extending-from-2D-to-3D) (snippet)
- GeoGebra example torus: `Surface((R + r cos(u)) cos(v), (R + r cos(u)) sin(v), r sin(u), u, 0, 2π, v, 0, 2π)`, with a rule that x, y, z cannot be parameter names — [GeoGebra Manual: Surface](https://geogebra.github.io/docs/manual/en/commands/Surface/)
- CalcPlot3D has separate input modes for cylindrical (r=f(θ,z)), spherical (ρ=f(θ,φ)) and x=f(y,z)/y=f(x,z) — [CalcPlot3D](https://c3d.libretexts.org/CalcPlot3D/index.html)
- Desmos supports lists of points; at launch there were no nested lists — [Desmos blog](https://blog.desmos.com/articles/beta-3d-release); [bvisness](https://bvisness.me/desmos/)

### Inferences
- [background knowledge] Desmos also supports list ranges `[1...10]`, `\sum`, `\int`, piecewise `{cond: a, b}`, and built-ins like `cross`, `dot`, `length`, `normalize`, `vector(p,q)`. Wolfram uses `{x,a,b}` iteration specs. Grafik 3D (math.js + MathLive) should accept Desmos-style input because students migrate from Desmos: implicit multiplication, `{}` restrictions, `[1...n]` lists, piecewise braces, ρ/θ/φ coordinate modes and u,v/t parameter conventions.

### Gaps
- Desmos 3D's full built-in function list was not verified (help pages blocked).

## Q5. Recent (2024–2026) entrants and updates

### Takeaway
Desmos 3D is iterating incrementally (2026: actions on 3D objects, Test Mode PWA, keyboard reordering). GeoGebra 3D keeps shipping builds (Dec 2025, command autocomplete). The new wave is AI natural-language graphers (Graphgpt, 8gwifi, Equation.io in ChatGPT), which translate text into expressions and plot them with a deterministic engine.

### Cited Findings
- Desmos 2026 updates (actions on 3D segments, vectors, spheres and triangles; Test Mode PWA; keyboard reorder) — [Desmos What's New](https://help.desmos.com/hc/en-us/articles/4405017454477--What-s-New-at-Desmos-Studio) (snippet)
- GeoGebra 3D Android 5.2.909.9 (Dec 2025), with autocomplete — [APKMirror](https://www.apkmirror.com/apk/geogebra/geogebra-3d-calculator/) (unofficial)
- AI graphers: Graphgpt (Nov 2025) — [Product Hunt](https://www.producthunt.com/products/2d-3d-statistical-graphs/launches/graphgpt-2d-3d-stats-econs-graphs); 8gwifi — [8gwifi](https://8gwifi.org/graphing-calculator.jsp); Equation.io ChatGPT app — [ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6abeeccb394081918a1bc17f2c72b341)

### Inferences
- An "AI → expression" layer (prompts like "plot the intersection of the cylinder x²+y²=1 and the plane z=y" in Turkish or English) on top of Grafik 3D's deterministic engine matches the 2025–2026 trend. The safe design is that the AI only emits editable expressions, as 8gwifi describes.
- Prioritized ideas for Grafik 3D:
  1. Vector fields plus points, vectors and segments as objects.
  2. Inequality regions and solids, with `{}` domain restrictions.
  3. A CalcPlot3D-style draggable point with tangent plane, gradient and directional derivative.
  4. A z=c slice and contour lines on surfaces, with projection onto the floor.
  5. An intersection-curve object.
  6. Cylindrical and spherical input modes.
  7. Color-by-height and opacity per object.
  8. STL/OBJ/GLB/PNG and WebM export.
  9. Slider animation.
  10. 3D accessibility (text descriptions, sonification).
  11. AI natural-language input in TR/EN.

### Gaps
- No major vendor (Desmos or GeoGebra) AI-graphing announcement was found for 2025–2026. No verified feature lists or user metrics exist for the AI newcomers.

## Elle kontrol, Aralık 2026 (desmos.com/3d)
- Yerel vektör alanı yok (tuple değerli fonksiyon çizilmiyor, `∇` yok); `vector(P, P+…)` nokta listesiyle 1331 ok hızlı çiziliyor.
- Renk fonksiyonu var: `C=hsv(60z+180,1,1)` yüzey stil menüsünden seçilince z'ye göre boyuyor.
- Dışa aktarma: yalnızca PNG ("Export Image") ve paylaşım bağlantısı; STL/OBJ/glTF/video yok.
