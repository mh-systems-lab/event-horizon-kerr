'use client';

import { useCallback, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CHAPTER_SCROLL_RANGES, resolveChapterFromProgress } from '@/physics/cameraSpline';
import { clamp } from '@/physics/kerrPhysics';
import { bhMotionRef, useBlackHoleStore } from '@/store/useBlackHoleStore';

const UI_HOVER_SELECTOR =
  'button, a, input, select, textarea, dialog, [data-ui-interactive="true"], [role="button"]';

function syncScrollProgress(scrollY: number, velocity: number) {
  const docEl = document.documentElement;
  const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
  const globalProgress = clamp(scrollY / maxScroll, 0, 1);

  bhMotionRef.globalProgress = globalProgress;
  bhMotionRef.scrollVelocity = velocity;

  const chapterNodes = Array.from(
    document.querySelectorAll<HTMLElement>('[data-bh-chapter]')
  );

  let activeChapter = 0;
  let chapterProgress = 0;

  if (chapterNodes.length > 0) {
    if (scrollY <= 2) {
      activeChapter = 0;
      chapterProgress = 0;
    } else if (scrollY >= maxScroll - 2) {
      const last = chapterNodes[chapterNodes.length - 1];
      activeChapter = Number(last.dataset.bhChapter ?? chapterNodes.length - 1);
      chapterProgress = 1;
    } else {
      const probeY = window.innerHeight * 0.56;
      let matchedNode = chapterNodes[0];

      for (const node of chapterNodes) {
        const rect = node.getBoundingClientRect();
        if (rect.top <= probeY) {
          matchedNode = node;
        }
        if (rect.top <= probeY && rect.bottom >= probeY) {
          matchedNode = node;
          break;
        }
      }

      const rect = matchedNode.getBoundingClientRect();
      activeChapter = Number(matchedNode.dataset.bhChapter ?? 0);
      chapterProgress = clamp(
        (probeY - rect.top) / Math.max(1, rect.height),
        0,
        1
      );
    }
  } else {
    const resolved = resolveChapterFromProgress(globalProgress);
    activeChapter = resolved.activeChapter;
    chapterProgress = resolved.chapterProgress;
  }

  bhMotionRef.activeChapter = activeChapter;
  bhMotionRef.chapterProgress = chapterProgress;
  useBlackHoleStore.getState().setActiveChapter(activeChapter);
}

export function useBlackHoleScroll(): {
  scrollToChapter: (index: number) => void;
} {
  const lenisRef = useRef<Lenis | null>(null);
  const hasEntered = useBlackHoleStore((s) => s.hasEntered);
  const deepDiveChapterIndex = useBlackHoleStore((s) => s.deepDiveChapterIndex);
  const reducedMotion = useBlackHoleStore((s) => s.reducedMotion);
  const setReducedMotion = useBlackHoleStore((s) => s.setReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);

    const onChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, [setReducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePointerMove = (event: PointerEvent) => {
      if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
      bhMotionRef.pointerNDC.x = (event.clientX / window.innerWidth) * 2 - 1;
      bhMotionRef.pointerNDC.y = -(event.clientY / window.innerHeight) * 2 + 1;
      bhMotionRef.pointerClient.x = event.clientX;
      bhMotionRef.pointerClient.y = event.clientY;

      const target = event.target as HTMLElement | null;
      const overUI = Boolean(target?.closest(UI_HOVER_SELECTOR));
      bhMotionRef.isPointerOverCanvas = event.pointerType === 'mouse' && !overUI;
    };

    const handlePointerLeave = () => {
      bhMotionRef.isPointerOverCanvas = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    gsap.registerPlugin(ScrollTrigger);
    const prefersReduced =
      reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      lenisRef.current?.destroy();
      lenisRef.current = null;

      let prevY = window.scrollY;
      const onNativeScroll = () => {
        const currentY = window.scrollY;
        const vel = currentY - prevY;
        prevY = currentY;
        syncScrollProgress(currentY, vel);
        ScrollTrigger.update();
      };

      onNativeScroll();
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      window.addEventListener('resize', onNativeScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', onNativeScroll);
        window.removeEventListener('resize', onNativeScroll);
      };
    }

    const lenis = new Lenis({
      duration: 1.28,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
      wheelMultiplier: 0.92,
    });

    lenisRef.current = lenis;
    if (
      !useBlackHoleStore.getState().hasEntered ||
      useBlackHoleStore.getState().deepDiveChapterIndex !== null
    ) {
      lenis.stop();
    }

    const handleLenisScroll = ({
      scroll,
      velocity,
    }: {
      scroll: number;
      velocity: number;
    }) => {
      syncScrollProgress(scroll, velocity);
      ScrollTrigger.update();
    };

    lenis.on('scroll', handleLenisScroll);

    const tickerCallback = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tickerCallback);
    gsap.ticker.lagSmoothing(0);

    const masterTrigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      invalidateOnRefresh: true,
    });

    const handleResize = () => {
      ScrollTrigger.refresh();
      syncScrollProgress(window.scrollY, 0);
    };

    syncScrollProgress(window.scrollY, 0);
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      masterTrigger.kill();
      gsap.ticker.remove(tickerCallback);
      lenis.off('scroll', handleLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (typeof window === 'undefined') return;

    if (!hasEntered || deepDiveChapterIndex !== null) {
      lenis?.stop();
    } else {
      lenis?.start();
    }
  }, [hasEntered, deepDiveChapterIndex]);

  // Expand scroll triggers & reset cleanly to Act 00 at moment of entry
  useEffect(() => {
    if (!hasEntered || typeof window === 'undefined') return;
    if (window.scrollY !== 0) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    syncScrollProgress(0, 0);
    const rafId = window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
      syncScrollProgress(window.scrollY, 0);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [hasEntered]);

  const scrollToChapter = useCallback(
    (index: number) => {
      if (typeof window === 'undefined') return;
      const clampedIndex = clamp(Math.round(index), 0, 5);

      const st = useBlackHoleStore.getState();
      if (st.deepDiveChapterIndex !== null) {
        st.closeDeepDive();
      }

      const targetElement = document.querySelector<HTMLElement>(
        `[data-bh-chapter="${clampedIndex}"]`
      );
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );

      let targetY: number;
      if (targetElement) {
        const rect = targetElement.getBoundingClientRect();
        const maxPinTravel = Math.max(0, rect.height - window.innerHeight);
        const pinOffset =
          clampedIndex === 0 ? 0 : Math.min(maxPinTravel * 0.32, window.innerHeight * 0.14);
        targetY = clamp(rect.top + window.scrollY + pinOffset, 0, maxScroll);
      } else {
        const [start] = CHAPTER_SCROLL_RANGES[clampedIndex] ?? [0, 1];
        targetY = clamp((start + (clampedIndex === 0 ? 0 : 0.02)) * maxScroll, 0, maxScroll);
      }

      if (reducedMotion || !lenisRef.current) {
        window.scrollTo({
          top: targetY,
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      } else {
        lenisRef.current.start();
        lenisRef.current.scrollTo(targetY, { duration: 1.35 });
      }
    },
    [reducedMotion]
  );

  return { scrollToChapter };
}
