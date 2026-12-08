import { useEffect, useLayoutEffect, useState } from 'react';
import { motionAllowed } from './flap.js';
import { createLedBoard } from './led-board.js';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const FINE_POINTER = '(pointer: fine)';

/** True once the page has scrolled away from the top: the header turns to glass. */
export function useNavGlass() {
  const [isGlass, setIsGlass] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setIsGlass(window.scrollY > 8);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return isGlass;
}

/**
 * Adds `is-in` to every `[data-reveal]` element as it enters the viewport. The CSS only hides
 * reveal targets while <html> has the `motion` class, so content is never lost without scripts
 * or with reduced motion. Keyboard focus reveals its target at once.
 */
export function useRevealObserver() {
  useLayoutEffect(() => {
    const nodes = [...document.querySelectorAll('[data-reveal]')];
    const show = (node) => node.classList.add('is-in');

    if (!motionAllowed() || !('IntersectionObserver' in window)) {
      nodes.forEach(show);
      return undefined;
    }

    const onFocus = (event) => {
      const node = event.target.closest?.('[data-reveal]');
      if (node) node.classList.add('is-in', 'is-focus-revealed');
    };
    document.addEventListener('focusin', onFocus);

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        show(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    nodes.forEach((node) => observer.observe(node));

    return () => {
      document.removeEventListener('focusin', onFocus);
      observer.disconnect();
    };
  }, []);
}

/** A dim amber signal light that follows a fine pointer across the hero (owner-requested). */
export function useHeroSignal(heroRef) {
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return undefined;
    if (!window.matchMedia(FINE_POINTER).matches || window.matchMedia(REDUCED_MOTION).matches) return undefined;

    let frame = 0;
    let active = false;
    let pointerX = 0;
    let pointerY = 0;

    const paint = () => {
      frame = 0;
      const bounds = hero.getBoundingClientRect();
      hero.style.setProperty('--signal-x', `${pointerX - bounds.left}px`);
      hero.style.setProperty('--signal-y', `${pointerY - bounds.top}px`);
    };
    const onMove = (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!active) {
        active = true;
        hero.classList.add('hero--pointer');
      }
      if (!frame) frame = window.requestAnimationFrame(paint);
    };
    const onLeave = () => {
      active = false;
      hero.classList.remove('hero--pointer');
    };

    hero.addEventListener('pointermove', onMove, { passive: true });
    hero.addEventListener('pointerleave', onLeave, { passive: true });
    return () => {
      hero.removeEventListener('pointermove', onMove);
      hero.removeEventListener('pointerleave', onLeave);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [heroRef]);
}

/**
 * The hero board powers on as an amber LED matrix once it is a quarter in view (owner-requested,
 * DESIGN.md §6). The dark matrix is painted before the first frame; the screenshot is hidden only
 * while the LEDs run, so without scripts or with reduced motion it is simply there.
 */
export function useBoardPowerOn(boardRef, canvasRef, imageRef, source) {
  useLayoutEffect(() => {
    const board = boardRef.current;
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!board || !canvas || !image || !motionAllowed()) return undefined;

    let started = false;
    let doneTimer = 0;
    let observer = null;
    let resizer = null;
    const leds = createLedBoard(canvas, image, source);

    // The screenshot resolves over the LEDs (CSS), then the canvas leaves the layout.
    const handOver = () => {
      board.classList.add('is-lit');
      doneTimer = window.setTimeout(() => board.classList.remove('is-powering', 'is-lit'), 700);
    };
    const start = () => {
      if (started) return;
      started = true;
      observer?.disconnect();
      resizer?.disconnect();
      try {
        leds.run(handOver);
      } catch {
        handOver();
      }
    };

    board.classList.add('is-powering');
    try {
      if (!leds.layout()) throw new Error('No room for the LED matrix');
    } catch {
      board.classList.remove('is-powering');
      return undefined;
    }

    if ('ResizeObserver' in window) {
      resizer = new ResizeObserver(() => {
        if (!started) leds.layout();
      });
      resizer.observe(board);
    }
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) start();
      }, { threshold: 0.25 });
      observer.observe(board);
    } else {
      start();
    }

    return () => {
      observer?.disconnect();
      resizer?.disconnect();
      leds.stop();
      window.clearTimeout(doneTimer);
      board.classList.remove('is-powering', 'is-lit');
    };
  }, [boardRef, canvasRef, imageRef, source]);
}

/**
 * Index of the section that crosses a thin band in the middle of the viewport. Drives the
 * header's service line and the current navigation link.
 */
export function useActiveSection(ids) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const nodes = ids.map((id) => document.getElementById(id)).filter(Boolean);
    const visible = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      });
      const index = ids.findIndex((id) => visible.has(id));
      if (index >= 0) setActive(index);
    }, { rootMargin: '-38% 0px -58% 0px' });
    nodes.forEach((node) => observer.observe(node));

    // The band never reaches the last section on a short final screen: the page bottom does.
    const onScroll = () => {
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) setActive(ids.length - 1);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [ids]);

  return active;
}

/** Becomes true the first time `ref` is at least `threshold` visible, and stays true. */
export function useInViewOnce(ref, threshold = 0.3, rootMargin = '0px') {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || inView) return undefined;
    if (!('IntersectionObserver' in window)) {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setInView(true);
      observer.disconnect();
    }, { threshold, rootMargin });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold, rootMargin, inView]);

  return inView;
}

/** Starts loading images before they are needed, so a flip never shows an empty half. */
export function usePreload(sources, when = true) {
  useEffect(() => {
    if (!when) return;
    sources.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      img.decode?.().catch(() => {});
    });
  }, [sources, when]);
}
