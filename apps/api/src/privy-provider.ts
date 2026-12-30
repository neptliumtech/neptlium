import { ApiError } from './errors.js';
import { DisabledCapitalProvider, type CapitalProvider, type ProviderWalletLink } from './providers.js';

export interface VerifiedWalletBinding {
  providerWalletId: string;
  address: string;
  ownerId: string;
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
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(walletId)) throw invalid();
    const binding = await this.resolveBinding(walletId);
    if (!binding || binding.providerWalletId !== walletId || !verifiedOwnerId || binding.ownerId !== verifiedOwnerId ||
        !/^0x[0-9a-fA-F]{40}$/.test(binding.address)) throw invalid();
    if (!this.credentials.appId || !this.credentials.appSecret) throw invalid();
    const response = await this.request('https://api.privy.io/v1/wallets/' + encodeURIComponent(walletId), {
      headers: {
        authorization: 'Basic ' + Buffer.from(this.credentials.appId + ':' + this.credentials.appSecret).toString('base64'),
        'privy-app-id': this.credentials.appId,
        accept: 'application/json',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw invalid();
    const wallet = await response.json();
    if (!wallet || wallet.id !== walletId || wallet.chain_type !== 'ethereum' ||
        typeof wallet.address !== 'string' || wallet.address.toLowerCase() !== binding.address.toLowerCase()) throw invalid();
    return {
      provider: 'privy', providerWalletId: walletId, accountType: 'EOA',
      blockchain: 'BASE-SEPOLIA', address: binding.address.toLowerCase(),
      environment: 'testnet', status: 'disabled',
    };
  }
}
