# UI / Interaction Design for Interactive Math & Physics Visualization (Grafik 3D, as of Oct 2026)

Scope note: Facts with inline links come from sources fetched or searched during this research (Oct 2026). Items under "Inferences" are design and implementation judgments built on those findings plus general practitioner knowledge of React and three.js. They are not cited facts. The effort estimates (S ≈ ≤2 days, M ≈ 3–7 days, L ≈ 2+ weeks for one developer) are judgments too.

---

## 1. What makes reference tools feel great (Desmos 2D/3D, GeoGebra, explorables, Manim, Brilliant, Mathigon, Shadertoy)

### Takeaway
The best tools pair a familiar, low-friction input model with immediate, continuous feedback, so every edit or drag updates the picture instantly. They also add playful entry points such as galleries, quests and challenges, which lower the cost of starting. Desmos 3D chose to reuse its 2D interaction model ("sliders work just as they do") instead of inventing new UI, then layered on quests and a gallery.

### Cited Findings
- Desmos 3D (beta, announced Sept 28 2023) reuses the 2D calculator's behavior: "Many of your favorite features will work just as they do in the Graphing Calculator," including sliders. It describes rotating the view to reveal hidden structure, such as a list of points forming a shape, as a core interaction. — [Desmos blog: Introducing 3D Calculator (Beta)](https://blog.desmos.com/articles/beta-3d-release)
- Desmos 3D launched with "Quests", open-ended challenges with goals and no single correct method that encourage few equations or original solutions, plus a 3D Graph Gallery of examples. Its stated motivation is building intuition for 3D math that is rarely taught in K-12. — [Desmos blog](https://blog.desmos.com/articles/beta-3d-release); [Rubicon Online review](https://www.rubiconline.com/software-review-launch-of-desmos-3d-brings-a-new-spark-to-schilling/)
- The 3D calculator added cross products, partial derivatives and two-parameter parametric surfaces on top of the 2D engine (secondary source). — [Wikipedia (Desmos), via mirror](https://www.wikipedia.org/wiki/Desmos)
- Desmos shipped "Points of Interest" (auto-marked intercepts/extrema/intersections, shown with coordinates on click) and an easy-access "Projector Mode" (thicker lines, larger text for classroom display). — [Desmos blog: Points of Interest & Projector Mode](https://blog.desmos.com/articles/demos-calculator-updates-points-of-interest-projector-mo/)
- Bret Victor's "Learnable Programming" (2012) argues that a good system is designed to encourage particular ways of thinking, with all features built cohesively around that purpose. It also argues that live coding alone "misses the point". One principle is "make meaning transparent", for example labeling parameters inline. — [worrydream.com/LearnableProgramming](https://worrydream.com/LearnableProgramming); [MetaFilter summary](https://www.metafilter.com/120325/Learnable-Programming)
- Victor's 2011 "Explorable Explanations" essay coined the term. It argues that text should be "an environment to think in", where the reader's line of thought becomes visible and manipulable. He built Tangle, a library for "reactive documents" (numbers in prose that you drag to change). — [Wikipedia: Bret Victor](https://en.wikipedia.org/wiki/Bret_Victor); [UTS overview](https://educationexpress.uts.edu.au/blog/2018/09/12/all-about-explorable-explanations/)
- Bartosz Ciechanowski's articles (cameras and lenses, watches, engines) are praised for letting readers drag and rotate objects inline while reading. Observers note the very high labor cost. I found no primary write-up of his tooling. — [statusq.org](https://statusq.org/archives/2022/06/28/)

### Inferences (patterns + implementation notes for Grafik 3D)
- **Immediate feedback on every keystroke** (Desmos core). Re-evaluate the surface on each MathLive `input` event, debounced about 50–100 ms for heavy meshes. Show the parse error inline under the field rather than in a modal, and keep the last valid mesh visible (dimmed) while the input is invalid so the scene never "blinks out". Effort S.
- **Inline slider auto-creation**: when the user types an undefined symbol (`a`), show an "add slider: a" chip, as Desmos does. Effort S–M.
- **Direct manipulation of points on surfaces**: raycast against the surface mesh and constrain the dragged point to `(x, y, f(x,y))`. For a free 3D point, drag in a plane parallel to the screen, or along one axis while Shift is held. Show live coordinates in a small HUD label (CSS2DRenderer or an HTML overlay) next to the point. This is the most "wow per line of code" feature. Effort M.
- **Linked views**: hovering an object in the left list highlights it in the scene (outline or emissive boost, others dimmed to about 30% opacity), and the reverse. This is focus+context. Effort S.
- **Hover/click tooltips with coordinates**, modeled on Desmos "Points of Interest". On surface hover, show (x, y, z) plus optionally the normal or gradient. Precompute and offer markers for critical points, where ∇f≈0 can be found numerically on the grid. Effort M.
- **Morphing transitions when equations change**: if old and new surfaces share the same parametric grid (u, v resolution), tween vertex positions over about 300–500 ms (lerp the position attribute, or compute in the vertex shader with a `uMix` uniform). Respect `prefers-reduced-motion`. This is the Manim-like "Transform" feel. Effort M.
- **Command palette (Cmd/Ctrl-K)** for "add surface / add vector / preset view / record / share / toggle theme". Use the `cmdk` React library. Effort S. Add a keyboard-shortcut cheat sheet on `?`. Undo/redo: if state is already serializable for URL sharing, keep a bounded history stack of state snapshots (or use Immer patches), bound to Cmd-Z and Shift-Cmd-Z. Effort S–M.
- **Progressive disclosure**: object rows show only the expression, the color swatch and a visibility toggle. Domain, resolution, opacity and material options sit behind a "⋯" or expand chevron.
- **Example gallery + "quests"**: a startup gallery of about 12 curated scenes (saddle, torus, helix, Lorenz attractor, electric dipole field, projectile, etc.) as thumbnails. Each is just a share URL, so the existing URL system supports it at no extra cost. Effort S. Quests or challenges (for example, "make a surface whose level curves are circles") reuse the same state plus a checker function. Effort M.
- **Shadertoy-style "wow" demos**: a few GPU-heavy gallery pieces (implicit surfaces via raymarching, animated wave fields) act as attractors. Keep them opt-in so low-end phones are not penalized.

### Gaps
- No primary design write-ups from Brilliant, Mathigon/Polypad or Observable were retrieved in this pass. Their patterns (Brilliant's short interactive steps, Polypad's manipulatives) are described from general knowledge only.
- Bartosz Ciechanowski's implementation details (he reportedly hand-writes WebGL) are not confirmed by a primary source here.

---

## 2. Animation & storytelling (play buttons, camera paths, lecture mode, guided tours, embedding)

### Takeaway
Desmos-style slider animation (play/pause, speed, loop modes) and a projector/presentation mode are well-established expectations. Classroom pacing (teacher controls which step students see) is the proven storytelling primitive in Desmos Classroom. Keyframed camera paths plus step lists turn Grafik 3D scenes into lectures.

### Cited Findings
- Desmos provides a one-click Projector Mode for classroom display. — [Desmos blog](https://blog.desmos.com/articles/demos-calculator-updates-points-of-interest-projector-mo/)
- Desmos Classroom pacing lets teachers restrict which screens are accessible and switch between teacher- and student-paced modes. For example, a teacher holds students on slides 1–6 until ready to reveal a takeaway on slide 7. — [Uncommon Schools Desmos playbook (2021)](https://uncommonschools.org/wp-content/uploads/2021/02/20210211_Impact_DESMOSDataFeaturesPlaybook.pdf); [Shakopee guide](https://shakopee.helpjuice.com/en_US/172698-digital-learning-tools/desmos-activity-builder)

### Inferences
- **Slider play controls**: ▶ button per slider with a modes menu (loop ↻, once →, ping-pong ↔, increasing only) and a speed multiplier (×0.25–×4), as Desmos does. Drive these from one `requestAnimationFrame` clock in a store (Zustand or similar) so recording can step the same clock deterministically. Effort S.
- **Global timeline `t`**: a reserved parameter `t` with a bottom timeline scrubber gives physics templates (projectile, pendulum, waves) a shared time. Effort M.
- **Camera keyframes**: "Add camera keyframe" stores {position, target, fov}. Play interpolates position along a Catmull-Rom curve and slerps orientation, with ease-in-out. The existing preset views become keyframes for free. Effort M.
- **Presentation / lecture mode**: a full-screen scene, hidden list, large type and a step list (each step = state diff + camera keyframe + caption) advanced with arrow keys or a clicker (PageDown). Serialize the steps into the share URL, or into a JSON file when it is too long. Effort M–L.
- **Guided tours / tutorial mode**: anchor tooltips with a spotlight effect (react-joyride or a custom implementation) for the UI tour, plus in-scene "coach marks" pointing at 3D positions projected to screen space. Keep tours short (≤5 steps), skippable and resumable. Effort M.
- **Embedding**: an `?embed=1` URL mode with minimal chrome (no list, small "Open in Grafik 3D" badge) inside an iframe. That covers Google Slides (via a link), PowerPoint (Web Viewer add-in), Moodle and Canvas LMS (iframe HTML). LTI integration is a much larger effort and can be deferred. Effort S for embed mode.

### Gaps
- No sources found on how Manim/3Blue1Brown-style "narrated recording" UX is implemented in web tools. Narration capture (microphone plus canvas) is technically possible via MediaRecorder with an audio track, but I found no product examples.

---

## 3. Video / GIF capture UX and platform support (MediaRecorder vs WebCodecs)

### Takeaway
As of 2026, WebCodecs is fully supported in Safari 26+ (macOS and iOS), Chrome and Firefox 130+. That makes a frame-accurate WebCodecs + MP4 muxer pipeline (for example Mediabunny) the best primary path, with MediaRecorder as a fallback. Safari's MediaRecorder has historically produced MP4/H.264 and gained WebM/VP9/HEVC/AV1 in iOS 18.4, but there are reported bugs with canvas-only (no-audio) MP4 recording.

### Cited Findings
- caniuse: WebCodecs is **Supported in Safari 26.0+ (desktop and iOS)**, Partial in Safari 16.4–18.7, and supported in Firefox desktop 130+. The page does not break down VideoEncoder vs AudioEncoder for the partial range. — [caniuse.com/webcodecs](https://caniuse.com/webcodecs)
- WebCodecs exposes `VideoEncoder` and `VideoDecoder`, and `VideoFrame` can be constructed from a canvas. — [MDN WebCodecs](https://developer.mozilla.org/Web/API/WebCodecs_API); [Chrome WebCodecs article](https://developer.chrome.com/en/articles/webcodecs)
- Safari's MediaRecorder (default since iOS 14.3) records MP4 with H.264 and AAC and can take a canvas-generated track as input (older WebKit post). — [WebKit blog: MediaRecorder API](https://webkit.org/blog/11353/mediarecorder-api/)
- iOS 18.4+ MediaRecorder: containers mp4 and webm, video H.264/VP8/VP9/HEVC/AV1 (AV1 hardware-dependent), audio AAC/Opus. — [addpipe MediaRecorder demo table](https://addpipe.com/media-recorder-api-demo/)
- A WebKit bug (March 2025) reported MP4 MediaRecorder output not playing back on iOS 18.4 beta. It was marked a duplicate of bug 288459, and the fix status is unconfirmed. — [WebKit Bugzilla 290002](https://bugs.webkit.org/show_bug.cgi?id=290002)
- A third-party project reported that on Safari 17/18, `canvas.captureStream()` recorded to MP4/H.264 **without an audio track** produced an empty container even though `isTypeSupported` returned true, and worked around it by preferring WebM. This is a single report. — [ha-bosch-ebike release note](https://newreleases.io/project/github/Xunil99/ha-bosch-ebike/release/v1.15.3)
- Mediabunny is a zero-dependency, tree-shakable TypeScript media toolkit (successor to mp4-muxer/webm-muxer, MPL-2.0). It supports `Output` + `Mp4OutputFormat` + `CanvasSource` for hardware-accelerated canvas-to-MP4 via WebCodecs, plus live recording. Its API changed across versions (`QUALITY_HIGH` vs `new Quality('high')`). — [mediabunny.dev](https://mediabunny.dev/guide/introduction); [README 1.61.3](https://cdn.jsdelivr.net/npm/mediabunny@1.61.3/README.md)
- The `canvas-record` npm library builds on Mediabunny to write MP4/MOV/WebM/MKV from canvas. — [canvas-record WebCodecsEncoder.js](https://app.unpkg.com/canvas-record@5.5.1/files/src/encoders/WebCodecsEncoder.js)

### Inferences (recommended capture UX + architecture)
- **Pipeline**: offline, deterministic rendering. For each frame i, set the animation clock to i/fps, call `renderer.render()`, create `new VideoFrame(canvas, {timestamp})`, and send it to Mediabunny's `CanvasSource`. Output is smooth at 30/60 fps even on slow devices, since rendering does not have to keep up with real time. Fall back to `canvas.captureStream()` + MediaRecorder when `VideoEncoder` is missing (old Safari ≤18), and on Safari add a silent audio track or prefer WebM to avoid the reported empty-MP4 bug. Feature-detect with `VideoEncoder.isConfigSupported({codec:'avc1.42001f', ...})`. Effort M.
- **GIF**: encode from the same frame loop using gifenc or gif.js in a Web Worker. Cap at about 480 px wide, 15 fps, 5 s, and build a global palette from the first and middle frames to keep the file small. Offer "MP4 (recommended)" vs "GIF (larger, no sound)". Effort S–M.
- **Record UX**: a record button in the top bar opens a sheet with duration chips (5 s / 10 s / custom), aspect presets (16:9, 1:1, 9:16 for Reels/Shorts/TikTok, 4:5), resolution (720p/1080p), "include HUD/labels" and "include watermark" toggles, and what to animate (current playing sliders, camera orbit 360°, camera keyframe path). For live capture, show a 3-2-1 countdown, a red pulsing dot with elapsed time, and a progress ring. For offline render, show a progress bar ("Rendering frame 87/300"). Finish with a preview player and Share (Web Share API Level 2 with files works on iOS/Android), Download, and Copy link to scene. Effort M.
- **Aspect ratio**: render to an offscreen render target or resize the canvas to the export size (for example 1080×1920) during export rather than cropping the live view, and show a safe-area overlay frame in the live view while the sheet is open.
- **Watermark**: draw the small "Grafik 3D" wordmark plus the short share URL into a 2D overlay canvas composited per frame (or as a three.js sprite in screen space). Default it on for social presets and allow turning it off. This doubles as a growth loop.

### Gaps
- No official WebKit/Safari 26 release note was found confirming VideoEncoder H.264 behaviour on iOS specifically, and caniuse lists only "supported". Test on a real iPhone (encoder limits, max resolution, memory) before committing.
- Fix status of WebKit bug 288459/290002 unknown.

---

## 4. Visual polish (palette, themes, typography, materials, depth cues, chrome)

### Takeaway
Use a colorblind-safe categorical palette (Okabe–Ito, 8 colors) for object colors. Never rely on hue alone: also use line style, labels and opacity. A projector-friendly mode with thicker lines and bigger text is a proven Desmos feature.

### Cited Findings
- The Okabe–Ito palette (8 colors: orange, sky blue, bluish green, yellow, blue, vermillion, reddish purple, black) was designed by Okabe & Ito for color-universal design and popularized by Wong (2011). It is widely recommended for categorical scientific figures. Recycling colors beyond 8 defeats its purpose, so don't rely on hue alone. These sources are secondary; the claimed Nature Methods endorsement is unverified. — [plotstyle docs](https://plotstyle.readthedocs.io/en/stable/guides/palettes.html); [factoextra docs](https://rdrr.io/cran/factoextra/man/factoextra_palette.html); [conceptviz guide](https://conceptviz.app/blog/scientific-color-palette-for-research-papers-and-posters)
- Okabe–Ito hex values (standard, widely reproduced): #E69F00, #56B4E9, #009E73, #F0E442, #0072B2, #D55E00, #CC79A7, #000000. — [Okabe-Ito hex reference](https://dev.conceptviz.app/fr/blog/okabe-ito-palette-hex-codes-complete-reference)
- Viridis and Paul Tol's palettes are suggested for continuous data (height/curvature colormaps). — [plotstyle docs](https://plotstyle.readthedocs.io/en/stable/guides/palettes.html)
- Desmos Projector Mode increases line thickness and text size for projection. — [Desmos blog](https://blog.desmos.com/articles/demos-calculator-updates-points-of-interest-projector-mo/)

### Inferences (implementation notes)
- **Palette**: assign new objects colors cyclically from Okabe–Ito, skipping black in dark mode and yellow in light mode, where contrast is poor. Use Viridis (or Cividis for colorblind-safe use) for "color by z" surface colormaps. Expose a "colorblind-safe" toggle only if the default palette is not already safe; better to make the default safe.
- **Surface materials**: use `MeshStandardMaterial` with a hemisphere light plus one directional key light, and `side: DoubleSide` with a slightly different back-face tint (for example 20% darker) so the "inside" of surfaces reads clearly, which matters for math surfaces. A matcap option (`MeshMatcapMaterial`) gives consistent, cheap, lighting-independent shading that looks great on phones. Draw thin wireframe or isoparametric lines (u/v grid lines via shader `fract()` on the UVs) on top. These lines are a strong depth and shape cue and a Desmos 3D look.
- **Depth cues**: (1) a soft contact shadow on the floor plane (drei `ContactShadows`, or a baked shadow from an orthographic depth render, cheaper than real-time shadow maps); (2) dashed drop lines from points to the xy-plane and the axes, with coordinate ticks; (3) subtle fog (`scene.fog = new Fog(bg, near, far)`) fading far grid lines; (4) SSAO/N8AO only on desktop "high quality". Effort S–M each.
- **Grid/axes**: an infinite shader grid (fading with distance and with view angle near grazing), axes colored with a muted R/G/B convention (x red, y green, z blue, desaturated so they do not compete with user objects), and axis labels in HTML (CSS2D) using KaTeX/MathLive fonts so labels match the input typography.
- **Themes**: CSS variables for UI, and scene background, grid and axis colors from the same token set, switching with `prefers-color-scheme` plus a manual override. Add a projector/high-contrast preset (line width ×2, label size ×1.5, white background).
- **Minimal chrome**: overlay controls floating on the canvas (top-right view cube or gizmo, bottom-right zoom/reset), auto-hidden during recording and presentation.

### Gaps
- No empirical study found comparing matcap vs PBR vs flat shading for math surface comprehension.

---

## 5. Touch & mobile (gestures, haptics, math keyboard)

### Takeaway
No authoritative 2025–26 gesture standard was retrieved. The de facto 3D-web convention (OrbitControls/model-viewer) is one finger to orbit, two-finger pinch to zoom and two-finger drag to pan. Double-tap to reset or focus is common.

### Cited Findings
- model-viewer supports touch orbit/zoom and `ar-scale="fixed"` to stop scaling in AR. — [modelviewer.dev AR examples](https://modelviewer.dev/examples/augmentedreality/)

### Inferences
- Use three.js `OrbitControls` touch mapping (`touches = {ONE: ROTATE, TWO: DOLLY_PAN}`), enable damping, and add double-tap = animate back to the current preset view. Long-press on a surface = pin a coordinate tooltip. Set `touch-action: none` on the canvas only.
- **Conflict avoidance with the bottom sheet**: drags that start on the sheet handle must not orbit. Give the sheet snap points (peek with the expression only; half; full).
- **Haptics**: `navigator.vibrate` works on Android Chrome but not iOS Safari (general knowledge, not verified here). Use short pulses on slider snap-to-integer and when a dragged point snaps to a critical point. Treat haptics as progressive enhancement.
- **Math keyboard**: MathLive's virtual keyboard can be customized with layouts. Provide a "3D" layer (x y z t, ^, √, sin/cos, π, θ, ∂, vector brackets) and a numeric layer. Keep keys ≥44 px (WCAG 2.2 target size minimum is 24 px; 44 px is Apple HIG). When the keyboard opens, raise the sheet and shrink the canvas rather than covering the edited object.

### Gaps
- No usability study on 3D gesture conventions for math apps found. Haptics support on iOS Safari was not verified in this pass.

---

## 6. AR / XR (WebXR status, Quick Look / Scene Viewer, evidence)

### Takeaway
The cheapest high-impact AR path in 2026 is "View in AR": export the current surface to glTF (and USDZ for iOS), then launch Quick Look (iOS), Scene Viewer or WebXR (Android) through `<model-viewer>`. Full in-browser WebXR AR is not viable on Apple devices: visionOS Safari supports `immersive-vr` (enabled by default since visionOS 2), but `immersive-ar` remains unsupported or non-functional. Evidence for AR in geometry learning is positive but comes from small quasi-experimental studies.

### Cited Findings
- `<model-viewer>` `ar-modes` takes a prioritized list: `webxr` (in-browser AR, now the default), `scene-viewer` (Android app), `quick-look` (iOS). iOS Quick Look requires USDZ. model-viewer can **auto-generate the USDZ** when the AR button is tapped if no `ios-src` is given (auto-generation lacks animation support). WebXR needs HTTPS and the `xr-spatial-tracking` permission policy in iframes. — [modelviewer.dev AR example/docs](https://modelviewer.dev/examples/augmentedreality/); [docs mirror (tessl)](https://tessl.io/registry/tessl/npm-google--model-viewer/files/docs/ar.md)
- visionOS Safari launched WebXR behind a flag with `immersive-vr` and hand-tracking only (2023). WebXR became enabled by default in visionOS 2. — [Road to VR](https://roadtovr.com/apple-vision-pro-webxr-support-safari-model/); [UploadVR](https://uploadvr.com/visionos-2-apple-vision-pro-webxr)
- Apple forum responses state that `immersive-ar` is not supported on visionOS or iOS, and the flag is "non-functional". A developer reported `isSessionSupported('immersive-ar')` returning false (threads undated in results). — [Apple Dev Forums 743655](https://developer.apple.com/forums/thread/743655); [Apple Dev Forums 756850](https://developer.apple.com/forums/thread/756850)
- A 2026 forum thread reports a "WebXR Augmented Reality Module" toggle in Safari settings on visionOS 26.5. Enabling it did not produce AR on a test site (unverified user report). — [Apple Dev Forums 826845](https://developer.apple.com/forums/thread/826845)
- visionOS 26 adds "Spatial Browsing" (Reader-mode articles turned into immersive scenes). — [itechguides](https://www.itechguides.com/?p=887635)
- Evidence: a 2025 Spanish secondary-school quasi-experiment (GeoGebra 3D + AR, volumetric geometry, PSVT:R test) found significant gains in visualization and spatial rotation, plus higher motivation. — [Universidad de Murcia (digitum)](https://digitum.um.es/entities/publication/cd2ffbf0-e391-487f-8dd3-8affe02b4508); [RED article PDF](https://revistas.um.es/red/article/download/644051/384601/2624251)
- An Indonesian elementary study (n=30, 15 per group) reported significantly better solid-geometry outcomes with GeoGebra AR. A Van Hiele-based study reported positive effects but called for long-term research. A Czech/Slovak two-year design study (GeoGebra + AR/VR + 3D printing, future primary teachers) reported better engagement and spatial reasoning but initial resistance to the tools. Samples are small, designs non-randomized. — [Journal of Honai Math](https://journalfkipunipa.org/index.php/jhm/article/view/871); [ECEL paper](https://papers.academic-conferences.org/index.php/ecel/article/view/2893); [ejournal.tsb.ac.id](https://www.ejournal.tsb.ac.id/index.php/jpi/article/view/2900)

### Inferences
- **"View in AR" button**: export the current scene's meshes with three.js `GLTFExporter` (bake vertex colors, cap triangle count to about 100k, scale to about 30 cm). Then either (a) open a lightweight `<model-viewer>` overlay with `ar ar-modes="webxr scene-viewer quick-look"`, or (b) use three.js `USDZExporter` directly and an `<a rel="ar" href="blob.usdz">` for iOS Quick Look. Effort M (2–5 days), mostly export details (double-sided materials, colors, units). Animations and slider changes are lost, since the AR view is a static snapshot.
- **Full WebXR mode** (Quest browser, Android Chrome ARCore `immersive-ar`, Vision Pro `immersive-vr`): three.js `renderer.xr` + `ARButton`/`VRButton` gets a scene into a headset in about a day. Usable interaction (grab, scale, slider panels in 3D) is L. Defer.
- Pedagogically, "walk around the surface" is the claimed benefit. Evidence supports spatial-visualization gains for solids, but nothing specific to university multivariable calculus was found.

### Gaps
- No official WebKit statement for visionOS 26 / iOS 26 on `immersive-ar` was found. Current Quest Browser and Android Chrome WebXR feature status was not re-verified in this pass, but both have long supported WebXR (general knowledge).
- No studies on AR for university-level calculus or physics visualization found.

---

## 7. Accessibility (WCAG, audio trace, keyboard nav, reduced motion, sonification)

### Takeaway
Desmos (2D) is the benchmark: a screen-reader-friendly equation editor plus "audio trace" sonification (Alt/Option+T). Desmos's own help states that 3D lacks at least some of these accessibility settings. GeoGebra claims WCAG 2.2 AA with Tab-based object navigation and keyboard point movement, including 3D arrows plus PageUp/PageDown for z. That leaves a real differentiation opportunity for an accessible 3D grapher.

### Cited Findings
- Desmos audio trace lets users explore one equation or a whole system through sound. Activate with Alt+T (Windows) / Option+T (Mac) and press H to hear the graph. The equation editor reads expressions aloud and distinguishes "cosine" from "cos". — [Excelsior: Desmos accessibility](https://www.excelsior.edu/accessibility/desmos); [Illinois CITL guide](https://citl.illinois.edu/node/623); [Equatio how-to](https://academy.texthelp.com/equatio/howtos/using-desmos-accessibility-features-for-screenreader-users)
- Desmos help (as quoted in search results) states all its math tools **except Desmos 3D** include a setting to enlarge the display. An accessibility review dated 12/1/2025 notes features don't apply to polar graphs. I found no source showing audio trace in Desmos 3D. — [Desmos help: accessibility features](https://help.desmos.com/hc/en-us/articles/4404860698253) (page blocked our fetch; claim via search snippet); [Excelsior](https://www.excelsior.edu/accessibility/desmos)
- Perkins School for the Blind publishes Desmos sonification lesson materials. — [Perkins: Understanding Desmos sonification lessons](https://www.perkins.org/resource/understanding-desmos-sonification-lessons/)
- GeoGebra says it meets WCAG 2.2 AA (working toward AAA). Tab/Shift+Tab cycles objects in an author-defined order, +/- moves a point along its path object, and arrows move points and sliders. In 3D, arrows plus PageUp/PageDown (Fn+Up/Down on Mac) move points. "Selection allowed" off removes helper objects from the tab order. The `ReadText` command makes the screen reader speak. GeoGebra recommends NVDA/JAWS with Chrome or VoiceOver with Safari/Chrome. — [GeoGebra Help: Accessibility](https://help.geogebra.org/hc/en-us/articles/20048444963869-Accessibility); [ReadText command](https://wiki.geogebra.org/en/ReadText_Command)
- WCAG 2.2 (W3C Rec, Oct 2023) adds criteria including focus appearance, target size and accessible authentication. Complex images such as graphs need long descriptions or data tables beyond alt text. — [W3C WCAG 2.2](https://www.w3.org/TR/2023/REC-WCAG22-20231005/); [BOIA: complex graphics](https://www.boia.org/blog/beyond-alt-text-image-accessibility-for-complex-graphics)

### Inferences (implementation)
- **Keyboard model for the canvas**: make the canvas container `tabindex=0` with `role="application"` and an `aria-label` describing the scene. Arrows orbit, Shift+arrows pan, +/- zoom, 1–7 select preset views, Tab cycles scene objects (synced with list focus), and arrows move the selected point (PageUp/PageDown for z, matching GeoGebra). Effort M.
- **Live region**: an `aria-live="polite"` region announcing the selected object's description and the current point coordinates. Auto-generate text summaries ("Surface z = x² − y², saddle shape, range z ∈ [−4, 4], critical point at origin"). Effort M.
- **3D audio trace (differentiator)**: sonify a cross-section. The user picks the x- or y-slice and the trace walks along it, pitch ∝ z and stereo pan ∝ position, with a click at zero-crossings and a tone change at critical points (Web Audio `OscillatorNode` + `StereoPannerNode`). Effort M. No existing 3D product does this as far as found.
- **Reduced motion**: honor `prefers-reduced-motion`. Disable morph tweens, camera fly-tos (cut instead) and auto-rotate, and keep slider animation user-initiated only.
- **Contrast/size**: a projector/large mode (Desmos's gap for 3D) with focus rings meeting WCAG 2.2 Focus Appearance, and targets ≥24 px (2.5.8).

### Gaps
- No research found on screen-reader navigation of 3D surfaces specifically, and no 2025–26 Desmos 3D accessibility roadmap.
- Diagram Center guidance was not retrieved in this pass.

---

## 8. Collaboration / classroom

### Takeaway
Desmos Classroom's model is the standard to imitate at small scale: pacing (teacher locks screens), live overview of who is where, snapshots (project anonymized student work for discussion) and copyable or editable activity templates. Real-time co-editing is less important than "teacher sends a scene → students explore → teacher sees and shows responses".

### Cited Findings
- Desmos Classroom dashboard views: Snapshot, Summary, Teacher, Student. Features include overlay, response summary, anonymize, pacing/pause and snapshots. Teachers can order selected student responses across slides to present them. — [Galway open press guide](https://openpress.universityofgalway.ie/techtoolsforteaching/?p=264); [DeafTEC Desmos guide (2020)](https://deaftec.org/wp-content/uploads/2020/03/Metcalf-Desmos.pdf)
- The Summary tab shows who joined and which screen each student is on. Teachers can review individual work and give feedback. — [ATLAS ABE](https://atlasabe.org/news/desmos-interactive-and-engaging-online-instruction/)
- Activity Builder components include graphs with sliders, multiple choice, Polygraph, card sort, Marble Slides, media, ordered lists, short answer, sketch, tables and a computation layer. Teachers copy, edit and publish templates, which can be student- or teacher-paced. — [eCampusOntario chapter](https://ecampusontario.pressbooks.pub/techtoolsforteaching/chapter/26-using-activity-builder-by-desmos-to-engage-students-during-class/)

### Inferences
- **Phase 1 (no backend, S)**: "Assignment link" = share URL + a task prompt + an optional answer checker. Students submit by copying back a URL. Works offline-first and fits the PWA.
- **Phase 2 (M–L)**: lightweight rooms using a CRDT (Yjs) over a hosted relay (y-websocket, PartyKit/Cloudflare Durable Objects). The teacher sees a grid of student scene thumbnails and can "spotlight" one onto the projector. A pacing lock pushes a step index. Comments pinned to 3D positions (anchor = world coordinate) are a natural extension.
- **Versioning**: the undo stack plus named snapshots ("Save version") stored in IndexedDB. Each version is a URL, so it is cheap.

### Gaps
- No current (2025–26) official Desmos Classroom documentation retrieved, and the sources are teacher guides from 2020–2023.

---

## 9. AI assistance in math tools (2024–2026)

### Takeaway
Evidence from a large field experiment (Bastani et al., PNAS 2025) shows that unguarded GPT-4 access boosted practice performance but **reduced** later unassisted exam scores by 17%. A guarded tutor (hints, no direct answers) avoided the harm. AI features in Grafik 3D should therefore build scenes or give hints rather than hand out solutions. "Natural language → graph" is low-risk because the output is a visible, editable equation.

### Cited Findings
- Bastani et al., "Generative AI Without Guardrails Can Harm Learning" (PNAS 2025): about 1,000 Turkish high-school students, two GPT-4 tutors. Practice scores rose 48% (standard ChatGPT-like) and 127% (guarded tutor). On exams without AI, the unguarded group scored 17% lower than controls, while the guarded tutor largely mitigated the harm. — [SSRN abstract](https://papers.ssrn.com/abstract=4895486); [Stanford SCALE repository](https://scale.stanford.edu/ai/repository/generative-ai-can-harm-learning)
- I found no reliable source showing Desmos launched AI/natural-language graphing as of 2025–26. — (search: no results; noted as gap)

### Inferences
- **Safe, high-value AI features**: (1) "Describe a surface" → LLM returns MathLive-compatible LaTeX objects plus slider defs, which the user sees and can edit before accepting (diff preview). (2) "Explain this scene" → a plain-language description that doubles as the accessibility text summary. (3) A misconception hint mode for quests, giving hints only and never the final expression. (4) Physics template wizard ("projectile at 30°, 20 m/s") → parameterized template.
- **Risks**: hallucinated or incorrect math (validate by parsing, then show the rendered result before applying), over-reliance (the Bastani finding), cost and latency, privacy, and offline PWA mode (feature must degrade gracefully). Keep the LLM call server-side with a key proxy, or local with a small model; never ship an API key in the client.
- Effort: NL→graph with a schema-constrained response and validation is M. Tutor-style hinting with guardrails is L plus evaluation.

### Gaps
- No primary sources retrieved on GeoGebra's or Brilliant's 2025–26 AI features, or on studies of NL-to-graph tools specifically.

---

## Priority shortlist (inference, for the report writer)
1. Direct manipulation + coordinate HUD + linked hover (M), the biggest "wow".
2. WebCodecs/Mediabunny recorder with 9:16 presets, countdown, watermark and Web Share (M). Safari 26+ supports WebCodecs; keep a MediaRecorder fallback.
3. Morph transitions + slider play modes + camera keyframes → presentation mode (M–L).
4. Okabe–Ito palette, iso-lines, contact shadow, drop lines, projector mode (S–M).
5. Gallery + quests from share URLs (S–M).
6. Keyboard canvas navigation + live-region descriptions + 3D audio trace (M), a gap left by Desmos 3D.
7. "View in AR" via GLTFExporter/USDZExporter + model-viewer (M). Full WebXR later.
8. AI: NL → editable equations with preview, hints-not-answers (M+).
