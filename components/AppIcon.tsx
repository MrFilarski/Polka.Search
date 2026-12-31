import { APP_ICONS } from '@/lib/app-icons';

export default function AppIcon({ id }: { id: keyof typeof APP_ICONS }) {
  const { shape, dots, core } = APP_ICONS[id];
  return (
    <svg className="app-icon" viewBox="6 6 52 52" aria-hidden="true">
      <path className="app-icon-shape" d={shape} />
      <path className="app-icon-dots" d={dots} />
      {core && <path className="app-icon-shape" d={core} />}
    </svg>
  );
}
