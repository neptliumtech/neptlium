import { MovementPage } from '@/components/movement/MovementPage';

export default function Page({
  searchParams,
}: {
  readonly searchParams: Promise<{ record?: string | string[] }>;
}) {
  return <MovementPage intent="withdrawal" searchParams={searchParams} />;
}
