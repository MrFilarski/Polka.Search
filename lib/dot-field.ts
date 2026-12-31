import { DARK, THEMES } from './themes';

// Jak kropki danego motywu reagują na palec i kursor
interface Feel {
  reach: number;   // zasięg w px
  push: number;    // siła odpychania
  spring: number;  // jak szybko wracają
  damping: number; // im bliżej 1, tym dłużej się kołyszą
  swirl: number;   // 0 = prosto od palca, więcej = wirują wokół niego
  grow: number;    // o jaką część promienia rosną w ruchu
}
const FEELS: Record<string, Feel> = {
  classic:  { reach: 140, push: 10, spring: 0.06,  damping: 0.82, swirl: 0,   grow: 0.5 },
  poppy:    { reach: 110, push: 14, spring: 0.1,   damping: 0.8,  swirl: 0,   grow: 0.6 },
  peas:     { reach: 190, push: 7,  spring: 0.05,  damping: 0.92, swirl: 0,   grow: 0.25 },
  ladybird: { reach: 170, push: 9,  spring: 0.012, damping: 0.88, swirl: 0,   grow: 0 },
  confetti: { reach: 160, push: 12, spring: 0.04,  damping: 0.9,  swirl: 0.6, grow: 0.4 },
  rings:    { reach: 170, push: 4,  spring: 0.05,  damping: 0.88, swirl: 0,   grow: 0.8 },
  gold:     { reach: 180, push: 6,  spring: 0.05,  damping: 0.86, swirl: 1.3, grow: 0.7 },
};

interface Dot {
  bx: number; by: number; x: number; y: number; vx: number; vy: number;
  r: number; ring: number; color: string; alpha: number;
}
interface Point { x: number; y: number }
interface Wave extends Point { age: number }

const STEP_MS = 1000 / 60;
const WAVE_STEPS = 45;
const WAVE_SPEED = 9;
const WAVE_WIDTH = 36;

export interface DotField { build(): void; touch(points: Point[]): void; wave(at: Point): void; stop(): void }

// Rysuje wzór motywu na canvasie i porusza kropkami. Punkty są we współrzędnych okna.
// `brand`: pełne kolory na pasku i nagłówku, w przeciwnym razie delikatne tło strony.
export function dotField(canvas: HTMLCanvasElement, brand: boolean): DotField {
  const ctx = canvas.getContext('2d')!;
  let dots: Dot[] = [];
  let feel = FEELS.classic;
  let points: Point[] = [];
  let waves: Wave[] = [];
  let width = 0, height = 0, raf = 0, last = 0;

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    for (const d of dots) {
      const moved = Math.min(Math.hypot(d.x - d.bx, d.y - d.by) / 25, 1);
      const r = d.r * (1 + moved * feel.grow);
      ctx.globalAlpha = Math.min(1, d.alpha + moved * 0.35);
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      if (d.ring) { ctx.lineWidth = d.ring; ctx.strokeStyle = d.color; ctx.stroke(); }
      else { ctx.fillStyle = d.color; ctx.fill(); }
    }
  };

  const push = (d: Dot, dx: number, dy: number, dist: number, force: number) => {
    const ux = dx / dist, uy = dy / dist;
    d.vx += (ux - uy * feel.swirl) * force;
    d.vy += (uy + ux * feel.swirl) * force;
  };

  const step = (near: Point[], rings: Wave[]) => {
    let moving = false;
    for (const d of dots) {
      for (const p of near) {
        const dx = d.x - p.x, dy = d.y - p.y;
        if (Math.abs(dx) > feel.reach || Math.abs(dy) > feel.reach) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < feel.reach) push(d, dx, dy, dist, ((feel.reach - dist) / feel.reach) ** 2 * feel.push);
      }
      for (const w of rings) {
        const dx = d.bx - w.x, dy = d.by - w.y;
        const dist = Math.hypot(dx, dy);
        const off = Math.abs(dist - w.age * WAVE_SPEED);
        if (dist > 0 && off < WAVE_WIDTH) push(d, dx, dy, dist, (1 - off / WAVE_WIDTH) * (1 - w.age / WAVE_STEPS) * feel.push * 0.18);
      }
      d.vx = (d.vx + (d.bx - d.x) * feel.spring) * feel.damping;
      d.vy = (d.vy + (d.by - d.y) * feel.spring) * feel.damping;
      d.x += d.vx;
      d.y += d.vy;
      if (Math.abs(d.vx) + Math.abs(d.vy) > 0.02) moving = true;
    }
    return moving;
  };

  const tick = (now: number) => {
    // Stałe tempo także na ekranach 90 i 120 Hz; po przerwie nie nadrabiamy zaległości
    const steps = Math.min(3, Math.floor((now - last) / STEP_MS));
    if (!steps) { raf = requestAnimationFrame(tick); return; }
    last = steps === 3 ? now : last + steps * STEP_MS;
    const box = canvas.getBoundingClientRect();
    const local = <T extends Point>(p: T) => ({ ...p, x: p.x - box.left, y: p.y - box.top });
    const near = points.map(local);
    let moving = false;
    for (let i = 0; i < steps; i++) {
      moving = step(near, waves.map(local)) || waves.length > 0;
      waves = waves.map(w => ({ ...w, age: w.age + 1 })).filter(w => w.age < WAVE_STEPS);
    }
    draw();
    // Pętla działa tylko, gdy coś się rusza, żeby nie zużywać baterii
    raf = moving ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { if (!raf) { last = performance.now() - STEP_MS; raf = requestAnimationFrame(tick); } };

  return {
    build() {
      width = canvas.clientWidth; height = canvas.clientHeight;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * density; canvas.height = height * density;
      ctx.scale(density, density);
      const theme = THEMES.find(t => t.id === document.documentElement.dataset.theme) ?? THEMES[0];
      feel = FEELS[theme.id];
      const { width: w, height: h, dots: pattern } = theme.pattern;
      const colors = (theme.colors ?? DARK).dots;
      const own = brand || colors.length > 1;
      const alpha = brand ? 1 : colors.length > 1 ? 0.18 : 0.09;
      // Najdrobniejszy wzór to na dużym ekranie dziesiątki tysięcy kropek
      const scale = !brand && w < 30 ? 2 : 1;
      dots = [];
      for (let oy = 0; oy < height; oy += h * scale) {
        for (let ox = 0; ox < width; ox += w * scale) {
          for (const [x, y, r, color, ring = 0] of pattern) {
            const bx = ox + x * scale, by = oy + y * scale;
            dots.push({ bx, by, x: bx, y: by, vx: 0, vy: 0, r: r * scale, ring, alpha, color: own ? color : colors[0] });
          }
        }
      }
      draw();
    },
    touch(next) { points = next; wake(); },
    wave(at) { waves.push({ ...at, age: 0 }); wake(); },
    stop() { cancelAnimationFrame(raf); },
  };
}
