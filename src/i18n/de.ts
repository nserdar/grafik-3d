import type { Messages } from './tr.ts';

/** Deutsche UI-Texte. */
export const de: Messages = {
  appName: 'Grafik 3D',
  addObject: 'Objekt hinzufügen',
  deleteObject: 'Löschen',
  showObject: 'Einblenden',
  hideObject: 'Ausblenden',
  changeColor: 'Farbe ändern',
  equation: 'Gleichung',
  range: (name) => `Bereich von ${name}`,
  addSlider: (name) => `Schieberegler für ${name} hinzufügen`,
  sliderMin: 'Minimum des Schiebereglers',
  sliderMax: 'Maximum des Schiebereglers',
  sliderValue: (name) => `Wert von ${name}`,
  computeFailed: 'Konnte nicht gezeichnet werden',
  polarLabels: {
    cylindrical: 'Zylinderfläche · r = f(θ, z)',
    polar: 'Polarfläche · z = f(r, θ)',
    spherical: 'Kugelfläche · ρ = f(θ, φ)',
  },
  frenetLabel: 'Kurve aus Krümmung und Torsion · κ(s), τ(s)',
  flowLabel: 'Flusstrajektorie · x′ = F(x)',
  notDrawnYet: 'Noch nicht gezeichnet',
  invalidRange: 'Ungültiger Bereich',
  invalidSlice: 'Die Schnittposition ist keine Zahl',
  length: 'Länge',

  probe: {
    curvature: 'Krümmung',
    firstForm: 'I',
    secondForm: 'II',
    umbilic:
      'Nabelpunkt: jede Richtung ist Hauptrichtung (κ₁ = κ₂); Hauptrichtungen sind nicht definiert.',
    pointType: {
      elliptic: 'Elliptischer Punkt (K > 0): die Dupinsche Indikatrix ist eine Ellipse.',
      hyperbolic:
        'Hyperbolischer Punkt (K < 0): die Dupinsche Indikatrix ist ein Paar konjugierter Hyperbeln; die Lücken sind Asymptotenrichtungen.',
      parabolic:
        'Parabolischer Punkt (K = 0): die Dupinsche Indikatrix ist ein Paar paralleler Geraden.',
      planar: 'Flachpunkt (κ₁ = κ₂ = 0).',
    },
    euler: 'Euler: κ(θ) = κ₁ cos²θ + κ₂ sin²θ',
    eulerValue: (deg, k) => `θ = ${deg}° → κ(θ) = ${k}`,
    eulerHint:
      'Tippen Sie eine Richtung auf der Skala an oder drehen Sie sie mit ← → (θ wird von der κ₁-Richtung aus gemessen).',
    shape: 'Krümmungsdetails (Hauptrichtungen, Dupin, Euler)',
    toggle: 'Tangentialebene und Ableitungen',
    title: (row: number) => `Sonde · Zeile ${row}`,
    plane: 'Tangentialebene',
    hint: 'Ziehen Sie den Punkt oder klicken Sie auf die Fläche/Kurve; drehen Sie die blaue Spitze, um die Richtung zu ändern (bei z = f(x, y)). Auf einer Parameterfläche sind die Pfeile die Tangentenvektoren rᵤ und rᵥ.',
    curveToggle: 'Frenet-Rahmen und Krümmung',
    frame: 'Rahmen',
    frenet: 'Frenet (T, N, B)',
    bishop: 'Bishop (T, M₁, M₂)',
    along: 'Entlang der Kurve',
    thetaHint: '(von M₁ nach N)',
    cusp: '|r′| = 0: T ist nicht definiert (möglicherweise eine Spitze).',
    straight:
      'κ ≈ 0: die Kurve ist hier gerade; N, B, τ und der Schmiegkreis sind nicht definiert.',
  },

  flux: {
    toggle: 'Divergenzsonde',
    title: (row: number) => `Divergenz · Zeile ${row}`,
    shape: 'Form der Sonde',
    cube: 'Würfel',
    sphere: 'Kugel',
    size: 'Größe',
    view: 'Flächenfarbe',
    views: { total: 'F·n', x: 'P nₓ', y: 'Q n_y', z: 'R n_z' },
    center: 'Mittelpunkt',
    atCenter: '(im Mittelpunkt)',
    exact: 'im Mittelpunkt',
    inward: 'hinein',
    outward: 'heraus',
    hint: 'Ziehen Sie den gelben Mittelpunkt; verkleinern Sie die Größe, dann gilt Φ/V → div F.',
  },

  curl: {
    toggle: 'Rotationssonde (Schaufelrad)',
    title: (row: number) => `Rotation · Zeile ${row}`,
    axis: 'Radachse',
    axes: { x: 'x-Achse', y: 'y-Achse', z: 'z-Achse', curl: 'entlang rot F', custom: 'Frei' },
    radius: 'Schleifenradius',
    spin: 'Drehung',
    along: 'entlang der Schleife',
    against: 'entgegen',
    hint: 'Ziehen Sie den gelben Mittelpunkt und die rosa Achsenspitze; verkleinern Sie die Schleife, dann gilt Γ/πr² → (rot F)·n.',
  },

  integral: {
    agree: (thm: string) => `✓ Satz von ${thm}: beide Seiten stimmen überein`,
    mismatch: (d: string) => `✗ Die beiden Seiten unterscheiden sich (um ${d})`,
    notClosed: (s: string) =>
      `${s} ist keine geschlossene Fläche: der Divergenzsatz braucht eine geschlossene Fläche (Gegenbeispiel).`,
    singular: (f: string) =>
      `${f} wird innerhalb der Fläche unbeschränkt oder ist nicht definiert: der Satz verlangt, dass das Feld im ganzen Gebiet differenzierbar ist (Gegenbeispiel mit singulärem Punkt).`,
    undefinedValue:
      'Der Integrand ist irgendwo nicht definiert; prüfen Sie die Bereiche oder das Feld.',
    ampere: (i: string) => `Ampèresches Gesetz: I_ein = ∮B·dl / 4π = ${i}`,
    openLoop: (c: string) =>
      `${c} ist nicht geschlossen: das Ampèresche Gesetz braucht eine geschlossene Schleife.`,
    stokesHint: (f: string, s: string) =>
      `Der Satz von Stokes verlangt, dass ${f} überall auf ${s} differenzierbar ist: das Feld kann irgendwo auf der Fläche nicht definiert oder singulär sein (zum Beispiel entlang einer Achse).`,
    gaussLaw: (q: string) => `Gaußsches Gesetz: Q_ein = Φ / 4π = ${q}`,
    chargesNote:
      'Punktladungen sind singuläre Punkte: abseits von ihnen gilt ∇·E = 0, daher erfasst das Volumenintegral sie nicht; der Fluss hängt nur von den eingeschlossenen Ladungen ab (Einheiten mit k = 1).',
  },

  faraday: {
    along: (s: string) =>
      `ε > 0: Φ nimmt ab. Der induzierte Strom fließt entlang ∂${s} im positiven Sinn (rechte Hand um r_u × r_v) und wirkt der Abnahme entgegen (Lenz).`,
    against: (s: string) =>
      `ε < 0: Φ nimmt zu. Der induzierte Strom fließt entgegen ∂${s} und wirkt der Zunahme entgegen (Lenz).`,
    none: 'ε ≈ 0: der Fluss ändert sich gerade nicht, kein induzierter Strom.',
    plotLabel: (q: string, t: string, lo: string, hi: string) =>
      `Diagramm ${q}(${t}) von ${lo} bis ${hi}; drücken und ziehen verschiebt ${t}`,
    undefinedSamples:
      'Für manche T ist der Fluss nicht definiert (das Feld kann auf der Fläche singulär sein); das Diagramm bricht dort ab.',
    hint: (t: string) =>
      `Spielen Sie ${t} wie die Zeit ab: schreiben Sie den Magneten oder die Schleife in Abhängigkeit von ${t}. Das Diagramm umfasst den ganzen Bereich des Schiebereglers (μ₀/4π = 1).`,
  },

  frenet: {
    readout: (l: string, gap: string) => `L = ${l} · Schließlücke |r(L) − r(0)| = ${gap}`,
    stopped: (l: string) => `κ oder τ ist bei s = ${l} undefiniert: die Kurve endet dort.`,
    drift: 'Abweichung von der Orthonormalität des Rahmens',
    hint: 'Hauptsatz der Kurventheorie: κ(s) > 0 und τ(s) bestimmen die Kurve bis auf eine starre Bewegung. Die Frenet–Serret-Gleichungen werden mit RK4 über den s-Bereich gelöst; die Kurve beginnt im Ursprung in x-Richtung, erste Normale y. Konstante κ, τ: Helix; τ = 0: ebene Kurve; κ = s: Klothoide.',
  },
  particle: {
    drift: 'Fehler der Energiebilanz',
    driftHint:
      '|ΔK − W| / K_max: Abweichung zwischen der Änderung der kinetischen Energie und der Arbeit des Feldes. Boris erhält die Energie in einem reinen Magnetfeld; RK4 mit gleicher Schrittweite driftet.',
    stopped:
      'Die Bahn endete vorzeitig: das Feld ist irgendwo nicht definiert (eine Ladung oder ein Draht wurde getroffen).',
  },

  nl: {
    button: 'Aus Text hinzufügen',
    placeholder: 'z. B. Kugel mit Radius 2',
    hint: 'Geben Sie eine Form oder eine Formel in Worten ein: Kugel, Zylinder, Kegel, Torus, Ebene, Paraboloid, Sattel, Ellipsoid, Hyperboloid, Gyroid, Schraubenlinie, Kreis, Wirbel, Quelle. Mit „mit Schieberegler“ werden die Maße zu Parametern. Die Übersetzung läuft im Browser; der Text wird nirgendwohin gesendet.',
    add: 'Hinzufügen',
    none: 'Nicht verstanden. Versuchen Sie einen Formnamen oder eine Formel wie „z gleich x Quadrat plus y Quadrat“.',
    shapes: {
      sphere: 'Kugel',
      cylinder: 'Zylinder',
      cone: 'Kegel',
      torus: 'Torus',
      plane: 'Ebene',
      paraboloid: 'Paraboloid',
      saddle: 'Sattelfläche',
      ellipsoid: 'Ellipsoid',
      hyperboloid1: 'Einschaliges Hyperboloid',
      hyperboloid2: 'Zweischaliges Hyperboloid',
      gyroid: 'Gyroid',
      helix: 'Schraubenlinie',
      circle: 'Kreis',
      vortex: 'Wirbelfeld',
      source: 'Quellenfeld',
      sink: 'Senkenfeld',
      formula: 'Formel',
    },
    values: {
      radius: 'Radius',
      center: 'Mittelpunkt',
      axis: 'Achse',
      slope: 'Steigung',
      major: 'großer Radius',
      minor: 'kleiner Radius',
      normal: 'Normale',
      point: 'Punkt',
      equation: 'Gleichung',
      coefficient: 'Koeffizient',
      semiAxes: 'Halbachsen',
      pitch: 'Ganghöhe',
      formula: 'Formel',
    },
  },

  welcome: {
    title: 'Willkommen bei Grafik 3D',
    lead: '3D-Mathematik, Physik und Robotik im Browser. Geben Sie eine Gleichung in die Zeile ein (z. B. z = x^2 - y^2); die Szene erscheint sofort.',
    tryLabel: 'Oder mit einem Beispiel beginnen:',
    tips: (mod: string) =>
      `Ziehen zum Drehen, Mausrad oder zwei Finger zum Zoomen. Alle Befehle: ${mod}K · Tastenkürzel: ?`,
    privacy: 'Kein Konto, die App erhebt keine Daten: Die Szene steht nur im geteilten Link.',
    start: 'Los geht’s',
    command: 'Willkommenskarte anzeigen',
  },

  task: {
    title: 'Aufgabe',
    command: 'Aufgabentext (Aufgabenlink)',
    placeholder:
      'z. B. Zeichnen Sie die Tangentialebene von $z=x^2-y^2$ in (0, 0) und erklären Sie die Steigungsrichtungen.',
    hint: 'Der Text wird dem Link hinzugefügt; Text zwischen $…$ erscheint als Formel. Link mit „Teilen“ kopieren. Kein Server: Der Text steht nur im Link.',
    save: 'Speichern',
    cancel: 'Abbrechen',
    remove: 'Aufgabe entfernen',
    edit: 'Aufgabe bearbeiten',
    collapse: 'Aufgabe einklappen',
    expand: 'Aufgabe ausklappen',
    reply:
      'Bearbeiten Sie die Lösung in der Szene, kopieren Sie dann den Link mit „Teilen“ und senden Sie ihn Ihrer Lehrkraft; der Aufgabentext bleibt im Link.',
  },

  examples: {
    button: 'Beispiele',
    hint: 'Das Beispiel ersetzt die Liste; mit Rückgängig kehren Sie zurück. Bei klassischen Flächen fügt + sie der aktuellen Szene hinzu.',
    add: (title) => `Zur aktuellen Szene hinzufügen: ${title}`,
    groups: {
      surfaces: 'Flächen und Kurven',
      classics: 'Klassische Flächen',
      calculus: 'Vektoranalysis',
      em: 'Elektromagnetismus',
      dynamics: 'Dynamische Systeme',
      robotics: 'Robotik: Koordinatensysteme',
      traps: 'Fallen-Felder',
    },
  },

  history: {
    undo: 'Rückgängig',
    redo: 'Wiederholen',
  },

  animation: {
    play: (name: string) => `${name} abspielen`,
    pause: (name: string) => `${name} anhalten`,
    mode: 'Wiedergabemodus',
    speed: 'Geschwindigkeit',
    modes: { loop: 'Schleife', once: 'Einmal', bounce: 'Hin und her' },
  },

  sections: {
    slice: 'Schnittebene',
    noSlice: 'Kein Schnitt',
    slicePlane: (axis: string) => `Schnitt ${axis} = c`,
    plane: 'Ebene zeigen',
    intersect: 'Schnittkurve',
    noIntersect: 'Kein Schnitt',
    intersectRow: (row: number) => `Mit Zeile ${row} schneiden`,
    projection: 'Projektion:',
  },

  shading: {
    color: 'Farbe',
    solid: 'Einfarbig',
    height: 'Nach Höhe',
    contours: 'Höhenlinien',
    grid: 'Gitter',
    curvature: {
      K: 'Gaußsche Krümmung K',
      H: 'Mittlere Krümmung H',
      k1: 'Hauptkrümmung κ₁',
      k2: 'Hauptkrümmung κ₂',
    },
    curvatureGroup: 'Nach Krümmung',
    curvatureHint:
      'Blau negativ, weiß null, rot positiv. Das Vorzeichen von H und κ hängt von der Normalen ab (nach oben bei z = f(x, y); eine Kugel mit äußerer Normale hat H = −1/r); K nicht.',
    flow: {
      label: 'Strömungstextur (Flächen-LIC)',
      field: 'Feld',
      none: 'kein Feld gewählt',
      legend: '|F tangential|',
      hint: 'Die tangentiale Projektion des gewählten Vektorfelds auf die Fläche wird mit Linienintegralfaltung (LIC) texturiert: Streifen zeigen die Strömungsrichtung auf der Fläche, die Farbe die Größe des tangentialen Anteils. Das Feld muss eine benannte Vektorfeld-Zeile sein (z. B. F = (−y, x, 0)); Drahtfelder (Biot–Savart) werden nicht unterstützt. Die Textur wird auf dem (u, v)-Parametergitter verfolgt; geschlossene Flächen können eine Naht zeigen; wo das Feld senkrecht zur Fläche steht, bleibt die Textur verrauscht.',
    },
    distance: {
      label: 'Geodätischer Abstand (Wärmemethode)',
      from: 'Quelle',
      hint: 'Länge des kürzesten Wegs auf der Fläche von der Quelle aus, mit der Wärmemethode auf dem Netz (Crane u. a. 2013): kurzer Wärmefluss, Einheitsgradientenfeld, Poisson. Funktioniert auch bei impliziten Flächen. Die Quelle rastet am nächsten Knoten ein (oranger Punkt); dunkle Bänder sind Linien gleichen Abstands. Der Fehler sinkt mit der Netzweite; an Rändern und spitzen Ecken kann er einige Prozent betragen; getrennte Teile sind grau.',
      readout: (p: string, step: string) => `Quelle (${p}) · Bandabstand ${step}`,
    },
    net: {
      label: 'Kurvennetz',
      none: 'Kein Kurvennetz',
      principal: 'Krümmungslinien',
      asymptotic: 'Asymptotenlinien',
      both: 'Krümmungs- + Asymptotenlinien',
      asymptoticKey: 'Asymptotenlinien (K < 0)',
      hint: 'Krümmungslinien berühren in jedem Punkt eine Hauptrichtung (κ₁ oder κ₂); Asymptotenlinien berühren die Richtungen mit Normalkrümmung null (II(w, w) = 0) und existieren nur, wo K < 0 ist. Die Linien enden an Nabelpunkten (κ₁ = κ₂) und an der parabolischen Linie (K = 0).',
    },
    opacity: 'Deckkraft',
    checkHint:
      'Numerische Selbstprüfung: ∫∫K dA über den gezeichneten Teil (exaktes K an den Knoten, Trapezregel). Auf einer geschlossenen Fläche liefert Gauß–Bonnet ∫∫K dA = 2πχ, wobei χ = V − E + F unabhängig aus der Topologie des Netzes bestimmt wird. Eine Minimalfläche hat H ≡ 0.',
    minimal: 'minimal',
    boundaryHint:
      'Gauß–Bonnet mit Rand über das ganze Parameterrechteck (Definitionsbereich): ∬K dA + ∮k_g ds + Σθ = 2π. Kanten und Eckwinkel aus Ableitungen mit dualen Zahlen; das ganze Rechteck wird verwendet, auch wenn der Darstellungsbereich die Fläche abschneidet.',
  },

  field: {
    length: 'Pfeillänge',
    linear: 'Proportional',
    normalize: 'Gleich',
    log: 'Logarithmisch',
    density: 'Pfeile pro Achse',
    colorByMagnitude: 'Nach Betrag färben',
    slice: 'Schnitt',
    sliceNone: 'Ganzer Bereich',
    slicePlane: (axis: string) => `${axis} =`,
    sliceAt: (axis: string) => `Schnittposition (${axis})`,
    magnitude: 'Betragsskala',
    arrows: 'Pfeile',
    helmholtz: {
      none: 'Helmholtz: das Feld selbst',
      grad: 'Helmholtz: wirbelfreier Anteil −∇φ',
      solenoidal: 'Helmholtz: quellenfreier Anteil',
      hint: 'Helmholtz-Zerlegung F = −∇φ + S: φ ist das Newton-Potential der Quelle ∇·F im Kasten (32³ Zellen, FFT); S = F + ∇φ ist quellenfrei. Im Kasten ist die Zerlegung nicht eindeutig; dies ist die Freiraum-Wahl: Liegt die Quelle im Kasten, ergibt sie genau den Gradientenanteil. Die Genauigkeit hängt von der Zellgröße ab (~10 % bei feinen Details). Die div/curl-Karte gilt für den gewählten Anteil: curl von −∇φ und div von S sollten ~0 sein. Sonden und Integrale verwenden F.',
    },
    curlArrows: 'rot-F-Pfeile',
    map: 'Farbkarte im Schnitt',
    maps: {
      none: 'Keine Farbkarte',
      div: 'Karte von div F',
      curl: 'Karte von |rot F|',
      magnitude: 'Karte von |F|',
      lic: 'Strömungstextur (LIC)',
    },
    licLog: 'log |F|',
    licLogHint:
      'Farbe nach dem Logarithmus von |F|: schwache Bereiche bleiben bei Feldern mit Singularitäten wie Ladungen und Drähten unterscheidbar (die Legendenenden sind weiterhin |F|-Werte).',
    licNote: 'Farbe |F|, Streifen zeigen die Strömungsrichtung',
    licHint:
      'Linienintegralfaltung (LIC): weißes Rauschen wird entlang des auf die Schnittebene projizierten Feldes gemittelt, die Textur streckt sich entlang der Stromlinien. Farbe ist |F| (Bereich in der Legende), Helligkeit die Textur. Wo das Feld senkrecht zur Ebene steht, bleibt die Textur verrauscht; die Richtung (vor/zurück) ist aus der Textur nicht ablesbar.',
    particles: {
      label: 'Partikel (GPU)',
      count: 'Partikelanzahl',
      countLabel: (n: number) => `${n / 1024}K Partikel`,
      speed: 'Geschwindigkeitsfaktor',
      hint: 'Tausende Partikel strömen entlang des Feldes (der Ausdruck wird nach GLSL übersetzt, RK2-Schritte auf der GPU). Die Streifenfarbe ist |F| (Viridis), die Länge die Geschwindigkeit. Die Geschwindigkeit ist visuell skaliert: beim 95. Perzentil von |F| legt ein Partikel ~15 % der Box pro Sekunde zurück. Bei gewählter Schnittebene bleiben die Partikel in dieser Ebene (ebener Anteil des Feldes). Partikel entstehen neu, wenn ihre Lebensdauer endet, sie die Box verlassen oder auf einen undefinierten Wert treffen; die GPU rechnet in einfacher Genauigkeit.',
      wires: 'nicht für Drahtfelder',
      unsupported: 'Ausdruck nicht auf der GPU ausführbar',
    },
    mapPlane: 'Kartenebene',
    mapContours: 'Höhenlinien',
    mapContoursTitle:
      'Niveaulinien auf der Karte bei Vielfachen einer runden Schrittweite (auf der divergierenden Skala einschließlich null)',
    streamlines: 'Stromlinien',
    seeding: 'Startpunkte',
    seedings: {
      plane: 'Gitter auf Ebene',
      rake: 'Rechen',
      click: 'Durch Klicken',
      charges: 'Von Ladungen (flussproportional)',
    },
    chargesHint:
      'So viele Linien verlassen die größte Ladung; die anderen erhalten Linien proportional zu |q|.',
    equipotential: 'Äquipotentialflächen',
    equipotentialCount: 'Niveaus pro Vorzeichen',
    seedPlane: 'Startebene',
    seedCount: 'Anzahl der Startpunkte',
    rakeHint: 'Ziehen Sie die blauen Enden in der Szene.',
    clickHint: (n: number) =>
      `Klicken Sie auf die Ebene, um Startpunkte hinzuzufügen (${n} Startpunkte).`,
    clearSeeds: 'Leeren',
  },

  toggleList: 'Liste ein-/ausklappen',

  language: {
    label: 'Sprache',
    switchTo: (name: string) => `Sprache: ${name}`,
  },

  share: {
    button: 'Link kopieren',
    copied: 'Link kopiert',
    manual: 'Link kopieren:',
    close: 'Schließen',
  },

  geodesic: {
    toggle: 'Geodäte',
    title:
      'Geodätisches Schießen: der geradeste Weg auf der Fläche (RK45 in der u-v-Ebene). Bei z = f(x, y) mit eingeschalteter Sonde startet sie am Sondenpunkt entlang des Richtungspfeils; ziehen Sie die Sonde zum Zielen.',
    fromProbe: 'von der Sonde (Punkt und Richtungspfeil ziehen)',
    auto: 'auto',
    angle: 'Anfangswinkel (Grad; auf Parameterflächen in der Tangentialebene von r_u aus gemessen)',
    length: 'Bogenlänge (leer: 1,5 × der Bereich)',
    circles: 'Geodätische Kreise',
    circlesTitle:
      '24 Geodäten in gleichen metrischen Winkeln vom Start und geodätische Kreise mit drei Radien (der größte ist s/2 oder 0,15 × der Bereich)',
    readout: (s, drift, c0, c1) =>
      `s = ${s} · Geschwindigkeitsdrift ${drift} · Clairaut L_z ${c0} → ${c1} (konstant auf einer Rotationsfläche)`,
    mode: 'Geodätenmodus',
    modes: { shoot: 'Schießen', connect: 'Zwei Punkte', transport: 'Paralleltransport' },
    connectHint:
      'Geodäte zwischen zwei Punkten: Anfangswinkel und Bogenlänge ab A werden mit Newton korrigiert, bis das Ende auf B trifft (Schießverfahren). Die Geodäte muss nicht eindeutig sein (zwei Bögen auf einer Kugel, viele auf einem Torus); gezeigt wird die kürzeste aus mehreren Anfangsschätzungen, die nicht der kürzeste Weg sein muss.',
    connectReadout: (l: string, chord: string, it: number) =>
      `L = ${l} ≥ |AB| = ${chord} (Sehne) · Newton ${it} Schritte`,
    connectFailed:
      'Keine Geodäte gefunden: Definitionsbereich oder Darstellungsbereich trennen möglicherweise die Punkte.',
    transportHint:
      "Paralleltransport: Der Tangentialvektor in Richtung θ wird längs des (u, v)-Kreises mit Radius ρ um (u₀, v₀) transportiert, ohne sich auf der Fläche zu 'drehen'. Nach einem Umlauf ist er um Δφ gedreht (Holonomie); nach Gauß–Bonnet ist Δφ gleich ∬K dA über das umschlossene Gebiet (bis auf Vielfache von 360°). Null auf Ebene und Zylinder, positiv auf der Kugel, negativ auf einem Sattel.",
    radius: 'ρ: Radius des (u, v)-Kreises (leer: 0,15 des Bereichs)',
    transportReadout: (dphi: string, k: string, drift: string) =>
      `Holonomie Δφ = ${dphi}° · ∬K dA = ${k}° (Gauß–Bonnet) · |V|-Abweichung ${drift}`,
    transportFailed:
      'Der Kreis verlässt den Definitionsbereich oder läuft durch einen singulären Punkt: ρ verkleinern.',
    stops: {
      domain: 'hat den Parameterbereich oder den Darstellungsbereich verlassen',
      singular: 'an einem singulären Punkt angehalten',
    },
  },

  curveExtras: {
    label: 'Extras',
    evolute: 'Evolute',
    tantrix: 'Tantrix',
    comb: 'Krümmungskamm',
    sphere: 'Schmiegkugel',
    darboux: 'Darboux',
    plot: 'κ(t), τ(t)',
    titles: {
      evolute: 'Evolute: die Bahn der Krümmungsmittelpunkte r + N/κ',
      tantrix:
        'Tantrix: die Spur des Einheitstangentenvektors T(t) auf der Einheitskugel (in der Ecke; Antippen der Kugel verschiebt die Sonde)',
      comb: 'Krümmungskamm: Zahnlänge proportional zu κ, vom Krümmungsmittelpunkt weg zeigend',
      sphere:
        'Schmiegkugel: die Kugel mit Berührung dritter Ordnung (keine bei einer ebenen Kurve)',
      darboux:
        'Darboux-Vektor ω = τT + κB: Winkelgeschwindigkeit des Frenet-Rahmens (pro Bogenlänge)',
      plot: 'Diagramm von Krümmung κ(t) und Torsion τ(t); Antippen oder Ziehen verschiebt die Sonde',
    },
    tantrixTitle: 'Tantrix T(t)',
    plotLabel: (name, lo, hi) =>
      `Diagramm ${name}, von ${lo} bis ${hi}; Markierung beim t der Sonde`,
    sphereRow: (c, r) => `${c}  R = ${r}`,
    sphereNone: 'nicht definiert (τ = 0: ebener Punkt)',
    darbouxRow: (w, n) => `${w}  |ω| = √(κ² + τ²) = ${n}`,
  },

  gauss: {
    toggle: 'Verknüpfte Gauß-Abbildung (Einheitskugel in der Ecke)',
    title: 'Gauß-Abbildung n(p)',
    label: 'Gauß',
    ratio: (r, k) => `Bildfläche / Flächenstück = ${r}  (K = ${k})`,
    hint: 'Die Kugel zeigt das Bild der Einheitsnormalen der Fläche (Farbe: Höhe auf der Fläche). Gelb: das Flächenstück um die Sonde; das Flächenverhältnis nähert sich K, und an einem Sattel ist das Bild umgekehrt (negativ). Antippen der Kugel verschiebt die Sonde zum Punkt mit dieser Normalen.',
  },

  cas: {
    label: 'Symbolische Operationen',
    hint: 'Symbolisches Integral, Ableitung, Lösen, Faktorisieren, Ausmultiplizieren und Vereinfachen mit der CortexJS Compute Engine. Die Engine wird beim ersten Gebrauch in einem eigenen Worker geladen (einige MB, einmalig). Das Ergebnis kann als neue Zeile eingefügt werden; stückweise und logische Ausdrücke werden nicht übersetzt.',
    ops: {
      integrate: '∫ … d(Variable)',
      derivative: '∂/∂(Variable)',
      solve: 'Lösen (nach Variable)',
      factor: 'Faktorisieren',
      expand: 'Ausmultiplizieren',
      simplify: 'Vereinfachen',
    },
    variable: 'Variable',
    run: 'Berechnen',
    running: 'Wird berechnet…',
    add: 'Als Zeile einfügen',
    unsupported:
      'Dieser Ausdruck lässt sich nicht für die symbolische Engine übersetzen (stückweise oder logischer Operator).',
    unsolved: 'Kein symbolisches Ergebnis gefunden.',
    failed: 'Berechnung fehlgeschlagen.',
    timeout: 'Nach 10 Sekunden nicht fertig; abgebrochen.',
  },

  level: {
    advanced: 'Erweiterte Werkzeuge (Differentialgeometrie)',
    hint: 'Die Grundstufe (Analysis III) reduziert die Fülle: Krümmungsfärbung, Sondenform, Gauß-Abbildung, RMF-Rahmen, Kurvenextras und Geodäten erscheinen nur, wenn sie eingeschaltet sind. Änderbar in den Anzeigeeinstellungen (Aa).',
    more: (n) => `+ Erweiterte Werkzeuge (${n})`,
    toggle: (on) =>
      on
        ? 'Zur Grundstufe wechseln (erweiterte Werkzeuge ausblenden)'
        : 'Erweiterte Werkzeuge anzeigen',
  },

  ik: {
    title: 'Inverse Kinematik (eben, analytisch)',
    show: 'Ziel und Lösungen zeigen',
    target: 'Ziel',
    phi: 'Orientierung der Spitze φ (°)',
    up: 'Ellbogen oben',
    down: 'Ellbogen unten',
    apply: 'Übernehmen',
    far: 'Ziel unerreichbar: außerhalb der Reichweite des Arms (|w| > a₁ + a₂)',
    near: 'Ziel unerreichbar: zu nah an der Basis (|w| < |a₁ − a₂|)',
    hint: 'Kosinussatz: cos q₂ = (x² + y² − a₁² − a₂²) / (2a₁a₂); beide Lösungen (Ellbogen oben/unten nach dem Vorzeichen von q₂) erscheinen als blasse blaue und orange Geister in der Szene. 3R: Handgelenkpunkt w = p − a₃(cos φ, sin φ), q₃ = φ − q₁ − q₂.',
    noSlider: 'Keine Gelenk-Schieberegler (zuerst hinzufügen)',
  },

  exercise: {
    create: 'Übung erstellen',
    createHint:
      'Die aktuelle Tabelle wird zur Lösung; teilen Sie den Link. Die Lösung steckt komprimiert im Link: das unterstützt das Lernen, hält eine Aufgabe aber nicht geheim.',
    tableTitle: 'Koordinatensysteme festlegen: die DH-Tabelle finden',
    tipTitle: 'Vorhersagen: wo ist die Spitze?',
    tableIntro:
      'Bringen Sie den blassen violetten Zielroboter mit Ihrer eigenen Tabelle zur Deckung. Legen Sie die Koordinatensysteme frei fest; die Prüfung vergleicht T₀ₙ in sechs verschiedenen Stellungen.',
    tipIntro:
      'Berechnen Sie die Position der Spitze aus der Tabelle und den Gelenkwerten und prüfen Sie dann. Der Roboter ist verborgen.',
    check: 'Prüfen',
    showAnswer: 'Lösung zeigen',
    hideAnswer: 'Lösung ausblenden',
    answer: 'Lösungstabelle',
    reveal: 'Roboter zeigen',
    hide: 'Roboter ausblenden',
    newQuestion: 'Neue Frage',
    guess: 'Vermutung',
    match: 'Richtig: T₀ₙ stimmt in allen sechs Stellungen mit dem Ziel überein',
    position:
      'Die Spitze stimmt, aber die Orientierung weicht ab: prüfen Sie α oder θ der letzten Zeile',
    wrong: (diff) => `T₀ₙ weicht vom Ziel ab (größte Abweichung ${diff})`,
    invalid:
      'Die Tabelle kann nicht ausgewertet werden: eine Zelle ist fehlerhaft oder verwendet einen undefinierten Namen',
    tipOk: (error) => `Richtig (Abweichung ${error})`,
    tipMiss: (error, tolerance) => `Abweichung ${error}; akzeptiert unter ${tolerance}`,
    tipAnswer: (tip) => `Tatsächliche Spitze: (${tip})`,
    remove: 'Übung entfernen',
    removeHint: 'Die Tabelle wird auf die Lösung zurückgesetzt',
  },

  rotation: {
    title: 'Darstellungen der Rotation',
    zyxHint: 'ZYX-Euler (Gieren ψ, Nicken θ, Rollen φ): R = Rz(ψ)·Ry(θ)·Rx(φ)',
    zyzHint: 'ZYZ-Euler: R = Rz(φ)·Ry(θ)·Rz(ψ), θ ∈ [0°, 180°]',
    axis: 'Achse-Winkel',
    axisHint: 'Winkel θ um die Einheitsachse k (Rodrigues); θ ∈ [0°, 180°]',
    quat: 'Quaternion',
    quatHint: 'Einheitsquaternion q = (w, x, y, z), w ≥ 0 (q und −q beschreiben dieselbe Rotation)',
    lockZYX: 'Gimbal Lock: θ = ±90°, nur ψ ∓ φ ist bestimmt (φ auf 0 gesetzt)',
    lockZYZ: 'Gimbal Lock: θ = 0° oder 180°, nur φ ± ψ ist bestimmt (ψ auf 0 gesetzt)',
    nearLock:
      'nahe am Gimbal Lock: die äußeren Winkel reagieren sehr empfindlich auf kleine Drehungen',
    lockHint:
      'Die erste und die dritte Drehung fallen auf dieselbe Achse: ein Freiheitsgrad geht verloren. Euler-Winkel sind in dieser Stellung nicht eindeutig; Quaternionen und Achse-Winkel sind nicht betroffen.',
  },

  robot: {
    joints: 'Gelenke',
    revolute: 'Drehgelenk (θ variabel)',
    prismatic: 'Schubgelenk (d variabel)',
    jointSlider: (name) => `Gelenkwert ${name}`,
    notSymbol: 'die variable Zelle ist kein Name (z. B. q_1 eingeben)',
    undefined: (name) => `${name} ist nicht definiert`,
    derived: 'abgeleiteter Parameter (kein Schieberegler)',
    outOfLimits: (min, max) => `außerhalb der Grenzen [${min}, ${max}]`,
    addSliders: (n) => `+ Gelenk-Schieberegler (${n})`,
    addSlidersHint:
      'Fügt für undefinierte Gelenknamen Schiebereglerzeilen mit den Grenzen ±π (Drehgelenk) oder [0, 1] (Schubgelenk) hinzu; der Schiebereglerbereich der Zeile ist die Grenze.',
    trace: 'Spur der Spitze',
    traceHint:
      'Wenn sich die Gelenke ändern (Schieberegler oder Wiedergabe), wird die Bahn des Endeffektors gezeichnet.',
    clearTrace: 'Spur löschen',
    jacobian: 'Jacobi-Pfeile',
    jacobianHint:
      'Spalten der geometrischen Jacobi-Matrix als Pfeile an der Spitze: J_v ist die Geschwindigkeit der Spitze bei Einheitsgelenkgeschwindigkeit, J_ω der Beitrag zur Winkelgeschwindigkeit. Die Farben entsprechen den Spaltenüberschriften unten.',
    jacobianOff: 'aus',
    trajectory: 'Trajektorie (A → B)',
    trajectoryHint:
      'Punkt-zu-Punkt-Gelenktrajektorie: alle Gelenke starten und stoppen gemeinsam. Kubisch hat einen Beschleunigungssprung an den Enden, quintisch dort Geschwindigkeit und Beschleunigung null, trapezförmig (LSPB) konstante Beschleunigung, Gleitphase und Verzögerung. Die Bahn ist im Gelenkraum gerade; schalten Sie die Spur der Spitze ein, um deren Bahn zu sehen.',
    trajectoryStale: 'Die Trajektorie passt nicht zu diesen Gelenken.',
    trajectoryReset: 'Neu erstellen',
    profile: 'Profil',
    trajectorySpace: 'Bahnraum',
    trajectorySpaceHint:
      'Gelenkraum: jedes Gelenk bewegt sich linear von A nach B (die Spitze beschreibt eine Kurve). Kartesisch: die Spitze folgt der Geraden A→B; die Gelenke ergeben sich an jedem Abtastpunkt aus der inversen Kinematik (DLS, ausgehend von der vorherigen Lösung), dasselbe Zeitprofil treibt den Bahnparameter. Nahe Singularitäten wachsen die Gelenkgeschwindigkeiten.',
    trajectorySpaces: { joint: 'Gelenkraum', cartesian: 'Kartesisch (gerade Spitze)' },
    cartesianReadout: (len: string, dev: string, end: string) =>
      `Spitzenbahn ist eine Gerade der Länge ${len}; größte Abweichung ${dev}, Gelenkdifferenz in B ${end}.`,
    cartesianEndWarn:
      'Die Spitze erreichte B in einer anderen Gelenkkonfiguration (z. B. umgeklappter Ellbogen) oder Limits haben gestört.',
    profiles: { cubic: 'Kubisch', quintic: 'Quintisch', lspb: 'Trapezförmig (LSPB)' },
    duration: 'Dauer (s)',
    blend: 'Übergangsanteil t_b/T',
    capture: 'Aktuell',
    captureHint: 'Schreibt die aktuelle Stellung an dieses Ende',
    trajectoryLimits: 'A oder B liegt außerhalb der Gelenkgrenzen',
    trajectoryTime: 'Zeitmarkierung',
    trajectoryTable: 'q, q̇, q̈ an der Markierung',
    trajectoryPeaks: (v, a) => `Größtes |q̇| = ${v}, |q̈| = ${a} (längstes Gelenk)`,
    plotLabel: (name, lo, hi) => `Diagramm ${name}, von ${lo} bis ${hi}`,
    workspace: 'Arbeitsraum',
    workspaceThousand: 'Tsd. Punkte',
    workspaceHint:
      'Monte Carlo: die Gelenke werden gleichverteilt innerhalb ihrer Grenzen abgetastet und die Spitze jeder Stellung gezeichnet (Farbe: Manipulierbarkeit w). Wird neu berechnet, wenn sich Tabelle oder Grenzen ändern, nicht mit den Gelenk-Schiebereglern.',
    workspaceScale: 'Farbskala der Manipulierbarkeit',
    workspaceStats: (count, reach, mean, near) =>
      `${count} Punkte · größte Reichweite ${reach} · mittleres w ${mean} · nahe singulär ${near} %`,
    workspacePending: 'Wird berechnet…',
    fitBounds: 'Bereich an die Wolke anpassen',
    fitBoundsHint:
      'Setzt den Darstellungsbereich so, dass Arbeitsraum und Basis enthalten sind (rückgängig machbar).',
    workspaceFailed: 'Der Arbeitsraum konnte nicht berechnet werden',
    workspaceWarning:
      'Dichte ist keine Qualität: dichte Bereiche sind das Bild der gleichverteilten Gelenkabtastung; die Farbe zeigt die Manipulierbarkeit. Der Umriss ist nur so gut wie die Abtastung, keine exakte Grenze.',
    ellipsoid: 'Ellipsoid',
    velocity: 'Geschwindigkeit',
    force: 'Kraft',
    ellipsoidHint:
      'An der Spitze, aus der Positions-Jacobi-Matrix J_v. Das Geschwindigkeitsellipsoid enthält die Spitzengeschwindigkeiten bei Einheitsgelenkgeschwindigkeit (Halbachsen σᵢuᵢ); das Kraftellipsoid enthält die Spitzenkräfte, die von Einheitsgelenkmomenten ausgeglichen werden (Halbachsen uᵢ/σᵢ): gleiche Achsen, reziproke Längen. Die Kraft wird zur Anzeige auf 0,3 × den Bereich begrenzt. Richtungen, die ein ebener Arm nie erreichen kann, werden nicht berücksichtigt.',
    velocityFormula: 'Geschwindigkeitsellipsoid: ẋᵀ(JJᵀ)⁻¹ẋ ≤ 1',
    forceFormula: 'Kraftellipsoid: fᵀ(JJᵀ)f ≤ 1',
    manipulability: (w, rank) => `w = √det(JJᵀ) = ${w} (Rang ${rank})`,
    singular: 'Singulär: die Spitze kann sich nicht entlang des roten Pfeils bewegen',
    nearSingular:
      'Nahe singulär: eine Bewegung entlang des roten Pfeils erfordert sehr große Gelenkgeschwindigkeiten',
    drag: 'Spitze ziehen (DLS)',
    dragHint:
      'Ziehen Sie den gelben Griff an der Spitze: eine adaptive gedämpfte inverse Kinematik nach der Methode der kleinsten Quadrate schreibt die Gelenk-Schieberegler (Grenzen werden eingehalten). Ist das Ziel unerreichbar, führt eine rote Linie von der Spitze dorthin.',
    dragDisabled:
      'Jede Gelenkvariable muss ein eigener Parameter mit Schieberegler sein (zuerst die Gelenk-Schieberegler hinzufügen).',
    dragOk: (error) => `am Ziel (Fehler ${error})`,
    dragMiss: (error) => `unerreichbar: die nächste Stellung ist ${error} entfernt`,
    screw: {
      kind: 'Jacobi-Form',
      geometric: 'Geometrisch (Spitzengeschwindigkeit)',
      space: 'Raum J_s (Schraubachsen)',
      body: 'Körper J_b (im Spitzenrahmen)',
      hint: 'Geometrisch: jede Spalte ist die lineare und die Winkelgeschwindigkeit der Spitze. Raum J_s: die Schraubachsen S = (ω, −ω × q) in der aktuellen Stellung; der lineare Teil ist die Geschwindigkeit des Punkts im Raumursprung (v_Spitze = v_s + ω × p_Spitze). Körper J_b = Ad_{T⁻¹} J_s: dieselben Twists im Spitzenrahmen.',
      poeTitle: 'Produkt der Exponentiale: T(q) = e^([S₁]q₁) ⋯ e^([Sₙ]qₙ) M (Grundstellung q = 0)',
      poeHint:
        'Raum-Schraubachsen und Spitzenrahmen M in der Grundstellung (alle Gelenkvariablen 0). Eine Drehschraube hat Steigung 0, ihre Achse ist eine Gerade durch einen Punkt. Schubgelenk: ω = 0, Steigung ∞.',
      revolute: (axis: string, point: string, pitch: string) =>
        `Dreh: Achse ${axis}, Punkt ${point}, Steigung ${pitch}`,
      prismatic: (axis: string) => `Schub: Richtung ${axis}, Steigung ∞`,
      homeTip: (p: string) => `Spitze ${p}`,
      matches: (e: string) => `✓ PoE = DH (Differenz ${e})`,
      mismatch: (e: string) =>
        `⚠ PoE ≠ DH (Differenz ${e}): die Gelenkvariable ist in ihrer Zelle möglicherweise skaliert`,
      noHome:
        'Für PoE muss jede Gelenkvariable allein als Name in ihrer Zelle stehen (wie q₁); ein Ausdruck (q₁ + π/2) lässt die Grundstellung offen.',
    },
    poe: {
      title: 'Aus PoE aufbauen (Schraubachsen → DH)',
      hint: 'Raumschraubachsen Sᵢ = (ω, v) und Grundstellungsrahmen M eingeben; eine äquivalente Standard-DH-Tabelle (bei Bedarf mit festen Basis- und Werkzeugzeilen) ersetzt die Tabelle dieses Roboters. Drehgelenk: |ω| = 1, v = −ω × q (Steigung 0); Schubgelenk: ω = 0, v die Richtung. Gelenkzellen sind reine q_i; die PoE-Grundstellung (θ = 0) wird der Startwert der Schieberegler: q_i = θ_i + Versatz.',
      screws: 'Sᵢ = ωx ωy ωz vx vy vz (ein Gelenk pro Zeile)',
      m: 'M (3 × 4: R | p)',
      apply: 'DH-Tabelle aufbauen',
      fill: 'Aus aktuellem Roboter füllen',
      fillHint:
        'Schraubachsen und M dieses Roboters (in Grundstellung; sonst in der aktuellen Stellung)',
      parseScrews: 'Jede Zeile braucht 6 Zahlen (ω, v).',
      parseM: 'M braucht 12 Zahlen (3 × 4) oder 16 Zahlen (4 × 4).',
      notRigid: 'Der Rotationsteil von M ist nicht orthonormal (det R muss 1 sein).',
      pitch: (i: string) =>
        `S${i}: ω · v ≠ 0 (Schraubenbewegungen mit Steigung werden nicht unterstützt).`,
      zero: (i: string) => `S${i} ist der Nullvektor.`,
      urdf: 'URDF laden…',
      urdfHint:
        'Serielle Kette aus einer URDF-Datei: Gelenk-origin/axis/limit werden gelesen und in der Grundstellung in Schraubachsen und M umgewandelt (Visualisierungsnetze, Masse und mimic werden ignoriert). Bei verzweigten Modellen das Endglied wählen; Limits gehen an die Schieberegler.',
      urdfTip: 'Endglied',
      urdfTipOption: (link: string, n: string) => `${link} (${n} Gelenke)`,
      urdfLoaded: (name: string, joints: string) =>
        `URDF „${name}“ gelesen: ${joints}. Mit „DH-Tabelle aufbauen“ übernehmen.`,
      urdfErrors: {
        xml: (d: string) => `URDF nicht lesbar (XML oder fehlendes Feld${d ? `: ${d}` : ''}).`,
        noJoints: () => 'Die URDF hat keine beweglichen Gelenke.',
        tree: (d: string) =>
          `Die Glieder bilden keinen Baum mit einer Wurzel${d ? ` (${d})` : ''}.`,
        type: (d: string) => `Nicht unterstützter Gelenktyp: ${d} (floating/planar).`,
        axis: (d: string) => `Gelenkachse ist null: ${d}.`,
      },
      done: (n: string, f: string) =>
        `DH-Tabelle mit ${n} Zeilen aufgebaut (${f} feste Zeilen); Schieberegler in Grundstellung.`,
    },
    gravity: {
      toggle: 'Schwerkraftmoment',
      hint: 'Statisches Haltemoment G(q) = ∂V/∂q: das Moment, das jedes Gelenk aufbringen muss, um den Arm in dieser Stellung zu halten (g = 9,81 m/s² in −z-Richtung). Modell: jedes DH-Glied ist ein gleichförmiger Stab vom vorherigen Rahmenursprung zum eigenen, ρ = 1 kg/m (Masse ρ√(a² + d²); bei Schubgelenken zählt das variable d nicht); Gewichtspfeile in den Schwerpunkten in der Szene.',
      payload: 'Last (kg)',
      payloadHint: 'Punktlast an der Spitze (kg); mit orangem Pfeil dargestellt.',
      formula: 'τ = G(q) = Σ mᵢ g J_v,cᵢᵀ ẑ (Haltemoment)',
      summary: (m: string, v: string) =>
        `Gesamtmasse ${m} kg · potentielle Energie V = ${v} J (Basis z = 0)`,
    },
    jacobianMatrix: 'Jacobi-Matrix',
    jointColumn: (i) => `Gelenk ${i}`,
    preset: 'Vorgefertigter Roboter',
    matrix: 'Angezeigte Transformation',
    endFrame: (n) => `T₀${n} (Spitze)`,
    link: (i) => `A${i} = T${i - 1},${i} (Glied ${i})`,
    partial: (i) => `T₀${i}`,
  },

  dh: {
    thetaHint: 'θ: Winkel zwischen den x-Achsen um z (die Variable eines Drehgelenks)',
    dHint: 'd: Versatz entlang z (die Variable eines Schubgelenks)',
    aHint: 'a: Gliedlänge entlang x (bei MDH Craigs a_{i−1})',
    alphaHint: 'α: Verdrehung zwischen den z-Achsen um x (bei MDH Craigs α_{i−1})',
    joint: 'Gelenk',
    convention: 'Konv.',
    conventionHint:
      'DH (Standard): A = Rz(θ) Tz(d) Tx(a) Rx(α). MDH (modifiziert, Craig): A = Rx(α_{i−1}) Tx(a_{i−1}) Rz(θ) Tz(d). Pro Zeile wählbar.',
    revolute: 'Dreh',
    prismatic: 'Schub',
    fixed: 'Fest',
    remove: 'Entfernen',
    cell: (name, row) => `${name} (Zeile ${row})`,
    jointOf: (row) => `Gelenktyp in Zeile ${row}`,
    conventionOf: (row) => `Konvention in Zeile ${row}`,
    removeRow: (row) => `Zeile ${row} entfernen`,
    addRow: '+ Gelenk',
    toStd: 'In Standard-DH umwandeln',
    toMdh: 'In modifizierte DH (Craig) umwandeln',
    convertHint:
      'Die Tabelle wird in elementare Transformationen zerlegt und der Reihe nach im Zielmuster neu gruppiert; T₀ₙ bleibt exakt erhalten (bei Bedarf wird am Anfang oder Ende eine feste Zeile hinzugefügt).',
    check: (target, rows, diff, ok) =>
      `${ok ? '✓' : '⚠'} Äquivalente ${target}-Tabelle (${rows} Zeilen) ergibt dasselbe T₀ₙ: größte Abweichung ${diff}`,
    checkUnavailable: 'Gleichheitsprüfung von T₀ₙ: die Tabelle kann nicht ausgewertet werden',
    checkHint:
      'Die Tabelle wird in die andere Konvention umgewandelt und beide T₀ₙ werden bei gleichen Gelenkwerten verglichen (größte Eintragsabweichung).',
    joints: (n) => `${n} Gelenke`,
    endFrame: 'Endkoordinatensystem T₀ₙ',
    stepStart: 'Schritt für Schritt',
    stepStop: 'Schritt für Schritt schließen',
    stepHint:
      'Das Koordinatensystem wandert Transformation für Transformation von der Basis zur Spitze (DH: θ → d → a → α, MDH: α → a → θ → d); Zielsysteme sind blass, Gelenkachsen (z) dünne Linien. Fährt man über eine Zeile, wird ihr System hervorgehoben, und umgekehrt.',
    stepGroup: 'Schritt-für-Schritt-Wiedergabe',
    first: 'Zum Anfang',
    prev: 'Vorheriger Schritt',
    play: 'Abspielen',
    pause: 'Anhalten',
    next: 'Nächster Schritt',
    last: 'Zum Ende',
    progress: 'Fortschritt',
    stepLabel: (n, total, row, op, cell, value) =>
      `Schritt ${n}/${total} · Zeile ${row}: ${op}(${cell} = ${value})`,
  },

  frame: {
    matrix: 'Homogene 4×4-Transformation',
    cell: (i, j) => `Matrix (${i}, ${j})`,
    rigid: (angle) => `✓ starre Transformation (RᵀR = I, det R = 1) · Drehung ${angle}°`,
    notRigid: (error, det) =>
      `⚠ nicht starr: max|RᵀR − I| = ${error}, det R = ${det} (Achsen verzerrt)`,
    checkHint:
      'Koordinatensystem: die Spalten von R sind die x-, y-, z-Achsen (rot, grün, blau), die letzte Spalte ist der Ursprung. Lineares Mischen von Matrixeinträgen macht R nicht orthogonal; slerp(A, B, s) interpoliert die Drehung mit Quaternionen.',
  },

  selfCheck: {
    button: 'Numerische Selbstprüfungen',
    title: 'Numerische Selbstprüfungen',
    intro:
      'Flächen mit bekannten Ergebnissen durchlaufen die eigene Zeichenkette der App (Parser, duale Ableitungen, Netz). Auf geschlossenen Flächen Gauß–Bonnet: ∫∫K dA = 2πχ, wobei χ unabhängig aus der Topologie des Netzes gezählt wird.',
    case: 'Fall',
    expected: 'Erwartet',
    computed: 'Berechnet',
    result: 'Ergebnis',
    pass: 'bestanden',
    fail: 'nicht bestanden',
    running: 'Läuft…',
    summary: (passed, total) => `${passed}/${total} Prüfungen bestanden`,
    rerun: 'Erneut ausführen',
    add: 'Zur Szene hinzufügen',
    cases: {
      sphere: 'Kugel r = 2 (parametrisch)',
      torus: 'Torus R = 3, r = 1 (parametrisch)',
      implicitSphere: 'Kugel r = 3 (implizit)',
      implicitTorus: 'Torus R = 2, r = 1 (implizit)',
      catenoid: 'Katenoid (minimal)',
      helicoid: 'Helikoid (minimal)',
      pseudosphere: 'Pseudosphäre (K ≡ −1)',
    },
  },

  ar: {
    button: 'In AR ansehen',
    title: 'In AR ansehen',
    intro:
      'Die Szene wird als Modell in realer Größe in Ihren Raum gestellt (statische Momentaufnahme).',
    size: 'Größe',
    table: 'Tisch (30 cm)',
    room: 'Raum (1 m)',
    axes: 'Achsen',
    preparing: 'Modell wird vorbereitet…',
    empty: 'Keine sichtbare Fläche zum Anzeigen.',
    quickLook: 'In AR öffnen (iPhone / iPad)',
    start: 'AR starten',
    noAr: 'Dieses Gerät unterstützt kein AR. Scannen Sie den QR-Code mit einem Telefon oder Tablet und tippen Sie dann auf „In AR ansehen“, wenn sich die Szene öffnet.',
    qrTooLong: 'Die Szene ist für einen QR-Code zu groß; teilen Sie stattdessen den Link.',
    download: 'Modell herunterladen',
    hint: 'Richten Sie das Telefon auf eine Fläche (Tisch, Boden); tippen Sie, wenn der Ring erscheint.',
    placed: 'Tippen Sie woanders hin, um es zu verschieben.',
    exit: 'Beenden',
    failed: (msg) => `AR konnte nicht gestartet werden: ${msg}`,
    iosColors: 'Auf iPhone/iPad werden Höhenfarben auf eine Durchschnittsfarbe reduziert.',
    close: 'Schließen',
  },

  palette: {
    title: 'Befehlspalette',
    placeholder: 'Befehle, Zeilen oder Beispiele suchen…',
    empty: 'Kein passender Befehl.',
    groups: {
      rows: 'Zeilen',
      edit: 'Bearbeiten',
      view: 'Ansicht',
      tools: 'Werkzeuge',
      settings: 'Einstellungen',
      examples: 'Beispiele',
      help: 'Hilfe',
    },
    goToRow: (i, text) => `Zeile ${i}: ${text}`,
    focusCanvas: 'Szene fokussieren (Tastaturnavigation)',
    toggle: (label, on) => `${label}: ${on ? 'ausschalten' : 'einschalten'}`,
    example: (title) => `Beispiel: ${title}`,
    addExample: (title) => `Zur Szene hinzufügen: ${title}`,
    shortcuts: 'Tastenkürzel',
  },

  shortcuts: {
    title: 'Tastenkürzel',
    general: 'Allgemein',
    palette: 'Befehlspalette',
    undo: 'Rückgängig',
    redo: 'Wiederholen',
    help: 'Diese Liste',
    scene: 'Szene (wenn fokussiert)',
    rotate: 'Drehen / neigen',
    zoom: 'Vergrößern / verkleinern',
    pan: 'Verschieben',
    probeMove: 'Sonde bewegen (t auf einer Kurve, u, v auf einer Parameterfläche)',
    probeTurn: 'Richtung der Sonde drehen (z = f(x, y))',
    views: 'Startansicht / vordefinierte Ansichten',
    fine: 'Feiner Schritt',
    describe: 'Szenenzusammenfassung vorlesen',
    presentation: 'Präsentation',
    steps: 'Vorheriger / nächster Schritt',
    ends: 'Erster / letzter Schritt',
    exit: 'Präsentation beenden',
    close: 'Schließen',
  },

  sound: {
    listen: 'Anhören',
    stop: 'Stopp',
    title:
      'Klangspur: entlang des Schnitts gibt die Tonhöhe die Höhe z und das Stereobild die Position an; ein Klick bei z = 0',
    slice: 'Klangschnitt',
    sliceValue: 'Schnittwert',
    duration: 'Dauer',
    seconds: (s) => `${s} s`,
    notDrawn: 'Die Fläche ist noch nicht gezeichnet.',
    unsupported: 'Dieser Browser kann keinen Ton abspielen.',
    empty: (slice) => `Klangspur (${slice}): der Schnitt trifft die Fläche nicht.`,
    summary: (slice, max, min, crossings) =>
      `Klangspur beendet (${slice}): höchster Wert ${max}, niedrigster ${min}; Nulldurchgänge von z: ${crossings}.`,
  },

  a11y: {
    canvasRole: '3D-Szene',
    canvasLabel: 'Grafikszene',
    keys: '← → drehen · ↑ ↓ neigen · + − zoomen · W A S D verschieben · 0 Startansicht · 1–4 vordefinierte Ansichten · J L I K Sonde bewegen · [ ] Sondenrichtung · Umschalt feiner Schritt · ? Zusammenfassung',
    noProbe:
      'Keine Sonde aktiv: aktivieren Sie in einer Zeile „Tangentialebene“ oder „Frenet-Rahmen und Krümmung“.',
    probe: 'Sonde',
    slope: 'Steigung',
    view: (azimuth, elevation, distance) =>
      `Ansicht: Azimut ${azimuth}°, Höhe ${elevation}°, Abstand ${distance}`,
    summaryTitle: 'Szenenzusammenfassung',
    count: (n) => `${n} ${n === 1 ? 'Zeile' : 'Zeilen'}`,
    row: (i, text, status) => `Zeile ${i}: ${text}${status ? ` (${status})` : ''}`,
    hidden: 'ausgeblendet',
    empty: 'leer',
    changed: (i, text) => `Zeile ${i} aktualisiert: ${text}`,
    added: (i) => `Zeile ${i} hinzugefügt`,
    removed: 'Zeile gelöscht',
    error: (i, message) => `Zeile ${i}: ${message}`,
    display: 'Anzeigeeinstellungen',
    largeText: 'Große Schrift',
    projector: 'Beamer-Design (hell, hoher Kontrast)',
    depthCues: 'Tiefenhinweise',
    shadow: 'Kontaktschatten',
    dropLines: 'Lotlinien von Punkten',
    labels: 'Namensbeschriftungen (Punkte, Koordinatensysteme, Roboter)',
    fog: 'Nebel (entfernte Teile verblassen)',
    oit: 'Erweiterte Transparenz (überlappende durchscheinende Flächen)',
  },

  present: {
    button: 'Präsentation',
    title: 'Präsentation',
    hint: 'Jeder Schritt speichert die Zeilen, den Darstellungsbereich und die Kamera. Zwischen den Schritten gleitet die Kamera, und Flächen auf demselben Gitter gehen ineinander über.',
    step: (n) => `Schritt ${n}`,
    add: 'Aktuelle Szene als Schritt hinzufügen',
    replace: 'Diesen Schritt mit der aktuellen Szene aktualisieren',
    remove: 'Schritt löschen',
    up: 'Nach oben',
    down: 'Nach unten',
    empty: 'Noch keine Schritte.',
    start: 'Präsentation starten',
    exit: 'Präsentation beenden',
    prev: 'Vorheriger Schritt',
    next: 'Nächster Schritt',
    counter: (k, n) => `${k} / ${n}`,
    keys: '← → Schritte · Esc beenden',
    embed: 'Einbettungscode',
    embedHint:
      'In Ihre Seite einfügen: die Szene (mit ihren Schritten) wird ohne Seitenleiste gezeigt.',
    copy: 'Kopieren',
    copied: 'Kopiert',
    openFull: 'In Grafik 3D öffnen',
  },

  export: {
    button: 'Exportieren',
    title: 'Exportieren',
    image: 'Bild (PNG)',
    scale: 'Skalierung',
    transparent: 'Transparenter Hintergrund',
    downloadPng: 'PNG herunterladen',
    downloadSvg: 'SVG herunterladen (Vektor)',
    svgHint:
      'Die aktuelle Ansicht als Vektorgrafik: Dreiecke werden von der Kamera aus projiziert und von hinten nach vorn sortiert (verdeckte Flächen werden von den vorderen überdeckt), Achsen mit Buchstaben. Gitter-/Höhenlinien auf Flächen, Beschriftungen und Schatten fehlen; bei sich schneidenden Flächen ist die Reihenfolge näherungsweise. Dichte Netze ergeben große Dateien.',
    svgSummary: (n: string) => `${n} Dreiecke`,
    model: '3D-Modell',
    format: 'Format',
    sizeMm: 'Größe (mm)',
    thicknessMm: 'Dicke (mm)',
    thicknessHint:
      'Offene Flächen werden mit dieser Dicke massiv gemacht (3D-Druck); 0 schaltet das aus.',
    modelHint:
      'Sichtbare Zeilen werden auf den Darstellungsbereich zugeschnitten und im Bildschirmmaßstab exportiert.',
    downloadModel: 'Modell herunterladen',
    working: 'Wird vorbereitet…',
    empty: 'Keine sichtbare Fläche zum Exportieren.',
    summary: (parts, triangles) =>
      `${parts} ${parts === 1 ? 'Teil' : 'Teile'} · ${triangles} Dreiecke`,
    rowName: (n) => `Zeile ${n}`,
    failed: (msg) => `Export fehlgeschlagen: ${msg}`,
  },

  record: {
    button: 'Video oder GIF aufnehmen',
    title: 'Video- und GIF-Aufnahme',
    mode: 'Modus',
    render: 'Bild für Bild',
    renderHint:
      'Flüssig und in voller Auflösung: laufende Schieberegler, die DH-Schritt-für-Schritt- und Gelenktrajektorien-Wiedergabe sowie die Kamerabewegung (Umlauf oder Präsentationsschritte) werden Bild für Bild gerendert. Starten Sie die Wiedergabe vor der Aufnahme; danach kehrt alles an den Anfang zurück.',
    live: 'Live',
    liveHint:
      'Nach einem 3-Sekunden-Countdown wird aufgenommen, was auf dem Bildschirm ist; Sie können die Szene drehen.',
    format: 'Format',
    aspect: 'Seitenverhältnis',
    quality: 'Qualität',
    duration: 'Dauer (s)',
    camera: 'Kamera',
    cameras: { still: 'Fest', orbit: 'Umlauf', steps: 'Schritte' },
    needSteps:
      'Schritte: die Kamera durchläuft die Präsentationsschritte (mindestens zwei hinzufügen).',
    watermark: 'Wasserzeichen',
    playing: (n) => `${n} ${n === 1 ? 'Schieberegler läuft' : 'Schieberegler laufen'}`,
    nothingPlaying: 'Kein Schieberegler läuft',
    start: 'Aufnahme starten',
    stop: 'Stopp',
    cancel: 'Abbrechen',
    recording: 'Aufnahme',
    finishing: 'Datei wird vorbereitet…',
    share: 'Teilen',
    download: 'Herunterladen',
    again: 'Neue Aufnahme',
    close: 'Schließen',
    fallback: 'WebCodecs ist nicht verfügbar: mit MediaRecorder in Echtzeit aufgenommen.',
    unsupported: 'Dieser Browser kann kein Video aufnehmen.',
    failed: (msg) => `Aufnahme fehlgeschlagen: ${msg}`,
    size: (w, h, size) => `${w}×${h} · ${size}`,
  },

  bounds: {
    title: 'Darstellungsbereich',
    min: (axis) => `${axis}-Minimum`,
    max: (axis) => `${axis}-Maximum`,
    equalScale: 'Gleicher Maßstab (1:1)',
    reset: 'Auf Standard zurücksetzen',
  },

  views: {
    toolbar: 'Ansichten',
    home: 'Startansicht',
    top: 'Oben',
    topTitle: 'Von oben (xy-Ebene)',
    front: 'Vorne',
    frontTitle: 'Von vorne (yz-Ebene)',
    side: 'Seite',
    sideTitle: 'Von der Seite (xz-Ebene)',
    iso: 'Iso',
    isoTitle: 'Isometrisch',
    vr: 'Im VR-Headset öffnen: die Live-Szene in Tischgröße vor Ihnen; Änderungen an Zeilen erscheinen auch im Headset. Controller: Trigger oder Griff zum Greifen und Bewegen, beide Hände zum Skalieren; A/X Abspielen/Pause, B/Y Szene zurücksetzen',
    vrExit: 'VR-Sitzung beenden',
    vrFailed: (msg: string) => `VR-Sitzung konnte nicht gestartet werden: ${msg}`,
  },

  kinds: {
    empty: '',
    error: '',
    explicit: 'Fläche',
    implicit: 'Implizite Fläche',
    surface: 'Parameterfläche',
    curve: 'Parameterkurve',
    field: 'Vektorfeld',
    point: 'Punkt',
    vector: 'Vektor',
    segment: 'Strecke',
    parameter: 'Parameter',
    function: 'Funktion',
    integral: 'Integral',
    particle: 'Geladenes Teilchen',
    frame: 'Koordinatensystem',
    robot: 'Roboter (DH-Tabelle)',
  },

  issueCategories: {
    syntax: 'Syntax',
    name: 'Name',
    arity: 'Anzahl',
    type: 'Typ',
    cycle: 'Zyklus',
    value: 'Wert',
    unsupported: 'Nicht unterstützt',
    compute: 'Berechnung',
  },
  issueSpot: 'Wo der Fehler im Ausdruck liegt',
  staleHint: 'die letzte gültige Darstellung wird abgeblendet gezeigt',

  issues: {
    syntax: () => 'Unvollständiger oder ungültiger Ausdruck',
    unsupported: (d) =>
      d
        ? `Dieses Konstrukt kann nicht verwendet werden: ${d}`
        : 'Dieses Konstrukt kann nicht verwendet werden',
    'unknown-function': (d) => `Unbekannte Funktion: ${d}`,
    arity: (d) => `Falsche Anzahl von Argumenten für ${d}`,
    'multiple-equals': () => 'Mehr als ein „=“',
    'tuple-size': (d) => `Drei Komponenten erforderlich (erhalten: ${d})`,
    'mixed-variables': (d) => `Gemischte Variablen: ${d?.replaceAll(',', ', ')}`,
    'unexpected-variable': (d) => `${d} kann hier nicht verwendet werden`,
    'reserved-name': (d) => `„${d}“ ist ein reservierter Name; wählen Sie einen anderen`,
    'needs-equation': () => 'Wenn x, y und z alle vorkommen, ist ein „=“ nötig',
    'not-an-object': () => 'Nichts zu zeichnen: verwenden Sie x, y, z, t oder u, v',
    'named-expression': (d) => `Schreiben Sie z = … statt ${d} = …`,
    'invalid-equation': () => 'Keine Seite einer Gleichung darf ein Tupel oder Vektor sein',
    'undefined-symbol': (d) => `Nicht definiert: ${d?.replaceAll(',', ', ')}`,
    cycle: (d) => `${d} hängt von sich selbst ab`,
    'duplicate-name': (d) => `${d} ist mehrfach definiert`,
    'invalid-value': (d) => `${d} ist keine Zahl`,
    'invalid-condition': () =>
      'Eine Bedingung braucht einen Vergleich wie x > 0 (Vergleiche können nicht als Werte verwendet werden)',
    'misplaced-restriction': () =>
      'Eine Einschränkung {Bedingung} muss am Zeilenende stehen; innen schreiben Sie {Bedingung: Wert, …}',
    'not-a-field': (d) =>
      `${d ?? 'Das Argument'} ist kein Vektorfeld: definieren Sie es wie F = (P, Q, R)`,
    'vector-in-scalar': () =>
      'grad und curl liefern Vektoren; definieren Sie sie in einer eigenen Zeile, wie F = grad(f)',
    'frame-not-matrix': () =>
      'Eine Koordinatensystem-Zeile muss eine Matrix liefern: rotz(θ), trans(x, y, z), [[…]] oder Namen von Koordinatensystemen',
    'frame-argument': (d) =>
      `Falscher Argumenttyp für ${d} (Winkel/Positionen sind Zahlen, die ersten beiden von slerp sind Koordinatensysteme)`,
    'frame-matrix-size': (d) =>
      `Die Matrix muss 3×3, 3×4 oder 4×4 sein${d ? ` (erhalten: ${d})` : ''}`,
    'integral-argument': (d) =>
      `„${d}“ ist kein Name: schreiben Sie ein benanntes Feld und eine Kurve/Fläche, wie lineint(F, C)`,
    'integral-target': (d) => {
      // detail = "tür:ad" (ör. "lineint:C"); iki nokta yoksa tamamı ad
      const text = d ?? '';
      const colon = text.indexOf(':');
      const op = colon < 0 ? '' : text.slice(0, colon);
      const name = colon < 0 ? text : text.slice(colon + 1);
      if (op === 'broken') return `Die Zeile ${name} hat ein Problem; beheben Sie es zuerst`;
      if (op === 'field') return `${name} ist kein Vektorfeld: definieren Sie es wie F = (P, Q, R)`;
      return op === 'lineint'
        ? `${name} ist keine Kurve: definieren Sie sie wie C(t) = (…)`
        : `${name} ist keine Parameterfläche: definieren Sie sie wie S(u, v) = (…)`;
    },
    'invalid-point': (d) => `„${d}“ ist kein Punkt: schreiben Sie (x, y, z) oder einen Punktnamen`,
  },
};
