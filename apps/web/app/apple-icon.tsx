import { ImageResponse } from 'next/og';
import { FLOW_MARK } from '@neptlium/ui';
import { isSovereignFlow } from '@/lib/brand-identity';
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
          background: isSovereignFlow ? KEYSTONE_COLORS.petroleum : KEYSTONE_COLORS.ink,
          borderRadius: isSovereignFlow ? 0 : 36,
        }}
      >
        {isSovereignFlow ? <svg width="128" height="128" viewBox="0 0 96 100" aria-hidden="true">{FLOW_MARK.map((part,i)=><path key={i} {...part}/>)}</svg> : <svg width="128" height="76" viewBox={KEYSTONE_VIEWBOX} aria-hidden="true">
          <path fill={KEYSTONE_COLORS.platinum} d={KEYSTONE_MARK_PATH} />
        </svg>}
      </div>
    ),
    size,
  );
}
