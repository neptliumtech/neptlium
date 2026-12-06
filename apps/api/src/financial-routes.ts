import { createHash } from 'node:crypto';
import { ApiError } from './errors.js';
import type { Config } from './config.js';
import type { CapabilityState } from './funding-domain.js';
import { governedAtomicPrecision, publicFundingDefinitions } from './asset-registry.js';
import { executeStripeWebhook } from './stripe-serverless.js';
import { executeStripeThinWebhook } from './stripe-thin-ingress.js';
import type { ErrorCode } from './errors.js';
import { CirclePublicKeys, verifyCircleWebhook } from './circle-webhook.js';
import { validateAlchemyEnvelope, verifyAlchemyWebhook } from './alchemy-observation.js';
import { SupabaseFinancialOperations } from './financial-operations.js';
import {
  requestDigest,
  type CanonicalBalanceSummary,
  type FinancialRepository,
  type FundingIntentRecord,
  type TransferAliasRecord,
  type TransferExecutionRecord,
} from './financial-repository.js';
import { handleAllocationRoute } from './allocation-routes.js';
import { handleInvestmentOrderRoute } from './investment-orders.js';
import {
  MemoryAllocationRepository,
  SupabaseAllocationRepository,
  type AllocationRepository,
} from './allocation-repository.js';

type FinancialContext = {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Record<string, string | undefined>;
  body: unknown;
  rawBody: Buffer;
};
type RouteResult = { status?: number; data: unknown };

export type FinancialCapability = {
  code: string;
  asset: string;
  network: string;
  state: CapabilityState;
  reason?: string;
};

const allocationRepositories = new WeakMap<Config, AllocationRepository>();
function allocationRepositoryFor(config: Config): AllocationRepository {
  const existing = allocationRepositories.get(config);
  if (existing) return existing;
  const repository = config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY
    ? new SupabaseAllocationRepository(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
    : new MemoryAllocationRepository();
  allocationRepositories.set(config, repository);
  return repository;
}

const circleKeys = new WeakMap<Config, CirclePublicKeys>();

function assertObject(value: unknown): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new ApiError(422, 'validation_failed', 'Request body must be an object');
}
function idempotencyKey(context: FinancialContext): string {
  const value = context.headers['idempotency-key'];
  if (!value || value.length < 8 || value.length > 128)
    throw new ApiError(400, 'idempotency_key_required', 'A valid Idempotency-Key header is required');
  return value;
}
function atomic(value: unknown, optional = false): string | undefined {
  if (value === undefined || value === null || value === '') {
    if (optional) return undefined;
    throw new ApiError(422, 'validation_failed', 'A positive atomic amount is required');
  }
  const text = String(value);
  if (!/^\d+$/.test(text) || BigInt(text) <= 0n)
    throw new ApiError(422, 'validation_failed', 'A positive atomic amount is required');
  return text;
}

export function liveFundingCapabilities(config: Config): FinancialCapability[] {
  return publicFundingDefinitions().map((definition) => {
    if (definition.capabilityCode === 'USDC_BASE') {
      if (!config.ENABLE_CRYPTO_DEPOSITS) {
        return {
          code: definition.capabilityCode,
          asset: definition.asset,
          network: definition.network,
          state: 'DISABLED' as const,
          reason: 'crypto_deposits_gate_closed',
        };
      }

      if (!config.CIRCLE_LIVE_CAPABILITY_VERIFIED) {
        return {
          code: definition.capabilityCode,
          asset: definition.asset,
          network: definition.network,
          state: 'NOT_CONFIGURED' as const,
          reason: 'circle_live_capability_not_verified',
        };
      }

      if (!config.ALCHEMY_PRODUCTION_CAPABILITY_VERIFIED) {
        return {
          code: definition.capabilityCode,
          asset: definition.asset,
          network: definition.network,
          state: 'NOT_CONFIGURED' as const,
          reason: 'alchemy_production_capability_not_verified',
        };
      }

      return {
        code: definition.capabilityCode,
        asset: definition.asset,
        network: definition.network,
        state: 'ENABLED' as const,
      };
    }

    return {
      code: definition.capabilityCode,
      asset: definition.asset,
      network: definition.network,
      state: 'NOT_CONFIGURED' as const,
      reason: 'circle_live_asset_network_not_verified',
    };
  });
}

