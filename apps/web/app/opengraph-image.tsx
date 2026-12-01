import { ImageResponse } from 'next/og';

export const alt = 'Neptlium — Capital Operating Platform';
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
          background: '#101214',
          color: '#F5F3EE',
          padding: '72px 80px',
          fontFamily: 'Arial, Helvetica, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.04em' }}>Neptlium</div>
          <svg width="52" height="52" viewBox="0 0 40 40" aria-hidden="true">
            <path fill="#70C9B9" d="M5 28L16 7L25 12L14 33Z M17 29L28 8L35 12L24 33Z M12 13L29 27L24 34L7 20Z" />
          </svg>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900 }}>
          <div style={{ fontSize: 76, lineHeight: 0.98, letterSpacing: '-0.055em', fontWeight: 600 }}>
            The operating system for capital.
          </div>
          <div style={{ width: 170, height: 1, background: '#20AFA3' }} />
          <div style={{ fontSize: 28, lineHeight: 1.35, color: 'rgba(245,243,238,.68)' }}>
            See, coordinate and govern capital across treasury, allocation and portfolio context.
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 22, color: 'rgba(245,243,238,.56)' }}>
          <span>Capital context, put into operation.</span>
          <span>neptlium.com</span>
        </div>
      </div>
    ),
    size,
  );
}
