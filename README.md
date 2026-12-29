# Horizonte de Sucesos — Estudio Relativista de Kerr

Experiencia web interactiva en tiempo real sobre relatividad general y agujeros negros de Kerr, construida con **Next.js**, **React Three Fiber** y un shader GLSL fullscreen de raymarching geodésico Runge-Kutta de cuarto orden (RK4).

---

## Qué está implementado

- **Raymarching geodésico relativista en GLSL** (`src/shaders/blackHoleFullscreenShader.ts`):
  - Integración RK4 en tiempo real de geodésicas nulas con curvatura de luz, sombra de Kerr, anillos de fotones, disco de acreción con *Doppler beaming* y coloración térmica, jets relativistas y cielo estelar deformado gravitacionalmente.
  - Postprocesado HDR con bloom y mapeo tonal (`src/components/canvas/PostFX.tsx`).
- **Recorrido interactivo de scrollytelling (6 actos)** (`src/data/blackHoleData.ts`, `src/hooks/useBlackHoleScroll.ts`):
  - **Acto 00** — *La Sombra que Devora el Cielo* (lente gravitacional y anillo de Einstein).
  - **Acto 01** — *La Esfera de Fotones* (sub-imágenes y trazado de geodésicas 3D).
  - **Acto 02** — *Fuego a Fracciones de c* (disco de acreción relativista y Doppler beaming).
  - **Acto 03** — *La Ergosfera de Kerr* (arrastre de marco y mecanismo de Blandford-Znajek).
  - **Acto 04** — *Donde el Tiempo se Detiene* (dilatación temporal gravitacional y widget de relojes comparados).
  - **Acto 05** — *Observatorio del Horizonte* (laboratorio interactivo completo).
  - Coreografía de cámara por splines (`src/physics/cameraSpline.ts`), navegación suave con **Lenis** y **GSAP ScrollTrigger**, retícula de telemetría en vivo bajo el cursor (`RelativisticReticle`) y expedientes técnicos en `<dialog>` nativo (`BlackHoleDeepDiveDialog`).
- **Motor analítico de métrica de Kerr** (`src/physics/kerrPhysics.ts`):
  - Cálculo de horizonte de sucesos $r_+$, límite estático/ergosfera $r_E(\theta)$, órbitas de fotones prógrada/retrógrada, ISCO (Bardeen-Press-Teukolsky), temperatura de Hawking, frecuencia orbital y dilatación temporal.
- **Laboratorio Relativista** (`src/components/lab/BlackHoleObservatoryLab.tsx`):
  - 5 preajustes astrofísicos: **Gargantua (Extremal)**, **Sagitario A\***, **M87\***, **Schwarzschild Puro** y **Cygnus X-1**.
  - Controles en tiempo real de espín ($a^*$), tasa de acreción, intensidad de lente gravitacional e intensidad de jets.
  - Overlays 3D interactivos de geodésicas y ergosfera (`src/components/canvas/BlackHoleDiagnostics3D.tsx`), selector de calidad (`auto` / `ultra` / `balanced`) y disparador de onda gravitacional (*chirp*).
- **Audio procedural (Web Audio API)** (`src/audio/blackHoleAudio.ts`):
  - Paisaje sonoro y efectos sintetizados en el navegador (zumbido gravitacional, modulaciones por proximidad y *chirp* gravitacional) sin archivos multimedia externos.

---

## Stack técnico

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript 5
- **Gráficos 3D y Shaders**: Three.js, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, GLSL personalizado
- **Animación y Scroll**: GSAP (`ScrollTrigger`) + Lenis
- **Estado y Estilos**: Zustand 5, Tailwind CSS 4, Lucide React

---

## Requisitos

- **Node.js** 20 o superior (recomendado Node 22+ para ejecutar los tests `.mts` de forma nativa).
- Navegador con soporte **WebGL 2**.

---

## Instalación y ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Arrancar servidor de desarrollo
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

### Otros comandos disponibles

```bash
# Compilar para producción
npm run build

# Servir la build de producción
npm run start

# Verificación de tipos (Next.js typegen + TypeScript)
npm run lint
```

---

## Tests

### Tests unitarios (física de Kerr y motor de audio)

```bash
node --test tests/kerrPhysics.test.mts tests/blackHoleAudio.test.mts
```

### Verificación E2E en navegador headless (Chrome / Edge en Windows)

Requiere tener la aplicación levantada (por ejemplo en el puerto `3000` con `npm run start` o `npm run dev`) y Chrome o Edge instalado:

```bash
node tests/verify-e2e.mjs
```

Puedes personalizar el puerto mediante la variable de entorno `TEST_PORT` (por defecto `3000`). Las capturas generadas se guardan en `tests/screenshots/` (excluido de Git).

---

## Estructura del proyecto

```text
src/
├── app/                 # Layout raíz, estilos globales y página principal
├── audio/               # Motor de audio procedural (Web Audio API)
├── components/
│   ├── canvas/          # Canvas R3F, shader fullscreen, overlays 3D y postprocesado
│   ├── hud/             # Portada, HUD del observatorio y retícula relativista
│   ├── lab/             # Laboratorio de Kerr, reloj de dilatación y diálogo de física
│   └── scrolly/         # Secciones narrativas por acto
├── data/                # Datos astrofísicos, preajustes y textos de los 6 actos
├── hooks/               # Integración de scroll con Lenis y GSAP ScrollTrigger
├── physics/             # Ecuaciones de Kerr y spline de cámara
├── shaders/             # Shader GLSL RK4 y utilidades de ruido procedural
├── store/               # Estado global en Zustand
└── types/               # Definiciones de tipos TypeScript
tests/
├── blackHoleAudio.test.mts
├── kerrPhysics.test.mts
└── verify-e2e.mjs
```
