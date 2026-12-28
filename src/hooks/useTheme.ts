import { useEffect, useState } from 'react';
import type { AppearanceMode } from '../types/notula';

export function useTheme(appearance: AppearanceMode): 'light' | 'dark' {
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    setSystemDark(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  const resolved: 'light' | 'dark' =
    appearance === 'Dark' ? 'dark' : appearance === 'Light' ? 'light' : systemDark ? 'dark' : 'light';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolved);
    const meta = document.getElementById('meta-theme-color');
    if (meta) {
      meta.setAttribute('content', resolved === 'dark' ? '#0a0b0e' : '#f5f5f5');
    }
  }, [resolved]);

  return resolved;
}
