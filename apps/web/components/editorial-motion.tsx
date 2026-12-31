'use client';
import { useEffect } from 'react';

/** Decorative, progressive enhancement: never hides content or intercepts scrolling. */
export function EditorialMotion() {
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scenes = Array.from(document.querySelectorAll<HTMLElement>('[data-editorial-scene]'));
    let observer: IntersectionObserver | undefined;
    const sync = () => {
      observer?.disconnect();
      if (preference.matches || !('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.editorialEntered = 'true';
          observer?.unobserve(entry.target);
        }
      }, { threshold: 0.1 });
      for (const scene of scenes) if (!scene.dataset.editorialEntered) observer.observe(scene);
    };
    sync();
    preference.addEventListener('change', sync);
    return () => { observer?.disconnect(); preference.removeEventListener('change', sync); };
  }, []);
  return null;
}
