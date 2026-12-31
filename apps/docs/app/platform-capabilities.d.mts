export type CapabilityState = 'available' | 'beta' | 'planned' | 'unavailable' | 'unknown';

export interface PublicCapability {
  readonly id: string;
  readonly name: string;
  readonly state: CapabilityState;
  readonly boundary: string;
  readonly evidence: string | null;
}

export interface CapabilitySnapshot {
  readonly available: boolean;
  readonly contractVersion: string | null;
  readonly capabilities: readonly PublicCapability[];
}

export declare function unavailableCapabilitySnapshot(): CapabilitySnapshot;
export declare function normalizePlatformCapabilities(payload: unknown): CapabilitySnapshot;
export declare function loadPlatformCapabilities(request?: typeof fetch): Promise<CapabilitySnapshot>;
