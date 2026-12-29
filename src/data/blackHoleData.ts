import type { BlackHoleChapterData, BlackHolePreset } from '@/types/blackHole';

export const BLACK_HOLE_PRESETS: readonly BlackHolePreset[] = [
  {
    id: 'gargantua',
    name: 'Gargantua (Extremal)',
    catalogTag: 'Kerr a* → 0.998',
    massLabel: '1.0 × 10⁸ M☉',
    massSolar: 100_000_000,
    spin: 0.998,
    accretionRate: 1.05,
    lensingStrength: 1.12,
    diskTempScale: 0.92,
    jetIntensity: 0.0,
    cameraInclinationDeg: 7.5,
    summary:
      'Rotación casi extremal que comprime el borde interno hasta r_ISCO ≈ 1.24 r_g, aplana la sombra en forma de D y crea el clásico halo dorado envolvente.',
  },
  {
    id: 'sgr-a',
    name: 'Sagitario A*',
    catalogTag: 'EHT · Centro Galáctico',
    massLabel: '4.3 × 10⁶ M☉',
    massSolar: 4_300_000,
    spin: 0.9,
    accretionRate: 0.48,
    lensingStrength: 1.0,
    diskTempScale: 0.78,
    jetIntensity: 0.0,
    cameraInclinationDeg: 28,
    summary:
      'El agujero negro supermasivo en el corazón de la Vía Láctea: disco tenue de baja acreción observado casi de cara y fuerte asimetría Doppler.',
  },
  {
    id: 'm87',
    name: 'M87*',
    catalogTag: 'EHT · Virgo A',
    massLabel: '6.5 × 10⁹ M☉',
    massSolar: 6_500_000_000,
    spin: 0.94,
    accretionRate: 0.92,
    lensingStrength: 1.1,
    diskTempScale: 0.98,
    jetIntensity: 0.96,
    cameraInclinationDeg: 17,
    summary:
      'Titán galáctico con chorro relativista colimado de 5,000 años luz impulsado por el mecanismo magnético de Blandford-Znajek.',
  },
  {
    id: 'schwarzschild',
    name: 'Schwarzschild Puro',
    catalogTag: 'Espín a* = 0.000',
    massLabel: '12 M☉',
    massSolar: 12,
    spin: 0.0,
    accretionRate: 0.76,
    lensingStrength: 1.0,
    diskTempScale: 1.0,
    jetIntensity: 0.0,
    cameraInclinationDeg: 14,
    summary:
      'Solución estática esférica de 1916: sin arrastre de marco, sombra circular perfecta (b_c = 5.20 r_g) y disco detenido en r_ISCO = 6.00 r_g.',
  },
  {
    id: 'cygnus-x1',
    name: 'Cygnus X-1',
    catalogTag: 'Binaria de Rayos X',
    massLabel: '21.2 M☉',
    massSolar: 21.2,
    spin: 0.99,
    accretionRate: 1.32,
    lensingStrength: 1.04,
    diskTempScale: 1.38,
    jetIntensity: 0.68,
    cameraInclinationDeg: 27,
    summary:
      'Agujero negro estelar alimentado por una supergigante azul; disco compacto incandescente ultravioleta y micro-cuásar bipolar.',
  },
];

