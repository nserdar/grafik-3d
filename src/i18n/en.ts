import type { Messages } from './tr.ts';

/** English UI strings. */
export const en: Messages = {
  appName: 'Grafik 3D',
  addObject: 'Add object',
  deleteObject: 'Delete',
  showObject: 'Show',
  hideObject: 'Hide',
  changeColor: 'Change color',
  equation: 'Equation',
  range: (name) => `${name} range`,
  addSlider: (name) => `Add slider for ${name}`,
  sliderMin: 'Slider minimum',
  sliderMax: 'Slider maximum',
  sliderValue: (name) => `Value of ${name}`,
  computeFailed: 'Could not be drawn',
  polarLabels: {
    cylindrical: 'Cylindrical surface · r = f(θ, z)',
    polar: 'Polar surface · z = f(r, θ)',
    spherical: 'Spherical surface · ρ = f(θ, φ)',
  },
  frenetLabel: 'Curve from curvature and torsion · κ(s), τ(s)',
  flowLabel: 'Flow trajectory · x′ = F(x)',
  notDrawnYet: 'Not drawn yet',
  invalidRange: 'Invalid range',
  invalidSlice: 'Slice position is not a number',
  length: 'length',

  probe: {
    curvature: 'Curvature',
    firstForm: 'I',
    secondForm: 'II',
    umbilic:
      'Umbilic point: every direction is principal (κ₁ = κ₂); principal directions undefined.',
    pointType: {
      elliptic: 'Elliptic point (K > 0): the Dupin indicatrix is an ellipse.',
      hyperbolic:
        'Hyperbolic point (K < 0): Dupin is a pair of conjugate hyperbolas; the gaps are asymptotic directions.',
      parabolic: 'Parabolic point (K = 0): Dupin is a pair of parallel lines.',
      planar: 'Planar point (κ₁ = κ₂ = 0).',
    },
    euler: 'Euler: κ(θ) = κ₁ cos²θ + κ₂ sin²θ',
    eulerValue: (deg, k) => `θ = ${deg}° → κ(θ) = ${k}`,
    eulerHint:
      'Tap a direction on the dial or turn it with ← → (θ is measured from the κ₁ direction).',
    shape: 'Curvature detail (principal directions, Dupin, Euler)',
    toggle: 'Tangent plane and derivatives',
    title: (row: number) => `Probe · row ${row}`,
    plane: 'Tangent plane',
    hint: 'Drag the point or click the surface/curve; turn the blue tip to change direction (on z = f(x, y)). On a parametric surface the arrows are the tangent vectors rᵤ and rᵥ.',
    curveToggle: 'Frenet frame and curvature',
    frame: 'Frame',
    frenet: 'Frenet (T, N, B)',
    bishop: 'Bishop (T, M₁, M₂)',
    along: 'Along the curve',
    thetaHint: '(from M₁ to N)',
    cusp: '|r′| = 0: T is undefined (possibly a cusp).',
    straight: 'κ ≈ 0: the curve is straight here; N, B, τ and the osculating circle are undefined.',
  },

  flux: {
    toggle: 'Divergence probe',
    title: (row: number) => `Divergence · row ${row}`,
    shape: 'Probe shape',
    cube: 'Cube',
    sphere: 'Sphere',
    size: 'Size',
    view: 'Surface color',
    views: { total: 'F·n', x: 'P nₓ', y: 'Q n_y', z: 'R n_z' },
    center: 'Center',
    atCenter: '(at center)',
    exact: 'at center',
    inward: 'in',
    outward: 'out',
    hint: 'Drag the yellow center; shrink the size and Φ/V → div F.',
  },

  curl: {
    toggle: 'Curl probe (paddle wheel)',
    title: (row: number) => `Curl · row ${row}`,
    axis: 'Wheel axis',
    axes: { x: 'x axis', y: 'y axis', z: 'z axis', curl: 'along curl F', custom: 'Free' },
    radius: 'Loop radius',
    spin: 'Spin',
    along: 'along the loop',
    against: 'against',
    hint: 'Drag the yellow center and pink axis tip; shrink the loop and Γ/πr² → (curl F)·n.',
  },

  integral: {
    agree: (thm: string) => `✓ ${thm} theorem: both sides agree`,
    mismatch: (d: string) => `✗ The two sides differ (by ${d})`,
    notClosed: (s: string) =>
      `${s} is not a closed surface: the divergence theorem needs a closed surface (counterexample).`,
    singular: (f: string) =>
      `${f} blows up or is undefined inside the surface: the theorem needs the field to be differentiable throughout the region (singular point counterexample).`,
    undefinedValue: 'The integrand is undefined somewhere; check the ranges or the field.',
    ampere: (i: string) => `Ampère's law: I_enc = ∮B·dl / 4π = ${i}`,
    openLoop: (c: string) => `${c} is not closed: Ampère's law needs a closed loop.`,
    stokesHint: (f: string, s: string) =>
      `Stokes' theorem needs ${f} to be differentiable everywhere on ${s}: the field may be undefined or singular somewhere on the surface (for example along an axis).`,
    gaussLaw: (q: string) => `Gauss's law: Q_enc = Φ / 4π = ${q}`,
    chargesNote:
      'Point charges are singular points: ∇·E = 0 away from them, so the volume integral misses them; the flux depends only on the enclosed charges (units with k = 1).',
  },

  faraday: {
    along: (s: string) =>
      `ε > 0: Φ is decreasing. The induced current circulates along ∂${s} in the positive sense (right hand about r_u × r_v) and opposes the decrease (Lenz).`,
    against: (s: string) =>
      `ε < 0: Φ is increasing. The induced current circulates against ∂${s} and opposes the increase (Lenz).`,
    none: 'ε ≈ 0: the flux is not changing right now, no induced current.',
    plotLabel: (q: string, t: string, lo: string, hi: string) =>
      `${q}(${t}) plot from ${lo} to ${hi}; press and drag to move ${t}`,
    undefinedSamples:
      'The flux is undefined for some T (the field may be singular on the surface); the plot breaks there.',
    hint: (t: string) =>
      `Play ${t} like time: write the magnet or the loop in terms of ${t}. The plot covers the slider's whole range (μ₀/4π = 1).`,
  },

  frenet: {
    readout: (l: string, gap: string) => `L = ${l} · closing gap |r(L) − r(0)| = ${gap}`,
    stopped: (l: string) => `κ or τ is undefined at s = ${l}: the curve ends there.`,
    drift: 'frame orthonormality drift',
    hint: 'Fundamental theorem of curves: κ(s) > 0 and τ(s) determine the curve up to a rigid motion. The Frenet–Serret equations are solved with RK4 over the s range; the curve starts at the origin heading along x, first normal along y. Constant κ, τ: helix; τ = 0: plane curve; κ = s: clothoid.',
  },
  particle: {
    drift: 'Energy balance error',
    driftHint:
      '|ΔK − W| / K_max: mismatch between kinetic energy change and work done by the field. Boris conserves energy in a pure magnetic field; RK4 with the same step drifts.',
    stopped:
      'The trajectory stopped early: the field is undefined somewhere (hit a charge or a wire).',
  },

  examples: {
    button: 'Examples',
    hint: 'The example replaces the list; use undo to go back. On classic surfaces, + adds it to the current scene.',
    add: (title) => `Add to the current scene: ${title}`,
    groups: {
      surfaces: 'Surfaces and curves',
      classics: 'Classic surfaces',
      calculus: 'Vector calculus',
      em: 'Electromagnetism',
      dynamics: 'Dynamical systems',
      robotics: 'Robotics: frames',
      traps: 'Trap fields',
    },
  },

  history: {
    undo: 'Undo',
    redo: 'Redo',
  },

  animation: {
    play: (name: string) => `Play ${name}`,
    pause: (name: string) => `Pause ${name}`,
    mode: 'Playback mode',
    speed: 'Speed',
    modes: { loop: 'Loop', once: 'Once', bounce: 'Back and forth' },
  },

  sections: {
    slice: 'Slice plane',
    noSlice: 'No slice',
    slicePlane: (axis: string) => `${axis} = c slice`,
    plane: 'Show plane',
    intersect: 'Intersection curve',
    noIntersect: 'No intersection',
    intersectRow: (row: number) => `Intersect with row ${row}`,
    projection: 'Projection:',
  },

  shading: {
    color: 'Color',
    solid: 'Solid color',
    height: 'By height',
    contours: 'Contours',
    grid: 'Grid',
    curvature: {
      K: 'Gaussian curvature K',
      H: 'Mean curvature H',
      k1: 'Principal curvature κ₁',
      k2: 'Principal curvature κ₂',
    },
    curvatureGroup: 'By curvature',
    curvatureHint:
      'Blue negative, white zero, red positive. The sign of H and κ depends on the normal (up for z = f(x, y); a sphere with outward normal has H = −1/r); K does not.',
    flow: {
      label: 'Flow texture (surface LIC)',
      field: 'Field',
      none: 'no field selected',
      legend: '|F tangential|',
      hint: 'The tangential projection of the chosen vector field onto the surface is textured by line integral convolution (LIC): streaks show the flow direction on the surface, colour the size of the tangential part. The field must be a named vector field row (e.g. F = (−y, x, 0)); wire (Biot–Savart) fields are not supported. The texture is traced on the (u, v) parameter grid; closed surfaces may show a seam; where the field is normal to the surface the texture stays noisy.',
    },
    distance: {
      label: 'Geodesic distance (heat method)',
      from: 'source',
      hint: 'Length of the shortest path along the surface from the source, via the heat method on the mesh (Crane et al. 2013): short heat flow, unit gradient field, Poisson. Works on implicit surfaces too. The source snaps to the nearest vertex (orange dot); dark bands are equal-distance lines. Error shrinks with mesh spacing; near boundaries and sharp corners it can be off by a few percent; separate pieces are grey.',
      readout: (p: string, step: string) => `source (${p}) · band spacing ${step}`,
    },
    net: {
      label: 'Curve net',
      none: 'No curve net',
      principal: 'Lines of curvature',
      asymptotic: 'Asymptotic curves',
      both: 'Curvature + asymptotic',
      asymptoticKey: 'asymptotic (K < 0)',
      hint: 'Lines of curvature are tangent to a principal direction (κ₁ or κ₂) at every point; asymptotic curves are tangent to the directions of zero normal curvature (II(w, w) = 0) and exist only where K < 0. Lines stop at umbilics (κ₁ = κ₂) and at the parabolic line (K = 0).',
    },
    opacity: 'Opacity',
    checkHint:
      'Numerical self-check: ∫∫K dA over the drawn part (exact K at the nodes, trapezoid rule). On a closed surface Gauss–Bonnet gives ∫∫K dA = 2πχ, with χ = V − E + F taken independently from the mesh topology. A minimal surface has H ≡ 0.',
    minimal: 'minimal',
    boundaryHint:
      'Gauss–Bonnet with boundary over the whole parameter (domain) rectangle: ∬K dA + ∮k_g ds + Σθ = 2π. Edges and corner turning angles from dual-number derivatives; the whole rectangle is used even if the box clips the plot.',
  },

  field: {
    length: 'Arrow length',
    linear: 'Proportional',
    normalize: 'Equal',
    log: 'Logarithmic',
    density: 'Arrows per axis',
    colorByMagnitude: 'Color by magnitude',
    slice: 'Slice',
    sliceNone: 'Whole box',
    slicePlane: (axis: string) => `${axis} =`,
    sliceAt: (axis: string) => `Slice position (${axis})`,
    magnitude: 'Magnitude scale',
    arrows: 'Arrows',
    helmholtz: {
      none: 'Helmholtz: the field itself',
      grad: 'Helmholtz: curl-free part −∇φ',
      solenoidal: 'Helmholtz: divergence-free part',
      hint: 'Helmholtz decomposition F = −∇φ + S: φ is the Newtonian potential of the source ∇·F inside the box (32³ cells, FFT); S = F + ∇φ is divergence-free. In a box the split is not unique; this is the free-space choice: for a field whose source stays in the box it gives exactly the gradient part. Accuracy depends on the cell size (~10% on fine detail). The div/curl map applies to the chosen part: curl of −∇φ and div of S should be ~0. Probes and integrals use F.',
    },
    curlArrows: 'curl F arrows',
    map: 'Slice color map',
    maps: {
      none: 'No color map',
      div: 'div F map',
      curl: '|curl F| map',
      magnitude: '|F| map',
      lic: 'Flow texture (LIC)',
    },
    licLog: 'log |F|',
    licLogHint:
      'Colour by the logarithm of |F|: weak regions stay distinguishable in fields with singularities such as charges and wires (the legend ends are still |F| values).',
    licNote: 'colour |F|, streaks show flow direction',
    licHint:
      'Line integral convolution (LIC): white noise is averaged along the field projected onto the slice plane, so the texture stretches along streamlines. Colour is |F| (range in the legend), brightness the texture. Where the field is perpendicular to the plane the texture stays noisy; the sense (forward/backward) cannot be read from the texture.',
    particles: {
      label: 'Particles (GPU)',
      count: 'Particle count',
      countLabel: (n: number) => `${n / 1024}K particles`,
      speed: 'Speed factor',
      hint: 'Thousands of particles flow along the field (the expression is translated to GLSL, RK2 steps on the GPU). Streak colour is |F| (viridis), length is speed. Speed is visually scaled: at the 95th percentile of |F| a particle travels ~15% of the box per second. With a slice plane chosen, particles stay in that plane (in-plane part of the field). Particles respawn when their life ends, they leave the box or hit an undefined value; the GPU computes in single precision.',
      wires: 'not for wire fields',
      unsupported: 'expression cannot run on the GPU',
    },
    mapPlane: 'Map plane',
    mapContours: 'Contours',
    mapContoursTitle:
      'Level lines on the map at multiples of a round step (including zero on the diverging scale)',
    streamlines: 'Streamlines',
    seeding: 'Seeding',
    seedings: {
      plane: 'Grid on plane',
      rake: 'Rake',
      click: 'By clicking',
      charges: 'From charges (flux-proportional)',
    },
    chargesHint: 'This many lines leave the largest charge; others get lines proportional to |q|.',
    equipotential: 'Equipotential surfaces',
    equipotentialCount: 'Levels per sign',
    seedPlane: 'Seed plane',
    seedCount: 'Number of seeds',
    rakeHint: 'Drag the blue ends in the scene.',
    clickHint: (n: number) => `Click the plane to add seeds (${n} seeds).`,
    clearSeeds: 'Clear',
  },

  toggleList: 'Expand/collapse list',

  language: {
    label: 'Language',
    switchTo: (name: string) => `Language: ${name}`,
  },

  share: {
    button: 'Copy link',
    copied: 'Link copied',
    manual: 'Copy the link:',
    close: 'Close',
  },

  geodesic: {
    toggle: 'Geodesic',
    title:
      'Geodesic shooting: the straightest path on the surface (RK45 in the u, v plane). On z = f(x, y) with the probe on, it starts at the probe point along its direction arrow; drag the probe to aim.',
    fromProbe: 'from the probe (drag the point and the direction arrow)',
    auto: 'auto',
    angle: 'Initial angle (degrees; on parametric surfaces measured from r_u in the tangent plane)',
    length: 'Arc length (empty: 1.5 × the box)',
    circles: 'Geodesic circles',
    circlesTitle:
      '24 geodesics at equal metric angles from the start, and geodesic circles at three radii (the largest is s/2 or 0.15 × the box)',
    readout: (s, drift, c0, c1) =>
      `s = ${s} · speed drift ${drift} · Clairaut L_z ${c0} → ${c1} (constant on a surface of revolution)`,
    mode: 'Geodesic mode',
    modes: { shoot: 'Shoot', connect: 'Two points', transport: 'Parallel transport' },
    connectHint:
      'Geodesic between two points: the initial angle and arc length from A are corrected with Newton until the end lands on B (shooting method). The geodesic may not be unique (two arcs on a sphere, many on a torus); the shortest of several initial guesses is shown, which need not be the shortest path.',
    connectReadout: (l: string, chord: string, it: number) =>
      `L = ${l} ≥ |AB| = ${chord} (chord) · Newton ${it} steps`,
    connectFailed: 'No geodesic found: the domain or the box may cut between the points.',
    transportHint:
      "Parallel transport: the tangent vector at angle θ is carried around the (u, v) circle of radius ρ centred at (u₀, v₀) without 'turning' on the surface. After one loop it has rotated by Δφ (holonomy); by Gauss–Bonnet, Δφ equals ∬K dA over the enclosed region (up to multiples of 360°). Zero on a plane or cylinder, positive on a sphere, negative on a saddle.",
    radius: 'ρ: radius of the (u, v) circle (empty: 0.15 of the range)',
    transportReadout: (dphi: string, k: string, drift: string) =>
      `holonomy Δφ = ${dphi}° · ∬K dA = ${k}° (Gauss–Bonnet) · |V| drift ${drift}`,
    transportFailed: 'The circle leaves the domain or passes a singular point: reduce ρ.',
    stops: {
      domain: 'left the parameter domain or the box',
      singular: 'stopped at a singular point',
    },
  },

  curveExtras: {
    label: 'Extras',
    evolute: 'Evolute',
    tantrix: 'Tantrix',
    comb: 'Curvature comb',
    sphere: 'Osculating sphere',
    darboux: 'Darboux',
    plot: 'κ(t), τ(t)',
    titles: {
      evolute: 'Evolute: the path of the centres of curvature r + N/κ',
      tantrix:
        'Tantrix: the trace of the unit tangent T(t) on the unit sphere (in the corner; tap the sphere to move the probe)',
      comb: 'Curvature comb: tooth length proportional to κ, pointing away from the centre of curvature',
      sphere: 'Osculating sphere: the sphere with third-order contact (none on a planar curve)',
      darboux:
        'Darboux vector ω = τT + κB: angular velocity of the Frenet frame (per unit arc length)',
      plot: 'Plot of curvature κ(t) and torsion τ(t); tap or drag on the plot to move the probe',
    },
    tantrixTitle: 'Tantrix T(t)',
    plotLabel: (name, lo, hi) => `${name} chart, from ${lo} to ${hi}; cursor at the probe's t`,
    sphereRow: (c, r) => `${c}  R = ${r}`,
    sphereNone: 'undefined (τ = 0: planar point)',
    darbouxRow: (w, n) => `${w}  |ω| = √(κ² + τ²) = ${n}`,
  },

  gauss: {
    toggle: 'Linked Gauss map (unit sphere in the corner)',
    title: 'Gauss map n(p)',
    label: 'Gauss',
    ratio: (r, k) => `image area / patch area = ${r}  (K = ${k})`,
    hint: "The sphere shows the image of the surface's unit normals (colour: height on the surface). Yellow: the patch around the probe; the area ratio approaches K, and on a saddle the image is reversed (negative). Tap the sphere: the probe moves to the point with that normal.",
  },

  cas: {
    label: 'Symbolic operations',
    hint: 'Symbolic integral, derivative, solve, factor, expand and simplify with the CortexJS Compute Engine. The engine loads in a separate worker on first use (a few MB, once). The result can be added as a new row; piecewise and logical expressions are not translated.',
    ops: {
      integrate: '∫ … d(variable)',
      derivative: '∂/∂(variable)',
      solve: 'Solve (for variable)',
      factor: 'Factor',
      expand: 'Expand',
      simplify: 'Simplify',
    },
    variable: 'Variable',
    run: 'Compute',
    running: 'Computing…',
    add: 'Add as row',
    unsupported:
      'This expression cannot be translated for the symbolic engine (piecewise or logical operator).',
    unsolved: 'No symbolic result found.',
    failed: 'Could not compute.',
    timeout: 'Did not finish within 10 seconds; stopped.',
  },

  level: {
    advanced: 'Advanced tools (differential geometry)',
    hint: 'The basic level (Calc III) reduces clutter: curvature colouring, probe shape, Gauss map, RMF frame, curve extras and geodesics only appear while switched on. Change it in the display settings (Aa).',
    more: (n) => `+ Advanced tools (${n})`,
    toggle: (on) => (on ? 'Switch to basic level (hide advanced tools)' : 'Show advanced tools'),
  },

  ik: {
    title: 'Inverse kinematics (planar, analytic)',
    show: 'Show target and solutions',
    target: 'Target',
    phi: 'Tip orientation φ (°)',
    up: 'Elbow up',
    down: 'Elbow down',
    apply: 'Apply',
    far: 'Target unreachable: beyond the reach of the arm (|w| > a₁ + a₂)',
    near: 'Target unreachable: too close to the base (|w| < |a₁ − a₂|)',
    hint: 'Law of cosines: cos q₂ = (x² + y² − a₁² − a₂²) / (2a₁a₂); both solutions (elbow up/down by the sign of q₂) are faint blue and orange ghosts in the scene. 3R: wrist point w = p − a₃(cos φ, sin φ), q₃ = φ − q₁ − q₂.',
    noSlider: 'No joint sliders (add them first)',
  },

  exercise: {
    create: 'Set up an exercise',
    createHint:
      'The current table becomes the answer; share the link. The answer sits compressed inside the link: this supports learning, it does not keep an assignment secret.',
    tableTitle: 'Assign frames: find the DH table',
    tipTitle: 'Predict: where is the tip?',
    tableIntro:
      'Match the faint purple target robot with your own table. Assign the frames as you like; the check compares T₀ₙ at six different poses.',
    tipIntro:
      'Work out the tip position from the table and joint values, then check. The robot is hidden.',
    check: 'Check',
    showAnswer: 'Show answer',
    hideAnswer: 'Hide answer',
    answer: 'Answer table',
    reveal: 'Show robot',
    hide: 'Hide robot',
    newQuestion: 'New question',
    guess: 'Guess',
    match: 'Correct: T₀ₙ equals the target at all six poses',
    position: 'The tip is right but the orientation differs: check α or θ of the last row',
    wrong: (diff) => `T₀ₙ differs from the target (largest difference ${diff})`,
    invalid: 'The table cannot be evaluated: a cell is broken or uses an undefined name',
    tipOk: (error) => `Correct (off by ${error})`,
    tipMiss: (error, tolerance) => `Off by ${error}; accepted below ${tolerance}`,
    tipAnswer: (tip) => `Actual tip: (${tip})`,
    remove: 'Remove exercise',
    removeHint: 'The table returns to the answer',
  },

  rotation: {
    title: 'Rotation representations',
    zyxHint: 'ZYX Euler (yaw ψ, pitch θ, roll φ): R = Rz(ψ)·Ry(θ)·Rx(φ)',
    zyzHint: 'ZYZ Euler: R = Rz(φ)·Ry(θ)·Rz(ψ), θ ∈ [0°, 180°]',
    axis: 'Axis-angle',
    axisHint: 'Angle θ about the unit axis k (Rodrigues); θ ∈ [0°, 180°]',
    quat: 'Quaternion',
    quatHint: 'Unit quaternion q = (w, x, y, z), w ≥ 0 (q and −q are the same rotation)',
    lockZYX: 'gimbal lock: θ = ±90°, only ψ ∓ φ is determined (φ set to 0)',
    lockZYZ: 'gimbal lock: θ = 0° or 180°, only φ ± ψ is determined (ψ set to 0)',
    nearLock: 'near gimbal lock: the outer angles are very sensitive to small rotations',
    lockHint:
      'The first and third rotations fall on the same axis: one degree of freedom is lost. Euler angles are not unique in this pose; quaternions and axis-angle are unaffected.',
  },

  robot: {
    joints: 'Joints',
    revolute: 'Revolute joint (θ variable)',
    prismatic: 'Prismatic joint (d variable)',
    jointSlider: (name) => `${name} joint value`,
    notSymbol: 'the variable cell is not a name (type e.g. q_1)',
    undefined: (name) => `${name} is undefined`,
    derived: 'derived parameter (no slider)',
    outOfLimits: (min, max) => `out of limits [${min}, ${max}]`,
    addSliders: (n) => `+ Joint sliders (${n})`,
    addSlidersHint:
      'Adds slider rows for undefined joint names with limits ±π (revolute) or [0, 1] (prismatic); the slider range of the row is the limit.',
    trace: 'Tip trace',
    traceHint: 'As the joints change (slider or playback) the path of the end effector is drawn.',
    clearTrace: 'Clear trace',
    jacobian: 'Jacobian arrows',
    jacobianHint:
      'Geometric Jacobian columns as arrows at the tip: J_v is the tip velocity for unit joint speed, J_ω the angular velocity contribution. Colours match the column headings below.',
    jacobianOff: 'off',
    trajectory: 'Trajectory (A → B)',
    trajectoryHint:
      'Point-to-point joint trajectory: all joints start and stop together. Cubic has an acceleration jump at the ends, quintic has zero velocity and acceleration there, trapezoidal (LSPB) has constant acceleration, cruise and deceleration. The path is straight in joint space; turn on the tip trace to see the tip path.',
    trajectoryStale: 'The trajectory does not match these joints.',
    trajectoryReset: 'Rebuild',
    profile: 'Profile',
    trajectorySpace: 'Path space',
    trajectorySpaceHint:
      'Joint space: each joint moves linearly from A to B (the tip traces a curve). Cartesian: the tip moves along the straight line A→B; joints come from inverse kinematics at every sample (DLS, warm-started from the previous solution) and the same time profile drives the path parameter. Joint speeds grow near singularities.',
    trajectorySpaces: { joint: 'Joint space', cartesian: 'Cartesian (straight tip)' },
    cartesianReadout: (len: string, dev: string, end: string) =>
      `Tip path is a straight line of length ${len}; largest deviation ${dev}, joint difference at B ${end}.`,
    cartesianEndWarn:
      'The tip reached B in a different joint configuration (e.g. elbow flipped) or limits got in the way.',
    profiles: { cubic: 'Cubic', quintic: 'Quintic', lspb: 'Trapezoidal (LSPB)' },
    duration: 'Duration (s)',
    blend: 'Blend ratio t_b/T',
    capture: 'Current',
    captureHint: 'Writes the current pose to this end',
    trajectoryLimits: 'A or B is outside the joint limits',
    trajectoryTime: 'Time cursor',
    trajectoryTable: 'q, q̇, q̈ at the cursor',
    trajectoryPeaks: (v, a) => `Largest |q̇| = ${v}, |q̈| = ${a} (longest joint)`,
    plotLabel: (name, lo, hi) => `${name} chart, from ${lo} to ${hi}`,
    workspace: 'Workspace',
    workspaceThousand: 'k points',
    workspaceHint:
      'Monte Carlo: joints are sampled uniformly within their limits and the tip of each pose is drawn (colour: manipulability w). Recomputed when the table or limits change, not with the joint sliders.',
    workspaceScale: 'Manipulability colour scale',
    workspaceStats: (count, reach, mean, near) =>
      `${count} points · farthest reach ${reach} · mean w ${mean} · near singular ${near}%`,
    workspacePending: 'Computing…',
    fitBounds: 'Fit the box to the cloud',
    fitBoundsHint: 'Sets the view range to contain the workspace and the base (can be undone).',
    workspaceFailed: 'The workspace could not be computed',
    workspaceWarning:
      'Density is not quality: dense regions are the image of uniform joint sampling; colour shows manipulability. The outline is only as good as the sampling, not an exact boundary.',
    ellipsoid: 'Ellipsoid',
    velocity: 'velocity',
    force: 'force',
    ellipsoidHint:
      'At the tip, from the position Jacobian J_v. The velocity ellipsoid holds the tip velocities from unit joint speed (semi-axes σᵢuᵢ); the force ellipsoid holds the tip forces balanced by unit joint torque (semi-axes uᵢ/σᵢ): same axes, reciprocal lengths. Force is capped at 0.3 × the box for display. Directions a planar arm can never reach are not counted.',
    velocityFormula: 'Velocity ellipsoid: ẋᵀ(JJᵀ)⁻¹ẋ ≤ 1',
    forceFormula: 'Force ellipsoid: fᵀ(JJᵀ)f ≤ 1',
    manipulability: (w, rank) => `w = √det(JJᵀ) = ${w} (rank ${rank})`,
    singular: 'Singular: the tip cannot move along the red arrow',
    nearSingular: 'Near singular: motion along the red arrow needs very large joint speeds',
    drag: 'Drag the tip (DLS)',
    dragHint:
      'Drag the yellow handle at the tip: adaptive damped least squares inverse kinematics writes the joint sliders (limits respected). If the target cannot be reached, a red line runs from the tip to it.',
    dragDisabled:
      'Each joint variable must be a separate parameter with a slider (add the joint sliders first).',
    dragOk: (error) => `on target (error ${error})`,
    dragMiss: (error) => `unreachable: nearest pose is ${error} away`,
    screw: {
      kind: 'Jacobian form',
      geometric: 'Geometric (tip velocity)',
      space: 'Space J_s (screw axes)',
      body: 'Body J_b (in the tip frame)',
      hint: 'Geometric: each column is the linear and angular velocity of the tip. Space J_s: the screw axes S = (ω, −ω × q) in the current configuration; the linear part is the velocity of the point at the space origin (v_tip = v_s + ω × p_tip). Body J_b = Ad_{T⁻¹} J_s: the same twists expressed in the tip frame.',
      poeTitle: 'Product of exponentials: T(q) = e^([S₁]q₁) ⋯ e^([Sₙ]qₙ) M (home q = 0)',
      poeHint:
        'Space screw axes and tip frame M at home (all joint variables 0). A revolute screw has pitch 0 and its axis is a line through a point. Prismatic: ω = 0, pitch ∞.',
      revolute: (axis: string, point: string, pitch: string) =>
        `revolute: axis ${axis}, point ${point}, pitch ${pitch}`,
      prismatic: (axis: string) => `prismatic: direction ${axis}, pitch ∞`,
      homeTip: (p: string) => `tip ${p}`,
      matches: (e: string) => `✓ PoE = DH (difference ${e})`,
      mismatch: (e: string) =>
        `⚠ PoE ≠ DH (difference ${e}): the joint variable may be scaled in its cell`,
      noHome:
        'PoE needs each joint variable to be a single name in its cell (like q₁); an expression (q₁ + π/2) leaves the home configuration ambiguous.',
    },
    poe: {
      title: 'Build from PoE (screw axes → DH)',
      hint: "Enter the space screw axes Sᵢ = (ω, v) and the home frame M; an equivalent standard DH table (with fixed base and tool rows if needed) replaces this robot's table. Revolute: |ω| = 1, v = −ω × q (zero pitch); prismatic: ω = 0, v the direction. Joint cells are plain q_i; the PoE home pose (θ = 0) becomes the sliders' start value: q_i = θ_i + offset.",
      screws: 'Sᵢ = ωx ωy ωz vx vy vz (one joint per line)',
      m: 'M (3 × 4: R | p)',
      apply: 'Build DH table',
      fill: 'Fill from current robot',
      fillHint:
        "This robot's screw axes and M (at home pose; at the current pose if home is undefined)",
      parseScrews: 'Each line needs 6 numbers (ω, v).',
      parseM: 'M needs 12 numbers (3 × 4) or 16 numbers (4 × 4).',
      notRigid: 'The rotation part of M is not orthonormal (det R must be 1).',
      pitch: (i: string) => `S${i}: ω · v ≠ 0 (helical screws are not supported).`,
      zero: (i: string) => `S${i} is the zero vector.`,
      urdf: 'Load URDF…',
      urdfHint:
        'Serial chain from a URDF file: joint origin/axis/limit are read and turned into screw axes and M at the home pose (visual meshes, mass and mimic are ignored). For branching models pick the tip link; limits go to the sliders.',
      urdfTip: 'Tip link',
      urdfTipOption: (link: string, n: string) => `${link} (${n} joints)`,
      urdfLoaded: (name: string, joints: string) =>
        `Read URDF "${name}": ${joints}. Apply with "Build DH table".`,
      urdfErrors: {
        xml: (d: string) => `Could not read the URDF (XML or a missing field${d ? `: ${d}` : ''}).`,
        noJoints: () => 'The URDF has no movable joints.',
        tree: (d: string) => `The links do not form a single-rooted tree${d ? ` (${d})` : ''}.`,
        type: (d: string) => `Unsupported joint type: ${d} (floating/planar).`,
        axis: (d: string) => `Zero joint axis: ${d}.`,
      },
      done: (n: string, f: string) =>
        `Built a ${n}-row DH table (${f} fixed rows); sliders at the home pose.`,
    },
    gravity: {
      toggle: 'Gravity torque',
      hint: 'Static holding torque G(q) = ∂V/∂q: the torque each joint must apply to hold the arm in this pose (g = 9.81 m/s² along −z). Model: each DH link is a uniform rod from the previous frame origin to its own, ρ = 1 kg/m (mass ρ√(a² + d²); a prismatic row does not count its variable d); weight arrows at the centres of mass in the scene.',
      payload: 'payload (kg)',
      payloadHint: 'Point payload at the tip (kg); shown with an orange arrow.',
      formula: 'τ = G(q) = Σ mᵢ g J_v,cᵢᵀ ẑ (holding torque)',
      summary: (m: string, v: string) =>
        `total mass ${m} kg · potential energy V = ${v} J (base z = 0)`,
    },
    jacobianMatrix: 'Jacobian matrix',
    jointColumn: (i) => `Joint ${i}`,
    preset: 'Preset robot',
    matrix: 'Shown transform',
    endFrame: (n) => `T₀${n} (tip)`,
    link: (i) => `A${i} = T${i - 1},${i} (link ${i})`,
    partial: (i) => `T₀${i}`,
  },

  dh: {
    thetaHint: 'θ: angle between the x axes about z (the variable of a revolute joint)',
    dHint: 'd: offset along z (the variable of a prismatic joint)',
    aHint: "a: link length along x (Craig's a_{i−1} in MDH)",
    alphaHint: "α: twist between the z axes about x (Craig's α_{i−1} in MDH)",
    joint: 'Joint',
    convention: 'Conv.',
    conventionHint:
      'DH (standard): A = Rz(θ) Tz(d) Tx(a) Rx(α). MDH (modified, Craig): A = Rx(α_{i−1}) Tx(a_{i−1}) Rz(θ) Tz(d). Selectable per row.',
    revolute: 'Revolute',
    prismatic: 'Prismatic',
    fixed: 'Fixed',
    remove: 'Remove',
    cell: (name, row) => `${name} (row ${row})`,
    jointOf: (row) => `Row ${row} joint type`,
    conventionOf: (row) => `Row ${row} convention`,
    removeRow: (row) => `Remove row ${row}`,
    addRow: '+ Joint',
    toStd: 'Convert to standard DH',
    toMdh: 'Convert to modified DH (Craig)',
    convertHint:
      'The table is expanded into elementary transforms and regrouped into the target pattern in order; T₀ₙ is preserved exactly (a fixed row is added at the start or end when needed).',
    check: (target, rows, diff, ok) =>
      `${ok ? '✓' : '⚠'} Equivalent ${target} table (${rows} rows) gives the same T₀ₙ: max difference ${diff}`,
    checkUnavailable: 'T₀ₙ equality check: the table cannot be evaluated',
    checkHint:
      'The table is converted to the other convention and both T₀ₙ are compared at the same joint values (largest entry difference).',
    joints: (n) => `${n} joints`,
    endFrame: 'End frame T₀ₙ',
    stepStart: 'Step by step',
    stepStop: 'Close step by step',
    stepHint:
      'The frame moves from the base to the tip one elementary transform at a time (DH: θ → d → a → α, MDH: α → a → θ → d); target frames are faint, joint axes (z) are thin lines. Hovering a row highlights its frame, hovering a frame highlights its row.',
    stepGroup: 'Step-by-step player',
    first: 'To start',
    prev: 'Previous step',
    play: 'Play',
    pause: 'Pause',
    next: 'Next step',
    last: 'To end',
    progress: 'Progress',
    stepLabel: (n, total, row, op, cell, value) =>
      `Step ${n}/${total} · row ${row}: ${op}(${cell} = ${value})`,
  },

  frame: {
    matrix: '4×4 homogeneous transform',
    cell: (i, j) => `Matrix (${i}, ${j})`,
    rigid: (angle) => `✓ rigid transform (RᵀR = I, det R = 1) · rotation ${angle}°`,
    notRigid: (error, det) =>
      `⚠ not rigid: max|RᵀR − I| = ${error}, det R = ${det} (axes distorted)`,
    checkHint:
      'Frame: the columns of R are the x, y, z axes (red, green, blue), the last column is the origin. Blending matrix entries linearly makes R non-orthogonal; slerp(A, B, s) interpolates the rotation with quaternions.',
  },

  selfCheck: {
    button: 'Numerical self-checks',
    title: 'Numerical self-checks',
    intro:
      "Surfaces with known answers go through the app's own drawing pipeline (parsing, dual derivatives, mesh). On closed surfaces Gauss–Bonnet: ∫∫K dA = 2πχ, with χ counted independently from the mesh topology.",
    case: 'Case',
    expected: 'Expected',
    computed: 'Computed',
    result: 'Result',
    pass: 'passed',
    fail: 'failed',
    running: 'Running…',
    summary: (passed, total) => `${passed}/${total} checks passed`,
    rerun: 'Run again',
    add: 'Add to scene',
    cases: {
      sphere: 'Sphere r = 2 (parametric)',
      torus: 'Torus R = 3, r = 1 (parametric)',
      implicitSphere: 'Sphere r = 3 (implicit)',
      implicitTorus: 'Torus R = 2, r = 1 (implicit)',
      catenoid: 'Catenoid (minimal)',
      helicoid: 'Helicoid (minimal)',
      pseudosphere: 'Pseudosphere (K ≡ −1)',
    },
  },

  ar: {
    button: 'View in AR',
    title: 'View in AR',
    intro: 'The scene is placed in your room as a real-size model (a static snapshot).',
    size: 'Size',
    table: 'Table (30 cm)',
    room: 'Room (1 m)',
    axes: 'Axes',
    preparing: 'Preparing the model…',
    empty: 'No visible surface to show.',
    quickLook: 'Open in AR (iPhone / iPad)',
    start: 'Start AR',
    noAr: 'This device has no AR. Scan the QR code with a phone or tablet, then tap "View in AR" when the scene opens.',
    qrTooLong: 'The scene is too large for a QR code; share the link instead.',
    download: 'Download model',
    hint: 'Point the phone at a surface (table, floor); tap when the ring appears.',
    placed: 'Tap elsewhere to move it.',
    exit: 'Exit',
    failed: (msg) => `Could not start AR: ${msg}`,
    iosColors: 'On iPhone/iPad, height colours are reduced to an average colour.',
    close: 'Close',
  },

  palette: {
    title: 'Command palette',
    placeholder: 'Search commands, rows or examples…',
    empty: 'No matching command.',
    groups: {
      rows: 'Rows',
      edit: 'Edit',
      view: 'View',
      tools: 'Tools',
      settings: 'Settings',
      examples: 'Examples',
      help: 'Help',
    },
    goToRow: (i, text) => `Row ${i}: ${text}`,
    focusCanvas: 'Focus the scene (keyboard navigation)',
    toggle: (label, on) => `${label}: ${on ? 'turn off' : 'turn on'}`,
    example: (title) => `Example: ${title}`,
    addExample: (title) => `Add to scene: ${title}`,
    shortcuts: 'Keyboard shortcuts',
  },

  shortcuts: {
    title: 'Keyboard shortcuts',
    general: 'General',
    palette: 'Command palette',
    undo: 'Undo',
    redo: 'Redo',
    help: 'This list',
    scene: 'Scene (when focused)',
    rotate: 'Rotate / tilt',
    zoom: 'Zoom in / out',
    pan: 'Pan',
    probeMove: 'Move the probe (t on a curve, u, v on a parametric surface)',
    probeTurn: 'Turn the probe direction (z = f(x, y))',
    views: 'Home view / preset views',
    fine: 'Fine step',
    describe: 'Read the scene summary',
    presentation: 'Presentation',
    steps: 'Previous / next step',
    ends: 'First / last step',
    exit: 'Exit presentation',
    close: 'Close',
  },

  sound: {
    listen: 'Listen',
    stop: 'Stop',
    title:
      'Audio trace: along the slice, pitch gives the height z and stereo the position; a tick at z = 0',
    slice: 'Audio slice',
    sliceValue: 'Slice value',
    duration: 'Duration',
    seconds: (s) => `${s} s`,
    notDrawn: 'The surface is not drawn yet.',
    unsupported: 'This browser cannot play audio.',
    empty: (slice) => `Audio trace (${slice}): the slice does not meet the surface.`,
    summary: (slice, max, min, crossings) =>
      `Audio trace finished (${slice}): highest ${max}, lowest ${min}; z = 0 crossings: ${crossings}.`,
  },

  a11y: {
    canvasRole: '3D scene',
    canvasLabel: 'Graph scene',
    keys: '← → rotate · ↑ ↓ tilt · + − zoom · W A S D pan · 0 home view · 1–4 preset views · J L I K move probe · [ ] probe direction · Shift fine step · ? summary',
    noProbe: 'No probe is on: tick “Tangent plane” or “Frenet frame and curvature” on a row.',
    probe: 'Probe',
    slope: 'slope',
    view: (azimuth, elevation, distance) =>
      `View: azimuth ${azimuth}°, elevation ${elevation}°, distance ${distance}`,
    summaryTitle: 'Scene summary',
    count: (n) => `${n} row${n === 1 ? '' : 's'}`,
    row: (i, text, status) => `Row ${i}: ${text}${status ? ` (${status})` : ''}`,
    hidden: 'hidden',
    empty: 'empty',
    changed: (i, text) => `Row ${i} updated: ${text}`,
    added: (i) => `Row ${i} added`,
    removed: 'Row deleted',
    error: (i, message) => `Row ${i}: ${message}`,
    display: 'Display settings',
    largeText: 'Large text',
    projector: 'Projector theme (light, high contrast)',
    depthCues: 'Depth cues',
    shadow: 'Contact shadow',
    dropLines: 'Drop lines from points',
    labels: 'Name labels (points, frames, robots)',
    fog: 'Fog (distant parts fade)',
    oit: 'Advanced transparency (overlapping translucent surfaces)',
  },

  present: {
    button: 'Presentation',
    title: 'Presentation',
    hint: 'Each step stores the rows, the view box and the camera. Between steps the camera glides and surfaces on the same grid morph into each other.',
    step: (n) => `Step ${n}`,
    add: 'Add the current scene as a step',
    replace: 'Update this step with the current scene',
    remove: 'Delete step',
    up: 'Move up',
    down: 'Move down',
    empty: 'No steps yet.',
    start: 'Start presentation',
    exit: 'Exit presentation',
    prev: 'Previous step',
    next: 'Next step',
    counter: (k, n) => `${k} / ${n}`,
    keys: '← → steps · Esc exit',
    embed: 'Embed code',
    embedHint: 'Paste into your page: the scene (and its steps) is shown without the panel.',
    copy: 'Copy',
    copied: 'Copied',
    openFull: 'Open in Grafik 3D',
  },

  export: {
    button: 'Export',
    title: 'Export',
    image: 'Image (PNG)',
    scale: 'Scale',
    transparent: 'Transparent background',
    downloadPng: 'Download PNG',
    downloadSvg: 'Download SVG (vector)',
    svgHint:
      'The current view as vectors: triangles are projected from the camera and sorted far to near (hidden surfaces are covered by those in front), axes with their letters. Surface grid/contour lines, labels and shadows are not included; ordering is approximate where surfaces intersect. Dense meshes can make large files.',
    svgSummary: (n: string) => `${n} triangles`,
    model: '3D model',
    format: 'Format',
    sizeMm: 'Size (mm)',
    thicknessMm: 'Thickness (mm)',
    thicknessHint:
      'Open surfaces are made solid with this thickness (3D printing); 0 turns it off.',
    modelHint: 'Visible rows are exported clipped to the box, at the on-screen scale.',
    downloadModel: 'Download model',
    working: 'Preparing…',
    empty: 'No visible surface to export.',
    summary: (parts, triangles) =>
      `${parts} part${parts === 1 ? '' : 's'} · ${triangles} triangles`,
    rowName: (n) => `row ${n}`,
    failed: (msg) => `Export failed: ${msg}`,
  },

  record: {
    button: 'Record video or GIF',
    title: 'Video and GIF recording',
    mode: 'Mode',
    render: 'Frame by frame',
    renderHint:
      'Smooth and full resolution: playing sliders, the DH step-by-step and joint trajectory players, and the camera motion (orbit or presentation steps) are rendered frame by frame. Start playback before recording; everything returns to where it started afterwards.',
    live: 'Live',
    liveHint:
      'After a 3-second countdown, whatever is on screen is recorded; you can rotate the scene.',
    format: 'Format',
    aspect: 'Aspect',
    quality: 'Quality',
    duration: 'Duration (s)',
    camera: 'Camera',
    cameras: { still: 'Still', orbit: 'Orbit', steps: 'Steps' },
    needSteps: 'Steps: the camera travels through the presentation steps (add at least two).',
    watermark: 'Watermark',
    playing: (n) => `${n} slider${n === 1 ? '' : 's'} playing`,
    nothingPlaying: 'No slider is playing',
    start: 'Start recording',
    stop: 'Stop',
    cancel: 'Cancel',
    recording: 'Recording',
    finishing: 'Preparing file…',
    share: 'Share',
    download: 'Download',
    again: 'New recording',
    close: 'Close',
    fallback: 'WebCodecs is not available: recorded in real time with MediaRecorder.',
    unsupported: 'This browser cannot record video.',
    failed: (msg) => `Recording failed: ${msg}`,
    size: (w, h, size) => `${w}×${h} · ${size}`,
  },

  bounds: {
    title: 'View range',
    min: (axis) => `${axis} minimum`,
    max: (axis) => `${axis} maximum`,
    equalScale: 'Equal scale (1:1)',
    reset: 'Reset to default',
  },

  views: {
    toolbar: 'Views',
    home: 'Home view',
    top: 'Top',
    topTitle: 'From above (xy plane)',
    front: 'Front',
    frontTitle: 'From the front (yz plane)',
    side: 'Side',
    sideTitle: 'From the side (xz plane)',
    iso: 'Iso',
    isoTitle: 'Isometric',
  },

  kinds: {
    empty: '',
    error: '',
    explicit: 'Surface',
    implicit: 'Implicit surface',
    surface: 'Parametric surface',
    curve: 'Parametric curve',
    field: 'Vector field',
    point: 'Point',
    vector: 'Vector',
    segment: 'Segment',
    parameter: 'Parameter',
    function: 'Function',
    integral: 'Integral',
    particle: 'Charged particle',
    frame: 'Frame',
    robot: 'Robot (DH table)',
  },

  issueCategories: {
    syntax: 'Syntax',
    name: 'Name',
    arity: 'Count',
    type: 'Type',
    cycle: 'Cycle',
    value: 'Value',
    unsupported: 'Unsupported',
    compute: 'Compute',
  },
  issueSpot: 'Where the error is in the expression',
  staleHint: 'showing the last valid plot dimmed',

  issues: {
    syntax: () => 'Incomplete or invalid expression',
    unsupported: (d) => (d ? `This construct can't be used: ${d}` : "This construct can't be used"),
    'unknown-function': (d) => `Unknown function: ${d}`,
    arity: (d) => `Wrong number of arguments for ${d}`,
    'multiple-equals': () => 'More than one "="',
    'tuple-size': (d) => `Three components needed (got ${d})`,
    'mixed-variables': (d) => `Mixed variables: ${d?.replaceAll(',', ', ')}`,
    'unexpected-variable': (d) => `${d} cannot be used here`,
    'reserved-name': (d) => `"${d}" is a reserved name; choose another`,
    'needs-equation': () => 'An "=" is needed when x, y and z are all used',
    'not-an-object': () => 'Nothing to draw: use x, y, z, t or u, v',
    'named-expression': (d) => `Write z = … instead of ${d} = …`,
    'invalid-equation': () => 'Neither side of an equation can be a tuple or vector',
    'undefined-symbol': (d) => `Undefined: ${d?.replaceAll(',', ', ')}`,
    cycle: (d) => `${d} depends on itself`,
    'duplicate-name': (d) => `${d} is defined more than once`,
    'invalid-value': (d) => `${d} is not a number`,
    'invalid-condition': () =>
      'A condition needs a comparison such as x > 0 (comparisons cannot be used as values)',
    'misplaced-restriction': () =>
      'A {condition} restriction must be at the end of the line; inside, write {condition: value, …}',
    'not-a-field': (d) =>
      `${d ?? 'The argument'} is not a vector field: define it like F = (P, Q, R)`,
    'vector-in-scalar': () =>
      'grad and curl give vectors; define them on their own line, like F = grad(f)',
    'frame-not-matrix': () =>
      'A frame row must give a matrix: rotz(θ), trans(x, y, z), [[…]] or frame names',
    'frame-argument': (d) =>
      `Wrong argument type for ${d} (angles/positions are numbers, the first two of slerp are frames)`,
    'frame-matrix-size': (d) => `The matrix must be 3×3, 3×4 or 4×4${d ? ` (got ${d})` : ''}`,
    'integral-argument': (d) =>
      `"${d}" is not a name: write a named field and curve/surface, like lineint(F, C)`,
    'integral-target': (d) => {
      // detail = "tür:ad" (ör. "lineint:C"); iki nokta yoksa tamamı ad
      const text = d ?? '';
      const colon = text.indexOf(':');
      const op = colon < 0 ? '' : text.slice(0, colon);
      const name = colon < 0 ? text : text.slice(colon + 1);
      if (op === 'broken') return `The ${name} row has a problem; fix it first`;
      if (op === 'field') return `${name} is not a vector field: define it like F = (P, Q, R)`;
      return op === 'lineint'
        ? `${name} is not a curve: define it like C(t) = (…)`
        : `${name} is not a parametric surface: define it like S(u, v) = (…)`;
    },
    'invalid-point': (d) => `"${d}" is not a point: write (x, y, z) or a point name`,
  },
};
