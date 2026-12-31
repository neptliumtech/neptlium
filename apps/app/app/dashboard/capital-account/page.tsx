import { requireProvisionedUser } from '@/lib/auth';
import {
  getCanonicalBalances,
  getFundingActivity,
  getFundingCapabilities,
  getTransferActivity,
  getTransferAliases,
} from '@/lib/api/financial';
import { fundingOperationScope } from '@/lib/funding/scope';
import { CapitalAccountView } from './CapitalAccountView';

export default async function CapitalAccountPage() {
  const { user } = await requireProvisionedUser();

  const [capabilities, balances, funding, transfers, aliases] =
    await Promise.allSettled([
      getFundingCapabilities(),
      getCanonicalBalances(),
      getFundingActivity(),
      getTransferActivity(),
      getTransferAliases(),
    ]);

  return (
    <CapitalAccountView
      capabilities={capabilities.status === 'fulfilled' ? capabilities.value.capabilities : []}
      capabilityError={capabilities.status === 'rejected'}
      balances={balances.status === 'fulfilled' ? balances.value.balances : []}
      balanceError={balances.status === 'rejected'}
      fundingActivity={funding.status === 'fulfilled' ? funding.value.data : []}
      fundingActivityError={funding.status === 'rejected'}
      transferActivity={transfers.status === 'fulfilled' ? transfers.value.data : []}
      transferActivityError={transfers.status === 'rejected'}
      aliases={aliases.status === 'fulfilled' ? aliases.value.data : []}
      aliasError={aliases.status === 'rejected'}
      operationScope={fundingOperationScope(user.id)}
    />
  );
}
