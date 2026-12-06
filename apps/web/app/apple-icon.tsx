import { ImageResponse } from 'next/og';
import { NXN_MARK_PATH, NXN_VIEWBOX, NXN_COLORS } from '@neptlium/ui';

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
          background: NXN_COLORS.obsidian,
          borderRadius: 36,
        }}
      >
        <svg width="112" height="112" viewBox={NXN_VIEWBOX} aria-hidden="true">
          <path fill={NXN_COLORS.platinum} d={NXN_MARK_PATH} />
        </svg>
      </div>
    ),
    size,
  );
}
