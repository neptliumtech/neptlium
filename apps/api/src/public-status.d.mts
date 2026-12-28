export type PublicServiceState = 'operational' | 'degraded' | 'unknown';
export interface PublicServiceStatus {
  readonly id: string;
  readonly name: string;
  readonly status: PublicServiceState;
  readonly checked_at: string | null;
}
export interface PublicStatusSnapshot {
  readonly generated_at: string;
  readonly overall: PublicServiceState;
  readonly services: readonly PublicServiceStatus[];
}
export declare const PUBLIC_STATUS_SERVICES: readonly {
  readonly id: string;
  readonly name: string;
  readonly probeId: string | null;
}[];
export declare function buildPublicStatusSnapshot(
  snapshot: unknown,
  now?: () => Date,
): PublicStatusSnapshot;
