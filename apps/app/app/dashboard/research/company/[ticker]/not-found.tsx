import Link from 'next/link';
import { ProductStateMessage } from '@/components/product/ProductState';
import { COMPANY_INTELLIGENCE_PATH } from '@/lib/research/query';

export default function CompanyNotFound() {
  return (
    <div className="op-stack">
      <header className="op-page-header"><div><h1>Company intelligence</h1></div></header>
      <ProductStateMessage state="NO_ACTIVITY" title="No SEC listing matched this ticker">
        <Link className="underline" href={COMPANY_INTELLIGENCE_PATH}>Return to company search</Link>
        {' '}and try another ticker or issuer name.
      </ProductStateMessage>
    </div>
  );
}