function capabilityByCode(config: Config, code: string): FinancialCapability {
  const value = liveFundingCapabilities(config).find((item) => item.code === code);
  if (!value) throw new ApiError(422, 'unsupported_capability', 'Funding capability is unsupported');
  return value;
}
function enabled(capability: FinancialCapability) {
  if (capability.state !== 'ENABLED')
    throw new ApiError(503, 'provider_capability_unavailable', capability.reason ?? 'Funding capability is unavailable');
}
// Canonical balances contract v2: docs/financial/CANONICAL_BALANCES.md.
export function canonicalBalancesV2(summary: CanonicalBalanceSummary, asOf = new Date()) {
  const components = summary.balances.flatMap((item) => [
    item.availableAtomic,
    item.reservedAtomic,
    item.pendingAtomic,
    item.restrictedAtomic,
  ]);
  // A capital liability below zero is a ledger integrity defect, never a customer amount.
  if (components.some((value) => BigInt(value) < 0n))
    throw new ApiError(503, 'canonical_balance_integrity', 'Canonical balances are unavailable');
  const initialized = summary.initializedAt !== null || summary.balances.length > 0;
  const state = !initialized
    ? 'NOT_INITIALIZED'
    : components.every((value) => BigInt(value) === 0n)
      ? 'ZERO'
      : 'VALUE';
  return {
    contract_version: 2,
    state,
    source: 'NEPTLIUM_CANONICAL_LEDGER',
    as_of: asOf.toISOString(),
    ledger_initialized_at: summary.initializedAt,
    reporting: {
      currency: 'USD',
      decimals: 2,
      // Only a zero ledger has an established USD value; non-zero balances await a
      // governed valuation authority and are never priced by assumption.
      total_minor: state === 'ZERO' ? '0' : null,
      valuation: state === 'ZERO' ? 'ZERO_LEDGER' : 'UNAVAILABLE',
    },
    balances: summary.balances.map((item) => {
      const precision = governedAtomicPrecision(item.asset, item.network);
      return {
        asset: item.asset,
        network: item.network,
        atomic_precision: precision,
        decimals: precision,
        total_atomic: item.totalAtomic,
        available_atomic: item.availableAtomic,
        reserved_atomic: item.reservedAtomic,
        pending_atomic: item.pendingAtomic,
        restricted_atomic: item.restrictedAtomic,
      };
    }),
  };
}

function fundingPublic(value: FundingIntentRecord) {
  return { id: value.id, asset: value.asset, network: value.network, rail: value.rail, amount_atomic: value.amountAtomic,
    state: value.state, environment: value.environment, created_at: value.createdAt, updated_at: value.updatedAt };
}
function aliasPublic(value: TransferAliasRecord) {
  return { id: value.id, alias: value.alias, destination_type: value.destinationType, verification_state: value.verificationState,
    activation_state: value.activationState, created_at: value.createdAt, updated_at: value.updatedAt };
}
function transferPublic(value: TransferExecutionRecord) {
  return { id: value.id, alias_id: value.aliasId, asset: value.asset, network: value.network, rail: value.rail,
    amount_atomic: value.amountAtomic, state: value.state, environment: value.environment, created_at: value.createdAt, updated_at: value.updatedAt };
}

