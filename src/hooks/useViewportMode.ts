import { useEffect, useState } from 'react';

export type ViewportMode = 'mobile' | 'tablet' | 'desktop';

function detectViewportMode(): ViewportMode {
  if (typeof window === 'undefined') return 'mobile';
  const width = window.innerWidth;
  if (width >= 1024) return 'desktop';
  if (width >= 768) return 'tablet';
  return 'mobile';
}

/**
 * Tracks responsive breakpoints cleanly without resetting parent app state
 * during window resizes or tablet orientation changes.
 *
 * - mobile:  < 768px  (unchanged mobile stack)
 * - tablet:  768-1023px (3-column layout, sidebar collapsed by default)
 * - desktop: >= 1024px (3-column layout, sidebar expanded by default)
 */
export function useViewportMode(): ViewportMode {
  const [mode, setMode] = useState<ViewportMode>(() => detectViewportMode());

  useEffect(() => {
    const mqDesktop = window.matchMedia('(min-width: 1024px)');
    const mqTablet = window.matchMedia('(min-width: 768px)');

    const sync = () => {
      if (mqDesktop.matches) {
        setMode('desktop');
      } else if (mqTablet.matches) {
        setMode('tablet');
      } else {
        setMode('mobile');
      }
    };

    sync();
    mqDesktop.addEventListener('change', sync);
    mqTablet.addEventListener('change', sync);
    return () => {
      mqDesktop.removeEventListener('change', sync);
      mqTablet.removeEventListener('change', sync);
    };
  }, []);

  return mode;
}
