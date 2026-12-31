export type ProviderOperation = 'privy.inspect' | 'alchemy.inspect' | 'privy.policy.create' | 'alchemy.webhook.configure';

export interface ManagementPrincipal {
  subject: string;
  environment: 'production' | 'development';
  scopes: readonly string[];
}

const operations: Readonly<Record<ProviderOperation, 'read' | 'write'>> = {
  'privy.inspect': 'read',
  'alchemy.inspect': 'read',
  'privy.policy.create': 'write',
  'alchemy.webhook.configure': 'write',
};

/** Internal boundary only. Principal must originate from verified server authentication.
 * Writes must additionally pass durable approval, audit and idempotency checks
 * before any provider adapter is invoked. No transport is registered here.
 */
export function authorizeProviderOperation(
  principal: ManagementPrincipal,
  environment: ManagementPrincipal['environment'],
  operation: string,
): 'read' | 'write' {
  if (!principal.subject || principal.environment !== environment ||
      !Object.hasOwn(operations, operation) ||
      !principal.scopes.includes(operation)) {
    throw new Error('Provider management operation denied');
  }
  return operations[operation as ProviderOperation];
}
