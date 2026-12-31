import { appIdentity } from '@/lib/brand-identity';
import { NeptliumMark, NeptliumWordmark } from '../../(auth)/components/NeptliumMark';

export function OnboardingHeader() {
  return (
    <header className="flex h-16 items-center justify-center border-b border-border-hairline px-4">
      <div className="flex items-center gap-2.5" aria-label="Neptlium">
        <NeptliumMark identity={appIdentity} size={22} tone="teal" />
        <NeptliumWordmark identity={appIdentity} width={98} decorative />
      </div>
    </header>
  );
}
