import { isDeepStrictEqual } from 'node:util';
import { supabaseServerHeaders } from './supabase-server-headers.js';
import { ApiError } from './errors.js';
import {
  BASE_RAILS,
  matchesAlchemyOrigin,
  normalizeAlchemyObservation,
  type NormalizedAlchemyEvidence,
  type AlchemyTransferObservation,
} from './alchemy-observer.js';
import { validateAlchemyEnvelope } from './alchemy-observation.js';
import { recoverWebhooks, SupabaseFencedWebhookStore } from './webhook-assurance.js';

const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const hash = /^0x[0-9a-f]{64}$/i;
function normalizedHash(value: unknown): string {
  if (typeof value !== 'string' || !hash.test(value)) throw unavailable();
  return value.toLowerCase();
}
const routeIdentifier = (value: unknown) =>
  typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const quantity = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const addressTopic = /^0x0{24}[0-9a-f]{40}$/i;
const unavailable = () =>
  new ApiError(503, 'provider_response_invalid', 'Chain observation could not be verified');

/** Explicit, read-only Base USDC observation worker; nothing schedules or exposes it. */
export class AlchemyInboxConsumer {
  constructor(
    private readonly config: {
      rail?: 'TEST' | 'LIVE';
      rpcUrl: string;
      supabaseUrl: string;
      serviceRoleKey: string;
      webhookId: string;
    },
    private readonly request: typeof fetch = fetch,
  ) {
    const rail = config.rail === undefined ? 'LIVE' : config.rail;
    if ((rail !== 'LIVE' && rail !== 'TEST') || !matchesAlchemyOrigin(config.rpcUrl, rail))
      throw unavailable();
    const database =
      rail === 'TEST'
        ? 'https://ntbaoylcrwkowqqvzkno.supabase.co'
        : 'https://udghxwlhztwxvkjaefjh.supabase.co';
    if (config.supabaseUrl !== database) throw unavailable();
    this.rail = BASE_RAILS[rail];
    this.config = Object.freeze({ ...config });
  }
  private readonly rail: (typeof BASE_RAILS)[keyof typeof BASE_RAILS];
  private async rpc(method: string, params: unknown[], renew?: () => Promise<void>) {
    await renew?.();
    const response = await this.request(this.config.rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: AbortSignal.timeout(5_000),
      redirect: 'error',
    });
    if (!response.ok) throw unavailable();
    const value = await response.json();
    if (value.error || value.jsonrpc !== '2.0' || value.id !== 1) throw unavailable();
    return value.result;
  }
  async resolve(
    payload: Record<string, unknown>,
    renew?: () => Promise<void>,
  ): Promise<AlchemyTransferObservation[]> {
    validateAlchemyEnvelope(payload, {
      webhookId: this.config.webhookId,
      environment: this.rail.environment,
    });
    const activity = (
      payload.event as { activity: Array<{ hash?: string; blockNum?: unknown; log?: unknown }> }
    ).activity;
    return this.resolveTransactions(activity, String(payload.createdAt), renew);
  }

  private async resolveTransactions(
    activity: Array<{ hash?: string; blockNum?: unknown; log?: unknown }>,
    observedAt: string,
    renew?: () => Promise<void>,
  ): Promise<AlchemyTransferObservation[]> {
    const rpc = (method: string, params: unknown[]) => this.rpc(method, params, renew);
    if (!activity.length || activity.length > 100) throw unavailable();
    if ((await rpc('eth_chainId', [])) !== '0x' + this.rail.chainId.toString(16))
      throw unavailable();
    const head: unknown = await rpc('eth_blockNumber', []);
    if (typeof head !== 'string' || !quantity.test(head)) throw unavailable();
    const result: AlchemyTransferObservation[] = [];
    const blockHashes = new Map<bigint, string>();
    const seen = new Set<string>();
    const hashes = [...new Set(activity.map((item) => normalizedHash(item?.hash)))];
    for (const txHash of hashes) {
      const receipt = await rpc('eth_getTransactionReceipt', [txHash]);
      if (
        !receipt ||
        normalizedHash(receipt.transactionHash) !== txHash ||
        receipt.status !== '0x1' ||
        typeof receipt.blockHash !== 'string' ||
        typeof receipt.blockNumber !== 'string' ||
        !hash.test(receipt.blockHash) ||
        !quantity.test(receipt.blockNumber) ||
        typeof receipt.transactionIndex !== 'string' ||
        !quantity.test(receipt.transactionIndex) ||
        BigInt(receipt.transactionIndex) > BigInt(Number.MAX_SAFE_INTEGER) ||
        !Array.isArray(receipt.logs)
      )
        throw unavailable();
      // Never reattribute a removed or replaced delivery to a re-mined transaction.
      // Validate every activity, including duplicates sharing one receipt.
      for (const item of activity) {
        if (normalizedHash(item.hash) !== txHash) continue;
        if (item.blockNum !== undefined && item.blockNum !== receipt.blockNumber)
          throw unavailable();
        if (item.log === undefined) continue;
        if (!item.log || typeof item.log !== 'object' || Array.isArray(item.log))
          throw unavailable();
        const log = item.log as Record<string, unknown>;
        if (
          (log.removed !== undefined && log.removed !== false) ||
          (log.transactionHash !== undefined && normalizedHash(log.transactionHash) !== txHash) ||
          (log.blockNumber !== undefined && log.blockNumber !== receipt.blockNumber) ||
          (log.blockHash !== undefined &&
            normalizedHash(log.blockHash) !== normalizedHash(receipt.blockHash))
        )
          throw unavailable();
      }
      const height = BigInt(receipt.blockNumber);
      const priorHash = blockHashes.get(height);
      const receiptHash = receipt.blockHash.toLowerCase();
      // An event must not combine observations from competing forks at one height.
      if (priorHash !== undefined && priorHash !== receiptHash) throw unavailable();
      blockHashes.set(height, receiptHash);
      const block = await rpc('eth_getBlockByNumber', [receipt.blockNumber, false]);
      if (
        normalizedHash(block?.hash) !== receiptHash ||
        block.number !== receipt.blockNumber ||
        !Array.isArray(block.transactions) ||
        normalizedHash(block.transactions[Number(BigInt(receipt.transactionIndex))]) !== txHash
      )
        throw unavailable();
      const confirmations = BigInt(head) - height + 1n;
      if (confirmations < 1n || confirmations > BigInt(Number.MAX_SAFE_INTEGER))
        throw unavailable();
      for (const log of receipt.logs) {
        if (
          !log ||
          typeof log.address !== 'string' ||
          !/^0x[0-9a-f]{40}$/i.test(log.address) ||
          !Array.isArray(log.topics) ||
          !log.topics.every((topic: unknown) => typeof topic === 'string' && hash.test(topic))
        )
          throw unavailable();
        if (
          (log.removed !== undefined && log.removed !== false) ||
          normalizedHash(log.transactionHash) !== txHash ||
          normalizedHash(log.blockHash) !== receipt.blockHash.toLowerCase() ||
          log.blockNumber !== receipt.blockNumber ||
          log.transactionIndex !== receipt.transactionIndex ||
          typeof log.logIndex !== 'string' ||
          !quantity.test(log.logIndex) ||
          BigInt(log.logIndex) > BigInt(Number.MAX_SAFE_INTEGER)
        )
          throw unavailable();
        const index = receipt.blockHash.toLowerCase() + ':' + BigInt(log.logIndex).toString();
        if (seen.has(index)) throw unavailable();
        seen.add(index);
        if (
          log.address.toLowerCase() !== this.rail.contract ||
          log.topics[0]?.toLowerCase() !== transferTopic
        )
          continue;
        if (
          log.topics.length !== 3 ||
          !addressTopic.test(log.topics[1]) ||
          !addressTopic.test(log.topics[2]) ||
          typeof log.data !== 'string' ||
          !hash.test(log.data)
        )
          throw unavailable();
        const to = `0x${log.topics[2].slice(-40)}`.toLowerCase();
        const from = `0x${log.topics[1].slice(-40)}`.toLowerCase();
        await renew?.();
        const response = await this.request(
          `${this.config.supabaseUrl}/rest/v1/deposit_routes?environment=eq.${this.rail.scope}&network=eq.${this.rail.network}&asset=eq.USDC&deposit_address=ilike.${encodeURIComponent(to)}&select=id,funding_intent_id,treasury_destination_id,status,deposit_address,environment,network,asset,memo_or_tag&limit=2`,
          {
            headers: {
              ...supabaseServerHeaders(this.config.serviceRoleKey),
            },
            signal: AbortSignal.timeout(5_000),
            redirect: 'error',
          },
        );
        if (!response.ok) throw unavailable();
        const routes = await response.json();
        if (!Array.isArray(routes)) throw unavailable();
        if (routes.length === 0) continue; // Unrelated transfers are not attributed to customers.
        if (
          routes.length !== 1 ||
          routes[0]?.status !== 'active' ||
          routes[0].environment !== this.rail.scope ||
          routes[0].network !== this.rail.network ||
          routes[0].asset !== 'USDC' ||
          typeof routes[0].deposit_address !== 'string' ||
          routes[0].deposit_address.toLowerCase() !== to ||
          // The ERC-20 Transfer event cannot prove a memo or destination tag.
          (routes[0].memo_or_tag !== null && routes[0].memo_or_tag !== '') ||
          !routeIdentifier(routes[0].id) ||
          !routeIdentifier(routes[0].funding_intent_id) ||
          !routeIdentifier(routes[0].treasury_destination_id)
        )
          throw unavailable();
        const amountAtomic = BigInt(log.data).toString();
        if (amountAtomic === '0') continue;
        result.push({
          chainId: this.rail.chainId,
          txHash,
          asset: 'USDC',
          network: this.rail.network,
          from,
          to,
          amountAtomic,
          receiptPresent: true,
          receiptStatus: 'SUCCESS',
          blockNumber: receipt.blockNumber,
          blockHash: receipt.blockHash,
          confirmations: Number(confirmations),
          transferType: 'ERC20',
          tokenContract: this.rail.contract,
          tokenDecimals: 6,
          logIndex: Number(BigInt(log.logIndex)),
          observedAt,
          treasuryDestinationId: routes[0].treasury_destination_id,
          depositRouteId: routes[0].id,
          fundingIntentId: routes[0].funding_intent_id,
        });
        if (result.length > 100) throw unavailable();
      }
    }
    // A fork can change during route lookups, even for a single receipt.
    // Recheck each distinct height under the inbox lease before returning evidence.
    for (const [height, expected] of blockHashes) {
      const number = '0x' + height.toString(16);
      const current = await rpc('eth_getBlockByNumber', [number, false]);
      if (current?.number !== number || normalizedHash(current.hash) !== expected)
        throw unavailable();
    }
    const latest: unknown = await rpc('eth_blockNumber', []);
    if (typeof latest !== 'string' || !quantity.test(latest) || BigInt(latest) < BigInt(head))
      throw unavailable();
    return result;
  }
  /**
   * Recheck an already processed inbox event against its original disposition.
   * No delivery is replayed or overwritten. A changed route, missing transfer or
   * replacement block requires investigation, never automatic re-attribution.
   * RPC and lease failures propagate so a caller can retry an incomplete check.
   */
  async recheck(
    payload: Record<string, unknown>,
    previous: readonly NormalizedAlchemyEvidence[],
    renew?: () => Promise<void>,
  ) {
    const environment = this.rail.scope === 'live' ? 'LIVE' : 'TEST';
    if (!Array.isArray(previous) || !previous.length || previous.length > 100) throw unavailable();
    const key = (row: NormalizedAlchemyEvidence) => row.transactionHash + ':' + row.logIndex;
    const baseline = new Map<string, NormalizedAlchemyEvidence>();
    for (const row of previous) {
      if (
        row?.source !== 'ALCHEMY' ||
        row.canonical !== false ||
        row.environment !== environment ||
        row.chainId !== this.rail.chainId ||
        row.network !== this.rail.network ||
        row.tokenContract !== this.rail.contract ||
        row.observedAt !== payload.createdAt ||
        !Number.isSafeInteger(row.confirmations) ||
        row.confirmations < 1 ||
        baseline.has(key(row))
      )
        throw unavailable();
      baseline.set(key(row), structuredClone(row));
    }

    const resolved = await this.resolve(structuredClone(payload), renew);
    const observations = resolved.map((row) => normalizeAlchemyObservation(row, environment));
    const changed = { state: 'REVIEW_REQUIRED', canonical: false } as const;
    for (const observation of observations) {
      const original = baseline.get(key(observation));
      if (
        !original ||
        !original.confirmations ||
        !observation.confirmations ||
        observation.confirmations < original.confirmations ||
        !isDeepStrictEqual({ ...original, confirmations: observation.confirmations }, observation)
      )
        return changed;
      baseline.delete(key(observation));
    }
    if (baseline.size) return changed;
    return { state: 'REOBSERVED', canonical: false, observations } as const;
  }

  /** Single snapshot of a completed live delivery and its immutable evidence. */
  async reconcileStored(eventId: string) {
    if (
      this.rail.scope !== 'live' ||
      typeof eventId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,200}$/.test(eventId)
    )
      throw unavailable();
    const query = new URLSearchParams({
      provider: 'eq.alchemy',
      environment: 'eq.live',
      processing_state: 'eq.processed',
      provider_event_id: 'eq.' + eventId,
      limit: '2',
      select:
        'id,provider,environment,processing_state,provider_event_id,payload,signature_verified_at,processed_at,rows:provider_observation_evidence_v2(inbox_id,environment,tx_hash,log_index,evidence)',
      'rows.limit': '101',
    });
    const response = await this.request(
      this.config.supabaseUrl + '/rest/v1/provider_webhook_inbox?' + query,
      {
        headers: supabaseServerHeaders(this.config.serviceRoleKey),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
    if (response.status !== 200) throw unavailable();
    const values: unknown = await response.json();
    if (!Array.isArray(values) || values.length !== 1) throw unavailable();
    const item = values[0];
    if (
      !routeIdentifier(item?.id) ||
      item.provider !== 'alchemy' ||
      item.environment !== 'live' ||
      item.processing_state !== 'processed' ||
      item.provider_event_id !== eventId ||
      item.payload?.id !== eventId ||
      item.payload.webhookId !== this.config.webhookId ||
      ![item.signature_verified_at, item.processed_at].every(
        (value) => typeof value === 'string' && Number.isFinite(Date.parse(value)),
      ) ||
      !Array.isArray(item.rows) ||
      item.rows.length < 1 ||
      item.rows.length > 100
    )
      throw unavailable();
    const previous: NormalizedAlchemyEvidence[] = [];
    for (const row of item.rows) {
      if (
        row?.inbox_id !== item.id ||
        row.environment !== 'live' ||
        normalizedHash(row.tx_hash) !== row.evidence?.transactionHash ||
        !Number.isSafeInteger(row.log_index) ||
        row.log_index !== row.evidence.logIndex
      )
        throw unavailable();
      previous.push(row.evidence);
    }
    const { state } = await this.recheck(item.payload, previous);
    return { state, canonical: false, count: previous.length };
  }

  /** Investigate an inclusive finalized range. Never fabricate a signed delivery. */
  async scanFinalized(routeId: string, start: number, end: number) {
    if (
      this.rail.scope !== 'live' ||
      !routeIdentifier(routeId) ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      end < start ||
      end - start >= 100
    )
      throw unavailable();
    const rows = async (table: string, params: Record<string, string>) => {
      const response = await this.request(
        this.config.supabaseUrl + '/rest/v1/' + table + '?' + new URLSearchParams(params),
        {
          headers: { ...supabaseServerHeaders(this.config.serviceRoleKey), Prefer: 'count=exact' },
          redirect: 'error',
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        },
      );
      if (response.status !== 200) throw unavailable();
      const items: unknown = await response.json();
      if (
        !Array.isArray(items) ||
        response.headers.get('content-range') !==
          (items.length ? '0-' + (items.length - 1) + '/' + items.length : '*/0')
      )
        throw unavailable();
      return items;
    };
    const route = async () => {
      const found = await rows('deposit_routes', {
        id: 'eq.' + routeId,
        environment: 'eq.live',
        network: 'eq.BASE',
        asset: 'eq.USDC',
        status: 'eq.active',
        select: 'id,deposit_address,memo_or_tag,funding_intent_id,treasury_destination_id',
        limit: '2',
      });
      const row = found[0];
      if (
        found.length !== 1 ||
        row?.id !== routeId ||
        typeof row.deposit_address !== 'string' ||
        !/^0x[0-9a-f]{40}$/i.test(row.deposit_address) ||
        /^0x0{40}$/i.test(row.deposit_address) ||
        ![null, ''].includes(row.memo_or_tag) ||
        !routeIdentifier(row.funding_intent_id) ||
        !routeIdentifier(row.treasury_destination_id)
      )
        throw unavailable();
      return row;
    };
    const original = await route();
    const recipient = original.deposit_address.toLowerCase();
    const topic = '0x' + recipient.slice(2).padStart(64, '0');
    const toBlock = '0x' + end.toString(16);
    const anchor = async () => {
      if ((await this.rpc('eth_chainId', [])) !== '0x2105') throw unavailable();
      const finalized = await this.rpc('eth_getBlockByNumber', ['finalized', false]);
      if (
        typeof finalized?.number !== 'string' ||
        !quantity.test(finalized.number) ||
        BigInt(finalized.number) < BigInt(end)
      )
        throw unavailable();
      const block = await this.rpc('eth_getBlockByNumber', [toBlock, false]);
      if (
        block?.number !== toBlock ||
        (finalized.number === toBlock &&
          normalizedHash(finalized.hash) !== normalizedHash(block.hash))
      )
        throw unavailable();
      return normalizedHash(block.hash);
    };
    const first = await anchor();
    const logs = await this.rpc('eth_getLogs', [
      {
        fromBlock: '0x' + start.toString(16),
        toBlock,
        address: this.rail.contract,
        topics: [transferTopic, null, topic],
      },
    ]);
    if (!Array.isArray(logs) || logs.length > 100) throw unavailable();
    const indices = new Set<string>();
    const activity = logs.map((log) => {
      if (
        log?.removed !== false ||
        log.address?.toLowerCase() !== this.rail.contract ||
        !Array.isArray(log.topics) ||
        log.topics.length !== 3 ||
        log.topics[0]?.toLowerCase() !== transferTopic ||
        log.topics[2]?.toLowerCase() !== topic ||
        !addressTopic.test(log.topics[1]) ||
        typeof log.blockNumber !== 'string' ||
        !quantity.test(log.blockNumber) ||
        BigInt(log.blockNumber) < BigInt(start) ||
        BigInt(log.blockNumber) > BigInt(end) ||
        typeof log.logIndex !== 'string' ||
        !quantity.test(log.logIndex) ||
        typeof log.data !== 'string' ||
        !hash.test(log.data)
      )
        throw unavailable();
      const index = normalizedHash(log.blockHash) + ':' + BigInt(log.logIndex);
      if (indices.has(index)) throw unavailable();
      indices.add(index);
      return { hash: normalizedHash(log.transactionHash), log };
    });
    const observations = activity.length
      ? await this.resolveTransactions(activity, new Date().toISOString())
      : [];
    const transfers = observations.filter((x) => x.to === recipient);
    if (transfers.length !== logs.filter((log) => BigInt(log.data) > 0n).length)
      throw unavailable();
    let missing = 0,
      conflicting = 0;
    for (const transfer of transfers) {
      const current = normalizeAlchemyObservation(transfer, 'LIVE');
      const log = logs.find(
        (x) =>
          normalizedHash(x.transactionHash) === current.transactionHash &&
          Number(BigInt(x.logIndex)) === current.logIndex,
      );
      if (
        !log ||
        current.depositRouteId !== routeId ||
        current.fundingIntentId !== original.funding_intent_id ||
        current.treasuryDestinationId !== original.treasury_destination_id ||
        BigInt(log.data).toString() !== current.rawAtomicAmount ||
        '0x' + log.topics[1].slice(-40).toLowerCase() !== current.sender
      )
        throw unavailable();
      const stored = await rows('provider_observation_evidence_v2', {
        environment: 'eq.live',
        tx_hash: 'eq.' + current.transactionHash,
        log_index: 'eq.' + current.logIndex,
        select: 'evidence',
        limit: '100',
      });
      if (!stored.length) missing++;
      else if (
        stored.some(
          ({ evidence }) =>
            !Number.isSafeInteger(evidence?.confirmations) ||
            evidence.confirmations < 1 ||
            evidence.confirmations > (current.confirmations ?? 0) ||
            typeof evidence.observedAt !== 'string' ||
            !Number.isFinite(Date.parse(evidence.observedAt)) ||
            !isDeepStrictEqual(
              {
                ...current,
                observedAt: evidence.observedAt,
                confirmations: evidence.confirmations,
              },
              evidence,
            ),
        )
      )
        conflicting++;
    }
    if ((await anchor()) !== first || !isDeepStrictEqual(original, await route()))
      throw unavailable();
    return {
      state: missing || conflicting ? 'REVIEW_REQUIRED' : 'NO_GAP_OBSERVED',
      canonical: false,
      checked: transfers.length,
      missing,
      conflicting,
    };
  }

  recover(limit = 25) {
    // The existing fenced worker consumes live events only.
    if (this.rail.scope !== 'live') throw unavailable();
    return recoverWebhooks(
      new SupabaseFencedWebhookStore(
        this.config.supabaseUrl,
        this.config.serviceRoleKey,
        this.request,
      ),
      limit,
      {
        webhookId: this.config.webhookId,
        resolve: (payload, renew) => this.resolve(payload, renew),
      },
    );
  }
}
