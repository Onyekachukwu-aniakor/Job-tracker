import { useEffect, useState, useSyncExternalStore } from 'react';

/** Value that only updates after `delay` ms without changes (search boxes). */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** Live CSS media query match, e.g. useMediaQuery('(min-width: 1280px)'). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Tailwind `xl` breakpoint: wide enough for list + side panel layouts. */
export const useIsWide = () => useMediaQuery('(min-width: 1280px)');
