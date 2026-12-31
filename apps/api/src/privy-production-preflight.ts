import { compareProductionPrivyResponses } from './privy-wallet-observation.js';
import { assertPrivyPolicyMatch } from './privy-customer-quorum-evidence.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';
import { isDeepStrictEqual } from 'node:util';
import { createPrincipalAuthenticator } from './authentication.js';
import type { Config } from './config.js';
import { ApiError } from './errors.js';
import { SupabaseIdentityPrincipalResolver } from './identity-principal.js';
import type { PrivyQuorumExpectedBinding } from './privy-customer-quorum-evidence.js';

const project = 'https://udghxwlhztwxvkjaefjh.supabase.co';
const issuer = project + '/auth/v1';
const identifier = /^[a-zA-Z0-9_-]{1,128}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const denied = () =>
  new ApiError(403, 'provider_wallet_conflict', 'Production wallet evidence unavailable');

type Binding = Omit<PrivyQuorumExpectedBinding, 'environment'> & {
  environment: 'production';
  accountKind: 'personal';
  revokedAt: null;
  verifiedAt: string;
};
interface ProductionEvidenceSources {
  /** Server-only repository must join active Personal ownership to the approved wallet. */
  activePersonalBindings(
    query: Readonly<{
      project: string;
      principalId: string;
      subject: string;
      appId: string;
    }>,
  ): Promise<readonly Binding[]>;
  /** Independently reviewed control-plane settings, never client input. */
  approvedApplication: {
    appId: string;
    issuer: string;
    audience: string;
    jwksUrl: string;
    subjectClaim: string;
    environment: 'production';
    policyIds: readonly string[];
    /** Independent review record. The provider credential cannot supply the policy baseline. */
    policyReview?: {
      appId: string;
      environment: 'production';
      reviewedAtMs: number;
      expiresAtMs: number;
      revokedAtMs: null;
      snapshots: readonly unknown[];
    };
  };
}

/** No provider calls or financial authority. Only the bearer token comes from the caller. */
export function createPrivyProductionPreflight(
  runtime: Config,
  configuredAppId: string,
  sources: ProductionEvidenceSources,
  request: typeof fetch = fetch,
) {
  return composePreflight(runtime, configuredAppId, sources, request);
}

type ProviderRead = {
  appId: string;
  readOnlyAppSecret: string;
};