export async function handleFinancialRoute(
  context: FinancialContext,
  deps: {
    config: Config;
    repository: FinancialRepository;
    ownerId: () => Promise<string>;
    capabilityResolver?: (code: string) => FinancialCapability;
    transferRequestEnabled?: boolean;
  },
): Promise<RouteResult | undefined> {
  const { method, path } = context;
  const investment = await handleInvestmentOrderRoute(method, path, deps.ownerId);
  if (investment) return investment;
  const capability = (code: string) => deps.capabilityResolver?.(code) ?? capabilityByCode(deps.config, code);

  if (path.startsWith('/v1/allocation/')) {
    const allocation = await handleAllocationRoute(context, {
      repository: allocationRepositoryFor(deps.config),
      financialRepository: deps.repository,
      principal: async () => ({ id: await deps.ownerId() }),
    });
    if (allocation) return allocation;
  }

  const durableAlchemyIngressConfigured =
    deps.config.ALCHEMY_ENVIRONMENT === 'production';

  if (
    method === 'POST' &&
    path === '/v1/webhooks/alchemy' &&
    durableAlchemyIngressConfigured
  ) {
    if (!deps.config.SUPABASE_URL || !deps.config.SUPABASE_SERVICE_ROLE_KEY)
      throw new ApiError(
        503,
        'financial_storage_unavailable',
        'Durable webhook storage is not configured',
      );

    if (!deps.config.ALCHEMY_ENVIRONMENT || !deps.config.ALCHEMY_WEBHOOK_SIGNING_KEY)
      throw new ApiError(
        503,
        'provider_not_configured',
        'Alchemy production webhook verification is not configured',
      );

    verifyAlchemyWebhook({
      rawBody: context.rawBody,
      signatureHeader: context.headers['x-alchemy-signature'],
      signingKey: deps.config.ALCHEMY_WEBHOOK_SIGNING_KEY,
    });

    assertObject(context.body);

    const envelope = validateAlchemyEnvelope(context.body, { webhookId: deps.config.ALCHEMY_WEBHOOK_ID, environment: deps.config.ALCHEMY_ENVIRONMENT });
    const providerEventId = envelope.id;

    const operations = new SupabaseFinancialOperations(
      deps.config.SUPABASE_URL,
      deps.config.SUPABASE_SERVICE_ROLE_KEY,
    );

    const insertion = await operations.recordWebhook({
      provider: 'alchemy',
      environment:
        deps.config.ALCHEMY_ENVIRONMENT === 'production' ? 'live' : 'test',
      providerEventId,
      payloadDigest: createHash('sha256').update(context.rawBody).digest('hex'),
      payload: context.body,
      signatureVerifiedAt: new Date().toISOString(),
    });

    // Alchemy retries non-successful delivery. Durable acceptance is therefore
    // acknowledged only after verified evidence has reached the inbox.
    return {
      data: {
        received: true,
        duplicate: insertion === 'duplicate',
      },
    };
  }

  if (method === 'POST' && path === '/v1/webhooks/stripe') {
    const response = await executeStripeWebhook({ method, headers: context.headers, rawBody: context.rawBody }, { config: deps.config });
    const body = JSON.parse(response.body);
    if (response.statusCode >= 400) throw new ApiError(response.statusCode,
      body.error?.code ?? 'webhook_inbox_unavailable' as ErrorCode, body.error?.message ?? 'Webhook processing is deferred');
    return { status: response.statusCode, data: body };
  }

  if (method === 'POST' && path === '/v1/webhooks/stripe/thin') {
    const response = await executeStripeThinWebhook({ method, headers: context.headers, rawBody: context.rawBody }, { config: deps.config });
    const body = JSON.parse(response.body);
    if (response.statusCode >= 400) throw new ApiError(response.statusCode,
      body.error?.code ?? 'webhook_inbox_unavailable' as ErrorCode, body.error?.message ?? 'Webhook processing is deferred');
    return { status: response.statusCode, data: body };
  }

  if (method === 'POST' && path === '/v1/webhooks/circle') {
    const { config } = deps;
    if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY || !config.CIRCLE_WEBHOOK_ENVIRONMENT ||
        !config.CIRCLE_WEBHOOK_API_KEY || !config.CIRCLE_WEBHOOK_SUBSCRIPTION_ID)
      throw new ApiError(503, 'provider_not_configured', 'Circle evidence ingress is not configured');
    let keys = circleKeys.get(config);
    if (!keys) {
      keys = new CirclePublicKeys(config.CIRCLE_WEBHOOK_ENVIRONMENT, config.CIRCLE_WEBHOOK_API_KEY);
      circleKeys.set(config, keys);
    }
    const payload = await verifyCircleWebhook({ rawBody: context.rawBody,
      signature: context.headers['x-circle-signature'], keyId: context.headers['x-circle-key-id'], keys,
      subscriptionId: config.CIRCLE_WEBHOOK_SUBSCRIPTION_ID, environment: config.CIRCLE_WEBHOOK_ENVIRONMENT });
    const insertion = await new SupabaseFinancialOperations(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY).recordWebhook({
      provider: 'circle', environment: config.CIRCLE_WEBHOOK_ENVIRONMENT === 'production' ? 'live' : 'test',
      providerEventId: payload.notificationId, payloadDigest: createHash('sha256').update(context.rawBody).digest('hex'),
      payload, signatureVerifiedAt: new Date().toISOString(),
    });
    return { status: insertion === 'duplicate' ? 200 : 202, data: { received: true, duplicate: insertion === 'duplicate' } };
  }

  if (method === 'GET' && path === '/v1/funding/capabilities') {
    await deps.ownerId();
    return { data: { environment: 'LIVE', custody_model: 'OMNIBUS', capabilities: liveFundingCapabilities(deps.config) } };
  }

  if (method === 'POST' && path === '/v1/funding/intents') {
    const ownerId = await deps.ownerId();
    assertObject(context.body);
    const code = String(context.body.capability ?? '');
    const selected = capability(code);
    enabled(selected);
    const amountAtomic = atomic(context.body.amount_atomic, true);
    const key = idempotencyKey(context);
    const canonicalInput = { capability: code, asset: selected.asset, network: selected.network, amount_atomic: amountAtomic ?? null };
    const result = await deps.repository.createFundingIntent({
      ownerId,
      asset: selected.asset,
      network: selected.network,
      rail: code,
      ...(amountAtomic ? { amountAtomic } : {}),
      environment: 'LIVE',
      idempotencyKey: key,
      requestDigest: requestDigest(canonicalInput),
    });
    return { status: result.replayed ? 200 : 201, data: { ...fundingPublic(result.value), replayed: result.replayed } };
  }

  const fundingMatch = path.match(/^\/v1\/funding\/intents\/([^/]+)$/);
  if (method === 'GET' && fundingMatch?.[1])
    return { data: fundingPublic(await deps.repository.getFundingIntent(await deps.ownerId(), fundingMatch[1])) };
  if (method === 'GET' && path === '/v1/funding/activity') {
    const data = await deps.repository.listFundingIntents(await deps.ownerId(), 100);
    return { data: { state: data.length ? 'VALUE' : 'EMPTY', data: data.map(fundingPublic) } };
  }

  if (method === 'GET' && path === '/v1/capital-account/balances')
    return { data: canonicalBalancesV2(await deps.repository.getCanonicalBalanceSummary(await deps.ownerId())) };

  if (method === 'GET' && path === '/v1/capital-account/deposit-instructions') {
    const ownerId = await deps.ownerId();
    const fundingIntentId = context.query.get('funding_intent_id');
    if (fundingIntentId) {
      const intent = await deps.repository.getFundingIntent(ownerId, fundingIntentId);
      const selected = capability(intent.rail);
      if (selected.state !== 'ENABLED')
        return { data: { funding_intent_id: intent.id, capability: selected.code, state: selected.state, reason: selected.reason ?? 'unavailable' } };
      const route = await deps.repository.getDepositRoute(ownerId, intent.id);
      if (!route || route.status !== 'active')
        return { data: { funding_intent_id: intent.id, capability: selected.code, state: 'PENDING', reason: 'governed_deposit_route_not_assigned' } };
      return { data: {
        funding_intent_id: intent.id,
        capability: selected.code,
        state: 'ENABLED',
        asset: route.asset,
        network: route.network,
        deposit_address: route.depositAddress,
        memo_or_tag: route.memoOrTag,
      } };
    }
    const selected = capability(context.query.get('capability') ?? '');
    if (selected.state !== 'ENABLED')
      return { data: { capability: selected.code, state: selected.state, reason: selected.reason ?? 'unavailable' } };
    return { data: { capability: selected.code, state: 'PENDING', reason: 'funding_intent_required_for_user_specific_route' } };
  }

  if (method === 'GET' && path === '/v1/treasury/aliases') {
    const data = await deps.repository.listAliases(await deps.ownerId());
    return { data: { state: data.length ? 'VALUE' : 'EMPTY', data: data.map(aliasPublic) } };
  }
  if (method === 'POST' && path === '/v1/treasury/aliases') {
    const ownerId = await deps.ownerId();
    assertObject(context.body);
    const aliasValue = String(context.body.alias ?? '').trim();
    const destinationType = String(context.body.destination_type ?? '').trim();
    const destinationReference = String(context.body.destination_reference ?? '').trim();
    if (!/^[A-Za-z0-9._-]{3,64}$/.test(aliasValue) || !destinationType || destinationReference.length < 3 || destinationReference.length > 512)
      throw new ApiError(422, 'validation_failed', 'Transfer alias or destination is invalid');
    const value = await deps.repository.createAlias({ ownerId, alias: aliasValue, destinationType, destinationReference });
    return { status: 201, data: aliasPublic(value) };
  }

  if (method === 'GET' && path === '/v1/treasury/transfer-capabilities') {
    await deps.ownerId();

    // Transfer requests remain deliberately unavailable until the dedicated
    // reservation/approval execution path is activated. Product economic
    // gates are still reported explicitly so the client never confuses
    // unavailable infrastructure with a deliberately closed capability.
    const capabilities = liveFundingCapabilities(deps.config).map((item) => {
      const productGateOpen = deps.config.ENABLE_CRYPTO_WITHDRAWALS;

      return {
        ...item,
        purpose: 'TRANSFER' as const,
        state: 'DISABLED' as const,
        reason: productGateOpen
          ? 'outbound_execution_not_activated'
          : 'crypto_withdrawals_gate_closed',
      };
    });

    return {
      data: {
        environment: 'LIVE',
        custody_model: 'OMNIBUS',
        capabilities,
      },
    };
  }

  if (method === 'POST' && path === '/v1/treasury/transfers') {
    const ownerId = await deps.ownerId();
    if (!deps.transferRequestEnabled)
      throw new ApiError(503, 'live_execution_disabled', 'Outbound transfer requests are not activated');
    assertObject(context.body);
    const code = String(context.body.capability ?? '');
    const selected = capability(code);
    enabled(selected);
    const aliasId = String(context.body.alias_id ?? '').trim();
    if (!aliasId) throw new ApiError(422, 'validation_failed', 'A verified transfer alias is required');
    const amountAtomic = atomic(context.body.amount_atomic)!;
    const key = idempotencyKey(context);
    const canonicalInput = { alias_id: aliasId, capability: code, amount_atomic: amountAtomic };
    const result = await deps.repository.createTransfer({
      ownerId, aliasId, asset: selected.asset,
      ...(selected.network !== 'ACH' ? { network: selected.network } : {}),
      rail: code, amountAtomic, environment: 'LIVE', idempotencyKey: key, requestDigest: requestDigest(canonicalInput),
    });
    return { status: result.replayed ? 200 : 202, data: { ...transferPublic(result.value), replayed: result.replayed } };
  }

  const transferMatch = path.match(/^\/v1\/treasury\/transfers\/([^/]+)$/);
  if (method === 'GET' && transferMatch?.[1])
    return { data: transferPublic(await deps.repository.getTransfer(await deps.ownerId(), transferMatch[1])) };
  if (method === 'GET' && path === '/v1/treasury/transfers') {
    const data = await deps.repository.listTransfers(await deps.ownerId(), 100);
    return { data: { state: data.length ? 'VALUE' : 'EMPTY', data: data.map(transferPublic) } };
  }
  return undefined;
}
