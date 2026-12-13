import { requireProvisionedUser } from '@/lib/auth';
import {
  getCanonicalBalances,
  getFundingActivity,
  getFundingCapabilities,
  getTransferActivity,
  getTransferAliases,
  getTransferCapabilities,
} from '@/lib/api/financial';
import { fundingOperationScope } from '@/lib/funding/scope';
import { CapitalAccountView } from './CapitalAccountView';

export default async function CapitalAccountPage() {
  const { user } = await requireProvisionedUser();

  const [capabilities, balances, funding, transferCapabilities, transfers, aliases] =
    await Promise.allSettled([
      getFundingCapabilities(),
      getCanonicalBalances(),
      getFundingActivity(),
      getTransferCapabilities(),
      getTransferActivity(),
      getTransferAliases(),
    ]);

  return (
    <CapitalAccountView
      capabilities={capabilities.status === 'fulfilled' ? capabilities.value.capabilities : []}
      capabilityError={capabilities.status === 'rejected'}
      balances={balances.status === 'fulfilled' ? balances.value.balances : []}
      balanceError={balances.status === 'rejected'}
      balanceSummary={
        balances.status === 'fulfilled'
          ? { state: 'READY', data: balances.value }
          : { state: 'UNAVAILABLE', reason: 'canonical_balances_unavailable' }
      }
      fundingActivity={funding.status === 'fulfilled' ? funding.value.data : []}
      fundingActivityError={funding.status === 'rejected'}
      transferCapabilities={
        transferCapabilities.status === 'fulfilled' ? transferCapabilities.value.capabilities : []
      }
      transferCapabilityError={transferCapabilities.status === 'rejected'}
      transferActivity={transfers.status === 'fulfilled' ? transfers.value.data : []}
      transferActivityError={transfers.status === 'rejected'}
      aliases={aliases.status === 'fulfilled' ? aliases.value.data : []}
      aliasError={aliases.status === 'rejected'}
      operationScope={fundingOperationScope(user.id)}
    />
  );
}
