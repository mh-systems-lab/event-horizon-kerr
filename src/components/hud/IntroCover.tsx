'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Volume2, VolumeX } from 'lucide-react';
import { blackHoleAudio } from '@/audio/blackHoleAudio';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';

/**
 * Transparent live cover layered directly over the real-time Kerr raymarcher
 * with choreographed GSAP entrance and localized radial contrast behind the display lockup.
 */
export function IntroCover() {
  const hasEntered = useBlackHoleStore((s) => s.hasEntered);
  const isLoaded = useBlackHoleStore((s) => s.isLoaded);
  const reducedMotion = useBlackHoleStore((s) => s.reducedMotion);
  const enterExperience = useBlackHoleStore((s) => s.enterExperience);

  const [isDismissed, setIsDismissed] = useState(false);
  const coverRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = coverRef.current;
    if (!el || hasEntered) return;

    const blockWheel = (event: WheelEvent) => {
      event.preventDefault();
    };
    const blockScrollKeys = (event: KeyboardEvent) => {
      const scrollKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
      const target = event.target as HTMLElement | null;
      const isSpaceOutsideBtn = event.key === ' ' && target?.tagName !== 'BUTTON';
      if (scrollKeys.includes(event.key) || isSpaceOutsideBtn) {
        event.preventDefault();
      }
    };
    el.addEventListener('wheel', blockWheel, { passive: false });
    window.addEventListener('keydown', blockScrollKeys);
    return () => {
      el.removeEventListener('wheel', blockWheel);
      window.removeEventListener('keydown', blockScrollKeys);
    };
  }, [hasEntered]);

  // Choreographed GSAP entrance for display title, eyebrow, hairline rule, subtitle, and CTAs
  useEffect(() => {
    const coverEl = coverRef.current;
    if (!coverEl || isDismissed) return;

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const lines = coverEl.querySelectorAll<HTMLElement>('[data-cover-line]');
    const eyebrow = coverEl.querySelector<HTMLElement>('[data-cover-eyebrow]');
    const rule = coverEl.querySelector<HTMLElement>('[data-cover-rule]');
    const subtitle = coverEl.querySelector<HTMLElement>('[data-cover-subtitle]');
    const ctas = coverEl.querySelectorAll<HTMLElement>('[data-cover-cta]');
    const meta = coverEl.querySelectorAll<HTMLElement>('[data-cover-meta]');

    if (prefersReduced) {
      gsap.set([lines, eyebrow, subtitle, ctas, meta].filter(Boolean), {
        opacity: 1,
        y: 0,
        yPercent: 0,
        clearProps: 'transform',
      });
      if (rule) {
        gsap.set(rule, { opacity: 0.72, scaleX: 1, clearProps: 'transform' });
      }
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(lines, { yPercent: 112, opacity: 0 });
      if (eyebrow) gsap.set(eyebrow, { y: 12, opacity: 0 });
      if (rule) gsap.set(rule, { scaleX: 0, opacity: 0 });
      if (subtitle) gsap.set(subtitle, { y: 16, opacity: 0 });
      gsap.set(ctas, { y: 14, opacity: 0 });
      gsap.set(meta, { opacity: 0 });

      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });

      if (eyebrow) {
        tl.to(eyebrow, { y: 0, opacity: 1, duration: 0.65 }, 0.08);
      }
      tl.to(
        lines,
        { yPercent: 0, opacity: 1, duration: 0.95, stagger: 0.09 },
        0.16
      );
      if (rule) {
        tl.to(rule, { scaleX: 1, opacity: 0.72, duration: 0.85, ease: 'power3.out' }, 0.34);
      }
      if (subtitle) {
        tl.to(subtitle, { y: 0, opacity: 1, duration: 0.8 }, 0.42);
      }
      tl.to(
        ctas,
        { y: 0, opacity: 1, duration: 0.72, stagger: 0.08 },
        0.54
      );
      tl.to(
        meta,
        { opacity: 1, duration: 0.85, stagger: 0.1, ease: 'power2.out' },
        0.2
      );
    }, coverEl);

    return () => ctx.revert();
  }, [reducedMotion, isDismissed]);

  useEffect(() => {
    if (!hasEntered) {
      setIsDismissed(false);
      return;
    }
    if (reducedMotion) {
      setIsDismissed(true);
      return;
    }
    const timer = window.setTimeout(() => setIsDismissed(true), 700);
    return () => window.clearTimeout(timer);
  }, [hasEntered, reducedMotion]);

  if (isDismissed) return null;

  const handleEnterWithSound = () => {
    blackHoleAudio.init();
    blackHoleAudio.setEnabled(true);
    enterExperience();
  };

  const handleEnterSilent = () => {
    blackHoleAudio.setEnabled(false);
    enterExperience();
  };

  return (
    <section
      ref={coverRef}
      aria-label="Portada del Observatorio Relativista"
      aria-hidden={hasEntered}
      inert={hasEntered ? true : undefined}
      className={`fixed inset-0 z-50 flex flex-col justify-between bg-[radial-gradient(circle_at_center,rgba(3,4,10,0.06)_0%,rgba(3,4,10,0.68)_100%)] px-6 py-8 sm:px-12 sm:py-10 transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none ${
        hasEntered
          ? 'opacity-0 pointer-events-none scale-[1.015]'
          : 'opacity-100 pointer-events-auto scale-100'
      }`}
    >
      {/* Minimalist top status line */}
      <header
        data-cover-meta
        className="relative z-10 flex items-center justify-between gap-4"
      >
        <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-slate-300/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
          Estudio Relativista · Métrica de Kerr
        </span>
        <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-slate-300/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isLoaded
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                : 'bg-amber-300'
            }`}
            aria-hidden="true"
          />
          <span>{isLoaded ? 'Integrador RK4 en línea' : 'Calibrando geodésicas'}</span>
        </span>
      </header>

      {/* Editorial floating title framed cleanly around the central shadow */}
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center text-center my-auto py-10 px-6 sm:px-12">
        {/* Localized feather-soft radial veil preserving legibility over the bright Doppler photon ring */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -inset-y-6 -z-10 bg-[radial-gradient(ellipse_70%_58%_at_50%_46%,rgba(3,4,10,0.78)_0%,rgba(3,4,10,0.4)_56%,rgba(3,4,10,0)_100%)]"
        />

        <p
          data-cover-eyebrow
          className="mb-3 font-mono text-[11px] uppercase tracking-[0.28em] text-cyan-200/95 drop-shadow-[0_2px_14px_rgba(0,0,0,0.98)]"
        >
          Geodésicas Nulas · Acreción Doppler · Ergosfera
        </p>

        <h1
          aria-label="Horizonte de Sucesos"
          className="editorial-heading text-[clamp(2.75rem,7.2vw,6.25rem)] font-normal leading-[0.94] text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.96),0_10px_38px_rgba(0,0,0,0.9)]"
        >
          <span className="inline-block overflow-hidden pb-1 align-bottom mr-[0.22em]">
            <span data-cover-line className="inline-block will-change-transform">
              HORIZONTE
            </span>
          </span>
          <span className="inline-block overflow-hidden pb-1 align-bottom mr-[0.22em]">
            <span data-cover-line className="inline-block will-change-transform">
              DE
            </span>
          </span>
          <span className="inline-block overflow-hidden pb-1 align-bottom">
            <span data-cover-line className="inline-block will-change-transform">
              SUCESOS
            </span>
          </span>
        </h1>

        <div
          data-cover-rule
          aria-hidden="true"
          className="mt-4 h-px w-32 origin-center bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent"
        />

        <p
          data-cover-subtitle
          className="mt-3.5 font-serif italic text-[clamp(1.15rem,2.2vw,1.85rem)] text-slate-100/95 max-w-2xl [text-shadow:0_2px_18px_rgba(0,0,0,0.96)]"
        >
          Donde la luz orbita el abismo y el tiempo se inclina ante la masa
        </p>

        <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5 w-full sm:w-auto">
          <button
            data-cover-cta
            type="button"
            onClick={handleEnterWithSound}
            className="inline-flex items-center justify-center gap-2.5 rounded-full border border-cyan-300/60 bg-[#05070F]/72 px-6 py-3 font-mono text-[11px] uppercase tracking-[0.18em] text-white backdrop-blur-md shadow-[0_0_28px_rgba(56,189,248,0.22)] transition-all hover:bg-cyan-400/20 hover:border-cyan-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <Volume2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span>[ INICIAR CON SONIDO ]</span>
          </button>

          <button
            data-cover-cta
            type="button"
            onClick={handleEnterSilent}
            className="inline-flex items-center justify-center gap-2.5 rounded-full border border-white/25 bg-[#05070F]/62 px-6 py-3 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-200 backdrop-blur-md transition-all hover:bg-white/[0.12] hover:border-white/50 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <VolumeX className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
            <span>[ ENTRAR EN SILENCIO ]</span>
          </button>
        </div>
      </div>

      {/* Bottom coordinate metadata */}
      <footer
        data-cover-meta
        className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-[10px] font-mono tracking-[0.14em] text-slate-400 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]"
      >
        <span className="uppercase">M87* · Sgr A* · Gargantua · Cygnus X-1</span>
        <span>ds² = −(1 − 2Mr/Σ)dt² … · Raytracer AgX HDR</span>
      </footer>
    </section>
  );
}
