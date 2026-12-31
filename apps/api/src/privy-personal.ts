import { createPrincipalAuthenticator } from './authentication.js';
import { DEV_SUPABASE_ORIGIN, type Config } from './config.js';
import { ApiError } from './errors.js';
import { SupabaseIdentityPrincipalResolver } from './identity-principal.js';
import { PrivyReadOnlyProvider, type VerifiedWalletBinding } from './privy-provider.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';

const unavailable = () =>
  new ApiError(503, 'provider_response_invalid', 'Wallet binding could not be verified');

// Internal only. The caller supplies server configuration and the session token.
// No account identifier, principal, network or role comes from a request body.
export async function inspectPersonalPrivyWallet(
  config: Config,
  credentials: { appId: string; appSecret: string },
  token: string,
  walletId: string,
  request: typeof fetch = fetch,
) {
  const { SUPABASE_URL: origin, SUPABASE_SERVICE_ROLE_KEY: key } = config;
  if (
    !['development', 'test'].includes(config.NODE_ENV) || config.ENABLE_MAINNET ||
    origin !== DEV_SUPABASE_ORIGIN || !key || !token ||
    !credentials.appSecret?.trim() || !/^[A-Za-z0-9_-]{1,128}$/.test(credentials.appId)
  ) throw unavailable();
  const restricted: typeof fetch = (url, init) => request(url, { ...init, redirect: 'error' });
  const authenticate = createPrincipalAuthenticator(
    config, new SupabaseIdentityPrincipalResolver(origin, key, restricted), restricted,
  );
  const principal = await authenticate(token).catch(() => { throw unavailable(); });
  if (!principal) throw new ApiError(401, 'authentication_required', 'Sign in to continue');

  const resolve = async (id: string): Promise<VerifiedWalletBinding | undefined> => {
    const response = await restricted(origin + '/rest/v1/rpc/inspect_personal_privy_binding', {
      method: 'POST',
      headers: { ...supabaseServerHeaders(key), 'content-type': 'application/json' },
      body: JSON.stringify({
        p_subject: principal.providerSubject, p_principal: principal.id,
        p_application: credentials.appId, p_wallet: id,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw unavailable();
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length !== 1) return undefined;
    const row = rows[0];
    if (!row || typeof row.address !== 'string') return undefined;
    return row;
  };
  return new PrivyReadOnlyProvider(credentials, resolve, restricted)
    .inspectBoundWallet(walletId, principal.id);
}
