import { randomUUID } from 'node:crypto';
import type { Config } from './config.js';
import { ApiError } from './errors.js';
import { createPrincipalAuthenticator, type AuthenticatorAssuranceLevel } from './authentication.js';
import { SupabaseIdentityPrincipalResolver } from './identity-principal.js';
import {
  DisabledAdminRepository,
  SupabaseAdminRepository,
  type AdminRepository,
} from './admin-repository.js';
import { handleAdminRoute } from './admin-routes.js';
import { MemoryRateLimiter, SupabaseRateLimiter, type RateLimiter } from './security.js';
import { readApiReadiness } from './api-health.js';
import { SupabaseRepository } from './supabase-repository.js';
import { SupabaseFinancialRepository } from './financial-repository.js';
import { createProductHealthMonitor, type ProductHealthReader } from './product-health.js';
import {
  DisabledTreasuryDestinationRepository,
  SupabaseTreasuryDestinationRepository,
  type TreasuryDestinationRepository,
} from './treasury-destination-repository.js';

export interface AdminHttpInput {
  method: string;
  url: string;
  headers: Record<string, string>;
  payload?: string;
  clientAddress: string;
}
export interface AdminHttpResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}
const repositories = new WeakMap<Config, AdminRepository>();
const rateLimiters = new WeakMap<Config, RateLimiter>();
const treasuryRepositories = new WeakMap<Config, TreasuryDestinationRepository>();
const identityResolvers = new WeakMap<Config, SupabaseIdentityPrincipalResolver>();

