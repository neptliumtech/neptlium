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
export declare function normalizePublicStatus(payload: unknown): PublicStatusSnapshot | null;
export declare function resolvePublicStatusEndpoint(
  env?: Readonly<Record<string, string | undefined>>,
): string | null;
export declare function loadPublicStatus(
  request?: typeof fetch,
  endpoint?: string | null,
): Promise<PublicStatusSnapshot | null>;
