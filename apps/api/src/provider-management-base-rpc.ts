import { authorizeProviderOperation, type ManagementPrincipal } from './provider-management-authority.js';

/** Production Base RPC observation only; no webhook or transaction authority. */
export class ProductionBaseRpcProbe {
  constructor(private readonly apiKey: string, private readonly request: typeof fetch = fetch) {}

  async inspect(principal: ManagementPrincipal): Promise<{ connected: true; chainId: 8453; blockNumber: string }> {
    authorizeProviderOperation(principal, 'production', 'alchemy.inspect');
    if (!/^[A-Za-z0-9_-]{8,256}$/.test(this.apiKey)) throw new Error('Provider not configured');
    const url = 'https://base-mainnet.g.alchemy.com/v2/' + this.apiKey;
    const rpc = async (method: 'eth_chainId' | 'eth_blockNumber', id: number): Promise<unknown> => {
      const response = await this.request(url, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params: [] }),
        redirect: 'error', signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) { await response.body?.cancel(); throw new Error('RPC rejected'); }
      const value = await response.json();
      if (!value || value.jsonrpc !== '2.0' || value.id !== id || Object.hasOwn(value, 'error'))
        throw new Error('Invalid RPC response');
      return value.result;
    };
    try {
      if (await rpc('eth_chainId', 1) !== '0x2105') throw new Error('Chain mismatch');
      const block = await rpc('eth_blockNumber', 2);
      if (typeof block !== 'string' || !/^0x[1-9a-f][0-9a-f]{0,63}$/i.test(block))
        throw new Error('Invalid block height');
      return { connected: true, chainId: 8453, blockNumber: block };
    } catch {
      throw new Error('Production Base RPC verification failed');
    }
  }
}
