import type { Config } from './config.js';

export type DatabaseReadiness = 'not_configured' | 'ready' | 'degraded';
export type GovernedStorageReadiness = 'ready' | 'not_ready';

export interface ApiReadiness {
  readonly database: DatabaseReadiness;
  readonly governed_financial_storage: GovernedStorageReadiness;
}

export interface ApiReadinessSources {
  readonly config: Pick<Config, 'databaseConfigured'>;
  readonly repository: { ready(): boolean | Promise<boolean> };
  readonly financialRepository: { ready(): Promise<boolean> };
}

/**
 * Storage readiness reported by `GET /v1/health`. This is the single source of
 * truth for the API's own readiness; the admin overview reuses it rather than
 * re-deriving database or governed-storage state.
 */
export async function readApiReadiness(sources: ApiReadinessSources): Promise<ApiReadiness> {
  const repositoryReady = await sources.repository.ready();
  const governedFinancialStorageReady = await sources.financialRepository.ready();
  return {
    database: !sources.config.databaseConfigured
      ? 'not_configured'
      : repositoryReady
        ? 'ready'
        : 'degraded',
    governed_financial_storage: governedFinancialStorageReady ? 'ready' : 'not_ready',
  };
}
