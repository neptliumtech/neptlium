import { ProductComparison } from '@/components/product-comparison';
import { PageContext } from '@/components/page-context';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { createPageMetadata } from '@/lib/seo';
import { CAPITAL_LINKS, PRODUCTS, TREASURY_LINKS } from '@/lib/content/public-architecture';

export const metadata = createPageMetadata({
  title: 'Products — Neptlium',
  description: 'Explore Neptlium Capital for individuals and Neptlium Treasury for businesses.',
  path: '/products',
  index: false,
});

function ProductsPageContent() {
  return (
    <div className="family-page">
      <div className="family-shell">
        <section className="family-hero" aria-labelledby="products-title">
          <div>
            <p className="family-label">Products</p>
            <h1 className="np-hero" id="products-title">Invest personally. Manage business finances.</h1>
          </div>
          <div className="family-hero-copy">
            <p>Explore two distinct financial experiences, built around the needs of individuals and businesses.</p>
          </div>
        </section>
        <section className="family-grid" aria-label="Neptlium products">
          {PRODUCTS.map((product) => (
            <article className="family-card" key={product.href}>
              <span>{product.href === '/capital' ? 'For individuals' : 'For businesses'}</span>
              <h2>{product.label}</h2>
              <p>{product.description}</p>
              <Link href={product.href}>Explore {product.label}<ArrowRight aria-hidden="true" /></Link>
              <nav aria-label={`${product.label} capabilities`}>
                {(product.href === '/capital' ? CAPITAL_LINKS : TREASURY_LINKS)
                  .filter((link) => link.href !== product.href)
                  .map(({ label, href }) => <Link key={href} href={href}>{label}<ArrowRight aria-hidden="true" /></Link>)}
              </nav>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return <><ProductsPageContent /><ProductComparison /><PageContext route="/products" /></>;
}
