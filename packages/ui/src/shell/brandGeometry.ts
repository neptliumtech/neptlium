/**
 * NXN Sovereign identity — one geometric master.
 * Traced from the project owner's approved silhouette (1000030759.png).
 * Preserve the stepped shoulders, narrow upper slit and asymmetric lower notch.
 * This is the abstract NXN emblem, not a conventional font glyph.
 */
export const NXN_VIEWBOX = '0 0 40 40';
type Point = readonly [number, number];

export const NXN_OUTLINE = [
  [3, 28.5], [7.0263, 20.7829], [5.2368, 19.3289],
  [10.9408, 11.4553], [11.6118, 12.0368], [15.4145, 4.6776],
  [25.7039, 10.1355], [20.8947, 19.6645], [21.5658, 20.1118],
  [29.0592, 5.7961], [37, 10.2697], [28.7237, 26.1066],
  [30.2447, 27.4263], [24.6526, 35.3224], [20.1789, 31.6539],
  [16.6447, 29.775], [16.8461, 28.8355], [16.2197, 28.4776],
  [13.2447, 34.2711],
] as const satisfies readonly Point[];
export const NXN_MARK_PATH = NXN_OUTLINE.map(
  ([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`,
).join('') + 'Z';

/** Flat corporate tones; UI text and financial-state tokens remain separate. */
export const NXN_COLORS = {
  obsidian: '#18191C',
  platinum: '#C4C8CE',
  teal: '#69543C', // Legacy export key; contrast-safe Titanium bronze.,
  white: '#FFFFFF',
  ion: '#D8BFA0',
} as const;

/**
 * Custom uppercase wordmark — solid, optically balanced institutional capitals.
 * Filled outlines (not stroked text) maintain weight at compact interface sizes.
 * Shared 15.4-unit cap height, controlled counters, optical U overshoot,
 * and individual letter spacing. The P counter winds opposite its outer contour.
 */
export const NXN_WORDMARK_VIEWBOX = '0 0 114 20';
export const NXN_WORDMARK_PATH = [
  // N
  'M1.5 17.7V2.3H4.2L11.6 13.1V2.3H14.3V17.7H11.6L4.2 6.9V17.7Z',
  // E
  'M18.1 2.3H29.3V4.95H20.85V8.6H28.15V11.2H20.85V15.05H29.3V17.7H18.1Z',
  // P
  'M33.1 17.7V2.3H40.15Q45.35 2.3 45.35 7.05Q45.35 11.8 40.15 11.8H35.85V17.7ZM35.85 4.95V9.15H40.05Q42.55 9.15 42.55 7.05Q42.55 4.95 40.05 4.95Z',
  // T
  'M48.1 2.3H61V4.95H55.9V17.7H53.15V4.95H48.1Z',
  // L
  'M64.35 2.3H67.1V15.05H75.3V17.7H64.35Z',
  // I
  'M79.1 2.3H81.95V17.7H79.1Z',
  // U
  'M85.75 2.3H88.5V11.85Q88.5 15.25 91.75 15.25Q95 15.25 95 11.85V2.3H97.75V11.9Q97.75 17.9 91.75 17.9Q85.75 17.9 85.75 11.9Z',
  // M
  'M101 17.7V2.3H103.65L106.75 9.8L109.85 2.3H112.5V17.7H109.85V8L106.75 15.2L103.65 8V17.7Z',
].join(' ');

/** Directional axes derived from the approved silhouette's landmark pairs. */
const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const railAxes = [
  [midpoint(NXN_OUTLINE[0], NXN_OUTLINE[18]), midpoint(NXN_OUTLINE[5], NXN_OUTLINE[6])],
  [midpoint(NXN_OUTLINE[12], NXN_OUTLINE[13]), midpoint(NXN_OUTLINE[2], NXN_OUTLINE[3])],
  [midpoint(NXN_OUTLINE[13], NXN_OUTLINE[15]), midpoint(NXN_OUTLINE[9], NXN_OUTLINE[10])],
] as const;
const railPoint = ([x, y]: Point): Point => [
  Number((x * 1.6).toFixed(3)), Number((y * 1.6).toFixed(3)),
];

/** Shared 64-unit operational diagram coordinate space. */
export const NXN_RAIL_LINES = railAxes.map(([a, b]) => [railPoint(a), railPoint(b)] as const);
