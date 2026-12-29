'use client';

import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { ArrowUp } from 'lucide-react';
import { BLACK_HOLE_CHAPTERS } from '@/data/blackHoleData';
import { useBlackHoleScroll } from '@/hooks/useBlackHoleScroll';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';
import { IntroCover } from '@/components/hud/IntroCover';
import { ObservatoryHUD } from '@/components/hud/ObservatoryHUD';
import { RelativisticReticle } from '@/components/hud/RelativisticReticle';
import { BlackHoleChapterSection } from '@/components/scrolly/BlackHoleChapterSection';
import { TimeDilationClockWidget } from '@/components/lab/TimeDilationClockWidget';
import { BlackHoleObservatoryLab } from '@/components/lab/BlackHoleObservatoryLab';
import { BlackHoleDeepDiveDialog } from '@/components/lab/BlackHoleDeepDiveDialog';

const ObservatoryCanvas = dynamic(
  () => import('@/components/canvas/ObservatoryCanvas').then((m) => m.ObservatoryCanvas),
  { ssr: false }
);

export default function HomePage() {
  const { scrollToChapter } = useBlackHoleScroll();
  const hasEntered = useBlackHoleStore((s) => s.hasEntered);
  const prevEnteredRef = useRef(hasEntered);

  useEffect(() => {
    if (!prevEnteredRef.current && hasEntered) {
      const id = window.requestAnimationFrame(() => {
        const heading = document.getElementById('bh-title-0');
        heading?.focus({ preventScroll: true });
      });
      prevEnteredRef.current = hasEntered;
      return () => window.cancelAnimationFrame(id);
    }
    prevEnteredRef.current = hasEntered;
  }, [hasEntered]);

  return (
    <div className="relative min-h-screen w-full bg-[#03040A] text-[#F4F6FB]">
      {/* Unified fullscreen relativistic raytracer & 3D diagnostic overlays */}
      <ObservatoryCanvas />

      {/* Minimalist HUD (2px scroll progress, 00..05 index rail, single compact bottom dock) */}
      <ObservatoryHUD onNavigateChapter={scrollToChapter} />

      {/* Live cursor physics reticle (desktop open-canvas inspection) */}
      <RelativisticReticle />

      {/* Transparent live cover over the active Black Hole scene */}
      <IntroCover />

      {/* Scrollytelling narrative & cockpit physics instruments */}
      <main
        aria-hidden={!hasEntered}
        inert={!hasEntered ? true : undefined}
        className={
          hasEntered
            ? 'pointer-events-none relative z-10 opacity-100 transition-opacity duration-700'
            : 'pointer-events-none relative z-10 h-[100dvh] overflow-hidden opacity-0 [&_*]:!pointer-events-none'
        }
      >
        {BLACK_HOLE_CHAPTERS.map((chapter) => (
          <BlackHoleChapterSection key={chapter.id} chapter={chapter}>
            {chapter.index === 4 ? (
              <TimeDilationClockWidget />
            ) : chapter.index === 5 ? (
              <BlackHoleObservatoryLab />
            ) : undefined}
          </BlackHoleChapterSection>
        ))}

        {/* Airy minimalist observatory colophon */}
        <footer className="pointer-events-none relative z-10 mx-auto max-w-6xl px-6 pt-6 pb-28 sm:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-md space-y-1.5 drop-shadow-[0_2px_16px_rgba(0,0,0,0.95)]">
              <p className="font-serif italic text-xl sm:text-2xl text-white/95">
                La geometría de la luz frente al límite de lo cognoscible
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                Horizonte de Sucesos · Integrador Geodésico RK4 · Métrica de Kerr · HDR AgX
              </p>
            </div>

            <button
              type="button"
              onClick={() => scrollToChapter(0)}
              className="pointer-events-auto self-start sm:self-end inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#05070F]/65 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-100 backdrop-blur-md transition-colors hover:border-cyan-300/60 hover:bg-cyan-400/15 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <ArrowUp className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>[ VOLVER AL ACTO 00 ]</span>
            </button>
          </div>
        </footer>
      </main>

      {/* Native HTML <dialog> Relativistic Deep-Dive Dossier */}
      <BlackHoleDeepDiveDialog />
    </div>
  );
}
