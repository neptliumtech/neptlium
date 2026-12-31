import { ApiError } from './errors.js';
import { DisabledCapitalProvider, type CapitalProvider, type ProviderWalletLink } from './providers.js';

export interface VerifiedWalletBinding {
  providerWalletId: string;
  address: string;
  ownerId: string;
  appId: string;
  environment: 'testnet';
  chainId: 84532;
}

/** Read-only testnet adapter candidate. Binding resolver must be server-authoritative.
 * No provisioning, signing, balance authority or runtime registration is enabled.
 */
export class PrivyReadOnlyProvider extends DisabledCapitalProvider implements CapitalProvider {
  constructor(
    private readonly credentials: { appId: string; appSecret: string },
    private readonly resolveBinding: (walletId: string) => Promise<VerifiedWalletBinding | undefined>,
    private readonly request: typeof fetch = fetch,
  ) { super(); }

  async inspectBoundWallet(walletId: string, verifiedOwnerId: string): Promise<ProviderWalletLink> {
    const invalid = () => new ApiError(503, 'provider_response_invalid', 'Wallet binding could not be verified');
    if (typeof walletId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(walletId)) throw invalid();
    const verify = async () => {
      const binding = await this.resolveBinding(walletId).catch(() => { throw invalid(); });
      if (!binding || binding.providerWalletId !== walletId || !verifiedOwnerId || binding.ownerId !== verifiedOwnerId ||
          binding.appId !== this.credentials.appId || binding.environment !== 'testnet' ||
          binding.chainId !== 84532 || /^0x0{40}$/i.test(binding.address) ||
          typeof binding.address !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(binding.address)) throw invalid();
      return binding.address.toLowerCase();
    };
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(this.credentials.appId) || !this.credentials.appSecret?.trim()) throw invalid();
    const address = await verify();
    let wallet;
    try {
      // One bounded retry for an idempotent GET. Never retry authentication
      // failures, malformed payloads or a provider-directed cooldown.
      const signal = AbortSignal.timeout(5000);
      const lookup = () => this.request('https://api.privy.io/v1/wallets/' + encodeURIComponent(walletId), {
        headers: {
          authorization: 'Basic ' + Buffer.from(this.credentials.appId + ':' + this.credentials.appSecret).toString('base64'),
          'privy-app-id': this.credentials.appId,
          accept: 'application/json',
        },
        redirect: 'error',
        signal,
      });
      let response = await lookup();
      if ([502, 503, 504].includes(response.status) && !response.headers.has('retry-after')) {
        await response.body?.cancel();
        await new Promise(resolve => setTimeout(resolve, 200));
        if ((await verify()) !== address || signal.aborted) throw invalid();
        response = await lookup();
      }
      if (!response.ok) throw invalid();
      wallet = await response.json();
    } catch {
      throw invalid();
    }
    if (!wallet || wallet.id !== walletId || wallet.chain_type !== 'ethereum' ||
        typeof wallet.address !== 'string' || wallet.address.toLowerCase() !== address ||
        (await verify()) !== address) throw invalid();
    return {
      provider: 'privy', providerWalletId: walletId, accountType: 'EOA',
      blockchain: 'BASE-SEPOLIA', address,
      environment: 'testnet', status: 'disabled',
    };
  }
}
