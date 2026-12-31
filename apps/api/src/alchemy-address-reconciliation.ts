import { supabaseServerHeaders } from './supabase-server-headers.js';
import {
  authorizeProviderOperation,
  type ManagementPrincipal,
} from './provider-management-authority.js';
import { ProviderWriteExecutor, type WriteJournal } from './provider-management-write.js';

type Registry = { active: readonly string[]; retired: readonly string[] };
type Config = {
  environment: ManagementPrincipal['environment'];
  webhookId: string;
  token: string;
  // Server-owned, environment and webhook scoped. Absence alone never authorizes removal.
  registry: () => Promise<Registry>;
  journal: WriteJournal;
  request?: typeof fetch;
};

function address(value: unknown) {
  if (typeof value !== 'string' || !/^0x[a-fA-F0-9]{40}$/.test(value) || /^0x0{40}$/.test(value))
    throw new Error('Invalid monitored address');
  return value.toLowerCase();
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// https://www.alchemy.com/docs/data/webhooks/webhooks-api-endpoints/get-webhook-addresses
// https://www.alchemy.com/docs/data/webhooks/webhooks-api-endpoints/update-webhook-addresses
export function alchemyAddressReconciliation(config: Config) {
  const { environment, webhookId, token, registry, journal, request = fetch } = config;
  if (!/^wh_[A-Za-z0-9_-]{1,128}$/.test(webhookId) || !token.trim())
    throw new Error('Invalid webhook configuration');

  async function call(path: string, body?: string): Promise<unknown> {
    try {
      const response = await request('https://dashboard.alchemy.com/api/' + path, {
        method: body ? 'PATCH' : 'GET',
        headers: { 'X-Alchemy-Token': token, 'Content-Type': 'application/json' },
        ...(body ? { body } : {}),
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      if (response.status !== 200) throw new Error();
      return await response.json();
    } catch {
      throw new Error('Alchemy address operation failed');
    }
  }

  async function inventory() {
    const seen = new Set<string>();
    const cursors = new Set<string>();
    const query = new URLSearchParams({ webhook_id: webhookId, limit: '100' });
    let total: number | undefined;
    for (let page = 0; page < 1000; page++) {
      const result = await call('webhook-addresses?' + query);
      if (
        !record(result) ||
        !Array.isArray(result.data) ||
        result.data.length > 100 ||
        !record(result.pagination) ||
        !record(result.pagination.cursors)
      )
        throw new Error('Invalid address page');
      const count = result.pagination.total_count;
      if (
        typeof count !== 'number' ||
        !Number.isSafeInteger(count) ||
        count < 0 ||
        (total !== undefined && total !== count)
      )
        throw new Error('Invalid address count');
      total = count;
      for (const item of result.data) {
        const id = address(item);
        if (seen.has(id)) throw new Error('Duplicate monitored address');
        seen.add(id);
      }
      const after = result.pagination.cursors.after;
      if (after === undefined && seen.size === total) return seen;
      if (
        typeof after !== 'string' ||
        !after ||
        cursors.has(after) ||
        !result.data.length ||
        seen.size >= total
      )
        throw new Error('Incomplete address inventory');
      cursors.add(after);
      query.set('after', after);
    }
    throw new Error('Address inventory exceeded page limit');
  }

  async function snapshot(principal: ManagementPrincipal) {
    authorizeProviderOperation(principal, environment, 'alchemy.inspect');
    const current = await inventory();
    const state = await registry();
    const active = new Set(state.active.map(address));
    const retired = new Set(state.retired.map(address));
    if ([...retired].some((id) => active.has(id))) throw new Error('Conflicting address lifecycle');
    // Keep each deterministic approval below the executor's 16 KiB cap.
    const add = [...active]
      .filter((id) => !current.has(id))
      .sort()
      .slice(0, 150);
    const remove = [...retired]
      .filter((id) => current.has(id))
      .sort()
      .slice(0, 150);
    const payload =
      add.length || remove.length
        ? JSON.stringify({
            webhook_id: webhookId,
            addresses_to_add: add,
            addresses_to_remove: remove,
          })
        : null;
    return { payload, current, add, remove };
  }

  return {
    async plan(principal: ManagementPrincipal) {
      return (await snapshot(principal)).payload;
    },
    async apply(principal: ManagementPrincipal, requestId: string, approvedPayload: string) {
      const actor = { ...principal, scopes: [...principal.scopes] };
      authorizeProviderOperation(actor, environment, 'alchemy.webhook.configure');
      const executor = new ProviderWriteExecutor(environment, journal, {
        'privy.policy.create': async () => {
          throw new Error('Unsupported operation');
        },
        'alchemy.webhook.configure': async (payload) => {
          const { current, add, remove, payload: expected } = await snapshot(actor);
          if (payload !== expected) throw new Error('Address plan changed');
          const response = await call('update-webhook-addresses', payload);
          if (!record(response) || Object.keys(response).length)
            throw new Error('Invalid acknowledgement');
          for (const id of add) current.add(id);
          for (const id of remove) current.delete(id);
          const observed = await inventory();
          if (current.size !== observed.size || [...current].some((id) => !observed.has(id)))
            throw new Error('Address readback mismatch');
        },
      });
      authorizeProviderOperation(actor, environment, 'alchemy.inspect');
      await executor.execute(actor, 'alchemy.webhook.configure', requestId, approvedPayload);
    },
  };
}

/** Production Base USDC only. Removal needs a separately reviewed retirement plus
 * matching revoked history. An absent, suspended or ambiguous route never suffices. */
export function productionBaseRegistry(
  serviceKey: string,
  approvedRetirements: readonly string[],
  request: typeof fetch = fetch,
): () => Promise<Registry> {
  if (!serviceKey?.trim() || !Array.isArray(approvedRetirements))
    throw new Error('Invalid registry configuration');
  const retirements = new Set(approvedRetirements.map(address));
  return async () => {
    const endpoint = 'https://udghxwlhztwxvkjaefjh.supabase.co/rest/v1/deposit_routes';
    const query = new URLSearchParams({
      environment: 'eq.live',
      network: 'eq.BASE',
      asset: 'eq.USDC',
      select: 'deposit_address,environment,network,asset,memo_or_tag,status',
      order: 'id.asc',
      limit: '1000',
    });
    // Require a single complete snapshot. Never infer absence from a truncated page.
    const response = await request(endpoint + '?' + query, {
      headers: { ...supabaseServerHeaders(serviceKey), Prefer: 'count=exact' },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Deposit registry unavailable');
    const rows: unknown = await response.json();
    if (
      !Array.isArray(rows) ||
      rows.length > 1000 ||
      response.headers.get('content-range') !==
        (rows.length ? '0-' + (rows.length - 1) + '/' + rows.length : '*/0')
    )
      throw new Error('Incomplete deposit registry');
    const active = new Set<string>();
    const retired = new Set<string>();
    const seen = new Set<string>();
    for (const row of rows) {
      if (
        !record(row) ||
        row.environment !== 'live' ||
        row.asset !== 'USDC' ||
        row.network !== 'BASE' ||
        !['active', 'suspended', 'pending', 'revoked'].includes(String(row.status))
      )
        throw new Error('Unexpected deposit route');
      const id = address(row.deposit_address);
      if (seen.has(id)) throw new Error('Ambiguous deposit route');
      seen.add(id);
      if (row.status === 'active') {
        if (row.memo_or_tag !== null && row.memo_or_tag !== '')
          throw new Error('Memo-dependent route');
        active.add(id);
      }
      if (retirements.has(id) && row.status === 'revoked') retired.add(id);
    }
    if (retired.size !== retirements.size) throw new Error('Unverified address retirement');
    return { active: [...active], retired: [...retired] };
  };
}
