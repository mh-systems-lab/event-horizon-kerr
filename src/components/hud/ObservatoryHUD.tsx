'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BLACK_HOLE_CHAPTERS } from '@/data/blackHoleData';
import { computeKerrMetrics } from '@/physics/kerrPhysics';
import { bhMotionRef, useBlackHoleStore } from '@/store/useBlackHoleStore';

/**
 * Minimalist observatory HUD leaving 85%+ of the viewport open:
 * - 2px scroll-driven progress indicator
 * - 00..05 right index navigation rail
 * - Single compact bottom dock with live Kerr telemetry & quick toggles
 */
export function ObservatoryHUD({
  onNavigateChapter,
}: {
  onNavigateChapter?: (index: number) => void;
}) {
  const hasEntered = useBlackHoleStore((s) => s.hasEntered);
  const activeChapter = useBlackHoleStore((s) => s.activeChapter);
  const spin = useBlackHoleStore((s) => s.spin);
  const massSolar = useBlackHoleStore((s) => s.massSolar);
  const showGeodesics = useBlackHoleStore((s) => s.showGeodesics);
  const showErgosphere = useBlackHoleStore((s) => s.showErgosphere);
  const showReticle = useBlackHoleStore((s) => s.showReticle);
  const motionPaused = useBlackHoleStore((s) => s.motionPaused);
  const audioEnabled = useBlackHoleStore((s) => s.audioEnabled);
  const reducedMotion = useBlackHoleStore((s) => s.reducedMotion);

  const toggleGeodesics = useBlackHoleStore((s) => s.toggleGeodesics);
  const toggleErgosphere = useBlackHoleStore((s) => s.toggleErgosphere);
  const toggleReticle = useBlackHoleStore((s) => s.toggleReticle);
  const toggleMotionPaused = useBlackHoleStore((s) => s.toggleMotionPaused);
  const toggleAudio = useBlackHoleStore((s) => s.toggleAudio);
  const openDeepDive = useBlackHoleStore((s) => s.openDeepDive);
  const requestCameraReset = useBlackHoleStore((s) => s.requestCameraReset);

  const progressBarRef = useRef<HTMLDivElement>(null);
  const [liveLapse, setLiveLapse] = useState(0.92);
  const [hasOrbited, setHasOrbited] = useState(false);

  // Sync compact lapse & orbital drag badge gently at ~6Hz (never every frame)
  useEffect(() => {
    if (!hasEntered) return;
    const id = window.setInterval(() => {
      setLiveLapse(bhMotionRef.effectiveLapse);
      setHasOrbited(bhMotionRef.hasUserOrbited);
    }, 160);
    return () => window.clearInterval(id);
  }, [hasEntered]);

  // JS fallback for scroll progress bar when CSS animation-timeline: scroll() is unsupported
  useEffect(() => {
    const supportsScrollTimeline =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('animation-timeline', 'scroll()');

    if (supportsScrollTimeline && !reducedMotion) return;

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const el = progressBarRef.current;
      if (!el) return;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      el.style.transform = `scaleX(${ratio})`;
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [hasEntered, reducedMotion]);

  const metrics = computeKerrMetrics(spin, massSolar);
  const currentChapter = BLACK_HOLE_CHAPTERS[activeChapter] ?? BLACK_HOLE_CHAPTERS[0];

  const handleNavigate = (index: number) => {
    if (onNavigateChapter) {
      onNavigateChapter(index);
      return;
    }
    const target = BLACK_HOLE_CHAPTERS[index];
    if (!target) return;
    const el = document.getElementById(`chapter-${target.id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-500 ${
        hasEntered ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden={!hasEntered}
      inert={!hasEntered ? true : undefined}
    >
      {/* Top 2px scroll-driven progress track */}
      <div className="fixed top-0 left-0 right-0 z-[59] h-[2px] bg-white/10" aria-hidden="true" />
      <div ref={progressBarRef} className="scroll-progress-bar" aria-hidden="true" />

      {/* Right-edge minimalist chapter index (00..05) */}
      <nav
        data-ui-interactive="true"
        aria-label="Navegación por secciones del agujero negro"
        className="pointer-events-auto fixed right-5 top-1/2 -translate-y-1/2 z-30 hidden md:flex flex-col items-end gap-1.5"
      >
        {BLACK_HOLE_CHAPTERS.map((chapter) => {
          const isActive = chapter.index === activeChapter;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => handleNavigate(chapter.index)}
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Ir a ${chapter.actLabel}: ${chapter.title}`}
              className="group flex min-h-6 items-center gap-2 py-1 pl-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 rounded"
            >
              <span
                className={`font-telemetry text-[10px] tracking-[0.18em] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] transition-colors ${
                  isActive
                    ? 'text-cyan-200 font-semibold'
                    : 'text-slate-300/80 group-hover:text-white'
                }`}
              >
                0{chapter.index}
              </span>
              <span
                className={`block h-[2px] transition-all duration-300 ${
                  isActive
                    ? 'w-5 bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.85)]'
                    : 'w-2 bg-white/35 group-hover:w-3.5 group-hover:bg-white/75'
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Single ultra-compact bottom telemetry & instrument dock */}
      <footer
        data-ui-interactive="true"
        className="bh-surface pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 z-30 rounded-full border border-white/15 bg-[#05070F]/80 px-3.5 py-2 backdrop-blur-xl flex items-center gap-2.5 sm:gap-3.5 max-w-[96vw] shadow-[0_12px_40px_rgba(0,0,0,0.7)]"
      >
        {/* Live Kerr metrics */}
        <div
          aria-label="Telemetría relativista en vivo"
          className="flex items-center gap-3 shrink-0"
        >
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-[9.5px] tracking-[0.08em] text-slate-400">
              a*
            </span>
            <span className="font-telemetry text-[11px] text-cyan-200 whitespace-nowrap">
              {spin.toFixed(3)}
            </span>
          </div>

          <div className="hidden sm:flex items-baseline gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">
              ISCO
            </span>
            <span className="font-telemetry text-[11px] text-amber-200 whitespace-nowrap">
              {metrics.rIscoProRg.toFixed(2)} r_g
            </span>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="font-mono text-[9.5px] tracking-[0.06em] text-slate-400">
              dτ/dt
            </span>
            <span className="font-telemetry text-[11px] text-sky-200 whitespace-nowrap">
              {liveLapse.toFixed(2)}×
            </span>
          </div>
        </div>

        <span className="h-4 w-px bg-white/15 shrink-0" aria-hidden="true" />

        {/* Interactive diagnostic & accessibility controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-pressed={showGeodesics}
            onClick={toggleGeodesics}
            aria-label="Mostrar geodésicas de luz en 3D"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
              showGeodesics
                ? 'bg-amber-400/20 text-amber-100 border border-amber-300/60'
                : 'text-slate-300 hover:bg-white/[0.08] hover:text-white border border-transparent'
            }`}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Geodésicas</span>
          </button>

          <button
            type="button"
            aria-pressed={showErgosphere}
            onClick={toggleErgosphere}
            aria-label="Mostrar malla de la ergosfera e ISCO"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
              showErgosphere
                ? 'bg-purple-400/25 text-purple-100 border border-purple-300/60'
                : 'text-slate-300 hover:bg-white/[0.08] hover:text-white border border-transparent'
            }`}
          >
            <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Ergosfera</span>
          </button>

          <button
            type="button"
            aria-pressed={showReticle}
            onClick={toggleReticle}
            aria-label="Alternar retícula de física bajo el cursor"
            className={`hidden md:inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
              showReticle
                ? 'bg-sky-400/20 text-sky-100 border border-sky-300/50'
                : 'text-slate-400 hover:bg-white/[0.08] hover:text-white border border-transparent'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Retícula</span>
          </button>

          {hasOrbited && (
            <button
              type="button"
              onClick={requestCameraReset}
              aria-label="Centrar órbita de cámara"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-cyan-300/45 bg-cyan-400/15 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-cyan-100 transition-colors hover:bg-cyan-400/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Centrar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openDeepDive(currentChapter.index)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <BookOpen className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span className="hidden sm:inline">Expediente</span>
          </button>

          {/* WCAG 2.2.2 Pause/Play control without conflicting aria-pressed */}
          <button
            type="button"
            onClick={toggleMotionPaused}
            aria-label={motionPaused ? 'Reanudar simulación relativista' : 'Pausar simulación relativista'}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
              motionPaused
                ? 'bg-rose-400/20 text-rose-200 border border-rose-300/50'
                : 'text-slate-300 hover:bg-white/[0.08] hover:text-white border border-transparent'
            }`}
          >
            {motionPaused ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Reanudar</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Pausar</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-pressed={audioEnabled}
            onClick={toggleAudio}
            aria-label={audioEnabled ? 'Silenciar síntesis relativista' : 'Activar síntesis relativista'}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
              audioEnabled
                ? 'bg-emerald-400/15 text-emerald-200 border border-emerald-300/45'
                : 'text-slate-300 hover:bg-white/[0.08] hover:text-white border border-transparent'
            }`}
          >
            {audioEnabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">Audio</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
