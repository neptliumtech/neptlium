import Link from 'next/link';
import { NeptliumMark, NeptliumWordmark, type NeptliumMarkTone } from '@neptlium/ui';

import { websiteIdentity } from '@/lib/brand-identity';

export function BrandMark({
  className = '',
  tone = 'current',
}: {
  className?: string;
  tone?: NeptliumMarkTone;
}) {
  return <NeptliumMark className={`${className} ${websiteIdentity === 'sovereign-flow-candidate' ? 'brand-mark-flow' : ''}`.trim()} size={36} tone={tone} identity={websiteIdentity} decorative />;
}

export function Brand({
  compact = false,
  tone = 'current',
  onClick,
}: {
  compact?: boolean;
  onClick?: () => void;
  tone?: NeptliumMarkTone;
}) {
  return (
    <Link href="/" className="brand" aria-label="Neptlium home" onClick={onClick}>
      <BrandMark className="brand-mark" tone={tone} />
      {!compact && <NeptliumWordmark width={116} className="brand-wordmark" identity={websiteIdentity} decorative />}
    </Link>
  );
}
