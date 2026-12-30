import { ImageResponse } from 'next/og';
import { KEYSTONE_MARK_PATH, KEYSTONE_VIEWBOX, KEYSTONE_COLORS } from '@neptlium/ui';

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
          background: KEYSTONE_COLORS.ink,
          borderRadius: 36,
        }}
      >
        <svg width="128" height="76" viewBox={KEYSTONE_VIEWBOX} aria-hidden="true">
          <path fill={KEYSTONE_COLORS.platinum} d={KEYSTONE_MARK_PATH} />
        </svg>
      </div>
    ),
    size,
  );
}
