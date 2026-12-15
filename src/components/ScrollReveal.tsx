'use client';

import { useEffect, RefObject } from 'react';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Observes all `[data-reveal]` elements within `rootRef` and stamps
 * `data-visible="true"` once they enter the viewport.
 *
 * - Immediately reveals elements already in view on load/update.
 * - Immediately reveals all elements when `prefers-reduced-motion: reduce` is active.
 * - Re-runs when `deps` change (e.g. async table rows).
 */
export function useScrollReveal(
  rootRef: RefObject<HTMLElement | null>,
  deps: ReadonlyArray<unknown> = []
) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (nodes.length === 0) return;

    const revealAll = () => {
      for (const el of nodes) {
        el.setAttribute('data-visible', 'true');
      }
    };

    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      revealAll();
      return;
    }

    const vh = window.innerHeight || 900;
    const pending: HTMLElement[] = [];

    for (const el of nodes) {
      if (el.getAttribute('data-visible') === 'true') continue;
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96 && rect.bottom > 0) {
        el.setAttribute('data-visible', 'true');
      } else {
        pending.push(el);
      }
    }

    if (pending.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-visible', 'true');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -36px 0px',
      }
    );

    for (const el of pending) {
      observer.observe(el);
    }

    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootRef, ...deps]);
}
