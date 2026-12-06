import { ImageResponse } from 'next/og';
import { NXN_MARK_PATH, NXN_VIEWBOX, NXN_COLORS, NXN_WORDMARK_PATH, NXN_WORDMARK_VIEWBOX } from '@neptlium/ui';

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
          background: NXN_COLORS.obsidian,
          color: NXN_COLORS.white,
          padding: '72px 80px',
          fontFamily: 'Arial, Helvetica, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <svg width="52" height="52" viewBox={NXN_VIEWBOX} aria-hidden="true">
            <path fill={NXN_COLORS.platinum} d={NXN_MARK_PATH} />
          </svg>
          <svg width="205" height="36" viewBox={NXN_WORDMARK_VIEWBOX} aria-hidden="true">
            <path d={NXN_WORDMARK_PATH} fill={NXN_COLORS.white} />
          </svg>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900 }}>
          <div style={{ fontSize: 76, lineHeight: 0.98, letterSpacing: '-0.055em', fontWeight: 600 }}>
            A clearer way forward in finance.
          </div>
          <div style={{ width: 170, height: 1, background: NXN_COLORS.platinum }} />
          <div style={{ fontSize: 28, lineHeight: 1.35, color: 'rgba(245,243,238,.68)' }}>
            Financial technology for investing and business finances.
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 22, color: 'rgba(245,243,238,.56)' }}>
          <span>Capital, intelligently managed.</span>
          <span>neptlium.com</span>
        </div>
      </div>
    ),
    size,
  );
}
