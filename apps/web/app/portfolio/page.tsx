import { ProductNavigation } from '@/components/product-navigation';
import { ProductExperienceSection } from '@/components/product-experience-section';
import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'Portfolio — Neptlium',
  description: 'Explore digital assets, stablecoins, wallet relationships and asset exposure within Neptlium.',
  path: '/portfolio',
});

function PortfolioPageContent() {
  return <EditorialPage
    eyebrow="Portfolio"
    title="Digital assets, with financial clarity."
    lead="Understand digital asset holdings, supported networks, wallet relationships and transaction records. Availability depends on account eligibility and approved infrastructure."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Explore Investments', href: '/investments' }}
    plane="capital"
    art="capital-portfolio"
    blocks={[
      { kind: 'grid', eyebrow: 'Composition', title: 'Look beyond a single number.', lead: 'Digital asset positions have distinct asset identities, networks, custody arrangements and market risks.', items: [
        { title: 'Core', body: 'Digital asset holdings and their verified identities.' },
        { title: 'Growth', body: 'Market exposure and price volatility.' },
        { title: 'Reserve', body: 'Stablecoin exposure, including issuer and redemption risks.' },
        { title: 'Other', body: 'Network, custody and transaction context.' },
      ] },
      { kind: 'rows', eyebrow: 'Exposure', title: 'Understand asset and network exposure.', lead: 'A token symbol alone does not establish asset identity. Network and contract information matter.', tonal: true, items: [
        { title: 'Category relationship', body: 'Understand where multiple positions express a similar financial idea.' },
        { title: 'Concentration context', body: 'See where the structure depends more heavily on a smaller set of exposures.' },
        { title: 'Separate Investments', body: 'Explore conventional investment research separately from digital asset holdings.', href: '/investments', link: 'Explore Investments' },
        { title: 'Liquidity relationship', body: 'Keep invested exposure and more liquid capital visible as distinct parts of the position.' },
      ] },
      { kind: 'rows', eyebrow: 'Stablecoins', title: 'Understand digital dollars and euros.', lead: 'Stablecoins are digital assets, not insured bank deposits. Access depends on supported networks and approved providers.', items: [
        { title: 'USDC', body: 'A dollar-denominated stablecoin issued by Circle. Holding USDC does not imply a direct Circle partnership or guaranteed redemption access.' },
        { title: 'EURC', body: 'A euro-denominated stablecoin. Network support and conversion eligibility must be verified separately.' },
        { title: 'Transfers', body: 'Confirm the asset, network, destination, fees and authorization before any transfer. Cross-chain availability is conditional.' },
        { title: 'Stablecoin learning guide', body: 'Review reserve evidence, issuer terms, network identity and custody risks before considering any use.', href: '/learn#stablecoins', link: 'Read the stablecoin guide' },
      ] },
      { kind: 'rows', eyebrow: 'Issuer evidence', title: 'Know where the evidence comes from.', lead: 'Issuer publications describe the assets themselves, not Neptlium balances, custody or service availability.', tonal: true, items: [
        { title: 'Reserve reporting', body: 'Circle publishes reserve composition and assurance reports for USDC and EURC. Review the reporting date and scope directly with the issuer.', href: 'https://www.circle.com/transparency', link: 'View issuer transparency' },
        { title: 'Digital dollar use cases', body: 'Explore the issuer’s educational material about holding and transferring digital dollars. These examples do not establish availability through Neptlium.', href: 'https://www.usdc.com/', link: 'Explore USDC information' },
        { title: 'Payment readiness', body: 'Before moving assets, distinguish a supported network from an authorized account and a completed settlement.', href: '/payments', link: 'Understand Payments' },
      ] },
      { kind: 'steps', eyebrow: 'Transfer readiness', title: 'Verify before moving digital assets.', lead: 'This educational sequence is not a transfer form and does not establish account eligibility.', items: [
        { title: 'Asset identity', body: 'Confirm the issuer, token contract and network using authoritative records.' },
        { title: 'Destination and custody', body: 'Verify the receiving address, supported network and who controls the wallet.' },
        { title: 'Cost and authorization', body: 'Review applicable fees, account eligibility and required approvals before authorizing any movement.' },
        { title: 'Confirmation and reconciliation', body: 'Distinguish submission, network confirmation and reconciled financial records. A pending transfer is not available liquidity.' },
      ] },
      { kind: 'steps', eyebrow: 'Change and activity', title: 'Understand what changed around the composition.', items: [
        { title: 'Composition', body: 'Exposure structure is reviewed as a whole.' },
        { title: 'Activity', body: 'Review recorded activity to understand changes.' },
        { title: 'Context', body: 'Consider the context before drawing conclusions.' },
      ] },
      { kind: 'statement', eyebrow: 'Portfolio and Investments', title: 'Current structure is the starting point, not the recommendation.', plane: 'capital', body: ['Portfolio is the digital asset domain. Investments is a separate domain. Market valuations are not settled cash balances.'], action: { label: 'See Allocation', href: '/allocation' } },
    ]}
    disclosure={DISCLOSURES.investment}
  />;
}

export default function PortfolioPage() {
  return <>
    <ProductNavigation route="/portfolio" /><PortfolioPageContent /><ProductExperienceSection mode="portfolio" /><PageContext route="/portfolio" /></>;
}
