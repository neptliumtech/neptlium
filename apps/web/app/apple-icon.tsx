import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#101214',
          borderRadius: 36,
        }}
      >
        <svg width="112" height="112" viewBox="0 0 40 40" aria-hidden="true">
          <path fill="#EEF0F3" d="M5 28L16 7L25 12L14 33Z M17 29L28 8L35 12L24 33Z M12 13L29 27L24 34L7 20Z" />
        </svg>
      </div>
    ),
    size,
  );
}
