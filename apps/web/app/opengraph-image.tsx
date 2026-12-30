import { ImageResponse } from 'next/og';
import { FLOW_MARK, FLOW_WORDMARK } from '@neptlium/ui';
import { isSovereignFlow } from '@/lib/brand-identity';
import { KEYSTONE_MARK_PATH, KEYSTONE_VIEWBOX, KEYSTONE_COLORS, KEYSTONE_WORDMARK_PATH, KEYSTONE_WORDMARK_VIEWBOX } from '@neptlium/ui';

export const alt = 'Neptlium — Financial technology for a clearer way forward';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: KEYSTONE_COLORS.ink,
          color: KEYSTONE_COLORS.white,
          padding: '72px 80px',
          fontFamily: 'Arial, Helvetica, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          {isSovereignFlow ? <svg width="48" height="50" viewBox="0 0 96 100" aria-hidden="true">{FLOW_MARK.map((part,i)=><path key={i} {...part}/>)}</svg> : <svg width="64" height="38" viewBox={KEYSTONE_VIEWBOX} aria-hidden="true">
            <path fill={KEYSTONE_COLORS.platinum} d={KEYSTONE_MARK_PATH} />
          </svg>}
          {isSovereignFlow ? <svg width="205" height="44" viewBox="0 0 200 42" aria-hidden="true"><g fill={KEYSTONE_COLORS.white} fillRule="evenodd">{FLOW_WORDMARK.map((part,i)=><path key={i} {...part}/>)}</g></svg> : <svg width="205" height="20" viewBox={KEYSTONE_WORDMARK_VIEWBOX} aria-hidden="true">
            <path fillRule="evenodd" d={KEYSTONE_WORDMARK_PATH} fill={KEYSTONE_COLORS.white} />
          </svg>}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900 }}>
          <div style={{ fontSize: 76, lineHeight: 0.98, letterSpacing: '-0.055em', fontWeight: 600 }}>
            A clearer way forward in finance.
          </div>
          <div style={{ width: 170, height: 1, background: KEYSTONE_COLORS.platinum }} />
          <div style={{ fontSize: 28, lineHeight: 1.35, color: KEYSTONE_COLORS.platinum }}>
            Financial technology for investing and business finances.
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 22, color: KEYSTONE_COLORS.platinum }}>
          <span>Capital, intelligently managed.</span>
          <span>neptlium.com</span>
        </div>
      </div>
    ),
    size,
  );
}
