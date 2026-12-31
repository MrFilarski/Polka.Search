'use client';
import { useEffect, useRef } from 'react';
import { THEME_EVENT } from '@/lib/theme-dom';
import { DARK, THEMES } from '@/lib/themes';

interface Dot {
  bx: number; by: number; x: number; y: number; vx: number; vy: number;
  r: number; ring: number; color: string | null;
}
const REPEL = 140;

// Wzór w kropki wybranego motywu, ten sam co w telefonie. Kropki uciekają przed kursorem.
export default function PolkaDotBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const root = document.documentElement;
    let dots: Dot[] = [];
    let tint = '';
    let mouse: { x: number; y: number } | null = null;
    let raf = 0;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of dots) {
        const moved = Math.min(Math.hypot(d.x - d.bx, d.y - d.by) / 25, 1);
        ctx.globalAlpha = (d.color ? 0.18 : 0.09) + moved * 0.35;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r + moved * 2, 0, Math.PI * 2);
        if (d.ring) { ctx.lineWidth = d.ring; ctx.strokeStyle = d.color ?? tint; ctx.stroke(); }
        else { ctx.fillStyle = d.color ?? tint; ctx.fill(); }
      }
    };

    // Pętla działa tylko, gdy coś się rusza, żeby nie zużywać baterii
    const tick = () => {
      raf = 0;
      let moving = false;
      for (const d of dots) {
        if (mouse) {
          const dx = d.x - mouse.x, dy = d.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < REPEL && dist > 0) {
            const force = ((REPEL - dist) / REPEL) ** 2 * 10;
            d.vx += (dx / dist) * force;
            d.vy += (dy / dist) * force;
          }
        }
        d.vx = (d.vx + (d.bx - d.x) * 0.06) * 0.82;
        d.vy = (d.vy + (d.by - d.y) * 0.06) * 0.82;
        d.x += d.vx;
        d.y += d.vy;
        if (Math.abs(d.vx) + Math.abs(d.vy) > 0.02) moving = true;
      }
      draw();
      if (moving) wake();
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const build = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const theme = THEMES.find(t => t.id === root.dataset.theme) ?? THEMES[0];
      const { width, height, dots: pattern } = theme.pattern;
      const manyColors = (theme.colors?.dots.length ?? 1) > 1;
      // Najdrobniejszy wzór to na dużym ekranie dziesiątki tysięcy kropek
      const scale = width < 30 ? 2 : 1;
      tint = (theme.colors ?? DARK).dots[0];
      dots = [];
      for (let oy = 0; oy < canvas.height; oy += height * scale) {
        for (let ox = 0; ox < canvas.width; ox += width * scale) {
          for (const [x, y, r, color, ring = 0] of pattern) {
            const bx = ox + x * scale, by = oy + y * scale;
            dots.push({ bx, by, x: bx, y: by, vx: 0, vy: 0, r: r * scale, ring, color: manyColors ? color : null });
          }
        }
      }
      draw();
    };

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches) return;
      mouse = { x: e.clientX, y: e.clientY };
      wake();
    };
    const onLeave = () => { mouse = null; wake(); };

    build();
    window.addEventListener('resize', build);
    window.addEventListener(THEME_EVENT, build);
    window.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', build);
      window.removeEventListener(THEME_EVENT, build);
      window.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none' }} />;
}
