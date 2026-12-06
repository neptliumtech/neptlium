import type { ReactElement } from 'react';
import { NXN_MARK_PATH, NXN_VIEWBOX, NXN_WORDMARK_PATH, NXN_WORDMARK_VIEWBOX } from './brandGeometry';

export type NeptliumMarkTone = 'teal' | 'ink' | 'paper' | 'current';

export interface NeptliumMarkProps {
  readonly size?: number;
  readonly className?: string;
  readonly tone?: NeptliumMarkTone;
  readonly decorative?: boolean;
}

const toneColor: Record<NeptliumMarkTone, string> = {
  teal: 'var(--color-brand)',
  ink: 'var(--color-text-inverse)',
  paper: 'var(--color-text-primary)',
  current: 'currentColor',
};

/** The NXN Sovereign emblem. The single master also generates distribution assets. */
export function NeptliumMark({
  size = 22, className, tone = 'current', decorative = false,
}: NeptliumMarkProps): ReactElement {
  return (
    <svg viewBox={NXN_VIEWBOX} width={size} height={size} className={className}
      style={{ color: toneColor[tone], flexShrink: 0 }}
      role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : 'Neptlium'}
      aria-hidden={decorative || undefined} xmlns="http://www.w3.org/2000/svg">
      <path fill="currentColor" d={NXN_MARK_PATH} />
    </svg>
  );
}

/** Custom drawn letterforms, consistent at every product lockup. */
export function NeptliumWordmark({ width = 100, className, decorative = false }: {
  readonly width?: number; readonly className?: string; readonly decorative?: boolean;
}): ReactElement {
  return (
    <svg viewBox={NXN_WORDMARK_VIEWBOX} width={width} height={width * 20 / 114}
      className={className} style={{ flexShrink: 0, maxWidth: '100%' }}
      role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : 'Neptlium'}
      aria-hidden={decorative || undefined} xmlns="http://www.w3.org/2000/svg">
      <path d={NXN_WORDMARK_PATH} fill="currentColor" />
    </svg>
  );
}
