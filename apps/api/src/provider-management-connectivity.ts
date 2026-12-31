import { authorizeProviderOperation, type ManagementPrincipal } from './provider-management-authority.js';

type Configuration = {
  environment: ManagementPrincipal['environment'];
  privy?: { appId: string; readOnlySecret: string };
  alchemy?: { token: string; webhookId: string };
};

export class ProviderManagementConnectivity {
  constructor(private readonly config: Configuration, private readonly request: typeof fetch = fetch) {}

  async inspect(principal: ManagementPrincipal, provider: 'privy' | 'alchemy'): Promise<{ connected: true }> {
    authorizeProviderOperation(principal, this.config.environment, provider + '.inspect');
    let url: string;
    let headers: Record<string, string>;
    if (provider === 'privy') {
      const c = this.config.privy;
      if (!c?.appId || !c.readOnlySecret) throw new Error('Provider not configured');
      url = 'https://api.privy.io/v1/wallets';
      headers = { authorization: 'Basic ' + Buffer.from(c.appId + ':' + c.readOnlySecret).toString('base64'), 'privy-app-id': c.appId };
    } else if (provider === 'alchemy') {
      const c = this.config.alchemy;
      if (!c?.token || !c.webhookId) throw new Error('Provider not configured');
      url = 'https://dashboard.alchemy.com/api/webhook-addresses?' + new URLSearchParams({ webhook_id: c.webhookId, limit: '1' });
      headers = { 'X-Alchemy-Token': c.token };
    } else {
      throw new Error('Unknown provider');
    }
    try {
      const response = await this.request(url, { method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(5000) });
      await response.body?.cancel();
      if (!response.ok) throw new Error('Provider rejected request');
      return { connected: true };
    } catch {
      throw new Error('Provider connectivity verification failed');
    }
  }
}
