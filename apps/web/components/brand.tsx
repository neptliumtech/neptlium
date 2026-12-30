import Link from 'next/link';
import { NeptliumMark, NeptliumWordmark, type NeptliumMarkTone } from '@neptlium/ui';

// Build-time candidate selection; default remains the existing website identity.
const websiteIdentity = process.env.NEXT_PUBLIC_NEPTLIUM_IDENTITY === 'sovereign-flow-candidate'
  ? 'sovereign-flow-candidate' : 'keystone-candidate';

export function BrandMark({
  className = '',
  tone = 'current',
}: {
  className?: string;
  tone?: NeptliumMarkTone;
}) {
  return <NeptliumMark className={className} size={36} tone={tone} identity={websiteIdentity} decorative />;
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