function treasuryRepositoryFor(config: Config): TreasuryDestinationRepository {
  const existing = treasuryRepositories.get(config);
  if (existing) return existing;
  const repository =
    config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY
      ? new SupabaseTreasuryDestinationRepository(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
      : new DisabledTreasuryDestinationRepository();
  treasuryRepositories.set(config, repository);
  return repository;
}

function repositoryFor(config: Config): AdminRepository {
  const existing = repositories.get(config);
  if (existing) return existing;
  const repository =
    config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY
      ? new SupabaseAdminRepository(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
      : new DisabledAdminRepository();
  repositories.set(config, repository);
  return repository;
}

// Module-level so the TTL cache survives across requests: the serverless entry
// point loads a fresh Config object per request, so a Config-keyed cache would
// never be reused. Rebuilt only if the effective target configuration changes.
let productHealthMonitor: { key: string; reader: ProductHealthReader } | undefined;

function productHealthFor(config: Config): ProductHealthReader {
  const key = JSON.stringify([config.PRODUCT_HEALTH_TARGETS, config.SUPABASE_URL ?? null, config.databaseConfigured]);
  if (productHealthMonitor?.key === key) return productHealthMonitor.reader;
  const url = config.SUPABASE_URL;
  const serverKey = config.SUPABASE_SERVICE_ROLE_KEY;
  const unavailableStorage = { ready: async () => false };
  const reader = createProductHealthMonitor({
    targets: config.PRODUCT_HEALTH_TARGETS,
    // Same readiness logic as GET /v1/health, against the same durable storage the API uses.
    readiness: () =>
      readApiReadiness({
        config,
        repository: url && serverKey ? new SupabaseRepository(url, serverKey) : unavailableStorage,
        financialRepository: url && serverKey ? new SupabaseFinancialRepository(url, serverKey) : unavailableStorage,
      }),
  });
  productHealthMonitor = { key, reader };
  return reader;
}

function rateLimiterFor(config: Config): RateLimiter {
  const existing = rateLimiters.get(config);
  if (existing) return existing;
  const limiter =
    config.NODE_ENV === 'production'
      ? config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY
        ? new SupabaseRateLimiter(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
        : undefined
      : new MemoryRateLimiter();
  if (!limiter)
    throw new ApiError(503, 'rate_limit_unavailable', 'Request rate limiting is unavailable');
  rateLimiters.set(config, limiter);
  return limiter;
}

function identityResolverFor(config: Config): SupabaseIdentityPrincipalResolver {
  const existing = identityResolvers.get(config);
  if (existing) return existing;
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY)
    throw new ApiError(503, 'identity_storage_unavailable', 'Identity mapping is unavailable');
  const resolver = new SupabaseIdentityPrincipalResolver(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY);
  identityResolvers.set(config, resolver);
  return resolver;
}

type AdminPrincipal = { id: string; assuranceLevel: AuthenticatorAssuranceLevel };

async function authenticate(config: Config, token: string): Promise<AdminPrincipal | null> {
  const principal = await createPrincipalAuthenticator(config, identityResolverFor(config))(token);
  return principal ? { id: principal.id, assuranceLevel: principal.assuranceLevel } : null;
}

export async function executeAdminHttp(
  config: Config,
  input: AdminHttpInput,
  injected?: {
    repository?: AdminRepository;
    authenticate?: (token: string) => Promise<AdminPrincipal | null>;
    rateLimiter?: RateLimiter;
    treasuryRepository?: TreasuryDestinationRepository;
    productHealth?: ProductHealthReader;
  },
): Promise<AdminHttpResponse> {
  const target = new URL(input.url, 'http://localhost');
  const headers = Object.fromEntries(Object.entries(input.headers).map(([key, value]) => [key.toLowerCase(), value]));
  const requestId = headers['x-request-id'] && /^[A-Za-z0-9._:-]{1,128}$/.test(headers['x-request-id'])
    ? headers['x-request-id']
    : randomUUID();
  const responseHeaders = {
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'x-request-id': requestId,
    ...(headers.origin && config.allowedOrigins.includes(headers.origin)
      ? { 'access-control-allow-origin': headers.origin, vary: 'Origin' }
      : {}),
  };

  try {
    if (!target.pathname.startsWith('/v1/admin')) throw new ApiError(404, 'not_found', 'Route not found');
    if (headers.origin && !config.allowedOrigins.includes(headers.origin))
      throw new ApiError(403, 'forbidden', 'Origin is not allowed');
    if (input.method.toUpperCase() === 'OPTIONS')
      return {
        statusCode: 204,
        headers: {
          ...responseHeaders,
          'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS',
          'access-control-allow-headers': 'Authorization,Content-Type,Idempotency-Key,X-Request-Id',
        },
        body: '',
      };
    const authorization = headers.authorization;
    if (!authorization?.startsWith('Bearer '))
      throw new ApiError(401, 'authentication_required', 'A valid Supabase Auth bearer token is required');
    await (injected?.rateLimiter ?? rateLimiterFor(config)).consume(
      `${input.clientAddress}:admin:${input.method.toUpperCase() === 'GET' ? 'read' : 'write'}`,
      input.method.toUpperCase() === 'GET' ? 120 : 30,
      60_000,
    );
    const principal = await (injected?.authenticate ?? ((token: string) => authenticate(config, token)))(authorization.slice(7));
    if (!principal) throw new ApiError(401, 'authentication_required', 'A valid Supabase Auth bearer token is required');

    let body: unknown;
    try { body = input.payload ? JSON.parse(input.payload) : undefined; }
    catch { throw new ApiError(422, 'validation_failed', 'Malformed JSON'); }

    const result = await handleAdminRoute(
      {
        method: input.method.toUpperCase(), path: target.pathname, query: target.searchParams,
        headers, body, requestId, clientAddress: input.clientAddress,
      },
      {
        repository: injected?.repository ?? repositoryFor(config),
        treasuryRepository: injected?.treasuryRepository ?? treasuryRepositoryFor(config),
        principal,
        accessToken: authorization.slice(7),
        environment: config.NODE_ENV === 'production' ? 'LIVE' : 'TEST',
        // Resolved lazily so only the overview route touches the monitor.
        productHealth: injected?.productHealth ?? { read: () => productHealthFor(config).read() },
      },
    );
    return { statusCode: result.status ?? 200, headers: responseHeaders, body: JSON.stringify(result.data) };
  } catch (error) {
    const safe = error instanceof ApiError ? error : new ApiError(500, 'internal_error', 'An unexpected error occurred');
    return {
      statusCode: safe.status,
      headers: responseHeaders,
      body: JSON.stringify({
        error: { code: safe.code, message: safe.message, ...(safe.details === undefined ? {} : { details: safe.details }) },
        request_id: requestId,
      }),
    };
  }
}
