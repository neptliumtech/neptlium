import type { ReactElement } from 'react';
import { FLOW_MARK, FLOW_WORDMARK } from './sovereignFlowGeometry';
import { NXN_MARK_PATH, NXN_VIEWBOX, NXN_WORDMARK_PATH, NXN_WORDMARK_VIEWBOX } from './brandGeometry';

import { KEYSTONE_MARK_PATH, KEYSTONE_VIEWBOX, KEYSTONE_WORDMARK_PATH, KEYSTONE_WORDMARK_VIEWBOX } from './keystoneGeometry';

export type NeptliumIdentity = 'nxn' | 'keystone-candidate' | 'sovereign-flow-candidate';

export type NeptliumMarkTone = 'teal' | 'ink' | 'paper' | 'current';

export interface NeptliumMarkProps {
  readonly identity?: NeptliumIdentity;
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
  size = 22, className, tone = 'current', decorative = false, identity = 'nxn',
}: NeptliumMarkProps): ReactElement {
  return (
    <svg viewBox={identity === 'sovereign-flow-candidate' ? '0 0 96 100' : identity === 'keystone-candidate' ? KEYSTONE_VIEWBOX : NXN_VIEWBOX} width={size} height={size} className={className}
      style={{ color: toneColor[tone], flexShrink: 0 }}
      role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : 'Neptlium'}
      aria-hidden={decorative || undefined} xmlns="http://www.w3.org/2000/svg">
      {identity === 'sovereign-flow-candidate' ? FLOW_MARK.map((part, i) => <path key={i} fill={tone === 'paper' && i === 0 ? '#152B32' : part.fill} d={part.d} />) : <path fill="currentColor" d={identity === 'keystone-candidate' ? KEYSTONE_MARK_PATH : NXN_MARK_PATH} />}
    </svg>
  );
}

/** Custom drawn letterforms, consistent at every product lockup. */
export function NeptliumWordmark({ width = 100, className, decorative = false, identity = 'nxn' }: {
  readonly identity?: NeptliumIdentity;
  readonly width?: number; readonly className?: string; readonly decorative?: boolean;
}): ReactElement {
  return (
    <svg viewBox={identity === 'sovereign-flow-candidate' ? '0 0 236 33' : identity === 'keystone-candidate' ? KEYSTONE_WORDMARK_VIEWBOX : NXN_WORDMARK_VIEWBOX} width={width} height={width * (identity === 'sovereign-flow-candidate' ? 33 / 236 : identity === 'keystone-candidate' ? 16 / 170 : 20 / 114)}
      className={className} style={{ flexShrink: 0, maxWidth: '100%' }}
      role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : 'Neptlium'}
      aria-hidden={decorative || undefined} xmlns="http://www.w3.org/2000/svg">
      {identity === 'sovereign-flow-candidate' ? (
        <g fill="currentColor" fillRule="evenodd">{FLOW_WORDMARK.map((letter, i) => <path key={i} {...letter} />)}</g>
      ) : identity === 'keystone-candidate' ? (
        <path d={KEYSTONE_WORDMARK_PATH} fillRule="evenodd" fill="currentColor" />
      ) : (
        <path d={NXN_WORDMARK_PATH} fill="currentColor" />
      )}
    </svg>
  );
}
