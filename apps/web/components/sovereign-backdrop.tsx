import { NXN_MARK_PATH, NXN_OUTLINE } from '@neptlium/ui';
import styles from './sovereign-backdrop.module.css';

// Extrude the approved outline toward the lower right. Only exposed edges
// become side faces; the front remains the unmodified canonical silhouette.
const depth = [3.2, 2.6] as const;
const signedArea = NXN_OUTLINE.reduce((sum, [x, y], index) => {
  const [nx, ny] = NXN_OUTLINE[(index + 1) % NXN_OUTLINE.length]!;
  return sum + x * ny - nx * y;
}, 0);
const facets = NXN_OUTLINE.flatMap(([x, y], index) => {
  const [nx, ny] = NXN_OUTLINE[(index + 1) % NXN_OUTLINE.length]!;
  const dx = nx - x;
  const dy = ny - y;
  const exposure = Math.sign(signedArea) * (dy * depth[0] - dx * depth[1]);
  if (exposure <= 0) return [];
  return [{
    index,
    points: [[x, y], [nx, ny], [nx + depth[0], ny + depth[1]], [x + depth[0], y + depth[1]]]
      .map((point) => point.join(',')).join(' '),
    fill: Math.abs(dx) > Math.abs(dy) ? 'var(--nxn-plane-accent)' : 'var(--nxn-plane-raised)',
  }];
});

/** Original static architectural relief derived from the exact NXN emblem. */
export function SovereignBackdrop() {
  return (
    <div className={styles.field} data-nxn-backdrop aria-hidden="true">
      <svg className={styles.art} viewBox="0 0 720 680" fill="none" xmlns="http://www.w3.org/2000/svg"
        focusable="false">
        <defs>
          <linearGradient id="nxn-relief-face" x1="4" y1="2" x2="34" y2="37" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--nxn-plane-edge)" />
            <stop offset=".38" stopColor="var(--nxn-plane-metal)" />
            <stop offset="1" stopColor="var(--nxn-plane-raised)" />
          </linearGradient>
          <linearGradient id="nxn-relief-side" x1="12" y1="5" x2="38" y2="39" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--nxn-plane-raised)" />
            <stop offset="1" stopColor="var(--nxn-plane-shadow)" />
          </linearGradient>
        </defs>
        <g transform="translate(18 -14) scale(18)">
          <path d={NXN_MARK_PATH} transform={`translate(${depth.join(' ')})`} fill="var(--nxn-plane-shadow)" />
          {facets.map(({ index, points, fill }) => (
            <g key={index}>
              <polygon points={points} fill={fill} />
              <polygon points={points} fill="url(#nxn-relief-side)" opacity=".38" />
            </g>
          ))}
          <path d={NXN_MARK_PATH} fill="url(#nxn-relief-face)" stroke="var(--nxn-plane-edge)" strokeWidth=".055" strokeLinejoin="bevel" />
        </g>
      </svg>
    </div>
  );
}