function composePreflight(
  runtime: Config,
  configuredAppId: string,
  sources: ProductionEvidenceSources,
  request: typeof fetch,
  provider?: ProviderRead,
) {
  const config = { ...runtime };
  const approved = structuredClone(sources.approvedApplication);
  const lookup = sources.activePersonalBindings.bind(sources);
  if (
    config.NODE_ENV !== 'production' ||
    config.SUPABASE_URL !== project ||
    !config.SUPABASE_SERVICE_ROLE_KEY ||
    !config.SUPABASE_ANON_KEY ||
    config.SUPABASE_ANON_KEY === config.SUPABASE_SERVICE_ROLE_KEY ||
    config.SUPABASE_ANON_KEY.startsWith('sb_secret_') ||
    config.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_publishable_') ||
    approved.environment !== 'production' ||
    approved.issuer !== issuer ||
    approved.jwksUrl !== issuer + '/.well-known/jwks.json' ||
    approved.audience !== 'authenticated' ||
    approved.subjectClaim !== 'sub' ||
    typeof configuredAppId !== 'string' ||
    !identifier.test(configuredAppId) ||
    configuredAppId !== approved.appId ||
    !Array.isArray(approved.policyIds) ||
    !approved.policyIds.length ||
    new Set(approved.policyIds).size !== approved.policyIds.length ||
    !Array.from(approved.policyIds).every((id) => typeof id === 'string' && identifier.test(id))
  )
    throw denied();

  if (
    provider !== undefined &&
    (!provider || typeof provider !== 'object' || Array.isArray(provider))
  )
    throw denied();
  const reader = provider === undefined ? undefined : structuredClone(provider);
  const review = approved.policyReview;
  function requireCurrentReview() {
    const now = Date.now();
    if (
      !review ||
      review.appId !== configuredAppId ||
      review.environment !== 'production' ||
      review.revokedAtMs !== null ||
      !Number.isSafeInteger(review.reviewedAtMs) ||
      !Number.isSafeInteger(review.expiresAtMs) ||
      review.reviewedAtMs <= 0 ||
      review.reviewedAtMs > now ||
      now >= review.expiresAtMs
    )
      throw denied();
    return review.snapshots;
  }
  if (reader) {
    if (
      'approvedSnapshots' in reader ||
      reader.appId !== configuredAppId ||
      typeof reader.readOnlyAppSecret !== 'string' ||
      !reader.readOnlyAppSecret ||
      /\s/.test(reader.readOnlyAppSecret) ||
      reader.readOnlyAppSecret === config.SUPABASE_SERVICE_ROLE_KEY ||
      reader.readOnlyAppSecret === config.SUPABASE_ANON_KEY
    )
      throw denied();
    const approvedSnapshots = requireCurrentReview();
    assertPrivyPolicyMatch(approved.policyIds, approvedSnapshots, approvedSnapshots);
  }
  const read: typeof fetch = async (url, init) => {
    if (typeof url !== 'string' || new URL(url).origin !== project) throw denied();
    return request(url, { ...init, redirect: 'error', cache: 'no-store' });
  };
  const resolver = new SupabaseIdentityPrincipalResolver(
    project,
    config.SUPABASE_SERVICE_ROLE_KEY,
    read,
  );
  const authenticate = createPrincipalAuthenticator(
    config,
    {
      async resolveActivePrincipal(provider, subject) {
        const mapped = await resolver.resolveActivePrincipal(provider, subject);
        if (
          !mapped ||
          mapped.provider !== provider ||
          mapped.providerSubject !== subject ||
          mapped.principal.status !== 'ACTIVE' ||
          mapped.principal.suspendedAt != null ||
          mapped.principal.retiredAt != null
        )
          throw denied();
        return mapped;
      },
    },
    read,
  );

  return async (token: string) => {
    try {
      if (
        typeof token !== 'string' ||
        !/^[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+$/.test(token)
      )
        throw denied();
      const principal = await authenticate(token);
      if (
        !principal ||
        principal.assuranceLevel !== 'aal2' ||
        !uuid.test(principal.id) ||
        !uuid.test(principal.providerSubject)
      )
        throw denied();
      // Read claims only after Supabase verified this exact bearer token.
      const claims = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8'));
      if (
        claims.iss !== issuer ||
        claims.aud !== approved.audience ||
        claims.sub !== principal.providerSubject ||
        claims.role !== 'authenticated' ||
        typeof claims.session_id !== 'string' ||
        !uuid.test(claims.session_id) ||
        !Number.isSafeInteger(claims.exp) ||
        claims.exp <= Math.floor(Date.now() / 1000) ||
        claims.is_anonymous !== false
      )
        throw denied();
      const query = Object.freeze({
        project,
        principalId: principal.id,
        subject: principal.providerSubject,
        appId: configuredAppId,
      });
      const rows = await lookup(query);
      const row = rows[0];
      let providerEvidenceVerified = false;
      if (
        // A session can expire while the binding lookup is in flight.
        claims.exp <= Math.floor(Date.now() / 1000) ||
        !Array.isArray(rows) ||
        rows.length !== 1 ||
        !row ||
        row.environment !== 'production' ||
        row.accountKind !== 'personal' ||
        row.state !== 'verified' ||
        row.revokedAt !== null ||
        typeof row.verifiedAt !== 'string' ||
        !(Date.parse(row.verifiedAt) <= Date.now()) ||
        row.principalId !== principal.id ||
        row.supabaseSubject !== principal.providerSubject ||
        row.appId !== configuredAppId ||
        typeof row.privyUserId !== 'string' ||
        !/^did:privy:[a-zA-Z0-9_-]{1,128}$/.test(row.privyUserId) ||
        typeof row.walletId !== 'string' ||
        !identifier.test(row.walletId) ||
        typeof row.ownerQuorumId !== 'string' ||
        !identifier.test(row.ownerQuorumId) ||
        typeof row.address !== 'string' ||
        !/^0x[0-9a-f]{40}$/i.test(row.address) ||
        /^0x0{40}$/i.test(row.address) ||
        !Array.isArray(row.expectedPolicyIds) ||
        !isDeepStrictEqual([...row.expectedPolicyIds].sort(), [...approved.policyIds].sort())
      )
        throw denied();
      const review = approved.policyReview;
      function requireCurrentReview() {
        const now = Date.now();
        if (
          !review ||
          review.appId !== configuredAppId ||
          review.environment !== 'production' ||
          review.revokedAtMs !== null ||
          !Number.isSafeInteger(review.reviewedAtMs) ||
          !Number.isSafeInteger(review.expiresAtMs) ||
          review.reviewedAtMs <= 0 ||
          review.reviewedAtMs > now ||
          now >= review.expiresAtMs
        )
          throw denied();
        return review.snapshots;
      }
      if (reader) {
        const approvedSnapshots = requireCurrentReview();
        await compareProductionPrivyResponses(
          { ...reader, approvedSnapshots },
          principal,
          row,
          (url, init) => {
            requireCurrentReview();
            if (claims.exp <= Math.floor(Date.now() / 1000)) throw denied();
            return request(url, init);
          },
        );
        // Detect revocation or reassignment during the provider reads.
        const current = await lookup(query);
        requireCurrentReview();
        if (!isDeepStrictEqual(current, rows) || claims.exp <= Math.floor(Date.now() / 1000))
          throw denied();
        providerEvidenceVerified = true;
      }
      return {
        environment: 'production',
        personalBindingMatched: true,
        providerEvidenceVerified,
        signingAuthorized: false,
        fundingAuthorized: false,
        canonical: false,
      } as const;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'provider_wallet_conflict') throw denied();
      throw new ApiError(503, 'provider_unavailable', 'Production wallet preflight unavailable');
    }
  };
}

/** Server composition for the reviewed RPC. No binding can be supplied by a customer. */
export function productionPrivyBindingCheck(
  runtime: Config,
  appId: string,
  approvedApplication: ProductionEvidenceSources['approvedApplication'],
  request: typeof fetch = fetch,
  provider?: ProviderRead,
) {
  const key = runtime.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw denied();
  return composePreflight(
    runtime,
    appId,
    {
      approvedApplication,
      async activePersonalBindings(query) {
        const response = await request(
          project + '/rest/v1/rpc/inspect_production_personal_privy_binding',
          {
            method: 'POST',
            redirect: 'error',
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
            headers: { ...supabaseServerHeaders(key), 'content-type': 'application/json' },
            body: JSON.stringify({
              p_subject: query.subject,
              p_principal: query.principalId,
              p_application: query.appId,
            }),
          },
        );
        if (response.status !== 200) throw new Error('Privy binding unavailable');
        return response.json();
      },
    },
    request,
    provider,
  );
}
