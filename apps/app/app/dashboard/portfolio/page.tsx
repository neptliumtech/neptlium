import { PortfolioExperience } from '@/components/product/PortfolioExperience';

export default async function PortfolioPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ asset?: string | string[] }>;
}) {
  const { asset } = await searchParams;
  return <PortfolioExperience selectedAsset={typeof asset === 'string' ? asset : null} />;
}
