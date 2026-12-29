'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BookOpen } from 'lucide-react';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';
import type { BlackHoleChapterData } from '@/types/blackHole';

/**
 * Bidirectional floating editorial chapter section with GSAP masked split-text
 * choreography, animated accent hairline, subtle scroll-scrub parallax, and
 * synchronized entrance/exit transitions for embedded cockpit widgets.
 */
export function BlackHoleChapterSection({
  chapter,
  children,
}: {
  chapter: BlackHoleChapterData;
  children?: React.ReactNode;
}) {
  const activeChapter = useBlackHoleStore((s) => s.activeChapter);
  const hasEntered = useBlackHoleStore((s) => s.hasEntered);
  const reducedMotion = useBlackHoleStore((s) => s.reducedMotion);
  const openDeepDive = useBlackHoleStore((s) => s.openDeepDive);

  const sectionRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);

  const isCurrent = activeChapter === chapter.index;

  // Split title into clean masked chunks (2 words per line-mask group) for kinetic reveal
  const titleLines = useMemo(() => {
    const words = chapter.title.split(' ');
    const lines: string[] = [];
    const mid = Math.ceil(words.length / 2);
    if (words.length <= 3) {
      lines.push(chapter.title);
    } else {
      lines.push(words.slice(0, mid).join(' '));
      lines.push(words.slice(mid).join(' '));
    }
    return lines;
  }, [chapter.title]);

  const animateIn = useCallback(
    (delay = 0) => {
      const sectionEl = sectionRef.current;
      if (!sectionEl) return;

      const prefersReduced =
        reducedMotion ||
        (typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      const lineNodes = sectionEl.querySelectorAll<HTMLElement>('[data-split-line]');
      const ruleNode = sectionEl.querySelector<HTMLElement>('[data-accent-rule]');
      const ctaNode = sectionEl.querySelector<HTMLElement>('[data-chapter-cta]');
      const widgetNode = sectionEl.querySelector<HTMLElement>('[data-widget-panel]');

      if (prefersReduced) {
        gsap.set(lineNodes, { yPercent: 0, opacity: 1, clearProps: 'transform' });
        if (ruleNode) gsap.set(ruleNode, { scaleX: 1, opacity: 0.85, clearProps: 'transform' });
        if (ctaNode) gsap.set(ctaNode, { y: 0, opacity: 1, clearProps: 'transform' });
        if (widgetNode) gsap.set(widgetNode, { y: 0, scale: 1, opacity: 1, clearProps: 'transform' });
        return;
      }

      gsap.to(lineNodes, {
        yPercent: 0,
        opacity: 1,
        duration: 0.85,
        stagger: 0.08,
        delay,
        ease: 'power4.out',
        overwrite: 'auto',
      });

      if (ruleNode) {
        gsap.to(ruleNode, {
          scaleX: 1,
          opacity: 0.85,
          duration: 0.72,
          delay: delay + 0.08,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }

      if (ctaNode) {
        gsap.to(ctaNode, {
          y: 0,
          opacity: 1,
          duration: 0.65,
          delay: delay + 0.22,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }

      if (widgetNode) {
        gsap.to(widgetNode, {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.82,
          delay: delay + 0.16,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
    },
    [reducedMotion]
  );

  const animateOut = useCallback(
    (direction: -1 | 1) => {
      const prefersReduced =
        reducedMotion ||
        (typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (prefersReduced || triggerRef.current?.isActive) return;

      const sectionEl = sectionRef.current;
      if (!sectionEl) return;

      const lineNodes = sectionEl.querySelectorAll<HTMLElement>('[data-split-line]');
      const ruleNode = sectionEl.querySelector<HTMLElement>('[data-accent-rule]');
      const ctaNode = sectionEl.querySelector<HTMLElement>('[data-chapter-cta]');
      const widgetNode = sectionEl.querySelector<HTMLElement>('[data-widget-panel]');

      const yDrift = direction * 38;
      gsap.to(lineNodes, {
        yPercent: yDrift,
        opacity: 0,
        duration: 0.44,
        stagger: 0.03,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      if (ruleNode) {
        gsap.to(ruleNode, {
          scaleX: 0,
          opacity: 0,
          duration: 0.34,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (ctaNode) {
        gsap.to(ctaNode, {
          y: direction * 14,
          opacity: 0,
          duration: 0.34,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (widgetNode) {
        gsap.to(widgetNode, {
          y: direction * 16,
          scale: 0.96,
          opacity: 0,
          duration: 0.4,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
    },
    [reducedMotion]
  );

  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const lineNodes = sectionEl.querySelectorAll<HTMLElement>('[data-split-line]');
    const ruleNode = sectionEl.querySelector<HTMLElement>('[data-accent-rule]');
    const ctaNode = sectionEl.querySelector<HTMLElement>('[data-chapter-cta]');
    const widgetNode = sectionEl.querySelector<HTMLElement>('[data-widget-panel]');
    const editorialBlock = sectionEl.querySelector<HTMLElement>('[data-chapter-editorial]');

    if (prefersReduced) {
      gsap.set(lineNodes, { yPercent: 0, opacity: 1, clearProps: 'transform' });
      if (ruleNode) gsap.set(ruleNode, { scaleX: 1, opacity: 0.85, clearProps: 'transform' });
      if (ctaNode) gsap.set(ctaNode, { y: 0, opacity: 1, clearProps: 'transform' });
      if (widgetNode) gsap.set(widgetNode, { y: 0, scale: 1, opacity: 1, clearProps: 'transform' });
      if (editorialBlock) gsap.set(editorialBlock, { y: 0, clearProps: 'transform' });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const st = useBlackHoleStore.getState();
      if (!(st.hasEntered && st.activeChapter === chapter.index)) {
        gsap.set(lineNodes, { yPercent: 108, opacity: 0 });
        if (ruleNode) gsap.set(ruleNode, { scaleX: 0, opacity: 0 });
        if (ctaNode) gsap.set(ctaNode, { y: 12, opacity: 0 });
        if (widgetNode) gsap.set(widgetNode, { y: 18, scale: 0.975, opacity: 0 });
      }

      triggerRef.current = ScrollTrigger.create({
        trigger: sectionEl,
        start: chapter.index === 0 ? 'top top' : 'top 42%',
        end: chapter.index === 5 ? 'bottom top' : 'bottom 76%',
        onEnter: () => {
          if (chapter.index === 0 && !useBlackHoleStore.getState().hasEntered) return;
          animateIn();
        },
        onEnterBack: () => {
          if (chapter.index === 0 && !useBlackHoleStore.getState().hasEntered) return;
          animateIn();
        },
        onLeave: () => {
          if (chapter.index === 5) return;
          animateOut(-1);
        },
        onLeaveBack: () => {
          if (chapter.index === 0) return;
          animateOut(1);
        },
      });

      // Gentle upward editorial scroll-scrub inertia (never pushes widgets toward bottom dock)
      if (editorialBlock) {
        gsap.fromTo(
          editorialBlock,
          { y: 0 },
          {
            y: -16,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.65,
            },
          }
        );
      }
    }, sectionEl);

    return () => {
      triggerRef.current = null;
      ctx.revert();
    };
  }, [animateIn, animateOut, chapter.index, reducedMotion]);

  // Guarantee active chapter always reveals cleanly on initial entry and programmatic scroll jumps
  useEffect(() => {
    if (!hasEntered || !isCurrent) return;
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    animateIn(chapter.index === 0 && !prefersReduced ? 0.16 : 0);
  }, [animateIn, chapter.index, hasEntered, isCurrent, reducedMotion]);

  return (
    <section
      ref={sectionRef}
      id={`chapter-${chapter.id}`}
      data-bh-chapter={chapter.index}
      aria-labelledby={`bh-title-${chapter.index}`}
      className="pointer-events-none relative min-h-[164vh] w-full"
    >
      <div className="sticky top-0 min-h-[100dvh] w-full flex flex-col justify-end pb-[5.5rem] sm:pb-24 px-5 sm:px-10 md:pr-16 lg:px-14 lg:pr-20">
        <div className="w-full flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
          {/* Bottom-left floating editorial typography with seamless feathered atmospheric scrim */}
          <div
            data-chapter-editorial
            data-ui-interactive="true"
            className="pointer-events-auto relative max-w-md space-y-2 bg-[radial-gradient(closest-side_at_42%_56%,rgba(3,4,10,0.74)_0%,rgba(3,4,10,0.38)_58%,rgba(3,4,10,0)_100%)] p-4 -m-4 sm:p-6 sm:-m-6 will-change-transform"
          >
            <div className="overflow-hidden">
              <div
                data-split-line
                className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] tracking-[0.1em] text-slate-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: chapter.accentColor,
                    boxShadow: `0 0 10px ${chapter.accentColor}`,
                  }}
                  aria-hidden="true"
                />
                <span className="uppercase whitespace-nowrap shrink-0">{chapter.actLabel}</span>
                <span className="text-white/30 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-300">{chapter.eyebrow}</span>
              </div>
            </div>

            <div
              data-accent-rule
              aria-hidden="true"
              className="h-px w-24 origin-left"
              style={{
                background: `linear-gradient(90deg, ${chapter.accentColor} 0%, rgba(255,255,255,0) 100%)`,
              }}
            />

            {(() => {
              const HeadingTag = chapter.index === 0 ? 'h1' : 'h2';
              return (
                <HeadingTag
                  id={`bh-title-${chapter.index}`}
                  tabIndex={chapter.index === 0 ? -1 : undefined}
                  aria-label={chapter.title}
                  className="editorial-heading text-[clamp(2rem,4vw,3.25rem)] leading-[0.98] text-white font-normal outline-none drop-shadow-[0_4px_28px_rgba(0,0,0,0.95)]"
                >
                  {titleLines.map((line, idx) => (
                    <span key={idx} className="block overflow-hidden pb-1" aria-hidden="true">
                      <span data-split-line className="block will-change-transform">
                        {line}
                      </span>
                    </span>
                  ))}
                </HeadingTag>
              );
            })()}

            <div className="overflow-hidden">
              <p
                data-split-line
                className="editorial-body font-sans text-sm sm:text-[15px] leading-relaxed text-slate-200/95 drop-shadow-[0_2px_16px_rgba(0,0,0,0.95)]"
              >
                {chapter.poeticSubtitle}
              </p>
            </div>

            <div data-chapter-cta className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => openDeepDive(chapter.index)}
                className="inline-flex items-center gap-2 rounded-full border border-white/22 bg-[#05070F]/65 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-100 backdrop-blur-md transition-colors hover:border-cyan-300/60 hover:bg-cyan-400/15 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                <BookOpen className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                <span>[ EXPEDIENTE RELATIVISTA ]</span>
              </button>
            </div>
          </div>

          {/* Bottom-right interactive physics instrument (Act 04 Time Dilation, Act 05 Observatory Lab) */}
          {children && (
            <div
              data-widget-panel
              className="pointer-events-auto w-full lg:w-auto lg:ml-auto lg:pr-4 will-change-transform"
            >
              {children}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
