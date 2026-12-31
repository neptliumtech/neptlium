import { supabaseServerHeaders } from './supabase-server-headers.js';
import { ApiError } from './errors.js';
import {
  BASE_RAILS,
  matchesAlchemyOrigin,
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
    if (rail === 'TEST' && config.supabaseUrl !== 'https://ntbaoylcrwkowqqvzkno.supabase.co')
      throw unavailable();
    this.rail = BASE_RAILS[rail];
    this.config = Object.freeze({ ...config });
  }
  private readonly rail: (typeof BASE_RAILS)[keyof typeof BASE_RAILS];
  // A cursor contains only verified ancestry. Never cache attribution, leases or amounts.
  // Eviction or process restart forces a safe replay from the highest receipt.
  private readonly ancestry = new Map<string, { height: bigint; expected: string }>();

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
    const rpc = (method: string, params: unknown[]) => this.rpc(method, params, renew);
    validateAlchemyEnvelope(payload, {
      webhookId: this.config.webhookId,
      environment: this.rail.environment,
    });
    const activity = (payload.event as { activity: Array<{ hash?: string }> }).activity;
    if (activity.length > 100) throw unavailable();
    if ((await rpc('eth_chainId', [])) !== '0x' + this.rail.chainId.toString(16))
      throw unavailable();
    const head: unknown = await rpc('eth_blockNumber', []);
    if (typeof head !== 'string' || !quantity.test(head)) throw unavailable();
    const anchor = await rpc('eth_getBlockByNumber', [head, false]);
    const anchorHash = normalizedHash(anchor?.hash);
    if (anchor.number !== head) throw unavailable();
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
          `${this.config.supabaseUrl}/rest/v1/deposit_routes?environment=eq.${this.rail.scope}&network=eq.${this.rail.network}&asset=eq.USDC&deposit_address=ilike.${encodeURIComponent(to)}&select=id,funding_intent_id,treasury_destination_id,status&limit=2`,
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
          routes[0].status !== 'active' ||
          !routes[0].id ||
          !routes[0].funding_intent_id ||
          !routes[0].treasury_destination_id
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
          observedAt: String(payload.createdAt),
          treasuryDestinationId: routes[0].treasury_destination_id,
          depositRouteId: routes[0].id,
          fundingIntentId: routes[0].funding_intent_id,
        });
        if (result.length > 100) throw unavailable();
      }
    }
    // Anchor all observed heights to the highest receipt block. Walk the
    // canonical headers backwards, including gaps, and reject mixed forks.
    // Bound extra requests even for a sparse event. Never post financial state.
    if (blockHashes.size > 0) {
      const heights = [...blockHashes.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      const high = heights[heights.length - 1]!;
      const low = heights[0]!;
      const key = heights.map((h) => h.toString() + ':' + blockHashes.get(h)).join(',');
      const cursor = this.ancestry.get(key);
      let expected = cursor?.expected ?? blockHashes.get(high)!;
      const start = cursor?.height ?? high;
      // Each invocation verifies at most 100 headers plus a fresh anchor read.
      // Retry the entire event under a new lease. Re-fetch all receipts and routes.
      for (let height = start; height >= low; height--) {
        if (start - height === 100n) {
          if (this.ancestry.size >= 32) this.ancestry.clear();
          this.ancestry.set(key, { height, expected });
          throw unavailable();
        }
        const number = '0x' + height.toString(16);
        const header = await rpc('eth_getBlockByNumber', [number, false]);
        const actual = normalizedHash(header?.hash);
        if (
          header.number !== number ||
          actual !== expected ||
          (blockHashes.has(height) && blockHashes.get(height) !== actual)
        )
          throw unavailable();
        if (height > low) expected = normalizedHash(header.parentHash);
      }
      if (cursor) {
        const number = '0x' + high.toString(16);
        const tip = await rpc('eth_getBlockByNumber', [number, false]);
        if (normalizedHash(tip?.hash) !== blockHashes.get(high) || tip.number !== number)
          throw unavailable();
      }
      this.ancestry.delete(key);
    }
    // Hold the confirmation height fixed across receipts, lookups and ancestry checks.
    const finalAnchor = await rpc('eth_getBlockByNumber', [head, false]);
    if (normalizedHash(finalAnchor?.hash) !== anchorHash || finalAnchor.number !== head)
      throw unavailable();
    return result;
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
