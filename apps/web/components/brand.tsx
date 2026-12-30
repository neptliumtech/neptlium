import Link from 'next/link';
import { NeptliumMark, NeptliumWordmark, type NeptliumMarkTone } from '@neptlium/ui';

export function BrandMark({
  className = '',
  tone = 'current',
}: {
  className?: string;
  tone?: NeptliumMarkTone;
}) {
  return <NeptliumMark className={className} size={36} tone={tone} identity="keystone-candidate" decorative />;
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
      {!compact && <NeptliumWordmark width={116} className="brand-wordmark" identity="keystone-candidate" decorative />}
    </Link>
  );
}
