import { authorizeProviderOperation, type ManagementPrincipal } from './provider-management-authority.js';
import { createHash } from 'node:crypto';

type WriteOperation = 'privy.policy.create' | 'alchemy.webhook.configure';
type Claim = {
  subject: string;
  environment: ManagementPrincipal['environment'];
  operation: WriteOperation;
  requestId: string;
  payloadDigest: string;
};

/** Implementations must atomically consume an unexpired matching approval and
 * persist the audit claim before returning true. Never reclaim uncertain writes.
 */
export interface WriteJournal {
  claim(input: Claim): Promise<boolean>;
  finish(input: Claim, outcome: 'succeeded' | 'uncertain'): Promise<void>;
}

export class ProviderWriteExecutor {
  constructor(
    private readonly environment: ManagementPrincipal['environment'],
    private readonly journal: WriteJournal,
    private readonly adapters: Readonly<Record<WriteOperation, (payload: string) => Promise<void>>>,
  ) {}

  async execute(principal: ManagementPrincipal, operation: WriteOperation, requestId: string, payload: string): Promise<void> {
    if (authorizeProviderOperation(principal, this.environment, operation) !== 'write' ||
        !/^[a-zA-Z0-9_-]{16,128}$/.test(requestId) ||
        typeof payload !== 'string' || Buffer.byteLength(payload) > 16384 ||
        !Object.hasOwn(this.adapters, operation)) {
      throw new Error('Invalid provider write request');
    }
    const claim: Claim = {
      subject: principal.subject, environment: this.environment, operation, requestId,
      payloadDigest: createHash('sha256').update(payload).digest('hex'),
    };
    if (await this.journal.claim(claim) !== true) throw new Error('Write approval missing or already consumed');
    try {
      await this.adapters[operation](payload);
    } catch {
      await this.journal.finish(claim, 'uncertain');
      throw new Error('Provider outcome uncertain; reconcile before retry');
    }
    await this.journal.finish(claim, 'succeeded');
  }
}
