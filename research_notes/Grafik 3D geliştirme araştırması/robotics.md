# Robotics Kinematics Module for Grafik 3D: Features, Algorithms, Existing Tools, Pedagogy (as of Oct 2026)

Note on sourcing: claims tied to a URL were checked against search results or fetched pages in this session. Lines marked "[textbook-standard]" are standard results from Craig, Spong, Lynch & Park, Siciliano and Corke that I wrote from domain knowledge. I did not re-verify them against a URL this session, so the report writer should treat them as well-known formulas, not cited claims. I used about 15 tool calls, so several items are listed as gaps.

## (a) Which features are worth building for undergrad and grad kinematics courses?

### Takeaway
The planned list (frames from 4×4 transforms, step-by-step DH, rotation representations, DH table to arm, FK, workspace, drag IK, Jacobian/ellipsoid, singularities, trajectories, PoE/SE(3), video export) already covers the core of a standard undergrad course (Craig/Spong chapters 2–7) and the Modern Robotics kinematics course (Ch. 2–7, 9). The main features to add are: a standard/modified DH toggle, an ETS/PoE view as an alternative to DH, URDF import, velocity/acceleration plots, an optional gravity-torque view, and "guess-then-reveal" exercises.

### Cited Findings
- The Modern Robotics Coursera "Robot Kinematics" course covers Ch. 4–7 (FK, velocity kinematics/statics, IK, closed chains). "Foundations of Robot Motion" covers Ch. 2–3 (C-space, rigid-body motions). Trajectory generation (Ch. 9) is in the Dynamics course. This gives the syllabus a module should map to. — [Modern Robotics wiki, Northwestern](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)
- In ME 449, CoppeliaSim scenes are used to animate a UR5 trajectory from numerical IK (Ch. 6), the UR5 falling under gravity (Ch. 8), and youBot control with a Jacobian pseudoinverse (Ch. 13). Students compute in code and use the simulator only to animate CSV joint trajectories. — [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)
- RoboAnalyzer's DH feature set: select a joint and a DH parameter, and that parameter is highlighted in the table while the frame moves in 3D. A "Together" option animates one frame through all four parameters. It also has built-in industrial robot models (KUKA, ABB, Fanuc), animations and graph plots. — [McGraw-Hill "Use of RoboAnalyzer" appendix](https://highered.mheducation.com/sites/dl/free/9332902801/1053148/Use_of_RoboAnalyzer.pdf)
- RoboAnalyzer later added IK, dynamics and a workspace module for wrist-partitioned arms built from user-entered DH parameters. — [Amrita: workspace analysis in RoboAnalyzer](https://www.amrita.edu/publication/workspace-analysis-of-industrial-manipulators-and-its-effective-teaching-in-roboanalyzer/); [Amrita: RoboAnalyzer 3D model-based learning software](https://www.amrita.edu/publication/roboanalyzer-3d-model-based-robotic-learning-software/)
- The Univ. of Almería "Robot Forward Kinematics Simulator" runs in the browser. It loads a standard-DH table from a text file (example: ABB IRB 4600), has joint sliders, and traces the end-effector path. — [ingmec.ual.es RobotFKS](https://ingmec.ual.es/tmm/L09_01_robotics.html)
- Swift (Corke/Haviland) is a browser visualizer driven from Python. It renders meshes and primitives, can save simulation video, and ships 30+ robot models (Franka, Kinova, UR, Rethink, Puma 560, Stanford arm). — [PyPI swift-sim](https://pypi.org/project/swift-sim/); [PyPI roboticstoolbox-python](https://pypi.org/project/roboticstoolbox-python/)

### Inferences
- Recommended feature tiers, with rough effort for one developer who already has three.js, math.js and workers:
  - **Tier 1, core undergrad (about 3–5 weeks total):**
    - Frame triad renderer plus 4×4 input. Animate frame 0→1 by interpolating translation linearly and rotation by slerp; never interpolate the matrix entries directly. About 2–3 days.
    - DH table editor with a standard/modified toggle. About 3–4 days.
    - Step-by-step DH animation: four sub-steps per row, each shown with a ghost frame and labelled with its value. About 3 days.
    - FK with a live T0n matrix display and per-link Ti-1,i. About 2 days.
    - Joint sliders with limits, a revolute/prismatic toggle and per-joint color coding. About 2 days.
    - Rotation-representation panel (matrix, ZYX/ZYZ Euler, axis-angle, quaternion), kept in sync two-way, plus a gimbal-lock demo. About 4–5 days.
    - Planar 2R/3R analytic IK showing both elbow-up and elbow-down solutions. About 2 days.
  - **Tier 2, upper undergrad (about 3–4 weeks):**
    - Geometric Jacobian, with columns drawn as arrows (zi and zi×(pe−pi)). About 2–3 days.
    - Drag-target IK using DLS in the main thread (cheap for n ≤ 7). About 3–4 days.
    - Manipulability and force ellipsoids, with a heat-colored manipulability scalar and condition number. About 3 days.
    - Singularity highlighting when σmin < ε, including the "lost direction" vector. About 2 days.
    - Monte Carlo workspace point cloud in a Web Worker, colored by manipulability. About 3–4 days.
    - Cubic/quintic/LSPB trajectories with q, q̇, q̈ plots and a 3D trace. About 4 days.
  - **Tier 3, grad / Modern Robotics (about 3–5 weeks):**
    - Screw-axis visualization (axis line, pitch h, helical path).
    - PoE builder (M plus a list of Si) that reproduces the same robot as the DH table, with a toggle between the two.
    - Space vs body Jacobian with the adjoint, shown side by side.
    - se(3)/so(3) exp/log playground.
    - URDF import via urdf-loader.
    - Cartesian straight-line trajectories with slerp orientation, showing where they pass near singularities.
    - Optional gravity-torque bars (static τ = Jᵀ-based or RNE).
- Feature that sets Grafik 3D apart: a shareable URL state (the app already has URL sharing) that encodes a DH table, the convention, q and the camera. Instructors could then post "explain this frame" problems. No existing tool I found offers shareable links like this.

### Gaps
- I found no feature survey or syllabus study that ranks which visualizations instructors want most. The tier list is my inference.

## (b1) DH conventions: standard (Paul/Spong/Corke) vs modified (Craig). What are the differences, confusions, toggles, and how can frames be generated automatically?

### Takeaway
Standard DH puts frame i at the distal end of link i (on joint axis i+1) and applies Rz(θi)·Tz(di)·Tx(ai)·Rx(αi). Modified DH puts frame i on joint axis i and applies Rx(αi−1)·Tx(ai−1)·Rz(θi)·Tz(di). The parameter values for the same robot differ by an index shift and in where the tool and base frames sit. The tool must state clearly which convention is active, use per-convention labels, and offer a converter.

### Cited Findings
- Standard DH: T = Trans_z(d)·Rot_z(θ)·Trans_x(r)·Rot_x(α). The matrix is [[cθ, −sθcα, sθsα, r cθ],[sθ, cθcα, −cθsα, r sθ],[0, sα, cα, d],[0,0,0,1]]. A translation and rotation along the same axis commute. — [Wikipedia: Denavit–Hartenberg parameters](https://en.wikipedia.org/wiki/Denavit%E2%80%93Hartenberg_parameters)
- Modified DH (Craig): T = Rot_x(α_{n−1})·Trans_x(a_{n−1})·Rot_z(θn)·Trans_z(dn). The matrix is [[cθ, −sθ, 0, a],[sθcα, cθcα, −sα, −d sα],[sθsα, cθsα, cα, d cα],[0,0,0,1]]. Frame O_{i−1} sits on axis i−1 instead of axis i. — [Wikipedia](https://en.wikipedia.org/wiki/Denavit%E2%80%93Hartenberg_parameters)
- Known ambiguities:
  - With parallel z axes there is no unique common normal, so d is a free parameter.
  - The sign of x_n (x_n = z_n × z_{n−1} "or away from") is not fixed by the formula.
  - The letters a and α are easily confused.
  - Khalil–Dombre use yet another indexing.
  — [Wikipedia](https://en.wikipedia.org/wiki/Denavit%E2%80%93Hartenberg_parameters)
- How MATLAB exposes the toggle: `setFixedTransform(jnt, [a alpha d theta], "dh")` fills ChildToJointTransform, while `"mdh"` fills JointToParentTransform. The parameter order is [a α d θ] for both. θ is ignored for revolute joints and d is ignored for prismatic joints. The Puma 560 example builds one rigidBody per DH row. — [MathWorks setFixedTransform](https://www.mathworks.com/help/robotics/ref/rigidbodyjoint.setfixedtransform.html); [MathWorks: Build manipulator from DH](https://www.mathworks.com/help/robotics/ug/build-manipulator-robot-using-kinematic-dh-parameters.html)
- Robotics Toolbox for Python models robots three ways: DHRobot/DHLink (standard and modified link classes), ETS (Elementary Transform Sequence: Robot/ETS/ET), and URDF import (ERobot). — [DeepWiki overview of petercorke/robotics-toolbox-python](https://deepwiki.com/petercorke/robotics-toolbox-python) (secondary source; class names such as RevoluteMDH not verified against the official docs)
- Haviland & Corke (arXiv 2010.08696, 2020) argue that ETS "avoids the complexity and limitations" of DH frame assignment, and they compute the Jacobian and Hessian directly from the ETS. — [arXiv 2010.08696](https://arxiv.org/abs/2010.08696v1)
- Modern Robotics treats DH only in an appendix ("Denavit–Hartenberg Parameters", Appendix C) and uses PoE as its main formulation. — [Cambridge: Modern Robotics, DH chapter](https://www.cambridge.org/core/books/abs/modern-robotics/denavithartenberg-parameters/149F3F9C7F864415D590AA6AECFF9AFA)
- MRPT ships a desktop "robotic-arm-kinematics" GUI for editing and visualizing DH parameters, aimed at teaching. — [manpages: robotic-arm-kinematics](https://manpages.org/robotic-arm-kinematics)
- A 2023-ish Kocaeli paper describes "automatic determination of DH parameters for all serial robots" as a toolbox. It shows that auto-DH from geometry is an active topic, but I did not read the details. — [Kocaeli AVESIS](https://avesis.kocaeli.edu.tr/yayin/a23c2f92-d17c-4d38-a6bc-5237110dd393/automatic-determination-of-the-denavit-hartenberg-parameters-for-the-forward-kinematics-of-all-serial-robots-novel-kinematics-toolbox)

### Inferences
- **Visualizing each parameter (step mode).** Standard order:
  1. θi: rotate about z_{i−1}. Show an arc on the x-y plane between the old x and the new x.
  2. di: slide along z_{i−1}. Show a dimension line.
  3. ai: slide along the new x. Show a dimension line along the common normal.
  4. αi: rotate about x_i. Show an arc between z_{i−1} and z_i.
  For modified DH the order is α_{i−1} → a_{i−1} → θi → di. Also draw the joint axes as long thin cylinders and the common normal as a dashed segment, so students see that DH is "common normal between consecutive axes" geometry.
- **Common student confusions** [textbook-standard, consistent with the Wikipedia pitfalls]:
  - Off-by-one indexing (which row a belongs to).
  - Mixing up the conventions when copying tables from different books. Puma 560 tables differ between Craig and Corke.
  - Choosing the sign of x when axes intersect.
  - Free d when axes are parallel.
  - Placing frame 0 and the tool frame.
  - Treating θ as a constant for a revolute joint, or d for a prismatic one.
  - Degrees vs radians.
- **Std→MDH converter for an all-revolute chain** (mechanical): shift a and α down one row (MDH a_{i−1} = std a_{i−1}, MDH α_{i−1} = std α_{i−1}, where the std values belong to the previous row). θ and d stay on the same row. A fixed tool transform absorbs the final a_n, α_n, and the base frame can change. Show both tables side by side and show T0n agreeing numerically as the check.
- **Auto-generating DH frames from a robot** (e.g., from URDF joint axes). For each consecutive pair of joint axes (point p, direction z):
  - Skew lines: the common normal comes from the closest-points formula, which gives a, and the sign of x.
  - Parallel lines: d is free; pick d = 0 or the previous origin.
  - Intersecting lines: a = 0 and x = ±(z_{i−1} × z_i).
  - Coincident lines: degenerate case.
  Then compute θ, d, α by projection. This is about 2–3 days of work plus robust epsilon handling, and it makes a strong teaching feature ("show me why this frame is here").
- **ETS/PoE as a modern alternative:** offer "ETS mode" (a free sequence of Rx, Ry, Rz, Tx, Ty, Tz with joint variables). It generalizes the DH step mode and maps cleanly to URDF.

### Gaps
- I did not verify the exact rtb class names (RevoluteMDH, PrismaticMDH) or Corke's 2007 paper "A simple and systematic approach to assigning DH parameters" (IEEE T-RO). The search did not return it.
- I found no tool that does automatic DH extraction from URDF in the browser.

## (b2) Rotation representations: Euler conventions, gimbal lock, quaternion slerp, Rodrigues, SO(3) exp/log

### Takeaway
Implement one canonical internal representation (unit quaternion or 3×3 matrix) and make every other representation a view. Label Euler sequences explicitly (e.g., "intrinsic Z-Y'-X''" ≡ "extrinsic X-Y-Z") and handle singular branches. three.js already offers Euler orders, Quaternion.slerp and setFromAxisAngle. The robotics-specific additions are ZYZ, log/exp, and the gimbal-lock visualization.

### Cited Findings
- I found no new sources this session specific to rotation-representation demos (see Gaps). The formulas below are [textbook-standard].

### Inferences
- **Formulas** [textbook-standard: Lynch & Park Ch. 3, Siciliano Ch. 2]:
  - Rodrigues / so(3) exp: R = I + sinθ[ω̂] + (1−cosθ)[ω̂]².
  - Log: θ = acos((tr R − 1)/2), clamped to [−1, 1]; [ω̂] = (R − Rᵀ)/(2 sinθ).
    - Special case θ ≈ 0: ω is undefined, return 0.
    - Special case θ ≈ π: use ω̂ from the largest diagonal entry, e.g. ω̂ = (1/√(2(1+r33)))·[r13, r23, 1+r33].
  - Quaternion ↔ R: use Shepperd's method (pick the largest of w², x², y², z²) for numerical stability.
  - Slerp: q(t) = q0 (q0⁻¹ q1)^t. Negate q1 if q0·q1 < 0 so it takes the short path. Fall back to nlerp when the angle is about 0.
- **Euler pitfalls:**
  - Intrinsic XYZ equals extrinsic ZYX applied in reverse order.
  - ZYX (roll-pitch-yaw) is singular at pitch = ±90°. ZYZ is singular at θ = 0 or π.
  - Angle wrapping (atan2 ranges).
  - Two solution branches for ZYZ (θ and −θ).
  - three.js `Euler` order strings are intrinsic, which must be documented in the UI.
- **Gimbal-lock demo:** a three-ring gimbal (nested tori) tied to the Euler angles. Near the singular pitch, show the Jacobian mapping Euler rates to ω losing rank, i.e. det → 0, and show that two rings become coplanar. Let the user drag a "desired small rotation" and display the huge Euler-rate response. Effort: about 2 days on top of the representation panel.
- **Good demo pattern:** four synchronized panels (matrix with orthonormality check, Euler with a convention dropdown, axis-angle with the axis drawn as an arrow, quaternion on a 4D/hemisphere hint). Editing any panel updates all of them. Add a "double cover" toggle that shows q and −q giving the same frame.

### Gaps
- I did not survey existing interactive rotation demos (e.g., the quaternion explainers by 3Blue1Brown/Ben Eater, or Euler-angle web tools) this session.

## (b3) Product of exponentials, screw axes, twists, adjoint, space vs body Jacobian

### Takeaway
Modern Robotics uses PoE as its main formulation: FK T(θ) = e^{[S1]θ1}…e^{[Sn]θn}M (space) or M e^{[B1]θ1}…e^{[Bn]θn} (body). The official code library (Python/MATLAB/Mathematica, educational, not optimized) provides reference functions to port or test against. No dedicated web screw-motion visualizer turned up, so this is an open niche.

### Cited Findings
- The official code library is NxRLab/ModernRobotics on GitHub and the `modern-robotics` PyPI package (latest seen 1.1.1). Functions are organized by book chapter. It is "easy to read and educational," not optimized for efficiency or robustness. — [PyPI modern-robotics](https://pypi.org/project/modern_robotics/); [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)
- The "screws" PyPI project reorganizes the MR code and confirms the name FKinSpace for the space-form PoE. — [PyPI screws](https://pypi.org/project/screws/)
- Visual resources: CoppeliaSim scenes (UR5, KUKA youBot), free for education and used to animate solutions. There are also lightboard lecture videos and a six-course Coursera specialization that can be audited for free. — [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)
- A C++ port of the MR library exists (le0nx/modernroboticscpp), which shows the library's functions port easily. — [GitHub modernroboticscpp](https://github.com/le0nx/modernroboticscpp)

### Inferences
- **Formulas to implement** [textbook-standard, Lynch & Park Ch. 3–5]:
  - Screw axis S = (ω, v). For a revolute joint with unit ω through point q: v = −ω×q. For a prismatic joint: ω = 0 and v is the unit direction. Pitch h gives v = −ω×q + hω.
  - se(3) exp: T = [[e^{[ω]θ}, G(θ)v],[0,1]] with G(θ) = Iθ + (1−cosθ)[ω] + (θ−sinθ)[ω]². Pure translation (ω = 0): [[I, vθ],[0,1]].
  - Log: the inverse, using G⁻¹(θ) = I/θ − [ω]/2 + (1/θ − cot(θ/2)/2)[ω]².
  - Adjoint: Ad_T = [[R, 0],[[p]R, R]]. MR orders twists as (ω, v); Siciliano and others use (v, ω), so pick one ordering and label it.
  - Space Jacobian: J_s1 = S1, J_si = Ad_{e^{[S1]θ1}…e^{[S(i−1)]θ(i−1)}} Si.
  - Body Jacobian: J_b = Ad_{T_bs} J_s.
  - Geometric (Siciliano/Spong) Jacobian: rows [v; ω] taken at the end-effector origin in base coordinates. This differs from both J_s and J_b, which is a frequent student confusion worth showing as a 3-way comparison.
- **Screw-motion visualization:**
  - Draw the screw axis as an infinite line with a pitch label.
  - Animate a body along e^{[S]t}: a helix for h ≠ 0, a circle for h = 0, a straight line for h = ∞.
  - Chasles demo: for any two poses, compute log(T1⁻¹T2), extract the axis, point and pitch, and draw the helical interpolation. Compare it with the decoupled interpolation (linear position plus slerp).
  - Effort: about 3–4 days.
- **DH↔PoE bridge:** compute Si from the zero-configuration joint axes of the DH model (z_{i−1} direction and origin) and compute M = T0n(0). Display both. Validate numerically.

### Gaps
- I did not confirm any web-based (JS) screw-theory or PoE visualizer published 2024–2026.
- I did not confirm the current state of the Coursera specialization in 2026 (the wiki is the source; its update date is unknown).

## (b4) Inverse kinematics numerics: which method for interactive drag?

### Takeaway
For drag-to-target in a browser, use damped least squares (Levenberg–Marquardt style) with an adaptive damping factor, clamp the step size and the joint limits, and solve a 6×6 (or n×n) system per iteration. This takes microseconds for n ≤ 7 and needs no worker. Show the Jacobian-transpose and pseudoinverse methods as comparison modes, because their failure behavior near singularities is itself instructive. Offer analytic IK (2R/3R planar, spherical wrist, UR-family closed form) to show all solution branches. FABRIK/CCD are optional "graphics" alternatives that ignore orientation and joint types.

### Cited Findings
- Buss's survey "Introduction to Inverse Kinematics with Jacobian Transpose, Pseudoinverse and Damped Least Squares methods" covers the mathematical foundations with an SVD-based analysis. The author describes it as unpublished and web-hosted; some Crossref records wrongly list it as an IEEE J. R&A paper. — [Buss IK methods page](https://mathweb.ucsd.edu/~sbuss/ResearchWeb/ikmethods/index.html); [survey PDF](https://mathweb.ucsd.edu/%7esbuss/ResearchWeb/ikmethods/iksurvey.pdf)
- Selectively Damped Least Squares (Buss & Kim, J. Graphics Tools 10(3), 2005) adjusts damping per singular vector. — [SDLS paper](https://mathweb.ucsd.edu/~sbuss/ResearchWeb/ikmethods/SdlsPaper.pdf)
- FABRIK (Aristidou & Lasenby, Graphical Models 73(5):243–260, 2011) works on joint positions. A backward pass anchors the end effector at the target, and a forward pass re-anchors the root. The authors claim few iterations, low cost and easy constraints. A 2015 follow-up adds a convergence proof and handling for unreachable targets. — [Aristidou FABRIK page](https://www.andreasaristidou.com/FABRIK); [Vulkan tutorial on FABRIK](https://docs.vulkan.org/tutorial/latest/Advanced_glTF/Procedural_Animation_IK/03_fabrik.html)
- A 2024 arXiv paper ("Analytically Informed IK Solution at Singularities") builds on this Jacobian-family literature, so singularity handling in numeric IK is still an active research topic. — [arXiv 2412.20409](https://arxiv.org/pdf/2412.20409)
- The Modern Robotics course uses Newton–Raphson numerical IK on a UR5 (Ch. 6) and a pseudoinverse for youBot control (Ch. 13). — [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)

### Inferences
- **Algorithms** [textbook-standard plus Buss]:
  - Error: e = [p_err; ω_err], with ω_err from the log of R_d R(q)ᵀ, or a body twist from log(T(q)⁻¹T_d) as in MR's IKinBody.
  - Transpose: Δq = αJᵀe with α = ⟨e, JJᵀe⟩/⟨JJᵀe, JJᵀe⟩. Stable but slow, and it zig-zags.
  - Pseudoinverse: Δq = J⁺e. Blows up near singularities.
  - DLS: Δq = Jᵀ(JJᵀ + λ²I)⁻¹e. Adaptive λ, e.g. λ² = 0 if σmin > ε, otherwise (1 − (σmin/ε)²)λmax² (Nakamura/Chiaverini-style).
  - Weighting: scale position vs orientation error (e.g. by 1/characteristic length).
  - Clamp |e| per iteration (Buss recommends clamping the target distance).
  - Joint limits: clamp after each step, or use null-space gradient projection (I − J⁺J)∇H for redundant arms (Panda/LBR, 7 DOF).
  - Iterate about 5–20 times per animation frame and warm-start from the previous q, so the arm moves continuously without branch flipping.
- **UI pitfalls:**
  - Unreachable targets: DLS converges to the closest point; show a red "out of reach" line.
  - Branch jumps in analytic IK: pick the solution closest to the current q.
  - A position-only toggle (3-DOF task) for students.
- **Analytic IK set worth building:**
  - Planar 2R: law of cosines, atan2, elbow ±.
  - Planar 3R with orientation.
  - Spherical-wrist decoupling (Pieper): wrist center p_w = p − d6·R·z, a 3-DOF position IK, then ZYZ-Euler wrist angles. This gives 8 solutions for PUMA-like arms.
  - UR5/UR10 closed form: 8 solutions, published by Hawkins and others.
  - Display all branches as translucent ghost arms. This is a high-value teaching visual.
- **FABRIK/CCD:** useful as a comparison for "how games do it". FABRIK is very stable for drag interaction but natively handles positions only. Joint-axis constraints and orientation targets need extra work, so it fits a "planar/position-only" mode rather than as the main robotics solver.

### Gaps
- I did not retrieve a primary citation for UR5 analytic IK (e.g., Hawkins 2013 tech report) or for Pieper's 1968 thesis this session.

## (b5) Manipulability ellipsoid, force ellipsoid, condition number, singularities, workspace

### Takeaway
Compute the SVD of the 3×n linear-velocity block (and separately the angular block, because mixing units is a pitfall). Draw the velocity ellipsoid with axes = left singular vectors scaled by σi, and the force ellipsoid with the same axes scaled by 1/σi. Report w = Πσi = √det(JJᵀ), the condition number σmax/σmin and the inverse condition number. For workspace, sample joint space with Monte Carlo in a worker, show the points colored by w, and optionally extract a boundary (alpha shape / voxel + marching cubes).

### Cited Findings
- Yoshikawa's index √det(JJᵀ) is proportional to the ellipsoid volume and equals the product of the singular values. — [Northeastern CS5335 slides (Platt)](https://www.ccs.neu.edu/home/rplatt/cs5335_2016/slides/kinematic_redundancy.pdf); [arXiv 1811.11050](https://arxiv.org/pdf/1811.11050)
- Force and velocity ellipsoids share eigenvectors with reciprocal eigenvalues. Large forces are possible where velocity is small ("force/velocity duality"). — [Northeastern slides](https://www.ccs.neu.edu/home/rplatt/cs5335_spring2019/slides/kinematic_redundancy.pdf)
- Convention pitfall: some papers define the ellipsoid with JJᵀ, others with (JJᵀ)⁻¹. Axis lengths are σi in the first case and 1/σi in the second, so state which one is drawn. — [arXiv 1811.11050](https://arxiv.org/pdf/1811.11050)
- The scalar Yoshikawa index can stay constant while the ellipsoid shape changes a lot. Condition number or a Riemannian metric is used as a complement. — [arXiv 1811.11050](https://arxiv.org/pdf/1811.11050)
- RoboAnalyzer has a teaching module that draws the workspace from user DH input for wrist-partitioned manipulators. — [Amrita workspace module](https://www.amrita.edu/publication/workspace-analysis-of-industrial-manipulators-and-its-effective-teaching-in-roboanalyzer/)

### Inferences
- **Implementation:**
  - Use a Jacobi SVD (one-sided Jacobi for small matrices, a few dozen lines of TS). math.js has no SVD, though it has eigs for symmetric matrices, so JJᵀ via eigs is an option.
  - Ellipsoid mesh = unit sphere transformed by U·diag(σ). Update it every frame.
  - Singularity indicator: σmin/σmax < threshold → turn the arm red and draw the lost direction u_min as an arrow.
  - Categorize singularity types for labelled presets:
    - Planar 2R: θ2 = 0 or π (boundary singularity).
    - Wrist: θ5 = 0 (axes 4 and 6 aligned).
    - Shoulder: wrist center on the axis-1 line.
    - Elbow: arm fully stretched.
- **Workspace:**
  - Reachable workspace: Monte Carlo with N = 10⁵–10⁶ uniform samples in a worker, rendered as THREE.Points with per-vertex color. Takes seconds.
  - Dexterous workspace (all orientations reachable at a point): costly. Approximate with an orientation-sampling test per voxel, or show it only for spherical-wrist arms, where it is the reachable set of the wrist center shrunk by d6.
  - Boundary: voxelize the samples, then marching cubes (the app may already have isosurface code for implicit surfaces) or alpha shapes (harder in JS).
  - 2D slice view (cross-section plane) is very effective for planar arms.
  - Pitfall: uniform joint sampling gives a nonuniform Cartesian density. Do not let users read density as "reachability quality".
- **Effort:** SVD + ellipsoids about 3 days; workspace cloud about 2 days; voxel/marching-cubes boundary about 3–5 days.

### Gaps
- I did not retrieve Yoshikawa's original 1985 paper (IJRR) or a source on alpha-shape JS libraries this session.

## (b6) Trajectory generation: cubic, quintic, LSPB, minimum-jerk; joint vs Cartesian

### Takeaway
Implement the cubic (4 boundary conditions), quintic (6 BCs, i.e. zero acceleration at the ends), LSPB/trapezoidal and minimum-jerk profiles (minimum-jerk is the quintic with rest-to-rest BCs). Offer joint-space (smooth, but the end effector path is curved) and Cartesian (straight line plus orientation slerp, which needs IK at each sample and may cross singularities or limits). Plot q, q̇, q̈ (and jerk) beside the 3D trace.

### Cited Findings
- Modern Robotics covers trajectory generation in Ch. 9, with TOPP time scaling (Pham) linked as open-source software for Ch. 9.4. — [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)
- The Almería browser FK simulator traces the end-effector path while joints move, which is a precedent for the "3D trace" feature. — [ingmec.ual.es RobotFKS](https://ingmec.ual.es/tmm/L09_01_robotics.html)

### Inferences
- **Formulas** [textbook-standard]:
  - Cubic with q̇0, q̇f: a0 = q0, a1 = q̇0, a2 = 3(qf−q0)/T² − (2q̇0+q̇f)/T, a3 = −2(qf−q0)/T³ + (q̇0+q̇f)/T².
  - Quintic rest-to-rest: s(τ) = 10τ³ − 15τ⁴ + 6τ⁵ (τ = t/T). This is the minimum-jerk time scaling (Flash–Hogan).
  - Cubic rest-to-rest: s = 3τ² − 2τ³.
  - LSPB: given V and T, blend time tb = (q0 − qf + VT)/V. Valid only when (qf−q0)/T < V ≤ 2(qf−q0)/T. Validate and show an error otherwise.
  - Via points: cubic splines with continuous acceleration, or LSPB with parabolic blends. Students often get velocity jumps at the vias.
- **Cartesian:** p(s) = p0 + s(pf − p0), R(s) = R0 exp(log(R0ᵀRf)s), equivalent to slerp. Also offer screw interpolation (MR's ScrewTrajectory) vs decoupled interpolation (MR's CartesianTrajectory) as a comparison.
- **Plots:** small uPlot/Canvas panels with a synchronized scrub cursor. Effort: about 4–5 days, including Cartesian IK sampling and a singularity warning.

### Gaps
- I found no study comparing which trajectory visualizations help students most.

## (b7) Dynamics: is it worth including?

### Takeaway
Optional. A static gravity-torque view (τ_g = −Σ J_v,ciᵀ m_i g, shown as bars/arcs at each joint) is cheap and pedagogically strong. Full forward dynamics simulation is a large scope increase with weak payoff for a math visualizer.

### Cited Findings
- Modern Robotics provides approximate UR5 dynamics parameters (no gearing) and an Ch. 8 "UR5 falling under gravity" exercise. This is a canonical, ready-made dataset and demo. — [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)
- Robotics Toolbox for Python includes serial-link dynamics alongside kinematics. — [PyPI roboticstoolbox-python](https://pypi.org/project/roboticstoolbox-python/)

### Inferences
- Effort: static gravity torques plus the Jᵀ-force mapping (τ = JᵀF, where the user drags a force arrow at the end effector) take about 2–3 days and reuse the Jacobian. They also illustrate the force-ellipsoid duality.
- Recursive Newton–Euler inverse dynamics takes about 1 week. Forward dynamics simulation with an integrator and stability handling takes 2+ weeks. Defer both.

### Gaps
- I found no evidence on whether dynamics visualization improves learning outcomes.

## (c) How existing tools present these topics (tool landscape as of 2026)

### Takeaway
Existing tools fall into three groups:
- **Code-first:** Corke's Robotics Toolbox with Swift, MATLAB rigidBodyTree, Modern Robotics library plus CoppeliaSim.
- **Desktop GUI teaching tools:** RoboAnalyzer, MRPT robotic-arm-kinematics.
- **Minimal browser demos:** Almería RobotFKS, scattered GitHub three.js projects.

None I found combines DH step animation, PoE, an IK drag, ellipsoids and trajectories in a zero-install, shareable browser tool. That combination is Grafik 3D's opening.

### Cited Findings
- Robotics Toolbox for Python is a Python port of the MATLAB RTB for research and education. It covers kinematics and dynamics, DH and URDF models, and mobile robots. Swift is its browser visualizer (installed with the toolbox; also sold separately as swift-sim). Sources disagree on model counts (30+ vs 50+). — [PyPI roboticstoolbox-python](https://pypi.org/project/roboticstoolbox-python/); [PyPI swift-sim](https://pypi.org/project/swift-sim/); [Algolia-indexed repo listing](https://docsearch.algolia.com/mcp/docs/repo/petercorke/robotics-toolbox-python)
- MATLAB Robotics System Toolbox builds robots from DH/MDH rows with rigidBodyTree/rigidBodyJoint (Puma 560 example). — [MathWorks DH example](https://www.mathworks.com/help/robotics/ug/build-manipulator-robot-using-kinematic-dh-parameters.html)
- RoboAnalyzer offers DH parameter animation and highlighting, industrial robot models, FK/IK/dynamics, workspace and plots. It is a desktop (Windows) tool; the appendix describing it is from about 2014. — [McGraw-Hill appendix](https://highered.mheducation.com/sites/dl/free/9332902801/1053148/Use_of_RoboAnalyzer.pdf); [Amrita publication](https://www.amrita.edu/publication/robot-kinematics-made-easy-using-roboanalyzer-software/)
- MRPT robotic-arm-kinematics is a desktop DH editor and visualizer packaged for Debian/Fedora. — [Debian manpage](https://manpages.debian.org/testing/mrpt-apps/robotic-arm-kinematics.1); [Fedora package](https://packages.fedoraproject.org/pkgs/mrpt/mrpt-robotic-arm-kinematics)
- Modern Robotics: code library plus CoppeliaSim scenes (UR5, youBot) plus lightboard videos plus Coursera. — [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)
- mithi/hexapod is a precedent for a fully in-browser kinematics app (all computation client-side, FK and IK) with a polished UI. — [GitHub mithi/hexapod](https://github.com/mithi/hexapod)
- urdf-loader (gkjohnson/urdf-loaders) is the standard three.js URDF loader (npm `urdf-loader`, about v0.13.x):
  - `new URDFLoader().load(path, robot => scene.add(robot))`.
  - `robot.setJointValue(name, value)`.
  - A `packages` map for `package://` URIs.
  - A `loadMeshCb` for custom mesh loaders.
  - xacro needs the separate `xacro-parser`.
  — [urdf-loader README v0.13.0](https://cdn.jsdelivr.net/npm/urdf-loader@0.13.0/README.md); [three.js forum thread](https://discourse.threejs.org/t/how-to-properly-load-a-urdf-file-using-urdf-loader-in-aframe/65320)
- Robot model sources: the `robot_descriptions` package indexes many URDF/MJCF models with per-model licenses (e.g., Apache-2.0, BSD-3-Clause for various Franka/Kinova/KUKA models). In it, the Panda and UR5e entries from MuJoCo Menagerie are MJCF, not URDF. The MoveIt Panda description is Apache-2.0. — [PyPI robot_descriptions](https://pypi.org/project/robot_descriptions); [ROS moveit_resources_panda_description](https://docs.ros.org/en/jazzy/p/moveit_resources_panda_description); [ROS franka_description](https://docs.ros.org/en/humble/p/franka_description)
- Modern Robotics provides a learning-only UR5 URDF based on ROS-Industrial. — [Modern Robotics wiki](https://hades.mech.northwestern.edu/index.php/Modern_Robotics)

### Inferences
- **Built-in robot presets.** Hardcode DH/PoE tables (no meshes) for:
  - 2R/3R planar
  - SCARA (RRPR)
  - Stanford arm (RRP + spherical wrist)
  - Puma 560 in both std (Corke) and MDH (Craig)
  - UR5/UR5e (std DH published by Universal Robots)
  - Panda (Franka publishes MDH parameters)
  - KUKA LBR iiwa (7R)
  Kinematic parameters are facts and raise no license problem. For meshes, load URDFs via urdf-loader from repos with permissive licenses (Apache/BSD) and keep license attributions. Do not bundle vendor meshes without checking.
- **What to copy from each tool:**
  - RoboAnalyzer: parameter highlighting linked between table and 3D, and the "Together" animation.
  - Swift: video export. Grafik 3D can use MediaRecorder on the canvas stream (WebM; MP4 on Safari/recent Chrome). About 2 days.
  - MATLAB: explicit dh/mdh flag per row.
  - MR: PoE/space-body duality.
- **Not checked this session:** MoveIt/RViz, RoboDK, CoppeliaSim's current versions/licensing, Robot Academy's status, and any 2024–2026 new web tools (see Gaps).

### Gaps
- I did not verify the current (2026) status of Corke's Robot Academy site, RoboDK's education license, CoppeliaSim version/licensing, Foxglove/RViz web, or new 2024–2026 browser DH tools. No reliable 2025–2026 web DH tool appeared in searches.
- I did not confirm Franka's published MDH table or UR's DH table URLs this session (they are on the vendors' sites).
- Exact mujoco_menagerie per-model licenses were not confirmed.

## (d) Pedagogy evidence: visualization, VR and AR for kinematics and DH

### Takeaway
The evidence is consistent but weak. Mostly single-course, small-N or tool papers report that 3D, physical or AR models help students understand DH parameters, with the largest benefit for students who struggled. There are no large controlled multi-site trials. Students mainly struggle to picture what each DH parameter means spatially, a known pain point that interactive step-by-step visualization targets directly.

### Cited Findings
- Flanders (PhD, UCC 2016): a desktop VR "Build-A-Robot" tool helped students visualize each DH parameter. Gains were largest for students who struggled with traditional teaching, supported by survey and exam data. — [UCC CORA thesis record](https://cora.ucc.ie/handle/10468/4073); [thesis PDF](https://cora.ucc.ie/bitstream/10468/4073/2/FlandersMM_PhD2016.pdf)
- RoboAnalyzer authors (Chittawadigi & Saha) state that DH parameters are hard for students to perceive and argue that 3D visualization eases learning. — [Amrita publication](https://www.amrita.edu/publication/robot-kinematics-made-easy-using-roboanalyzer-software/)
- An IEEE 2023 paper on a low-cost physical 3-DOF arm reports improved student understanding of DH concepts by showing link twist and joint angle physically. — [IEEE Xplore 10343313](https://ieeexplore.ieee.org/document/10343313)
- An AR app vs paper teaching cards study (N = 30, two groups, mechatronics) reports better post-test scores and motivation for the AR group. Date and venue are uncertain. — [Ciencia Latina article](https://ciencialatina.org/index.php/cienciala/article/download/8846/13164?inline=1)
- A 3-DOF arm with AR markers shows frames, FK and IK once students supply the DH convention. This is a tool paper with no outcome data. — [Polibits](https://polibits.cidetec.ipn.mx/index.php/polibits/article/view/4851)
- ASEE 2023 (Rukangu et al.): AR/VR robot programming scored highly on the "interest" component of the MUSIC motivation model. It was a proof of concept focused on motivation, not kinematics mastery. — [ASEE PEER](https://peer.asee.org/virtual-reality-for-robot-control-and-programming-in-undergraduate-engineering-courses)
- Mekid et al. (2011): in an industrial-arm vision project, students found that a trigonometric approach gave better position accuracy than DH, which became a learning point. — [Portsmouth research portal](https://researchportal.port.ac.uk/en/publications/integration-of-vision-and-robot-motion-a-novel-approach-to-teachi/)
- A Simscape Multibody virtual lab was used to reinforce DH after lectures in an undergraduate course (conference paper). — [Saudi Digital Library record](https://sindex.sdl.edu.sa/esploro/outputs/conferenceProceeding/ENHANCING-THE-LEARNING-OF-ROBOTICS-FOR/9942960608331)

### Inferences
- **Design implications:**
  - Step-by-step DH animation with parameter-to-geometry linking addresses the most commonly cited difficulty, perceiving the DH parameters.
  - Add "predict, then reveal" exercises: the student assigns frames or fills the DH table, and the tool checks it by overlaying the correct frames and comparing T0n numerically. This turns the visualizer into active learning, which is generally better supported than passive viewing.
  - Shareable URLs and short video exports serve instructors who use flipped or remote teaching.
- **Evidence quality:** do not claim measured learning gains in marketing. Present the module as aligned with the documented difficulties.

### Gaps
- I found no meta-analysis or large RCT specific to robotics kinematics visualization.
- I did not retrieve IEEE Transactions on Education or IJMEE articles specifically (the search surfaced conference and thesis work).
- I did not find a published taxonomy of student misconceptions in DH beyond qualitative statements. The confusion list in (b1) is based on textbook and teaching experience, not on a cited study.