export const BLACK_HOLE_CHAPTERS: readonly BlackHoleChapterData[] = [
  {
    index: 0,
    id: 'shadow-lensing',
    actLabel: 'ACTO 00',
    eyebrow: 'Curvatura Nula & Anillo de Einstein',
    title: 'La Sombra que Devora el Cielo',
    poeticSubtitle:
      'La gravedad no atrae la luz: dobla la geometría misma por la que viaja',
    scrollRange: [0.0, 0.17],
    accentColor: '#7cc4ff',
    telemetryTag: 'Geodésicas Nulas · b_c = 3√3 r_g',
    essentialSummary:
      'Un agujero negro no es un disco oscuro pintado en el espacio, sino una región donde el tejido del espaciotiempo cae hacia adentro más rápido que la luz. Las estrellas situadas detrás no desaparecen: sus rayos se curvan alrededor de la masa formando anillos de Einstein y espejismos dobles.',
    essentialBullets: [
      'La sombra observada mide ~2.6 veces el radio real del horizonte debido al curvamiento de los fotones rasantes.',
      'Cada estrella de la Vía Láctea detrás del abismo proyecta arcos primarios y una segunda imagen invertida.',
      'Arrastra el lienzo con el cursor para comprobar cómo el fondo estelar se deforma dinámicamente en tiempo real.',
    ],
    astrophysicsSummary:
      'En relatividad general, los fotones siguen geodésicas nulas ds² = 0. En el límite débil, la deflexión angular alcanza Δθ = 4GM/(c²b), el doble de la predicción newtoniana. En el régimen de campo fuerte, todo rayo con parámetro de impacto b < b_c = 3√3 GM/c² queda atrapado en el horizonte, definiendo la silueta aparente.',
    astrophysicsEquation: 'd²x / dλ² = −(3/2) r_s (|x × v|² / r⁵) x    |    Δθ ≈ 4GM / (c² b)',
    astrophysicsEquationNote:
      'Ecuación espacial exacta de geodésicas nulas en Schwarzschild integrada en tiempo real por cada píxel mediante esquema Runge-Kutta RK4.',
    deepDiveTitle: 'Lente Gravitacional Fuerte y el Tamaño Real de la Sombra',
    deepDiveIntro:
      'Cuando contemplamos un agujero negro, vemos una ilusión óptica relativista: incluso las trayectorias que pasan muy por fuera de r_s terminan capturadas si rozan el parámetro crítico de impacto.',
    deepDiveSections: [
      {
        subtitle: '¿Por qué la sombra es mayor que el horizonte?',
        content:
          'Para un agujero negro sin rotación, el horizonte de sucesos yace en r_s = 2GM/c². Sin embargo, un rayo que pasa cerca se curva hacia adentro. El rayo límite capaz de escapar roza la esfera de fotones en 1.5 r_s, lo que visto desde el infinito proyecta un radio aparente de b_c = (3√3/2) r_s ≈ 2.598 r_s.',
        equation: 'b_c = 3√3 (GM / c²) ≈ 5.196 r_g',
        equationLabel: 'Parámetro crítico de impacto (Schwarzschild)',
      },
      {
        subtitle: 'Imágenes múltiples de la Vía Láctea',
        content:
          'Al rodear el agujero negro por arriba, abajo, izquierda y derecha, la luz de las nubes moleculares y estrellas distantes se multiplica. Cerca del borde de la sombra existe una inversión especular completa del hemisferio posterior del cielo.',
      },
    ],
    anatomicalLayers: [
      {
        id: 'horizon-0',
        name: 'Horizonte de Sucesos (r₊)',
        radiusFraction: 0.28,
        formula: 'r_+ = r_g (1 + √(1 − a*²))',
        color: '#0b1020',
        temperature: '~10⁻⁸ K (Hawking)',
        process: 'Trampa causal unidireccional',
        description:
          'Frontera geométrica donde la velocidad de escape iguala c y todos los conos de luz futuros apuntan al interior.',
      },
      {
        id: 'photon-0',
        name: 'Esfera de Fotones (r_ph)',
        radiusFraction: 0.48,
        formula: 'r_ph = 3 r_g  (a* = 0)',
        color: '#7cc4ff',
        temperature: 'Órbitas inestables de luz',
        process: 'Deflexión extrema n → ∞',
        description:
          'Región crítica donde los fotones pueden rodear el agujero negro múltiples veces antes de escapar o caer.',
      },
      {
        id: 'shadow-0',
        name: 'Sombra Aparente (b_c)',
        radiusFraction: 0.72,
        formula: 'b_c ≈ 5.20 r_g',
        color: '#a855f7',
        temperature: 'Vacío fotónico observado',
        process: 'Sección eficaz de captura',
        description:
          'Silueta oscura proyectada hacia un observador distante; 2.6 veces mayor que el radio propio del horizonte.',
      },
      {
        id: 'einstein-0',
        name: 'Anillo de Einstein',
        radiusFraction: 0.96,
        formula: 'θ_E = √(4GM D_ls / (c² D_l D_s))',
        color: '#fde68a',
        temperature: 'Estrellas de fondo amplificadas',
        process: 'Lente gravitacional coherente',
        description:
          'Estiramiento simétrico del cielo posterior cuando una fuente lejana se alinea con la línea de visión.',
      },
    ],
    comparisonNote:
      'La histórica imagen del Event Horizon Telescope sobre M87* capturó precisamente este anillo fotónico de 42 microsegundos de arco: el equivalente a distinguir una naranja sobre la Luna desde la Tierra.',
  },
  {
    index: 1,
    id: 'photon-sphere',
    actLabel: 'ACTO 01',
    eyebrow: 'Órbitas Multi-Vuelta (n = 0, 1, 2)',
    title: 'La Esfera de Fotones',
    poeticSubtitle:
      'Rayos de luz dan la vuelta entera al abismo antes de alcanzar tus ojos',
    scrollRange: [0.17, 0.35],
    accentColor: '#f5d08a',
    telemetryTag: 'Sub-anillos n = 1, 2 · r_ph = 3 r_g',
    essentialSummary:
      'Al descender hacia el plano del disco, la parte trasera del anillo luminoso parece alzarse por encima y por debajo de la sombra negra. No es una pared física: es la luz del lado oculto del disco doblada 180° y 360° alrededor del horizonte.',
    essentialBullets: [
      'Imagen n = 0 (directa): el disco frontal y las alas laterales sin dar la vuelta completa.',
      'Imagen n = 1 (secundaria): luz emitida detrás del agujero negro que sobrevuela los polos creando los arcos superior e inferior.',
      'Anillo fotónico n ≥ 2: filamento razor-sharp de luz que orbita varias veces antes de escapar.',
    ],
    astrophysicsSummary:
      'La esfera de fotones representa un máximo inestable del potencial efectivo radial V_eff(r) = (1 − r_s/r)(L²/r²). Cerca de b_c, el número de semi-órbitas crece logarítmicamente como n ≈ −(1/π) ln|b − b_c|, produciendo una cascada fractal autosimilar de sub-imágenes del disco cuyo flujo decae exponencialmente por el exponente de Lyapunov γ ≈ π.',
    astrophysicsEquation: 'V_eff(r) = (1 − 2M / r) · (L² / r²)    |    Δφ ∼ −ln|b − b_c|',
    astrophysicsEquationNote:
      'La inestabilidad exponencial de la órbita circular en r = 3M genera el perfil ultrafino del anillo de fotones.',
    deepDiveTitle: 'Estructura Fractal del Anillo de Fotones',
    deepDiveIntro:
      'Cada vuelta extra que un fotón realiza alrededor de la esfera de fotones añade un sub-anillo exponencialmente más delgado y nítido que codifica únicamente la geometría del espaciotiempo.',
    deepDiveSections: [
      {
        subtitle: 'Descomposición en sub-imágenes n = 0, 1, 2…',
        content:
          'Los rayos n = 0 cruzan el plano ecuatorial una sola vez rumbo al telescopio. Los rayos n = 1 dan media vuelta al polo y cruzan el disco dos veces, dibujando el espectacular halo superior e inferior visto casi de canto. Los rayos n ≥ 2 conforman el anillo fotónico universal independiente de la astrofísica del gas.',
      },
      {
        subtitle: 'Geodésicas interactivas en 3D',
        content:
          'Activa el interruptor "Geodésicas 3D" para observar haces reales integrados con RK4: en cian, los fotones que logran rodear el núcleo y escapar; en violeta carmesí, los capturados irrevocablemente tras cruzar b_c.',
      },
    ],
    anatomicalLayers: [
      {
        id: 'n2-ring',
        name: 'Sub-anillo Fotónico (n ≥ 2)',
        radiusFraction: 0.34,
        formula: 'b − b_c ∝ exp(−π n)',
        color: '#ffffff',
        temperature: 'Límite geométrico puro',
        process: 'Múltiples órbitas alrededor de r_ph',
        description:
          'Línea finísima que delinea el contorno exacto de la sombra independientemente del grosor del disco.',
      },
      {
        id: 'n1-halo',
        name: 'Arco Lenteado Secundario (n = 1)',
        radiusFraction: 0.58,
        formula: 'Δφ ∈ [π, 2π]',
        color: '#f59e0b',
        temperature: 'Imagen invertida del dorso',
        process: 'Refracción gravitacional extrema',
        description:
          'Muestra simultáneamente la cara superior e inferior de la parte trasera del disco curvadas hacia el frente.',
      },
      {
        id: 'n0-direct',
        name: 'Emisión Directa (n = 0)',
        radiusFraction: 0.88,
        formula: 'Δφ < π',
        color: '#fb7185',
        temperature: 'Disco ecuatorial frontal',
        process: 'Transporte radiativo directo',
        description:
          'Plasma frontal que cruza frente a la sombra oscura ocluyendo el horizonte real.',
      },
    ],
    comparisonNote:
      'En interferometría VLBI espacial futura, resolver el sub-anillo n = 1 o n = 2 permitirá medir la masa y el espín del agujero negro con precisión sub-porcentual sin ambigüedades del plasma.',
  },
  {
    index: 2,
    id: 'doppler-disk',
    actLabel: 'ACTO 02',
    eyebrow: 'Transporte Radiativo & Efecto Doppler',
    title: 'Fuego a Fracciones de c',
    poeticSubtitle:
      'El gas que corre hacia nosotros arde azul-blanco; el que huye se apaga en brasa carmesí',
    scrollRange: [0.35, 0.54],
    accentColor: '#ffae6d',
    telemetryTag: 'Beaming Relativista · I_obs = g⁴ I_emit',
    essentialSummary:
      'El disco de acreción no brilla por igual alrededor del círculo. Como el plasma orbita a más de la mitad de la velocidad de la luz, el lado que se aproxima al observador concentra sus fotones y multiplica su energía, volviéndose cegador, mientras el flanco que se aleja se enrojece y oscurece.',
    essentialBullets: [
      'Fuerzas de marea y fricción magnetorotacional (MRI) calientan el gas hasta millones de kelvin.',
      'Amplificación Doppler relativista: el brillo percibido escala con la cuarta potencia del factor g.',
      'Auto-absorción de Beer-Lambert: los filamentos densos proyectan profundidad óptica real en 3D.',
    ],
    astrophysicsSummary:
      'Por el teorema de Liouville, la invariancia de I_ν / ν³ implica que la intensidad bolométrica observada respecto al sistema comóvil del plasma se amplifica como I_obs = g⁴ I_emit, donde g = α_grav · δ combina el corrimiento al rojo gravitacional α_grav = √(1 − r_s/r) y el factor Doppler δ = [γ(1 − β cosθ)]⁻¹. Asimismo, la temperatura aparente de cuerpo negro se desplaza linealmente como T_obs = g · T_emit.',
    astrophysicsEquation: 'g = α_grav / [γ(1 − β cos θ)]    |    I_obs = g⁴ I_emit    |    T_obs = g T_emit',
    astrophysicsEquationNote:
      'Combinación exacta de desplazamiento al rojo gravitacional y beaming Doppler especial evaluada en cada paso de raymarching.',
    deepDiveTitle: 'Termodinámica Relativista del Disco de Acreción',
    deepDiveIntro:
      'Un disco de acreción es la máquina térmica más eficiente del universo conocido: convierte hasta el 42 % de la masa en reposo de la materia entrante en radiación pura (frente al 0.7 % de la fusión nuclear estelar).',
    deepDiveSections: [
      {
        subtitle: 'Cizalladura kepleriana sin enrollamiento artificial',
        content:
          'El gas interior orbita mucho más rápido que las capas externas (ω ∝ r⁻³/²). Nuestro shader utiliza advección multifase dual periódica que transporta el plasma por su órbita diferencial sin distorsionar ni enredar las texturas con el paso del tiempo.',
      },
      {
        subtitle: 'Espectro Planckiano CIE y profundidad óptica',
        content:
          'Cada muestra combina emisión térmica calibrada en kelvin con atenuación exponencial de Beer-Lambert exp(−τ), logrando que los brazos espirales frontales oculten sutilmente el plasma posterior.',
        equation: 'dI / ds = j_ν − κ_ν I    ⇒    T(s) = exp(−∫ κ ds)',
        equationLabel: 'Ecuación de transferencia radiativa en el disco',
      },
    ],
    anatomicalLayers: [
      {
        id: 'isco-corona',
        name: 'Borde Interno (ISCO) y Corona',
        radiusFraction: 0.3,
        formula: 'T_emit ≈ 10⁷ K',
        color: '#93c5fd',
        temperature: '12,000 – 38,000 K (corregido)',
        process: 'Máxima disipación viscosa + beaming',
        description:
          'Zona de mayor velocidad orbital donde el flanco progrado irradia un destello azul-blanco extremo.',
      },
      {
        id: 'turbulent-mri',
        name: 'Zona Turbulenta Magnetizada',
        radiusFraction: 0.62,
        formula: 'β ≈ 0.25 – 0.55 c',
        color: '#f59e0b',
        temperature: '4,500 – 9,500 K',
        process: 'Inestabilidad magnetorotacional (MRI)',
        description:
          'Brazos espirales cizallados que transportan momento angular hacia afuera para permitir la caída del gas.',
      },
      {
        id: 'outer-torus',
        name: 'Borde Externo Frío',
        radiusFraction: 0.96,
        formula: 'T < 2,800 K',
        color: '#dc2626',
        temperature: '1,800 – 3,200 K',
        process: 'Plasma ópticamente delgado',
        description:
          'Región exterior difusa y carmesí donde la temperatura cae por debajo del umbral térmico naranja.',
      },
    ],
    comparisonNote:
      'La fusión nuclear en el núcleo del Sol libera apenas el 0.7 % de mc²; un agujero negro de Kerr extremal libera hasta el 42 % antes de que el gas cruce la ISCO.',
  },
  {
    index: 3,
    id: 'kerr-ergosphere',
    actLabel: 'ACTO 03',
    eyebrow: 'Espaciotiempo en Rotación · Lense-Thirring',
    title: 'La Ergosfera de Kerr',
    poeticSubtitle:
      'El abismo gira y arrastra consigo el propio vacío a velocidades superlumínicas',
    scrollRange: [0.54, 0.74],
    accentColor: '#c084fc',
    telemetryTag: 'Arrastre de Marco · r_E(θ) = M(1 + √(1 − a*² cos²θ))',
    essentialSummary:
      'Casi todos los agujeros negros reales nacen girando. Su enorme momento angular retuerce el espaciotiempo como un remolino invisible: dentro de la ergosfera exterior al horizonte es físicamente imposible permanecer quieto frente a las estrellas distantes.',
    essentialBullets: [
      'A medida que aumenta el espín a*, la sombra se desplaza y aplana su borde izquierdo en forma de D.',
      'La órbita estable más interna (ISCO) se encoge desde 6 r_g hasta 1.24 r_g cuando a* → 1.',
      'Los campos magnéticos retorcidos en la ergosfera lanzan chorros relativistas bipolares (Blandford-Znajek).',
    ],
    astrophysicsSummary:
      'La métrica estacionaria axisimétrica de Kerr introduce el término cruzado g_tφ ≠ 0 responsable del arrastre de marcos inerciales (ω_LT = −g_tφ/g_φφ ≈ 2Mar/r⁴). Fuera de r_+, la superficie de límite estático r_E(θ) = M + √(M² − a²cos²θ) encierra la ergosfera, donde el vector de Killing temporal ∂_t se vuelve espacial, habilitando la extracción de energía rotacional mediante el proceso de Penrose y el mecanismo electromagnético de Blandford-Znajek.',
    astrophysicsEquation: 'r_E(θ) = M(1 + √(1 − a*² cos²θ))    |    Ω_H = a_* c³ / (2 G M r_+)',
    astrophysicsEquationNote:
      'Geometría achatada de la ergosfera y frecuencia angular de arrastre del horizonte de eventos.',
    deepDiveTitle: 'Arrastre de Marco, Ergosfera y Jets Relativistas',
    deepDiveIntro:
      'Hasta el 29 % de la masa-energía total de un agujero negro de Kerr extremal reside en su rotación y puede extraerse sin violar ninguna ley de la termodinámica.',
    deepDiveSections: [
      {
        subtitle: 'De Schwarzschild (6 r_g) a Kerr Extremal (1.24 r_g)',
        content:
          'Cuando el gas gira en el mismo sentido que el agujero negro (órbita prograda), el arrastre gravitacional le ayuda a sostenerse mucho más cerca del horizonte. El radio de la ISCO se contrae drásticamente, permitiendo que el disco alcance temperaturas mucho más altas.',
        equation: 'r_ISCO = M (3 + Z₂ − √((3 − Z₁)(3 + Z₁ + 2Z₂)))',
        equationLabel: 'Ecuación de Bardeen-Press-Teukolsky para la ISCO',
      },
      {
        subtitle: 'Mecanismo de Blandford-Znajek',
        content:
          'Las líneas de campo magnético ancladas en el plasma penetran la ergosfera y son trenzadas como resortes cósmicos por el giro del espacio, acelerando pares electrón-positrón en chorros polares a 0.99 c.',
      },
    ],
    anatomicalLayers: [
      {
        id: 'ring-singularity',
        name: 'Singularidad Anular de Kerr',
        radiusFraction: 0.16,
        formula: 'r = 0, θ = π/2',
        color: '#ffffff',
        temperature: 'Régimen cuántico-gravitacional',
        process: 'Curvatura divergente en anillo',
        description:
          'A diferencia del punto de Schwarzschild, la rotación abre la singularidad en un anillo ecuatorial.',
      },
      {
        id: 'kerr-horizon',
        name: 'Horizonte Externo r₊',
        radiusFraction: 0.38,
        formula: 'r_+ = M(1 + √(1 − a*²))',
        color: '#38bdf8',
        temperature: 'Superficie atrapada rotante',
        process: 'Arrastre rígido con Ω_H',
        description:
          'Se encoge hasta la mitad del radio de Schwarzschild cuando el espín se aproxima al límite extremal.',
      },
      {
        id: 'ergosphere-layer',
        name: 'Ergosfera (Límite Estático)',
        radiusFraction: 0.68,
        formula: 'r_E(π/2) = 2M = r_s',
        color: '#c084fc',
        temperature: 'Reserva energética extraíble',
        process: 'Proceso de Penrose & Blandford-Znajek',
        description:
          'Envoltura elipsoidal donde todo objeto debe co-rotar obligatoriamente con el agujero negro.',
      },
      {
        id: 'prograde-isco',
        name: 'Órbita Estable Más Interna (ISCO)',
        radiusFraction: 0.94,
        formula: 'r_ISCO ∈ [1.24, 6.0] r_g',
        color: '#f59e0b',
        temperature: 'Umbral de caída libre',
        process: 'Fin del disco kepleriano estable',
        description:
          'Por debajo de este radio no existen órbitas circulares estables y el gas se precipita en espiral hacia r₊.',
      },
    ],
    comparisonNote:
      'En M87*, el chorro relativista eyectado desde la ergosfera recorre más de 5,000 años luz perforando toda su galaxia anfitriona.',
  },
  {
    index: 4,
    id: 'time-dilation',
    actLabel: 'ACTO 04',
    eyebrow: 'Relatividad del Tiempo & Ondas Gravitacionales',
    title: 'Donde el Tiempo se Detiene',
    poeticSubtitle:
      'Un latido junto al horizonte equivale a siglos en las estrellas distantes',
    scrollRange: [0.74, 0.9],
    accentColor: '#38bdf8',
    telemetryTag: 'Lapso Temporal · dτ / dt_∞ = √(1 − r_s / r)',
    essentialSummary:
      'Al aproximarse a la órbita interna, no solo se curva la luz: la cadencia misma de los relojes se ralentiza drásticamente respecto a la Tierra. Para un observador lejano, la materia cayendo hacia el horizonte parece congelarse y desvanecerse en un susurro infrarrojo.',
    essentialBullets: [
      'Observa en vivo la diferencia entre el reloj propio (τ) junto al abismo y el reloj terrestre (t_∞).',
      'El corrimiento gravitacional al rojo extingue la energía de los fotones que intentan trepar fuera del pozo.',
      'Las colisiones entre agujeros negros emiten ondas gravitacionales (chirps) que estiran y comprimen el espacio mismo.',
    ],
    astrophysicsSummary:
      'El intervalo propio de un reloj estacionario respecto al infinito cumple dτ = √(−g_tt) dt ≈ √(1 − r_s/r) dt (combinado con el factor Lorentz γ⁻¹ para observadores en órbita kepleriana). En el horizonte r → r_+, la función de lapso N → 0: cualquier señal periódica sufre un redshift infinito ν_obs = N ν_emit → 0. Perturbaciones cuadrupolares del horizonte decaen en modos cuasi-normales amortiguados detectables por LIGO/Virgo.',
    astrophysicsEquation: 'dτ / dt_∞ = √(1 − r_+ / r)    |    h_+,×(t) ∼ A(t) cos Φ_GW(t)',
    astrophysicsEquationNote:
      'Factor de dilatación temporal gravitacional y deformación cuadrupolar de onda gravitacional h_+,×.',
    deepDiveTitle: 'Dilatación Temporal Extrema y Ecos de Ondas Gravitacionales',
    deepDiveIntro:
      'La gravedad es inseparable del flujo del tiempo: cuanto más profundo desciende un reloj en el potencial gravitatorio, más lento avanza cada oscilación cuántica de sus átomos.',
    deepDiveSections: [
      {
        subtitle: 'Horizonte congelado para el observador remoto',
        content:
          'Mientras un astronauta en caída libre cruza el horizonte r₊ en milisegundos de su propio reloj (para un agujero negro estelar) o minutos (para uno supermasivo), un observador lejano ve cómo sus fotones tardan cada vez más en escapar, oscureciéndose exponencialmente.',
      },
      {
        subtitle: 'Chirp gravitacional (GW150914)',
        content:
          'Pulsa "Emitir Chirp LIGO" para excitar una onda cuadrupolar gravitacional h₊/h× sobre el espaciotiempo y escuchar la síntesis acústica real de un inspiral, fusión y ringdown.',
      },
    ],
    anatomicalLayers: [
      {
        id: 'tau-freeze',
        name: 'Horizonte Asíntotico (dτ/dt → 0)',
        radiusFraction: 0.32,
        formula: 'N = 0 en r = r_+',
        color: '#38bdf8',
        temperature: 'Redshift infinito',
        process: 'Congelamiento aparente temporal',
        description:
          'Los fotones emitidos justo encima del horizonte tardan una eternidad en escalar el pozo gravitacional.',
      },
      {
        id: 'planet-orbit',
        name: 'Órbita de Dilatación Intensa',
        radiusFraction: 0.65,
        formula: 'r ≈ 1.5 – 3.0 r_g',
        color: '#818cf8',
        temperature: '1 h propia ≈ días/años terrestres',
        process: 'Dilatación gravitacional + cinemática',
        description:
          'Solo posible estabilizarla cerca de un agujero negro con espín extremal (como el planeta de Miller en Interstellar).',
      },
      {
        id: 'ringdown-zone',
        name: 'Zona de Emisión Cuadrupolar',
        radiusFraction: 0.96,
        formula: 'f_GW = 2 f_orb',
        color: '#34d399',
        temperature: 'Ondulación métrica h₊, h×',
        process: 'Modos cuasi-normales de Kerr',
        description:
          'Estiramiento y compresión ortogonal del espacio que propaga energía a la velocidad de la luz.',
      },
    ],
    comparisonNote:
      'Incluso en la Tierra, los relojes atómicos de los satélites GPS adelantan ~45 microsegundos diarios respecto al suelo debido a una menor dilatación gravitacional, corrección sin la cual la navegación fallaría por kilómetros cada día.',
  },
  {
    index: 5,
    id: 'free-observatory',
    actLabel: 'ACTO 05',
    eyebrow: 'Consola de Relatividad Numérica',
    title: 'Observatorio del Horizonte',
    poeticSubtitle:
      'Manipula el espín de Kerr, enciende jets polares y explora objetos reales del cosmos',
    scrollRange: [0.9, 1.0],
    accentColor: '#67e8f9',
    telemetryTag: 'Laboratorio Interactivo · M87* · Sgr A* · Cygnus X-1',
    essentialSummary:
      'Has recorrido la anatomía completa de un agujero negro. Ahora tienes el control absoluto del observatorio: alterna entre sistemas astrofísicos reales, altera la rotación del espaciotiempo, inspecciona las trayectorias de fotones y dispara pulsos gravitacionales.',
    essentialBullets: [
      'Cambia entre Sagitario A*, M87*, Gargantua, Schwarzschild Puro y Cygnus X-1 con parámetros físicos dedicados.',
      'Activa simultáneamente Geodésicas 3D, Ergosfera y Retícula de Física para medir cada píxel bajo tu cursor.',
      'Arrastra en 360° o usa el botón de centrado para restablecer la perspectiva orbital.',
    ],
    astrophysicsSummary:
      'Según el teorema de "ausencia de pelo" (no-hair theorem), todo agujero negro estacionario astrofísicamente neutro queda completamente descrito por solo dos parámetros intrínsecos: su masa M y su momento angular adimensional a_* = cJ/(GM²). A partir de ambos emergen el horizonte r_+, la ergosfera, la ISCO, la temperatura de Hawking y el espectro del disco.',
    astrophysicsEquation: 'Teorema No-Hair:  g_μν = g_μν(M, a_*)    |    0 ≤ a_* < 1',
    astrophysicsEquationNote:
      'Dos únicos números definen toda la geometría clásica del agujero negro más complejo del universo.',
    deepDiveTitle: 'Catálogo Comparativo y Teorema de Ausencia de Pelo',
    deepDiveIntro:
      'Ya pese 12 masas solares como Cygnus X-1 o 6.5 mil millones como M87*, la geometría de Kerr es universal: solo cambian la escala de longitud r_g = GM/c² y el entorno de acreción.',
    deepDiveSections: [
      {
        subtitle: 'Escala universal r_g = GM / c²',
        content:
          'La física geométrica adimensional es idéntica para todos los agujeros negros: duplicar la masa simplemente multiplica el tamaño del horizonte y los tiempos característicos por dos, manteniendo exactamente las mismas razones r_+/r_g y r_ISCO/r_g.',
      },
      {
        subtitle: 'De Sagitario A* a M87*',
        content:
          'M87* es mil quinientas veces más masivo que Sagitario A*, por lo que su plasma tarda semanas en completar una órbita frente a las decenas de minutos de Sgr A*.',
      },
    ],
    anatomicalLayers: [
      {
        id: 'stellar-bh',
        name: 'Estelar (Cygnus X-1 · 21 M☉)',
        radiusFraction: 0.25,
        formula: 'r_s ≈ 62 km',
        color: '#38bdf8',
        temperature: 'Disco ~10⁷ K (Rayos X)',
        process: 'Acreción de estrella compañera',
        description:
          'Compacto como una isla, orbita en binarias emitiendo rayos X duros y micro-chorros.',
      },
      {
        id: 'sgra-bh',
        name: 'Galáctico (Sgr A* · 4.3×10⁶ M☉)',
        radiusFraction: 0.58,
        formula: 'r_s ≈ 12.7 millones km',
        color: '#fbbf24',
        temperature: 'Acreción radiativamente ineficiente',
        process: 'Flares infrarrojos en minutos',
        description:
          'Ancla gravitatoria en el centro de la Vía Láctea, observada directamente por el EHT en 2022.',
      },
      {
        id: 'm87-bh',
        name: 'Supermasivo (M87* · 6.5×10⁹ M☉)',
        radiusFraction: 0.94,
        formula: 'r_s ≈ 130 UA',
        color: '#c084fc',
        temperature: 'Núcleo galáctico activo + Jet',
        process: 'Chorro Blandford-Znajek 5,000 al',
        description:
          'Su sombra podría englobar varias veces todo el Sistema Solar más allá de la órbita de Plutón.',
      },
    ],
    comparisonNote:
      'Si comprimieras la Tierra entera hasta su radio de Schwarzschild para convertirla en un agujero negro, mediría apenas 9 milímetros —del tamaño de una canica—; el Sol mediría 3 kilómetros.',
  },
];
