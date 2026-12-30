export const websiteIdentity = process.env.NEXT_PUBLIC_NEPTLIUM_IDENTITY === 'sovereign-flow-candidate'
  ? 'sovereign-flow-candidate' : 'keystone-candidate';
export const isSovereignFlow = websiteIdentity === 'sovereign-flow-candidate';
export const websiteIcon = isSovereignFlow ? '/sovereign-flow-icon.svg' : '/keystone-icon.svg';
