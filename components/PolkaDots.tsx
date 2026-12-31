'use client';
import { useEffect, useRef } from 'react';
import { dotField } from '@/lib/dot-field';
import { THEME_EVENT } from '@/lib/theme-dom';

// Kropki motywu, które uciekają przed palcem i kursorem. Bez `brand` to tło całej strony,
// z `brand` tło elementu, w którym leżą (pasek aplikacji, duży nagłówek).
export default function PolkaDots({ brand = false }: { brand?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const field = dotField(canvas, brand);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const move = (points: { x: number; y: number }[]) => { if (!still.matches) field.touch(points); };

    const onMouse = (e: PointerEvent) => { if (e.pointerType === 'mouse') move([{ x: e.clientX, y: e.clientY }]); };
    // Zdarzenia dotyku, bo pointermove urywa się, gdy przeglądarka zaczyna przewijać stronę
    const onTouch = (e: TouchEvent) => move([...e.touches].map(t => ({ x: t.clientX, y: t.clientY })));
    const onLeave = () => field.touch([]);
    const onDown = (e: PointerEvent) => { if (!still.matches) field.wave({ x: e.clientX, y: e.clientY }); };
    const onTheme = () => {
      field.build();
      if (!still.matches) field.wave({ x: window.innerWidth / 2, y: 0 });
    };

    const resize = new ResizeObserver(() => field.build());
    resize.observe(canvas);
    const quiet = { passive: true };
    window.addEventListener(THEME_EVENT, onTheme);
    window.addEventListener('pointermove', onMouse, quiet);
    window.addEventListener('pointerdown', onDown, quiet);
    window.addEventListener('touchstart', onTouch, quiet);
    window.addEventListener('touchmove', onTouch, quiet);
    window.addEventListener('touchend', onTouch, quiet);
    window.addEventListener('touchcancel', onTouch, quiet);
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      field.stop();
      resize.disconnect();
      window.removeEventListener(THEME_EVENT, onTheme);
      window.removeEventListener('pointermove', onMouse);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchmove', onTouch);
      window.removeEventListener('touchend', onTouch);
      window.removeEventListener('touchcancel', onTouch);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [brand]);

  return <canvas ref={ref} aria-hidden="true" className={brand ? 'dots-brand' : 'dots-page'} />;
}
